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
import { SEC_CSS, sectionKit } from './sections.mjs';

const DIR = path.resolve('src/content/daypass');
// Английская версия (23.12.2026): переводы – src/content/daypass-en/<отель>.yaml, тарифы (offers) идут в том же порядке, что в русском файле.
const DIR_EN = path.resolve('src/content/daypass-en');
const HUB_RU = '/cyprus/guide/', IDX_RU = '/cyprus/guide/day-pass/';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['nicosia', 'Никосия', 'в Никосии'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['paphos', 'Пафос', 'в Пафосе'],
  ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе'], ['troodos', 'Троодос', 'в Троодосе']];
const CITY = Object.fromEntries(CITIES.map(([c, t]) => [c, t]));
const CITIES_EN = { limassol: 'Limassol', nicosia: 'Nicosia', larnaca: 'Larnaca', paphos: 'Paphos', east: 'Ayia Napa and Protaras', troodos: 'Troodos' };
const KIND_EN = { 'Бассейн + спа': 'Pool + spa', 'Бассейн': 'Pool', 'Спа': 'Spa', 'Спа-пакет': 'Spa package', 'С питанием': 'With a meal', 'Всё включено': 'All inclusive', 'Кабана': 'Cabana', 'Аквапарк': 'Waterpark' };
const KINDS = ['Бассейн + спа', 'Бассейн', 'Спа', 'Спа-пакет', 'С питанием', 'Всё включено', 'Кабана', 'Аквапарк'];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
// Самая низкая цена за взрослого: первое число в строке цены («€30–35» → 30, «€100 за двоих» не считаем).
const minPrice = (o) => (/за (двоих|семью|бронь)|на компанию|(for two|per (family|booking|group))/.test(o.price) ? null : (o.price.match(/€\s?(\d+)/) || [])[1] * 1 || null);

export function loadDaypass(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const h = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    if (lang !== 'en') return h;
    if (!fs.existsSync(fe)) return { ...h, status: 'no-en' };
    const x = yaml.load(fs.readFileSync(fe, 'utf8'));
    return { ...h, area: undefined, sections: undefined, ...x, offers: h.offers.map((o, i) => ({ ...o, what: undefined, note: undefined, ...x.offers[i] })) };
  })
    .filter((h) => h.status === 'published' && h.offers?.length)
    .map((h) => ({ ...h, winter: h.offers.some((o) => o.winter === 'yes'), from: Math.min(...h.offers.map(minPrice).filter(Boolean)) }))
    // Сначала то, что работает сейчас (зимой), потом летнее; внутри города — по цене.
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || b.winter - a.winter || (a.from || 999) - (b.from || 999) || a.name.localeCompare(b.name, 'en'));
}

