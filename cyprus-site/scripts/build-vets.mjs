/**
 * Гид → Другие сервисы → Ветклиники (DEC-W118): /cyprus/guide/vets/ — ветклиники Лимассола и Пафоса: город, район, «Открыто сейчас»,
 * /cyprus/guide/vets/<slug>/ — карточка. Источник — src/content/vets/*.yaml: список владельца (сводка Gemini по Google Картам
 * 13.12.2026), адрес, часы и услуги сверены с сайтами клиник, где сайт открывается (site_checked: true).
 * Рейтинг и сводка отзывов — по Google Картам; показываются, пока google.hidden не true.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/vets');
const HUB = '/cyprus/guide/';
const IDX = '/cyprus/guide/vets/';
const CITIES = [['limassol', 'Лимассол', 'Limassol'], ['nicosia', 'Никосия', 'Nicosia'], ['larnaca', 'Ларнака', 'Larnaca'], ['paphos', 'Пафос', 'Paphos'], ['famagusta', 'Айя-Напа и Протарас', 'Paralimni']];
const CITY = Object.fromEntries(CITIES.map(([c, t]) => [c, t]));
// Районы внутри города короткими кнопками (видны после выбора города); какие места входят — в подписи на плитке.
const ZONES = [['center', 'Центр', 'в центре Лимассола и Меса Гитонии', 'limassol'], ['east', 'Восток', 'на востоке Лимассола', 'limassol'],
  ['west', 'Запад', 'на западе Лимассола', 'limassol'], ['mobile', 'Выездной врач', 'с выездом на дом в Лимассоле', 'limassol'],
  ['paphos', 'Пафос и пригороды', 'в Пафосе и пригородах', 'paphos'], ['north', 'Пейя, Эмба, Полис', 'на севере округа Пафоса', 'paphos'],
  ['mobile_paphos', 'Выездной врач', 'с выездом на дом в округе Пафоса', 'paphos'],
  ['n_center', 'Центр', 'в центре Никосии', 'nicosia'], ['n_strovolos', 'Строволос', 'в Строволосе', 'nicosia'], ['n_lakatamia', 'Лакатамия', 'в Лакатамии', 'nicosia'],
  ['n_engomi', 'Энгоми', 'в Энгоми и Македонитиссе', 'nicosia'], ['n_east', 'Агландзия, Каймакли, Агиос Дометиос', 'в Агландзии, Каймакли и Агиос Дометиосе', 'nicosia'],
  ['n_suburbs', 'Цери, Дали, Лация, Палеометохо', 'в южных и западных пригородах Никосии', 'nicosia'],
  ['f_paralimni', 'Паралимни и Протарас', 'в Паралимни и Протарасе', 'famagusta'], ['f_napa', 'Сотира и Айя-Напа', 'рядом с Айя-Напой', 'famagusta'],
  ['f_villages', 'Дериния и Френарос', 'в Деринии и Френаросе', 'famagusta'],
  ['l_city', 'Ларнака', 'в Ларнаке', 'larnaca'], ['l_suburbs', 'Арадиппу, Ливадия, Ороклини', 'в пригородах Ларнаки', 'larnaca'], ['l_south', 'Кити и Менеу', 'в Кити и Менеу', 'larnaca'], ['l_rural', 'Скарину и Кофину', 'в Скарину и Кофину', 'larnaca']];
const ZONE = Object.fromEntries(ZONES.map(([z, t]) => [z, t]));
const FLAGS = [['h24', 'Экстренно 24/7'], ['cats', 'Только кошки'], ['sunday', 'Открыто в воскресенье'], ['home', 'Выезд на дом'], ['russian', 'Говорят по-русски'], ['exotic', 'Кролики и экзотика']];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const word = (n) => plural(n, 'клиника', 'клиники', 'клиник');
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

const D = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Часы из текста «Пн–Пт 09:00–13:00, 16:00–19:00; Сб …; Вс выходной» → {день недели (0 = Вс): [[с, до], …]} для «Открыто сейчас».
function parseHours(t) {
  const out = {}; if (!t) return null;
  t = t.replace(/Ежедневно/g, 'Пн–Вс');
  const day = '(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс)', grp = `${day}(?:\\s*[–-]\\s*${day})?`, re = new RegExp(`(${grp}(?:\\s*,\\s*${grp})*)\\s+([^;]*?)(?=(?:[,;]\\s*${grp}(?:\\s*,\\s*${grp})*\\s+)|;|$)`, 'g');
  let m;
  while ((m = re.exec(t))) {
    const days = new Set();
    for (const g of m[1].split(/\s*,\s*/)) { const [a, b] = g.split(/\s*[–-]\s*/); const ia = D.indexOf(a), ib = b ? D.indexOf(b) : ia; for (let i = ia; ; i = (i + 1) % 7) { days.add(i); if (i === ib) break; } }
    const times = [...m[2].matchAll(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g)].map((x) => [x[1], x[2]]);
    for (const d of days) out[d] = /выходной/.test(m[2]) ? [] : times;
  }
  return Object.keys(out).length ? out : null;
}

