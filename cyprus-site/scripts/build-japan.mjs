/**
 * Гид «Заказ из Японии» (DEC-W94): карточки как у аренды авто — плитки с фильтром по городу и страница каждой компании.
 * Источник — текст владельца src/content/guide/japan-import.md: «## Компания», абзацы, строка ссылок «[…](…) · […](…)».
 * Условия, цены и контакты с сайтов компаний — src/data/japan-terms.yaml (DEC-W134); депозит и срок на плитке берутся оттуда, если есть.
 * Порядок — как в файле (друзья владельца наверху, DEC-W93).
 */
import fs from 'node:fs';
import path from 'node:path';
import { pageKit, render } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import yaml from 'js-yaml';
import { SEC_CSS, sectionKit } from './sections.mjs';
import { createHash } from 'node:crypto';

// «Проверено лично» — компании, которыми автор пользовался сам (слова владельца, 04.12).
const CHECKED = new Set(['freshcar']); // 09.12.2026: Car From Japan (Mizuho Medtrade) убран из «Проверено лично» (владелец)
// Та же компания есть в аренде авто (FreshCar, SunCars) — город и контакты берём оттуда, чтобы не расходились (DEC-W95).
const RENT = path.resolve('src/content/rentals');
const rental = (slug, lang = 'ru') => { const f = path.join(RENT, `${slug}.yaml`); if (!fs.existsSync(f)) return null;
  const r = yaml.load(fs.readFileSync(f, 'utf8')), fe = path.resolve('src/content/rentals-en', `${slug}.yaml`);
  return lang === 'en' && fs.existsSync(fe) ? { ...r, ...yaml.load(fs.readFileSync(fe, 'utf8')) } : r; };

