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
const OUTLINE = path.resolve('src/data/cyprus-outline.json');
// Узлы схемы: центры городов и посёлков по OpenStreetMap (Nominatim, 12.12.2026). Остановки привязаны к городу, не к точному адресу:
// точное место — по ссылке «На карте» у каждой остановки. Ларнака — середина между Ливадией и Оруклини (обе остановки там).
const TOWNS = [
  { id: 'pal', ru: 'Палиометохо', en: 'Paliometocho', lat: 35.1247, lon: 33.1917, m: /Paliometoho|Paliometocho/, at: 'L' },
  { id: 'lar', ru: 'Ларнака', en: 'Larnaca', lat: 34.968, lon: 33.652, m: /Larnaca/, at: 'R' },
  { id: 'paf', ru: 'Пафос', en: 'Paphos', lat: 34.7744, lon: 32.4232, m: /Paphos/, at: 'B' },
  { id: 'dal', ru: 'Дали', en: 'Dali', lat: 35.0226, lon: 33.4218, m: /^Dali/, at: 'L' },
  { id: 'nic', ru: 'Никосия', en: 'Nicosia', lat: 35.1747, lon: 33.3639, m: /Nicosia|Strovolos|Lakatamia|Engomi/, at: 'R' },
  { id: 'lim', ru: 'Лимассол', en: 'Limassol', lat: 34.6853, lon: 33.0333, m: /Limassol/, at: 'B' },
];
const townOf = (s) => TOWNS.find((x) => x.m.test(s.area_en)) ?? null;
export const TRUCK_PATH = '/cyprus/christmas/coca-cola-truck/';
const WD = { ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MON = { ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };

export function loadTruck() { return fs.existsSync(SRC) ? yaml.load(fs.readFileSync(SRC, 'utf8')) : null; }

function truckMap(T, EN, esc) {
  if (!fs.existsSync(OUTLINE)) return '';
  const O = JSON.parse(fs.readFileSync(OUTLINE, 'utf8'));
  const xy = (t) => [+((t.lon - O.lon0) * O.k * O.sx).toFixed(1), +((O.lat1 - t.lat) * O.sx).toFixed(1)];
  const short = (iso) => +iso.slice(8);
  // визиты: подряд идущие остановки в одном городе — один визит
  const visits = [];
  for (const d of T.days) for (const s of d.stops) {
    const tw = townOf(s); if (!tw) throw new Error(`truck map: нет города для ${s.area_en}`);
    const v = visits[visits.length - 1];
    if (v && v.t === tw.id) { if (!v.days.includes(d.date)) v.days.push(d.date); } else visits.push({ t: tw.id, days: [d.date] });
  }
  const used = TOWNS.filter((t) => visits.some((v) => v.t === t.id));
  const P = Object.fromEntries(used.map((t) => [t.id, xy(t)]));
  const segs = visits.slice(1).map((v, i) => {
    const [x1, y1] = P[visits[i].t], [x2, y2] = P[v.t], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, o = (i % 2 ? -1 : 1) * Math.min(70, L * 0.28);
    return `<path class="seg" d="M${x1} ${y1}Q${((x1 + x2) / 2 - (dy / L) * o).toFixed(1)} ${((y1 + y2) / 2 + (dx / L) * o).toFixed(1)} ${x2} ${y2}"/>`;
  });
  const dayStops = Object.fromEntries(T.days.map((d) => [d.date, d.stops]));
  const dates = (id) => [...new Set(visits.filter((v) => v.t === id).flatMap((v) => v.days))];
  const mon = EN ? 'Dec' : 'дек';
  const nodes = used.map((t) => {
    const [x, y] = P[t.id], lx = t.at === 'B' ? x : t.at === 'R' ? x + 28 : x - 28, ly = t.at === 'B' ? y + 52 : y - 2, an = t.at === 'B' ? 'middle' : t.at === 'R' ? 'start' : 'end', n = dates(t.id).reduce((k, d) => k + dayStops[d].filter((s) => townOf(s).id === t.id).length, 0);
    return `<g class="node" data-t="${t.id}" data-days="${dates(t.id).join(' ')}" tabindex="0" role="button" aria-label="${esc(EN ? t.en : t.ru)}">
      <circle class="halo" cx="${x}" cy="${y}" r="30"/><circle class="dot" cx="${x}" cy="${y}" r="17"/><text class="num" x="${x}" y="${y + 7}">${n}</text>
      <text class="lbl" x="${lx}" y="${ly}" text-anchor="${an}">${esc(EN ? t.en : t.ru)}<tspan class="dts" x="${lx}" dy="24">${dates(t.id).map(short).join(' · ')} ${mon}</tspan></text></g>`;
  }).join('');
  const flakes = [[60, 120], [150, 60], [330, 70], [470, 120], [700, 330], [760, 480], [560, 560], [90, 590], [300, 600], [880, 420], [640, 70]]
    .map(([x, y], i) => `<text class="flake" x="${x}" y="${y}" style="font-size:${18 + (i % 3) * 8}px">✻</text>`).join('');
  const truck = `<g id="truck"><g id="truckFlip"><g transform="translate(-38 -66)">
      <rect x="0" y="6" width="54" height="30" rx="5" fill="#C8102E"/><path d="M54 14h12l10 11v11H54z" fill="#A50D25"/><path d="M58 17h7l6 7h-13z" fill="#DDEFF5"/>
      <path d="M6 24c8-7 16 5 26-2s14 3 18-1" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <circle cx="14" cy="38" r="6.5" fill="#13263B"/><circle cx="14" cy="38" r="2.5" fill="#fff"/><circle cx="62" cy="38" r="6.5" fill="#13263B"/><circle cx="62" cy="38" r="2.5" fill="#fff"/>
      <circle cx="74" cy="31" r="2.2" fill="#FFE08A"/></g></g></g>`;
  const visitsJs = JSON.stringify(visits.map((v) => ({ t: v.t, d: v.days })));
  const daysJs = JSON.stringify(T.days.map((d) => ({ d: d.date, s: d.stops.map((s) => [townOf(s).id, s.time]) })));
  const namesJs = JSON.stringify(Object.fromEntries(used.map((t) => [t.id, EN ? t.en : t.ru])));
  const WD = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const chips = T.days.map((d) => `<button type="button" class="tchip" data-date="${d.date}"><small>${WD[new Date(`${d.date}T12:00:00Z`).getUTCDay()]}</small>${short(d.date)}</button>`).join('');
  return `<figure class="tmap" id="tmap">
    <svg viewBox="-20 130 760 495" role="img" aria-label="${EN ? 'Truck route map' : 'Схема маршрута грузовика'}">
      <rect x="-20" y="130" width="760" height="495" class="sea"/>${flakes}
      <path class="isl" d="${O.d}"/>
      <g class="route">${segs.join('')}</g>${nodes}${truck}
    </svg>
    <div class="tchips" role="tablist">${chips}</div>
    <figcaption class="tcap" id="tcap" aria-live="polite"></figcaption>
    <p class="tsrc">${EN ? 'Schematic: stops are shown by town, the exact place is in the “On the map” link. Island outline © OpenStreetMap contributors.' : 'Схема: остановки показаны по городам, точное место — по ссылке «На карте». Контур острова © участники OpenStreetMap.'}</p>
  </figure>
<script>(function () {
  var V = ${visitsJs}, D = ${daysJs}, N = ${namesJs}, EN = ${EN ? 'true' : 'false'};
  var M = EN ? ['', '', '', '', '', '', '', '', '', '', '', 'December'] : ['', '', '', '', '', '', '', '', '', '', '', 'декабря'];
  var WDL = EN ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
  var map = document.getElementById('tmap'), segs = map.querySelectorAll('.seg'), truck = document.getElementById('truck'), flip = document.getElementById('truckFlip'), cap = document.getElementById('tcap');
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var pos = 0, busy = null;
  function pt(i) { var s = segs[i]; if (i < 0) { var p = segs[0].getPointAtLength(0); return p; } return s.getPointAtLength(s.getTotalLength()); }
  function place(p, dir) { truck.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ')'); if (dir) flip.setAttribute('transform', dir < 0 ? 'scale(-1 1)' : ''); }
  function stops(date) { var x = D.filter(function (d) { return d.d === date; })[0]; return x ? x.s : []; }
  function plural(n) { if (EN) return n === 1 ? 'stop' : 'stops'; var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'остановка' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'остановки' : 'остановок'; }
  function caption(date) {
    if (!date) { cap.innerHTML = EN ? 'The truck’s route for this season is over.' : 'Маршрут грузовика на этот сезон закончился.'; return; }
    var s = stops(date), d = new Date(date + 'T12:00:00Z'), towns = [], i;
    for (i = 0; i < s.length; i++) if (towns.indexOf(N[s[i][0]]) < 0) towns.push(N[s[i][0]]);
    var when = date === today ? (EN ? 'Today' : 'Сегодня') : WDL[d.getUTCDay()].charAt(0).toUpperCase() + WDL[d.getUTCDay()].slice(1) + ', ' + (EN ? d.getUTCDate() + ' ' + M[11] : d.getUTCDate() + ' ' + M[11]);
    cap.innerHTML = '<b>' + when + '</b> · ' + towns.join(', ') + ' · ' + s.length + ' ' + plural(s.length) + ', ' + s[0][1].split('–')[0] + '–' + s[s.length - 1][1].split('–')[1] + ' <a href="#d-' + date + '">' + (EN ? 'Stops ↓' : 'Остановки ↓') + '</a>';
  }
  function visitOf(date) { for (var i = 0; i < V.length; i++) if (V[i].d.indexOf(date) >= 0) return i; return 0; }
  function drive(to, done) {
    if (busy) cancelAnimationFrame(busy);
    if (still || to === pos) { pos = to; place(pt(to - 1)); done && done(); return; }
    var dir = to > pos ? 1 : -1, i = dir > 0 ? pos : pos - 1, t0 = null, seg, len, from = 0;
    function step(ts) {
      seg = segs[i]; len = seg.getTotalLength(); if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / Math.max(380, len * 2.6)), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, l = dir > 0 ? e * len : (1 - e) * len;
      var p = seg.getPointAtLength(l), q = seg.getPointAtLength(Math.min(len, Math.max(0, l + dir * 2)));
      place(p, q.x - p.x === 0 ? 0 : q.x - p.x > 0 ? 1 : -1);
      if (k < 1) { busy = requestAnimationFrame(step); return; }
      pos += dir; i += dir; t0 = null;
      if (pos !== to) busy = requestAnimationFrame(step); else { busy = null; done && done(); }
    }
    busy = requestAnimationFrame(step);
  }
  function pick(date, anim) {
    map.querySelectorAll('.tchip').forEach(function (c) { c.setAttribute('aria-selected', c.dataset.date === date ? 'true' : 'false'); });
    var v = visitOf(date), ts = {}; stops(date).forEach(function (s) { ts[s[0]] = 1; });
    map.querySelectorAll('.node').forEach(function (n) { n.classList.toggle('on', !!ts[n.dataset.t]); });
    caption(date); drive(anim === false ? pos : v);
    if (anim === false) { pos = v; place(pt(v - 1)); }
    document.querySelectorAll('.tday').forEach(function (s) { s.classList.toggle('sel', s.dataset.date === date); });
  }
  var chips = map.querySelectorAll('.tchip'), next = null;
  chips.forEach(function (c) { if (c.dataset.date < today) c.hidden = true; else if (!next) next = c.dataset.date; c.addEventListener('click', function () { pick(c.dataset.date); }); });
  map.querySelectorAll('.node').forEach(function (n) {
    var go = function () { var ds = n.dataset.days.split(' '), d = ds.filter(function (x) { return x >= today; })[0]; if (d) pick(d); };
    n.addEventListener('click', go); n.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    if (n.dataset.days.split(' ').every(function (x) { return x < today; })) n.classList.add('past');
  });
  place(pt(-1), 1);
  if (!next) { pos = V.length - 1; place(pt(pos - 1)); caption(null); map.classList.add('done'); return; }
  var started = false, go = function () { if (started) return; started = true; map.classList.add('draw'); setTimeout(function () { pick(next); }, still ? 0 : 500); };
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); go(); } }, { threshold: .4 }); io.observe(map); } else go();
  caption(next);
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
    .tmap { margin: 22px 0 8px; } .tmap svg { display: block; width: 100%; height: auto; border-radius: 18px; border: 1px solid var(--line); }
    .tmap .sea { fill: #E4EFF2; } .tmap .flake { fill: #fff; opacity: .9; text-anchor: middle; }
    .tmap .isl { fill: #FBF7EE; stroke: #D9CCB3; stroke-width: 2; stroke-linejoin: round; }
    .tmap .seg { fill: none; stroke: #C8102E; stroke-width: 4; stroke-linecap: round; stroke-dasharray: 2 11; opacity: .75; }
    .tmap .node { cursor: pointer; outline: none; } .tmap .dot { fill: #fff; stroke: #C8102E; stroke-width: 4; } .tmap .halo { fill: #C8102E; opacity: 0; transform-box: fill-box; transform-origin: center; }
    .tmap .num { font: 800 19px var(--body); fill: #C8102E; text-anchor: middle; } .tmap .lbl { font: 700 26px var(--display); fill: var(--text); paint-order: stroke; stroke: #FBF7EE; stroke-width: 6px; stroke-linejoin: round; }
    .tmap .dts { font: 600 19px var(--body); fill: var(--muted); }
    .tmap .node.on .dot { fill: #C8102E; } .tmap .node.on .num { fill: #fff; } .tmap .node.on .halo { animation: tpulse 1.8s ease-out infinite; }
    .tmap .node.past { opacity: .4; } .tmap .node:focus-visible .dot { stroke: var(--patina); }
    @keyframes tpulse { 0% { opacity: .35; transform: scale(.6); } 100% { opacity: 0; transform: scale(1.6); } }
    .tmap #truck { filter: drop-shadow(0 3px 3px rgba(19, 38, 59, .25)); }
    .tchips { display: flex; gap: 6px; overflow-x: auto; padding: 12px 0 4px; scrollbar-width: none; } .tchips::-webkit-scrollbar { display: none; }
    .tchip { flex: none; min-width: 48px; border: 1px solid var(--line); background: var(--card); border-radius: 12px; padding: 5px 8px 6px; font: 700 1.05rem/1.1 var(--body); color: var(--text); cursor: pointer; display: grid; justify-items: center; }
    .tchip small { font: 600 .72rem var(--body); color: var(--muted); } .tchip[hidden] { display: none; }
    .tchip[aria-selected="true"] { background: #C8102E; border-color: #C8102E; color: #fff; } .tchip[aria-selected="true"] small { color: #FFE3E7; }
    .tcap { margin-top: 8px; font-size: 1rem; min-height: 1.5em; } .tcap a { color: var(--patina); font-weight: 600; white-space: nowrap; }
    .tsrc { margin: 6px 0 0; font-size: .8rem; color: var(--muted); }
    .tday.sel h2 { color: #C8102E; } .tday { scroll-margin-top: 16px; }
    @media (prefers-reduced-motion: reduce) { .tmap .node.on .halo { animation: none; opacity: .2; } }` });
  const d = (iso) => new Date(`${iso}T12:00:00Z`);
  const dayTitle = (iso) => `${EN ? `${WD.en[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.en[d(iso).getUTCMonth()]}` : `${WD.ru[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.ru[d(iso).getUTCMonth()]}`}`;
  const map = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${(s.venue_en ?? s.venue).replace(/^Near /, '')}, ${s.area_en}, Cyprus`)}`;
  const n = T.days.reduce((k, x) => k + x.stops.length, 0), first = T.days[0].date, last = T.days[T.days.length - 1].date;
  const url = `${SITE_URL}${P}`, s0 = shell(X, false);
  const page = `${head({ title: t('Рождественский грузовик Coca-Cola на Кипре 2026: маршрут и остановки', 'Coca-Cola Christmas truck in Cyprus 2026: route and stops'),
    description: t(`Где и когда приезжает рождественский грузовик Coca-Cola: ${n} остановок с 17 по 30 декабря в Лимассоле, Никосии, Пафосе и Ларнаке. Время и места на карте.`, `Where and when the Coca-Cola Christmas truck stops: ${n} stops from 17 to 30 December in Limassol, Nicosia, Paphos and Larnaca. Times and places on the map.`),
    url, image: `${SITE_URL}/cyprus/christmas/og.png`, type: 'website',
    ld: T.days.flatMap((x) => x.stops.map((s) => ({ '@context': 'https://schema.org', '@type': 'Event', name: t('Рождественский грузовик Coca-Cola', 'Coca-Cola Christmas truck'),
      startDate: `${x.date}T${s.time.split('–')[0]}:00+02:00`, endDate: `${x.date}T${s.time.split('–')[1]}:00+02:00`, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: s.venue_en ?? s.venue, address: { '@type': 'PostalAddress', addressLocality: s.area_en, addressCountry: 'CY' } }, url }))) })}
<div class="wrap">
  ${s0.top}
  <main class="art">
    <p class="crumb"><a href="${X}">${t('Рождество на Кипре', 'Christmas in Cyprus')}</a></p>
    <h1>${t('Рождественский грузовик Coca-Cola: маршрут', 'Coca-Cola Christmas truck: route')}</h1>
    <p class="meta">${t(`${n} остановок с 17 по 30 декабря: Лимассол, Никосия, Пафос и Ларнака`, `${n} stops from 17 to 30 December: Limassol, Nicosia, Paphos and Larnaca`)}</p>
    <div class="body">
      <p>${t('Расписание по анонсу маршрута. Время на месте может сдвигаться, поэтому лучше приходить к началу остановки. Прошедшие дни скрываются сами.', 'Schedule from the route announcement. Times on the day can shift, so it is best to arrive at the start of a stop. Past days are hidden automatically.')}</p>
      ${truckMap(T, EN, esc)}
      ${T.days.map((x) => `<section class="tday" id="d-${x.date}" data-date="${x.date}"><h2>${esc(dayTitle(x.date))} <small hidden>${t('сегодня', 'today')}</small></h2><ul class="stops">${x.stops.map((s) => `
        <li><span class="tm">${esc(s.time)}</span><div><b>${esc(EN ? s.venue_en ?? s.venue : s.venue)}</b> <span>· ${esc(EN ? s.area_en : s.area)}</span></div><a href="${map(s)}" target="_blank" rel="noopener">${t('На карте', 'On the map')} ↗</a></li>`).join('')}
      </ul></section>`).join('\n      ')}
      <p class="tnone" id="tnone" hidden>${t('Маршрут грузовика на этот сезон закончился.', 'The truck’s route for this season is over.')}</p>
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
