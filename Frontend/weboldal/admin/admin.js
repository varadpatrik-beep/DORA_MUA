/* ==========================================================
   Admin felület működése (/admin/)
   Fülek: Foglalások · Új foglalás · Szolgáltatások · Nyitvatartás · Szabadnapok · Beállítások · Adatvédelem
   Minden adat a szerverről jön (/api/admin/...), a módosító kérések X-Dora: 1 fejlécet visznek (CSRF-védelem).
   ========================================================== */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var view = $('view');
  var TABS = [['bookings', 'Foglalások'], ['new', 'Új foglalás'], ['services', 'Szolgáltatások'], ['hours', 'Nyitvatartás'],
              ['timeoff', 'Szabadnapok'], ['settings', 'Beállítások'], ['privacy', 'Adatvédelem']];
  var STATUS = { pending: 'Jóváhagyásra vár', confirmed: 'Visszaigazolt', cancelled: 'Lemondva', done: 'Teljesítve', no_show: 'Nem jelent meg' };
  var DAYS = ['Hétfő', 'Kedd', 'Szerda', 'Csütörtök', 'Péntek', 'Szombat', 'Vasárnap'];
  var tab = 'bookings', pendingCount = 0, notify = true;
  var currentBookings = [];
  var placesData = [];
  var customTravelFees = {};

  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; }
  function ft(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' Ft'; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function numOrNull(v) {
    if (v === undefined || v === null || v === '') return null;
    var n = Number(String(v).replace(/[^\d.-]/g, ''));
    return Number.isFinite(n) ? Math.max(0, Math.round(n)) : null;
  }

  function fold(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function normalizePlace(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var zipRaw = raw.zip !== undefined ? raw.zip : (raw.iranyitoszam !== undefined ? raw.iranyitoszam : (raw.postal_code !== undefined ? raw.postal_code : ''));
    var cityRaw = raw.city !== undefined ? raw.city : (raw.telepules !== undefined ? raw.telepules : (raw.name !== undefined ? raw.name : ''));
    var countyRaw = raw.county !== undefined ? raw.county : (raw.varmegye !== undefined ? raw.varmegye : (raw.megye !== undefined ? raw.megye : ''));
    var zip = String(zipRaw || '').replace(/\D/g, '').slice(0, 4);
    var city = String(cityRaw || '').trim();
    var county = String(countyRaw || '').trim();
    if (!zip && !city) return null;
    return { zip: zip, city: city, county: county };
  }

  /* Település- és irányítószám-adatok betöltése a telepulesek.json fájlból (több útvonalról próbálva) */
  function loadPlacesJson() {
    var urls = ['../data/telepulesek.json', '/data/telepulesek.json', 'data/telepulesek.json'];
    function tryNext(i) {
      if (i >= urls.length) return;
      fetch(urls[i])
        .then(function (r) {
          if (!r.ok) throw new Error('404');
          return r.json();
        })
        .then(function (list) {
          var arr = Array.isArray(list) ? list : (list && Array.isArray(list.places) ? list.places : []);
          var norm = arr.map(normalizePlace).filter(Boolean);
          if (norm.length) {
            placesData = norm;
          } else {
            tryNext(i + 1);
          }
        })
        .catch(function () { tryNext(i + 1); });
    }
    tryNext(0);
  }
  loadPlacesJson();

  function findSettlementInfo(addressText) {
    var addr = String(addressText || '').trim();
    if (!addr) return null;

    var foldedAddr = fold(addr);
    var zipMatch = addr.match(/(?:^|[^\d])(\d{4})(?!\d)/);
    var foundZip = zipMatch ? zipMatch[1] : '';

    var matchedCities = [];
    if (placesData.length) {
      for (var i = 0; i < placesData.length; i++) {
        var p = placesData[i];
        var fCity = fold(p.city);
        if (fCity.length >= 2) {
          var re = new RegExp('(?:^|[^a-z0-9])' + fCity.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^a-z0-9])');
          if (re.test(foldedAddr)) {
            matchedCities.push(p);
          }
        }
      }
    }

    if (foundZip && matchedCities.length) {
      var both = matchedCities.filter(function (p) { return p.zip === foundZip; });
      if (both.length) return both[0];
    }

    if (foundZip && placesData.length) {
      var byZip = placesData.filter(function (p) { return p.zip === foundZip; });
      if (byZip.length) {
        for (var j = 0; j < byZip.length; j++) {
          var fByZipCity = fold(byZip[j].city);
          if (fByZipCity && foldedAddr.indexOf(fByZipCity) !== -1) return byZip[j];
        }
        return byZip[0];
      }
    }

    if (matchedCities.length) {
      matchedCities.sort(function (a, b) { return fold(b.city).length - fold(a.city).length; });
      return matchedCities[0];
    }

    if (foundZip) {
      var afterZip = addr.slice(addr.indexOf(foundZip) + 4).replace(/^[\s,\-–/]+/, '');
      var cityCandidate = afterZip.split(',')[0].trim();
      cityCandidate = cityCandidate.replace(/\s+(utca|u\.?|út|tér|körút|krt\.?|sétány|köz|sor|park|udvar|fasor|lakótelep|lkt\.?)\b.*$/i, '').trim();
      cityCandidate = cityCandidate.replace(/\s+\d+[a-zA-Z0-9\-\/]*$/, '').trim();
      return { zip: foundZip, city: cityCandidate, county: '' };
    }

    var firstChunk = addr.split(',')[0].trim().replace(/\s+\d+[a-zA-Z0-9\-\/]*$/, '').trim();
    if (firstChunk.length >= 2) {
      return { zip: '', city: firstChunk, county: '' };
    }

    return null;
  }

  function calcTravelByAddress(address, id, bObj) {
    var settlement = findSettlementInfo(address);
    var savedKm = (bObj && bObj.distance_km !== undefined && bObj.distance_km !== null && bObj.distance_km !== '')
      ? bObj.distance_km
      : ((bObj && bObj.km !== undefined && bObj.km !== null && bObj.km !== '') ? bObj.km : '');

    if (id !== undefined && id !== null && customTravelFees[id] !== undefined) {
      var cFee = customTravelFees[id];
      var derivedKm = savedKm !== '' ? savedKm : (cFee > 0 && cFee % 150 === 0 ? Math.round(cFee / 150) : '');
      return { fee: cFee, km: derivedKm, label: ft(cFee) + ' (rögzített)', mode: 'custom', settlement: settlement };
    }

    var fromApi = bObj ? numOrNull(bObj.travel_fee_ft !== undefined ? bObj.travel_fee_ft : (bObj.travel_cost_ft !== undefined ? bObj.travel_cost_ft : bObj.delivery_fee_ft)) : null;
    if (fromApi !== null) {
      return { fee: fromApi, km: savedKm, label: ft(fromApi) + ' (szerver)', mode: 'api', settlement: settlement };
    }

    var foldedAddr = fold(address);
    var foldedCity = settlement && settlement.city ? fold(settlement.city) : '';
    if (foldedAddr.indexOf('budapest') !== -1 || foldedCity === 'budapest') {
      return { fee: 20000, km: savedKm, label: '20.000 Ft (Budapest fix díj)', mode: 'budapest', settlement: settlement };
    }
    if (foldedAddr.indexOf('eger') !== -1 || foldedCity === 'eger') {
      return { fee: 4000, km: savedKm, label: '4.000 Ft (Eger fix díj)', mode: 'eger', settlement: settlement };
    }

    var kmFromBooking = numOrNull(savedKm);
    if (kmFromBooking !== null && kmFromBooking > 0) {
      var kmFee = Math.round(kmFromBooking * 150);
      return { fee: kmFee, km: kmFromBooking, label: ft(kmFee) + ' (' + kmFromBooking + ' km × 150 Ft/km)', mode: 'km', settlement: settlement };
    }

    return { fee: 0, km: '', label: '0 Ft (add meg a km-t vagy az útiköltséget)', mode: 'uncalculated', settlement: settlement };
  }

  function calcTravelDetails(b) {
    if (!b || b.location === 'studio') {
      var studioSt = findSettlementInfo(b && b.studio_address ? b.studio_address : '3346 Bélapátfalva');
      return { fee: 0, km: '', label: '0 Ft (stúdiós foglalás)', mode: 'studio', settlement: studioSt };
    }
    return calcTravelByAddress(b.address, b.id, b);
  }

  function getServicePrice(b) {
    var baseFromApi = numOrNull(b.service_price_ft !== undefined ? b.service_price_ft : b.base_price_ft);
    if (baseFromApi !== null) return baseFromApi;
    var total = numOrNull(b.price_ft) || 0;
    var rawApiTravel = numOrNull(b.travel_fee_ft !== undefined ? b.travel_fee_ft : (b.travel_cost_ft !== undefined ? b.travel_cost_ft : b.delivery_fee_ft));
    if (rawApiTravel !== null && total >= rawApiTravel) return total - rawApiTravel;
    return total;
  }

  /* ---------- API ---------- */
  function api(method, path, body) {
    var opt = { method: method, headers: { 'X-Dora': '1' } };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(path, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (r.status === 401 && path !== '/api/admin/login') { showLogin(); throw new Error('Lejárt a bejelentkezés.'); }
        if (!r.ok) throw new Error(j.error || 'Hiba történt.');
        return j;
      });
    });
  }
  function toast(msg, bad) {
    var t = document.createElement('div');
    t.className = 'msg ' + (bad ? 'err' : 'okmsg'); t.textContent = msg;
    t.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:200;max-width:340px;box-shadow:0 8px 24px rgba(0,0,0,.2)';
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3500);
  }
  function fail(e) { toast(e.message, true); }

  /* ---------- MODÁLIS ABLAK (FOGLALÁS RÉSZLETEI + ÚTIKÖLTSÉG KALKULÁTOR) ---------- */
  function ensureModal() {
    if ($('bookingModal')) return $('bookingModal');
    var el = document.createElement('div');
    el.id = 'bookingModal';
    el.className = 'modal-backdrop';
    el.hidden = true;
    el.innerHTML = '<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="mTitle">' +
      '<div class="modal-head"><div><div class="muted" style="font-size:13px">Foglalás részletes adatlapja</div><h2 id="mTitle"></h2></div>' +
      '<button type="button" class="modal-close" id="mClose" aria-label="Bezárás">×</button></div>' +
      '<div id="mBody"></div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) { if (e.target === el) closeModal(); });
    $('mClose').addEventListener('click', closeModal);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('bookingModal').hidden) closeModal(); });
    return el;
  }

  function closeModal() {
    var m = $('bookingModal');
    if (m) m.hidden = true;
  }

  function openBookingModal(id) {
    var b = currentBookings.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!b) return;
    var modal = ensureModal();
    var tInfo = calcTravelDetails(b);
    var svcPrice = getServicePrice(b);
    var isHouse = b.location !== 'studio';
    var st = tInfo.settlement;
    var stText = st
      ? ((st.zip ? esc(st.zip) + ' ' : '') + (st.city ? esc(st.city) : '') + (st.county ? ' (' + esc(st.county) + ' vármegye)' : ''))
      : '<span class="muted">Nincs megadva</span>';

    var extraRows = '';
    var knownKeys = {
      id: 1, service_name: 1, start_at: 1, end_at: 1, status: 1, status_text: 1,
      name: 1, phone: 1, email: 1, location: 1, address: 1, studio_address: 1,
      note: 1, cancel_reason: 1, price_ft: 1, service_price_ft: 1, base_price_ft: 1,
      travel_fee_ft: 1, travel_cost_ft: 1, delivery_fee_ft: 1, distance_km: 1, km: 1
    };
    Object.keys(b).forEach(function (k) {
      if (!knownKeys[k] && b[k] !== null && b[k] !== undefined && String(b[k]).trim() !== '' && typeof b[k] !== 'object') {
        extraRows += '<div class="kv-item"><div class="k">' + esc(k) + '</div><div class="v">' + esc(b[k]) + '</div></div>';
      }
    });

    $('mTitle').textContent = (b.name || 'Foglalás') + ' – ' + (b.service_name || '');
    $('mBody').innerHTML =
      '<div class="kv-grid">' +
        '<div class="kv-item"><div class="k">Foglalás azonosító (#ID)</div><div class="v">#' + esc(b.id) + '</div></div>' +
        '<div class="kv-item"><div class="k">Állapot</div><div class="v"><span class="st ' + esc(b.status) + '">' + esc(b.status_text || STATUS[b.status] || b.status) + '</span></div></div>' +
        '<div class="kv-item"><div class="k">Dátum és idősáv</div><div class="v">' + esc(b.start_at.slice(0, 10)) + ' · ' + esc(b.start_at.slice(11)) + (b.end_at ? ' – ' + esc(b.end_at.slice(11)) : '') + '</div></div>' +
        '<div class="kv-item"><div class="k">Szolgáltatás</div><div class="v">' + esc(b.service_name || '—') + '</div></div>' +
        '<div class="kv-item"><div class="k">Vendég neve</div><div class="v">' + esc(b.name || '—') + '</div></div>' +
        '<div class="kv-item"><div class="k">Telefonszám</div><div class="v">' + (b.phone ? '<a href="tel:' + esc(b.phone) + '">' + esc(b.phone) + '</a>' : '—') + '</div></div>' +
        '<div class="kv-item full"><div class="k">E-mail cím</div><div class="v">' + (b.email ? '<a href="mailto:' + esc(b.email) + '">' + esc(b.email) + '</a>' : '—') + '</div></div>' +
        '<div class="kv-item"><div class="k">Helyszín típusa</div><div class="v">' + (isHouse ? 'Házhoz megyek' : 'Stúdióban') + '</div></div>' +
        '<div class="kv-item"><div class="k">Település / irányítószám</div><div class="v">' + stText + '</div></div>' +
        '<div class="kv-item full"><div class="k">Pontos cím</div><div class="v">' + (isHouse ? esc(b.address || 'Nincs cím megadva') : esc(b.studio_address || '3346 Bélapátfalva, Hársas utca 2.')) + '</div></div>' +
        '<div class="kv-item full"><div class="k">Vendég megjegyzése</div><div class="v">' + (b.note ? esc(b.note) : '<span class="muted">Nincs megjegyzés</span>') + '</div></div>' +
        (b.cancel_reason ? '<div class="kv-item full"><div class="k">Lemondás indoka</div><div class="v">' + esc(b.cancel_reason) + '</div></div>' : '') +
        extraRows +
      '</div>' +
      '<div class="cost-box">' +
        '<h3>Költség- és útiköltség-kalkulátor</h3>' +
        '<div class="cost-line"><span>Szolgáltatás díja:</span><b>' + ft(svcPrice) + '</b></div>' +
        '<div class="cost-line"><span>Kalkulált útiköltség:</span><b id="mTravelDisp">' + esc(tInfo.label) + '</b></div>' +
        '<div class="cost-line total"><span>Fizetendő végösszeg:</span><span id="mGrandDisp">' + ft(svcPrice + tInfo.fee) + '</span></div>' +
        (isHouse ? (
          '<div class="calc-grid">' +
            '<div class="field" style="margin:0"><label for="mKmInput">Távolság (km × 150 Ft)</label>' +
            '<input id="mKmInput" type="number" min="0" step="1" placeholder="Írd be a km-t" value="' + esc(tInfo.km) + '"></div>' +
            '<div class="field" style="margin:0"><label for="mTravelInput">Útiköltség (Ft)</label>' +
            '<input id="mTravelInput" type="number" min="0" step="100" value="' + tInfo.fee + '"></div>' +
            '<div><button type="button" class="btn small" id="mSaveTravel" style="width:100%">Útiköltség mentése</button></div>' +
          '</div>' +
          '<p class="hint" style="margin:10px 0 0">Díjszabás: Budapest 20.000 Ft, Eger 4.000 Ft, egyéb települések 150 Ft/km (a km beírásával azonnal kalkulál, a parkolás díja a vendéget terheli).</p>'
        ) : '<p class="hint" style="margin:8px 0 0">Stúdiós foglalásnál útiköltség nem merül fel.</p>') +
      '</div>' +
      '<div class="modal-actions">' +
        '<div class="btns">' +
          (b.status === 'pending' ? '<button class="btn small ok" data-ma="confirmed" data-id="' + b.id + '">Visszaigazol</button>' : '') +
          (b.status === 'confirmed' ? '<button class="btn small" data-ma="done" data-id="' + b.id + '">Teljesítve</button><button class="btn small ghost" data-ma="no_show" data-id="' + b.id + '">Nem jött el</button>' : '') +
          (b.status === 'pending' || b.status === 'confirmed' ? '<button class="btn small bad" data-ma="cancelled" data-id="' + b.id + '">Lemond</button>' : '') +
          '<button class="btn small ghost" data-ma="delete" data-id="' + b.id + '">Töröl</button>' +
        '</div>' +
        '<button type="button" class="btn small ghost" id="mDoneBtn">Bezárás</button>' +
      '</div>';

    $('mDoneBtn').addEventListener('click', closeModal);

    if ($('mTravelInput')) {
      var syncCalcDisplay = function (rawFee, suffix) {
        var tVal = Math.max(0, Math.round(Number(rawFee) || 0));
        $('mTravelDisp').textContent = ft(tVal) + (suffix ? ' (' + suffix + ')' : '');
        $('mGrandDisp').textContent = ft(svcPrice + tVal);
      };

      $('mTravelInput').addEventListener('input', function () {
        var raw = this.value;
        var tVal = Math.max(0, Math.round(Number(raw) || 0));
        if (raw !== '' && $('mKmInput') && tVal > 0 && tVal % 150 === 0) {
          $('mKmInput').value = Math.round(tVal / 150);
        }
        syncCalcDisplay(tVal, 'kézi érték');
      });

      if ($('mKmInput')) {
        $('mKmInput').addEventListener('input', function () {
          if (this.value === '') {
            $('mTravelInput').value = 0;
            syncCalcDisplay(0, '0 km');
            return;
          }
          var km = Math.max(0, Number(this.value) || 0);
          var calc = Math.round(km * 150);
          $('mTravelInput').value = calc;
          syncCalcDisplay(calc, km + ' km × 150 Ft/km');
        });
      }

      $('mSaveTravel').addEventListener('click', function () {
        var tVal = Math.max(0, Math.round(Number($('mTravelInput').value) || 0));
        var kmVal = $('mKmInput') && $('mKmInput').value !== '' ? Math.max(0, Number($('mKmInput').value) || 0) : null;
        customTravelFees[b.id] = tVal;
        b.travel_fee_ft = tVal;
        if (kmVal !== null) b.distance_km = kmVal;
        b.price_ft = svcPrice + tVal;
        api('PATCH', '/api/admin/bookings/' + b.id, { travel_fee_ft: tVal, distance_km: kmVal, price_ft: svcPrice + tVal })
          .then(function () {
            toast('Útiköltség mentve: ' + ft(tVal));
            vBookings();
          })
          .catch(function () {
            toast('Útiköltség frissítve: ' + ft(tVal));
            vBookings();
          });
      });
    }

    $('mBody').querySelectorAll('button[data-ma]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        closeModal();
        handleBookingAction(btn.dataset.ma, btn.dataset.id);
      });
    });

    modal.hidden = false;
  }

  /* ---------- bejelentkezés ---------- */
  function showLogin() { $('app').hidden = true; $('login').hidden = false; $('un').focus(); }
  $('loginBtn').addEventListener('click', login);
  $('un').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('pw').focus(); });
  $('pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') login(); });
  function login() {
    api('POST', '/api/admin/login', { username: $('un').value, password: $('pw').value }).then(function () { $('pw').value = ''; start(); })
      .catch(function (e) { $('loginErr').textContent = e.message; $('loginErr').hidden = false; });
  }
  $('logout').addEventListener('click', function () { api('POST', '/api/admin/logout', {}).then(showLogin); });

  function start() {
    fetch('/api/admin/me').then(function (r) { return r.json(); }).then(function (me) {
      if (!me.admin) return showLogin();
      $('login').hidden = true; $('app').hidden = false;
      $('warn').innerHTML = me.default_password ? '<div class="msg err">Az admin jelszó gyenge vagy alapértelmezett. Éles használat előtt állíts be hosszú, erős jelszót a Backend/.env fájlban (ADMIN_PASSWORD), majd indítsd újra a szervert.</div>' : '';
      renderTabs(); go(tab);
    }).catch(function () { $('login').hidden = false; $('loginErr').textContent = 'A szerver nem érhető el.'; $('loginErr').hidden = false; });
  }

  /* ---------- fülek ---------- */
  function renderTabs() {
    $('tabs').innerHTML = TABS.map(function (t) {
      return '<button data-t="' + t[0] + '" class="' + (t[0] === tab ? 'on' : '') + '">' + t[1] +
        (t[0] === 'bookings' && pendingCount ? '<span class="badge">' + pendingCount + '</span>' : '') + '</button>';
    }).join('');
  }
  $('tabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) go(b.dataset.t); });
  function go(t) { tab = t; renderTabs(); ({ bookings: vBookings, new: vNew, services: vServices, hours: vHours, timeoff: vTimeoff, settings: vSettings, privacy: vPrivacy })[t](); }

  /* ---------- FOGLALÁSOK ---------- */
  var F = { status: '', from: today(), to: '', q: '' };

  function handleBookingAction(a, id) {
    if (a === 'open') {
      openBookingModal(id);
      return;
    }
    if (a === 'delete') {
      if (!confirm('Biztosan törlöd ezt a foglalást? (Végleges.)')) return;
      return api('DELETE', '/api/admin/bookings/' + id).then(vBookings).catch(fail);
    }
    var body = { status: a, notify: notify };
    if (a === 'cancelled') {
      var r = prompt('Lemondás oka (a vendég is látja, ha értesítés be van kapcsolva):', '');
      if (r === null) return;
      body.reason = r;
    }
    api('PATCH', '/api/admin/bookings/' + id, body).then(function () { toast('Mentve.'); vBookings(); }).catch(fail);
  }

  function vBookings() {
    var qs = '?status=' + encodeURIComponent(F.status) + '&from=' + F.from + '&to=' + F.to + '&q=' + encodeURIComponent(F.q);
    api('GET', '/api/admin/bookings' + qs).then(function (j) {
      currentBookings = Array.isArray(j.bookings) ? j.bookings : [];
      pendingCount = j.pending_total; renderTabs();
      var h = '<h1>Foglalások</h1>' + (j.pending_total ? '<div class="msg info">' + j.pending_total + ' foglalás vár jóváhagyásra.</div>' : '') +
        '<div class="filters">' +
        '<div class="field"><label>Állapot</label><select id="fS"><option value="">Mind</option>' + Object.keys(STATUS).map(function (k) { return '<option value="' + k + '"' + (F.status === k ? ' selected' : '') + '>' + STATUS[k] + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Ettől</label><input type="date" id="fF" value="' + F.from + '"></div>' +
        '<div class="field"><label>Eddig</label><input type="date" id="fT" value="' + F.to + '"></div>' +
        '<div class="field"><label>Keresés (név, telefon, e-mail)</label><input id="fQ" value="' + esc(F.q) + '"></div>' +
        '<button class="btn small" id="fGo">Szűrés</button><a class="btn small ghost" href="/api/admin/bookings.csv">CSV letöltés</a>' +
        '<label class="inline"><input type="checkbox" id="nt"' + (notify ? ' checked' : '') + '> Értesítés a vendégnek e-mailben</label></div>';
      if (!currentBookings.length) h += '<div class="card muted">Nincs a szűrésnek megfelelő foglalás.</div>';
      else {
        h += '<div class="tablewrap"><table><thead><tr><th>Időpont</th><th>Szolgáltatás</th><th>Vendég</th><th>Helyszín</th><th>Ár &amp; útiköltség</th><th>Állapot</th><th></th></tr></thead><tbody>';
        currentBookings.forEach(function (b) {
          var tInfo = calcTravelDetails(b);
          var sFee = getServicePrice(b);
          var totalFee = sFee + tInfo.fee;
          var locHtml = b.location === 'studio'
            ? 'Stúdió'
            : 'Házhoz:<br>' + esc(b.address) + '<br><span class="fee-tag">Útiköltség: ' + ft(tInfo.fee) + '</span>';
          var priceHtml = b.location === 'studio'
            ? '<b>' + ft(totalFee) + '</b>'
            : '<b>' + ft(totalFee) + '</b><br><small class="muted">Alap: ' + ft(sFee) + '<br>Út: ' + ft(tInfo.fee) + '</small>';

          h += '<tr class="clickable-row" data-row-id="' + b.id + '"><td><b>' + esc(b.start_at.slice(0, 10)) + '</b><br>' + esc(b.start_at.slice(11)) + '–' + esc(b.end_at.slice(11)) + '</td>' +
            '<td>' + esc(b.service_name) + '</td><td><b>' + esc(b.name) + '</b><br>' + esc(b.phone) + '<br>' + esc(b.email) + (b.note ? '<br><i class="muted">' + esc(b.note) + '</i>' : '') + '</td>' +
            '<td>' + locHtml + '</td><td>' + priceHtml + '</td>' +
            '<td><span class="st ' + b.status + '">' + STATUS[b.status] + '</span>' + (b.cancel_reason ? '<br><small class="muted">' + esc(b.cancel_reason) + '</small>' : '') + '</td>' +
            '<td><div class="btns">' +
            '<button class="btn small ghost" data-a="open" data-id="' + b.id + '">Megnyit</button>' +
            (b.status === 'pending' ? '<button class="btn small ok" data-a="confirmed" data-id="' + b.id + '">Visszaigazol</button>' : '') +
            (b.status === 'confirmed' ? '<button class="btn small" data-a="done" data-id="' + b.id + '">Teljesítve</button><button class="btn small ghost" data-a="no_show" data-id="' + b.id + '">Nem jött el</button>' : '') +
            (b.status === 'pending' || b.status === 'confirmed' ? '<button class="btn small bad" data-a="cancelled" data-id="' + b.id + '">Lemond</button>' : '') +
            '<button class="btn small ghost" data-a="delete" data-id="' + b.id + '">Töröl</button></div></td></tr>';
        });
        h += '</tbody></table></div>';
      }
      view.innerHTML = h;
      $('fGo').onclick = function () { F = { status: $('fS').value, from: $('fF').value, to: $('fT').value, q: $('fQ').value }; vBookings(); };
      $('nt').onchange = function () { notify = this.checked; };
    }).catch(fail);
  }
  view.addEventListener('click', function (e) {
    if (tab !== 'bookings') return;
    var b = e.target.closest('button[data-a]');
    if (b) {
      e.stopPropagation();
      handleBookingAction(b.dataset.a, b.dataset.id);
      return;
    }
    var tr = e.target.closest('tr[data-row-id]');
    if (tr) openBookingModal(tr.dataset.rowId);
  });

  /* ---------- ÚJ FOGLALÁS (kézi, pl. telefonon kért időpont + útiköltség kalkulátor) ---------- */
  function vNew() {
    api('GET', '/api/admin/services').then(function (j) {
      var activeSvcs = j.services.filter(function (s) { return s.active; });
      var opts = activeSvcs.map(function (s) { return '<option value="' + s.id + '">' + esc(s.name) + ' (' + ft(s.price_ft) + ')</option>'; }).join('');
      view.innerHTML = '<h1>Új foglalás</h1><div class="card"><div class="grid2">' +
        '<div class="field"><label>Szolgáltatás</label><select id="nS">' + opts + '</select></div>' +
        '<div class="field"><label>Helyszín</label><select id="nL"><option value="studio">Stúdió</option><option value="house">Házhoz megyek</option></select></div>' +
        '<div class="field"><label>Dátum</label><input type="date" id="nD" value="' + today() + '"></div>' +
        '<div class="field"><label>Időpont</label><select id="nT"></select></div></div>' +
        '<div id="nAw" hidden>' +
          '<div class="field"><label>Cím (irányítószám, település, utca, házszám)</label><input id="nA" placeholder="pl. 3300 Eger, Kossuth Lajos utca 10."></div>' +
          '<div class="kv-item full" style="margin-bottom:14px"><div class="k">Felismert település / irányítószám</div><div class="v" id="nSetDisp"><span class="muted">Nincs megadva</span></div></div>' +
        '</div>' +
        '<div class="grid2"><div class="field"><label>Név *</label><input id="nN"></div><div class="field"><label>Telefon *</label><input id="nP"></div>' +
        '<div class="field"><label>E-mail (nem kötelező)</label><input id="nE" type="email"></div><div class="field"><label>Megjegyzés</label><input id="nM"></div></div>' +
        '<div class="cost-box" id="nCostBox" style="margin-top:6px">' +
          '<h3>Költség- és útiköltség-kalkulátor</h3>' +
          '<div class="cost-line"><span>Szolgáltatás díja:</span><b id="nSvcDisp">0 Ft</b></div>' +
          '<div class="cost-line"><span>Kalkulált útiköltség:</span><b id="nTravelDisp">0 Ft (stúdiós foglalás)</b></div>' +
          '<div class="cost-line total"><span>Fizetendő végösszeg:</span><span id="nGrandDisp">0 Ft</span></div>' +
          '<div id="nHouseCalc" hidden>' +
            '<div class="calc-grid">' +
              '<div class="field" style="margin:0"><label for="nKmInput">Távolság (km × 150 Ft)</label>' +
              '<input id="nKmInput" type="number" min="0" step="1" placeholder="Írd be a km-t"></div>' +
              '<div class="field" style="margin:0"><label for="nTravelInput">Útiköltség (Ft)</label>' +
              '<input id="nTravelInput" type="number" min="0" step="100" value="0"></div>' +
              '<div class="muted" style="font-size:13px;padding-bottom:8px">Budapest: 20.000 Ft · Eger: 4.000 Ft · Egyéb: 150 Ft/km</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<label class="inline" style="margin-bottom:16px"><input type="checkbox" id="nNo"> Értesítő e-mail küldése a vendégnek</label>' +
        '<div><button class="btn" id="nGo">Foglalás rögzítése</button></div></div>';

      var manualTravelOverride = false;

      function getSelectedSvcPrice() {
        var found = activeSvcs.filter(function (s) { return String(s.id) === String($('nS').value); })[0];
        return found ? (Number(found.price_ft) || 0) : 0;
      }

      function recalcNewBooking() {
        var isHouse = $('nL').value === 'house';
        var svcP = getSelectedSvcPrice();
        $('nAw').hidden = !isHouse;
        $('nHouseCalc').hidden = !isHouse;
        $('nSvcDisp').textContent = ft(svcP);

        if (!isHouse) {
          $('nTravelDisp').textContent = '0 Ft (stúdiós foglalás)';
          $('nGrandDisp').textContent = ft(svcP);
          return;
        }

        var addrVal = $('nA').value;
        var tInfo = calcTravelByAddress(addrVal);
        var st = tInfo.settlement;
        $('nSetDisp').innerHTML = st
          ? ((st.zip ? esc(st.zip) + ' ' : '') + (st.city ? esc(st.city) : '') + (st.county ? ' (' + esc(st.county) + ' vármegye)' : ''))
          : '<span class="muted">Nincs megadva</span>';

        var tFee = 0;
        var label = '';
        if (manualTravelOverride) {
          tFee = Math.max(0, Math.round(Number($('nTravelInput').value) || 0));
          label = ft(tFee) + ' (kézi érték)';
        } else if ($('nKmInput').value !== '') {
          var km = Math.max(0, Number($('nKmInput').value) || 0);
          tFee = Math.round(km * 150);
          $('nTravelInput').value = tFee;
          label = ft(tFee) + ' (' + km + ' km × 150 Ft/km)';
        } else {
          tFee = tInfo.fee;
          label = tInfo.label;
          $('nTravelInput').value = tFee;
          if (tInfo.km !== '') $('nKmInput').value = tInfo.km;
        }

        $('nTravelDisp').textContent = label;
        $('nGrandDisp').textContent = ft(svcP + tFee);
      }

      $('nA').addEventListener('input', function () {
        manualTravelOverride = false;
        if ($('nKmInput').value === '' || calcTravelByAddress(this.value).mode === 'budapest' || calcTravelByAddress(this.value).mode === 'eger') {
          $('nKmInput').value = '';
        }
        recalcNewBooking();
      });

      $('nKmInput').addEventListener('input', function () {
        manualTravelOverride = false;
        if (this.value === '') {
          $('nTravelInput').value = 0;
        } else {
          var km = Math.max(0, Number(this.value) || 0);
          $('nTravelInput').value = Math.round(km * 150);
        }
        recalcNewBooking();
      });

      $('nTravelInput').addEventListener('input', function () {
        manualTravelOverride = true;
        var tVal = Math.max(0, Math.round(Number(this.value) || 0));
        if (this.value !== '' && tVal > 0 && tVal % 150 === 0) {
          $('nKmInput').value = Math.round(tVal / 150);
        }
        recalcNewBooking();
      });

      function slots() {
        recalcNewBooking();
        api('GET', '/api/admin/availability?service=' + $('nS').value + '&location=' + $('nL').value + '&date=' + $('nD').value).then(function (r) {
          $('nT').innerHTML = r.slots.length ? r.slots.map(function (t) { return '<option>' + t + '</option>'; }).join('') : '<option value="">Nincs szabad időpont</option>';
        }).catch(fail);
      }
      ['nS', 'nL', 'nD'].forEach(function (id) { $(id).onchange = slots; }); slots();

      $('nGo').onclick = function () {
        var isHouse = $('nL').value === 'house';
        var svcP = getSelectedSvcPrice();
        var tVal = isHouse ? Math.max(0, Math.round(Number($('nTravelInput').value) || 0)) : 0;
        var kmVal = (isHouse && $('nKmInput').value !== '') ? Math.max(0, Number($('nKmInput').value) || 0) : null;
        var totalP = svcP + tVal;

        api('POST', '/api/admin/bookings', {
          service_id: $('nS').value,
          location: $('nL').value,
          address: $('nA').value,
          date: $('nD').value,
          time: $('nT').value,
          name: $('nN').value,
          phone: $('nP').value,
          email: $('nE').value,
          note: $('nM').value,
          notify: $('nNo').checked,
          status: 'confirmed',
          travel_fee_ft: tVal,
          distance_km: kmVal,
          price_ft: totalP
        }).then(function (res) {
          var createdId = res && (res.id || (res.booking && res.booking.id));
          if (createdId !== undefined && createdId !== null) {
            customTravelFees[createdId] = tVal;
          }
          toast('Foglalás rögzítve (' + ft(totalP) + ').');
          go('bookings');
        }).catch(fail);
      };
    }).catch(fail);
  }

  /* ---------- SZOLGÁLTATÁSOK ---------- */
  function svcForm(s) {
    var n = s || { id: '', name: '', category: 'smink', description: '', duration_min: 60, duration_text: '', price_ft: 0, active: 1, sort: 0 };
    return '<div class="card" data-sid="' + n.id + '"><div class="svc">' +
      '<div class="wide field"><label>Név</label><input data-k="name" value="' + esc(n.name) + '"></div>' +
      '<div class="field"><label>Kategória</label><select data-k="category"><option value="smink"' + (n.category === 'smink' ? ' selected' : '') + '>Smink</option><option value="tanacsadas"' + (n.category === 'tanacsadas' ? ' selected' : '') + '>Sminktanácsadás</option></select></div>' +
      '<div class="field"><label>Lefoglalt idő (perc)</label><input data-k="duration_min" type="number" min="5" value="' + n.duration_min + '"></div>' +
      '<div class="field"><label>Időtartam szöveg</label><input data-k="duration_text" value="' + esc(n.duration_text) + '" placeholder="pl. 45–60 perc"></div>' +
      '<div class="field"><label>Ár (Ft)</label><input data-k="price_ft" type="number" min="0" value="' + n.price_ft + '"></div>' +
      '<div class="field"><label>Sorrend</label><input data-k="sort" type="number" value="' + n.sort + '"></div>' +
      '<div class="wide field"><label>Leírás</label><input data-k="description" value="' + esc(n.description) + '"></div>' +
      '<label class="inline"><input type="checkbox" data-k="active"' + (n.active ? ' checked' : '') + '> Foglalható</label>' +
      '<div><button class="btn small" data-save="1">' + (n.id ? 'Mentés' : 'Hozzáadás') + '</button></div></div></div>';
  }
  function vServices() {
    api('GET', '/api/admin/services').then(function (j) {
      view.innerHTML = '<h1>Szolgáltatások</h1><p class="hint">A „lefoglalt idő” az a perc, amennyit a naptárban lefoglalunk (a hosszabbik időtartamot érdemes megadni). A kikapcsolt szolgáltatás nem foglalható, de a régi foglalások megmaradnak.</p>' +
        j.services.map(svcForm).join('') + '<h2 style="margin-top:28px">Új szolgáltatás</h2>' + svcForm(null);
    }).catch(fail);
  }
  view.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-save]'); if (!b || tab !== 'services') return;
    var card = b.closest('.card'), d = {};
    card.querySelectorAll('[data-k]').forEach(function (el) { d[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value; });
    var id = card.dataset.sid;
    api(id ? 'PUT' : 'POST', '/api/admin/services' + (id ? '/' + id : ''), d).then(function () { toast('Mentve.'); vServices(); }).catch(fail);
  });

  /* ---------- NYITVATARTÁS ---------- */
  function vHours() {
    api('GET', '/api/admin/hours').then(function (j) {
      view.innerHTML = '<h1>Nyitvatartás</h1><p class="hint">Ezeken a napokon és időszakokban lehet online időpontot foglalni. A munkaidő végéig a szolgáltatásnak be kell fejeződnie.</p><div class="card">' +
        j.hours.map(function (h) {
          return '<div class="hrow" data-wd="' + h.weekday + '"><b>' + DAYS[h.weekday] + '</b><label class="inline"><input type="checkbox" data-k="active"' + (h.active ? ' checked' : '') + '> Dolgozom</label>' +
            '<input type="time" data-k="start_time" value="' + h.start_time + '"><input type="time" data-k="end_time" value="' + h.end_time + '"></div>';
        }).join('') + '<button class="btn" id="hSave">Mentés</button></div>';
      $('hSave').onclick = function () {
        var rows = [].map.call(view.querySelectorAll('.hrow'), function (r) {
          return { weekday: +r.dataset.wd, active: r.querySelector('[data-k=active]').checked, start_time: r.querySelector('[data-k=start_time]').value, end_time: r.querySelector('[data-k=end_time]').value };
        });
        api('PUT', '/api/admin/hours', { hours: rows }).then(function () { toast('Nyitvatartás mentve.'); }).catch(fail);
      };
    }).catch(fail);
  }

  /* ---------- SZABADNAPOK ---------- */
  function vTimeoff() {
    api('GET', '/api/admin/timeoff').then(function (j) {
      view.innerHTML = '<h1>Szabadnapok</h1><div class="card"><h2>Új szabadnap / szabadság</h2><div class="grid2">' +
        '<div class="field"><label>Első nap</label><input type="date" id="oS" value="' + today() + '"></div><div class="field"><label>Utolsó nap</label><input type="date" id="oE" value="' + today() + '"></div>' +
        '<div class="field"><label>Naponta ettől (üres = egész nap)</label><input type="time" id="oT1"></div><div class="field"><label>Eddig</label><input type="time" id="oT2"></div>' +
        '<div class="field"><label>Megjegyzés</label><input id="oN" placeholder="pl. szabadság"></div></div><button class="btn" id="oAdd">Hozzáadás</button></div>' +
        '<h2>Közelgő szabadnapok</h2>' + (j.timeoff.length ? '<div class="tablewrap"><table><tbody>' + j.timeoff.map(function (o) {
          return '<tr><td>' + esc(o.start_date) + (o.end_date !== o.start_date ? ' – ' + esc(o.end_date) : '') + '</td><td>' + (o.start_time ? esc(o.start_time + '–' + o.end_time) : 'egész nap') + '</td><td>' + esc(o.note) + '</td><td><button class="btn small ghost" data-del="' + o.id + '">Töröl</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="card muted">Nincs közelgő szabadnap.</div>');
      $('oAdd').onclick = function () {
        api('POST', '/api/admin/timeoff', { start_date: $('oS').value, end_date: $('oE').value, start_time: $('oT1').value, end_time: $('oT2').value, note: $('oN').value })
          .then(function (r) { toast(r.existing_bookings_in_range ? 'Mentve. Figyelem: ebben az időszakban ' + r.existing_bookings_in_range + ' meglévő foglalás van!' : 'Mentve.', !!r.existing_bookings_in_range); vTimeoff(); }).catch(fail);
      };
    }).catch(fail);
  }
  view.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-del]'); if (!b || tab !== 'timeoff') return;
    api('DELETE', '/api/admin/timeoff/' + b.dataset.del).then(vTimeoff).catch(fail);
  });

  /* ---------- BEÁLLÍTÁSOK ---------- */
  var SET = [['slot_step_min', 'Időpontok gyakorisága (perc)'], ['buffer_studio_min', 'Szünet két vendég között, stúdió (perc)'], ['buffer_house_min', 'Szünet házhoz menésnél (perc)'],
    ['min_notice_hours', 'Legalább ennyi órával előre lehet foglalni'], ['max_advance_days', 'Legfeljebb ennyi nappal előre lehet foglalni'], ['cancel_hours', 'Online lemondás ennyi órával előtte még lehetséges'],
    ['retention_months', 'Foglalási adatok megőrzése (hónap), utána anonimizálás'], ['business_name', 'Név a levelekben'], ['studio_address', 'Stúdió címe'], ['phone', 'Telefonszám'],
    ['contact_email', 'Kapcsolattartó e-mail'], ['admin_email', 'Ide érkezik az értesítés új foglalásról'], ['site_url', 'Az oldal nyilvános címe (a levelekben lévő linkekhez)']];
  function vSettings() {
    api('GET', '/api/admin/settings').then(function (j) {
      var s = j.settings;
      view.innerHTML = '<h1>Beállítások</h1><div class="card"><div class="grid2">' + SET.map(function (f) {
        return '<div class="field"><label>' + f[1] + '</label><input data-k="' + f[0] + '" value="' + esc(s[f[0]]) + '"></div>';
      }).join('') + '</div><label class="inline" style="margin-bottom:16px"><input type="checkbox" data-k="auto_confirm_studio"' + (s.auto_confirm_studio === '1' ? ' checked' : '') +
        '> A stúdiós foglalás azonnal visszaigazolt (a házhoz menős mindig jóváhagyásra vár)</label><div><button class="btn" id="sSave">Mentés</button></div></div>' +
        '<p class="hint">Az admin jelszót és a levélküldést (SMTP) a Backend/.env fájlban kell beállítani.</p>';
      $('sSave').onclick = function () {
        var d = {}; view.querySelectorAll('[data-k]').forEach(function (el) { d[el.dataset.k] = el.type === 'checkbox' ? (el.checked ? '1' : '0') : el.value; });
        api('PUT', '/api/admin/settings', { settings: d }).then(function () { toast('Beállítások mentve.'); }).catch(fail);
      };
    }).catch(fail);
  }

  /* ---------- ADATVÉDELEM (GDPR) ---------- */
  function vPrivacy() {
    view.innerHTML = '<h1>Adatvédelem</h1>' +
      '<div class="card"><h2>Vendég adatai e-mail cím alapján</h2><div class="field"><label>E-mail cím</label><input id="gE" type="email"></div>' +
      '<div class="btns"><button class="btn small" id="gExp">Adatok lekérése (másolat a vendégnek)</button><button class="btn small bad" id="gDel">Személyes adatok törlése (anonimizálás)</button></div><pre id="gOut" hidden></pre></div>' +
      '<div class="card"><h2>Régi adatok anonimizálása</h2><p>A beállított megőrzési időnél régebbi foglalások személyes adatait (név, telefon, e-mail, cím, megjegyzés) törli. A foglalás ténye és az ár megmarad.</p><button class="btn small" id="gClean">Régi adatok anonimizálása most</button></div>';
    $('gExp').onclick = function () { api('POST', '/api/admin/gdpr/export', { email: $('gE').value }).then(function (j) { var o = $('gOut'); o.hidden = false; o.textContent = JSON.stringify(j, null, 2); }).catch(fail); };
    $('gDel').onclick = function () { if (!confirm('Biztosan véglegesen anonimizálod ennek a vendégnek az adatait?')) return; api('POST', '/api/admin/gdpr/delete', { email: $('gE').value }).then(function (j) { toast(j.anonymized + ' foglalás anonimizálva.'); }).catch(fail); };
    $('gClean').onclick = function () { api('POST', '/api/admin/gdpr/cleanup', {}).then(function (j) { toast(j.anonymized + ' foglalás anonimizálva (' + j.older_than_months + ' hónapnál régebbi).'); }).catch(fail); };
  }

  start();
})();   
