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

