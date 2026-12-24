import { check, MAX } from "./filter.js";

const $ = id => document.getElementById(id);
const P = window.PEOPLE, C = window.CREDITS || {}, IMG = window.IMG;
const DAY = 864e5, SHOW_FROM = 10; // a count is shown once this many candles burn
const KINDS = { all: "All", music: "Music", film: "Film", word: "Books", stage: "Art and stage", science: "Science", sport: "Sport", recent: "Lost recently" };
const RECENT = new Date().getFullYear() - 1; // this year and last year
const MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const norm = s => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").toLowerCase();
const long = iso => { const [y, m, d] = iso.split("-"); return `${MON[m - 1]} ${+d}, ${y}`; };
const years = p => `${p.born.slice(0, 4)}–${p.died.slice(0, 4)}`;
const byId = new Map(P.map(p => [p.id, p]));

/* This browser's memory */
const mem = {};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? {}; } catch { return mem[k] || {}; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const litUntil = id => { const t = store.get("lights")[id]; return t && t + DAY > Date.now() ? t + DAY : 0; };

/* Server. Without one (preview, file on disk) everything stays in this browser. */
let online = false, lights = {};
async function call(path, data) {
  const r = await fetch("/api/" + path, data && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error), { said: true });
  return j;
}
async function light(id) {
  const l = store.get("lights"); l[id] = Date.now(); store.set("lights", l); refresh(id);
  if (online) try { lights[id] = (await call("lights", { person: id })).n; refresh(id); } catch {}
}

const candle = `<svg class="cn" viewBox="0 0 22 34" aria-hidden="true"><rect class="wax" x="6" y="18" width="10" height="15" rx="1"/><path class="wick" d="M11 18v-4"/><g class="fl"><g class="in"><path fill="#ff9d1e" d="M11 0c1 5 5.500 7 5.500 11.200A5.500 5.500 0 0 1 11 16.500a5.500 5.500 0 0 1-5.500-5.300C5.500 7 10 5 11 0Z"/><path fill="#fff1b8" d="M11 7c.6 2.500 2.600 3.500 2.600 5.700a2.600 2.600 0 0 1-5.200 0C8.400 10.500 10.400 9.500 11 7Z"/></g></g></svg>`;
const countText = id => (lights[id] || 0) >= SHOW_FROM ? `${lights[id].toLocaleString("en")} lit today` : "";
const lightLabel = id => litUntil(id) ? "Your candle is lit" : "Light a candle";
const lightBtn = id => `<button class="light" type="button" data-light="${id}" aria-pressed="${!!litUntil(id)}">${candle}<span><span class="lb">${lightLabel(id)}</span><small class="n">${countText(id)}</small></span></button>`;
const photo = (p, alt = "") => C[p.id] ? `<img src="${IMG?.[p.id] || `img/${p.id}.jpg`}" alt="${alt}" width="400" height="500" loading="lazy">` : `<span class="noimg" aria-hidden="true">${esc(p.name.split(" ").map(w => w[0]).join(""))}</span>`;

/* Links go only to YouTube, IMDb and Wikipedia */
const S = encodeURIComponent;
const yt = q => ["YouTube", `https://www.youtube.com/results?search_query=${S(q)}`];
const wiki = t => ["Wikipedia", `https://en.wikipedia.org/wiki/${S(t.replaceAll(" ", "_"))}`];
const imdb = i => i ? [["IMDb", `https://www.imdb.com/${i.startsWith("tt") ? "title" : "name"}/${i}/`]] : [];
function ways(p) {
  const s = (p.listen || []).map(([t, a]) => ({ v: "Play", t, links: [yt(`${a} ${t}`)] }));
  const w = (p.watch || []).map(([t, y, i]) => ({ v: "Watch", t, note: y, links: i ? [...imdb(i), yt(`${t} ${y} trailer`)] : [yt(t.includes(p.name.split(" ").pop()) ? t : `${p.name} ${t}`)] }));
  const r = (p.read || []).map(([t, page]) => ({ v: "Read", t, links: [wiki(page)] }));
  const life = [{ v: "Learn", t: "Life story", links: [wiki(p.wiki), ...imdb(p.imdb)] }];
  return [["Listen", s], ["Watch", w], ["Read", r], ["Learn", life]].filter(x => x[1].length);
}

