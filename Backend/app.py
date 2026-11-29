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