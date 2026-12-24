{
const $ = id => document.getElementById(id);
const P = window.PEOPLE, C = window.CREDITS || {};
const DAY = 864e5;
const KINDS = { all: "Все", music: "Музыка", film: "Кино", stage: "Сцена", word: "Слово", science: "Космос и наука" };
const MON = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
const norm = s => s.toLowerCase().replace(/ё/g, "е");
const human = iso => { const [y, m, d] = iso.split("-"); return `${+d} ${MON[m - 1]} ${y}`; };
const years = p => `${p.born.slice(0, 4)}–${p.died.slice(0, 4)}`;

/* Хранилище. Для общего счётчика огоньков замените light/isLit запросом к серверу. */
const mem = {};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? {}; } catch { return mem[k] || {}; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const litUntil = id => { const t = store.get("kp-lights")[id]; return t && t + DAY > Date.now() ? t + DAY : 0; };
const light = id => { const l = store.get("kp-lights"); l[id] = Date.now(); store.set("kp-lights", l); refresh(id); };

const candle = `<svg class="cn" viewBox="0 0 22 34" aria-hidden="true"><rect class="wax" x="6" y="18" width="10" height="15" rx="1"/><path class="wick" d="M11 18v-4"/><g class="fl"><g class="in"><path fill="#ff9d1e" d="M11 0c1 5 5.500 7 5.500 11.200A5.500 5.500 0 0 1 11 16.500a5.500 5.500 0 0 1-5.500-5.300C5.500 7 10 5 11 0Z"/><path fill="#fff1b8" d="M11 7c.6 2.500 2.600 3.500 2.600 5.700a2.600 2.600 0 0 1-5.200 0C8.400 10.500 10.400 9.500 11 7Z"/></g></g></svg>`;
const lightLabel = id => litUntil(id) ? "Огонёк горит" : "Зажечь огонёк";
const lightBtn = id => `<button class="light" type="button" data-light="${id}" aria-pressed="${!!litUntil(id)}">${candle}<span>${lightLabel(id)}</span></button>`;
const photo = (p, alt = "") => `<img src="img/${p.id}.jpg" alt="${alt}" width="400" height="500">`;

/* Ближайшие даты */
function upcoming() {
  const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  return P.flatMap(p => ["born", "died"].map(type => {
    const [y, m, d] = p[type].split("-").map(Number);
    let year = n.getFullYear(), t = Date.UTC(year, m - 1, d);
    if (t < today) t = Date.UTC(++year, m - 1, d);
    return { p, type, date: `${d} ${MON[m - 1]}`, left: Math.round((t - today) / DAY), n: year - y };
  })).sort((a, b) => a.left - b.left).slice(0, 4);
}
function drawSoon() {
  const when = l => l === 0 ? "сегодня" : l === 1 ? "завтра" : `через ${l} ${plural(l, "день", "дня", "дней")}`;
  const what = e => { const y = `${e.n} ${plural(e.n, "год", "года", "лет")}`; return e.type === "born" ? `${y} со дня рождения` : `${y} без ${e.p.gen || "него"}`; };
  $("soon").innerHTML = upcoming().reverse().map((e, i, a) => i === a.length - 1
    ? `<button class="slip" type="button" data-open="${e.p.id}">${photo(e.p)}<span><span class="name">${esc(e.p.first)} ${esc(e.p.last)}</span><b>${e.date}, ${when(e.left)}</b><small>${what(e)}</small></span></button>`
    : `<button class="slip" type="button" data-open="${e.p.id}"><span class="name">${esc(e.p.first)} ${esc(e.p.last)}</span><b>${e.date}</b><small>${what(e)}</small><small>${when(e.left)}</small></button>`).join("");
}

/* Каталог */
let kind = "all";
const sorted = [...P].sort((a, b) => a.last.localeCompare(b.last, "ru"));
const hay = new Map(P.map(p => [p.id, norm([p.first, p.last, p.who, ...["listen", "watch", "read", "visit"].flatMap(k => (p[k] || []).flat())].join(" "))]));
function drawKinds() {
  $("kinds").innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${v}</button>`).join("");
}
function drawGrid() {
  const words = norm($("q").value).split(/\s+/).filter(Boolean);
  const list = sorted.filter(p => (kind === "all" || p.kind === kind) && words.every(w => hay.get(p.id).includes(w)));
  $("count").textContent = `${list.length} ${plural(list.length, "карточка", "карточки", "карточек")}`;
  $("grid").innerHTML = list.map(p => `<article class="c ${litUntil(p.id) ? "lit" : ""}" data-card="${p.id}">
    <button class="open" type="button" data-open="${p.id}">${photo(p)}<span class="name">${esc(p.last)} ${esc(p.first)}</span><span class="yrs">${years(p)}</span></button>${lightBtn(p.id)}</article>`).join("")
    || `<p class="empty">Такой карточки пока нет. Проверьте написание или выберите раздел "Все".</p>`;
}

/* Открытая карточка */
const S = encodeURIComponent;
const yt = q => ["YouTube", `https://www.youtube.com/results?search_query=${S(q)}`];
const WAYS = {
  listen: ["Послушать", (p, [t, a]) => [["Яндекс Музыка", `https://music.yandex.ru/search?text=${S(a + " " + t)}`], yt(`${a} ${t}`)]],
  watch: ["Посмотреть", (p, [t, n]) => /концерт|запись/.test(n) ? [yt(`${p.first} ${p.last} ${t}`)] : [["Кинопоиск", `https://www.kinopoisk.ru/index.php?kp_query=${S(t)}`], yt(`${t} ${n.match(/\d{4}/)?.[0] || ""}`)]],
  read: ["Почитать", (p, [t]) => [["Литрес", `https://www.litres.ru/search/?q=${S(p.last + " " + t)}`]]],
  visit: ["Приехать", (p, [, q]) => [["Яндекс Карты", `https://yandex.ru/maps/?text=${S(q)}`], ["Google", `https://www.google.com/maps/search/?api=1&query=${S(q)}`]]]
};
const untilText = id => { const t = litUntil(id); if (!t) return "Будет гореть сутки."; const d = new Date(t); return `Горит до ${String(d.getHours()).padStart(2, 0)}:${String(d.getMinutes()).padStart(2, 0)}, ${d.getDate()} ${MON[d.getMonth()]}.`; };
let current = null;
function openCard(id) {
  const p = P.find(x => x.id === id); if (!p) return;
  current = id;
  $("card").innerHTML = `<div class="bar"><button type="button" data-copy>Скопировать ссылку</button><button type="button" data-close>Закрыть</button></div><div class="d">
    <div class="side ${litUntil(id) ? "lit" : ""}" data-card="${id}">${photo(p, esc(`${p.first} ${p.last}`))}${lightBtn(id)}<p class="until">${untilText(id)}</p>
      <div class="words"><label for="note">Сказать пару слов</label><textarea id="note" maxlength="600" placeholder="За что вы благодарны этому человеку"></textarea><p class="hint">Сохраняется сразу, видно только вам.</p></div></div>
    <div class="body">
      <h2 id="d-name">${esc(p.first)} ${esc(p.last)}</h2>
      <p class="meta">${esc(p.who)}<br>${human(p.born)} – ${human(p.died)}</p>
      <p class="about">${esc(p.about)}</p>
      <div class="how"><h3>Как почтить память</h3><button type="button" data-pick>Выбрать за меня</button></div>
      ${Object.entries(WAYS).filter(([k]) => p[k]).map(([k, [title, links]]) => `<section class="way"><h4>${title}</h4><ul>${p[k].map(it => `<li><span>${esc(it[0])}${k === "watch" || k === "read" ? ` <small>${esc(it[1])}</small>` : ""}</span><div>${links(p, it).map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(it[0])}: ${n}">${n}</a>`).join("")}</div></li>`).join("")}</ul></section>`).join("")}
    </div></div>`;
  $("note").value = store.get("kp-notes")[id] || "";
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0;
}
function refresh(id) {
  document.querySelectorAll(`[data-card="${id}"]`).forEach(el => {
    el.classList.toggle("lit", !!litUntil(id));
    const b = el.querySelector(".light");
    b.setAttribute("aria-pressed", !!litUntil(id));
    b.lastElementChild.textContent = lightLabel(id);
    const u = el.querySelector(".until"); if (u) u.textContent = untilText(id);
  });
}
const go = id => { if (location.hash === "#" + id) openCard(id); else location.hash = id; };
function route() {
  const id = location.hash.slice(1);
  if (P.some(p => p.id === id)) openCard(id); else if ($("dlg").open) $("dlg").close();
}

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.open) go(d.open);
  else if (d.light) { if (!litUntil(d.light)) light(d.light); }
  else if (d.kind) { kind = d.kind; $("kinds").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.kind === kind)); drawGrid(); }
  else if (b.id === "random") go(P[Math.floor(Math.random() * P.length)].id);
  else if ("close" in d) $("dlg").close();
  else if ("pick" in d) {
    const all = [...$("card").querySelectorAll(".way li")], old = $("card").querySelector(".pick");
    const next = all.filter(x => x !== old), li = next[Math.floor(Math.random() * next.length)];
    old?.classList.remove("pick"); li.classList.add("pick"); li.scrollIntoView({ block: "nearest" });
    li.querySelector("a").focus({ preventScroll: true });
  }
  else if ("copy" in d) navigator.clipboard?.writeText(location.href).then(() => b.textContent = "Ссылка скопирована", () => b.textContent = "Скопируйте адрес страницы");
});
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) $("dlg").close(); });
$("dlg").addEventListener("close", () => { if (location.hash === "#" + current) history.replaceState(null, "", location.pathname + location.search); current = null; });
document.addEventListener("input", e => {
  if (e.target.id === "q") drawGrid();
  if (e.target.id === "note" && current) { const n = store.get("kp-notes"); n[current] = e.target.value; store.set("kp-notes", n); }
});
addEventListener("hashchange", route);
setInterval(() => P.forEach(p => refresh(p.id)), 60000);

$("credits").innerHTML = sorted.filter(p => C[p.id]).map(p => `<li>${esc(p.last)}: <a href="${esc(C[p.id].src)}" target="_blank" rel="noopener">${esc(C[p.id].author || "автор не указан")}</a>, ${esc(C[p.id].lic)}</li>`).join("");
drawSoon(); drawKinds(); drawGrid(); route();
}