const SRC = path.resolve('src/content/guide/japan-import.md');
const TERMS = yaml.load(fs.readFileSync(path.resolve('src/data/japan-terms.yaml'), 'utf8'));
const LABELS = { fee: ['Комиссия', 'Fee'], deposit: ['Депозит', 'Deposit'], refund: ['Возврат денег', 'Refund'], pay: ['Как платить', 'Payment'], term: ['Срок', 'Delivery time'], warranty: ['Гарантия', 'Warranty'], insurance: ['Страховка в пути', 'Transit insurance'], incl: ['Что входит в цену', 'What the price includes'] };
// Дата последней правки текста владельца (16.12): из git, иначе дата файла. Это дата обновления текста, не «проверено».
// Хранится в src/data/text-dates.json (хеш текста и дата): сервер выкладки пересобирает сайт с короткой историей git, поэтому из git дату не берём.
const UPDATED = (() => {
  const F = path.resolve('src/data/text-dates.json'), all = fs.existsSync(F) ? JSON.parse(fs.readFileSync(F, 'utf8')) : {};
  const h = createHash('sha1').update(fs.readFileSync(SRC)).digest('hex').slice(0, 16), k = 'guide/japan-import.md', o = all[k];
  if (o && o.h === h) return o.d;
  const d = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' });
  all[k] = { h, d }; fs.writeFileSync(F, JSON.stringify(all, null, 2) + '\n'); return d;
})();
const MON_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const updRu = () => { const [y, m, d] = UPDATED.split('-').map(Number); return `${d} ${MON_RU[m - 1]} ${y} года`; };
const updEn = () => { const [y, m, d] = UPDATED.split('-').map(Number); return `${d} ${MON_EN[m - 1]} ${y}`; };
// Английская версия (WEB-130, шаг 3): japan-import.en.md — тот же текст по-английски, те же «## Компания» в том же порядке.
// Город, тип компании, депозит и срок считаются по русскому тексту, из английского берутся только тексты.
const SRC_EN = path.resolve('src/content/guide/japan-import.en.md');
const IDX_RU = '/cyprus/guide/japan-import/', HUB_RU = '/cyprus/guide/';
const CITY_EN = { limassol: 'Limassol', larnaca: 'Larnaca', nicosia: 'Nicosia', paphos: 'Paphos' };
const CITIES = [['limassol', 'Лимассол', /Лимас+ол/], ['larnaca', 'Ларнака', /Ларнак/], ['nicosia', 'Никосия', /Никоси|Строволос|Айос-Дометиос|Паллуриотисса/], ['paphos', 'Пафос', /Пафос/]];
// Подписи схемы на плитке и в фильтре.
const SCHEME_RU = { importer: 'Импортёр на Кипре', exporter: 'Экспортёр из Японии', broker: 'Посредник' };
const SCHEME_EN = { importer: 'Importer in Cyprus', exporter: 'Exporter from Japan', broker: 'Intermediary' };
const slug = (n) => n.replace(/\(.*?\)/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
const wordsRu = (n) => `${n} ${plural(n, 'компания', 'компании', 'компаний')}`;
const CITIES_RU = CITIES;

function parseJapan(file) {
  const md = fs.readFileSync(file, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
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
    return { name, slug: slug(name), text, links: links.flatMap((l) => [...l.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map((m) => [m[1], m[2]])), cities, place: cities.length && sent[0].length < 60 ? sent[0].replace(/\.$/, '') : '', what, sent };
  });
  return { intro, items };
}

export function loadJapan(lang = 'ru') {
  const { intro, items } = parseJapan(SRC);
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
  for (const i of items) { const r = rental(i.slug, lang); if (r) { i.rent = r; if (!i.cities.length) i.cities = (r.city_codes ?? []).filter((c) => CITIES.some(([x]) => x === c)); } }
  const used = new Set();
  for (const i of items) { if (used.has(i.slug)) i.slug = i.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); used.add(i.slug); i.checked = CHECKED.has(i.slug); }
  for (const k of Object.keys(TERMS.items)) if (!items.some((i) => i.slug === k)) throw new Error(`japan-terms.yaml: нет компании ${k}`);
  const fromTerms = (i) => { const x = TERMS.items[i.slug]; i.x = x; for (const k of ['deposit', 'term']) if (x?.tile?.[k]) i[k] = x.tile[k][lang]; };
  if (lang !== 'en') { items.forEach(fromTerms); return { intro, items }; }
  // Английский: тексты из japan-import.en.md по порядку; заголовки должны совпадать с русскими.
  const en = parseJapan(SRC_EN);
  if (en.items.length !== items.length || en.items.some((e, k) => e.name !== items[k].name)) throw new Error('japan-import.en.md: компании не совпадают с русским файлом');
  items.forEach((i, k) => { const e = en.items[k];
    i.text = e.text; i.links = e.links; i.name = i.name.replace('(бывший ', '(formerly ');
    i.place = i.place ? e.sent[0].replace(/\.$/, '') : '';
    i.what = (i.place ? e.sent[1] : e.sent[0]) ?? e.sent[0];
    if (i.deposit) i.deposit = ((e.text.join(' ').match(/deposit[^.]*?\*\*([^*]+)\*\*/i) ?? [])[1] ?? i.deposit).replace(/ from .*$/, '');
    i.term = i.term.replace('мес.', 'months').replace('нед.', 'weeks').replace('дней', 'days'); });
  items.forEach(fromTerms);
  return { intro: en.intro, items };
}

