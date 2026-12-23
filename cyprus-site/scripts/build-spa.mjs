/**
 * Гид → Отели и SPA → Бани и SPA (WEB-116, DEC-W113): /cyprus/guide/spa/ — список с фильтрами, /cyprus/guide/spa/<slug>/ — карточка.
 * Источник — src/content/spa/*.yaml: список владельца, каждое место проверено по официальному сайту, соцсетям или карточке на картах;
 * что не подтвердилось, на сайт не попадает (status: published только у проверенных). Север не включаем (решение владельца 10.12).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { trPlaces } from './i18n-places.mjs';

const DIR = path.resolve('src/content/spa');
// Английская версия (WEB-130): переводы текстовых полей — src/content/spa-en/<slug>.yaml, подписи интерфейса — i18n-places.mjs.
const DIR_EN = path.resolve('src/content/spa-en');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/spa/';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['paphos', 'Пафос', 'в Пафосе'], ['nicosia', 'Никосия', 'в Никосии'], ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе']];
const CITY = Object.fromEntries(CITIES.map(([c, t]) => [c, t]));
const TYPES = [['banya', 'Русская баня'], ['sauna', 'Сауна'], ['hammam', 'Хамам'], ['day_spa', 'Спа-центр'], ['hotel_spa', 'Спа при отеле']];
const TYPE = Object.fromEntries(TYPES);
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const word = (n) => plural(n, 'место', 'места', 'мест');
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

export function loadSpa(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const s = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    return lang === 'en' && fs.existsSync(fe) ? { ...s, sections: undefined, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : s;
  })
    .filter((s) => s.status === 'published')
    // Русские бани первыми, затем хамамы, спа-центры и спа при отелях; внутри по городу и названию.
    .sort((a, b) => TYPES.findIndex(([t]) => t === a.type) - TYPES.findIndex(([t]) => t === b.type)
      || CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || a.name.localeCompare(b.name, 'en'));
}

export function buildSpa({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`, out = (h) => (EN ? trPlaces(h) : h);
  const list = loadSpa(lang);
  if (!list.length) return {};
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + `
    .slist .kind { color: var(--muted); font-size: .88rem; font-weight: 600; white-space: nowrap; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .sec p, .sec ul { margin: 10px 0 0; } .sec ul { padding-left: 20px; } .sec li { margin: 6px 0; } .sec a { color: var(--patina); text-underline-offset: 3px; }
    .ptab { width: 100%; border-collapse: collapse; margin: 12px 0 0; font-variant-numeric: tabular-nums; } .ptab th, .ptab td { text-align: left; padding: 10px 12px 10px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
    .ptab th { color: var(--muted); font-size: .85rem; font-weight: 600; } .ptab .pr { font-weight: 600; } .jump { margin: 12px 0 0; } .jump a { color: var(--patina); text-underline-offset: 3px; font-weight: 600; }
    .slist .prc { display: block; font-weight: 600; margin-top: 4px; }
    .sels.s1 { grid-template-columns: minmax(0, 320px); }` });
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((s) => s.city === c).length]));
  const where = (s) => [CITY[s.city], s.area && s.area !== CITY[s.city] ? s.area : null].filter(Boolean).join(', ');
  const ig = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">@${esc(u.replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, ''))}</a>`;
  const site = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>`;
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${x.replace(/[^\d+]/g, '')}">${esc(x)}</a>`).join(', ');
  const src = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(decodeURI(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{70}).+$/, '$1…'))}</a>`;
  const mapUrl = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name}, ${s.address || s.area || ''}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');

  // Подробные блоки карточки: sections: [{ title, text, table: { head, rows }, list, after }]. В тексте можно ставить ссылки [текст](адрес).
  const rich = (t) => esc(t).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, a, u) => `<a href="${u}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${a}</a>`);
  const paras = (t) => (t ? String(t).trim().split(/\n\s*\n/).map((x) => `<p>${rich(x)}</p>`).join('') : '');
  const section = (x) => `<section class="sec"><h2 class="grp">${esc(x.title)}</h2>${paras(x.text)}${x.table ? `<table class="ptab">${x.table.head ? `<thead><tr>${x.table.head.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${x.table.rows.map((row) => `<tr>${row.map((c, i) => `<td${i && c.includes('€') ? ' class="pr"' : ''}>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}${x.list ? `<ul>${x.list.map((c) => `<li>${rich(c)}</li>`).join('')}</ul>` : ''}${paras(x.after)}</section>`;

  const tile = (s) => `
      <li data-city="${s.city}" data-type="${s.type}"><a href="${IDX}${s.slug}/">
        <span class="top"><b>${esc(s.name)}</b><span class="kind">${esc(TYPE[s.type])}</span></span>
        <span class="where">${esc(where(s))}</span>${s.tile_price ? `
        <span class="prc">${esc(s.tile_price)}</span>` : ''}
        ${s.facilities ? `<span class="lng">${esc(s.facilities)}</span>` : ''}
      </a></li>`;

  const detail = (s) => {
    const others = list.filter((x) => x.city === s.city && x.slug !== s.slug);
    return `
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Бани и SPA</a> · <a href="${IDX}?city=${s.city}">${esc(CITY[s.city])}</a></p>
    <h1>${esc(s.name)}</h1>
    <p class="kicker">${esc(TYPE[s.type])}</p>
    ${s.summary ? `<p class="ftext">${esc(s.summary)}</p>` : ''}
    <dl class="facts">
      <dt>Где</dt><dd>${esc(where(s))}${s.address ? `<br>${esc(s.address)}` : ''}</dd>
      ${row('Телефон', s.phone, tel)}${row('Часы', s.hours)}${row('Что есть', s.facilities)}${row('Как попасть', s.access)}${row('Цена', s.price)}
      ${row('Сайт', s.website, site)}${row('Instagram', s.instagram, ig)}
    </dl>
    <div class="acts">${s.booking ? `<a class="btn" href="${esc(s.booking)}" target="_blank" rel="noopener">${esc(s.booking_label ?? "Записаться онлайн ↗")}</a>` : ''}<a class="btn" href="${mapUrl(s)}" target="_blank" rel="noopener">Открыть на карте ↗</a></div>
    ${(s.sections ?? []).map(section).join('')}
    ${s.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${s.sources.map((u) => `<li>${src(u)}</li>`).join('')}</ul>` : ''}
    <p class="meta">Проверено ${dateRu(s.verified_at)}. Часы, цены и правила записи меняются: перед визитом уточняйте у заведения.</p>
    ${others.length ? `<nav class="more" aria-label="Другие места"><h2>Ещё бани и SPA ${CITIES.find(([c]) => c === s.city)[2]}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  // Сравнение цен на странице раздела. Цены – из карточек (проверены 23.12.2026); меняешь цену в карточке – поправь и здесь.
  const L = (slug, name) => `[${name}](${IDX}${slug}/)`;
  const compare = () => (EN ? [
    { title: 'How much it costs on your own', text: 'Price per person, cheapest first.', table: { head: ['Place', 'Price', 'What you get'], rows: [
      [L('oasis-spa-paphos', 'Oasis Spa, Paphos'), '€10', 'sauna or steam bath, pool'], [L('mediterranean-spa-house', 'Mediterranean Spa House, Larnaca'), '€15', 'infrared sauna, 1 hour'],
      [L('9-waves', '9 Waves, Softades'), '€17', 'sauna on the beach, 55 minutes'], [L('goall-duotherma', 'GoAll DuoTherma, Limassol'), '€25', 'sauna and cold plunge, 1 hour'],
      [L('althaea-spa', 'Althaea Spa, Paphos'), '€29', 'sauna, steam bath and pool, 2 hours'], [L('aura-spa-mercure', 'Aura Spa, Oroklini'), '€30', 'sauna, steam bath and jacuzzi, 3 hours'],
      [L('geometry-park', 'Geometry Park, Agios Theodoros'), '€30–60 + VAT', 'shared banya on Wednesdays and Thursdays'], [L('crashi-hammam', 'Crashi Hammam, Limassol'), '€35', 'hammam and sauna'], [L('hamam-omerye', 'Hamam Omerye, Nicosia'), '€38', 'historic hammam, tea'] ] } },
    { title: 'How much it costs for a group of six', text: 'Price for all six when the sauna or banya is yours alone.', table: { head: ['Place', 'Total', 'Per person'], rows: [
      [`${L('goall-duotherma', 'GoAll DuoTherma')}, 1 hour`, '€50', 'about €8'], [`${L('oasis-spa-paphos', 'Oasis Spa')}, sauna and pool`, '€50–75', '€8–13'], [`${L('9-waves', '9 Waves')}, 1.5 hours off-peak`, '€87', 'about €15'],
      [`${L('mistoria', 'Mistoria')}, 2 hours`, '€120', '€20'], [`${L('geometry-park', 'Geometry Park')}, 2 hours`, '€120–180 + VAT', '€20–30 + VAT'], [`${L('sunny-bunny', 'Sunny Bunny')}, 2 hours in the morning`, '€280', 'about €47'] ] },
      after: `${L('greenland', 'Greenland')}, ${L('banya-by-the-sea', 'Banya by the Sea')}, ${L('banya-na-drovax-pelendri', 'Banya Na Drovax')} and ${L('oasis-trip', 'Oasis Trip')} do not publish their prices, so ask by phone.` },
    { title: 'How to choose', list: [
      `For a wood-fired banya: ${L('geometry-park', 'Geometry Park')}, ${L('mistoria', 'Mistoria')}, ${L('greenland', 'Greenland')} or ${L('banya-na-drovax-pelendri', 'Banya Na Drovax')}.`,
      `To combine heat with the sea: ${L('9-waves', '9 Waves')} on Softades Beach or ${L('banya-by-the-sea', 'Banya by the Sea')} in Agia Thekla.`,
      `Women-only day: Thursday at both old hammams, ${L('crashi-hammam', 'Crashi')} in Limassol and ${L('hamam-omerye', 'Omerye')} in Nicosia.`,
      `If someone in the group does not want the banya: ${L('greenland', 'Greenland')}, where at weekends there is a restaurant, a kids’ zone and fishing.`,
      `As a gift or for a special occasion: the private banya suite at ${L('kalloni-spa-parklane', 'Kalloni Spa')} or the sulphur pools at ${L('secret-forest-spa', 'Secret Forest')}.`] },
  ] : [
    { title: 'Сколько стоит попариться одному', text: 'Цена за человека, сначала дешёвые.', table: { head: ['Место', 'Цена', 'Что входит'], rows: [
      [L('oasis-spa-paphos', 'Oasis Spa, Пафос'), '€10', 'сауна или паровая баня, бассейн'], [L('mediterranean-spa-house', 'Mediterranean Spa House, Ларнака'), '€15', 'инфракрасная сауна, 1 час'],
      [L('9-waves', '9 Waves, Софтадес'), '€17', 'сауна на пляже, 55 минут'], [L('goall-duotherma', 'GoAll DuoTherma, Лимассол'), '€25', 'сауна и холодная купель, 1 час'],
      [L('althaea-spa', 'Althaea Spa, Пафос'), '€29', 'сауна, паровая баня и бассейн, 2 часа'], [L('aura-spa-mercure', 'Aura Spa, Ороклини'), '€30', 'сауна, паровая баня и джакузи, 3 часа'],
      [L('geometry-park', 'Geometry Park, Агиос-Теодорос'), '€30–60 + НДС', 'общая баня по средам и четвергам'], [L('crashi-hammam', 'Crashi Hammam, Лимассол'), '€35', 'хамам и сауна'], [L('hamam-omerye', 'Hamam Omerye, Никосия'), '€38', 'старинный хамам, чай'] ] } },
    { title: 'Сколько стоит компании из шести', text: 'Цена за всех шестерых, когда сауна или баня только ваша.', table: { head: ['Место', 'За всех', 'С человека'], rows: [
      [`${L('goall-duotherma', 'GoAll DuoTherma')}, 1 час`, '€50', 'около €8'], [`${L('oasis-spa-paphos', 'Oasis Spa')}, сауна и бассейн`, '€50–75', '€8–13'], [`${L('9-waves', '9 Waves')}, 1,5 часа в свободное время`, '€87', 'около €15'],
      [`${L('mistoria', 'Mistoria')}, 2 часа`, '€120', '€20'], [`${L('geometry-park', 'Geometry Park')}, 2 часа`, '€120–180 + НДС', '€20–30 + НДС'], [`${L('sunny-bunny', 'Sunny Bunny')}, 2 часа утром`, '€280', 'около €47'] ] },
      after: `${L('greenland', 'Greenland')}, ${L('banya-by-the-sea', 'Баня у моря')}, ${L('banya-na-drovax-pelendri', 'Баня на дровах')} и ${L('oasis-trip', 'Oasis Trip')} цены не публикуют, спрашивайте по телефону.` },
    { title: 'Как выбрать', list: [
      `Нужна баня на дровах: ${L('geometry-park', 'Geometry Park')}, ${L('mistoria', 'Mistoria')}, ${L('greenland', 'Greenland')} или ${L('banya-na-drovax-pelendri', 'Баня на дровах')} в Пелендри.`,
      `Хочется пара и моря: ${L('9-waves', '9 Waves')} на пляже Софтадес или ${L('banya-by-the-sea', 'Баня у моря')} в Айя-Фекле.`,
      `Женский день: четверг в обоих старинных хамамах, ${L('crashi-hammam', 'Crashi')} в Лимассоле и ${L('hamam-omerye', 'Omerye')} в Никосии.`,
      `Не все в компании любят баню: ${L('greenland', 'Greenland')}, в выходные там работают ресторан, детская зона и рыбалка.`,
      `В подарок или на особый случай: приватная баня в ${L('kalloni-spa-parklane', 'Kalloni Spa')} или серные бассейны ${L('secret-forest-spa', 'Secret Forest')}.`] },
  ]);

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: 'Бани и SPA на Кипре: русские бани, хамамы и спа-центры', description: EN ? `${list.length} places in Cyprus: Russian banyas, saunas, hammams and spas. Prices for one and for a group, opening hours and how to choose.` : `${list.length} ${word(list.length)} на Кипре: русские бани, сауны, хамамы и спа. Цены для одного и для компании, часы работы и как выбрать.`,
    url: idxUrl, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Бани и SPA на Кипре', numberOfItems: list.length, itemListElement: list.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${idxUrl}${s.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Бани и SPA', idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Отели и SPA</p>
    <h1>Бани и SPA на Кипре</h1>
    <p class="lead">${EN ? 'Russian banyas, saunas, hammams, day spas and hotel spas you can visit without staying at the hotel. Each place has prices where they are published, an address, hours and links to sources.' : 'Русские бани, сауны, хамамы, спа-центры и спа при отелях, куда можно прийти не живя в отеле. У каждого места адрес, часы, ссылки на источники и цены, если их публикуют.'}</p>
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
      <h2 id="howto">Перед визитом</h2>
      <p><b>Запись.</b> Бани на дровах обычно работают только по записи: печь растапливают под конкретную бронь, поэтому звоните заранее.</p>
      <p><b>Спа при отелях.</b> Гостей со стороны пускают не везде и не всегда: где-то нужен дневной абонемент (day pass), где-то запись на массаж или процедуру. Условия в карточке, если заведение их публикует.</p>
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
    const ld = { '@context': 'https://schema.org', '@type': s.type === 'hotel_spa' ? 'HealthAndBeautyBusiness' : 'DaySpa', name: s.name, url: s.website || url,
      address: { '@type': 'PostalAddress', streetAddress: s.address || undefined, addressLocality: s.area || CITY[s.city], addressCountry: 'CY' }, ...(s.phone ? { telephone: s.phone.split(',')[0].trim() } : {}) };
    // Описание для поиска: целые предложения из summary, до 160 знаков.
    let description = '';
    for (const x of `${s.name}. ${s.summary ?? ''}`.split(/(?<=[.!?])\s+(?=[А-ЯA-Z0-9])/)) { if (`${description} ${x}`.trim().length > 160) break; description = `${description} ${x}`.trim(); }
    fs.mkdirSync(path.join(SITE_DIR, IDX, s.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, s.slug, 'index.html'), out(`${head({ title: `${s.name}: ${TYPE[s.type].toLowerCase()} ${CITIES.find(([c]) => c === s.city)[2]}`, description, url, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Бани и SPA', idxUrl], [s.name, url]])] })}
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
  return { spa: { n: list.length, label: EN ? `${list.length} ${list.length === 1 ? 'place' : 'places'}` : `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`, text: EN ? 'Russian banyas, saunas, hammams and spas: addresses, hours, how to visit' : `Русские бани, сауны, хамамы и спа: адреса, часы, как попасть` } };
}
