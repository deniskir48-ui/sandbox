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
const CITIES_RU = [['limassol', 'Лимассол'], ['larnaca', 'Ларнака'], ['nicosia', 'Никосия'], ['paphos', 'Пафос'], ['troodos', 'Троодос']];
const CITY_RU = Object.fromEntries(CITIES_RU);
const TYPE_RU = { day: 'Дневной', overnight: 'С ночёвкой' };
const LANGS_RU = [['русск', 'Русский'], ['англ', 'Английский'], ['греч', 'Греческий']];
const WD_RU = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const pluralRu = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

// Английская версия (WEB-130): src/content/camps-en/<slug>.yaml — переведённые name, ages, language, lead, note и facts.
const DIR_EN = path.resolve('src/content/camps-en');
export function loadCamps(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const c = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    return lang === 'en' ? (fs.existsSync(fe) ? { ...c, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : null) : c;
  }).filter(Boolean)
    .filter((c) => c.status === 'published').sort((a, b) => a.order - b.order);
}

export function buildCamps({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), P = `${EN ? '/en' : ''}${CAMPS_PATH}`, AF = `${EN ? '/en' : ''}/cyprus/afisha/`;
  const CITY = EN ? { limassol: 'Limassol', larnaca: 'Larnaca', nicosia: 'Nicosia', paphos: 'Paphos', troodos: 'Troodos' } : CITY_RU;
  const CITIES = CITIES_RU.map(([c]) => [c, CITY[c]]);
  const TYPE = EN ? { day: 'Day camp', overnight: 'Overnight' } : TYPE_RU;
  const LANGS = EN ? [['Russian', 'Russian'], ['English', 'English'], ['Greek', 'Greek']] : LANGS_RU;
  const WD = EN ? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] : WD_RU;
  const plural = (n, a, b, c) => (EN ? (n === 1 ? a : b) : pluralRu(n, a, b, c));
  const list = loadCamps(lang);
  if (!list.length) return null;
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + `
    .slist .going { color: var(--copper); font-weight: 600; } .slist .going[hidden], .chip[hidden] { display: none; }
    .slist .kind { color: var(--muted); font-size: .88rem; font-weight: 600; white-space: nowrap; } .slist .pr { font-weight: 700; } .pr { font-weight: 700; margin: 8px 0 0; } .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .camps { list-style: none; padding: 0; margin: 12px 0 0; display: grid; gap: 12px; }
    .camp { background: var(--card); border: 1px solid var(--line); border-top: 3px solid var(--copper); border-radius: 6px; padding: 16px 18px; }
    .camp[hidden] { display: none; } .camp.night { border-top-color: var(--patina); }
    .camp .ln { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; color: var(--muted); font-size: .9rem; font-weight: 600; }
    .camp .ln .a { color: var(--copper); } .camp.night .ln .a { color: var(--patina); }
    .camp h2 { font: 700 1.5rem/1.1 var(--display); margin: 6px 0 0; } .camp .pr { margin: 6px 0 0; font-weight: 700; font-variant-numeric: tabular-nums; } .camp .lead2 { margin: 6px 0 0; }
    .camp dl { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 6px 14px; margin: 12px 0 0; padding: 12px 0 0; border-top: 1px solid var(--line); font-size: .95rem; }
    .camp dt { color: var(--muted); } .camp dd { margin: 0; } .camp dd a, .camp .src a { color: var(--patina); text-underline-offset: 3px; }
    @media (max-width: 520px) { .camp dl { grid-template-columns: 1fr; gap: 0; } .camp dd { margin-bottom: 8px; } }
    .camp .warn { margin: 10px 0 0; padding: 10px 12px; background: #F6E9E0; border-radius: 6px; font-size: .92rem; }
    .camp .src { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 10px 0 0; font-size: .9rem; font-weight: 600; }
    .sels.s4 { grid-template-columns: repeat(5, minmax(0, 1fr)); } @media (max-width: 640px) { .sels.s4 { grid-template-columns: 1fr 1fr; } .sels.s4 > :last-child { grid-column: 1 / -1; } }` });
  // Дни сезона: 20 декабря — 8 января.
  const DAYS = [...Array(12).keys()].map((k) => 20 + k).concat([...Array(8).keys()].map((k) => 1 + k));
  const dayIso = (n) => (n >= 15 ? `2026-12-${String(n).padStart(2, '0')}` : `2027-01-${String(n).padStart(2, '0')}`);
  const dayLabel = (n) => `${WD[new Date(`${dayIso(n)}T12:00:00Z`).getUTCDay()]}, ${n} ${n >= 15 ? t('дек', 'Dec') : t('янв', 'Jan')}`;
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((x) => x.city === c).length]));
  const tel = (v) => esc(v).replace(/(\+357[\d ]*\d|\b(?:7|9)\d \d{6}\b|\b(?:7|9)\d{7}\b)/g, (n) => `<a href="tel:${n.startsWith('+') ? '' : '+357'}${n.replace(/\s/g, '')}">${n}</a>`)
    .replace(/(^|[\s·(])@([A-Za-z0-9_.]+[A-Za-z0-9_])/g, (_, p, h) => `${p}<a href="https://www.instagram.com/${h}/" target="_blank" rel="noopener">@${h}</a>`)
    .replace(/([\w.+-]+@[\w-]+\.[\w.]+)/g, '<a href="mailto:$1">$1</a>');
  const dd = (f) => (f.links?.length ? f.links.map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t.replace(/\s*↗$/, ''))} ↗</a>`).join(' · ') : f.k === 'Контакт' || f.k === 'Contact' ? tel(f.v) : esc(f.v));
  // Короткая цена в карточке (просьба владельца 12.12): первое предложение из «Цена»; если в нём нет, за что цена, — и второе.
  const priceShort = (c) => { const v = (c.facts.find((f) => f.k === 'Цена' || f.k === 'Price') ?? {}).v; if (!v) return '';
    const parts = v.split(/\.\s+(?=[A-ZА-ЯЁ€])/); let out = parts[0].replace(/\.$/, '');
    if (!/(^|[\s(])(за|по|до|per|for|a day|a week|each)(?=[\s,.)]|$)|\//i.test(out) && parts[1]) out += `. ${parts[1].replace(/\.$/, '')}`;
    return out; };
  // Как во всём Гиде: в списке короткая плитка, у каждого лагеря своя страница (решение владельца 12.12).
  const datesOf = (c) => (c.facts.find((f) => f.k === 'Даты' || f.k === 'Dates') ?? {}).v ?? '';
  const tile = (c) => `
      <li data-city="${c.city}" data-type="${c.type}" data-min="${c.age_min ?? ''}" data-max="${c.age_max ?? ''}" data-lang="${esc(c.language ?? '')}" data-food="${c.food ? 1 : ''}" data-days=" ${c.days} " data-start="${firstDay(c)}" data-last="${lastDay(c)}"><a href="${P}${c.slug}/">
        <span class="top"><b>${esc(c.name)}</b><span class="kind">${esc(TYPE[c.type])}</span></span>
        <span class="where">${esc([CITY[c.city], c.ages].join(' · '))}</span>
        <span class="where">${esc(datesOf(c))}</span>
        ${c.type === 'overnight' ? `<span class="where going" hidden>${t('Смена уже идёт', 'Already under way')}</span>` : ''}
        ${priceShort(c) ? `<span class="lng pr">${esc(priceShort(c))}</span>` : ''}
      </a></li>`;
  const vd = (c) => { const n = +String(c.verified_at instanceof Date ? c.verified_at.toISOString() : c.verified_at).slice(8, 10); return [`${n} декабря 2026 года`, `${n} December 2026`]; };
  // Последний день программы: после него карточка в списке скрывается (DEC-W139).
  const lastDay = (c) => String(c.days).trim().split(/\s+/).map((x) => dayIso(+x)).sort().pop(), firstDay = (c) => String(c.days).trim().split(/\s+/).map((x) => dayIso(+x)).sort()[0];
  const detail = (c) => {
    const others = list.filter((x) => x.city === c.city && x.slug !== c.slug);
    return `
    <p class="crumb"><a href="${AF}">${t('Афиша', 'What’s on')}</a> · <a href="${P}">${t('Детские лагеря', 'Kids’ camps')}</a> · <a href="${P}?city=${c.city}">${esc(CITY[c.city])}</a></p>
    <h1>${esc(c.name)}</h1>
    <p class="kicker">${esc(TYPE[c.type])} · ${esc(c.ages)}</p>
    ${priceShort(c) ? `<p class="pr">${esc(priceShort(c))}</p>` : ''}
    ${c.lead ? `<p class="ftext">${esc(c.lead)}</p>` : ''}
    <dl class="facts">${c.facts.map((f) => `<dt>${esc(f.k)}</dt><dd>${dd(f)}</dd>`).join('')}</dl>
    ${c.note ? `<p class="note">${esc(c.note)}</p>` : ''}
    ${c.sources?.length ? `<h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src">${c.sources.map((x) => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title.replace(/\s*↗$/, ''))} ↗</a></li>`).join('')}</ul>` : ''}
    <p class="meta">${t(`Проверено ${vd(c)[0]} по сайтам организаторов и афишам. Наличие мест не проверялось: перед записью уточняйте у организатора.`, `Checked on ${vd(c)[1]} against organisers’ websites and listings. Availability was not checked: confirm with the organiser before booking.`)}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие лагеря', 'Other camps')}"><h2>${t('Ещё лагеря', 'More camps')}: ${esc(CITY[c.city])}</h2><ul>${others.map((x) => `<li><a href="${P}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };
  const nDay = list.filter((c) => c.type === 'day').length, nNight = list.length - nDay;
  const url = `${SITE_URL}${P}`, s = shell(AF, false);
  const page = `${head({ title: t('Детские лагеря на Кипре на зимних каникулах 2026/27', 'Kids’ winter camps in Cyprus 2026/27'), description: EN ? `${list.length} programmes over Christmas and New Year: ${nDay} day camps in Limassol, Nicosia, Larnaca and Paphos and ${nNight} overnight camps in Troodos. Dates, prices, ages and contacts.` : `${list.length} ${plural(list.length, 'программа', 'программы', 'программ')} на Рождество и Новый год: ${nDay} дневных лагерей в Лимассоле, Никосии, Ларнаке и Пафосе и ${nNight} смен с проживанием в Троодосе. Даты, цены, возраст и контакты.`,
    url, image: `${SITE_URL}/cyprus/kids-camps/og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Детские лагеря на Кипре на зимних каникулах 2026/27', 'Kids’ winter camps in Cyprus 2026/27'), numberOfItems: list.length, itemListElement: list.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, url: `${url}${c.slug}/` })) }] })}
