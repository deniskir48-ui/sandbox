/**
 * Английские страницы «Бани и SPA» и «Глэмпинги и юрты» (WEB-130): сборщики пишут те же страницы, а подписи интерфейса
 * заменяются здесь по словарю. Тексты карточек — из переводов (src/content/spa-en, glamping-en). Строки идут от длинных к коротким,
 * чтобы короткие («Где», «Цена») не задевали длинные. После сборки проверка ищет кириллицу на английских страницах.
 */
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MON_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DICT = [
  // Общие
  ["function w(n) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? 'место' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'места' : 'мест'; }", "function w(n) { return n === 1 ? 'place' : 'places'; }"],
  ['Таких мест в Гиде нет. Попробуйте убрать один из фильтров.', 'No places match. Try removing one of the filters.'],
  ['Сбросить фильтры', 'Reset filters'], ['aria-label="Город"', 'aria-label="City"'], ['aria-label="Другие места"', 'aria-label="Other places"'],
  ['>Все <small>', '>All <small>'], ['<span>Тип</span>', '<span>Type</span>'], ['<option value="">Любой</option>', '<option value="">Any</option>'],
  ['Открыть на карте', 'Open in Google Maps'], ['Записаться онлайн', 'Book online'], ['>Источники<', '>Sources<'], ['Отели и SPA', 'Hotels and spa'], ['>Гид<', '>Guide<'], ['"Гид"', '"Guide"'],
  ['Айя-Напа и Протарас', 'Ayia Napa and Protaras'], ['в Айя-Напе и Протарасе', 'in Ayia Napa and Protaras'],
  ['в Лимассоле', 'in Limassol'], ['в Ларнаке', 'in Larnaca'], ['в Пафосе', 'in Paphos'], ['в Никосии', 'in Nicosia'],
  ['Лимассол', 'Limassol'], ['Ларнака', 'Larnaca'], ['Пафос', 'Paphos'], ['Никосия', 'Nicosia'],
  ['Проверено лично', 'Personally checked'], ['Автор City Compas был здесь сам.', 'The City Compas author has been here himself.'], ['Автор City Compas был здесь сам', 'The City Compas author has been here himself'],
  // Бани и SPA
  ['Бани и SPA на Кипре: русские бани, хамамы и спа-центры', 'Saunas and spa in Cyprus: Russian banyas, hammams and spa centres'],
  ['Бани и SPA на Кипре', 'Saunas and spa in Cyprus'], ['Бани и SPA', 'Saunas and spa'], ['Ещё бани и SPA', 'More saunas and spa'],
  ['Русские бани, сауны, хамамы, спа-центры и спа при отелях, куда можно прийти не живя в отеле. У каждого места адрес, телефон, часы и ссылки на источники.',
    'Russian banyas, saunas, hammams, spa centres and hotel spas you can visit without staying at the hotel. Each place has its address, phone, hours and links to sources.'],
  ['<h2 id="howto">Перед визитом</h2>', '<h2 id="howto">Before you go</h2>'],
  ['<b>Запись.</b> Бани на дровах обычно работают только по записи: печь растапливают под конкретную бронь, поэтому звоните заранее.',
    '<b>Booking.</b> Wood-fired banyas usually work by appointment only: the stove is lit for a specific booking, so call in advance.'],
  ['<b>Спа при отелях.</b> Гостей со стороны пускают не везде и не всегда: где-то нужен дневной абонемент (day pass), где-то запись на массаж или процедуру. Условия в карточке, если заведение их публикует.',
    '<b>Hotel spas.</b> Not every hotel spa takes outside guests: some need a day pass, others a booking for a massage or treatment. The conditions are in the card if the place publishes them.'],
  ['Часы, цены и правила записи меняются: перед визитом уточняйте у заведения.', 'Hours, prices and booking rules change, so check with the venue before you go.'],
  ['Русская баня', 'Russian banya'], ['Спа-центр', 'Spa centre'], ['Спа при отеле', 'Hotel spa'], ['Хамам', 'Hammam'], ['Сауна', 'Sauna'],
  ['Как попасть', 'How to visit'], ['Что есть', 'Facilities'], ['Телефон', 'Phone'], ['Часы', 'Hours'], ['Цена', 'Price'], ['Сайт', 'Website'], ['<dt>Где</dt>', '<dt>Where</dt>'],
  ['Адрес, часы, как попасть и источники.', 'Address, hours, how to visit and sources.'],
  ['русские бани, сауны, хамамы и спа в Limassolе, Larnacaе, Paphosе, Nicosiaи и Айя-Напе. Адреса, часы, как попасть и источники.', 'Russian banyas, saunas, hammams and spas in Limassol, Larnaca, Paphos, Nicosia and Ayia Napa. Addresses, hours, how to visit and sources.'],
  ['русские бани, сауны, хамамы и спа в Лимассоле, Ларнаке, Пафосе, Никосии и Айя-Напе. Адреса, часы, как попасть и источники.', 'Russian banyas, saunas, hammams and spas in Limassol, Larnaca, Paphos, Nicosia and Ayia Napa. Addresses, hours, how to visit and sources.'],
  [': русская баня', ': Russian banya'], [': спа-центр', ': spa centre'], [': спа при отеле', ': hotel spa'], [': хамам', ': hammam'], [': сауна', ': sauna'],
  [' мест на Кипре:', ' places in Cyprus:'],
  // Глэмпинги
  ['Глэмпинги и юрты на Кипре: купола, шатры и домики на природе', 'Glamping and yurts in Cyprus: domes, tents and cabins in nature'],
  ['Глэмпинги и юрты на Кипре', 'Glamping and yurts in Cyprus'], ['Глэмпинги и юрты', 'Glamping and yurts'], ['Ещё глэмпинги', 'More glamping'],
  ['Жильё на природе: геокупола, юрты, шатры и деревянные домики в горах и у моря. У каждого места что сдают, на сколько гостей, удобства и ссылки на источники.',
    'Places to stay in nature: geodesic domes, yurts, tents and wooden cabins in the mountains and by the sea. Each place shows what you can rent, for how many guests, facilities and links to sources.'],
  ['<h2 id="howto">Перед бронью</h2>', '<h2 id="howto">Before you book</h2>'],
  ['<b>Зима в горах.</b> В Троодосе и горных деревнях зимой бывает около нуля. Уточните, чем отапливают купол, юрту или шатёр.',
    '<b>Winter in the mountains.</b> In Troodos and the mountain villages it can get close to zero in winter. Ask how the dome, yurt or tent is heated.'],
  ['<b>Цены.</b> В карточках цены с официального сайта или страницы бронирования на дату проверки. Летом и в праздники они обычно выше.',
    '<b>Prices.</b> Prices in the cards come from the official website or booking page on the date of the check. In summer and on holidays they are usually higher.'],
  ['Цены и условия меняются по сезонам: перед бронью уточняйте у хозяев.', 'Prices and conditions change with the season, so check with the hosts before booking.'],
  ['Необычное жильё', 'Unusual stays'], ['Купола', 'Domes'], ['Юрты', 'Yurts'], ['Шатры', 'Tents'], ['Домики', 'Cabins'],
  ['Что сдают', 'What you rent'], ['Вместимость', 'Capacity'], ['Животные', 'Pets'], ['Бронирование', 'Booking'],
  ['Цены и источники.', 'Prices and sources.'], [': глэмпинг, ', ': glamping, '], [': глэмпинг ', ': glamping '],
  ['глэмпинг-купола, юрты, шатры и домики на природе. Что сдают, на сколько гостей, удобства, цены и источники.', 'glamping domes, yurts, tents and cabins in nature. What you rent, capacity, facilities, prices and sources.'],
];
const SORTED = [...DICT].sort((a, b) => b[0].length - a[0].length);
export function trPlaces(html) {
  let h = html;
  for (const [ru, en] of SORTED) h = h.split(ru).join(en);
  // Даты «10 декабря 2026 года» и числа «17 мест».
  h = h.replace(/Проверено (\d{1,2}) ([а-я]+) (\d{4}) года\./g, (_, d, m, y) => `Checked on ${d} ${MON_EN[MON.indexOf(m)]} ${y}.`);
  h = h.replace(/(\d+) (места|мест|место)\b/g, (_, n) => `${n} ${n === '1' ? 'place' : 'places'}`);
  h = h.replace(/(\d+) (мест|места|место)(?=[<"])/g, (_, n) => `${n} ${n === '1' ? 'place' : 'places'}`);
  return h;
}
