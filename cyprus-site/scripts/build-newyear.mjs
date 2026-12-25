/**
 * «Новый год 2027 на Кипре: куда пойти» (DEC-W138): /cyprus/new-year-2027/ и /en/cyprus/new-year-2027/.
 * Данные – src/data/new-year-2027.yaml; у событий со своей страницей в афише (event) место, время и цена берутся из файла события.
 * После 1 января страница остаётся, но с пометкой «прошёл»; плашки на других страницах скрываются по data-until.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';
import { EPI_PATH, EPI_UNTIL, EPI_N } from './build-epiphany.mjs';

export const NY_PATH = '/cyprus/new-year-2027/', NY_UNTIL = '2027-01-01';
const DATA = yaml.load(fs.readFileSync(path.resolve('src/data/new-year-2027.yaml'), 'utf8'));
export const NY_N = DATA.items.length;
const AREAS = [['limassol', 'Лимассол', 'Limassol'], ['nicosia', 'Никосия', 'Nicosia'], ['larnaca', 'Ларнака', 'Larnaca'], ['paphos', 'Пафос', 'Paphos'], ['napa', 'Айя-Напа и Протарас', 'Ayia Napa and Protaras'], ['villages', 'Горы и деревни', 'Mountains and villages']];
const KINDS = [['free', 'Бесплатно', 'Free'], ['kids', 'С детьми', 'With kids'], ['dinner', 'Ужин', 'Dinner'], ['party', 'Вечеринка', 'Party'], ['ru', 'На русском', 'In Russian']];
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

/** all – опубликованные события афиши (id вида «e-<имя файла>»), enOf(slug) – английские поля события или null. */
export function buildNewYear({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru', all, afisha, enOf }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), pre = EN ? '/en' : '', url = `${SITE_URL}${pre}${NY_PATH}`;
  const { section, rich } = sectionKit(esc);
  const pg = (slug) => `${EN && enOf(slug) ? '/en' : ''}${afisha}${slug}/`;
  const list = DATA.items.map((i) => {
    for (const k of i.kinds) if (!KINDS.some(([v]) => v === k)) throw new Error(`new-year-2027.yaml: неизвестный вид ${k}`);
    if (!AREAS.some(([v]) => v === i.area)) throw new Error(`new-year-2027.yaml: неизвестный район ${i.area}`);
    const slug = i.event ?? i.page, e = slug ? all.find((x) => x.id === `e-${slug}`) : null, x = slug ? enOf(slug) : null;
    if (slug && !e) throw new Error(`new-year-2027.yaml: нет опубликованного события ${slug}`);
    if (EN && e && !x) throw new Error(`new-year-2027.yaml: нет перевода события ${slug}`);
    const ev = i.event ? e : null;
    const price = (EN ? i.price_en : null) ?? i.price ?? (ev ? (EN ? x.price : ev.price) : null);
    return { ...i, name: (EN ? i.name_en ?? i.name ?? x?.title : i.name ?? ev?.display_title ?? ev?.title), place: ev ? [EN ? x.city : ev.city, EN ? x.venue : ev.venue].filter(Boolean).join(', ') : t(i.place, i.place_en), time: i.time ?? ev?.time, price: price && EN ? price.replace(/^от /, 'from ') : price, href: slug ? pg(slug) : i.url, out: !slug, text: t(i.ru, i.en) };
  });
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 32px 0 0; }
    .area { margin: 30px 0 0; scroll-margin-top: 76px; } .area > h2 { font: 700 1.6rem/1.1 var(--display); margin: 0; padding: 0 0 8px; border-bottom: 2px solid var(--text); }
    .nl { list-style: none; margin: 0; padding: 0; } .nl > li { display: grid; grid-template-columns: 7.5rem minmax(0, 1fr) 9.5rem; gap: 4px 18px; padding: 14px 0; border-bottom: 1px solid var(--line); }
    .nl > li[hidden], .area[hidden] { display: none; }
    .nl .d { font-weight: 600; font-variant-numeric: tabular-nums; } .nl .d small { display: block; color: var(--copper); font-weight: 600; font-size: .88rem; }
    .nl h3 { font-size: 1.15rem; font-weight: 700; line-height: 1.25; margin: 0; } .nl h3 a { color: inherit; text-underline-offset: 4px; } .nl .v { margin: 3px 0 0; color: var(--muted); font-size: .95rem; } .nl .x { margin: 6px 0 0; max-width: 62ch; }
    .nl .p { text-align: right; font-weight: 700; } .nl .p small { display: block; margin-top: 3px; color: var(--muted); font-weight: 500; font-size: .88rem; }
    @media (max-width: 640px) { .nl > li { grid-template-columns: minmax(0, 1fr) auto; } .nl .d { grid-column: 1; } .nl .d small { display: inline; margin-left: 8px; } .nl .p { grid-column: 2; grid-row: 1; max-width: 11rem; } .nl .b { grid-column: 1 / -1; } .ptab { font-size: .92rem; } .ptab th, .ptab td { padding-right: 8px; } }
    .past { margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); } .past[hidden] { display: none; }
    .next ul { list-style: none; padding: 0; margin: 12px 0 0; border-top: 1px solid var(--line); } .next li { margin: 0; padding: 14px 0; border-bottom: 1px solid var(--line); } .next li[hidden] { display: none; } .next a { font-size: 1.15rem; font-weight: 700; } .next span { display: block; margin-top: 3px; max-width: 62ch; }
    #kidsprices { scroll-margin-top: 76px; } .ptab td + td { white-space: nowrap; }` });
  const s0 = shell(pre + '/', false);
  const item = (i) => `
        <li data-k="${i.kinds.join(' ')}"><div class="d">${i.time ? `${esc(i.until ? t(`до ${i.until}`, `until ${i.until}`) : i.time)}` : t('вечер', 'evening')}${i.day === '1' ? `<small>${t('1 января', '1 January')}</small>` : ''}</div>
          <div class="b"><h3><a href="${esc(i.href)}"${i.out ? ' target="_blank" rel="noopener"' : ''}>${esc(i.name)}${i.out ? ' ↗' : ''}</a></h3><p class="v">${esc(i.place)}</p><p class="x">${rich(i.text)}</p></div>
          <div class="p">${i.price ? esc(i.price[0].toUpperCase() + i.price.slice(1)) : `<span style="font-weight:500">${t('цена при брони', 'price on request')}</span>`}${i.kid ? `<small>${t('дети', 'children')} ${esc(EN ? i.kid.replace(/,(\d)/g, '.$1') : i.kid)}${i.kidn ? `, ${esc(t(i.kidn, i.kidn_en))}` : ''}</small>` : ''}</div></li>`;
  const cnt = (k) => list.filter((i) => i.kinds.includes(k)).length;
  const kinds = KINDS.filter(([k]) => cnt(k) && !(EN && k === 'ru'));
  const fam = list.filter((i) => i.kid).sort((a, b) => parseFloat(a.kid.replace(/[^\d,]/, '').replace(',', '.')) - parseFloat(b.kid.replace(/[^\d,]/, '').replace(',', '.')));
  const L = (slug, ru, en) => `[${t(ru, en)}](${pg(slug)})`;
  const checked = t('23 декабря 2026 года', '23 December 2026');
  const blocks = EN ? [
    { title: 'How to choose', list: [
      `Free: fireworks at ${L('novyy-god-na-molose-2026-12-31', '', 'Molos in Limassol')} or on ${L('novogodniy-salyut-na-finikudes-2026-12-31', '', 'Finikoudes in Larnaca')}. Both run until 1 am.`,
      `With small children who won’t last until midnight: the early buffet at Amathus from 18:30, the ${L('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', '', 'Nicosia funfair')} until 21:00, or a daytime visit to a Christmas village.`,
      'With children until midnight: Minthis has entertainers until 23:00, Columbia Beach has a kids’ area, Pendeli has an animator.',
      'Without dinner: concert and club tickets cost €15–35, against €75 or more for a hotel dinner.'] },
    { title: 'What’s open on 1 January', table: { head: ['Place', 'Hours'], rows: [
      [L('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', '', 'Nicosia Christmas Fairyland'), '16:00–23:00'], ['Paradox Museum, Limassol Marina', '12:00–20:00'],
      [L('christmas-village-kalopanayotis-2026-11-21', '', 'Kalopanayiotis Christmas village'), '15:00–22:00'], [L('christmas-village-statos-ayos-fotios-2026-11-21', '', 'Statos Christmas village'), '15:00–20:00'], [L('christmas-village-kakopetriya-2026-11-21', '', 'Kakopetria Christmas village'), '11:00–19:00'], [L('christmas-village-lofu-2026-11-21', '', 'Lofou Christmas village'), '11:00–20:00'], [L('christmas-village-lefkara-2026-11-21', '', 'Lefkara Christmas village'), '11:00–20:00'], [L('christmas-village-agros-2026-11-21', '', 'Agros Christmas village'), '16:00–20:00'], [L('christmas-village-fikardu-2026-11-21', '', 'Fikardou Christmas village'), 'from 15:00'], [L('christmas-village-kiperunda-2026-11-21', '', 'Kyperounta Christmas village'), 'from 12:00'], [L('christmas-village-deriniya-2026-11-21', '', 'Deryneia Christmas village'), '18:30–22:30']] },
      after: 'The markets in Larnaca and Paphos, Wonderland City and the Ayia Napa Marina village are closed on 1 January.' },
    { title: 'Before you go', list: [
      'Vasilopita is the New Year cake with a coin baked inside. Whoever finds the coin has good luck for the year, so bite carefully.',
      'Book now: hotels ask for prepayment, and some dinners sold out before Christmas. Check whether drinks are included, as they are often extra.',
      'Buses run to a holiday timetable from 24 December to 6 January. Check it at [publictransport.com.cy](https://www.publictransport.com.cy/routes/page/routes-and-timetables), and arrange your way home in advance.',
      'We have found no road closure notices for New Year’s Eve yet. We will check again on 30 December.'], after: `Prices and programmes checked on ${checked}. Know a place we missed? [Write to us](/en/about/).` },
  ] : [
    { title: 'Как выбрать', list: [
      `Бесплатно: салют на ${L('novyy-god-na-molose-2026-12-31', 'Молосе в Лимассоле', '')} или на ${L('novogodniy-salyut-na-finikudes-2026-12-31', 'Финикудес в Ларнаке', '')}. Оба праздника идут до часа ночи.`,
      `С малышами, которые не дотянут до полуночи: ранний буфет в Amathus с 18:30, ${L('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', 'парк аттракционов в Никосии', '')} до 21:00 или днём рождественская деревня.`,
      'С детьми до полуночи: в Minthis аниматоры до 23:00, в Columbia Beach детская зона, в Pendeli аниматор.',
      `На русском: ${L('olive-pod-shuboy-2026-12-31', '«Оливье под шубой»', '')} в Music Hall и ${L('novogodnyaya-nostalgiya-2026-12-31', '«Новогодняя ностальгия»', '')} в Tiki Tiki Bar.`,
      'Без ужина: билеты на концерты и в клубы стоят €15–35, а ужин в отеле – от €75.'] },
    { title: 'Что открыто 1 января', table: { head: ['Где', 'Часы'], rows: [
      [L('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', 'Парк аттракционов в Никосии', ''), '16:00–23:00'], ['Paradox Museum, марина Лимассола', '12:00–20:00'],
      [L('christmas-village-kalopanayotis-2026-11-21', 'Деревня Калопанайотис', ''), '15:00–22:00'], [L('christmas-village-statos-ayos-fotios-2026-11-21', 'Деревня Статос', ''), '15:00–20:00'], [L('christmas-village-kakopetriya-2026-11-21', 'Деревня Какопетрия', ''), '11:00–19:00'], [L('christmas-village-lofu-2026-11-21', 'Деревня Лофу', ''), '11:00–20:00'], [L('christmas-village-lefkara-2026-11-21', 'Деревня Лефкара', ''), '11:00–20:00'], [L('christmas-village-agros-2026-11-21', 'Деревня Агрос', ''), '16:00–20:00'], [L('christmas-village-fikardu-2026-11-21', 'Деревня Фикарду', ''), 'с 15:00'], [L('christmas-village-kiperunda-2026-11-21', 'Деревня Киперунда', ''), 'с 12:00'], [L('christmas-village-deriniya-2026-11-21', 'Деревня Дериния', ''), '18:30–22:30']] },
      after: 'Рынки в Ларнаке и Пафосе, Wonderland City и деревня в марине Айя-Напы 1 января закрыты.' },
    { title: 'Перед праздником', list: [
      'Василопита – новогодний пирог с монеткой внутри. Кому она достанется, тому повезёт в новом году. Кусайте осторожно.',
      'Бронируйте сейчас: отели берут предоплату, а часть ужинов раскупили ещё до Рождества. Спросите, входят ли напитки: часто за них платят отдельно.',
      'Автобусы с 24 декабря по 6 января ходят по праздничному расписанию. Проверьте его на [publictransport.com.cy](https://www.publictransport.com.cy/routes/page/routes-and-timetables) и заранее продумайте дорогу домой.',
      'Объявлений о перекрытии улиц на новогоднюю ночь пока не нашли. Проверим ещё раз 30 декабря.'], after: `Цены и программы проверены ${checked}. Знаете место, которого здесь нет? [Напишите нам](/about/).` },
  ];
  const kidTable = { title: t('Ужины с детьми: сравнить цены', 'Dinners with children: compare prices'), table: { head: [t('Где', 'Where'), t('Взрослый', 'Adult'), t('Ребёнок', 'Child')], rows: fam.map((i) => [i.name, i.price, EN ? i.kid.replace(/,(\d)/g, '.$1') : i.kid]) }, after: t('До какого возраста действует детская цена, у каждого отеля своё правило: уточните при брони.', 'Each hotel has its own age limit for the child price, so check when you book.') };
  // «Что дальше» (DEC-W152): куда пойти после новогодней страницы. Крещение скрывается после праздника (data-until).
  const next = [
    [`${pre}${EPI_PATH}`, t('Крещение, 6 января', 'Epiphany, 6 January'), t(`Крест бросают в море, пловцы за ним ныряют. ${EPI_N} мест со временем и парковкой.`, `A cross is thrown into the sea and swimmers dive for it. ${EPI_N} places with times and parking.`), EPI_UNTIL],
    [`${pre}${afisha}`, t('Афиша Кипра', 'What’s on in Cyprus'), t('В начале января выступят Zero People, «Несчастный случай» и Big Baby Tape. Выберите дату в календаре.', 'Concerts, shows and events for kids in January. Pick a date in the calendar.')],
    [`${pre}/cyprus/articles/prazdniki-kipr/`, t('Праздники и выходные в 2027 году', 'Public holidays in 2027'), t('Когда длинные уик-энды и как за 5 дней отпуска отдохнуть 11.', 'When the long weekends are, and how to turn 5 days of leave into 11 days off.')],
  ];
  const nextHtml = `<section class="sec next"><h2 class="grp">${t('Что дальше', 'What’s next')}</h2><ul>${next.map(([u, b, x, until]) => `<li${until ? ` data-until="${until}"` : ''}><a href="${u}">${b}</a><span>${x}</span></li>`).join('')}</ul></section>`;
  const n = list.length, h1 = t('Новый год 2027 на Кипре: куда пойти', 'New Year’s Eve 2026 in Cyprus: where to go'), w = (m) => t(plural(m, 'вариант', 'варианта', 'вариантов'), m === 1 ? 'option' : 'options');
  const doc = `${head({ title: t('Новый год 2027 на Кипре: салюты, ужины, вечеринки, цены', 'New Year’s Eve 2026 in Cyprus: fireworks, dinners, parties'),
    description: t(`Куда пойти 31 декабря и 1 января: бесплатные салюты в Лимассоле и Ларнаке, ужины в отелях с детскими ценами, вечеринки на русском. ${n} ${w(n)} по городам.`, `Where to go on 31 December and 1 January: free fireworks in Limassol and Larnaca, hotel dinners with children’s prices, parties and mountain villages. ${n} options by city.`),
    url, image: `${SITE_URL}${pre}${NY_PATH}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: list.map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: `${i.name}, ${i.place}`, ...(i.event && !EN ? { url: `${SITE_URL}${i.href}` } : {}) })) }] })}
