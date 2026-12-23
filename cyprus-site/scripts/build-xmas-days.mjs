/**
 * «Рождество 24–26 декабря: куда пойти» (DEC-W126): /cyprus/christmas/24-26-dekabrya/ — подборка владельца на Сочельник,
 * Рождество и 26 декабря: с кем (без компании, с друзьями, вдвоём, с детьми), день и город. Данные — src/data/christmas-24-26-2026.json
 * (таблица владельца, приоритет 1–2, сверено с анонсами; неподтверждённое и отменённое не попадает).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pageKit, CSS as ART_CSS } from './build-articles.mjs';

const SRC = path.resolve('src/data/christmas-24-26-2026.json');
export const XDAYS_PATH = '/cyprus/christmas/24-26-dekabrya/';
const WHO = [['solo', 'Без компании'], ['friends', 'С друзьями'], ['couple', 'Вдвоём'], ['kids', 'С детьми']];
// Фильтр «с кем» на странице — только «С детьми» и «Без компании» (решение владельца 17.12: «с друзьями» и «вдвоём» подходят почти ко всему).
const WHO_F = [['kids', 'С детьми'], ['solo', 'Без компании']];
// Тип мероприятия: форматы из таблицы сведены в группы.
const TYPES = [['food', 'Обеды и ужины', ['Обед', 'Ужин', 'Общий стол']], ['party', 'Вечеринки и танцы', ['Вечеринка', 'Танцы', 'Электроника', 'Техно', 'Хаус', 'Транс', 'Псайтранс', 'Уличная вечеринка']],
  ['show', 'Концерты, театр и кино', ['Концерт', 'Музыка', 'Шоу', 'Театр', 'Спектакль', 'Кино']], ['village', 'Деревни и ярмарки', ['Деревня', 'Ярмарка', 'Парк', 'Фестиваль', 'Шоу дронов']],
  ['active', 'Мастерские и прогулки', ['Мастерская', 'Поход', 'Экскурсия', 'На природе', 'Велопрогулка', 'Игры', 'Квест']], ['dating', 'Знакомства', ['Знакомства']]];
const typeOf = (x) => (TYPES.find(([, , f]) => f.includes(x.fmt)) || ['other'])[0];
const DAYS = [[24, '24 декабря, четверг', 'Сочельник'], [25, '25 декабря, пятница', 'Рождество'], [26, '26 декабря, суббота', 'Второй день Рождества']];

export function loadXmasDays() { return fs.existsSync(SRC) ? JSON.parse(fs.readFileSync(SRC, 'utf8')).items : null; }

export function buildXmasDays({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const items = loadXmasDays();
  if (!items?.length) return null;
  const url = `${SITE_URL}${XDAYS_PATH}`;
  const cities = [...new Set(items.map((x) => x.city))].sort((a, b) => items.filter((x) => x.city === b).length - items.filter((x) => x.city === a).length || a.localeCompare(b, 'ru'));
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: ART_CSS + `
    .xd-f { display: grid; gap: 10px; margin: 18px 0 0; } .xd-row { display: flex; flex-wrap: wrap; gap: 6px; }
    .xd-c { min-height: 38px; padding: 6px 13px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .xd-c[aria-pressed="true"] { background: var(--text); border-color: var(--text); color: #fff; } .xd-c small { opacity: .7; font-weight: 500; }
    .xd-sel { display: grid; gap: 4px; max-width: 320px; font-size: .85rem; color: var(--muted); } .xd-sel select { min-height: 40px; border-radius: 10px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: 500 .95rem var(--body); padding: 6px 10px; }
    .xd-cnt { color: var(--muted); margin: 14px 0 0; }
    .xd-day { font: 700 1.6rem/1.1 var(--display); margin: 30px 0 0; } .xd-day small { display: block; font: 600 .95rem var(--body); color: var(--copper); margin-top: 4px; }
    .body .xd-l { list-style: none; padding: 0; margin: 12px 0 0; border-top: 1px solid var(--line); }
    .body .xd-l li { margin: 0; padding: 14px 0; border-bottom: 1px solid var(--line); display: grid; gap: 5px; } .xd-l li[hidden], .xd-day[hidden], .xd-l[hidden] { display: none; }
    .xd-t { color: var(--copper); font-weight: 600; font-size: .9rem; } .xd-l b { font: 700 1.3rem/1.15 var(--display); }
    .xd-l p { margin: 0; } .xd-m { color: var(--muted); font-size: .92rem; } .xd-n { font-size: .9rem; color: var(--muted); }
    .xd-top { display: inline-block; margin-left: 6px; vertical-align: 2px; font: 700 .72rem var(--body); color: #fff; background: var(--copper); border-radius: 999px; padding: 2px 8px; }
    .xd-l a { color: var(--patina); font-weight: 600; text-underline-offset: 3px; } .xd-a { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: .92rem; }
    .xd-w { display: flex; flex-wrap: wrap; gap: 4px; } .xd-w span { font-size: .74rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .xd-past { margin: 14px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); } .xd-past[hidden], .xd-c[hidden] { display: none; } .body .xd-sum ul { margin: 0; padding-left: 20px; } .xd-pg { color: var(--copper) !important; }
    .xd-empty { margin: 18px 0 0; color: var(--muted); } .xd-sum { margin: 34px 0 0; } .xd-sum h2 { font: 700 1.4rem/1.15 var(--display); margin: 0 0 10px; }` });
  const s = shell('/cyprus/christmas/', false);
  const whoName = Object.fromEntries(WHO);
  const li = (x, d) => `<li data-type="${typeOf(x)}" data-days="${x.days.join(' ')}" data-who="${x.who.join(' ')}" data-city="${esc(x.city)}" data-p="${x.prio}">
        <span class="xd-t">${esc([x.days.length > 1 ? x.date : '', x.time].filter(Boolean).join(', ') || 'Весь день')} · ${esc([x.city, x.venue].filter(Boolean).join(', '))}</span>
        <b>${esc(x.title)}${x.prio === 1 ? '<span class="xd-top">Главное</span>' : ''}</b>
        ${x.what ? `<p>${esc(x.what)}</p>` : ''}
        <p class="xd-m">${esc([x.fmt, x.price].filter(Boolean).join(' · '))}</p>
        ${x.note ? `<p class="xd-n">${esc(x.note)}</p>` : ''}
        <span class="xd-w">${x.who.map((w) => `<span>${esc(whoName[w])}</span>`).join('')}</span>
         <span class="xd-a">${x.page ? `<a class="xd-pg" href="/cyprus/afisha/${x.page}/">Подробнее →</a>` : ''}${/citycompas\.com/.test(x.url) ? '' : `<a href="${esc(x.url)}" target="_blank" rel="noopener">Анонс: ${esc(x.src || new URL(x.url).hostname.replace(/^www\./, ''))} ↗</a>`}${x.more ? `<a href="${esc(x.more)}" target="_blank" rel="noopener">${esc(x.more_src || new URL(x.more).hostname.replace(/^www\./, ''))} ↗</a>` : ''}</span>
      </li>`;
  const plural = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'вариант' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'варианта' : 'вариантов');
  const n = items.length;
  // Сводка для поиска и нейросетей (17.12): цифры и главное по дням, собрано из тех же данных; видна внизу страницы.
  const cnt = (k) => items.filter((x) => typeOf(x) === k).length, kidsN = items.filter((x) => x.who.includes('kids')).length;
  const freeN = items.filter((x) => /^бесплатно/i.test(x.price)).length;
  const tops = (d) => items.filter((x) => x.prio === 1 && x.days[0] === d);
  const sumDays = DAYS.map(([d, t, sub]) => { const all = items.filter((x) => x.days.includes(d)), tp = tops(d);
    return { d, t, sub, n: all.length, text: `${t} (${sub}): ${all.length} ${plural(all.length)}.${tp.length ? ` Главное: ${tp.map((x) => `${x.title} (${x.city})`).join(', ')}.` : ''}` }; });
  const sumIntro = `На 24–26 декабря 2026 года на Кипре ${n} ${plural(n)}: обеды и ужины (${cnt('food')}), вечеринки и танцы (${cnt('party')}), концерты, спектакли и кино (${cnt('show')}), рождественские деревни и ярмарки (${cnt('village')}), мастерские, прогулки и походы (${cnt('active')}). Для детей подходят ${kidsN}, бесплатно ${freeN}.`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Рождество на Кипре', item: `${SITE_URL}/cyprus/christmas/` }, { '@type': 'ListItem', position: 2, name: 'Куда пойти 24–26 декабря', item: url }] },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: 'Куда пойти на Рождество на Кипре, 24–26 декабря 2026', description: sumIntro, numberOfItems: n,
      itemListElement: items.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: `${x.title}, ${x.date}${x.time ? ` ${x.time}` : ''}, ${x.city}`, url: x.url })) }];
  const page = `${head({ title: 'Куда пойти на Рождество на Кипре 24–26 декабря 2026: ужины, вечеринки, деревни, с детьми',
    description: `${n} ${plural(n)} на Сочельник, Рождество и 26 декабря на Кипре: обеды и ужины (${cnt('food')}), вечеринки (${cnt('party')}), концерты (${cnt('show')}), рождественские деревни (${cnt('village')}), для детей (${kidsN}). Время, место и цена.`,
    url, image: `${SITE_URL}${XDAYS_PATH}og.png`, type: 'website', ld })}
<div class="wrap">
  ${s.top}
  <main class="art">
    <p class="crumb"><a href="/cyprus/christmas/">Рождество на Кипре</a></p>
    <h1>Куда пойти на Рождество: 24–26 декабря</h1>
    <p class="xd-past" id="xd-past" hidden>Рождество уже прошло. Смотрите, <a href="/cyprus/new-year-2027/">куда пойти на Новый год</a> и что идёт сейчас в <a href="/cyprus/afisha/">афише</a>.</p>
    <div class="body">
      <p>${n} ${plural(n)} на Сочельник, Рождество и 26 декабря: ужины и обеды, вечеринки, концерты, рождественские деревни и события для детей. Выберите день, тип и город, а если идёте с детьми или один, отметьте это. Подборку перепроверили 23 декабря, но места и цены уточняйте у организатора. Прошедшие дни скрываются сами.</p>
      <div class="xd-f">
        <div class="xd-row" role="group" aria-label="С кем">${[['', 'Все'], ...WHO_F].map(([k, t]) => `<button type="button" class="xd-c" data-who="${k}" aria-pressed="${k ? 'false' : 'true'}">${esc(t)} <small>${k ? items.filter((x) => x.who.includes(k)).length : n}</small></button>`).join('')}</div>
        <div class="xd-row" role="group" aria-label="День">${[['', 'Все дни'], ...DAYS.map(([d]) => [String(d), `${d} декабря`])].map(([k, t]) => `<button type="button" class="xd-c" data-day="${k}" aria-pressed="${k ? 'false' : 'true'}">${esc(t)}</button>`).join('')}</div>
        <div class="xd-row" role="group" aria-label="Тип">${[['', 'Любой тип'], ...TYPES.filter(([k]) => items.some((x) => typeOf(x) === k))].map(([k, t]) => `<button type="button" class="xd-c" data-type="${k}" aria-pressed="${k ? 'false' : 'true'}">${esc(t)}${k ? ` <small>${items.filter((x) => typeOf(x) === k).length}</small>` : ''}</button>`).join('')}</div>
        <label class="xd-sel"><span>Город или деревня</span><select id="xd-city"><option value="">Весь Кипр</option>${cities.map((c) => `<option value="${esc(c)}">${esc(c)} (${items.filter((x) => x.city === c).length})</option>`).join('')}</select></label>
      </div>
      <p class="xd-cnt" id="xd-cnt" aria-live="polite"></p>
      ${DAYS.map(([d, t, sub]) => `<h2 class="xd-day" data-day="${d}">${esc(t)}<small>${esc(sub)}</small></h2>
      <ul class="xd-l" data-day="${d}">${items.filter((x) => x.days.includes(d)).map((x) => li(x, d)).join('')}</ul>`).join('\n      ')}
      <p class="xd-empty" id="xd-empty" hidden>Под такие фильтры ничего нет. Попробуйте другой день или город.</p>
 <section class="xd-sum" aria-labelledby="xd-imp-h"><h2 id="xd-imp-h">Важно знать</h2><ul>
        <li>25 декабря деревни открываются позже: большинство в 15:00–16:00, Дериния в 18:30, Какопетрия в 11:00.</li>
        <li>Санты 25 декабря нет в программах Какопетрии и Лофу. В Статосе и Деринии он будет.</li>
        <li>25 и 26 декабря закрыты рынки в Пафосе, на площади Элефтерия и у Mall of Cyprus. Рынок в Ларнаке открывается 26-го.</li>
        <li>Обеды 25 декабря часто распроданы заранее, поэтому сначала позвоните. В ресторане Red Pepper в Ларнаке мест на Рождество уже нет.</li>
        <li>В горах на 5–10 градусов холоднее, чем в городе.</li></ul></section>
      <section class="xd-sum" aria-labelledby="xd-sum-h"><h2 id="xd-sum-h">Коротко: Рождество на Кипре 24–26 декабря</h2><p>${esc(sumIntro)}</p>${sumDays.map((s) => `<p>${esc(s.text)}</p>`).join('')}</section>
      <p class="meta">Подборка City Compas по анонсам организаторов, visitcyprus.com и афиш. Наличие мест не проверялось: перед походом бронируйте или звоните. Ещё: <a href="/cyprus/christmas/">Рождество на Кипре</a> (парки и деревни на весь сезон) и <a href="/cyprus/afisha/">афиша на неделю</a>.</p>
    </div>
  </main>
  ${s.foot}
</div>
<script>(function () {
  var who = '', day = '', type = '', city = '', sel = document.getElementById('xd-city'), cnt = document.getElementById('xd-cnt'), empty = document.getElementById('xd-empty');
  function pl(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'вариант' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'варианта' : 'вариантов'; }
  // Сегодня по Кипру: прошедшие дни (24–26 декабря) прячем.
  var t = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), min = /^2026-12-2[56]$/.test(t) ? +t.slice(8) : 24;
  if (t > '2026-12-26') document.getElementById('xd-past').hidden = false;
  document.querySelectorAll('.xd-c[data-day]').forEach(function (b) { if (b.dataset.day && +b.dataset.day < min) b.hidden = true; });
  function first(li) { return li.dataset.days.split(' ').filter(function (d) { return +d >= min; })[0]; }
  function apply() {
    var total = 0;
    document.querySelectorAll('.xd-l').forEach(function (ul) {
      var shown = 0;
      ul.querySelectorAll('li').forEach(function (li) {
        var ok = +ul.dataset.day >= min && (day ? ul.dataset.day === day : ul.dataset.day === first(li)) && (!who || li.dataset.who.split(' ').indexOf(who) >= 0) && (!day || li.dataset.days.split(' ').indexOf(day) >= 0) && (!city || li.dataset.city === city) && (!type || li.dataset.type === type);
        li.hidden = !ok; if (ok) shown++;
      });
      ul.hidden = !shown; document.querySelector('.xd-day[data-day="' + ul.dataset.day + '"]').hidden = !shown; total += shown;
    });
    cnt.textContent = total + ' ' + pl(total); empty.hidden = total > 0;
  }
  function chips(attr, set) { document.querySelectorAll('.xd-c[data-' + attr + ']').forEach(function (b) { b.addEventListener('click', function () {
    document.querySelectorAll('.xd-c[data-' + attr + ']').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); }); set(b.dataset[attr]); apply(); }); }); }
  chips('who', function (v) { who = v; }); chips('type', function (v) { type = v; }); chips('day', function (v) { day = v; });
  sel.addEventListener('change', function () { city = sel.value; apply(); });
  // В дни праздника открываем сразу на текущий день.
  if (/^2026-12-2[4-6]$/.test(t)) { var b = document.querySelector('.xd-c[data-day="' + +t.slice(8) + '"]'); if (b) b.click(); else apply(); } else apply();
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, XDAYS_PATH), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, XDAYS_PATH, 'index.html'), page);
  console.log(`site${XDAYS_PATH}: ${n} вариантов на 24–26 декабря`);
  return { n };
}
