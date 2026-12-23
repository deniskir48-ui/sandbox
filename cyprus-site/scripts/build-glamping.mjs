/**
 * Гид → Отели и SPA → Глэмпинги и юрты (DEC-W114): /cyprus/guide/glamping/ — список с фильтрами, /cyprus/guide/glamping/<slug>/ — карточка.
 * Источник — src/content/glamping/*.yaml: список владельца, каждое место проверено по официальному сайту, соцсетям, Booking/Airbnb или картам;
 * что не подтвердилось, на сайт не попадает (status: published только у проверенных). Устроено так же, как бани (build-spa.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { trPlaces } from './i18n-places.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

const DIR = path.resolve('src/content/glamping');
// Английская версия (WEB-130): переводы текстовых полей — src/content/glamping-en/<slug>.yaml, подписи интерфейса — i18n-places.mjs.
const DIR_EN = path.resolve('src/content/glamping-en');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/glamping/';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['paphos', 'Пафос', 'в Пафосе'], ['nicosia', 'Никосия', 'в Никосии'], ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе']];
const CITY = Object.fromEntries(CITIES.map(([c, t]) => [c, t]));
const TYPES = [['dome', 'Купола'], ['yurt', 'Юрты'], ['tent', 'Шатры'], ['cabin', 'Домики'], ['unusual', 'Необычное жильё']];
const TYPE = Object.fromEntries(TYPES);
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const word = (n) => plural(n, 'место', 'места', 'мест');
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

export function loadGlamping(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const s = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    return lang === 'en' && fs.existsSync(fe) ? { ...s, sections: undefined, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : s;
  })
    .filter((s) => s.status === 'published')
    // Проверенные автором лично — первыми (как в аренде авто); дальше по типу жилья (купола, юрты, шатры, домики, необычное), внутри по городу и названию.
    .sort((a, b) => (b.checked === true) - (a.checked === true) || (a.closed === true) - (b.closed === true) || TYPES.findIndex(([t]) => t === a.type) - TYPES.findIndex(([t]) => t === b.type)
      || CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || a.name.localeCompare(b.name, 'en'));
}

export function buildGlamping({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`, out = (h) => (EN ? trPlaces(h) : h);
  const list = loadGlamping(lang);
  if (!list.length) return {};
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .slist .kind { color: var(--muted); font-size: .88rem; font-weight: 600; white-space: nowrap; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .sels.s1 { grid-template-columns: minmax(0, 320px); }` });
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((s) => s.city === c).length]));
  const where = (s) => [CITY[s.city], s.area && s.area !== CITY[s.city] ? s.area : null].filter(Boolean).join(', ');
  const ig = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">@${esc(u.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, ''))}</a>`;
  const site = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>`;
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${x.replace(/[^\d+]/g, '')}">${esc(x)}</a>`).join(', ');
  const src = (u) => (!/^https?:/.test(u) ? esc(u.charAt(0).toUpperCase() + u.slice(1)) : `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(decodeURI(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{70}).+$/, '$1…'))}</a>`);
  const mapUrl = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.address || s.area || ''}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');

  const { section, metaDesc } = sectionKit(esc);
  // Кнопка брони: подпись по сайту, куда она ведёт.
  const book = (u) => (/booking\.com/.test(u) ? (EN ? 'Prices and dates on Booking.com ↗' : 'Цены и даты на Booking.com ↗') : /wa\.me/.test(u) ? (EN ? 'Message on WhatsApp ↗' : 'Написать в WhatsApp ↗') : EN ? 'Check dates ↗' : 'Проверить даты ↗');

  const tile = (s) => `
      <li data-city="${s.city}" data-type="${s.type}"><a href="${IDX}${s.slug}/">
        <span class="top"><span class="nmw"><b>${esc(s.name)}</b>${s.checked ? '<span class="tag" title="Автор City Compas был здесь сам">Проверено лично</span>' : ''}</span><span class="kind">${esc(TYPE[s.type])}</span></span>
        <span class="where">${esc(where(s))}${s.capacity ? ` · ${esc(s.capacity)}` : ''}</span>
        ${s.tile_price ? `<span class="prc">${esc(s.tile_price)}</span>` : ''}
        ${s.units ? `<span class="lng">${esc(s.units)}</span>` : ''}
      </a></li>`;

  const detail = (s) => {
    const others = list.filter((x) => x.city === s.city && x.slug !== s.slug);
    return `
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Глэмпинги и юрты</a> · <a href="${IDX}?city=${s.city}">${esc(CITY[s.city])}</a></p>
    <h1>${esc(s.name)}</h1>
    <p class="kicker">${esc(TYPE[s.type])}</p>
    ${s.checked ? `<section class="op"><h2>Проверено лично</h2><p class="who">Автор City Compas был здесь сам.</p>${s.review ? `<p>${esc(s.review)}</p>` : ''}</section>` : ''}
    ${s.summary ? `<p class="ftext">${esc(s.summary)}</p>` : ''}
    <dl class="facts">
      <dt>Где</dt><dd>${esc(where(s))}${s.address ? `<br>${esc(s.address)}` : ''}</dd>
      ${row('Что сдают', s.units)}${row('Вместимость', s.capacity)}${row('Что есть', s.facilities)}${row('Животные', s.pets)}${row('Цена', s.price)}
      ${row('Телефон', s.phone, tel)}${row('Сайт', s.website, site)}${row('Instagram', s.instagram, ig)}
    </dl>
    <div class="acts">${s.booking ? `<a class="btn" href="${esc(s.booking)}" target="_blank" rel="noopener">${book(s.booking)}</a>` : ''}<a class="btn" href="${mapUrl(s)}" target="_blank" rel="noopener">Открыть на карте ↗</a></div>
    ${(s.sections ?? []).map(section).join('')}
    ${s.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${s.sources.map((u) => `<li>${src(u)}</li>`).join('')}</ul>` : ''}
    <p class="meta">Проверено ${dateRu(s.verified_at)}. Цены и условия меняются по сезонам: перед бронью уточняйте у хозяев.</p>
    ${others.length ? `<nav class="more" aria-label="Другие места"><h2>Ещё глэмпинги ${CITIES.find(([c]) => c === s.city)[2]}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  // Сравнение на странице раздела. Цены – из карточек (сайты заведений, проверено 23.12.2026); меняешь цену в карточке – поправь и здесь.
  const L = (slug, name) => `[${name}](${IDX}${slug}/)`;
  const compare = () => (EN ? [
    { title: 'How much a night costs', text: 'Price for the whole dome, tent or cabin, cheapest first. Only places that publish their prices are here.', table: { head: ['Place', 'Per night', 'Guests'], rows: [
      [`${L('cyprus-glamping-park', 'Cyprus Glamping Park')}, studio`, 'from €55', 'up to 4'], [`${L('cyprus-glamping-park', 'Cyprus Glamping Park')}, two bedrooms`, 'from €75–85', 'up to 6'],
      [`${L('for-rest-glamping', 'For Rest')}, tent with a bathtub`, '€109', 'up to 4'], [`${L('amazing-cyprus-glamping-domes', 'Amazing Cyprus Domes')}, dome`, 'from €130', '2, extra bed €25'],
      [`${L('for-rest-glamping', 'For Rest')}, tent with a hot tub`, '€159', 'up to 4–5'], [`${L('greenland', 'Greenland')}, mirror dome`, '€180', '2, breakfast included'],
      [`${L('geometry-park', 'Geometry Park')}, dome house`, 'from €180 + VAT', 'ask when booking'], [`${L('dome-in-nature', 'Dome in Nature')}, 50 m² dome`, '€215–250', 'up to 4'], [`${L('greenland', 'Greenland')}, igloo`, '€240', '2–3, breakfast included'] ] },
      after: 'At the other places the price depends on dates, so check it on their website or on Booking.com. Prices are usually higher in summer and on holidays.' },
    { title: 'How to choose', list: [
      `In winter: ${L('dome-in-nature', 'Dome in Nature')} and ${L('agros-glamping', 'Agros Glamping')} have fireplaces, ${L('yurts-in-cyprus', 'Yurts in Cyprus')} has wood-burning stoves, and ${L('for-rest-glamping', 'For Rest')} has heated tents.`,
      `With children: ${L('back-to-nature', 'Back To Nature')} with a pool and playground, ${L('greenland', 'Greenland')} at weekends, or the farm at ${L('happy-glamping-cy', 'Happy Glamping')}.`,
      `With a dog: ${L('yurts-in-cyprus', 'Yurts in Cyprus')}, ${L('for-rest-glamping', 'For Rest')}, ${L('back-to-nature', 'Back To Nature')} or ${L('geometry-park', 'Geometry Park')}. ${L('cyprus-glamping-park', 'Cyprus Glamping Park')} takes dogs up to 12 kg.`,
      `By the sea: ${L('domes-at-the-beach', 'Domes at the Beach')} right on the beach in Maroni.`,
      `With a wood-fired banya: ${L('geometry-park', 'Geometry Park')}, ${L('amazing-cyprus-glamping-domes', 'Amazing Cyprus Domes')}, ${L('greenland', 'Greenland')} or ${L('agros-glamping', 'Agros Glamping')}.`,
      `A group of six: a cabin at ${L('back-to-nature', 'Back To Nature')} or a two-bedroom house at ${L('cyprus-glamping-park', 'Cyprus Glamping Park')}.`] },
  ] : [
    { title: 'Сколько стоит ночь', text: 'Цена за весь купол, шатёр или домик, сначала дешёвые. Здесь только те, кто публикует цены.', table: { head: ['Место', 'За ночь', 'Гостей'], rows: [
      [`${L('cyprus-glamping-park', 'Cyprus Glamping Park')}, студия`, 'от €55', 'до 4'], [`${L('cyprus-glamping-park', 'Cyprus Glamping Park')}, две спальни`, 'от €75–85', 'до 6'],
      [`${L('for-rest-glamping', 'For Rest')}, шатёр с ванной`, '€109', 'до 4'], [`${L('amazing-cyprus-glamping-domes', 'Amazing Cyprus Domes')}, купол`, 'от €130', '2, ещё кровать €25'],
      [`${L('for-rest-glamping', 'For Rest')}, шатёр с горячей купелью`, '€159', 'до 4–5'], [`${L('greenland', 'Greenland')}, зеркальный купол`, '€180', '2, с завтраком'],
      [`${L('geometry-park', 'Geometry Park')}, купольный дом`, 'от €180 + НДС', 'уточняйте'], [`${L('dome-in-nature', 'Dome in Nature')}, купол 50 м²`, '€215–250', 'до 4'], [`${L('greenland', 'Greenland')}, иглу`, '€240', '2–3, с завтраком'] ] },
      after: 'У остальных цена зависит от дат, смотрите её на сайте места или на Booking.com. Летом и в праздники обычно дороже.' },
    { title: 'Как выбрать', list: [
      `Зимой: камин есть в ${L('dome-in-nature', 'Dome in Nature')} и ${L('agros-glamping', 'Agros Glamping')}, дровяная печь в ${L('yurts-in-cyprus', 'Yurts in Cyprus')}, отапливаемые шатры в ${L('for-rest-glamping', 'For Rest')}.`,
      `С детьми: ${L('back-to-nature', 'Back To Nature')} с бассейном и площадкой, ${L('greenland', 'Greenland')} в выходные или ферма ${L('happy-glamping-cy', 'Happy Glamping')}.`,
      `С собакой: ${L('yurts-in-cyprus', 'Yurts in Cyprus')}, ${L('for-rest-glamping', 'For Rest')}, ${L('back-to-nature', 'Back To Nature')} или ${L('geometry-park', 'Geometry Park')}. В ${L('cyprus-glamping-park', 'Cyprus Glamping Park')} берут собак до 12 кг.`,
      `К морю: ${L('domes-at-the-beach', 'Domes at the Beach')} прямо на пляже в Марони.`,
      `С баней на дровах: ${L('geometry-park', 'Geometry Park')}, ${L('amazing-cyprus-glamping-domes', 'Amazing Cyprus Domes')}, ${L('greenland', 'Greenland')} или ${L('agros-glamping', 'Agros Glamping')}.`,
      `Компанией из шести: домик ${L('back-to-nature', 'Back To Nature')} или домик с двумя спальнями в ${L('cyprus-glamping-park', 'Cyprus Glamping Park')}.`] },
  ]);

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: 'Глэмпинги и юрты на Кипре: купола, шатры и домики на природе', description: EN ? `${list.length} places in Cyprus: domes, yurts, tents and cabins. Prices per night, where to go in winter, with children, with a dog or by the sea.` : `${list.length} ${word(list.length)} на Кипре: купола, юрты, шатры и домики. Цены за ночь, куда ехать зимой, с детьми, с собакой и к морю.`,
    url: idxUrl, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Глэмпинги и юрты на Кипре', numberOfItems: list.length, itemListElement: list.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${idxUrl}${s.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Глэмпинги и юрты', idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Отели и SPA</p>
    <h1>Глэмпинги и юрты на Кипре</h1>
    <p class="lead">${EN ? 'Places to stay in nature: domes, yurts, tents and wooden cabins in the mountains and by the sea. Each card says what is rented, how many guests fit, who it suits and what to ask before booking.' : 'Жильё на природе: купола, юрты, шатры и деревянные домики в горах и у моря. В карточках: что сдают, на сколько гостей, кому подойдёт и что спросить до брони.'}</p>
    <p class="jump"><a href="#ceny">${EN ? 'Compare prices ↓' : 'Сравнить цены ↓'}</a></p>
    <div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="sels s1"><label class="sel"><span>Тип</span><select id="f-type"><option value="">Любой</option>${TYPES.filter(([t]) => list.some((s) => s.type === t)).map(([t, l]) => `<option value="${t}">${esc(l)}</option>`).join('')}</select></label></div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких мест в Гиде нет. Попробуйте убрать один из фильтров.</p>
    <div id="ceny">${compare().map(section).join('')}</div>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">Перед бронью</h2>
      <p><b>Зима в горах.</b> В Троодосе и горных деревнях зимой бывает около нуля. Уточните, чем отапливают купол, юрту или шатёр.</p>
      <p><b>Цены.</b> В карточках цены с официального сайта или страницы бронирования на дату проверки. Летом и в праздники они обычно выше.</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), sel = document.getElementById('f-type'), st = { city: '', type: '' };
  function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'место' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'места' : 'мест'; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = (!st.city || li.dataset.city === st.city) && (!st.type || li.dataset.type === st.type); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    sel.value = st.type; sel.classList.toggle('on', !!st.type);
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.type);
    if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  sel.addEventListener('change', function () { st.type = sel.value; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.type = ''; apply(true); });
  var q = new URLSearchParams(location.search); Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), out(page));
  for (const s of list) {
    const url = `${idxUrl}${s.slug}/`, sp = shell(HUB, false);
    const ld = { '@context': 'https://schema.org', '@type': 'Campground', name: s.name, url: s.website || url,
      address: { '@type': 'PostalAddress', streetAddress: s.address || undefined, addressLocality: s.area || CITY[s.city], addressCountry: 'CY' }, ...(s.phone ? { telephone: s.phone.split(',')[0].trim() } : {}) };
    const description = metaDesc(s.name, s.summary);
    fs.mkdirSync(path.join(SITE_DIR, IDX, s.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, s.slug, 'index.html'), out(`${head({ title: `${s.name}: глэмпинг ${CITIES.find(([c]) => c === s.city)[2]}`, description, url, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Глэмпинги и юрты', idxUrl], [s.name, url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(s)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`));
  }
  console.log(`site${IDX}: ${list.length} мест (${CITIES.map(([c, t]) => `${t} ${counts[c]}`).join(', ')})`);
  return { glamping: { n: list.length, label: EN ? `${list.length} ${list.length === 1 ? 'place' : 'places'}` : `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`, text: EN ? 'Domes, yurts, tents and cabins in nature: what you rent, facilities, prices' : `Купола, юрты, шатры и домики на природе: что сдают, удобства, цены` } };
}
