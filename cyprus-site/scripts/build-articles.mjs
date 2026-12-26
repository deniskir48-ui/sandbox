/**
 * Раздел «Статьи» (DEC-W55): /cyprus/articles/ — список, /cyprus/articles/<slug>/ — статья.
 * Источник — src/content/articles/*.md (те же файлы, что у основного сайта на Astro); публикуются только status: published.
 * Markdown → HTML: micromark + GFM (таблицы). Заголовкам можно задать якорь: «## Осмотр {#inspection}».
 * Облик — как у афиши («Медь и афишная тумба», DEC-W51). Вызывается из scripts/build-site.mjs.
 */
import { FONT_FB, TG_FOOT } from './sections.mjs';
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { micromark } from 'micromark';
import { gfm, gfmHtml } from 'micromark-extension-gfm';

const DIR = path.resolve('src/content/articles');
const MON_FULL = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON_FULL[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
const iso = (d) => new Date(d).toISOString().slice(0, 10);
// Минуты чтения: ~180 слов в минуту.
const minutes = (md) => Math.max(1, Math.round(md.replace(/[#*|[\]()>-]/g, ' ').split(/\s+/).filter(Boolean).length / 180));
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);

export function loadArticles() {
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.md')).map((f) => {
    const raw = fs.readFileSync(path.join(DIR, f), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = yaml.load(m[1]);
    return { slug: f.slice(0, -3), ...meta, body: m[2] };
  }).filter((a) => a.status === 'published').sort((a, b) => iso(b.published_at).localeCompare(iso(a.published_at)));
}

export function render(md) {
  let html = micromark(md, { extensions: [gfm()], htmlExtensions: [gfmHtml()] });
  // Якоря заголовков: «Текст {#id}» → id="id".
  html = html.replace(/<h([23])>([\s\S]*?)\s*\{#([\w-]+)\}<\/h\1>/g, '<h$1 id="$3">$2</h$1>');
  // Номер шага в заголовке («1. Ищете машину») — крупной цифрой: это настоящая последовательность.
  html = html.replace(/<h2 id="([\w-]+)">(\d+)\.\s+/g, '<h2 id="$1"><span class="n">$2</span>');
  // Разряды в числах («€17 850», «14 000 км») не разрываются переносом строки.
  html = html.replace(/(\d) (\d{3})(?!\d)/g, '$1\u00A0$2');
  // Внешние ссылки — в новой вкладке; внутренние якоря — как есть.
  html = html.replace(/<a href="(https?:\/\/[^"]+)">/g, '<a href="$1" target="_blank" rel="noopener">');
  // Таблицы прокручиваются внутри себя, если не помещаются.
  html = html.replace(/<table>/g, '<div class="tbl"><table>').replace(/<\/table>/g, '</table></div>');
  // Широкие таблицы (4+ колонки) на телефоне превращаются в карточки: у каждой ячейки — подпись колонки.
  html = html.replace(/<div class="tbl"><table>([\s\S]*?)<\/table><\/div>/g, (all, inner) => {
    const heads = [...(inner.match(/<thead>[\s\S]*?<\/thead>/)?.[0] || '').matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
    if (heads.length < 4) return all;
    const body = inner.replace(/<tr>([\s\S]*?)<\/tr>/g, (row, cells) => {
      let i = 0;
      return '<tr>' + cells.replace(/<td([^>]*)>/g, (m, a) => `<td${a} data-label="${heads[i++] || ''}">`) + '</tr>';
    });
    return `<div class="tbl cards"><table>${body}</table></div>`;
  });
  return html;
}

export const CSS = `${FONT_FB}
    /* Статьи в облике сайта: известняк, чернила, медь и патина; узкий плакатный шрифт в заголовках, Onest в тексте.
       Колонка текста ~68 знаков; шаги — крупными медными цифрами. */
    :root {
      color-scheme: light;
      --night: #F3F5F4; --card: #FFFFFF; --line: #D4DDD9; --text: #13263B; --muted: #566675; --copper: #A24F22; --patina: #1B6E62;
      --gutter: max(16px, env(safe-area-inset-left, 0px));
      --display: "Fira Sans Extra Condensed", "Fira FB", "Onest", system-ui, sans-serif; --body: "Onest", "Onest FB", system-ui, -apple-system, "Segoe UI", sans-serif;
    }
    html { background: var(--night); }
    body { margin: 0; background: var(--night); color: var(--text); font-family: var(--body); font-size: 17px; line-height: 1.6;
      padding-left: var(--gutter); padding-right: max(16px, env(safe-area-inset-right, 0px)); padding-block: 0 40px; }
    .wrap { max-width: 1240px; margin: 0 auto; }
    .ic { flex: none; width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; }
    .topbar { position: sticky; top: env(safe-area-inset-top, 0px); z-index: 12; display: flex; align-items: center; justify-content: space-between; gap: 10px;
      padding-block: 10px; background: var(--night); border-bottom: 1px solid transparent; }
    .topbar.stuck { border-bottom-color: var(--line); }
    .tb-brand { display: inline-flex; align-items: center; gap: 8px; min-width: 0; color: var(--text); text-decoration: none; font-weight: 700; font-size: .86rem; white-space: nowrap; }
    .tb-brand svg { flex: none; }
    @media (min-width: 640px) { .tb-brand { font-size: .95rem; } }
    @media (max-width: 479px) { .tb-brand span { display: none; } }
    .tabs { display: flex; gap: 3px; padding: 3px; background: var(--card); border: 1px solid var(--line); border-radius: 999px; }
    .tabs a { display: inline-flex; align-items: center; gap: 5px; min-height: 34px; box-sizing: border-box; padding: 7px 10px; border-radius: 999px; color: var(--muted); font: 600 .86rem var(--body); text-decoration: none; white-space: nowrap; }
    @media (min-width: 640px) { .tabs a { padding: 7px 13px; font-size: .9rem; } }
    .tabs a .ic { color: var(--patina); }
    /* Переключатель языка RU / EN (WEB-130): ставится в верхнюю полосу на страницах, у которых есть пара на другом языке. */
    .lang { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: 40px; min-height: 34px; box-sizing: border-box; padding: 6px 10px; border-radius: 999px;
      border: 1px solid var(--line); background: var(--card); color: var(--text); font: 700 .8rem var(--body); letter-spacing: .04em; text-decoration: none; }
    .topbar .tabs { margin-left: auto; }
    @media (max-width: 420px) { .topbar:has(.lang) .tabs a { padding-inline: 8px; } .topbar:has(.lang) { gap: 6px; } .lang { min-width: 36px; padding-inline: 7px; } }
    .lang:hover { border-color: var(--text); } .lang:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    @media (max-width: 419px) { .tabs a .ic { display: none; } }
    .tabs a:hover { color: var(--text); }
    .tabs a[aria-current] { background: var(--text); color: #fff; } .tabs a[aria-current] .ic { color: inherit; }
    a:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }

    .art, .idx { max-width: 720px; margin: 0 auto; padding-top: 14px; }
    .crumb { font-size: .9rem; } .crumb a { color: var(--patina); text-underline-offset: 3px; }
    h1 { font-family: var(--display); font-weight: 700; font-size: clamp(2.1rem, 7.6vw, 3.3rem); line-height: 1; letter-spacing: -.005em; margin: 8px 0 0; text-wrap: balance; }
    .meta { margin: 14px 0 0; color: var(--muted); font-size: .9rem; }
    .body { margin-top: 22px; }
    .body > p:first-child, .body > p:first-child + p { font-size: 1.08rem; }
    .body p, .body ul, .body ol { margin: 0 0 14px; }
    .body h2 { font-family: var(--display); font-weight: 700; font-size: 1.85rem; line-height: 1.05; margin: 40px 0 14px; text-wrap: balance; scroll-margin-top: 70px;
      display: flex; align-items: baseline; gap: 12px; }
    .body h2 .n { flex: none; font-size: 2.6rem; color: var(--copper); line-height: .9; font-variant-numeric: tabular-nums; }
    .body h3 { font-family: var(--display); font-weight: 600; font-size: 1.35rem; margin: 26px 0 8px; scroll-margin-top: 70px; }
    .body ul, .body ol { padding-left: 1.25em; display: grid; gap: 6px; }
    .body li::marker { color: var(--copper); }
    .body strong { font-weight: 650; }
    .body a { color: var(--patina); text-underline-offset: 3px; text-decoration-thickness: 1px; }
    .body a:hover { text-decoration-thickness: 2px; }
    /* «Коротко: весь путь» — оглавление шагов. */
    .body #steps + ol { list-style: none; counter-reset: s; padding: 14px 18px; background: var(--card); border: 1px solid var(--line); border-radius: 6px; gap: 2px; }
    .body #steps + ol li { counter-increment: s; display: grid; grid-template-columns: 30px minmax(0, 1fr); align-items: baseline; }
    .body #steps + ol li::before { content: counter(s); font: 700 1.4rem/1 var(--display); color: var(--copper); }
    .body #steps + ol a { color: var(--text); text-decoration: none; }
    .body #steps + ol a:hover { text-decoration: underline; }
    .tbl { overflow-x: auto; margin: 0 0 14px; }
    table { border-collapse: collapse; min-width: 280px; font-variant-numeric: tabular-nums; }
    th, td { text-align: left; padding: 8px 18px 8px 0; border-bottom: 1px solid var(--line); }
    th { font-size: .82rem; color: var(--muted); font-weight: 600; }
    @media (max-width: 640px) {
      .tbl.cards { overflow: visible; }
      .tbl.cards table, .tbl.cards tbody, .tbl.cards tr, .tbl.cards td { display: block; min-width: 0; }
      .tbl.cards thead { display: none; }
      .tbl.cards tr { padding: 12px 0; border-bottom: 1px solid var(--line); }
      .tbl.cards td { border: 0; padding: 2px 0; }
      .tbl.cards td:first-child { font-weight: 600; padding-bottom: 4px; }
      .tbl.cards td:not(:first-child) { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 10px; }
      .tbl.cards td:not(:first-child)::before { content: attr(data-label); color: var(--muted); font-size: .82rem; padding-top: 2px; }
    }

    .list { list-style: none; padding: 0; margin: 22px 0 0; border-top: 1px solid var(--line); }
    .list li { border-bottom: 1px solid var(--line); }
    .list a { display: grid; gap: 4px; padding: 18px 0; color: inherit; text-decoration: none; }
    .list a:hover b { text-decoration: underline; text-underline-offset: 4px; }
    .list b { font: 700 1.6rem/1.05 var(--display); text-wrap: balance; }
    .list span { color: var(--muted); }
    .list small { color: var(--muted); font-size: .85rem; }

    footer { max-width: 720px; margin: 44px auto 0; padding-top: 18px; border-top: 1px solid var(--line); color: var(--muted); font-size: .9rem; display: grid; gap: 8px; }
    footer .brand { display: inline-flex; align-items: center; gap: 8px; color: var(--text); font-weight: 700; }
    .shr { display: inline-flex; align-items: center; gap: 7px; min-height: 42px; box-sizing: border-box; padding: 9px 16px; border: 1px solid var(--line); border-radius: 999px; background: var(--card); color: var(--text); font: 600 .95rem var(--body); cursor: pointer; } .shr svg { width: 18px; height: 18px; flex: none; } .shr:hover { border-color: var(--text); } .shr:focus-visible { outline: 2px solid var(--copper); outline-offset: 2px; }
    .acts .shr { order: 1; } .acts a:not(.btn) { order: 2; } .shrow { margin: 16px 0 0; } .shr-t { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 50; max-width: calc(100vw - 32px); box-sizing: border-box; padding: 11px 18px; border-radius: 999px; background: var(--text); color: #fff; font: 600 .92rem var(--body); } .shr-t[hidden] { display: none; }
    .fnav { display: flex; flex-wrap: wrap; gap: 0 20px; } .fnav a, .fnav span { padding: 9px 0; } .fnav a { color: var(--patina); text-underline-offset: 3px; } .fnav span { color: var(--text); }
`;

// Общие для страниц раздела шапка, подвал и <head> (статьи, каталог школ).
// lang: 'ru' (по умолчанию) или 'en' — английская версия (WEB-130): /en/…, свой подвал и lang/og:locale.
export function pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css, lang = 'ru' }) {
  const EN = lang === 'en', HOME = EN ? '/en/' : '/';
  const fonts = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700&family=Fira+Sans+Extra+Condensed:wght@600;700&display=swap">';
  // Верхняя полоса и подвал — те же разделы, что на афише; в артефакте ссылки ведут на сайт.
  const shell = (current, artifact) => ({
    top: `<nav class="topbar" aria-label="${EN ? 'Sections' : 'Разделы'}">
    <a class="tb-brand" aria-label="City Compas" href="${artifact ? (nav[0].art ? `${nav[0].art}" target="_blank" rel="noopener` : `${SITE_URL}/`) : HOME}"><svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">${MARK}</svg><span>${esc(SITE_NAME)}</span></a>
    <div class="tabs">${nav.map((n) => `<a href="${artifact ? (n.art ? `${n.art}" target="_blank" rel="noopener` : `${SITE_URL}${n.path}`) : n.path}"${n.path === current ? ' aria-current="page"' : ''}>${svg(n.icon)}${esc(n.tab)}</a>`).join('')}</div>
  </nav>`,
    foot: `<footer>
    <span class="brand"><svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">${MARK}</svg>${esc(SITE_NAME)}</span>
    <span>${esc(SITE_NAME)}${EN ? ': Cyprus guide. Everything about Cyprus in one place.' : ': гид по Кипру. Всё о Кипре в одном месте.'}</span>
    <nav class="fnav" aria-label="${EN ? 'Site sections' : 'Разделы сайта'}">${nav.map((n) => (n.path === current ? `<span>${esc(n.nav)}</span>` : `<a href="${artifact ? (n.art ? `${n.art}" target="_blank" rel="noopener` : `${SITE_URL}${n.path}`) : n.path}">${esc(n.nav)}</a>`)).join('')}${(EN ? '/en/about/' : '/about/') === current ? `<span>${EN ? 'About' : 'О проекте'}</span>` : `<a href="${artifact ? SITE_URL : ''}${EN ? '/en/about/' : '/about/'}">${EN ? 'About' : 'О проекте'}</a>`}${EN || artifact ? '' : TG_FOOT}</nav>
  </footer>
  <script>(function () { var b = document.querySelector('.topbar'); addEventListener('scroll', function () { b.classList.toggle('stuck', scrollY > 4); }, { passive: true }); })();</script>`,
  });
  const head = ({ title, description, url, image, type, ld }) => `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#F3F5F4">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${type}"><meta property="og:locale" content="${EN ? 'en_GB' : 'ru_RU'}"><meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}">
<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
${fonts}
<style>${css}</style>${ld ? `\n<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>`;
  return { fonts, shell, head };
}

export function buildArticles({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, artifactOut }) {
  const list = loadArticles();
  const { fonts, shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: CSS });
  const IDX = '/cyprus/articles/';

  const articlePage = (a, artifact) => {
    // Страница может жить вне раздела статей (path в шапке файла), тогда у неё своя «крошка» и вкладка: например, Рождество.
    const own = a.path ?? `${IDX}${a.slug}/`, sec = a.crumb ?? { title: 'Статьи', href: IDX };
    const url = `${SITE_URL}${own}`, s = shell(sec.href, artifact), min = minutes(a.body);
    const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: iso(a.published_at),
      dateModified: iso(a.updated_at ?? a.published_at), inLanguage: 'ru', mainEntityOfPage: url, image: `${url}og.png`, publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL } };
    const inner = `<div class="wrap">
  ${s.top}
  <main class="art">
    <p class="crumb"><a href="${artifact ? SITE_URL : ''}${sec.href}">${esc(sec.title)}</a></p>
    <h1>${esc(a.h1 ?? a.title)}</h1>
    <p class="meta">${dateRu(a.updated_at ?? a.published_at)}, читать ${min} ${plural(min, 'минуту', 'минуты', 'минут')}</p>
    <div class="body">
${render(a.body)}
    </div>
  </main>
  ${s.foot}
</div>`;
    return artifact
      ? `<title>${esc(a.title.split(':')[0])}</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n${fonts}\n<style>${CSS}</style>\n${inner}`
      : `${head({ title: a.title, description: a.description, url, image: `${url}og.png`, type: 'article', ld })}\n${inner}\n</body>\n</html>\n`;
  };

  // Список: опубликованные статьи и полезные страницы сайта (Green Points).
  const items = [
    ...list.filter((a) => a.listed !== false).map((a) => ({ href: `${IDX}${a.slug}/`, title: a.title, text: a.description, small: `${dateRu(a.published_at)}, читать ${minutes(a.body)} ${plural(minutes(a.body), 'минуту', 'минуты', 'минут')}` })),
    { href: '/cyprus/articles/green-points/', title: 'Green Points Кипра: карта, часы работы, что принимают', text: 'Где бесплатно сдать старую мебель, технику, ветки, батарейки и краску: все площадки на карте, часы и телефоны.', small: 'Карта' },
  ];
  const idxUrl = `${SITE_URL}${IDX}`, si = shell(IDX, false);
  const index = `${head({ title: 'Полезные статьи о жизни на Кипре', description: 'Инструкции для жизни на Кипре: как купить машину, где сдать мусор и другое.', url: idxUrl, image: `${idxUrl}og.png`, type: 'website' })}
<div class="wrap">
  ${si.top}
  <main class="idx">
    <h1>Полезные статьи</h1>
    <ul class="list">${items.map((i) => `
      <li><a href="${i.href}"><b>${esc(i.title)}</b><span>${esc(i.text)}</span><small>${esc(i.small)}</small></a></li>`).join('')}
    </ul>
  </main>
  ${si.foot}
</div>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), index);
  for (const a of list) {
    const own = a.path ?? `${IDX}${a.slug}/`, dir = path.join(SITE_DIR, own);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), articlePage(a, false));
    const og = path.resolve('static', own.slice(1), 'og.png');
    if (!fs.existsSync(og)) console.log(`нет картинки-превью: node scripts/og-image.cjs ${path.relative(process.cwd(), og)} text "${a.title.split(':')[0]}" "${a.description.slice(0, 70)}"`);
  }
  const first = list.find((a) => !a.path);
  if (artifactOut && first) fs.writeFileSync(artifactOut, articlePage(first, true));
  console.log(`site${IDX}: ${list.length} ${plural(list.length, 'статья', 'статьи', 'статей')} + Green Points`);
}

