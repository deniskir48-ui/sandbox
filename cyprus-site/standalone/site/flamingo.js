/* Фламинго, которого можно поймать (DEC-W154). Главная, афиша и Гид, RU и EN. Выглядывает у нижнего края там, где нет текста и кнопок,
   раз за визит. Ловится с третьего нажатия, потом карточка со ссылкой на раздел про фламинго. Живёт с ноября по февраль, пока фламинго на Кипре.
   Посмотреть сразу: ?flamingo=1 (розовый), ?flamingo=2 (Мелани, чёрная). */
(function () {
  var nav = performance.getEntriesByType('navigation')[0]; // афиша сама убирает параметры из адреса
  var q = /[?&]flamingo=([12])/.exec(nav ? nav.name : location.search), test = q && q[1];
  var month = +new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Nicosia' }).slice(5, 7);
  var store = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return v === undefined ? 'x' : null; } };
  if (!test && (month > 2 && month < 11 || matchMedia('(prefers-reduced-motion: reduce)').matches || store('fl-done'))) return;

  var EN = document.documentElement.lang === 'en', rare = test ? test === '2' : Math.random() < 0.05, W = 62, H = 74;
  var c = rare ? ['#C98A93', '#2B3140', '#171C27', '#0A0D14', '#E9B9BC', '#0A0D14', '#F6D9A8'] : ['#E27388', '#F497A8', '#E5667F', '#13263B', '#F8D5CF', '#13263B', '#13263B'];
  var bird = '<svg viewBox="0 0 84 118" aria-hidden="true"><g fill="none" stroke="' + c[0] + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M41 66V114h9"/><path d="M34 66L27 84L42 92"/></g>' +
    '<path d="M3 62C12 44 30 38 45 42C60 46 63 60 52 67C38 75 16 73 3 62Z" fill="' + c[1] + '"/><path d="M8 62C18 50 32 47 45 52C41 63 24 69 8 62Z" fill="' + c[2] + '"/><path d="M3 62C7 58 11 56 15 55C17 60 14 64 11 65C8 65 5 64 3 62Z" fill="' + c[3] + '"/>' +
    '<g class="hd"><path d="M50 56C70 54 70 38 59 31C49 25 48 11 60 9" fill="none" stroke="' + c[1] + '" stroke-width="7.5" stroke-linecap="round"/><circle cx="62" cy="11" r="7.5" fill="' + c[1] + '"/>' +
    '<path d="M67 5.5C75 6 79 11 78 18C77.5 22 74 25 71 25C73 20 71 17 66.5 17.5Z" fill="' + c[4] + '"/><path d="M78 16C78.5 21 75 25 71 25C72.5 21.5 72.5 19.5 71.5 18C74 18.5 76.500 18 78 16Z" fill="' + c[5] + '"/><circle class="ey" cx="64" cy="9.5" r="1.5" fill="' + c[6] + '"/></g></svg>';
  var T = EN ? { h: rare ? 'You caught Melani!' : 'Caught one!', p: rare ? 'She is a black flamingo, first seen at Akrotiri in 2015. The environmental centre there thinks she is probably the only one in the world.' : 'Until the end of February you can see live flamingos at the salt lakes in Larnaca and Akrotiri.', a: 'Where to see flamingos', x: 'Close' }
    : { h: rare ? 'Вы поймали Мелани!' : 'Поймали!', p: rare ? 'Это чёрный фламинго. Впервые её заметили в Акротири в 2015 году. В местном экоцентре считают, что второй такой в мире, скорее всего, нет.' : 'Живых фламинго до конца февраля можно увидеть на солёных озёрах Ларнаки и Акротири.', a: 'Где посмотреть фламинго', x: 'Закрыть' };

  var css = document.createElement('style');
  css.textContent = '.flm{position:fixed;left:0;bottom:0;z-index:15;width:' + W + 'px;height:' + H + 'px;padding:0;border:0;background:none;cursor:pointer;overflow:hidden;pointer-events:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}' +
    '.flm.up{pointer-events:auto}.flm span{display:block;height:' + (H + 12) + 'px;transform:translateY(105%);transition:transform .22s cubic-bezier(.5,0,.9,.5)}.flm.up span{transform:none;transition:transform .5s cubic-bezier(.2,1.3,.4,1)}' +
    '.flm svg,.flc svg{display:block;height:100%;width:auto;margin:0 auto;overflow:visible;filter:drop-shadow(0 0 .6px #fff) drop-shadow(0 0 .6px #fff)}.flm.l svg{transform:scaleX(-1)}.hd{transform-origin:52px 56px;animation:flh 2.6s ease-in-out infinite}.ey{transform-origin:64px 9.5px;animation:fle 3.4s linear infinite}' +
    '@keyframes flh{0%,55%,100%{transform:none}70%,85%{transform:rotate(7deg)}}@keyframes fle{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}' +
    '.flc{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:15;box-sizing:border-box;width:min(360px,calc(100vw - 32px));margin-left:calc(min(360px,100vw - 32px)/-2);padding:18px 20px 20px;border:1px solid var(--line,#D4DDD9);border-radius:12px;background:var(--card,#fff);color:var(--text,#13263B);font:400 1rem/1.5 var(--body,system-ui);transform:translateY(calc(100% + 120px));transition:transform .5s cubic-bezier(.2,1,.3,1)}' +
    '.flc.on{transform:none}.flc i{position:absolute;right:52px;bottom:100%;height:96px;margin-bottom:-3px}.flc b{display:block;padding-right:40px;font:700 1.6rem/1.1 var(--display,system-ui)}.flc p{margin:8px 0 14px}' +
    '.flc a{display:inline-block;padding:11px 18px;border-radius:999px;background:var(--copper,#A24F22);color:#fff;font-weight:600;text-decoration:none}.flc button{position:absolute;top:6px;right:6px;width:44px;height:44px;border:0;background:none;color:var(--muted,#566675);font:400 1.6rem/1 system-ui;cursor:pointer}.flc a:focus-visible,.flc button:focus-visible{outline:2px solid var(--copper,#A24F22);outline-offset:2px}';

  var el, taps = 0, last = -999, hide, tick, eye, since, first, left = 9000, over = false;

  /* Свободное место в полосе у нижнего края: обходим только видимые там элементы, собираем строки текста, значки и небольшие кнопки. */
  function taken() {
    var vh = innerHeight, vw = document.documentElement.clientWidth, top = vh - H, busy = [];
    (function walk(n) {
      for (var k = n.firstChild; k; k = k.nextSibling) {
        if (k.nodeType === 3) {
          if (!k.data.trim()) continue;
          var r = document.createRange(); r.selectNodeContents(k);
          for (var i = 0, a = r.getClientRects(); i < a.length; i++) add(a[i]);
        } else if (k.nodeType === 1 && k !== el && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(k.tagName)) {
          var b = k.getBoundingClientRect(), leaf = /^(svg|IMG|INPUT|SELECT|BUTTON|IFRAME|VIDEO|CANVAS)$/.test(k.tagName);
          if (b.width && b.height && (b.bottom < top - 6 || b.top > vh + 6) && getComputedStyle(k).display !== 'contents') continue;
          if (leaf || k.tagName === 'A' && b.height && b.height < 56 && b.width < 300) add(b); else walk(k);
        }
      }
    })(document.body);
    function add(b) { if (b.width > 1 && b.height > 1 && b.bottom > top && b.top < vh) busy.push([b.left - 6, b.right + 6]); }
    busy.sort(function (a, b) { return a[0] - b[0]; }); busy.push([vw - 6, vw]);
    return busy;
  }
  function spot() {
    var busy = taken(), x = 6, all = [], far = [];
    busy.forEach(function (b) { for (var s = x; s + W <= b[0]; s += 24) { all.push(s); if (Math.abs(s - last) > 90) far.push(s); } x = Math.max(x, b[1]); });
    var from = far.length ? far : all;
    return from.length ? from[Math.floor(Math.random() * from.length)] : null;
  }
  function busyPage() { var a = document.activeElement; return document.hidden || document.body.style.overflow === 'hidden' || document.documentElement.style.overflow === 'hidden' || a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); }
  /* Стоит 9 секунд на виду (считаем только видимое время, нажатие начинает отсчёт заново), всего не дольше минуты. */
  function down() { if (el.classList.contains('up')) left -= Date.now() - since; clearTimeout(hide); el.classList.remove('up'); }
  function come(wait) {
    clearTimeout(tick);
    tick = setTimeout(function () {
      if (over) return;
      var x = busyPage() ? null : spot();
      if (x === null) return come(1500);
      last = x; el.style.left = x + 'px'; el.classList.toggle('l', x > innerWidth / 2); el.classList.add('up');
      since = Date.now(); first = first || since; hide = setTimeout(end, Math.max(1500, Math.min(left, first + 60000 - since)));
    }, wait);
  }
  function end() { over = true; store('fl-done', '1'); clearTimeout(tick); clearTimeout(hide); clearInterval(eye); removeEventListener('scroll', moved); removeEventListener('resize', moved); down(); setTimeout(function () { el.remove(); }, 400); }
  function moved() { if (over) return; if (first && Date.now() - first > 60000) return end(); down(); come(500); }
  /* Пока стоит, следит, не сдвинулась ли страница под ним (шрифты, картинки, фильтры). */
  function watch() { if (!over && el.classList.contains('up') && taken().some(function (b) { return b[0] < last + W && b[1] > last; })) moved(); }

  function caught() {
    end();
    var d = document.createElement('div'); d.className = 'flc'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', T.h);
    d.innerHTML = '<i>' + bird + '</i><b>' + T.h + '</b><p>' + T.p + '</p><a href="' + (EN ? '/en' : '') + '/cyprus/guide/flamingo/">' + T.a + '</a><button type="button" aria-label="' + T.x + '">×</button>';
    document.body.appendChild(d);
    function close() { d.classList.remove('on'); removeEventListener('keydown', esc); setTimeout(function () { d.remove(); }, 500); }
    function esc(e) { if (e.key === 'Escape') close(); }
    d.querySelector('button').onclick = close; addEventListener('keydown', esc);
    d.offsetWidth; d.classList.add('on'); d.querySelector('a').focus({ preventScroll: true });
  }
  function start() {
    if (over || el) return;
    document.head.appendChild(css);
    el = document.createElement('button'); el.type = 'button'; el.className = 'flm'; el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<span>' + bird + '</span>';
    el.onclick = function () { if (++taps > 2) return caught(); down(); left = 9000; come(450 + Math.random() * 500); };
    document.body.appendChild(el); addEventListener('scroll', moved, { passive: true }); addEventListener('resize', moved); eye = setInterval(watch, 400);
    come(0);
  }
  /* 15 секунд с начала визита, даже если человек переходит между страницами. */
  var t0 = +store('fl-t') || Date.now(); store('fl-t', t0);
  setTimeout(function () { document.fonts && document.fonts.ready ? document.fonts.ready.then(start) : start(); }, test ? 600 : Math.max(4000, 15000 - (Date.now() - t0)));
})();
