/**
 * Полезные блоки под списком на страницах «Рождество на Кипре» и «Знакомства» (DEC-W139): какую деревню выбрать, часы в праздники,
 * когда работают городские рынки и парки, что знать перед дорогой. Часы – из программ деревень и афиш, сверено 23.12.2026.
 */
import { SEC_CSS, sectionKit } from './sections.mjs';

const css = `<style>${SEC_CSS}
    .xtra .grp { font: 700 1.5rem/1.15 var(--display); margin: 34px 0 0; } .xtra .ptab td + td { font-variant-numeric: tabular-nums; } .xtra p, .xtra li { max-width: 70ch; } .xtra a { color: var(--text); }
    .xjump { margin: 10px 0 0; } .xjump a { color: var(--text); font-weight: 600; text-underline-offset: 3px; }
    @media (max-width: 640px) { .xtra .ptab { font-size: .92rem; } .xtra .ptab th, .xtra .ptab td { padding-right: 8px; } }</style>`;
const wrap = (id, esc, blocks) => { const { section } = sectionKit(esc); return `${css}<div class="xtra" id="${id}">${blocks.map(section).join('\n    ')}</div>`; };
const V = (EN, k, ru, en) => `[${EN ? en : ru}](${EN ? '/en' : ''}/cyprus/afisha/christmas-village-${k}-2026-11-21/)`;

export const XMAS_JUMP = (EN) => `<p class="xjump"><a href="#derevni">${EN ? 'Which village to choose, and holiday hours' : 'Какую деревню выбрать и часы в праздники'}</a></p>`;

