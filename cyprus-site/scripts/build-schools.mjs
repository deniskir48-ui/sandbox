/**
 * Гид и каталог частных школ (DEC-W61, W71, W72): /cyprus/guide/ — главная Гида, /cyprus/guide/private-schools/ — школы с фильтрами, /cyprus/guide/private-schools/<slug>/ — карточка школы.
 * Источник — src/content/schools/*.md: в шапке краткие данные для плитки (город, возраст, язык, программа, плата, сайт),
 * мнения (opinions: author — личное мнение автора City Compas, parents — мнение знакомых родителей), в тексте — полная карточка
 * из исследования владельца с ссылками на источники. Публикуются только status: published. Облик — как у статей (DEC-W51).
 * Для превью в Claude весь каталог собирается в один файл: карточки школ открываются внутри страницы (#s-<slug>).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { render, CSS as ART_CSS, pageKit } from './build-articles.mjs';
import { facets, PROGRAMS, LANGS, PRICES } from './school-facets.mjs';

const DIR = path.resolve('src/content/schools');
// Гид — основной раздел сайта (DEC-W71, W72): /cyprus/guide/ — разделы, школы — категория «Образование → Частные школы».
const HUB = '/cyprus/guide/';
// Превью в Claude: главная Гида и каталог школ — отдельные артефакты, ссылки между ними.
const GUIDE_ART = 'https://claude.ai/artifact/AAVZbHwPj51BxqjWjEsS5J';
const SCHOOLS_ART = 'https://claude.ai/artifact/3TEhDhd58G7VAC6vzjtq1t';
// Разделы Гида — из src/data/taxonomy.ts (тот же список, что у основного сайта на Astro).
const SECTIONS = (() => { const t = fs.readFileSync(path.resolve('src/data/taxonomy.ts'), 'utf8');
  const arr = t.slice(t.indexOf('export const SECTIONS'), t.indexOf('];', t.indexOf('export const SECTIONS')) + 1).replace(/^export const SECTIONS[^=]*=\s*/, '');
  return Function(`return ${arr}`)(); })();
const IDX = '/cyprus/guide/private-schools/';
// Ссылка на другой артефакт превью — в новой вкладке: окно превью не открывает claude.ai внутри себя (так же у афиши).
// Логотипы (WEB-126, DEC-W98): static/cyprus/guide/private-schools/logos/<slug>.png — значок с официального сайта школы;
// нет файла — монограмма из первых букв названия. В превью-артефакте — адрес на сайте.
const LOGO_DIR = path.resolve('static/cyprus/guide/private-schools/logos');
const MONO = ['#A24F22', '#1B6E62', '#1F5FA3', '#6345A8', '#AD2E68', '#8A5B00'];
// Сеть с одним логотипом на все кампусы: файл logos/<сеть>.png подходит всем её школам (у American Academy и Grammar School
// логотипы у городов разные — это отдельные школы, их не объединяем).
const NETWORKS = [['pascal-', 'pascal'], ['lycee-franco-chypriote-', 'lycee-franco-chypriote'], ['morfosis-', 'morfosis']];
export const logo = (s, artifact, size = 40) => {
  const net = NETWORKS.find(([p]) => s.slug.startsWith(p))?.[1];
  const file = [s.slug, net].filter(Boolean).find((k) => fs.existsSync(path.join(LOGO_DIR, `${k}.png`)));
  if (file) return `<img class="lg" src="${artifact ? 'https://citycompas.com' : ''}/cyprus/guide/private-schools/logos/${file}.png" alt="" width="${size}" height="${size}" loading="lazy">`;
  const w = s.name.replace(/\(.*?\)/g, '').split(/[\s-]+/).filter((x) => /^[A-ZА-ЯЁ0-9]/.test(x));
  const ini = (w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? s.name).slice(0, 2)).toUpperCase();
  return `<span class="lg mono" style="background:${MONO[[...(net ?? s.slug)].reduce((a, c) => a + c.charCodeAt(0), 0) % MONO.length]};width:${size}px;height:${size}px" aria-hidden="true">${ini}</span>`;
};
export const NEWTAB = '" target="_blank" rel="noopener';
const CITIES = ['Лимассол', 'Никосия', 'Ларнака', 'Пафос', 'Паралимни'];
const CITY_SLUG = { 'Лимассол': 'limassol', 'Никосия': 'nicosia', 'Ларнака': 'larnaca', 'Пафос': 'paphos', 'Паралимни': 'paralimni' };
const CITY_IN = { 'Лимассол': 'в Лимассоле', 'Никосия': 'в Никосии', 'Ларнака': 'в Ларнаке', 'Пафос': 'в Пафосе', 'Паралимни': 'в Паралимни' };
// Хлебные крошки для поисковиков (BreadcrumbList): [['Гид', url], …].
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });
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

