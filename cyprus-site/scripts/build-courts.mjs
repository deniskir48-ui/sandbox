/**
 * Гид → Другие сервисы → Падел и теннис (DEC-W119): /cyprus/guide/courts/ — падел- и теннисные корты Кипра: город, вид спорта,
 * «Открыто сейчас», бронь в Playtomic; /cyprus/guide/courts/<slug>/ — карточка клуба. Источник — src/content/courts/*.yaml:
 * список владельца (Gemini по Google Картам и Playtomic, 14.12.2026) с карточками мест (place_id). Цены — только с указанным
 * источником: prices – [{ when, when_en, h1, h15, h2 }] за корт (число или [от, до]), цену с человека считает сборка. amenities, notes и
 * summary – подробности карточки (DEC-W129). Устроено как ветклиники (build-vets.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

const DIR = path.resolve('src/content/courts');
const DIR_EN = path.resolve('src/content/courts-en');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/courts/';
const CITIES = [['limassol', 'Лимассол', 'Limassol', 'Limassol'], ['nicosia', 'Никосия', 'Nicosia', 'Nicosia'], ['larnaca', 'Ларнака', 'Larnaca', 'Larnaca'],
  ['paphos', 'Пафос', 'Paphos', 'Paphos'], ['famagusta', 'Айя-Напа и Протарас', 'Paralimni', 'Ayia Napa & Protaras']];
const SPORTS = [['padel', 'Падел', 'Padel'], ['tennis', 'Теннис', 'Tennis']];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const RATED = '2026-12-14'; // дата рейтингов Google (список владельца)
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

const D = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
// Часы «Пн–Пт 08:00–13:00, 15:30–23:00; Сб, Вс …; Вс выходной» → {день (0 = Вс): [[с, до], …]}. «Круглосуточно» → весь день;
// закрытие после полуночи («07:00–01:00») считается до конца суток.
function parseHours(t) {
  if (!t) return null;
  if (/^Круглосуточно/.test(t)) return Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, [['00:00', '24:00']]]));
  const out = {}, day = '(?:Пн|Вт|Ср|Чт|Пт|Сб|Вс)', grp = `${day}(?:\\s*[–-]\\s*${day})?`, re = new RegExp(`(${grp}(?:\\s*,\\s*${grp})*)\\s+([^;]*?)(?=(?:[,;]\\s*${grp}(?:\\s*,\\s*${grp})*\\s+)|;|$)`, 'g');
  let m;
  while ((m = re.exec(t))) {
    const days = new Set();
    for (const g of m[1].split(/\s*,\s*/)) { const [a, b] = g.split(/\s*[–-]\s*/); const ia = D.indexOf(a), ib = b ? D.indexOf(b) : ia; for (let i = ia; ; i = (i + 1) % 7) { days.add(i); if (i === ib) break; } }
    const times = [...m[2].matchAll(/(\d{2}:\d{2})\s*[–-]\s*(\d{2}:\d{2})/g)].map((x) => [x[1], x[2] <= x[1] ? '24:00' : x[2]]);
    for (const d of days) out[d] = /выходной/.test(m[2]) ? [] : times;
  }
  return Object.keys(out).length ? out : null;
}

export function loadCourts(lang = 'ru') {
  if (!fs.existsSync(DIR)) return [];
  const score = (v) => (v.google?.rating ?? 0) * Math.log10(10 + (v.google?.reviews ?? 0));
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const v = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }, fe = path.join(DIR_EN, f);
    v.hoursRu = v.hours;
    return lang === 'en' && fs.existsSync(fe) ? { ...v, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : v;
  })
    .filter((v) => v.status === 'published')
    .sort((a, b) => CITIES.findIndex(([c]) => c === a.city) - CITIES.findIndex(([c]) => c === b.city) || score(b) - score(a));
}