export function xmasExtra(EN, esc) {
  const a = (slug, ru, en) => `[${EN ? en : ru}](${EN ? '/en' : ''}/cyprus/afisha/${slug}/)`;
  const v = (k, ru, en) => V(EN, k, ru, en);
  const hours = [
    [v('agros', 'Агрос', 'Agros'), '16:00–20:00', '11:00–18:00', '16:00–20:00'],
    [v('deriniya', 'Дериния', 'Deryneia'), '18:30–22:30', '14:30–18:30', '18:30–22:30'],
    [v('kakopetriya', 'Какопетрия', 'Kakopetria'), '11:00–19:00', '11:00–19:00', '11:00–19:00'],
    [v('kalopanayotis', 'Калопа\u00adнайотис', 'Kalopa\u00adnayiotis'), '15:00–22:00', '12:00–20:00', '15:00–22:00'],
    [v('kiperunda', 'Киперунда', 'Kyperounta'), '15:00–19:00', '10:30–18:00', '12:00–19:00'],
    [v('lefkara', 'Лефкара', 'Lefkara'), '16:00–20:00', '11:00–20:00', '11:00–20:00'],
    [v('lofu', 'Лофу', 'Lofou'), '16:00–21:00', '10:30–17:00', '11:00–20:00'],
    [v('statos-ayos-fotios', 'Статос', 'Statos'), '15:00–20:00', '11:00–20:00', '15:00–20:00'],
    [v('fikardu', 'Фикарду', 'Fikardou'), EN ? 'from 15:00' : 'с 15:00', '11:00–19:00', EN ? 'from 15:00' : 'с 15:00']];
  return wrap('derevni', esc, EN ? [
    { title: 'Which Christmas village to choose', list: [
      `With little ones: ${v('statos-ayos-fotios', '', 'Statos')}. A mini train, artificial snow and Santa every day.`,
      `Late in the evening: ${v('deriniya', '', 'Deryneia')}, usually open until 22:30, with most concerts at 19:00.`,
      `Close to Limassol: ${v('lofu', '', 'Lofou')}, 26 km away. Everything is free except the train, €3.`,
      `Lots of stalls: ${v('kakopetriya', '', 'Kakopetria')} has more than 20. It takes about 50 minutes from Nicosia and an hour from Limassol.`,
      `Quiet and car-free: ${v('fikardu', '', 'Fikardou')}, a small medieval village.`,
      `With something to see: ${v('kalopanayotis', '', 'Kalopanayiotis')} has thermal springs and a UNESCO-listed monastery, ${v('lefkara', '', 'Lefkara')} has lace and silver.`,
      `Magicians and a gift from Santa: ${v('agros', '', 'Agros')} on 26 December, with carols and presents from 15:00.`] },
    { title: 'Village hours on the holidays', table: { head: ['Village', '25 Dec', '31 Dec', '1 Jan'], rows: hours }, after: 'The villages run until 6 January. On 25 December there is no Santa in the programmes of Kakopetria and Lofou, but he is in Statos and Deryneia.' },
    { title: 'Parks and markets in town', table: { head: ['Where', 'Days'], rows: [
      [a('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', '', 'Funfair and ice rink, Nicosia'), 'daily until 10 January'],
      [a('limassol-christmas-land-2026-11-20', '', 'Christmas Land, Limassol'), 'daily until 17 January'],
      [a('mall-of-cyprus-prazdnichnyy-market-2026-11-21', '', 'Market at Mall of Cyprus, Nicosia'), '24, 27–31 December'],
      [a('larnaca-christmas-market-2026-12-28', '', 'Christmas market, Larnaca'), '26–30 December, 2–3 January'],
      [a('paphos-christmas-avenue-2026-12-28', '', 'Market in the old town, Paphos'), '24, 27–30 December, 2–3 January'],
      [a('snezhki-v-wonderland-city-2026-12-28', '', 'Snowball fights at Wonderland City, Nisou'), '24, 26–30 December, 2–3 January'],
      [a('rozhdestvenskaya-derevnya-v-prastio-kellakiu-2026-12-26', '', 'Christmas village in Prastio Kellakiou'), '26–27 December, 2–3 January']] },
      after: 'On 25 December and 1 January only the Nicosia funfair has confirmed its hours: 16:00–23:00. The organiser of Christmas Land has not published separate holiday hours.' },
    { title: 'Before you go', list: [
      'It is 5–10 degrees colder in the mountains than in town. Take a jacket, especially for the evening.',
      'Come early and check the day’s programme on the village page: we list it hour by hour until 6 January.',
      'In Kalopanayiotis leave the car at the Zaroupas car park. A free shuttle runs to the village from there.'], after: 'Hours checked on 23 December 2026.' },
  ] : [
    { title: 'Какую деревню выбрать', list: [
      `С малышами: ${v('statos-ayos-fotios', 'Статос', '')}. Каждый день мини-поезд, искусственный снег и Санта.`,
      `Поздно вечером: ${v('deriniya', 'Дериния', '')}. Обычно открыта до 22:30, концерты чаще всего в 19:00.`,
      `Близко к Лимассолу: ${v('lofu', 'Лофу', '')}, 26 км. Всё бесплатно, кроме поезда за €3.`,
      `Где много лавок: ${v('kakopetriya', 'Какопетрия', '')}, их больше 20. Ехать около 50 минут из Никосии и час из Лимассола.`,
      `Спокойно и без машин: ${v('fikardu', 'Фикарду', '')}, маленькая средневековая деревня.`,
      `Чтобы ещё и посмотреть: в ${v('kalopanayotis', 'Калопанайотисе', '')} термальные источники и монастырь из списка ЮНЕСКО, в ${v('lefkara', 'Лефкаре', '')} кружево и серебро.`,
      `Фокусники и подарок от Санты: ${v('agros', 'Агрос', '')} 26 декабря, с 15:00 песни и раздача подарков.`] },
    { title: 'Часы деревень в праздники', table: { head: ['Деревня', '25 дек', '31 дек', '1 янв'], rows: hours }, after: 'Деревни работают до 6 января. 25 декабря Санты нет в программах Какопетрии и Лофу, а в Статосе и Деринии он есть.' },
    { title: 'Парки и рынки в городах', table: { head: ['Где', 'Дни'], rows: [
      [a('nicosia-christmas-fairyland-paramythoupoli-2026-11-13', 'Парк аттракционов и каток, Никосия', ''), 'каждый день до 10 января'],
      [a('limassol-christmas-land-2026-11-20', 'Christmas Land, Лимассол', ''), 'каждый день до 17 января'],
      [a('mall-of-cyprus-prazdnichnyy-market-2026-11-21', 'Рынок у Mall of Cyprus, Никосия', ''), '24, 27–31 декабря'],
      [a('larnaca-christmas-market-2026-12-28', 'Рождественский рынок, Ларнака', ''), '26–30 декабря, 2–3 января'],
      [a('paphos-christmas-avenue-2026-12-28', 'Рынок в старом городе, Пафос', ''), '24, 27–30 декабря, 2–3 января'],
      [a('snezhki-v-wonderland-city-2026-12-28', 'Снежки в Wonderland City, Нису', ''), '24, 26–30 декабря, 2–3 января'],
      [a('rozhdestvenskaya-derevnya-v-prastio-kellakiu-2026-12-26', 'Деревня в Прастио-Келлакиу', ''), '26–27 декабря, 2–3 января']] },
      after: 'На 25 декабря и 1 января часы подтвердил только парк в Никосии: 16:00–23:00. Организатор Christmas Land отдельных часов на праздники не публиковал.' },
    { title: 'Перед дорогой', list: [
      'В горах на 5–10 градусов холоднее, чем в городе. Возьмите куртку, особенно на вечер.',
      'Программа по часам на каждый день до 6 января есть на странице деревни.',
      'В Калопанайотисе оставьте машину на парковке Zaroupas, оттуда в деревню ходит бесплатный автобус.'], after: 'Часы проверены 23 декабря 2026 года.' },
  ]);
}

