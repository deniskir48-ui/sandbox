import { check, checkName, norm, MAX } from "./filter.js";
import { look } from "./look.js";
import { TOP, shop, CRAFTS, WALL } from "./houses.js";
import { keepsake, story } from "./keepsakes.js";
import { furnish, poster, trinket } from "./decor.js";
import { weather, catSitting, catAsleep, smoke, toggleSound, room as soundIn, hush, pet } from "./cosy.js";

const $ = id => document.getElementById(id);
const P = window.PEOPLE, C = window.CREDITS || {}, IMG = window.IMG, V = window.VIDEOS || {};
const DAY = 864e5, SHOW_FROM = 10; // a count is shown once this many lights are on
const KINDS = { music: "Music", film: "Film", word: "Books", stage: "Art and stage", science: "Science", sport: "Sport" };
const MON = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const long = iso => { const [y, m, d] = iso.split("-"); return `${MON[m - 1]} ${+d}, ${y}`; };
const years = p => `${p.born.slice(0, 4)}–${p.died.slice(0, 4)}`;
const byId = new Map(P.map(p => [p.id, p]));
/* Addresses: /p/david-bowie and /year/1977 on the site, #david-bowie in the preview */
const HASH = !!window.PREVIEW, HOME = document.title.includes("|") ? "A Light Still On" : document.title;
const href = id => HASH ? `#${id}` : `/p/${id}`;