export function loadVets() {
  if (!fs.existsSync(DIR)) return [];
  const score = (v) => (v.google?.rating ?? 0) * Math.log10(10 + (v.google?.reviews ?? 0));
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => ({ slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
    .filter((v) => v.status === 'published')
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || ZONES.findIndex(([z]) => z === a.zone) - ZONES.findIndex(([z]) => z === b.zone) || score(b) - score(a));
}

export function buildVets({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const list = loadVets();
  if (!list.length) return {};
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: SCH_CSS + `
    .slist .rt { color: var(--text); font-size: .9rem; font-weight: 700; white-space: nowrap; } .slist .rt small { color: var(--muted); font-weight: 500; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.h24 { color: #fff; background: #B3261E; }
    .oh { color: #1B6E3A; font-weight: 700; } .oh:not(:empty)::before { content: ' · '; color: var(--muted); font-weight: 400; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .vrow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .vrow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .vrow .chip { flex: none; } .vrow .chip { min-height: 40px; }
    .sos { margin: 12px 0 0; padding: 10px 14px; border: 1px solid #E9B8B4; background: #FCF1F0; border-radius: 12px; }
    .sos summary { cursor: pointer; font-weight: 700; color: #B3261E; } .sos[open] summary { margin-bottom: 4px; }
    .sos b { display: block; font: 700 1.15rem/1.15 var(--display); } .sos ul { list-style: none; padding: 0; margin: 8px 0 0; } .sos li { margin: 4px 0; }
    .chips .chip[hidden], .sos li[hidden] { display: none; }
    .sos li.sc { margin: 10px 0 2px; font-weight: 700; color: var(--muted); font-size: .82rem; text-transform: uppercase; letter-spacing: .04em; }
    .sos a { color: #B3261E; font-weight: 700; white-space: nowrap; text-underline-offset: 3px; }
    .stars { margin: 6px 0 0; font-size: 1.05rem; } .stars b { font-size: 1.25rem; } .stars small { color: var(--muted); }
    .revs { margin: 14px 0 0; padding: 14px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
    .revs h2 { font: 700 1.15rem/1.1 var(--display); margin: 0 0 6px; } .revs p { margin: 0; } .revs small { display: block; margin-top: 8px; color: var(--muted); font-size: .82rem; }` });
  const counts = Object.fromEntries(ZONES.map(([z]) => [z, list.filter((v) => v.zone === z).length]));
  const ccounts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((v) => v.city === c).length]));
  const mobile = (v) => v.zone.startsWith('mobile');
  const th = (x) => x.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '');
  const tel = (p) => p.split(/,\s*(?![^(]*\))/).map((x) => `<a href="tel:${th(x)}">${esc(x)}</a>`).join(', ');
  const link = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…'))}</a>`;
  const mail = (m) => `<a href="mailto:${esc(m)}">${esc(m)}</a>`;
  // Карточка места в Google Картах по place_id, если он есть; иначе поиск по названию и адресу.
  const mapUrl = (v) => `https://www.google.com/maps/search/?api=1${v.google?.place_id ? `&query_place_id=${v.google.place_id}` : ''}&query=${encodeURIComponent(`${v.name.replace(/\s*\(.*\)$/, '')}, ${mobile(v) ? CITIES.find(([c]) => c === v.city)[2] : v.address}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');
  const g = (v) => (v.google && !v.google.hidden ? v.google : null);
  const stars = (v) => (g(v) ? `★ ${g(v).rating.toFixed(1)} <small>· ${g(v).reviews}</small>` : '');
  const flags = (v) => (v.flags || []).filter((f) => FLAGS.some(([k]) => k === f));
  const badges = (v) => (flags(v).length ? `<span class="flg">${flags(v).map((f) => `<span class="${f}">${esc(FLAGS.find(([k]) => k === f)[1])}</span>`).join('')}</span>` : '');

  const tile = (v) => `
      <li data-city="${v.city}" data-zone="${v.zone}" data-h="${esc(JSON.stringify(parseHours(v.hours) || {}))}"><a href="${IDX}${v.slug}/">
        <span class="top"><b>${esc(v.name)}</b><span class="rt">${stars(v)}</span></span>
        <span class="where">${esc(v.district)}<span class="oh"></span></span>${badges(v)}
      </a></li>`;

  const sosList = list.filter((v, i, a) => v.emergency_phone && a.findIndex((x) => x.emergency_phone && th(x.emergency_phone) === th(v.emergency_phone)) === i);
  const detail = (v) => {
    const others = list.filter((x) => x.zone === v.zone && x.slug !== v.slug);
    const gg = g(v);
    return `
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Ветклиники</a> · <a href="${IDX}?city=${v.city}">${esc(CITY[v.city])}</a></p>
    <h1>${esc(v.name)}</h1>
    <p class="kicker">Ветклиника · ${esc(v.district)}${v.district.includes(CITY[v.city]) ? '' : `, ${esc(CITY[v.city])}`}</p>
    ${gg ? `<p class="stars"><b>★ ${gg.rating.toFixed(1)}</b> из 5 <small>· ${gg.reviews} ${plural(gg.reviews, 'отзыв', 'отзыва', 'отзывов')} в Google</small></p>` : ''}
    ${badges(v)}
    ${gg && v.reviews_summary ? `<section class="revs"><h2>Что пишут в отзывах</h2><p>${esc(v.reviews_summary)}</p><small>Сводка отзывов в Google Картах на ${dateRu(v.verified_at)}. Мнения посетителей, а не оценка City Compas.</small></section>` : ''}
    <dl class="facts">
      <dt>Где</dt><dd>${esc(v.district)}${v.address ? `<br>${esc(v.address)}` : ''}</dd>
      ${row('Телефон', v.phone, tel)}${row('Экстренная линия', v.emergency_phone, tel)}${row('Часы', v.hours)}${row('Языки', v.languages)}
      ${row('Услуги', v.services)}${row('Email', v.email, mail)}${row('Сайт', v.website, link)}${row('Соцсети', v.social, link)}
    </dl>
    <div class="acts">${v.phone ? `<a class="btn" href="tel:${th(v.phone.split(',')[0])}">Позвонить</a>` : ''}${!mobile(v) ? `<a class="btn" href="${mapUrl(v)}" target="_blank" rel="noopener">Открыть на карте ↗</a>` : ''}</div>
    ${v.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${v.sources.map((u) => `<li>${link(u)}</li>`).join('')}<li>Google Карты</li></ul>` : ''}
    <p class="meta">Проверено ${dateRu(v.verified_at)}. Часы меняются, особенно в праздники: перед визитом позвоните.</p>
    ${others.length ? `<nav class="more" aria-label="Другие клиники"><h2>Ещё ветклиники ${ZONES.find(([z]) => z === v.zone)[2]}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: 'Ветклиники Кипра: Лимассол, Никосия, Ларнака, Пафос, Айя-Напа — адреса, часы, экстренная помощь и отзывы', description: `${list.length} ${word(list.length)} Лимассола, Никосии, Ларнаки, Пафоса, Айя-Напы и Протараса по районам: круглосуточные и экстренные линии, выезд на дом, где говорят по-русски, часы работы и что пишут в отзывах Google.`,
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Ветклиники Кипра', numberOfItems: list.length, itemListElement: list.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${idxUrl}${v.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Ветклиники', idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Другие сервисы</p>
    <h1>Ветклиники Кипра</h1>
    <p class="lead">${list.length} ${word(list.length)} по районам: часы, экстренные линии, выезд на дом и что пишут владельцы животных в отзывах Google.</p>
    <div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => ccounts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${ccounts[c]}</small></button>`).join('')}
    </div>
    <div class="vrow">
      <label class="sel"><span>Район</span><select id="f-zone" disabled><option value="">Сначала выберите город</option></select></label>
      <button class="chip" id="f-open" type="button" aria-pressed="false">Открыто сейчас <small id="n-open"></small></button>
    </div>
    <script>var VZ = ${JSON.stringify(ZONES.filter(([z]) => counts[z]).map(([z, t, , c]) => [z, t, c, counts[z]]))};</script>
    <details class="sos"><summary>Срочно? Экстренные номера</summary><ul>${CITIES.filter(([c]) => sosList.some((v) => v.city === c)).map(([c, ct]) => `<li class="sc" data-city="${c}">${esc(ct)}</li>${sosList.filter((v) => v.city === c).map((v) => `<li data-city="${c}"><a href="tel:${th(v.emergency_phone)}">${esc(v.emergency_phone.replace(/\s*\(.*\)/, ''))}</a> · <a href="${IDX}${v.slug}/" style="color:inherit;font-weight:600;white-space:normal">${esc(v.name.replace(/\s*\(.*\)$/, ''))}</a>${/\(.*\)/.test(v.emergency_phone) ? ` <small style="color:var(--muted)">${esc(v.emergency_phone.match(/\((.*)\)/)[1])}</small>` : ''}</li>`).join('')}`).join('')}</ul></details>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких клиник в Гиде нет. Попробуйте убрать один из фильтров.</p>
    <p class="empty" id="empty-open" hidden>Сейчас здесь все клиники закрыты. Если срочно, звоните по экстренным номерам вверху страницы или посмотрите открытые клиники в соседнем городе.</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">Как читать список</h2>
      <p><b>Рейтинг и отзывы</b> из Google Карт на ${dateRu(list[0].verified_at)}: звёзды и число отзывов, под ними в карточке клиники сводка того, что чаще пишут владельцы. Это мнения посетителей, а не оценка City Compas.</p>
      <p><b>Перед визитом</b> лучше позвонить: многие клиники принимают только по записи.</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var cc = document.querySelectorAll('.chips .chip[data-city]'), zs = document.getElementById('f-zone'), zcity = null, ob = document.getElementById('f-open'), no = document.getElementById('n-open'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), eo = document.getElementById('empty-open'), empty = document.getElementById('empty'), st = { city: '', zone: '', open: false };
  var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), P = {};
  p.forEach(function (x) { P[x.type] = x.value; });
  var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(P.weekday), hm = P.hour + ':' + P.minute, nOpen = 0;
  items.forEach(function (li) { var h = JSON.parse(li.dataset.h || '{}')[wd] || [], till = ''; h.forEach(function (r) { if (hm >= r[0] && hm < r[1]) till = r[1]; });
    li.dataset.open = till ? '1' : ''; if (till) { nOpen++; li.querySelector('.oh').textContent = 'открыто до ' + till; } });
  function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'клиника' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'клиники' : 'клиник'; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = (!st.city || li.dataset.city === st.city) && (!st.zone || li.dataset.zone === st.zone) && (!st.open || li.dataset.open === '1'); li.hidden = !v; if (v) n++; });
    cc.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    document.querySelectorAll('.sos li').forEach(function (li) { li.hidden = !!st.city && li.dataset.city !== st.city; });
    if (zcity !== st.city) { zcity = st.city; zs.innerHTML = st.city ? '<option value="">Все районы</option>' + VZ.filter(function (z) { return z[2] === st.city; }).map(function (z) { return '<option value="' + z[0] + '">' + z[1] + ' (' + z[3] + ')</option>'; }).join('') : '<option value="">Сначала выберите город</option>'; zs.disabled = !st.city; }
    zs.value = st.zone; zs.classList.toggle('on', !!st.zone);
    var no2 = 0; items.forEach(function (li) { if ((!st.city || li.dataset.city === st.city) && (!st.zone || li.dataset.zone === st.zone) && li.dataset.open === '1') no2++; }); no.textContent = no2;
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0 || st.open; eo.hidden = n > 0 || !st.open; reset.hidden = !(st.city || st.zone || st.open); ob.setAttribute('aria-pressed', String(st.open));
    if (push) { var q = new URLSearchParams(); if (st.city) q.set('city', st.city); if (st.zone) q.set('zone', st.zone); if (st.open) q.set('open', '1'); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  cc.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; st.zone = ''; apply(true); }); });
  zs.addEventListener('change', function () { st.zone = zs.value; apply(true); });
  ob.addEventListener('click', function () { st.open = !st.open; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.zone = ''; st.open = false; apply(true); });
  var q = new URLSearchParams(location.search); st.city = q.get('city') || ''; st.zone = q.get('zone') || ''; st.open = q.get('open') === '1'; apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const v of list) {
    const url = `${idxUrl}${v.slug}/`, sp = shell(HUB, false), gg = g(v);
    const ld = { '@context': 'https://schema.org', '@type': 'VeterinaryCare', name: v.name, url: v.website || url, ...(v.phone ? { telephone: v.phone.split(',')[0].trim() } : {}),
      address: { '@type': 'PostalAddress', streetAddress: mobile(v) ? undefined : v.address, addressLocality: CITIES.find(([c]) => c === v.city)[2], addressCountry: 'CY' } };
    const description = `${v.name}, ${v.district}, ${CITY[v.city]}: ${gg ? `★ ${gg.rating.toFixed(1)} (${gg.reviews} отзывов в Google), ` : ''}адрес, часы${v.emergency_phone ? ', экстренная линия' : ''} и что пишут в отзывах.`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, v.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, v.slug, 'index.html'), `${head({ title: `${v.name}: ветклиника, ${v.district}${v.district.includes(CITY[v.city]) ? '' : `, ${CITY[v.city]}`}`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Ветклиники', idxUrl], [v.name, url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(v)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`);
  }
  console.log(`site${IDX}: ${list.length} ${word(list.length)} (${CITIES.map(([c, t]) => `${t} ${ccounts[c]}`).join(', ')})`);
  return { vets: { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`, text: 'Ветклиники Лимассола, Никосии, Ларнаки, Пафоса и Протараса: часы, экстренные линии и отзывы' } };
}
