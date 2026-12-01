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
    
# AI chatbot: csak a nyilvanos konfiguraciot olvassa.
from chatbot_routes import register_chatbot
register_chatbot(app, api_config)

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


@app.get('/api/availability')
def api_day():
    svc = get_service(request.args.get('service'))
    loc = request.args.get('location', 'studio')
    if not svc or loc not in ('studio', 'house'):
        return err('Hibás szolgáltatás vagy helyszín.')
    try:
        d = date.fromisoformat(request.args.get('date', ''))
    except ValueError:
        return err('Hibás dátum.')
    st, n = get_settings(), now_local()
    if d < n.date() or d > n.date() + timedelta(days=int(st['max_advance_days'])):
        return jsonify({'slots': []})
    return jsonify({'slots': day_slots(db(), st, svc, loc, d, n)})


EMAIL_RE = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
PHONE_RE = re.compile(r'^[+0-9 ()/\-]{7,20}$')


def clean_contact(d, need_email):
    name = str(d.get('name', '')).strip()
    phone = str(d.get('phone', '')).strip()
    email = str(d.get('email', '')).strip()
    note = str(d.get('note', '')).strip()[:500]
    if not 2 <= len(name) <= 80:
        return None, 'Kérjük, add meg a nevedet.'
    if not PHONE_RE.match(phone):
        return None, 'Kérjük, érvényes telefonszámot adj meg.'
    if (need_email or email) and not EMAIL_RE.match(email):
        return None, 'Kérjük, érvényes e-mail címet adj meg.'
    return (name, phone, email, note), None


def create_booking(d, source, ignore_notice=False, status=None, consent=True):
    con, st = db(), get_settings()
    svc = get_service(d.get('service_id'))
    loc = d.get('location', 'studio')
    if not svc or loc not in ('studio', 'house'):
        return None, 'Hibás szolgáltatás vagy helyszín.', 400
    contact, e = clean_contact(d, need_email=(source == 'web'))
    if e:
        return None, e, 400
    name, phone, email, note = contact
    address = str(d.get('address', '')).strip()[:200]
    if loc == 'house' and len(address) < 5:
        return None, 'Házhoz menésnél kérjük, add meg a címet.', 400
    try:
        day = date.fromisoformat(str(d.get('date', '')))
        t = str(d.get('time', ''))
        start = datetime.combine(day, datetime.min.time()) + timedelta(minutes=hm(t))
    except (ValueError, TypeError):
        return None, 'Hibás dátum vagy időpont.', 400
    n = now_local()
    if not ignore_notice and day > n.date() + timedelta(days=int(st['max_advance_days'])):
        return None, 'Ilyen távoli időpontra még nem lehet foglalni.', 400
    end = start + timedelta(minutes=int(svc['duration_min']))
    if status is None:
        status = 'confirmed' if (loc == 'studio' and st['auto_confirm_studio'] == '1') else 'pending'
    token = secrets.token_urlsafe(24)
    con.execute('BEGIN IMMEDIATE')
    try:
        if t not in day_slots(con, st, svc, loc, day, n, ignore_notice=ignore_notice):
            con.execute('ROLLBACK')
            return None, 'Ez az időpont már nem szabad. Kérjük, válassz másikat.', 409
        cur = con.execute(
            'INSERT INTO bookings(token,service_id,start_at,end_at,location,address,name,phone,email,note,'
            'status,price_ft,source,consent_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            (
                token,
                svc['id'],
                start.strftime('%Y-%m-%d %H:%M'),
                end.strftime('%Y-%m-%d %H:%M'),
                loc,
                address,
                name,
                phone,
                email,
                note,
                status,
                svc['price_ft'],
                source,
                n.strftime('%Y-%m-%d %H:%M') if consent else None,
                n.strftime('%Y-%m-%d %H:%M'),
            ),
        )
        con.execute('COMMIT')
    except Exception:
        con.execute('ROLLBACK')
        raise
    b = con.execute('SELECT * FROM bookings WHERE id=?', (cur.lastrowid,)).fetchone()
    return (b, svc, st), None, 201


