# A Light Still On

Сайт памяти: вечерний город: улица это год, дом это направление, окно это человек. Свет в комнате горит сутки, есть дни памяти и записки посетителей. Интерфейс на английском.
Ссылки ведут только на YouTube, IMDb и Wikipedia.

- `public/` сам сайт, `public/admin.html` проверка записей
- `worker/` сервер Cloudflare: общие огоньки и слова, база D1 (`schema.sql`)
- `public/look.js` вид комнаты: обои и лампа по годам работы человека, цвета, пол, рама и сторона по имени
- `public/icons.js` рисунки мелких вещей, `tools/things.txt` кому какая вещь, `tools/why.txt` почему (после правки `python3 tools/things.py`), `public/keepsakes.js` 49 вещей, нарисованных отдельно
- `public/decor.js` комнаты: афиши из песен, фильмов и книг человека, мебель по профессии (правила в `pick`)
- `public/card.js` картинка "I left a light on for..." с горящим окном и запиской гостя, рисуется в браузере и никуда не отправляется
- `public/day/` дни рождения и ухода файлами для календаря гостя, их делает `tools/pages.py`
- `public/cosy.js` погода по сезону, дым, кот, звук
- `public/houses.js`, `public/keepsakes.js` рисунки домов и личных вещей
- `tools/people.txt` все карточки, одна строка на человека
- `tools/city.txt` кто сейчас в городе, ниже черты архив в порядке заселения
- "Ask for a window": имена из архива ищутся в поиске города (`public/waiting.js`), просьбы лежат в таблице `asks`, кого просят чаще всего видно в `public/admin.html`, вкладка Asked for
- `archive/` данные и фото всех людей. `tools/city.py` собирает из них `public/` только для открытых окон (эти файлы в git не лежат)

## Добавить человека

Строка в `tools/people.txt`, затем:

```bash
cd tools && python3 build.py && python3 images.py && python3 crop.py && python3 videos.py && python3 rooms.py
```

`build.py` берёт даты и адреса IMDb из Wikidata и печатает названия, которых там нет.
`rooms.py` берёт родной город и автограф (`--fresh`, если добавлены новые люди).
`videos.py` ищет официальные видео песен для проигрывателя в комнате.
`images.py` берёт портреты и лицензии с Wikimedia Commons. Другое фото задаётся в `image_overrides.json`, кадр в `crops.json`.

## Запустить у себя

Нужен файл `.dev.vars` со строками `VISITOR_SALT=...` и `ADMIN_TOKEN=...`.

```bash
npx wrangler d1 execute a-light-still-on --local --file schema.sql
npx wrangler dev
```

## Выложить

1. `npx wrangler d1 create a-light-still-on`, полученный id вписать в `wrangler.jsonc`
2. `npx wrangler d1 execute a-light-still-on --remote --file schema.sql`
3. `npx wrangler deploy`
4. `npx wrangler secret put VISITOR_SALT` (длинная случайная строка) и `npx wrangler secret put ADMIN_TOKEN` (пароль для `/admin`)

Перед каждой выкладкой `tools/pages.py` сам делает страницы для поиска: `/p/<человек>`, `/year/<год>`, картинки для ссылок, `sitemap.xml` и `robots.txt` (нужен Python с Pillow). Адрес сайта стоит в `SITE` вверху этого файла и в `public/index.html`.
Подключите домен в настройках воркера в Cloudflare, затем добавьте `sitemap.xml` в Google Search Console.

## Слова посетителей

Сначала автоматический фильтр (`public/filter.js`): ссылки, контакты, ругань, капслок. Всё остальное ждёт одобрения на `/admin`.
Адрес посетителя не хранится, только хеш с солью. Три жалобы с разных адресов возвращают записку на проверку.
Гостей различает анонимный cookie, с одного адреса не больше 40 огоньков одному человеку в сутки. Число огоньков показывается от 10 (`SHOW_FROM` в `public/app.js`).

## Заселить новых

`python3 tools/city.py add 10` берёт следующих десять из архива, `python3 tools/city.py add nick-drake sandy-denny` берёт этих двоих.
Две недели они стоят в доме "Just moved in". Без аргументов команда просто собирает город, перед выкладкой это происходит само.
Кто новый в `people.txt`, сам встаёт в конец архива.
Пока в городе меньше 450 человек, улица это десятилетие. Потом у каждого года появится своя (`YOUNG` в `app.js` и `pages.py`).
