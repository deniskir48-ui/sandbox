/**
 * Гид → Другие сервисы → Падел и теннис (DEC-W119): /cyprus/guide/courts/ — падел- и теннисные корты Кипра: город, вид спорта,
 * «Открыто сейчас», бронь в Playtomic; /cyprus/guide/courts/<slug>/ — карточка клуба. Источник — src/content/courts/*.yaml:
 * список владельца (Gemini по Google Картам и Playtomic, 14.12.2026) с карточками мест (place_id). Цены — только с указанным
 * источником (сайт клуба или каталог padel-limassol.com). Устроено как ветклиники (build-vets.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/courts');
const DIR_EN = path.resolve('src/content/courts-en');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/courts/';
const CITIES = [['limassol', 'Лимассол', 'Limassol', 'Limassol'], ['nicosia', 'Никосия', 'Nicosia', 'Nicosia'], ['larnaca', 'Ларнака', 'Larnaca', 'Larnaca'],
  ['paphos', 'Пафос', 'Paphos', 'Paphos'], ['famagusta', 'Айя-Напа и Протарас', 'Paralimni', 'Ayia Napa & Protaras']];
const SPORTS = [['padel', 'Падел', 'Padel'], ['tennis', 'Теннис', 'Tennis']];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

const D = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Часы «Пн–Пт 08:00–13:00, 15:30–23:00; Сб, Вс …; Вс выходной» → {день (0 = Вс): [[с, до], …]}. «Круглосуточно» → весь день;
// закрытие после полуночи («07:00–01:00») считается до конца суток.
function parseHours(t) {
  if (!t) return null;
  if (/^Круглосуточно/.test(t)) return Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [['00:00', '24:00']]]));
  const out = {}, day = '(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс)', grp = `${day}(?:\\s*[–-]\\s*${day})?`, re = new RegExp(`(${grp}(?:\\s*,\\s*${grp})*)\\s+([^;]*?)(?=(?:[,;]\\s*${grp}(?:\\s*,\\s*${grp})*\\s+)|;|$)`, 'g');
  let m;
  while ((m = re.exec(t))) {
    const days = new Set();
    for (const g of m[1].split(/\s*,\s*/)) { const [a, b] = g.split(/\s*[–-]\s*/); const ia = D.indexOf(a), ib = b ? D.indexOf(b) : ia; for (let i = ia; ; i = (i + 1) % 7) { days.add(i); if (i === ib) break; } }
    const times = [...m[2].matchAll(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g)].map((x) => [x[1], x[2] <= x[1] ? '24:00' : x[2]]);
    for (const d of days) out[d] = /выходной/.test(m[2]) ? [] : times;
  }
  return Object.keys(out).length ? out : null;
}

export function loadCourts(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  const score = (v) => (v.google?.rating ?? 0) * Math.log10(10 + (v.google?.reviews ?? 0));
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const v = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    v.hoursRu = v.hours;
    return lang === 'en' && fs.existsSync(fe) ? { ...v, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : v;
  })
    .filter((v) => v.status === 'published')
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || score(b) - score(a));
}