<div class="wrap">
  ${s.top}
  <main class="sch">
    <p class="crumb"><a href="${AF}">${t('Афиша', 'What’s on')}</a> · ${t('Детям', 'For kids')}</p>
    <h1>${t('Детские лагеря на зимних каникулах', 'Kids’ camps over the winter holidays')}</h1>
    <p class="lead">${EN ? `20 December – 8 January: ${nDay} day programmes and ${nNight} overnight camps. Almost all were rechecked on 23 December 2026; each camp’s page shows its own check date. Finished programmes are hidden. Availability was not checked: confirm with the organiser before booking.` : `20 декабря – 8 января: ${nDay} дневных программ и ${nNight} смен с проживанием. Почти все перепроверены 23 декабря 2026 года, дата проверки есть на странице каждого лагеря. Закончившиеся программы скрыты. Наличие мест не проверялось: перед записью уточняйте у организатора.`}</p>
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="sels s4">
      <label class="sel"><span>${t('Формат', 'Format')}</span><select id="f-type"><option value="">${t('Любой', 'Any')}</option><option value="day">${TYPE.day}</option><option value="overnight">${TYPE.overnight}</option></select></label>
      <label class="sel"><span>${t('Возраст ребёнка', 'Child’s age')}</span><select id="f-age"><option value="">${t('Любой', 'Any')}</option>${[...Array(17).keys()].map((k) => k + 1).map((a) => `<option value="${a}">${a} ${plural(a, t('год', 'year'), t('года', 'years'), 'лет')}</option>`).join('')}</select></label>
      <label class="sel"><span>${t('Язык', 'Language')}</span><select id="f-lang"><option value="">${t('Любой', 'Any')}</option>${LANGS.map(([v, x]) => `<option value="${v}">${x}</option>`).join('')}</select></label>
      <label class="sel"><span>${t('Питание', 'Meals')}</span><select id="f-food"><option value="">${t('Любое', 'Any')}</option><option value="1">${t('Включено', 'Included')}</option></select></label>
      <label class="sel"><span>${t('День', 'Day')}</span><select id="f-day"><option value="">${t('Любой', 'Any')}</option>${DAYS.map((n) => `<option value="${n}">${dayLabel(n)}</option>`).join('')}</select></label>
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${plural(list.length, t('программа', 'programme'), t('программы', 'programmes'), 'программ')}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>
    <ul class="slist" id="cl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких программ нет. Попробуйте убрать один из фильтров.', 'No programmes match. Try removing one of the filters.')}</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">${t('Перед записью', 'Before booking')}</h2>
      <p>${t('<b>Даты и дни.</b> В фильтре «День» учитываются все дни программы, в том числе дни внутри смены с ночёвкой. Купить отдельный день можно не везде.', '<b>Dates and days.</b> The “Day” filter counts every day of a programme, including days within an overnight camp. Buying a single day is not possible everywhere.')}</p>
      <p>${t('<b>Возраст, язык и питание.</b> Если организатор не указал возраст или язык, при выборе этого фильтра программа скрывается. Где данные в разных афишах расходятся, это отмечено в карточке.', '<b>Age, language and meals.</b> If the organiser has not stated the age, language or meals, the programme is hidden when you use that filter. Where listings disagree, this is noted in the card.')}</p>
    </section>
  </main>
  ${s.foot}
