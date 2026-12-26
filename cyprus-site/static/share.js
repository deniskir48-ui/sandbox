/* Кнопка «Поделиться» на карточках и страницах (DEC-W162). Саму кнопку .shr ставит сборка, здесь – нажатие.
   Уходит понятное сообщение: у события – название, когда, где и сколько стоит, у места – что это и где. Есть системное меню – открываем его, нет – копируем текст со ссылкой. */
(function () {
  var EN = document.documentElement.lang === 'en', tm = 0;
  function clean(s) { return (s || '').replace(/\s+/g, ' ').trim(); }
  function fact(names) { var v = ''; document.querySelectorAll('.facts li').forEach(function (li) { var b = li.querySelector('b'), s = li.querySelector('span'); if (!v && b && s && names.indexOf(clean(b.textContent)) >= 0) v = clean(s.textContent); }); return v; }
  function message(btn) {
    var url = (document.querySelector('link[rel="canonical"]') || {}).href || location.href.split(/[?#]/)[0], spot = btn.closest('.spot');
    if (spot) { var h = spot.querySelector('h2').cloneNode(true), i = h.querySelector('i'); if (i) i.remove(); return { title: clean(h.textContent), text: clean(h.textContent) + '\n' + clean((document.querySelector('h1') || {}).textContent), url: url + '#' + spot.id }; }
    var h1 = clean((document.querySelector('h1') || {}).textContent), when = fact(['Когда', 'When']), where = fact(['Где', 'Where']), price = fact(['Стоимость', 'Price']);
    if (when) return { title: h1, text: [h1, when, [where, price].filter(Boolean).join(', ')].filter(Boolean).join('\n'), url: url };
    var og = document.querySelector('meta[property="og:title"]'); return { title: h1, text: btn.dataset.t || clean(og ? og.content : h1), url: url };
  }
  function toast(s) { var x = document.getElementById('shr-t'); if (!x) { x = document.createElement('div'); x.id = 'shr-t'; x.className = 'shr-t'; x.setAttribute('role', 'status'); document.body.appendChild(x); } x.textContent = s; x.hidden = false; clearTimeout(tm); tm = setTimeout(function () { x.hidden = true; }, 2400); }
  function copy(m) {
    var s = m.text + '\n' + m.url, ok = function () { toast(EN ? 'Copied. Paste it into a chat' : 'Скопировано. Вставьте в чат'); };
    var old = function () { var a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var r = false; try { r = document.execCommand('copy'); } catch (e) {} a.remove(); if (r) ok(); else toast(m.url); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, old); else old();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest('.shr'); if (!b) return; var m = message(b);
    if (navigator.share) navigator.share(m).catch(function (x) { if (!x || x.name !== 'AbortError') copy(m); }); else copy(m); });
})();