export function buildCourts({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`;
  const list = loadCourts(lang);
  if (!list.length) return {};
  const CITY = Object.fromEntries(CITIES.map(([c, ru, , en]) => [c, EN ? en : ru]));
  const SPORT = Object.fromEntries(SPORTS.map(([s, ru, en]) => [s, EN ? en : ru]));
  const word = (n) => (EN ? (n === 1 ? 'club' : 'clubs') : plural(n, 'клуб', 'клуба', 'клубов'));
  const dateL = (d) => { const x = new Date(d); return EN ? `${x.getUTCDate()} ${MON_EN[x.getUTCMonth()]} ${x.getUTCFullYear()}` : `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
  const kind = (v) => (v.types.length > 1 ? t('Падел и теннис', 'Padel and tennis') : v.types[0] === 'padel' ? t('Падел-клуб', 'Padel club') : t('Теннисный клуб', 'Tennis club'));
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .slist .rt { color: var(--text); font-size: .9rem; font-weight: 700; white-space: nowrap; } .slist .rt small { color: var(--muted); font-weight: 500; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.padel { color: #fff; background: #2F7D4F; } .flg span.tennis { color: #13263B; background: #E9DFC8; }
    .oh { color: #1B6E3A; font-weight: 700; } .oh:not(:empty)::before { content: ' · '; color: var(--muted); font-weight: 400; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; }
    .vrow { display: flex; align-items: flex-end; gap: 10px; flex-wrap: wrap; margin-top: 10px; } .vrow .sel { flex: 1 1 0; min-width: 0; max-width: 320px; } .vrow .chip { flex: none; min-height: 40px; }
    .stars { margin: 6px 0 0; font-size: 1.05rem; } .stars b { font-size: 1.25rem; } .stars small { color: var(--muted); }
    .ptab .pr { white-space: nowrap; } #ceny { scroll-margin-top: 60px; } .ftext { margin: 14px 0 0; } .flg.amen { gap: 8px; } .flg.amen span { font-size: .88rem; padding: 5px 12px; } .acts { flex-wrap: wrap; }` });
  const { section, metaDesc } = sectionKit(esc);
  // Цены за корт: число или [от, до]. На человека – делим на четверых в паделе; полтора часа без своей цены считаем как 1,5 часа.
  const num = (x) => (EN ? x.toFixed(2).replace(/\.00$/, '') : x.toFixed(2).replace(/\.00$/, '').replace('.', ','));
  const eur = (v, k = 1) => { const a = [v].flat().map((x) => x * k), o = [...new Set(a.map(num))]; return `€${o.join('–')}`; };
  const isPadel = (v, p) => v.types.includes('padel') && !/Теннис|Пиклбол/.test(p.when);
  const per15 = (p) => (p.h15 ? eur(p.h15, 1 / 4) : eur([p.h1].flat().map((x) => Math.round((x * 1.5) / 4 * 2) / 2)));
  const low = (v) => (v.prices ? Math.min(...v.prices.map((p) => [p.h1].flat()[0])) : null);
  const top = (v) => (v.prices ? Math.max(...v.prices.map((p) => [p.h1].flat().at(-1))) : null);
  const when = (p) => (EN ? p.when_en : p.when);
  const AMEN = { rent: ['Прокат ракеток', 'Racket rental'], racketfree: ['Ракетки бесплатно', 'Free rackets'], changing: ['Раздевалка', 'Changing rooms'], showers: ['Душ', 'Showers'], lockers: ['Шкафчики', 'Lockers'],
    ac: ['Корты с охлаждением воздуха', 'Air-cooled courts'], gym: ['Тренажёрный зал', 'Gym'], sauna: ['Сауна', 'Sauna'], pool: ['Бассейн', 'Pool'], cafe: ['Кафе или бар', 'Café or bar'], restaurant: ['Ресторан', 'Restaurant'],
    kids: ['Детский уголок', 'Kids’ corner'], shop: ['Магазин ракеток', 'Racket shop'], video: ['Запись игры на камеру', 'Match recording'], parking: ['Бесплатная парковка', 'Free parking'] };
  const priceSec = (v) => {
    if (!v.prices) return '';
    const has = (k) => v.prices.some((p) => p[k]), pad = v.prices.some((p) => isPadel(v, p));
    const head = [t('Когда', 'When'), t('1 час, корт', '1 hour, court'), ...(has('h15') ? [t('1,5 часа, корт', '1.5 hours, court')] : []), ...(has('h2') ? [t('2 часа, корт', '2 hours, court')] : []), ...(pad ? [t('1,5 часа с человека', '1.5 hours, each')] : [])];
    if (!v.prices.every((p) => /час|врем|дн|Днём|Вечер|:/i.test(p.when))) head[0] = t('Корт', 'Court');
    const src = t(`Цена за корт, не за человека. Источник: ${v.price_source}, проверено ${dateL(v.verified_at)}.`, `The price is per court, not per person. Source: ${v.price_source}, checked ${dateL(v.verified_at)}.`);
    return section({ title: t('Сколько стоит', 'Prices'), table: { head, rows: v.prices.map((p) => [when(p), eur(p.h1), ...(has('h15') ? [p.h15 ? eur(p.h15) : '–'] : []), ...(has('h2') ? [p.h2 ? eur(p.h2) : '–'] : []), ...(pad ? [isPadel(v, p) ? per15(p) : '–'] : [])]) },
      after: pad ? `${t('С человека – если играете вчетвером.', 'Per person assumes four players.')} ${src}` : src });
  };
  const ccounts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((v) => v.city === c).length]));
  const th = (x) => x.replace(/\(.*?\)/g, '').replace(/[^\d+]/g, '');
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${th(x)}">${esc(x)}</a>`).join(', ');
  const link = (u, label) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(label || u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…'))}</a>`;
  const mapUrl = (v) => `https://www.google.com/maps/search/?api=1${v.google?.place_id ? `&query_place_id=${v.google.place_id}` : ''}&query=${encodeURIComponent(`${v.name}, ${v.address}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');
  const g = (v) => (v.google?.rating ? v.google : null);
  const stars = (v) => (g(v) ? `★ ${g(v).rating.toFixed(1)} <small>· ${g(v).reviews}</small>` : '');
  const badges = (v) => `<span class="flg">${v.types.map((s) => `<span class="${s}">${esc(SPORT[s])}</span>`).join('')}${v.indoor ? `<span>${t('Есть крытые корты', 'Indoor courts')}</span>` : ''}${v.playtomic ? `<span>Playtomic</span>` : ''}</span>`;

  const tile = (v) => `
      <li data-city="${v.city}" data-sport="${v.types.join(' ')}" data-h="${esc(JSON.stringify(parseHours(v.hoursRu) || {}))}"><a href="${IDX}${v.slug}/">
        <span class="top"><b>${esc(v.name)}</b><span class="rt">${stars(v)}</span></span>
        <span class="where">${esc(v.district)}<span class="oh"></span></span>${v.prices ? `<span class="prc">${low(v) === top(v) ? '' : t('от ', 'from ')}€${low(v)} ${t('за корт в час', 'per court per hour')}${v.types.length > 1 && v.prices.every((p) => isPadel(v, p)) ? t(', падел', ', padel') : ''}</span>` : ''}${badges(v)}
      </a></li>`;

  const detail = (v) => {
    const others = list.filter((x) => x.city === v.city && x.slug !== v.slug && x.types.some((s) => v.types.includes(s)));
    const gg = g(v);
    return `
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · <a href="${IDX}">${t('Падел и теннис', 'Padel and tennis')}</a> · <a href="${IDX}?city=${v.city}">${esc(CITY[v.city])}</a></p>
    <h1>${esc(v.name)}</h1>
    <p class="kicker">${kind(v)} · ${esc(v.district)}${v.district.includes(CITY[v.city]) ? '' : `, ${esc(CITY[v.city])}`}</p>
    ${gg ? `<p class="stars"><b>★ ${gg.rating.toFixed(1)}</b> ${t('из 5', 'out of 5')} <small>· ${gg.reviews} ${EN ? (gg.reviews === 1 ? 'review' : 'reviews') : plural(gg.reviews, 'отзыв', 'отзыва', 'отзывов')} ${t('в Google', 'on Google')}</small></p>` : ''}
    ${badges(v)}
    ${v.summary ? `<p class="ftext">${esc(v.summary)}</p>` : ''}
    <dl class="facts">
      <dt>${t('Где', 'Where')}</dt><dd>${esc(v.district)}<br>${esc(v.address)}</dd>
      ${row(t('Корты', 'Courts'), v.courts)}${row(t('Часы', 'Hours'), v.hours)}
      ${v.prices ? '' : `<dt>${t('Цена', 'Price')}</dt><dd>${v.playtomic ? t('клуб не публикует, цену слота показывает Playtomic', 'not published by the club; Playtomic shows the slot price') : t('клуб не публикует, спросите по телефону', 'not published by the club; ask by phone')}</dd>`}
      ${row(t('Телефон', 'Phone'), v.phone, tel)}${row(t('Бронь', 'Booking'), v.playtomic, (u) => link(u, 'Playtomic'))}${row(t('Сайт', 'Website'), v.website, (u) => link(u))}
    </dl>
    <div class="acts">${v.playtomic ? `<a class="btn" href="${esc(v.playtomic)}" target="_blank" rel="noopener">${t('Забронировать в Playtomic', 'Book on Playtomic')} ↗</a>` : ''}${v.phone ? `<a class="btn" href="tel:${th(v.phone.split(',')[0])}">${t('Позвонить', 'Call')}</a>` : ''}<a class="btn" href="${mapUrl(v)}" target="_blank" rel="noopener">${t('Открыть на карте', 'Open in Maps')} ↗</a></div>
    ${priceSec(v)}
    ${v.amenities?.length ? `<section class="sec"><h2 class="grp">${t('Что есть в клубе', 'At the club')}</h2><p class="flg amen">${v.amenities.map((a) => `<span>${AMEN[a][EN ? 1 : 0]}</span>`).join('')}</p></section>` : ''}
    ${v.notes?.length ? section({ title: t('Полезно знать', 'Good to know'), list: v.notes }) : ''}
    <h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src"><li>${t('Google Карты', 'Google Maps')}</li>${v.playtomic ? `<li>${link(v.playtomic)}</li>` : ''}${(v.sources ?? []).map((u) => `<li>${link(u)}</li>`).join('')}</ul>
    <p class="meta">${t(`Проверено ${dateL(v.verified_at)}. Часы и цены меняются: перед игрой проверьте в Playtomic или позвоните.`, `Checked ${dateL(v.verified_at)}. Hours and prices change: check Playtomic or call before you play.`)}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие клубы', 'Other clubs')}"><h2>${t('Ещё', 'More')} ${v.types.length > 1 ? t('корты', 'courts') : v.types[0] === 'padel' ? t('падел', 'padel') : t('теннис', 'tennis')}: ${esc(CITY[v.city])}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const L = EN ? { till: 'open until ', one: 'club', many: 'clubs' } : { till: 'открыто до ', f: ['клуб', 'клуба', 'клубов'] };
  const nP = list.filter((v) => v.types.includes('padel')).length, nT = list.filter((v) => v.types.includes('tennis')).length;
  // Сравнение цен: падел по городам (от дешёвых к дорогим), теннис отдельной таблицей.
  const cl = (v) => `[${v.name.replace(/[[\]]/g, '')}](${IDX}${v.slug}/)`, roof = (v) => (v.indoor || /под крышей|covered/.test(v.courts) ? t('есть', 'yes') : t('нет', 'no'));
  const padel = list.filter((v) => v.prices?.some((p) => isPadel(v, p))).sort((a, b) => low(a) - low(b) || top(a) - top(b));
  const pOnly = (v) => v.prices.filter((p) => isPadel(v, p)), rng = (v, k) => { const a = pOnly(v).flatMap((p) => [p.h1].flat()); return k ? eur([...new Set([Math.min(...a), Math.max(...a)])]) : null; };
  const rng15 = (v) => { const a = pOnly(v).flatMap((p) => (p.h15 ? [p.h15 / 4] : [p.h1].flat().map((x) => (x * 1.5) / 4))).map(Math.round); return eur([...new Set([Math.min(...a), Math.max(...a)])]); };
  const compare = () => [
    ...CITIES.filter(([c]) => padel.some((v) => v.city === c)).map(([c], i) => ({ title: `${t('Цены на падел', 'Padel prices')}: ${CITY[c]}`,
      ...(i ? {} : { text: t('Цена за корт в час. Последний столбец – сколько выйдет с человека, если вчетвером играть полтора часа.', 'Price per court per hour. The last column is what each of four players pays for an hour and a half.') }),
      table: { head: [t('Клуб', 'Club'), t('Корт, 1 час', 'Court, 1 hour'), t('Крыша', 'Roof'), t('С человека', 'Each')], rows: padel.filter((v) => v.city === c).map((v) => [cl(v), rng(v, 1), roof(v), rng15(v)]) } })),
    { title: t('Цены на теннис', 'Tennis prices'), text: t('Большинство теннисных клубов цену для гостей не публикуют. Вот те, у кого она есть.', 'Most tennis clubs do not publish a guest price. These do.'),
      table: { head: [t('Клуб', 'Club'), t('Корт, 1 час', 'Court, 1 hour'), t('Что учесть', 'Note')], rows: [
        [t('[G.K Tennis Academy](/cyprus/guide/courts/gk-tennis/), Ларнака', '[G.K Tennis Academy](/en/cyprus/guide/courts/gk-tennis/), Larnaca'), '€15', t('свет €3 в час, монетами', 'lights €3 an hour, in coins')],
        [t('[Nicosia Field Club](/cyprus/guide/courts/nicosia-field-club/), Никосия', '[Nicosia Field Club](/en/cyprus/guide/courts/nicosia-field-club/), Nicosia'), '€20', t('грунт, можно без членства', 'clay, no membership needed')],
        [t('[Aphrodite Hills](/cyprus/guide/courts/aphrodite-hills-tennis/), Куклия', '[Aphrodite Hills](/en/cyprus/guide/courts/aphrodite-hills-tennis/), Kouklia'), '€35–40', t('хард дешевле, грунт дороже; ракетки бесплатно', 'hard court is cheaper than clay; free rackets')]] } },
    { title: t('Как выбрать', 'How to choose'), list: EN ? [
      'First time and no racket: Green Padel Club, Nicosia Padel Club and Padel Magic lend rackets for free.',
      'Rain or heat: look for a roof. My Q Padel has air-conditioned courts; every court is indoors or covered at Green Padel, Rocket Padel, La Casa de Padel, PadelPro and Piacere.',
      'Only two of you: NAIS, Green Padel and Dreampadel have courts for one-on-one play.',
      'Cheaper: play before 16:00. At La Casa de Padel and Padeland an hour is €10 less.',
      'Nobody to play with: Padel Syndicate, Ayia Napa Padel Club and Vyma run games and tournaments you can join alone.',
      'With children: Smash takes children from 3.5 years, The Tennis Academy Limassol and Baghdatis Academy from 4.'] : [
      'Первый раз и нет ракетки: в Green Padel Club, Nicosia Padel Club и Padel Magic её дают бесплатно.',
      'Дождь или жара: ищите крышу. В My Q Padel корты с кондиционером, а в Green Padel, Rocket Padel, La Casa de Padel, PadelPro и Piacere все корты крытые или под навесом.',
      'Вас только двое: корты для игры один на один есть в NAIS, Green Padel и Dreampadel.',
      'Дешевле: играйте до 16:00. В La Casa de Padel и Padeland час стоит на €10 меньше.',
      'Не с кем играть: Padel Syndicate, Ayia Napa Padel Club и Vyma проводят игры и турниры, куда можно прийти одному.',
      'С детьми: в Smash берут с 3,5 лет, в The Tennis Academy Limassol и академию Багдатиса с 4.'] },
  ];
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: t('Падел и теннис на Кипре: корты в Лимассоле, Никосии, Ларнаке, Пафосе и Айя-Напе', 'Padel and tennis in Cyprus: courts in Limassol, Nicosia, Larnaca, Paphos and Ayia Napa'),
    description: t(`${list.length} ${word(list.length)}: ${nP} с паделом и ${nT} с теннисом. Цены за корт и с человека, корты под крышей, прокат ракеток, бронь и что открыто сейчас.`,
      `${list.length} clubs: ${nP} with padel and ${nT} with tennis. Prices per court and per person, indoor courts, racket rental, booking and what is open now.`),
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Падел и теннис на Кипре', 'Padel and tennis in Cyprus'), numberOfItems: list.length, itemListElement: list.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${idxUrl}${v.slug}/` })) },
      crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Падел и теннис', 'Padel and tennis'), idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Другие сервисы', 'Other services')}</p>
    <h1>${t('Падел и теннис на Кипре', 'Padel and tennis in Cyprus')}</h1>
    <p class="lead">${t(`${list.length} ${word(list.length)} с кортами: сколько стоит час, есть ли крыша, дают ли ракетки и как забронировать.`, `${list.length} clubs with courts: what an hour costs, whether there is a roof, racket rental and how to book.`)}</p>
    <p class="jump"><a href="#ceny">${t('Сравнить цены ↓', 'Compare prices ↓')}</a></p>
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => ccounts[c]).map(([c]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(CITY[c])} <small>${ccounts[c]}</small></button>`).join('')}
    </div>
    <div class="vrow">
      <label class="sel"><span>${t('Спорт', 'Sport')}</span><select id="f-sport"><option value="">${t('Падел и теннис', 'Padel and tennis')}</option>${SPORTS.map(([s]) => `<option value="${s}">${esc(SPORT[s])}</option>`).join('')}</select></label>
      <button class="chip" id="f-open" type="button" aria-pressed="false">${t('Открыто сейчас', 'Open now')} <small id="n-open"></small></button>
    </div>
    <script>var VL = ${JSON.stringify(L)};</script>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких клубов в Гиде нет. Попробуйте убрать один из фильтров.', 'No clubs match. Try removing a filter.')}</p>
    <div id="ceny">${compare().map(section).join('')}</div>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">${t('Как читать список', 'How to read the list')}</h2>
      <p>${t(`<b>Рейтинг</b> из Google Карт на ${dateL(RATED)}. <b>Цены</b> указаны, только если их публикует клуб или каталог, и с источником; актуальную цену слота смотрите в Playtomic при бронировании.`, `<b>Ratings</b> come from Google Maps as of ${dateL(RATED)}. <b>Prices</b> are shown only where a club or a directory publishes them, with the source; check the current slot price in Playtomic when booking.`)}</p>
      <p>${t('<b>Открыто сейчас</b> считается по часам клуба и времени на Кипре. Многие падел-клубы бронируются только через приложение Playtomic.', '<b>Open now</b> uses the club’s hours and the time in Cyprus. Many padel clubs can only be booked through the Playtomic app.')}</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var cc = document.querySelectorAll('.chips .chip[data-city]'), ss = document.getElementById('f-sport'), ob = document.getElementById('f-open'), no = document.getElementById('n-open'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), st = { city: '', sport: '', open: false };
  var p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()), P = {};
  p.forEach(function (x) { P[x.type] = x.value; });
  var wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(P.weekday), hm = P.hour + ':' + P.minute;
  items.forEach(function (li) { var h = JSON.parse(li.dataset.h || '{}')[wd] || [], till = ''; h.forEach(function (r) { if (hm >= r[0] && hm < r[1]) till = r[1] === '24:00' ? '00:00' : r[1]; });
    li.dataset.open = till ? '1' : ''; if (till) li.querySelector('.oh').textContent = VL.till + till; });
  function w(n) { if (VL.one) return n === 1 ? VL.one : VL.many; var a = n % 10, b = n % 100; return VL.f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 1 : 2]; }
  function ok(li, open) { return (!st.city || li.dataset.city === st.city) && (!st.sport || li.dataset.sport.split(' ').indexOf(st.sport) > -1) && (!open || li.dataset.open === '1'); }
  function apply(push) {
    var n = 0, no2 = 0;
    items.forEach(function (li) { var v = ok(li, st.open); li.hidden = !v; if (v) n++; if (ok(li, true)) no2++; });
    cc.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    ss.value = st.sport; ss.classList.toggle('on', !!st.sport); no.textContent = no2;
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.city || st.sport || st.open); ob.setAttribute('aria-pressed', String(st.open));
    if (push) { var q = new URLSearchParams(); if (st.city) q.set('city', st.city); if (st.sport) q.set('sport', st.sport); if (st.open) q.set('open', '1'); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  cc.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  ss.addEventListener('change', function () { st.sport = ss.value; apply(true); });
  ob.addEventListener('click', function () { st.open = !st.open; apply(true); });
  reset.addEventListener('click', function () { st.city = ''; st.sport = ''; st.open = false; apply(true); });
  var q = new URLSearchParams(location.search); st.city = q.get('city') || ''; st.sport = q.get('sport') || ''; st.open = q.get('open') === '1'; apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const v of list) {
    const url = `${idxUrl}${v.slug}/`, sp = shell(HUB, false), gg = g(v);
    const ld = { '@context': 'https://schema.org', '@type': 'SportsActivityLocation', name: v.name, url, ...(v.phone ? { telephone: v.phone.split(',')[0].trim() } : {}),
      address: { '@type': 'PostalAddress', streetAddress: v.address, addressLocality: CITIES.find(([c]) => c === v.city)[2], addressCountry: 'CY' },
      ...(gg ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: gg.rating, reviewCount: gg.reviews, bestRating: 5 } } : {}) };
    const where = `${v.district}${v.district.includes(CITY[v.city]) ? '' : `, ${CITY[v.city]}`}`;
    const pr = v.prices ? `${t('Корт', 'Court')} ${low(v) === top(v) ? '' : t('от ', 'from ')}€${low(v)} ${t('в час', 'per hour')}.` : '';
    const description = metaDesc(v.name, [pr, v.summary].filter(Boolean).join(' ')) || `${v.name}, ${where}`;
    fs.mkdirSync(path.join(SITE_DIR, IDX, v.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, v.slug, 'index.html'), `${head({ title: `${v.name}: ${kind(v).toLowerCase()}, ${where}`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Падел и теннис', 'Padel and tennis'), idxUrl], [v.name, url]])] })}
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
  console.log(`site${IDX}: ${list.length} ${word(list.length)} (${CITIES.map(([c]) => `${CITY[c]} ${ccounts[c]}`).join(', ')}; ${t('падел', 'padel')} ${nP}, ${t('теннис', 'tennis')} ${nT})`);
  return { courts: { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`,
    text: t('Падел- и теннисные корты: часы, рейтинг и бронь в Playtomic', 'Padel and tennis courts: hours, ratings and Playtomic booking') } };
}
