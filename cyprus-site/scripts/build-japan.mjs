/**
 * Гид «Заказ из Японии» (DEC-W94): карточки как у аренды авто — плитки с фильтром по городу и страница каждой компании.
 * Источник — текст владельца src/content/guide/japan-import.md: «## Компания», абзацы, строка ссылок «[…](…) · […](…)».
 * Порядок — как в файле (друзья владельца наверху, DEC-W93).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pageKit, render } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import yaml from 'js-yaml';

// «Проверено лично» — компании, которыми автор пользовался сам (слова владельца, 04.12).
const CHECKED = new Set(['freshcar', 'car-from-japan']); // car-from-japan — Car From Japan (Mizuho Medtrade), промокод владельца
// Та же компания есть в аренде авто (FreshCar, SunCars) — город и контакты берём оттуда, чтобы не расходились (DEC-W95).
const RENT = path.resolve('src/content/rentals');
const rental = (slug) => { const f = path.join(RENT, `${slug}.yaml`); return fs.existsSync(f) ? yaml.load(fs.readFileSync(f, 'utf8')) : null; };

const SRC = path.resolve('src/content/guide/japan-import.md');
const IDX = '/cyprus/guide/japan-import/', HUB = '/cyprus/guide/';
const CITIES = [['limassol', 'Лимассол', /Лимас+ол/], ['larnaca', 'Ларнака', /Ларнак/], ['nicosia', 'Никосия', /Никоси|Строволос|Айос-Дометиос|Паллуриотисса/], ['paphos', 'Пафос', /Пафос/]];
// Подписи схемы на плитке и в фильтре.
const SCHEME = { importer: 'Импортёр на Кипре', exporter: 'Экспортёр из Японии', broker: 'Посредник' };
const slug = (n) => n.replace(/\(.*?\)/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const words = (n) => `${n} ${plural(n, 'компания', 'компании', 'компаний')}`;

export function loadJapan() {
  const md = fs.readFileSync(SRC, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
  const [head, ...secs] = md.split(/\n(?=## )/);
  const intro = head.split('\n').filter((l) => l && !l.startsWith('# ')).join(' ').trim();
  const items = secs.map((s) => {
    const [h, ...rest] = s.split('\n'); const name = h.slice(3).trim();
    const paras = rest.join('\n').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const links = paras.filter((p) => /^\[[^\]]+\]\([^)]+\)(\s*·\s*\[[^\]]+\]\([^)]+\))*$/.test(p));
    const text = paras.filter((p) => !links.includes(p));
    const first = text[0] ?? '';
    const cities = CITIES.filter(([, , rx]) => rx.test(first.split('. ')[0])).map(([c]) => c);
    // На плитке — первое предложение о том, что компания делает (без строки с адресом).
    const sent = first.split(/(?<=\.)\s+/);
    const what = (sent[0].length < 60 && cities.length ? sent[1] : sent[0]) ?? sent[0];
    return { name, slug: slug(name), text, links: links.flatMap((l) => [...l.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map((m) => [m[1], m[2]])), cities, place: cities.length && sent[0].length < 60 ? sent[0].replace(/\.$/, '') : '', what };
  });
  // Чем компании отличаются (DEC-W96) — только то, что прямо сказано в карточке владельца:
  // тип компании (ниже) и депозит со сроком — из выделенных в тексте значений.
  for (const i of items) {
    const t = i.text.join(' ');
    // Тип, как в статье (решение владельца, DEC-W97): экспортёр из Японии, посредник на аукционе, импортёр на Кипре (все остальные).
    i.scheme = /японский экспортёр|экспортная площадка|международная площадка|организует экспорт до|в формате FOB/i.test(t) ? 'exporter' : /посредник|сопровождает покупку через/i.test(t) ? 'broker' : 'importer';
    i.deposit = ((t.match(/депозит[^.]*?\*\*([^*]+)\*\*/i) ?? [])[1] ?? '').replace(/ от .*$/, '');
    const m = [...t.matchAll(/\*\*(\d+(?:[,–-]\d+)?) (месяц|недел|дней)[^*]*\*\*/gi)].find((x) => !/двигател|гаранти/i.test(x[0]));
    i.term = m ? `${m[1]} ${{ месяц: 'мес.', недел: 'нед.', дней: 'дней' }[m[2].toLowerCase()]}` : '';
  }
  // Одинаковые адреса («Car From Japan» и «CAR FROM JAPAN») различаем по тексту в скобках.
  for (const i of items) { const r = rental(i.slug); if (r) { i.rent = r; if (!i.cities.length) i.cities = (r.city_codes ?? []).filter((c) => CITIES.some(([x]) => x === c)); } }
  const used = new Set();
  for (const i of items) { if (used.has(i.slug)) i.slug = i.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); used.add(i.slug); i.checked = CHECKED.has(i.slug); }
  return { intro, items };
}

