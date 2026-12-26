/**
 * Гид → Досуг и развлечения → Где посмотреть осликов (DEC-W158): /cyprus/guide/donkeys/ и /en/…: карта ферм, часы, цены, что там можно.
 * Данные – src/data/donkeys.yaml. Карта и оформление – общие со страницей про фламинго (build-flamingo.mjs).
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';
import { MAP_CSS, mapScript } from './build-flamingo.mjs';

const SRC = path.resolve('src/data/donkeys.yaml');
const HUB_RU = '/cyprus/guide/', IDX_RU = '/cyprus/guide/donkeys/';
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Мордочка ослика: длинные уши, тёмная чёлка, светлый нос.
export const DONKEY = `<svg viewBox="0 0 44 52" width="38" height="45" aria-hidden="true"><path d="M15 20C8 15 5 7 8 1.5c5.5 2 10 9 11 16.5z" fill="#6E655F"/><path d="M29 20c7-5 10-13 7-18.5-5.5 2-10 9-11 16.5z" fill="#6E655F"/><path d="M14.5 16C11 12.5 9.3 8.5 9.7 5.2c3 2 5.6 6 6.5 10.3z" fill="#D9B8A8"/><path d="M29.5 16c3.5-3.5 5.2-7.5 4.8-10.8-3 2-5.6 6-6.5 10.3z" fill="#D9B8A8"/><path d="M22 13c-7 0-10 4.5-10 10.5 0 5 1.8 8.5 2.5 12.5.8 5 3 9 7.5 9s6.7-4 7.5-9c.7-4 2.5-7.5 2.5-12.5C32 17.5 29 13 22 13z" fill="#857A72"/><path d="M22 33c-5 0-7.6 2.6-7.3 6 .4 4.8 3 8 7.3 8s6.9-3.2 7.3-8c.3-3.4-2.3-6-7.3-6z" fill="#F1E7DD"/><path d="M18.5 11.5c1.5 2.5 1.8 5.5 3.5 8.5 1.7-3 2-6 3.5-8.5-2-1.2-5-1.2-7 0z" fill="#3D3632"/><circle cx="16.6" cy="25.5" r="1.7" fill="#13263B"/><circle cx="27.4" cy="25.5" r="1.7" fill="#13263B"/><path d="M19.3 38.5v1.6M24.7 38.5v1.6" stroke="#6E655F" stroke-width="1.7" stroke-linecap="round"/><path d="M19.5 43c1.5 1.1 3.5 1.1 5 0" stroke="#6E655F" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>`;

export function buildDonkeys({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  if (!fs.existsSync(SRC)) return {};
  const D = yaml.load(fs.readFileSync(SRC, 'utf8')), EN = lang === 'en', t = (ru, en) => (EN ? en : ru), pre = EN ? '/en' : '', HUB = pre + HUB_RU, IDX = pre + IDX_RU, url = `${SITE_URL}${IDX}`;
  const L = (o) => (EN ? o.en : o.ru), { section } = sectionKit(esc);
  const dm = (d) => { const x = new Date(`${d}T12:00:00Z`); return `${x.getUTCDate()} ${(EN ? MON_EN : MON)[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
  const dir = (s) => `https://www.google.com/maps/dir/?api=1&destination=${s.q ? encodeURIComponent(s.q) : s.v.join(',')}`;
  const spots = D.regions.flatMap((r) => D.spots.filter((s) => s.region === r.id)), n = spots.length;
  if (n !== D.spots.length) throw new Error('donkeys.yaml: у места неизвестный region');
  const reg = Object.fromEntries(D.regions.map((r) => [r.id, L(r)]));
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: `${SCH_CSS}${SEC_CSS}${MAP_CSS}
    .now { background: #F3EBE2; } .spot .rg b { color: var(--copper); }
    .spot .acts { align-items: center; margin-bottom: 0; } .btn.sec { background: transparent; color: var(--text); box-shadow: inset 0 0 0 1px var(--line); } .spot .acts .ln { color: var(--patina); font-weight: 600; text-underline-offset: 3px; padding: 9px 4px; }` });
  const s0 = shell(HUB, false);
  const card = (s, i) => { const x = L(s); return `
      <article class="spot" id="${s.id}" data-r="${s.region}">
        <h2><i>${i + 1}</i>${esc(x.name)}</h2>
        <p class="rg"><b>${esc(x.tag)}</b> · ${esc(reg[s.region])}</p>
        <p class="tx">${esc(x.text)}</p>
        <dl><dt>${t('Часы', 'Hours')}</dt><dd>${esc(x.hours)}</dd><dt>${t('Цена', 'Price')}</dt><dd>${esc(x.price)}</dd></dl>
        <ul>${x.tips.map((y) => `<li>${esc(y)}</li>`).join('')}</ul>
        <p class="acts"><a class="btn" href="${esc(dir(s))}" target="_blank" rel="noopener">${t('Маршрут', 'Directions')} ↗</a><a class="btn sec" href="tel:${s.phone.replace(/ /g, '')}">${t('Позвонить', 'Call')}</a>${s.site ? `<a class="ln" href="${esc(s.site)}" target="_blank" rel="noopener">${/instagram/.test(s.site) ? 'Instagram' : t('Сайт', 'Website')} ↗</a>` : ''}</p>
      </article>`; };
  const S = spots.map((s, i) => ({ id: s.id, k: i + 1, r: s.region, n: L(s).name, w: L(s).tag, v: s.v, to: dir(s) }));
  const more = [
    { title: t('Сравнить фермы', 'Compare the farms'), table: { head: [t('Место', 'Place'), t('Осликов', 'Donkeys'), t('Вход, взрослый / ребёнок', 'Entry, adult / child')], rows: spots.map((s) => [`[${L(s).name.split(',')[0]}](#${s.id})`, L(s.count), L(s).fee]) }, after: t('* Цена из отзывов или прошлогодних объявлений, перед поездкой уточните.', '* Price from reviews or last year’s announcements, check before you go.') },
    { title: t('Как вести себя с осликами', 'How to behave around donkeys'), list: EN ? [
      'Feed them only what the farm sells. Bread and sweets are bad for donkeys.', 'Hold the food on an open palm and do not stand behind the animal.', 'Riding is for children. The Donkey Sanctuary suggests a limit of about 50 kg, and only for a large, healthy, adult donkey.', 'In summer come in the morning or towards evening: it is hard for both you and the donkeys to walk in the heat.', 'Look at whether they have shade, water and room to move. If not, skip the ride.'] : [
      'Кормите только тем, что продают на ферме. Хлеб и сладости осликам вредны.', 'Держите угощение на открытой ладони и не стойте сзади.', 'Катание – для детей. The Donkey Sanctuary советует не больше 50 кг, и то для крупного, здорового и взрослого ослика.', 'Летом приезжайте утром или ближе к вечеру: в жару тяжело и вам, и осликам.', 'Посмотрите, есть ли у них тень, вода и место, чтобы ходить. Если нет, от катания лучше отказаться.'] },
    { title: t('Куда уже не попасть', 'What is no longer open'), text: t('Приют для осликов в деревне Вуни закрылся, хотя старые путеводители до сих пор туда отправляют. Если видите его в списке, смотрите на дату статьи.', 'The donkey sanctuary in Vouni village has closed, although old guides still send people there. If you see it on a list, check the date of the article.') },
    { title: t('Немного о кипрских осликах', 'A little about Cyprus donkeys'), list: EN ? [
      'Donkeys have lived on the island for more than 6,000 years.', 'There are two kinds: large dark brown ones with a pale belly, and smaller light grey ones, about one in five.', 'They live for around 30 years and are protected in Cyprus.'] : [
      'Ослики живут на острове больше 6000 лет.', 'Их два вида: крупные тёмно-коричневые со светлым животом и небольшие светло-серые, таких примерно каждый пятый.', 'Живут около 30 лет, на Кипре они под охраной.'] },
  ];
  const h1 = t('Где посмотреть осликов на Кипре', 'Where to see donkeys in Cyprus');
  const desc = t(`${n} мест на Кипре, где можно покормить и погладить осликов: фермы у Ларнаки, Лимассола, Пафоса и Айя-Напы, часы, цены и карта.`, `${n} places in Cyprus where you can feed and pet donkeys: farms near Larnaca, Limassol, Paphos and Ayia Napa, with hours, prices and a map.`);
  const doc = `${head({ title: t('Где посмотреть осликов на Кипре: фермы, часы, цены, карта', 'Where to see donkeys in Cyprus: farms, hours, prices, map'), description: desc, url, image: `${SITE_URL}${IDX_RU}og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: spots.map((s, i) => ({ '@type': 'ListItem', position: i + 1, name: L(s).name, url: `${url}#${s.id}` })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[t('Гид', 'Guide'), `${SITE_URL}${HUB}`], [t('Где посмотреть осликов', 'Where to see donkeys'), url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }] })}
<div class="wrap">
  ${s0.top}
  <main class="sch">
    <p class="crumb"><a href="${HUB}">${t('Гид', 'Guide')}</a> · ${t('Досуг и развлечения', 'Leisure and entertainment')}</p>
    <h1>${h1}</h1>
    <p class="lead">${t('Осликов на Кипре можно покормить с рук, погладить и взять на прогулку. Собрали шесть мест, куда пускают гостей: сколько там осликов, когда открыто и сколько стоит.', 'In Cyprus you can feed donkeys by hand, pet them and take them for a walk. Here are six places that welcome visitors: how many donkeys they have, when they open and what it costs.')}</p>
    <p class="now">${t('<b>С чего начать.</b> Больше всего осликов на ферме Golden Donkeys в Скарину. Из Лимассола ближе Apesia Hills, из Пафоса – Trakkos и Argonaftis.', '<b>Where to start.</b> Golden Donkeys in Skarinou has the most donkeys. From Limassol, Apesia Hills is closer; from Paphos, go to Trakkos or Argonaftis.')}</p>
    <div class="chips fchips" role="group" aria-label="${t('Где', 'Area')}">
      <button class="chip" type="button" data-r="" aria-pressed="true">${t('Все', 'All')} <small>${n}</small></button>${D.regions.map((r) => `
      <button class="chip" type="button" data-r="${r.id}" aria-pressed="false">${esc(L(r))} <small>${spots.filter((s) => s.region === r.id).length}</small></button>`).join('')}
    </div>
    <div class="fmap" id="fmap" aria-label="${t('Карта мест, где посмотреть осликов', 'Map of places to see donkeys')}"></div>
    <template id="fbird">${DONKEY}</template>
    <p class="fsrc">${t('Нажмите на ослика, чтобы узнать о месте. Карта: OpenFreeMap, © участники OpenStreetMap.', 'Tap a donkey to learn about the place. Map: OpenFreeMap, © OpenStreetMap contributors.')}</p>
    <div class="spots">${spots.map(card).join('')}
    </div>
    ${more.map(section).join('')}
    <h2 class="grp">${t('Источники', 'Sources')}</h2>
    <ul class="src">${D.sources.map(([ru, en, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t(ru, en))}</a></li>`).join('')}</ul>
    <p class="meta">${t(`Проверено ${dm(D.checked)} года по сайтам ферм и свежим публикациям. Часы и цены могут измениться, перед дальней поездкой позвоните.`, `Checked on ${dm(D.checked)} against the farms’ own websites and recent articles. Hours and prices can change, so call before a long drive.`)}</p>
  </main>
  ${s0.foot}
</div>
${mapScript(S, D.regions.map((r) => { const c = spots.filter((s) => s.region === r.id).length; return { id: r.id, n: L(r), c: EN ? `${c} places` : `${c} места` }; }), EN)}
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, IDX), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, IDX, 'index.html'), doc);
  console.log(`site${IDX}: ${n} мест`);
  return { donkeys: { n, label: t(`${n} мест на карте`, `${n} places on the map`), href: IDX, art: url, text: t('Где покормить и погладить осликов: фермы, часы и цены', 'Where to feed and pet donkeys: farms, hours and prices') } };
}
