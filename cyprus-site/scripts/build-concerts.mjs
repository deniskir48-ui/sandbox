/**
 * «Концерты на Кипре 2027» (DEC-W110, DEC-W128): /cyprus/concerts-2027/ и /en/cyprus/concerts-2027/.
 * Данные – src/data/concerts-2027.yaml; у концертов со своей страницей в афише (event) дата, место и билеты берутся из файла события.
 * Прошедшие концерты скрываются в браузере по дате. Цены в сравнении звёзд – из файлов событий, меняются вместе с ними.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

export const CONCERTS_PATH = '/cyprus/concerts-2027/';
const FILE = path.resolve('src/data/concerts-2027.yaml');
const MON = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const MON_G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'], DOW_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const CITY_EN = { 'Лимассол': 'Limassol', 'Ларнака': 'Larnaca', 'Никосия': 'Nicosia', 'Пафос': 'Paphos' };
const VENUE_EN = { 'Муниципальный театр Никосии': 'Nicosia Municipal Theatre', 'Театр Паттихио': 'Pattihio Theatre', 'Театр Маркидио': 'Markideio Theatre', 'Муниципальный театр Строволоса': 'Strovolos Municipal Theatre' };
const KINDS = [['world', 'Зарубежные', 'International'], ['ru', 'На русском', 'In Russian'], ['rock', 'Рок и панк', 'Rock and punk'], ['show', 'Оркестры и шоу', 'Orchestras and shows']];
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

/** events – события афиши с меткой big-concert (id вида «e-<имя файла>»). */
export function loadConcerts(events) {
  const { checked, concerts } = yaml.load(fs.readFileSync(FILE, 'utf8'));
  const used = new Set();
  const list = concerts.map((c) => {
    if (!c.event) return c;
    const e = events.find((x) => x.id.slice(2) === c.event);
    if (!e) throw new Error(`concerts-2027.yaml: нет опубликованного события ${c.event}`);
    used.add(e.id);
    return { ...c, name: (e.display_title ?? e.title).replace(/ (в Лимассоле|на Кипре).*$/, ''), dates: [{ date: e.date, time: e.time, city: e.city, venue: e.venue }], url: e.ticket_url, en: { name: e.title.split(':')[0], ...c.en } };
  });
  for (const e of events) if (!used.has(e.id)) throw new Error(`concerts-2027.yaml: событие ${e.id.slice(2)} с меткой big-concert не добавлено на страницу концертов`);
  // page – своя страница концерта в афише (без метки big-concert): дата в файле события должна совпадать с последней датой в списке.
  for (const c of list) if (c.page && !c.page.endsWith(c.dates[c.dates.length - 1].date) && !c.dates.some((x) => c.page.endsWith(x.date))) throw new Error(`concerts-2027.yaml: страница ${c.page} не совпадает с датами «${c.name}»`);
  for (const c of list) for (const [k] of c.kinds.map((x) => [x])) if (!KINDS.some(([v]) => v === k)) throw new Error(`concerts-2027.yaml: неизвестный вид ${k}`);
  return { checked: String(checked), list: list.sort((a, b) => a.dates[0].date.localeCompare(b.dates[0].date)) };
}