export const CSS = `${ART_CSS}
    /* Каталог школ: плитки-строки, фильтр городов — как чипы афиши. */
    .sch { max-width: 860px; margin: 0 auto; padding-top: 14px; }
    .lead { margin: 14px 0 0; color: var(--muted); max-width: 680px; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 22px 0 0; }
    .sels { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 12px 0 0; }
    @media (max-width: 640px) { .sels { grid-template-columns: 1fr 1fr; } }
    .sel { display: grid; gap: 3px; font-size: .8rem; color: var(--muted); font-weight: 600; }
    .sel select { appearance: none; -webkit-appearance: none; min-height: 40px; box-sizing: border-box; width: 100%; padding: 8px 30px 8px 12px; border-radius: 10px;
      border: 1px solid var(--line); background: var(--card) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5 6 6.5 11 1.5' fill='none' stroke='%23566675' stroke-width='1.8' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat right 12px center;
      color: var(--text); font: 500 .95rem var(--body); }
    .sel select.on { border-color: var(--text); box-shadow: inset 0 0 0 1px var(--text); }
    .sel select:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    .found { display: flex; align-items: center; gap: 12px; margin: 14px 0 6px; color: var(--muted); font-size: .92rem; }
    .reset { border: 0; background: none; color: var(--copper); font: 600 .92rem var(--body); cursor: pointer; padding: 4px 0; text-decoration: underline; text-underline-offset: 3px; }
    .reset[hidden] { display: none; }
    .empty { padding: 24px 0; color: var(--muted); } .empty[hidden] { display: none; }
    .chip { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; box-sizing: border-box; padding: 6px 12px; border-radius: 999px;
      border: 1px solid var(--line); background: var(--card); color: var(--text); font: 600 .92rem var(--body); cursor: pointer; }
    .chip small { color: var(--muted); font-weight: 500; }
    .chip[aria-pressed="true"] { background: var(--text); border-color: var(--text); color: #fff; } .chip[aria-pressed="true"] small { color: #c9d3dc; }
    .chip:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    .slist { list-style: none; padding: 0; margin: 8px 0 0; border-top: 1px solid var(--line); }
    .slist li { border-bottom: 1px solid var(--line); }
    .slist li[hidden] { display: none; }
    .slist a { display: grid; gap: 6px; padding: 16px 0; color: inherit; text-decoration: none; }
    .slist a:hover b { text-decoration: underline; text-underline-offset: 4px; }
    .slist .top { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 16px; }
    .slist b { font: 700 1.4rem/1.1 var(--display); text-wrap: balance; }
    .slist .fee { font-variant-numeric: tabular-nums; font-weight: 700; font-size: 1.02rem; white-space: nowrap; }
    .slist .fee.long { white-space: normal; } /* длинная цена (St Mary's: по ступеням за четверть) переносится, а не обрезается */
    .slist .fee small { color: var(--muted); font-weight: 500; font-size: .82rem; }
    .slist .where { color: var(--muted); font-size: .92rem; }
    .nmw { display: flex; align-items: center; gap: 12px; min-width: 0; } .h1w { display: flex; align-items: center; gap: 14px; margin-top: 8px; } .h1w h1 { margin: 0; }
    .lg { flex: none; border-radius: 10px; object-fit: contain; background: #fff; border: 1px solid var(--line); box-sizing: border-box; padding: 3px; }
    .lg.mono { display: inline-grid; place-items: center; padding: 0; border: 0; color: #fff; font: 700 .95rem/1 var(--body); letter-spacing: .02em; }
    .h1w .lg.mono { font-size: 1.2rem; }
    .pills { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
    .pill { font-size: .8rem; font-weight: 600; padding: 2px 9px; border-radius: 999px; border: 1px solid #B9D3CD; color: var(--patina); background: #EEF5F3; }
    .lng { font-size: .9rem; color: var(--text); }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
    .tag { font-size: .78rem; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: #F6E9E0; color: var(--copper); }
    .tag.warn { background: #EEF0F2; color: var(--muted); }
    .howto { margin-top: 38px; padding: 18px 20px; background: var(--card); border: 1px solid var(--line); border-radius: 8px; }
    .howto h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 10px; }
    .howto p { margin: 0 0 10px; } .howto a { color: var(--patina); text-underline-offset: 3px; }
    .cities { margin: 18px 0 0; color: var(--muted); line-height: 1.7; } .cities a { color: var(--patina); text-underline-offset: 3px; }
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
    .op p { margin: 0 0 10px; } .op p:last-child { margin-bottom: 0; }
    .op.parents { border-left-color: var(--patina); }
    .more { margin-top: 34px; } .more h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 8px; }
    /* «Ещё школы / прокаты»: строки высотой ~40px, чтобы пальцем попадать в нужную (WEB-129). */
    .more ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 0; } .more a { display: block; padding: 9px 0; color: var(--patina); text-underline-offset: 3px; }
    .detail[hidden] { display: none; }
    /* Главная Гида (DEC-W80): карточки разделов сеткой; готовые категории — ссылками с числом, остальные — серым «скоро». */
    .guide { max-width: 860px; }
    .guide ~ footer, .sch ~ footer { max-width: 860px; }
    .gcards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 26px; }
    @media (max-width: 640px) { .gcards { grid-template-columns: 1fr; } }
    .gcard { padding: 16px 18px 8px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; }
    .gcard.on { border-color: #D9B49C; box-shadow: inset 3px 0 0 var(--copper); }
    .gcard h2 { font: 700 1.4rem/1.1 var(--display); margin: 0 0 8px; }
    .gcard ul { list-style: none; padding: 0; margin: 0; }
    .gcard li { border-top: 1px solid var(--line); }
    .gcard li > a, .gcard li > span { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 10px 0; }
    .gcard li > a { color: var(--text); text-decoration: none; font-weight: 650; }
    .gcard li > a:hover b { text-decoration: underline; text-underline-offset: 3px; }
    .gcard li > a b { font-weight: 650; } .gcard li > a small { color: var(--copper); font-weight: 600; font-size: .88rem; white-space: nowrap; }
    .gcard li > span { color: var(--muted); } .gcard li > span small { font-size: .8rem; white-space: nowrap; }
`;

