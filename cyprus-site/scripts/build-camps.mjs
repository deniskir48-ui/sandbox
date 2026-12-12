/**
 * Детские лагеря на зимних каникулах (DEC-W116): /cyprus/kids-camps/ — все программы на одной странице с фильтрами
 * (город, дневной или с ночёвкой, возраст ребёнка, язык, день). Источник — src/content/camps/*.yaml, перенесено из подборки владельца
 * «Детские лагеря Кипра · Рождество и Новый год 2026/27» (проверено 12.12.2026 по сайтам организаторов и афишам); у каждой программы
 * ссылки на источники. Дни программы — числа: от 15 и больше — декабрь, меньше — январь.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/camps');
export const CAMPS_PATH = '/cyprus/kids-camps/';
const CITIES = [['limassol', 'Лимассол'], ['larnaca', 'Ларнака'], ['nicosia', 'Никосия'], ['paphos', 'Пафос'], ['troodos', 'Троодос']];
const CITY = Object.fromEntries(CITIES);
const TYPE = { day: 'Дневной', overnight: 'С ночёвкой' };
const LANGS = [['русск', 'Русский'], ['англ', 'Английский'], ['греч', 'Греческий']];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

export function loadCamps() {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => ({ slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
    .filter((c) => c.status === 'published').sort((a, b) => a.order - b.order);
}

export function buildCamps({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const list = loadCamps();
  if (!list.length) return null;
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: SCH_CSS + `
    .camps { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 12px; }
    .camp { background: var(--card); border: 1px solid var(--line); border-top: 3px solid var(--copper); border-radius: 6px; padding: 16px 18px; }
    .camp[hidden] { display: none; } .camp.night { border-top-color: var(--patina); }
    .camp .ln { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; color: var(--muted); font-size: .9rem; font-weight: 600; }
    .camp .ln .a { color: var(--copper); } .camp.night .ln .a { color: var(--patina); }
    .camp h2 { font: 700 1.5rem/1.1 var(--display); margin: 6px 0 0; } .camp .lead2 { margin: 6px 0 0; }
    .camp dl { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 6px 14px; margin: 12px 0 0; padding: 12px 0 0; border-top: 1px solid var(--line); font-size: .95rem; }
    .camp dt { color: var(--muted); } .camp dd { margin: 0; } .camp dd a, .camp .src a { color: var(--patina); text-underline-offset: 3px; }
    @media (max-width: 520px) { .camp dl { grid-template-columns: 1fr; gap: 0; } .camp dd { margin-bottom: 8px; } }
    .camp .warn { margin: 10px 0 0; padding: 10px 12px; background: #F6E9E0; border-radius: 6px; font-size: .92rem; }
    .camp .src { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 10px 0 0; font-size: .9rem; font-weight: 600; }
    .sels.s4 { grid-template-columns: repeat(4, minmax(0, 1fr)); } @media (max-width: 640px) { .sels.s4 { grid-template-columns: 1fr 1fr; } }` });
  // Дни сезона: 20 декабря — 8 января.
  const DAYS = [...Array(12).keys()].map((k) => 20 + k).concat([...Array(8).keys()].map((k) => 1 + k));
  const dayIso = (n) => (n >= 15 ? `2026-12-${String(n).padStart(2, '0')}` : `2027-01-${String(n).padStart(2, '0')}`);
  const dayLabel = (n) => `${WD[new Date(`${dayIso(n)}T12:00:00Z`).getUTCDay()]}, ${n} ${n >= 15 ? 'дек' : 'янв'}`;
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((x) => x.city === c).length]));
  const tel = (v) => esc(v).replace(/(\+357[\d ]*\d|\b(?:7|9)\d \d{6}\b|\b(?:7|9)\d{7}\b)/g, (n) => `<a href="tel:${n.startsWith('+') ? '' : '+357'}${n.replace(/\s/g, '')}">${n}</a>`)
    .replace(/(^|[\s·(])@([A-Za-z0-9_.]+[A-Za-z0-9_])/g, (_, p, h) => `${p}<a href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">@${h}</a>`)
    .replace(/([\w.+-]+@[\w-]+\.[\w.]+)/g, '<a href="mailto:$1">$1</a>');
  const dd = (f) => (f.links?.length ? f.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t.replace(/\s*↗$/, ''))} ↗</a>`).join(' · ') : f.k === 'Контакт' ? tel(f.v) : esc(f.v));
  const card = (c) => `
      <li class="camp${c.type === 'overnight' ? ' night' : ''}" data-city="${c.city}" data-type="${c.type}" data-min="${c.age_min ?? ''}" data-max="${c.age_max ?? ''}" data-lang="${esc(c.language ?? '')}" data-days=" ${c.days} ">
        <div class="ln"><span>${esc(CITY[c.city])} · ${esc(TYPE[c.type])}</span><span class="a">${esc(c.ages)}</span></div>
        <h2>${esc(c.name)}</h2>
        ${c.lead ? `<p class="lead2">${esc(c.lead)}</p>` : ''}
        <dl>${c.facts.map((f) => `<dt>${esc(f.k)}</dt><dd>${dd(f)}</dd>`).join('')}</dl>
        ${c.note ? `<p class="warn">${esc(c.note)}</p>` : ''}
        ${c.sources?.length ? `<p class="src">${c.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title.replace(/\s*↗$/, ''))} ↗</a>`).join('')}</p>` : ''}
      </li>`;
  const nDay = list.filter((c) => c.type === 'day').length, nNight = list.length - nDay;
  const url = `${SITE_URL}${CAMPS_PATH}`, s = shell('/cyprus/afisha/', false);
  const page = `${head({ title: 'Детские лагеря на Кипре на зимних каникулах 2026/27', description: `${list.length} ${plural(list.length, 'программа', 'программы', 'программ')} на Рождество и Новый год: ${nDay} дневных лагерей в Лимассоле, Никосии, Ларнаке и Пафосе и ${nNight} смен с проживанием в Троодосе. Даты, цены, возраст и контакты.`,
    url, image: `${SITE_URL}/cyprus/afisha/og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Детские лагеря на Кипре на зимних каникулах 2026/27', numberOfItems: list.length, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${url}#${c.slug}` })) }] })}
<div class="wrap">
  ${s.top}
  <main class="sch">
    <p class="crumb"><a href="/cyprus/afisha/">Афиша</a> · Детям</p>
    <h1>Детские лагеря на зимних каникулах</h1>
    <p class="lead">20 декабря – 8 января: ${nDay} дневных программ и ${nNight} смен с проживанием. Проверено 12 декабря 2026 года по сайтам организаторов, местным афишам и присланным анонсам. Наличие мест не проверялось: перед записью уточняйте у организатора.</p>
    <div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="sels s4">
      <label class="sel"><span>Формат</span><select id="f-type"><option value="">Любой</option><option value="day">Дневной</option><option value="overnight">С ночёвкой</option></select></label>
      <label class="sel"><span>Возраст ребёнка</span><select id="f-age"><option value="">Любой</option>${[...Array(17).keys()].map((k) => k + 1).map((a) => `<option value="${a}">${a} ${plural(a, 'год', 'года', 'лет')}</option>`).join('')}</select></label>
      <label class="sel"><span>Язык</span><select id="f-lang"><option value="">Любой</option>${LANGS.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>
      <label class="sel"><span>День</span><select id="f-day"><option value="">Любой</option>${DAYS.map((n) => `<option value="${n}">${dayLabel(n)}</option>`).join('')}</select></label>
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${plural(list.length, 'программа', 'программы', 'программ')}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>
    <ul class="camps" id="cl">${list.map((c) => card(c).replace('<li class="camp', `<li id="${c.slug}" class="camp`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких программ нет. Попробуйте убрать один из фильтров.</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">Перед записью</h2>
      <p><b>Даты и дни.</b> В фильтре «День» учитываются все дни программы, в том числе дни внутри смены с ночёвкой. Купить отдельный день можно не везде.</p>
      <p><b>Возраст, язык и питание.</b> Если организатор не указал возраст или язык, при выборе этого фильтра программа скрывается. Где данные в разных афишах расходятся, это отмечено в карточке.</p>
    </section>
  </main>
  ${s.foot}
</div>
<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#cl .camp'), found = document.getElementById('found'), reset = document.getElementById('f-reset'), empty = document.getElementById('empty'),
    sel = { type: document.getElementById('f-type'), age: document.getElementById('f-age'), lang: document.getElementById('f-lang'), day: document.getElementById('f-day') }, st = { city: '', type: '', age: '', lang: '', day: '' };
  function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'программа' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'программы' : 'программ'; }
  function ok(li) { var d = li.dataset;
    if (st.city && d.city !== st.city) return false;
    if (st.type && d.type !== st.type) return false;
    if (st.age && !(d.min !== '' && +d.min <= +st.age && +st.age <= (d.max !== '' ? +d.max : 99))) return false;
    if (st.lang && d.lang.indexOf(st.lang) < 0) return false;
    if (st.day && d.days.indexOf(' ' + st.day + ' ') < 0) return false;
    return true; }
  function apply(push) { var n = 0;
    items.forEach(function (li) { var v = ok(li); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    Object.keys(sel).forEach(function (k) { sel[k].value = st[k]; sel[k].classList.toggle('on', !!st[k]); });
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.type || st.age || st.lang || st.day);
    if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); } }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  Object.keys(sel).forEach(function (k) { sel[k].addEventListener('change', function () { st[k] = sel[k].value; apply(true); }); });
  reset.addEventListener('click', function () { Object.keys(st).forEach(function (k) { st[k] = ''; }); apply(true); });
  var q = new URLSearchParams(location.search); Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, CAMPS_PATH), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, CAMPS_PATH, 'index.html'), page);
  console.log(`site${CAMPS_PATH}: ${list.length} программ (дневных ${nDay}, с ночёвкой ${nNight})`);
  return { path: CAMPS_PATH, n: list.length, nDay, nNight, until: '2027-01-08' };
}
