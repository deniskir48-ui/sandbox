// What a lit room looks like: wallpaper and lamp come from the years a person worked in, colours, floor and layout from their name.
import { hash, seq } from "./decor.js";

// wall, accent (lampshade, curtains, rug), 1 = dark wall with light text
const PAINT = [
  ["#e9b872", "#a8432f"], ["#a9c3a0", "#9c4a2e"], ["#9fc0c9", "#c0562f"], ["#e0a08c", "#2f6a62"], ["#c9b3d4", "#6a3f73"], ["#e8cf6f", "#33637a"], ["#d9c3a0", "#5a6e3a"], ["#efb6b0", "#8c3350"], ["#8fbcae", "#d08a1f"], ["#d58f5e", "#31506b"], ["#b9c472", "#8a3f5c"],
  ["#1f4d45", "#d9983a", 1], ["#26406b", "#d9694a", 1], ["#6b2436", "#d9a441", 1], ["#4b3266", "#d98a6a", 1], ["#5a3a24", "#6fa08f", 1],
];
const FRAME = [["#5b3a26", "#8a5f3d"], ["#a87a2c", "#e3bf6c"], ["#26201f", "#5a4d48"], ["#f3ead6", "#cdbb99"]];

// Wallpaper, one repeat each: w, h, drawing. "S" is a stroke, "F" a fill
const PAPER = {
  old: [
    [80, 112, '<path S d="M40 8q26 26 0 48q-26-22 0-48zM40 20q12 14 0 26q-12-12 0-26zM40 56q-30-4-30 22M40 56q30-4 30 22M40 56v22"/><path S d="M0 64q26 26 0 48M80 64q-26 26 0 48"/>'],
    [72, 72, '<path F d="M0 0h34v72H0z"/><path S d="M40 0v72M66 0v72"/>'],
  ],
  deco: [
    [80, 40, '<path S d="M0 40a40 40 0 0 1 80 0M13 40a27 27 0 0 1 54 0M27 40a13 13 0 0 1 26 0M-40 20a40 40 0 0 1 80 0M40 20a40 40 0 0 1 80 0"/>'],
    [56, 84, '<path S d="M28 0l28 42-28 42L0 42z"/><path F d="M28 28l10 14-10 14-10-14z"/>'],
  ],
  mid: [
    [92, 92, '<g F><circle cx="23" cy="15" r="6"/><circle cx="31" cy="23" r="6"/><circle cx="23" cy="31" r="6"/><circle cx="15" cy="23" r="6"/><circle cx="69" cy="61" r="6"/><circle cx="77" cy="69" r="6"/><circle cx="69" cy="77" r="6"/><circle cx="61" cy="69" r="6"/></g><path S d="M23 34q2 12-7 18M69 80q2 8-5 12"/>'],
    [100, 100, '<path S d="M25 5v40M5 25h40M11 11l28 28M39 11L11 39M75 60v30M60 75h30"/><g F><circle cx="25" cy="25" r="5"/><circle cx="75" cy="75" r="7"/><circle cx="25" cy="5" r="3"/><circle cx="25" cy="45" r="3"/><circle cx="5" cy="25" r="3"/><circle cx="45" cy="25" r="3"/></g>'],
  ],
  seventies: [
    [110, 110, '<circle F cx="55" cy="55" r="46"/><circle F cx="55" cy="55" r="30"/><circle F cx="55" cy="55" r="14"/>'],
    [120, 60, '<path S style="stroke-width:11" d="M-60 30q30-36 60 0t60 0t60 0t60 0"/>'],
  ],
  late: [
    [90, 90, '<path S style="stroke-width:4" d="M8 20l9-10 9 10 9-10 9 10M56 66q6-12 12 0t12 0"/><path F d="M66 12l11 19H55zM14 58h16v16H14z"/>'],
    [48, 48, '<path S d="M0 24h48M24 0v48"/>'],
  ],
};
const bg = ([w, h, d], ink) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${d.replace(/ S(?= )/g, ` fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"`).replace(/ F(?=[ >])/g, ` fill="${ink}"`)}</svg>`)}")`;