@app.post('/api/bookings')
def api_book():
    if rate_limited('book:' + client_ip(), 8, 3600):
        return err('Túl sok próbálkozás. Kérjük, próbáld újra később, vagy hívj minket.', 429)
    d = request.get_json(silent=True) or {}
    if d.get('website'):
        return jsonify({'ok': True, 'status': 'pending', 'token': ''})
    if not d.get('consent'):
        return err('A foglaláshoz el kell fogadnod az ÁSZF-et és az adatkezelési tájékoztatót.')
    res, msg, code = create_booking(d, 'web')
    if not res:
        return err(msg, code)
    b, svc, st = res
    if b['status'] == 'confirmed':
        mail_customer(b, svc['name'], st, 'Foglalásodat visszaigazoljuk. Köszönjük, hogy minket választottál!')
    else:
        mail_customer(b, svc['name'], st, 'Foglalásod megérkezett. Hamarosan visszajelzünk, amint jóváhagytuk.')
    mail_admin(b, svc['name'], st, 'Új foglalás: %s, %s' % (b['name'], b['start_at']))
    return jsonify({
        'ok': True,
        'token': b['token'],
        'status': b['status'],
        'start_at': b['start_at'],
        'end_at': b['end_at'],
        'service': svc['name'],
    }), 201


def booking_by_token(token):
    return db().execute(
        'SELECT b.*, s.name AS service_name FROM bookings b JOIN services s ON s.id=b.service_id WHERE b.token=?',
        (token,),
    ).fetchone()


def hours_until(b):
    return (datetime.strptime(b['start_at'], '%Y-%m-%d %H:%M') - now_local()).total_seconds() / 3600


@app.get('/api/bookings/<token>')
def api_booking_get(token):
    b, st = booking_by_token(token), get_settings()
    if not b:
        return err('A foglalás nem található.', 404)
    can = b['status'] in ('pending', 'confirmed') and hours_until(b) >= int(st['cancel_hours'])
    return jsonify({
        'service': b['service_name'],
        'start_at': b['start_at'],
        'end_at': b['end_at'],
        'location': b['location'],
        'address': b['address'],
        'name': b['name'],
        'status': b['status'],
        'status_text': STATUS_HU[b['status']],
        'price_ft': b['price_ft'],
        'can_cancel': can,
        'cancel_hours': int(st['cancel_hours']),
        'studio_address': st['studio_address'],
        'phone': st['phone'],
    })


@app.post('/api/bookings/<token>/cancel')
def api_booking_cancel(token):
    if rate_limited('cancel:' + client_ip(), 20, 3600):
        return err('Túl sok próbálkozás.', 429)
    b, st, con = booking_by_token(token), get_settings(), db()
    if not b:
        return err('A foglalás nem található.', 404)
    if b['status'] not in ('pending', 'confirmed'):
        return err('Ez a foglalás már nem mondható le.')
    if hours_until(b) < int(st['cancel_hours']):
        return err(
            'Online lemondás csak %s órával az időpont előtt lehetséges. Kérjük, hívj minket: %s'
            % (st['cancel_hours'], st['phone']),
            403,
        )
    con.execute(
        "UPDATE bookings SET status='cancelled', cancelled_at=?, cancel_reason='A vendég lemondta' WHERE id=?",
        (now_local().strftime('%Y-%m-%d %H:%M'), b['id']),
    )
    b2 = con.execute('SELECT * FROM bookings WHERE id=?', (b['id'],)).fetchone()
    mail_customer(b2, b['service_name'], st, 'Foglalásodat lemondtuk, ahogy kérted.')
    mail_admin(b2, b['service_name'], st, 'LEMONDÁS: %s, %s' % (b['name'], b['start_at']))
    return jsonify({'ok': True})


@app.get('/api/bookings/<token>/ics')
def api_booking_ics(token):
    b = booking_by_token(token)
    if not b:
        return err('A foglalás nem található.', 404)
    st = get_settings()
    f = lambda s: s.replace('-', '').replace(':', '').replace(' ', 'T') + '00'
    where = st['studio_address'] if b['location'] == 'studio' else b['address']
    ics = (
        'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Dora Makeup//HU\r\nBEGIN:VEVENT\r\n'
        f'UID:{b["token"][:12]}@dora-makeup\r\n'
        f'DTSTAMP:{datetime.utcnow().strftime("%Y%m%dT%H%M%SZ")}\r\n'
        f'DTSTART:{f(b["start_at"])}\r\nDTEND:{f(b["end_at"])}\r\n'
        f'SUMMARY:Dóra Makeup – {b["service_name"]}\r\nLOCATION:{where}\r\n'
        'END:VEVENT\r\nEND:VCALENDAR\r\n'
    )
    return Response(
        ics,
        mimetype='text/calendar',
        headers={'Content-Disposition': 'attachment; filename=idopont.ics'},
    )