export function buildDaypass({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`;
  const cityT = (c) => t(CITY[c], CITIES_EN[c]), cityIn = (c) => t(CITIES.find(([x]) => x === c)[2], `in ${CITIES_EN[c]}`), kindT = (k) => t(k, KIND_EN[k] ?? k);
  const list = loadDaypass(lang);
  if (!list.length) return {};
  const offersN = list.reduce((n, h) => n + h.offers.length, 0);
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .slist .kind { color: var(--text); font-size: .95rem; font-weight: 700; white-space: nowrap; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .dprow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .dprow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .dprow .chip { min-height: 40px; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.sum { color: #8A5B00; background: #FBF1DC; }
    .offers { list-style: none; padding: 0; margin: 14px 0 0; display: grid; gap: 12px; }
    .offers li { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; display: grid; gap: 6px; }
    .offers .oh { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; } .offers .oh b { font: 700 1.15rem/1.15 var(--display); }
    .offers .pr { font-weight: 700; text-align: right; } .offers p { margin: 0; } .offers .nt { color: var(--muted); font-size: .92rem; }
    .offers a { color: var(--patina); font-weight: 600; text-underline-offset: 3px; }` });
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((h) => h.city === c).length]));
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${x.replace(/[^\d+]/g, '')}">${esc(x)}</a>`).join(', ');
  const site = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{50}).+$/, '$1…'))}</a>`;
  const mapUrl = (h) => `https://www.google.com/maps/search/?api=1${h.place_id ? `&query_place_id=${h.place_id}` : ''}&query=${encodeURIComponent(`${h.name}, ${h.area || cityT(h.city)}, Cyprus`)}`;
  const where = (h) => [h.area, cityT(h.city)].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const kinds = (h) => [...new Set(h.offers.map((o) => o.kind))];
  const season = (h) => (h.winter ? '' : `<span class="sum">${h.offers.some((o) => o.winter === 'unknown') ? t('Зимой уточняйте', 'Ask about winter') : t('Летом', 'Summer')}</span>`);
  const word = (n) => (EN ? (n === 1 ? 'hotel' : 'hotels') : plural(n, 'отель', 'отеля', 'отелей'));
  const { section, metaDesc } = sectionKit(esc);
  const tile = (h) => `
      <li data-city="${h.city}" data-kinds="${esc(kinds(h).join('|'))}" data-winter="${h.winter ? 1 : 0}"><a href="${IDX}${h.slug}/">
        <span class="top"><b>${esc(h.name)}</b><span class="kind">${h.from && isFinite(h.from) ? `${t('от', 'from')} €${h.from}` : esc(h.offers[0].price)}</span></span>
        <span class="where">${esc(where(h))}</span>
        <span class="flg">${kinds(h).map((k) => `<span>${esc(kindT(k))}</span>`).join('')}${season(h)}</span>
      </a></li>`;

  const detail = (h) => {
    const others = list.filter((x) => x.city === h.city && x.slug !== h.slug);
    return `
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · <a href="${IDX}">${t('Day pass в отелях', 'Hotel day passes')}</a> · <a href="${IDX}?city=${h.city}">${esc(cityT(h.city))}</a></p>
    <h1>${esc(h.name)}: day pass</h1>
    <p class="kicker">${esc(where(h))}</p>
    <ul class="offers">${h.offers.map((o) => `<li>
      <span class="oh"><b>${esc(kindT(o.kind))}</b><span class="pr">${esc(o.price)}</span></span>
      ${o.what ? `<p>${esc(o.what)}</p>` : ''}${o.note ? `<p class="nt">${esc(o.note)}</p>` : ''}
      <p class="nt">${o.winter === 'yes' ? t('Работает и зимой.', 'Available in winter too.') : o.winter === 'no' ? t('Только в летний сезон.', 'Summer season only.') : t('Работает ли зимой, уточняйте у отеля.', 'Ask the hotel whether it runs in winter.')}</p>
      ${o.book_url ? `<p><a href="${esc(o.book_url)}" target="_blank" rel="noopener">${t('Купить или забронировать ↗', 'Buy or book ↗')}</a></p>` : ''}
    </li>`).join('')}</ul>
    <dl class="facts">
      ${h.address ? `<dt>${t('Адрес', 'Address')}</dt><dd>${esc(h.address)}</dd>` : ''}${h.phone ? `<dt>${t('Телефон', 'Phone')}</dt><dd>${tel(h.phone)}</dd>` : ''}${h.website ? `<dt>${t('Сайт', 'Website')}</dt><dd>${site(h.website)}</dd>` : ''}
    </dl>
    <div class="acts"><a class="btn" href="${mapUrl(h)}" target="_blank" rel="noopener">${t('Открыть на карте ↗', 'Open in Google Maps ↗')}</a></div>
    ${(h.sections ?? []).map(section).join('')}
    ${h.sources?.length ? `<h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src">${h.sources.map((u) => `<li>${site(u)}</li>`).join('')}</ul>` : ''}
    <p class="meta">${t(`Проверено ${dateRu(h.verified_at)}. Цены за одного взрослого, если не сказано иное. Тарифы, часы и правила для гостей со стороны меняются: перед визитом уточняйте у отеля.`, `Checked on ${new Date(h.verified_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Prices are per adult unless stated otherwise. Rates, hours and rules for outside guests change, so check with the hotel before you go.`)}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие отели', 'Other hotels')}"><h2>${t('Ещё day pass', 'More day passes')} ${cityIn(h.city)}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  // Сравнение на странице раздела. Цены – из карточек; меняешь цену в карточке – поправь и здесь.
  const L = (slug, name) => `[${name}](${IDX}${slug}/)`;
  const compare = () => [
    { title: t('Куда пойти зимой', 'Where to go in winter'), text: t('Отели, где сауна и крытая зона работают и в холодный сезон. Цена за взрослого, сначала дешёвые.', 'Hotels where the sauna and indoor area run in the cold season too. Price per adult, cheapest first.'),
      table: { head: [t('Отель', 'Hotel'), t('Взрослый', 'Adult'), t('Дети', 'Children')], rows: [
        [L('thalassa-boutique-hotel-and-spa', t('Thalassa, Пафос', 'Thalassa, Paphos')), '€25', t('с 16 лет', '16 and over')],
        [L('crowne-plaza-limassol', t('Crowne Plaza, Лимассол', 'Crowne Plaza, Limassol')), '€30', '€20'],
        [L('st-raphael-resort', t('St Raphael, Лимассол', 'St Raphael, Limassol')), '€35', '€20'],
        [L('the-landmark-nicosia', t('The Landmark, Никосия', 'The Landmark, Nicosia')), '€35', t('с 17 лет', '17 and over')],
        [L('parklane-resort-and-spa', t('Parklane, Лимассол', 'Parklane, Limassol')), '€60', t('€40 с детским клубом', '€40 with the kids’ club')],
        [`${L('mediterranean-beach-hotel', t('Mediterranean Beach, Лимассол', 'Mediterranean Beach, Limassol'))}${t(', с массажем', ', with a massage')}`, '€75', t('уточняйте', 'ask the hotel')],
        [L('columbia-beach-resort', t('Columbia, Писсури', 'Columbia, Pissouri')), '€90', '€45–65'],
        [`${L('aphrodite-hills-hotel', t('Aphrodite Hills, Куклия', 'Aphrodite Hills, Kouklia'))}${t(', всё включено', ', all inclusive')}`, '€115', '€70'] ] } },
    { title: t('Летние бассейны: где дешевле', 'Summer pools: where it is cheaper'), text: t('Открытые бассейны, обычно с мая по октябрь. В последнем столбце цена за двоих взрослых и двоих детей.', 'Outdoor pools, usually from May to October. The last column is the price for two adults and two children.'),
      table: { head: [t('Отель', 'Hotel'), t('Взрослый', 'Adult'), t('Семья 2+2', 'Family of 2+2')], rows: [
        [L('m-house', t('M House, Ларнака', 'M House, Larnaca')), '€10', t('с 15 лет', '15 and over')],
        [L('cavo-zoe-seaside-hotel', t('Cavo Zoe, Протарас', 'Cavo Zoe, Protaras')), '€10', t('уточняйте', 'ask the hotel')],
        [L('cleopatra-hotel', t('Cleopatra, Никосия', 'Cleopatra, Nicosia')), '€14', '€40'],
        [L('tsanotel', t('TSANotel, Лимассол', 'TSANotel, Limassol')), '€15', '€50'],
        [L('ajax-hotel', t('Ajax, Лимассол', 'Ajax, Limassol')), '€16', '€52'],
        [`${L('leonardo-laura-beach-and-splash-resort', t('Leonardo Laura, Пафос', 'Leonardo Laura, Paphos'))}${t(', аквапарк', ', waterpark')}`, '€20', '€64'],
        [L('aya-resort', t('AYÃ, Айя-Напа', 'AYÃ, Ayia Napa')), '€20', t('только взрослые', 'adults only')],
        [L('hilton-nicosia', t('Hilton, Никосия', 'Hilton, Nicosia')), '€30', '€100'],
        [L('the-landmark-nicosia', t('The Landmark, Никосия', 'The Landmark, Nicosia')), '€35–55', '€110–150'] ] },
      after: t('M House пишет, что бассейн подогревают, поэтому зимой туда тоже стоит позвонить.', 'M House says its pool is heated, so it is worth calling in winter too.') },
    { title: t('Как выбрать', 'How to choose'), list: [
      t(`С детьми зимой: ${L('crowne-plaza-limassol', 'Crowne Plaza')} или ${L('st-raphael-resort', 'St Raphael')}, семья 2+2 заплатит €100–110.`, `With children in winter: ${L('crowne-plaza-limassol', 'Crowne Plaza')} or ${L('st-raphael-resort', 'St Raphael')}, a family of 2+2 pays €100–110.`),
      t(`С детьми летом: аквапарк ${L('leonardo-laura-beach-and-splash-resort', 'Leonardo Laura')} в Пафосе, после 14:30 вдвое дешевле.`, `With children in summer: the ${L('leonardo-laura-beach-and-splash-resort', 'Leonardo Laura')} waterpark in Paphos, half price after 14:30.`),
      t(`Без детей вокруг: ${L('thalassa-boutique-hotel-and-spa', 'Thalassa')}, ${L('the-agora-hotel', 'The Agora')} в Лефкаре или ${L('aya-resort', 'AYÃ')} в Айя-Напе.`, `No children around: ${L('thalassa-boutique-hotel-and-spa', 'Thalassa')}, ${L('the-agora-hotel', 'The Agora')} in Lefkara or ${L('aya-resort', 'AYÃ')} in Ayia Napa.`),
      t(`С массажем: дешевле всего ${L('mediterranean-beach-hotel', 'Mediterranean Beach')} за €75 и ${L('venus-beach-hotel', 'Venus Beach')} за €79.`, `With a massage: the cheapest are ${L('mediterranean-beach-hotel', 'Mediterranean Beach')} for €75 and ${L('venus-beach-hotel', 'Venus Beach')} for €79.`),
      t(`С обедом: ${L('columbia-beach-resort', 'Columbia')} в будни от €98 или ${L('crowne-plaza-limassol', 'Crowne Plaza')} за €100 на двоих.`, `With lunch: ${L('columbia-beach-resort', 'Columbia')} on weekdays from €98, or ${L('crowne-plaza-limassol', 'Crowne Plaza')} for €100 for two.`),
      t(`В подарок: ${L('elysium', 'Elysium')} за €145 или ${L('amara', 'AMARA')} от €185.`, `As a gift: ${L('elysium', 'Elysium')} for €145 or ${L('amara', 'AMARA')} from €185.`)] },
  ];

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false), winterN = list.filter((h) => h.winter).length;
  const page = `${head({ title: t('Day pass в отелях Кипра: бассейн и спа на день без ночёвки, цены', 'Hotel day passes in Cyprus: pool and spa for a day, prices'), description: t(`${list.length} ${word(list.length)} Кипра, куда можно прийти на день без ночёвки. Сравнение цен зимой и летом, детские тарифы, спа-пакеты и что выгоднее.`, `${list.length} hotels in Cyprus you can visit for a day without staying overnight. Winter and summer prices, child rates, spa packages and the best value.`),
    url: idxUrl, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Day pass в отелях Кипра', 'Hotel day passes in Cyprus'), numberOfItems: list.length, itemListElement: list.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: `${idxUrl}${h.slug}/` })) },
      crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Day pass в отелях', 'Hotel day passes'), idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Отели и SPA', 'Hotels and spa')}</p>
    <h1>${t('Day pass в отелях Кипра', 'Hotel day passes in Cyprus')}</h1>
    <p class="lead">${t(`Отели, куда можно прийти на день без ночёвки: бассейн, спа, сауна, обед. ${offersN} ${plural(offersN, 'тариф', 'тарифа', 'тарифов')} в ${list.length} ${plural(list.length, 'отеле', 'отелях', 'отелях')}, зимой точно работают ${winterN}. Летние открытые бассейны закрываются примерно в октябре–ноябре.`, `Hotels you can visit for a day without staying overnight: pool, spa, sauna, lunch. ${offersN} passes at ${list.length} hotels, ${winterN} of which run in winter. Most outdoor pools close around October or November.`)}</p>
    <p class="jump"><a href="#ceny">${t('Сравнить цены ↓', 'Compare prices ↓')}</a></p>
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(cityT(c))} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="dprow">
      <label class="sel"><span>${t('Формат', 'Format')}</span><select id="f-kind"><option value="">${t('Любой', 'Any')}</option>${KINDS.filter((k) => list.some((h) => kinds(h).includes(k))).map((k) => `<option value="${esc(k)}">${esc(kindT(k))}</option>`).join('')}</select></label>
      <button class="chip" id="f-winter" type="button" aria-pressed="false">${t('Работает зимой', 'Open in winter')} <small>${winterN}</small></button>
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких отелей в Гиде нет. Попробуйте убрать один из фильтров.', 'No such hotels in the guide. Try removing one of the filters.')}</p>
    <div id="ceny">${compare().map(section).join('')}</div>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">${t('Перед визитом', 'Before you go')}</h2>
      <p>${t('<b>Бронь.</b> Day pass почти везде продают заранее: ваучером на сайте отеля или по телефону. Мест мало, в выходные и праздники их разбирают быстрее.', '<b>Booking.</b> Most hotels sell day passes in advance, as a voucher on the website or by phone. Places are limited and go faster at weekends and on holidays.')}</p>
      <p>${t('<b>Возраст.</b> В спа-зоны часто пускают только с 16 или 18 лет, а детский тариф есть не везде. Это указано в карточке каждого отеля.', '<b>Age.</b> Many spa areas admit guests only from 16 or 18, and not every hotel has a child rate. Each hotel page says so.')}</p>
      <p>${t('<b>Если нужны только сауна или хамам.</b> Посещение на 1–3 часа обычно дешевле. Такие места собраны в разделе <a href="/cyprus/guide/spa/">Бани и SPA</a>.', '<b>If you only want a sauna or hammam.</b> A visit of 1–3 hours is usually cheaper. Such places are in the <a href="/en/cyprus/guide/spa/">Saunas and spa</a> section.')}</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'), win = document.getElementById('f-winter'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), sel = document.getElementById('f-kind'), st = { city: '', kind: '', winter: '' };
  function w(n) { var a = n % 10, b = n % 100; ${EN ? "return n === 1 ? 'hotel' : 'hotels';" : "return a === 1 && b !== 11 ? 'отель' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'отеля' : 'отелей';"} }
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
      address: { '@type': 'PostalAddress', streetAddress: h.address || undefined, addressLocality: h.area || cityT(h.city), addressCountry: 'CY' } };
    const pr = h.offers.map((o) => `${kindT(o.kind)} ${o.price}`).filter((x, i, a) => a.indexOf(x) === i);
    let description = t(`${h.name}, ${where(h)}: day pass без ночёвки. `, `${h.name}, ${where(h)}: day pass without a stay. `);
    pr.forEach((x) => { if (`${description}${x}.`.length <= 158) description += `${x}. `; });
    description = description.trim();
    if (h.offers[0].what && `${description} ${h.offers[0].what}`.length <= 160) description += ` ${h.offers[0].what}`;
    fs.mkdirSync(path.join(SITE_DIR, IDX, h.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, h.slug, 'index.html'), `${head({ title: t(`${h.name}: day pass ${cityIn(h.city)}, цены и что входит`, `${h.name}: day pass ${cityIn(h.city)}, prices and what is included`), description, url, image: `${SITE_URL}${HUB_RU}og.png`, type: 'website', ld: [ld, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Day pass в отелях', 'Hotel day passes'), idxUrl], [h.name, url]])] })}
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
  console.log(`site${IDX}: ${list.length} отелей, ${offersN} тарифов (${CITIES.map(([c, n]) => `${n} ${counts[c]}`).join(', ')})`);
  return { 'day-pass': { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: idxUrl, text: t('Бассейн, спа и обед в отеле на день без ночёвки: цены, что входит и кто работает зимой.', 'Pool, spa and lunch at a hotel for a day without a stay: prices, what is included and which hotels run in winter.') } };
}