const cord = y => `<path d="M100 0v${y}" stroke="#2b2320" stroke-width="4"/>`;
// The cord starts behind the lamp and its bead always stops at 184, so even pulled it stays off the portrait
const pull = (x, y) => `<g class="pull"><path d="M${x} ${y - 24}V178" stroke="#d9c9a4" stroke-width="2.500" stroke-dasharray="4 3"/><circle cx="${x}" cy="184" r="7" fill="#e8c98e"/></g>`;
const higher = d => `<g transform="translate(0 -22)"><path d="M100 -4v30" stroke="#2b2320" stroke-width="4"/>${d}</g>`;
const B = "#c99a3a", glow = (x, y, r) => `<circle class="bulb" cx="${x}" cy="${y}" r="${r}"/>`;
const LAMPS = {
  old: [
    pull(100, 136) + cord(60) + `<path d="M100 60v78M40 118q0 24 60 20q60 4 60-20M66 112q2 24 34 22q32 2 34-22" fill="none" stroke="${B}" stroke-width="5"/>` + [40, 66, 134, 160].map((x, i) => { const y = i % 3 ? 112 : 118; return `<path d="M${x - 5} ${y - 22}h10v22h-10z" fill="#fff3d6"/><path class="bulb" d="M${x} ${y - 46}q10 13 0 23q-10-10 0-23z"/>`; }).join("") + `<circle cx="100" cy="140" r="8" fill="${B}"/>`,
    cord(70) + pull(132, 134) + `<path class="bulb" d="M82 74q-10 24 4 46h28q14-22 4-46z"/><path class="shade" d="M84 88h32l38 34H46z"/><path d="M78 122h44l-8 24H86z" fill="${B}"/>`,
  ],
  deco: [
    pull(100, 136) + higher(cord(58) + `<path class="shade" d="M84 58h32v12h12v12H72V70h12z"/>` + glow(100, 118, 38) + `<path d="M64 106h72M62 118h76M64 130h72" stroke="${B}" stroke-width="3"/>`),
    cord(66) + pull(134, 140) + glow(100, 134, 16) + `<path class="shade" d="M70 66q30-12 60 0q8 40 32 62H38q24-22 32-62z"/>` + seq(16, i => `<path d="M${41 + i * 7.900} 128v15" stroke="${B}" stroke-width="3"/>`),
  ],
  mid: [
    pull(128, 140) + cord(84) + glow(100, 142, 17) + `<path class="shade" d="M82 84h36l44 54H38z"/><path d="M38 138h124" stroke="#0003" stroke-width="5"/>`,
    cord(96) + pull(100, 118) + seq(8, i => { const a = i * Math.PI / 4 + .39, x = 100 + Math.cos(a) * 52, y = 104 + Math.sin(a) * 42; return `<path d="M100 104L${x.toFixed()} ${y.toFixed()}" stroke="${B}" stroke-width="4"/>${glow(x.toFixed(), y.toFixed(), 9)}`; }) + `<circle class="shade" cx="100" cy="104" r="14"/>`,
  ],
  seventies: [
    pull(130, 136) + cord(66) + glow(100, 134, 22) + `<path class="shade" d="M36 134a64 68 0 0 1 128 0z"/><path d="M44 112h112" stroke="#ffffff55" stroke-width="7"/>`,
    pull(100, 134) + higher(cord(56) + glow(100, 108, 50) + `<path d="M57 84q43 12 86 0M50 102q50 14 100 0M52 122q48 12 96 0M66 142q34 8 68 0" fill="none" stroke="#0002" stroke-width="2.500"/>`),
  ],
  late: [
    cord(74) + pull(132, 134) + `<path class="shade" d="M52 74h96v56H52z"/><path d="M52 80h96M52 124h96" stroke="#fff5" stroke-width="4"/>` + `<ellipse class="bulb" cx="100" cy="132" rx="44" ry="7"/>`,
    pull(100, 104) + [58, 100, 142].map((x, i) => `<path d="M${x} 0v${[92, 66, 104][i]}" stroke="#2b2320" stroke-width="3"/><path class="shade" d="M${x - 9} ${[86, 60, 98][i]}h18v14h-18z"/>` + glow(x, [114, 88, 126][i], 15)).join(""),
  ],
};
const eraOf = p => { const y = +p.born.slice(0, 4) + 32; return y < 1905 ? "old" : y < 1942 ? "deco" : y < 1964 ? "mid" : y < 1984 ? "seventies" : "late"; };

export function look(p) {
  const h = hash(p.id + "look"), n = (k, m) => Math.floor(h / k) % m, era = eraOf(p), [wall, accent, dark] = PAINT[h % PAINT.length], [f1, f2] = FRAME[n(31, dark ? 2 : 4)];
  return {
    era, cls: `floor${n(17, 5)}${dark ? " dark" : ""}${n(97, 2) ? " flip" : ""}`,
    css: `--p:${wall};--a:${accent};--f1:${f1};--f2:${f2};--paper-art:${bg(PAPER[era][n(7, 2)], dark ? "#fff" : "#4a2410").replaceAll('"', "'")}`,
    lamp: `<svg viewBox="0 0 200 220" aria-hidden="true">${LAMPS[era][n(53, 2)]}</svg>`,
  };
}
