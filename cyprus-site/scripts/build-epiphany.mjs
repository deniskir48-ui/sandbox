/**
 * «Крещение на Кипре, 6 января» (DEC-W146): /cyprus/christmas/kreshchenie/ и /en/cyprus/christmas/kreshchenie/.
 * Данные – src/data/epiphany.yaml. Адрес без года: страница обновляется каждый январь. Время прошлых лет показывается с годом.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit } from './build-articles.mjs';
import { CSS as SCH_CSS } from './build-schools.mjs';
import { SEC_CSS, sectionKit } from './sections.mjs';

export const EPI_PATH = '/cyprus/christmas/kreshchenie/';
const DATA = yaml.load(fs.readFileSync(path.resolve('src/data/epiphany.yaml'), 'utf8'));
export const EPI_UNTIL = DATA.date, EPI_N = DATA.items.length;
const Y = +DATA.date.slice(0, 4);
const AREAS = [['limassol', 'Лимассол', 'Limassol'], ['larnaca', 'Ларнака', 'Larnaca'], ['paphos', 'Пафос', 'Paphos'], ['napa', 'Айя-Напа и Протарас', 'Ayia Napa and Protaras'], ['nicosia', 'Никосия', 'Nicosia'], ['villages', 'Деревни', 'Villages']];

export function buildEpiphany({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru', afisha, hasEv }) {
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), pre = EN ? '/en' : '', url = `${SITE_URL}${pre}${EPI_PATH}`, X = `${pre}/cyprus/christmas/`;
  for (const i of DATA.items) if (!AREAS.some(([v]) => v === i.area) || (i.time && !i.year)) throw new Error(`epiphany.yaml: район или год у «${i.name}»`);
  const { section } = sectionKit(esc);
  const ev = (slug) => { if (!hasEv(slug)) throw new Error(`build-epiphany: нет события ${slug}`); return `${pre}${afisha}${slug}/`; };
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: SCH_CSS + SEC_CSS + `
    .grp { font: 700 1.35rem/1.1 var(--display); margin: 32px 0 0; }
    .area { margin: 30px 0 0; scroll-margin-top: 76px; } .area > h2 { font: 700 1.6rem/1.1 var(--display); margin: 0; padding: 0 0 8px; border-bottom: 2px solid var(--text); }
    .nl { list-style: none; margin: 0; padding: 0; } .nl > li { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr); gap: 4px 18px; padding: 14px 0; border-bottom: 1px solid var(--line); }
    .nl .d { font-weight: 600; font-variant-numeric: tabular-nums; } .nl .d small { display: block; color: var(--muted); font-weight: 500; font-size: .88rem; } .nl .d .ok { color: var(--patina); font-weight: 600; }
    .nl h3 { font-size: 1.15rem; font-weight: 700; line-height: 1.25; margin: 0; } .nl .v { margin: 3px 0 0; color: var(--muted); font-size: .95rem; } .nl .x { margin: 6px 0 0; max-width: 62ch; }
    .nl .m { margin: 8px 0 0; font-weight: 600; } .nl .m a { color: var(--patina); text-underline-offset: 3px; }
    @media (max-width: 640px) { .nl > li { grid-template-columns: minmax(0, 1fr); } .nl .d small { display: inline; margin-left: 8px; } }
    .past { margin: 16px 0 0; padding: 12px 16px; border-radius: 12px; background: var(--card); border: 1px solid var(--line); border-left: 4px solid var(--copper); } .past[hidden] { display: none; }` });
  const s0 = shell(X, false);
  const when = (i) => (i.time ? `${i.about ? t('около ', 'about ') : ''}${i.time}<small${i.year === Y ? ' class="ok"' : ''}>${i.year === Y ? t(`программа ${Y} года`, `${Y} programme`) : t(`было в ${i.year} году`, `in ${i.year}`)}</small>` : `${t('после литургии', 'after the liturgy')}<small>${t('время уточняйте', 'check the time')}</small>`);
  const item = (i) => `
        <li><div class="d">${when(i)}</div><div class="b"><h3>${esc(t(i.name, i.en))}</h3>${i.from ? `<p class="v">${t('Процессия', 'Procession')} ${esc(t(i.from, i.from_en))}</p>` : ''}<p class="x">${esc(t(i.ru, i.enx))}</p><p class="m"><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(i.map)}" target="_blank" rel="noopener">${t('Открыть на карте', 'Open in Google Maps')} ↗</a></p></div></li>`;
  const dm = (d) => { const [y, m, x] = d.split('-').map(Number); return EN ? `${x} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}` : `${x} ${['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'][m - 1]} ${y} года`; };
  const status = { old: t(`<b>Программ на ${Y} год пока нет</b> (проверено ${dm(DATA.checked)}). Год назад города объявили их 3–5 января. Места почти не меняются, время ниже из прошлых лет, год указан рядом. Где времени нет, ориентируйтесь на 10:00–11:00. Перед выездом сверьтесь.`, `<b>The ${Y} programmes are not out yet</b> (checked on ${dm(DATA.checked)}). A year ago the towns published them on 3–5 January. The places hardly change; the times below are from past years, with the year shown. Where there is no time, expect 10:00–11:00. Check before you go.`),
    part: t(`<b>Программы на ${Y} год вышли не у всех.</b> Проверено ${dm(DATA.checked)}. Где стоит прошлый год, сверьтесь перед выездом.`, `<b>Not all ${Y} programmes are out.</b> Checked on ${dm(DATA.checked)}. Where a past year is shown, check before you go.`), ok: '' }[DATA.status];
  const n = DATA.items.length, V = (s, ru, en) => `[${t(ru, en)}](${ev(s)})`;
  const src = (u, ru, en) => `[${t(ru, en)}](${u})`;
  const blocks = EN ? [
    { title: 'What happens', text: 'The liturgy starts early, at about 6:45–7:00, and ends at around half past nine. Then the clergy, a band and the congregation walk to the water. The priest blesses the sea and throws a cross into it, white doves are released, and swimmers race for the cross. Whoever finds it is believed to be blessed for the whole year.\n\nYou do not have to come for the liturgy; you can go straight to the water. Get there early if you want to stand right by the pier.' },
    { title: 'Can you dive for the cross yourself', text: `Every town has its own rules, so ask the municipality in advance. In 2026 the swimmers in Ayia Napa ${src('https://cyprus-mail.com/2026/01/06/epiphany-marked-with-ceremony-and-calls-for-unity-in-across-cyprus', '', 'included a woman and an eight-year-old boy')}: the finder received a golden cross, everyone else a silver one. The water is cold, so bring a towel, dry clothes and something hot to drink.` },
    { title: 'Roads and parking', list: ['Larnaca: in 2025 Athinon Avenue was closed from the evening of 5 January until 16:00 on the 6th, and the streets around St Lazarus from 7:00 to 13:00. The city warned that cars left there would be towed. Leave yours further from the seafront.', 'Paphos: in 2026 parking was offered at Agioi Anargyroi church, the 6th Primary School, the Archaeological Park and behind the Ports Authority. Traffic stops on each street while the procession passes.', 'In rough seas the ceremony may move to a sheltered spot, so check the news in the morning.'] },
    { title: 'Epiphany customs', list: ['The kalikantzaroi, mischievous creatures that roam the island from Christmas to Epiphany, leave on this feast. To see them off, people [threw fried sweets onto the roof](https://cyprus-mail.com/2026/12/07/who-are-mischievous-creatures-of-cyprus-christmas): loukoumades or xerotigana.', 'Loukoumades are small hot doughnuts in syrup. They are given out free at many ceremonies.', 'Grandparents and godparents [give children money](https://en.politis.com.cy/culture/culture-soul-scene/978058/epiphany-traditions-in-paphos-keep-faith-and-folk-culture-alive). It is called pouloustrina.', 'After the service the priest goes from house to house and blesses them.'] },
    { title: 'What about 19 January', text: 'Cyprus celebrates Epiphany on 6 January, while churches on the old calendar, including the Russian one, do so on the 19th. In 2026 the Cypriot Old Calendarists held their own cross dive at Zygi harbour on 19 January. We have not found a 2027 announcement.' },
    { title: 'What else is on on 6 January', list: ['It is a public holiday: banks and public offices are closed.', `It is the last day of the Christmas villages, including ${V('christmas-village-kakopetriya-2026-11-21', '', 'Kakopetria')}, ${V('christmas-village-lefkara-2026-11-21', '', 'Lefkara')} and ${V('christmas-village-lofu-2026-11-21', '', 'Lofou')}.`, `In the evening ${V('zero-people-limassol-2027-01-06', '', 'Zero People')} play in Limassol, in Russian.`], after: `The state ceremony with the president moves from town to town: Larnaca in 2024, Ayia Napa in 2025, Paphos in 2026. The ${Y} town has not been announced.\n\nSources: Check In Cyprus lists for ${src('https://www.checkincyprus.com/article/84461/theophaneia-sten-kupro-oi-21-teletes-agiasmou-ton-udaton/', '', '2026')} and ${src('https://www.checkincyprus.com/article/76954/theophaneia-sten-kupro-oi-16-teletes-agiasmou-ton-udaton/', '', '2025')}, Cyprus Mail.` },
  ] : [
    { title: 'Как всё проходит', text: 'Литургия начинается рано, примерно в 6:45–7:00, и заканчивается около половины десятого. Потом священники, оркестр и прихожане идут к воде. Священник освящает море и бросает крест, в небо выпускают белых голубей, а пловцы ныряют наперегонки. Считается, что того, кто достал крест, ждёт благословение на весь год.\n\nНа литургию идти не обязательно, можно прийти сразу к воде. Если хотите стоять у самого причала, приезжайте заранее.' },
    { title: 'Можно ли нырнуть за крестом самому', text: `В каждом городе свои правила, поэтому заранее спросите в муниципалитете. В 2026 году в Айя-Напе [ныряли в том числе женщина и восьмилетний мальчик](https://cyprus-mail.com/2026/01/06/epiphany-marked-with-ceremony-and-calls-for-unity-in-across-cyprus): нашедший получил золотой крест, остальные серебряные. Вода холодная, возьмите полотенце, сухую одежду и термос.` },
    { title: 'Дороги и парковка', list: ['Ларнака: в 2025 году проспект Атинон перекрыли с вечера 5 января до 16:00 6-го, а улицы вокруг Святого Лазаря – с 7:00 до 13:00. Город предупреждал, что оставленные там машины увезёт эвакуатор. Ставьте машину подальше от набережной.', 'Пафос: в 2026 году парковаться предлагали у храма Айи Анаргири, у 6-й начальной школы, у Археологического парка и за зданиями портового управления. Движение останавливают на каждой улице, пока идёт процессия.', 'При шторме церемонию могут перенести в более спокойное место, поэтому утром проверьте новости.'] },
    { title: 'Обычаи', list: ['Каликандзары, вредные существа, которые бродят по острову от Рождества до Крещения, в этот праздник уходят. Чтобы их проводить, хозяйки [бросали на крышу жареное тесто](https://cyprus-mail.com/2026/12/07/who-are-mischievous-creatures-of-cyprus-christmas): лукумадес или ксеротигана.', 'Лукумадес – маленькие горячие пончики в сиропе. На многих церемониях их раздают бесплатно.', 'Бабушки, дедушки и крёстные [дарят детям деньги](https://en.politis.com.cy/culture/culture-soul-scene/978058/epiphany-traditions-in-paphos-keep-faith-and-folk-culture-alive). Этот подарок называется пулустрина.', 'После службы священник обходит дома и освящает их.'] },
    { title: 'А как же 19 января', text: 'На Кипре Крещение празднуют 6 января, а церкви, которые живут по старому календарю, в том числе русская, – 19-го. В 2026 году кипрские старостильники 19 января бросали крест в гавани Зиги. Объявления на 2027 год мы пока не нашли.' },
    { title: 'Что ещё 6 января', list: ['Это выходной: банки и госучреждения закрыты.', `Последний день работают рождественские деревни, среди них ${V('christmas-village-kakopetriya-2026-11-21', 'Какопетрия', '')}, ${V('christmas-village-lefkara-2026-11-21', 'Лефкара', '')} и ${V('christmas-village-lofu-2026-11-21', 'Лофу', '')}.`, `Вечером в Лимассоле играют ${V('zero-people-limassol-2027-01-06', 'Zero People', '')}.`], after: `Государственная церемония с президентом каждый год в новом городе: в 2024-м была Ларнака, в 2025-м Айя-Напа, в 2026-м Пафос. Город на ${Y} год пока не объявили.\n\nИсточники: списки церемоний Check In Cyprus за [2026](https://www.checkincyprus.com/article/84461/theophaneia-sten-kupro-oi-21-teletes-agiasmou-ton-udaton/) и [2025](https://www.checkincyprus.com/article/76954/theophaneia-sten-kupro-oi-16-teletes-agiasmou-ton-udaton/) годы, Cyprus Mail.` },
  ];
  const h1 = t(`Крещение на Кипре, 6 января ${Y}: где бросают крест в море`, `Epiphany in Cyprus, 6 January ${Y}: where to see the cross dive`);
  const doc = `${head({ title: t(`Крещение на Кипре 6 января ${Y}: где и во сколько бросают крест`, `Epiphany in Cyprus, 6 January ${Y}: cross diving places and times`),
    description: t(`${n} мест, где 6 января освящают воду и ныряют за крестом: Лимассол, Ларнака, Пафос, Айя-Напа, Никосия и деревни. Время, маршруты процессий, парковка, обычаи.`, `${n} places to see the blessing of the waters and the cross dive on 6 January: Limassol, Larnaca, Paphos, Ayia Napa, Nicosia and villages. Times, routes, parking, customs.`),
    url, image: `${SITE_URL}${pre}/cyprus/christmas/og.png`, type: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: h1, numberOfItems: n, itemListElement: DATA.items.map((i, k) => ({ '@type': 'ListItem', position: k + 1, name: t(i.name, i.en) })) },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: t('Рождество на Кипре', 'Christmas in Cyprus'), item: `${SITE_URL}${X}` }, { '@type': 'ListItem', position: 2, name: h1, item: url }] }] })}
<div class="wrap">
  ${s0.top}
  <main class="sch">
    <p class="crumb"><a href="${X}">${t('Рождество на Кипре', 'Christmas in Cyprus')}</a></p>
    <h1>${h1}</h1>
    <p class="past" id="past" hidden>${t('Праздник уже прошёл. Что идёт сейчас, смотрите в ', 'The feast has passed. For what’s on now, see ')}<a href="${pre}${afisha}">${t('афише Кипра', 'What’s on in Cyprus')}</a>.</p>
    <p class="lead">${t('6 января священники бросают крест в море, а пловцы ныряют за ним в холодную воду. Посмотреть можно бесплатно, а во многих местах ещё и угощают горячими пончиками.', 'On 6 January priests throw a cross into the sea and swimmers dive into the cold water to find it. Watching is free, and many places also hand out hot doughnuts.')}</p>
    ${status ? `<p class="past" id="st">${status}</p>` : ''}
    <p class="jump">${AREAS.map(([k, ru, en]) => `<a href="#${k}">${t(ru, en)}</a>`).join(' · ')}</p>
    ${AREAS.map(([k, ru, en]) => `<section class="area" id="${k}"><h2>${t(ru, en)}</h2><ul class="nl">${DATA.items.filter((i) => i.area === k).map(item).join('')}
      </ul></section>`).join('\n    ')}
    ${blocks.map(section).join('\n    ')}
    <p class="meta">${t('Знаете точное время в своём городе? ', 'Know the exact time in your town? ')}<a href="${pre}/about/">${t('Напишите нам', 'Write to us')}</a>.</p>
  </main>
  ${s0.foot}
</div>
<script>(function () { if (new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' }) > '${DATA.date}') { document.getElementById('past').hidden = false; var s = document.getElementById('st'); if (s) s.hidden = true; } })();</script>
</body>
</html>
`;
  const out = path.join(SITE_DIR, EN ? 'en' : '', EPI_PATH);
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), doc);
  return n;
}
