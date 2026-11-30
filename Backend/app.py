# -*- coding: utf-8 -*-
"""
Dóra Makeup – időpontfoglaló rendszer (Flask + SQLite)

Futtatás:   python app.py        (majd: http://127.0.0.1:5000)
Admin:      http://127.0.0.1:5000/admin/

A fájl részei:
  1) Beállítás, adatbázis (SQL sémák, alapadatok)
  2) Segédfüggvények (időpontok számítása, levélküldés, korlátozás)
  3) Nyilvános API (szolgáltatások, szabad időpontok, foglalás, lemondás)
  4) Admin API (foglalások, szabadnapok, nyitvatartás, szolgáltatások, beállítások, GDPR)
"""
import os
import re
import io
import csv
import time
import hmac
import secrets
import sqlite3
import smtplib
import threading
from collections import defaultdict, deque
from functools import wraps
from datetime import datetime, timedelta, date
from email.message import EmailMessage
from html import escape as _esc
from zoneinfo import ZoneInfo

from flask import Flask, request, jsonify, session, g, send_from_directory, Response

BASE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(BASE, '..', 'Frontend', 'weboldal'))
TZ = ZoneInfo('Europe/Budapest')


# ----------------------------------------------------------------------------
# 1) BEÁLLÍTÁS
# ----------------------------------------------------------------------------
def load_env():
    """Egyszerű .env beolvasó (a Backend/.env fájlból)."""
    path = os.path.join(BASE, '.env')
    if os.path.exists(path):
        with open(path, encoding='utf-8') as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith('#') and '=' in line:
                    k, v = line.split('=', 1)
                    os.environ.setdefault(k.strip(), v.strip())


load_env()
DB_PATH = os.environ.get('DB_PATH') or os.path.join(BASE, 'data', 'dora.db')
OUTBOX = os.path.join(os.path.dirname(DB_PATH), 'outbox')
os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)

app = Flask(__name__, static_folder=SITE, static_url_path='')

_key_file = os.path.join(os.path.dirname(DB_PATH), 'secret.key')
if not os.path.exists(_key_file):
    with open(_key_file, 'w', encoding='utf-8') as f:
        f.write(secrets.token_hex(32))
with open(_key_file, encoding='utf-8') as f:
    app.secret_key = f.read().strip()

app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Strict',
    PERMANENT_SESSION_LIFETIME=timedelta(hours=8),
)
ADMIN_USER = os.environ.get('ADMIN_USER', 'admin')
ADMIN_PASSWORD = os.environ.get('ADMIN_PASSWORD', 'valtoztasd-meg-ezt')


def weak_password():
    """Az alapértelmezett vagy túl rövid jelszóra figyelmeztetünk."""
    return ADMIN_PASSWORD == 'valtoztasd-meg-ezt' or len(ADMIN_PASSWORD) < 10


# ----------------------------------------------------------------------------
# ADATBÁZIS (SQLite)
# ----------------------------------------------------------------------------
SCHEMA = """
CREATE TABLE IF NOT EXISTS services (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  slug          TEXT UNIQUE NOT NULL,
  name          TEXT NOT NULL,
  category      TEXT NOT NULL,
  description   TEXT NOT NULL DEFAULT '',
  duration_min  INTEGER NOT NULL,
  duration_text TEXT NOT NULL DEFAULT '',
  price_ft      INTEGER NOT NULL,
  active        INTEGER NOT NULL DEFAULT 1,
  sort          INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS working_hours (
  weekday    INTEGER PRIMARY KEY,
  active     INTEGER NOT NULL DEFAULT 1,
  start_time TEXT NOT NULL,
  end_time   TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS time_off (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  start_date TEXT NOT NULL,
  end_date   TEXT NOT NULL,
  start_time TEXT,
  end_time   TEXT,
  note       TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS bookings (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  token         TEXT UNIQUE NOT NULL,
  service_id    INTEGER NOT NULL REFERENCES services(id),
  start_at      TEXT NOT NULL,
  end_at        TEXT NOT NULL,
  location      TEXT NOT NULL,
  address       TEXT NOT NULL DEFAULT '',
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,
  email         TEXT NOT NULL DEFAULT '',
  note          TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','confirmed','cancelled','done','no_show')),
  price_ft      INTEGER NOT NULL,
  source        TEXT NOT NULL DEFAULT 'web',
  consent_at    TEXT,
  created_at    TEXT NOT NULL,
  cancelled_at  TEXT,
  cancel_reason TEXT NOT NULL DEFAULT '',
  anonymized_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_bookings_start ON bookings(start_at);
CREATE INDEX IF NOT EXISTS idx_bookings_email ON bookings(email);
"""