export function buildSchools({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut, guideOut, live: more = {} }) {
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
  const attrs = (s) => { const f = facets(s);
    return `${f.ageMin != null ? ` data-amin="${f.ageMin}" data-amax="${f.ageMax}"` : ''} data-prog="${f.prog.join(' ')}" data-lang="${f.lang.join(' ')}"${f.feeMin != null ? ` data-fmin="${f.feeMin}" data-fmax="${f.feeMax}"` : ''}`; };
  // Плитка (DEC-W69): название и цена в одной строке; ниже город, возраст и пансион; короткие метки программ и язык обучения.
  const SHORT = { british: 'Британская', ib: 'IB', american: 'Американская', greek: 'Греческая', russian: 'Российская', french: 'Французская', ukrainian: 'Украинская', montessori: 'Монтессори' };
  const LANG_IN = { en: 'английском', el: 'греческом', ru: 'русском', fr: 'французском', uk: 'украинском' };
  // Язык показываем, только если он не следует из программы: «Британская» — и так на английском, «Российская» — на русском (DEC-W69).
  const IMPLIED = { british: 'en', ib: 'en', american: 'en', greek: 'el', russian: 'ru', french: 'fr', ukrainian: 'uk' };
  const showLang = (f) => { const imp = new Set(f.prog.map((p) => IMPLIED[p]).filter(Boolean)); return f.lang.length > 0 && (f.lang.length !== imp.size || f.lang.some((l) => !imp.has(l))); };
  const langLine = (l) => (l.length ? `на ${l.map((x) => LANG_IN[x]).join(l.length === 2 ? ' и ' : ', ')}` : '');
  const tile = (s, href) => { const f = facets(s);
    const where = [s.city === s.area ? s.city : `${s.city}, ${s.area}`, s.ages && ages(s.ages), /пансион/i.test(`${s.programme} ${s.language}`) && 'пансион'].filter(Boolean).join(' · ');
    return `
      <li data-city="${CITY_SLUG[s.city]}"${attrs(s)}><a href="${href}">
        <span class="top"><span class="nmw">${logo(s, href.startsWith('#'))}<b>${esc(s.name)}</b></span><span class="fee${s.fee && s.fee.length > 24 ? ' long' : ''}">${s.fee ? `${esc(money(s.fee.replace(/\s*\(.*\)$/, '')))}${/месяц|четверть/.test(s.fee) ? '' : ' <small>в год</small>'}` : '<small>цена не опубликована</small>'}</span></span>
        <span class="where">${esc(where)}</span>
        <span class="pills">${f.prog.map((p) => `<span class="pill">${SHORT[p]}</span>`).join('')}${showLang(f) ? `<span class="lng">${langLine(f.lang)}</span>` : ''}${s.opinions?.length ? '<span class="tag" title="В карточке — впечатления автора City Compas, который выбирал школу для дочери">Отзыв автора</span>' : ''}${s.registered === false ? '<span class="tag warn">Нет в реестре школ</span>' : ''}</span>
      </a></li>`; };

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

  // Все мнения из статьи владельца — одним блоком «Отзыв автора» (DEC-W70): сначала его впечатления, затем мнение знакомых родителей.
  const opinions = (s) => {
    const ops = [...(s.opinions ?? [])].sort((a, b) => (a.kind === 'author' ? -1 : 1) - (b.kind === 'author' ? -1 : 1));
    return ops.length ? `
    <section class="op">
      <h2>Отзыв автора</h2>
      <p class="who">${OPINION.author[1]}</p>
      ${ops.map((o) => `<p>${esc(o.text)}</p>`).join('\n      ')}
    </section>` : '';
  };

  const detail = (s, artifact) => {
    const others = list.filter((x) => x.city === s.city && x.slug !== s.slug);
    const link = (x) => (artifact ? `#s-${x.slug}` : `${IDX}${x.slug}/`);
    return `
    <p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">Гид</a> · <a href="${artifact ? '#' : IDX}">Частные школы</a> · <a href="${artifact ? `#city-${CITY_SLUG[s.city]}` : `${IDX}?city=${CITY_SLUG[s.city]}`}">${esc(s.city)}</a></p>
    <div class="h1w">${logo(s, artifact, 56)}<h1>${esc(s.name)}</h1></div>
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

  const intro = (artifact, h1 = 'Частные школы Кипра') => `<p class="crumb"><a href="${artifact ? GUIDE_ART + NEWTAB : HUB}">Гид</a> · Образование</p>
    <h1>${esc(h1)}</h1>
    <p class="lead">${list.length} ${plural(list.length, 'школа', 'школы', 'школ')} и кампусов: программа, возраст, язык обучения и плата на 2026/27. Основа — реестры Министерства образования, официальные сайты и тарифы школ, инспекции и экзаменационные данные; у каждой школы — ссылки на источники. Метка «Отзыв автора» — у школ, где в карточке есть личные впечатления автора City Compas.</p>`;
  const chips = `<div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${list.length}</small></button>${CITIES.filter((c) => counts[c]).map((c) => `
      <button class="chip" type="button" data-city="${CITY_SLUG[c]}" aria-pressed="false">${esc(c)} <small>${counts[c]}</small></button>`).join('')}
    </div>`;
  // Фильтры по возрасту ребёнка, программе, языку обучения и цене в год (DEC-W68): только значения, которые есть у школ.
  const F = list.map(facets);
  const opt = (id, label, all, items) => `<label class="sel"><span>${label}</span><select id="${id}"><option value="">${all}</option>${items.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></label>`;
  const ageOpts = Array.from({ length: 16 }, (_, k) => k + 3).filter((a) => F.some((f) => f.ageMin != null && f.ageMin <= a && a <= f.ageMax)).map((a) => [a, `${a} ${plural(a, 'год', 'года', 'лет')}`]);
  const sels = `<div class="sels">
      ${opt('f-age', 'Возраст ребёнка', 'Любой', ageOpts)}
      ${opt('f-prog', 'Программа', 'Любая', PROGRAMS.filter(([v]) => F.some((f) => f.prog.includes(v))))}
      ${opt('f-lang', 'Язык обучения', 'Любой', LANGS.filter(([v]) => F.some((f) => f.lang.includes(v))))}
      ${opt('f-price', 'Плата в год', 'Любая', PRICES)}
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${plural(list.length, 'школа', 'школы', 'школ')}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>`;
  const howto = `<section class="howto" aria-labelledby="howto">
      <h2 id="howto">Как сравнивать школы</h2>
      <p><b>Стоимость.</b> Суммы даны за конкретный учебный год и ступень. В фильтре по цене каждая школа стоит в одной группе — по плате за самый дорогой класс. Первый счёт может включать вступительный тест, регистрационный сбор и депозит. Питание, автобус, форма, учебники, поддержка и внешние экзамены часто оплачиваются отдельно. Плату всех частных школ по классам публикует <a href="https://www.moec.gov.cy/idiotiki_ekpaidefsi/didaktra.html" target="_blank" rel="noopener">Министерство образования</a>.</p>
      <p><b>Поступление.</b> Экзамены для перехода из кипрского 6 класса в первый класс средней школы на 2027/28 — с 27 февраля по 13 марта 2027 года, зачисление 17–19 марта (<a href="https://enimerosi.moec.gov.cy/archeia/1/ypp20850a" target="_blank" rel="noopener">календарь министерства</a>). В другие классы школы принимают по своим срокам и при наличии мест.</p>
      <p><b>Реестр.</b> Частная школа работает только с разрешения министерства: <a href="https://archeia.moec.gov.cy/mc/360/el_idiotika_dimotiki.pdf" target="_blank" rel="noopener">реестр начальных школ</a>, <a href="https://archeia.moec.gov.cy/mc/360/el_idiotika_mesi_geniki.pdf" target="_blank" rel="noopener">реестр средних школ</a>. Организации, которых в реестре нет, отмечены отдельно.</p>
      <p><b>Отзывы и результаты.</b> Оценки приведены с площадкой и числом отзывов, если оно известно. Анонимные истории передают опыт их авторов, награды и поступления — достижения отдельных учеников. Единого независимого рейтинга школ Кипра с сопоставимыми данными нет.</p>
    </section>`;
  // Фильтр: ?city=limassol на сайте, #city-limassol в превью; список прокручивается к началу.
  // Фильтр: город (кнопки) и четыре списка; состояние в адресе (?city=…&age=…&prog=…&lang=…&price=…), в превью — без адреса.
  const filterJs = (artifact, pre = '') => `<script>(function () {
  var chips = document.querySelectorAll('.chip'), items = document.querySelectorAll('.slist li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'),
    sel = { age: document.getElementById('f-age'), prog: document.getElementById('f-prog'), lang: document.getElementById('f-lang'), price: document.getElementById('f-price') },
    st = { city: '', age: '', prog: '', lang: '', price: '' };
  function word(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'школа' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'школы' : 'школ'; }
  function ok(li) {
    var d = li.dataset;
    if (st.city && d.city !== st.city) return false;
    if (st.age && !(d.amin && +d.amin <= +st.age && +st.age <= +d.amax)) return false;
    if (st.prog && (' ' + d.prog + ' ').indexOf(' ' + st.prog + ' ') < 0) return false;
    if (st.lang && (' ' + d.lang + ' ').indexOf(' ' + st.lang + ' ') < 0) return false;
    if (st.price) { var r = st.price.split('-'); if (!d.fmax || +d.fmax <= +r[0] && +r[0] > 0 || +d.fmax > +r[1]) return false; }
    return true;
  }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var v = ok(li); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === st.city)); });
    Object.keys(sel).forEach(function (k) { sel[k].value = st[k]; sel[k].classList.toggle('on', !!st[k]); });
    found.textContent = n + ' ' + word(n);
    empty.hidden = n > 0;
    reset.hidden = !(st.city || st.age || st.prog || st.lang || st.price);
    ${artifact ? '' : "if (push) { var q = new URLSearchParams(); Object.keys(st).forEach(function (k) { if (st[k]) q.set(k, st[k]); }); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }"}
  }
  chips.forEach(function (b) { b.addEventListener('click', function () { st.city = b.getAttribute('aria-pressed') === 'true' && b.dataset.city ? '' : b.dataset.city; apply(true); }); });
  Object.keys(sel).forEach(function (k) { sel[k].addEventListener('change', function () { st[k] = sel[k].value; apply(true); }); });
  reset.addEventListener('click', function () { Object.keys(st).forEach(function (k) { st[k] = ''; }); apply(true); });
  ${artifact ? '' : "var q = new URLSearchParams(location.search); st.city = '" + pre + "'; Object.keys(st).forEach(function (k) { if (q.get(k)) st[k] = q.get(k); }); apply(false);"}
  window.__setCity = function (c) { st.city = c; apply(false); };
})();</script>`;

  // --- Сайт: список и страницы школ.
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  // Каталог: общий и по городам (DEC-W86, страницы для поиска «частные школы Лимассол»): тот же каталог с выбранным городом.
  const indexPage = ({ url, title, description, h1, items, pre }) => `${head({ title, description, url, image: `${idxUrl}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: items.length, itemListElement: items.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: s.name, url: `${idxUrl}${s.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Частные школы', idxUrl], ...(pre ? [[h1, url]] : [])])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    ${intro(false, h1)}
    ${chips}
    ${sels}
    <ul class="slist">${list.map((s) => tile(s, `${IDX}${s.slug}/`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких школ в каталоге нет — попробуйте убрать один из фильтров.</p>
    ${howto}
    <p class="cities">Частные школы по городам: ${CITIES.filter((c) => counts[c] >= 3).map((c) => `<a href="${IDX}${CITY_SLUG[c]}/">${esc(c)}</a>`).join(' · ')}</p>
  </main>
  ${si.foot}
</div>
${filterJs(false, pre)}
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), indexPage({ url: idxUrl, title: 'Частные школы Кипра: каталог с ценами 2026/27', h1: 'Частные школы Кипра', items: list, pre: '',
    description: 'Все частные школы Кипра по городам: программа, возраст, язык обучения, плата на 2026/27 и источники.' }));
  const OF = { 'Лимассол': 'Лимассола', 'Никосия': 'Никосии', 'Ларнака': 'Ларнаки', 'Пафос': 'Пафоса', 'Паралимни': 'Паралимни' };
  // Город с одной-двумя школами отдельной страницы не получает: слишком мало для поиска.
  for (const c of CITIES.filter((c) => counts[c] >= 3)) {
    const items = list.filter((s) => s.city === c), n = items.length, url = `${idxUrl}${CITY_SLUG[c]}/`, w = plural(n, 'школа', 'школы', 'школ');
    fs.mkdirSync(path.join(SITE_DIR, IDX, CITY_SLUG[c]), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, CITY_SLUG[c], 'index.html'), indexPage({ url, pre: CITY_SLUG[c], items, h1: `Частные школы ${OF[c]}`,
      title: `Частные школы ${OF[c]}: ${n} ${w}, цены 2026/27`,
      description: `${n} ${w} ${CITY_IN[c]}: программа, возраст, язык обучения, плата на 2026/27 и ссылки на источники.` }));
  }
  // Главная Гида (DEC-W72): все разделы из src/data/taxonomy.ts; готовые категории — ссылками с числом карточек, остальные — «Готовим».
  // Другие готовые категории (аренда авто, DEC-W74) приходят в live из своих сборщиков: { slug: { text, filters, href, art } }.
  const live = { 'private-schools': { n: list.length, text: `${list.length} ${plural(list.length, 'школа', 'школы', 'школ')} в Лимассоле, Никосии, Ларнаке, Пафосе и Паралимни: программа, возраст, язык обучения, плата на 2026/27`, href: IDX, art: SCHOOLS_ART, label: `${list.length} ${plural(list.length, 'школа', 'школы', 'школ')}`, filters: 'Фильтры по городу, возрасту, программе, языку и цене' }, ...more };
  const hubPage = (artifact) => {
    const href = (c) => (artifact ? live[c].art + NEWTAB : live[c].href);
    const ready = SECTIONS.filter((sec) => sec.categories.some((c) => live[c.slug]));
    const soon = SECTIONS.filter((sec) => !sec.categories.some((c) => live[c.slug]));
    return `
  <main class="idx guide">
    <h1>Гид по Кипру</h1>
    <p class="lead">Проверенные компании и сервисы Кипра: что они делают, сколько стоят и где находятся. У каждой карточки есть ссылки на официальные источники. Новые разделы появляются по мере проверки.</p>
    <div class="gcards">${[...ready, ...soon].map((sec) => `
      <section class="gcard${ready.includes(sec) ? ' on' : ''}">
        <h2>${esc(sec.title)}</h2>
        <ul>${[...sec.categories].sort((x, y) => !live[x.slug] - !live[y.slug]).map((c) => (live[c.slug] ? `
          <li><a href="${href(c.slug)}"><b>${esc(c.title)}</b><small>${esc(live[c.slug].label)} →</small></a></li>` : `
          <li><span>${esc(c.title)}<small>скоро</small></span></li>`)).join('')}
        </ul>
      </section>`).join('')}
    </div>
  </main>`;
  };
  const hubUrl = `${SITE_URL}${HUB}`, sh = shell(HUB, false);
  const hub = `${head({ title: 'Гид по Кипру: компании и сервисы', description: 'Проверенные компании и сервисы Кипра: что они делают, сколько стоят и где находятся. Со ссылками на официальные источники.', url: hubUrl, image: `${hubUrl}og.png`, type: 'website' })}
<div class="wrap">
  ${sh.top}${hubPage(false)}
  ${sh.foot}
</div>
</body>
</html>
`;
  if (guideOut) {
    const sg = shell(HUB, true);
    fs.writeFileSync(guideOut, `<title>Гид по Кипру</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n${fonts}\n<style>${CSS}</style>\n<div class="wrap">\n  ${sg.top}${hubPage(true)}\n  ${sg.foot}\n</div>\n`);
  }
  fs.mkdirSync(path.join(SITE_DIR, HUB), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, HUB, 'index.html'), hub);
  for (const s of list) {
    const url = `${SITE_URL}${IDX}${s.slug}/`, sp = shell(HUB, false);
    const ld = { '@context': 'https://schema.org', '@type': 'School', name: s.name.split(' — ')[0], url: s.website || url,
      address: { '@type': 'PostalAddress', streetAddress: first(s.address) || undefined, addressLocality: s.area, addressCountry: 'CY' }, ...(s.phone?.match(/\+357[\d ]+/) ? { telephone: s.phone.match(/\+357[\d ]+/)[0].trim() } : {}) };
    // Русское написание названия (name_ru) — только в title и description для поиска («тринити школа»), на странице не показывается (DEC-W107).
    const nm = s.name_ru ? `${s.name} (${s.name_ru})` : s.name;
    const description = `${nm}: ${[s.ages && `${s.ages}${/\d$/.test(s.ages) ? ' лет' : ''}`, s.language, s.programme].filter(Boolean).join(', ')}. Плата 2026/27, поступление, отзывы и источники.`.slice(0, 200);
    const page = `${head({ title: `${nm}: частная школа ${CITY_IN[s.city]}`, description, url, image: `${idxUrl}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Частные школы', idxUrl], [s.name, url]])] })}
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
    const sa = shell(HUB, true);
    const art = `<title>Частные школы Кипра</title>
<meta name="claude:viewport-fit-sides" content="cover">
${fonts}
<style>${CSS}</style>
<div class="wrap">
  ${sa.top}
  <main class="sch" id="list">
    ${intro(true)}
    ${chips}
    ${sels}
    <ul class="slist">${list.map((s) => tile(s, `#s-${s.slug}`)).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких школ в каталоге нет — попробуйте убрать один из фильтров.</p>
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