/* This browser's memory */
const mem = {};
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) ?? mem[k] ?? {}; } catch { return mem[k] || {}; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const litUntil = id => { const t = store.get("lights")[id]; return t && t + DAY > Date.now() ? t + DAY : 0; };

/* Server. Without one (preview, file on disk) everything stays in this browser. */
let online = false, lights = {}, ready = Promise.resolve(); // the page does not wait for the server, only what a visitor does waits for it
async function call(path, data) {
  const r = await fetch("/api/" + path, data && { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error), { said: true });
  return j;
}
let sent = Promise.resolve(); // one request at a time, so quick pulls arrive in order
const rank = {}; // which one you were today
function light(id, on) {
  const l = store.get("lights"); if (on) { l[id] = Date.now(); rank[id] = lights[id] = (lights[id] || 0) + 1; } else { delete l[id]; if (lights[id]) lights[id]--; }
  store.set("lights", l); refresh(id);
  if (!window.PREVIEW) sent = sent.then(async () => { await ready; if (online) try { const { n } = await call("lights", { person: id, on }); lights[id] = n; if (on) rank[id] = n; refresh(id); drawCount(); } catch {} });
}

const photo = (p, alt = "") => C[p.id] ? `<img src="${IMG?.[p.id] || `${HASH ? "" : "/"}img/${p.id}.jpg`}" alt="${alt}" width="400" height="500" loading="lazy">` : `<span class="noimg" aria-hidden="true">${esc(p.name.split(" ").map(w => w[0]).join(""))}</span>`;

/* Links go only to YouTube, IMDb and Wikipedia */
const S = encodeURIComponent;
const yt = q => ["YouTube", `https://www.youtube.com/results?search_query=${S(q)}`];
const wiki = t => ["Wikipedia", `https://en.wikipedia.org/wiki/${S(t.replaceAll(" ", "_"))}`];
const imdb = i => i ? [["IMDb", `https://www.imdb.com/${i.startsWith("tt") ? "title" : "name"}/${i}/`]] : [];
function ways(p) {
  const s = (p.listen || []).map(([t, a]) => ({ v: "Play", t, video: V[p.id]?.[t], links: [V[p.id]?.[t] ? ["YouTube", `https://www.youtube.com/watch?v=${V[p.id][t]}`] : yt(`${a} ${t}`)] }));
  const w = (p.watch || []).map(([t, y, i]) => ({ v: "Watch", t, note: y, links: i ? [...imdb(i), yt(`${t} ${y} trailer`)] : [yt(t.includes(p.name.split(" ").pop()) ? t : `${p.name} ${t}`)] }));
  const r = (p.read || []).map(([t, page]) => ({ v: "Read", t, links: [wiki(page)] }));
  const life = [{ v: "Learn", t: "Life story", links: [wiki(p.wiki), ...imdb(p.imdb)] }];
  return [["Listen", s], ["Watch", w], ["Read", r], ["Learn", life]].filter(x => x[1].length);
}

/* Days of memory */
function upcoming() {
  const n = new Date(), today = Date.UTC(n.getFullYear(), n.getMonth(), n.getDate());
  return P.flatMap(p => (p.diedAbout ? ["born"] : ["died", "born"]).map(type => {
    const [y, m, d] = p[type].split("-").map(Number);
    let year = n.getFullYear(), t = Date.UTC(year, m - 1, d);
    if (t < today) t = Date.UTC(++year, m - 1, d);
    return { p, type, date: `${MON[m - 1]} ${d}`, left: Math.round((t - today) / DAY), n: year - y };
  })).sort((a, b) => a.left - b.left);
}
const when = l => l === 0 ? "today" : l === 1 ? "tomorrow" : `in ${l} days`;
const what = e => !e.n ? "Died today" : `${e.type === "born" ? "Born" : "Died"} ${e.n} year${e.n === 1 ? "" : "s"} ago`;
const soon = upcoming(), WEEK = new Set(soon.filter(e => e.left <= 3 || e.left >= 362).map(e => e.p.id));
const isLit = id => litUntil(id) || lights[id] > 0 || WEEK.has(id); // around their own day the window is lit by itself
function drawDays() {
  const by = new Map(); for (const e of soon) { if (!by.has(e.date) && by.size === 8) break; if (!by.has(e.date)) by.set(e.date, []); by.get(e.date).push(e); }
  const row = e => `<a href="${href(e.p.id)}" data-open="${e.p.id}">${photo(e.p)}<span><b>${esc(e.p.name)}</b>${what(e)}</span></a>`;
  $("days").innerHTML = [...by].map(([date, l]) => { const [m, d] = date.split(" "); return `<li><h3>${m}<strong>${d}</strong><small>${when(l[0].left)}</small></h3>${l.slice(0, 3).map(row).join("")}${l.length > 3 ? `<details><summary>${l.length - 3} more</summary>${l.slice(3).map(row).join("")}</details>` : ""}</li>`; }).join("");
}

/* One rule for the whole city: a street is a year, a house is a craft, a window is a person.
   You walk a decade at a time, and a sign on the corner says which street begins. Everyone before 1950 lives in the old town. */
const surname = p => p.name.split(" ").pop(), key = p => norm(surname(p));
const sorted = [...P].sort((a, b) => key(a).localeCompare(key(b)) || a.name.localeCompare(b.name));
const yearOf = p => +p.died.slice(0, 4);
const YOUNG = P.length < 450; // while the city is young a street is a decade, later every year gets its own (tools/pages.py counts the same way)
const streetOf = p => YOUNG && yearOf(p) < 1950 ? "old-town" : YOUNG || yearOf(p) < 1950 ? `${Math.floor(yearOf(p) / 10) * 10}s` : String(yearOf(p));
const streetName = s => s === "old-town" ? "Old town" : `${s} Street`;
const districtOf = s => !(parseInt(s) >= 1950) ? "old" : `${Math.floor(parseInt(s) / 10) * 10}s`;
const districtName = d => d === "old" ? "Old town" : `The ${d}`;
const hay = new Map(P.map(p => [p.id, norm([p.name, p.who, streetOf(p), yearOf(p), ...["listen", "watch", "read"].flatMap(k => (p[k] || []).map(x => k === "listen" ? x.join(" ") : x[0]))].join(" "))]));
const people = k => `${k} ${k === 1 ? "person" : "people"}`;
const STREETS = [...new Set(P.map(streetOf))].sort((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0)).map(k => ({ key: k, district: districtOf(k), people: sorted.filter(p => streetOf(p) === k) }));
const DISTRICTS = [...new Set(STREETS.map(s => s.district))];
let place = "tonight"; // "tonight", a craft, or a district

/* The skyline behind the street: a building for every year, a small window for every person */
function drawCity() { // empty windows wait for the people who move in later
  $("city").classList.toggle("village", YOUNG);
  $("city").innerHTML = DISTRICTS.map(d => { const l = STREETS.filter(s => s.district === d).flatMap(s => YOUNG ? CRAFTS.map(k => ({ key: s.key, craft: k, name: `${streetName(s.key)}, ${KINDS[k].toLowerCase()}`, people: s.people.filter(p => p.kind === k) })).filter(s => s.people.length) : { ...s, name: streetName(s.key) }); return `<button type="button" class="block" data-place="${d}" aria-label="${districtName(d)}, ${people(l.reduce((n, s) => n + s.people.length, 0))}"><span class="sky-row">${l.map((s, i) => { const c = s.people.length, w = c > 24 ? 5 : c > 8 ? 3 : 2, all = YOUNG ? Math.ceil(Math.max(c, 6 + i * 5 % 4 * 2) / w) * w : c; return `<span class="tower t${i % 4}" data-year="${s.key}" ${s.craft ? `data-craft="${s.craft}"` : ""} title="${s.name}: ${people(c)}" style="--c:${w}${s.craft ? `;--t:${WALL[s.craft]}` : ""}">${s.people.map(p => `<i data-win="${p.id}"></i>`).join("")}${`<i class="empty"></i>`.repeat(all - c)}</span>`; }).join("")}</span><span class="era">${d === "old" ? "Old town" : d}</span></button>`; }).join("");
  document.querySelectorAll("#city i").forEach(el => { el.classList.toggle("lit", !!isLit(el.dataset.win)); el.classList.toggle("mine", !!litUntil(el.dataset.win)); });
  $("city").scrollLeft = 1e5;
}

/* A street up close */
const glow = id => { const c = lights[id] || 0; return !isLit(id) ? 0 : c >= 200 ? 4 : c >= 50 ? 3 : c >= 10 ? 2 : 1; }; // the more visitors, the brighter
const pane = p => `<a class="win ${isLit(p.id) ? "lit" : ""} ${litUntil(p.id) ? "mine" : ""}" data-glow="${glow(p.id)}" href="${href(p.id)}" data-open="${p.id}" data-win="${p.id}"><i>${photo(p)}</i><span${p.name.length > 22 ? ' class="long"' : ""}>${esc(p.name)}<em class="vh">, your light is on</em></span></a>`; // others light the street around a window, only you light the face in it
const EVEN = ["#7a3438", "#2f5a52", "#93602c", "#46506e", "#8d4a37"];
const post = `<div class="post"></div>`;
const garden = `<svg class="garden" viewBox="0 0 170 210" aria-hidden="true"><path d="M48 210V120M122 210V140" stroke="#33241c" stroke-width="8"/><ellipse cx="48" cy="86" rx="42" ry="56" fill="#2c5346"/><ellipse cx="122" cy="116" rx="34" ry="44" fill="#386650"/><g class="snow" fill="#f6f1e6"><path d="M14 66q8-36 34-36t34 36q-10-12-18-6-8-10-17-2-9-8-17 2-8-4-16 6z"/><path d="M95 100q7-28 27-28t27 28q-8-9-14-4-7-8-13-1-7-7-13 1-7-4-14 4z"/><path d="M62 178q0-7 6-7h38q6 0 6 7z"/></g><path d="M62 178h50v7H62zM62 192h50v6H62z" fill="#8a5a34"/><path d="M68 185v25M106 185v25" stroke="#1a1f27" stroke-width="4"/></svg>`;
function house(part, title, note, k, n = 0) {
  const rows = part.length < 3 ? part.length : part.length > 10 && !YOUNG ? 3 : 2;
  const top = k ? TOP[k] + `<div class="roof r1"></div>` : `<div class="stackc">${smoke}</div><div class="roof r${n % 4}"></div>`;
  return `<section class="house" style="--w:${k ? WALL[k] : EVEN[n % 5]};--rows:${rows}" data-house="${k || ""}" aria-label="${esc(title)}, ${esc(note)}">${top}<div class="rows">${part.map(pane).join("")}</div><div class="shop"><b>${esc(title)}<small>${esc(note)}</small></b>${k && part.length > 6 ? shop(k, part, esc) : ""}<u></u></div></section>`;
}
function daily(list, k) { // the same pick for everyone all day, a new one tomorrow
  const d = new Date(), seed = d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate();
  const h = s => { let x = seed; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x ^ x >>> 15) >>> 0; };
  return [...list].sort((a, b) => h(a.id) - h(b.id)).slice(0, k);
}
function tonight() {
  const used = new Set(), take = l => l.filter(p => !used.has(p.id) && used.add(p.id));
  const week = take([...WEEK].map(id => byId.get(id))).slice(0, 10), mine = take(P.filter(p => litUntil(p.id))).slice(0, 10);
  const bright = P.filter(p => (lights[p.id] || 0) >= SHOW_FROM).sort((a, b) => lights[b.id] - lights[a.id]), loved = bright.length < 3 ? [] : take(bright).slice(0, 10); // no house for one
  const now = soon.filter(e => !e.left).map(e => `${esc(e.p.name)}'s`);
  const moved = take(P.filter(p => p.since && Date.now() - Date.parse(p.since) < 14 * DAY).sort((a, b) => b.since.localeCompare(a.since))).slice(0, 10);
  const wished = moved.find(p => store.get("asked")[p.id]);
  const dark = take(daily(P.filter(p => !isLit(p.id)), 10)), late = take([...P].sort((a, b) => b.died.localeCompare(a.died))).slice(0, 10);
  return [[week, "This is their week", now.length && now.length < 3 ? `Today is ${now.join(" and ")} day` : "The city glows for them, you light the window"], [mine, "Your lights", "They stay on for a day"], [moved, "Just moved in", wished ? `You asked for ${esc(wished.name)}, come and see` : "Their windows opened these days"], [loved, "Brightest tonight", "Most visitors in the last day"],
    [dark, "Nobody has come by yet", "Ten dark windows, new ones every day"], [late, "New in the city", "The last ones to leave us"]].filter(x => x[0].length).map((x, i) => house(x[0], x[1], x[2], "", i) + (i % 2 ? post + `<div class="step">${catSitting}</div>` : "")).join("");
}
/* People who are not in the city yet. A visitor can ask for a window; the owner sees who is asked for most (admin.html) */
let waiting = null; // names from the archive, loaded with the first search
const thanks = n => (online ? n > 1 ? `Thank you, you are the ${nth(n)} to ask.` : "Thank you, you are the first to ask." : "Thank you. It stays in your browser here.");
function absent(w, none) {
  const l = w.join("").length < 3 ? [] : (waiting || []).filter(([, n]) => { const h = norm(n); return w.every(x => h.includes(x)); }).slice(0, 8), asked = store.get("asked");
  if (l.length) return `<section class="house shut" style="--w:#4a4652;--rows:${l.length < 3 ? l.length : 2}" aria-label="Not moved in yet"><div class="roof r1"></div><div class="rows">${l.map(([id, n]) => `<button type="button" class="win" data-ask="${id}" ${asked[id] ? "disabled" : ""}><i><em>${asked[id] ? "asked" : "ask"}</em></i><span${n.length > 22 ? ' class="long"' : ""}>${esc(n)}</span></button>`).join("")}</div><div class="shop"><b>Not moved in yet<small role="status">Press a window to ask for it</small></b></div></section>`;
  if (!none) return "";
  const q = $("q").value.trim(), was = asked["?" + norm(q)];
  return `<div class="none"><b>No window by that name</b>${was ? `<p>${thanks(was)} New windows open little by little.</p>` : `<p>Check the spelling, or try a song, a film or a year. If someone is missing, tell us who.</p><form id="ask"><label for="whom">Whose window should be here?</label><div><input id="whom" maxlength="60" autocomplete="off" value="${/\d/.test(q) ? "" : esc(q)}"><button class="btn main">Ask for a window</button></div><p role="status"></p></form>`}<button class="btn" type="button" data-clear>Clear the search</button></div>`;
}
async function ask(data, key, out) { // answers true when it is written down
  await ready;
  try {
    const n = online ? (await call("ask", data)).n : 1, s = store.get("asked"); s[key] = n; store.set("asked", s); out(thanks(n)); return true;
  } catch (e) { out(e.said ? e.message : "It did not send. Check your connection and try again."); }
}
async function askWindow(b) {
  const out = m => b.closest(".house").querySelector("small").textContent = m; b.disabled = true;
  if (await ask({ person: b.dataset.ask }, b.dataset.ask, out)) b.querySelector("em").textContent = "asked"; else b.disabled = false;
}
async function askName(f) {
  const name = $("whom").value.trim(), p = f.querySelector("p"), btn = f.querySelector("button"), why = checkName(name); if (why) return p.textContent = why;
  btn.disabled = true;
  if (await ask({ name }, "?" + norm(name), m => p.textContent = m)) { p.textContent += " New windows open little by little."; f.classList.add("done"); } else btn.disabled = false;
}
const words = () => norm($("q").value).split(/\s+/).filter(Boolean);
const placeName = () => words().length ? "Search" : place === "tonight" ? "Tonight" : place === "mine" ? "Your lights" : KINDS[place] ? `${KINDS[place]}, through the years` : districtName(place);
const span = l => { const y = l.map(yearOf), a = Math.min(...y), b = Math.max(...y); return a === b ? a : `${a} to ${b}`; };
const corner = s => `<a class="corner" data-corner="${s.key}" ${HASH ? "" : `href="/year/${s.key}"`}>${s.key === "old-town" ? "<b>Old</b><span>Town</span>" : `<b>${s.key}</b><span>Street</span>`}</a>`;
const chunks = (l, k) => { const out = []; for (let i = 0; i < l.length; i += k) out.push(l.slice(i, i + k)); return out; };
function drawStreet(year) {
  const w = words(); let html;
  if (w.length) { const l = sorted.filter(p => w.every(x => hay.get(p.id).includes(x))); html = chunks(l, 10).map((h, i) => house(h, "Found", people(l.length), "", i)).join("") + absent(w, !l.length); }
  else if (place === "tonight") html = tonight();
  else if (place === "mine") html = chunks(P.filter(p => litUntil(p.id)), 10).map((h, i) => house(h, "Your lights", "They stay on for a day", "", i)).join("") || `<div class="none"><b>No lights of yours right now</b><p>Step into any room and pull the lamp cord.</p><button class="btn main" type="button" data-place="tonight">Back to tonight</button></div>`;
  else if (KINDS[place]) html = DISTRICTS.map((d, i) => [d, P.filter(p => p.kind === place && districtOf(streetOf(p)) === d).sort((a, b) => a.died.localeCompare(b.died))]).filter(x => x[1].length).map(([d, l], i) => chunks(l, 12).map(h => house(h, districtName(d), people(l.length), place)).join("") + (i % 2 ? post : "")).join("") + garden;
  else html = STREETS.filter(s => s.district === place).map((s, n) => corner(s) + CRAFTS.map(k => [k, s.people.filter(p => p.kind === k)]).filter(x => x[1].length).map(([k, h], i) => house([...h].sort((a, b) => a.died.localeCompare(b.died)), KINDS[k], YOUNG ? `${people(h.length)}, ${span(h)}` : people(h.length), k) + (YOUNG && i % 3 === 1 ? i % 2 ? post : garden : "")).join("") + (n % 3 === 1 ? garden : "")).join("") + garden;
  $("street").innerHTML = html;
  $("place").textContent = placeName();
  document.querySelectorAll("[data-walk]").forEach(b => b.hidden = $("street").scrollWidth <= $("street").clientWidth + 8); // nowhere to walk
  const c = year && document.querySelector(`[data-corner="${year}"]`);
  $("street").scrollLeft = c ? c.offsetLeft - 20 : 0;
  document.querySelectorAll("[data-place]").forEach(b => b.setAttribute("aria-pressed", !w.length && b.dataset.place === place));
  const i = DISTRICTS.indexOf(place);
  for (const [id, d] of [["prev", DISTRICTS[i - 1]], ["next", DISTRICTS[i + 1]]]) { const b = $(id); b.hidden = i < 0 || w.length > 0 || !d; if (d) { b.textContent = districtName(d); b.dataset.place = d; } }
}
$("kinds").innerHTML = `<button type="button" data-place="tonight">Tonight</button>` + Object.entries(KINDS).map(([k, v]) => `<button type="button" data-place="${k}">${v}</button>`).join("");
function drawCount() {
  const c = P.filter(p => isLit(p.id)).length, own = P.filter(p => litUntil(p.id)).length;
  const all = c === P.length ? "Every window in the city is glowing." : `${c} ${c === 1 ? "window is" : "windows are"} glowing, ${P.length - c} are dark.`;
  $("count").innerHTML = all + (own ? ` <button type="button" class="yours" data-place="mine">You lit ${own}</button>` : "");
}