// Английские статьи (WEB-130): src/content/articles-en/<slug>.md — переведённые title, description, h1 и текст; дата и порядок из русской статьи.
// Статья без перевода в английский раздел не попадает. Страницы /en/cyprus/articles/ и /en/cyprus/articles/<slug>/.
export function buildArticlesEn({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const DIR_EN = path.resolve('src/content/articles-en');
  if (!fs.existsSync(DIR_EN)) return [];
  const list = loadArticles().filter((a) => !a.path && fs.existsSync(path.join(DIR_EN, `${a.slug}.md`))).map((a) => {
    const m = fs.readFileSync(path.join(DIR_EN, `${a.slug}.md`), 'utf8').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    return { ...a, h1: undefined, ...yaml.load(m[1]), body: m[2] };
  });
  if (!list.length) return [];
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: CSS, lang: 'en' });
  const IDX = '/en/cyprus/articles/';
  const dateEn = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const read = (a) => `${minutes(a.body)} min read`;
  for (const a of list) {
    const own = `${IDX}${a.slug}/`, url = `${SITE_URL}${own}`, s = shell(IDX, false), og = `${SITE_URL}/cyprus/articles/${a.slug}/og.png`;
    const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: a.title, description: a.description, datePublished: iso(a.published_at),
      dateModified: iso(a.updated_at ?? a.published_at), inLanguage: 'en', mainEntityOfPage: url, image: og, publisher: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL } };
    fs.mkdirSync(path.join(SITE_DIR, own), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, own, 'index.html'), `${head({ title: a.title, description: a.description, url, image: og, type: 'article', ld })}
<div class="wrap">
  ${s.top}
  <main class="art">
    <p class="crumb"><a href="${IDX}">Articles</a></p>
    <h1>${esc(a.h1 ?? a.title)}</h1>
    <p class="meta">${dateEn(a.updated_at ?? a.published_at)}, ${read(a)}</p>
    <div class="body">
${render(a.body)}
    </div>
  </main>
  ${s.foot}
</div>
</body>
</html>
`);
  }
  const si = shell(IDX, false);
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), `${head({ title: 'Useful articles about life in Cyprus', description: 'Practical guides to life in Cyprus: how to buy a used car, how to import a car from Japan and more.', url: `${SITE_URL}${IDX}`, image: `${SITE_URL}/cyprus/articles/og.png`, type: 'website' })}
<div class="wrap">
  ${si.top}
  <main class="idx">
    <h1>Useful articles</h1>
    <ul class="list">${list.filter((a) => a.listed !== false).map((a) => `
      <li><a href="${IDX}${a.slug}/"><b>${esc(a.title)}</b><span>${esc(a.description)}</span><small>${dateEn(a.published_at)}, ${read(a)}</small></a></li>`).join('')}${fs.existsSync(path.resolve('static/en/cyprus/articles/green-points/index.html')) ? `
      <li><a href="${IDX}green-points/"><b>Green Points in Cyprus: map, opening hours, what they accept</b><span>Where to drop off old furniture, appliances, garden waste, batteries and paint for free: all sites on a map, with hours and phone numbers.</span><small>Map</small></a></li>` : ''}
    </ul>
  </main>
  ${si.foot}
</div>
</body>
</html>
`);
  console.log(`site${IDX}: ${list.length} EN`);
  return list;
}
