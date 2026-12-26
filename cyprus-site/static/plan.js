/* «Мой план» (DEC-W161, W163): плашка внизу экрана, когда в плане что-то есть, и сердечки у «Главного» на главной странице.
   План хранится в браузере: cc-plan – список событий, cc-plan-e – когда они кончаются (прошедшие не считаем). На афише сердечки ставит сама страница и присылает событие cc-plan. */
(function () {
  var EN = document.documentElement.lang === 'en', HOME = !!document.getElementById('hp'), AF = (EN ? '/en' : '') + '/cyprus/afisha/';
  var get = function (k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }, set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Nicosia' }), HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3C5.7 15.6 3 12.4 3 8.9 3 6.2 5.1 4.2 7.7 4.2c1.7 0 3.3.9 4.3 2.4 1-1.5 2.6-2.4 4.3-2.4 2.6 0 4.7 2 4.7 4.7 0 3.5-2.7 6.7-9 11.4z"/></svg>';
  var css = document.createElement('style');
  css.textContent = '.pbar{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translate(-50%,160%);z-index:13;display:flex;align-items:center;gap:10px;box-sizing:border-box;max-width:calc(100vw - 24px);padding:7px 7px 7px 18px;border-radius:999px;background:#13263B;color:#fff;box-shadow:0 0 0 2px #fff,0 8px 28px rgba(19,38,59,.32);font:600 .98rem var(--body,system-ui);white-space:nowrap;visibility:hidden;transition:transform .28s cubic-bezier(.2,.9,.3,1.15),visibility 0s .28s}'
    + '.pbar.on{transform:translate(-50%,0);visibility:visible;transition:transform .28s cubic-bezier(.2,.9,.3,1.15)}.pbar svg{width:20px;height:20px;fill:#F06A9B;flex:none}.pbar.hit svg{animation:pbh .45s ease-out}.pbar a{display:inline-flex;align-items:center;min-height:42px;box-sizing:border-box;padding:8px 18px;border-radius:999px;background:#AD2E68;color:#fff;text-decoration:none}.pbar a:focus-visible{outline:2px solid #fff;outline-offset:-4px}'
    + '@keyframes pbh{40%{transform:scale(1.5)}}@media (prefers-reduced-motion:reduce){.pbar,.pbar.on{transition:none}.pbar.hit svg{animation:none}}'
    + (HOME ? '#hp li{position:relative}#hp .k{padding-right:40px}#hp .hv{position:absolute;right:6px;top:7px;width:44px;height:44px;border:0;background:none;padding:0;display:grid;place-items:center;cursor:pointer}#hp .hv svg{width:22px;height:22px;fill:none;stroke:#8FA0AC;stroke-width:1.8}#hp .hv[aria-pressed="true"] svg{fill:#AD2E68;stroke:#AD2E68}#hp .hv:hover svg{stroke:#AD2E68}#hp .hv:focus-visible{outline:2px solid var(--copper);outline-offset:-4px;border-radius:12px}' : '');
  document.head.appendChild(css);
  var bar = document.createElement('div'), txt = document.createElement('span'), go = document.createElement('a'), old = -1;
  bar.className = 'pbar'; bar.setAttribute('role', 'status'); bar.innerHTML = HEART; go.href = AF + '?plan=my'; go.textContent = EN ? 'Open' : 'Открыть'; bar.appendChild(txt); bar.appendChild(go); document.body.appendChild(bar);
  function show(n, off) {
    txt.textContent = (EN ? 'In my plan: ' : 'В плане: ') + n; bar.classList.toggle('on', n > 0 && !off);
    if (old >= 0 && n > old) { bar.classList.remove('hit'); void bar.offsetWidth; bar.classList.add('hit'); } old = n;
  }
  var plan = get('cc-plan', []), ends = get('cc-plan-e', {}), alive = function () { return plan.filter(function (id) { return !ends[id] || ends[id] >= today; }).length; };
  document.addEventListener('cc-plan', function (e) { show(e.detail.n, e.detail.off); });
  go.addEventListener('click', function (e) { var v = document.getElementById('v-plan'); if (v && location.pathname === AF) { e.preventDefault(); v.click(); } });
  if (HOME) {
    document.querySelectorAll('#hp li').forEach(function (li) {
      var id = li.dataset.id, b = document.createElement('button'), draw = function () { var on = plan.indexOf(id) >= 0; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? (EN ? 'Remove from plan' : 'Убрать из плана') : (EN ? 'Add to plan' : 'Добавить в план')); };
      if (!id) return; b.type = 'button'; b.className = 'hv'; b.innerHTML = HEART; draw(); li.appendChild(b);
      b.addEventListener('click', function () { var i = plan.indexOf(id); if (i >= 0) plan.splice(i, 1); else { plan.push(id); ends[id] = li.dataset.end; } set('cc-plan', plan); set('cc-plan-e', ends); draw(); show(alive()); });
    });
    show(alive());
  } else if (window.__ccPlan) show(window.__ccPlan.n, window.__ccPlan.off);
})();