export function buildJapan({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const { intro, items } = loadJapan();
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: `${SCH_CSS}
    .slist .what { font-size: .95rem; } .sch-f { margin-top: 8px; } .types { color: var(--muted); font-size: .92rem; margin: 10px 0 0; } .types b { color: var(--text); font-weight: 600; } .links { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 18px 0; font-weight: 600; }
    .links a { color: var(--patina); text-underline-offset: 3px; } .more-co { margin-top: 30px; } .more-co h2 { font: 700 1.4rem/1.1 var(--display); margin: 0 0 6px; }
    .body .cfacts { list-style: none; padding: 0; margin: 0 0 16px; display: grid; gap: 8px; border: 0; } .body .cfacts li { display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 10px; }
    .body .cfacts b { color: var(--muted); font-weight: 500; font-size: .92rem; } .note { padding: 12px 14px; background: #F6E9E0; border-radius: 6px; }` });
  const idxUrl = `${SITE_URL}${IDX}`;
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, items.filter((i) => i.cities.includes(c)).length]));
  const tile = (i) => `
      <li data-city="${i.cities.join(' ')}" data-scheme="${i.scheme}"><a href="${IDX}${i.slug}/">
        <span class="top"><b>${esc(i.name)}</b>${i.checked ? '<span class="tag" title="Автор City Compas пользовался этой компанией сам">Проверено лично</span>' : ''}</span>
        <span class="pills"><span class="pill" title="Тип компании">${SCHEME[i.scheme]}</span>${i.deposit || i.term ? `<span class="lng">${esc([i.deposit && `Депозит ${i.deposit}`, i.term && `срок ${i.term}`].filter(Boolean).join(' · '))}</span>` : ''}</span>
        ${i.place || i.cities.length ? `<span class="where">${esc(i.place || CITIES.filter(([c]) => i.cities.includes(c)).map(([, t]) => t).join(', '))}</span>` : ''}
        <span class="what">${esc(i.what)}</span>
      </a></li>`;
  const crumbsLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([n, u], k) => ({ '@type': 'ListItem', position: k + 1, name: n, item: u })) });
  const s = shell(HUB, false);
  const index = `${head({ title: `Заказ машины из Японии на Кипр: ${words(items.length)} и их условия`, description: `${words(items.length)}, которые привозят машины из Японии на Кипр: схема работы, депозит, сроки, гарантия и что входит в цену. Со ссылками на условия компаний.`, url: idxUrl, image: `${idxUrl}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Заказ машины из Японии на Кипр', numberOfItems: items.length, itemListElement: items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: i.name, url: `${idxUrl}${i.slug}/` })) }, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Заказ из Японии', idxUrl]])] })}
