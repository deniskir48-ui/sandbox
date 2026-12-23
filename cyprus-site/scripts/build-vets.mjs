/**
 * Гид → Другие сервисы → Ветклиники (DEC-W118): /cyprus/guide/vets/ — ветклиники Кипра: город, район, «Открыто сейчас»,
 * экстренные номера; /cyprus/guide/vets/<slug>/ — карточка. Английская версия — /en/cyprus/guide/vets/ (WEB-130):
 * переводы текстовых полей — src/content/vets-en/<slug>.yaml, «Открыто сейчас» считается по русским часам.
 * Источник — src/content/vets/*.yaml: списки владельца (сводки Gemini по Google Картам 13.12.2026), адрес, часы и услуги
 * сверены с сайтами клиник, где сайт открывается (site_checked: true). Рейтинг и сводка отзывов — по Google Картам.
 * Подробные карточки (DEC-W131): summary — кому подойдёт, night — как устроена помощь ночью, notes — «Полезно знать»; только с сайтов клиник,
 * дата сверки — site_checked_at. Из night собирается таблица «Куда звонить ночью» на странице раздела.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

const DIR = path.resolve('src/content/vets');
const DIR_EN = path.resolve('src/content/vets-en');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/vets/';
// [код, по-русски, город для адреса и карт, по-английски]
const CITIES = [['limassol', 'Лимассол', 'Limassol', 'Limassol'], ['nicosia', 'Никосия', 'Nicosia', 'Nicosia'], ['larnaca', 'Ларнака', 'Larnaca', 'Larnaca'],
  ['paphos', 'Пафос', 'Paphos', 'Paphos'], ['famagusta', 'Айя-Напа и Протарас', 'Paralimni', 'Ayia Napa & Protaras']];
// Районы внутри города (выпадающий список после выбора города): [код, по-русски, «ещё ветклиники …», город, по-английски, «more vet clinics …»]
const ZONES = [['center', 'Центр', 'в центре Лимассола и Меса Гитонии', 'limassol', 'City centre', 'in central Limassol and Mesa Geitonia'],
  ['east', 'Восток', 'на востоке Лимассола', 'limassol', 'East', 'in east Limassol'], ['west', 'Запад', 'на западе Лимассола', 'limassol', 'West', 'in west Limassol'],
  ['mobile', 'Выездной врач', 'с выездом на дом в Лимассоле', 'limassol', 'Mobile vet', 'with home visits in Limassol'],
  ['paphos', 'Пафос и пригороды', 'в Пафосе и пригородах', 'paphos', 'Paphos and suburbs', 'in Paphos and suburbs'],
  ['north', 'Пейя, Эмба, Полис', 'на севере округа Пафоса', 'paphos', 'Peyia, Empa, Polis', 'in the north of Paphos district'],
  ['mobile_paphos', 'Выездной врач', 'с выездом на дом в округе Пафоса', 'paphos', 'Mobile vet', 'with home visits in Paphos district'],
  ['n_center', 'Центр', 'в центре Никосии', 'nicosia', 'City centre', 'in central Nicosia'], ['n_strovolos', 'Строволос', 'в Строволосе', 'nicosia', 'Strovolos', 'in Strovolos'],
  ['n_lakatamia', 'Лакатамия', 'в Лакатамии', 'nicosia', 'Lakatamia', 'in Lakatamia'], ['n_engomi', 'Энгоми', 'в Энгоми и Македонитиссе', 'nicosia', 'Engomi', 'in Engomi and Makedonitissa'],
  ['n_east', 'Агландзия, Каймакли, Агиос Дометиос', 'в Агландзии, Каймакли и Агиос Дометиосе', 'nicosia', 'Aglantzia, Kaimakli, Agios Dometios', 'in Aglantzia, Kaimakli and Agios Dometios'],
  ['n_suburbs', 'Цери, Дали, Лация, Палеометохо', 'в южных и западных пригородах Никосии', 'nicosia', 'Tseri, Dali, Latsia, Palaiometocho', 'in the southern and western suburbs of Nicosia'],
  ['f_paralimni', 'Паралимни и Протарас', 'в Паралимни и Протарасе', 'famagusta', 'Paralimni and Protaras', 'in Paralimni and Protaras'],
  ['f_napa', 'Сотира и Айя-Напа', 'рядом с Айя-Напой', 'famagusta', 'Sotira and Ayia Napa', 'near Ayia Napa'],
  ['f_villages', 'Дериния и Френарос', 'в Деринии и Френаросе', 'famagusta', 'Deryneia and Frenaros', 'in Deryneia and Frenaros'],
  ['l_city', 'Ларнака', 'в Ларнаке', 'larnaca', 'Larnaca town', 'in Larnaca'], ['l_suburbs', 'Арадиппу, Ливадия, Ороклини', 'в пригородах Ларнаки', 'larnaca', 'Aradippou, Livadia, Oroklini', 'in the suburbs of Larnaca'],
  ['l_south', 'Кити и Менеу', 'в Кити и Менеу', 'larnaca', 'Kiti and Meneou', 'in Kiti and Meneou'], ['l_rural', 'Скарину и Кофину', 'в Скарину и Кофину', 'larnaca', 'Skarinou and Kofinou', 'in Skarinou and Kofinou']];
const FLAGS = [['h24', 'Экстренно 24/7', 'Emergency 24/7'], ['cats', 'Только кошки', 'Cats only'], ['sunday', 'Открыто в воскресенье', 'Open on Sundays'], ['home', 'Выезд на дом', 'Home visits'],
  ['russian', 'Говорят по-русски', 'Russian spoken'], ['exotic', 'Кролики и экзотика', 'Rabbits and exotics']];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

const D = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Часы из текста «Пн–Пт 09:00–13:00, 16:00–19:00; Сб …; Вс выходной» → {день недели (0 = Вс): [[с, до], …]} для «Открыто сейчас».
function parseHours(t) {
  const out = {}; if (!t) return null;
  t = t.replace(/Ежедневно/g, 'Пн–Вс');
  const day = '(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс)', grp = `${day}(?:\\s*[–-]\\s*${day})?`, re = new RegExp(`(${grp}(?:\\s*,\\s*${grp})*)\\s+([^;]*?)(?=(?:[,;]\\s*${grp}(?:\\s*,\\s*${grp})*\\s+)|;|$)`, 'g');
  let m;
  while ((m = re.exec(t))) {
    const days = new Set();
    for (const g of m[1].split(/\s*,\s*/)) { const [a, b] = g.split(/\s*[–-]\s*/); const ia = D.indexOf(a), ib = b ? D.indexOf(b) : ia; for (let i = ia; ; i = (i + 1) % 7) { days.add(i); if (i === ib) break; } }
    const times = [...m[2].matchAll(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g)].map((x) => [x[1], x[2]]);
    for (const d of days) out[d] = /выходной/.test(m[2]) ? [] : times;
  }
  return Object.keys(out).length ? out : null;
}

