/**
 * Каталог частных школ (DEC-W61): /cyprus/schools/ — список с фильтром по городу, /cyprus/schools/<slug>/ — карточка школы.
 * Источник — src/content/schools/*.md: в шапке краткие данные для плитки (город, возраст, язык, программа, плата, сайт),
 * мнения (opinions: author — личное мнение автора City Compas, parents — мнение знакомых родителей), в тексте — полная карточка
 * из исследования владельца с ссылками на источники. Публикуются только status: published. Облик — как у статей (DEC-W51).
 * Для превью в Claude весь каталог собирается в один файл: карточки школ открываются внутри страницы (#s-<slug>).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { render, CSS as ART_CSS, pageKit } from './build-articles.mjs';

const DIR = path.resolve('src/content/schools');
const IDX = '/cyprus/schools/';
const CITIES = ['Лимассол', 'Никосия', 'Ларнака', 'Пафос', 'Паралимни'];
const CITY_SLUG = { 'Лимассол': 'limassol', 'Никосия': 'nicosia', 'Ларнака': 'larnaca', 'Пафос': 'paphos', 'Паралимни': 'paralimni' };
const CITY_IN = { 'Лимассол': 'в Лимассоле', 'Никосия': 'в Никосии', 'Ларнака': 'в Ларнаке', 'Пафос': 'в Пафосе', 'Паралимни': 'в Паралимни' };
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
// Пробел внутри числа («€5 850») — неразрывный, чтобы цена не рвалась на две строки.
const money = (t) => t.replace(/(\d) (\d{3})/g, '$1\u00a0$2');
const ages = (a) => (/\d$/.test(a) ? `${a} лет` : a);
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const OPINION = {
  author: ['Личное мнение', 'Автор City Compas летом 2026 года за две недели выбирал английскую школу для дочери (9 класс) в Лимассоле.'],
  parents: ['Мнение знакомых родителей', 'Родители, чьи дети учатся в разных школах Кипра. Субъективный опыт.'],
};

export function loadSchools() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).map((f) => {
    const raw = fs.readFileSync(path.join(DIR, f), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    return { slug: f.slice(0, -3), ...yaml.load(m[1]), body: m[2] };
  }).filter((s) => s.status === 'published')
    // Город по порядку, внутри — сначала школы из реестра, затем по названию.
    .sort((a, b) => CITIES.indexOf(a.city) - CITIES.indexOf(b.city) || (b.registered !== false) - (a.registered !== false) || a.name.localeCompare(b.name, 'en'));
}

const CSS = `${ART_CSS}
    /* Каталог школ: плитки-строки, фильтр городов — как чипы афиши. */
    .sch { max-width: 860px; margin: 0 auto; padding-top: 14px; }
    .lead { margin: 14px 0 0; color: var(--muted); max-width: 680px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 22px 0 6px; position: sticky; top: 56px; z-index: 5; background: var(--night); padding: 8px 0; }
    .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; box-sizing: border-box; padding: 6px 14px; border-radius: 999px;
      border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .chip small { color: var(--muted); font-weight: 500; }
    .chip[aria-pressed="true"] { background: var(--text); border-color: var(--text); color: #fff; } .chip[aria-pressed="true"] small { color: #c9d3dc; }
    .chip:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    .slist { list-style: none; padding: 0; margin: 8px 0 0; border-top: 1px solid var(--line); }
    .slist li { border-bottom: 1px solid var(--line); }
    .slist li[hidden] { display: none; }
    .slist a { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 18px; padding: 16px 0; color: inherit; text-decoration: none; }
    .slist a:hover b { text-decoration: underline; text-underline-offset: 4px; }
    .slist b { font: 700 1.45rem/1.08 var(--display); text-wrap: balance; }
    .slist .where { color: var(--muted); font-size: .92rem; }
    .slist .what { grid-column: 1; }
    .slist .fee { grid-column: 2; grid-row: 1 / span 3; align-self: center; text-align: right; font-variant-numeric: tabular-nums; font-weight: 600; max-width: 240px; font-size: .95rem; }
    .slist .fee small { display: block; color: var(--muted); font-weight: 500; font-size: .8rem; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
    .tag { font-size: .78rem; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: #F6E9E0; color: var(--copper); }
    .tag.warn { background: #EEF0F2; color: var(--muted); }
    @media (max-width: 560px) { .slist a { grid-template-columns: 1fr; } .slist .fee { grid-column: 1; grid-row: auto; text-align: left; max-width: none; } }
    .howto { margin-top: 38px; padding: 18px 20px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; }
    .howto h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 10px; }
    .howto p { margin: 0 0 10px; } .howto a { color: var(--patina); text-underline-offset: 3px; }
    /* Карточка школы. */
    .facts { display: grid; grid-template-columns: 150px minmax(0, 1fr); gap: 8px 16px; margin: 20px 0 0; padding: 16px 0; border-block: 1px solid var(--line); }
    .facts dt { color: var(--muted); font-size: .92rem; } .facts dd { margin: 0; }
    .facts a { color: var(--patina); text-underline-offset: 3px; } .facts a[href^="tel"] { white-space: nowrap; }
    @media (max-width: 520px) { .facts { grid-template-columns: 1fr; gap: 0; } .facts dd { margin-bottom: 10px; } }
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
    .btn { display: inline-flex; align-items: center; gap: 6px; min-height: 42px; box-sizing: border-box; padding: 9px 18px; border-radius: 999px; background: var(--copper); color: #fff;
      font: 600 .95rem var(--body); text-decoration: none; }
    .note { margin-top: 16px; padding: 12px 14px; border-left: 3px solid var(--muted); background: #EEF0F2; font-size: .95rem; }
    .op { margin-top: 22px; padding: 16px 18px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); border-radius: 6px; }
    .op h2 { font: 700 1.35rem/1.1 var(--display); margin: 0; }
    .op .who { margin: 4px 0 10px; color: var(--muted); font-size: .88rem; }
    .op p { margin: 0; }
    .op.parents { border-left-color: var(--patina); }
    .more { margin-top: 34px; } .more h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 8px; }
    .more ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; } .more a { color: var(--patina); text-underline-offset: 3px; }
    .detail[hidden] { display: none; }
`;

export function buildSchools({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut }) {
  const list = loadSchools();
  const { fonts, shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: CSS });
  const counts = Object.fromEntries(CITIES.map((c) => [c, list.filter((s) => s.city === c).length]));
  // У школы из нескольких кампусов адреса и телефоны идут через «; » с подписью кампуса — каждая строка отдельно, на карте — первый адрес.
  const first = (a) => (a || '').split('; ')[0].replace(/^[^:]+: /, '');
  // Кнопка карты на каждый кампус: «Начальная школа на карте», если адресов несколько.
  const maps = (s) => {
    const list = (s.address || '').split('; ').filter(Boolean).map((a) => { const m = a.match(/^([^:]+): (.+)$/); return m ? [m[1], m[2]] : [null, a]; });
    if (list.length < 2) return `<a class="btn" href="${mapUrl(s)}" target="_blank" rel="noopener">Открыть на карте ↗</a>`;
    return list.map(([label, a]) => `<a class="btn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name.split(' — ')[0]}, ${a.replace(/ по реестру$/, '')}, Cyprus`)}" target="_blank" rel="noopener">${esc((label || 'Адрес').split(', ')[0])} на карте ↗</a>`).join('');
  };
  const mapUrl = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.name.split(' — ')[0]}, ${first(s.address) || s.area}, Cyprus`)}`;
  const tel = (p) => { const m = p.match(/\+357[\d ]*\d/); return m ? `${esc(p.slice(0, m.index))}<a href="tel:${m[0].replace(/\s/g, '')}">${esc(m[0])}</a>${esc(p.slice(m.index + m[0].length))}` : esc(p); };

  // Плитка: название, где и возраст, язык и программа, плата; метки «Личное мнение» и «Нет в реестре».
  const tile = (s, href) => `
      <li data-city="${CITY_SLUG[s.city]}"><a href="${href}">
        <b>${esc(s.name)}</b>
        <span class="where">${esc(s.city === s.area ? s.city : `${s.city}, ${s.area}`)}${s.ages ? ` · ${esc(ages(s.ages))}` : ''}</span>
        <span class="what">${esc([s.language, s.programme].filter(Boolean).join('; '))}</span>
        <span class="fee">${s.fee ? `${esc(money(s.fee))}<small>${/месяц|четверть/.test(s.fee) ? '' : 'в год, '}2026/27</small>` : '<small>плата не опубликована</small>'}</span>
        ${(s.opinions?.length || s.registered === false) ? `<span class="tags">${s.opinions?.length ? '<span class="tag">Личное мнение</span>' : ''}${s.registered === false ? '<span class="tag warn">Нет в реестре школ</span>' : ''}</span>` : ''}
      </a></li>`;

  const facts = (s) => `
    <dl class="facts">
      <dt>Где</dt><dd>${esc(s.city === s.area ? s.city : `${s.area}, ${s.city}`)}${s.address ? s.address.split('; ').map((a) => `<br>${esc(a)}`).join('') : ''}</dd>
      ${s.phone ? `<dt>Телефон</dt><dd>${s.phone.split('; ').map(tel).join('<br>')}</dd>` : ''}
      ${s.ages ? `<dt>Возраст</dt><dd>${esc(ages(s.ages))}</dd>` : ''}
      ${s.language ? `<dt>Язык обучения</dt><dd>${esc(s.language)}</dd>` : ''}
      ${s.programme ? `<dt>Программа</dt><dd>${esc(s.programme)}</dd>` : ''}
      <dt>Плата 2026/27</dt><dd>${s.fee ? esc(money(s.fee)) : 'не опубликована'}</dd>
      ${s.website ? `<dt>Сайт</dt><dd><a href="${esc(s.website)}" target="_blank" rel="noopener">${esc(s.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></dd>` : ''}
    </dl>`;

  const opinions = (s) => (s.opinions ?? []).map((o) => `
    <section class="op ${o.kind}">
      <h2>${OPINION[o.kind][0]}</h2>
      <p class="who">${OPINION[o.kind][1]}</p>
      <p>${esc(o.text)}</p>
    </section>`).join('');

  const detail = (s, artifact) => {
    const others = list.filter((x) => x.city === s.city && x.slug !== s.slug);
    const link = (x) => (artifact ? `#s-${x.slug}` : `${IDX}${x.slug}/`);
    return `
    <p class="crumb"><a href="${artifact ? '#' : IDX}">Частные школы</a> · <a href="${artifact ? `#city-${CITY_SLUG[s.city]}` : `${IDX}?city=${CITY_SLUG[s.city]}`}">${esc(s.city)}</a></p>
    <h1>${esc(s.name)}</h1>
    ${s.registered === false ? `<p class="note">${esc(s.status_note || 'Нет в реестре частных школ Минобразования')}. Прежде чем записывать ребёнка, уточните, какой документ об образовании выдаёт эта организация.</p>` : ''}
    ${facts(s)}
    <div class="acts">${maps(s)}</div>
    ${opinions(s)}
    <div class="body">
