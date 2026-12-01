/* Foglalás megtekintése / lemondása (lemondas.html). A foglalást a ?token=... azonosítja. */
(function () {
  'use strict';
  var box = document.getElementById('box');
  var token = new URLSearchParams(location.search).get('token');
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function api(p, o) {
    return fetch(p, o).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Hiba történt.'); return j; }); });
  }
  function show(b) {
    var where = b.location === 'studio' ? 'Stúdióban: ' + esc(b.studio_address) : 'Házhoz megyek: ' + esc(b.address);
    var h = '<div class="summary"><p><b>' + esc(b.service) + '</b></p><p>Időpont: ' + esc(b.start_at.replace(/-/g, '. ').replace(' ', '. ')) + '</p><p>' + where + '</p>' +
      '<p>Ár: ' + String(b.price_ft).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' Ft</p><p>Állapot: <b>' + esc(b.status_text) + '</b></p></div>';
    if (b.can_cancel) {
      h += '<button class="btn bad" id="cancel">Foglalás lemondása</button>';
    } else if (b.status === 'cancelled') {
      h += '<div class="msg info">Ez a foglalás le van mondva.</div>';
    } else {
      h += '<div class="msg info">Online lemondás az időpont előtt legalább ' + b.cancel_hours + ' órával lehetséges. Kérjük, hívj minket: <b>' + esc(b.phone) + '</b>.</div>';
    }
    h += '<div id="out"></div>';
    box.innerHTML = h;
    var c = document.getElementById('cancel');
    if (c) c.addEventListener('click', function () {
      if (!confirm('Biztosan lemondod a foglalást?')) return;
      c.disabled = true;
      api('/api/bookings/' + encodeURIComponent(token) + '/cancel', { method: 'POST' })
        .then(function () { box.innerHTML = '<div class="msg okmsg">A foglalásodat lemondtuk. Köszönjük, hogy jelezted!</div><a class="btn" href="foglalas.html">Új időpont foglalása</a>'; })
        .catch(function (e) { c.disabled = false; document.getElementById('out').innerHTML = '<div class="msg err">' + esc(e.message) + '</div>'; });
    });
  }
  if (!token) { box.innerHTML = '<div class="msg err">Hiányzik a foglalás azonosítója. Használd az e-mailben kapott linket.</div>'; return; }
  api('/api/bookings/' + encodeURIComponent(token)).then(show).catch(function (e) { box.innerHTML = '<div class="msg err">' + esc(e.message) + '</div>'; });
})();
