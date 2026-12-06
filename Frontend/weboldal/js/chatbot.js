/* Dóra Makeup AI – nincs API-kulcs a böngészőben. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('dm-chat');
  if (!root) return;
  const panel = $('dm-chat-panel'), launch = $('dm-chat-open'), close = $('dm-chat-close');
  const log = $('dm-chat-log'), status = $('dm-chat-status'), form = $('dm-chat-form');
  const input = $('dm-chat-input'), send = $('dm-chat-send');
  let history = [], busy = false;
  function toggle(open) {
    panel.hidden = !open;
    launch.setAttribute('aria-expanded', String(open));
    launch.setAttribute('aria-label', open ? 'AI asszisztens bezárása' : 'AI asszisztens megnyitása');
    (open ? (busy ? close : input) : launch).focus();
  }
  launch.addEventListener('click', () => toggle(panel.hidden));
  close.addEventListener('click', () => toggle(false));
  $('dm-chat-contact').addEventListener('click', () => toggle(false));
  root.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) toggle(false); });
  function bubble(text, role) {
    const p = document.createElement('p');
    p.className = 'dm-chat-bubble ' + (role === 'user' ? 'dm-chat-user' : 'dm-chat-bot');
    p.textContent = text; // Az AI és a felhasználó szövege nem HTML.
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }
  function setBusy(value) {
    busy = value;
    send.disabled = input.disabled = value;
    form.setAttribute('aria-busy', String(value));
    root.querySelectorAll('[data-question], #dm-chat-reset').forEach(button => { button.disabled = value; });
  }
  // Az API legfeljebb 7 üzenetet és 24 000 bájtot fogad. A teljes beszélgetéspárokat
  // távolítjuk el, hogy a szerepek sorrendje mindig érvényes maradjon.
  function requestBody(text) {
    const messages = [...history.slice(-6), {role:'user', content:text}];
    let body = JSON.stringify({messages});
    while (messages.length > 1 && new TextEncoder().encode(body).length > 24000) {
      messages.splice(0, 2);
      body = JSON.stringify({messages});
    }
    return {messages, body};
  }
  async function ask(raw) {
    const text = raw.trim();
    if (busy) return;
    if (!text || text.length > 500) { status.textContent = 'Kérjük, írj be 1–500 karaktert.'; return; }
    if (location.protocol === 'file:' || location.hostname.endsWith('github.io')) {
      status.textContent = 'Az AI-hoz a Flask szerveren megnyitott weboldal szükséges.';
      return;
    }
    const user = bubble(text, 'user');
    input.value = '';
    setBusy(true);
    status.textContent = 'Az AI válaszol…';
    // A kérés idején is legyen elérhető a bezárás és a beszélgetési napló.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const {messages, body} = requestBody(text);
      const res = await fetch('/api/chatbot', {method:'POST', headers:{'Content-Type':'application/json', 'Accept':'application/json'}, body, signal:controller.signal, cache:'no-store'});
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const fallback = res.status === 429 ? 'Túl sok kérés. Próbáld újra egy perc múlva.'
          : res.status === 404 ? 'A chatbot szerveroldali végpontja nem érhető el.'
          : res.status === 413 ? 'Túl hosszú beszélgetés. Indíts új chatet.'
          : 'A chatbot jelenleg nem elérhető.';
        throw new Error(data && typeof data.error === 'string' ? data.error : fallback);
      }
      if (!data || data.mode !== 'ai' || typeof data.reply !== 'string' || !data.reply.trim() || Array.from(data.reply).length > 2000)
        throw new Error('A chatbot nem megfelelő választ kapott a szervertől. Próbáld újra.');
      bubble(data.reply, 'assistant');
      history = [...messages, {role:'assistant', content:data.reply}].slice(-6);
      status.textContent = '';
    } catch (error) {
      user.remove();
      input.value = text;
      status.textContent = error.name === 'AbortError' ? 'A válasz túl sokáig tartott. Próbáld újra.' : (error instanceof TypeError ? 'Kapcsolati hiba. Próbáld újra.' : error.message);
    } finally {
      clearTimeout(timer);
      setBusy(false);
      // Ne lopjuk el a fókuszt, ha a látogató közben a weboldal más részére lépett.
      if (!panel.hidden && (root.contains(document.activeElement) || document.activeElement === document.body)) input.focus();
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); ask(input.value); });
  root.querySelectorAll('[data-question]').forEach(button => button.addEventListener('click', () => ask(button.dataset.question)));
  $('dm-chat-reset').addEventListener('click', () => {
    if (busy) return;
    history = [];
    while (log.children.length > 1) log.lastElementChild.remove();
    status.textContent = ''; input.value = ''; input.focus();
  });
  root.hidden = false;
})();
