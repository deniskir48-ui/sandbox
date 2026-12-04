/**
 * Гид → Автомобили → Аренда авто (DEC-W74): /cyprus/guide/car-rental/ — прокаты с фильтрами, /cyprus/guide/car-rental/<slug>/ — карточка проката.
 * Источник — src/content/rentals/*.yaml (импорт таблицы владельца: scripts/import-rentals.py). Цен нет: в таблице их нет намеренно.
 * Тексты ячеек показываются как есть; коды для фильтров (город, аэропорт, срок, карта) импорт выводит из этих текстов.
 * Агрегаторы — отдельный тип в общем списке (DEC-W76): срок и депозит у них зависят от выбранного проката.
 * Для превью в Claude всё собирается в один файл: карточки открываются внутри страницы (#r-<slug>).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS, NEWTAB } from './build-schools.mjs';

const DIR = path.resolve('src/content/rentals');
const HUB = '/cyprus/guide/';
const IDX = '/cyprus/guide/car-rental/';
const GUIDE_ART = 'https://claude.ai/artifact/AAVZbHwPj51BxqjWjEsS5J';
// Где для заголовка страницы (поиск: «аренда авто Ларнака»): один-два города — по названию, больше или агрегатор — «на Кипре».
const CITY_PATH = { limassol: 'limassol', larnaca: 'larnaca', nicosia: 'nicosia', paphos: 'paphos', east: 'ayia-napa-protaras', north: 'north' };
const CITY_IN = { limassol: 'в Лимассоле', larnaca: 'в Ларнаке', nicosia: 'в Никосии', paphos: 'в Пафосе', east: 'в Айя-Напе и Протарасе', north: 'на севере Кипра' };
const whereIn = (r) => { const c = r.kind === 'aggregator' ? [] : r.city_codes.filter((x) => CITY_IN[x]);
  return c.length === 1 ? CITY_IN[c[0]] : c.length === 2 && !c.some((x) => x === 'east' || x === 'north') ? `${CITY_IN[c[0]]} и ${CITY_IN[c[1]].slice(2)}` : 'на Кипре'; };
export const RENTALS_ART = 'https://claude.ai/artifact/AUyMnxJfM9ud84n9NBaKTC';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['nicosia', 'Никосия', 'в Никосии'], ['paphos', 'Пафос', 'в Пафосе'],
  ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе'], ['north', 'Север', 'на севере']];
// Фильтры владельца (DEC-W75): тип, минимальный срок, депозит, город. Тип и срок считает импорт (kind, term, term_label).
const KINDS = [['local', 'Местный прокат', 'Местный'], ['network', 'Сеть', 'Сеть'], ['carsharing', 'Каршеринг', 'Каршеринг'], ['aggregator', 'Агрегатор', 'Агрегаторы']];
const KIND_LABEL = Object.fromEntries(KINDS.map(([k, t]) => [k, t]));
const TERMS = [['minutes', 'От нескольких минут'], ['day', 'От дня'], ['month', 'От месяца'], ['long', 'Только долгий срок']];
const kindOf = (r) => KIND_LABEL[r.kind] || r.type;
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
const rentWord = (n) => plural(n, 'прокат', 'проката', 'прокатов');
const NA = 'не указано';
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// Позиция города в тексте «Города» (для «Айя-Напа и Протарас» — первое из названий).
const CITY_RX = { limassol: /Лимассол/, larnaca: /Ларнак/, nicosia: /Никоси/, paphos: /Пафос|Корал-Бэй|Полис|Лачи/, east: /Айя-Нап|Протарас|Паралимни/, north: /Фамагуст|Искеле|Кирени|север/ };
const pos = (r, [c]) => { const i = String(r.cities || '').search(CITY_RX[c]); return i < 0 ? 1e9 : i; };
// В строке списка города — в одну строку (DEC-W78): больше двух — «Ларнака, Пафос и ещё 6»,
// доставка — словом «доставка»; полный текст — в карточке и во всплывающей подсказке.
const cityLine = (t, keep) => { const [base, ...rest] = t.split(/, (?=доставка)/); const c = base.split(', ');
  return cap(c.length > Math.max(keep, 2) ? `${c.slice(0, keep).join(', ')} и ещё ${c.length - keep}` : base) + (rest.length ? ' · доставка' : ''); };
const plainName = (n) => n.replace(/\s*\(.*?\)\s*$/, '');

export function loadRentals() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => ({ slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
    .filter((r) => r.status === 'published').sort((a, b) => a.order - b.order);
}

export const CSS = `${SCH_CSS}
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

export function buildRentals({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut }) {
  const all = loadRentals();
  // Агрегаторы — в общем списке последними, отдельным типом (DEC-W76).
  const list = all;
  const aggs = all.filter((r) => r.kind === 'aggregator');
  const firms = all.length - aggs.length;
  const { fonts, shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: CSS });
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
    .filter(([, a]) => /[A-Za-zİı]{3}/.test(a)).map(([l, a]) => [l, a.replace(/\s*\((ежедневно|напротив)[^)]*\)/, '')]);
  const maps = (r) => {
    const o = offices(r), url = (a) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${plainName(r.name)}, ${a}, Cyprus`)}`;
    if (!o.length) return '';
    return `<div class="acts">${o.length === 1 ? `<a class="btn" href="${url(o[0][1])}" target="_blank" rel="noopener">Открыть на карте ↗</a>`
      : o.map(([l, a]) => `<a class="btn" href="${url(a)}" target="_blank" rel="noopener">${esc(cap(l || 'Офис'))} на карте ↗</a>`).join('')}</div>`;
  };

  // Плитка: название и тип; города; одна плашка — минимальный срок аренды (у всех об одном); метка «Проверено лично».
  const tile = (r, href) => `
      <li data-city="${r.city_codes.join(' ')}" data-kind="${r.kind}" data-term="${r.term}" data-dep="${r.deposit_flag || ''}"><a href="${href}">
        <span class="nm"><b>${esc(r.name)}</b>${r.checked ? '<span class="tag" title="Автор City Compas пользовался этим прокатом сам">Проверено лично</span>' : ''}</span>
        <span class="ct"${r.cities && r.cities !== NA ? ` title="${esc(cap(r.cities))}"` : ''}>${r.cities && r.cities !== NA ? esc(cityLine(r.cities, 2)) : 'Города не указаны'}</span>
        <span class="tm"><span class="pill" title="Минимальный срок аренды">${esc(r.term_label)}</span></span>
        <span class="kd">${esc(kindOf(r))}</span>
      </a></li>`;

  // Карточка: контакты (пустые и «не указано» скрыты, кроме телефона), сроки и условия (с «не указано»), особенности, источники.
  const row = (dt, v, fmt = esc, always = false) => (v && (v !== NA || always) ? `<dt>${dt}</dt><dd${v === NA ? ' class="na"' : ''}>${v === NA ? NA : fmt(v)}</dd>` : '');
  const detail = (r, artifact) => {
    const agg = r.type === 'Агрегатор';
    // Главный город — первый в тексте «Города»; в «Ещё прокаты» до 12 ссылок, сначала того же типа.
    const city = agg ? null : CITIES.filter(([c]) => r.city_codes.includes(c)).sort((a, b) => pos(r, a) - pos(r, b))[0];
    const near = city ? list.filter((x) => x.slug !== r.slug && x.city_codes.includes(city[0])) : [];
    const others = [...near.filter((x) => x.type === r.type), ...near.filter((x) => x.type !== r.type)].slice(0, 12);
    const link = (x) => (artifact ? `#r-${x.slug}` : `${IDX}${x.slug}/`);
    return `
    <p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">Гид</a> · <a href="${artifact ? '#' : IDX}">Аренда авто</a>${city ? ` · <a href="${artifact ? `#city-${city[0]}` : `${IDX}?city=${city[0]}`}">${esc(city[1])}</a>` : ''}</p>
    <h1>${esc(r.name)}</h1>
    <p class="kicker">${esc([r.type === 'Агрегатор' ? 'Агрегатор' : kindOf(r), r.term_label && `минимальный срок: ${r.term_label.toLowerCase()}`].filter(Boolean).join(' · '))}</p>
    ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    ${r.checked ? `<section class="op"><h2>Проверено лично</h2><p class="who">Автор City Compas пользовался ${r.kind === 'carsharing' ? 'этим сервисом' : 'этим прокатом'} сам.</p>${r.author_review && r.features ? `<p>${esc(r.features)}</p>` : ''}</section>` : ''}
    <h2 class="grp">Где и как связаться</h2>
    <dl class="facts">
      ${row('Города', r.cities)}${row('Офис', r.office, (t) => t.split('; ').map(esc).join('<br>'))}${row('Аэропорты', r.airports)}${row('Доставка', r.delivery)}
      ${agg ? '' : row('Телефон', r.phone || NA, phones, true)}${row('Мессенджеры', r.messengers, messengers)}${row('Email', r.email, mail)}${row('Сайт', r.website, site)}
    </dl>
    ${maps(r)}
    ${agg ? `<p class="note">Площадка собирает предложения разных прокатов. Срок, возраст, права, оплата, депозит и выезд на север зависят от проката и тарифа, которые вы выберете.</p>` : `
    <h2 class="grp">Сроки</h2>
    <dl class="facts">${row('На день', r.day, esc, true)}${row('На неделю', r.week, esc, true)}${row('На месяц', r.month, esc, true)}${row('Долгий срок', r.long_term, esc, true)}</dl>
    <h2 class="grp">Условия</h2>
    <dl class="facts">${row('Возраст и стаж', r.age, esc, true)}${row('Права не из ЕС и МВУ', r.licence, esc, true)}${row('Без кредитной карты', r.no_credit_card, esc, true)}${row('Оплата', r.payment, esc, true)}${row('Депозит', r.deposit, esc, true)}${row('Выезд на север', r.north, esc, true)}${row('Русский язык', r.russian || NA, esc, true)}</dl>`}
    ${r.features && !r.author_review ? `<h2 class="grp">Особенности</h2><p class="ftext">${esc(r.features)}</p>` : ''}
    ${r.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${r.sources.map((s) => `<li>${srcLink(s)}</li>`).join('')}</ul>` : ''}
    <p class="meta">Проверено ${esc(verifiedRu(r.verified))}. «Не указано» значит, что прокат не публикует это на сайте или в условиях; это не значит, что ограничения или платежа нет. Условия, депозит и требования к правам меняются: перед бронью сверяйте с прокатом.</p>
    ${others.length ? `<nav class="more" aria-label="Другие прокаты"><h2>Ещё прокаты ${esc(city[2])}</h2><ul>${others.map((x) => `<li><a href="${link(x)}">${esc(x.name)}</a></li>`).join('')}${near.length > others.length ? `<li><a href="${artifact ? `#city-${city[0]}` : `${IDX}?city=${city[0]}`}">Все ${near.length + 1} ${rentWord(near.length + 1)} ${esc(city[2])} →</a></li>` : ''}</ul></nav>` : ''}`;
  };

  const intro = (artifact, h1 = 'Аренда авто на Кипре') => `<p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">Гид</a> · Автомобили</p>
    <h1>${esc(h1)}</h1>
    <p class="lead">Прокаты, каршеринг и агрегаторы по всему Кипру. В карточке каждого: где забрать машину, с какого возраста дают, нужна ли кредитная карта, какой депозит и можно ли ехать на север. Со ссылками на сайты и условия самих прокатов.</p>`;
  const chips = `<div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>`;
  const opt = (id, label, allText, items) => `<label class="sel"><span>${label}</span><select id="${id}"><option value="">${allText}</option>${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
  const sels = `<div class="sels s3">
      ${opt('f-kind', 'Тип', 'Любой', KINDS.filter(([k]) => list.some((r) => r.kind === k)).map(([k, , t]) => [k, t]))}
      ${opt('f-term', 'Срок аренды', 'Любой', TERMS.filter(([t]) => list.some((r) => r.term === t)))}
      ${opt('f-dep', 'Депозит', 'Любой', [['yes', 'Есть'], ['no', 'Нет']])}
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${rentWord(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>`;
  const howto = `<section class="howto" aria-labelledby="howto">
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
  function word(n) { var a = n % 10, b = n % 100, w = st.kind === 'aggregator' ? ['агрегатор', 'агрегатора', 'агрегаторов'] : ['прокат', 'проката', 'прокатов']; return a === 1 && b !== 11 ? w[0] : a >= 2 && a <= 4 && (b < 12 || b > 14) ? w[1] : w[2]; }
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
  const listMain = (artifact, h1) => `
    ${intro(artifact, h1)}
    ${chips}
    ${sels}
    <ul class="slist rl" id="rl">${list.map((r) => tile(r, artifact ? `#r-${r.slug}` : `${IDX}${r.slug}/`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких прокатов в Гиде нет. Попробуйте убрать один из фильтров.</p>
    ${howto}${artifact ? '' : `
    <p class="cities">Прокаты по городам: ${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `<a href="${IDX}${CITY_PATH[c]}/">${esc(t)}</a>`).join(' · ')}</p>`}`;

  // --- Сайт.
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  // Список: общий и по городам (DEC-W86, страницы для поиска «аренда авто Лимассол»): тот же каталог с выбранным городом.
  const indexPage = ({ url, title, description, h1, items, pre }) => `${head({ title, description, url, image: `${idxUrl}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: items.length, itemListElement: items.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: plainName(r.name), url: `${idxUrl}${r.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Аренда авто', idxUrl], ...(pre ? [[h1, url]] : [])])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">${listMain(false, h1)}
  </main>
  ${si.foot}
</div>
${filterJs(false, pre)}
</body>
</html>
`;
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), indexPage({ url: idxUrl, title: 'Аренда авто на Кипре: прокаты, условия и депозиты', h1: 'Аренда авто на Кипре', items: all, pre: '',
    description: `${firms} ${rentWord(firms)} и ${aggs.length} агрегаторов Кипра: города и аэропорты, сроки, возраст, права, кредитная карта, депозит и выезд на север. Со ссылками на официальные источники.` }));
  for (const [c, , where] of CITIES.filter(([c]) => counts[c])) {
    const items = all.filter((r) => r.city_codes.includes(c)), n = items.filter((r) => r.kind !== 'aggregator').length, url = `${idxUrl}${CITY_PATH[c]}/`;
    const place = c === 'north' ? 'на севере Кипра' : where;
    fs.mkdirSync(path.join(SITE_DIR, IDX, CITY_PATH[c]), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, CITY_PATH[c], 'index.html'), indexPage({ url, pre: c, items, h1: `Аренда авто ${place}`,
      title: `Аренда авто ${place}: ${n} ${rentWord(n)}, условия и депозиты`,
      description: `${n} ${rentWord(n)} ${place}: где забрать машину, с какого возраста дают, нужна ли кредитная карта, какой депозит и можно ли ехать на север. Со ссылками на источники.` }));
  }
  for (const r of all) {
    const url = `${SITE_URL}${IDX}${r.slug}/`, sp = shell(HUB, false);
    const tel = r.phone?.match(/\+\d{2,3}(?: ?\d)+/);
    const ld = { '@context': 'https://schema.org', '@type': 'AutoRental', name: plainName(r.name), url: /^https?:/.test(r.website || '') ? r.website : url, ...(tel ? { telephone: tel[0] } : {}) };
    const description = `${plainName(r.name)}: ${[r.type === 'Агрегатор' ? 'агрегатор' : kindOf(r), r.cities].filter(Boolean).join(', ')}. Сроки, возраст, права, оплата, депозит и источники.`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, r.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, r.slug, 'index.html'), `${head({ title: `${plainName(r.name)}: ${r.kind === 'carsharing' ? 'каршеринг' : 'аренда авто'} ${whereIn(r)}`, description, url, image: `${idxUrl}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Аренда авто', idxUrl], [plainName(r.name), url]])] })}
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
    text: `${firms} ${rentWord(firms)} и ${aggs.length} агрегаторов: где забрать машину, сроки, возраст, кредитная карта, депозит и выезд на север`,
    filters: 'Фильтры по городу, типу, сроку аренды и депозиту' } };
}
