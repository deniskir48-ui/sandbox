/* Фильтры под рукой (DEC-W157): когда список прокрутили и фильтры ушли вверх, под меню остаётся одна строка с теми же кнопками.
   Кнопки – копии: нажатие передаётся настоящим, поэтому логика страниц не дублируется. Тег ставит сборка на страницы со списком и фильтрами. */
(function () {
  var found = document.querySelector('.found'), top = document.querySelector('.topbar'), groups = [].slice.call(document.querySelectorAll('.chips, .vrow'));
  if (!found || !top || !groups.length) return;
  var EN = document.documentElement.lang === 'en', ends = document.querySelectorAll('.slist, #cal, .area, .empty'), sels = [].slice.call(document.querySelectorAll('.sel select'));
  // Последний блок фильтров перед списком: строка появляется, когда он целиком ушёл под меню.
  var blocks = [].slice.call(document.querySelectorAll('.chips, .vrow, .sels')), last = blocks[blocks.length - 1];
  var css = document.createElement('style');
  css.textContent = '.fbr{position:fixed;left:0;right:0;z-index:11;background:var(--night,#F3F5F4);border-bottom:1px solid var(--line)}.topbar.fb-on{border-bottom-color:transparent!important}.fbr[hidden]{display:none}'
    + '.fbr>div{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 auto;padding:3px max(16px,env(safe-area-inset-left)) 9px;box-sizing:border-box}.fbr>div::-webkit-scrollbar{display:none}'
    + '.fbr .chip{flex:none;white-space:nowrap}.fbr .sp{flex:none;width:1px;margin:6px 2px;background:var(--line)}.fbr .chip.all.on{border-color:var(--text);box-shadow:inset 0 0 0 1px var(--text)}.fbr .chip svg{width:16px;height:16px;flex:none}';
  document.head.appendChild(css);
  var bar = document.createElement('div'), row = document.createElement('div'), pairs = [];
  bar.className = 'fbr'; bar.hidden = true; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', EN ? 'Filters' : 'Фильтры'); bar.appendChild(row);
  // Есть списки выбора – первой стоит кнопка «Фильтры»: возвращает к полному набору.
  if (sels.length) {
    var all = document.createElement('button'); all.type = 'button'; all.className = 'chip all';
    all.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><span></span>';
    all.addEventListener('click', function () { to(groups[0].getBoundingClientRect().top - 12); }); row.appendChild(all);
  }
  groups.forEach(function (g, i) {
    var chips = [].slice.call(g.querySelectorAll('.chip'));
    // У второй группы кнопка «Все» лишняя: выбор снимается повторным нажатием.
    if (i) chips = chips.filter(function (b) { return b.id || Object.keys(b.dataset).some(function (k) { return b.dataset[k]; }); });
    if (!chips.length) return;
    if (i) { var sp = document.createElement('span'); sp.className = 'sp'; row.appendChild(sp); }
    chips.forEach(function (b) {
      var c = document.createElement('button'); c.type = 'button'; c.className = 'chip'; row.appendChild(c); pairs.push([b, c]);
      c.addEventListener('click', function () { b.click(); sync(); to(start() - bar.offsetHeight - 6); });
    });
  });
  top.parentNode.insertBefore(bar, top.nextSibling);
  // Верх списка; если ничего не нашлось – верх подсказки.
  function start() { for (var i = 0; i < ends.length; i++) if (ends[i].offsetParent) return ends[i].getBoundingClientRect().top; return found.getBoundingClientRect().bottom; }
  // Прокрутить так, чтобы точка y (от верха экрана) встала под меню.
  function to(y) { window.scrollTo({ top: Math.max(0, scrollY + y - top.getBoundingClientRect().bottom), behavior: 'auto' }); place(); }
  function sync() {
    pairs.forEach(function (p) { var h = p[0].innerHTML, on = p[0].getAttribute('aria-pressed'); if (p[1].innerHTML !== h) p[1].innerHTML = h; p[1].setAttribute('aria-pressed', on); p[1].hidden = p[0].hidden; });
    if (sels.length) { var n = sels.filter(function (s) { return s.value; }).length; all.lastChild.textContent = (EN ? 'Filters' : 'Фильтры') + (n ? ': ' + n : ''); all.classList.toggle('on', n > 0); }
  }
  function place() {
    var t = top.getBoundingClientRect().bottom, e = 0;
    ends.forEach(function (x) { if (x.offsetParent) e = Math.max(e, x.getBoundingClientRect().bottom); });
    var show = last.getBoundingClientRect().bottom < t + 12 && e > t + 60;
    if (show && bar.hidden) { sync(); bar.hidden = false; row.style.maxWidth = document.querySelector('main').offsetWidth + 32 + 'px';
      var on = row.querySelector('.chip[aria-pressed="true"]'); row.scrollLeft = on && on.offsetLeft > row.clientWidth - 90 ? on.offsetLeft - 60 : 0; }
    else if (!show && !bar.hidden) bar.hidden = true;
    top.classList.toggle('fb-on', show);
    if (show) bar.style.top = Math.max(0, t) + 'px';
  }
  var tick = 0;
  addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; place(); }); }, { passive: true });
  addEventListener('resize', place); place();
})();
