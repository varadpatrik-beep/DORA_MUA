/* Kliensoldali ellenőrzés; a backend validációját nem helyettesíti. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const submit = $('submit');
  if (!submit) return;
  const fields = ['address', 'name', 'phone', 'email', 'consent'].map($);
  const summary = $('formErr');
  function error(field, message) {
    const id = field.id + '-validation';
    let hint = $(id);
    if (!hint) {
      hint = document.createElement('p');
      hint.id = id;
      hint.className = 'validation-hint';
      (field.id === 'consent' ? field.closest('label') : field).after(hint);
    }
    hint.textContent = message;
    hint.hidden = !message;
    const desc = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(x => x && x !== id);
    if (message) { desc.push(id); field.setAttribute('aria-invalid', 'true'); }
    else field.removeAttribute('aria-invalid');
    if (desc.length) field.setAttribute('aria-describedby', desc.join(' '));
    else field.removeAttribute('aria-describedby');
  }
  fields.forEach(field => {
    field.addEventListener('input', () => error(field, ''));
    field.addEventListener('change', () => error(field, ''));
  });
  ['zip', 'city'].forEach(id => $(id).addEventListener('input', () => error($('address'), '')));
  submit.addEventListener('click', event => {
    fields.forEach(field => error(field, ''));
    if ($('s4').classList.contains('locked')) { event.preventDefault(); event.stopImmediatePropagation(); return; }
    const issues = [];
    const check = (id, valid, message) => { if (!valid) issues.push([$(id), message]); };
    if (!$('houseBox').hidden) {
      // A booking.js automatikusan előtöltheti az irányítószámot és települést.
      // Ez önmagában még nem kiszállási cím; a kézzel megadott teljes cím is elfogadható.
      const address = $('address').value.trim();
      const normalize = value => value.trim().replace(/\s+/g, ' ').toLocaleLowerCase('hu');
      const zip = $('zip').value.trim(), city = $('city').value.trim();
      const normalized = normalize(address).replace(/[,;\s]+$/, '');
      const prefix = normalize([zip, city].filter(Boolean).join(' '));
      const prefixOnly = [prefix, normalize(zip), normalize(city)].filter(Boolean).includes(normalized);
      const suffix = prefix && normalize(address).startsWith(prefix + ',')
        ? normalize(address).slice(prefix.length + 1).trim() : normalized;
      check('address', address.length >= 5 && !prefixOnly && suffix.length >= 3,
        'Kérjük, add meg az utcát és a házszámot is a kiszállási címhez.');
    }
    check('name', $('name').value.trim().length >= 2 && $('name').value.trim().length <= 80, 'Kérjük, legalább 2 karakteres nevet adj meg.');
    const phone = $('phone').value.trim();
    check('phone', /^[+0-9 ()/\-]{7,20}$/.test(phone) && /\d{7,}/.test(phone.replace(/\D/g, '')), 'Kérjük, érvényes telefonszámot adj meg.');
    check('email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test($('email').value.trim()) && $('email').value.trim().length <= 120, 'Kérjük, érvényes e-mail címet adj meg.');
    check('consent', $('consent').checked, 'A foglaláshoz fogadd el az ÁSZF-et és az adatkezelési tájékoztatót.');
    if (!issues.length) { summary.hidden = true; summary.textContent = ''; return; }
    event.preventDefault(); event.stopImmediatePropagation();
    issues.forEach(([field, message]) => error(field, message));
    summary.textContent = 'Kérjük, javítsd a megjelölt mezőket, majd próbáld újra.';
    summary.hidden = false;
    issues[0][0].focus();
  }, true);
  // A vizuálisan zárolt lépések billentyűzettel se legyenek elérhetők.
  document.querySelectorAll('.step').forEach(step => {
    const sync = () => { const locked = step.classList.contains('locked'); step.inert = locked; };
    sync(); new MutationObserver(sync).observe(step, {attributes:true, attributeFilter:['class']});
  });
  const done = $('done');
  new MutationObserver(() => { if (!done.hidden) $('doneTitle').focus(); }).observe(done, {attributes:true, attributeFilter:['hidden']});
})();