export function buildJapan({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru);
  const IDX = `${EN ? '/en' : ''}${IDX_RU}`, HUB = `${EN ? '/en' : ''}${HUB_RU}`;
  const CITIES = EN ? CITIES_RU.map(([c, , rx]) => [c, CITY_EN[c], rx]) : CITIES_RU, SCHEME = EN ? SCHEME_EN : SCHEME_RU;
  const words = (n) => (EN ? `${n} ${n === 1 ? 'company' : 'companies'}` : wordsRu(n));
  const { intro, items } = loadJapan(lang);
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: `${SCH_CSS}${SEC_CSS}
    .grp, .art .body h2 { font: 700 1.35rem/1.1 var(--display); margin: 28px 0 0; } .art .body h2 { margin-bottom: 12px; } .lead a { color: var(--patina); text-underline-offset: 3px; } .sec[id] { scroll-margin-top: 80px; } .ptab.cond td:first-child { width: 34%; color: var(--muted); } .ptab.cond .pr { font-weight: 400; }
    @media (max-width: 640px) { .ptab { font-size: .92rem; } .ptab th, .ptab td { padding-right: 8px; } }
    .slist .what { font-size: .95rem; } .sch-f { margin-top: 8px; } .types { color: var(--muted); font-size: .92rem; margin: 10px 0 0; } .types b { color: var(--text); font-weight: 600; } .links { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 18px 0; font-weight: 600; }
    .links a { color: var(--patina); text-underline-offset: 3px; } .more-co { margin-top: 30px; } .more-co h2 { font: 700 1.4rem/1.1 var(--display); margin: 0 0 6px; }
    .body .cfacts { list-style: none; padding: 0; margin: 0 0 16px; display: grid; gap: 8px; border: 0; } .body .cfacts li { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 10px; }
    .body .cfacts span { overflow-wrap: anywhere; min-width: 0; } .body .cfacts b { color: var(--muted); font-weight: 500; font-size: .92rem; } .note { padding: 12px 14px; background: #F6E9E0; border-radius: 6px; }` });
  const idxUrl = `${SITE_URL}${IDX}`, lg = EN ? 'en' : 'ru';
  const kit = sectionKit(esc), section = (x) => kit.section(x).replace(/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0').replace(/(>от) (?=€)/g, '$1\u00a0');
  const checkedOn = (() => { const [y, m, d] = TERMS.checked.split('-').map(Number); return EN ? `${d} ${MON_EN[m - 1]} ${y}` : `${d} ${MON_RU[m - 1]} ${y} года`; })();
  // Блоки карточки по данным с сайта компании.
  const conditions = (i) => { const x = i.x; if (!x) return ''; const T = x.terms || {};
    return [Object.keys(T).length && section({ title: t('Условия', 'Terms'), table: { rows: Object.keys(LABELS).filter((k) => T[k]).map((k) => [LABELS[k][EN ? 1 : 0], T[k][lg]]) } }).replace('class="ptab"', 'class="ptab cond"'),
      x.prices && section({ title: x.prices[lg].title, table: x.prices[lg], after: x.prices[lg].note }), x.notes && section({ title: t('Полезно знать', 'Good to know'), list: x.notes[lg] })].filter(Boolean).join('\n'); };
  // Сравнение компаний на странице раздела.
  const A = (sl) => { const i = items.find((q) => q.slug === sl); if (!i) throw new Error(`japan: нет компании ${sl}`); return `[${i.name.replace(/ \(.*\)$/, '')}](${IDX}${sl}/)`; };
  const names = (xs) => xs.map(A).join(', ');
  const compare = [
    ['cost', { title: t('Из чего складывается цена', 'What the price is made of'), text: t('Настоящий расчёт с сайта ADN Group Stock: Toyota RAV4 за 3 млн иен в Японии. Сама машина – это примерно 60% того, что вы заплатите.', 'A real quote from the ADN Group Stock website: a Toyota RAV4 at ¥3 million in Japan. The car itself is about 60% of what you pay.'),
      table: { head: EN ? ['Line', 'Amount'] : ['Строка', 'Сумма'], rows: EN ? [['Car in Japan', '€17,077'], ['Costs in Japan (FOB)', '€683'], ['Shipping to Cyprus with insurance', '€3,497'], ['Duty: built in Japan', '€0'], ['VAT 19%', '€4,039'], ['Release from the port', '€584'], ['Registration', '€558'], ['Company fee', '€1,320'], ['Total with plates', '€27,758']]
        : [['Машина в Японии', '€17 077'], ['Расходы в Японии (FOB)', '€683'], ['Доставка на Кипр со страховкой', '€3 497'], ['Пошлина: собрана в Японии', '€0'], ['НДС 19%', '€4 039'], ['Выпуск из порта', '€584'], ['Регистрация', '€558'], ['Комиссия компании', '€1 320'], ['Итого с номерами', '€27 758']] },
      after: t(`Курс на 30 октября 2026 года. Если машина собрана не в Японии, добавится пошлина 10%. Свой расчёт можно прикинуть на калькуляторах ${names(['suncars', 'daxiauto', 'autocy'])}.`, `Exchange rate of 30 October 2026. If the car was built outside Japan, add 10% duty. For your own estimate, try the calculators of ${names(['suncars', 'daxiauto', 'autocy'])}.`) }],
    ['fee', { title: t('Сколько берут компании', 'What companies charge'), table: { rows: EN ? [
      [A('algys-autos-cyprus'), '€500 + VAT'], [A('skipdealer'), '€699 or €2,499'], [A('prestyn-motors'), '€700 + VAT, or 10% of the price with a warranty'], [A('suncars'), '€800'], [A('adn-group-stock'), '€1,320 in the example'], [A('autocy'), '€2,000 or €2,300 + VAT']] : [
      [A('algys-autos-cyprus'), '€500 + НДС'], [A('skipdealer'), '€699 или €2 499'], [A('prestyn-motors'), '€700 + НДС или 10% от цены с гарантией'], [A('suncars'), '€800'], [A('adn-group-stock'), '€1 320 в примере'], [A('autocy'), '€2 000 или €2 300 + НДС']] },
      after: t('Остальные комиссию отдельно не указывают. Спросите, входит ли она в общую цену.', 'The others do not state a separate fee. Ask whether it is part of the total price.') }],
    ['deposit', { title: t('Депозит и когда его вернут', 'Deposits and refunds'), table: { rows: EN ? [
      [A('freshcar'), '10%'], [A('a-cars'), '10%, 100% back until the lot is won'], [A('aj-auto-group'), '10%, back until the car is bought'], [A('driveclick'), '15%, 100% back until the lot is won'], [A('christis-motors'), '20%, back if no car is bought within 30 days'], [A('carsjapan-cyprus'), '10%, back on request if no car is found'], [A('arg-premium-cars'), '€1,000'],
      [A('cyprus-autoservice'), '10%, min. €2,000; not refunded if you change your mind'], [A('japan-motors-cyprus'), '20%, kept for the next auction'], [A('isellcars'), 'no separate deposit']] : [
      [A('freshcar'), '10%'], [A('a-cars'), '10%, вернут 100% до выигрыша лота'], [A('aj-auto-group'), '10%, вернут, пока машина не куплена'], [A('driveclick'), '15%, вернут 100% до выигрыша лота'], [A('christis-motors'), '20%, вернут, если не купили за 30 дней'], [A('carsjapan-cyprus'), '10%, вернут по запросу, если машину не нашли'], [A('arg-premium-cars'), '€1 000'],
      [A('cyprus-autoservice'), '10%, минимум €2 000; если передумали, не вернут'], [A('japan-motors-cyprus'), '20%, остаётся для следующих торгов'], [A('isellcars'), 'отдельного депозита нет']] } }],
    ['warranty', { title: t('Гарантия и сроки', 'Warranty and timing'), list: EN ? [
      `4 years on the engine and gearbox: ${A('arg-premium-cars')}. 1 to 5 years depending on the car: ${A('aj-auto-group')}.`, `2 years: ${names(['autocy', 'grand-car-sale', 'cyprus-autoservice', 'automotive-remarketing-services', 'mattheos-ioannou-motors'])}. Check what is covered: some cover the engine only.`,
      `No warranty: ${A('mintcarz')} and the Standard plan of ${A('prestyn-motors')}.`, 'Companies quote anything from 1–2 to 6 months. Those that explain the timing count 1–1.5 months waiting for a ship and 2–2.5 months at sea. Allow about four months.',
      'Check the date of first registration: a used car must be no older than five years when it arrives in Cyprus. If it is close to the limit, a delay at sea can ruin the deal.'] : [
      `4 года на двигатель и коробку: ${A('arg-premium-cars')}. От 1 до 5 лет, смотря какая машина: ${A('aj-auto-group')}.`, `2 года: ${names(['autocy', 'grand-car-sale', 'cyprus-autoservice', 'automotive-remarketing-services', 'mattheos-ioannou-motors'])}. Спросите, что она покрывает: иногда только двигатель.`,
      `Без гарантии: ${A('mintcarz')} и тариф Standard у ${A('prestyn-motors')}.`, 'Сроки называют от 1–2 до 6 месяцев. Те, кто расписывает их подробно, считают 1–1,5 месяца на ожидание судна и 2–2,5 месяца в море. Закладывайте около четырёх.',
      'Проверьте дату первой регистрации: подержанной машине на въезде должно быть не больше пяти лет. Если она на грани, задержка судна сорвёт сделку.'] }],
    ['choose', { title: t('Как выбрать', 'How to choose'), list: EN ? [
      `A price fixed in the contract: ${names(['christis-motors', 'grand-car-sale', 'isellcars'])}.`, `Instalments: ${A('grand-car-sale')} from 30% down for up to 24 months, ${A('arg-premium-cars')} 50/50 over a year on selected cars.`,
      `A new car: ${A('mattheos-ioannou-motors')}.`, `Everything yourself, to save on the fee: exporters ${names(['sbt-japan', 'be-forward', 'provide-cars', 'noak'])}. You will need a customs agent and an approved importer in Cyprus.`,
      'New hybrids: from 1 December 2026 to 18 June 2027 the EU [limits their import](https://www.ebnerstolz.de/en/what-we-offer/services/tax-advice/customs-law/eu-import-quotas-hybrid-passenger-cars-116865.html). Japan has a quota of 170,889 cars. It covers new cars, not used ones.'] : [
      `Цена закреплена в договоре: ${names(['christis-motors', 'grand-car-sale', 'isellcars'])}.`, `Рассрочка: ${A('grand-car-sale')} от 30% сразу и до 24 месяцев, ${A('arg-premium-cars')} 50/50 на год для части машин.`,
      `Новая машина: ${A('mattheos-ioannou-motors')}.`, `Всё сами, чтобы сэкономить на комиссии: экспортёры ${names(['sbt-japan', 'be-forward', 'provide-cars', 'noak'])}. Понадобятся таможенный представитель и одобренный импортёр на Кипре.`,
      'Новые гибриды: с 1 декабря 2026 до 18 июня 2027 года ЕС [ограничил их ввоз](https://www.ebnerstolz.de/en/what-we-offer/services/tax-advice/customs-law/eu-import-quotas-hybrid-passenger-cars-116865.html). На Японию дали квоту в 170 889 машин. Она касается новых машин, а не подержанных.'] }],
  ];
  const compareHtml = compare.map(([id, x]) => section(x).replace('<section class="sec">', `<section class="sec" id="${id}">`)).join('') + `<p class="meta">${EN ? `Terms and prices are from company websites, checked on ${checkedOn}.` : `Условия и цены – с сайтов компаний, проверено ${checkedOn}.`}</p>`;
  const jump = `<p class="jump">${compare.map(([id, x]) => `<a href="#${id}">${esc(x.title)}</a>`).join(' · ')}</p>`;
  const counts = Object.fromEntries(CITIES.map(([c]) => [c, items.filter((i) => i.cities.includes(c)).length]));
  const tile = (i) => `
      <li data-city="${i.cities.join(' ')}" data-scheme="${i.scheme}"><a href="${IDX}${i.slug}/">
        <span class="top"><b>${esc(i.name)}</b>${i.checked ? `<span class="tag" title="${t('Автор City Compas пользовался этой компанией сам', 'The City Compas author has used this company himself')}">${t('Проверено лично', 'Personally checked')}</span>` : ''}</span>
        <span class="pills"><span class="pill" title="${t('Тип компании', 'Company type')}">${SCHEME[i.scheme]}</span>${i.deposit || i.term ? `<span class="lng">${esc([i.deposit && `${t('Депозит', 'Deposit')} ${i.deposit}`, i.term && `${t('срок', 'delivery')} ${i.term}`].filter(Boolean).join(' · '))}</span>` : ''}</span>
        ${i.place || i.cities.length ? `<span class="where">${esc(i.place || CITIES.filter(([c]) => i.cities.includes(c)).map(([, t]) => t).join(', '))}</span>` : ''}
        <span class="what">${esc(i.what)}</span>
      </a></li>`;
  const crumbsLd = (list) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: list.map(([n, u], k) => ({ '@type': 'ListItem', position: k + 1, name: n, item: u })) });
  const s = shell(HUB, false);
  const index = `${head({ title: EN ? `Importing a car from Japan to Cyprus: ${words(items.length)} and their terms` : `Заказ машины из Японии на Кипр: ${words(items.length)} и их условия`,
    description: EN ? `${words(items.length)} that bring cars from Japan to Cyprus: how they work, deposit, delivery time, warranty and what the price includes. With links to the companies’ terms.` : `${words(items.length)}, которые привозят машины из Японии на Кипр: схема работы, депозит, сроки, гарантия и что входит в цену. Со ссылками на условия компаний.`,
    url: idxUrl, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: t('Заказ машины из Японии на Кипр', 'Importing a car from Japan to Cyprus'), numberOfItems: items.length, itemListElement: items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: i.name, url: `${idxUrl}${i.slug}/` })) }, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Заказ из Японии', 'Import from Japan'), idxUrl]])] })}
<div class="wrap">
  ${s.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Автомобили', 'Cars')}</p>
    <h1>${t('Заказ машины из Японии', 'Importing a car from Japan')}</h1>
    <p class="lead">${esc(intro)} ${EN ? '<a href="/en/cyprus/articles/car-from-japan/">How ordering works, step by step</a>' : '<a href="/cyprus/articles/car-from-japan/">Как проходит заказ по шагам</a>'}.</p>
    ${jump}
    <div class="chips" role="group" aria-label="${t('Город', 'City')}">
      <button class="chip" type="button" data-city="" aria-pressed="true">${t('Все', 'All')} <small>${items.length}</small></button>${CITIES.filter(([c]) => counts[c]).map(([c, t]) => `
      <button class="chip" type="button" data-city="${c}" aria-pressed="false">${esc(t)} <small>${counts[c]}</small></button>`).join('')}
    </div>
    <div class="chips sch-f" role="group" aria-label="${t('Тип компании', 'Company type')}">
      <button class="chip" type="button" data-scheme="" aria-pressed="true">${t('Любой тип', 'Any type')}</button>${['importer', 'exporter', 'broker'].map((k) => `
      <button class="chip" type="button" data-scheme="${k}" aria-pressed="false">${SCHEME[k]} <small>${items.filter((i) => i.scheme === k).length}</small></button>`).join('')}
    </div>
    <p class="types">${EN ? '<b>Importer in Cyprus</b> finds the car and hands it over with Cypriot plates. <b>Exporter from Japan</b> sells the car with delivery to the port; you arrange customs and registration through an approved importer in Cyprus. <b>Intermediary</b> helps you buy at a Japanese auction, the rest by agreement.' : '<b>Импортёр на Кипре</b> подбирает машину и выдаёт её с кипрскими номерами. <b>Экспортёр из Японии</b> продаёт машину с доставкой до порта, таможню и регистрацию вы организуете через одобренного импортёра на Кипре. <b>Посредник</b> помогает купить на японском аукционе, остальное по договорённости.'}</p>
    <p class="found"><span id="found" aria-live="polite">${words(items.length)}</span></p>
    <ul class="slist" id="jl">${items.map(tile).join('')}
    </ul>
    ${compareHtml}
  </main>
  ${s.foot}
</div>
<script>(function () {
  var q = new URLSearchParams(location.search), chips = document.querySelectorAll('.chip[data-city]'), sch = document.querySelectorAll('.chip[data-scheme]'), items = document.querySelectorAll('#jl li'), found = document.getElementById('found'), city = q.get('city') || '', scheme = q.get('scheme') || '';
  ${EN ? "function w(n) { return n + (n === 1 ? ' company' : ' companies'); }" : "function w(n) { var a = n % 10, b = n % 100; return n + ' ' + (a === 1 && b !== 11 ? 'компания' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'компании' : 'компаний'); }"}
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
  const telL = (p) => esc(p).replace(/^[+\d][\d ]+\d/, (n) => `<a href="tel:${n.replace(/ /g, '')}">${n}</a>`);
  const own = (i) => { const c = i.x?.contact?.[lg]; if (!c) return '';
    const rows = [[t('Телефон', 'Phone'), [c.phone, c.phone2].filter(Boolean).map(telL).join('<br>')], ['Telegram', c.tg && `<a href="https://t.me/${c.tg}" target="_blank" rel="noopener">@${c.tg}</a>`], ['Email', c.email && `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`], [t('Адрес', 'Address'), c.address && esc(c.address)], [t('Часы', 'Hours'), c.hours && esc(c.hours)], [t('Русский язык', 'Russian'), i.x.ru_spoken && t('есть русская версия сайта', 'the website has a Russian version')]].filter(([, v]) => v);
    return rows.length ? `\n      <h2>${t('Контакты', 'Contacts')}</h2>\n      <ul class="cfacts">${rows.map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>` : ''; };
  const contacts = (i) => { const r = i.rent; if (!r) return own(i);
    const rows = [[t('Город', 'City'), r.cities && esc(r.cities)], [t('Офис', 'Office'), r.office && esc(r.office)], [t('Телефон', 'Phone'), r.phone && esc(r.phone).replace(/\+\d{2,3}(?: ?\d)+/g, (n) => `<a href="tel:${n.replace(/\s/g, '')}">${n}</a>`)],
      [t('Мессенджеры', 'Messengers'), r.messengers && msg(r.messengers)], ['Email', r.email && esc(r.email)], [t('Сайт', 'Website'), /^https?:/.test(r.website || '') && `<a href="${esc(r.website)}" target="_blank" rel="noopener">${esc(r.website)}</a>`]].filter(([, v]) => v);
    return `\n      <h2>${t('Где и как связаться', 'Where and how to contact')}</h2>\n      <ul class="cfacts">${rows.map(([k, v]) => `<li><b>${k}</b><span>${v}</span></li>`).join('')}</ul>`; };
  for (const i of items) {
    const url = `${idxUrl}${i.slug}/`, sp = shell(HUB, false), c0 = CITIES.find(([c]) => i.cities.includes(c));
    const near = c0 ? items.filter((x) => x !== i && x.cities.includes(c0[0])).slice(0, 10) : [];
    const page = `${head({ title: EN ? `${i.name}: importing a car from Japan to Cyprus` : `${i.name}: заказ машины из Японии на Кипр`, description: i.x?.summary ? kit.metaDesc(i.name, i.x.summary[lg]) : i.text.join(' ').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').slice(0, 160), url, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website',
      ld: [{ '@context': 'https://schema.org', '@type': 'AutoDealer', name: i.name, url: i.links[0]?.[1] ?? url }, crumbsLd([[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Заказ из Японии', 'Import from Japan'), idxUrl], [i.name, url]])] })}
<div class="wrap">
  ${sp.top}
  <main class="art">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · <a href="${IDX}">${t('Заказ из Японии', 'Import from Japan')}</a>${c0 ? ` · <a href="${IDX}?city=${c0[0]}">${esc(c0[1])}</a>` : ''}</p>
    <h1>${esc(i.name)}</h1>
    ${i.place ? `<p class="meta">${esc(i.place)}</p>` : ''}
    ${i.x?.summary ? `<p class="lead">${esc(i.x.summary[lg])}</p>` : ''}
    ${conditions(i)}
    <div class="body">
${i.checked ? `<p class="note">${t('<b>Проверено лично.</b> Автор City Compas пользовался этой компанией сам.', '<b>Personally checked.</b> The City Compas author has used this company himself.')}</p>` : ''}
${i.x?.terms || i.x?.prices ? `<h2>${t('О компании', 'About the company')}</h2>` : ''}${render(i.text.join('\n\n'))}${contacts(i)}
      <p class="links">${i.links.filter(([, h]) => !(i.rent && contacts(i).includes(h.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')))).map(([t, h]) => `<a href="${esc(h)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`).join('')}</p>
      <p class="meta">${EN ? `${i.x ? `Terms and prices are from the company’s website, checked on ${checkedOn}.` : `Text updated on ${updEn()}.`} Confirm the terms with the company before ordering.` : `${i.x ? `Условия и цены – с сайта компании, проверено ${checkedOn}.` : `Текст обновлён ${updRu()}.`} Перед заказом уточняйте условия у компании.`}</p>
    </div>
    ${near.length ? `<section class="more-co"><h2>${EN ? `More in ${CITY_EN[c0[0]]}` : `Ещё в ${c0[0] === 'limassol' ? 'Лимассоле' : c0[0] === 'larnaca' ? 'Ларнаке' : c0[0] === 'nicosia' ? 'Никосии' : 'Пафосе'}`}</h2><ul class="slist">${near.map(tile).join('')}</ul></section>` : ''}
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
  return { 'japan-import': { n: items.length, label: words(items.length), href: IDX, art: `${SITE_URL}${IDX}`, text: EN ? `${words(items.length)}: how they work, deposit, delivery time and what the price includes` : `${words(items.length)}: схема работы, депозит, сроки и что входит в цену`, filters: t('Фильтр по городу', 'Filter by city') } };
}
