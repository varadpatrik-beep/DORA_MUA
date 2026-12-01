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
    (open ? input : launch).focus();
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
  async function ask(raw) {
    const text = raw.trim();
    if (busy || !text || text.length > 500) return;
    if (location.protocol === 'file:' || location.hostname.endsWith('github.io')) {
      status.textContent = 'Az AI-hoz a Flask szerveren megnyitott weboldal szükséges.';
      return;
    }
    const user = bubble(text, 'user');
    input.value = '';
    setBusy(true);
    status.textContent = 'Az AI válaszol…';
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const messages = [...history.slice(-6), {role:'user', content:text}];
      const res = await fetch('/api/chatbot', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({messages}), signal:controller.signal, cache:'no-store'});
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.mode !== 'ai' || typeof data.reply !== 'string' || !data.reply.trim()) throw new Error(typeof data.error === 'string' ? data.error : 'A chatbot jelenleg nem elérhető.');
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
      if (!panel.hidden) input.focus();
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