/* Days of memory */
function upcoming() {
  const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  return P.flatMap(p => ["died", "born"].map(type => {
    const [y, m, d] = p[type].split("-").map(Number);
    let year = n.getFullYear(), t = Date.UTC(year, m - 1, d);
    if (t < today) t = Date.UTC(++year, m - 1, d);
    return { p, type, date: `${MON[m - 1]} ${d}`, left: Math.round((t - today) / DAY), n: year - y };
  })).sort((a, b) => a.left - b.left);
}
function drawSoon() {
  const list = upcoming().slice(0, 4), n = new Date(), serial = Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / DAY);
  const when = l => l === 0 ? "today" : l === 1 ? "tomorrow" : `in ${l} days`;
  const what = e => !e.n ? "Died today" : `${e.type === "born" ? "Born" : "Died"} ${e.n} year${e.n === 1 ? "" : "s"} ago`;
  const [f, ...rest] = list, all = ways(f.p).filter(x => x[0] !== "Learn").flatMap(x => x[1]), pick = all[serial % all.length];
  $("soon-h").textContent = f.left === 0 ? `Today, ${f.date}` : "Coming up";
  $("soon").innerHTML = rest.reverse().map(e => `<button class="slip" type="button" data-open="${e.p.id}"><span class="name">${esc(e.p.name)}</span><b>${e.date}</b><small>${what(e)}</small><small>${when(e.left)}</small></button>`).join("")
    + `<div class="slip top"><button type="button" data-open="${f.p.id}">${photo(f.p)}<span><span class="name">${esc(f.p.name)}</span><b>${f.date}, ${when(f.left)}</b><small>${what(f)}</small></span></button>`
    + (pick ? `<p>For tonight: ${pick.v.toLowerCase()} <a href="${esc(pick.links[0][1])}" target="_blank" rel="noopener">${esc(pick.t)}</a></p>` : "") + `</div>`;
}

/* Catalogue */
let kind = "all";
const last = p => norm(p.name.split(" ").pop());
const sorted = [...P].sort((a, b) => last(a).localeCompare(last(b)) || a.name.localeCompare(b.name));
const hay = new Map(P.map(p => [p.id, norm([p.name, p.who, ...["listen", "watch", "read"].flatMap(k => (p[k] || []).map(x => k === "listen" ? x.join(" ") : x[0]))].join(" "))]));
$("kinds").innerHTML = Object.entries(KINDS).map(([k, v]) => `<button type="button" data-kind="${k}" aria-pressed="${k === kind}">${v}</button>`).join("");
function drawGrid() {
  const words = norm($("q").value).split(/\s+/).filter(Boolean);
  const list = sorted.filter(p => (kind === "all" || p.kind === kind || kind === "recent" && p.died >= `${RECENT}`) && words.every(w => hay.get(p.id).includes(w)));
  if (kind === "recent") list.sort((a, b) => b.died.localeCompare(a.died));
  $("count").textContent = `${list.length} card${list.length === 1 ? "" : "s"}`;
  $("grid").innerHTML = list.map(p => `<article class="c ${litUntil(p.id) ? "lit" : ""}" data-card="${p.id}">
    <button class="open" type="button" data-open="${p.id}">${photo(p)}<span class="name">${esc(p.name)}</span><span class="yrs">${years(p)}</span></button>${lightBtn(p.id)}</article>`).join("")
    || `<p class="empty">No card matches yet. Check the spelling or choose "All".</p>`;
}