${render(s.body)}
    </div>
    <p class="meta">Проверено ${dateRu(s.verified_at)}. Плата и правила приёма меняются каждый год — перед поступлением сверяйте со школой.</p>
    ${others.length ? `<nav class="more" aria-label="Другие школы"><h2>Ещё школы ${CITY_IN[s.city]}</h2><ul>${others.map((x) => `<li><a href="${link(x)}">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const intro = `<h1>Частные школы Кипра</h1>
    <p class="lead">${list.length} ${plural(list.length, 'школа', 'школы', 'школ')} и кампусов: программа, возраст, язык обучения и плата на 2026/27. Основа — реестры Министерства образования, официальные сайты и тарифы школ, инспекции и экзаменационные данные; у каждой школы — ссылки на источники. У некоторых школ — личное мнение автора и знакомых родителей.</p>`;
  const chips = `<div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter((c) => counts[c]).map((c) => `
      <button class="chip" type="button" data-city="${CITY_SLUG[c]}" aria-pressed="false">${esc(c)} <small>${counts[c]}</small></button>`).join('')}
    </div>`;
  const howto = `<section class="howto" aria-labelledby="howto">
      <h2 id="howto">Как сравнивать школы</h2>
      <p><b>Стоимость.</b> Суммы даны за конкретный учебный год и ступень. Первый счёт может включать вступительный тест, регистрационный сбор и депозит. Питание, автобус, форма, учебники, поддержка и внешние экзамены часто оплачиваются отдельно. Плату всех частных школ по классам публикует <a href="https://www.moec.gov.cy/idiotiki_ekpaidefsi/didaktra.html" target="_blank" rel="noopener">Министерство образования</a>.</p>
      <p><b>Поступление.</b> Экзамены для перехода из кипрского 6 класса в первый класс средней школы на 2027/28 — с 27 февраля по 13 марта 2027 года, зачисление 17–19 марта (<a href="https://enimerosi.moec.gov.cy/archeia/1/ypp20850a" target="_blank" rel="noopener">календарь министерства</a>). В другие классы школы принимают по своим срокам и при наличии мест.</p>
      <p><b>Реестр.</b> Частная школа работает только с разрешения министерства: <a href="https://archeia.moec.gov.cy/mc/360/el_idiotika_dimotiki.pdf" target="_blank" rel="noopener">реестр начальных школ</a>, <a href="https://archeia.moec.gov.cy/mc/360/el_idiotika_mesi_geniki.pdf" target="_blank" rel="noopener">реестр средних школ</a>. Организации, которых в реестре нет, отмечены отдельно.</p>
      <p><b>Отзывы и результаты.</b> Оценки приведены с площадкой и числом отзывов, если оно известно. Анонимные истории передают опыт их авторов, награды и поступления — достижения отдельных учеников. Единого независимого рейтинга школ Кипра с сопоставимыми данными нет.</p>
    </section>`;
  // Фильтр: ?city=limassol на сайте, #city-limassol в превью; список прокручивается к началу.
  const filterJs = (artifact) => `<script>(function () {
  var chips = document.querySelectorAll('.chip'), items = document.querySelectorAll('.slist li');
  function set(c, push) {
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === c)); });
    items.forEach(function (li) { li.hidden = !!c && li.dataset.city !== c; });
    ${artifact ? '' : "if (push) history.replaceState(null, '', c ? '?city=' + c : location.pathname);"}
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { set(b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city, true); }); });
  ${artifact ? '' : "var q = new URLSearchParams(location.search).get('city'); if (q) set(q, false);"}
  window.__setCity = set;
})();</script>`;

  // --- Сайт: список и страницы школ.
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(IDX, false);
  const index = `${head({ title: 'Частные школы Кипра: каталог с ценами 2026/27', description: `Все частные школы Кипра по городам: программа, возраст, язык обучения, плата на 2026/27 и источники.`, url: idxUrl, image: `${idxUrl}og.png`, type: 'website' })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    ${intro}
    ${chips}
    <ul class="slist">${list.map((s) => tile(s, `${IDX}${s.slug}/`)).join('')}
    </ul>
    ${howto}
  </main>
  ${si.foot}
</div>
${filterJs(false)}
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), index);
  for (const s of list) {
    const url = `${SITE_URL}${IDX}${s.slug}/`, sp = shell(IDX, false);
    const ld = { '@context': 'https://schema.org', '@type': 'School', name: s.name.split(' — ')[0], url: s.website || url,
      address: { '@type': 'PostalAddress', streetAddress: first(s.address) || undefined, addressLocality: s.area, addressCountry: 'CY' }, ...(s.phone?.match(/\+357[\d ]+/) ? { telephone: s.phone.match(/\+357[\d ]+/)[0].trim() } : {}) };
    const description = `${s.name}: ${[s.ages && `${s.ages}${/\d$/.test(s.ages) ? ' лет' : ''}`, s.language, s.programme].filter(Boolean).join(', ')}. Плата 2026/27, поступление, отзывы и источники.`.slice(0, 200);
    const page = `${head({ title: `${s.name} — частная школа ${CITY_IN[s.city]}`, description, url, image: `${idxUrl}og.png`, type: 'website', ld })}
<div class="wrap">
  ${sp.top}
  <main class="art">${detail(s, false)}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`;
    fs.mkdirSync(path.join(SITE_DIR, IDX, s.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, s.slug, 'index.html'), page);
  }

  // --- Превью в Claude: один файл, карточки открываются внутри (#s-<slug>), фильтр — #city-<город>.
  if (artifactOut) {
    const sa = shell(IDX, true);
    const art = `<title>Частные школы Кипра</title>
<meta name="claude:viewport-fit-sides" content="cover">
${fonts}
<style>${CSS}</style>
<div class="wrap">
  ${sa.top}
  <main class="sch" id="list">
    ${intro}
    ${chips}
    <ul class="slist">${list.map((s) => tile(s, `#s-${s.slug}`)).join('')}
    </ul>
    ${howto}
  </main>
  ${list.map((s) => `<main class="art detail" id="s-${s.slug}" hidden>${detail(s, true)}
  </main>`).join('\n  ')}
  ${sa.foot}
</div>
${filterJs(true)}
<script>(function () {
  var list = document.getElementById('list'), cur = null, y = 0;
  function route() {
    var h = location.hash.slice(1), d = h.indexOf('s-') === 0 && document.getElementById(h);
    if (cur) cur.hidden = true;
    if (d) { if (!cur) y = scrollY; d.hidden = false; list.hidden = true; cur = d; scrollTo(0, 0); return; }
    list.hidden = false; cur = null;
    if (h.indexOf('city-') === 0) window.__setCity(h.slice(5), false);
    scrollTo(0, y);
  }
  addEventListener('hashchange', route); route();
})();</script>
`;
    fs.writeFileSync(artifactOut, art);
  }
  console.log(`site${IDX}: ${list.length} школ (${CITIES.map((c) => `${c} ${counts[c]}`).join(', ')})`);
}
