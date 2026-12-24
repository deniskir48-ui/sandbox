// Картинки-превью концертов и праздников для Threads, Telegram и Google (1200×630, DEC-W148): имя, дата и зал в стиле сайта.
//   NODE_PATH=$(npm root -g) node scripts/og-events.cjs            — новые события и те, у кого изменились название, дата или место
//   NODE_PATH=$(npm root -g) node scripts/og-events.cjs --all      — перерисовать все
// Порядок: сборка сайта (по ней видно, у каких событий есть страница) → этот скрипт → ещё раз сборка. Что нарисовано – в src/data/og-events.json. Нужен ImageMagick (convert).
// Источник – src/data/concerts-2027.yaml и файлы событий; картинки ложатся в static/cyprus/afisha/<событие>/og.png и static/en/… Цены на картинке нет: она меняется.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const yaml = require(path.resolve('node_modules/js-yaml'));
const Y = (f) => yaml.load(fs.readFileSync(f, 'utf8')), ALL = process.argv.includes('--all');
const MARK = '<rect width="32" height="32" rx="9" fill="#A24F22"/><path d="M16 3.6c-5.5 0-9.6 4.1-9.6 9.4 0 6.7 9.6 15.2 9.6 15.2s9.6-8.5 9.6-15.2c0-5.3-4.1-9.4-9.6-9.4z" fill="#F3F5F4"/><circle cx="16" cy="13" r="5.8" fill="#A24F22"/><path d="M19.4 9.6l-2.3 4.5-2.2-2.2z" fill="#13263B"/><path d="M12.6 16.4l2.3-4.5 2.2 2.2z" fill="#F3F5F4"/>';
const G = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], GE = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const CITY = { 'Лимассол': 'Limassol', 'Никосия': 'Nicosia', 'Ларнака': 'Larnaca', 'Пафос': 'Paphos', 'Агрос': 'Agros', 'Дериния': 'Deryneia', 'Фикарду': 'Fikardou', 'Какопетрия': 'Kakopetria', 'Калопанайотис': 'Kalopanayiotis', 'Киперунда': 'Kyperounta', 'Лефкара': 'Lefkara', 'Лофу': 'Lofou', 'Статос–Айос-Фотиос': 'Statos–Agios Fotios', 'Паралимни': 'Paralimni', 'Айя-Напа': 'Ayia Napa' };
const VEN = { 'Муниципальный театр Никосии': 'Nicosia Municipal Theatre', 'Театр Паттихио': 'Pattihio Theatre', 'Театр Маркидио': 'Markideio Theatre', 'Муниципальный театр Строволоса': 'Strovolos Municipal Theatre' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const jobs = [];
for (const c of Y('src/data/concerts-2027.yaml').concerts) {
  const slug = c.event ?? c.page; if (!slug) continue;
  const e = Y(`src/content/events/${slug}.yaml`), x = Y(`src/content/events-en/${slug}.yaml`), dates = c.dates ?? [{ date: String(e.date), city: e.city, venue: e.venue }];
  for (const en of [false, true]) {
    const name = c.og?.[en ? 'en' : 'ru'] ?? (en ? x.title : (c.name ?? e.display_title ?? e.title).replace(/ (в Лимассоле|на Кипре).*$/, '').replace(/ \(.*\)$/, ''));
    const places = [...new Set(dates.map((d) => d.city))], one = new Set(dates.map((d) => `${d.city}${d.venue}`)).size === 1, D = dates[0], v = en ? VEN[D.venue] ?? D.venue : D.venue, ct = (s) => (en ? CITY[s] ?? s : s);
    const [y, m] = D.date.split('-').map(Number);
    jobs.push({ out: `static${en ? '/en' : ''}/cyprus/afisha/${slug}/og.png`, name, days: dates.map((d) => +d.date.slice(8)).join(', '), month: `${(en ? GE : G)[m - 1]} ${y}`, place: one ? `${v}, ${ct(D.city)}` : places.map(ct).join(', '), label: e.type === 'theatre' ? (en ? 'Theatre' : 'Спектакль') : en ? 'Concert' : 'Концерт' });
  }
}
// Остальные события со своей страницей, которые ещё не прошли. Идёт дольше недели или уже началось – «до …», короче – даты.
const TODAY = process.env.OG_FROM ?? new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' }), done = new Set(jobs.map((j) => j.out));
const TYPES = { concert: ['Концерт', 'Concert'], theatre: ['Театр и шоу', 'Theatre and shows'], standup: ['Стендап', 'Stand-up'], festival: ['Праздник', 'Celebration'], exhibition: ['Выставка', 'Exhibition'], party: ['Вечеринка', 'Party'], kids: ['Детям', 'For kids'], workshop: ['Мастер-класс', 'Workshop'], tour: ['Прогулка', 'Tour'], cinema: ['Кино', 'Cinema'], sport: ['Спорт', 'Sport'], food: ['Еда и вино', 'Food and wine'], talk: ['Встреча', 'Talk'], market: ['Ярмарка', 'Fair'] };
const S3 = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'], S3E = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
for (const f of fs.readdirSync('src/content/events').filter((x) => x.endsWith('.yaml'))) {
  const slug = f.slice(0, -5), e = Y(`src/content/events/${f}`), d1 = String(e.date), d2 = String(e.end_date ?? e.date);
  if (e.status !== 'published' || d2 < TODAY || !fs.existsSync(`standalone/site/cyprus/afisha/${slug}/index.html`)) continue;
  for (const en of [false, true]) {
    const out = `static${en ? '/en' : ''}/cyprus/afisha/${slug}/og.png`, fx = `src/content/events-en/${f}`;
    if (done.has(out) || (en && (!fs.existsSync(fx) || !fs.existsSync(`standalone/site/en/cyprus/afisha/${slug}/index.html`)))) continue;
    const x = en ? Y(fx) : null, name = en ? x.title : e.display_title ?? e.title, [y1, m1, a] = d1.split('-').map(Number), [y2, m2, b] = d2.split('-').map(Number), M = en ? GE : G, S = en ? S3E : S3;
    const long = d1 !== d2 && (new Date(d2) - new Date(d1)) / 864e5 > 7;
    const when = d1 === d2 ? { days: String(a), month: `${M[m1 - 1]} ${y1}` } : long ? { pre: en ? 'until' : 'до', days: String(b), month: `${M[m2 - 1]} ${y2}` } : m1 === m2 ? { days: `${a}–${b}`, month: `${M[m1 - 1]} ${y1}` } : { days: `${a} ${S[m1 - 1]} – ${b} ${S[m2 - 1]}`, month: String(y2) };
    const cyr = (s) => /[А-Яа-яЁё]/.test(s ?? ''), city = en ? x.city ?? (cyr(e.city) ? CITY[e.city] ?? null : e.city) : e.city, ven = en ? x.venue ?? (cyr(e.venue) ? null : e.venue) : e.venue;
    const place = [city, ven && ven !== city && !name.toLowerCase().includes(String(ven).toLowerCase()) ? ven : null].filter(Boolean).join(', ');
    jobs.push({ out, name, ...when, place, label: (TYPES[e.type] ?? ['Событие', 'Event'])[en ? 1 : 0] });
  }
}
const ep = Y('src/data/epiphany.yaml');
for (const en of [false, true]) jobs.push({ out: `static${en ? '/en' : ''}/cyprus/christmas/kreshchenie/og.png`, name: en ? 'Epiphany in Cyprus' : 'Крещение на Кипре', days: String(+ep.date.slice(8)), month: `${(en ? GE : G)[+ep.date.slice(5, 7) - 1]} ${ep.date.slice(0, 4)}`, place: en ? `Where to see the cross dive: ${ep.items.length} places` : `Где бросают крест в море: ${ep.items.length} мест`, label: en ? 'Feast day' : 'Праздник' });
const html = (j) => `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@500;600;700&family=Fira+Sans+Extra+Condensed:wght@700&display=block"><style>
  html, body { margin: 0; } body { width: 1200px; height: 630px; overflow: hidden; background: #F3F5F4; color: #13263B; font-family: Onest, sans-serif; position: relative; border-top: 10px solid #A24F22; box-sizing: border-box; }
  .brand { position: absolute; left: 80px; top: 44px; display: flex; align-items: center; gap: 14px; font: 700 30px Onest; }
  .date { position: absolute; right: 80px; top: 44px; background: #13263B; color: #fff; border-radius: 22px; padding: 20px 30px 22px; text-align: center; min-width: 170px; box-sizing: border-box; }
  .date b { display: block; font: 700 96px/.9 "Fira Sans Extra Condensed"; } .date.m b { font-size: 70px; } .date.w b { font-size: 52px; } .date i { display: block; font: 600 25px/1 Onest; margin: 0 0 8px; } .date span { display: block; font: 600 25px/1.2 Onest; margin-top: 10px; }
  .box { position: absolute; left: 80px; right: 80px; bottom: 74px; } .box small { font: 600 28px Onest; color: #A24F22; }
  h1 { font: 700 128px/.95 "Fira Sans Extra Condensed", sans-serif; margin: 12px 0 0; letter-spacing: -.01em; text-wrap: balance; } p { font: 500 34px/1.3 Onest; color: #566675; margin: 22px 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style></head><body><div class="brand"><svg width="44" height="44" viewBox="0 0 32 32">${MARK}</svg>City Compas</div>
<div class="date${/[а-яa-z]/i.test(j.days) ? ' w' : /[,–]/.test(j.days) ? ' m' : ''}">${j.pre ? `<i>${j.pre}</i>` : ''}<b>${j.days}</b><span>${esc(j.month)}</span></div><div class="box"><small>${j.label}</small><h1>${esc(j.name)}</h1><p>${esc(j.place)}</p></div></body></html>`;
(async () => {
  const LOG = 'src/data/og-events.json', log = fs.existsSync(LOG) ? JSON.parse(fs.readFileSync(LOG, 'utf8')) : {};
  const key = (j) => [j.label, j.name, j.pre, j.days, j.month, j.place].filter(Boolean).join(' | '), id = (j) => j.out.replace(/^static\/|\/og\.png$/g, '');
  const todo = jobs.filter((j) => ALL || !fs.existsSync(j.out) || log[id(j)] !== key(j)), b = await chromium.launch(); let n = 0;
  await Promise.all([1, 2, 3, 4].map(async () => { const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
    while (todo.length) { const j = todo.shift(); await p.setContent(html(j), { waitUntil: 'networkidle' });
      await p.evaluate(async () => { await document.fonts.ready; const h = document.querySelector('h1'), dt = document.querySelector('.date').getBoundingClientRect(); let s = 128;
        while (s > 60 && (h.offsetHeight > s * 2 || document.querySelector('.box').getBoundingClientRect().top < dt.bottom + 14 || h.scrollWidth > h.clientWidth)) { s -= 4; h.style.fontSize = `${s}px`; } });
      fs.mkdirSync(path.dirname(j.out), { recursive: true }); await p.screenshot({ path: j.out }); execFileSync('convert', [j.out, '-colors', '64', `PNG8:${j.out}`]); log[id(j)] = key(j); n++; } }));
  fs.writeFileSync(LOG, `${JSON.stringify(Object.fromEntries(Object.entries(log).sort(([a], [c]) => (a < c ? -1 : 1))), null, 1)}\n`);
  await b.close(); console.log(`картинок: ${n}`);
})();
