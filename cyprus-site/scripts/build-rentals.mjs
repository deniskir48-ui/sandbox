/**
 * Гид → Автомобили → Аренда авто (DEC-W74): /cyprus/guide/car-rental/ — прокаты с фильтрами, /cyprus/guide/car-rental/<slug>/ — карточка проката.
 * Источник — src/content/rentals/*.yaml (импорт таблицы владельца: scripts/import-rentals.py). Цен нет: в таблице их нет намеренно.
 * Тексты ячеек показываются как есть; коды для фильтров (город, аэропорт, срок, карта) импорт выводит из этих текстов.
 * Доплаты, франшиза, опубликованные цены и «Полезно знать» — src/data/rental-terms.yaml (DEC-W132): отдельно от таблицы, чтобы импорт их не стирал.
 * Агрегаторы — отдельный тип в общем списке (DEC-W76): срок и депозит у них зависят от выбранного проката.
 * Для превью в Claude всё собирается в один файл: карточки открываются внутри страницы (#r-<slug>).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS, NEWTAB } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

const DIR = path.resolve('src/content/rentals');
const HUB_RU = '/cyprus/guide/';
const IDX_RU = '/cyprus/guide/car-rental/';
const GUIDE_ART = 'https://claude.ai/artifact/AAVZbHwPj51BxqjWjEsS5J';
// Где для заголовка страницы (поиск: «аренда авто Ларнака»): один-два города — по названию, больше или агрегатор — «на Кипре».
const CITY_PATH = { limassol: 'limassol', larnaca: 'larnaca', nicosia: 'nicosia', paphos: 'paphos', east: 'ayia-napa-protaras', north: 'north' };
const CITY_IN_EN = { limassol: 'in Limassol', larnaca: 'in Larnaca', nicosia: 'in Nicosia', paphos: 'in Paphos', east: 'in Ayia Napa and Protaras', north: 'in Northern Cyprus' };
const CITY_IN_RU = { limassol: 'в Лимассоле', larnaca: 'в Ларнаке', nicosia: 'в Никосии', paphos: 'в Пафосе', east: 'в Айя-Напе и Протарасе', north: 'на севере Кипра' };
export const RENTALS_ART = 'https://claude.ai/artifact/AUyMnxJfM9ud84n9NBaKTC';
const CITIES_EN = [['limassol', 'Limassol', 'in Limassol'], ['larnaca', 'Larnaca', 'in Larnaca'], ['nicosia', 'Nicosia', 'in Nicosia'], ['paphos', 'Paphos', 'in Paphos'],
  ['east', 'Ayia Napa and Protaras', 'in Ayia Napa and Protaras'], ['north', 'North', 'in the north']];
const KIND_EN = { local: 'Local company', network: 'Chain', carsharing: 'Car sharing', aggregator: 'Aggregator' };
const KINDS_EN = { local: 'Local', network: 'Chain', carsharing: 'Car sharing', aggregator: 'Aggregators' };
const TERM_EN = { minutes: 'From a few minutes', day: 'From one day', month: 'From one month', long: 'Long-term only' };
const TERM_LABEL_EN = { 'От дня': 'From one day', 'От 2–3 дней': 'From 2–3 days', 'От 3 дней': 'From 3 days', 'От 4 дней': 'From 4 days', 'От месяца': 'From one month',
  'От нескольких минут': 'From a few minutes', 'Только долгий срок': 'Long-term only', 'Зависит от проката': 'Depends on the company' };
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const verifiedEn = (v) => { const m = String(v || '').match(/^(\d\d)\.(\d\d)(?:–(\d\d)\.(\d\d))?\.(\d{4})$/);
  if (!m) return v || ''; const d = (dd, mm) => `${+dd} ${MON_EN[+mm - 1]}`; return m[3] ? `${d(m[1], m[2])} and ${d(m[3], m[4])} ${m[5]}` : `${d(m[1], m[2])} ${m[5]}`; };
const CITIES_RU = [['limassol', 'Лимассол', 'в Лимассоле'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['nicosia', 'Никосия', 'в Никосии'], ['paphos', 'Пафос', 'в Пафосе'],
  ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе'], ['north', 'Север', 'на севере']];
// Фильтры владельца (DEC-W75): тип, минимальный срок, депозит, город. Тип и срок считает импорт (kind, term, term_label).
const KINDS = [['local', 'Местный прокат', 'Местный'], ['network', 'Сеть', 'Сеть'], ['carsharing', 'Каршеринг', 'Каршеринг'], ['aggregator', 'Агрегатор', 'Агрегаторы']];
const KIND_LABEL_RU = Object.fromEntries(KINDS.map(([k, t]) => [k, t]));
const TERMS = [['minutes', 'От нескольких минут'], ['day', 'От дня'], ['month', 'От месяца'], ['long', 'Только долгий срок']];
// Хлебные крошки для поисковиков (BreadcrumbList): [['Гид', url], …].
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
// «30.11–01.12.2026» → «30 ноября и 1 декабря 2026 года»; «01.12.2026» → «1 декабря 2026 года».
const verifiedRu = (v) => {
  const m = String(v || '').match(/^(\d\d)\.(\d\d)(?:–(\d\d)\.(\d\d))?\.(\d{4})$/);
  if (!m) return v || '';
  const d = (dd, mm) => `${+dd} ${MON[+mm - 1]}`;
  return m[3] ? `${d(m[1], m[2])} и ${d(m[3], m[4])} ${m[5]} года` : `${d(m[1], m[2])} ${m[5]} года`;
};
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const rentWordRu = (n) => plural(n, 'прокат', 'проката', 'прокатов');
const NA_RU = 'не указано';
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Позиция города в тексте «Города» (для «Айя-Напа и Протарас» — первое из названий).
const CITY_RX = { limassol: /Лимассол/, larnaca: /Ларнак/, nicosia: /Никоси/, paphos: /Пафос|Корал-Бэй|Полис|Лачи/, east: /Айя-Нап|Протарас|Паралимни/, north: /Фамагуст|Искеле|Кирени|север/ };

// В строке списка города — в одну строку (DEC-W78): больше двух — «Ларнака, Пафос и ещё 6»,
// доставка — словом «доставка»; полный текст — в карточке и во всплывающей подсказке.

const plainName = (n) => n.replace(/\s*\(.*?\)\s*$/, '');

// Английская версия (WEB-130, шаг 2): src/content/rentals-en/<slug>.yaml — переведённые текстовые поля (города, офис, контакты, сроки, условия,
// особенности, источники). Название, тип, коды для фильтров и отметки — из русской карточки (r._ru). Прокат без перевода в английский список не попадает.
// После нового импорта таблицы (scripts/import-rentals.py) перевод изменившихся карточек нужно обновить.
const DIR_EN = path.resolve('src/content/rentals-en');
export function loadRentals(lang = 'ru') {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => {
    const ru = { slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) };
    if (lang !== 'en') return ru;
    const fe = path.join(DIR_EN, f);
    if (!fs.existsSync(fe)) return null;
    // Голые yes/no YAML читает как true/false: возвращаем словами.
    const en = Object.fromEntries(Object.entries(yaml.load(fs.readFileSync(fe, 'utf8'))).map(([k, v]) => [k, v === true ? 'yes' : v === false ? 'no' : v]));
    return { ...ru, ...en, _ru: ru };
  }).filter((r) => r && r.status === 'published').sort((a, b) => a.order - b.order);
}

const TERMS_FILE = path.resolve('src/data/rental-terms.yaml');
// Подписи доплат: [ключ, по-русски, по-английски]
const FEES = [['driver2', 'Второй водитель', 'Second driver'], ['seat', 'Детское кресло', 'Child seat'], ['young', 'Молодой водитель', 'Young driver'], ['senior', 'Пожилой водитель', 'Senior driver'],
  ['airport', 'Аэропорт', 'Airport'], ['delivery', 'Доставка', 'Delivery'], ['night', 'Вне рабочих часов', 'Out of hours'], ['oneway', 'Вернуть в другом месте', 'Return elsewhere'],
  ['zero', 'Уменьшить франшизу', 'Reduce the excess'], ['glass', 'Страховка шин и стёкол', 'Tyre and glass cover'], ['km', 'Лишний километр', 'Extra kilometre'], ['late', 'Опоздание', 'Late return'], ['fine', 'Обработка штрафа', 'Fine admin fee']];

export const CSS = `${SCH_CSS}${SEC_CSS}
    .sec[id] { scroll-margin-top: 80px; } .fees td:first-child { width: 40%; color: var(--muted); } .tw { overflow-x: auto; }
    @media (max-width: 640px) { .ptab { font-size: .92rem; } .ptab th, .ptab td { padding-right: 8px; } }
    /* Аренда авто: тип справа в строке названия, группы фактов в карточке. */
    .slist .kind { color: var(--muted); font-size: .88rem; font-weight: 600; white-space: nowrap; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; }
    .grp + .facts { margin-top: 10px; }
    .facts .na { color: var(--muted); }
    .ftext { margin: 12px 0 0; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .sels.s3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    @media (max-width: 640px) { .sels.s3 { grid-template-columns: 1fr 1fr; } .sels.s3 > :last-child { grid-column: 1 / -1; } }
    /* Строка проката (DEC-W77): на широком экране одна строка — название, города, срок, тип; на телефоне две: название и тип, города и срок. */
    .rl a { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) minmax(168px, max-content) 118px; align-items: center; column-gap: 20px; padding: 13px 0; }
    .rl .nm { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-width: 0; }
    .rl b { font-size: 1.28rem; }
    .rl .ct { color: var(--muted); font-size: .92rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .rl .nm { flex-wrap: nowrap; } .rl b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .rl .nm .tag { white-space: nowrap; }
    .rl .pill { white-space: nowrap; }
    .rl .kd { color: var(--muted); font-size: .86rem; font-weight: 600; text-align: right; }
    @media (max-width: 960px) {
      .rl b { font-size: 1.15rem; min-width: 0; } .rl .nm .tag { font-size: .72rem; padding: 1px 7px; } .rl .kd { font-size: .8rem; }
      .rl .tm { padding-top: 1px; }
      /* Телефон (DEC-W82): название и «Проверено лично» — первая строка целиком, города — вторая, срок и тип — третья; ничего не обрезается. */
      .rl .kd { text-align: left; padding-top: 4px; }
      .rl a { grid-template-columns: auto minmax(0, 1fr); grid-template-areas: "nm nm" "ct ct" "tm kd"; row-gap: 4px; column-gap: 12px; align-items: start; padding: 12px 0; }
      .rl .nm { grid-area: nm; } .rl .ct { grid-area: ct; } .rl .tm { grid-area: tm; } .rl .kd { grid-area: kd; }
    }
    .kicker { margin: 6px 0 0; color: var(--muted); font-weight: 600; }
`;

export function buildRentals({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru);
  const HUB = `${EN ? '/en' : ''}${HUB_RU}`, IDX = `${EN ? '/en' : ''}${IDX_RU}`;
  if (EN) artifactOut = null;
  const CITIES = EN ? CITIES_EN : CITIES_RU, CITY_IN = EN ? CITY_IN_EN : CITY_IN_RU, NA = EN ? 'not stated' : NA_RU;
  const KIND_LABEL = EN ? KIND_EN : KIND_LABEL_RU, kindOf = (r) => KIND_LABEL[r.kind] || r.type;
  const rentWord = (n) => (EN ? (n === 1 ? 'rental company' : 'rental companies') : rentWordRu(n));
  const termLabel = (r) => (EN ? TERM_LABEL_EN[r.term_label] ?? TERM_EN[r.term] ?? r.term_label : r.term_label);
  const whereIn = (r) => { const c = r.kind === 'aggregator' ? [] : r.city_codes.filter((x) => CITY_IN[x]);
    return c.length === 1 ? CITY_IN[c[0]] : c.length === 2 && !c.some((x) => x === 'east' || x === 'north') ? `${CITY_IN[c[0]]} ${t('и', 'and')} ${CITY_IN[c[1]].slice(EN ? 3 : 2)}` : t('на Кипре', 'in Cyprus'); };
  const verified = (v) => (EN ? verifiedEn(v) : verifiedRu(v));
  const cityLine = (tx, keep) => { const [base, ...rest] = tx.split(/, (?=доставка|delivery)/); const c = base.split(', ');
    return cap(c.length > Math.max(keep, 2) ? `${c.slice(0, keep).join(', ')} ${t('и ещё', 'and')} ${c.length - keep}${t('', ' more')}` : base) + (rest.length ? ` · ${t('доставка', 'delivery')}` : ''); };
  const pos = (r, [c]) => { const i = String((r._ru ?? r).cities || '').search(CITY_RX[c]); return i < 0 ? 1e9 : i; };
  const all = loadRentals(lang);
  // Агрегаторы — в общем списке последними, отдельным типом (DEC-W76).
  const list = all;
  const aggs = all.filter((r) => r.kind === 'aggregator');
  const firms = all.length - aggs.length;
  const kit = sectionKit(esc), { metaDesc } = kit;
  const section = (x) => kit.section(x).replace(/(€\d+) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(>от) (?=€)/g, '$1\u00a0'); // «€1 100» и «от €196» не рвутся на строки
  const terms = yaml.load(fs.readFileSync(TERMS_FILE, 'utf8')), T = terms.items, lg = EN ? 'en' : 'ru';
  for (const k of Object.keys(T)) if (!all.some((r) => r.slug === k)) throw new Error(`rental-terms.yaml: нет проката ${k}`);
  const more = (r, k) => T[r.slug]?.[k]?.[lg], termsDate = (() => { const [y, m, d] = terms.checked.split('-'); return `${d}.${m}.${y}`; })();
  const { fonts, shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: CSS, lang });
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, list.filter((r) => r.city_codes.includes(c)).length]));

  // Телефоны и мессенджеры — ссылками: +357/+90 → tel или wa.me (если в той же части стоит WhatsApp), @ник → Telegram или Instagram.
  const phones = (t) => esc(t).replace(/\+\d{2,3}(?: ?\d)+/g, (n) => `<a href="tel:${n.replace(/\s/g, '')}">${n}</a>`);
  const messengers = (t) => t.split(', ').map((part) => {
    const wa = /WhatsApp/.test(part), ig = /Instagram/.test(part);
    return esc(part)
      .replace(/\+\d{2,3}(?: ?\d)+/g, (n) => (wa ? `<a href="https://wa.me/${n.replace(/\D/g, '')}" target="_blank" rel="noopener">${n}</a>` : `<a href="tel:${n.replace(/\s/g, '')}">${n}</a>`))
      .replace(/@([A-Za-z0-9_.]+[A-Za-z0-9_])/g, (_, h) => `<a href="${ig ? `https://www.instagram.com/${h}/` : `https://t.me/${h}`}" target="_blank" rel="noopener">@${h}</a>`);
  }).join(', ');
  const site = (t) => (/^https?:\/\//.test(t) ? `<a href="${esc(t)}" target="_blank" rel="noopener">${esc(t.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : esc(t));
  const mail = (t) => (/^\S+@\S+\.\S+$/.test(t) ? `<a href="mailto:${esc(t)}">${esc(t)}</a>` : esc(t));
  const srcLink = (t) => (/^https?:\/\//.test(t) ? `<a href="${esc(t)}" target="_blank" rel="noopener">${esc(decodeURI(t).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{70}).+$/, '$1…'))}</a>` : esc(cap(t)));

  // Кнопки карты — на каждый офис с адресом латиницей («Лимассол: Amathountos Ave…»); город без адреса на карту не ставим.
  const offices = (r) => (r.office || '').split('; ').map((p) => { const m = p.match(/^([^:]{2,30}): (.+)$/); return m ? [m[1], m[2]] : [null, p]; })
    .filter(([, a]) => /[A-Za-zİı]{3}/.test(a)).map(([l, a]) => [l, a.replace(/\s*\((ежедневно|напротив|daily|opposite)[^)]*\)/, '')]);
  const maps = (r) => {
    const o = offices(r), url = (a) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${plainName(r.name)}, ${a}, Cyprus`)}`;
    if (!o.length) return '';
    return `<div class="acts">${o.length === 1 ? `<a class="btn" href="${url(o[0][1])}" target="_blank" rel="noopener">${t('Открыть на карте', 'Open in Google Maps')} ↗</a>`
      : o.map(([l, a]) => `<a class="btn" href="${url(a)}" target="_blank" rel="noopener">${esc(cap(l || t('Офис', 'Office')))} ${t('на карте', 'on the map')} ↗</a>`).join('')}</div>`;
  };

  // Плитка: название и тип; города; одна плашка — минимальный срок аренды (у всех об одном); метка «Проверено лично».
  const tile = (r, href) => `
      <li data-city="${r.city_codes.join(' ')}" data-kind="${r.kind}" data-term="${r.term}" data-dep="${r.deposit_flag || ''}"><a href="${href}">
        <span class="nm"><b>${esc(r.name)}</b>${r.checked ? `<span class="tag" title="${t('Автор City Compas пользовался этим прокатом сам', 'The City Compas author has used this company himself')}">${t('Проверено лично', 'Personally checked')}</span>` : ''}</span>
        <span class="ct"${r.cities && r.cities !== NA ? ` title="${esc(cap(r.cities))}"` : ''}>${r.cities && r.cities !== NA ? esc(cityLine(r.cities, 2)) : t('Города не указаны', 'Cities not stated')}</span>
        <span class="tm"><span class="pill" title="${t('Минимальный срок аренды', 'Minimum rental period')}">${esc(termLabel(r))}</span></span>
        <span class="kd">${esc(kindOf(r))}</span>
      </a></li>`;

  // Карточка: контакты (пустые и «не указано» скрыты, кроме телефона), сроки и условия (с «не указано»), особенности, источники.
  const row = (dt, v, fmt = esc, always = false) => (v && (v !== NA || always) ? `<dt>${dt}</dt><dd${v === NA ? ' class="na"' : ''}>${v === NA ? NA : fmt(v)}</dd>` : '');
  // Агрегатор: показываем только те правила, которые площадка публикует для всех машин (DEC-W144); остальное зависит от проката.
  const fixed = (v) => (/^(зависит|depends)/.test(v || '') ? '' : v), ownRules = (r) => Boolean(fixed(r.north));
  const aggFacts = (r) => { const f = `${row(t('Возраст', 'Age'), fixed(r.age))}${row(t('Франшиза', 'Excess'), more(r, 'excess'))}${row(t('Топливо', 'Fuel'), more(r, 'fuel'))}${row(t('Пробег', 'Mileage'), more(r, 'km'))}${row(t('Отмена', 'Cancellation'), more(r, 'cancel'))}${row(t('Выезд на север', 'Driving to the north'), fixed(r.north))}`;
    return f ? `<h2 class="grp">${t('Правила площадки', 'Platform rules')}</h2><dl class="facts">${f}</dl>` : ''; };
  const detail = (r, artifact) => {
    const agg = r.type === 'Агрегатор';
    // Главный город — первый в тексте «Города»; в «Ещё прокаты» до 12 ссылок, сначала того же типа.
    const city = agg ? null : CITIES.filter(([c]) => r.city_codes.includes(c)).sort((a, b) => pos(r, a) - pos(r, b))[0];
    const near = city ? list.filter((x) => x.slug !== r.slug && x.city_codes.includes(city[0])) : [];
    const others = [...near.filter((x) => x.type === r.type), ...near.filter((x) => x.type !== r.type)].slice(0, 12);
    const link = (x) => (artifact ? `#r-${x.slug}` : `${IDX}${x.slug}/`);
    return `
    <p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">${t('Гид', 'Guide')}</a> · <a href="${artifact ? '#' : IDX}">${t('Аренда авто', 'Car rental')}</a>${city ? ` · <a href="${artifact ? `#city-${city[0]}` : (CITY_PATH[city[0]] ? `${IDX}${CITY_PATH[city[0]]}/` : `${IDX}?city=${city[0]}`)}">${esc(city[1])}</a>` : ''}</p>
    <h1>${esc(r.name)}</h1>
    <p class="kicker">${esc([r.type === 'Агрегатор' ? t('Агрегатор', 'Aggregator') : kindOf(r), termLabel(r) && `${t('минимальный срок', 'minimum period')}: ${termLabel(r).toLowerCase()}`].filter(Boolean).join(' · '))}</p>
    ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    ${r.checked ? `<section class="op"><h2>${t('Проверено лично', 'Personally checked')}</h2><p class="who">${EN ? `The City Compas author has used this ${r.kind === 'carsharing' ? 'service' : 'company'} himself.` : `Автор City Compas пользовался ${r.kind === 'carsharing' ? 'этим сервисом' : 'этим прокатом'} сам.`}</p>${r.author_review && r.features ? `<p>${esc(r.features)}</p>` : ''}</section>` : ''}
    ${more(r, 'summary') ? `<p class="lead">${esc(more(r, 'summary'))}</p>` : ''}
    <h2 class="grp">${t('Где и как связаться', 'Where and how to contact')}</h2>
    <dl class="facts">
      ${row(t('Города', 'Cities'), r.cities)}${row(t('Офис', 'Office'), r.office, (x) => x.split('; ').map(esc).join('<br>'))}${row(t('Аэропорты', 'Airports'), r.airports)}${row(t('Доставка', 'Delivery'), r.delivery)}
      ${agg ? '' : row(t('Телефон', 'Phone'), r.phone || NA, phones, true)}${row(t('Мессенджеры', 'Messengers'), r.messengers, messengers)}${row('Email', r.email, mail)}${row(t('Сайт', 'Website'), r.website, site)}
    </dl>
    ${maps(r)}
    ${T[r.slug]?.prices ? section({ title: T[r.slug].prices[lg].title || t('Цены', 'Prices'), table: T[r.slug].prices[lg], after: T[r.slug].prices[lg].note }) : ''}
    ${T[r.slug]?.fees ? section({ title: t('Что добавится к цене', 'What is added to the price'), table: { rows: FEES.filter(([k]) => T[r.slug].fees[k]).map(([k, ru, en]) => [EN ? en : ru, T[r.slug].fees[k][lg]]) } }).replace('class="ptab"', 'class="ptab fees"') : ''}
    ${more(r, 'notes') ? section({ title: t('Полезно знать', 'Good to know'), list: more(r, 'notes') }) : ''}
    ${agg ? `<p class="note">${ownRules(r) ? t('Площадка собирает предложения разных прокатов. Срок, права, оплата и депозит зависят от проката и тарифа, которые вы выберете.', 'The platform collects offers from different rental companies. Rental period, licence, payment and deposit depend on the company and rate you choose.') : t('Площадка собирает предложения разных прокатов. Срок, возраст, права, оплата, депозит и выезд на север зависят от проката и тарифа, которые вы выберете.', 'The platform collects offers from different rental companies. Rental period, age, licence, payment, deposit and driving to the north depend on the company and rate you choose.')}</p>${aggFacts(r)}` : `
    <h2 class="grp">${t('Сроки', 'Rental periods')}</h2>
    <dl class="facts">${row(t('На день', 'One day'), r.day, esc, true)}${row(t('На неделю', 'One week'), r.week, esc, true)}${row(t('На месяц', 'One month'), r.month, esc, true)}${row(t('Долгий срок', 'Long term'), r.long_term, esc, true)}</dl>
    <h2 class="grp">${t('Условия', 'Conditions')}</h2>
    <dl class="facts">${row(t('Возраст и стаж', 'Age and experience'), r.age, esc, true)}${row(t('Права не из ЕС и МВУ', 'Non-EU licence and IDP'), r.licence, esc, true)}${row(t('Без кредитной карты', 'Without a credit card'), r.no_credit_card, esc, true)}${row(t('Оплата', 'Payment'), r.payment, esc, true)}${row(t('Депозит', 'Deposit'), r.deposit, esc, true)}${row(t('Франшиза', 'Excess'), more(r, 'excess'))}${row(t('Топливо', 'Fuel'), more(r, 'fuel'))}${row(t('Пробег', 'Mileage'), more(r, 'km'))}${row(t('Отмена', 'Cancellation'), more(r, 'cancel'))}${row(t('Выезд на север', 'Driving to the north'), r.north, esc, true)}${row(t('Русский язык', 'Russian language'), r.russian || NA, esc, true)}</dl>`}
    ${r.features && !r.author_review ? `<h2 class="grp">${t('Особенности', 'Notes')}</h2><p class="ftext">${esc(r.features)}</p>` : ''}
    ${r.sources?.length ? `<h2 class="grp">${t('Источники', 'Sources')}</h2><ul class="src">${r.sources.map((s) => `<li>${srcLink(s)}</li>`).join('')}</ul>` : ''}
    <p class="meta">${EN ? `Checked on ${esc(verified(r.verified))}${T[r.slug] ? `, prices and fees on ${esc(verified(termsDate))}` : ''}. “Not stated” means the company does not publish this on its website or in its terms; it does not mean there is no restriction or fee. Conditions, deposits and licence requirements change, so confirm with the company before booking.` : `Проверено ${esc(verifiedRu(r.verified))}${T[r.slug] ? `, цены и доплаты ${esc(verifiedRu(termsDate))}` : ''}. «Не указано» значит, что прокат не публикует это на сайте или в условиях; это не значит, что ограничения или платежа нет. Условия, депозит и требования к правам меняются: перед бронью сверяйте с прокатом.`}</p>
    ${others.length ? `<nav class="more" aria-label="${t('Другие прокаты', 'Other rental companies')}"><h2>${t('Ещё прокаты', 'More rental companies')} ${esc(city[2])}</h2><ul>${others.map((x) => `<li><a href="${link(x)}">${esc(x.name)}</a></li>`).join('')}${near.length > others.length ? `<li><a href="${artifact ? `#city-${city[0]}` : (CITY_PATH[city[0]] ? `${IDX}${CITY_PATH[city[0]]}/` : `${IDX}?city=${city[0]}`)}">${t('Все', 'All')} ${near.length + 1} ${rentWord(near.length + 1)} ${esc(city[2])} →</a></li>` : ''}</ul></nav>` : ''}`;
  };

  const intro = (artifact, h1 = t('Аренда авто на Кипре', 'Car rental in Cyprus')) => `<p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">${t('Гид', 'Guide')}</a> · ${t('Автомобили', 'Cars')}</p>
    <h1>${esc(h1)}</h1>
    <p class="lead">${t('Прокаты, каршеринг и агрегаторы по всему Кипру. В карточке каждого: где забрать машину, с какого возраста дают, нужна ли кредитная карта, какой депозит и можно ли ехать на север. Со ссылками на сайты и условия самих прокатов.', 'Rental companies, car sharing and aggregators across Cyprus. Each card shows where to pick up the car, the minimum age, whether you need a credit card, the deposit and whether you can drive to the north. With links to the companies’ own websites and terms.')}</p>`;
  const chips = `<div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>`;
  const opt = (id, label, allText, items) => `<label class="sel"><span>${label}</span><select id="${id}"><option value="">${allText}</option>${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
  const sels = `<div class="sels s3">
      ${opt('f-kind', t('Тип', 'Type'), t('Любой', 'Any'), KINDS.filter(([k]) => list.some((r) => r.kind === k)).map(([k, , x]) => [k, EN ? KINDS_EN[k] : x]))}
      ${opt('f-term', t('Срок аренды', 'Rental period'), t('Любой', 'Any'), TERMS.filter(([x]) => list.some((r) => r.term === x)).map(([k, x]) => [k, EN ? TERM_EN[k] : x]))}
      ${opt('f-dep', t('Депозит', 'Deposit'), t('Любой', 'Any'), [['yes', t('Есть', 'Yes')], ['no', t('Нет', 'No')]])}
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${rentWord(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>${t('Сбросить фильтры', 'Reset filters')}</button></p>`;
  const howto = EN ? `<section class="howto" aria-labelledby="howto">
      <h2 id="howto">What to check before booking</h2>
      <p><b>Card and deposit.</b> In the cards, the deposit means a security deposit, not the insurance excess; where an excess is given, it is marked. Many chains block the deposit only on the main driver’s credit card. Some local companies accept a debit card or cash.</p>
      <p><b>Licence.</b> For licences not in Latin script, many companies ask for an international driving permit (IDP). If the requirement is not stated, check it before booking.</p>
      <p><b>The north.</b> With many companies from the south, the insurance does not cover the north, and some do not allow driving there at all. Companies that operate in the north are under the “North” button.</p>
      <p><b>“Not stated”.</b> The company does not publish this on its website or in its terms. It does not mean there is no restriction or fee.</p>
    </section>` : `<section class="howto" aria-labelledby="howto">
      <h2 id="howto">Что проверить перед бронью</h2>
      <p><b>Карта и депозит.</b> Депозит в карточках означает залог, а не франшизу; где указана франшиза, это отмечено. Многие сети блокируют залог только на кредитной карте основного водителя. У части местных прокатов подходит дебетовая карта или наличные.</p>
      <p><b>Права.</b> Для прав не на латинице многие прокаты просят международное водительское удостоверение (МВУ). Если требование не указано, уточните его до брони.</p>
      <p><b>Север.</b> У многих прокатов с юга страховка на севере не действует, а у части выезд туда запрещён. Прокаты, которые работают на севере, собраны под кнопкой «Север».</p>
      <p><b>«Не указано».</b> Значит, что прокат не публикует это на сайте или в условиях. Это не значит, что ограничения или платежа нет.</p>
    </section>`;
  const filterJs = (artifact, pre = '') => `<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#rl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'),
    sel = { kind: document.getElementById('f-kind'), term: document.getElementById('f-term'), dep: document.getElementById('f-dep') },
    st = { city: '', kind: '', term: '', dep: '' };
  ${EN ? "function word(n) { return st.kind === 'aggregator' ? (n === 1 ? 'aggregator' : 'aggregators') : (n === 1 ? 'rental company' : 'rental companies'); }" : "function word(n) { var a = n % 10, b = n % 100, w = st.kind === 'aggregator' ? ['агрегатор', 'агрегатора', 'агрегаторов'] : ['прокат', 'проката', 'прокатов']; return a === 1 && b !== 11 ? w[0] : a >= 2 && a <= 4 && (b < 12 || b > 14) ? w[1] : w[2]; }"}
  function has(list, v) { return (' ' + list + ' ').indexOf(' ' + v + ' ') >= 0; }
  function ok(li) {
    var d = li.dataset;
    if (st.city && !has(d.city, st.city)) return false;
    if (st.kind && d.kind !== st.kind) return false;
    if (st.term && d.term !== st.term) return false;
    if (st.dep && d.dep !== st.dep) return false;
    return true;
  }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = ok(li); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    Object.keys(sel).forEach(function (k) { sel[k].value = st[k]; sel[k].classList.toggle('on', !!st[k]); });
    found.textContent = n + ' ' + word(n);
    empty.hidden = n > 0;
    reset.hidden = !(st.city || st.kind || st.term || st.dep);
    ${artifact ? '' : "if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }"}
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  Object.keys(sel).forEach(function (k) { sel[k].addEventListener('change', function () { st[k] = sel[k].value; apply(true); }); });
  reset.addEventListener('click', function () { Object.keys(st).forEach(function (k) { st[k] = ''; }); apply(true); });
  ${artifact ? '' : "var q = new URLSearchParams(location.search); st.city = '" + pre + "'; Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);"}
  window.__setCity = function (c) { st.city = c; apply(false); };
})();</script>`;
  // Сравнение прокатов — только на общей странице: на страницах городов тот же список без повтора текста.
  const A = (slug, tx) => { const x = all.find((q) => q.slug === slug); if (!x) throw new Error(`rentals: нет проката ${slug}`); return `[${tx || plainName(x.name)}](${IDX}${slug}/)`; };
  const names = (xs) => xs.map((x) => A(x)).join(', ');
  const compare = [
    ['price', { title: t('Сколько стоит неделя и месяц', 'What a week and a month cost'),
      text: t(`Небольшая машина по ценам на сайтах прокатов ${verifiedRu(termsDate)}. Это зима: летом почти везде дороже. Дневные цены мы умножили на 7 и 30.`, `A small car at prices on company websites on ${verifiedEn(termsDate)}. This is winter: summer costs more almost everywhere. Daily prices are multiplied by 7 and 30.`),
      table: { head: EN ? ['Company and car', 'Week', 'Month'] : ['Прокат и машина', 'Неделя', 'Месяц'], rows: EN ? [
        [`${A('carrentalcyprus')}, Nissan Note, automatic`, '€140', '€360'], [`${A('lanarent')}, VW Polo, automatic`, '€140', '€390'], [`${A('camel-car-hire')}, Suzuki Swift, automatic`, '€224', '€450'],
        [`${A('rent-and-drive')}, Nissan Note`, '€210', '€620 for 31 days'], [`${A('rents-in-cyprus')}, Nissan March, automatic`, '–', '€609'], [`${A('houlos-car-rental')}, Toyota Yaris, automatic`, 'from €196', '–'],
        [`${A('layth-rent-a-car')}, economy, automatic`, 'from €175', '–'], [`${A('suncars')}, Suzuki Alto`, '–', '€350'], [`${A('getmancar')}, 500 km a month`, '–', '€379 in winter, €850 in summer'], [`${A('kipra-rent-a-car')} (north), economy, automatic`, '€203', '€690']] : [
        [`${A('carrentalcyprus')}, Nissan Note, автомат`, '€140', '€360'], [`${A('lanarent')}, VW Polo, автомат`, '€140', '€390'], [`${A('camel-car-hire')}, Suzuki Swift, автомат`, '€224', '€450'],
        [`${A('rent-and-drive')}, Nissan Note`, '€210', '€620 за 31 день'], [`${A('rents-in-cyprus')}, Nissan March, автомат`, '–', '€609'], [`${A('houlos-car-rental')}, Toyota Yaris, автомат`, 'от €196', '–'],
        [`${A('layth-rent-a-car')}, эконом, автомат`, 'от €175', '–'], [`${A('suncars')}, Suzuki Alto`, '–', '€350'], [`${A('getmancar')}, 500 км в месяц`, '–', '€379 зимой, €850 летом'], [`${A('kipra-rent-a-car')} (север), эконом, автомат`, '€203', '€690']] },
      after: t('У большинства прокатов цены видны только после выбора дат.', 'Most companies show prices only after you choose dates.') }],
    ['excess', { title: t('Франшиза: сколько заплатите при аварии', 'Excess: what you pay after an accident'),
      text: t('Франшиза – ваша доля ремонта. Депозит – деньги, которые блокируют заранее. Часто эти суммы равны, но не всегда. Шины, стёкла и днище обычная страховка чаще всего не покрывает.', 'The excess is your share of the repair bill. The deposit is money blocked in advance. The two are often equal, but not always. Standard cover usually leaves out tyres, glass and the underside.'),
      table: { head: EN ? ['Company', 'Small car', 'Cost to reduce it to zero'] : ['Прокат', 'Малая машина', 'Сколько стоит снять'], rows: EN ? [
        [A('petsas'), '€700', '€10 per day, free from 7 days'], [A('camel-car-hire'), '€700', '€7.50–9 per day'], [A('astra'), '€700', '€10 per day'], [A('rent-and-drive'), '€600', '€10 per day'], [A('privilege-rent-a-car'), '€300–500', '€11 per day, from 7 days'],
        [A('smoothride'), '€1,071', '€13 per day'], [A('europcar'), 'from €1,100', 'from €14 per day'], [A('hertz'), '€800', '€12 per day to €250, another €8 to zero'], [A('thrifty'), '€900', '€15 per day to €350, another €12 to zero'],
        [A('rents-in-cyprus'), 'full damage', '€15 per day, down to €300 only'], [A('ridenow'), '€2,500', 'CDW+ in the app, down to €199 only']] : [
        [A('petsas'), '€700', '€10 в день, от 7 дней бесплатно'], [A('camel-car-hire'), '€700', '€7,50–9 в день'], [A('astra'), '€700', '€10 в день'], [A('rent-and-drive'), '€600', '€10 в день'], [A('privilege-rent-a-car'), '€300–500', '€11 в день, от 7 дней'],
        [A('smoothride'), '€1 071', '€13 в день'], [A('europcar'), 'от €1 100', 'от €14 в день'], [A('hertz'), '€800', '€12 в день до €250, ещё €8 до нуля'], [A('thrifty'), '€900', '€15 в день до €350, ещё €12 до нуля'],
        [A('rents-in-cyprus'), 'весь ущерб', '€15 в день, только до €300'], [A('ridenow'), '€2 500', 'CDW+ в приложении, только до €199']] } }],
    ['extras', { title: t('Что добавляют к цене', 'What gets added to the price'), list: EN ? [
      `Second driver: free at ${names(['petsas', 'camel-car-hire', 'houlos-car-rental', 'layth-rent-a-car', 'phelena-rent-a-car', 'champion-rental'])}. Elsewhere usually €3–7 per day.`,
      'Drivers under 25: €5–15 per day. After 70 many companies charge the same.', 'Pick-up or return out of hours: €20–35.', 'Child seat: free at many local companies, up to €9 per day at the chains.',
      `Airport: free at some, a €20 charge at others (${names(['petsas', 'europcar'])}).`, 'Traffic fine: on top of the fine itself, the company takes €10–40 for processing it.'] : [
      `Второй водитель: бесплатно у ${names(['petsas', 'camel-car-hire', 'houlos-car-rental', 'layth-rent-a-car', 'phelena-rent-a-car', 'champion-rental'])}. У других обычно €3–7 в день.`,
      'Водитель до 25 лет: €5–15 в день. После 70 лет многие берут столько же.', 'Выдача или возврат вне рабочих часов: €20–35.', 'Детское кресло: у многих местных прокатов бесплатно, у сетей до €9 в день.',
      `Аэропорт: у одних бесплатно, у других сбор €20 (${names(['petsas', 'europcar'])}).`, 'Штраф за нарушение: кроме самого штрафа прокат возьмёт €10–40 за оформление.'] }],
    ['choose', { title: t('Как выбрать', 'How to choose'), list: EN ? [
      `No deposit and no credit card: ${names(['a-and-g-neophytou', 'houlos-car-rental', 'layth-rent-a-car', 'phelena-rent-a-car', 'privilege-rent-a-car'])}.`,
      `A week with full insurance: at ${A('petsas')} zero excess is included from 7 days.`, `A month or longer: ${names(['suncars', 'getmancar', 'smoothride', 'hertz-flex-drive', 'camel-car-hire'])}. ${`[Rental, subscription or leasing](/en/cyprus/articles/arenda-avto-kipr/)`}: which is cheaper.`,
      `A couple of hours: ${A('ridenow')}.`, `Drivers over 75: ${names(['rents-in-cyprus', 'elephant-rent-a-car'])} accept drivers up to 90.`,
      `Driving to the north: ${A('layth-rent-a-car')} allows it, ${A('rents-in-cyprus')} needs permission. Arrange insurance for the north separately.`] : [
      `Без депозита и кредитки: ${names(['a-and-g-neophytou', 'houlos-car-rental', 'layth-rent-a-car', 'phelena-rent-a-car', 'privilege-rent-a-car'])}.`,
      `Неделя с полной страховкой: у ${A('petsas')} от 7 дней нулевая франшиза уже в цене.`, `Месяц и дольше: ${names(['suncars', 'getmancar', 'smoothride', 'hertz-flex-drive', 'camel-car-hire'])}. ${`[Аренда, подписка или лизинг](/cyprus/articles/arenda-avto-kipr/)`}: что выгоднее.`,
      `Пара часов: ${A('ridenow')}.`, `Водителю больше 75 лет: ${names(['rents-in-cyprus', 'elephant-rent-a-car'])} сдают до 90 лет.`,
      `Поездка на север: ${A('layth-rent-a-car')} разрешает, ${A('rents-in-cyprus')} по согласованию. Страховку для севера оформляют отдельно.`] }],
  ];
  const compareHtml = compare.map(([id, x]) => section(x).replace('<section class="sec">', `<section class="sec" id="${id}">`)).join('');
  const jump = `<p class="jump">${compare.map(([id, x]) => `<a href="#${id}">${esc(x.title.split(':')[0])}</a>`).join(' · ')}</p>`;

  const listMain = (artifact, h1, pre) => `
    ${intro(artifact, h1)}
    ${artifact || pre ? '' : jump}
    ${chips}
    ${sels}
    <ul class="slist rl" id="rl">${list.map((r) => tile(r, artifact ? `#r-${r.slug}` : `${IDX}${r.slug}/`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>${t('Таких прокатов в Гиде нет. Попробуйте убрать один из фильтров.', 'No rental companies match. Try removing one of the filters.')}</p>
    ${artifact || pre ? '' : compareHtml}
    ${howto}${artifact ? '' : `
    <p class="cities">${t('Прокаты по городам', 'Rental companies by city')}: ${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `<a href="${IDX}${CITY_PATH[c]}/">${esc(t)}</a>`).join(' · ')}</p>`}`;

  // --- Сайт.
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  // Список: общий и по городам (DEC-W86, страницы для поиска «аренда авто Лимассол»): тот же каталог с выбранным городом.
  const indexPage = ({ url, title, description, h1, items, pre }) => `${head({ title, description, url, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: items.length, itemListElement: items.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: plainName(r.name), url: `${idxUrl}${r.slug}/` })) },
      crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Аренда авто', 'Car rental'), idxUrl], ...(pre ? [[h1, url]] : [])])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">${listMain(false, h1, pre)}
  </main>
  ${si.foot}
</div>
${filterJs(false, pre)}
</body>
</html>
`;
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), indexPage(EN ? { url: idxUrl, title: 'Car rental in Cyprus: companies, conditions and deposits', h1: 'Car rental in Cyprus', items: all, pre: '',
    description: `${firms} rental companies and ${aggs.length} aggregators in Cyprus: cities and airports, rental periods, age, licence, credit card, deposit and driving to the north. With links to official sources.` }
    : { url: idxUrl, title: 'Аренда авто на Кипре: прокаты, условия и депозиты', h1: 'Аренда авто на Кипре', items: all, pre: '',
    description: `${firms} ${rentWord(firms)} и ${aggs.length} агрегаторов Кипра: города и аэропорты, сроки, возраст, права, кредитная карта, депозит и выезд на север. Со ссылками на официальные источники.` }));
  for (const [c, , where] of CITIES.filter(([c]) => counts[c])) {
    const items = all.filter((r) => r.city_codes.includes(c)), n = items.filter((r) => r.kind !== 'aggregator').length, url = `${idxUrl}${CITY_PATH[c]}/`;
    const place = c === 'north' ? t('на севере Кипра', 'in Northern Cyprus') : where;
    fs.mkdirSync(path.join(SITE_DIR, IDX, CITY_PATH[c]), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, CITY_PATH[c], 'index.html'), indexPage(EN ? { url, pre: c, items, h1: `Car rental ${place}`,
      title: `Car rental ${place}: ${n} ${rentWord(n)}, conditions and deposits`,
      description: `${n} ${rentWord(n)} ${place}: where to pick up the car, minimum age, whether you need a credit card, the deposit and driving to the north. With links to sources.` }
      : { url, pre: c, items, h1: `Аренда авто ${place}`,
      title: `Аренда авто ${place}: ${n} ${rentWord(n)}, условия и депозиты`,
      description: `${n} ${rentWord(n)} ${place}: где забрать машину, с какого возраста дают, нужна ли кредитная карта, какой депозит и можно ли ехать на север. Со ссылками на источники.` }));
  }
  for (const r of all) {
    const url = `${SITE_URL}${IDX}${r.slug}/`, sp = shell(HUB, false);
    const tel = r.phone?.match(/\+\d{2,3}(?: ?\d)+/);
    const ld = { '@context': 'https://schema.org', '@type': 'AutoRental', name: plainName(r.name), url: /^https?:/.test(r.website || '') ? r.website : url, ...(tel ? { telephone: tel[0] } : {}) };
    const description = more(r, 'summary') ? metaDesc(plainName(r.name), more(r, 'summary')) : (EN ? `${plainName(r.name)}: ${[kindOf(r).toLowerCase(), r.cities].filter(Boolean).join(', ')}. Rental periods, age, licence, payment, deposit and sources.`
      : `${plainName(r.name)}: ${[r.type === 'Агрегатор' ? 'агрегатор' : kindOf(r), r.cities].filter(Boolean).join(', ')}. Сроки, возраст, права, оплата, депозит и источники.`).slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, r.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, r.slug, 'index.html'), `${head({ title: `${plainName(r.name)}: ${r.kind === 'carsharing' ? t('каршеринг', 'car sharing') : t('аренда авто', 'car rental')} ${whereIn(r)}`, description, url, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website', ld: [ld, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Аренда авто', 'Car rental'), idxUrl], [plainName(r.name), url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(r, false)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`);
  }

  // --- Превью в Claude: один файл, карточки открываются внутри (#r-<slug>), город — #city-<код>.
  if (artifactOut) {
    const sa = shell(HUB, true);
    fs.writeFileSync(artifactOut, `<title>Аренда авто на Кипре</title>
<meta name="claude:viewport-fit-sides" content="cover">
${fonts}
<style>${CSS}</style>
<div class="wrap">
  ${sa.top}
  <main class="sch" id="list">${listMain(true)}
  </main>
  ${all.map((r) => `<main class="art detail" id="r-${r.slug}" hidden>${detail(r, true)}
  </main>`).join('\n  ')}
  ${sa.foot}
</div>
${filterJs(true)}
<script>(function () {
  var list = document.getElementById('list'), cur = null, y = 0;
  function route() {
    var h = location.hash.slice(1), d = h.indexOf('r-') === 0 && document.getElementById(h);
    if (cur) cur.hidden = true;
    if (d) { if (!cur) y = scrollY; d.hidden = false; list.hidden = true; cur = d; scrollTo(0, 0); return; }
    list.hidden = false; cur = null;
    if (h.indexOf('city-') === 0) window.__setCity(h.slice(5));
    scrollTo(0, y);
  }
  addEventListener('hashchange', route); route();
})();</script>
`);
  }
  console.log(`site${IDX}: ${firms} прокатов и ${aggs.length} агрегаторов (${CITIES.map(([c, t]) => `${t} ${counts[c]}`).join(', ')})`);
  // Для главной Гида.
  return { 'car-rental': { n: all.length, label: `${all.length} ${rentWord(all.length)}`, href: IDX, art: RENTALS_ART,
    text: EN ? `${firms} rental companies and ${aggs.length} aggregators: where to pick up the car, rental periods, age, credit card, deposit and driving to the north`
      : `${firms} ${rentWord(firms)} и ${aggs.length} агрегаторов: где забрать машину, сроки, возраст, кредитная карта, депозит и выезд на север`,
    filters: t('Фильтры по городу, типу, сроку аренды и депозиту', 'Filters by city, type, rental period and deposit') } };
}