<div class="wrap">
  ${s.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Автомобили</p>
    <h1>Заказ машины из Японии</h1>
    <p class="lead">${esc(intro)} <a href="/cyprus/articles/car-from-japan/">Как проходит заказ по шагам</a>.</p>
    <div class="chips" role="group" aria-label="Город">
      <button class="chip" type="button" data-city="" aria-pressed="true">Все <small>${items.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="chips sch-f" role="group" aria-label="Тип компании">
      <button class="chip" type="button" data-scheme="" aria-pressed="true">Любой тип</button>${['importer', 'exporter', 'broker'].map((k) => `
      <button class="chip" type="button" data-scheme="${k}" aria-pressed="false">${SCHEME[k]} <small>${items.filter((i) => i.scheme === k).length}</small></button>`).join('')}
    </div>
    <p class="types"><b>Импортёр на Кипре</b> подбирает машину и выдаёт её с кипрскими номерами. <b>Экспортёр из Японии</b> продаёт машину с доставкой до порта, таможню и регистрацию вы организуете через одобренного импортёра на Кипре. <b>Посредник</b> помогает купить на японском аукционе, остальное по договорённости.</p>
    <p class="found"><span id="found" aria-live="polite">${words(items.length)}</span></p>
    <ul class="slist" id="jl">${items.map(tile).join('')}
    </ul>
  </main>
  ${s.foot}
</div>
<script>(function () {
  var q = new URLSearchParams(location.search), chips = document.querySelectorAll('.chip[data-city]'), sch = document.querySelectorAll('.chip[data-scheme]'), items = document.querySelectorAll('#jl li'), found = document.getElementById('found'), city = q.get('city') || '', scheme = q.get('scheme') || '';
  function w(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'компания' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'компании' : 'компаний'); }
  function apply(push) { var n = 0; items.forEach(function (li) { var v = (!city || (' ' + li.dataset.city + ' ').indexOf(' ' + city + ' ') >= 0) && (!scheme || li.dataset.scheme === scheme); li.hidden = !v; if (v) n++; });
    chips.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.city === city)); }); sch.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.scheme === scheme)); }); found.textContent = w(n);
    if (push) { var p = new URLSearchParams(); if (city) p.set('city', city); if (scheme) p.set('scheme', scheme); history.replaceState(null, '', p.toString() ? '?' + p : location.pathname); } }
  chips.forEach(function (b) { b.addEventListener('click', function () { city = b.dataset.city; apply(true); }); });
  sch.forEach(function (b) { b.addEventListener('click', function () { scheme = b.dataset.scheme; apply(true); }); });
  apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), index);
  // Контакты из карточки аренды авто: город, офис, телефон, мессенджеры (@ник → Telegram или Instagram), email, сайт.
  const msg = (t) => t.split(', ').map((part) => esc(part).replace(/@([A-Za-z0-9_.]+[A-Za-z0-9_])/g, (_, h) => `<a href="${/Instagram/.test(part) ? `https://www.instagram.com/${h}/` : `https://t.me/${h}`}" target="_blank" rel="noopener">@${h}</a>`)).join(', ');
  const contacts = (i) => { const r = i.rent; if (!r) return '';
    const rows = [['Город', r.cities && esc(r.cities)], ['Офис', r.office && esc(r.office)], ['Телефон', r.phone && esc(r.phone).replace(/\+\d{2,3}(?: ?\d)+/g, (n) => `<a href="tel:${n.replace(/\s/g, '')}">${n}</a>`)],
      ['Мессенджеры', r.messengers && msg(r.messengers)], ['Email', r.email && esc(r.email)], ['Сайт', /^https?:/.test(r.website || '') && `<a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website)}</a>`]].filter(([, v]) => v);
    return `\n      <h2>Где и как связаться</h2>\n      <ul class="cfacts">${rows.map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>`; };
  for (const i of items) {
    const url = `${idxUrl}${i.slug}/`, sp = shell(HUB, false), c0 = CITIES.find(([c]) => i.cities.includes(c));
    const near = c0 ? items.filter((x) => x !== i && x.cities.includes(c0[0])).slice(0, 10) : [];
    const page = `${head({ title: `${i.name}: заказ машины из Японии на Кипр`, description: i.text.join(' ').replace(/\*\*/g, '').slice(0, 160), url, image: `${idxUrl}og.png`, type: 'website',
      ld: [{ '@context': 'https://schema.org', '@type': 'AutoDealer', name: i.name, url: i.links[0]?.[1] ?? url }, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Заказ из Японии', idxUrl], [i.name, url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Заказ из Японии</a>${c0 ? ` · <a href="${IDX}?city=${c0[0]}">${esc(c0[1])}</a>` : ''}</p>
    <h1>${esc(i.name)}</h1>
    ${i.place ? `<p class="meta">${esc(i.place)}</p>` : ''}
    <div class="body">
${i.checked ? '<p class="note"><b>Проверено лично.</b> Автор City Compas пользовался этой компанией сам.</p>' : ''}
${render(i.text.join('\n\n'))}${contacts(i)}
      <p class="links">${i.links.filter(([, h]) => !(i.rent && contacts(i).includes(h.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')))).map(([t, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</p>
      <p class="meta">Перед заказом уточняйте условия у компании.</p>
    </div>
    ${near.length ? `<section class="more-co"><h2>Ещё в ${c0[0] === 'limassol' ? 'Лимассоле' : c0[0] === 'larnaca' ? 'Ларнаке' : c0[0] === 'nicosia' ? 'Никосии' : 'Пафосе'}</h2><ul class="slist">${near.map(tile).join('')}</ul></section>` : ''}
  </main>
  ${sp.foot}
</div>
</body>
</html>
`;
    fs.mkdirSync(path.join(SITE_DIR, IDX, i.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, i.slug, 'index.html'), page);
  }
  console.log(`site${IDX}: ${words(items.length)} (${CITIES.map(([c, t]) => `${t} ${counts[c]}`).join(', ')}, без города ${items.filter((i) => !i.cities.length).length})`);
  return { 'japan-import': { n: items.length, label: words(items.length), href: IDX, art: `${SITE_URL}${IDX}`, text: `${words(items.length)}: схема работы, депозит, сроки и что входит в цену`, filters: 'Фильтр по городу' } };
}
