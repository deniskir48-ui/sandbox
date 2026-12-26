/* Карта событий на афише (DEC-W161). Загружается по кнопке «Карта». Точки – events-map.json рядом со страницей:
   { places: [[широта, долгота, название, 1 – точное место / 0 – центр города]], ev: { id: номер места } }.
   Страница передаёт отфильтрованные события, здесь они раскладываются по местам. Местоположение человека остаётся в его браузере. */
(function () {
  var EN = document.documentElement.lang === 'en', T = function (ru, en) { return EN ? en : ru; };
  var LIB = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.', box, panel, hint, near, map, P, ready = false, cur = null, sel = -1, fitted = '';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function word(n) { if (EN) return n === 1 ? 'event' : 'events'; var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'событие' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'события' : 'событий'; }
  function load(src, css) { return new Promise(function (ok, no) { var e = document.createElement(css ? 'link' : 'script'); if (css) { e.rel = 'stylesheet'; e.href = src; } else e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); }); }
  function geo() { // события по местам
    var by = {}; cur.list.forEach(function (x) { var i = P.ev[x.id]; if (i !== undefined) (by[i] = by[i] || []).push(x); });
    return { by: by, fc: { type: 'FeatureCollection', features: Object.keys(by).map(function (i) { var p = P.places[i]; return { type: 'Feature', properties: { i: +i, n: by[i].length, x: p[3] }, geometry: { type: 'Point', coordinates: [p[1], p[0]] } }; }) } };
  }
  function fit(fc, now) { if (!fc.features.length) return; var b = new maplibregl.LngLatBounds(); fc.features.forEach(function (f) { b.extend(f.geometry.coordinates); });
    map.fitBounds(b, { padding: { top: 50, bottom: 40, left: 40, right: 50 }, maxZoom: 13, duration: now || still ? 0 : 600 }); }
  function close() { panel.hidden = true; sel = -1; if (ready) map.setFilter('sel', ['==', ['get', 'i'], -1]); }
  function show(i) {
    var l = geo().by[i]; if (!l) return close(); sel = i; var p = P.places[i];
    panel.innerHTML = ''; var h = document.createElement('div'); h.className = 'mp-h'; var b = document.createElement('b'); b.textContent = p[2]; h.appendChild(b);
    var s = document.createElement('span'); s.textContent = l.length + ' ' + word(l.length); h.appendChild(s);
    var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', T('Закрыть список', 'Close the list')); x.addEventListener('click', close); h.appendChild(x); panel.appendChild(h);
    if (!p[3]) { var w = document.createElement('p'); w.textContent = T('Точка стоит в центре. Где именно, смотрите в карточке события.', 'The point marks the centre. See the event card for the exact place.'); panel.appendChild(w); }
    var ul = document.createElement('ul'); l.forEach(function (e) { var li = document.createElement('li'), a = document.createElement('a'); a.className = 'mev'; a.href = '#' + e.id; a.dataset.id = e.id;
      var t = document.createElement('small'), n = document.createElement('b'); t.textContent = e.when; n.textContent = e.title; a.appendChild(t); a.appendChild(n); li.appendChild(a); ul.appendChild(li); }); panel.appendChild(ul);
    panel.hidden = false; panel.scrollTop = 0; map.setFilter('sel', ['==', ['get', 'i'], i]);
  }
  function text(g) { var on = 0; for (var k in g.by) on += g.by[k].length; var off = cur.list.length - on;
    hint.textContent = (cur.range ? T('Показаны ближайшие 7 дней, ' + cur.range + '. Другой день выберите сверху.', 'Showing the next 7 days, ' + cur.range + '. Pick another day above.') : '')
      + (off ? T(' Ещё ' + off + ' ' + word(off) + ' без точки, смотрите в списке.', ' ' + off + ' more ' + word(off) + ' without a point, see the list.') : ''); }
  function draw() { if (!ready) return; var g = geo(); map.getSource('ev').setData(g.fc); text(g); if (sel >= 0) show(sel); if (cur.key !== fitted) { fit(g.fc, !fitted); fitted = cur.key; } }
  function init() {
    map = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/positron', center: [33.2, 34.9], zoom: 8, attributionControl: { compact: true }, cooperativeGestures: true,
      locale: EN ? {} : { 'CooperativeGesturesHandler.WindowsHelpText': 'Чтобы приблизить, крутите колесо с Ctrl', 'CooperativeGesturesHandler.MacHelpText': 'Чтобы приблизить, крутите колесо с ⌘', 'CooperativeGesturesHandler.MobileHelpText': 'Двигайте карту двумя пальцами', 'NavigationControl.ZoomIn': 'Приблизить', 'NavigationControl.ZoomOut': 'Отдалить' } });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); map.on('error', function () {});
    map.on('load', function () {
      var f = EN ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']] : ['coalesce', ['get', 'name:ru'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
      map.getStyle().layers.forEach(function (l) { if (l.type === 'symbol' && l.layout && l.layout['text-field'] && JSON.stringify(l.layout['text-field']).indexOf('name') > -1) map.setLayoutProperty(l.id, 'text-field', f); });
      map.addSource('ev', { type: 'geojson', data: geo().fc, cluster: true, clusterRadius: 42, clusterMaxZoom: 15, clusterProperties: { sum: ['+', ['get', 'n']] } });
      var num = ['coalesce', ['get', 'sum'], ['get', 'n']];
      map.addLayer({ id: 'dots', type: 'circle', source: 'ev', paint: { 'circle-radius': ['interpolate', ['linear'], num, 1, 14, 10, 17, 60, 23, 300, 30], 'circle-color': '#A24F22', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5 } });
      map.addLayer({ id: 'sel', type: 'circle', source: 'ev', filter: ['==', ['get', 'i'], -1], paint: { 'circle-radius': 23, 'circle-color': 'rgba(0,0,0,0)', 'circle-stroke-color': '#1B6E62', 'circle-stroke-width': 4 } });
      map.addLayer({ id: 'nums', type: 'symbol', source: 'ev', layout: { 'text-field': ['to-string', num], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
      map.on('click', 'dots', function (e) { var q = e.features[0].properties, c = e.features[0].geometry.coordinates;
        if (q.cluster) map.getSource('ev').getClusterExpansionZoom(q.cluster_id).then(function (z) { map.easeTo({ center: c, zoom: Math.min(z + .3, 16), duration: still ? 0 : 500 }); }); else show(q.i); });
      map.on('click', function (e) { if (!map.queryRenderedFeatures(e.point, { layers: ['dots'] }).length) close(); });
      map.on('mouseenter', 'dots', function () { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'dots', function () { map.getCanvas().style.cursor = ''; });
      var at = box.querySelector('.maplibregl-ctrl-attrib'); if (at) at.classList.remove('maplibregl-compact-show');
      ready = true; draw(); box.classList.add('ok');
    });
  }
  var me = null;
  function where() {
    if (!navigator.geolocation) { hint.textContent = T('Браузер не умеет определять место.', 'Your browser cannot find your location.'); return; }
    near.disabled = true;
    navigator.geolocation.getCurrentPosition(function (r) { near.disabled = false; var c = [r.coords.longitude, r.coords.latitude];
      if (!me) { var d = document.createElement('span'); d.className = 'me'; me = new maplibregl.Marker({ element: d }); } me.setLngLat(c).addTo(map);
      if (c[0] < 32 || c[0] > 34.9 || c[1] < 34.3 || c[1] > 35.9) { hint.textContent = T('Вы сейчас не на Кипре, поэтому карта осталась на острове.', 'You are not in Cyprus right now, so the map stays on the island.'); return; }
      map.easeTo({ center: c, zoom: 11, duration: still ? 0 : 700 }); },
    function () { near.disabled = false; hint.textContent = T('Не получилось узнать, где вы. Разрешите доступ к месту в настройках браузера.', 'Could not get your location. Allow access in your browser settings.'); }, { timeout: 10000, maximumAge: 300000 });
  }
  window.CCMap = { update: function (data) {
    cur = data; if (ready) return draw(); if (box) return;
    box = document.getElementById('emap'); panel = document.getElementById('emap-p'); hint = document.getElementById('emap-h'); near = document.getElementById('emap-n'); near.addEventListener('click', where);
    hint.textContent = T('Загружаем карту…', 'Loading the map…');
    load(LIB + 'css', true).catch(function () {});
    Promise.all([fetch(data.url).then(function (r) { return r.json(); }), load(LIB + 'js')]).then(function (r) { P = r[0]; init(); }).catch(function () { box = null; hint.textContent = T('Карта не загрузилась. Проверьте интернет или откройте список.', 'The map did not load. Check your connection or use the list.'); });
  } };
})();