# ----------------------------------------------------------------------------
# 4) ADMIN API
# ----------------------------------------------------------------------------
def admin_required(fn):
    @wraps(fn)
    def wrapper(*a, **k):
        if not session.get('admin'):
            return err('Nincs bejelentkezve.', 401)
        if request.method != 'GET' and request.headers.get('X-Dora') != '1':
            return err('Érvénytelen kérés.', 403)
        return fn(*a, **k)

    return wrapper


@app.post('/api/admin/login')
def adm_login():
    if rate_limited('login:' + client_ip(), 8, 900):
        return err('Túl sok próbálkozás. Várj 15 percet.', 429)
    d = request.get_json(silent=True) or {}
    pw, user = str(d.get('password', '')), str(d.get('username', ''))
    ok_user = hmac.compare_digest(user.strip().lower().encode(), ADMIN_USER.lower().encode())
    ok_pw = hmac.compare_digest(pw.encode(), ADMIN_PASSWORD.encode())
    if ok_user and ok_pw:
        session.clear()
        session['admin'] = True
        session.permanent = True
        return jsonify({'ok': True})
    return err('Hibás felhasználónév vagy jelszó.', 401)


@app.post('/api/admin/logout')
def adm_logout():
    session.clear()
    return jsonify({'ok': True})


@app.get('/api/admin/me')
def adm_me():
    return jsonify({'admin': bool(session.get('admin')), 'default_password': weak_password()})


def booking_row_public(r):
    d = row_dict(r)
    d.pop('token', None)
    return d


@app.get('/api/admin/bookings')
@admin_required
def adm_bookings():
    a = request.args
    sql = 'SELECT b.*, s.name AS service_name FROM bookings b JOIN services s ON s.id=b.service_id WHERE 1=1'
    p = []
    if a.get('status'):
        sql += ' AND b.status=?'
        p.append(a['status'])
    frm = a.get('from', now_local().date().isoformat())
    if frm:
        sql += ' AND substr(b.start_at,1,10)>=?'
        p.append(frm)
    if a.get('to'):
        sql += ' AND substr(b.start_at,1,10)<=?'
        p.append(a['to'])
    if a.get('q'):
        sql += ' AND (b.name LIKE ? OR b.phone LIKE ? OR b.email LIKE ?)'
        p += ['%' + a['q'] + '%'] * 3
    sql += ' ORDER BY b.start_at'
    rows = [booking_row_public(r) for r in db().execute(sql, p)]
    pending = db().execute(
        "SELECT COUNT(*) c FROM bookings WHERE status='pending' AND substr(start_at,1,10)>=?",
        (now_local().date().isoformat(),),
    ).fetchone()['c']
    return jsonify({'bookings': rows, 'pending_total': pending})


@app.get('/api/admin/bookings.csv')
@admin_required
def adm_bookings_csv():
    out = io.StringIO()
    w = csv.writer(out, delimiter=';')
    w.writerow([
        'Kezdés', 'Vége', 'Szolgáltatás', 'Helyszín', 'Cím',
        'Név', 'Telefon', 'E-mail', 'Állapot', 'Ár (Ft)', 'Megjegyzés',
    ])
    for r in db().execute(
        'SELECT b.*, s.name AS sn FROM bookings b JOIN services s ON s.id=b.service_id ORDER BY b.start_at'
    ):
        w.writerow([
            r['start_at'], r['end_at'], r['sn'], r['location'], r['address'],
            r['name'], r['phone'], r['email'], STATUS_HU[r['status']], r['price_ft'], r['note'],
        ])
    return Response(
        '\ufeff' + out.getvalue(),
        mimetype='text/csv',
        headers={'Content-Disposition': 'attachment; filename=foglalasok.csv'},
    )


@app.post('/api/admin/bookings')
@admin_required
def adm_booking_create():
    d = request.get_json(silent=True) or {}
    res, msg, code = create_booking(d, 'admin', ignore_notice=True, status=d.get('status', 'confirmed'), consent=False)
    if not res:
        return err(msg, code)
    b, svc, st = res
    if b['email'] and d.get('notify'):
        mail_customer(b, svc['name'], st, 'Időpontodat rögzítettük.')
    return jsonify({'ok': True, 'id': b['id']}), 201


