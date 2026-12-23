/**
 * Рождественский грузовик Coca-Cola (DEC-W117): /cyprus/christmas/coca-cola-truck/ и английская /en/…: маршрут по дням —
 * время, место, район и ссылка на карту. Данные — src/data/coca-cola-truck-2026.yaml (расписание прислал владелец 12.12.2026).
 * Прошедшие дни скрывает скрипт страницы по дате на Кипре; сегодняшний день отмечен.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit, CSS as ART_CSS } from './build-articles.mjs';

const SRC = path.resolve('src/data/coca-cola-truck-2026.yaml');
export const TRUCK_PATH = '/cyprus/christmas/coca-cola-truck/';
const WD = { ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MON = { ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };

export function loadTruck() { return fs.existsSync(SRC) ? yaml.load(fs.readFileSync(SRC, 'utf8')) : null; }

function truckMap(T, EN, esc) {
  const mapUrl = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${(s.venue_en ?? s.venue).replace(/^Near /, '')}, ${s.address ?? s.area_en}, Cyprus`)}`;
  const daysJs = JSON.stringify(T.days.map((d) => ({ d: d.date, s: d.stops.map((s) => ({ p: [s.lon, s.lat], t: s.time, v: EN ? s.venue_en ?? s.venue : s.venue, r: EN ? s.area_en : s.area, u: mapUrl(s) })) })));
  const WD = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const chips = T.days.map((d) => `<button type="button" class="tchip" data-date="${d.date}"><small>${WD[new Date(`${d.date}T12:00:00Z`).getUTCDay()]}</small>${+d.date.slice(8)}</button>`).join('');
  const truck = `<svg viewBox="0 0 78 46" width="58" height="34" aria-hidden="true"><g transform="translate(0 2)"><rect x="0" y="6" width="54" height="30" rx="5" fill="#C8102E"/><path d="M54 14h12l10 11v11H54z" fill="#A50D25"/><path d="M58 17h7l6 7h-13z" fill="#DDEFF5"/><path d="M6 24c8-7 16 5 26-2s14 3 18-1" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="14" cy="38" r="6.5" fill="#13263B"/><circle cx="14" cy="38" r="2.5" fill="#fff"/><circle cx="62" cy="38" r="6.5" fill="#13263B"/><circle cx="62" cy="38" r="2.5" fill="#fff"/><circle cx="74" cy="31" r="2.2" fill="#FFE08A"/></g></svg>`;
  return `<figure class="tmap" id="tmap">
    <div class="tchips" role="tablist" aria-label="${EN ? 'Day' : 'День'}">${chips}</div>
    <div class="tbox" id="tbox" aria-label="${EN ? 'Truck route map for the selected day' : 'Карта маршрута грузовика в выбранный день'}"></div>
    <figcaption class="tcap" id="tcap" aria-live="polite"></figcaption>
    <ol class="tlist" id="tlist"></ol>
    <p class="tsrc">${EN ? 'Points: OpenStreetMap and store websites. Map: OpenFreeMap, © OpenStreetMap contributors.' : 'Точки: OpenStreetMap и сайты магазинов. Карта: OpenFreeMap, © участники OpenStreetMap.'}</p>
    <template id="ttruck">${truck}</template>
  </figure>
<script>(function () {
  var D = ${daysJs}, EN = ${EN ? 'true' : 'false'};
  var WDL = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  var fig = document.getElementById('tmap'), box = document.getElementById('tbox'), cap = document.getElementById('tcap'), list = document.getElementById('tlist');
  var now = new Date(), today = now.toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), hm = now.toLocaleTimeString('en-GB', { timeZone: 'Europe/Nicosia', hour: '2-digit', minute: '2-digit', hour12: false });
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, M = null, pins = [], groups = [], on = -1, cs = [], truck = null, raf = null, cur = null, ready = false;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function stops(date) { return (D.filter(function (d) { return d.d === date; })[0] || { s: [] }).s; }
  function plural(n) { if (EN) return n === 1 ? 'stop' : 'stops'; var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'остановка' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'остановки' : 'остановок'; }
  function mark(i) { on = i; pins.forEach(function (p, k) { p.getElement().classList.toggle('on', groups[k].indexOf(i) > -1); }); list.querySelectorAll('li').forEach(function (li) { li.classList.toggle('on', +li.dataset.i === i); }); }
  function curve(a, b, side) { // плавная дуга между точками: 24 шага квадратичной кривой
    var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, k = .18 * side, c = [mx - (b[1] - a[1]) * k, my + (b[0] - a[0]) * k], out = [];
    for (var i = 0; i <= 24; i++) { var t = i / 24, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]); }
    return out;
  }
  function text(date) {
    var s = stops(date), d = new Date(date + 'T12:00:00Z'), wd = WDL[d.getUTCDay()];
    cap.innerHTML = '<b>' + (date === today ? (EN ? 'Today' : 'Сегодня') : wd.charAt(0).toUpperCase() + wd.slice(1) + ', ' + d.getUTCDate() + (EN ? ' December' : ' декабря')) + '</b> · ' + s.length + ' ' + plural(s.length) + ', ' + s[0].t.split('–')[0] + '–' + s[s.length - 1].t.split('–')[1];
    list.innerHTML = s.map(function (x, i) { return '<li data-i="' + i + '"><span class="n b' + (i % 3) + '">' + (i + 1) + '</span><span class="tm">' + esc(x.t) + '</span><span class="v"><b>' + esc(x.v) + '</b> · ' + esc(x.r) + '</span><a href="' + x.u + '" target="_blank" rel="noopener">' + (EN ? 'Map' : 'Карта') + ' ↗</a></li>'; }).join('');
    list.querySelectorAll('li').forEach(function (li) { li.addEventListener('click', function (e) { if (e.target.tagName === 'A') return; var i = +li.dataset.i; mark(i); if (M) M.easeTo({ center: stops(cur)[i].p, zoom: Math.max(M.getZoom(), 17), duration: still ? 0 : 700 }); }); });
  }
  function render() { // остановки ближе 17 px на экране — один шар на их общем месте с номерами «3·4»; приблизишь — разойдутся
    pins.forEach(function (p) { p.remove(); }); pins = []; groups = []; if (!cs.length) return;
    var pt = cs.map(function (x) { return M.project(x.p); }), used = [];
    cs.forEach(function (x, k) { if (used[k]) return; var g = [k]; used[k] = 1;
      for (var grow = true; grow;) { grow = false; for (var j = k + 1; j < cs.length; j++) if (!used[j] && g.some(function (m) { return Math.hypot(pt[m].x - pt[j].x, pt[m].y - pt[j].y) < 17; })) { g.push(j); used[j] = 1; grow = true; } }
      g.sort(function (x, y) { return x - y; });
      groups.push(g); });
    groups.forEach(function (g) {
      var lng = 0, lat = 0; g.forEach(function (k) { lng += cs[k].p[0]; lat += cs[k].p[1]; }); lng /= g.length; lat /= g.length;
      var el = document.createElement('button'); el.type = 'button'; el.className = 'tpin b' + (g[0] % 3) + (g.length > 1 ? ' multi' : '');
      el.innerHTML = '<b class="ball"><i></i><span>' + g.map(function (k) { return k + 1; }).join('·') + '</span></b>';
      el.setAttribute('aria-label', g.map(function (k) { return (k + 1) + '. ' + cs[k].v; }).join(', '));
      el.addEventListener('click', function () { mark(g[0]); if (g.length > 1) { var bb = new maplibregl.LngLatBounds(cs[g[0]].p, cs[g[0]].p); g.forEach(function (k) { bb.extend(cs[k].p); }); M.fitBounds(bb, { padding: 90, maxZoom: 18, duration: still ? 0 : 900 }); } });
      pins.push(new maplibregl.Marker({ element: el }).setLngLat([lng, lat]).addTo(M)); });
    if (on > -1) mark(on);
  }
  function pick(date) {
    cur = date; if (raf) cancelAnimationFrame(raf);
    fig.querySelectorAll('.tchip').forEach(function (c) { c.setAttribute('aria-selected', c.dataset.date === date ? 'true' : 'false'); });
    text(date); if (!ready) return;
    var s = stops(date), target = s.length - 1, i;
    if (date === today) for (i = 0; i < s.length; i++) if (s[i].t.split('–')[1] > hm) { target = i; break; }
    var line = [], segs = [];
    for (i = 1; i < s.length; i++) { var c = curve(s[i - 1].p, s[i].p, i % 2 ? 1 : -1); segs.push(c); line = line.concat(i > 1 ? c.slice(1) : c); }
    M.getSource('troute').setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: line.length ? line : [s[0].p, s[0].p] } });
    cs = s; on = -1;
    var b = new maplibregl.LngLatBounds(s[0].p, s[0].p); s.forEach(function (x) { b.extend(x.p); });
    truck.setLngLat(s[0].p); truck.getElement().style.opacity = 0; mark(0);
    M.fitBounds(b, { padding: { top: 70, bottom: 40, left: 50, right: 50 }, maxZoom: 14.5, duration: still ? 0 : 1600, essential: true });
    M.once('moveend', function () { if (cur !== date) return; render(); drive(segs, target); });
  }
  function drive(segs, to) {
    var el = truck.getElement(); el.style.opacity = 1;
    if (still || !to) { truck.setLngLat(to ? segs[to - 1][24] : stops(cur)[0].p); mark(to); return; }
    var k = 0, t0 = null, dur = 1100;
    function step(ts) { if (t0 === null) t0 = ts; var f = Math.min(1, (ts - t0) / dur), e = f < .5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2, c = segs[k], j = Math.min(23, Math.floor(e * 24)), r = e * 24 - j;
      var p = [c[j][0] + (c[j + 1][0] - c[j][0]) * r, c[j][1] + (c[j + 1][1] - c[j][1]) * r]; truck.setLngLat(p);
      el.firstElementChild.style.transform = c[j + 1][0] < c[j][0] ? 'scaleX(-1)' : '';
      if (f < 1) { raf = requestAnimationFrame(step); return; }
      k++; mark(k); if (k < to) { t0 = null; setTimeout(function () { raf = requestAnimationFrame(step); }, 350); } }
    raf = requestAnimationFrame(step);
  }
  function lang() { var f = EN ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']] : ['coalesce', ['get', 'name:ru'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
    M.getStyle().layers.forEach(function (l) { if (l.type === 'symbol' && l.layout && l.layout['text-field'] && JSON.stringify(l.layout['text-field']).indexOf('name') > -1) M.setLayoutProperty(l.id, 'text-field', f); }); }
  function boot() {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.css'; document.head.appendChild(css);
    var js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js';
    js.onerror = function () { box.hidden = true; };
    js.onload = function () {
      try {
        M = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/positron', center: [33.2, 34.95], zoom: 7.3, attributionControl: { compact: true }, cooperativeGestures: true,
          locale: EN ? {} : { 'CooperativeGesturesHandler.WindowsHelpText': 'Чтобы приблизить, крутите колесо с Ctrl', 'CooperativeGesturesHandler.MacHelpText': 'Чтобы приблизить, крутите колесо с ⌘', 'CooperativeGesturesHandler.MobileHelpText': 'Двигайте карту двумя пальцами', 'NavigationControl.ZoomIn': 'Приблизить', 'NavigationControl.ZoomOut': 'Отдалить' } });
        M.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
        M.on('error', function () {});
        M.on('load', function () {
          lang();
          M.addSource('troute', { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } } });
          M.addLayer({ id: 'troute-halo', type: 'line', source: 'troute', paint: { 'line-color': '#fff', 'line-width': 6.5, 'line-opacity': .95 }, layout: { 'line-cap': 'round' } });
          M.addLayer({ id: 'troute', type: 'line', source: 'troute', paint: { 'line-color': '#C8102E', 'line-width': 6.5, 'line-dasharray': [1.1, 1.1] }, layout: { 'line-cap': 'round' } });
          var t = document.createElement('div'); t.className = 'ttruck'; t.appendChild(document.getElementById('ttruck').content.firstElementChild.cloneNode(true));
          truck = new maplibregl.Marker({ element: t, anchor: 'bottom', offset: [0, -14] }).setLngLat([33.2, 34.95]).addTo(M);
          var at = box.querySelector('.maplibregl-ctrl-attrib'); if (at) at.classList.remove('maplibregl-compact-show');
          M.on('zoomend', render);
          ready = true; pick(cur);
        });
      } catch (e) { box.hidden = true; }
    };
    document.head.appendChild(js);
  }
  var chips = fig.querySelectorAll('.tchip'), next = null;
  chips.forEach(function (c) { if (c.dataset.date < today) c.hidden = true; else if (!next) next = c.dataset.date; c.addEventListener('click', function () { pick(c.dataset.date); }); });
  if (!next) { chips.forEach(function (c) { c.hidden = false; }); next = D[D.length - 1].d; }
  pick(next);
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); boot(); } }, { rootMargin: '300px' }); io.observe(box); } else boot();
})();</script>`;
}

export function buildTruck({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const T = loadTruck();
  if (!T) return null;
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), P = `${EN ? '/en' : ''}${TRUCK_PATH}`, X = `${EN ? '/en' : ''}/cyprus/christmas/`;
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: ART_CSS + `
    .tday { margin-top: 26px; } .tday[hidden] { display: none; } .tday h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 8px; display: flex; gap: 10px; align-items: baseline; }
    .tday h2 small { font: 600 .8rem var(--body); color: #fff; background: var(--copper); padding: 2px 8px; border-radius: 999px; } .tday h2 small[hidden] { display: none; }
    .stops { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--line); }
    .stops li { display: grid; grid-template-columns: 118px minmax(0, 1fr); gap: 2px 14px; padding: 12px 4px; border-bottom: 1px solid var(--line); }
    .stops .tm { font-weight: 700; font-variant-numeric: tabular-nums; } .stops b { font-weight: 650; } .stops span { color: var(--muted); font-size: .92rem; }
    .stops a { grid-column: 2; color: var(--patina); font-weight: 600; font-size: .9rem; text-underline-offset: 3px; }
    @media (max-width: 480px) { .stops li { grid-template-columns: 1fr; } .stops a { grid-column: 1; } }
    .tnone { margin-top: 24px; color: var(--muted); } .tnone[hidden] { display: none; }
    .tmap { margin: 22px 0 8px; }
    .tbox { height: 420px; border-radius: 18px; overflow: hidden; border: 1px solid var(--line); background: #E8EEF0; } .tbox[hidden] { display: none; }
    @media (max-width: 520px) { .tbox { height: 360px; } }
    .tpin { width: 22px; height: 22px; border: 0; padding: 0; background: none; cursor: pointer; z-index: 2; } .tpin.on { z-index: 3; }
    .tpin .ball { position: relative; width: 22px; height: 22px; border-radius: 50%; color: #fff; font: 800 11px/1 var(--body); display: grid; place-items: center;
      background: radial-gradient(circle at 32% 28%, rgba(255, 255, 255, .75) 0 2px, rgba(255, 255, 255, 0) 6px), var(--ball); box-shadow: inset -3px -3px 5px rgba(0, 0, 0, .22), 0 2px 4px rgba(19, 38, 59, .35); }
    .tpin i { position: absolute; left: 50%; top: -5px; width: 9px; height: 5px; margin-left: -4.5px; border-radius: 2px 2px 1px 1px; background: linear-gradient(90deg, #B8860B, #F6D365 45%, #B8860B); }
    .tpin i::before { content: ""; position: absolute; left: 50%; top: -5px; width: 5px; height: 5px; margin-left: -2.5px; border: 1.5px solid #B8860B; border-radius: 50%; }
    .tpin span { position: relative; text-shadow: 0 1px 1px rgba(0, 0, 0, .35); }
    .tpin.multi { width: auto; } .tpin.multi .ball { width: auto; min-width: 22px; padding: 0 6px; border-radius: 11px; }
    .b0 { --ball: #C8102E; } .b1 { --ball: #1E7A4C; } .b2 { --ball: #D9A21B; }
    .tpin.on .ball { box-shadow: inset -3px -3px 5px rgba(0, 0, 0, .22), 0 0 0 2px #fff, 0 0 10px 4px rgba(246, 211, 101, .95); animation: tswing 1.6s ease-in-out infinite; transform-origin: 50% -10px; }
    @keyframes tswing { 0%, 100% { rotate: -7deg; } 50% { rotate: 7deg; } }
    @media (prefers-reduced-motion: reduce) { .tpin.on .ball { animation: none; } }
    .ttruck { pointer-events: none; transition: opacity .3s; filter: drop-shadow(0 3px 3px rgba(19, 38, 59, .3)); z-index: 1; } .ttruck svg { display: block; }
    .tchips { display: flex; gap: 6px; overflow-x: auto; padding: 0 0 12px; scrollbar-width: none; } .tchips::-webkit-scrollbar { display: none; }
    .tchip { flex: none; min-width: 48px; border: 1px solid var(--line); background: var(--card); border-radius: 12px; padding: 5px 8px 6px; font: 700 1.05rem/1.1 var(--body); color: var(--text); cursor: pointer; display: grid; justify-items: center; }
    .tchip small { font: 600 .72rem var(--body); color: var(--muted); } .tchip[hidden] { display: none; }
    .tchip[aria-selected="true"] { background: #C8102E; border-color: #C8102E; color: #fff; } .tchip[aria-selected="true"] small { color: #FFE3E7; }
    .tcap { margin-top: 12px; font-size: 1.05rem; }
    .tlist { list-style: none; padding: 0; margin: 8px 0 0; border-top: 1px solid var(--line); }
    .tlist li { display: grid; grid-template-columns: 26px 118px minmax(0, 1fr) auto; gap: 4px 10px; align-items: baseline; padding: 9px 2px; border-bottom: 1px solid var(--line); cursor: pointer; }
    .tlist .n { display: inline-grid; place-items: center; width: 24px; height: 24px; border-radius: 50%; color: #fff; font: 800 .8rem var(--body); align-self: center; background: radial-gradient(circle at 32% 28%, rgba(255, 255, 255, .7) 0 2px, rgba(255, 255, 255, 0) 6px), var(--ball); box-shadow: inset -3px -3px 5px rgba(0, 0, 0, .2); }
    .tlist li.on { background: #FCEFF1; } .tlist .tm { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; } .tlist .v { color: var(--muted); font-size: .95rem; } .tlist .v b { color: var(--text); font-weight: 650; }
    .tlist a { color: var(--patina); font-weight: 600; font-size: .9rem; white-space: nowrap; }
    @media (max-width: 520px) { .tlist li { grid-template-columns: 26px minmax(0, 1fr) auto; } .tlist .v { grid-column: 2 / 4; grid-row: 2; } }
    .tall { font: 700 1.6rem/1.1 var(--display); margin: 34px 0 0; }
    .tsrc { margin: 8px 0 0; font-size: .8rem; color: var(--muted); }` });
  const d = (iso) => new Date(`${iso}T12:00:00Z`);
  const dayTitle = (iso) => `${EN ? `${WD.en[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.en[d(iso).getUTCMonth()]}` : `${WD.ru[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.ru[d(iso).getUTCMonth()]}`}`;
  const map = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${(s.venue_en ?? s.venue).replace(/^Near /, '')}, ${s.address ?? s.area_en}, Cyprus`)}`;
  const n = T.days.reduce((k, x) => k + x.stops.length, 0), first = T.days[0].date, last = T.days[T.days.length - 1].date;
  const nStops = n % 10 === 1 && n % 100 !== 11 ? 'остановка' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'остановки' : 'остановок';
  const url = `${SITE_URL}${P}`, s0 = shell(X, false);
  const page = `${head({ title: t('Рождественский грузовик Coca-Cola на Кипре 2026: маршрут и остановки', 'Coca-Cola Christmas truck in Cyprus 2026: route and stops'),
    description: t(`Где и когда приезжает рождественский грузовик Coca-Cola: ${n} ${nStops} с 17 по 30 декабря в Лимассоле, Никосии, Пафосе и Ларнаке. Время и места на карте.`, `Where and when the Coca-Cola Christmas truck stops: ${n} stops from 17 to 30 December in Limassol, Nicosia, Paphos and Larnaca. Times and places on the map.`),
    url, image: `${SITE_URL}/cyprus/christmas/og.png`, type: 'website',
    ld: T.days.flatMap((x) => x.stops.map((s) => ({ '@context': 'https://schema.org', '@type': 'Event', name: t('Рождественский грузовик Coca-Cola', 'Coca-Cola Christmas truck'),
      startDate: `${x.date}T${s.time.split('–')[0]}:00+02:00`, endDate: `${x.date}T${s.time.split('–')[1]}:00+02:00`, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: s.venue_en ?? s.venue, address: { '@type': 'PostalAddress', addressLocality: s.area_en, addressCountry: 'CY' } }, url }))) })}
<div class="wrap">
  ${s0.top}
  <main class="art">
    <p class="crumb"><a href="${X}">${t('Рождество на Кипре', 'Christmas in Cyprus')}</a></p>
    <h1>${t('Рождественский грузовик Coca-Cola: маршрут', 'Coca-Cola Christmas truck: route')}</h1>
    <p class="meta">${t(`${n} ${nStops} с 17 по 30 декабря: Лимассол, Никосия, Пафос и Ларнака`, `${n} stops from 17 to 30 December: Limassol, Nicosia, Paphos and Larnaca`)}</p>
    <div class="body">
      <p>${t(`Маршрут сверен с <a href="${T.url}" target="_blank" rel="noopener">сайтом Coca-Cola</a> 23 декабря. Время на месте может сдвигаться, поэтому лучше приходить к началу остановки. Прошедшие дни скрываются сами.`, `Route checked against the <a href="${T.url_en}" target="_blank" rel="noopener">Coca-Cola website</a> on 23 December. Times on the day can shift, so it is best to arrive at the start of a stop. Past days are hidden automatically.`)}</p>
      ${truckMap(T, EN, esc)}
      <h2 class="tall">${t('Всё расписание', 'Full schedule')}</h2>
      ${T.days.map((x) => `<section class="tday" id="d-${x.date}" data-date="${x.date}"><h2>${esc(dayTitle(x.date))} <small hidden>${t('сегодня', 'today')}</small></h2><ul class="stops">${x.stops.map((s) => `
        <li><span class="tm">${esc(s.time)}</span><div><b>${esc(EN ? s.venue_en ?? s.venue : s.venue)}</b> <span>· ${esc(EN ? s.area_en : s.area)}</span></div><a href="${map(s)}" target="_blank" rel="noopener">${t('На карте', 'On the map')} ↗</a></li>`).join('')}
      </ul></section>`).join('\n      ')}
      <p class="tnone" id="tnone" hidden>${t('Маршрут грузовика на этот сезон закончился.', 'The truck’s route for this season is over.')}</p>
      <h2 class="tall">${t('Если грузовик не по пути: где ещё встретить Санту', 'Not on your way? Where else to meet Santa')}</h2>
      <ul>${[['christmas-village-statos-ayos-fotios-2026-11-21', 'Статос', 'Statos', 'каждый день до 6 января, время в программе не указано', 'every day until 6 January; the programme gives no exact time'],
        ['christmas-village-lofu-2026-11-21', 'Лофу', 'Lofou', '24, 26, 27, 31 декабря, 2 и 3 января, 15:00–17:00', '24, 26, 27 and 31 December, 2 and 3 January, 15:00–17:00'],
        ['christmas-village-deriniya-2026-11-21', 'Дериния', 'Deryneia', '24, 26 и 31 декабря, 16:00–18:00', '24, 26 and 31 December, 16:00–18:00'],
        ['vstrecha-s-santoy-iz-laplandii-2026-12-27', 'Mall of Cyprus, Никосия', 'Mall of Cyprus, Nicosia', '27–30 декабря, 15:00–18:30', '27–30 December, 15:00–18:30'],
        ['christmas-village-kalopanayotis-2026-11-21', 'Калопанайотис', 'Kalopanayiotis', '31 декабря в 16:00 и 1 января в 15:00, с подарками', '31 December at 16:00 and 1 January at 15:00, with presents']].map(([sl, ru, en, wr, we]) => `<li><a href="${EN ? '/en' : ''}/cyprus/afisha/${sl}/">${t(ru, en)}</a>: ${t(wr, we)}.</li>`).join('')}</ul>
      <p><a href="${X}">${t('Все рождественские события на Кипре →', 'All Christmas events in Cyprus →')}</a></p>
    </div>
  </main>
  ${s0.foot}
</div>
<script>(function () { var t = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), any = false;
  document.querySelectorAll('.tday').forEach(function (s) { var past = s.dataset.date < t; s.hidden = past; if (!past) any = true; if (s.dataset.date === t) s.querySelector('small').hidden = false; });
  document.getElementById('tnone').hidden = any; })();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, P), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, P, 'index.html'), page);
  console.log(`site${P}: ${n} остановок`);
  return { path: P, n, first, last };
}