SETTINGS_DEFAULT = {
    'slot_step_min': '30',
    'buffer_studio_min': '15',
    'buffer_house_min': '60',
    'min_notice_hours': '12',
    'max_advance_days': '60',
    'cancel_hours': '24',
    'auto_confirm_studio': '1',
    'retention_months': '24',
    'business_name': 'Dóra Makeup',
    'studio_address': '3346 Bélapátfalva, Hársas utca 2.',
    'phone': '+36 20 558 7019',
    'contact_email': 'varadidora27@gmail.com',
    'admin_email': 'varadidora27@gmail.com',
    'site_url': os.environ.get('SITE_URL', 'http://127.0.0.1:5000'),
}

SERVICES_SEED = [
    ('mindennapi-smink', 'Mindennapi smink', 'smink',
     'Természetes, friss bőrkép: arcformázás, szemöldök formázás és szempillaspirál.',
     60, '45–60 perc', 12000),
    ('alkalmi-smink', 'Alkalmi smink', 'smink',
     'Különleges eseményre: matt vagy dewy glam, smokey eye, gyöngyök.',
     120, '60–120 perc', 14000),
    ('menyasszonyi-probasmink', 'Menyasszonyi próbasmink', 'smink',
     'A Nagy Nap megtervezése, bőr-előkészítési tippekkel.',
     120, '80–120 perc', 18000),
    ('menyasszonyi-smink', 'Menyasszonyi smink', 'smink',
     'A nagy napra szánt smink a próbasmink alapján, mini arcmasszázzsal.',
     120, '80–120 perc', 30000),
    ('sminktanacsadas-basic', 'Sminktanácsadás – Basic', 'tanacsadas',
     'A tökéletes alapok a mindennapokra, természetes smink lépésről lépésre.',
     75, '75 perc', 18000),
    ('sminktanacsadas-standard', 'Sminktanácsadás – Standard (ajánlott)', 'tanacsadas',
     'Komplett nappali és alkalmi smink oktatás, a műszempilla felhelyezés alapjaival.',
     120, '120 perc', 25000),
    ('sminktanacsadas-premium', 'Sminktanácsadás – Premium', 'tanacsadas',
     'Teljes körű sminkoktatás: nappali, alkalmi és glam; arc-, szem-, bőr- és színtípus-elemzés.',
     180, '180 perc', 32000),
]

HOURS_SEED = [
    (0, 1, '10:00', '18:00'),
    (1, 1, '10:00', '18:00'),
    (2, 1, '10:00', '18:00'),
    (3, 1, '10:00', '18:00'),
    (4, 1, '10:00', '18:00'),
    (5, 1, '09:00', '13:00'),
    (6, 0, '10:00', '14:00'),
]


def raw_db():
    con = sqlite3.connect(DB_PATH, timeout=15, isolation_level=None)
    con.row_factory = sqlite3.Row
    con.execute('PRAGMA foreign_keys=ON')
    con.execute('PRAGMA journal_mode=WAL')
    return con


def init_db():
    con = raw_db()
    con.executescript(SCHEMA)
    for k, v in SETTINGS_DEFAULT.items():
        con.execute('INSERT OR IGNORE INTO settings(key,value) VALUES (?,?)', (k, v))
    if not con.execute('SELECT 1 FROM services').fetchone():
        for i, s in enumerate(SERVICES_SEED):
            con.execute(
                'INSERT INTO services(slug,name,category,description,duration_min,duration_text,price_ft,sort) '
                'VALUES (?,?,?,?,?,?,?,?)',
                (*s, i),
            )
    if not con.execute('SELECT 1 FROM working_hours').fetchone():
        con.executemany(
            'INSERT INTO working_hours(weekday,active,start_time,end_time) VALUES (?,?,?,?)',
            HOURS_SEED,
        )
    con.close()


def db():
    if 'db' not in g:
        g.db = raw_db()
    return g.db

@app.teardown_appcontext
def close_db(_):
    con = g.pop('db', None)
    if con is not None:
        con.close()


init_db()


# ----------------------------------------------------------------------------
# 2) SEGÉDFÜGGVÉNYEK
# ----------------------------------------------------------------------------
def now_local():
    return datetime.now(TZ).replace(tzinfo=None, second=0, microsecond=0)


