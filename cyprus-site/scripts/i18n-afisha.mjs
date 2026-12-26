/**
 * Английская афиша, Рождество и Знакомства (WEB-130): страницы собирает та же buildPage, что и русские, а подписи интерфейса
 * (кнопки, фильтры, календарь, карточка события, скрипт страницы) заменяются здесь по словарю. Тексты событий — из events-en.
 * Строки идут от длинных к коротким. После сборки проверка ищет кириллицу на английских страницах.
 */
const DICT = [
  // Скрипт страницы: склонения, дни, месяцы.
  ["var plural = function (n, one, few, many) { var a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };",
    'var plural = function (n, one, few, many) { return n === 1 ? one : few; };'],
  ["plural(vis.length, 'событие', 'события', 'событий')", "plural(vis.length, 'event', 'events', 'events')"],
  ["plural(l.length, 'событие', 'события', 'событий')", "plural(l.length, 'event', 'events', 'events')"],
  ["var DAYS = ['в воскресенье', 'в понедельник', 'во вторник', 'в среду', 'в четверг', 'в пятницу', 'в субботу'];", "var DAYS = ['on Sunday', 'on Monday', 'on Tuesday', 'on Wednesday', 'on Thursday', 'on Friday', 'on Saturday'];"],
  ["var MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];",
    "var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];"],
  ["['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']", "['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']"],
  ["pl.querySelector('.pick-t').textContent = regSel.value || 'Весь Кипр';", "pl.querySelector('.pick-t').textContent = regSel.value ? regSel.options[regSel.selectedIndex].text : 'All of Cyprus';"],
  ["'Откроется завтра'", "'Opens tomorrow'"], ["'Откроется '", "'Opens '"], ["'Сегодня последний день'", "'Last day today'"], ["'Работает до '", "'Open until '"],
  ["'Последний день'", "'Last day'"], ["'до ' + shortD", "'until ' + shortD"], ["'Идёт сейчас, до '", "'On now, until '"], ["'Идёт сейчас, с '", "'On now, since '"],
  ["'Сегодня, '", "'Today, '"], ["'Завтра, '", "'Tomorrow, '"], ["'Выходные, '", "'Weekend, '"], ["'Выбрать дату'", "'Pick a date'"],
  ["'на ближайшую неделю'", "'for the coming week'"], ["'на выходные'", "'for the weekend'"], ["'на сегодня'", "'for today'"], ["'на завтра'", "'for tomorrow'"], ["'на ' + dayLabel", "'for ' + dayLabel"],
  ["pre = 'до';", "pre = 'until';"], ["iso === today ? 'сегодня' : iso === tomorrow ? 'завтра'", "iso === today ? 'today' : iso === tomorrow ? 'tomorrow'"],
  ["'Показать ещё '", "'Show more: '"], ["'Нашлось'", "'Found'"], ["'Интересное'", "'Worth a look'"], ["'Показать все события: ещё '", "'Show all events: '"],
  ["'Ещё ' + (rel[0].day === today ? 'сегодня' : rel[0].day === tomorrow ? 'завтра'", "'More ' + (rel[0].day === today ? 'today' : rel[0].day === tomorrow ? 'tomorrow'"],
  ["'Ссылка скопирована'", "'Link copied'"],
  ["'Скопировано. Вставьте в чат'", "'Copied. Paste it into a chat'"],
  ["'Не загрузилось. Проверьте интернет и нажмите ещё раз'", "'Could not load. Check your connection and tap again'"],
  ["'Сегодня'", "'Today'"], ["'Завтра'", "'Tomorrow'"], ["'Выходные'", "'Weekend'"], ["'Все события'", "'All events'"], ["'Весь Кипр'", "'All of Cyprus'"],
  // Разметка.
  ['placeholder="Название, место или город"', 'placeholder="Name, venue or city"'], ['aria-label="Поиск по афише"', 'aria-label="Search events"'],
  ['aria-label="Очистить поиск"', 'aria-label="Clear search"'], ['aria-label="Поиск"', 'aria-label="Search"'], ['aria-label="Когда"', 'aria-label="When"'],
  ['aria-label="Где и что"', 'aria-label="Where and what"'], ['aria-label="Сбросить фильтры"', 'aria-label="Reset filters"'], ['× Сбросить', '× Reset'],
  ['aria-label="Где"', 'aria-label="Where"'], ['aria-label="Выберите дату"', 'aria-label="Choose a date"'], ['aria-label="Предыдущий месяц"', 'aria-label="Previous month"'],
  ['aria-label="Следующий месяц"', 'aria-label="Next month"'], ['aria-label="Назад"', 'aria-label="Back"'], ['aria-label="Дальше"', 'aria-label="Next"'],
  ['aria-label="Фильтры"', 'aria-label="Filters"'], ['aria-label="Разделы сайта"', 'aria-label="Site sections"'], ['aria-label="Разделы"', 'aria-label="Sections"'],
  ['aria-label="Популярное"', 'aria-label="Popular"'], ['aria-label="Закрыть"', 'aria-label="Close"'],
  ['Ничего не нашлось. ', 'Nothing found. '], ['>Сбросить фильтры<', '>Reset filters<'], ['>Главное<', '>Highlights<'], ['>Все события<', '>All events<'],
  ['>Бесплатно<', '>Free<'], ['>Билеты ↗<', '>Tickets ↗<'],
  ["'Убрать из плана'", "'Remove from plan'"], ["'Добавить в план'", "'Add to plan'"], ["'В плане'", "'In my plan'"], ["'В план'", "'Add to plan'"], [">В план<", ">Add to plan<"], [">План<", ">Plan<"], ["aria-label=\"Мой план\"", "aria-label=\"My plan\""], ["'Мой план'", "'My plan'"], ["'План от друга'", "'A plan from a friend'"], ["'Вам прислали план. Отметьте сердечком, куда пойдёте, и отправьте свой выбор обратно.'", "'You received a plan. Tap the hearts for what you would go to and send your picks back.'"], ["'События из этого плана уже прошли.'", "'The events in this plan have already ended.'"], ["'Отправьте ссылку друзьям: они отметят, куда хотят, и пришлют свой выбор.'", "'Send the link to friends: they mark what they like and send their picks back.'"], ["'Здесь пока пусто. Нажимайте на сердечки у событий.'", "'Nothing here yet. Tap the hearts next to events.'"], ["'Отправить мой выбор: '", "'Send my picks: '"], ["'Поделиться планом'", "'Share the plan'"], [">Сохранить всё себе<", ">Save all to my plan<"], [">Очистить план<", ">Clear the plan<"], ["'Куда идём'", "'Where we are going'"], ['aria-label="Вид"', 'aria-label="View"'], ['>Список<', '>List<'], ['>Карта<', '>Map<'], ['aria-label="Карта событий"', 'aria-label="Map of events"'], ['Рядом со мной', 'Near me'], ["'Карта не загрузилась. Откройте список.'", "'The map did not load. Use the list.'"], ['>На русском<', '>In Russian<'], ['Открыть на карте ↗', 'Open in Google Maps ↗'], ['Поделиться', 'Share'], ['В календарь', 'Add to calendar'],
  ['>Весь Кипр<', '>All of Cyprus<'], ['City Compas: гид по Кипру. Всё о Кипре в одном месте.', 'City Compas: Cyprus guide. Everything about Cyprus in one place.'],
  ['"Страница","Открыть отдельно"', '"Page","Open separately"'],
  // Районы (везде одинаково: и подписи, и значения фильтра).
  ['Айя-Напа и Протарас', 'Ayia Napa and Protaras'], ['Северный Кипр', 'Northern Cyprus'], ['Неизвестно', 'Unknown'], ['Никосия', 'Nicosia'], ['Лимассол', 'Limassol'],
  ['Ларнака', 'Larnaca'], ['Пафос', 'Paphos'], ['Троодос', 'Troodos'], ['Онлайн', 'Online'],
  // Подборки.
  ['Театр, кино и стендап', 'Theatre, cinema and stand-up'], ['Концерты и музыка', 'Concerts and music'], ['Вечеринки и клубы', 'Parties and clubs'],
  ['Спорт и активность', 'Sport and outdoors'], ['Экскурсии и прогулки', 'Tours and walks'], ['Ярмарки и маркеты', 'Fairs and markets'], ['Лекции и встречи', 'Talks and meetups'],
  ['Мастер-классы', 'Workshops'], ['Еда и вино', 'Food and wine'], ['Выставки', 'Exhibitions'], ['>Детям', '>For kids'], ['"Детям"', '"For kids"'],
];
const SORTED = [...DICT].sort((a, b) => b[0].length - a[0].length);
export function trAfisha(html) {
  let h = html;
  h = h.replace(/<!-- Фильтры:[\s\S]*?-->/, '');
  // Служебные комментарии в скрипте страницы (по-русски) читателю не видны, но и в английской странице им не место.
  h = h.replace(/^[ \t]*\/\/[^\n]*[А-Яа-яЁё][^\n]*\n/gm, '').replace(/ {2,}\/\/ [^\n]*[А-Яа-яЁё][^\n]*/g, '').replace(/\/\* [^*]*[А-Яа-яЁё][^*]*\*\//g, '');
  for (const [ru, en] of SORTED) h = h.split(ru).join(en);
  // Ссылки на страницы событий — английские; картинку-превью оставляем общей.
  h = h.replace(/(["'(])\/cyprus\/afisha\/(?!og\.png)/g, '$1/en/cyprus/afisha/').replace(/citycompas\.com\/cyprus\/afisha\/(?!og\.png)/g, 'citycompas.com/en/cyprus/afisha/');
  return h;
}