export function loadVets(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  const score = (v) => (v.google?.rating ?? 0) * Math.log10(10 + (v.google?.reviews ?? 0));
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const v = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    v.hoursRu = v.hours; // «Открыто сейчас» считается по русским часам и в английской версии
    return lang === 'en' && fs.existsSync(fe) ? { ...v, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : v;
  })
    .filter((v) => v.status === 'published')
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || ZONES.findIndex(([z]) => z === a.zone) - ZONES.findIndex(([z]) => z === b.zone) || score(b) - score(a));
}

export function buildVets({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`;
  const list = loadVets(lang);
  if (!list.length) return {};
  const CITY = Object.fromEntries(CITIES.map(([c, ru, , en]) => [c, EN ? en : ru]));
  const zoneName = (z) => { const x = ZONES.find(([k]) => k === z); return EN ? x[4] : x[1]; };
  const zonePhrase = (z) => { const x = ZONES.find(([k]) => k === z); return EN ? x[5] : x[2]; };
  const flagName = (f) => { const x = FLAGS.find(([k]) => k === f); return EN ? x[2] : x[1]; };
  const word = (n) => (EN ? (n === 1 ? 'clinic' : 'clinics') : plural(n, 'клиника', 'клиники', 'клиник'));
  const dateL = (d) => { const x = new Date(d); return EN ? `${x.getUTCDate()} ${MON_EN[x.getUTCMonth()]} ${x.getUTCFullYear()}` : `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .sec[id] { scroll-margin-top: 80px; } .ptab td:first-child { width: 42%; } .ptab td a { font-weight: 600; } .ptab .ph { display: block; margin-top: 2px; white-space: nowrap; } .ptab .ct th { padding-top: 18px; color: var(--ink, inherit); font-size: 1rem; font-weight: 700; }
    .slist .rt { color: var(--text); font-size: .9rem; font-weight: 700; white-space: nowrap; } .slist .rt small { color: var(--muted); font-weight: 500; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.h24 { color: #fff; background: #B3261E; }
    .oh { color: #1B6E3A; font-weight: 700; } .oh:not(:empty)::before { content: ' · '; color: var(--muted); font-weight: 400; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .vrow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .vrow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .vrow .chip { flex: none; } .vrow .chip { min-height: 40px; }
    .sos { margin: 12px 0 0; padding: 10px 14px; border: 1px solid #E9B8B4; background: #FCF1F0; border-radius: 12px; }
    .sos summary { cursor: pointer; font-weight: 700; color: #B3261E; } .sos[open] summary { margin-bottom: 4px; }
    .sos b { display: block; font: 700 1.15rem/1.15 var(--display); } .sos ul { list-style: none; padding: 0; margin: 8px 0 0; } .sos li { margin: 4px 0; }
    .chips .chip[hidden], .sos li[hidden] { display: none; }
    .sos li.sc { margin: 10px 0 2px; font-weight: 700; color: var(--muted); font-size: .82rem; text-transform: uppercase; letter-spacing: .04em; }
    .sos a { color: #B3261E; font-weight: 700; white-space: nowrap; text-underline-offset: 3px; }
    .stars { margin: 6px 0 0; font-size: 1.05rem; } .stars b { font-size: 1.25rem; } .stars small { color: var(--muted); }
    .revs { margin: 14px 0 0; padding: 14px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
    .faq { margin: 30px 0 0; } .faq h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 10px; }
    .faq details { border-top: 1px solid var(--line); padding: 12px 0; } .faq details:last-of-type { border-bottom: 1px solid var(--line); }
    .faq summary { cursor: pointer; font-weight: 700; } .faq details p { margin: 8px 0 0; } .faq details a { color: var(--patina); text-underline-offset: 3px; }
    .faq .meta { margin-top: 10px; }
    .revs h2 { font: 700 1.15rem/1.1 var(--display); margin: 0 0 6px; } .revs p { margin: 0; } .revs small { display: block; margin-top: 8px; color: var(--muted); font-size: .82rem; }` });
  const { section, metaDesc } = sectionKit(esc);
  const counts = Object.fromEntries(ZONES.map(([z]) => [z, list.filter((v) => v.zone === z).length]));
  const ccounts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((v) => v.city === c).length]));
  const mobile = (v) => v.zone.startsWith('mobile');
  const th = (x) => x.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '');
  const tel = (p) => p.split(/,\s*(?![^(]*\))/).map((x) => { const [, n, c] = x.match(/^(.*?)(\s*\(.*\))?$/); return `<a href="tel:${th(x)}">${esc(n)}</a>${esc(c || '')}`; }).join(', ');
  const link = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…'))}</a>`;
  const mail = (m) => `<a href="mailto:${esc(m)}">${esc(m)}</a>`;
  // Карточка места в Google Картах по place_id, если он есть; иначе поиск по названию и адресу.
  const mapUrl = (v) => `https://www.google.com/maps/search/?api=1${v.google?.place_id ? `&query_place_id=${v.google.place_id}` : ''}&query=${encodeURIComponent(`${v.name.replace(/\s*\(.*\)$/, '')}, ${mobile(v) ? CITIES.find(([c]) => c === v.city)[2] : v.address}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');
  const g = (v) => (v.google && !v.google.hidden ? v.google : null);
  const stars = (v) => (g(v) ? `★ ${g(v).rating.toFixed(1)} <small>· ${g(v).reviews}</small>` : '');
  const flags = (v) => (v.flags || []).filter((f) => FLAGS.some(([k]) => k === f));
  const badges = (v) => (flags(v).length ? `<span class="flg">${flags(v).map((f) => `<span class="${f}">${esc(flagName(f))}</span>`).join('')}</span>` : '');
  const where = (v) => `${v.district}${v.district.includes(CITY[v.city]) ? '' : `, ${CITY[v.city]}`}`;

  const tile = (v) => `
      <li data-city="${v.city}" data-zone="${v.zone}" data-h="${esc(JSON.stringify(parseHours(v.hoursRu) || {}))}"><a href="${IDX}${v.slug}/">
        <span class="top"><b>${esc(v.name)}</b><span class="rt">${stars(v)}</span></span>
        <span class="where">${esc(v.district)}<span class="oh"></span></span>${badges(v)}
      </a></li>`;

  const sosList = list.filter((v, i, a) => v.emergency_phone && a.findIndex((x) => x.emergency_phone && th(x.emergency_phone) === th(v.emergency_phone)) === i);
  const revs = (v, gg) => `${gg && v.reviews_summary ? `<section class="revs"><h2>${t('Что пишут в отзывах', 'What reviews say')}</h2><p>${esc(v.reviews_summary)}</p><small>${t(`Сводка отзывов в Google Картах на ${dateL(v.verified_at)}. Мнения посетителей, а не оценка City Compas.`, `Summary of Google Maps reviews as of ${dateL(v.verified_at)}. Visitors’ opinions, not a City Compas rating.`)}</small></section>` : ''}`;
  const detail = (v) => {
    const others = list.filter((x) => x.zone === v.zone && x.slug !== v.slug);
    const gg = g(v);
    return `
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · <a href="${IDX}">${t('Ветклиники', 'Vet clinics')}</a> · <a href="${IDX}?city=${v.city}">${esc(CITY[v.city])}</a></p>
    <h1>${esc(v.name)}</h1>
    <p class="kicker">${t('Ветклиника', 'Vet clinic')} · ${esc(where(v))}</p>
    ${gg ? `<p class="stars"><b>★ ${gg.rating.toFixed(1)}</b> ${t('из 5', 'out of 5')} <small>· ${gg.reviews} ${EN ? (gg.reviews === 1 ? 'review' : 'reviews') : plural(gg.reviews, 'отзыв', 'отзыва', 'отзывов')} ${t('в Google', 'on Google')}</small></p>` : ''}
    ${badges(v)}
    ${v.summary ? `<p class="lead">${esc(v.summary)}</p>` : revs(v, gg)}
    <dl class="facts">
      <dt>${t('Где', 'Where')}</dt><dd>${esc(v.district)}${v.address ? `<br>${esc(v.address)}` : ''}</dd>
      ${row(t('Телефон', 'Phone'), v.phone, tel)}${row(t('Экстренная линия', 'Emergency line'), v.emergency_phone, tel)}${row(t('Часы', 'Hours'), v.hours)}${row(t('Языки', 'Languages'), v.languages)}
      ${row(t('Услуги', 'Services'), v.services)}${row('Email', v.email, mail)}${row(t('Сайт', 'Website'), v.website, link)}${row(t('Соцсети', 'Social media'), v.social, link)}
    </dl>
    <div class="acts">${v.phone ? `<a class="btn" href="tel:${th(v.phone.split(',')[0])}">${t('Позвонить', 'Call')}</a>` : ''}${!mobile(v) ? `<a class="btn" href="${mapUrl(v)}" target="_blank" rel="noopener">${t('Открыть на карте', 'Open in Maps')} ↗</a>` : ''}</div>
    ${v.night ? section({ title: t('Ночью и в выходные', 'At night and at weekends'), text: v.night }) : ''}${v.notes?.length ? section({ title: t('Полезно знать', 'Good to know'), list: v.notes }) : ''}
    ${v.summary ? revs(v, gg) : ''}
    ${v.sources?.length ? `<h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src">${v.sources.map((u) => `<li>${link(u)}</li>`).join('')}<li>${t('Google Карты', 'Google Maps')}</li></ul>` : ''}
    <p class="meta">${t(`${v.site_checked_at ? `Сайт клиники сверен ${dateL(v.site_checked_at)}, данные Google – ${dateL(v.verified_at)}` : `Проверено ${dateL(v.verified_at)}`}. Часы меняются, особенно в праздники: перед визитом позвоните.`, `${v.site_checked_at ? `Clinic website checked ${dateL(v.site_checked_at)}, Google data ${dateL(v.verified_at)}` : `Checked ${dateL(v.verified_at)}`}. Hours change, especially on holidays: call before you go.`)}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие клиники', 'Other clinics')}"><h2>${t('Ещё ветклиники', 'More vet clinics')} ${esc(zonePhrase(v.zone))}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  // «Коротко о ветклиниках Кипра» (WEB-134, 17.12; не «частые вопросы» — вопросы составлены по данным, а не по статистике запросов): ответы собираются из данных клиник при каждой сборке; на странице — раскрывающиеся вопросы, в коде — FAQPage.
  const byCity = (vs) => CITIES.filter(([c]) => vs.some((v) => v.city === c)).map(([c]) => [CITY[c], vs.filter((v) => v.city === c)]);
  const names = (vs, html) => vs.map((v) => (html ? `<a href="${IDX}${v.slug}/">${esc(v.name)}</a>` : v.name)).join(', ');
  const cityLines = (vs, html) => byCity(vs).map(([c, xs]) => (html ? `<b>${esc(c)}:</b> ${names(xs, true)}` : `${c}: ${names(xs, false)}`)).join(html ? '<br>' : '; ');
  const withFlag = (f) => list.filter((v) => flags(v).includes(f));
  const noH24 = CITIES.filter(([c]) => ccounts[c] && !withFlag('h24').some((v) => v.city === c)).map(([c]) => CITY[c]);
  const FAQ = [
    { q: t('Где получить ветпомощь ночью или в выходной?', 'Where can I get vet help at night or on a day off?'), vs: withFlag('h24'),
      pre: (n) => t(`Круглосуточная экстренная помощь есть в ${n} ${plural(n, 'клинике', 'клиниках', 'клиниках')}:`, `${n} clinics offer 24/7 emergency care:`),
      post: noH24.length ? t(`Где таких клиник в списке нет (${noH24.join(', ')}), смотрите экстренные номера в блоке «Срочно?» вверху страницы или езжайте в соседний город.`, `In ${noH24.join(', ')} there are no such clinics in the list: see the emergency numbers in the “Emergency?” block at the top or go to a nearby town.`) : '' },
    { q: t('Какие ветклиники открыты в воскресенье?', 'Which vet clinics are open on Sundays?'), vs: withFlag('sunday'),
      pre: (n) => t(`По воскресеньям принимают ${n} ${plural(n, 'клиника', 'клиники', 'клиник')}:`, `${n} clinics see patients on Sundays:`),
      post: t('Клиники с круглосуточной экстренной помощью тоже принимают в выходные.', 'Clinics with 24/7 emergency care also see patients at weekends.') },
    { q: t('В каких ветклиниках говорят по-русски?', 'Which vet clinics speak Russian?'), vs: withFlag('russian'),
      pre: (n) => t(`По-русски говорят в ${n} ${plural(n, 'клинике', 'клиниках', 'клиниках')}:`, `Russian is spoken at ${n} clinics:`), post: '' },
    { q: t('Кто лечит кроликов, птиц и экзотических животных?', 'Who treats rabbits, birds and exotic pets?'), vs: withFlag('exotic'),
      pre: (n) => t(`Кроликов и экзотических животных принимают ${n} ${plural(n, 'клиника', 'клиники', 'клиник')}:`, `${n} clinics treat rabbits and exotic pets:`), post: t('Перед визитом уточните, работают ли с вашим видом.', 'Check before you go that they treat your species.') },
    { q: t('Есть ли ветеринар с выездом на дом?', 'Is there a vet who makes home visits?'), vs: withFlag('home'),
      pre: () => t('На дом выезжают:', 'These vets make home visits:'), post: '' },
  ].filter((x) => x.vs.length);
  const faqNote = t(`По данным клиник и Google Карт на ${dateL(list[0].verified_at)}. Часы меняются, особенно в праздники: перед визитом позвоните.`, `Based on clinic websites and Google Maps as of ${dateL(list[0].verified_at)}. Hours change, especially on holidays: call before you go.`);
  const faqHtml = `<section class="faq" aria-labelledby="faq-h"><h2 id="faq-h">${t('Коротко о ветклиниках Кипра', 'Vet clinics in Cyprus: quick answers')}</h2>${FAQ.map((x) => `<details><summary>${esc(x.q)}</summary><p>${esc(x.pre(x.vs.length))}</p><p>${cityLines(x.vs, true)}</p>${x.post ? `<p>${esc(x.post)}</p>` : ''}</details>`).join('')}<p class="meta">${esc(faqNote)}</p></section>`;
  const faqLd = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: FAQ.map((x) => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: [x.pre(x.vs.length), cityLines(x.vs, false) + '.', x.post].filter(Boolean).join(' ') } })) };

  // Ночь, признаки срочности и выбор клиники: таблица — из поля night, остальное — с сайтов клиник, ссылки рядом.
  const nightVs = list.filter((v) => v.night), A = (slug, text) => { const v = list.find((x) => x.slug === slug); if (!v) throw new Error(`vets: нет клиники ${slug}`); return `[${text || v.name.replace(/\s*\(.*\)$/, '')}](${IDX}${slug}/)`; };
  const nightHtml = `<section class="sec" id="night"><h2 class="grp">${t('Куда звонить ночью', 'Who to call at night')}</h2><p>${t('«24/7» у клиник значит разное: где-то ночью есть персонал, где-то врач только отвечает по телефону. Сначала звоните, потом езжайте.', '“24/7” means different things: some clinics have staff on site at night, others only answer the phone. Call first, then drive.')}</p>
      <table class="ptab"><tbody>${byCity(nightVs).map(([c, vs]) => `<tr class="ct"><th colspan="2" scope="colgroup">${esc(c)}</th></tr>${vs.map((v) => { const p = (v.emergency_phone || v.phone).split(',')[0].replace(/\s*\(.*/, ''); return `<tr><td><a href="${IDX}${v.slug}/">${esc(v.name.replace(/\s*\(.*\)$/, ''))}</a><a class="ph" href="tel:${th(p)}">${esc(p)}</a></td><td>${esc(v.night)}</td></tr>`; }).join('')}`).join('')}</tbody></table></section>`;
  const V2P = EN ? 'https://vet.com.cy/en/blog/' : 'https://vet.com.cy/blog/';
  const guide = [
    { title: t('Когда звонить сразу', 'When to call straight away'), list: EN ? [
      'Your pet is struggling to breathe, has collapsed or is having a seizure.', 'Heavy bleeding, or it has been hit by a car.', 'A swollen, hard tummy.', 'A male cat strains but cannot pass urine.',
      'It may have eaten something poisonous. Do not make it vomit unless a vet tells you to, and bring the packaging.',
      `Late winter and spring: a dog with a swollen tongue and heavy drooling after a walk among pines. This may be [processionary caterpillars](${V2P}pine-processionary-caterpillars-dogs/), usually around from January to April.`,
      `Holidays: chocolate, raisins, onion, xylitol sweets and cooked bones [are dangerous for pets](${V2P}dangerous-christmas-foods-pets/), and lilies are toxic to cats.`] : [
      'Животное тяжело дышит, упало в обморок или у него судороги.', 'Сильное кровотечение или его сбила машина.', 'Живот вздулся и стал твёрдым.', 'Кот тужится, но не может помочиться.',
      'Мог съесть что-то ядовитое. Не вызывайте рвоту, пока врач не скажет, и возьмите с собой упаковку.',
      `Конец зимы и весна: после прогулки среди сосен у собаки распух язык и текут слюни. Возможно, это [гусеницы соснового шелкопряда](${V2P}pityokampi-skylos/): обычно они ползают с января по апрель.`,
      `Праздники: шоколад, изюм, лук, конфеты с ксилитом и варёные кости [опасны для животных](${V2P}epikindynes-trofes-xristougenna/), а лилии ядовиты для кошек.`],
      after: t(`По материалам клиник ${A('fettas')} и ${A('vet-to-pet')}.`, `Based on advice from ${A('fettas')} and ${A('vet-to-pet')}.`) },
    { title: t('Как выбрать', 'How to choose'), list: EN ? [
      `Complex diagnosis: ${A('v3ts')} has MRI and CT, ${A('cyvets')} and ${A('pelekanis')} have CT.`,
      `Eyes: ${A('healthy-paws')}, ${A('nicosia-vet-center')}. Recovery after surgery: ${A('healthy-pet')}, ${A('v3ts')}.`,
      `Birds and reptiles: ${A('dali-vet')}, ${A('fettas')}. Rabbits: also ${A('love4pets')}, ${A('city-vet-larnaca')}, ${A('ivet')}.`,
      `Leaving a pet while you travel: ${A('sh-pet-care')}, ${A('happy-valley')}; cats only at ${A('paw-care')}.`,
      `Found a stray or injured animal near Paphos: ${A('paphiakos')} treats it free of charge if you sign it over to the shelter.`,
      `Home visits: ${A('call-the-vet')} in Limassol, ${A('vethouse')} in Paphos district.`] : [
      `Сложная диагностика: в ${A('v3ts')} есть МРТ и КТ, в ${A('cyvets')} и ${A('pelekanis')} – КТ.`,
      `Глаза: ${A('healthy-paws')}, ${A('nicosia-vet-center')}. Восстановление после операций: ${A('healthy-pet')}, ${A('v3ts')}.`,
      `Птицы и рептилии: ${A('dali-vet')}, ${A('fettas')}. Кролики: ещё ${A('love4pets')}, ${A('city-vet-larnaca')}, ${A('ivet')}.`,
      `Оставить питомца на время поездки: ${A('sh-pet-care')}, ${A('happy-valley')}, только кошек – ${A('paw-care')}.`,
      `Нашли бездомное или раненое животное в районе Пафоса: ${A('paphiakos')} лечит бесплатно, если вы передаёте его приюту.`,
      `Врач на дом: ${A('call-the-vet')} в Лимассоле, ${A('vethouse')} в округе Пафоса.`] },
    { title: t('Цены и документы', 'Prices and paperwork'), list: EN ? [
      `On the clinic websites we checked there are no price lists. The one exception is the mobile vet ${A('call-the-vet')}: from €50 for a visit with a basic consultation, up to €100 depending on the drive.`,
      'Before you go, ask what the consultation costs, which tests are likely and whether the night rate is higher.',
      `Dogs and cats in Cyprus must be microchipped and registered by law, ${A('fettas')} reminds owners.`,
      `For a trip within the EU you need a chip, a rabies vaccination at least 21 days before travel and an EU passport. Order matters: [the chip comes before the vaccine](${V2P}travelling-from-cyprus-with-pet/).`] : [
      `На сайтах клиник, которые мы проверили, прайсов нет. Исключение – выездной врач ${A('call-the-vet')}: от €50 за приезд с базовым осмотром, до €100, если ехать далеко.`,
      'До приезда спросите, сколько стоит приём, какие анализы могут понадобиться и дороже ли ночью.',
      `Чип и регистрация обязательны по закону и для собак, и для кошек, напоминает ${A('fettas')}.`,
      `Для поездки по ЕС нужны чип, прививка от бешенства минимум за 21 день и паспорт ЕС. Порядок важен: [сначала чип, потом прививка](${V2P}taxidi-me-katoikidio-apo-kypro/).`] },
  ];
  const guideHtml = guide.map((x, i) => section(x).replace('<section class="sec">', `<section class="sec" id="${['urgent', 'choose', 'prices'][i]}">`)).join('');

  const L = EN ? { till: 'open until ', all: 'All areas', first: 'Choose a city first', one: 'clinic', many: 'clinics' } : { till: 'открыто до ', all: 'Все районы', first: 'Сначала выберите город', f: ['клиника', 'клиники', 'клиник'] };
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: t('Ветклиники Кипра: Лимассол, Никосия, Ларнака, Пафос, Айя-Напа — адреса, часы, экстренная помощь и отзывы', 'Vet clinics in Cyprus: Limassol, Nicosia, Larnaca, Paphos, Ayia Napa — addresses, hours, emergencies and reviews'),
    description: t(`${list.length} ${word(list.length)} Лимассола, Никосии, Ларнаки, Пафоса, Айя-Напы и Протараса по районам: круглосуточные и экстренные линии, выезд на дом, где говорят по-русски, часы работы и что пишут в отзывах Google.`,
      `${list.length} vet clinics in Limassol, Nicosia, Larnaca, Paphos, Ayia Napa and Protaras by area: emergency lines, home visits, opening hours, which are open now and what Google reviews say.`),
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Ветклиники Кипра', 'Vet clinics in Cyprus'), numberOfItems: list.length, itemListElement: list.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${idxUrl}${v.slug}/` })) },
      crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Ветклиники', 'Vet clinics'), idxUrl]]), faqLd] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Другие сервисы', 'Other services')}</p>
    <h1>${t('Ветклиники Кипра', 'Vet clinics in Cyprus')}</h1>
    <p class="lead">${t(`${list.length} ${word(list.length)} по районам: часы, экстренные линии, выезд на дом и что пишут владельцы животных в отзывах Google.`, `${list.length} clinics by area: opening hours, emergency lines, home visits and what pet owners say in Google reviews.`)}</p>
    <p class="jump"><a href="#night">${t('Куда звонить ночью', 'Who to call at night')}</a> · <a href="#urgent">${t('Когда звонить сразу', 'When to call straight away')}</a> · <a href="#choose">${t('Как выбрать', 'How to choose')}</a> · <a href="#prices">${t('Цены и документы', 'Prices and paperwork')}</a></p>
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => ccounts[c]).map(([c]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(CITY[c])} <small>${ccounts[c]}</small></button>`).join('')}
    </div>
    <div class="vrow">
      <label class="sel"><span>${t('Район', 'Area')}</span><select id="f-zone" disabled><option value="">${L.first}</option></select></label>
      <button class="chip" id="f-open" type="button" aria-pressed="false">${t('Открыто сейчас', 'Open now')} <small id="n-open"></small></button>
    </div>
    <script>var VZ = ${JSON.stringify(ZONES.filter(([z]) => counts[z]).map(([z, , , c]) => [z, zoneName(z), c, counts[z]]))}, VL = ${JSON.stringify(L)};</script>
    <details class="sos"><summary>${t('Срочно? Экстренные номера', 'Emergency? Out-of-hours numbers')}</summary><ul>${CITIES.filter(([c]) => sosList.some((v) => v.city === c)).map(([c]) => `<li class="sc" data-city="${c}">${esc(CITY[c])}</li>${sosList.filter((v) => v.city === c).map((v) => `<li data-city="${c}"><a href="tel:${th(v.emergency_phone)}">${esc(v.emergency_phone.replace(/\s*\(.*\)/, ''))}</a> · <a href="${IDX}${v.slug}/" style="color:inherit;font-weight:600;white-space:normal">${esc(v.name.replace(/\s*\(.*\)$/, ''))}</a>${/\(.*\)/.test(v.emergency_phone) ? ` <small style="color:var(--muted)">${esc(v.emergency_phone.match(/\((.*)\)/)[1])}</small>` : ''}</li>`).join('')}`).join('')}</ul></details>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких клиник в Гиде нет. Попробуйте убрать один из фильтров.', 'No clinics match. Try removing a filter.')}</p>
    <p class="empty" id="empty-open" hidden>${t('Сейчас здесь все клиники закрыты. Если срочно, звоните по экстренным номерам вверху страницы или посмотрите открытые клиники в соседнем городе.', 'All clinics here are closed right now. If it is urgent, call one of the emergency numbers above or look for an open clinic in a nearby town.')}</p>
    ${nightHtml}${guideHtml}
    ${faqHtml}
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">${t('Как читать список', 'How to read the list')}</h2>
      <p>${t(`<b>Рейтинг и отзывы</b> из Google Карт на ${dateL(list[0].verified_at)}: звёзды и число отзывов, под ними в карточке клиники сводка того, что чаще пишут владельцы. Это мнения посетителей, а не оценка City Compas.`, `<b>Ratings and reviews</b> come from Google Maps as of ${dateL(list[0].verified_at)}: stars and the number of reviews, and on each clinic’s page a summary of what owners mention most. These are visitors’ opinions, not a City Compas rating.`)}</p>
      <p>${t('<b>Перед визитом</b> лучше позвонить: многие клиники принимают только по записи.', '<b>Before you go</b>, call ahead: many clinics see patients by appointment only.')}</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var cc = document.querySelectorAll('.chips .chip[data-city]'), zs = document.getElementById('f-zone'), zcity = null, ob = document.getElementById('f-open'), no = document.getElementById('n-open'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), eo = document.getElementById('empty-open'), empty = document.getElementById('empty'), st = { city: '', zone: '', open: false };
  var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), P = {};
  p.forEach(function (x) { P[x.type] = x.value; });
  var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(P.weekday), hm = P.hour + ':' + P.minute;
  items.forEach(function (li) { var h = JSON.parse(li.dataset.h || '{}')[wd] || [], till = ''; h.forEach(function (r) { if (hm >= r[0] && hm < r[1]) till = r[1]; });
    li.dataset.open = till ? '1' : ''; if (till) li.querySelector('.oh').textContent = VL.till + till; });
  function w(n) { if (VL.one) return n === 1 ? VL.one : VL.many; var a = n % 10, b = n % 100; return VL.f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2]; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = (!st.city || li.dataset.city === st.city) && (!st.zone || li.dataset.zone === st.zone) && (!st.open || li.dataset.open === '1'); li.hidden = !v; if (v) n++; });
    cc.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    document.querySelectorAll('.sos li').forEach(function (li) { li.hidden = !!st.city && li.dataset.city !== st.city; });
    if (zcity !== st.city) { zcity = st.city; zs.innerHTML = st.city ? '<option value="">' + VL.all + '</option>' + VZ.filter(function (z) { return z[2] === st.city; }).map(function (z) { return '<option value="' + z[0] + '">' + z[1] + ' (' + z[3] + ')</option>'; }).join('') : '<option value="">' + VL.first + '</option>'; zs.disabled = !st.city; }
    zs.value = st.zone; zs.classList.toggle('on', !!st.zone);
    var no2 = 0; items.forEach(function (li) { if ((!st.city || li.dataset.city === st.city) && (!st.zone || li.dataset.zone === st.zone) && li.dataset.open === '1') no2++; }); no.textContent = no2;
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0 || st.open; eo.hidden = n > 0 || !st.open; reset.hidden = !(st.city || st.zone || st.open); ob.setAttribute('aria-pressed', String(st.open));
    if (push) { var q = new URLSearchParams(); if (st.city) q.set('city', st.city); if (st.zone) q.set('zone', st.zone); if (st.open) q.set('open', '1'); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  cc.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; st.zone = ''; apply(true); }); });
  zs.addEventListener('change', function () { st.zone = zs.value; apply(true); });
  ob.addEventListener('click', function () { st.open = !st.open; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.zone = ''; st.open = false; apply(true); });
  var q = new URLSearchParams(location.search); st.city = q.get('city') || ''; st.zone = q.get('zone') || ''; st.open = q.get('open') === '1'; apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const v of list) {
    const url = `${idxUrl}${v.slug}/`, sp = shell(HUB, false), gg = g(v);
    const ld = { '@context': 'https://schema.org', '@type': 'VeterinaryCare', name: v.name, url: v.website || url, ...(v.phone ? { telephone: v.phone.split(',')[0].trim() } : {}),
      address: { '@type': 'PostalAddress', streetAddress: mobile(v) ? undefined : v.address, addressLocality: CITIES.find(([c]) => c === v.city)[2], addressCountry: 'CY' } };
    const description = v.summary ? metaDesc(v.name, v.summary) : (EN
      ? `${v.name}, ${where(v)}: ${gg ? `★ ${gg.rating.toFixed(1)} (${gg.reviews} Google reviews), ` : ''}address, opening hours${v.emergency_phone ? ', emergency line' : ''} and what reviews say.`
      : `${v.name}, ${where(v)}: ${gg ? `★ ${gg.rating.toFixed(1)} (${gg.reviews} отзывов в Google), ` : ''}адрес, часы${v.emergency_phone ? ', экстренная линия' : ''} и что пишут в отзывах.`).slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, v.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, v.slug, 'index.html'), `${head({ title: `${v.name}: ${t('ветклиника', 'vet clinic')}, ${where(v)}`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Ветклиники', 'Vet clinics'), idxUrl], [v.name, url]])] })}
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
  console.log(`site${IDX}: ${list.length} ${word(list.length)} (${CITIES.map(([c]) => `${CITY[c]} ${ccounts[c]}`).join(', ')})`);
  return { vets: { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`,
    text: t('Ветклиники Лимассола, Никосии, Ларнаки, Пафоса и Протараса: часы, экстренные линии и отзывы', 'Vet clinics in Limassol, Nicosia, Larnaca, Paphos and Protaras: hours, emergency lines and reviews') } };
}
