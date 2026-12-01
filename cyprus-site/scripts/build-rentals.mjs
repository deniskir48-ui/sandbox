/**
 * Гид → Автомобили → Аренда авто (DEC-W74): /cyprus/guide/car-rental/ — прокаты с фильтрами, /cyprus/guide/car-rental/<slug>/ — карточка проката.
 * Источник — src/content/rentals/*.yaml (импорт таблицы владельца: scripts/import-rentals.py). Цен нет: в таблице их нет намеренно.
 * Тексты ячеек показываются как есть; коды для фильтров (город, аэропорт, срок, карта) импорт выводит из этих текстов.
 * Агрегаторы — отдельным блоком под списком: их условия зависят от выбранного проката.
 * Для превью в Claude всё собирается в один файл: карточки открываются внутри страницы (#r-<slug>).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/rentals');
const HUB = '/cyprus/guide/';
const IDX = '/cyprus/guide/car-rental/';
const GUIDE_ART = 'https://claude.ai/artifact/AAVZbHwPj51BxqjWjEsS5J';
export const RENTALS_ART = 'https://claude.ai/artifact/AUyMnxJfM9ud84n9NBaKTC';
const CITIES = [['limassol', 'Лимассол', 'в Лимассоле'], ['larnaca', 'Ларнака', 'в Ларнаке'], ['nicosia', 'Никосия', 'в Никосии'], ['paphos', 'Пафос', 'в Пафосе'],
  ['east', 'Айя-Напа и Протарас', 'в Айя-Напе и Протарасе'], ['north', 'Север', 'на севере']];
const AIRPORTS = [['larnaca', 'Ларнака'], ['paphos', 'Пафос'], ['ercan', 'Эрджан']];
const AIR_IN = { larnaca: 'Ларнаки', paphos: 'Пафоса', ercan: 'Эрджан' };
// Порядок типов в фильтре; «Север» в фильтре — кнопкой города, на плитке подпись «Северный Кипр».
const TYPES = ['Частный прокат', 'Местный прокат', 'Сеть', 'Каршеринг', 'Помесячно и лизинг'];
const TYPE_LABEL = { 'Север': 'Северный Кипр' };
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
    .aggs { margin-top: 38px; } .aggs h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 6px; } .aggs > p { margin: 0 0 6px; color: var(--muted); }
    .kicker { margin: 6px 0 0; color: var(--muted); font-weight: 600; }
`;

export function buildRentals({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut }) {
  const all = loadRentals();
  const list = all.filter((r) => r.type !== 'Агрегатор');
  const aggs = all.filter((r) => r.type === 'Агрегатор');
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

  // Плитка: название и тип; города; метки — аэропорт, срок, без кредитки, русский язык, отзыв автора.
  const ru = (t) => (!t ? '' : /часть сайта/.test(t) ? 'Часть сайта на русском' : /сайт|бронирован/.test(t) ? 'Сайт на русском' : 'Говорят по-русски');
  const pills = (r) => [
    r.airport_codes.length && `Аэропорт ${r.airport_codes.map((a) => AIR_IN[a]).join(' и ')}`,
    r.monthly && (r.short_term ? 'Есть помесячно' : 'Только от месяца'),
    r.no_credit_card_ok && 'Можно без кредитки',
    ru(r.russian),
  ].filter(Boolean);
  const tile = (r, href) => `
      <li data-city="${r.city_codes.join(' ')}" data-air="${r.airport_codes.join(' ')}" data-type="${TYPES.indexOf(r.type)}" data-short="${r.short_term ? 1 : 0}" data-month="${r.monthly ? 1 : 0}" data-cc="${r.no_credit_card_ok ? 1 : 0}"><a href="${href}">
        <span class="top"><b>${esc(r.name)}</b><span class="kind">${esc(TYPE_LABEL[r.type] || r.type)}</span></span>
        <span class="where">${esc(r.cities && r.cities !== NA ? r.cities : 'Города не указаны')}</span>
        <span class="pills">${pills(r).map((p) => `<span class="pill">${esc(p)}</span>`).join('')}${r.author_review ? '<span class="tag" title="В карточке личный опыт автора City Compas">Отзыв автора</span>' : ''}</span>
      </a></li>`;

  // Карточка: контакты (пустые и «не указано» скрыты, кроме телефона), сроки и условия (с «не указано»), особенности, источники.
  const row = (dt, v, fmt = esc, always = false) => (v && (v !== NA || always) ? `<dt>${dt}</dt><dd${v === NA ? ' class="na"' : ''}>${v === NA ? NA : fmt(v)}</dd>` : '');
  const detail = (r, artifact) => {
    const agg = r.type === 'Агрегатор';
    // Главный город — первый в тексте «Города»; в «Ещё прокаты» до 12 ссылок, сначала того же типа.
    const city = CITIES.filter(([c]) => r.city_codes.includes(c)).sort((a, b) => pos(r, a) - pos(r, b))[0];
    const near = city ? list.filter((x) => x.slug !== r.slug && x.city_codes.includes(city[0])) : [];
    const others = [...near.filter((x) => x.type === r.type), ...near.filter((x) => x.type !== r.type)].slice(0, 12);
    const link = (x) => (artifact ? `#r-${x.slug}` : `${IDX}${x.slug}/`);
    return `
    <p class="crumb"><a href="${artifact ? GUIDE_ART : HUB}">Гид</a> · <a href="${artifact ? '#' : IDX}">Аренда авто</a>${city ? ` · <a href="${artifact ? `#city-${city[0]}` : `${IDX}?city=${city[0]}`}">${esc(city[1])}</a>` : ''}</p>
    <h1>${esc(r.name)}</h1>
    <p class="kicker">${esc(TYPE_LABEL[r.type] || r.type)}</p>
    ${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
    ${r.author_review && r.features ? `<section class="op"><h2>Отзыв автора</h2><p class="who">Личный опыт автора City Compas.</p><p>${esc(r.features)}</p></section>` : ''}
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

  const intro = `<p class="crumb"><a href="${HUB}">Гид</a> · Автомобили</p>
    <h1>Аренда авто на Кипре</h1>
    <p class="lead">${list.length} ${rentWord(list.length)}: местные, сети, каршеринг, помесячная аренда и прокаты на севере. Где забрать машину, с какого возраста дают, нужна ли кредитная карта, какой депозит и можно ли на север. Данные с официальных сайтов и из условий аренды, у каждого проката есть ссылки на источники. Цен нет: они зависят от дат и класса машины. Метка «Отзыв автора» стоит у прокатов, где автор City Compas брал машину сам.</p>`;
  const chips = `<div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>`;
  const opt = (id, label, allText, items) => `<label class="sel"><span>${label}</span><select id="${id}"><option value="">${allText}</option>${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
  const sels = `<div class="sels">
      ${opt('f-type', 'Тип', 'Любой', TYPES.map((t, i) => [i, t]).filter(([i]) => list.some((r) => TYPES.indexOf(r.type) === i)))}
      ${opt('f-term', 'Срок', 'Любой', [['short', 'Сутки и неделя'], ['month', 'Месяц и дольше']])}
      ${opt('f-cc', 'Карта', 'Любая', [['1', 'Можно без кредитки']])}
      ${opt('f-air', 'Аэропорт', 'Любой', AIRPORTS.filter(([a]) => list.some((r) => r.airport_codes.includes(a))))}
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${rentWord(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>`;
  const aggBlock = (artifact) => `<section class="aggs" aria-labelledby="aggs">
      <h2 id="aggs">Агрегаторы</h2>
      <p>Сравнивают предложения многих прокатов сразу. Условия зависят от проката и тарифа, которые вы выберете.</p>
      <ul class="slist">${aggs.map((r) => `
        <li><a href="${artifact ? `#r-${r.slug}` : `${IDX}${r.slug}/`}"><span class="top"><b>${esc(r.name)}</b></span>${r.features ? `<span class="where">${esc(r.features)}</span>` : ''}</a></li>`).join('')}
      </ul>
    </section>`;
  const howto = `<section class="howto" aria-labelledby="howto">
      <h2 id="howto">Что проверить перед бронью</h2>
      <p><b>Карта и депозит.</b> Депозит в карточках означает залог, а не франшизу; где указана франшиза, это отмечено. Многие сети блокируют залог только на кредитной карте основного водителя. У части местных прокатов подходит дебетовая карта или наличные.</p>
      <p><b>Права.</b> Для прав не на латинице многие прокаты просят международное водительское удостоверение (МВУ). Если требование не указано, уточните его до брони.</p>
      <p><b>Север.</b> У многих прокатов с юга страховка на севере не действует, а у части выезд туда запрещён. Прокаты, которые работают на севере, собраны под кнопкой «Север».</p>
      <p><b>«Не указано».</b> Значит, что прокат не публикует это на сайте или в условиях. Это не значит, что ограничения или платежа нет.</p>
    </section>`;
  const filterJs = (artifact) => `<script>(function () {
  var chips = document.querySelectorAll('.chips .chip'), items = document.querySelectorAll('#rl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'),
    sel = { type: document.getElementById('f-type'), term: document.getElementById('f-term'), cc: document.getElementById('f-cc'), air: document.getElementById('f-air') },
    st = { city: '', type: '', term: '', cc: '', air: '' };
  function word(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'прокат' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'проката' : 'прокатов'; }
  function has(list, v) { return (' ' + list + ' ').indexOf(' ' + v + ' ') >= 0; }
  function ok(li) {
    var d = li.dataset;
    if (st.city && !has(d.city, st.city)) return false;
    if (st.type && d.type !== st.type) return false;
    if (st.term === 'short' && d.short !== '1' || st.term === 'month' && d.month !== '1') return false;
    if (st.cc && d.cc !== '1') return false;
    if (st.air && !has(d.air, st.air)) return false;
    return true;
  }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = ok(li); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    Object.keys(sel).forEach(function (k) { sel[k].value = st[k]; sel[k].classList.toggle('on', !!st[k]); });
    found.textContent = n + ' ' + word(n);
    empty.hidden = n > 0;
    reset.hidden = !(st.city || st.type || st.term || st.cc || st.air);
    ${artifact ? '' : "if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }"}
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  Object.keys(sel).forEach(function (k) { sel[k].addEventListener('change', function () { st[k] = sel[k].value; apply(true); }); });
  reset.addEventListener('click', function () { Object.keys(st).forEach(function (k) { st[k] = ''; }); apply(true); });
  ${artifact ? '' : "var q = new URLSearchParams(location.search); Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);"}
  window.__setCity = function (c) { st.city = c; apply(false); };
})();</script>`;
  const listMain = (artifact) => `
    ${intro}
    ${chips}
    ${sels}
    <ul class="slist" id="rl">${list.map((r) => tile(r, artifact ? `#r-${r.slug}` : `${IDX}${r.slug}/`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких прокатов в Гиде нет. Попробуйте убрать один из фильтров.</p>
    ${aggBlock(artifact)}
    ${howto}`;

  // --- Сайт.
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), `${head({ title: 'Аренда авто на Кипре: прокаты, условия и депозиты', description: `${list.length} ${rentWord(list.length)} Кипра: города и аэропорты, сроки, возраст, права, кредитная карта, депозит и выезд на север. Со ссылками на официальные источники.`, url: idxUrl, image: `${idxUrl}og.png`, type: 'website' })}
<div class="wrap">
  ${si.top}
  <main class="sch">${listMain(false)}
  </main>
  ${si.foot}
</div>
${filterJs(false)}
</body>
</html>
`);
  for (const r of all) {
    const url = `${SITE_URL}${IDX}${r.slug}/`, sp = shell(HUB, false);
    const tel = r.phone?.match(/\+\d{2,3}(?: ?\d)+/);
    const ld = { '@context': 'https://schema.org', '@type': 'AutoRental', name: plainName(r.name), url: /^https?:/.test(r.website || '') ? r.website : url, ...(tel ? { telephone: tel[0] } : {}) };
    const description = `${plainName(r.name)}: ${[TYPE_LABEL[r.type] || r.type, r.cities].filter(Boolean).join(', ')}. Сроки, возраст, права, оплата, депозит и источники.`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, r.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, r.slug, 'index.html'), `${head({ title: `${plainName(r.name)}: аренда авто на Кипре`, description, url, image: `${idxUrl}og.png`, type: 'website', ld })}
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
  console.log(`site${IDX}: ${list.length} прокатов и ${aggs.length} агрегаторов (${CITIES.map(([c, t]) => `${t} ${counts[c]}`).join(', ')})`);
  // Для главной Гида.
  return { 'car-rental': { n: list.length, href: IDX, art: RENTALS_ART,
    text: `${list.length} ${rentWord(list.length)} и ${aggs.length} агрегаторов: где забрать машину, сроки, возраст, кредитная карта, депозит и выезд на север`,
    filters: 'Фильтры по городу, типу, сроку, карте и аэропорту' } };
}
