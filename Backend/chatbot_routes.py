"""Nyilvános, csak olvasó chatbot API; a meglévő Flask appba illeszkedik."""
import os
import re
import time
from collections import deque
from threading import Lock, BoundedSemaphore
from flask import request, jsonify
from chatbot_ai import generate_reply, AIUnavailable

_lock = Lock()
_hits = deque()
_active = BoundedSemaphore(3)
# Szándékosan nem bízunk a kliens által megadott X-Forwarded-For fejlécben.
# Egyszerű, folyamatonkénti korlát: 8 kérés/IP/perc, 30 összes/perc.
def limited(ip):
    with _lock:
        now = time.monotonic()
        while _hits and _hits[0][0] <= now - 60:
            _hits.popleft()
        if len(_hits) >= 30 or sum(1 for _, addr in _hits if addr == ip) >= 8:
            return True
        _hits.append((now, ip))
        return False


def error(message, status):
    return jsonify(error=message), status


def register_chatbot(app, public_config):
    @app.post('/api/chatbot')
    def chatbot():
        # Csak azonos eredetű böngészős hívás; a JSON szükséges.
        if request.headers.get('Sec-Fetch-Site') == 'cross-site':
            return error('A kérés nem engedélyezett.', 403)
        origin = request.headers.get('Origin')
        if origin and origin.rstrip('/') != request.host_url.rstrip('/'):
            return error('A kérés nem engedélyezett.', 403)
        if request.content_length is None or request.content_length > 24000:
            return error('Túl nagy vagy hiányos kérés.', 413)
        body = request.get_json(silent=True)
        if not isinstance(body, dict) or set(body) != {'messages'}:
            return error('Érvénytelen kérés.', 400)
        messages = body['messages']
        if not isinstance(messages, list) or not 1 <= len(messages) <= 7 or len(messages) % 2 != 1:
            return error('Érvénytelen beszélgetés.', 400)
        clean = []
        for i, msg in enumerate(messages):
            role = 'user' if i % 2 == 0 else 'assistant'
            if not isinstance(msg, dict) or set(msg) != {'role', 'content'} or msg['role'] != role:
                return error('Érvénytelen üzenet.', 400)
            text = msg['content']
            if not isinstance(text, str) or not text.strip() or len(text) > (500 if role == 'user' else 2000):
                return error('Az üzenet üres vagy túl hosszú.', 400)
            # Egyszerű szűrő, nem teljes körű személyesadat-felismerés.
            if role == 'user' and (re.search(r'\b[^\s@]+@[^\s@]+\.[^\s@]+', text) or re.search(r'(?:\+36|06)[\s\d()/.-]{7,}', text)):
                return error('Kérjük, ne adj meg személyes adatot a chatben.', 400)
            clean.append({'role': role, 'content': text.strip()})
        if not os.environ.get('OPENAI_API_KEY', '').strip():
            return error('Az AI asszisztens jelenleg nem elérhető. Használd a kapcsolat vagy foglalás menüpontot.', 503)
        if limited(request.remote_addr or 'unknown') or not _active.acquire(blocking=False):
            return error('Túl sok kérés. Próbáld újra egy perc múlva.', 429)
        try:
            # Meglévő /api/config adatszerkezet, nincs hozzáférés foglalásokhoz.
            data = public_config().get_json()
            reply = generate_reply(clean, data)
            return jsonify(reply=reply, mode='ai')
        except AIUnavailable:
            return error('Az AI válasz most nem érkezett meg. Próbáld újra később, vagy keresd Dórát.', 503)
        finally:
            _active.release()
