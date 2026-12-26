/**
 * Гид → Досуг и развлечения → Где смотреть фламинго (DEC-W130): /cyprus/guide/flamingo/ и /en/…: карта точек обзора и стоянок,
 * описание каждого места, наблюдения этой зимы, месяцы и правила. Данные – src/data/flamingo.yaml. Карта – OpenFreeMap, как у грузовика Coca-Cola.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

const SRC = path.resolve('src/data/flamingo.yaml');
const HUB_RU = '/cyprus/guide/', IDX_RU = '/cyprus/guide/flamingo/';
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Фламинго: стоит на одной ноге, голова внизу справа.
const BIRD = `<svg viewBox="0 0 44 52" width="38" height="45" aria-hidden="true"><path d="M20 30v19M20 49h5" stroke="#D9566F" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M24 30l5 7-6 4" stroke="#D9566F" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 26c1-9 10-14 19-12 7 1 10 6 8 11-2 6-9 8-15 7-5 0-9-2-12-6z" fill="#F58CA0"/><path d="M4 26c6 1 13-1 18-6-1 7-7 11-13 10-2-1-4-2-5-4z" fill="#E8607A"/><path d="M29 19c7-1 9-6 6-10-2-3-6-3-7 0" stroke="#F58CA0" stroke-width="4.2" fill="none" stroke-linecap="round"/><circle cx="29" cy="8.500" r="3.600" fill="#F58CA0"/><path d="M26.500 9.500c-3 .5-4.500 2.500-4 5.500 1.500 0 4-1.500 5.500-3.500z" fill="#fff"/><path d="M23 12.500c-.6.8-.7 1.600-.5 2.500.9 0 2-.5 3-1.300z" fill="#13263B"/><circle cx="29.500" cy="7.700" r=".9" fill="#13263B"/></svg>`;

// Стили и карта общие со страницей «Где посмотреть осликов» (build-donkeys.mjs).
export const MAP_CSS = `
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 32px 0 0; }
    .now { margin: 18px 0 0; padding: 14px 16px; background: #FDEEF1; border-radius: 14px; } .now b { font-weight: 700; }
    .fmap { height: 460px; margin: 16px 0 0; border-radius: 18px; overflow: hidden; border: 1px solid var(--line); background: #E8EEF0; } .fmap[hidden] { display: none; } @media (max-width: 520px) { .fmap { height: 400px; } }
    .fpin { position: relative; width: 38px; height: 45px; border: 0; padding: 0; background: none; cursor: pointer; z-index: 2; filter: drop-shadow(0 2px 2px rgba(19, 38, 59, .28)); } .fpin svg { display: block; } .fpin:hover, .fpin:focus-visible { z-index: 5; }
    .fpin i { position: absolute; right: -3px; bottom: 8px; min-width: 18px; height: 18px; border-radius: 9px; background: #13263B; color: #fff; font: 700 11px/18px var(--body); text-align: center; }
    .fpin.grp1 { width: 52px; height: 61px; } .fpin.grp1 svg { width: 52px; height: 61px; } .fpin.grp1 i { right: auto; left: 50%; transform: translateX(-50%); bottom: -14px; padding: 0 8px; white-space: nowrap; height: 20px; line-height: 20px; border-radius: 10px; }
    .ppin { width: 22px; height: 22px; border: 2px solid #fff; border-radius: 6px; background: #1F5FA3; color: #fff; font: 800 12px/1 var(--body); padding: 0; cursor: pointer; box-shadow: 0 1px 4px rgba(19, 38, 59, .35); z-index: 1; }
    .fpop { z-index: 6; } .fpop .maplibregl-popup-content { border-radius: 12px; padding: 12px 30px 12px 14px; font: 400 .92rem/1.4 var(--body); color: var(--text); display: grid; gap: 5px; } .fpop b { font-weight: 700; } .fpop span { color: var(--muted); } .fpop a { color: var(--patina); font-weight: 600; } .fpop .maplibregl-popup-close-button { font-size: 20px; width: 30px; height: 30px; }
    .fsrc { margin: 8px 0 0; font-size: .8rem; color: var(--muted); }
    .spots { display: grid; gap: 14px; margin: 18px 0 0; } .spot { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 18px; scroll-margin-top: 80px; } .spot[hidden] { display: none; }
    .spot h2 { font: 700 1.4rem/1.15 var(--display); margin: 0; display: flex; gap: 10px; align-items: baseline; } .spot h2 i { flex: none; width: 28px; height: 28px; border-radius: 14px; background: #13263B; color: #fff; font: 700 .9rem/28px var(--body); text-align: center; }
    .spot .rg { margin: 8px 0 0; color: var(--muted); font-size: .92rem; } .spot .rg b { color: #A8324A; font-weight: 700; } .spot p.tx { margin: 10px 0 0; }
    .spot dl { display: grid; grid-template-columns: 6.5rem minmax(0, 1fr); gap: 8px 14px; margin: 14px 0 0; } .spot dt { color: var(--muted); font-size: .9rem; padding-top: 2px; } .spot dd { margin: 0; } @media (max-width: 520px) { .spot dl { grid-template-columns: 1fr; gap: 2px; } .spot dd + dt { margin-top: 8px; } }
    .spot ul { margin: 14px 0 0; padding-left: 20px; } .spot li { margin: 5px 0; } .spot .lk { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 14px 0 0; font-weight: 600; } .spot .lk a { color: var(--patina); text-underline-offset: 3px; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; } .src a { color: var(--patina); text-underline-offset: 3px; }`;
export const mapScript = (S, R, EN) => `<script>(function () {
  var S = ${JSON.stringify(S)}, R = ${JSON.stringify(R)}, EN = ${EN}, box = document.getElementById('fmap'), chips = document.querySelectorAll('.fchips .chip'), M = null, pins = [], parks = [], groups = [], cur = '';
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(p) { return 'https://www.google.com/maps/dir/?api=1&destination=' + p[0] + ',' + p[1]; }
  function fit(id, now) { var b = new maplibregl.LngLatBounds(); S.forEach(function (s) { if (!id || s.r === id) b.extend([s.v[1], s.v[0]]); });
    M.fitBounds(b, { padding: { top: 70, bottom: 30, left: 45, right: 45 }, maxZoom: 13.2, duration: now || still ? 0 : 900 }); }
  function pick(id) { cur = id; chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.r === id)); });
    document.querySelectorAll('.spot').forEach(function (c) { c.hidden = !!id && c.dataset.r !== id; }); if (M) fit(id); }
  chips.forEach(function (c) { c.addEventListener('click', function () { pick(c.dataset.r); }); });
  box.addEventListener('click', function (e) { var h = e.target.closest('a[href^="#"]'), c = h && document.getElementById(h.getAttribute('href').slice(1)); if (c && c.hidden) { cur = ''; chips.forEach(function (x) { x.setAttribute('aria-pressed', String(!x.dataset.r)); }); document.querySelectorAll('.spot').forEach(function (x) { x.hidden = false; }); } });
  function el(cls, html, label) { var e = document.createElement('button'); e.type = 'button'; e.className = cls; e.innerHTML = html; e.setAttribute('aria-label', label); return e; }
  function lang() { var f = EN ? ['coalesce', ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']] : ['coalesce', ['get', 'name:ru'], ['get', 'name:en'], ['get', 'name_en'], ['get', 'name:latin'], ['get', 'name']];
    M.getStyle().layers.forEach(function (l) { if (l.type === 'symbol' && l.layout && l.layout['text-field'] && JSON.stringify(l.layout['text-field']).indexOf('name') > -1) M.setLayoutProperty(l.id, 'text-field', f); }); }
  function pop(s) { return '<b>' + s.k + '. ' + s.n + '</b><span>' + s.w + '</span><a href="' + (s.to || go(s.p)) + '" target="_blank" rel="noopener">' + (s.to ? (EN ? 'Directions' : 'Маршрут') : EN ? 'Drive to the parking' : 'Маршрут к стоянке') + ' ↗</a><a href="#' + s.id + '">' + (EN ? 'Details' : 'Подробнее') + ' ↓</a>'; }
  // Издалека – одна птица на район (число мест), вблизи – каждая на своей точке; соседние чуть раздвигаются, чтобы не закрывать друг друга.
  function spread() { var far = M.getZoom() < 10;
    groups.forEach(function (g) { g.getElement().style.display = far ? '' : 'none'; }); pins.forEach(function (p, i) { p.getElement().style.display = far && S[i].g ? 'none' : ''; });
    var q = S.map(function (s) { var p = M.project([s.v[1], s.v[0]]); return { x: p.x, y: p.y, ox: p.x, oy: p.y }; });
    for (var n = 0; n < 40; n++) for (var i = 0; i < q.length; i++) for (var j = i + 1; j < q.length; j++) { var dx = q[j].x - q[i].x || .01 * (j - i), dy = q[j].y - q[i].y || .01, d = Math.sqrt(dx * dx + dy * dy); if (d < 33) { var m = (33 - d) / 2 / d; q[i].x -= dx * m; q[i].y -= dy * m; q[j].x += dx * m; q[j].y += dy * m; } }
    pins.forEach(function (p, i) { p.setOffset(far ? [0, 0] : [q[i].x - q[i].ox, q[i].y - q[i].oy]); });
    var z = M.getZoom() > 11.6; parks.forEach(function (p) { p.getElement().style.display = z ? '' : 'none'; }); }
  function boot() {
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.css'; document.head.appendChild(css);
    var js = document.createElement('script'); js.src = 'https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js';
    js.onerror = function () { box.hidden = true; };
    js.onload = function () { try {
      M = new maplibregl.Map({ container: box, style: 'https://tiles.openfreemap.org/styles/positron', center: [33.45, 34.85], zoom: 8.6, attributionControl: { compact: true }, cooperativeGestures: true,
        locale: EN ? {} : { 'CooperativeGesturesHandler.WindowsHelpText': 'Чтобы приблизить, крутите колесо с Ctrl', 'CooperativeGesturesHandler.MacHelpText': 'Чтобы приблизить, крутите колесо с ⌘', 'CooperativeGesturesHandler.MobileHelpText': 'Двигайте карту двумя пальцами', 'NavigationControl.ZoomIn': 'Приблизить', 'NavigationControl.ZoomOut': 'Отдалить', 'Popup.Close': 'Закрыть' } });
      M.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right'); M.on('error', function () {});
      M.on('load', function () { lang();
        S.forEach(function (s) { (s.x ? [s.p, s.x] : s.p ? [s.p] : []).forEach(function (p) { var e = el('ppin', 'P', (EN ? 'Parking: ' : 'Стоянка: ') + s.n); e.addEventListener('click', function () { window.open(go(p), '_blank', 'noopener'); }); parks.push(new maplibregl.Marker({ element: e }).setLngLat([p[1], p[0]]).addTo(M)); });
          var b = el('fpin', document.getElementById('fbird').innerHTML + '<i>' + s.k + '</i>', s.k + '. ' + s.n), pu = new maplibregl.Popup({ offset: 34, maxWidth: '240px', className: 'fpop' }).setHTML(pop(s));
          pins.push(new maplibregl.Marker({ element: b, anchor: 'bottom' }).setLngLat([s.v[1], s.v[0]]).setPopup(pu).addTo(M)); });
        R.forEach(function (r) { var a = S.filter(function (s) { return s.r === r.id; }); if (a.length < 2) return; a.forEach(function (s) { s.g = true; });
          var e = el('fpin grp1', document.getElementById('fbird').innerHTML + '<i>' + r.c + '</i>', r.n + ': ' + r.c); e.addEventListener('click', function () { pick(r.id); });
          groups.push(new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat([a.reduce(function (k, s) { return k + s.v[1]; }, 0) / a.length, a.reduce(function (k, s) { return k + s.v[0]; }, 0) / a.length]).addTo(M)); });
        var at = box.querySelector('.maplibregl-ctrl-attrib'); if (at) at.classList.remove('maplibregl-compact-show');
        M.on("move", spread); fit(cur, true); spread();
        pins.forEach(function (p, i) { p.getElement().setAttribute("aria-label", S[i].k + ". " + S[i].n); }); });
    } catch (e) { box.hidden = true; } };
    document.head.appendChild(js);
  }
  if ('IntersectionObserver' in window) { var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); boot(); } }, { rootMargin: '300px' }); io.observe(box); } else boot();
})();</script>`;

export function buildFlamingo({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  if (!fs.existsSync(SRC)) return {};
  const D = yaml.load(fs.readFileSync(SRC, 'utf8')), EN = lang === 'en', t = (ru, en) => (EN ? en : ru), pre = EN ? '/en' : '', HUB = pre + HUB_RU, IDX = pre + IDX_RU, url = `${SITE_URL}${IDX}`;
  const L = (o) => (EN ? o.en : o.ru), { section } = sectionKit(esc);
  const dm = (d, y) => { const x = new Date(`${d}T12:00:00Z`); return `${x.getUTCDate()} ${(EN ? MON_EN : MON)[x.getUTCMonth()]}${y ? ` ${x.getUTCFullYear()}` : ''}`; };
  const dir = (p) => `https://www.google.com/maps/dir/?api=1&destination=${p[0]},${p[1]}`, at = (p) => `https://www.google.com/maps/search/?api=1&query=${p[0]},${p[1]}`;
  const spots = D.regions.flatMap((r) => D.spots.filter((s) => s.region === r.id)), n = spots.length;
  if (n !== D.spots.length) throw new Error('flamingo.yaml: у точки неизвестный region');
  const reg = Object.fromEntries(D.regions.map((r) => [r.id, L(r)]));
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + MAP_CSS });
  const s0 = shell(HUB, false);
  const card = (s, i) => { const x = L(s), same = s.walk === 0; return `
      <article class="spot" id="${s.id}" data-r="${s.region}">
        <h2><i>${i + 1}</i>${esc(x.name)}</h2>
        <p class="rg"><b>${esc(x.tag)}</b> · ${esc(reg[s.region])}</p>
        <p class="tx">${esc(x.text)}</p>
        <dl><dt>${t('Машина', 'Parking')}</dt><dd>${esc(x.park)}</dd><dt>${t('Свет', 'Light')}</dt><dd>${esc(x.light)}</dd></dl>
        <ul>${x.tips.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>
        <p class="lk"><a href="${dir(s.park)}" target="_blank" rel="noopener">${same ? t('Маршрут', 'Directions') : t('Маршрут к стоянке', 'Directions to the parking')} ↗</a>${same ? '' : `<a href="${at(s.view)}" target="_blank" rel="noopener">${t('Точка обзора', 'Viewpoint')} ↗</a>`}${s.extra ? `<a href="${dir(s.extra.park)}" target="_blank" rel="noopener">${t('Маршрут', 'Directions')}: ${esc(L(s.extra))} ↗</a>` : ''}</p>
      </article>`; };
  const S = spots.map((s, i) => ({ id: s.id, k: i + 1, r: s.region, n: L(s).name, w: L(s).tag, v: s.view, p: s.park, ...(s.extra ? { x: s.extra.park } : {}) }));
  const more = [
    { title: t('Где их видели этой зимой', 'Where they were seen this winter'), table: { head: [t('Дата', 'Date'), t('Где', 'Where'), t('Сколько', 'How many')], rows: D.sightings.map((x) => [dm(x.date), `[${L(x)}](${x.url})`, x.n]) },
      after: t('Это сообщения наблюдателей, а не полный подсчёт. Свежие записи смотрите на [странице BirdLife Cyprus](https://birdlifecyprus.org/guide-to-birdwatching/recent-sightings/): её обновляют каждые несколько дней.', 'These are observers’ reports, not a full count. See the [BirdLife Cyprus page](https://birdlifecyprus.org/guide-to-birdwatching/recent-sightings/) for the latest: it is updated every few days.') },
    { title: t('Когда ехать', 'When to go'), table: { head: [t('Месяц', 'Month'), t('Чего ждать', 'What to expect')], rows: EN ? [
      ['November', 'The first flocks arrive after rain'], ['December – February', 'The best time, most birds'], ['March', 'Some birds are still here'], ['April – October', 'The lakes dry up, few or no birds']] : [
      ['Ноябрь', 'После дождей прилетают первые стаи'], ['Декабрь – февраль', 'Лучшее время, птиц больше всего'], ['Март', 'Часть птиц ещё здесь'], ['Апрель – октябрь', 'Озёра пересыхают, птиц мало или нет']] },
      after: t('Всё зависит от дождей: фламинго кормятся на мелководье и улетают, когда озеро высыхает или становится слишком глубоким.\n\nПриезжайте утром или за полтора часа до заката. В конце декабря солнце садится около 16:40, в середине января около 16:55, в начале февраля около 17:10. В ветреный день птицы держатся дальше от берега.', 'It all depends on rain: flamingos feed in shallow water and leave when a lake dries out or gets too deep.\n\nCome in the morning or an hour and a half before sunset. The sun sets at about 16:40 in late December, 16:55 in mid-January and 17:10 in early February. On windy days the birds stay further from the shore.') },
    { title: t('Как не спугнуть', 'How not to scare them'), list: EN ? [
      'Do not walk or drive into the lake, even if it looks dry. At Larnaca Salt Lake it is forbidden.', 'If the birds raise their heads and start walking away, you are too close.', 'Leave the drone at home: the Larnaca lakes are in the airport zone, and Akrotiri is a military area.', 'Keep dogs on a lead and do not feed the birds.'] : [
      'Не заходите и не заезжайте в озеро, даже если оно кажется сухим. На Солёном озере Ларнаки это запрещено.', 'Если птицы подняли головы и пошли прочь, вы слишком близко.', 'Дрон оставьте дома: озёра Ларнаки в зоне аэропорта, а Акротири – военная территория.', 'Собаку держите на поводке, птиц не кормите.'] },
    { title: t('Что взять', 'What to bring'), list: EN ? [
      'Binoculars. Without them distant flocks are just pink dots.', 'For photos, a lens from 300 mm. A phone is enough only if you are lucky.', 'A warm windproof jacket: the lakes are open to the wind.', 'Shoes for mud and some water: there are almost no shops by the viewpoints.'] : [
      'Бинокль. Без него дальние стаи – просто розовые точки.', 'Для фото объектив от 300 мм. Телефона хватит, только если повезёт.', 'Куртку от ветра: у озёр открытое место.', 'Обувь для грязи и воду: магазинов у точек почти нет.'] },
  ];
  const desc = t(`${n} мест на Кипре, где зимой смотрят на фламинго: точки на карте, где поставить машину, в какое время ехать и где их видели этой зимой.`, `${n} places in Cyprus to watch flamingos in winter: viewpoints on a map, where to park, what time to go and where they were seen this winter.`);
  const doc = `${head({ title: t('Где посмотреть фламинго на Кипре: карта мест, парковки, лучшее время', 'Where to see flamingos in Cyprus: map, parking and best time'), description: desc, url, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Где посмотреть фламинго на Кипре', 'Where to see flamingos in Cyprus'), numberOfItems: n, itemListElement: spots.map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: { '@type': 'TouristAttraction', name: L(s).name, url: `${url}#${s.id}`, geo: { '@type': 'GeoCoordinates', latitude: s.view[0], longitude: s.view[1] }, isAccessibleForFree: true } })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Где смотреть фламинго', 'Where to see flamingos'), url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }] })}
<div class="wrap">
  ${s0.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Досуг и развлечения', 'Leisure and entertainment')}</p>
    <h1>${t('Где посмотреть фламинго на Кипре', 'Where to see flamingos in Cyprus')}</h1>
    <p class="lead">${t(`Каждую зиму фламинго прилетают на солёные озёра Ларнаки и Акротири. Собрали ${n} мест: откуда смотреть, где поставить машину и в какое время ехать. Все места бесплатные.`, `Every winter flamingos come to the salt lakes of Larnaca and Akrotiri. Here are ${n} places: where to watch from, where to park and when to go. All of them are free.`)}</p>
    <p class="now">${t(`<b>Сейчас сезон.</b> Больше всего птиц с декабря по февраль. Если вы в Ларнаке, начните с мечети Хала Султан Текке, а если едете с детьми – с парка Паттихио. В Лимассоле начните с экоцентра в Акротири.`, `<b>It is flamingo season.</b> Most birds are here from December to February. In Larnaca start at Hala Sultan Tekke, or at Pattichio Park with children. In Limassol start at the Akrotiri environmental centre.`)}</p>
    <div class="chips fchips" role="group" aria-label="${t('Где', 'Area')}">
      <button class="chip" type="button" data-r="" aria-pressed="true">${t('Все', 'All')} <small>${n}</small></button>${D.regions.map((r) => `
      <button class="chip" type="button" data-r="${r.id}" aria-pressed="false">${esc(L(r))} <small>${spots.filter((s) => s.region === r.id).length}</small></button>`).join('')}
    </div>
    <div class="fmap" id="fmap" aria-label="${t('Карта мест, где смотреть фламинго', 'Map of flamingo viewpoints')}"></div>
    <template id="fbird">${BIRD}</template>
    <p class="fsrc">${t('Нажмите на фламинго, чтобы приблизить район и узнать о месте. Вблизи появятся стоянки (P). Карта: OpenFreeMap, © участники OpenStreetMap.', 'Tap a flamingo to zoom in and see the places. Parking (P) shows up close. Map: OpenFreeMap, © OpenStreetMap contributors.')}</p>
    <div class="spots">${spots.map(card).join('')}
    </div>
    ${more.map(section).join('')}
    <p class="jump"><a href="${pre}/cyprus/articles/flamingo-na-kipre/">${t('Статья: откуда прилетают фламинго и почему они розовые →', 'Article: where flamingos come from and why they are pink →')}</a></p>
    <h2 class="grp">${t('Источники', 'Sources')}</h2>
    <ul class="src">${D.sources.map(([ru, en, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t(ru, en))}</a></li>`).join('')}</ul>
    <p class="meta">${t(`Проверено ${dm(D.checked, true)} года. Точки и стоянки – по OpenStreetMap и местам встреч BirdLife Cyprus.`, `Checked ${dm(D.checked, true)}. Viewpoints and parking come from OpenStreetMap and BirdLife Cyprus meeting points.`)}</p>
  </main>
  ${s0.foot}
</div>
<script>(function () { var m = +new Intl.DateTimeFormat('en', { timeZone: 'Europe/Nicosia', month: 'numeric' }).format(new Date()); if (m > 3 && m < 11) document.querySelector('.now').hidden = true; })();</script>
${mapScript(S, D.regions.map((r) => { const c = spots.filter((s) => s.region === r.id).length; return { id: r.id, n: L(r), c: EN ? `${c} places` : `${c} ${c < 5 ? 'места' : 'мест'}` }; }), EN)}
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), doc);
  console.log(`site${IDX}: ${n} мест`);
  return { flamingo: { n, label: t(`${n} мест на карте`, `${n} places on the map`), href: IDX, art: url, text: t('Где зимой смотреть на фламинго: карта, стоянки и лучшее время', 'Where to watch flamingos in winter: map, parking and best time') } };
}