/* Open card */
const untilText = id => { const t = litUntil(id); if (!t) return "It will burn for 24 hours."; const d = new Date(t); return `Burns until ${d.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" })}, ${MON[d.getMonth()]} ${d.getDate()}.`; };
let current = null;
function openCard(id) {
  const p = byId.get(id); if (!p) return;
  current = id;
  const draft = store.get("drafts")[id] || "";
  $("card").innerHTML = `<div class="bar"><button type="button" data-copy>Copy link</button><button type="button" data-close>Close</button></div><div class="d">
    <div class="side ${litUntil(id) ? "lit" : ""}" data-card="${id}">${photo(p, esc(p.name))}${lightBtn(id)}<p class="until">${untilText(id)}</p></div>
    <div class="body"><h2 id="d-name">${esc(p.name)}</h2>
      <p class="meta">${esc(p.who)}<br>${long(p.born)} – ${long(p.died)}</p>
      <p class="about">${esc(p.about)}</p>
      <div class="how"><h3>Ways to remember</h3><button type="button" data-pick>Choose for me</button></div>
      ${ways(p).map(([title, items]) => `<section class="way"><h4>${title}</h4><ul>${items.map(x => `<li><span>${esc(x.t)}${x.note ? ` <small>${esc(x.note)}</small>` : ""}</span><div>${x.links.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(x.t)}: ${n}">${n}</a>`).join("")}</div></li>`).join("")}</ul></section>`).join("")}
      <section class="words"><h3>Words from visitors</h3><div id="words"></div>
        <form id="say"><label for="note">What did this person give you?</label><textarea id="note" maxlength="${MAX}" placeholder="A song from a road trip, a film you saw with your dad">${esc(draft)}</textarea>
        <label for="who">Your name, if you like</label><input id="who" maxlength="40" autocomplete="given-name"><button class="btn main">Send</button><p id="said" role="status"></p></form></section>
    </div></div>`;
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0;
  drawWords(id);
}
async function drawWords(id) {
  let list = [];
  if (online) try { list = await call("words?person=" + id); } catch {} else list = store.get("words")[id] || [];
  if (current !== id) return;
  $("words").innerHTML = list.map(w => `<blockquote><p>${esc(w.text)}</p>${w.name ? `<footer>${esc(w.name)}</footer>` : ""}</blockquote>`).join("") || `<p class="none">No one has written yet. You can be the first.</p>`;
}
async function say() {
  const id = current, text = $("note").value.trim(), name = $("who").value.trim(), btn = $("say").querySelector("button"), out = m => { if (current === id) $("said").textContent = m; };
  const why = check(text, name); if (why) return out(why);
  btn.disabled = true;
  try {
    if (online) { await call("words", { person: id, text, name }); out("Thank you. A person will read it, then it will appear here."); }
    else { const w = store.get("words"); (w[id] ||= []).unshift({ text, name, at: Date.now() }); store.set("words", w); drawWords(id); out("Saved in this browser. Only you can see it."); }
    const d = store.get("drafts"); delete d[id]; store.set("drafts", d); if (current === id) $("note").value = "";
  } catch (e) { out(e.said ? e.message : "It did not send. Check your connection and try again."); }
  btn.disabled = false;
}
function refresh(id) {
  document.querySelectorAll(`[data-card="${id}"]`).forEach(el => {
    el.classList.toggle("lit", !!litUntil(id));
    const b = el.querySelector(".light");
    b.setAttribute("aria-pressed", !!litUntil(id));
    b.querySelector(".lb").textContent = lightLabel(id);
    b.querySelector(".n").textContent = countText(id);
    const u = el.querySelector(".until"); if (u) u.textContent = untilText(id);
  });
}
const go = id => { if (location.hash === "#" + id) openCard(id); else location.hash = id; };
function route() { const id = location.hash.slice(1); if (byId.has(id)) openCard(id); else if ($("dlg").open) $("dlg").close(); }

document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  const d = b.dataset;
  if (d.open) go(d.open);
  else if (d.light) { if (!litUntil(d.light)) light(d.light); }
  else if (d.kind) { kind = d.kind; $("kinds").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x.dataset.kind === kind)); drawGrid(); }
  else if (b.id === "random") go(P[Math.floor(Math.random() * P.length)].id);
  else if ("close" in d) $("dlg").close();
  else if ("pick" in d) {
    const old = $("card").querySelector(".pick"), next = [...$("card").querySelectorAll(".way li")].filter(x => x !== old), li = next[Math.floor(Math.random() * next.length)];
    if (!li) return;
    old?.classList.remove("pick"); li.classList.add("pick"); li.scrollIntoView({ block: "nearest" });
    li.querySelector("a").focus({ preventScroll: true });
  }
  else if ("copy" in d) navigator.clipboard?.writeText(location.href).then(() => b.textContent = "Link copied", () => b.textContent = "Copy it from the address bar");
});
document.addEventListener("submit", e => { if (e.target.id === "say") { e.preventDefault(); say(); } });
$("dlg").addEventListener("click", e => { if (e.target === $("dlg")) $("dlg").close(); });
$("dlg").addEventListener("close", () => { if (location.hash === "#" + current) history.replaceState(null, "", location.pathname + location.search); current = null; });
document.addEventListener("input", e => {
  if (e.target.id === "q") drawGrid();
  if (e.target.id === "note" && current) { const n = store.get("drafts"); n[current] = e.target.value; store.set("drafts", n); }
});
addEventListener("hashchange", route);

async function sync() {
  try { lights = await call("lights"); online = true; } catch { return; }
  P.forEach(p => refresh(p.id));
}
$("credits").innerHTML = sorted.filter(p => C[p.id]).map(p => `<li>${esc(p.name)}: <a href="${esc(C[p.id].src)}" target="_blank" rel="noopener">${esc(C[p.id].author)}</a>, ${esc(C[p.id].lic)}</li>`).join("");
drawSoon(); drawGrid();
if (!window.PREVIEW) await sync();
if (!online) $("how").textContent = "This is a preview: candles and words are kept only in your browser.";
route();
setInterval(() => { if (online && !document.hidden) sync(); else P.forEach(p => refresh(p.id)); }, 60000);
