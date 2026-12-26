#!/usr/bin/env node
/**
 * Сайт City Compas для хостинга (Cloudflare Pages) из событий Афиши — пока без остального сайта (DEC-W38, W39, W42).
 *   node scripts/build-site.mjs   → standalone/site/ (папка для загрузки) + standalone/christmas.html (страница для артефакта Claude)
 *   Архив для загрузки: cd standalone/site && zip -qr ../citycompas-site.zip .
 * Страницы (одинаковое устройство, разные подборки):
 *   /cyprus/afisha/     — вся афиша: события из недельной таблицы (scripts/import-week.py) и рождественские; фильтр «Что» — группы типов;
 *   /cyprus/christmas/  — Рождество: события с меткой christmas (scripts/import-christmas.py); «Что» — парки, деревни, огни, ярмарки.
 * Главная и короткие адреса временно (302) ведут на афишу (/christmas/ — на Рождество). Домен и название — SITE_URL, SITE_NAME
 * (по умолчанию https://citycompas.com и City Compas, DEC-W40). Превью для мессенджеров — standalone/og-<страница>.png.
 *
 * Устроено так, чтобы выдержать сотни событий:
 *  - три компактных фильтра в одну строку — выпадающие списки «Когда» (сегодня, завтра, эти и следующие выходные,
 *    любая дата сезона из своего календаря — без календаря браузера, который в рамках и на компьютере не открывался),
 *    «Где» (районы из src/data/regions.json), «Что» (виды) и «Сбросить», когда что-то выбрано;
 *  - один общий список: сначала ближайшее; то, что уже идёт (парки, выставки), стоит как «сегодня»;
 *    при выборе дня — однодневные события этого дня и всё долгое, что в этот день открыто;
 *  - видно несколько рядов, дальше — кнопка «Показать ещё N».
 * Плитки одного размера: понятное название (display_title, если задано), тип со значком, даты, город.
 * В карточке события — то же название и строкой ниже исходное. По нажатию — карточка события (адрес #e-<id>).
 * Единственная ссылка наружу — «Открыть на карте»: «место, город, Cyprus» из src/data/map-places.json
 * (латинское название заведения, которого нет в словаре, берётся как есть; русское — нет, ссылка ведёт на город).
 * Прошедшее скрывается по дате на Кипре, статус парков считается там же.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'yaml';

const DIR = path.resolve('src/content/events');
const OUT = path.resolve('standalone/christmas.html'); // страница для артефакта Claude (только Рождество)
const SITE_DIR = path.resolve('standalone/site');
const SITE_URL = (process.env.SITE_URL ?? 'https://citycompas.com').replace(/\/+$/, '');
const SITE_NAME = process.env.SITE_NAME ?? 'City Compas';
const MON = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MON_FULL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WD_FULL = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];
// Английская афиша (WEB-130): та же buildPage, на время сборки массивы дат и подписи фактов переключаются на английский.
const DATE_RU = { MON: [...MON], MON_FULL: [...MON_FULL], WD: [...WD], WD_FULL: [...WD_FULL] };
const DATE_EN = { MON: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], MON_FULL: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  WD: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WD_FULL: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
let LANG = 'ru';
const setLang = (l) => { LANG = l; const src = l === 'en' ? DATE_EN : DATE_RU; MON.splice(0, 12, ...src.MON); MON_FULL.splice(0, 12, ...src.MON_FULL); WD.splice(0, 7, ...src.WD); WD_FULL.splice(0, 7, ...src.WD_FULL); };
const FACT_EN = { 'Когда': 'When', 'Сеансы': 'Sessions', 'Ещё даты': 'More dates', 'Где': 'Where', 'Адрес': 'Address', 'Часы': 'Hours', 'Стоимость': 'Price', 'Язык': 'Language', 'Возраст': 'Age', 'Запись': 'Booking', 'Подробнее': 'Details', 'Билеты': 'Tickets' };
// [метка, фильтр, тип на плитке, тип в карточке события]. Вся страница про Рождество — на плитке тип короткий.
const KINDS = [
  ['christmas-parks', 'Парки', 'Парк', 'Рождественский парк'],
  ['christmas-villages', 'Деревни', 'Деревня', 'Рождественская деревня'],
  ['christmas-lights', 'Зажжение огней', 'Зажжение огней', 'Зажжение огней'],
  ['christmas-markets', 'Ярмарки', 'Ярмарка', 'Ярмарка'],
  ['christmas-other', 'Другое', 'Праздник', 'Праздник'],
];
const PLACES = JSON.parse(fs.readFileSync(path.resolve('src/data/map-places.json'), 'utf8'));
import { trAfisha } from './i18n-afisha.mjs';
import { FONT_FB, TG_CSS, TG_ROW, TG_FOOT } from './sections.mjs';
const REG = JSON.parse(fs.readFileSync(path.resolve('src/data/regions.json'), 'utf8'));

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const day = (iso) => new Date(iso + 'T12:00:00Z');
const short = (iso) => `${day(iso).getUTCDate()} ${MON[day(iso).getUTCMonth()]}`;
// Год пишем, только если событие не в текущем году (концерт Дженнифер Лопес — июль 2027).
const THIS_YEAR = new Date().getUTCFullYear();
const full = (iso) => `${day(iso).getUTCDate()} ${MON_FULL[day(iso).getUTCMonth()]}${day(iso).getUTCFullYear() !== THIS_YEAR ? ` ${day(iso).getUTCFullYear()}` : ''}`;

// Ссылка на карту только по Кипру: известное место — «место, город, Cyprus», иначе — город или деревня.
// Города нет в словаре (например, «Несколько городов») — кнопки нет.
const noMap = new Set(), unplaced = new Set();
const LATIN = /^[^\u0400-\u04FF]+$/;
const mapUrl = (e) => {
  if (e._ru) return mapUrl({ ...e._ru, venue: e._ru.venue });
  const city = PLACES.cities[e.city] ?? PLACES.cities[e.city.split(/\s*[,/]\s*/)[0]];  // «Спилья, Троодос» → Спилья
  if (!city) { noMap.add(e.city); return null; }
  const venue = PLACES.venues[e.venue ?? ''] ?? (e.venue && LATIN.test(e.venue) ? e.venue : null);
  const q = [venue, city, 'Cyprus'].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
};

// Районы для фильтра «Где» — те же правила, что regionsOf() в src/data/regions.ts (деревни сводятся к районам).
// «Несколько городов» — берём районы из поля «место» («Никосия, Лимассол, Пафос · …»).
const regionsOf = (place) => {
  if (!place) return [];
  if (REG.places[place]) return [REG.places[place]];
  const out = new Set();
  for (const part of place.split(/\s*(?:[,;/]|\sи\s)\s*/)) if (REG.places[part] && REG.places[part] !== REG.unknown) out.add(REG.places[part]);
  for (const [kw, r] of REG.keywords) if (place.toLowerCase().includes(kw)) out.add(r);
  return [...out];
};
const regionsOfEvent = (e) => {
  if (e._ru) return regionsOfEvent(e._ru);
  const own = regionsOf(e.city).filter((r) => r !== REG.unknown);
  return own.length ? own : regionsOf(e.venue).filter((r) => r !== REG.unknown);
};