export function datingExtra(EN, esc, soloN) {
  const a = (slug, ru, en) => `[${EN ? en : ru}](${EN ? '/en' : ''}/cyprus/afisha/${slug}/)`;
  return wrap('sovety', esc, EN ? [{ title: 'If you go on your own', list: [
    `For dating: the ${a('true-match-red-xmas-2026-12-25', '', 'Red Xmas singles party')} on 25 December. The venue is announced the day before, to ticket holders only.`,
    `For company without dating: ${a('blunchers-2026-12-26', '', 'the expat table in Chlorakas')} on 26 December or ${a('mouflon-christmas-morning-2026-12-25', '', 'Christmas morning at a Pernera café')}. No booking needed for the café.`,
    `For dancing: ${a('christmas-latin-party-2026-12-25', '', 'the Latin party in Nicosia')} on 25 December and ${a('latinoamerikanskaya-noch-s-poiskom-sokrovisch-2027-01-02', '', 'the one in Limassol')} on 2 January.`,
    `Outdoors: the hikes on ${a('peshkom-iz-kato-dris-v-lefkaru-2026-12-27', '', '27 December')} and ${a('iz-troodosa-v-kakopetriyu-peshkom-2027-01-03', '', '3 January')}. Contact the organiser beforehand.`], after: 'Checked on 23 December 2026. We found no announced speed dating nights for early January yet.' }]
    : [{ title: 'Если идёте одни', list: [
    `Знакомиться: вечеринка для одиноких ${a('true-match-red-xmas-2026-12-25', 'Red Xmas', '')} 25 декабря. Место сообщают за день и только тем, кто купил билет.`,
    `За компанией, без свиданий: ${a('blunchers-2026-12-26', 'общий стол экспатов в Хлораке', '')} 26 декабря или ${a('mouflon-christmas-morning-2026-12-25', 'рождественское утро в кофейне в Пернере', '')}. В кофейню бронь не нужна.`,
    `Танцевать: ${a('christmas-latin-party-2026-12-25', 'латина в Никосии', '')} 25 декабря и ${a('latinoamerikanskaya-noch-s-poiskom-sokrovisch-2027-01-02', 'в Лимассоле', '')} 2 января.`,
    `На природу: походы ${a('peshkom-iz-kato-dris-v-lefkaru-2026-12-27', '27 декабря', '')} и ${a('iz-troodosa-v-kakopetriyu-peshkom-2027-01-03', '3 января', '')}. Заранее свяжитесь с организатором.`,
    `Ещё ${soloN} мест, куда можно прийти одному, есть в [подборке на 24–26 декабря](/cyprus/christmas/24-26-dekabrya/): выберите «Без компании».`], after: 'Проверено 23 декабря 2026 года. Объявлений о быстрых свиданиях на начало января пока не нашли.' }]);
}