def get_settings():
    rows = db().execute('SELECT key,value FROM settings').fetchall()
    s = dict(SETTINGS_DEFAULT)
    s.update({r['key']: r['value'] for r in rows})
    return s


def hm(text):
    h, m = text.split(':')
    return int(h) * 60 + int(m)


def fmt_hm(minutes):
    return '%02d:%02d' % (minutes // 60, minutes % 60)


def buffer_for(st, location):
    return int(st['buffer_house_min'] if location == 'house' else st['buffer_studio_min'])


def day_slots(con, st, service, location, day, now=None, ignore_notice=False):
    """Egy napra a szabad kezdési időpontok listája ('HH:MM')."""
    wh = con.execute('SELECT * FROM working_hours WHERE weekday=?', (day.weekday(),)).fetchone()
    if not wh or not wh['active']:
        return []
    ds = day.isoformat()
    blocks = []
    for o in con.execute('SELECT * FROM time_off WHERE start_date<=? AND end_date>=?', (ds, ds)):
        if not o['start_time']:
            return []
        blocks.append((hm(o['start_time']), hm(o['end_time'])))
    booked = [
        (hm(b['start_at'][11:]), hm(b['end_at'][11:]), buffer_for(st, b['location']))
        for b in con.execute(
            "SELECT start_at,end_at,location FROM bookings "
            "WHERE substr(start_at,1,10)=? AND status IN ('pending','confirmed')",
            (ds,),
        )
    ]
    dur, gap_new = int(service['duration_min']), buffer_for(st, location)
    step = max(5, int(st['slot_step_min']))
    out = []
    t, last = hm(wh['start_time']), hm(wh['end_time']) - dur
    while t <= last:
        s, e = t, t + dur
        ok = all(not (s < be and e > bs) for bs, be in blocks)
        if ok:
            for bs, be, gap_b in booked:
                gap = max(gap_new, gap_b)
                if s < be + gap and e + gap > bs:
                    ok = False
                    break
        if ok and not ignore_notice:
            start = datetime.combine(day, datetime.min.time()) + timedelta(minutes=s)
            n = now or now_local()
            if start < n + timedelta(hours=int(st['min_notice_hours'])):
                ok = False
        if ok:
            out.append(fmt_hm(s))
        t += step
    return out


# --- levélküldés -----------------------------------------------------------
def _wrap_html(title, intro_html, rows, action_url=None, action_label=None, footer_html=''):
    """Dóra Makeup arculatú HTML e-mail sablon."""
    row_items = []
    for k, v in rows:
        row_items.append(
            '<tr>'
            f'<td style="padding:10px 14px;color:#5b4a46;font-size:14px;'
            f'border-bottom:1px solid #e3cec2;width:36%;vertical-align:top;">{_esc(k)}</td>'
            f'<td style="padding:10px 14px;color:#1a1514;font-size:15px;font-weight:600;'
            f'border-bottom:1px solid #e3cec2;vertical-align:top;">{_esc(v)}</td>'
            '</tr>'
        )
    rows_html = ''.join(row_items)

    btn_html = ''
    if action_url and action_label:
        btn_html = (
            '<div style="text-align:center;margin:26px 0 12px;">'
            f'<a href="{_esc(action_url)}" style="display:inline-block;background-color:#8e5a55;'
            'color:#ffffff;text-decoration:none;padding:13px 28px;border-radius:999px;'
            f'font-size:15px;font-weight:600;letter-spacing:0.4px;">{_esc(action_label)}</a>'
            '</div>'
        )

    return (
        '<!DOCTYPE html><html lang="hu"><head><meta charset="utf-8"></head>'
        '<body style="margin:0;padding:0;background-color:#f3eae4;'
        'font-family:\'Jost\',\'Helvetica Neue\',Arial,sans-serif;color:#1a1514;">'
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
        'style="background-color:#f3eae4;padding:28px 12px;"><tr><td align="center">'
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
        'style="max-width:560px;background-color:#ffffff;border-radius:24px;overflow:hidden;'
        'border:1px solid #e3cec2;box-shadow:0 8px 24px rgba(26,21,20,0.08);">'
        '<tr><td style="background-color:#1a1514;padding:26px 28px;text-align:center;">'
        '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:28px;'
        'font-weight:700;color:#f3eae4;letter-spacing:1px;line-height:1.1;">DORA</div>'
        '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:10px;'
        'letter-spacing:5px;color:#ddb9ae;margin-top:4px;">MAKEUP</div>'
        '</td></tr>'
        '<tr><td style="padding:28px 28px 22px;">'
        f'<h1 style="margin:0 0 12px;font-family:\'Cinzel\',Georgia,serif;'
        f'font-size:22px;font-weight:700;color:#1a1514;line-height:1.25;">{_esc(title)}</h1>'
        f'<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:#1a1514;">{intro_html}</p>'
        '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" '
        'style="background-color:#f6eee9;border:1px solid #e3cec2;border-radius:16px;'
        f'border-collapse:collapse;">{rows_html}</table>'
        f'{btn_html}{footer_html}'
        '</td></tr>'
        '<tr><td style="background-color:#1a1514;padding:16px 24px;text-align:center;'
        'font-size:13px;color:#ddb9ae;">Dóra Makeup &bull; Smink és sminktanácsadás</td></tr>'
        '</table></td></tr></table></body></html>'
    )


def send_mail(to, subject, body, html_body=None):
    """Ha nincs SMTP beállítva, a levél a data/outbox mappába kerül (teszt üzemmód)."""
    if not to:
        return
    msg = EmailMessage()
    msg['From'] = os.environ.get('MAIL_FROM', 'Dóra Makeup <no-reply@localhost>')
    msg['To'] = to
    msg['Subject'] = subject
    msg.set_content(body)
    if html_body:
        msg.add_alternative(html_body, subtype='html')

    def work():
        host = os.environ.get('SMTP_HOST')
        if not host:
            os.makedirs(OUTBOX, exist_ok=True)
            name = '%d-%s.eml' % (int(time.time() * 1000), secrets.token_hex(2))
            with open(os.path.join(OUTBOX, name), 'wb') as f:
                f.write(msg.as_bytes())
            return
        try:
            with smtplib.SMTP(host, int(os.environ.get('SMTP_PORT', '587')), timeout=20) as s:
                s.starttls()
                s.login(os.environ.get('SMTP_USER', ''), os.environ.get('SMTP_PASS', ''))
                s.send_message(msg)
        except Exception as e:
            app.logger.error('Levélküldési hiba: %s', e)

    threading.Thread(target=work, daemon=True).start()


STATUS_HU = {
    'pending': 'jóváhagyásra vár',
    'confirmed': 'visszaigazolva',
    'cancelled': 'lemondva',
    'done': 'teljesítve',
    'no_show': 'nem jelent meg',
}


def booking_rows(b, svc_name, st):
    loc = (
        'Stúdióban: ' + st['studio_address']
        if b['location'] == 'studio'
        else 'Házhoz megyek: ' + b['address']
    )
    price = '{:,}'.format(b['price_ft']).replace(',', '.') + ' Ft'
    return [
        ('Szolgáltatás', svc_name),
        ('Időpont', f"{b['start_at']} – {b['end_at'][11:]}"),
        ('Helyszín', loc),
        ('Ár', price),
        ('Állapot', STATUS_HU[b['status']].capitalize()),
    ]


def booking_text(b, svc_name, st):
    return '\n'.join(f'{k}: {v}' for k, v in booking_rows(b, svc_name, st))


def mail_customer(b, svc_name, st, headline):
    link = '%s/lemondas.html?token=%s' % (st['site_url'].rstrip('/'), b['token'])
    body = (
        'Kedves %s!\n\n%s\n\n%s\n\nLemondás / megtekintés (legalább %s órával előtte): %s\n\n'
        'Kérdés esetén: %s, %s\n\nÜdvözlettel,\n%s'
        % (
            b['name'],
            headline,
            booking_text(b, svc_name, st),
            st['cancel_hours'],
            link,
            st['phone'],
            st['contact_email'],
            st['business_name'],
        )
    )
    intro = f"Kedves <strong>{_esc(b['name'])}</strong>!<br>{_esc(headline)}"
    footer = (
        '<p style="margin:16px 0 0;font-size:13px;color:#5b4a46;text-align:center;line-height:1.55;">'
        f'Online lemondás legkésőbb {st["cancel_hours"]} órával az időpont előtt lehetséges.<br>'
        'Kérdés esetén: '
        f'<a href="tel:{_esc(st["phone"])}" style="color:#8e5a55;font-weight:600;text-decoration:none;">'
        f'{_esc(st["phone"])}</a> &bull; '
        f'<a href="mailto:{_esc(st["contact_email"])}" style="color:#8e5a55;font-weight:600;text-decoration:none;">'
        f'{_esc(st["contact_email"])}</a></p>'
    )
    html = _wrap_html(
        title=headline.split('.')[0],
        intro_html=intro,
        rows=booking_rows(b, svc_name, st),
        action_url=link,
        action_label='Foglalás megtekintése / lemondása',
        footer_html=footer,
    )
    send_mail(b['email'], '%s – %s' % (st['business_name'], headline.split('.')[0]), body, html)


def mail_admin(b, svc_name, st, headline):
    link = st['site_url'].rstrip('/') + '/admin/'
    body = (
        '%s\n\nVendég: %s, %s, %s\nMegjegyzés: %s\n\n%s\n\nKezelés: %s'
        % (
            headline,
            b['name'],
            b['phone'],
            b['email'] or '-',
            b['note'] or '-',
            booking_text(b, svc_name, st),
            link,
        )
    )
    rows = [
        ('Vendég', b['name']),
        ('Telefon', b['phone']),
        ('E-mail', b['email'] or '-'),
        ('Megjegyzés', b['note'] or '-'),
    ] + booking_rows(b, svc_name, st)
    html = _wrap_html(
        title=headline,
        intro_html='Új értesítés érkezett a foglalási rendszerből:',
        rows=rows,
        action_url=link,
        action_label='Megnyitás az admin felületen',
    )
    send_mail(st['admin_email'], '[Foglalás] ' + headline, body, html)

# --- sebességkorlátozás -----------------------------------------------------
_hits = defaultdict(deque)


def rate_limited(key, limit, window_s):
    now = time.time()
    q = _hits[key]
    while q and q[0] < now - window_s:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(now)
    return False


def client_ip():
    return (request.headers.get('X-Forwarded-For', request.remote_addr) or '').split(',')[0].strip()


def err(msg, code=400):
    return jsonify({'error': msg}), code


def row_dict(r):
    return {k: r[k] for k in r.keys()}


# ----------------------------------------------------------------------------
# 3) NYILVÁNOS API
# ----------------------------------------------------------------------------
@app.after_request
def security_headers(resp):
    if request.path.startswith('/api/'):
        resp.headers['Cache-Control'] = 'no-store'
    resp.headers['X-Content-Type-Options'] = 'nosniff'
    resp.headers['X-Frame-Options'] = 'SAMEORIGIN'
    resp.headers['Referrer-Policy'] = 'same-origin'
    return resp


@app.route('/')
def home():
    return send_from_directory(SITE, 'index.html')


@app.route('/admin')
@app.route('/admin/')
def admin_page():
    return send_from_directory(os.path.join(SITE, 'admin'), 'index.html')


def get_service(sid, only_active=True):
    try:
        sid = int(sid)
    except (TypeError, ValueError):
        return None
    sql = 'SELECT * FROM services WHERE id=?' + (' AND active=1' if only_active else '')
    return db().execute(sql, (sid,)).fetchone()


@app.get('/api/config')
def api_config():
    st = get_settings()
    svcs = [
        row_dict(r)
        for r in db().execute(
            'SELECT id,slug,name,category,description,duration_min,duration_text,price_ft '
            'FROM services WHERE active=1 ORDER BY sort,id'
        )
    ]
    return jsonify({
        'business': {
            'name': st['business_name'],
            'address': st['studio_address'],
            'phone': st['phone'],
            'email': st['contact_email'],
        },
        'services': svcs,
        'max_advance_days': int(st['max_advance_days']),
        'cancel_hours': int(st['cancel_hours']),
        'auto_confirm_studio': st['auto_confirm_studio'] == '1',
    })


@app.get('/api/availability/month')
def api_month():
    svc = get_service(request.args.get('service'))
    loc = request.args.get('location', 'studio')
    if not svc or loc not in ('studio', 'house'):
        return err('Hibás szolgáltatás vagy helyszín.')
    try:
        y, m = [int(x) for x in request.args.get('month', '').split('-')]
        first = date(y, m, 1)
    except ValueError:
        return err('Hibás hónap (ÉÉÉÉ-HH).')
    st, con, n = get_settings(), db(), now_local()
    today = n.date()
    last_ok = today + timedelta(days=int(st['max_advance_days']))
    days, d = {}, first
    while d.month == m:
        if today <= d <= last_ok:
            c = len(day_slots(con, st, svc, loc, d, n))
            if c:
                days[d.isoformat()] = c
        d += timedelta(days=1)
    return jsonify({'days': days})