const YESTERDAY = new Date(Date.now() - 86400000).toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
const TODAY_CY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
const PUBLISHED = fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml'))
  .map((f) => ({ id: 'e-' + f.replace(/\.yaml$/, ''), ...parse(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
  .filter((e) => e.status === 'published');
// Давно прошедшее в списки не кладём (остальное прошедшее скрывает скрипт страницы по дате на Кипре).
const ALL = PUBLISHED.filter((e) => (e.end_date ?? e.date) >= YESTERDAY);
// Прошедшие события (16.12): страница события остаётся с пометкой «Событие прошло» и ближайшими похожими событиями,
// чтобы адреса, которые уже нашёл Google, не превращались в 404. В списки, календарь и на главную они не попадают.
const PAST = PUBLISHED.filter((e) => (e.end_date ?? e.date) < YESTERDAY);
// Закрыто от индексации (DEC-W125): прошедшие события и все английские страницы событий. Страницы открываются, в sitemap и hreflang их нет.
const NOINDEX = new Set();
const NOINDEX_META = '<meta name="robots" content="noindex, follow">';
const key = (e) => `${e.date}T${e.time ?? '00:00'}`;
const tags = (e) => e.tags ?? [];

// Значки типов — свои, линейные, 24×24; цвет берут от текста.
const ICONS = {
  park: '<circle cx="12" cy="9.5" r="6.5"/><circle cx="12" cy="9.5" r="1.2"/><path d="M12 3v5.3M12 10.7V16M5.5 9.5h5.3M13.2 9.5h5.3M10.8 15.9 8.5 21M13.2 15.9l2.3 5.1M6.5 21h11"/>',
  village: '<path d="M3.5 11 12 4l8.5 7M5.5 9.5V20h13V9.5M10 20v-5h4v5M15.5 6.9V4.5H18V9"/>',
  tree: '<path d="M12 3 7.5 9H10l-4 5.5h3.5L5 20h14l-4.5-5.5H18L14 9h2.5zM12 20v2"/>',
  market: '<path d="M4.5 4h15l2 5h-19zM9.5 4 9 9M14.5 4l.5 5M5 9v11M19 9v11M3 20h18M5 14h14"/>',
  workshop: '<circle cx="6.5" cy="17.5" r="3"/><circle cx="17.5" cy="17.5" r="3"/><path d="M8.6 15.4 17 3.5M15.4 15.4 7 3.5"/>',
  concert: '<circle cx="7.5" cy="17.5" r="3"/><path d="M10.5 17.5V4l7.5 3.5"/>',
  kids: '<path d="M12 16c-3.5 0-6-3.4-6-7a6 6 0 0 1 12 0c0 3.6-2.5 7-6 7zM11 17.5h2L12 16zM12 17.5c-1.5 1.5 1.5 2.5 0 4.5"/>',
  ticket: '<path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4z"/><path d="M14.5 6.5v2M14.5 11v2M14.5 15.5v2"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  mountain: '<path d="M3 19.5 9.5 8.5l4 6.5 2.5-3.8 5 8.3z"/><circle cx="17" cy="5.8" r="1.8"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M7.5 14h2M11 14h2M14.5 14h2M7.5 17h2M11 17h2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.3"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  school: '<path d="M2.5 9 12 4.5 21.5 9 12 13.5z"/><path d="M6.5 11v5c1.5 1.6 3.4 2.5 5.5 2.5s4-.9 5.5-2.5v-5M21.5 9v5.5"/>',
  book: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  share: '<path d="M12 3.5v12M7.5 8 12 3.5 16.5 8M5 12.5v6A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-6"/>',
  plus: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  people: '<circle cx="9" cy="8.5" r="3"/><circle cx="16.5" cy="9.5" r="2.4"/><path d="M3.5 19.5c.4-3.3 2.6-5.3 5.5-5.3s5.1 2 5.5 5.3M14.5 14.6c.6-.3 1.3-.4 2-.4 2.3 0 3.9 1.7 4.2 4.3"/>',
  holiday: '<rect x="4" y="10.5" width="16" height="9.5" rx="1"/><rect x="3" y="7" width="18" height="3.5" rx="1"/><path d="M12 7v13M12 7c-1.2-3.2-5.5-3.6-4.8-.6M12 7c1.2-3.2 5.5-3.6 4.8-.6"/>',
};
const KIND_ICON = { 'christmas-parks': 'park', 'christmas-villages': 'village', 'christmas-lights': 'tree', 'christmas-markets': 'market', 'christmas-other': 'workshop' };
const svg = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
// На плитках событий значок — ссылкой на общий набор (DEC-W91): 200+ плиток не повторяют один и тот же рисунок.
const use = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><use href="#i-${k}"/></svg>`;
const sprite = (keys) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true">${[...new Set(keys)].map((k) => `<symbol id="i-${k}" viewBox="0 0 24 24">${ICONS[k]}</symbol>`).join('')}</svg>`;

// Рождество: вид — по меткам christmas-*; на плитке тип короткий, для «Мастер-классы и другое» — тип события.
const xmasKind = (e) => (KINDS.find(([t]) => tags(e).includes(t)) ?? KINDS[4]);
// Тип на плитке: вид из фильтра, а для «Мастер-классы и другое» — тип события из Афиши.
const OTHER_TYPES = { workshop: 'Мастер-класс', concert: 'Концерт', kids: 'Детям', theatre: 'Театр и шоу' };
const xmasType = (e, full) => (xmasKind(e)[0] === 'christmas-other' ? OTHER_TYPES[e.type] ?? 'Праздник' : xmasKind(e)[full ? 3 : 2]);

// Афиша: типы событий как на сайте (src/data/taxonomy.ts), сведённые в группы для фильтра.
const EVENT_TYPES = { concert: 'Концерт', theatre: 'Театр и шоу', standup: 'Стендап', festival: 'Фестиваль', exhibition: 'Выставка', cinema: 'Кино',
  kids: 'Детям', sport: 'Спорт', party: 'Вечеринка', tour: 'Экскурсия и прогулка', workshop: 'Мастер-класс', talk: 'Лекция и встреча', market: 'Ярмарка', food: 'Еда и вино', other: 'Другое' };
const GROUPS = [
  { t: 'g-kids', label: 'Детям', icon: 'kids', types: ['kids'] },
  { t: 'g-music', label: 'Музыка', icon: 'concert', types: ['concert', 'party'] },
  { t: 'g-stage', label: 'Театр и кино', icon: 'ticket', types: ['theatre', 'standup', 'cinema'] },
  { t: 'g-fest', label: 'Фестивали', icon: 'star', types: ['festival', 'exhibition', 'market', 'food'] },
  { t: 'g-learn', label: 'Мастер-классы', icon: 'workshop', types: ['workshop', 'talk'] },
  { t: 'g-active', label: 'Спорт и туры', icon: 'mountain', types: ['sport', 'tour'] },
  { t: 'g-other', label: 'Другое', icon: 'pin', types: ['other'] },
];
// Подборки афиши (WEB-128, DEC-W100): кнопки «Что» на афише, можно несколько сразу (событие должно быть во всех выбранных).
// Событие попадает в подборки по виду и словам в названии, описании и возрасте; поле collections в файле события заменяет правила.
const COLLECTIONS = [
  { t: 'deti', label: 'Детям', icon: 'kids', test: (e, x) => e.type === 'kids' || /детск|для детей|семейн|family|kids|children|ёлк|малыш/i.test(x) || /дет|семь|\d+\s*[–-]\s*1[0-2]\b/i.test(e.age ?? '') },
  { t: 'music', label: 'Концерты и музыка', icon: 'concert', test: (e, x) => e.type === 'concert' || /концерт|оркестр|джаз|jazz|\blive\b|музыкальн|опер[аы]\b|candlelight/i.test(x) },
  { t: 'stage', label: 'Театр, кино и стендап', icon: 'ticket', test: (e, x) => ['theatre', 'standup', 'cinema'].includes(e.type) || /спектакл|театр|балет|мюзикл|стендап|stand-?up|фильм|кино/i.test(x) },
  { t: 'expo', label: 'Выставки', icon: 'star', test: (e, x) => e.type === 'exhibition' || /выставк|exhibition|галере/i.test(x) },
  { t: 'party', label: 'Вечеринки и клубы', icon: 'people', test: (e, x) => e.type === 'party' || /вечеринк|(?<!after)(?<!after-)(?<!after )party|\bdj\b|диджей|клубн/i.test(x) },
  { t: 'learn', label: 'Мастер-классы', icon: 'workshop', test: (e, x) => e.type === 'workshop' || /мастер-класс|workshop|воркшоп/i.test(x) },
  { t: 'active', label: 'Спорт и активность', icon: 'mountain', test: (e, x) => e.type === 'sport' || /йог|yoga|пилатес|забег|\brun\b|марафон|турнир|матч|фитнес|хайк|трекинг|танцевальн[а-я]* класс|dance class/i.test(x) },
  { t: 'tours', label: 'Экскурсии и прогулки', icon: 'pin', test: (e, x) => e.type === 'tour' || /экскурси|прогулк|walk|guided tour|поход\b/i.test(x) },
  { t: 'food', label: 'Еда и вино', icon: 'holiday', test: (e, x) => /дегустац|гастро|ужин|бранч|brunch|wine|вин[оа]\b|винн|кулинар|фуд|food|кофе|coffee|сыр/i.test(x) },
  { t: 'markets', label: 'Ярмарки и маркеты', icon: 'market', test: (e, x) => /ярмарк|маркет|market|базар|bazaar|bazar|pop-up|блошин/i.test(x) },
  { t: 'talks', label: 'Лекции и встречи', icon: 'book', test: (e, x) => e.type === 'talk' || /лекци|нетворкинг|networking|дискусси|книжн[а-я]* клуб|book club|конференц|семинар|summit|саммит/i.test(x) },
];
const collectionsOf = (e) => (e._ru ? collectionsOf(e._ru) : e.collections ?? COLLECTIONS.filter((c) => c.test(e, `${e.display_title ?? ''} ${e.title} ${e.summary ?? ''}`)).map((c) => c.t));
// На плитке — коротко, чтобы помещалось в строку; полностью — в карточке события.
const TYPE_SHORT = { tour: 'Экскурсия', talk: 'Лекция, встреча' };
const groupOf = (e) => GROUPS.find((g) => g.types.includes(e.type)) ?? GROUPS[GROUPS.length - 1];

// Даты на плитке: «сб, 21 ноя», «20–22 ноя», «20 ноя – 17 янв».
const dateShort = (e) => {
  const end = e.end_date ?? e.date;
  if (end === e.date) return `${WD[day(e.date).getUTCDay()]}, ${short(e.date)}`;
  const sameMonth = day(e.date).getUTCMonth() === day(end).getUTCMonth();
  return sameMonth ? `${day(e.date).getUTCDate()}–${short(end)}` : `${short(e.date)} – ${short(end)}`;
};
const whenFull = (e) => {
  const end = e.end_date ?? e.date;
  if (end !== e.date) return `${full(e.date)} ${LANG === 'en' ? '–' : '—'} ${full(end)}`;
  if (LANG === 'en') return `${WD_FULL[day(e.date).getUTCDay()]}, ${full(e.date)}${e.time ? `, ${e.time}${e.end_time ? `–${e.end_time}` : ''}` : ''}`;
  return `${full(e.date)}, ${WD_FULL[day(e.date).getUTCDay()]}${e.time ? `, ${e.time}${e.end_time ? `–${e.end_time}` : ''}` : ''}`;
};
// Факты карточки события в порядке чтения; пустые не показываются.
const facts = (e) => (LANG === 'en' ? factsRu(e).map((r) => [FACT_EN[r[0]] ?? r[0], ...r.slice(1)]) : factsRu(e));
const factsRu = (e) => [
  ['Когда', whenFull(e)], ['Сеансы', e.sessions], ['Ещё даты', e.more_dates], ['Где', `${e.city}${e.venue ? ` · ${e.venue}` : ''}`], ['Адрес', e.address],
  ['Часы', e.hours], ['Стоимость', e.price], ['Язык', e.language], ['Возраст', e.age], ['Запись', e.booking, e.booking_url],
  // Ссылка на анонс или организатора — строкой в фактах (DEC-W85), без отдельной кнопки.
  ['Подробнее', e.info_url && new URL(e.info_url).hostname.replace(/^www\./, ''), e.info_url],
  linkRow(e),
].filter((r) => r && r[1]);

// Ссылка события (ticket_url или первый источник): «Билеты», если это сайт продажи, иначе «Подробнее»; адрес сайта виден (DEC-W104).
// Не повторяем ссылку, которая уже стоит в «Запись» или «Подробнее».
const SELLERS = /(^|\.)(soldout\.com\.cy|soldoutticketbox\.com|livemusiczone\.fun|radario\.ru|rsrvin\.com|eventor\.com\.cy|(?:tickets\.)?atriamusic\.com|fienta\.com|biletkartina\.tv|adatickets\.com|myticketcy\.com|interticket\.com|tickets\.thoc\.org\.cy|luma\.com|lu\.ma|tickettailor\.com|mticket\.eu|ticket\.satirikotheatro\.com|eventhero\.cy|eventbrite\.[a-z.]+|ticketmaster\.[a-z.]+|more\.com|fever\.pxf\.io|feverup\.com|gisekibris\.com|ra\.co|ticketshop\.cy|tickethour\.com\.cy|bookycy\.com)$/;
const linkRow = (e) => {
  const u = e.ticket_url ?? e.sources?.[0]?.url;
  if (!u || u === e.booking_url || u === e.info_url) return null;
  let host; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch { return null; }
  return [SELLERS.test(host) ? 'Билеты' : 'Подробнее', host, u];
};
// Кнопка «Билеты» (DEC-W156) – только если ссылка ведёт на сайт продажи; в остальных случаях остаётся строка с адресом (DEC-W104).
const tixOf = (e) => { const r = linkRow(e); return r && r[0] === 'Билеты' ? r[2] : null; };
const isLong = (e) => !!e.end_date && e.end_date !== e.date;
// Когда однодневное событие закончилось и его можно убрать из «Сегодня»: время окончания, а если сеансов несколько —
// конец последнего (у последнего сеанса без времени окончания — через 2 часа после начала) (22.12).
const dayEnd = (e) => {
  if (isLong(e)) return null;
  if (e.end_time) return e.end_time;
  const last = e.time && [...(e.sessions ?? '').matchAll(/(\d{1,2}:\d{2})(?:\s*[–-]\s*(\d{1,2}:\d{2}))?/g)].pop();
  if (!last || last[1].padStart(5, '0') <= e.time) return null;
  if (last[2]) return last[2].padStart(5, '0');
  const m = +last[1].split(':')[0] * 60 + +last[1].split(':')[1] + 120;
  return m >= 1440 ? '24:00' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
// Во сколько убрать сегодняшнее с главной: конец, а без него – через 2 часа после начала; за полночь – не убираем до конца дня (как на афише).
const overAt = (e) => { if (isLong(e) || !e.time) return ''; const t = dayEnd(e); if (t) return t > e.time ? t : ''; const m = +e.time.split(':')[0] * 60 + +e.time.split(':')[1] + 120; return m >= 1440 ? '' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// «Главное» — приоритет 1, но без того, что идёт дольше недели (рождественские деревни и парки, выставки на месяц):
// иначе они сидят в главном весь сезон (решение владельца 05.12, DEC-W99). На своих страницах и в списке они остаются.
// Отдельная страница события (DEC-W106): только у главного и интересного (приоритет 1–2), у «Знакомств»
// и у того, что идёт дольше недели (деревни, парки, выставки). Остальное — на афише, в подборках и поиске, без своей страницы
// и без карты сайта: Google не индексирует сотни коротких страниц на пару дней, а они тянут вниз остальной сайт.
// Концерт в нескольких городах (DEC-W145): запись на каждый день, а страница одна, у последней даты; остальные ведут на неё через page_of.
const pageOf = (e) => e.page_of ?? (hasPage(e) ? e.id.slice(2) : null);
// Событие, у которого уже есть своя страница на сайте (Крещение, DEC-W146): page – её адрес, отдельная страница события не нужна.
const pathOf = (e, en) => (e.page ? `${en ? '/en' : ''}${e.page}` : pageOf(e) ? `${en ? '/en' : ''}/cyprus/afisha/${pageOf(e)}/` : null);
const hasPage = (e) => !e.page_of && !e.page && ((e.priority ?? 3) <= 2 || tags(e).includes('dating') || (isLong(e) && (day(e.end_date) - day(e.date)) / 864e5 > 7));
const isPick = (e) => (e.priority ?? 3) === 1 && !(isLong(e) && (day(e.end_date) - day(e.date)) / 864e5 > 7);
// Метки на плитке (как «бесплатно» и «сегодня» на больших афишах): только когда это прямо сказано в данных события.
const isFree = (e) => (e._ru ? isFree(e._ru) : e.price ? /бесплатн|свободн|free/i.test(e.price) && !/\d/.test(e.price)
  : /бесплатн|вход свободный|free entry/i.test(e.summary ?? '') && !/€/.test(e.summary ?? ''));
const isRu = (e) => (e._ru ? isRu(e._ru) : false) || !e._ru && /русск/i.test(e.language ?? '') || /русскоязычн|на русском/i.test(`${e.title} ${e.display_title ?? ''} ${e.summary ?? ''} ${e.description ?? ''}`);
// Текст для поиска: название, оригинальное название, место, город (строчными, ё → е).
// Латинские названия ищутся и русскими буквами: «каста» находит Kasta, «кевин» — Kevin de Vries (грубая транслитерация).
const LAT = [['sch', 'щ'], ['sh', 'ш'], ['ch', 'ч'], ['zh', 'ж'], ['kh', 'х'], ['ts', 'ц'], ['ya', 'я'], ['yu', 'ю'], ['yo', 'ё'], ['th', 'т'], ['ph', 'ф'], ['ck', 'к'], ['ou', 'у'], ['oo', 'у'], ['ee', 'и'],
  ['a', 'а'], ['b', 'б'], ['c', 'к'], ['d', 'д'], ['e', 'е'], ['f', 'ф'], ['g', 'г'], ['h', 'х'], ['i', 'и'], ['j', 'дж'], ['k', 'к'], ['l', 'л'], ['m', 'м'], ['n', 'н'], ['o', 'о'], ['p', 'п'], ['q', 'к'], ['r', 'р'], ['s', 'с'], ['t', 'т'], ['u', 'у'], ['v', 'в'], ['w', 'в'], ['x', 'кс'], ['y', 'и'], ['z', 'з']];
const translit = (t) => { let r = t.toLowerCase(); for (const [a, b] of LAT) r = r.split(a).join(b); return r; };
const searchText = (e, cfg) => { const base = `${e.display_title ?? ''} ${e.title} ${e.venue ?? ''} ${e.city} ${cfg.typeOf(e, true)}`.toLowerCase();
  const lat = base.match(/[a-z][a-z' -]+/g)?.join(' ') ?? '';
  return `${base}${LANG === 'en' ? '' : ` ${translit(lat)}`}`.replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); };
// Цена для разметки: цена начинается с «бесплатно» / «вход свободный» → 0, иначе меньшая сумма в евро («€15, студентам бесплатно» → 15) («от €20» → 20, «€22 / €18» → 18); нет суммы — нет offers.
const offerPrice = (e) => { if (isFree(e) || /^(вход[^,;€]*)?(бесплатн|свободн|free)/i.test(e.price ?? '')) return 0;
  const n = [...(e.price ?? '').matchAll(/€\s?(\d+(?:[.,]\d+)?)|(\d+(?:[.,]\d+)?)\s?€/g)].map((m) => Number((m[1] ?? m[2]).replace(',', '.')));
  return n.length ? Math.min(...n) : null; };
// Сдвиг времени на Кипре в этот день: зимой +02:00, летом (с последнего воскресенья марта до последнего воскресенья октября) +03:00.
const tzCy = (iso) => { const h = new Date(`${iso}T12:00:00Z`).toLocaleString('en-GB', { timeZone: 'Asia/Nicosia', hour: '2-digit', hour12: false }); return `+0${+h - 12}:00`; };
// Разметка schema.org Event для поисковиков (страница сайта; в артефакте не нужна).
// Концерты 2027 (DEC-W148): исполнители и организатор – из src/data/concerts-2027.yaml; картинка-превью события – static/cyprus/afisha/<событие>/og.png (scripts/og-events.cjs), иначе обложка раздела.
const ORG_URL = { 'Live Music Zone': 'https://livemusiczone.fun/', 'Atria Music': 'https://www.atriamusic.com/' };
const CONC = new Map(parse(fs.readFileSync(path.resolve('src/data/concerts-2027.yaml'), 'utf8')).concerts.map((c) => [c.event ?? c.page, c]));
const ogOf = (e, cfg) => { const p = pathOf(e); return p && fs.existsSync(path.resolve('static', p.slice(1), 'og.png')) ? `${SITE_URL}${p}og.png` : `${SITE_URL}${cfg.path}og.png`; };
const jsonLd = (list, cfg) => JSON.stringify(list.map((e) => {
  const t = (iso, hm) => (hm ? `${iso}T${hm}:00${tzCy(iso)}` : iso);
  return {
    '@context': 'https://schema.org', '@type': 'Event', name: e.display_title ?? e.title,
    startDate: t(e.date, isLong(e) ? null : e.time), endDate: isLong(e) ? e.end_date : t(e.date, e.end_time ?? null),
    eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.venue ?? e.city, address: { '@type': 'PostalAddress', streetAddress: e.address, addressLocality: e.city, addressCountry: 'CY' } },
    description: (e.summary ?? e.description ?? '').slice(0, 160), url: pathOf(e) ? `${SITE_URL}${pathOf(e)}` : `${SITE_URL}${cfg.path}#${e.id}`,
    // Картинка — обложка страницы (своих фото у событий нет); цена и ссылка на билеты — только из данных события (DEC-W83).
    image: [ogOf(e, cfg)],
    ...(CONC.get(pageOf(e))?.performer ? { performer: CONC.get(pageOf(e)).performer.map((x) => ({ '@type': x.type, name: x.name })) } : {}),
    ...(CONC.get(pageOf(e))?.organizer ? { organizer: { '@type': 'Organization', name: CONC.get(pageOf(e)).organizer, url: ORG_URL[CONC.get(pageOf(e)).organizer] } } : {}),
    ...(isFree(e) ? { isAccessibleForFree: true } : {}),
    ...(offerPrice(e) != null ? { offers: { '@type': 'Offer', price: offerPrice(e), priceCurrency: 'EUR', ...(e.ticket_url ? { url: e.ticket_url } : {}) } } : {}),
  };
})).replace(/</g, '\\u003c');

const CHEV = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
// Знак City Compas: метка на карте со стрелкой компаса (DEC-W41), в меди нового облика (DEC-W53).
const MARK = '<rect width="32" height="32" rx="9" fill="#A24F22"/><path d="M16 3.6c-5.5 0-9.6 4.1-9.6 9.4 0 6.7 9.6 15.2 9.6 15.2s9.6-8.5 9.6-15.2c0-5.3-4.1-9.4-9.6-9.4z" fill="#F3F5F4"/><circle cx="16" cy="13" r="5.8" fill="#A24F22"/><path d="M19.4 9.6l-2.3 4.5-2.2-2.2z" fill="#13263B"/><path d="M12.6 16.4l2.3-4.5 2.2 2.2z" fill="#F3F5F4"/>';

const BULBS = [[40, 19, '#ffd38a'], [95, 28, '#9fd5f2'], [150, 26, '#f26b21'], [205, 15, '#ffd38a'], [260, 21, '#7ee2b8'], [315, 28, '#9fd5f2'], [365, 21, '#f26b21'], [415, 14, '#ffd38a'], [470, 22, '#9fd5f2'], [520, 28, '#7ee2b8'], [570, 21, '#f26b21'], [620, 14, '#ffd38a'], [675, 22, '#9fd5f2'], [725, 27, '#f26b21'], [775, 15, '#ffd38a']];
const GARLAND = `  <svg class="garland" viewBox="0 0 800 50" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 8 Q100 42 200 14 T400 14 T600 14 T800 8" fill="none" stroke="#2a3a5c" stroke-width="2"/>
    ${BULBS.map(([x, y, c]) => `<circle class="bulb" cx="${x}" cy="${y}" r="4.5" fill="${c}"/>`).join('')}
  </svg>
`;
const TREE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.tree}</svg>`;

// Плашка «Знакомства на Рождество» (DEC-W85): на «Рождестве» — сразу под заголовком, на афише — под плашкой Рождества.
// Прячется после последнего события раздела (25.12.2026: до этого висел и в январе).
const datingUntil = () => DATING.events.map((e) => e.end_date ?? e.date).sort().pop();
const datingBanner = (artifact) => !datingUntil() ? '' : `  <a class="xbanner dating" href="${artifact ? SITE_URL : ''}/cyprus/christmas/znakomstva/${artifact ? '" target="_blank" rel="noopener' : ''}" data-until="${datingUntil()}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.heart}</svg><span><b>Знакомства на Рождество</b><small>Свидания, вечеринки для одиноких и встречи, куда можно прийти одному</small></span><span class="go" aria-hidden="true">→</span></a>\n`;
// Большие концерты 2027 (DEC-W110): события с меткой big-concert — своя страница-подборка и плашка на главной и афише, пока продажа идёт.
// Детские лагеря на каникулах (DEC-W116): плашка на афише и главной до 8 января.
const { loadCamps, CAMPS_PATH } = await import('./build-camps.mjs');
const CAMPS = loadCamps();
const campsBanner = () => (CAMPS.length ? `  <a class="xbanner camps" href="${CAMPS_PATH}" data-until="2027-01-08"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.kids}</svg><span><b>Детские лагеря на каникулах</b><small>${CAMPS.filter((c) => c.type === 'day').length} дневных программ и ${CAMPS.filter((c) => c.type !== 'day').length} смен с проживанием, 20 декабря – 8 января</small></span><span class="go" aria-hidden="true">→</span></a>\n` : '');
// Рождественский грузовик Coca-Cola (DEC-W117): плашка на «Рождестве» и афише, пока идёт маршрут.
const { xmasExtra, XMAS_JUMP, datingExtra } = await import('./xmas-extra.mjs');
const { loadTruck, TRUCK_PATH } = await import('./build-truck.mjs');
const TRUCK = loadTruck();
const truckBanner = (en) => (TRUCK ? `  <a class="xbanner truck" href="${en ? '/en' : ''}${TRUCK_PATH}" data-until="${TRUCK.days[TRUCK.days.length - 1].date}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star}</svg><span><b>${en ? 'Coca-Cola Christmas truck: route' : 'Грузовик Coca-Cola: маршрут'}</b><small>${en ? 'Where and when Santa’s truck stops, 17–30 December' : 'Где и когда останавливается грузовик с Сантой, 17–30 декабря'}</small></span><span class="go" aria-hidden="true">→</span></a>\n` : '');
// Куда пойти 24–26 декабря (DEC-W126): плашка на «Рождестве» и афише до 26 декабря.
const { loadXmasDays, XDAYS_PATH } = await import('./build-xmas-days.mjs');
const XDAYS = loadXmasDays();
const xdaysBanner = () => (XDAYS?.length ? `  <a class="xbanner xdays" href="${XDAYS_PATH}" data-until="2026-12-26">${TREE_SVG}<span><b>Куда пойти 24–26 декабря</b><small>${XDAYS.length} ${((n) => (n % 10 === 1 && n % 100 !== 11 ? 'вариант' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'варианта' : 'вариантов'))(XDAYS.length)}: одному, с друзьями, вдвоём и с детьми</small></span><span class="go" aria-hidden="true">→</span></a>\n` : '');
// Новый год 2027 (DEC-W138): страница и плашки до 1 января.
const { buildNewYear, NY_PATH, NY_UNTIL, NY_N } = await import('./build-newyear.mjs');
const nyBanner = (en, cls = 'xbanner ') => `<a class="${cls}ny" href="${en ? '/en' : ''}${NY_PATH}" data-until="${NY_UNTIL}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star}</svg><span><b>${en ? 'New Year’s Eve: where to go' : 'Новый год: куда пойти'}</b><small>${en ? `Free fireworks, dinners with children’s prices and parties: ${NY_N} options` : `Бесплатные салюты, ужины с детскими ценами, вечеринки: ${NY_N} ${NY_N % 10 === 1 && NY_N % 100 !== 11 ? 'вариант' : NY_N % 10 >= 2 && NY_N % 10 <= 4 && (NY_N % 100 < 12 || NY_N % 100 > 14) ? 'варианта' : 'вариантов'}`}</small></span><span class="go" aria-hidden="true">→</span></a>\n`;
// «Крещение 6 января» (DEC-W146): в «Рождестве» плашка видна сразу, на главной и афише – с 30 декабря (data-from), до праздника.
const { buildEpiphany, EPI_PATH, EPI_UNTIL, EPI_N } = await import('./build-epiphany.mjs');
const epiBanner = (en, cls = 'xbanner ', from = '') => `<a class="${cls}epi" href="${en ? '/en' : ''}${EPI_PATH}"${from ? ` data-from="${from}" hidden` : ''} data-until="${EPI_UNTIL}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star}</svg><span><b>${en ? 'Epiphany, 6 January: cross diving' : 'Крещение, 6 января: крест в море'}</b><small>${en ? `Where to watch: ${EPI_N} places, times and parking` : `Где посмотреть: ${EPI_N} мест, время и парковка`}</small></span><span class="go" aria-hidden="true">→</span></a>\n`, EPI_FROM = '2026-12-30';
const { buildConcerts, loadConcerts, CONCERTS_PATH: BIG_PATH } = await import('./build-concerts.mjs');
const BIG = ALL.filter((e) => tags(e).includes('big-concert')).sort((a, b) => a.date.localeCompare(b.date));
const BIG_N = BIG.length ? loadConcerts(BIG).list.length : 0; // все концерты страницы, не только со своей страницей в афише
const bigBanner = (artifact) => {
  if (!BIG.length) return '';
  const e = BIG[0], more = BIG_N > 1 ? ` и ещё ${BIG_N - 1}` : '';
  return `  <a class="xbanner big" href="${artifact ? SITE_URL : ''}${BIG_PATH}${artifact ? '" target="_blank" rel="noopener' : ''}" data-until="${BIG[BIG.length - 1].end_date ?? BIG[BIG.length - 1].date}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.star}</svg><span><b>Концерты 2027</b><small>${esc(e.display_title ?? e.title)}: ${esc(full(e.date))}, ${esc(e.city)}${more}</small></span><span class="go" aria-hidden="true">→</span></a>\n`;
};
const XMAS = {
  top: (artifact) => (artifact ? '' : xdaysBanner() + nyBanner(false) + epiBanner(false) + truckBanner(false)) + datingBanner(artifact),
  nav: 'Рождество на Кипре', tab: 'Рождество', tabIcon: 'tree', artifactUrl: 'https://claude.ai/artifact/LCR4o4541mrEkLVJNQg7Gi', path: '/cyprus/christmas/', og: 'standalone/og-christmas.png',
  title: 'Рождество на Кипре 2026: парки, деревни, ярмарки и огни', ogTitle: 'Рождество на Кипре — сезон 2026–2027',
  description: 'Рождественские парки, деревни, ярмарки и зажжение огней на Кипре в сезоне 2026–2027: даты, часы работы, цены и карта.',
  kicker: 'Сезон 2026–2027', h1: 'Рождество <em>на&nbsp;Кипре</em>', garland: true,
  extra: () => xmasExtra(false, esc), jump: XMAS_JUMP(false),
  events: ALL.filter((e) => tags(e).includes('christmas')),
  kinds: KINDS.map(([t, label]) => ({ t, label, icon: KIND_ICON[t] })),
  kindOf: (e) => xmasKind(e)[0],
  typeOf: xmasType,
  iconOf: (e) => (xmasKind(e)[0] === 'christmas-other' ? (ICONS[e.type] ? e.type : 'holiday') : KIND_ICON[xmasKind(e)[0]]),
  // С рождественской страницы (на неё ведут посты) — заметный переход ко всей афише.
  banner: (artifact) => {
    const href = artifact ? `${AFISHA.artifactUrl}" target="_blank" rel="noopener` : AFISHA.path;
    return `  <a class="xbanner to-afisha" href="${href}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS.calendar}</svg><span><b>Вся афиша Кипра</b><small>Концерты, спектакли, выставки и детские события на неделю</small></span><span class="go" aria-hidden="true">→</span></a>\n`;
  },
};
const AFISHA = {
  nav: 'Афиша', tab: 'Афиша', tabIcon: 'calendar', artifactUrl: 'https://claude.ai/artifact/7UMwUiLpWMgKEsAppxyroe', path: '/cyprus/afisha/', og: 'standalone/og-afisha.png',
  title: 'Афиша Кипра на неделю: концерты, спектакли, фестивали', ogTitle: 'Афиша Кипра — концерты, спектакли, фестивали',
  description: 'Куда сходить на Кипре: концерты, спектакли, выставки, детские события и фестивали на ближайшие дни. Даты, цены, места и карта.',
  kicker: 'Что происходит', h1: 'Афиша <em>Кипра</em>', garland: false,
  // Знакомства (DEC-W85) — только на своей странице.
  events: ALL.filter((e) => !tags(e).includes('dating')),
  kinds: GROUPS,
  collections: true,
  kindOf: (e) => groupOf(e).t,
  typeOf: (e, full) => (!full && TYPE_SHORT[e.type]) || EVENT_TYPES[e.type] || 'Другое',
  iconOf: (e) => groupOf(e).icon,
  // Баннер Рождества — пока идёт сезон (скрипт страницы прячет его после последнего дня).
  banner: (artifact) => {
    const until = XMAS.events.reduce((m, e) => ((e.end_date ?? e.date) > m ? (e.end_date ?? e.date) : m), '');
    // В артефакте Claude ссылка ведёт на артефакт с Рождеством (относительные адреса сайта там не работают).
    const href = artifact ? `${XMAS_ARTIFACT}" target="_blank" rel="noopener` : XMAS.path;
    return (until ? `  <a class="xbanner" href="${href}" data-until="${until}">${TREE_SVG}<span><b>Рождество на Кипре</b><small>Парки, рождественские деревни, ярмарки и зажжение огней</small></span><span class="go" aria-hidden="true">→</span></a>\n` + datingBanner(artifact) : '') + (artifact ? '' : xdaysBanner() + nyBanner(false) + epiBanner(false, 'xbanner ', EPI_FROM) + truckBanner(false) + campsBanner()) + bigBanner(artifact);
  },
};
// Знакомства на Рождество (DEC-W85): та же афиша — карточки, фильтры по дате, городу и виду; во вкладках — «Рождество».
const SOLO_TYPE = { 'rozhdestvenskaya-supra-za-obschim-stolom-2026-12-24': ['Общий стол', 'Shared table'], 'christmas-latin-party-2026-12-25': ['Танцы', 'Dancing'], 'peshkom-iz-kato-dris-v-lefkaru-2026-12-27': ['Поход', 'Hike'],
  'latinoamerikanskaya-noch-s-poiskom-sokrovisch-2027-01-02': ['Танцы', 'Dancing'], 'iz-troodosa-v-kakopetriyu-peshkom-2027-01-03': ['Поход', 'Hike'] };
const DATING_KINDS = [{ t: 'dating-singles', label: 'Для одиноких', icon: 'heart' }, { t: 'dating-company', label: 'Новая компания', icon: 'people' }];
const DATING = {
  nav: 'Знакомства на Рождество', tab: 'Рождество', tabIcon: 'tree', navAs: XMAS, artifactUrl: null, path: '/cyprus/christmas/znakomstva/', og: 'static/cyprus/christmas/znakomstva/og.png',
  title: 'Знакомства на Рождество и Новый год на Кипре: вечеринки и новая компания', ogTitle: 'Знакомства на Рождество на Кипре 2026',
  description: 'Куда пойти одному на Кипре на Рождество и в начале января: вечеринки для одиноких, общий стол экспатов, танцы и походы. Даты, цены и как записаться.',
  kicker: 'Рождество 2026', h1: 'Знакомства и новая компания на Рождество', garland: true,
  after: 'Знаете встречу, которой здесь нет? <a href="https://www.threads.com/@junky2s" target="_blank" rel="noopener">Напишите мне в Threads</a>, добавлю.',
  // solo-ok – обычные события афиши, куда удобно прийти одному (DEC-W139): остаются и в афише.
  extra: () => datingExtra(false, esc, XDAYS.filter((x) => x.who.includes('solo')).length),
  events: ALL.filter((e) => tags(e).includes('dating') || tags(e).includes('solo-ok')).map((e) => ({ ...e, priority: 2 })), // одинаковый приоритет – список идёт по датам
  kinds: DATING_KINDS,
  kindOf: (e) => (tags(e).includes('dating-company') || tags(e).includes('solo-ok') ? 'dating-company' : 'dating-singles'),
  typeOf: (e) => e.format ?? SOLO_TYPE[e.id.slice(2)]?.[0] ?? 'Встреча',
  iconOf: (e) => (tags(e).includes('dating-company') || tags(e).includes('solo-ok') ? 'people' : 'heart'),
};
const PAGES = [AFISHA, XMAS, DATING];
// Раздел «Статьи» строит scripts/build-articles.mjs (DEC-W55); здесь — только вкладка и ссылка в подвале.
const ARTICLES = { nav: 'Статьи', tab: 'Статьи', tabIcon: 'book', path: '/cyprus/articles/', artifactUrl: null };
// Гид (DEC-W71, W72) — основной раздел: школы и дальше компании; в превью ведёт на превью главной Гида.
const GUIDE = { nav: 'Гид по Кипру', tab: 'Гид', tabIcon: 'grid', path: '/cyprus/guide/', artifactUrl: 'https://claude.ai/artifact/AAVZbHwPj51BxqjWjEsS5J' };
let NAV = [AFISHA, XMAS, GUIDE, ARTICLES];
// Ссылки в подвале афиш (DEC-W89): самые посещаемые разделы Гида и страницы по городам, чтобы поисковики и читатели их находили.
let FOOT_LINKS = [['/cyprus/christmas/znakomstva/', 'Знакомства на Рождество'], ['/cyprus/guide/car-rental/', 'Аренда авто'], ['/cyprus/guide/car-rental/limassol/', 'Аренда авто в Лимассоле'],
  ['/cyprus/guide/car-rental/paphos/', 'Аренда авто в Пафосе'], ['/cyprus/guide/car-rental/larnaca/', 'Аренда авто в Ларнаке'], ['/cyprus/guide/private-schools/', 'Частные школы'],
  ['/cyprus/guide/private-schools/limassol/', 'Школы Лимассола'], ['/cyprus/guide/private-schools/nicosia/', 'Школы Никосии'], ['/cyprus/articles/buy-used-car/', 'Как купить машину']];
// Облик «Медь и афишная тумба» (DEC-W51): поверх основных стилей; proto: false в buildPage вернёт прежний тёмный облик.
const PROTO_CSS = `
    /* Облик «Медь и афишная тумба» (DEC-W51).
       Кипр назван по меди: акцент — медь и её патина. Светлый «известняковый» фон и тёмно-синие чернила — днём на солнце читается лучше.
       Раскладка — расписание: слева крупно день и число (это единственный смелый элемент), справа узким «плакатным» шрифтом название,
       под ним вид, время и место. Без заглавных подписей, стрелок и выделенного слова в заголовке. */
    :root {
      color-scheme: light;
      --night: #F3F5F4; --card: #FFFFFF; --card-hi: #E8EEEB; --line: #D4DDD9; --text: #13263B; --muted: #566675;
      --sky: #1B6E62; --sun: #A24F22; --warm: #A24F22; --ok: #1B6E62;
      --copper: #A24F22; --patina: #1B6E62;
      --display: "Fira Sans Extra Condensed", "Fira FB", "Onest", system-ui, sans-serif;
    }
    [data-kind="g-music"], [data-kind="christmas-villages"] { --c: #1F5FA3; } [data-kind="dating-singles"] { --c: #AD2E68; } [data-kind="dating-company"] { --c: #1B6E62; } [data-kind="g-stage"] { --c: #A8432A; } [data-kind="g-kids"] { --c: #AD2E68; }
    [data-kind="g-learn"], [data-kind="christmas-other"] { --c: #6345A8; } [data-kind="g-fest"], [data-kind="christmas-markets"] { --c: #8A5B00; }
    [data-kind="g-active"], [data-kind="christmas-lights"] { --c: #28744A; } [data-kind="g-other"] { --c: #566675; } [data-kind="christmas-parks"] { --c: #A24F22; }
    .garland path { stroke: #9aa9b5; }

    /* Верх: знак, вкладки, заголовок — спокойно. */
    .topbar { background: var(--night); }
    .tabs { background: var(--card); }
    .tabs a[aria-current] { background: var(--text); color: #fff; }
    h1 { font-weight: 700; font-size: clamp(1.9rem, 6.4vw, 2.7rem); letter-spacing: -.005em; line-height: 1; }
    .back { display: inline-block; margin: 0 0 10px; color: var(--muted); font-weight: 600; text-decoration: none; } .back:hover { color: var(--text); text-decoration: underline; text-underline-offset: 3px; }
    .chip small.n { color: var(--muted); font-weight: 500; margin-left: 2px; } .chip[aria-pressed="true"] small.n { color: inherit; opacity: .75; } .chip.zero { opacity: .42; }
    .lead { margin: 12px 0 0; color: var(--muted); max-width: 62ch; font-size: 1rem; line-height: 1.5; }
    .after { margin: 22px 0 0; color: var(--muted); } .after a { color: var(--text); text-underline-offset: 3px; }
    .tb-brand { font-family: "Onest", system-ui, sans-serif; font-weight: 700; }

    /* Фильтры: белые таблетки, выбранное — чернилами; вид — своим цветом. */
    .chip, .pick { background: var(--card); }
    .chip[aria-pressed="true"] { background: var(--c, var(--text)); border-color: var(--c, var(--text)); color: #fff; }
    .chip.tg[aria-pressed="true"] { --c: var(--patina); }
    .pick.on { background: var(--text); border-color: var(--text); color: #fff; }
    .chip.x { background: transparent; }
    .fbar.stuck { box-shadow: 0 10px 16px -14px rgba(19, 38, 59, .45); }
    .tb-search .ic, .cal-b .ic { color: var(--text); }
    .tb-search[aria-expanded="true"] .ic { color: #fff; }
    .cal { box-shadow: 0 14px 34px rgba(19, 38, 59, .18); }
    .cal-g button:disabled { color: #b5c0c8; }
    .cal-g button.has::after { background: var(--copper); }
    .search input:focus, .chip:focus-visible, .pick:focus-within { outline-color: var(--copper); }

    /* Заголовки разделов — плакатным шрифтом, без подписей капсом. */
    .lhead h2 { font-size: 1.45rem; font-weight: 700; }

    /* «Главное»: белые листы с медной кромкой сверху, без градиентов. */
    .pc { background: var(--card); border: 1px solid var(--line); border-top: 3px solid var(--copper); border-radius: 6px; gap: 8px; }
    .pc:hover { border-color: var(--line); border-top-color: var(--copper); box-shadow: 0 6px 18px rgba(19, 38, 59, .08); }
    .pc-title { font-size: 1.45rem; font-weight: 700; line-height: 1.05; }
    .pc-why { color: var(--muted); }
    .pc .ev-type { font-weight: 600; }

    /* Список — расписание. Строки без карточек: крупная дата слева, текст справа, тонкая линия между строками. */
    .evs { grid-template-columns: minmax(0, 1fr); gap: 0; grid-auto-rows: auto; border-top: 1px solid var(--line); }
    @media (min-width: 640px) { .evs { grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 40px; } }
    @media (min-width: 900px) { .evs { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .ev { min-height: 0 !important; display: grid; grid-template-columns: 58px minmax(0, 1fr); gap: 0 14px; align-items: start; padding: 14px 14px 15px 12px;
      background: transparent; border: 0; border-bottom: 1px solid var(--line); border-radius: 0; transition: background .15s; }
    .ev:hover { background: var(--card); border-color: var(--line); }
    /* Отступ слева у строки и дата по центру своей колонки: текст не упирается в край (замечание владельца 12.12). */
    .ev-day { grid-row: 1 / span 2; display: grid; justify-items: center; line-height: 1; font-family: var(--display); color: var(--text); }
    .ev-day small { font-family: "Onest", system-ui, sans-serif; font-size: .74rem; font-weight: 600; color: var(--muted); }
    .ev-day small.we { color: var(--copper); }
    .ev-day b { font-size: 2.6rem; font-weight: 700; letter-spacing: -.02em; font-variant-numeric: tabular-nums; margin: 1px 0 2px; }
    .ev-day.long b { font-size: 2rem; }
    .ev-title { grid-column: 2; font-family: var(--display); font-weight: 600; font-size: 1.32rem; line-height: 1.08; -webkit-line-clamp: 2; hyphens: manual; overflow-wrap: break-word; }
    .ev .ev-meta { grid-column: 2; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 12px; margin-top: 6px; }
    .ev-type { font-size: .84rem; font-weight: 600; }
    .ev-type .ic { width: 17px; height: 17px; }
    .ev .ev-date { display: none; }
    .pc .ev-date { font-weight: 700; }
    .ev-time { display: inline; font-size: .88rem; font-weight: 700; font-variant-numeric: tabular-nums; }
    .ev-time:empty { display: none; }
    .ev-city { font-size: .88rem; }
    .ev-tags { margin-top: 0; }
    .tag { background: transparent; border: 1px solid currentColor; padding: 0 6px; }
    .tag.free { color: var(--patina); } .tag.ru { color: #1F5FA3; }
    .more { background: var(--card); }

    .xbanner + .xbanner { margin-top: 0; border-top: 0; } .xbanner.big .ic, .xbanner.ny .ic { color: #8A5B00; }
    header + .xbanner { margin: 4px 0 14px; } header + .xbanner:has(+ .xbanner) { margin-bottom: 0; } .xbanner.dating .ic { color: #AD2E68; } .xbanner.truck .ic { color: #C8102E; } .xbanner.xdays .ic { color: #28744A; } .xbanner.camps .ic { color: #A8432A; }
    /* Ссылка на Рождество — строкой, без плашки и стрелки. */
    .xbanner { background: transparent; border: 0; border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); border-radius: 0; padding: 14px 0; }
    .xbanner:hover { border-color: var(--line); } .xbanner:hover b { text-decoration: underline; text-underline-offset: 4px; }
    .xbanner b { font-family: var(--display); font-size: 1.3rem; font-weight: 700; }
    .xbanner .ic { color: #28744A; }

    /* Карточка события — белый лист. */
    .shade { background: rgba(19, 38, 59, .42); }
    .sheet { background: var(--card); border-color: var(--line); }
    .close { background: var(--card); }
    .s-kind { text-transform: none; letter-spacing: 0; font-size: .9rem; }
    .sheet h2 { font-size: 2rem; font-weight: 700; line-height: 1.02; }
    .s-summary { color: #2b3d50; }
    .s-map { background: var(--copper); color: #fff; } .s-map.sec { background: transparent; color: var(--text); box-shadow: inset 0 0 0 1px var(--line); }
    .s-rel h3 { text-transform: none; letter-spacing: 0; font-size: .9rem; color: var(--muted); }
    .s-status { background: color-mix(in srgb, var(--copper) 12%, transparent); color: var(--copper); }
    .s-status.now { background: color-mix(in srgb, var(--patina) 12%, transparent); color: var(--patina); }
    .toast { color: #fff; box-shadow: 0 10px 30px rgba(19, 38, 59, .25); }
    footer { border-top-color: var(--line); }
`;
const XMAS_ARTIFACT = XMAS.artifactUrl;

function buildPage(cfg, { artifact = false, proto = true } = {}) {
  const list = [...cfg.events].sort((a, b) => (a.priority ?? 3) - (b.priority ?? 3) || key(a).localeCompare(key(b)));
  const kinds = cfg.kinds.map((k) => ({ ...k, n: list.filter((e) => cfg.kindOf(e) === k.t).length })).filter((k) => k.n);
  const cols = cfg.collections ? COLLECTIONS.map((c) => ({ ...c, n: list.filter((e) => collectionsOf(e).includes(c.t)).length })).filter((c) => c.n) : null;
  // Районы для фильтра: где есть события, по их числу; порядок при равенстве — как в regions.json.
  const regCount = new Map();
  for (const e of list) for (const r of regionsOfEvent(e)) regCount.set(r, (regCount.get(r) ?? 0) + 1);
  const regions = [...regCount.keys()].sort((a, b) => regCount.get(b) - regCount.get(a) || REG.regions.indexOf(a) - REG.regions.indexOf(b));
  for (const e of list) if (!regionsOfEvent(e).length) unplaced.add(e.city);


  // Атрибуты для фильтров — одни и те же у плитки списка и у карточки «Главного».
  const attrs = (e) => `data-id="${e.id}" data-kind="${cfg.kindOf(e)}"${cfg.collections ? ` data-c="${collectionsOf(e).join(' ')}"` : ''} data-start="${e.date}" data-end="${e.end_date ?? e.date}" data-time="${e.time ?? ''}" data-prio="${e.priority ?? 3}" data-reg="${esc(regionsOfEvent(e).join('|'))}"${isLong(e) ? ' data-long="1"' : ''}${e.open_days?.length ? ` data-days="${e.open_days.join(' ')}"` : ''}${dayEnd(e) ? ` data-et="${dayEnd(e)}"` : ''}${isFree(e) ? ' data-free="1"' : ''}${isRu(e) ? ' data-ru="1"' : ''} data-q="${esc(searchText(e, cfg))}"`;
  const tagsOf = (e) => (isFree(e) || isRu(e) ? `<span class="ev-tags">${isFree(e) ? '<span class="tag free">Бесплатно</span>' : ''}${isRu(e) ? '<span class="tag ru">На русском</span>' : ''}</span>` : '');
  // Плитка ведёт на страницу события, если она есть (DEC-W108): в коде страницы прямые ссылки для поисковиков; клик скрипт перехватывает и открывает карточку, как раньше.
  const evHref = (e) => (!artifact && pathOf(e) ? pathOf(e) : `#${e.id}`);
  const card = (e) => `
        <li ${attrs(e)}>
          <a class="ev" href="${evHref(e)}" data-id="${e.id}">
            <span class="ev-day" aria-hidden="true"></span>
            <span class="ev-title">${esc(e.display_title ?? e.title)}</span>
            <span class="ev-meta">
              <span class="ev-type">${use(cfg.iconOf(e))}${esc(cfg.typeOf(e, false))}</span>
              <span class="ev-date">${esc(dateShort(e))}</span>
              <span class="ev-time">${isLong(e) ? '' : esc(e.time ?? '')}</span>
              <span class="ev-city">${esc(e.city)}</span>${tagsOf(e)}
            </span>
          </a>
        </li>`;
  // «Главное» — события первого приоритета из таблицы недели: крупнее, с одной строкой о том, что будет.
  const pickCard = (e) => `
        <div class="pcw" ${attrs(e)} hidden><a class="pc" href="${evHref(e)}" data-id="${e.id}">
          <span class="ev-type">${use(cfg.iconOf(e))}${esc(cfg.typeOf(e, false))}</span>
          <span class="pc-title">${esc(e.display_title ?? e.title)}</span>
          ${e.summary ? `<span class="pc-why">${esc(e.summary)}</span>` : ''}
          <span class="pc-foot"><span class="ev-date">${esc(dateShort(e))}</span><span class="ev-city">${esc(e.city)}</span>${tagsOf(e)}</span>
        </a></div>`;
  const toggles = { free: list.some(isFree), ru: list.some(isRu) };

  // Данные для карточки события — только публичные поля.
  const detail = Object.fromEntries(list.map((e) => [e.id, {
    kind: cfg.typeOf(e, true), icon: cfg.iconOf(e), group: cfg.kindOf(e), title: e.display_title ?? e.title, orig: e.display_title && e.display_title !== e.title ? e.title : '', facts: [...facts(e), ...(pathOf(e) ? [['Страница', 'Открыть отдельно', `${artifact ? SITE_URL : ''}${pathOf(e)}`]] : [])],
    // Подробное описание из источников (description), если есть; иначе — строка из таблицы.
    summary: e.description ?? e.summary ?? '', map: mapUrl(e),
    ...(tixOf(e) ? { tix: tixOf(e) } : {}), start: e.date, end: e.end_date ?? e.date, park: (e.tags ?? []).includes('christmas-parks'),
    // Для «В календарь»: время, место одной строкой.
    time: e.time ?? '', endTime: e.end_time ?? '', place: `${e.venue ? `${e.venue}, ` : ''}${e.address && !e.venue ? `${e.address}, ` : ''}${e.city}`,
  }]));

  const html = `<title>${esc(cfg.title)}</title>
  <meta name="claude:viewport-fit-sides" content="cover">
  <meta name="description" content="${esc(cfg.description)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700${proto ? '' : '&family=Unbounded:wght@600;700;800'}${proto ? '&family=Fira+Sans+Extra+Condensed:wght@600;700' : ''}&display=swap">
  <style>${FONT_FB}${TG_CSS}
    /* Вечерний Кипр в декабре: ночное небо, гирлянда, голубой и оранжевый «Гида по Кипру». Сознательно одна тёмная тема.
       Раскладка: заголовок → строка фильтров → один список плиток; карточка события открывается поверх списка. */
    :root {
      color-scheme: dark;
      --night: #0a1120; --card: #111a2e; --card-hi: #16223b; --line: #22304d; --text: #eef3f9; --muted: #9fb0c8;
      --sky: #9fd5f2; --sun: #f26b21; --warm: #ffd38a; --ok: #7ee2b8;
      --gutter: max(16px, env(safe-area-inset-left, 0px));
      --display: "Unbounded", "Onest", system-ui, sans-serif; --body: "Onest", "Onest FB", system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    html { background: var(--night); }
    body { margin: 0; background: var(--night); color: var(--text); font-family: var(--body); font-size: 16px; line-height: 1.5;
      padding-left: var(--gutter); padding-right: max(16px, env(safe-area-inset-right, 0px)); padding-block: 0 40px; }
    body.locked { overflow: hidden; }
    .wrap { max-width: 1240px; margin: 0 auto; }
    .garland { display: block; width: 100%; height: 26px; margin-top: 2px; }
    .bulb { animation: tw 3.2s ease-in-out infinite; } .bulb:nth-child(3n) { animation-delay: .8s; } .bulb:nth-child(3n+1) { animation-delay: 1.7s; }
    @keyframes tw { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }
    @media (prefers-reduced-motion: reduce) { .bulb { animation: none; } }
    header { padding-block: 10px 6px; }
    .kicker { font-size: .78rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--sky); margin: 0; }
    /* Заголовок скромный: экран телефона — для событий, а не для шапки. */
    h1 { font-family: var(--display); font-weight: 800; font-size: clamp(1.5rem, 5vw, 2.1rem); line-height: 1.1; margin: 0; text-wrap: balance; }
    h1 em { font-style: normal; color: var(--warm); }
  
    /* У каждого вида свой цвет: парки — оранжевый, деревни — голубой, зажжение огней — зелёный, ярмарки — жёлтый, остальное — сиреневый. */
    [data-kind="christmas-parks"] { --c: #ffa463; } [data-kind="christmas-villages"] { --c: #8fd0f5; } [data-kind="christmas-lights"] { --c: #6fe3a5; }
    [data-kind="christmas-markets"] { --c: #ffd166; } [data-kind="christmas-other"] { --c: #c4b0ff; }
    /* Группы афиши: музыка — голубой, театр — оранжевый, детям — розовый, мастер-классы — сиреневый,
       фестивали — жёлтый, спорт и прогулки — зелёный, остальное — серо-голубой. */
    [data-kind="g-music"] { --c: #8fd0f5; } [data-kind="g-stage"] { --c: #ffa463; } [data-kind="g-kids"] { --c: #ff9ec4; }
    [data-kind="g-learn"] { --c: #c4b0ff; } [data-kind="g-fest"] { --c: #ffd166; } [data-kind="g-active"] { --c: #6fe3a5; } [data-kind="g-other"] { --c: #a9b8cc; }
    .top { height: 14px; }
    /* Верхняя полоса с разделами: всегда под рукой, при прокрутке остаётся сверху. */
    .topbar { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 12; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding-block: 10px; background: var(--night); border-bottom: 1px solid transparent; }
    .topbar.stuck { border-bottom-color: var(--line); }
    .tb-brand { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--text); text-decoration: none; font-family: var(--display); font-weight: 600; font-size: .86rem; white-space: nowrap; }
    @media (min-width: 640px) { .tb-brand { font-size: .95rem; } }
    .tb-brand svg { flex: none; }
    .tb-search { width: 34px; padding: 0; }
    .cal-b { min-width: 34px; padding-inline: 8px; } .cal-b span:empty { display: none; } .cal-b .ic { color: var(--text); }
    .tb-search .ic { width: 18px; height: 18px; color: var(--text); }
    .tb-search[aria-expanded="true"] { background: var(--text); border-color: var(--text); } .tb-search[aria-expanded="true"] .ic { color: var(--night); }
    @media (max-width: 479px) { .tb-brand span { display: none; } }  /* три вкладки: на телефоне от знака остаётся значок */
    .tabs { display: flex; gap: 3px; padding: 3px; background: var(--card); border: 1px solid var(--line); border-radius: 999px; }
    .tabs a { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; box-sizing: border-box; padding: 7px 10px; border-radius: 999px; color: var(--muted); font: 600 .86rem var(--body); text-decoration: none; white-space: nowrap; }
    @media (min-width: 640px) { .tabs a { padding: 7px 13px; font-size: .9rem; } }
    .tabs a .ic { width: 16px; height: 16px; color: var(--c, var(--sky)); }
    @media (max-width: 419px) { .tabs a .ic { display: none; } }  /* на узком телефоне — только слова, чтобы название не прижималось */
    .tabs a:hover { color: var(--text); }
    .tabs a[aria-current] { background: var(--text); color: var(--night); }
    .tabs a[aria-current] .ic { color: inherit; }
    .tb-brand:focus-visible, .tabs a:focus-visible { outline: 2px solid var(--warm); outline-offset: 2px; }
    .xbanner { display: flex; align-items: center; gap: 12px; margin: 26px 0 0; padding: 12px 16px; border-radius: 16px; text-decoration: none; color: var(--text);
      background: linear-gradient(100deg, #17284a, #0f1a30); border: 1px solid #2b3f66; }
    .xbanner + .xbanner { margin-top: 10px; }
    .xbanner[hidden] { display: none; }
    .xbanner .ic { flex: none; width: 28px; height: 28px; color: #6fe3a5; }
    .xbanner.to-afisha .ic { color: var(--sky); }
    .xbanner b { display: block; font-family: var(--display); font-weight: 700; font-size: 1rem; }
    .xbanner small { display: block; color: var(--muted); font-size: .86rem; }
    @media (max-width: 479px) { .xbanner { padding: 10px 14px; } .xbanner small { display: none; } .xbanner .ic { width: 24px; height: 24px; } }
    .xbanner .go { margin-left: auto; color: var(--warm); font-size: 1.3rem; }
    .xbanner:hover { border-color: #3d5689; }
    .fnav { display: flex; flex-wrap: wrap; gap: 0 20px; } .fnav a, .fnav span { padding: 9px 0; }
    .fnav a { color: var(--sky); text-underline-offset: 3px; } .fnav span { color: var(--text); }
  
    /* Фильтры — как на больших афишах: поиск, лента дней на две недели, ряд видов кнопками, район и переключатели.
       Всё видно сразу; выпадающий список остался только у района — районов мало, и его меняют реже всего. */
    .fbar { position: sticky; top: calc(env(safe-area-inset-top, 0px) + var(--tbh, 60px)); z-index: 11; display: grid; gap: 8px; padding-block: 10px; background: var(--night);
      margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); border-bottom: 1px solid transparent; }
    .fbar.stuck { border-bottom-color: var(--line); box-shadow: 0 10px 18px -14px rgba(0, 0, 0, .8); }
    .fbar .strip { margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); gap: 5px; }
    .sep { flex: none; width: 1px; align-self: stretch; margin: 6px 2px; background: var(--line); }
    .search { position: relative; display: flex; align-items: center; }
    .search[hidden] { display: none; }
    .search .ic { position: absolute; left: 14px; width: 18px; height: 18px; color: var(--muted); pointer-events: none; }
    .search input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 10px 44px 10px 42px; border-radius: 999px; border: 1px solid var(--line);
      background: var(--card); color: var(--text); font: 500 16px var(--body); -webkit-appearance: none; appearance: none; }
    .search input::placeholder { color: var(--muted); }
    .search input:focus { outline: 2px solid var(--warm); outline-offset: 1px; }
    .search input::-webkit-search-cancel-button { display: none; }
    .q-clear { position: absolute; right: 6px; width: 34px; height: 34px; border-radius: 999px; border: 0; background: transparent; color: var(--muted); font-size: 1.3rem; line-height: 1; cursor: pointer; }
    .q-clear[hidden] { display: none; }
    /* Ленты на телефоне прокручиваются вбок и уходят под край экрана — так видно, что дальше есть ещё. */
    .strip { display: flex; gap: 6px; overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); scroll-padding-inline: var(--gutter); }
    .strip::-webkit-scrollbar { display: none; }
    @media (min-width: 1272px) { .strip { margin-inline: 0; padding-inline: 0; } }
    /* На компьютере прокрутка вбок неудобна — дни и виды переносятся на следующую строку. */
    @media (min-width: 900px) { .fbar .strip { flex-wrap: wrap; overflow: visible; margin-inline: 0; padding-inline: 0; gap: 5px; } .chip { padding-inline: 9px; } .tb-search { padding: 0; } .sep { margin-inline: 1px; } }
    .chip { flex: none; position: relative; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 36px; box-sizing: border-box; padding: 6px 10px;
      border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 .86rem var(--body); white-space: nowrap; cursor: pointer; }
    .chip.x { color: var(--sky); background: transparent; }
    .chip.x[hidden] { display: none; }
    .chip:hover { border-color: #3a4d74; }
    .chip .ic { width: 17px; height: 17px; color: var(--c, var(--sky)); }
    .chip[aria-pressed="true"] { background: var(--c, var(--text)); border-color: var(--c, var(--text)); color: var(--night); }
    .chip[aria-pressed="true"] .ic { color: inherit; }
    .chip:focus-visible { outline: 2px solid var(--warm); outline-offset: 2px; }
    /* День в ленте одной строкой: «Сегодня», «Завтра», «пн 23»; выходные — тёплым. */
    .day { font-variant-numeric: tabular-nums; }
    .day small { font-weight: 500; color: var(--muted); margin-right: 1px; }
    .day.we small { color: var(--warm); }
    .day[aria-pressed="true"] small { color: inherit; }
    .chip.tg[aria-pressed="true"] { --c: var(--ok); }
    .chip.tg.ru[aria-pressed="true"] { --c: var(--sky); }
    .row2 { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .pick { gap: 4px; padding-right: 9px; }
    .pick:hover { border-color: #3a4d74; }
    .pick select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; font-size: 16px; border: 0; appearance: none; }
    .pick .chev { flex: none; width: 15px; height: 15px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; opacity: .7; }
    .pick .ic { width: 17px; height: 17px; color: var(--sky); }
    .pick.on { background: var(--text); border-color: var(--text); color: var(--night); } .pick.on .ic { color: inherit; }
    .pick:focus-within { outline: 2px solid var(--warm); outline-offset: 2px; }
    .clear { font: 600 .9rem var(--body); color: var(--sky); background: none; border: 0; padding: 8px 4px; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .clear[hidden] { display: none; }
    /* Свой календарь для «Выбрать дату…»: одинаково работает на компьютере, телефоне и внутри чужой рамки. */
    .cal { position: absolute; top: calc(100% + 8px); left: 0; z-index: 15; width: 300px; max-width: 100%; box-sizing: border-box; padding: 12px;
      background: var(--card); border: 1px solid var(--line); border-radius: 16px; box-shadow: 0 14px 34px rgba(0, 0, 0, .5); }
    .cal[hidden] { display: none; }
    .cal-h { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; font-weight: 700; }
    .cal-nav { width: 36px; height: 36px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font-size: 1.25rem; line-height: 1; cursor: pointer; }
    .cal-nav:disabled { opacity: .3; cursor: default; }
    .cal-g { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; text-align: center; }
    .cal-g .wd { font-size: .74rem; color: var(--muted); padding: 2px 0 4px; }
    .cal-g button { position: relative; height: 38px; border: 0; border-radius: 10px; background: transparent; color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .cal-g button:hover:not(:disabled) { background: var(--card-hi); }
    .cal-g button:disabled { color: #4a5875; cursor: default; }
    .cal-g button.today { box-shadow: inset 0 0 0 1px var(--sky); }
    .cal-g button.has::after { content: ""; position: absolute; left: 50%; bottom: 4px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--warm); }
    .cal-g button.sel { background: var(--text); color: var(--night); }
    .cal-nav:focus-visible, .cal-g button:focus-visible { outline: 2px solid var(--warm); outline-offset: 1px; }
  
    /* Заголовок над списком: что показано и сколько. */
    .lhead { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 26px 0 12px; }
    .lhead h2 { font-family: var(--display); font-weight: 700; font-size: 1.12rem; line-height: 1.2; margin: 0; }
    .vw { display: inline-flex; gap: 2px; padding: 3px; border: 1px solid var(--line); border-radius: 999px; background: var(--card); align-self: center; } #count { margin-left: auto; }
    .vw button { min-height: 34px; padding: 6px 13px; border: 0; border-radius: 999px; background: transparent; color: var(--muted); font: 600 .88rem var(--body); cursor: pointer; } .vw button[aria-pressed="true"] { background: var(--text); color: #fff; } .vw button:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    .vw .vp { display: inline-flex; align-items: center; gap: 5px; } .vp svg { width: 15px; height: 15px; fill: #AD2E68; } .vw .vp[aria-pressed="true"] svg { fill: #fff; }
    @media (max-width: 560px) { .lhead:has(.vw) { flex-wrap: wrap; } .vw { flex: 1 0 100%; box-sizing: border-box; } .vw button { flex: 1; min-height: 38px; } .vw .vp { justify-content: center; } }
    #plan-n:empty { display: none; } #plan-n { min-width: 20px; box-sizing: border-box; padding: 1px 6px; border-radius: 999px; background: #AD2E68; color: #fff; font-size: .8rem; text-align: center; } .vw .vp[aria-pressed="true"] #plan-n { background: #fff; color: #13263B; }
    .hv { position: absolute; right: -8px; top: 8px; width: 44px; height: 44px; border: 0; background: none; padding: 0; display: grid; place-items: center; cursor: pointer; } .hv svg, .fav svg { width: 22px; height: 22px; fill: none; stroke: #8FA0AC; stroke-width: 1.8; } .hv[aria-pressed="true"] svg, .fav[aria-pressed="true"] svg { fill: #AD2E68; stroke: #AD2E68; } .hv:hover svg { stroke: #AD2E68; } .hv:focus-visible { outline: 2px solid var(--copper); outline-offset: -4px; border-radius: 12px; }
    .fav svg { width: 18px; height: 18px; stroke: currentColor; } .evs > li:has(.hv) { position: relative; } .evs > li:has(.hv) .ev { padding-right: 40px; }
    .planb { margin: 0 0 14px; padding: 14px 16px; border-radius: 14px; background: #FBEFF4; } .planb[hidden] { display: none; } .planb p { margin: 0 0 10px; } .planb div { display: flex; flex-wrap: wrap; gap: 8px; } .planb .go { background: #AD2E68; border-color: #AD2E68; color: #fff; } .planb .chip[hidden] { display: none; }
    .emw { position: relative; margin: 0 0 6px; } .emw[hidden] { display: none; } .onmap #list { display: none; }
    .emap { height: min(68vh, 560px); min-height: 360px; border-radius: 16px; overflow: hidden; border: 1px solid var(--line); background: #E8EEF0; }
    .emap-p { position: absolute; left: 8px; right: 8px; top: 8px; max-height: 46%; overflow: auto; background: var(--card); border: 1px solid var(--line); border-radius: 14px; box-shadow: 0 6px 24px rgba(19, 38, 59, .18); z-index: 3; } .emap-p[hidden] { display: none; }
    @media (max-width: 520px) { .emap { height: 400px; } }
    @media (min-width: 760px) { .emap-p { right: auto; width: 340px; max-height: calc(100% - 90px); } }
    .mp-h { position: sticky; top: 0; display: flex; align-items: baseline; gap: 8px; padding: 12px 8px 8px 14px; background: var(--card); } .mp-h b { font: 700 1.2rem/1.15 var(--display); } .mp-h span { color: var(--muted); font-size: .88rem; }
    .mp-h button { margin-left: auto; align-self: center; width: 36px; height: 36px; border: 0; background: none; color: var(--text); font: 500 1.5rem/1 var(--body); cursor: pointer; } .emap-p p { margin: 0; padding: 0 14px 8px; color: var(--muted); font-size: .85rem; }
    .emap-p ul { list-style: none; margin: 0; padding: 0; } .emap-p li { border-top: 1px solid var(--line); } .mev { display: grid; gap: 2px; padding: 10px 14px; color: var(--text); text-decoration: none; } .mev small { color: var(--copper); font-weight: 600; font-size: .85rem; } .mev b { font-weight: 600; line-height: 1.3; } .mev:hover b { text-decoration: underline; text-underline-offset: 3px; }
    .emap-f { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 10px 0 0; } .emap-f p { flex: 1; min-width: 220px; margin: 0; color: var(--muted); font-size: .88rem; } .me { width: 16px; height: 16px; border-radius: 50%; background: #1F5FA3; border: 3px solid #fff; box-shadow: 0 0 0 2px #1F5FA3; }
    .lhead #count, .lhead #picks-when { flex: none; color: var(--muted); font-size: .88rem; font-variant-numeric: tabular-nums; }
    /* «Главное» — первый приоритет из таблицы недели: крупные карточки лентой (на компьютере — сеткой по три). */
    .picks[hidden] { display: none; }
    /* Пока скрипт не выбрал «Главное», место под карточки занято: иначе всё ниже прыгает при загрузке (CLS, DEC-W90). */
    .picks.pending .strip { min-height: 259px; } @media (min-width: 900px) { .picks.pending .strip { min-height: 400px; } }
    .picks .strip { gap: 10px; padding-bottom: 2px; scroll-snap-type: x mandatory; }
    .pcw { position: relative; display: flex; flex: none; width: min(80vw, 300px); scroll-snap-align: start; box-sizing: border-box; } .pcw[hidden] { display: none; } .pcw .hv { right: 4px; top: 6px; } .pcw .ev-type { padding-right: 36px; }
    .pc { flex: 1; min-width: 0; box-sizing: border-box; display: flex; flex-direction: column; gap: 9px; padding: 16px 16px 15px;
      border-radius: 18px; color: inherit; text-decoration: none;
      background: linear-gradient(165deg, color-mix(in srgb, var(--c) 28%, var(--night)), color-mix(in srgb, var(--c) 9%, var(--night)) 72%);
      border: 1px solid color-mix(in srgb, var(--c) 52%, var(--night)); transition: border-color .15s; }
    .pc:hover { border-color: var(--c); }
    .pc-title { font-family: var(--display); font-weight: 700; font-size: 1.04rem; line-height: 1.28; text-wrap: balance; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .pc-why { color: #cfdae7; font-size: .88rem; line-height: 1.42; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .pc-foot { margin-top: auto; display: grid; gap: 2px; padding-top: 4px; }
    /* На компьютере «Главное» — тоже лента по три карточки со стрелками (раньше сетка из 6, остальное было не долистать). */
    @media (min-width: 900px) { .picks .strip { margin-inline: 0; padding-inline: 0; scroll-padding-inline: 0; } .pcw { width: calc((100% - 20px) / 3); } }
    .picks .lhead { justify-content: flex-start; gap: 12px; } #picks-when { margin-left: auto; }
    .pk-nav { display: none; gap: 6px; } @media (min-width: 900px) { .pk-nav { display: inline-flex; } }
    .pk-nav button { width: 34px; height: 34px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 1.1rem/1 var(--body); cursor: pointer; }
    .pk-nav button:disabled { opacity: .35; cursor: default; }
    .ev-tags { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 3px; }
    .tag { font-size: .72rem; font-weight: 700; line-height: 1.5; padding: 1px 7px; border-radius: 999px; background: color-mix(in srgb, var(--ok) 15%, transparent); color: var(--ok); }
    .tag.ru { background: color-mix(in srgb, var(--sky) 15%, transparent); color: var(--sky); }
    #list { margin-top: 0; }
    .more { display: block; width: 100%; max-width: 340px; margin: 14px auto 0; padding: 11px 16px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .more[hidden] { display: none; }
    .more:hover { border-color: #3a4d74; background: var(--card); }
    .empty { margin: 12px 0 0; color: var(--muted); }
    .empty button { font: 600 1rem var(--body); color: var(--sky); background: none; border: 0; padding: 0; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  
    /* Плитки одного размера: название без хвоста (до 3 строк), под ним тип, даты, город. 2 в ряд на телефоне, 3–4 на компьютере. */
    .evs { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); grid-auto-rows: 1fr; }
    @media (min-width: 640px) { .evs { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; } }
    @media (min-width: 900px) { .evs { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    .evs > li { display: flex; }
    .evs > li[hidden] { display: none; }
    /* Пока скрипт не отработал – первые 12 строк, дальше только отмеченные .v; без скрипта видны все. */
    .js .evs:not(.on) > li:nth-child(n + 13), .js .evs.on > li:not(.v) { display: none; }
    /* Включён фильтр или поиск – ссылки на подборки между ним и результатом не нужны (DEC-W156). */
    .flt #fbar ~ .xbanner { display: none; }
    .ev { box-sizing: border-box; flex: 1; display: flex; flex-direction: column; gap: 12px; min-width: 0; padding: 13px 12px 12px; background: color-mix(in srgb, var(--c) 13%, var(--night)); border: 1px solid color-mix(in srgb, var(--c) 42%, var(--night)); border-radius: 16px; color: inherit; text-decoration: none; transition: border-color .15s, background .15s; }
    @media (min-width: 640px) { .ev { padding: 15px 14px 14px; } }
    .ev:hover { border-color: var(--c); background: color-mix(in srgb, var(--c) 20%, var(--night)); }
    .ev-title { flex: 1; font-weight: 650; font-size: .95rem; line-height: 1.3; overflow-wrap: anywhere; hyphens: auto; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    /* Переносы с дефисом нужны только в узкой колонке телефона; на компьютере слова целиком. */
    @media (min-width: 640px) { .ev-title { font-size: 1rem; hyphens: manual; overflow-wrap: break-word; } }
    .ev-meta { display: grid; gap: 3px; min-width: 0; }
    .ev-meta > span { overflow-wrap: anywhere; }
    .ic { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
    .ev-type { display: flex; align-items: center; gap: 6px; font-size: .82rem; font-weight: 700; color: var(--c); }
    .ev-type .ic { width: 20px; height: 20px; }
    .ev-day, .ev-time { display: none; }
    .ev-date { font-size: .88rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .ev-city { font-size: .86rem; color: var(--muted); }
    .xbanner:focus-visible, .fnav a:focus-visible, .ev:focus-visible, .pc:focus-visible, .s-rel a:focus-visible, .clear:focus-visible, .more:focus-visible, .empty button:focus-visible, .sheet button:focus-visible, .sheet a:focus-visible { outline: 2px solid var(--warm); outline-offset: 2px; }
  
    /* Карточка события */
    .shade[hidden] { display: none; }
    .shade { position: fixed; inset: 0; z-index: 20; background: rgba(4, 8, 16, .66); display: flex; align-items: flex-end; justify-content: center; }
    .sheet { position: relative; width: 100%; max-width: 620px; max-height: calc(100% - 40px); overflow: auto; background: var(--card); border: 1px solid var(--line);
      border-radius: 22px 22px 0 0; padding: 22px max(20px, env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) max(20px, env(safe-area-inset-left, 0px)); display: grid; gap: 12px; }
    @media (min-width: 700px) { .shade { align-items: center; } .sheet { border-radius: 22px; padding: 26px 28px; } }
    .close { position: absolute; top: 12px; right: 12px; width: 38px; height: 38px; border-radius: 999px; border: 1px solid var(--line); background: var(--night); color: var(--text); font-size: 1.3rem; line-height: 1; cursor: pointer; }
    .s-kind { display: flex; align-items: center; gap: 8px; font-size: .76rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--c, var(--sky)); padding-right: 44px; }
    .sheet h2 { font-family: var(--display); font-weight: 700; font-size: 1.35rem; line-height: 1.2; margin: 0; padding-right: 36px; text-wrap: balance; }
    .s-orig { margin: -6px 0 0; color: var(--muted); font-size: .9rem; }
    .s-status { justify-self: start; font-size: .8rem; font-weight: 700; padding: 3px 10px; border-radius: 999px; background: color-mix(in srgb, var(--sun) 20%, transparent); color: #ffb488; }
    .s-status.now { background: color-mix(in srgb, var(--ok) 16%, transparent); color: var(--ok); }
    .s-facts { margin: 0; display: grid; gap: 8px; }
    .s-facts div { display: grid; grid-template-columns: 92px minmax(0, 1fr); gap: 10px; }
    .s-facts dt { color: var(--muted); font-size: .9rem; } .s-facts dd { margin: 0; }
    .s-facts a { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
    .s-summary { margin: 0; color: #d6e0ec; }
    .s-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
    .s-map { display: inline-flex; align-items: center; gap: 8px; padding: 11px 18px; border-radius: 999px; background: var(--warm); color: #1c1300; font-weight: 700; text-decoration: none; }
    .s-btn { display: inline-flex; align-items: center; gap: 8px; padding: 10px 16px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .s-btn:hover { border-color: #3a4d74; background: var(--card-hi); }
    .s-btn .ic { width: 18px; height: 18px; }
    .s-btn[hidden], .s-map[hidden] { display: none; }
    /* «В эти дни рядом» — чтобы из карточки можно было перейти к соседнему событию, не возвращаясь к списку. */
    .s-rel { display: grid; gap: 2px; margin-top: 6px; padding-top: 14px; border-top: 1px solid var(--line); }
    .s-rel[hidden] { display: none; }
    .s-rel h3 { margin: 0 0 6px; font-size: .76rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--muted); }
    .s-rel a { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 2px 10px; align-items: start; padding: 8px 0; color: var(--text); text-decoration: none; }
    .s-rel a .ic { width: 20px; height: 20px; color: var(--c); margin-top: 1px; }
    .s-rel a b { font-weight: 600; } .s-rel a small { grid-column: 2; color: var(--muted); font-size: .86rem; }
    .s-rel a:hover b { text-decoration: underline; text-underline-offset: 3px; }
    .toast { position: fixed; left: 50%; bottom: calc(22px + env(safe-area-inset-bottom, 0px)); transform: translateX(-50%); z-index: 30; padding: 10px 18px; border-radius: 999px;
      background: var(--text); color: var(--night); font-weight: 600; box-shadow: 0 10px 30px rgba(0, 0, 0, .45); }
    .toast[hidden] { display: none; }
  
    footer { margin-top: 34px; padding-top: 18px; border-top: 1px solid var(--line); color: var(--muted); font-size: .9rem; display: grid; gap: 8px; }
    .brand { display: inline-flex; align-items: center; gap: 8px; font-family: var(--display); font-weight: 600; color: var(--text); }
${proto ? PROTO_CSS : ''}  </style>
  
  ${sprite(list.map(cfg.iconOf))}
  <div class="wrap" lang="ru">
  <nav class="topbar" aria-label="Разделы">
    <a class="tb-brand" aria-label="City Compas" href="${artifact ? AFISHA.artifactUrl + '" target="_blank" rel="noopener' : LANG === 'en' ? '/en/' : '/'}"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">${MARK}</svg><span>${esc(SITE_NAME)}</span></a>
    <div class="tabs">${NAV.map((p) => p === cfg || p === cfg.navAs
      ? `<a href="${p === cfg ? '#' : p.path}" aria-current="page" data-kind="${p === XMAS || p.tabIcon === 'tree' ? 'christmas-lights' : ''}">${svg(p.tabIcon)}${esc(p.tab)}</a>`
      : `<a href="${artifact ? (p.artifactUrl ?? SITE_URL + p.path) + '" target="_blank" rel="noopener' : p.path}" data-kind="${p === XMAS || p.tabIcon === 'tree' ? 'christmas-lights' : ''}">${svg(p.tabIcon)}${esc(p.tab)}</a>`).join('')}</div>
  </nav>
  <main>
  ${cfg.garland ? GARLAND : ''}  <header>${cfg.navAs ? `
      <a class="back" href="${artifact ? (cfg.navAs.artifactUrl ?? SITE_URL + cfg.navAs.path) + '" target="_blank" rel="noopener' : cfg.navAs.path}">← ${esc(cfg.navAs.nav)}</a>` : ''}
      <h1>${proto ? cfg.h1.replace(/<\/?em>/g, '') : cfg.h1}</h1>${cfg.lead ? `
      <p class="lead">${esc(cfg.lead)}</p>` : ''}${cfg.jump && !artifact ? `
      ${cfg.jump}` : ''}
    </header>
  ${cfg.top ? (proto ? cfg.top(artifact).replaceAll('<span class="go" aria-hidden="true">→</span>', '') : cfg.top(artifact)) : ''}
    <!-- Фильтры: две строки, прилипают под верхней полосой. Дни; район, «Бесплатно», «На русском» и виды. Поиск — по значку лупы. -->
    <div class="fbar" id="fbar" role="group" aria-label="Фильтры">
      <div class="search" id="searchrow" hidden>${svg('search')}<input id="f-q" type="search" placeholder="Название, место или город" autocomplete="off" enterkeyhint="search" aria-label="Поиск по афише"><button type="button" class="q-clear" id="q-clear" aria-label="Очистить поиск" hidden>×</button></div>
      <div class="strip" id="days" role="group" aria-label="Когда"><button type="button" class="chip tb-search" id="tb-search" aria-label="Поиск" aria-expanded="false" aria-controls="searchrow">${svg('search')}</button></div>
      <div class="strip" id="opts" role="group" aria-label="Где и что">
        <button type="button" class="chip x" id="clear" aria-label="Сбросить фильтры" hidden>× Сбросить</button>
        <label class="chip pick">${svg('pin')}<span class="pick-t">Весь Кипр</span>${CHEV}<select id="f-reg" aria-label="Где"><option value="">Весь Кипр</option>${regions.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select></label>${toggles.free ? `
        <button type="button" class="chip tg" id="f-free" aria-pressed="false">Бесплатно</button>` : ''}
        <span class="sep" aria-hidden="true"></span>${cols ? cols.map((c) => `
        <button type="button" class="chip" data-c="${c.t}" aria-pressed="false">${svg(c.icon)}${esc(c.label)}<small class="n"></small></button>`).join('') : kinds.map((k) => `
        <button type="button" class="chip" data-k="${k.t}" data-kind="${k.t}" aria-pressed="false">${svg(k.icon)}${esc(k.label)}</button>`).join('')}
      </div>
      <div class="cal" id="cal" role="dialog" aria-label="Выберите дату" hidden>
        <div class="cal-h"><button type="button" class="cal-nav" id="cal-prev" aria-label="Предыдущий месяц">‹</button><b id="cal-m"></b><button type="button" class="cal-nav" id="cal-next" aria-label="Следующий месяц">›</button></div>
        <div class="cal-g" id="cal-g"></div>
      </div>
    </div>

    <section class="picks${list.some(isPick) ? ' pending" ' : '" hidden '}id="picks" aria-labelledby="picks-h">
      <div class="lhead"><h2 id="picks-h">Главное</h2><span id="picks-when"></span><span class="pk-nav"><button type="button" id="pk-prev" aria-label="Назад">‹</button><button type="button" id="pk-next" aria-label="Дальше">›</button></span></div>
      <div class="strip" id="pcs">${list.filter(isPick).map(pickCard).join('')}
      </div>
    </section>

  ${cfg.banner ? (proto ? cfg.banner(artifact).replaceAll('<span class="go" aria-hidden="true">→</span>', '') : cfg.banner(artifact)) : ''}
    <div class="lhead"><h2 id="list-h">Все события</h2><span id="count" aria-live="polite"></span>${artifact ? '' : '<span class="vw" role="group" aria-label="Вид"><button type="button" id="v-list" aria-pressed="true">Список</button><button type="button" id="v-map" aria-pressed="false">Карта</button><button type="button" id="v-plan" class="vp" aria-pressed="false" ><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C5.7 15.6 3 12.4 3 8.9 3 6.2 5.1 4.2 7.7 4.200c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.6 0 4.7 2 4.7 4.7 0 3.5-2.7 6.7-9 11.400z"/></svg><span>План</span><span id="plan-n"></span></button></span>'}</div>${artifact ? '' : `
    <div class="planb" id="planb" hidden><p id="plan-t"></p><div><button type="button" class="chip go" id="plan-s"></button><button type="button" class="chip" id="plan-a" hidden>Сохранить всё себе</button><button type="button" class="chip" id="plan-c" hidden>Очистить план</button></div></div>
    <div class="emw" id="emw" hidden>
      <div class="emap" id="emap" role="region" aria-label="Карта событий"></div>
      <div class="emap-p" id="emap-p" hidden></div>
      <div class="emap-f"><button type="button" class="chip" id="emap-n">${svg('pin')}Рядом со мной</button><p id="emap-h" aria-live="polite"></p></div>
    </div>`}
    <div id="list"><script>document.documentElement.classList.add('js')</script>
      <ul class="evs" id="evs">${list.map(card).join('')}
      </ul>
      <button type="button" class="more" id="more" hidden></button>
      <button type="button" class="more" id="all" hidden></button>
      <p class="empty" id="empty" hidden>Ничего не нашлось. <button type="button" id="reset">Сбросить фильтры</button></p>
    </div>${artifact || LANG === 'en' ? '' : `
    ${TG_ROW}`}${cfg.after ? `
    <p class="after">${cfg.after}</p>` : ''}${cfg.extra && !artifact ? `
    ${cfg.extra()}` : ''}

  </main>
    <footer>
      <span class="brand"><svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">${MARK}</svg>${esc(SITE_NAME)}</span>
      <span>${esc(SITE_NAME)}: гид по Кипру. Всё о Кипре в одном месте.</span>${artifact ? '' : `
      <nav class="fnav" aria-label="Разделы сайта">${NAV.map((p) => p === cfg ? `<span>${esc(p.nav)}</span>` : `<a href="${p.path}">${esc(p.nav)}</a>`).join('')}</nav>
      <nav class="fnav" aria-label="Популярное">${FOOT_LINKS.filter(([h]) => h !== cfg.path).map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join('')}${LANG === 'en' ? '<a href="/en/about/">About</a>' : `<a href="/about/">О проекте</a>${TG_FOOT}`}</nav>`}
    </footer>
  </div>
  
  <div class="shade" id="shade" hidden>
    <div class="sheet" id="sheet" role="dialog" aria-modal="true" aria-labelledby="s-title">
      <button type="button" class="close" id="s-close" aria-label="Закрыть">×</button>
      <span class="s-kind" id="s-kind"></span>
      <h2 id="s-title"></h2>
      <p class="s-orig" id="s-orig" hidden></p>
      <span class="s-status" id="s-status" hidden></span>
      <dl class="s-facts" id="s-facts"></dl>
      <p class="s-summary" id="s-summary"></p>
      <div class="s-actions">
        <a class="s-map" id="s-tix" href="#" target="_blank" rel="noopener" hidden>Билеты ↗</a>
        <a class="s-map" id="s-map" href="#" target="_blank" rel="noopener">Открыть на карте ↗</a>
        <button type="button" class="s-btn" id="s-share">${svg('share')}Поделиться</button>${artifact ? '' : `
        <button type="button" class="s-btn" id="s-cal">${svg('plus')}В календарь</button>
        <button type="button" class="s-btn fav" id="s-fav" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C5.7 15.6 3 12.4 3 8.9 3 6.2 5.1 4.2 7.7 4.200c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.6 0 4.7 2 4.7 4.7 0 3.5-2.7 6.7-9 11.400z"/></svg><span>В план</span></button>`}
      </div>
      <div class="s-rel" id="s-rel" hidden></div>
    </div>
  </div>
  <div class="toast" id="toast" role="status" hidden></div>
  
  <script>
    (function () {
      var DATA = ${artifact ? JSON.stringify(detail) : `/*DATA*/${JSON.stringify(detail)}/*ATAD*/`};
      var MON = ${JSON.stringify(MON_FULL)}, MON_S = ${JSON.stringify(MON)}, WD = ${JSON.stringify(WD)};
      var ICONS = ${JSON.stringify(Object.fromEntries(Object.keys(ICONS).map((k) => [k, svg(k)])))}, KIND_ICON = ${JSON.stringify(Object.fromEntries(cfg.kinds.map((k) => [k.t, k.icon])))};
      var SHARE = ${JSON.stringify(SITE_URL + cfg.path)};
      var DAYS = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];
      var today;
      try { today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Nicosia' }).format(new Date()); } catch (e) { today = new Date().toISOString().slice(0, 10); }
      var d = function (iso) { return new Date(iso + 'T12:00:00Z'); };
      var plus = function (iso, n) { return new Date(d(iso).getTime() + n * 86400000).toISOString().slice(0, 10); };
      var human = function (iso) { return d(iso).getUTCDate() + ' ' + MON[d(iso).getUTCMonth()]; };
      var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
      var el = function (id) { return document.getElementById(id); };
      var tomorrow = plus(today, 1);
  
      // Статус парка в карточке события: работает до… / откроется…
      var status = function (x) {
        if (!x.park || x.end < today) return null;
        if (x.start > today) {
          var n = Math.round((d(x.start) - d(today)) / 86400000);
          return { text: n === 1 ? 'Откроется завтра' : n < 7 ? 'Откроется ' + DAYS[d(x.start).getUTCDay()] : 'Откроется ' + human(x.start), now: false };
        }
        return { text: x.end === today ? 'Сегодня последний день' : 'Работает до ' + human(x.end), now: true };
      };
  
      // Полоса с разделами получает нижнюю линию, когда страницу прокрутили.
      var bar = document.querySelector('.topbar');
      var fbar = el('fbar');
      var setTb = function () { if (bar) document.documentElement.style.setProperty('--tbh', bar.offsetHeight + 'px'); };
      setTb(); window.addEventListener('resize', setTb);
      if (bar) { var onScroll = function () { bar.classList.toggle('stuck', window.scrollY > 4); if (fbar) fbar.classList.toggle('stuck', fbar.getBoundingClientRect().top <= bar.offsetHeight + 1 && window.scrollY > 4); }; window.addEventListener('scroll', onScroll, { passive: true }); onScroll(); }
      all('.tabs a[aria-current][href="#"]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }); });
      // Прошедшее убираем; баннер Рождества — до конца сезона.
      all('.xbanner').forEach(function (b) { b.hidden = b.dataset.until < today || (b.dataset.from || '') > today; });
      all('#evs > li, .pcw').forEach(function (n) { if (n.dataset.end < today) n.remove(); });
      // Сегодняшнее, что уже закончилось, тоже убираем: по времени окончания, а если его нет — через 2 часа после начала.
      // Через полночь (23:00–02:00) не убираем до конца дня.
      var pad2 = function (n) { return (n < 10 ? '0' : '') + n; };
      var nowHM = function () {
        try { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); }
        catch (e) { var t = new Date(); return pad2(t.getHours()) + ':' + pad2(t.getMinutes()); }
      };
      var addH = function (hm, h) { var p = hm.split(':'), m = +p[0] * 60 + +p[1] + h * 60; return m >= 1440 ? '24:00' : pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); };
      var endHM = function (x) { return x.et && x.et > x.time ? x.et : x.et ? '24:00' : addH(x.time, 2); };
      var over = function (x) { return !x.long && x.start === today && !!x.time && nowHM() >= endHM(x); };
      var running = function (x) { return !x.long && x.start === today && !!x.time && x.time <= nowHM() && !over(x); };
      all('#evs > li, .pcw').forEach(function (n) { if (over(n.dataset)) n.remove(); });
      var items = all('#evs > li'), list = el('evs'), pcs = all('.pcw'), byId = {}, onScreen = [];
      items.concat(pcs).forEach(function (n) { n.x = Object.assign({}, n.dataset); });
      items.forEach(function (li) { byId[li.dataset.id] = li; });

      var shortD = function (iso) { return d(iso).getUTCDate() + ' ' + MON_S[d(iso).getUTCMonth()]; };
      var dayLabel = function (iso) { return WD[d(iso).getUTCDay()] + ', ' + shortD(iso); };
      var span = function (a) {
        var x = a[0], y = a[a.length - 1];
        if (x === y) return dayLabel(x);
        return d(x).getUTCMonth() === d(y).getUTCMonth() ? d(x).getUTCDate() + '–' + shortD(y) : shortD(x) + ' – ' + shortD(y);
      };
      var plural = function (n, one, few, many) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
      // Ближайшие выходные начиная с дня iso; в воскресенье — только оно.
      var weekend = function (iso) { var wd = d(iso).getUTCDay(); if (wd === 0) return [iso]; var sat = plus(iso, 6 - wd); return [sat, plus(sat, 1)]; };
      var seasonEnd = items.reduce(function (m, li) { return li.x.end > m ? li.x.end : m; }, today);
      var we1 = weekend(today);

      // Даты на плитках словами, как на больших афишах: «Сегодня, 20:00», «Завтра», «сб, 28 ноя, 19:30»;
      // у долгого события, которое уже идёт, — «до 17 янв».
      var whenLabel = function (x) {
        if (x.long) return x.start > today ? null : x.end === today ? 'Последний день' : 'до ' + shortD(x.end);
        if (running(x)) return x.et && x.et > x.time ? 'Идёт сейчас, до ' + x.et : 'Идёт сейчас, с ' + x.time;
        return (x.start === today ? 'Сегодня' : x.start === tomorrow ? 'Завтра' : dayLabel(x.start)) + (x.time ? ', ' + x.time : '');
      };
      var labels = function () { onScreen.concat(pcs).forEach(function (n) { var w = whenLabel(n.x), t = n.querySelector('.ev-date'); if (w && t) t.textContent = w; }); };
      labels();

      // «Когда» — лента дней на две недели вперёд (как у Яндекс Афиши): все дни, выходные, каждый день, другая дата из календаря.
      var daysEl = el('days'), MONTH0 = today.slice(5, 7);
      var chip = function (v, html, cls, label) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (cls ? ' ' + cls : ''); b.dataset.v = v;
        b.setAttribute('aria-pressed', 'false'); b.innerHTML = html; if (label) b.setAttribute('aria-label', label); daysEl.appendChild(b); return b;
      };
      // Четыре кнопки, как на обычных афишах: «Сегодня», «Завтра», «Выходные», «Дата» (любой день — в календаре).
      // Повторное нажатие снимает выбор — это и есть «все дни».
      var PERIODS = {};
      PERIODS['d:' + today] = [today]; chip('d:' + today, 'Сегодня', '', 'Сегодня, ' + dayLabel(today));
      if (tomorrow <= seasonEnd) { PERIODS['d:' + tomorrow] = [tomorrow]; chip('d:' + tomorrow, 'Завтра', '', 'Завтра, ' + dayLabel(tomorrow)); }
      if (we1[0] <= seasonEnd && d(today).getUTCDay() !== 0) { PERIODS.we = we1; chip('we', 'Выходные', '', 'Выходные, ' + span(we1)); }
      // Календарь — значком, как поиск; когда выбран день — на кнопке его дата.
      var other = chip('pick', ICONS.calendar + '<span></span>', 'cal-b', 'Выбрать дату');

      var LAYERS = ${!!cfg.collections}, state = { v: '', days: null, reg: '', kind: '', q: '', free: false, ru: false, cs: [], all: false }, shown = 0;
      // Подборки из адреса: ?c=deti,stage (WEB-128).
      try { var qc = new URLSearchParams(location.search).get('c'); if (qc) state.cs = qc.split(',').filter(Boolean); } catch (e) {}
      // Вид «Карта» (DEC-W161): ?view=map; скрипт карты грузится при первом открытии.
      var onMap = false, mapTag = null; try { onMap = !!el('v-map') && new URLSearchParams(location.search).get('view') === 'map'; } catch (e) {}
      function drawMap(vis) {
        var last = plus(today, 6), near = !state.days && !state.q, l = near ? vis.filter(function (n) { return effDay(n) <= last; }) : vis;
        var data = { url: MAP_URL, range: near ? span([today, last]) : '', key: [state.v, state.reg, state.kind, state.q, state.free, state.cs.join()].join('|'), list: l.map(function (n) { var t = n.querySelector('.ev-title'); return { id: n.x.id, title: t ? t.textContent : '', when: whenLabel(n.x) || (n.querySelector('.ev-date') || {}).textContent || '' }; }) };
        el('count').textContent = l.length + ' ' + plural(l.length, 'событие', 'события', 'событий');
        if (window.CCMap) return CCMap.update(data);
        var first = !mapTag; if (first) { mapTag = document.createElement('script'); mapTag.src = MAP_JS; document.head.appendChild(mapTag); }
        mapTag.onload = function () { if (onMap) CCMap.update(data); }; mapTag.onerror = function () { mapTag = null; el('emap-h').textContent = 'Карта не загрузилась. Откройте список.'; };
      }
      // «Мой план» (DEC-W161): сердечки хранятся в браузере человека, на сервер ничего не уходит. Ссылка ?plan=… – короткие метки событий:
      // друг открывает её, отмечает, куда пойдёт, и отправляет свою обратно.
      var HEART = el('v-plan') ? el('v-plan').querySelector('svg').outerHTML : '', plan = [], sent = null;
      var tag = function (id) { var h = 2166136261; for (var i = 0; i < id.length; i++) { h ^= id.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
      try { plan = JSON.parse(localStorage.getItem('cc-plan') || '[]').filter(function (x) { return typeof x === 'string'; }); } catch (e) {}
      try { var qp = new URLSearchParams(location.search).get('plan'); if (qp === 'my' && el('v-plan')) state.plan = true; else if (qp && el('v-plan')) { var by = {}; items.forEach(function (n) { by[tag(n.x.id)] = n.x.id; }); sent = qp.split('-').map(function (t) { return by[t]; }).filter(Boolean); state.plan = true; } } catch (e) {}
      var liked = function (id) { return plan.indexOf(id) >= 0; }, mine = function () { return plan.filter(function (id) { return byId[id]; }); };
      function like(id) { var i = plan.indexOf(id); if (i >= 0) plan.splice(i, 1); else plan.push(id); keep(); if (state.plan && !sent) render(true); }
      function keep() { try { var en = JSON.parse(localStorage.getItem('cc-plan-e') || '{}'); plan.forEach(function (id) { if (byId[id]) en[id] = byId[id].x.end; }); localStorage.setItem('cc-plan-e', JSON.stringify(en)); localStorage.setItem('cc-plan', JSON.stringify(plan)); } catch (e) {} hearts(); planBar(); }
      function heart(li) { if (!HEART || li.querySelector('.hv')) return; var b = document.createElement('button'); b.type = 'button'; b.className = 'hv'; b.innerHTML = HEART; b.addEventListener('click', function () { like(li.x.id); }); li.appendChild(b); }
      function hearts() { onScreen.concat(pcs).forEach(function (li) { var b = li.querySelector('.hv'); if (!b) return; var on = liked(li.x.id); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Убрать из плана' : 'Добавить в план'); });
        var f = el('s-fav'); if (f && cur) { f.setAttribute('aria-pressed', String(liked(cur))); f.querySelector('span').textContent = liked(cur) ? 'В плане' : 'В план'; } }
      function planBar() { if (!el('v-plan')) return; var n = mine().length; el('plan-n').textContent = n || ''; window.__ccPlan = { n: n, off: !!state.plan }; document.dispatchEvent(new CustomEvent('cc-plan', { detail: window.__ccPlan })); if (sent) n = sent.filter(liked).length; el('planb').hidden = !state.plan; if (!state.plan) return;
        el('plan-t').textContent = sent ? (sent.length ? 'Вам прислали план. Отметьте сердечком, куда пойдёте, и отправьте свой выбор обратно.' : 'События из этого плана уже прошли.') : n ? 'Отправьте ссылку друзьям: они отметят, куда хотят, и пришлют свой выбор.' : 'Здесь пока пусто. Нажимайте на сердечки у событий.';
        el('plan-s').hidden = !n; el('plan-s').textContent = sent ? 'Отправить мой выбор: ' + n : 'Поделиться планом'; el('plan-a').hidden = !sent || !sent.some(function (id) { return !liked(id); }); el('plan-c').hidden = !!sent || !n; }
      function setView(m) { var was = state.plan; state.plan = false; sent = null; onMap = m; view(); sync(); render(!was); }  // из плана – заново: «Главное» там было скрыто
      function view() { if (!el('v-map')) return; el('emw').hidden = !onMap; document.documentElement.classList.toggle('onmap', onMap); el('v-map').setAttribute('aria-pressed', String(onMap)); el('v-list').setAttribute('aria-pressed', String(!onMap && !state.plan)); el('v-plan').setAttribute('aria-pressed', String(!!state.plan)); planBar(); }
      var openOn = function (n, x) { return n.x.days ? n.x.days.split(' ').indexOf(x) >= 0 : n.x.start <= x && x <= n.x.end; };
      var match = function (n, s) {
        if (s.plan) return (sent || plan).indexOf(n.x.id) >= 0;
        if (s.kind && n.x.kind !== s.kind) return false;
        if (s.cs && s.cs.length && !s.cs.every(function (c) { return (' ' + (n.x.c || '') + ' ').indexOf(' ' + c + ' ') >= 0; })) return false;
        // Без подборки и поиска на афише — главное и интересное (приоритет 1–2); остальное — по кнопке «Показать все» (WEB-128).
        if (LAYERS && !s.all && !(s.cs && s.cs.length) && !s.q && +(n.x.prio || 3) >= 3) return false;
        if (s.reg && n.x.reg.split('|').indexOf(s.reg) < 0) return false;
        if (s.free && !n.x.free) return false;
        if (s.ru && !n.x.ru) return false;
        if (s.q && !s.q.split(' ').every(function (w) { return n.x.q.indexOf(w) >= 0; })) return false;
        // Однодневное — если оно в один из выбранных дней; долгое — если в один из них открыто (у деревень — дни из open_days).
        if (s.days) return s.days.some(function (x) { return n.x.long ? openOn(n, x) : n.x.start === x; });
        return true;
      };
      var regSel = el('f-reg');
      // Районы без событий (после того как прошедшее убрано) не показываем.
      all('#f-reg option').forEach(function (o) { if (o.value && !items.some(function (li) { return li.x.reg.split('|').indexOf(o.value) >= 0; })) o.remove(); });
      var any = function () { return !!(state.v || state.reg || state.kind || state.q || state.free || state.ru || state.cs.length || state.all); };
      function sync() {
        all('#days .chip[data-v]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === state.v || (b === other && state.v.indexOf('x:') === 0))); });
        all('#opts .chip[data-k]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.k === state.kind)); });
        // У каждой подборки — сколько событий будет, если её нажать (вместе с уже выбранным); где ноль — кнопка бледная.
        all('#opts .chip[data-c]').forEach(function (b) {
          var on = state.cs.indexOf(b.dataset.c) >= 0, s2 = Object.assign({}, state, { plan: false, cs: on ? state.cs : state.cs.concat(b.dataset.c) });
          var n = items.filter(function (li) { return match(li, s2); }).length;
          b.setAttribute('aria-pressed', String(on)); b.querySelector('.n').textContent = n; b.classList.toggle('zero', !n && !on);
        });
        try { history.replaceState(history.state, '', location.pathname + (function (a) { return a.length ? '?' + a.join('&') : ''; })([state.cs.length ? 'c=' + state.cs.join(',') : '', onMap ? 'view=map' : '', state.plan && sent ? 'plan=' + sent.map(tag).join('-') : ''].filter(Boolean)) + location.hash); } catch (e) {}
        var pl = regSel.parentNode; pl.querySelector('.pick-t').textContent = regSel.value || 'Весь Кипр'; pl.classList.toggle('on', !!regSel.value);
        if (el('f-free')) el('f-free').setAttribute('aria-pressed', String(state.free));
        el('q-clear').hidden = !el('f-q').value;
        el('clear').hidden = !any();
        document.documentElement.classList.toggle('flt', !!(state.v || state.reg || state.kind || state.q || state.free || state.ru || state.cs.length || state.plan));
      }

      // Все плитки одной высоты: по самой высокой видимой.
      var equalize = function () {
        var tiles = onScreen.map(function (li) { return li.firstElementChild; });
        tiles.forEach(function (t) { if (t) t.style.minHeight = ''; });
        var h = 0;
        tiles.forEach(function (t) { if (t && t.offsetParent) h = Math.max(h, t.getBoundingClientRect().height); });
        if (h) tiles.forEach(function (t) { if (t) t.style.minHeight = Math.ceil(h) + 'px'; });
      };
      // Порядок: сначала приоритет из рабочей таблицы недели (1 — в первую очередь, 2 — интересно, 3 — дополнительно, DEC-W45),
      // внутри приоритета — ближайшее. Уже идущее стоит как «сегодня» или как выбранный день;
      // в один день — сначала однодневные по времени, потом долгие.
      var effDay = function (n) {
        var from = state.days ? state.days[0] : today, eff = n.x.start < from ? from : n.x.start;
        if (n.x.days) eff = n.x.days.split(' ').filter(function (x) { return x >= from; })[0] || n.x.end;
        return eff;
      };
      var dateKey = function (n) { return effDay(n) + (n.x.long ? '1' : '0') + (n.x.time || '00:00') + n.x.start; };
      var sortKey = function (n) { return (n.x.prio || '3') + dateKey(n); };
      var wide = function () { return matchMedia('(min-width: 900px)').matches; };
      // Сколько плиток видно до «Показать ещё»: 6 рядов на телефоне, 4 на компьютере; кнопка добавляет столько же.
      var page = function () { return wide() ? 16 : 12; };
      var periodText = function () {
        if (!state.days) return 'на ближайшую неделю';
        if (state.v === 'we') return 'на выходные';
        return state.days[0] === today ? 'на сегодня' : state.days[0] === tomorrow ? 'на завтра' : 'на ' + dayLabel(state.days[0]);
      };
      // Колонка даты (видна в облике-прототипе): день недели, число, месяц; у уже идущего долгого — «до» и дата конца.
      var dayCol = function (n) {
        var box = n.querySelector('.ev-day'); if (!box) return;
        var x = n.x, iso = x.long && x.start <= today && !state.days ? x.end : effDay(n), pre;
        if (x.long && x.start <= today && !state.days) pre = 'до';
        else pre = iso === today ? 'сегодня' : iso === tomorrow ? 'завтра' : WD[d(iso).getUTCDay()];
        var we = !x.long && [0, 6].indexOf(d(iso).getUTCDay()) >= 0;
        box.className = 'ev-day' + (x.long ? ' long' : '');
        box.innerHTML = '<small' + (we ? ' class="we"' : '') + '>' + pre + '</small><b>' + d(iso).getUTCDate() + '</b><small>' + MON_S[d(iso).getUTCMonth()] + '</small>';
      };
      function render(keep) {
        items.forEach(function (n) { n.k = sortKey(n); });
        items.sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
        var vis = items.filter(function (li) { return match(li, state); });
        if (!keep) shown = page();
        // Под кнопкой осталось бы 1–2 плитки — показываем всё.
        var limit = vis.length - shown <= 2 ? vis.length : shown;
        onScreen.forEach(function (li) { li.classList.remove('v'); });
        onScreen = vis.slice(0, limit);
        onScreen.forEach(function (li) { dayCol(li); heart(li); li.classList.add('v'); list.appendChild(li); }); pcs.forEach(heart); hearts();
        list.classList.add('on'); labels();
        var rest = vis.length - limit, more = el('more');
        more.hidden = rest <= 0; if (rest > 0) more.textContent = 'Показать ещё ' + Math.min(rest, page());
        el('empty').hidden = vis.length > 0 || !!state.plan;
        el('list-h').textContent = state.plan ? (sent ? 'План от друга' : 'Мой план') : any() ? 'Нашлось' : LAYERS ? 'Интересное' : 'Все события';
        // «Показать все события»: сколько скрыто слоями (приоритет 3–4) при тех же фильтрах.
        if (LAYERS) { var hid = state.all || state.cs.length || state.q ? 0 : items.filter(function (li) { return match(li, Object.assign({}, state, { all: true })); }).length - vis.length;
          el('all').hidden = !hid || !more.hidden; el('all').textContent = 'Показать все события: ещё ' + hid; }
        el('count').textContent = vis.length + ' ' + plural(vis.length, 'событие', 'события', 'событий');
        // «Главное»: первый приоритет по тем же фильтрам, ближайшее первым; без выбранного дня — на неделю вперёд.
        // Если событий и так мало, подборка только повторила бы список — тогда её нет.
        if (!keep) {
          var horizon = plus(today, 7);
          var top = pcs.filter(function (n) { return match(n, state) && (state.days || effDay(n) <= horizon); })
            .sort(function (a, b) { var x = dateKey(a), y = dateKey(b); return x < y ? -1 : x > y ? 1 : 0; });
          var cap = 15, showPicks = vis.length > 12 && top.length >= 3 && !state.q && !state.plan;
          pcs.forEach(function (n) { n.hidden = true; });
          top.forEach(function (n, i) { n.hidden = i >= cap; el('pcs').appendChild(n); });
          el('picks').hidden = !showPicks; el('picks').classList.remove('pending');
          el('picks-when').textContent = periodText();
          el('pcs').scrollLeft = 0; pkNav();
        }
        if (onMap) drawMap(vis); else equalize();
      }
      // После смены фильтра результат должен быть виден: если начало результатов выше полосы фильтров или далеко внизу — прокручиваем к нему.
      var reveal = function () {
        var fb = el('fbar').getBoundingClientRect().bottom, tgt = el('picks').hidden ? el('list-h').parentNode : el('picks');
        var y = tgt.getBoundingClientRect().top;
        if (y < fb || y > innerHeight * 0.62) window.scrollTo({ top: window.scrollY + y - fb - 8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      };
      var apply = function () { if (state.plan) { state.plan = false; sent = null; view(); } sync(); render(); reveal(); };
      var setDays = function (v, days) { state.v = v; state.days = days; if (v.indexOf('x:') !== 0) other.querySelector('span').textContent = ''; closeCal(); apply(); };
      daysEl.addEventListener('click', function (e) {
        var b = e.target.closest('.chip'); if (!b || b.id === 'tb-search') return;
        if (b === other) { if (cal.hidden) openCal(); else closeCal(); return; }
        if (b.dataset.v === state.v) setDays('', null); else setDays(b.dataset.v, PERIODS[b.dataset.v]);
      });
      el('opts').addEventListener('click', function (e) {
        var b = e.target.closest('.chip[data-k]'); if (!b) return;
        state.kind = b.dataset.k === state.kind ? '' : b.dataset.k; apply();
      });
      regSel.addEventListener('change', function () { state.reg = regSel.value; apply(); });
      ['free'].forEach(function (k) {
        var b = el('f-' + k); if (b) b.addEventListener('click', function () { state[k] = !state[k]; apply(); });
      });
      var qIn = el('f-q'), qT = 0;
      var norm = function (v) { return v.toLowerCase().replace(/ё/g, 'е').replace(/\\s+/g, ' ').trim(); };
      qIn.addEventListener('input', function () { clearTimeout(qT); qT = setTimeout(function () { state.q = norm(qIn.value); sync(); render(); }, 120); });
      qIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') qIn.blur(); });
      el('q-clear').addEventListener('click', function () { qIn.value = ''; state.q = ''; sync(); render(); qIn.focus(); });
      var tbS = el('tb-search'), sRow = el('searchrow');
      tbS.addEventListener('click', function () {
        var open = sRow.hidden;
        if (!open && qIn.value) { qIn.focus(); return; }  // со словом в поиске строка остаётся, значок просто ставит курсор
        sRow.hidden = !open; tbS.setAttribute('aria-expanded', String(open));
        if (open) qIn.focus();  // строка поиска внутри прилипшей полосы — видна при любой прокрутке
      });

      // «Дата»: свой календарь в пределах сезона (с сегодняшнего дня до конца последнего события).
      // Точкой отмечены дни, на которые есть однодневные события.
      var MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
      var eventDays = {}; items.forEach(function (li) { if (!li.x.long) eventDays[li.x.start] = 1; });
      var cal = el('cal'), calYM = today.slice(0, 7);
      var ym = function (iso, n) { var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + (m < 9 ? '0' : '') + (m + 1); };
      function drawCal() {
        var y = +calYM.slice(0, 4), m = +calYM.slice(5, 7) - 1;
        el('cal-m').textContent = MONTHS[m] + ' ' + y;
        el('cal-prev').disabled = calYM <= today.slice(0, 7);
        el('cal-next').disabled = calYM >= seasonEnd.slice(0, 7);
        var g = el('cal-g'), html = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (w) { return '<span class="wd">' + w + '</span>'; }).join('');
        var lead = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7, n = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        for (var i = 0; i < lead; i++) html += '<span></span>';
        var sel = state.days && state.days.length === 1 ? state.days[0] : '';
        for (var dd = 1; dd <= n; dd++) {
          var iso = calYM + '-' + (dd < 10 ? '0' : '') + dd, off = iso < today || iso > seasonEnd;
          var cls = [iso === today ? 'today' : '', eventDays[iso] ? 'has' : '', iso === sel ? 'sel' : ''].join(' ').trim();
          html += '<button type="button" data-d="' + iso + '"' + (cls ? ' class="' + cls + '"' : '') + (off ? ' disabled' : '') + ' aria-label="' + dayLabel(iso) + '">' + dd + '</button>';
        }
        g.innerHTML = html;
      }
      function openCal() {
        calYM = state.days ? state.days[0].slice(0, 7) : today.slice(0, 7);
        drawCal(); cal.hidden = false;
        var b = cal.querySelector('.cal-g button.sel') || cal.querySelector('.cal-g button:not(:disabled)'); if (b) b.focus();
      }
      function closeCal() { cal.hidden = true; }
      el('cal-prev').addEventListener('click', function () { calYM = ym(calYM, -1); drawCal(); });
      el('cal-next').addEventListener('click', function () { calYM = ym(calYM, 1); drawCal(); });
      el('cal-g').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
        var iso = b.dataset.d, inStrip = PERIODS['d:' + iso];
        // День из ленты — нажимаем его; дальше двух недель — подпись «Другой даты» меняется на выбранный день.
        other.querySelector('span').textContent = inStrip ? '' : dayLabel(iso);
        setDays(inStrip ? 'd:' + iso : 'x:' + iso, [iso]);
        var on = daysEl.querySelector('[aria-pressed="true"]'); if (on) { on.focus(); on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      });
      document.addEventListener('click', function (e) { if (!cal.hidden && !cal.contains(e.target) && !other.contains(e.target)) closeCal(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !cal.hidden) { closeCal(); other.focus(); } });
      el('more').addEventListener('click', function () { shown += page(); render(true); });
      // Стрелки «Главного» на компьютере: листают на ширину ленты, у края гаснут.
      function pkNav() { var s = el('pcs'); el('pk-prev').disabled = s.scrollLeft < 4; el('pk-next').disabled = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4; }
      el('pcs').addEventListener('scroll', function () { pkNav(); }, { passive: true });
      ['prev', 'next'].forEach(function (k, i) { el('pk-' + k).addEventListener('click', function () { var s = el('pcs'); s.scrollBy({ left: (i ? 1 : -1) * s.clientWidth, behavior: 'smooth' }); }); });
      el('all').addEventListener('click', function () { state.all = true; sync(); render(true); });
      el('opts').addEventListener('click', function (e) {
        var b = e.target.closest('.chip[data-c]'); if (!b) return;
        var i = state.cs.indexOf(b.dataset.c); if (i >= 0) state.cs.splice(i, 1); else state.cs.push(b.dataset.c); apply();
      });
      function resetAll() {
        state = { v: '', days: null, reg: '', kind: '', q: '', free: false, ru: false, cs: [], all: false }; sent = null; view();
        regSel.value = ''; qIn.value = ''; other.querySelector('span').textContent = ''; sRow.hidden = true; tbS.setAttribute('aria-expanded', 'false');
        closeCal(); sync(); render();
      }
      el('reset').addEventListener('click', resetAll);
      el('clear').addEventListener('click', resetAll);
      if (el('v-map')) { el('v-map').addEventListener('click', function () { if (!onMap) setView(true); }); el('v-list').addEventListener('click', function () { if (onMap || state.plan) setView(false); });
        el('v-plan').addEventListener('click', function () { if (state.plan && !sent) return; sent = null; state.plan = true; onMap = false; view(); sync(); render(); });
        el('plan-a').addEventListener('click', function () { (sent || []).forEach(function (id) { if (!liked(id)) plan.push(id); }); keep(); });
        el('plan-c').addEventListener('click', function () { plan = []; keep(); render(); });
        el('s-fav').addEventListener('click', function () { if (cur) like(cur); });
        el('plan-s').addEventListener('click', function () { var ids = sent ? sent.filter(liked) : mine(); if (!ids.length) ids = mine(); share(SHARE + '?plan=' + ids.map(tag).join('-'), 'Куда идём'); }); }
      view(); sync(); render();
      setInterval(function () {
        var gone = items.concat(pcs).filter(function (n) { return over(n.x); });
        labels();
        if (!gone.length) return;
        gone.forEach(function (n) { n.remove(); });
        items = items.filter(function (n) { return gone.indexOf(n) < 0; }); pcs = pcs.filter(function (n) { return gone.indexOf(n) < 0; });
        render(true);
      }, 5 * 60 * 1000);
      var raf = 0;
      window.addEventListener('resize', function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(equalize); });
      // Шрифты приходят позже первого расчёта — пересчитываем, когда они загрузятся.
      if (document.fonts) { document.fonts.addEventListener('loadingdone', equalize); if (document.fonts.ready) document.fonts.ready.then(equalize); }
      window.addEventListener('load', equalize);

      // Карточка события: открывается по адресу #e-<id>, закрывается крестиком, фоном или Esc.
      var shade = el('shade'), last = null, cur = null, keepY = null;
      var toastT = 0;
      var toast = function (t) { var x = el('toast'); x.textContent = t; x.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { x.hidden = true; }, 2200); };
      // «В эти дни рядом»: до четырёх событий в том же районе в тот же день (у долгого — сегодня или выбранный день).
      function related(id) {
        var me = byId[id]; if (!me) return [];
        var reg = me.x.reg.split('|')[0], x = DATA[id];
        var dayOf = me.x.long ? (state.days ? state.days[0] : (x.start > today ? x.start : today)) : x.start;
        return items.filter(function (n) {
          return n !== me && reg && n.x.reg.split('|').indexOf(reg) >= 0 && (n.x.long ? openOn(n, dayOf) : n.x.start === dayOf);
        }).sort(function (a, b) { var p = sortKey(a), q = sortKey(b); return p < q ? -1 : p > q ? 1 : 0; }).slice(0, 4).map(function (n) { return { id: n.x.id, day: dayOf, reg: reg }; });
      }
      // Подробности приходят отдельным файлом: после загрузки страницы или по первому нажатию, если нажали раньше.
      var waiting = null;
      function need(cb) {
        if (DATA) return cb();
        if (waiting) return waiting.push(cb);
        waiting = [cb];
        fetch(DATA_URL).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { DATA = j; }).catch(function () {
          // Не загрузилось: у важных событий есть своя страница, туда и ведём.
          var a = last || document.querySelector('.ev[data-id="' + location.hash.slice(1) + '"]'), h = a && a.getAttribute('href');
          if (/^#e-/.test(location.hash)) {
            if (h && h.charAt(0) !== '#') location.href = h;
            else { history.replaceState(history.state, '', location.pathname + location.search); toast('Не загрузилось. Проверьте интернет и нажмите ещё раз'); }
          }
        }).then(function () { var w = waiting; waiting = null; if (DATA) w.forEach(function (f) { f(); }); });
      }
      function show() {
        var id = location.hash.slice(1);
        if (!DATA && /^e-/.test(id)) return need(show);
        var x = DATA && DATA[id];
        if (!x) { cur = null; shade.hidden = true; document.body.classList.remove('locked'); if (keepY !== null) { window.scrollTo(0, keepY); keepY = null; } if (last) { last.focus({ preventScroll: true }); last = null; } return; }
        if (shade.hidden) keepY = window.scrollY;
        cur = id;
        el('sheet').dataset.kind = x.group; el('s-kind').innerHTML = ICONS[x.icon]; el('s-kind').appendChild(document.createTextNode(x.kind));
        el('s-title').textContent = x.title;
        el('s-orig').textContent = x.orig; el('s-orig').hidden = !x.orig;
        var st = status(x), s = el('s-status');
        s.hidden = !st; if (st) { s.textContent = st.text; s.classList.toggle('now', st.now); }
        var f = el('s-facts'); f.innerHTML = '';
        x.facts.forEach(function (p) {
          var row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
          dt.textContent = p[0];
          if (p[2]) { var a = document.createElement('a'); a.href = p[2]; if (/^https?:/.test(p[2])) { a.target = '_blank'; a.rel = 'noopener'; } a.textContent = p[1] + (/^https?:/.test(p[2]) ? ' ↗' : ''); dd.appendChild(a); } else dd.textContent = p[1];
          row.appendChild(dt); row.appendChild(dd); f.appendChild(row);
        });
        el('s-summary').textContent = x.summary; el('s-summary').hidden = !x.summary;
        var m = el('s-map'), tx = el('s-tix'); m.hidden = !x.map; if (x.map) m.href = x.map;
        // «Билеты» – главная кнопка, карта тогда второстепенная.
        tx.hidden = !x.tix; if (x.tix) tx.href = x.tix; m.classList.toggle('sec', !!x.tix);
        var rel = related(id), r = el('s-rel');
        r.innerHTML = ''; r.hidden = !rel.length;
        if (rel.length) {
          var h = document.createElement('h3'); h.textContent = 'Ещё ' + (rel[0].day === today ? 'сегодня' : rel[0].day === tomorrow ? 'завтра' : dayLabel(rel[0].day)) + ' · ' + rel[0].reg; r.appendChild(h);
          rel.forEach(function (o) {
            var y = DATA[o.id], a = document.createElement('a'); a.href = '#' + o.id; a.dataset.kind = y.group;
            a.innerHTML = ICONS[y.icon]; var b = document.createElement('b'); b.textContent = y.title; a.appendChild(b);
            var sm = document.createElement('small'); sm.textContent = y.kind + (y.time && y.start === y.end ? ' · ' + y.time : ''); a.appendChild(sm);
            r.appendChild(a);
          });
        }
        hearts(); shade.hidden = false; el('sheet').scrollTop = 0; document.body.classList.add('locked'); el('s-close').focus();
      }
      // «Поделиться»: системное меню, где оно есть; иначе ссылка копируется. Ссылка всегда на страницу сайта.
      el('s-share').addEventListener('click', function () {
        if (!cur) return;
        // Есть своя страница – ссылка на неё (у неё своя картинка), нет – на карточку в афише. В тексте – когда, где и сколько.
        var x = DATA[cur], F = function (i) { return x.facts.filter(function (p) { return i.indexOf(p[0]) >= 0; })[0]; }, pg = F(['Страница', 'Page']), w = F(['Когда', 'When']), g = F(['Где', 'Where']), c = F(['Стоимость', 'Price']);
        share(pg ? new URL(pg[2], SHARE).href : SHARE + '#' + cur, x.title, [x.title, w && w[1], [g && g[1], c && c[1]].filter(Boolean).join(', ')].filter(Boolean).join('\\n'));
      });
      function share(url, title, text) {
        var copy = function () {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text ? text + '\\n' + url : url).then(function () { toast(text ? 'Скопировано. Вставьте в чат' : 'Ссылка скопирована'); }, function () { toast(url); });
          else toast(url);
        };
        if (navigator.share) navigator.share(text ? { title: title, text: text, url: url } : { title: title, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(); });
        else copy();
      }
${artifact ? '' : `      // «В календарь»: файл .ics — его открывают календари iPhone, Android и Outlook.
      var pad = function (n) { return (n < 10 ? '0' : '') + n; };
      var icsEsc = function (t) { return String(t).replace(/\\\\/g, '\\\\\\\\').replace(/[,;]/g, function (c) { return '\\\\' + c; }).replace(/\\n/g, '\\\\n'); };
      if (el('s-cal')) el('s-cal').addEventListener('click', function () {
        if (!cur) return;
        var x = DATA[cur], ymd = function (iso) { return iso.replace(/-/g, ''); }, lines;
        if (x.time && x.start === x.end) {
          var t = x.time.split(':'), e2 = x.endTime ? x.endTime.split(':') : [String((+t[0] + 2) % 24), t[1]];
          var endDay = x.endTime || +t[0] < 22 ? x.start : plus(x.start, 1);
          lines = ['DTSTART;TZID=Europe/Nicosia:' + ymd(x.start) + 'T' + pad(+t[0]) + t[1] + '00', 'DTEND;TZID=Europe/Nicosia:' + ymd(endDay) + 'T' + pad(+e2[0]) + e2[1] + '00'];
        } else lines = ['DTSTART;VALUE=DATE:' + ymd(x.start), 'DTEND;VALUE=DATE:' + ymd(plus(x.end, 1))];
        var now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
        var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//City Compas//RU', 'BEGIN:VEVENT', 'UID:' + cur + '@citycompas.com', 'DTSTAMP:' + now].concat(lines,
          ['SUMMARY:' + icsEsc(x.title), 'LOCATION:' + icsEsc(x.place + ', Cyprus'), 'DESCRIPTION:' + icsEsc(x.summary.slice(0, 500) + '\\n\\n' + SHARE + '#' + cur), 'URL:' + SHARE + '#' + cur, 'END:VEVENT', 'END:VCALENDAR']).join('\\r\\n');
        var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })); a.download = cur + '.ics';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      });
`}      function close() {
        if (history.length > 1 && last) history.back(); else { location.hash = ''; }
      }
      document.addEventListener('click', function (e) {
        var a = e.target.closest('.ev, .pc, .mev'); if (!a) return; last = a;
        // Ссылка на страницу события: обычный клик открывает карточку здесь же; Ctrl/Cmd/средняя кнопка — страницу в новой вкладке.
        if (a.getAttribute('href').charAt(0) !== '#' && a.dataset.id && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button)) { e.preventDefault(); location.hash = a.dataset.id; }
      });
      el('s-close').addEventListener('click', close);
      shade.addEventListener('click', function (e) { if (e.target === shade) close(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !shade.hidden) close(); });
      window.addEventListener('hashchange', show);
      show();
      window.addEventListener('load', function () { setTimeout(function () { need(function () {}); }, 1200); });
    })();
  </script>
${artifact ? '' : `  <script type="application/ld+json">${jsonLd(list.filter((e) => hasPage(e) && (e.end_date ?? e.date) >= TODAY_CY), cfg)}</script>
`}`;
  return { html, list, kinds, regions, regCount };
}

// Подробности событий (карточка по нажатию) – отдельным файлом events.json рядом со страницей: в самой афише они занимали 800 КБ из 2,5 МБ (DEC-W156).
// Точки для карты событий (DEC-W161): src/data/geo.json. Известно место – точка места, нет – центр города или деревни; «Онлайн» и «несколько городов» без точки.
const GEO = JSON.parse(fs.readFileSync(path.resolve('src/data/geo.json'), 'utf8'));
const mapData = (ids, en) => {
  const places = [], idx = new Map(), ev = {}, all = new Map(ALL.map((e) => [e.id, e]));
  for (const id of ids) {
    const e = all.get(id); if (!e) continue;
    // Сразу в нескольких городах – точки нет («Спилья, Троодос» – одно место).
    if (!GEO.cities[e.city] && (e.city ?? '').split(/\s*[,/]\s*/).filter((x) => GEO.cities[x] && x !== 'Троодос').length > 1) continue;
    const c = GEO.cities[e.city] ? e.city : (e.city ?? '').split(/\s*[,/]\s*/)[0], g = GEO.venues[`${c}|${e.venue}`], p = g ?? GEO.cities[c]; if (!p) continue;
    const key = p.join();
    if (!idx.has(key)) { idx.set(key, places.length); places.push([p[0], p[1], g ? g[2] ?? e.venue : en ? evCityEn(e) : c, g ? 1 : 0]); }
    ev[id] = idx.get(key);
  }
  return JSON.stringify({ places, ev });
};
{ const no = [...new Set(ALL.filter((e) => !GEO.cities[e.city] && !(e.city ?? '').split(/\s*[,/]\s*/).some((x) => GEO.cities[x])).map((e) => e.city))]; if (no.length) console.log(`карта событий: нет точки в src/data/geo.json для: ${no.join(', ')}`); }
const splitData = (doc, dir) => doc.replace(/\/\*DATA\*\/([\s\S]*?)\/\*ATAD\*\//, (_, json) => {
  fs.mkdirSync(path.join(SITE_DIR, dir), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, dir, 'events.json'), json);
  const v = (t) => createHash('sha1').update(t).digest('hex').slice(0, 8), geo = mapData(Object.keys(JSON.parse(json)), dir.startsWith('/en/'));
  fs.writeFileSync(path.join(SITE_DIR, dir, 'events-map.json'), geo);
  return `null, DATA_URL = '${dir}events.json?v=${v(json)}', MAP_URL = '${dir}events-map.json?v=${v(geo)}', MAP_JS = '/afisha-map.js?v=${v(fs.readFileSync(path.resolve('static/afisha-map.js')))}'`;
});

// Страницы для артефактов Claude (предпросмотр) — без ссылок на разделы сайта.
fs.mkdirSync(path.dirname(OUT), { recursive: true });
for (const [cfg, file] of [[XMAS, OUT], [AFISHA, path.resolve('standalone/afisha.html')]]) {
  const art = buildPage(cfg, { artifact: true });
  fs.writeFileSync(file, art.html);
  console.log(`${path.relative(process.cwd(), file)}: ${art.list.length} событий`);
}

// Папка для хостинга: полноценные HTML-документы с превью для мессенджеров.
fs.rmSync(SITE_DIR, { recursive: true, force: true });
for (const cfg of PAGES) {
  const { html, list, kinds, regions, regCount } = buildPage(cfg);
  const cutAt = html.indexOf('</style>\n') + '</style>\n'.length;
  const head = html.slice(0, cutAt).replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '');
  const doc = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#F3F5F4">
<meta property="og:type" content="website">
<meta property="og:locale" content="ru_RU">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(cfg.ogTitle)}">
<meta property="og:description" content="${esc(cfg.description)}">${SITE_URL ? `
<meta property="og:url" content="${SITE_URL}${cfg.path}">
<link rel="canonical" href="${SITE_URL}${cfg.path}">
<meta property="og:image" content="${SITE_URL}${cfg.path}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">` : ''}
${head}</head>
<body>
${html.slice(cutAt)}</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, cfg.path), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, cfg.path, 'index.html'), splitData(doc, cfg.path));
  fs.copyFileSync(path.resolve(cfg.og), path.join(SITE_DIR, cfg.path, 'og.png'));
  console.log(`site${cfg.path}: ${list.length} событий (${kinds.map((k) => `${k.label} ${k.n}`).join(', ')}); районы: ${regions.map((r) => `${r} ${regCount.get(r)}`).join(', ')}`);
}
fs.copyFileSync(path.resolve('public/favicon.svg'), path.join(SITE_DIR, 'favicon.svg'));
// 302 — временно: главная потом станет главной основного сайта, а браузеры не запомнят переадресацию навсегда.
// Страницы, сделанные вручную (static/…, например Green Points — DEC-W54), копируются в папку сайта как есть.
fs.cpSync(path.resolve('static'), SITE_DIR, { recursive: true });
// Раздел «Статьи» (DEC-W55): список и страницы статей; превью первой статьи — для артефакта Claude.
const { buildArticles } = await import('./build-articles.mjs');
buildArticles({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl })), artifactOut: path.resolve('standalone/article.html') });
const { buildSchools } = await import('./build-schools.mjs');
const { buildRentals } = await import('./build-rentals.mjs');
const guideNav = NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl }));
// Гид: аренда авто (DEC-W74) отдаёт свою строку для главной Гида, школы собирают главную.
const { buildJapan } = await import('./build-japan.mjs');
const japanLive = buildJapan({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
const rentalsLive = buildRentals({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav, artifactOut: path.resolve('standalone/rentals.html') });
// Бани и SPA (WEB-116, DEC-W113).
const { buildSpa } = await import('./build-spa.mjs');
const spaLive = buildSpa({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// Day pass в отелях (DEC-W127).
const { buildDaypass } = await import('./build-daypass.mjs');
const daypassLive = buildDaypass({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
const { buildVets } = await import('./build-vets.mjs');
const vetsLive = buildVets({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
const { buildCourts } = await import('./build-courts.mjs');
const courtsLive = buildCourts({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// Где смотреть фламинго (DEC-W130): одна страница с картой.
const { buildFlamingo } = await import('./build-flamingo.mjs');
const flamingoLive = buildFlamingo({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// Где посмотреть осликов (DEC-W158): та же карта, свои места.
const { buildDonkeys } = await import('./build-donkeys.mjs');
const donkeysLive = buildDonkeys({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// О проекте (DEC-W121).
const { buildAbout } = await import('./build-about.mjs');
buildAbout({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// Глэмпинги и юрты (DEC-W114).
const { buildGlamping } = await import('./build-glamping.mjs');
const glampLive = buildGlamping({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
// Детские лагеря на зимних каникулах (DEC-W116).
const { buildCamps } = await import('./build-camps.mjs');
const campsLive = buildCamps({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
const { buildTruck } = await import('./build-truck.mjs');
buildTruck({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
const { buildXmasDays } = await import('./build-xmas-days.mjs');
buildXmasDays({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav });
buildSchools({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav, artifactOut: path.resolve('standalone/schools.html'), guideOut: path.resolve('standalone/guide.html'), live: { ...rentalsLive, ...japanLive, ...spaLive, ...daypassLive, ...glampLive, ...vetsLive, ...courtsLive, ...flamingoLive, ...donkeysLive } });
// Английская версия (WEB-130): /en/ — главная, Гид, частные школы (шаг 1), аренда авто (шаг 2). Заказ из Японии пока на русском: в Гиде ссылка с пометкой.
const EN_NAV = [{ path: '/en/cyprus/guide/', tab: 'Guide', nav: 'Cyprus guide', icon: 'grid', art: null }];
// Главные события афиши на английском (WEB-130): src/content/events-en/<событие>.yaml — переведённые название, текст и поля.
// Английская страница есть у события, у которого есть перевод и своя русская страница (hasPage); список — /en/cyprus/afisha/.
const EV_EN_DIR = path.resolve('src/content/events-en');
const EV_EN = new Map(fs.existsSync(EV_EN_DIR) ? fs.readdirSync(EV_EN_DIR).filter((f) => f.endsWith('.yaml')).map((f) => [f.slice(0, -5), parse(fs.readFileSync(path.join(EV_EN_DIR, f), 'utf8'))]) : []);
// Сеансы и часы из таблицы недели («21–23, 26 декабря, 17:00–21:00») переводим сами, если в переводе события их нет (22.12).
const SCHED_EN = [[/января/g, 'January'], [/февраля/g, 'February'], [/ноября/g, 'November'], [/декабря/g, 'December'], [/\(открытие\)/g, '(opening)'], [/(^|\s)и(?=\s)/g, '$1and'], [/(^|\s)или(?=\s)/g, '$1or'], [/(^|\s)с(?=\s)/g, '$1from'], [/(^|\s)до(?=\s)/g, '$1until'],
  [/часы уточняйте/g, 'check the hours'], [/время уточняйте/g, 'check the time'], [/в праздники закрыто/g, 'closed on public holidays'], [/по записи/g, 'by appointment'], [/выходные/g, 'weekends'],
  ...Object.entries({ пн: 'Mon', вт: 'Tue', ср: 'Wed', чт: 'Thu', пт: 'Fri', сб: 'Sat', вс: 'Sun' }).map(([ru, en]) => [new RegExp(`(?<![а-яё])${ru}(?![а-яё])`, 'gi'), en])];
for (const e of PUBLISHED) {
  const x = EV_EN.get(e.id.slice(2)); if (!x) continue;
  for (const k of ['sessions', 'hours']) if (!x[k] && typeof e[k] === 'string') {
    const s = SCHED_EN.reduce((r, [a, b]) => r.replace(a, b), e[k]);
    if (!/[А-Яа-яЁё]/.test(s)) x[k] = s;
  }
}
const enAll = ALL.filter((e) => EV_EN.has(e.id.slice(2))).sort((a, b) => key(a).localeCompare(key(b))).map((e) => ({ ...e, en: EV_EN.get(e.id.slice(2)) }));
const enEvents = enAll.filter(hasPage);
const enPast = PAST.filter((e) => EV_EN.has(e.id.slice(2)) && hasPage(e)).map((e) => ({ ...e, en: EV_EN.get(e.id.slice(2)) }));
const EV_CITY_EN = { 'Лимассол': 'Limassol', 'Ларнака': 'Larnaca', 'Пафос': 'Paphos', 'Никосия': 'Nicosia', 'Паралимни': 'Paralimni', 'Айя-Напа': 'Ayia Napa', 'Протарас': 'Protaras',
  'Агрос': 'Agros', 'Дериния': 'Deryneia', 'Какопетрия': 'Kakopetria', 'Калопанайотис': 'Kalopanayiotis', 'Киперунда': 'Kyperounta', 'Лефкара': 'Lefkara', 'Лофу': 'Lofou', 'Фикарду': 'Fikardou',
  'Статос–Айос-Фотиос': 'Statos–Agios Fotios', 'Авгору, район Фамагусты': 'Avgorou, Famagusta district', 'Пано Полемидия, район Лимассола': 'Pano Polemidia, Limassol district' };
const EV_TYPE_EN = { concert: 'Concert', festival: 'Festival', party: 'Party', sport: 'Sport', standup: 'Stand-up', talk: 'Talk', theatre: 'Theatre', exhibition: 'Exhibition', kids: 'For kids', workshop: 'Workshop', market: 'Market', tour: 'Tour', food: 'Food and wine', cinema: 'Cinema' };
const evCityEn = (e) => e.en?.city ?? EV_CITY_EN[e.city] ?? e.city;
const evDateEn = (iso, wd = true) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { ...(wd ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const evWhenEn = (e) => (isLong(e) ? `${evDateEn(e.date, false)} – ${evDateEn(e.end_date, false)}` : `${evDateEn(e.date)}${e.time ? `, ${e.time}${e.end_time ? `–${e.end_time}` : ''}` : ''}`);
if (enEvents.length) EN_NAV.unshift({ path: '/en/cyprus/afisha/', tab: "What's on", nav: "What's on", icon: 'calendar', art: null },
  // Вкладка «Christmas» — как «Рождество» в русской шапке (страница /en/cyprus/christmas/ собирается ниже).
  { path: '/en/cyprus/christmas/', tab: 'Christmas', nav: 'Christmas in Cyprus', icon: 'tree', art: null });
// Статьи на английском (WEB-130): вкладка появляется, когда есть хотя бы один перевод.
const { buildArticlesEn } = await import('./build-articles.mjs');
const enArts = buildArticlesEn({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: [...EN_NAV, { path: '/en/cyprus/articles/', tab: 'Articles', nav: 'Articles', icon: 'book', art: null }] });
if (enArts.length) EN_NAV.push({ path: '/en/cyprus/articles/', tab: 'Articles', nav: 'Articles', icon: 'book', art: null });
const enRentals = buildRentals({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enJapan = buildJapan({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enSpa = buildSpa({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enDaypass = buildDaypass({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enGlamp = buildGlamping({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enVets = buildVets({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enCourts = buildCourts({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enFlamingo = buildFlamingo({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enDonkeys = buildDonkeys({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
buildAbout({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enCamps = buildCamps({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
buildTruck({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en' });
const enSchools = buildSchools({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en', live: {
  ...enRentals, ...enJapan, ...enSpa, ...enDaypass, ...enGlamp, ...enVets, ...enCourts, ...enFlamingo, ...enDonkeys } });
// Главная (WEB-127, DEC-W101): что это за сайт; главное на неделе из афиши; сезонные плашки; разделы Гида; свежие статьи.
// Всё из уже собранных данных. Какие события «на этой неделе» и какие плашки ещё в сезоне — решает скрипт страницы по дате на Кипре.
{
  const { pageKit, CSS: ART_CSS, loadArticles } = await import('./build-articles.mjs');
  const { loadSchools } = await import('./build-schools.mjs');
  const HOME_CSS = ART_CSS + `
    .home { max-width: 1040px; margin: 0 auto; padding-top: 18px; }
    .home h1 { font-size: clamp(2.2rem, 7vw, 3.4rem); } .home .sub { margin: 10px 0 0; font-size: 1.1rem; color: var(--muted); max-width: 46ch; }
    .home h2 { font-family: var(--display); font-weight: 700; font-size: 1.7rem; line-height: 1.05; margin: 0; }
    .hsec { margin-top: 38px; } .hhead { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
    .hhead a { color: var(--patina); font-weight: 600; text-underline-offset: 3px; white-space: nowrap; }
    .hpicks { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 10px; list-style: none; padding: 0; margin: 0; }
    .hpicks li[hidden] { display: none; }
    @media (max-width: 640px) { .hpicks { display: flex; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); scroll-padding-inline: var(--gutter); }
      .hpicks li { flex: none; width: 78vw; scroll-snap-align: start; } .hhead h2 { font-size: 1.5rem; } .home .hcols { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: calc(-1 * var(--gutter)); padding-inline: var(--gutter); } .home .hcols a { flex: none; } }
    .hpicks a { display: flex; flex-direction: column; gap: 8px; height: 100%; box-sizing: border-box; padding: 16px; background: var(--card); border: 1px solid var(--line); border-top: 3px solid var(--copper); border-radius: 6px; color: inherit; text-decoration: none; }
    .hpicks a:hover b { text-decoration: underline; text-underline-offset: 3px; }
    .hpicks .k { display: inline-flex; align-items: center; gap: 6px; color: var(--copper); font-weight: 600; font-size: .9rem; } .hpicks .k .ic { width: 16px; height: 16px; }
    .hpicks b { font: 700 1.3rem/1.1 var(--display); } .hpicks .w { margin-top: auto; color: var(--muted); font-size: .92rem; }
    .hcols { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .hcols a { display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--text); font-weight: 600; font-size: .92rem; text-decoration: none; }
    .hcols a .ic { width: 16px; height: 16px; color: var(--patina); } .hcols a:hover { border-color: var(--text); }
    .hban { display: grid; gap: 10px; } .hban a { display: flex; align-items: center; gap: 14px; padding: 16px 18px; border-radius: 8px; background: #13263B; color: #fff; text-decoration: none; }
    .hban a[hidden] { display: none; } .hban b { display: block; font: 700 1.35rem/1.1 var(--display); } .hban small { color: #c9d3dc; } .hban .ic { width: 28px; height: 28px; color: #6fe3a5; flex: none; }
    .hban a.dating .ic { color: #ff9ec4; } .hban a.camps .ic { color: #ffb38a; } .hban a.big .ic, .hban a.ny .ic { color: #ffd166; } .hban .go { margin-left: auto; font-size: 1.3rem; }
    .hguide { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 10px; }
    .hguide a { display: grid; gap: 6px; padding: 16px; background: var(--card); border: 1px solid var(--line); border-radius: 6px; color: inherit; text-decoration: none; }
    .hguide b { font: 700 1.3rem/1.1 var(--display); } .hguide span { color: var(--muted); font-size: .92rem; } .hguide small { color: var(--copper); font-weight: 600; }
    .harts { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--line); } .harts li { border-bottom: 1px solid var(--line); }
    .harts a { display: grid; gap: 4px; padding: 14px 0; color: inherit; text-decoration: none; } .harts b { font: 700 1.3rem/1.1 var(--display); } .harts span { color: var(--muted); }
    .home ~ footer { max-width: 1040px; }${TG_CSS}`;
  const { head, shell } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav: guideNav, css: HOME_CSS });
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const picks = ALL.filter((e) => !tags(e).includes('dating') && isPick(e)).sort((a, b) => key(a).localeCompare(key(b)));
  // Видимые сразу — по дате сборки (сборка каждую ночь, DEC-W103), чтобы при загрузке ничего не прыгало; скрипт сверяет с сегодняшней датой.
  const TODAY = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), H7 = new Date(Date.parse(TODAY) + 7 * 864e5).toISOString().slice(0, 10);
  const shownNow = new Set(picks.filter((e) => (e.end_date ?? e.date) >= TODAY && e.date <= H7).slice(0, 6).map((e) => e.id));
  const until = (list) => list.reduce((m, e) => ((e.end_date ?? e.date) > m ? (e.end_date ?? e.date) : m), '');
  const schools = loadSchools();
  const guide = [
    { href: '/cyprus/guide/car-rental/', title: 'Аренда авто', text: rentalsLive['car-rental'].text, label: rentalsLive['car-rental'].label },
    { href: '/cyprus/guide/private-schools/', title: 'Частные школы', text: 'Программа, возраст, язык обучения и плата на 2026/27', label: `${schools.length} ${plural(schools.length, 'школа', 'школы', 'школ')}` },
    { href: '/cyprus/guide/japan-import/', title: 'Заказ машины из Японии', text: japanLive['japan-import'].text, label: japanLive['japan-import'].label },
    ...(spaLive.spa ? [{ href: spaLive.spa.href, title: 'Бани и SPA', text: spaLive.spa.text, label: spaLive.spa.label }] : []),
    ...(glampLive.glamping ? [{ href: glampLive.glamping.href, title: 'Глэмпинги и юрты', text: glampLive.glamping.text, label: glampLive.glamping.label }] : []),
  ];
  const arts = loadArticles().filter((a) => !a.path && a.listed !== false).slice(0, 3);
  const s0 = shell('/', false), url = `${SITE_URL}/`;
  const ld = [{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url, inLanguage: 'ru' },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url, logo: `${SITE_URL}/favicon.svg` }];
  const home = `${head({ title: `${SITE_NAME}: гид по Кипру. Всё о Кипре в одном месте`, description: 'Что происходит на Кипре на этой неделе: концерты, спектакли, праздники и события для детей. И проверенные компании: аренда авто, частные школы, ветклиники.', url, image: `${SITE_URL}/og.png`, type: 'website', ld })}
<div class="wrap">
  ${s0.top}
  <main class="home">
    <h1>${esc(SITE_NAME)}</h1>
    <p class="sub">Гид по Кипру. Всё о Кипре в одном месте.</p>

    <section class="hsec" aria-labelledby="h-week">
      <div class="hhead"><h2 id="h-week">Главное на этой неделе</h2><a href="${AFISHA.path}">Вся афиша →</a></div>
      <ul class="hpicks" id="hp">${picks.map((e) => `
        <li data-id="${e.id}" data-start="${e.date}" data-end="${e.end_date ?? e.date}"${overAt(e) ? ` data-o="${overAt(e)}"` : ''}${shownNow.has(e.id) ? '' : ' hidden'}><a href="${pathOf(e) ?? AFISHA.path}">
          <span class="k">${svg(AFISHA.iconOf(e))}${esc(AFISHA.typeOf(e, false))}</span>
          <b>${esc(e.display_title ?? e.title)}</b>
          <span class="w">${esc(dateShort(e))}${e.time && !isLong(e) ? `, ${esc(e.time)}` : ''} · ${esc(e.city)}</span>
        </a></li>`).join('')}
      </ul>
      <div class="hcols">${COLLECTIONS.map((c) => `<a href="${AFISHA.path}?c=${c.t}">${svg(c.icon)}${esc(c.label)}</a>`).join('')}</div>
      ${TG_ROW}
    </section>

    <section class="hsec hban" aria-label="Сезон">
      ${nyBanner(false, '')}      ${epiBanner(false, '', EPI_FROM)}      <a href="${XMAS.path}" data-until="${until(XMAS.events)}">${TREE_SVG}<span><b>Рождество на Кипре</b><small>Парки, рождественские деревни, ярмарки и зажжение огней</small></span><span class="go" aria-hidden="true">→</span></a>
      ${/* Подпись плашки — громкие имена вручную (решение владельца 10.12), а не ближайший по дате концерт. */ ''}${BIG.length ? `<a class="big" href="${BIG_PATH}" data-until="${until(BIG)}">${svg('star')}<span><b>Концерты 2027</b><small>${esc(`Дженнифер Лопес, Робби Уильямс, 30 Seconds to Mars${BIG_N > 3 ? ` и ещё ${BIG_N - 3} ${plural(BIG_N - 3, 'концерт', 'концерта', 'концертов')}` : ''}`)}</small></span><span class="go" aria-hidden="true">→</span></a>` : ''}
      ${campsLive ? `<a class="camps" href="${campsLive.path}" data-until="${campsLive.until}">${svg('kids')}<span><b>Детские лагеря на каникулах</b><small>${campsLive.nDay} дневных программ и ${campsLive.nNight} смен с проживанием, 20 декабря – 8 января</small></span><span class="go" aria-hidden="true">→</span></a>` : ''}
      <a class="dating" href="${DATING.path}" data-until="${until(DATING.events)}">${svg('heart')}<span><b>Знакомства на Рождество</b><small>Свидания, вечеринки для одиноких и встречи, куда можно прийти одному</small></span><span class="go" aria-hidden="true">→</span></a>
    </section>

    <section class="hsec" aria-labelledby="h-guide">
      <div class="hhead"><h2 id="h-guide">Гид: проверенные компании</h2><a href="${GUIDE.path}">Весь гид →</a></div>
      <div class="hguide">${guide.map((g) => `<a href="${g.href}"><b>${esc(g.title)}</b><span>${esc(g.text)}</span><small>${esc(g.label)} →</small></a>`).join('')}</div>
    </section>

    <section class="hsec" aria-labelledby="h-arts">
      <div class="hhead"><h2 id="h-arts">Статьи</h2><a href="${ARTICLES.path}">Все статьи →</a></div>
      <ul class="harts">${arts.map((a) => `<li><a href="${ARTICLES.path}${a.slug}/"><b>${esc(a.title)}</b><span>${esc(a.description)}</span></a></li>`).join('')}</ul>
    </section>
  </main>
  ${s0.foot}
</div>
<script>(function () {
  // Дата на Кипре; «на этой неделе» — то, что идёт сегодня или начнётся в ближайшие 7 дней; первые 6 по дате.
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
  var hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); var d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); var h = d.toISOString().slice(0, 10), n = 0;
  document.querySelectorAll('#hp li').forEach(function (li) { var ok = li.dataset.end >= today && !(li.dataset.end === today && li.dataset.o && hm >= li.dataset.o) && li.dataset.start <= h && n < 6; li.hidden = !ok; if (ok) n++; });
  document.querySelectorAll('.hban a[data-until]').forEach(function (a) { a.hidden = !a.dataset.until || a.dataset.until < today || (a.dataset.from || '') > today; });
})();</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(SITE_DIR, 'index.html'), home);
  // Английская главная (WEB-130): тот же шаблон и облик, что у русской; события, Гид и статьи — из английских переводов.
  {
    const K = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en', css: HOME_CSS });
    const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const sh = (iso) => `${day(iso).getUTCDate()} ${MO_EN[day(iso).getUTCMonth()]}`;
    const dShort = (e) => { const end = e.end_date ?? e.date; if (end === e.date) return `${WD_EN[day(e.date).getUTCDay()]}, ${sh(e.date)}`;
      return day(e.date).getUTCMonth() === day(end).getUTCMonth() ? `${day(e.date).getUTCDate()}–${sh(end)}` : `${sh(e.date)} – ${sh(end)}`; };
    const enPicks = picks.filter((e) => EV_EN.has(e.id.slice(2))).map((e) => ({ ...e, en: EV_EN.get(e.id.slice(2)) }));
    const COL_EN = { deti: 'For kids', music: 'Concerts and music', stage: 'Theatre, cinema and stand-up', expo: 'Exhibitions', party: 'Parties and clubs', learn: 'Workshops', active: 'Sport and outdoors', tours: 'Tours and walks', food: 'Food and wine', markets: 'Fairs and markets', talks: 'Talks and meetups' };
    const enGuide = [
      { href: '/en/cyprus/guide/car-rental/', title: 'Car rental', text: enRentals['car-rental'].text, label: enRentals['car-rental'].label },
      { href: '/en/cyprus/guide/private-schools/', title: 'Private schools', text: 'Curriculum, ages, language of instruction and 2026/27 fees', label: `${enSchools.n} schools` },
      { href: '/en/cyprus/guide/japan-import/', title: 'Car import from Japan', text: enJapan['japan-import'].text, label: enJapan['japan-import'].label },
      ...(enSpa.spa ? [{ href: enSpa.spa.href, title: 'Saunas and spa', text: enSpa.spa.text, label: enSpa.spa.label }] : []),
      ...(enGlamp.glamping ? [{ href: enGlamp.glamping.href, title: 'Glamping and yurts', text: enGlamp.glamping.text, label: enGlamp.glamping.label }] : []),
    ];
    const eu = `${SITE_URL}/en/`, e0 = K.shell('/en/', false);
    const enHome = `${K.head({ title: `${SITE_NAME}: Cyprus guide. Everything about Cyprus in one place`, description: "What's on in Cyprus this week: concerts, shows, festivals and events for kids. Plus verified companies: car rental, private schools and vets.", url: eu, image: `${SITE_URL}/og.png`, type: 'website',
      ld: [{ '@context': 'https://schema.org', '@type': 'WebSite', name: SITE_NAME, url: eu, inLanguage: 'en' }] })}
<div class="wrap">
  ${e0.top}
  <main class="home">
    <h1>${esc(SITE_NAME)}</h1>
    <p class="sub">Cyprus guide. Everything about Cyprus in one place.</p>

    <section class="hsec" aria-labelledby="h-week">
      <div class="hhead"><h2 id="h-week">This week’s highlights</h2><a href="/en/cyprus/afisha/">All events →</a></div>
      <ul class="hpicks" id="hp">${enPicks.map((e) => `
        <li data-id="${e.id}" data-start="${e.date}" data-end="${e.end_date ?? e.date}"${overAt(e) ? ` data-o="${overAt(e)}"` : ''}${shownNow.has(e.id) ? '' : ' hidden'}><a href="${pathOf(e, true) ? pathOf(e, true) : '/en/cyprus/afisha/'}">
          <span class="k">${svg(AFISHA.iconOf(e))}${esc(EV_TYPE_EN[e.type] ?? 'Event')}</span>
          <b>${esc(e.en.title)}</b>
          <span class="w">${esc(dShort(e))}${e.time && !isLong(e) ? `, ${esc(e.time)}` : ''} · ${esc(evCityEn(e))}</span>
        </a></li>`).join('')}
      </ul>
      <div class="hcols">${COLLECTIONS.map((c) => `<a href="/en/cyprus/afisha/?c=${c.t}">${svg(c.icon)}${esc(COL_EN[c.t])}</a>`).join('')}</div>
    </section>

    <section class="hsec hban" aria-label="Season">
      ${nyBanner(true, '')}      ${epiBanner(true, '', EPI_FROM)}      <a href="/en${XMAS.path}" data-until="${until(XMAS.events)}">${TREE_SVG}<span><b>Christmas in Cyprus</b><small>Parks, Christmas villages, fairs and tree lighting</small></span><span class="go" aria-hidden="true">→</span></a>
      ${BIG.length ? `<a class="big" href="/en${BIG_PATH}" data-until="${until(BIG)}">${svg('star')}<span><b>Concerts 2027</b><small>${esc(`Jennifer Lopez, Robbie Williams, 30 Seconds to Mars${BIG_N > 3 ? ` and ${BIG_N - 3} more concerts` : ''}`)}</small></span><span class="go" aria-hidden="true">→</span></a>` : ''}
      ${enCamps ? `<a class="camps" href="${enCamps.path}" data-until="${enCamps.until}">${svg('kids')}<span><b>Kids’ camps over the holidays</b><small>${enCamps.nDay} day programmes and ${enCamps.nNight} overnight camps, 20 December – 8 January</small></span><span class="go" aria-hidden="true">→</span></a>` : ''}
      <a class="dating" href="/en${DATING.path}" data-until="${until(DATING.events)}">${svg('heart')}<span><b>Meet people this Christmas</b><small>Dates, singles parties and meetups you can go to on your own</small></span><span class="go" aria-hidden="true">→</span></a>
    </section>

    <section class="hsec" aria-labelledby="h-guide">
      <div class="hhead"><h2 id="h-guide">Guide: verified companies</h2><a href="/en/cyprus/guide/">Full guide →</a></div>
      <div class="hguide">${enGuide.map((g) => `<a href="${g.href}"><b>${esc(g.title)}</b><span>${esc(g.text)}</span><small>${esc(g.label)} →</small></a>`).join('')}</div>
    </section>

    ${enArts.length ? `<section class="hsec" aria-labelledby="h-arts">
      <div class="hhead"><h2 id="h-arts">Articles</h2><a href="/en/cyprus/articles/">All articles →</a></div>
      <ul class="harts">${enArts.slice(0, 3).map((a) => `<li><a href="/en/cyprus/articles/${a.slug}/"><b>${esc(a.title)}</b><span>${esc(a.description)}</span></a></li>`).join('')}</ul>
    </section>` : ''}
  </main>
  ${e0.foot}
</div>
<script>(function () {
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
  var hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Nicosia', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()); var d = new Date(today + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 7); var h = d.toISOString().slice(0, 10), n = 0;
  document.querySelectorAll('#hp li').forEach(function (li) { var ok = li.dataset.end >= today && !(li.dataset.end === today && li.dataset.o && hm >= li.dataset.o) && li.dataset.start <= h && n < 6; li.hidden = !ok; if (ok) n++; });
  document.querySelectorAll('.hban a[data-until]').forEach(function (a) { a.hidden = !a.dataset.until || a.dataset.until < today || (a.dataset.from || '') > today; });
})();</script>
</body>
</html>
`;
    fs.mkdirSync(path.join(SITE_DIR, 'en'), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, 'en', 'index.html'), enHome);
  }
  console.log(`site/: главная (${picks.length} кандидатов в главное, ${arts.length} статьи)`);
}
fs.writeFileSync(path.join(SITE_DIR, '_redirects'), [
  // С 05.12 у сайта своя главная (WEB-127, DEC-W101): «/» больше не пересылается на афишу.
  '/cyprus / 302', '/cyprus/ / 302', `/afisha ${AFISHA.path} 302`, `/afisha/ ${AFISHA.path} 302`,
  `/christmas ${XMAS.path} 302`, `/christmas/ ${XMAS.path} 302`,
  // Green Points переехали в «Статьи» (DEC-W56): старые адреса пересылают навсегда.
  '/green-points /cyprus/articles/green-points/ 301', '/green-points/ /cyprus/articles/green-points/ 301',
  // Anemi – не day pass, вход в спа на 2 часа (23.12.2026): карточка в «Банях и SPA».
  '/cyprus/guide/day-pass/anemi-hotel-and-suites /cyprus/guide/spa/althaea-spa/ 301', '/cyprus/guide/day-pass/anemi-hotel-and-suites/ /cyprus/guide/spa/althaea-spa/ 301',
  '/cyprus/green-points /cyprus/articles/green-points/ 301', '/cyprus/green-points/ /cyprus/articles/green-points/ 301',
  '/articles /cyprus/articles/ 302', '/articles/ /cyprus/articles/ 302',
  // Статья про машину получила короткий адрес buy-used-car (DEC-W57).
  '/cyprus/articles/kak-kupit-poderzhannuyu-mashinu-na-kipre /cyprus/articles/buy-used-car/ 301', '/cyprus/articles/kak-kupit-poderzhannuyu-mashinu-na-kipre/ /cyprus/articles/buy-used-car/ 301', '',
].join('\n'));
// Страницы событий (DEC-W92, WEB-122): /cyprus/afisha/<событие>/ — чтобы событие находилось в поиске по названию.
// Факты, описание, запись и карта — те же, что в карточке на афише; разметка Event ведёт на эту страницу.
{
  const { pageKit, CSS: ART_CSS } = await import('./build-articles.mjs');
  const kitNav = NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl }));
  const { head, shell } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav: kitNav, css: ART_CSS + TG_CSS + `
    .body .facts { list-style: none; padding: 0; margin: 18px 0; display: grid; gap: 8px; } .facts li { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 10px; }
    .facts b { color: var(--muted); font-weight: 500; font-size: .92rem; } .facts a, .acts a { color: var(--patina); text-underline-offset: 3px; }
    .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 18px; font-weight: 600; } .acts a:not(.btn) { padding: 9px 0; } .acts .btn + a:not(.btn) { margin-right: 6px; } .acts .btn { display: inline-flex; align-items: center; min-height: 44px; box-sizing: border-box; padding: 9px 18px; border-radius: 999px; background: var(--copper); color: #fff; text-decoration: none; } .acts .btn.sec { background: transparent; color: var(--text); box-shadow: inset 0 0 0 1px var(--line); } .acts .btn:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }
    .past { margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); }
    .past a, .evl a:hover b { color: var(--patina); text-underline-offset: 3px; }
    .evg { font: 700 1.5rem/1.1 var(--display); margin: 30px 0 0; }
    .body .evl { list-style: none; padding: 0; margin: 14px 0 0; border-top: 1px solid var(--line); } .evl li { border-bottom: 1px solid var(--line); margin: 0; }
    .evl a { display: grid; gap: 4px; padding: 14px 0; color: inherit; text-decoration: none; } .evl small { color: var(--copper); font-weight: 600; } .evl b { font: 700 1.3rem/1.1 var(--display); }
    .prog summary { cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--line); } .prog summary::-webkit-details-marker { display: none; }
    .prog summary::after { content: '+'; font: 500 1.5rem/1 var(--body); color: var(--copper); } .pday[open] summary::after { content: '–'; } .prog summary:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }
    .prog h3 { font: 700 1.2rem/1.2 var(--display); margin: 0; } .pday[open] { margin-bottom: 14px; } .prog table { width: 100%; border-collapse: collapse; } .prog th, .prog td { text-align: left; vertical-align: top; padding: 9px 0; border-bottom: 1px solid var(--line); }
    .prog th { width: 122px; padding-right: 12px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--copper); } .prog[hidden], .pday[hidden] { display: none; }
    .body .tips { padding-left: 20px; margin: 12px 0 0; } .tips li { margin: 8px 0; } .tips a { color: var(--patina); text-underline-offset: 3px; } .body .lead { margin: 0; }` });
  const seen = new Set();
  let n = 0;
  // Подробности главных событий (DEC-W135): вступление, программа по дням, полезное — src/data/event-guides.yaml.
  const GUIDES = parse(fs.readFileSync(path.resolve('src/data/event-guides.yaml'), 'utf8')).items;
  for (const k of Object.keys(GUIDES)) if (!ALL.concat(PAST).some((x) => x.id.slice(2) === k && hasPage(x))) throw new Error(`event-guides.yaml: нет страницы события ${k}`);
  const { sectionKit, SEC_CSS: G_CSS } = await import('./sections.mjs');
  const gk0 = sectionKit(esc), gk = { rich: (t) => gk0.rich(t).replace(/\b(\d{2}) (?=\d{6}\b)/g, '$1\u00a0') }; // телефон не рвётся между строками
  const guideOf = (e, lg) => { const g = GUIDES[e.id.slice(2)]; if (!g) return null; const en = lg === 'en', days = Object.entries(g.days);
    const dname = (d) => { const x = new Date(`${d}T12:00:00Z`).toLocaleDateString(en ? 'en-GB' : 'ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); return x[0].toUpperCase() + x.slice(1); };
    // sections – таблица билетов, программа, дорога (концерты, DEC-W140); price_short заменяет в карточке длинный список цен, он есть в таблице.
    return { full: !!g.sections, price: g.price_short?.[lg], lead: `<p class="lead">${gk.rich(g.lead[lg])}</p>`, more: `${g.sections ? `<style>${G_CSS} .ptab td.pr { white-space: nowrap; }</style>${g.sections[lg].map((x) => gk0.section(x).replace('class="grp"', 'class="evg"')).join('')}` : ''}${days.length ? `<section class="prog" id="prog"><h2 class="evg">${en ? 'Programme' : 'Программа по дням'}</h2>${days.map(([d, rows]) => `<details class="pday" data-d="${d}" open><summary><h3>${esc(dname(d))}</h3></summary><table><tbody>${rows.map((x) => `<tr><th scope="row">${esc(en ? x.t.replace(' и ', ' and ') : x.t)}</th><td>${gk.rich(x[lg])}</td></tr>`).join('')}</tbody></table></details>`).join('')}</section>
      <script>(function(){var t=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Nicosia'}),p=document.getElementById('prog'),n=0;p.querySelectorAll('.pday').forEach(function(x){x.hidden=x.dataset.d<t;if(!x.hidden){n++;x.open=n<3||p.querySelectorAll('.pday').length<5}});p.hidden=!n})()</script>` : ''}${g.notes[lg].length ? `<h2 class="evg">${en ? 'Good to know' : 'Полезно знать'}</h2><ul class="tips">${g.notes[lg].map((x) => `<li>${gk.rich(x)}</li>`).join('')}</ul>` : ''}` }; };
  // Ближайшие похожие для страницы прошедшего события: тот же тип в том же городе, затем тот же тип, затем главное.
  const upcoming = ALL.filter((x) => hasPage(x) && (x.end_date ?? x.date) >= TODAY_CY && !tags(x).includes('dating')).sort((a, b) => key(a).localeCompare(key(b)));
  const similar = (e, pool) => { const out = [];
    for (const f of [(x) => x.type === e.type && x.city === e.city, (x) => x.type === e.type, (x) => (x.priority ?? 3) === 1, () => true])
      for (const x of pool) if (out.length < 5 && !out.includes(x) && f(x)) out.push(x);
    return out; };
  const cfgOf = (e) => (tags(e).includes('dating') ? DATING : tags(e).includes('christmas') ? XMAS : AFISHA);
  // Связанные события (16.12): что ещё в этот день в том же городе и что ещё на той же площадке — только из данных афиши.
  const related = (e, pool) => {
    const day1 = isLong(e) ? [] : pool.filter((x) => x.id !== e.id && !isLong(x) && x.date === e.date && x.city === e.city).slice(0, 5);
    const venue = e.venue && !/^(рождественская деревня|район )/i.test(e.venue) ? pool.filter((x) => x.id !== e.id && x.venue === e.venue && !day1.includes(x)).slice(0, 4) : [];
    return { day1, venue };
  };
  const jobs = [...[DATING, XMAS, AFISHA].flatMap((cfg) => cfg.events.map((e) => [cfg, e, false])), ...PAST.map((e) => [cfgOf(e), e, true])];
  let nPast = 0;
  for (const [cfg, e, past] of jobs) {
    if (seen.has(e.id) || !hasPage(e)) continue; seen.add(e.id); n++; if (past) nPast++;
    const slug = e.id.slice(2), url = `${SITE_URL}${AFISHA.path}${slug}/`, title = e.display_title ?? e.title, sec = cfg.navAs ?? cfg;
    const ld = JSON.parse(jsonLd([e], cfg))[0]; ld.url = url;
    const row = ([k, v, h]) => `<li><b>${esc(k)}</b><span>${h ? `<a href="${esc(h)}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''}>${esc(v)}${/^https?:/.test(h) ? ' ↗' : ''}</a>` : esc(v)}</span></li>`;
    const map = mapUrl(e), s = shell(sec.path, false), G = past ? null : guideOf(e, 'ru');
    // Заголовок и описание для поиска (DEC-W109): название, дата, город; описание — краткое описание, затем дата, место и цена,
    // чтобы короткие стали содержательнее, а у повторяющихся (Blunchers, Coffee Date, Vienna Mozart) — разными.
    const when = isLong(e) ? `${full(e.date)} – ${full(e.end_date)}` : full(e.date);
    const place = [e.city, e.venue && e.venue !== e.city ? e.venue : null].filter(Boolean).join(', ');
    // Длинный список цен (по категориям) в описание не влезает — тогда «Билеты от €…» по самой низкой цене из списка.
    const low = e.price && e.price.length > 40 ? [...e.price.matchAll(/€\s?(\d+(?:[.,]\d+)?)/g)].map((m) => m[1]).sort((a, b) => parseFloat(a.replace(',', '.')) - parseFloat(b.replace(',', '.')))[0] : null;
    const price = low ? `Билеты от €${low}` : e.price ? e.price.replace(/\.$/, '').replace(/^./, (c) => c.toUpperCase()) : '';
    const tail = `${when}, ${place}.${price ? ` ${price}.` : ''}`;
    let lead = (e.summary ?? e.description ?? cfg.typeOf(e, true)).trim().replace(/([^.!?…])$/, '$1.');
    if (lead.length + 1 + tail.length > 160) { const room = Math.max(40, 157 - tail.length); lead = lead.slice(0, room).replace(/\s+\S*$/, '').replace(/[.,;:!?…]+$/, '') + '…'; }
    const page = `${head({ title: `${title}, ${when}, ${e.city}`, description: `${lead} ${tail}`.slice(0, 200), url, image: ogOf(e, cfg), type: 'website',
      ld: [...(past ? [] : [ld]), { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: cfg.nav, item: `${SITE_URL}${cfg.path}` }, { '@type': 'ListItem', position: 2, name: title, item: url }] }] })}
<div class="wrap">
  ${s.top}
  <main class="art">
    <p class="crumb"><a href="${cfg.path}">${esc(cfg.nav)}</a></p>
    <h1>${esc(title)}</h1>
    <p class="meta">${esc(cfg.typeOf(e, true))}${e.display_title && e.display_title !== e.title ? ` · ${esc(e.title)}` : ''}</p>
    ${past ? `<p class="past"><b>Событие прошло</b> ${esc(when)}. Что идёт сейчас, смотрите в <a href="${AFISHA.path}">афише Кипра на неделю</a>.</p>` : ''}
    <div class="body">
      ${G ? G.lead : e.description ?? e.summary ? `<p>${esc(e.description ?? e.summary)}</p>` : ''}
      <ul class="facts">${facts(G?.price ? { ...e, price: G.price } : e).map(row).join('')}</ul>
      <p class="acts">${!past && tixOf(e) ? `<a class="btn" href="${esc(tixOf(e))}" target="_blank" rel="noopener">Билеты ↗</a>` : ''}${map ? `<a class="btn${!past && tixOf(e) ? ' sec' : ''}" href="${map}" target="_blank" rel="noopener">Открыть на карте ↗</a>` : ''}<a href="${cfg.path}${past ? '' : `#${e.id}`}">Все события: ${esc(cfg.nav)}</a></p>
      ${G ? `${G.more}${e.description && !G.full ? `<h2 class="evg">О месте</h2><p>${esc(e.description)}</p>` : ''}` : ''}
      ${past ? '' : (({ day1, venue }) => `${day1.length ? `<h2 class="evg">Ещё ${esc(full(e.date))} · ${esc(e.city)}</h2><ul class="evl">${day1.map((x) => `<li><a href="${AFISHA.path}${x.id.slice(2)}/"><small>${esc(x.time ?? 'весь день')} · ${esc(cfgOf(x).typeOf(x, true))}</small><b>${esc(x.display_title ?? x.title)}</b></a></li>`).join('')}</ul>` : ''}${venue.length ? `<h2 class="evg">Ещё на площадке ${esc(e.venue)}</h2><ul class="evl">${venue.map((x) => `<li><a href="${AFISHA.path}${x.id.slice(2)}/"><small>${esc(isLong(x) ? (x.date <= TODAY_CY ? `до ${full(x.end_date)}` : `${full(x.date)} – ${full(x.end_date)}`) : full(x.date))}</small><b>${esc(x.display_title ?? x.title)}</b></a></li>`).join('')}</ul>` : ''}`)(related(e, upcoming))}
      ${past ? `<h2 class="evg">Ближайшие события</h2><ul class="evl">${similar(e, upcoming).map((x) => `<li><a href="${AFISHA.path}${x.id.slice(2)}/"><small>${esc(isLong(x) ? (x.date <= TODAY_CY ? `до ${full(x.end_date)}` : `${full(x.date)} – ${full(x.end_date)}`) : full(x.date))} · ${esc(x.city)}</small><b>${esc(x.display_title ?? x.title)}</b></a></li>`).join('')}</ul>` : ''}
      ${TG_ROW}
    </div>
  </main>
  ${s.foot}
</div>
</body>
</html>
`;
    fs.mkdirSync(path.join(SITE_DIR, AFISHA.path, slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, AFISHA.path, slug, 'index.html'), page);
    if (past) NOINDEX.add(`${AFISHA.path}${slug}/`);
  }
  console.log(`site${AFISHA.path}<событие>/: ${n} страниц событий, из них ${nPast} прошедших`);
  if (enEvents.length) {
    const k = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav: EN_NAV, lang: 'en', css: ART_CSS + `
    .body .facts { list-style: none; padding: 0; margin: 18px 0; display: grid; gap: 8px; } .facts li { display: grid; grid-template-columns: 110px minmax(0, 1fr); gap: 10px; }
    .facts b { color: var(--muted); font-weight: 500; font-size: .92rem; } .facts a, .acts a { color: var(--patina); text-underline-offset: 3px; }
    .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 18px; font-weight: 600; } .acts a:not(.btn) { padding: 9px 0; } .acts .btn + a:not(.btn) { margin-right: 6px; } .acts .btn { display: inline-flex; align-items: center; min-height: 44px; box-sizing: border-box; padding: 9px 18px; border-radius: 999px; background: var(--copper); color: #fff; text-decoration: none; } .acts .btn.sec { background: transparent; color: var(--text); box-shadow: inset 0 0 0 1px var(--line); } .acts .btn:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }
    .evl { list-style: none; padding: 0; margin: 14px 0 0; border-top: 1px solid var(--line); } .evl li { border-bottom: 1px solid var(--line); }
    .evl a { display: grid; gap: 4px; padding: 14px 0; color: inherit; text-decoration: none; } .evl a:hover b { text-decoration: underline; text-underline-offset: 3px; }
    .evl small { color: var(--copper); font-weight: 600; } .evl b { font: 700 1.3rem/1.1 var(--display); } .evl span { color: var(--muted); font-size: .92rem; }
    .evg { font: 700 1.5rem/1.1 var(--display); margin: 30px 0 0; } .evg[hidden], .evl[hidden], .evl li[hidden] { display: none; }
    .evl em { font-style: normal; color: var(--text); font-size: .95rem; } .evl .na { display: grid; gap: 4px; padding: 14px 0; }
    .fch { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 0; } .ch { min-height: 36px; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 .9rem var(--body); cursor: pointer; }
    .ch[aria-pressed="true"] { background: var(--text); border-color: var(--text); color: #fff; } .cnt { color: var(--muted); margin: 14px 0 0; }
    .more { min-height: 42px; padding: 9px 18px; border-radius: 999px; border: 1px solid var(--text); background: transparent; color: var(--text); font: 600 .95rem var(--body); cursor: pointer; } .more[hidden] { display: none; }
    .past { margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); } .past a { color: var(--patina); text-underline-offset: 3px; } .body .evl.nx { padding: 0; } .evl.nx li { margin: 0; }
    .prog summary { cursor: pointer; list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--line); } .prog summary::-webkit-details-marker { display: none; }
    .prog summary::after { content: '+'; font: 500 1.5rem/1 var(--body); color: var(--copper); } .pday[open] summary::after { content: '–'; } .prog summary:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }
    .prog h3 { font: 700 1.2rem/1.2 var(--display); margin: 0; } .pday[open] { margin-bottom: 14px; } .prog table { width: 100%; border-collapse: collapse; } .prog th, .prog td { text-align: left; vertical-align: top; padding: 9px 0; border-bottom: 1px solid var(--line); }
    .prog th { width: 122px; padding-right: 12px; font-weight: 600; font-variant-numeric: tabular-nums; color: var(--copper); } .prog[hidden], .pday[hidden] { display: none; }
    .body .tips { padding-left: 20px; margin: 12px 0 0; } .tips li { margin: 8px 0; } .tips a { color: var(--patina); text-underline-offset: 3px; } .body .lead { margin: 0; }` });
    const EP = '/en/cyprus/afisha/';
    const enUpcoming = enEvents.filter((x) => (x.end_date ?? x.date) >= TODAY_CY && !tags(x).includes('dating'));
    const enSimilar = (e) => { const out = [];
      for (const f of [(x) => x.type === e.type && x.city === e.city, (x) => x.type === e.type, (x) => (x.priority ?? 3) === 1, () => true])
        for (const x of enUpcoming) if (out.length < 5 && !out.includes(x) && f(x)) out.push(x);
      return out; };
    for (const [e, past] of [...enEvents.map((e) => [e, false]), ...enPast.map((e) => [e, true])]) {
      const slug = e.id.slice(2), url = `${SITE_URL}${EP}${slug}/`, x = e.en, s = k.shell(EP, false), map = mapUrl(e), lr = linkRow(e);
      const G = past ? null : guideOf(e, 'en');
      const place = [evCityEn(e), x.venue ?? (e.venue && e.venue !== e.city ? e.venue : null)].filter(Boolean).join(', ');
      const rows = [['When', evWhenEn(e)], ['Sessions', x.sessions], ['More dates', x.more_dates], ['Where', place], ['Address', x.address ?? (/[А-Яа-яЁё]/.test(e.address ?? '') ? null : e.address)],
        ['Hours', x.hours], ['Price', G?.price ?? x.price], ['Language', x.language], ['Age', x.age], ['Booking', x.booking, e.booking_url],
        ['Details', e.info_url && new URL(e.info_url).hostname.replace(/^www\./, ''), e.info_url], lr && [lr[0] === 'Билеты' ? 'Tickets' : 'Details', lr[1], lr[2]]].filter((r) => r && r[1]);
      const row = ([kk, v, h]) => `<li><b>${esc(kk)}</b><span>${h ? `<a href="${esc(h)}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''}>${esc(v)}${/^https?:/.test(h) ? ' ↗' : ''}</a>` : esc(v)}</span></li>`;
      const ld = JSON.parse(jsonLd([e], AFISHA))[0]; ld.url = url; ld.name = x.title; ld.description = (x.text ?? '').slice(0, 160); ld.location.address.addressLocality = evCityEn(e); ld.location.name = x.venue ?? (/[А-Яа-яЁё]/.test(ld.location.name ?? '') ? evCityEn(e) : ld.location.name); if (/[А-Яа-яЁё]/.test(ld.location.address.streetAddress ?? '')) ld.location.address.streetAddress = x.address;
      const desc = `${(x.text ?? '').replace(/\s+\S*$/, '').slice(0, 110)}… ${isLong(e) ? `${evDateEn(e.date, false)} – ${evDateEn(e.end_date, false)}` : evDateEn(e.date, false)}, ${place}.`;
      fs.mkdirSync(path.join(SITE_DIR, EP, slug), { recursive: true }); NOINDEX.add(`${EP}${slug}/`);
      fs.writeFileSync(path.join(SITE_DIR, EP, slug, 'index.html'), `${k.head({ title: `${x.title}, ${isLong(e) ? `${evDateEn(e.date, false)} – ${evDateEn(e.end_date, false)}` : evDateEn(e.date, false)}, ${evCityEn(e)}`, description: desc.slice(0, 200), url, image: `${SITE_URL}${AFISHA.path}og.png`, type: 'website', ld: past ? [] : [ld] })}
<div class="wrap">
  ${s.top}
  <main class="art">
    <p class="crumb"><a href="${EP}">What's on</a></p>
    <h1>${esc(x.title)}</h1>
    <p class="meta">${esc(EV_TYPE_EN[e.type] ?? 'Event')}</p>
    ${past ? `<p class="past"><b>This event has ended</b> (${esc(evWhenEn(e))}). For what's on now, see <a href="${EP}">What's on in Cyprus this week</a>.</p>` : ''}
    <div class="body">
      ${G ? G.lead : x.text ? `<p>${esc(x.text)}</p>` : ''}
      <ul class="facts">${rows.map(row).join('')}</ul>
      <p class="acts">${!past && tixOf(e) ? `<a class="btn" href="${esc(tixOf(e))}" target="_blank" rel="noopener">Tickets ↗</a>` : ''}${map ? `<a class="btn${!past && tixOf(e) ? ' sec' : ''}" href="${map}" target="_blank" rel="noopener">Open in Google Maps ↗</a>` : ''}<a href="${EP}">All main events</a></p>
      ${G ? `${G.more}${e.description && x.text && !G.full ? `<h2 class="evg">About the place</h2><p>${esc(x.text)}</p>` : ''}` : ''}
      ${past ? '' : (() => { const d1 = isLong(e) ? [] : enUpcoming.filter((y) => y.id !== e.id && !isLong(y) && y.date === e.date && y.city === e.city).slice(0, 5);
        const vname = x.venue ?? (/[А-Яа-яЁё]/.test(e.venue ?? '') ? null : e.venue);
        const vn = vname && !/^(рождественская деревня|район )/i.test(e.venue ?? '') ? enUpcoming.filter((y) => y.id !== e.id && y.venue === e.venue && !d1.includes(y)).slice(0, 4) : [];
        const li = (y, sm) => `<li><a href="${EP}${y.id.slice(2)}/"><small>${esc(sm)}</small><b>${esc(y.en.title)}</b></a></li>`;
        return `${d1.length ? `<h2 class="evg">Also on ${esc(evDateEn(e.date, false))} · ${esc(evCityEn(e))}</h2><ul class="evl nx">${d1.map((y) => li(y, `${y.time ?? 'all day'} · ${EV_TYPE_EN[y.type] ?? 'Event'}`)).join('')}</ul>` : ''}${vn.length ? `<h2 class="evg">More at ${esc(vname)}</h2><ul class="evl nx">${vn.map((y) => li(y, isLong(y) ? (y.date <= TODAY_CY ? `until ${evDateEn(y.end_date, false)}` : `${evDateEn(y.date, false)} – ${evDateEn(y.end_date, false)}`) : evDateEn(y.date, false))).join('')}</ul>` : ''}`; })()}
      ${past ? `<h2 class="evg">Coming up</h2><ul class="evl nx">${enSimilar(e).map((y) => `<li><a href="${EP}${y.id.slice(2)}/"><small>${esc(isLong(y) ? (y.date <= TODAY_CY ? `until ${evDateEn(y.end_date, false)}` : `${evDateEn(y.date, false)} – ${evDateEn(y.end_date, false)}`) : evDateEn(y.date, false))} · ${esc(evCityEn(y))}</small><b>${esc(y.en.title)}</b></a></li>`).join('')}</ul>` : ''}
    </div>
  </main>
  ${s.foot}
</div>
</body>
</html>
`);
    }
    // Списки (WEB-130): афиша, Рождество и Знакомства на английском. Фильтры: район и подборки (вместе, как на русской афише);
    // по умолчанию главное и интересное (приоритет 1–2), остальное по кнопке «Show all».
    const REG_EN = { 'Никосия': 'Nicosia', 'Лимассол': 'Limassol', 'Ларнака': 'Larnaca', 'Пафос': 'Paphos', 'Айя-Напа и Протарас': 'Ayia Napa and Protaras', 'Троодос': 'Troodos', 'Северный Кипр': 'Northern Cyprus', 'Онлайн': 'Online' };
    const COL_EN = { deti: 'For kids', music: 'Concerts and music', stage: 'Theatre, cinema and stand-up', expo: 'Exhibitions', party: 'Parties and clubs', learn: 'Workshops', active: 'Sport and outdoors', tours: 'Tours and walks', food: 'Food and wine', markets: 'Fairs and markets', talks: 'Talks and meetups' };
    const hrefOf = (e) => (pathOf(e, true) ?? linkRow(e)?.[2] ?? null);
    const item = (e) => { const h = hrefOf(e), ext = h && /^https?:/.test(h), regs = regionsOfEvent(e).map((r) => REG.regions.indexOf(r)).filter((x) => x >= 0);
      return `<li data-end="${e.end_date ?? e.date}" data-p="${e.priority ?? 3}" data-r="${regs.join(' ')}" data-c="${collectionsOf(e).join(' ')}"${(e.priority ?? 3) > 2 ? ' hidden' : ''}>${h ? `<a href="${esc(h)}"${ext ? ' target="_blank" rel="noopener"' : ''}>` : '<div class="na">'}<small>${esc(EV_TYPE_EN[e.type] ?? 'Event')}</small><b>${esc(e.en.title)}${ext ? ' ↗' : ''}</b><span>${esc(evWhenEn(e))} · ${esc(evCityEn(e))}</span>${e.en.text ? `<em>${esc(e.en.text.length > 140 ? `${e.en.text.slice(0, 140).replace(/\s+\S*$/, '')}…` : e.en.text)}</em>` : ''}${h ? '</a>' : '</div>'}</li>`; };
    const listPage = ({ path: lp, title, description, h1, lead, events, layers = true }) => {
      const regs = REG.regions.map((r, i) => [i, REG_EN[r] ?? r]).filter(([i]) => events.some((e) => regionsOfEvent(e).includes(REG.regions[i])));
      const cols = COLLECTIONS.filter((c) => events.some((e) => collectionsOf(e).includes(c.t)));
      const long = events.filter((e) => isLong(e)), dated = events.filter((e) => !isLong(e)), s1 = k.shell(EP, false);
      fs.mkdirSync(path.join(SITE_DIR, lp), { recursive: true });
      fs.writeFileSync(path.join(SITE_DIR, lp, 'index.html'), `${k.head({ title, description, url: `${SITE_URL}${lp}`, image: `${SITE_URL}${AFISHA.path}og.png`, type: 'website' })}
<div class="wrap">
  ${s1.top}
  <main class="art">
    <h1>${esc(h1)}</h1>
    <div class="body">
      <p>${lead}</p>
      ${regs.length > 1 ? `<div class="fch" role="group" aria-label="Area"><button type="button" class="ch" data-r="" aria-pressed="true">All areas</button>${regs.map(([i, t]) => `<button type="button" class="ch" data-r="${i}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>` : ''}
      ${cols.length > 1 ? `<div class="fch" role="group" aria-label="Collections">${cols.map((c) => `<button type="button" class="ch" data-c="${c.t}" aria-pressed="false">${esc(COL_EN[c.t])}</button>`).join('')}</div>` : ''}
      <p class="cnt" id="cnt" aria-live="polite"></p>
      ${dated.length ? `<h2 class="evg">Coming up</h2><ul class="evl" id="l1">${dated.map(item).join('')}</ul>` : ''}
      ${long.length ? `<h2 class="evg">On for a while</h2><ul class="evl" id="l2">${long.map(item).join('')}</ul>` : ''}
      ${layers && events.some((e) => (e.priority ?? 3) > 2) ? `<p><button type="button" class="more" id="more">Show all events</button></p>` : ''}
    </div>
  </main>
  ${s1.foot}
</div>
<script>(function () {
  var t = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), all = ${layers ? 'false' : 'true'}, r = '', c = [];
  var items = [].slice.call(document.querySelectorAll('.evl li')), more = document.getElementById('more'), cnt = document.getElementById('cnt');
  function apply() {
    var n = 0, hid = 0;
    items.forEach(function (li) { var d = li.dataset, ok = d.end >= t && (!r || (' ' + d.r + ' ').indexOf(' ' + r + ' ') >= 0) && c.every(function (x) { return (' ' + d.c + ' ').indexOf(' ' + x + ' ') >= 0; });
      var show = ok && (all || +d.p <= 2 || c.length > 0); li.hidden = !show; if (show) n++; else if (ok) hid++; });
    document.querySelectorAll('.evl').forEach(function (ul) { var h = ul.previousElementSibling; var any = [].some.call(ul.children, function (li) { return !li.hidden; }); ul.hidden = !any; if (h) h.hidden = !any; });
    cnt.textContent = n + (n === 1 ? ' event' : ' events');
    if (more) { more.hidden = !hid; more.textContent = 'Show all events: ' + hid + ' more'; }
  }
  document.querySelectorAll('.ch[data-r]').forEach(function (b) { b.addEventListener('click', function () { r = b.dataset.r; document.querySelectorAll('.ch[data-r]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); apply(); }); });
  document.querySelectorAll('.ch[data-c]').forEach(function (b) { b.addEventListener('click', function () { var on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); c = on ? c.concat(b.dataset.c) : c.filter(function (x) { return x !== b.dataset.c; }); apply(); }); });
  if (more) more.addEventListener('click', function () { all = true; apply(); });
  var q = new URLSearchParams(location.search);
  (q.get('c') || '').split(',').filter(Boolean).forEach(function (x) { var b = document.querySelector('.ch[data-c="' + x + '"]'); if (b) { b.setAttribute('aria-pressed', 'true'); c.push(x); } });
  apply();
})();</script>
</body>
</html>
`);
    };
    // Афиша, Рождество и Знакомства на английском — той же buildPage, что и русские (плитки, «Главное», календарь, поиск, карточка события).
    // События — с английскими полями (e._ru — русская запись для районов, подборок и карты); подписи интерфейса — словарь AF_EN ниже.
    const enEv = (e) => ({ ...e, _ru: e, title: e.en.title, display_title: undefined, summary: e.en.text ?? '', description: undefined, city: evCityEn(e),
      venue: e.en.venue ?? e.venue, address: e.en.address ?? (/[А-Яа-яЁё]/.test(e.address ?? '') ? undefined : e.address), price: e.en.price, hours: e.en.hours, booking: e.en.booking,
      language: e.en.language, age: e.en.age, sessions: e.en.sessions, more_dates: e.en.more_dates, format: e.en.format });
    const byId = new Map(enAll.map((e) => [e.id, enEv(e)]));
    const pick = (list) => list.filter((e) => byId.has(e.id)).map((e) => byId.get(e.id));
    const GROUPS_EN = { 'g-kids': 'Kids', 'g-music': 'Music', 'g-stage': 'Theatre and cinema', 'g-fest': 'Festivals', 'g-learn': 'Workshops', 'g-active': 'Sport and tours', 'g-other': 'Other' };
    const XK_EN = { 'christmas-parks': ['Parks', 'Park', 'Christmas park'], 'christmas-villages': ['Villages', 'Village', 'Christmas village'], 'christmas-lights': ['Tree lighting', 'Tree lighting', 'Tree lighting'], 'christmas-markets': ['Fairs', 'Fair', 'Christmas fair'], 'christmas-other': ['Other', 'Festive event', 'Festive event'] };
    const OTHER_EN = { workshop: 'Workshop', concert: 'Concert', kids: 'For kids', theatre: 'Theatre and shows' };
    const TYPE_FULL_EN = { ...EV_TYPE_EN, theatre: 'Theatre and shows', tour: 'Tour and walk', talk: 'Talk and meetup', kids: 'For kids', other: 'Other' };
    const xban = (cls, href, icon, b, sm, until) => `  <a class="xbanner${cls ? ` ${cls}` : ''}" href="${href}"${until ? ` data-until="${until}"` : ''}>${icon}<span><b>${b}</b><small>${sm}</small></span><span class="go" aria-hidden="true">→</span></a>\n`;
    const datingBan = () => (datingUntil() ? xban('dating', `/en${DATING.path}`, svg('heart'), 'Meet people this Christmas', 'Dates, singles parties and meetups you can go to on your own', datingUntil()) : '');
    const lastDay = (l) => l.reduce((m, e) => ((e.end_date ?? e.date) > m ? (e.end_date ?? e.date) : m), '');
    const EN_AF = { ...AFISHA, path: `/en${AFISHA.path}`, nav: "What's on", tab: "What's on", artifactUrl: null, og: AFISHA.og,
      title: "What's on in Cyprus this week: concerts, shows, festivals", ogTitle: "What's on in Cyprus: concerts, shows, festivals",
      description: 'Where to go in Cyprus: concerts, shows, exhibitions, events for kids and festivals in the coming days. Dates, prices, venues and a map.',
      kicker: "What's happening", h1: "What's on <em>in&nbsp;Cyprus</em>", events: pick(AFISHA.events), kinds: GROUPS.map((g) => ({ ...g, label: GROUPS_EN[g.t] })),
      typeOf: (e) => TYPE_FULL_EN[e.type] ?? 'Other',
      banner: () => { const u = lastDay(XMAS.events); return (u ? xban('', `/en${XMAS.path}`, TREE_SVG, 'Christmas in Cyprus', 'Parks, Christmas villages, fairs and tree lighting', u) + datingBan() + nyBanner(true) + epiBanner(true, 'xbanner ', EPI_FROM) + truckBanner(true) : '')
        + (enCamps ? xban('camps', enCamps.path, svg('kids'), 'Kids’ camps over the holidays', `${enCamps.nDay} day programmes and ${enCamps.nNight} overnight camps, 20 December – 8 January`, enCamps.until) : '')
        + (BIG.length ? xban('big', `/en${BIG_PATH}`, svg('star'), 'Concerts 2027', `Jennifer Lopez, Robbie Williams, 30 Seconds to Mars and ${BIG_N - 3} more concerts`, lastDay(BIG)) : ''); } };
    const EN_XM = { ...XMAS, path: `/en${XMAS.path}`, nav: 'Christmas in Cyprus', tab: 'Christmas', artifactUrl: null,
      title: 'Christmas in Cyprus 2026: parks, villages, fairs and lights', ogTitle: 'Christmas in Cyprus, 2026–2027 season',
      description: 'Christmas parks, villages, fairs and tree lighting in Cyprus in the 2026–2027 season: dates, opening hours, prices and a map.',
      kicker: '2026–2027 season', h1: 'Christmas <em>in&nbsp;Cyprus</em>', events: pick(XMAS.events), kinds: XMAS.kinds.map((k) => ({ ...k, label: XK_EN[k.t][0] })),
      typeOf: (e, full) => (xmasKind(e)[0] === 'christmas-other' ? OTHER_EN[e.type] ?? 'Festive event' : XK_EN[xmasKind(e)[0]][full ? 2 : 1]),
      extra: () => xmasExtra(true, esc), jump: XMAS_JUMP(true), top: () => nyBanner(true) + epiBanner(true) + truckBanner(true) + datingBan(), banner: () => xban('to-afisha', `/en${AFISHA.path}`, svg('calendar'), "What's on in Cyprus", 'Concerts, shows, exhibitions and events for kids this week') };
    const EN_DT = { ...DATING, path: `/en${DATING.path}`, nav: 'Meet people this Christmas', tab: 'Christmas', navAs: EN_XM, artifactUrl: null,
      title: 'Meet people this Christmas in Cyprus 2026: dates, parties and new friends', ogTitle: 'Meet people this Christmas in Cyprus 2026',
      description: 'Where to go on your own in Cyprus at Christmas and in early January: singles parties, an expat table, dance nights and hikes. Dates, prices and booking.',
      kicker: 'Christmas 2026', h1: 'Dating and new friends this Christmas',
      after: 'Know a meetup that is missing here? <a href="https://www.threads.com/@junky2s" target="_blank" rel="noopener">Message me on Threads</a> and I will add it.',
      events: pick(DATING.events).map((e) => ({ ...e, priority: 2 })), kinds: DATING_KINDS.map((k) => ({ ...k, label: k.t === 'dating-singles' ? 'For singles' : 'New friends' })),
      extra: () => datingExtra(true, esc, 0), typeOf: (e) => e.format ?? SOLO_TYPE[e.id.slice(2)]?.[1] ?? 'Meetup' };
    const EN_PAGES = [EN_AF, EN_XM, EN_DT].filter((c) => c.events.length);
    const navEn = [EN_AF, EN_XM, { nav: 'Cyprus guide', tab: 'Guide', tabIcon: 'grid', path: '/en/cyprus/guide/', artifactUrl: null }, { nav: 'Articles', tab: 'Articles', tabIcon: 'book', path: '/en/cyprus/articles/', artifactUrl: null }];
    const keepNav = NAV, keepFoot = FOOT_LINKS;
    NAV = navEn; FOOT_LINKS = [['/en/cyprus/guide/car-rental/', 'Car rental'], ['/en/cyprus/guide/private-schools/', 'Private schools'], ['/en/cyprus/guide/japan-import/', 'Car import from Japan'], ['/en/cyprus/guide/spa/', 'Saunas and spa'], ['/en/cyprus/guide/glamping/', 'Glamping and yurts'], ['/en/cyprus/articles/buy-used-car/', 'How to buy a used car']];
    setLang('en');
    for (const cfg of EN_PAGES) {
      const { html } = buildPage(cfg);
      const cutAt = html.indexOf('</style>\n') + '</style>\n'.length;
      const hd = html.slice(0, cutAt).replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '');
      const doc = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#F3F5F4">
<meta property="og:type" content="website">
<meta property="og:locale" content="en_GB">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(cfg.ogTitle)}">
<meta property="og:description" content="${esc(cfg.description)}">
<meta property="og:url" content="${SITE_URL}${cfg.path}">
<link rel="canonical" href="${SITE_URL}${cfg.path}">
<meta property="og:image" content="${SITE_URL}${cfg.path.replace(/^\/en/, '')}og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
${hd}</head>
<body>
${html.slice(cutAt)}</body>
</html>
`;
      fs.mkdirSync(path.join(SITE_DIR, cfg.path), { recursive: true });
      fs.writeFileSync(path.join(SITE_DIR, cfg.path, 'index.html'), splitData(trAfisha(doc), cfg.path));
    }
    setLang('ru'); NAV = keepNav; FOOT_LINKS = keepFoot;
    console.log(`site${EP}: ${enAll.length} EN events, ${enEvents.length} pages`);
  }
}
// Страница «Концерты на Кипре 2027» (DEC-W110, DEC-W128): события с меткой big-concert и остальные концерты из src/data/concerts-2027.yaml.
if (BIG.length) {
  const kit = { SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, events: BIG, afisha: AFISHA.path, hasEn: (id) => EV_EN.has(id) };
  const n = buildConcerts({ ...kit, nav: NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl })) });
  buildConcerts({ ...kit, nav: EN_NAV, lang: 'en' });
  console.log(`site${BIG_PATH}: ${n} концертов (RU и EN)`);
}
{
  const kit = { SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, all: ALL.concat(PAST), afisha: AFISHA.path, enOf: (id) => EV_EN.get(id) ?? null };
  const n = buildNewYear({ ...kit, nav: NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl })) });
  buildNewYear({ ...kit, nav: EN_NAV, lang: 'en' });
  console.log(`site${NY_PATH}: ${n} вариантов (RU и EN)`);
  const ek = { ...kit, hasEv: (id) => ALL.concat(PAST).some((e) => e.id.slice(2) === id && hasPage(e)) && EV_EN.has(id) };
  buildEpiphany({ ...ek, nav: NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl })) });
  buildEpiphany({ ...ek, nav: EN_NAV, lang: 'en' });
  console.log(`site${EPI_PATH}: ${EPI_N} мест (RU и EN)`);
}
// noindex (DEC-W125): метка в <head> у страниц из NOINDEX.
for (const p of NOINDEX) { const f = path.join(SITE_DIR, p, 'index.html'); if (fs.existsSync(f)) fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('<meta charset="utf-8">', `<meta charset="utf-8">\n${NOINDEX_META}`)); }
console.log(`noindex: ${NOINDEX.size} страниц (прошедшие события и английские страницы событий)`);
// Языковые пары (WEB-130): у страницы /en/X/ и её русской пары /X/ — ссылки hreflang (ru, en, x-default = ru) и переключатель RU / EN в верхней полосе.
{
  const add = (file, links, sw) => {
    let h = fs.readFileSync(file, 'utf8');
    // Страницы, сделанные вручную (Green Points), не знают стиля кнопки RU / EN: добавляем его.
    const css = h.includes('.lang {') ? '' : '<style>.lang{flex:none;display:inline-flex;align-items:center;justify-content:center;min-width:40px;min-height:34px;box-sizing:border-box;padding:6px 10px;border-radius:999px;border:1px solid #d5dde3;background:#fff;color:#13263B;font:700 .8rem system-ui,sans-serif;letter-spacing:.04em;text-decoration:none}.topbar .tabs{margin-left:auto}@media (max-width:420px){.topbar:has(.lang) .tabs a{padding-left:7px;padding-right:7px}.topbar:has(.lang){gap:5px}.lang{min-width:34px;padding:6px 6px}}</style>';
    h = h.replace('</head>', `${links}${css}\n</head>`);
    const i = h.indexOf('<nav class="topbar"'), j = i < 0 ? -1 : h.indexOf('</nav>', i);
    if (j > 0) h = h.slice(0, j) + sw + h.slice(j);
    fs.writeFileSync(file, h);
  };
  let n = 0;
  (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (e.name !== 'index.html') continue;
    const en = `/${path.relative(SITE_DIR, dir).split(path.sep).join('/')}/`, ru = en.replace(/^\/en\//, '/'), ruFile = path.join(SITE_DIR, ru, 'index.html');
    if (!fs.existsSync(ruFile)) continue;
    // Если одна из пары закрыта от индексации, hreflang не ставим (только переключатель RU / EN).
    const links = NOINDEX.has(en) || NOINDEX.has(ru) ? '' : `<link rel="alternate" hreflang="ru" href="${SITE_URL}${ru}"><link rel="alternate" hreflang="en" href="${SITE_URL}${en}"><link rel="alternate" hreflang="x-default" href="${SITE_URL}${ru}">`;
    add(f, links, `<a class="lang" href="${ru}" hreflang="ru" lang="ru" aria-label="Русская версия">RU</a>`);
    add(ruFile, links, `<a class="lang" href="${en}" hreflang="en" lang="en" aria-label="English version">EN</a>`);
    n++;
  } })(path.join(SITE_DIR, 'en'));
  console.log(`hreflang: ${n} пар RU / EN`);
}
// Без длинных тире (правило владельца): на всех страницах (текст, данные карточек в скрипте, разметка) «—» заменяется коротким «–»;
// исходные файлы (таблицы, карточки) остаются как есть, поэтому новые тексты исправляются сами при каждой сборке.
{
  let n = 0;
  (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (!e.name.endsWith('.html')) continue;
    const h = fs.readFileSync(f, 'utf8');
    if (!h.includes('—')) continue;
    const out = h.replaceAll('—', '–');
    if (out !== h) { fs.writeFileSync(f, out); n++; }
  } })(SITE_DIR);
  console.log(`длинные тире заменены на коротком в ${n} страницах`);
}
// Узкие телефоны (320–400px): вкладки верхней полосы не помещались и заходили на значок сайта — чуть меньше шрифт и отступы на всех страницах.
{
  const NARROW = '<style>@media (max-width:400px){.topbar .tabs{gap:1px}.topbar .tabs a{padding-left:6px!important;padding-right:6px!important;font-size:.78rem!important}.topbar .lang{min-width:32px!important;padding-left:5px!important;padding-right:5px!important}}@media (max-width:340px){.topbar .tabs a{padding-left:3px!important;padding-right:3px!important;font-size:.7rem!important}}</style>';
  (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (!e.name.endsWith('.html')) continue;
    const h = fs.readFileSync(f, 'utf8');
    if (h.includes('class="topbar"') && !h.includes('max-width:400px){.topbar .tabs')) fs.writeFileSync(f, h.replace('</head>', `${NARROW}\n</head>`));
  } })(SITE_DIR);
}
// Картинки-превью английских страниц (WEB-130): ближайшая og.png из static/en/… по пути страницы (раздел, затем выше до /en/).
{
  const EN_DIR = path.join(SITE_DIR, 'en');
  let n = 0;
  (function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { walk(f); continue; }
    if (e.name !== 'index.html') continue;
    let d = dir, og = null;
    while (d.startsWith(EN_DIR)) { if (fs.existsSync(path.join(d, 'og.png'))) { og = d; break; } d = path.dirname(d); }
    if (!og) continue;
    const url = `${SITE_URL}/${path.relative(SITE_DIR, og).split(path.sep).join('/')}/og.png`;
    const h = fs.readFileSync(f, 'utf8'), out = h.replace(/(<meta property="og:image" content=")[^"]*(")/, `$1${url}$2`);
    if (out !== h) { fs.writeFileSync(f, out); n++; }
  } })(EN_DIR);
  console.log(`английские картинки-превью: ${n} страниц`);
}
// Страница 404 (DEC-W156): обычное меню сайта и четыре дороги дальше. Cloudflare Pages берёт ближайший 404.html, поэтому для /en/ – свой файл.
{
  const { pageKit, CSS: ART_CSS } = await import('./build-articles.mjs');
  const ruNav = NAV.map((p) => ({ path: p.path, tab: p.tab, nav: p.nav, icon: p.tabIcon, art: p.artifactUrl }));
  for (const [lang, nav, dir, title, text, links] of [
    ['ru', ruNav, '', 'Такой страницы нет', 'Адрес изменился, или в ссылке опечатка. Вот куда можно пойти дальше.',
      [[AFISHA.path, 'Афиша', 'Концерты, спектакли и события на этой неделе'], ['/cyprus/guide/', 'Гид по Кипру', 'Бани, ветклиники, аренда авто, школы'], ['/cyprus/articles/', 'Статьи', 'Как устроена жизнь на Кипре'], ['/', 'Главная', 'Всё сразу']]],
    ['en', EN_NAV, 'en', 'This page does not exist', 'The address has changed or the link has a typo. Here is where to go next.',
      [['/en/cyprus/afisha/', "What's on", 'Concerts, shows and events this week'], ['/en/cyprus/guide/', 'Cyprus guide', 'Saunas, vets, car rental, schools'], ['/en/cyprus/articles/', 'Articles', 'How life in Cyprus works'], ['/en/', 'Home', 'Everything in one place']]],
  ]) {
    const k = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: ART_CSS + `
    .nf { list-style: none; padding: 0; margin: 26px 0 0; border-top: 1px solid var(--line); } .nf li { border-bottom: 1px solid var(--line); }
    .nf a { display: grid; gap: 4px; padding: 14px 0; color: inherit; text-decoration: none; } .nf b { font: 700 1.4rem/1.1 var(--display); } .nf span { color: var(--muted); }
    .nf a:hover b { text-decoration: underline; text-underline-offset: 3px; } .nf a:focus-visible { outline: 2px solid var(--patina); outline-offset: 2px; }` });
    const sh = k.shell(null, false);
    const hd = k.head({ title, description: text, url: `${SITE_URL}/`, image: `${SITE_URL}/og.png`, type: 'website' })
      .replace(/<link rel="canonical"[^>]*>/, '<meta name="robots" content="noindex">').replace(/<meta (property="og:|name="twitter)[^>]*>\n?/g, '');
    fs.mkdirSync(path.join(SITE_DIR, dir), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, dir, '404.html'), `${hd}
<div class="wrap">
  ${sh.top}
  <main class="art">
    <h1>${esc(title)}</h1>
    <div class="body"><p>${esc(text)}</p></div>
    <ul class="nf">${links.map(([h, t, d]) => `<li><a href="${h}"><b>${esc(t)}</b><span>${esc(d)}</span></a></li>`).join('')}</ul>
  </main>
  ${sh.foot}
</div>
</body>
</html>
`);
  }
}
// Карта сайта для Google Search Console и Яндекс Вебмастера (DEC-W81): все страницы index.html, кроме 404; robots.txt со ссылкой на неё.
// Cloudflare добавляет к robots.txt свои строки о контенте, индексацию это не запрещает.
const pages = [];
(function walk(dir) { for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
  const f = path.join(dir, e.name);
  if (e.isDirectory()) walk(f); else if (e.name === 'index.html') { const p = `/${path.relative(SITE_DIR, dir).split(path.sep).join('/')}/`.replace(/\/+$/, '/'); if (!NOINDEX.has(p)) pages.push(p); }
} })(SITE_DIR);
// «Поделиться» на карточках и страницах (DEC-W162): кнопка ставится сборкой, чтобы при загрузке ничего не прыгало. Афиша, «Рождество» и «Знакомства» делятся из карточки события.
{
  const v = createHash('sha1').update(fs.readFileSync(path.resolve('static/share.js'))).digest('hex').slice(0, 8);
  const skip = /^\/(en\/)?(about\/|cyprus\/(guide\/|articles\/|afisha\/|christmas\/(znakomstva\/)?)?)?$/;
  const n = { acts: 0, row: 0 };
  // Своё сообщение вместо заголовка, где есть чем зацепить.
  const SAY = { '/cyprus/articles/prazdniki-kipr/': '5 дней отпуска – 11 дней отдыха. Все праздники Кипра на 2027 год', '/en/cyprus/articles/prazdniki-kipr/': '5 days of leave, 11 days off. All Cyprus public holidays in 2027' };
  for (const p of [...new Set(pages.concat([...NOINDEX]))]) {
    const f = path.join(SITE_DIR, p, 'index.html'); if (skip.test(p) || !fs.existsSync(f)) continue;
    let h = fs.readFileSync(f, 'utf8'); if (h.includes('<button type="button" class="shr"') || h.includes('id="s-share"')) continue;
    if (/<p class="past"><b>/.test(h)) continue;  // прошедшее событие звать некого
    const say = SAY[p], btn = `<button type="button" class="shr"${say ? ` data-t="${esc(say)}"` : ''}>${svg('share')}${p.startsWith('/en/') ? 'Share' : 'Поделиться'}</button>`, row = `<p class="shrow">${btn}</p>`;
    if (/class="spot"/.test(h)) h = h.replace(/(<p class="(?:acts|lk)">)([\s\S]*?)(<\/p>)/g, (_, a, b, c) => a + b + btn + c);
    const before = h;
    if (!/class="spot"/.test(h)) h = h.replace(/(<(div|p) class="acts"[^>]*>)([\s\S]*?)(<\/\2>)/, (_, a, t, b, c) => a + b + btn + c);
    if (h !== before) n.acts++;
    else {  // статьи, подборки и карточки без кнопок: под заголовком – после строки с датой, вступления или самого заголовка
      const m = /<main[^>]*>/.exec(h), at = m ? m.index : 0, tail = h.slice(at);
      const re = [/<p class="meta">[\s\S]*?<\/p>/, /<p class="lead">[\s\S]*?<\/p>/, /<h1[^>]*>[\s\S]*?<\/h1>/].map((x) => x.exec(tail)).filter((x) => x && x.index < 6000).sort((a, b) => b.index - a.index)[0];
      if (!re) continue; const k = at + re.index + re[0].length; h = h.slice(0, k) + row + h.slice(k); n.row++;
    }
    fs.writeFileSync(f, h.replace(/<\/body>/, `<script src="/share.js?v=${v}" defer></script>\n</body>`));
  }
  console.log(`«Поделиться»: на карточках ${n.acts}, под заголовком ${n.row}`);
}
// lastmod (16.12): дата последнего настоящего изменения страницы, а не дата сборки. Хеш содержимого и дата хранятся
// в src/data/page-dates.json; у новой для журнала страницы дата берётся из git (последний коммит этого файла), иначе сегодня.
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
const DATES_FILE = path.resolve('src/data/page-dates.json');
const oldDates = fs.existsSync(DATES_FILE) ? JSON.parse(fs.readFileSync(DATES_FILE, 'utf8')) : {};
// Фламинго, которого можно поймать (DEC-W154): только главная, афиша и Гид. Хеш в адресе – чтобы новая версия не застревала в кеше.
{
  const v = createHash('sha1').update(fs.readFileSync(path.resolve('static/flamingo.js'))).digest('hex').slice(0, 8);
  for (const p of ['', 'cyprus/afisha', 'cyprus/guide', 'en', 'en/cyprus/afisha', 'en/cyprus/guide']) {
    const f = path.join(SITE_DIR, p, 'index.html'), h = fs.readFileSync(f, 'utf8');
    fs.writeFileSync(f, h.replace(/<\/body>/, `<script src="/flamingo.js?v=${v}" defer></script>\n</body>`));
  }
}
// «Мой план»: плашка и сердечки на главной (DEC-W163).
{
  const v = createHash('sha1').update(fs.readFileSync(path.resolve('static/plan.js'))).digest('hex').slice(0, 8);
  for (const p of ['', 'en', ...['', 'en/'].flatMap((l) => ['cyprus/afisha', 'cyprus/christmas', 'cyprus/christmas/znakomstva'].map((x) => l + x))]) {
    const f = path.join(SITE_DIR, p, 'index.html'); if (!fs.existsSync(f)) continue;
    fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/<\/body>/, `<script src="/plan.js?v=${v}" defer></script>\n</body>`));
  }
}
// Строка фильтров под меню, когда список прокрутили (DEC-W157): страницы Гида, «Концерты» и «Новый год» – всюду, где есть кнопки фильтров и счётчик найденного.
{
  const v = createHash('sha1').update(fs.readFileSync(path.resolve('static/filters.js'))).digest('hex').slice(0, 8);
  for (const p of pages.concat([...NOINDEX])) {
    const f = path.join(SITE_DIR, p, 'index.html'); if (!fs.existsSync(f)) continue;
    const h = fs.readFileSync(f, 'utf8');
    if (h.includes('class="found"') && /class="chips/.test(h)) fs.writeFileSync(f, h.replace(/<\/body>/, `<script src="/filters.js?v=${v}" defer></script>\n</body>`));
  }
}
const { execSync } = await import('node:child_process');
// На сервере выкладки история git короткая (fetch-depth 50): даты из неё неверные, там новой странице ставим сегодня.
const SHALLOW = (() => { try { return execSync('git rev-parse --is-shallow-repository', { encoding: 'utf8' }).trim() === 'true'; } catch { return true; } })();
// Дата меняется от содержания, а не от оформления: общий стиль стоит внутри каждой страницы, и правка одного шрифта «обновляла» 800 страниц (DEC-W155).
const contentOf = (html) => html.replace(/\n {4,6}<a class="tgl"[\s\S]*?<\/a>|<a class="tgf"[\s\S]*?<\/a>|<p class="shrow">[\s\S]*?<\/p>|<button type="button" class="shr"[^>]*>[\s\S]*?<\/button>/g, '').replace(/<style[^>]*>[\s\S]*?<\/style>/g, '').replace(/<script src="\/(flamingo|filters|share|plan)\.js[^>]*><\/script>\n?/g, '')
  .replace(/<p class="acts">[\s\S]*?<\/p>/g, '');  // кнопки «Билеты» и «Карта» повторяют строки фактов
const newDates = {};
for (const p of pages) {
  const f = path.join(SITE_DIR, p, 'index.html'), h = createHash('sha1').update(contentOf(fs.readFileSync(f, 'utf8'))).digest('hex').slice(0, 16);
  const o = oldDates[p];
  let d = o && o.h === h ? o.d : null;
  if (!d && !o && !SHALLOW) { try { d = execSync(`git log -1 --format=%cs -- "${path.relative(process.cwd(), f)}"`, { encoding: 'utf8' }).trim() || null; } catch { d = null; } }
  newDates[p] = { h, d: d ?? today };
}
fs.writeFileSync(DATES_FILE, JSON.stringify(Object.fromEntries(Object.keys(newDates).sort().map((k) => [k, newDates[k]])), null, 0).replace(/},"/g, '},\n"') + '\n');
fs.writeFileSync(path.join(SITE_DIR, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.sort().map((p) => `  <url><loc>${SITE_URL}${p}</loc><lastmod>${newDates[p].d}</lastmod></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(SITE_DIR, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`sitemap.xml: ${pages.length} страниц`);
console.log(`standalone/site/ — для ${SITE_URL}`);
if (unplaced.size) console.log(`без района (места нет в regions.json): ${[...unplaced].join(', ')}`);
if (noMap.size) console.log(`без карты (города нет в map-places.json): ${[...noMap].join(', ')}`);
