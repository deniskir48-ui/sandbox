/**
 * Гид → Отели и SPA → Day pass в отелях (WEB-133, DEC-W127): /cyprus/guide/day-pass/ — отели, куда можно прийти на день без ночёвки
 * (бассейн, спа, обед), и /cyprus/guide/day-pass/<отель>/ — все тарифы отеля. Источник — src/content/daypass/*.yaml:
 * таблица владельца (20.12.2026), каждый тариф сверен с сайтом отеля или магазином ваучеров. Север не включаем.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/daypass');
const HUB = '/cyprus/guide/', IDX = '/cyprus/guide/day-pass/';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['nicosia', 'Никосия', 'в Никосии'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['paphos', 'Пафос', 'в Пафосе'],
  ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе'], ['troodos', 'Троодос', 'в Троодосе']];
const CITY = Object.fromEntries(CITIES.map(([c, t]) => [c, t]));
const KINDS = ['Бассейн + спа', 'Бассейн', 'Спа по часам', 'Спа-пакет', 'С питанием', 'Всё включено', 'Кабана', 'Аквапарк'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
// Самая низкая цена за взрослого: первое число в строке цены («€30–35» → 30, «€100 за двоих» не считаем).
const minPrice = (o) => (/за (двоих|семью|бронь)|на компанию/.test(o.price) ? null : (o.price.match(/€\s?(\d+)/) || [])[1] * 1 || null);

export function loadDaypass() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => ({ slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
    .filter((h) => h.status === 'published' && h.offers?.length)
    .map((h) => ({ ...h, winter: h.offers.some((o) => o.winter === 'yes'), from: Math.min(...h.offers.map(minPrice).filter(Boolean)) }))
    // Сначала то, что работает сейчас (зимой), потом летнее; внутри города — по цене.
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || b.winter - a.winter || (a.from || 999) - (b.from || 999) || a.name.localeCompare(b.name, 'en'));
}

export function buildDaypass({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const list = loadDaypass();
  if (!list.length) return {};
  const offersN = list.reduce((n, h) => n + h.offers.length, 0);
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: SCH_CSS + `
    .slist .kind { color: var(--text); font-size: .95rem; font-weight: 700; white-space: nowrap; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .dprow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .dprow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .dprow .chip { min-height: 40px; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.sum { color: #8A5B00; background: #FBF1DC; }
    .offers { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 12px; }
    .offers li { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; display: grid; gap: 6px; }
    .offers .oh { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; } .offers .oh b { font: 700 1.15rem/1.15 var(--display); }
    .offers .pr { font-weight: 700; white-space: nowrap; } .offers p { margin: 0; } .offers .nt { color: var(--muted); font-size: .92rem; }
    .offers a { color: var(--patina); font-weight: 600; text-underline-offset: 3px; }` });
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((h) => h.city === c).length]));
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${x.replace(/[^\d+]/g, '')}">${esc(x)}</a>`).join(', ');
  const site = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{50}).+$/, '$1…'))}</a>`;
  const mapUrl = (h) => `https://www.google.com/maps/search/?api=1${h.place_id ? `&query_place_id=${h.place_id}` : ''}&query=${encodeURIComponent(`${h.name}, ${h.area || CITY[h.city]}, Cyprus`)}`;
  const where = (h) => [h.area, CITY[h.city]].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const kinds = (h) => [...new Set(h.offers.map((o) => o.kind))];
  const season = (h) => (h.winter ? '' : '<span class="sum">Летом</span>');
  const word = (n) => plural(n, 'отель', 'отеля', 'отелей');
  const tile = (h) => `
      <li data-city="${h.city}" data-kinds="${esc(kinds(h).join('|'))}" data-winter="${h.winter ? 1 : 0}"><a href="${IDX}${h.slug}/">
        <span class="top"><b>${esc(h.name)}</b><span class="kind">${h.from && isFinite(h.from) ? `от €${h.from}` : ''}</span></span>
        <span class="where">${esc(where(h))}</span>
        <span class="flg">${kinds(h).map((k) => `<span>${esc(k)}</span>`).join('')}${season(h)}</span>
      </a></li>`;

  const detail = (h) => {
    const others = list.filter((x) => x.city === h.city && x.slug !== h.slug);
    return `
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Day pass в отелях</a> · <a href="${IDX}?city=${h.city}">${esc(CITY[h.city])}</a></p>
    <h1>${esc(h.name)}: day pass</h1>
    <p class="kicker">${esc(where(h))}</p>
    <ul class="offers">${h.offers.map((o) => `<li>
      <span class="oh"><b>${esc(o.kind)}</b><span class="pr">${esc(o.price)}</span></span>
      ${o.what ? `<p>${esc(o.what)}</p>` : ''}${o.note ? `<p class="nt">${esc(o.note)}</p>` : ''}
      <p class="nt">${o.winter === 'yes' ? 'Работает и зимой.' : o.winter === 'no' ? 'Только в летний сезон.' : 'Работает ли зимой, уточняйте у отеля.'}</p>
      ${o.book_url ? `<p><a href="${esc(o.book_url)}" target="_blank" rel="noopener">Купить или забронировать ↗</a></p>` : ''}
    </li>`).join('')}</ul>
    <dl class="facts">
      ${h.address ? `<dt>Адрес</dt><dd>${esc(h.address)}</dd>` : ''}${h.phone ? `<dt>Телефон</dt><dd>${tel(h.phone)}</dd>` : ''}${h.website ? `<dt>Сайт</dt><dd>${site(h.website)}</dd>` : ''}
    </dl>
    <div class="acts"><a class="btn" href="${mapUrl(h)}" target="_blank" rel="noopener">Открыть на карте ↗</a></div>
    ${h.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${h.sources.map((u) => `<li>${site(u)}</li>`).join('')}</ul>` : ''}
    <p class="meta">Проверено ${dateRu(h.verified_at)}. Цены за одного взрослого, если не сказано иное. Тарифы, часы и правила для гостей со стороны меняются: перед визитом уточняйте у отеля.</p>
    ${others.length ? `<nav class="more" aria-label="Другие отели"><h2>Ещё day pass ${CITIES.find(([c]) => c === h.city)[2]}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false), winterN = list.filter((h) => h.winter).length;
  const page = `${head({ title: 'Day pass в отелях Кипра: бассейн и спа на день без ночёвки, цены', description: `${list.length} ${word(list.length)} Кипра, куда можно прийти на день без ночёвки: бассейны, спа, обед. ${offersN} тарифов с ценами, зимой работают ${winterN}. Лимассол, Никосия, Ларнака, Пафос, Айя-Напа, Троодос.`,
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Day pass в отелях Кипра', numberOfItems: list.length, itemListElement: list.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: `${idxUrl}${h.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Day pass в отелях', idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Отели и SPA</p>
    <h1>Day pass в отелях Кипра</h1>
    <p class="lead">Отели, куда можно прийти на день без ночёвки: бассейн, спа, сауна, обед. ${offersN} тарифов в ${list.length} ${plural(list.length, 'отеле', 'отелях', 'отелях')}, цены проверены по сайтам отелей. Зимой работают ${winterN} из ${list.length}: летние открытые бассейны и кабаны сейчас закрыты.</p>
    <div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="dprow">
      <label class="sel"><span>Формат</span><select id="f-kind"><option value="">Любой</option>${KINDS.filter((k) => list.some((h) => kinds(h).includes(k))).map((k) => `<option value="${esc(k)}">${esc(k)}</option>`).join('')}</select></label>
      <button class="chip" id="f-winter" type="button" aria-pressed="false">Работает зимой <small>${winterN}</small></button>
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких отелей в Гиде нет. Попробуйте убрать один из фильтров.</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">Перед визитом</h2>
      <p><b>Бронь.</b> Day pass почти везде продают заранее: ваучером на сайте отеля или по телефону. Количество мест ограничено, в выходные и праздники их разбирают быстрее.</p>
      <p><b>Возраст.</b> В спа-зоны часто пускают только с 16 или 18 лет, а детский тариф есть не везде. Это указано в карточке каждого отеля.</p>
      <p><b>Сезон.</b> Открытые бассейны большинства отелей работают с апреля–мая по октябрь. Зимой остаются крытые бассейны, сауны и спа.</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'), win = document.getElementById('f-winter'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), sel = document.getElementById('f-kind'), st = { city: '', kind: '', winter: '' };
  function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'отель' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'отеля' : 'отелей'; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = (!st.city || li.dataset.city === st.city) && (!st.kind || li.dataset.kinds.split('|').indexOf(st.kind) >= 0) && (!st.winter || li.dataset.winter === '1'); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    win.setAttribute('aria-pressed', String(!!st.winter)); sel.value = st.kind; sel.classList.toggle('on', !!st.kind);
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.kind || st.winter);
    if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  sel.addEventListener('change', function () { st.kind = sel.value; apply(true); });
  win.addEventListener('click', function () { st.winter = st.winter ? '' : '1'; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.kind = ''; st.winter = ''; apply(true); });
  var q = new URLSearchParams(location.search); Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const h of list) {
    const url = `${idxUrl}${h.slug}/`, sp = shell(HUB, false);
    const ld = { '@context': 'https://schema.org', '@type': 'Hotel', name: h.name, url: h.website || url, ...(h.phone ? { telephone: h.phone.split(',')[0].trim() } : {}),
      address: { '@type': 'PostalAddress', streetAddress: h.address || undefined, addressLocality: h.area || CITY[h.city], addressCountry: 'CY' } };
    const description = `${h.name}, ${where(h)}: day pass без ночёвки. ${h.offers.map((o) => `${o.kind} ${o.price}`).join('; ')}.`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, h.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, h.slug, 'index.html'), `${head({ title: `${h.name}: day pass ${CITIES.find(([c]) => c === h.city)[2]}, цены и что входит`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Day pass в отелях', idxUrl], [h.name, url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(h)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`);
  }
  console.log(`site${IDX}: ${list.length} отелей, ${offersN} тарифов (${CITIES.map(([c, t]) => `${t} ${counts[c]}`).join(', ')})`);
  return { 'day-pass': { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: idxUrl, text: 'Бассейн, спа и обед в отеле на день без ночёвки: цены, что входит и кто работает зимой.' } };
}