/* The room */
const OBJ = {
  Listen: ["Records", `<svg viewBox="0 0 128 100"><rect x="6" y="54" width="116" height="40" rx="4" fill="#7d4a2c"/><rect x="6" y="54" width="116" height="8" fill="#a3683f"/><ellipse cx="54" cy="52" rx="42" ry="13" fill="#17171c"/><ellipse cx="54" cy="52" rx="27" ry="8" fill="none" stroke="#3d3d47"/><g><ellipse cx="54" cy="52" rx="12" ry="4" fill="#d9573f"/></g><path class="glint" d="M22 47q8-6 20-7M86 57q-8 6-20 7" stroke="#ffffff77" stroke-width="2" fill="none"/><path class="arm" d="M108 34v16L78 56" fill="none" stroke="#d8d3c8" stroke-width="4" stroke-linejoin="round"/><circle cx="108" cy="34" r="6" fill="#d8d3c8"/><circle cx="100" cy="78" r="5" fill="#e8c98e"/><circle cx="84" cy="78" r="5" fill="#e8c98e"/></svg>`],
  Watch: ["Television", `<svg viewBox="0 0 128 100"><path d="M46 4l18 20L88 2" fill="none" stroke="#2b2b30" stroke-width="3"/><rect x="8" y="22" width="112" height="68" rx="9" fill="#b5532f"/><rect x="16" y="30" width="72" height="52" rx="10" fill="#1d2a33"/><rect x="20" y="34" width="64" height="44" rx="8" fill="#9cc4c0"/><path d="M28 74l22-36h12L38 74z" fill="#c9e3de"/><circle cx="104" cy="42" r="7" fill="#f0d9ae"/><circle cx="104" cy="60" r="5" fill="#f0d9ae"/><path d="M97 74h14M97 79h14" stroke="#7d3218" stroke-width="2"/><path d="M26 90l-4 6M102 90l4 6" stroke="#2b2b30" stroke-width="5"/></svg>`],
  Read: ["Books", `<svg viewBox="0 0 128 100"><rect x="14" y="26" width="18" height="70" fill="#2f5a52"/><rect x="32" y="14" width="22" height="82" fill="#c14f3c"/><rect x="54" y="32" width="14" height="64" fill="#e0b04f"/><rect x="68" y="20" width="18" height="76" fill="#3c5478"/><path d="M88 28l16-4 14 70-16 3z" fill="#7a4a6a"/><path d="M36 26h14M36 31h14M72 32h10M17 38h12M57 44h8M57 48h8" stroke="#fff7e6" stroke-width="2.500"/></svg>`],
  Learn: ["Life story", `<svg viewBox="0 0 128 100"><path d="M8 88l12-52h88l12 52z" fill="#4c3324"/><path d="M62 84L58 38H26L16 84z" fill="#fff7e6"/><path d="M66 84l4-46h32l10 46z" fill="#f1e3c8"/><path d="M30 46h20l1 20H27z" fill="#7f95a0"/><path d="M76 46h20M77 53h21M77 60h22M78 67h18" stroke="#8a7767" stroke-width="3"/><path d="M28 73h22" stroke="#8a7767" stroke-width="3"/></svg>`]
};
const untilText = id => { const t = litUntil(id); if (!t) return ""; const d = new Date(t); return `It stays on until ${d.toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" }).replace(/\s/, "\u00a0")}, ${MON[d.getMonth()]}\u00a0${d.getDate()}.`; };
const STEPS = [10, 50, 200]; // where a window gets brighter, the same as in glow()
const nth = n => n.toLocaleString("en") + (n % 100 > 10 && n % 100 < 14 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
function tellText(id) {
  const c = lights[id] || 0, left = (STEPS.find(s => s > c) || Infinity) - c, more = c && left <= 20 ? ` ${left === 1 ? "One more light" : `${left} more lights`} and this window gets brighter.` : "";
  if (litUntil(id)) return (!c ? "Your light is on." : c === 1 ? "You are the first one here today." : rank[id] ? `You are the ${nth(rank[id])} here today.` : `Your light is on, one of ${c.toLocaleString("en")} today.`) + more;
  if (c) return (c === 1 ? "Someone left a light on today." : `${c.toLocaleString("en")} people left a light on today.`) + (left === 1 ? " Yours will make this window brighter." : "");
  return WEEK.has(id) ? "It is their week. The city glows around the window, the light inside is yours to turn on." : "Nobody has come by today. You can be the first.";
}
let current = null, thing = null;
const age = p => p.died.slice(0, 4) - p.born.slice(0, 4) - (p.died.slice(5) < p.born.slice(5));
function neighbours(p) { // others who left the same year; when they are few, the nearest ones in time
  const y = yearOf(p), t = x => Math.abs(Date.parse(x.died) - Date.parse(p.died)), rest = P.filter(x => x !== p).sort((a, b) => t(a) - t(b));
  const same = rest.filter(x => yearOf(x) === y), full = same.length > 2, l = full ? same.slice(0, 6) : rest.slice(0, 3);
  return `<section class="near"><h3>${full ? `Also left in ${y}` : "Closest in time"}</h3><div>${l.map(x => `<a href="${href(x.id)}" data-open="${x.id}">${photo(x)}<span>${esc(x.name)}</span></a>`).join("")}</div></section>`;
}
function openRoom(id) {
  const p = byId.get(id); if (!p) return;
  current = id;
  const w = ways(p), own = { music: "Listen", film: "Watch", word: "Read" }[p.kind]; thing = (w.find(x => x[0] === own) || w[0])[0]; // what they were known for comes first
  const l = look(p), d = furnish(p, window.ROOMS?.[id]?.[0], esc, l.era, catAsleep(id));
  $("room").innerHTML = `<div class="room ${l.cls}" style="--w:${WALL[p.kind]};${l.css}">
    <div class="head"><button type="button" data-close>Back to the street</button><button type="button" data-copy>Copy link</button></div>
    <div class="in"><div class="left">${d.left}<div class="mid"><button class="lamp" type="button" data-light="${id}" aria-label="Pull the lamp cord">${l.lamp}</button>
      <div class="frame">${photo(p, esc(p.name))}</div><p class="tell" role="status"></p><p class="until"></p><button class="btn main pullme" type="button" data-light="${id}">Leave a light on</button><div class="word" id="word" hidden><div id="paper"></div><p id="said" role="status"></p><div class="after"><button class="btn" type="button" data-card>Make a picture</button><button class="btn" type="button" data-days>Remind me</button></div></div></div>${d.right}</div>
    <div class="right">${d.pane}<h1 id="d-name" tabindex="-1" autofocus>${esc(p.name)}</h1><p class="who">${esc(p.who)}, ${parseInt(p.born)}–${parseInt(p.died)}</p><p class="about">${esc(p.about)}</p>
      <div class="shelf" role="group" aria-label="Ways to remember">${w.map(([k]) => `<button type="button" data-thing="${k}">${OBJ[k][1]}<span>${OBJ[k][0]}</span></button>`).join("")}${keepsake(id) || trinket(id)}</div>
      <div id="player"></div><ul class="items" id="items"></ul>${neighbours(p)}</div>
    <section class="notes" id="notes" hidden><h3>Notes from visitors</h3><div class="pins" id="words"></div></section></div>${d.floor}</div>`;
  wall = []; drawThing(); refresh(id);
  document.title = `${p.name} (${p.born.slice(0, 4)}–${p.died.slice(0, 4)}) | ${HOME}`;
  if (!$("dlg").open) $("dlg").showModal();
  $("dlg").scrollTop = 0; soundIn(true);
  drawWords(id);
}
function play(id, name) { // the video is loaded from YouTube only after this press
  $("player").innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="${esc(name)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  $("room").firstElementChild.classList.add("playing"); hush(true);
}
function stop() { if ($("player")?.innerHTML) { $("player").innerHTML = ""; hush(false); } $("room").firstElementChild?.classList.remove("playing"); }
const FIRST = { Listen: 0, Watch: 3, Read: 6 }; // so that no two covers in a room look alike
const links = x => x.links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" aria-label="${esc(x.t)}: ${l}">${l}</a>`).join("");
function lifeStory(p, x) {
  const [place, signed] = window.ROOMS?.[p.id] || [];
  return `<li class="life"><p>Born ${long(p.born)}${place ? ` in ${esc(place)}` : ""}.<br>Died ${p.diedAbout || long(p.died)}, aged ${age(p)}.</p>${signed ? `<img class="hand" src="${window.SIGN?.[p.id] || `${HASH ? "" : "/"}sign/${p.id}.png`}" alt="Signature of ${esc(p.name)}">` : ""}<div>${links(x)}</div></li>`;
}
function drawThing() {
  if (thing !== "Listen") stop();
  document.querySelectorAll("[data-thing]").forEach(b => b.setAttribute("aria-pressed", b.dataset.thing === thing));
  const id = current, p = byId.get(id), box = $("items"); box.dataset.kind = thing;
  if (thing === "Keep") return story(id).then(h => { if (current === id && thing === "Keep") { box.innerHTML = h; box.scrollIntoView({ block: "nearest", behavior: still.matches ? "auto" : "smooth" }); } });
  const list = ways(p).find(x => x[0] === thing)[1];
  if (thing === "Learn") return box.innerHTML = lifeStory(p, list[0]);
  // the records, posters and books are the list: press one to play it or to open its first link
  box.innerHTML = list.map((x, i) => {
    const here = x.video && !window.PREVIEW, el = here ? { tag: "button", attr: `type="button" data-play="${x.video}" data-name="${esc(x.t)}"` } : { tag: "a", attr: `href="${esc(x.links[0][1])}" target="_blank" rel="noopener"` };
    return `<li class="work">${poster(thing, x.t, thing === "Read" ? p.name : x.note || "", FIRST[thing] + i, id, esc, el)}<div>${here ? `<button type="button" data-play="${x.video}" data-name="${esc(x.t)}">Play</button>` : ""}${links(x)}</div></li>`;
  }).join("");
}
/* A light first, then a word: the paper appears under the portrait once your lamp is on. One light, one note. */
let wall = []; // other people's notes
const own = id => { const m = store.get("mine")[id], t = litUntil(id); return m && t && m.at >= t - DAY ? m : null; };
function drawPaper(id) {
  const m = own(id), state = !litUntil(id) ? "off" : m ? "mine" : "blank", box = $("word"), was = box.dataset.state;
  if (m) $("said").textContent = !online ? "Pinned in this browser. Only you can see it." : wall.some(w => w.text === m.text) ? "Your note is on the wall, everyone can read it." : "Thank you. A person will read it, then everyone will see it.";
  if (state === was) return; // never redraw under someone's hands
  box.dataset.state = state; box.hidden = state === "off"; box.classList.toggle("new", was === "off");
  if (state === "blank") $("said").textContent = "";
  $("paper").innerHTML = state === "off" ? "" : m ? `<blockquote class="note">${esc(m.text)}${m.name ? `<cite>${esc(m.name)}</cite>` : ""}</blockquote>`
    : `<form class="note" id="say"><label for="note">What did this person give you?</label><textarea id="note" maxlength="${MAX}" placeholder="A song from a road trip, a film you saw with your dad">${esc(store.get("drafts")[id] || "")}</textarea><label for="who">Your name, if you like</label><input id="who" maxlength="40" autocomplete="given-name"><button class="btn main">Pin the note</button></form>`;
}
async function drawWords(id) {
  let list = [];
  if (online) try { list = await call("words?person=" + id); } catch {} else list = store.get("words")[id] || [];
  if (current !== id) return;
  wall = list; drawPaper(id);
  const m = own(id), rest = list.filter(w => w.text !== m?.text); // your own is already under the portrait
  $("notes").hidden = !rest.length;
  $("words").innerHTML = rest.map(w => `<blockquote class="note">${esc(w.text)}${w.name ? `<cite>${esc(w.name)}</cite>` : ""}${w.id ? `<button type="button" class="report" data-report="${w.id}">Report</button>` : ""}</blockquote>`).join("");
}
async function say() {
  const id = current, text = $("note").value.trim(), name = $("who").value.trim(), btn = $("say").querySelector("button"), out = m => { if (current === id) $("said").textContent = m; };
  const why = check(text, name); if (why) return out(why);
  btn.disabled = true; await ready;
  try {
    const keep = (k, f) => { const s = store.get(k); f(s); store.set(k, s); }, w = { text, name, at: Date.now() };
    if (online) await call("words", { person: id, text, name }); else keep("words", s => (s[id] ||= []).unshift(w));
    keep("mine", s => s[id] = w); keep("drafts", s => delete s[id]);
    if (current === id) drawWords(id);
  } catch (e) { out(e.said ? e.message : "It did not send. Check your connection and try again."); btn.disabled = false; }
}
/* Their day in the visitor's own calendar: a plain .ics file from tools/pages.py, nothing is sent or kept */
function days() {
  const p = byId.get(current), leaf = k => { const [y, m, d] = p[k].split("-"), t = `<b>${MON[m - 1]}</b><strong>${+d}</strong><small>${k} ${+y}</small>`; return HASH ? `<span class="cal">${t}</span>` : `<a class="cal" href="/day/${p.id}-${k}.ics" aria-label="Add ${MON[m - 1]} ${+d}, the day ${esc(p.name)} ${k === "born" ? "was born" : "died"}, to your calendar">${t}<u>Add</u></a>`; };
  $("pic").setAttribute("aria-label", "Their day in your calendar");
  $("pic").innerHTML = `<h2>Let your calendar remember</h2><div class="leaves">${leaf("born")}${p.diedAbout ? "" : leaf("died")}</div><p>${HASH ? "On the site, pressing a day adds it to your calendar, and it comes back every year. This preview cannot do that." : "Press a day to add it to your calendar. It comes back every year. No email, no account."}</p><div><button class="btn" type="button" data-shut>Back to the room</button></div>`;
  $("pic").showModal();
}
/* The picture to share. It is made here, in the browser, and goes only where the visitor sends it. */
let shot = null;
async function picture(b) {
  const p = byId.get(current), m = own(p.id), c = C[p.id], label = b.textContent; b.disabled = true; b.textContent = "Drawing it";
  try {
    const { card } = await import("./card.js"), lic = c && (/^(public domain|no restrictions|pdm)/i.test(c.lic) ? "public domain" : c.lic);
    const blob = await card({ name: p.name, years: years(p), src: c && (IMG?.[p.id] || `${HASH ? "" : "/"}img/${p.id}.jpg`), wall: WALL[p.kind], note: m?.text, by: m?.name, site: HASH ? "" : location.host, credit: c && `Photo: ${/^unknown/i.test(c.author) ? "" : c.author + ", "}${lic}` });
    if (current !== p.id) return;
    const file = new File([blob], `a-light-for-${p.id}.jpg`, { type: "image/jpeg" }), url = URL.createObjectURL(blob); if (shot) URL.revokeObjectURL(shot.url);
    shot = { url, data: { files: [file], text: `I left a light on for ${p.name}. ${location.href}` } };
    const can = !HASH && !!navigator.canShare?.({ files: [file] });
    $("pic").setAttribute("aria-label", "Your picture");
    $("pic").innerHTML = `<img src="${url}" width="1080" height="1920" alt="An evening house with a lit window. I left a light on for ${esc(p.name)}, ${years(p)}.">${HASH ? "<p>On the site there are buttons here to share or save it. In this preview, press and hold the picture or right-click it.</p>" : can || !matchMedia("(pointer:coarse)").matches ? "" : "<p>If the button does nothing, press and hold the picture.</p>"}<div>${can ? `<button class="btn main" type="button" data-share>Share</button>` : ""}${HASH ? "" : `<a class="btn${can ? "" : " main"}" href="${url}" download="${file.name}">Save picture</a>`}<button class="btn" type="button" data-shut>Back to the room</button></div>`;
    $("pic").showModal();
  } catch { $("said").textContent = "The picture did not come out. Try again."; }
  finally { b.disabled = false; b.textContent = label; }
}
function refresh(id) {
  document.querySelectorAll(`[data-win="${id}"]`).forEach(el => { el.classList.toggle("lit", !!isLit(id)); el.classList.toggle("mine", !!litUntil(id)); el.dataset.glow = glow(id); });
  if (current !== id) return;
  const r = $("room").firstElementChild;
  const on = !!litUntil(id), was = r.classList.contains("on"); // the room itself waits for your hand
  r.classList.toggle("lit", on && (was ? r.classList.contains("lit") : !!r.dataset.seen)); r.dataset.seen = 1; // the light spreads only from your own pull
  r.classList.toggle("on", on);
  r.querySelector(".lamp").setAttribute("aria-label", on ? "Pull the cord to put your light out" : "Pull the cord to leave a light on");
  r.querySelector(".tell").textContent = tellText(id);
  r.querySelector(".until").textContent = untilText(id);
  const btn = r.querySelector(".pullme"), held = document.activeElement === btn; btn.hidden = !!litUntil(id); if (held && btn.hidden) r.querySelector(".lamp").focus({ preventScroll: true });
  drawPaper(id);
}
function click() { // the sound of a lamp switch
  try {
    const c = new AudioContext(), b = c.createBuffer(1, 1200, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < 1200; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90) * .35;
    const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(); s.onended = () => c.close();
  } catch {}
}
function pull(id) {
  const l = $("room").querySelector(".lamp"); l.classList.add("tug"); click();
  setTimeout(() => { l.classList.remove("tug");
    light(id, !litUntil(id)); drawCount(); // the lamp is the light: off here, off in the window
  }, 180);
}
const face = w => { const s = $("street"); s.scrollLeft += w.getBoundingClientRect().left - s.clientWidth / 2 + 50; };
function go(id) {
  if (HASH) { if (location.hash === "#" + id) openRoom(id); else location.hash = id; return; }
  if (location.pathname !== href(id)) history.pushState({ room: 1 }, "", href(id));
  openRoom(id);
}
function route() { // the address decides what is open
  const [, kind, key] = HASH ? [] : /^\/(p|year)\/([^/]+?)(?:\.html)?\/?$/.exec(location.pathname) || [], id = kind === "p" ? key : location.hash.slice(1);
  if (byId.has(id)) return openRoom(id);
  if ($("dlg").open) $("dlg").close();
  if (kind === "year" && STREETS.some(s => s.key === key)) { place = districtOf(key); drawStreet(key); document.title = `${streetName(key)} | ${HOME}`; }
}
document.addEventListener("click", e => { if (e.target.closest("[data-clear]")) { const q = $("q"); q.value = ""; q.dispatchEvent(new Event("input", { bubbles: true })); q.focus(); } });
const still = matchMedia("(prefers-reduced-motion:reduce)");
const walk = d => $("street").scrollBy({ left: d * $("street").clientWidth * .8, behavior: still.matches ? "auto" : "smooth" });

document.addEventListener("click", e => {
  const b = e.target.closest("button, a[data-open]"); if (!b) return;
  const d = b.dataset;
  if (d.open) { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); go(d.open); }
  else if (d.light) pull(d.light);
  else if (d.walk) walk(+d.walk);
  else if ("cat" in d) pet(b);
  else if (b.id === "sound") { const on = toggleSound(() => { b.lastChild.textContent = "Music did not load"; }); b.setAttribute("aria-pressed", on); b.lastChild.textContent = on ? "Piano is playing" : "Evening piano"; }
  else if (d.play) play(d.play, d.name);
  else if (d.ask) askWindow(b);
  else if ("card" in d) picture(b);
  else if ("days" in d) days();
  else if ("share" in d) navigator.share(shot.data).catch(() => {});
  else if ("shut" in d) $("pic").close();
  else if (d.thing) { thing = d.thing; drawThing(); }
  else if (d.place) { place = d.place; $("q").value = ""; const t = e.target.closest("[data-year]")?.dataset; drawStreet(t?.year); const h = t?.craft && document.querySelector(`.house[data-house="${t.craft}"]`); if (h) $("street").scrollLeft = h.offsetLeft - 60; }
  else if (d.report) call("report", { id: +d.report }).then(() => { b.disabled = true; b.textContent = "Thank you, we will look"; }, () => b.textContent = "Did not send, try again");
  else if (b.id === "random") go(P[Math.floor(Math.random() * P.length)].id);
  else if ("close" in d) $("dlg").close();
  else if ("copy" in d) navigator.clipboard?.writeText(location.href).then(() => b.textContent = "Link copied", () => b.textContent = "Copy it from the address bar");
});
document.addEventListener("submit", e => { if (e.target.id === "say") { e.preventDefault(); say(); } if (e.target.id === "ask") { e.preventDefault(); askName(e.target); } });
$("street").addEventListener("keydown", e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); walk(e.key === "ArrowRight" ? 1 : -1); } });
$("dlg").addEventListener("close", () => {
  stop(); soundIn(false); $("pic").close();
  const id = current; current = null;
  document.title = HOME;
  if (HASH ? location.hash === "#" + id : location.pathname === href(id)) history[HASH ? "replaceState" : "pushState"](null, "", HASH ? location.pathname + location.search : "/");
  if (place === "tonight" && !words().length) { const x = $("street").scrollLeft; drawStreet(); $("street").scrollLeft = x; }
  const v = document.querySelector(`#street [data-win="${id}"]`);
  if (v) { face(v); v.focus({ preventScroll: true }); }
});
document.addEventListener("input", e => {
  if (e.target.id === "q") { drawStreet(); if (!waiting) { waiting = []; import("./waiting.js").then(m => { waiting = m.default; if (words().length) drawStreet(); }, () => waiting = null); } }
  if (e.target.id === "note" && current) { const d = store.get("drafts"); d[current] = e.target.value; store.set("drafts", d); }
});
addEventListener("hashchange", route); addEventListener("popstate", route);