</div>
<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = [].slice.call(document.querySelectorAll('#cl li')), found = document.getElementById('found'), reset = document.getElementById('f-reset'), empty = document.getElementById('empty'),
    sel = { type: document.getElementById('f-type'), age: document.getElementById('f-age'), lang: document.getElementById('f-lang'), day: document.getElementById('f-day'), food: document.getElementById('f-food') }, st = { city: '', type: '', age: '', lang: '', day: '', food: '' };
  ${EN ? "function w(n) { return n === 1 ? 'programme' : 'programmes'; }" : "function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'программа' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'программы' : 'программ'; }"}
  // Закончившиеся программы и прошедшие дни убираем, счётчики городов пересчитываем.
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
  if (today <= '2027-01-08') {
    items = items.filter(function (li) { var past = li.dataset.last < today; if (past) li.remove(); else if (li.dataset.start < today && li.querySelector('.going')) li.querySelector('.going').hidden = false; return !past; });
    chips.forEach(function (b) { var n = items.filter(function (li) { return !b.dataset.city || li.dataset.city === b.dataset.city; }).length; b.querySelector('small').textContent = n; if (!n) b.hidden = true; });
    [].slice.call(sel.day.options).forEach(function (o) { if (o.value && (+o.value >= 15 ? '2026-12-' + o.value : '2027-01-0' + o.value) < today) o.remove(); });
  }
  function ok(li) { var d = li.dataset;
    if (st.city && d.city !== st.city) return false;
    if (st.type && d.type !== st.type) return false;
    if (st.age && !(d.min !== '' && +d.min <= +st.age && +st.age <= (d.max !== '' ? +d.max : 99))) return false;
    if (st.lang && d.lang.indexOf(st.lang) < 0) return false;
    if (st.day && d.days.indexOf(' ' + st.day + ' ') < 0) return false;
    if (st.food && !d.food) return false;
    return true; }
  function apply(push) { var n = 0;
    items.forEach(function (li) { var v = ok(li); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    Object.keys(sel).forEach(function (k) { sel[k].value = st[k]; sel[k].classList.toggle('on', !!st[k]); });
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.type || st.age || st.lang || st.day || st.food);
    if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); } }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  Object.keys(sel).forEach(function (k) { sel[k].addEventListener('change', function () { st[k] = sel[k].value; apply(true); }); });
  reset.addEventListener('click', function () { Object.keys(st).forEach(function (k) { st[k] = ''; }); apply(true); });
  var q = new URLSearchParams(location.search); Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, P), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, P, 'index.html'), page);
  for (const c of list) {
    const u = `${url}${c.slug}/`, sp = shell(AF, false);
    const desc = `${c.name}: ${[TYPE[c.type].toLowerCase(), CITY[c.city], c.ages, datesOf(c)].filter(Boolean).join(', ')}. ${priceShort(c)}`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, P, c.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, P, c.slug, 'index.html'), `${head({ title: `${c.name}: ${t('детский лагерь', 'kids’ camp')}, ${CITY[c.city]}, ${t('зимние каникулы 2026/27', 'winter holidays 2026/27')}`, description: desc, url: u, image: `${SITE_URL}/cyprus/kids-camps/og.png`, type: 'website' })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(c)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`);
  }
  console.log(`site${P}: ${list.length} программ (дневных ${nDay}, с ночёвкой ${nNight})`);
  return { path: P, n: list.length, nDay, nNight, until: '2027-01-08' };
}