<div class="wrap">
  ${s0.top}
  <main class="sch">
    <p class="crumb"><a href="${pre}${afisha}">${t('Афиша', 'What’s on')}</a></p>
    <h1>${h1}</h1>
    <p class="past" id="past" hidden>${t('Новогодняя ночь уже прошла. Что идёт сейчас, смотрите в ', 'New Year’s Eve has passed. For what’s on now, see ')}<a href="${pre}${afisha}">${t('афише Кипра', 'What’s on in Cyprus')}</a>.</p>
    <p class="lead">${t('Бесплатные салюты у моря, ужины в отелях, вечеринки до утра и спокойный праздник в горах. У каждого места указали время и цену, у семейных ужинов – цену для ребёнка.', 'Free fireworks by the sea, hotel dinners, all-night parties and a quiet celebration in the mountains. Each place has a time and a price, and family dinners show the child’s price.')}</p>
    <p class="jump">${AREAS.map(([k, ru, en]) => `<a href="#${k}">${t(ru, en)}</a>`).join(' · ')} · <a href="#kidsprices">${t('Цены для детей', 'Children’s prices')}</a></p>
    <div class="chips" id="kinds" role="group" aria-label="${t('Что', 'Type')}">
      <button class="chip" type="button" data-v="" aria-pressed="true">${t('Все', 'All')} <small>${n}</small></button>${kinds.map(([k, ru, en]) => `
      <button class="chip" type="button" data-v="${k}" aria-pressed="false">${t(ru, en)} <small>${cnt(k)}</small></button>`).join('')}
    </div>
    <p class="found"><span id="found" aria-live="polite">${n} ${w(n)}</span></p>
    ${AREAS.map(([k, ru, en]) => `<section class="area" id="${k}"><h2>${t(ru, en)}</h2><ul class="nl">${list.filter((i) => i.area === k).map(item).join('')}
      </ul></section>`).join('\n    ')}
    <div id="kidsprices">${section(kidTable)}</div>
    ${blocks.map(section).join('\n    ')}
    ${nextHtml}
  </main>
  ${s0.foot}