async function sync() {
  try { lights = await call("lights"); online = true; } catch { return; }
  P.forEach(p => refresh(p.id)); drawCount();
}
$("credits").innerHTML = `<li>Evening piano: Robert Schumann, Scenes from Childhood, recording from <a href="https://commons.wikimedia.org/wiki/File:Robert_Schumann_-_scenes_from_childhood,_op._15_-_vii._dreaming.ogg" target="_blank" rel="noopener">Musopen</a>, Public domain</li>` + sorted.filter(p => C[p.id]).map(p => `<li>${esc(p.name)}: <a href="${esc(C[p.id].src)}" target="_blank" rel="noopener">${esc(C[p.id].author)}</a>, ${esc(C[p.id].lic)}</li>`).join("");
weather($("weather"), () => $("dlg").open);
if (window.DEMO) { lights = window.DEMO; P.forEach(p => { if (litUntil(p.id)) lights[p.id] = (lights[p.id] || 0) + 1; }); } // made-up visitors, in the preview only
$("page")?.remove(); document.body.removeAttribute("data-page"); // the plain text version has done its work
drawDays(); drawCity(); drawStreet(); drawCount(); route();
if (!window.PREVIEW) {
  await (ready = sync());
  if (online && place === "tonight" && !words().length) { const s = $("street"), x = s.scrollLeft; drawStreet(); s.scrollLeft = x; } // now it is known who shines tonight
  if (online && current) drawWords(current);
}
if (!online) $("how").textContent = "This is a preview: your lights and notes are kept only in your browser, and the other visitors are made up to show how the city glows.";
setInterval(() => { if (online && !document.hidden) sync(); else { P.forEach(p => refresh(p.id)); drawCount(); } }, 300000);