export function buildCourts({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`;
  const list = loadCourts(lang);
  if (!list.length) return {};
  const CITY = Object.fromEntries(CITIES.map(([c, ru, , en]) => [c, EN ? en : ru]));
  const SPORT = Object.fromEntries(SPORTS.map(([s, ru, en]) => [s, EN ? en : ru]));
  const word = (n) => (EN ? (n === 1 ? 'club' : 'clubs') : plural(n, 'клуб', 'клуба', 'клубов'));
  const dateL = (d) => { const x = new Date(d); return EN ? `${x.getUTCDate()} ${MON_EN[x.getUTCMonth()]} ${x.getUTCFullYear()}` : `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
  const kind = (v) => (v.types.length > 1 ? t('Падел и теннис', 'Padel and tennis') : v.types[0] === 'padel' ? t('Падел-клуб', 'Padel club') : t('Теннисный клуб', 'Tennis club'));
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + `
    .slist .rt { color: var(--text); font-size: .9rem; font-weight: 700; white-space: nowrap; } .slist .rt small { color: var(--muted); font-weight: 500; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.padel { color: #fff; background: #2F7D4F; } .flg span.tennis { color: #13263B; background: #E9DFC8; }
    .oh { color: #1B6E3A; font-weight: 700; } .oh:not(:empty)::before { content: ' · '; color: var(--muted); font-weight: 400; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; }
    .vrow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .vrow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .vrow .chip { flex: none; min-height: 40px; }
    .stars { margin: 6px 0 0; font-size: 1.05rem; } .stars b { font-size: 1.25rem; } .stars small { color: var(--muted); }
    .psrc { display: block; color: var(--muted); font-size: .82rem; }` });
  const ccounts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((v) => v.city === c).length]));
  const th = (x) => x.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '');
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${th(x)}">${esc(x)}</a>`).join(', ');
  const link = (u, label) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label || u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…'))}</a>`;
  const mapUrl = (v) => `https://www.google.com/maps/search/?api=1${v.google?.place_id ? `&query_place_id=${v.google.place_id}` : ''}&query=${encodeURIComponent(`${v.name}, ${v.address}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');
  const g = (v) => (v.google?.rating ? v.google : null);
  const stars = (v) => (g(v) ? `★ ${g(v).rating.toFixed(1)} <small>· ${g(v).reviews}</small>` : '');
  const badges = (v) => `<span class="flg">${v.types.map((s) => `<span class="${s}">${esc(SPORT[s])}</span>`).join('')}${v.indoor ? `<span>${t('Есть крытые корты', 'Indoor courts')}</span>` : ''}${v.playtomic ? `<span>Playtomic</span>` : ''}</span>`;

  const tile = (v) => `
      <li data-city="${v.city}" data-sport="${v.types.join(' ')}" data-h="${esc(JSON.stringify(parseHours(v.hoursRu) || {}))}"><a href="${IDX}${v.slug}/">
        <span class="top"><b>${esc(v.name)}</b><span class="rt">${stars(v)}</span></span>
        <span class="where">${esc(v.district)}<span class="oh"></span></span>${badges(v)}
      </a></li>`;

  const detail = (v) => {
    const others = list.filter((x) => x.city === v.city && x.slug !== v.slug && x.types.some((s) => v.types.includes(s)));
    const gg = g(v);
    return `
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · <a href="${IDX}">${t('Падел и теннис', 'Padel and tennis')}</a> · <a href="${IDX}?city=${v.city}">${esc(CITY[v.city])}</a></p>
    <h1>${esc(v.name)}</h1>
    <p class="kicker">${kind(v)} · ${esc(v.district)}${v.district.includes(CITY[v.city]) ? '' : `, ${esc(CITY[v.city])}`}</p>
    ${gg ? `<p class="stars"><b>★ ${gg.rating.toFixed(1)}</b> ${t('из 5', 'out of 5')} <small>· ${gg.reviews} ${EN ? (gg.reviews === 1 ? 'review' : 'reviews') : plural(gg.reviews, 'отзыв', 'отзыва', 'отзывов')} ${t('в Google', 'on Google')}</small></p>` : ''}
    ${badges(v)}
    <dl class="facts">
      <dt>${t('Где', 'Where')}</dt><dd>${esc(v.district)}<br>${esc(v.address)}</dd>
      ${row(t('Корты', 'Courts'), v.courts)}${row(t('Часы', 'Hours'), v.hours)}
      ${v.price ? `<dt>${t('Цена', 'Price')}</dt><dd>${esc(v.price)}<span class="psrc">${t('по данным', 'source:')} ${esc(v.price_source)}</span></dd>` : ''}
      ${row(t('Телефон', 'Phone'), v.phone, tel)}${row(t('Бронь', 'Booking'), v.playtomic, (u) => link(u, 'Playtomic'))}
    </dl>
    <div class="acts">${v.playtomic ? `<a class="btn" href="${esc(v.playtomic)}" target="_blank" rel="noopener">${t('Забронировать в Playtomic', 'Book on Playtomic')} ↗</a>` : ''}${v.phone ? `<a class="btn" href="tel:${th(v.phone.split(',')[0])}">${t('Позвонить', 'Call')}</a>` : ''}<a class="btn" href="${mapUrl(v)}" target="_blank" rel="noopener">${t('Открыть на карте', 'Open in Maps')} ↗</a></div>
    <h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src"><li>${t('Google Карты', 'Google Maps')}</li>${v.playtomic ? `<li>${link(v.playtomic)}</li>` : ''}${v.price_source ? `<li>${esc(v.price_source)}</li>` : ''}</ul>
    <p class="meta">${t(`Проверено ${dateL(v.verified_at)}. Часы и цены меняются: перед игрой проверьте в Playtomic или позвоните.`, `Checked ${dateL(v.verified_at)}. Hours and prices change: check Playtomic or call before you play.`)}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие клубы', 'Other clubs')}"><h2>${t('Ещё', 'More')} ${v.types.length > 1 ? t('корты', 'courts') : v.types[0] === 'padel' ? t('падел', 'padel') : t('теннис', 'tennis')}: ${esc(CITY[v.city])}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const L = EN ? { till: 'open until ', one: 'club', many: 'clubs' } : { till: 'открыто до ', f: ['клуб', 'клуба', 'клубов'] };
  const nP = list.filter((v) => v.types.includes('padel')).length, nT = list.filter((v) => v.types.includes('tennis')).length;
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: t('Падел и теннис на Кипре: корты в Лимассоле, Никосии, Ларнаке, Пафосе и Айя-Напе', 'Padel and tennis in Cyprus: courts in Limassol, Nicosia, Larnaca, Paphos and Ayia Napa'),
    description: t(`${list.length} ${word(list.length)}: ${nP} с паделом и ${nT} с теннисом. Адреса, часы, какие корты, цены с источником, бронь в Playtomic и что открыто сейчас.`,
      `${list.length} clubs: ${nP} with padel and ${nT} with tennis. Addresses, hours, court types, sourced prices, Playtomic booking and what is open now.`),
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Падел и теннис на Кипре', 'Padel and tennis in Cyprus'), numberOfItems: list.length, itemListElement: list.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${idxUrl}${v.slug}/` })) },
      crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Падел и теннис', 'Padel and tennis'), idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Другие сервисы', 'Other services')}</p>
    <h1>${t('Падел и теннис на Кипре', 'Padel and tennis in Cyprus')}</h1>
    <p class="lead">${t(`${list.length} ${word(list.length)} с кортами: где играть, какие корты, часы, рейтинг в Google и бронь в Playtomic.`, `${list.length} clubs with courts: where to play, court types, hours, Google rating and Playtomic booking.`)}</p>
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => ccounts[c]).map(([c]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(CITY[c])} <small>${ccounts[c]}</small></button>`).join('')}
    </div>
    <div class="vrow">
      <label class="sel"><span>${t('Спорт', 'Sport')}</span><select id="f-sport"><option value="">${t('Падел и теннис', 'Padel and tennis')}</option>${SPORTS.map(([s]) => `<option value="${s}">${esc(SPORT[s])}</option>`).join('')}</select></label>
      <button class="chip" id="f-open" type="button" aria-pressed="false">${t('Открыто сейчас', 'Open now')} <small id="n-open"></small></button>
    </div>
    <script>var VL = ${JSON.stringify(L)};</script>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких клубов в Гиде нет. Попробуйте убрать один из фильтров.', 'No clubs match. Try removing a filter.')}</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">${t('Как читать список', 'How to read the list')}</h2>
      <p>${t(`<b>Рейтинг</b> из Google Карт на ${dateL(list[0].verified_at)}. <b>Цены</b> указаны, только если их публикует клуб или каталог, и с источником; актуальную цену слота смотрите в Playtomic при бронировании.`, `<b>Ratings</b> come from Google Maps as of ${dateL(list[0].verified_at)}. <b>Prices</b> are shown only where a club or a directory publishes them, with the source; check the current slot price in Playtomic when booking.`)}</p>
      <p>${t('<b>Открыто сейчас</b> считается по часам клуба и времени на Кипре. Многие падел-клубы бронируются только через приложение Playtomic.', '<b>Open now</b> uses the club’s hours and the time in Cyprus. Many padel clubs can only be booked through the Playtomic app.')}</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var cc = document.querySelectorAll('.chips .chip[data-city]'), ss = document.getElementById('f-sport'), ob = document.getElementById('f-open'), no = document.getElementById('n-open'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), st = { city: '', sport: '', open: false };
  var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), P = {};
  p.forEach(function (x) { P[x.type] = x.value; });
  var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(P.weekday), hm = P.hour + ':' + P.minute;
  items.forEach(function (li) { var h = JSON.parse(li.dataset.h || '{}')[wd] || [], till = ''; h.forEach(function (r) { if (hm >= r[0] && hm < r[1]) till = r[1] === '24:00' ? '00:00' : r[1]; });
    li.dataset.open = till ? '1' : ''; if (till) li.querySelector('.oh').textContent = VL.till + till; });
  function w(n) { if (VL.one) return n === 1 ? VL.one : VL.many; var a = n % 10, b = n % 100; return VL.f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2]; }
  function ok(li, open) { return (!st.city || li.dataset.city === st.city) && (!st.sport || li.dataset.sport.split(' ').indexOf(st.sport) > -1) && (!open || li.dataset.open === '1'); }
  function apply(push) {
    var n = 0, no2 = 0;
    items.forEach(function (li) { var v = ok(li, st.open); li.hidden = !v; if (v) n++; if (ok(li, true)) no2++; });
    cc.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    ss.value = st.sport; ss.classList.toggle('on', !!st.sport); no.textContent = no2;
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.sport || st.open); ob.setAttribute('aria-pressed', String(st.open));
    if (push) { var q = new URLSearchParams(); if (st.city) q.set('city', st.city); if (st.sport) q.set('sport', st.sport); if (st.open) q.set('open', '1'); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  cc.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  ss.addEventListener('change', function () { st.sport = ss.value; apply(true); });
  ob.addEventListener('click', function () { st.open = !st.open; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.sport = ''; st.open = false; apply(true); });
  var q = new URLSearchParams(location.search); st.city = q.get('city') || ''; st.sport = q.get('sport') || ''; st.open = q.get('open') === '1'; apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const v of list) {
    const url = `${idxUrl}${v.slug}/`, sp = shell(HUB, false), gg = g(v);
    const ld = { '@context': 'https://schema.org', '@type': 'SportsActivityLocation', name: v.name, url, ...(v.phone ? { telephone: v.phone.split(',')[0].trim() } : {}),
      address: { '@type': 'PostalAddress', streetAddress: v.address, addressLocality: CITIES.find(([c]) => c === v.city)[2], addressCountry: 'CY' },
      ...(gg ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: gg.rating, reviewCount: gg.reviews, bestRating: 5 } } : {}) };
    const where = `${v.district}${v.district.includes(CITY[v.city]) ? '' : `, ${CITY[v.city]}`}`;
    const description = (EN
      ? `${v.name}, ${where}: ${v.courts}. ${gg ? `★ ${gg.rating.toFixed(1)} on Google. ` : ''}Hours, address${v.playtomic ? ' and Playtomic booking' : ''}.`
      : `${v.name}, ${where}: ${v.courts}. ${gg ? `★ ${gg.rating.toFixed(1)} в Google. ` : ''}Часы, адрес${v.playtomic ? ' и бронь в Playtomic' : ''}.`).slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, v.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, v.slug, 'index.html'), `${head({ title: `${v.name}: ${kind(v).toLowerCase()}, ${where}`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Падел и теннис', 'Padel and tennis'), idxUrl], [v.name, url]])] })}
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
  console.log(`site${IDX}: ${list.length} ${word(list.length)} (${CITIES.map(([c]) => `${CITY[c]} ${ccounts[c]}`).join(', ')}; ${t('падел', 'padel')} ${nP}, ${t('теннис', 'tennis')} ${nT})`);
  return { courts: { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`,
    text: t('Падел- и теннисные корты: часы, рейтинг и бронь в Playtomic', 'Padel and tennis courts: hours, ratings and Playtomic booking') } };
}