export function buildConcerts({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru', events, afisha, hasEn }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), { checked, list } = loadConcerts(events), url = `${SITE_URL}${EN ? '/en' : ''}${CONCERTS_PATH}`;
  const { section } = sectionKit(esc);
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 32px 0 0; }
    .mon { margin: 26px 0 0; } .mon h3 { font: 700 1.2rem/1.1 var(--display); margin: 0; padding: 0 0 8px; border-bottom: 2px solid var(--text); }
    .cl { list-style: none; margin: 0; padding: 0; } .cl > li { display: grid; grid-template-columns: 9.5rem minmax(0, 1fr) auto; gap: 4px 18px; padding: 14px 0; border-bottom: 1px solid var(--line); }
    .cl[hidden], .cl > li[hidden], .mon[hidden] { display: none; }
    .cl .d { font-weight: 600; font-variant-numeric: tabular-nums; } .cl h4 { font-size: 1.15rem; font-weight: 700; line-height: 1.25; margin: 0; } #stars { scroll-margin-top: 72px; } .cl h4 a { color: inherit; text-underline-offset: 4px; }
    .cl .o { color: var(--muted); font-weight: 500; font-size: .92rem; } .cl .v { margin: 3px 0 0; font-weight: 600; font-size: .95rem; } .cl .x { margin: 5px 0 0; max-width: 62ch; }
    .cl .p { text-align: right; font-weight: 700; white-space: nowrap; } .cl .p a { display: block; margin-top: 6px; font-weight: 600; color: var(--patina); text-underline-offset: 3px; }
    @media (max-width: 640px) { .cl > li { grid-template-columns: minmax(0, 1fr) auto; } .cl .d { grid-column: 1; } .cl .p { grid-column: 2; grid-row: 1; } .cl .p a { display: none; } .cl .b { grid-column: 1 / -1; } .cl .m { display: inline-block !important; } }
    .cl .m { display: none; margin: 8px 0 0; font-weight: 600; color: var(--patina); text-underline-offset: 3px; }
    .stars { overflow-x: auto; } .stars .ptab th, .stars .ptab td { padding-right: 16px; } @media (max-width: 640px) { .stars .ptab { font-size: .9rem; } .stars .ptab th, .stars .ptab td { padding-right: 8px; } }` });
  const s0 = shell(EN ? '/en/' : afisha, false);
  const D = (d) => new Date(`${d}T12:00:00Z`);
  const dm = (d) => `${D(d).getUTCDate()} ${(EN ? MON_EN : MON_G)[D(d).getUTCMonth()]}`;
  const nm = (c) => (EN ? c.en?.name : null) ?? c.name, city = (x) => (EN ? CITY_EN[x] ?? x : x), venue = (x) => (EN ? VENUE_EN[x] ?? x : x);
  const price = (p) => (EN ? p.replace('от ', 'from ') : p);
  const page = (c) => { const p = c.event ?? c.page; return p ? `${EN && hasEn(p) ? '/en' : ''}${afisha}${p}/` : null; };
  const place = (x) => `${city(x.city)}, ${venue(x.venue)}`;
  const item = (c) => {
    const many = c.dates.length > 1, same = many && new Set(c.dates.map(place)).size === 1, last = c.dates[c.dates.length - 1].date, lbl = c.link === 'info' ? t('Подробнее', 'Details') : t('Билеты', 'Tickets');
    const one = (x) => `${dm(x.date)}, ${(EN ? DOW_EN : DOW)[D(x.date).getUTCDay()]}`;
    const a = (cls) => `<a${cls} href="${esc(c.url)}" target="_blank" rel="noopener" aria-label="${esc(`${lbl}: ${nm(c)}`)}">${lbl} ↗</a>`;
    return `
        <li data-u="${last}" data-k="${c.kinds.join(' ')}" data-c="${[...new Set(c.dates.map((x) => x.city))].map((x) => CITY_EN[x].toLowerCase()).join(' ')}"><div class="d">${c.dates.map((x) => `<div>${one(x)}</div>`).join('')}</div>
          <div class="b"><h4>${page(c) ? `<a href="${page(c)}">${esc(nm(c))}</a>` : esc(nm(c))}${!EN && c.orig ? ` <span class="o">${esc(c.orig)}</span>` : ''}</h4>
            ${many && !same ? c.dates.map((x) => `<p class="v">${dm(x.date)}${x.time ? `, ${x.time}` : ''} · ${esc(place(x))}</p>`).join('') : `<p class="v">${c.dates[0].time ? `${c.dates[0].time} · ` : ''}${esc(place(c.dates[0]))}</p>`}
            <p class="x">${esc(EN ? c.en.text : c.text)}</p>${a(' class="m"')}</div>
          <div class="p">${c.price ? esc(price(c.price)) : `<span class="o">${t('цена у продавца', 'price at the seller')}</span>`}${a('')}</div></li>`;
  };
  const months = [...new Set(list.map((c) => c.dates[0].date.slice(0, 7)))];
  const cities = ['Лимассол', 'Никосия', 'Пафос', 'Ларнака'];
  const cnt = (f) => list.filter(f).length, w = (n) => t(plural(n, 'концерт', 'концерта', 'концертов'), n === 1 ? 'concert' : 'concerts');
  const ev = (id) => page({ event: id }), L = 'jennifer-lopez-space-angel-tour-larnaka-2027-07-10', R = 'robbie-williams-larnaka-2027-07-24', M = 'thirty-seconds-to-mars-limassol-2027-06-04';
  const stars = EN ? {
    title: 'Three biggest shows: compare tickets',
    text: 'Prices from the official sellers, all fees and VAT included for Jennifer Lopez and Robbie Williams.',
    table: { head: ['', '30 Seconds to Mars', 'Jennifer Lopez', 'Robbie Williams'], rows: [
      ['Date', '4 June, 20:00', '10 July', '24 July'], ['Venue', 'Spyros Kyprianou Arena, Limassol', 'Land of Tomorrow, Larnaca', 'Land of Tomorrow, Larnaca'],
      ['Standing', '€99', '€89.16', '€84.50'], ['Standing by the stage', '–', '€189.74', '€176.03'], ['Seats', '€69–259', '€280–360', '€321–361'], ['VIP', '€499–599', '€602.37', '€501.23']] },
    after: `VIP at Jennifer Lopez and Robbie Williams includes a seat in the premium stand, parking, a separate entrance and hospitality before the show. For 30 Seconds to Mars there are also packages at €290–955 with a meet-and-greet and photos; some categories are already sold out.\n\nMore about each show: [30 Seconds to Mars](${ev(M)}), [Jennifer Lopez](${ev(L)}), [Robbie Williams](${ev(R)}).`,
  } : {
    title: 'Три главных концерта: сравнить билеты',
    text: 'Цены официальных продавцов. У Дженнифер Лопес и Робби Уильямса в них уже входят все сборы и НДС.',
    table: { head: ['', '30 Seconds to Mars', 'Дженнифер Лопес', 'Робби Уильямс'], rows: [
      ['Дата', '4 июня, 20:00', '10 июля', '24 июля'], ['Место', 'Spyros Kyprianou Arena, Лимассол', 'Land of Tomorrow, Ларнака', 'Land of Tomorrow, Ларнака'],
      ['Стоя', '€99', '€89,16', '€84,50'], ['Стоя у сцены', '–', '€189,74', '€176,03'], ['Сидя', '€69–259', '€280–360', '€321–361'], ['VIP', '€499–599', '€602,37', '€501,23']] },
    after: `В VIP у Лопес и Уильямса входят место на премиальной трибуне, парковка, отдельный вход и обслуживание до концерта. У 30 Seconds to Mars есть ещё пакеты за €290–955 со встречей с группой и фото, часть категорий уже распродана.\n\nПодробнее о каждом: [30 Seconds to Mars](${ev(M)}), [Дженнифер Лопес](${ev(L)}), [Робби Уильямс](${ev(R)}).`,
  };
  const more = EN ? [
    { title: 'How to choose', list: [
      '**Under €50.** Leonid Nesterov Quartet from €15, K-Pop Fever and Cockney Rejects from €25, Luca Minnelli and Yulia Kogan from €30.',
      '**With children.** Luca Minnelli takes all ages; The Exploited, Zero People and Neschastny Sluchai are 6+, 30 Seconds to Mars 7+. A Hans Zimmer or anime soundtrack concert is an easy first one, but check the age limit with the seller.',
      '**No Russian needed.** Choose “International” or “Orchestras and shows” in the filter above.',
      '**Outside Limassol.** Paphos: Hans Zimmer, Ennio Morricone, Piaf and Kasta. Nicosia: the same orchestra, Luca Minnelli, Piaf, Malevo and Alexia. Larnaca has the two biggest shows of the summer.',
      '**Seated or standing.** At Monte Caputo and Music Hall the cheapest rap and rock tickets are often standing or at the side. At Monte Caputo a table starts at €199 against €79 for standing; at Music Hall the gap is smaller.'] },
    { title: 'Venues and how to get there', list: [
      '**Land of Tomorrow, Larnaca.** An open site on Dhekelia Road, about ten minutes by car from Finikoudes. At Ed Sheeran’s concerts here in 2024 the gates opened at about 16:00, the main act came on at about 21:00, the road outside was narrowed and ID was checked at the entrance. Arrive early and arrange the way back in advance. Times for 2027 have not been announced.',
      '**Spyros Kyprianou Arena, Limassol.** An indoor arena in Kato Polemidia. During EuroBasket 2025 the organisers warned that there are only about 450 parking spaces, so come early or take a taxi.',
      '**Monte Caputo.** In Pyrgos, on the old Limassol–Nicosia road, outside the city: you need a car or a taxi.',
      '**Music Hall.** In Germasogeia, Georgiou A’ 89A. There are several public car parks within 150 metres.',
      '**Theatres.** Pattihio in Limassol, Markideio in Paphos, Nicosia Municipal Theatre, Pallas and Strovolos Theatre in Nicosia.'] },
    { title: 'Before you buy', list: [
      '**Buy from the official seller.** The “Tickets” link on each concert leads to the seller or organiser. Resale sites ask more for the same evening, sometimes several times more.',
      '**Dates move.** The Exploited, Kovacs and Mashina Vremeni have all been postponed, AloeVera moved by a day. Look at the seller’s page again a few days before the show.',
      '**Refunds.** On EventHero tickets are not refunded if you change your mind; if a concert is moved, the ticket is valid for the new date. For Jennifer Lopez and Robbie Williams the service fees are not returned even if the show is cancelled.',
      '**“Doors” and “start” are different.** Doors usually open an hour before the start.'], after: `Dates and prices checked on ${dm(checked)} 2026. Missing a concert? [Write to us](/en/about/).` },
  ] : [
    { title: 'Как выбрать', list: [
      '**Дешевле €50.** Квартет Нестерова от €15, K-Pop Fever и Cockney Rejects от €25, Luca Minnelli и Юлия Коган от €30.',
      '**С детьми.** На Luca Minnelli пускают с любого возраста, на The Exploited, Zero People и «Несчастный случай» с 6 лет, на 30 Seconds to Mars с 7. Для первого концерта подойдёт музыка Циммера или из аниме, но возраст уточните у продавца.',
      '**Не в Лимассоле.** Пафос: Циммер, Морриконе, Пиаф и «Каста». Никосия: тот же оркестр, Luca Minnelli, Пиаф, Malevo и Алексия. В Ларнаке два самых больших концерта лета.',
      '**Стоя или за столом.** В Monte Caputo и Music Hall самые дешёвые билеты на рэп и рок часто стоячие или сбоку. Столы в Monte Caputo начинаются от €199, стоячий билет – от €79; в Music Hall разница меньше.'] },
    { title: 'Площадки и как добраться', list: [
      '**Land of Tomorrow, Ларнака.** Открытая площадка на Dhekelia Road, минут десять на машине от Финикудес. На концертах Эда Ширана в 2024 году ворота открывали около 16:00, сам он выходил около 21:00, дорогу рядом сужали, на входе смотрели документы. Приезжайте заранее и сразу продумайте обратную дорогу. Время на 2027 год ещё не объявили.',
      '**Spyros Kyprianou Arena, Лимассол.** Крытая арена в Като Полемидии. На Евробаскете-2025 организаторы предупреждали, что парковка всего около 450 мест: приезжайте раньше или берите такси.',
      '**Monte Caputo.** В Пиргосе, на старой дороге Лимассол – Никосия, за городом: нужна машина или такси.',
      '**Music Hall.** В Гермасойе, Georgiou A’ 89A. В пределах 150 метров несколько общественных парковок.',
      '**Театры.** Паттихио в Лимассоле, Маркидио в Пафосе, муниципальный театр, Pallas и театр Строволоса в Никосии.'] },
    { title: 'Перед покупкой', list: [
      '**Берите у официального продавца.** Ссылка «Билеты» у каждого концерта ведёт к продавцу или организатору. На сайтах перепродажи тот же вечер дороже, иногда в несколько раз.',
      '**Даты двигают.** The Exploited, Kovacs и «Машину времени» уже переносили, АлоэВеру сдвинули на день. За несколько дней до концерта загляните на страницу продавца ещё раз.',
      '**Возврат.** На EventHero билет не вернут, если вы передумали, а при переносе он действует на новую дату. У Дженнифер Лопес и Робби Уильямса сборы не возвращают даже при отмене.',
      '**«Вход» и «начало» – разное время.** Обычно двери открывают за час до начала.'], after: `Даты и цены проверены ${dm(checked)} 2026 года. Не нашли концерт? [Напишите нам](/about/).` },
  ];
  // **жирный** в пунктах списка – только на этой странице.
  const sec = (x) => section(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const n = list.length, h1 = t('Концерты на Кипре в 2027 году', 'Concerts in Cyprus in 2027');
  const doc = `${head({ title: t('Концерты на Кипре 2027: афиша по месяцам, цены, билеты', 'Cyprus concerts 2027: dates by month, prices, tickets'),
    description: t(`${n} ${w(n)} на Кипре в 2027 году: Дженнифер Лопес, Робби Уильямс, 30 Seconds to Mars, Скриптонит и другие. Даты, цены билетов, площадки и где купить.`, `${n} concerts in Cyprus in 2027: Jennifer Lopez, Robbie Williams, 30 Seconds to Mars and more. Dates, ticket prices, venues and where to buy.`),
    url, image: `${SITE_URL}${CONCERTS_PATH}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: `${nm(c)}, ${dm(c.dates[0].date)}, ${city(c.dates[0].city)}`, ...(page(c) && !EN ? { url: `${SITE_URL}${page(c)}` } : {}) })) }] })}
<div class="wrap">
  ${s0.top}
  <main class="sch">
    <p class="crumb"><a href="${EN ? '/en' : ''}${afisha}">${t('Афиша', 'Events')}</a></p>
    <h1>${h1}</h1>
    <p class="lead">${t('Кто приедет, когда, сколько стоят билеты и где их купить. Летом в Ларнаке выступят Дженнифер Лопес и Робби Уильямс, в Лимассоле – 30 Seconds to Mars, а зимой почти каждую неделю концерты на русском. Добавляем новые анонсы, когда видим даты у продавцов билетов.', 'Who is coming, when, how much tickets cost and where to buy them. Jennifer Lopez and Robbie Williams play Larnaca in summer, 30 Seconds to Mars play Limassol, and winter brings film music, tributes and rock. New shows are added once the dates appear at ticket sellers.')}</p>
    <p class="jump"><a href="#stars">${t('Сравнить билеты на Лопес, Уильямса и 30 Seconds to Mars ↓', 'Compare tickets: Lopez, Williams, 30 Seconds to Mars ↓')}</a></p>
    <div class="chips" id="kinds" role="group" aria-label="${t('Что', 'Type')}">
      <button class="chip" type="button" data-v="" aria-pressed="true">${t('Все', 'All')}</button>${KINDS.map(([k, ru, en]) => `
      <button class="chip" type="button" data-v="${k}" aria-pressed="false">${t(ru, en)} <small>${cnt((c) => c.kinds.includes(k))}</small></button>`).join('')}
    </div>
    <div class="chips" id="cities" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-v="" aria-pressed="true">${t('Весь Кипр', 'All Cyprus')}</button>${cities.map((c) => `
      <button class="chip" type="button" data-v="${CITY_EN[c].toLowerCase()}" aria-pressed="false">${city(c)} <small>${cnt((x) => x.dates.some((d) => d.city === c))}</small></button>`).join('')}
    </div>
    <p class="found"><span id="found" aria-live="polite">${n} ${w(n)}</span></p>
    <div id="cal">${months.map((m) => `
      <section class="mon"><h3>${(EN ? MON_EN : MON)[+m.slice(5) - 1]}</h3><ul class="cl">${list.filter((c) => c.dates[0].date.startsWith(m)).map(item).join('')}
      </ul></section>`).join('')}
    </div>
    <p class="empty" id="empty" hidden>${t('Таких концертов пока не объявили. Попробуйте другой город или вид.', 'No such concerts announced yet. Try another city or type.')}</p>
    <div id="stars"><div class="stars">${sec(stars)}</div></div>
    ${more.map(sec).join('')}
  </main>
  ${s0.foot}
</div>
<script>(function () {
  var items = [].slice.call(document.querySelectorAll('.cl > li')), found = document.getElementById('found'), empty = document.getElementById('empty'), st = { kinds: '', cities: '' }, KEY = { kinds: 'kind', cities: 'city' },
    today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Nicosia' }).format(new Date());
  function w(n) { ${EN ? "return n === 1 ? 'concert' : 'concerts';" : "var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'концерт' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'концерта' : 'концертов';"} }
  function has(s, v) { return !v || (' ' + s + ' ').indexOf(' ' + v + ' ') >= 0; }
  function live(li) { return li.dataset.u >= today; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = live(li) && has(li.dataset.k, st.kinds) && has(li.dataset.c, st.cities); li.hidden = !v; if (v) n++; });
    document.querySelectorAll('.mon').forEach(function (m) { m.hidden = !m.querySelector('.cl > li:not([hidden])'); });
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0;
    ['kinds', 'cities'].forEach(function (g) { document.querySelectorAll('#' + g + ' .chip').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.v === st[g])); var s = b.querySelector('small'); if (!s) return;
      s.textContent = items.filter(function (li) { return live(li) && has(g === 'kinds' ? li.dataset.k : li.dataset.c, b.dataset.v) && (g === 'kinds' ? has(li.dataset.c, st.cities) : has(li.dataset.k, st.kinds)); }).length; }); });
    if (push) { var q = new URLSearchParams(); ['kinds', 'cities'].forEach(function (g) { if (st[g]) q.set(KEY[g], st[g]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  ['kinds', 'cities'].forEach(function (g) { document.getElementById(g).addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (!b) return; st[g] = st[g] === b.dataset.v ? '' : b.dataset.v; apply(true); }); });
  // Выбор – в адресе, как в Гиде: можно поделиться, и «назад» его не сбрасывает.
  var q = new URLSearchParams(location.search); ['kinds', 'cities'].forEach(function (g) { var v = q.get(KEY[g]); if (v && document.querySelector('#' + g + ' .chip[data-v="' + v.replace(/[^a-z-]/g, '') + '"]')) st[g] = v; });
  apply();
})();</script>
</body>
</html>
`;
  const out = path.join(SITE_DIR, EN ? 'en' : '', CONCERTS_PATH);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), doc);
  return list.length;
}
