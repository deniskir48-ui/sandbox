/**
 * Гид → Другие сервисы → Ветклиники (DEC-W118): /cyprus/guide/vets/ — ветклиники Лимассола по районам с фильтрами,
 * /cyprus/guide/vets/<slug>/ — карточка. Источник — src/content/vets/*.yaml: список владельца (сводка Gemini по Google Картам
 * 13.12.2026), адрес, часы и услуги сверены с сайтами клиник, где сайт открывается (site_checked: true).
 * Рейтинг и сводка отзывов — по Google Картам; показываются, пока google.hidden не true.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';

const DIR = path.resolve('src/content/vets');
const HUB = '/cyprus/guide/';
const IDX = '/cyprus/guide/vets/';
// Районы короткими кнопками; какие места входят — в подписи района на плитке.
const ZONES = [['center', 'Центр', 'в центре и Меса Гитонии'], ['east', 'Восток', 'на востоке Лимассола'],
  ['west', 'Запад', 'на западе Лимассола'], ['mobile', 'Выездной врач', 'с выездом на дом']];
const ZONE = Object.fromEntries(ZONES.map(([z, t]) => [z, t]));
const FLAGS = [['h24', 'Экстренно 24/7'], ['sunday', 'Открыто в воскресенье'], ['home', 'Выезд на дом'], ['russian', 'Говорят по-русски'], ['exotic', 'Кролики и экзотика']];
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const dateRu = (d) => { const x = new Date(d); return `${x.getUTCDate()} ${MON[x.getUTCMonth()]} ${x.getUTCFullYear()} года`; };
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const word = (n) => plural(n, 'клиника', 'клиники', 'клиник');
const crumbsLd = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) });

export function loadVets() {
  if (!fs.existsSync(DIR)) return [];
  const score = (v) => (v.google?.rating ?? 0) * Math.log10(10 + (v.google?.reviews ?? 0));
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.yaml')).map((f) => ({ slug: f.slice(0, -5), ...yaml.load(fs.readFileSync(path.join(DIR, f), 'utf8')) }))
    .filter((v) => v.status === 'published')
    .sort((a, b) => ZONES.findIndex(([z]) => z === a.zone) - ZONES.findIndex(([z]) => z === b.zone) || score(b) - score(a));
}

export function buildVets({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav }) {
  const list = loadVets();
  if (!list.length) return {};
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, css: SCH_CSS + `
    .slist .rt { color: var(--text); font-size: .9rem; font-weight: 700; white-space: nowrap; } .slist .rt small { color: var(--muted); font-weight: 500; }
    .flg { display: flex; flex-wrap: wrap; gap: 4px 6px; margin-top: 6px; } .flg span { font-size: .76rem; font-weight: 600; color: var(--patina); background: #E3EFEC; border-radius: 999px; padding: 2px 8px; }
    .flg span.h24 { color: #fff; background: #B3261E; }
    .src { margin: 10px 0 0; padding-left: 20px; } .src li { margin: 4px 0; overflow-wrap: anywhere; } .src a { color: var(--patina); text-underline-offset: 3px; }
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .ftext { margin: 12px 0 0; }
    .tog { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
    .sos { margin: 18px 0 0; padding: 14px 16px; border: 1px solid #E9B8B4; background: #FCF1F0; border-radius: 14px; }
    .sos b { display: block; font: 700 1.15rem/1.15 var(--display); } .sos ul { list-style: none; padding: 0; margin: 8px 0 0; } .sos li { margin: 4px 0; }
    .sos a { color: #B3261E; font-weight: 700; white-space: nowrap; text-underline-offset: 3px; }
    .stars { margin: 6px 0 0; font-size: 1.05rem; } .stars b { font-size: 1.25rem; } .stars small { color: var(--muted); }
    .revs { margin: 14px 0 0; padding: 14px 16px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; }
    .revs h2 { font: 700 1.15rem/1.1 var(--display); margin: 0 0 6px; } .revs p { margin: 0; } .revs small { display: block; margin-top: 8px; color: var(--muted); font-size: .82rem; }` });
  const counts = Object.fromEntries(ZONES.map(([z]) => [z, list.filter((v) => v.zone === z).length]));
  const tel = (p) => p.split(/,\s*/).map((x) => `<a href="tel:${x.replace(/[^\d+]/g, '')}">${esc(x)}</a>`).join(', ');
  const link = (u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '').replace(/^(.{60}).+$/, '$1…'))}</a>`;
  const mail = (m) => `<a href="mailto:${esc(m)}">${esc(m)}</a>`;
  const mapUrl = (v) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.name.replace(/\s*\(.*\)$/, '')}, ${v.zone === 'mobile' ? 'Limassol' : v.address}, Cyprus`)}`;
  const row = (dt, v, fmt = esc) => (v ? `<dt>${dt}</dt><dd>${fmt(v)}</dd>` : '');
  const g = (v) => (v.google && !v.google.hidden ? v.google : null);
  const stars = (v) => (g(v) ? `★ ${g(v).rating.toFixed(1)} <small>· ${g(v).reviews}</small>` : '');
  const flags = (v) => (v.flags || []).filter((f) => FLAGS.some(([k]) => k === f));
  const badges = (v) => (flags(v).length ? `<span class="flg">${flags(v).map((f) => `<span class="${f}">${esc(FLAGS.find(([k]) => k === f)[1])}</span>`).join('')}</span>` : '');

  const tile = (v) => `
      <li data-zone="${v.zone}" data-f="${flags(v).join(' ')}"><a href="${IDX}${v.slug}/">
        <span class="top"><b>${esc(v.name)}</b><span class="rt">${stars(v)}</span></span>
        <span class="where">${esc(v.district)}</span>${badges(v)}
      </a></li>`;

  const sosList = list.filter((v) => v.emergency_phone);
  const detail = (v) => {
    const others = list.filter((x) => x.zone === v.zone && x.slug !== v.slug);
    const gg = g(v);
    return `
    <p class="crumb"><a href="${HUB}">Гид</a> · <a href="${IDX}">Ветклиники</a> · <a href="${IDX}?zone=${v.zone}">${esc(ZONE[v.zone])}</a></p>
    <h1>${esc(v.name)}</h1>
    <p class="kicker">Ветклиника · ${esc(v.district)}</p>
    ${gg ? `<p class="stars"><b>★ ${gg.rating.toFixed(1)}</b> из 5 <small>· ${gg.reviews} ${plural(gg.reviews, 'отзыв', 'отзыва', 'отзывов')} в Google</small></p>` : ''}
    ${badges(v)}
    ${gg && v.reviews_summary ? `<section class="revs"><h2>Что пишут в отзывах</h2><p>${esc(v.reviews_summary)}</p><small>Сводка отзывов в Google Картах на ${dateRu(v.verified_at)}. Мнения посетителей, а не оценка City Compas.</small></section>` : ''}
    <dl class="facts">
      <dt>Где</dt><dd>${esc(v.district)}${v.address ? `<br>${esc(v.address)}` : ''}</dd>
      ${row('Телефон', v.phone, tel)}${row('Экстренная линия', v.emergency_phone, tel)}${row('Часы', v.hours)}${row('Языки', v.languages)}
      ${row('Услуги', v.services)}${row('Email', v.email, mail)}${row('Сайт', v.website, link)}${row('Соцсети', v.social, link)}
    </dl>
    <div class="acts"><a class="btn" href="tel:${v.phone.split(',')[0].replace(/[^\d+]/g, '')}">Позвонить</a>${v.zone !== 'mobile' ? `<a class="btn" href="${mapUrl(v)}" target="_blank" rel="noopener">Открыть на карте ↗</a>` : ''}</div>
    ${v.sources?.length ? `<h2 class="grp">Источники</h2><ul class="src">${v.sources.map((u) => `<li>${link(u)}</li>`).join('')}<li>Google Карты</li></ul>` : ''}
    <p class="meta">${v.site_checked ? `Адрес, часы и услуги сверены с сайтом клиники ${dateRu(v.verified_at)}.` : `Адрес и часы по Google Картам на ${dateRu(v.verified_at)}: у клиники нет сайта, с которым можно сверить.`} Часы меняются, особенно в праздники: перед визитом позвоните.</p>
    ${others.length ? `<nav class="more" aria-label="Другие клиники"><h2>Ещё ветклиники ${ZONES.find(([z]) => z === v.zone)[2]}</h2><ul>${others.map((x) => `<li><a href="${IDX}${x.slug}/">${esc(x.name)}</a></li>`).join('')}</ul></nav>` : ''}`;
  };

  const idxUrl = `${SITE_URL}${IDX}`, si = shell(HUB, false);
  const page = `${head({ title: 'Ветклиники Лимассола: адреса, часы, экстренная помощь и отзывы', description: `${list.length} ${word(list.length)} Лимассола по районам: круглосуточные и экстренные линии, выезд на дом, где говорят по-русски, часы работы и что пишут в отзывах Google.`,
    url: idxUrl, image: `${SITE_URL}${HUB}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Ветклиники Лимассола', numberOfItems: list.length, itemListElement: list.map((v, i) => ({ '@type': 'ListItem', position: i + 1, name: v.name, url: `${idxUrl}${v.slug}/` })) },
      crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Ветклиники', idxUrl]])] })}
<div class="wrap">
  ${si.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">Гид</a> · Другие сервисы</p>
    <h1>Ветклиники Лимассола</h1>
    <p class="lead">${list.length} ${word(list.length)} по районам: часы, экстренные линии, выезд на дом и что пишут владельцы животных в отзывах Google.</p>
    <div class="sos"><b>Если срочно ночью или в выходной</b><ul>${sosList.map((v) => `<li><a href="tel:${v.emergency_phone.replace(/[^\d+]/g, '')}">${esc(v.emergency_phone)}</a> · <a href="${IDX}${v.slug}/" style="color:inherit;font-weight:600;white-space:normal">${esc(v.name)}</a>, ${esc(v.district)}</li>`).join('')}</ul></div>
    <div class="chips" role="group" aria-label="Район">
      <button class="chip" type="button" data-zone="" aria-pressed="true">Все <small>${list.length}</small></button>${ZONES.filter(([z]) => counts[z]).map(([z, t]) => `
      <button class="chip" type="button" data-zone="${z}" aria-pressed="false">${esc(t)} <small>${counts[z]}</small></button>`).join('')}
    </div>
    <div class="tog" role="group" aria-label="Что важно">${FLAGS.filter(([f]) => list.some((v) => flags(v).includes(f))).map(([f, t]) => `
      <button class="chip" type="button" data-f="${f}" aria-pressed="false">${esc(t)} <small>${list.filter((v) => flags(v).includes(f)).length}</small></button>`).join('')}
    </div>
    <p class="found"><span id="found" aria-live="polite">${list.length} ${word(list.length)}</span><button class="reset" id="f-reset" type="button" hidden>Сбросить фильтры</button></p>
    <ul class="slist" id="sl">${list.map(tile).join('')}
    </ul>
    <p class="empty" id="empty" hidden>Таких клиник в Гиде нет. Попробуйте убрать один из фильтров.</p>
    <section class="howto" aria-labelledby="howto">
      <h2 id="howto">Как читать список</h2>
      <p><b>Рейтинг и отзывы</b> из Google Карт на ${dateRu(list[0].verified_at)}: звёзды и число отзывов, под ними в карточке клиники сводка того, что чаще пишут владельцы. Это мнения посетителей, а не оценка City Compas.</p>
      <p><b>Часы и экстренные линии</b> сверены с сайтами клиник, где сайт есть и открывается; у остальных по Google Картам. Перед визитом лучше позвонить: многие принимают только по записи.</p>
    </section>
  </main>
  ${si.foot}
</div>
<script>(function () {
  var zc = document.querySelectorAll('.chips .chip'), fc = document.querySelectorAll('.tog .chip'), items = document.querySelectorAll('#sl li'), found = document.getElementById('found'),
    reset = document.getElementById('f-reset'), empty = document.getElementById('empty'), st = { zone: '', f: [] };
  function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'клиника' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'клиники' : 'клиник'; }
  function apply(push) {
    var n = 0;
    items.forEach(function (li) { var fl = li.dataset.f.split(' '); var v = (!st.zone || li.dataset.zone === st.zone) && st.f.every(function (f) { return fl.indexOf(f) > -1; }); li.hidden = !v; if (v) n++; });
    zc.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.zone === st.zone)); });
    fc.forEach(function (b) { b.setAttribute('aria-pressed', String(st.f.indexOf(b.dataset.f) > -1)); });
    found.textContent = n + ' ' + w(n); empty.hidden = n > 0; reset.hidden = !(st.zone || st.f.length);
    if (push) { var q = new URLSearchParams(); if (st.zone) q.set('zone', st.zone); if (st.f.length) q.set('f', st.f.join(',')); history.replaceState(null, '', q.toString() ? '?' + q : location.pathname); }
  }
  zc.forEach(function (b) { b.addEventListener('click', function () { st.zone = b.getAttribute('aria-pressed') === 'true' && b.dataset.zone ? '' : b.dataset.zone; apply(true); }); });
  fc.forEach(function (b) { b.addEventListener('click', function () { var i = st.f.indexOf(b.dataset.f); if (i > -1) st.f.splice(i, 1); else st.f.push(b.dataset.f); apply(true); }); });
  reset.addEventListener('click', function () { st.zone = ''; st.f = []; apply(true); });
  var q = new URLSearchParams(location.search); st.zone = q.get('zone') || ''; st.f = (q.get('f') || '').split(',').filter(Boolean); apply(false);
})();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), page);
  for (const v of list) {
    const url = `${idxUrl}${v.slug}/`, sp = shell(HUB, false), gg = g(v);
    const ld = { '@context': 'https://schema.org', '@type': 'VeterinaryCare', name: v.name, url: v.website || url, telephone: v.phone.split(',')[0].trim(),
      address: { '@type': 'PostalAddress', streetAddress: v.zone === 'mobile' ? undefined : v.address, addressLocality: 'Limassol', addressCountry: 'CY' } };
    const description = `${v.name}, ${v.district}, Лимассол: ${gg ? `★ ${gg.rating.toFixed(1)} (${gg.reviews} отзывов в Google), ` : ''}адрес, часы${v.emergency_phone ? ', экстренная линия' : ''} и что пишут в отзывах.`.slice(0, 200);
    fs.mkdirSync(path.join(SITE_DIR, IDX, v.slug), { recursive: true });
    fs.writeFileSync(path.join(SITE_DIR, IDX, v.slug, 'index.html'), `${head({ title: `${v.name}: ветклиника, ${v.district}, Лимассол`, description, url, image: `${SITE_URL}${HUB}og.png`, type: 'website', ld: [ld, crumbsLd([['Гид', `${SITE_URL}${HUB}`], ['Ветклиники', idxUrl], [v.name, url]])] })}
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
  console.log(`site${IDX}: ${list.length} ${word(list.length)} (${ZONES.map(([z, t]) => `${t} ${counts[z]}`).join(', ')})`);
  return { vets: { n: list.length, label: `${list.length} ${word(list.length)}`, href: IDX, art: `${SITE_URL}${IDX}`, text: 'Ветклиники Лимассола: часы, экстренные линии и отзывы' } };
}