@app.patch('/api/admin/bookings/<int:bid>')
@admin_required
def adm_booking_patch(bid):
    d = request.get_json(silent=True) or {}
    con, st = db(), get_settings()
    b = con.execute(
        'SELECT b.*, s.name AS sn FROM bookings b JOIN services s ON s.id=b.service_id WHERE b.id=?',
        (bid,),
    ).fetchone()
    if not b:
        return err('Nem található.', 404)
    status = d.get('status', b['status'])
    if status not in STATUS_HU:
        return err('Hibás állapot.')
    note = str(d.get('note', b['note']))[:500]
    reason = str(d.get('reason', ''))[:200]
    cancelled_at = (
        now_local().strftime('%Y-%m-%d %H:%M')
        if status == 'cancelled' and b['status'] != 'cancelled'
        else b['cancelled_at']
    )
    con.execute(
        'UPDATE bookings SET status=?, note=?, cancelled_at=?, cancel_reason=? WHERE id=?',
        (status, note, cancelled_at, reason or b['cancel_reason'], bid),
    )
    b2 = con.execute('SELECT * FROM bookings WHERE id=?', (bid,)).fetchone()
    if d.get('notify') and b2['email'] and status != b['status']:
        if status == 'confirmed':
            mail_customer(b2, b['sn'], st, 'Foglalásodat visszaigazoltuk. Várunk szeretettel!')
        elif status == 'cancelled':
            mail_customer(
                b2, b['sn'], st,
                'Sajnáljuk, de az időpontot le kellett mondanunk.' + (' Ok: %s' % reason if reason else ''),
            )
    return jsonify({'ok': True})


@app.delete('/api/admin/bookings/<int:bid>')
@admin_required
def adm_booking_delete(bid):
    db().execute('DELETE FROM bookings WHERE id=?', (bid,))
    return jsonify({'ok': True})


# --- szolgáltatások -----------------------------------------------------------
def service_fields(d):
    try:
        out = {
            'name': str(d['name']).strip()[:100],
            'category': d.get('category', 'smink'),
            'description': str(d.get('description', ''))[:400],
            'duration_min': int(d['duration_min']),
            'duration_text': str(d.get('duration_text', ''))[:40],
            'price_ft': int(d['price_ft']),
            'active': 1 if d.get('active', True) else 0,
            'sort': int(d.get('sort', 0)),
        }
    except (KeyError, ValueError, TypeError):
        return None
    if not out['name'] or out['category'] not in ('smink', 'tanacsadas') or not 5 <= out['duration_min'] <= 600 or out['price_ft'] < 0:
        return None
    return out


@app.get('/api/admin/services')
@admin_required
def adm_services():
    return jsonify({'services': [row_dict(r) for r in db().execute('SELECT * FROM services ORDER BY sort,id')]})


@app.post('/api/admin/services')
@admin_required
def adm_service_create():
    f = service_fields(request.get_json(silent=True) or {})
    if not f:
        return err('Hibás adatok (név, perc, ár kötelező).')
    slug = re.sub(r'[^a-z0-9]+', '-', f['name'].lower()).strip('-') or 'szolgaltatas'
    slug += '-' + secrets.token_hex(2)
    db().execute(
        'INSERT INTO services(slug,name,category,description,duration_min,duration_text,price_ft,active,sort) '
        'VALUES (?,?,?,?,?,?,?,?,?)',
        (
            slug, f['name'], f['category'], f['description'],
            f['duration_min'], f['duration_text'], f['price_ft'], f['active'], f['sort'],
        ),
    )
    return jsonify({'ok': True}), 201


@app.put('/api/admin/services/<int:sid>')
@admin_required
def adm_service_update(sid):
    f = service_fields(request.get_json(silent=True) or {})
    if not f:
        return err('Hibás adatok (név, perc, ár kötelező).')
    db().execute(
        'UPDATE services SET name=?,category=?,description=?,duration_min=?,duration_text=?,price_ft=?,active=?,sort=? WHERE id=?',
        (
            f['name'], f['category'], f['description'], f['duration_min'],
            f['duration_text'], f['price_ft'], f['active'], f['sort'], sid,
        ),
    )
    return jsonify({'ok': True})


@app.get('/api/admin/availability')
@admin_required
def adm_availability():
    svc = get_service(request.args.get('service'), only_active=False)
    loc = request.args.get('location', 'studio')
    try:
        d = date.fromisoformat(request.args.get('date', ''))
    except ValueError:
        return err('Hibás dátum.')
    if not svc or loc not in ('studio', 'house'):
        return err('Hibás szolgáltatás vagy helyszín.')
    return jsonify({'slots': day_slots(db(), get_settings(), svc, loc, d, ignore_notice=True)})
