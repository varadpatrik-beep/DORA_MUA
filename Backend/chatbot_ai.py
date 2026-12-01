"""Valódi OpenAI Responses API hívás, szerveroldalon, extra csomag nélkül."""
import json
import os
from urllib.request import Request, urlopen
from chatbot_knowledge import instructions


class AIUnavailable(Exception):
    pass


def generate_reply(messages, public_data):
    key = os.environ.get('OPENAI_API_KEY', '').strip()
    if not key:
        raise AIUnavailable('missing configuration')
    payload = {
        'model': os.environ.get('OPENAI_CHAT_MODEL', 'gpt-6-luna'),
        'reasoning': {'effort': 'none'},
        'instructions': instructions(public_data),
        'input': messages,
        'max_output_tokens': 400,
        'store': False,
    }
    req = Request('https://api.openai.com/v1/responses',
                  data=json.dumps(payload).encode('utf-8'),
                  headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'},
                  method='POST')
    try:
        with urlopen(req, timeout=20) as res:
            data = json.loads(res.read(1024 * 1024))
        text = '\n'.join(part['text'] for item in data.get('output', [])
                         if item.get('type') == 'message'
                         for part in item.get('content', [])
                         if part.get('type') == 'output_text').strip()
        if data.get('status') != 'completed' or not text:
            raise AIUnavailable('no completed answer')
        return text[:2000]
    except (OSError, ValueError, KeyError, TypeError) as exc:
        raise AIUnavailable('provider unavailable') from exc
