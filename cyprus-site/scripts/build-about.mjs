/**
 * Страница «О проекте» (DEC-W121): /about/ и /en/about/ — что есть на сайте, откуда данные и как они проверяются, кто делает, куда писать.
 * Тексты — только то, что правда о процессе (афиша из открытых источников, сверка главного, источники и дата проверки у карточек Гида).
 */
import fs from 'node:fs';
import path from 'node:path';
import { TG_URL } from './sections.mjs';
import { pageKit, CSS as ART_CSS } from './build-articles.mjs';

// Автор и почта — по решению владельца (16.12): имя и Threads, отдельная почта для сайта.
const AUTHOR = { ru: 'Денис', en: 'Denis' };
const THREADS = 'https://www.threads.com/@junky2s';
const EMAIL = 'dencyplotrru@gmail.com';

const T = {
  ru: {
    path: '/about/', title: 'О проекте City Compas', h1: 'О проекте',
    description: 'City Compas: гид по Кипру на русском и английском. Афиша на неделю, Рождество, проверенные компании и статьи. Откуда данные, как мы их проверяем и куда писать.',
    lead: 'City Compas: гид по Кипру на русском и английском. Здесь собрано то, что обычно приходится искать по десяткам чатов и сайтов: что происходит на острове на этой неделе и куда обратиться за услугами.',
    whatH: 'Что есть на сайте',
    what: [
      ['/cyprus/afisha/', 'Афиша Кипра', 'концерты, спектакли, выставки, праздники и события для детей на неделю. Обновляется каждую неделю.'],
      ['/cyprus/christmas/', 'Рождество на Кипре', 'парки, рождественские деревни, ярмарки и зажжение огней.'],
      ['/cyprus/guide/', 'Гид', 'прокат авто, частные школы, машины из Японии, бани и SPA, глэмпинги, ветклиники, падел и теннис, детские лагеря.'],
      ['/cyprus/articles/', 'Статьи', 'практические разборы: например, куда бесплатно сдать мебель и технику и как купить подержанную машину.'],
    ],
    howH: 'Откуда данные и как мы их проверяем',
    how: [
      'Афишу собираем из открытых источников: сайтов площадок, билетных сервисов, новостей и анонсов организаторов. Главные события сверяем с первоисточником, у события даём ссылку на источник или билеты.',
      'Компании в Гиде проверяем по официальному сайту, соцсетям и карточке в Google Картах. Что не подтвердилось, на сайт не попадает.',
      'У большинства карточек указаны источники и дата проверки. Рейтинг и число отзывов берём из Google Карт.',
      'Часы работы, цены и программы меняются, поэтому перед визитом лучше уточнить у заведения или организатора.',
    ],
    whoH: 'Кто делает сайт',
    who: (a) => `${a}. Threads: <a href="${THREADS}" target="_blank" rel="noopener">@junky2s</a>. Канал с подборками, куда пойти: <a href="${TG_URL}" target="_blank" rel="noopener">Telegram</a>.`,
    fixH: 'Нашли ошибку или хотите добавить место?',
    fix: (m) => `Напишите на <a href="mailto:${m}">${m}</a>: исправим ошибку, добавим событие или компанию после проверки.`,
  },
  en: {
    path: '/en/about/', title: 'About City Compas', h1: 'About',
    description: 'City Compas: a guide to Cyprus in English and Russian. What’s on this week, Christmas, verified companies and articles. Where the data comes from, how we check it and how to reach us.',
    lead: 'City Compas is a guide to Cyprus in English and Russian. It brings together what you would otherwise hunt for across dozens of chats and websites: what’s on around the island this week and where to go for services.',
    whatH: 'What’s on the site',
    what: [
      ['/en/cyprus/afisha/', 'What’s on in Cyprus', 'concerts, shows, exhibitions, festivals and events for kids this week. Updated every week.'],
      ['/en/cyprus/christmas/', 'Christmas in Cyprus', 'parks, Christmas villages, fairs and tree lighting.'],
      ['/en/cyprus/guide/', 'Guide', 'car rental, private schools, cars from Japan, saunas and spa, glamping, vet clinics, padel and tennis, kids’ camps.'],
      ['/en/cyprus/articles/', 'Articles', 'practical guides, for example where to drop off furniture and appliances for free and how to buy a used car.'],
    ],
    howH: 'Where the data comes from and how we check it',
    how: [
      'What’s on is compiled from open sources: venue websites, ticketing services, news and organisers’ announcements. The main events are checked against the original source, and each event links to its source or tickets.',
      'Companies in the Guide are checked against their official website, social media and Google Maps listing. Anything we cannot confirm does not go on the site.',
      'Most listings show their sources and the date they were checked. Ratings and review counts come from Google Maps.',
      'Opening hours, prices and programmes change, so check with the venue or organiser before you go.',
    ],
    whoH: 'Who makes the site',
    who: (a) => `${a}. Threads: <a href="${THREADS}" target="_blank" rel="noopener">@junky2s</a>.`,
    fixH: 'Found a mistake or want to add a place?',
    fix: (m) => `Email <a href="mailto:${m}">${m}</a>: we will fix mistakes and add events or companies once we have checked them.`,
  },
};

export function buildAbout({ SITE_DIR, SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang = 'ru' }) {
  const t = T[lang], url = `${SITE_URL}${t.path}`;
  const { shell, head } = pageKit({ SITE_URL, SITE_NAME, MARK, svg, esc, nav, lang, css: ART_CSS + `
    .body ul.what { list-style: none; padding: 0; gap: 10px; } .what b a { color: var(--text); }
    .body h2 { font: 700 1.5rem/1.1 var(--display); margin: 30px 0 12px; }` });
  const s = shell(t.path, false);
  const ld = [{ '@context': 'https://schema.org', '@type': 'AboutPage', name: t.title, url, inLanguage: lang,
    about: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/favicon.svg`, sameAs: [THREADS], email: EMAIL.includes('@') ? EMAIL : undefined } }];
  const page = `${head({ title: t.title, description: t.description, url, image: `${SITE_URL}/og.png`, type: 'website', ld })}
<div class="wrap">
  ${s.top}
  <main class="art">
    <h1>${esc(t.h1)}</h1>
    <div class="body">
      <p>${esc(t.lead)}</p>
      <h2>${esc(t.whatH)}</h2>
      <ul class="what">${t.what.map(([h, n, d]) => `<li><b><a href="${h}">${esc(n)}</a></b>: ${esc(d)}</li>`).join('')}</ul>
      <h2>${esc(t.howH)}</h2>
      ${t.how.map((p) => `<p>${esc(p)}</p>`).join('\n      ')}
      <h2>${esc(t.whoH)}</h2>
      <p>${t.who(esc(AUTHOR[lang]))}</p>
      <h2>${esc(t.fixH)}</h2>
      <p>${t.fix(esc(EMAIL))}</p>
    </div>
  </main>
  ${s.foot}
</div>
</body>
</html>
`;
  fs.mkdirSync(path.join(SITE_DIR, t.path), { recursive: true });
  fs.writeFileSync(path.join(SITE_DIR, t.path, 'index.html'), page);
  console.log(`site${t.path}: о проекте`);
}