</div>
<script>(function () {
  var items = [].slice.call(document.querySelectorAll('.nl > li')), found = document.getElementById('found'), cur = '';
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' });
  if (today > '${NY_UNTIL}') document.getElementById('past').hidden = false;
  document.querySelectorAll('.next [data-until]').forEach(function (li) { if (today > li.dataset.until) li.hidden = true; });
  function w(n) { ${EN ? "return n === 1 ? 'option' : 'options';" : "var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'вариант' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'варианта' : 'вариантов';"} }
  document.getElementById('kinds').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; cur = cur === b.dataset.v ? '' : b.dataset.v; history.replaceState(null, '', cur ? '?kind=' + cur : location.pathname); apply(); });
  function apply() { var n = 0;
    items.forEach(function (li) { var v = !cur || (' ' + li.dataset.k + ' ').indexOf(' ' + cur + ' ') >= 0; li.hidden = !v; if (v) n++; });
    document.querySelectorAll('.area').forEach(function (a) { a.hidden = !a.querySelector('li:not([hidden])'); });
    document.querySelectorAll('#kinds .chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c.dataset.v === cur)); }); found.textContent = n + ' ' + w(n); }
  // Выбор – в адресе: можно поделиться, и «назад» его не сбрасывает.
  var k0 = (new URLSearchParams(location.search).get('kind') || '').replace(/[^a-z-]/g, ''); if (k0 && document.querySelector('#kinds .chip[data-v="' + k0 + '"]')) { cur = k0; apply(); }
})();</script>
</body>
</html>
`;
  const out = path.join(SITE_DIR, EN ? 'en' : '', NY_PATH);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), doc);
  return n;
}
