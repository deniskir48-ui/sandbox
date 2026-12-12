/**
 * Рождественский грузовик Coca-Cola (DEC-W117): /cyprus/christmas/coca-cola-truck/ и английская /en/…: маршрут по дням —
 * время, место, район и ссылка на карту. Данные — src/data/coca-cola-truck-2026.yaml (расписание прислал владелец 12.12.2026).
 * Прошедшие дни скрывает скрипт страницы по дате на Кипре; сегодняшний день отмечен.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { pageKit, CSS as ART_CSS } from './build-articles.mjs';

const SRC = path.resolve('src/data/coca-cola-truck-2026.yaml');
export const TRUCK_PATH = '/cyprus/christmas/coca-cola-truck/';
const WD = { ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'], en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] };
const MON = { ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'], en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] };

export function loadTruck() { return fs.existsSync(SRC) ? yaml.load(fs.readFileSync(SRC, 'utf8')) : null; }

export function buildTruck({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const T = loadTruck();
  if (!T) return null;
  const EN = lang === 'en', t = (ru, en) => (EN ? en : ru), P = `${EN ? '/en' : ''}${TRUCK_PATH}`, X = `${EN ? '/en' : ''}/cyprus/christmas/`;
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: ART_CSS + `
    .tday { margin-top: 26px; } .tday[hidden] { display: none; } .tday h2 { font: 700 1.5rem/1.1 var(--display); margin: 0 0 8px; display: flex; gap: 10px; align-items: baseline; }
    .tday h2 small { font: 600 .8rem var(--body); color: #fff; background: var(--copper); padding: 2px 8px; border-radius: 999px; } .tday h2 small[hidden] { display: none; }
    .stops { list-style: none; padding: 0; margin: 0; border-top: 1px solid var(--line); }
    .stops li { display: grid; grid-template-columns: 118px minmax(0, 1fr); gap: 2px 14px; padding: 12px 4px; border-bottom: 1px solid var(--line); }
    .stops .tm { font-weight: 700; font-variant-numeric: tabular-nums; } .stops b { font-weight: 650; } .stops span { color: var(--muted); font-size: .92rem; }
    .stops a { grid-column: 2; color: var(--patina); font-weight: 600; font-size: .9rem; text-underline-offset: 3px; }
    @media (max-width: 480px) { .stops li { grid-template-columns: 1fr; } .stops a { grid-column: 1; } }
    .tnone { margin-top: 24px; color: var(--muted); } .tnone[hidden] { display: none; }` });
  const d = (iso) => new Date(`${iso}T12:00:00Z`);
  const dayTitle = (iso) => `${EN ? `${WD.en[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.en[d(iso).getUTCMonth()]}` : `${WD.ru[d(iso).getUTCDay()]}, ${d(iso).getUTCDate()} ${MON.ru[d(iso).getUTCMonth()]}`}`;
  const map = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${(s.venue_en ?? s.venue).replace(/^Near /, '')}, ${s.area_en}, Cyprus`)}`;
  const n = T.days.reduce((k, x) => k + x.stops.length, 0), first = T.days[0].date, last = T.days[T.days.length - 1].date;
  const url = `${SITE_URL}${P}`, s0 = shell(X, false);
  const page = `${head({ title: t('Рождественский грузовик Coca-Cola на Кипре 2026: маршрут и остановки', 'Coca-Cola Christmas truck in Cyprus 2026: route and stops'),
    description: t(`Где и когда приезжает рождественский грузовик Coca-Cola: ${n} остановок с 17 по 30 декабря в Лимассоле, Никосии, Пафосе и Ларнаке. Время и места на карте.`, `Where and when the Coca-Cola Christmas truck stops: ${n} stops from 17 to 30 December in Limassol, Nicosia, Paphos and Larnaca. Times and places on the map.`),
    url, image: `${SITE_URL}/cyprus/christmas/og.png`, type: 'website',
    ld: T.days.flatMap((x) => x.stops.map((s) => ({ '@context': 'https://schema.org', '@type': 'Event', name: t('Рождественский грузовик Coca-Cola', 'Coca-Cola Christmas truck'),
      startDate: `${x.date}T${s.time.split('–')[0]}:00+02:00`, endDate: `${x.date}T${s.time.split('–')[1]}:00+02:00`, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      location: { '@type': 'Place', name: s.venue_en ?? s.venue, address: { '@type': 'PostalAddress', addressLocality: s.area_en, addressCountry: 'CY' } }, url }))) })}
<div class="wrap">
  ${s0.top}
  <main class="art">
    <p class="crumb"><a href="${X}">${t('Рождество на Кипре', 'Christmas in Cyprus')}</a></p>
    <h1>${t('Рождественский грузовик Coca-Cola: маршрут', 'Coca-Cola Christmas truck: route')}</h1>
    <p class="meta">${t(`${n} остановок с 17 по 30 декабря: Лимассол, Никосия, Пафос и Ларнака`, `${n} stops from 17 to 30 December: Limassol, Nicosia, Paphos and Larnaca`)}</p>
    <div class="body">
      <p>${t('Расписание по анонсу маршрута. Время на месте может сдвигаться, поэтому лучше приходить к началу остановки. Прошедшие дни скрываются сами.', 'Schedule from the route announcement. Times on the day can shift, so it is best to arrive at the start of a stop. Past days are hidden automatically.')}</p>
      ${T.days.map((x) => `<section class="tday" data-date="${x.date}"><h2>${esc(dayTitle(x.date))} <small hidden>${t('сегодня', 'today')}</small></h2><ul class="stops">${x.stops.map((s) => `
        <li><span class="tm">${esc(s.time)}</span><div><b>${esc(EN ? s.venue_en ?? s.venue : s.venue)}</b> <span>· ${esc(EN ? s.area_en : s.area)}</span></div><a href="${map(s)}" target="_blank" rel="noopener">${t('На карте', 'On the map')} ↗</a></li>`).join('')}
      </ul></section>`).join('\n      ')}
      <p class="tnone" id="tnone" hidden>${t('Маршрут грузовика на этот сезон закончился.', 'The truck’s route for this season is over.')}</p>
      <p><a href="${X}">${t('Все рождественские события на Кипре →', 'All Christmas events in Cyprus →')}</a></p>
    </div>
  </main>
  ${s0.foot}
</div>
<script>(function () { var t = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), any = false;
  document.querySelectorAll('.tday').forEach(function (s) { var past = s.dataset.date < t; s.hidden = past; if (!past) any = true; if (s.dataset.date === t) s.querySelector('small').hidden = false; });
  document.getElementById('tnone').hidden = any; })();</script>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, P), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, P, 'index.html'), page);
  console.log(`site${P}: ${n} остановок`);
  return { path: P, n, first, last };
}
