/* ==========================================================
   Foglalóoldal működése (foglalas.html)
   Lépések: 1) szolgáltatás  2) helyszín  3) dátum + időpont  4) adatok  → foglalás elküldése
   A szerverrel az /api/... címeken beszélget (lásd Backend/app.py).
   ========================================================== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var S = { cfg: null, service: null, loc: null, month: null, date: null, time: null, days: {}, places: [], manualAddress: false };

  var MONTHS = ['január','február','március','április','május','június','július','augusztus','szeptember','október','november','december'];
  var DOW = ['H','K','Sze','Cs','P','Szo','V'];

  function ft(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' Ft'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }

  /* ---------- API ---------- */
  function api(path, opt) {
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || 'Hiba történt.'); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  /* ---------- HU.txt -> telepulesek.json ---------- */
  fetch('data/telepulesek.json')
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (list) { S.places = Array.isArray(list) ? list : []; })
    .catch(function () { S.places = []; });

  function setCityOptions(matches) {
    var dl = $('cityList');
    if (!dl) return;
    dl.innerHTML = matches.map(function (m) {
      return '<option value="' + esc(m.city) + '" label="' + esc(m.zip + ' – ' + m.city + (m.county ? ' (' + m.county + ')' : '')) + '"></option>';
    }).join('');
  }

  function updateGeoInfo(text) {
    var g = $('geoInfo');
    if (!g) return;
    g.textContent = text || '';
    g.hidden = !text;
  }

  function syncFullAddress() {
    if (S.manualAddress) return;
    var zipEl = $('zip'), cityEl = $('city'), addrEl = $('address');
    if (!zipEl || !cityEl || !addrEl) return;
    var z = zipEl.value.trim();
    var c = cityEl.value.trim();
    var prefix = (z && c) ? (z + ' ' + c) : (z || c);
    var street = addrEl.dataset.street || '';
    addrEl.value = prefix && street ? (prefix + ', ' + street) : (prefix || street);
  }

  function onZipInput() {
    var zipEl = $('zip'), cityEl = $('city');
    if (!zipEl || !cityEl) return;
    var clean = zipEl.value.replace(/\D/g, '').slice(0, 4);
    zipEl.value = clean;
    S.manualAddress = false;

    if (clean.length < 4) {
      setCityOptions([]);
      updateGeoInfo('');
      syncFullAddress();
      updateSummary();
      return;
    }

    var matches = S.places.filter(function (p) { return String(p.zip) === clean; });
    setCityOptions(matches);

    if (matches.length === 1) {
      cityEl.value = matches[0].city;
      updateGeoInfo(matches[0].zip + ' ' + matches[0].city + (matches[0].county ? ' (' + matches[0].county + ' vármegye)' : ''));
    } else if (matches.length > 1) {
      if (!matches.some(function (m) { return m.city === cityEl.value; })) {
        cityEl.value = matches[0].city;
      }
      updateGeoInfo('Több település/városrész tartozik a(z) ' + clean + ' irányítószámhoz – pontosítsd a település mezőben.');
    } else {
      updateGeoInfo('');
    }

    syncFullAddress();
    updateSummary();
  }

  function onCityInput() {
    var zipEl = $('zip'), cityEl = $('city');
    if (!zipEl || !cityEl) return;
    var val = cityEl.value.trim().toLowerCase();
    S.manualAddress = false;

    if (!val) {
      updateGeoInfo('');
      syncFullAddress();
      updateSummary();
      return;
    }

    var exact = S.places.filter(function (p) { return p.city.toLowerCase() === val; });
    if (exact.length === 1 && !zipEl.value) {
      zipEl.value = exact[0].zip;
    }
    if (exact.length >= 1) {
      updateGeoInfo(exact[0].city + (exact[0].county ? ' (' + exact[0].county + ' vármegye)' : ''));
    }

    syncFullAddress();
    updateSummary();
  }

  /* ---------- 1) szolgáltatások ---------- */
  function renderServices() {
    var groups = [['smink', 'Smink'], ['tanacsadas', 'Sminktanácsadás']], html = '';
    groups.forEach(function (g) {
      var list = S.cfg.services.filter(function (s) { return s.category === g[0]; });
      if (!list.length) return;
      html += '<div class="group-title">' + g[1] + '</div><div class="svc-grid">';
      list.forEach(function (s) {
        html += '<button type="button" class="choice" data-id="' + s.id + '"><b>' + esc(s.name) + '</b>' +
          '<span class="meta">' + esc(s.duration_text || (s.duration_min + ' perc')) + '</span>' +
          '<span class="meta">' + esc(s.description) + '</span><span class="price">' + ft(s.price_ft) + '</span></button>';
      });
      html += '</div>';
    });
    $('services').innerHTML = html;
  }

  $('services').addEventListener('click', function (e) {
    var b = e.target.closest('.choice'); if (!b) return;
    S.service = S.cfg.services.filter(function (s) { return String(s.id) === b.dataset.id; })[0];
    document.querySelectorAll('#services .choice').forEach(function (x) { x.classList.toggle('sel', x === b); });
    unlock('s2');
    resetDate();
    if (S.loc) loadMonth();
    updateSummary();
    scrollTo_('s2');
  });

  /* ---------- 2) helyszín ---------- */
  document.querySelectorAll('[data-loc]').forEach(function (b) {
    b.addEventListener('click', function () {
      S.loc = b.dataset.loc;
      document.querySelectorAll('[data-loc]').forEach(function (x) { x.classList.toggle('sel', x === b); });
      $('houseBox').hidden = S.loc !== 'house';
      unlock('s3');
      resetDate();
      var d = new Date(); S.month = new Date(d.getFullYear(), d.getMonth(), 1);
      loadMonth();
      updateSummary();
      scrollTo_('s3');
    });
  });

  if ($('zip')) $('zip').addEventListener('input', onZipInput);
  if ($('city')) $('city').addEventListener('input', onCityInput);
  $('address').addEventListener('input', function () {
    var zipEl = $('zip'), cityEl = $('city');
    var prefix = (zipEl && cityEl && zipEl.value.trim() && cityEl.value.trim())
      ? (zipEl.value.trim() + ' ' + cityEl.value.trim())
      : '';
    if (prefix && this.value.indexOf(prefix + ', ') === 0) {
      this.dataset.street = this.value.slice(prefix.length + 2);
      S.manualAddress = false;
    } else {
      S.manualAddress = true;
    }
    updateSummary();
  });

  /* ---------- 3) naptár ---------- */
  function resetDate() { S.date = null; S.time = null; $('slots').innerHTML = ''; $('dayTitle').textContent = 'Válassz egy napot a naptárból'; $('slotHint').textContent = ''; lock('s4'); }

  function loadMonth() {
    if (!S.service || !S.loc) return;
    var m = S.month.getFullYear() + '-' + pad(S.month.getMonth() + 1);
    api('/api/availability/month?service=' + S.service.id + '&location=' + S.loc + '&month=' + m)
      .then(function (j) { S.days = j.days; renderCal(); })
      .catch(function (e) { S.days = {}; renderCal(); showErr(e.message); });
  }

  function renderCal() {
    var y = S.month.getFullYear(), m = S.month.getMonth();
    $('monthName').textContent = y + '. ' + MONTHS[m];
    var first = new Date(y, m, 1), lead = (first.getDay() + 6) % 7, n = new Date(y, m + 1, 0).getDate();
    var html = DOW.map(function (d) { return '<div class="dow">' + d + '</div>'; }).join('');
    for (var i = 0; i < lead; i++) html += '<span class="blank"></span>';
    for (var d = 1; d <= n; d++) {
      var key = y + '-' + pad(m + 1) + '-' + pad(d), ok = !!S.days[key];
      html += '<button type="button" data-date="' + key + '" class="' + (ok ? 'ok' : '') + (S.date === key ? ' sel' : '') + '"' + (ok ? '' : ' disabled') + '>' + d + '</button>';
    }
    $('cal').innerHTML = html;
    var now = new Date(), cur = new Date(now.getFullYear(), now.getMonth(), 1);
    var maxD = new Date(); maxD.setDate(maxD.getDate() + S.cfg.max_advance_days);
    $('prev').disabled = S.month <= cur;
    $('next').disabled = new Date(y, m + 1, 1) > maxD;
  }
  $('prev').addEventListener('click', function () { S.month = new Date(S.month.getFullYear(), S.month.getMonth() - 1, 1); loadMonth(); });
  $('next').addEventListener('click', function () { S.month = new Date(S.month.getFullYear(), S.month.getMonth() + 1, 1); loadMonth(); });

  $('cal').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-date]'); if (!b || b.disabled) return;
    S.date = b.dataset.date; S.time = null; lock('s4'); renderCal(); loadSlots();
  });

  function loadSlots() {
    $('dayTitle').textContent = 'Szabad időpontok: ' + S.date.replace(/-/g, '. ') + '.';
    $('slots').innerHTML = ''; $('slotHint').textContent = 'Betöltés…';
    api('/api/availability?service=' + S.service.id + '&location=' + S.loc + '&date=' + S.date).then(function (j) {
      $('slotHint').textContent = j.slots.length ? 'A megjelölt időpont a szolgáltatás kezdési ideje.' : 'Erre a napra már nincs szabad időpont.';
      $('slots').innerHTML = j.slots.map(function (t) { return '<button type="button" class="slot" data-t="' + t + '">' + t + '</button>'; }).join('');
    }).catch(function (e) { $('slotHint').textContent = e.message; });
  }

  $('slots').addEventListener('click', function (e) {
    var b = e.target.closest('.slot'); if (!b) return;
    S.time = b.dataset.t;
    document.querySelectorAll('.slot').forEach(function (x) { x.classList.toggle('sel', x === b); });
    unlock('s4'); updateSummary(); scrollTo_('s4');
  });

  /* ---------- 4) összegzés és küldés ---------- */
  function updateSummary() {
    if (!S.service) return;
    var h = '<p><b>' + esc(S.service.name) + '</b> (' + esc(S.service.duration_text) + ')</p>';
    if (S.loc) h += '<p>Helyszín: ' + (S.loc === 'studio' ? 'stúdióban, ' + esc(S.cfg.business.address) : 'házhoz megyek' + ($('address').value ? ': ' + esc($('address').value) : '')) + '</p>';
    if (S.date && S.time) h += '<p>Időpont: <b>' + S.date.replace(/-/g, '. ') + '. ' + S.time + '</b></p>';
    h += '<p>Ár: <b>' + ft(S.service.price_ft) + '</b>' + (S.loc === 'house' ? ' + kiszállási díj' : '') + '</p>';
    $('summary').innerHTML = h;
  }

  function showErr(msg) { var e = $('formErr'); e.textContent = msg; e.hidden = !msg; }

  $('submit').addEventListener('click', function () {
    showErr('');
    if (!$('consent').checked) { showErr('A foglaláshoz el kell fogadnod az ÁSZF-et és az adatkezelési tájékoztatót.'); return; }
    var btn = $('submit'); btn.disabled = true; btn.textContent = 'Küldés…';
    api('/api/bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: S.service.id, location: S.loc, address: $('address').value, date: S.date, time: S.time,
        name: $('name').value, phone: $('phone').value, email: $('email').value, note: $('note').value,
        consent: $('consent').checked, website: $('website').value
      })
    }).then(done).catch(function (e) {
      showErr(e.message);
      if (e.status === 409) { S.time = null; lock('s4'); loadSlots(); loadMonth(); scrollTo_('s3'); }
    }).then(function () { btn.disabled = false; btn.textContent = 'Foglalás elküldése'; });
  });

  function done(j) {
    ['s1', 's2', 's3', 's4'].forEach(function (id) { $(id).hidden = true; });
    var ok = j.status === 'confirmed';
    $('doneTick').className = 'tick' + (ok ? '' : ' wait');
    $('doneTitle').textContent = ok ? 'Foglalásodat visszaigazoltuk!' : 'Foglalásod megérkezett!';
    $('doneText').textContent = ok ? 'A részleteket elküldtük e-mailben. Várunk szeretettel!'
      : 'A házhoz menős foglalást Dóri hamarosan jóváhagyja, erről e-mailben értesítünk.';
    $('doneSummary').innerHTML = '<p><b>' + esc(j.service) + '</b></p><p>Időpont: ' + esc(j.start_at.replace(/-/g, '. ').replace(' ', '. ')) + '</p>';
    $('icsLink').href = '/api/bookings/' + j.token + '/ics';
    $('manageLink').href = 'lemondas.html?token=' + j.token;
    $('done').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- segédek ---------- */
  function unlock(id) { $(id).classList.remove('locked'); }
  function lock(id) { $(id).classList.add('locked'); }
  function scrollTo_(id) { setTimeout(function () { $(id).scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); }

  /* ---------- indulás ---------- */
  api('/api/config').then(function (cfg) {
    S.cfg = cfg;
    $('studioAddr').textContent = cfg.business.address;
    renderServices();
  }).catch(function () {
    $('offline').hidden = false;
    document.querySelectorAll('.step').forEach(function (s) { s.classList.add('locked'); });
  });
})();