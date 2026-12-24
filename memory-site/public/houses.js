// What makes each house look like what it is: a roof piece and a shop window.
export const CRAFTS = ["music", "film", "word", "stage", "science", "sport"];
export const WALL = { music: "#8a3b33", film: "#3d5f66", word: "#a0662c", stage: "#75435a", science: "#56557a", sport: "#4a6644" };
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
const COL = ["#c14f3c", "#e0b04f", "#3c5478", "#2f7a6a", "#d98a5a", "#7a4a6a", "#fff0cf"];
const svg = (w, h, d, c) => `<svg class="${c}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${d}</svg>`;
const flag = (x, c) => `<path d="M${x} 78V28" stroke="#d8d3c8" stroke-width="3"/><path d="M${x} 28l26 9-26 9z" fill="${c}"/>`;
const mast = x => `<path d="M${x} 80V20" stroke="#8d949c" stroke-width="5"/><rect x="${x - 24}" y="4" width="48" height="24" fill="#5a626b"/>` + seq(6, i => `<circle cx="${x - 15 + i % 3 * 15}" cy="${10 + (i > 2) * 12}" r="4.500" fill="#fff6d8"/>`);
export const TOP = {
  music: svg(300, 80, `<circle cx="150" cy="80" r="76" fill="#17171c"/><g fill="none" stroke="#3b3b45" stroke-width="1.500"><circle cx="150" cy="80" r="64"/><circle cx="150" cy="80" r="53"/><circle cx="150" cy="80" r="42"/></g><circle cx="150" cy="80" r="27" fill="#d9573f"/><circle cx="150" cy="80" r="5" fill="#17171c"/><path d="M106 36a62 62 0 0 1 24-16" stroke="#ffffff66" stroke-width="3" fill="none"/>`, "top-art"),
  film: svg(300, 80, `<path d="M60 80V40M240 80V40" stroke="#3a2a2a" stroke-width="6"/><rect x="38" y="8" width="224" height="56" rx="6" fill="#a82c32"/><rect x="38" y="8" width="224" height="56" rx="6" fill="none" stroke="#fff0c4" stroke-width="7" stroke-dasharray=".1 13.900" stroke-linecap="round"/><text x="150" y="47" text-anchor="middle" font-family="Young Serif,Georgia,serif" font-size="32" fill="#fff0c4">Pictures</text>`, "top-art"),
  word: svg(300, 80, `<path d="M0 80L150 8l150 72z" fill="#cdbd9c"/><path d="M34 74L150 20l116 54z" fill="#9c8a6b"/><path d="M150 38q-18-9-34-3v28q16-6 34 3 18-9 34-3V35q-16-6-34 3z" fill="#fff7e6"/><path d="M150 38v28" stroke="#9c8a6b" stroke-width="2"/>`, "top-art full"),
  stage: svg(300, 80, seq(4, i => `<path d="M${i * 75} 80V22l75 58z" fill="#30343c"/><path d="M${i * 75 + 6} 74V36l49 38z" fill="#ffd98a"/><path d="M${i * 75 + 22} 48v26M${i * 75 + 38} 61v13" stroke="#30343c" stroke-width="3"/>`), "top-art full"),
  science: svg(300, 80, `<rect x="70" y="66" width="160" height="14" fill="#8d9aa3"/><path d="M80 66a70 62 0 0 1 140 0z" fill="#c9d2d6"/><path d="M150 4q26 6 40 62h-30q0-40-10-62z" fill="#22303e"/><path d="M160 50L214 6l12 12-54 42z" fill="#e0b04f"/><path d="M211 3l18 18" stroke="#8a5a34" stroke-width="7"/>`, "top-art"),
  sport: svg(300, 80, mast(52) + mast(248) + flag(120, "#c14f3c") + flag(150, "#fff0cf") + flag(180, "#2f7a6a") + `<path d="M0 80h300" stroke="#8d949c" stroke-width="6"/>`, "top-art")
};
const cut = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;
export function shop(kind, people, esc) {
  const box = d => svg(210, 50, `<rect width="210" height="50" fill="#ffe2a6"/>${d}`, "shop-art");
  if (kind === "film") {
    const all = people.flatMap(p => p.watch || []).filter(x => x[2]), n = all.length && all[new Date().getDate() % all.length];
    return n ? `<div class="letters"><small>Tonight</small>${esc(cut(n[0], 34))}</div>` : "";
  }
  if (kind === "music") return box(seq(5, i => `<rect x="${8 + i * 40}" y="8" width="33" height="34" fill="${COL[i]}"/><circle cx="${24.5 + i * 40}" cy="25" r="11" fill="#17171c"/><circle cx="${24.5 + i * 40}" cy="25" r="4" fill="${COL[(i + 3) % 7]}"/>`));
  if (kind === "word") return box(seq(23, i => { const h = 26 + (i * 7) % 16; return `<rect x="${6 + i * 8.7}" y="${46 - h}" width="7.500" height="${h}" fill="${COL[(i * 3) % 6]}"/>`; }) + `<rect y="46" width="210" height="4" fill="#6b4429"/>`);
  if (kind === "stage") return box(`<rect x="12" y="7" width="48" height="34" fill="#3c5478"/><circle cx="46" cy="17" r="5" fill="#ffe2a6"/><path d="M12 41l16-14 12 9 8-6 12 11z" fill="#2f7a6a"/><rect x="78" y="5" width="32" height="38" fill="#c14f3c"/><circle cx="94" cy="24" r="10" fill="#e0b04f"/><rect x="128" y="9" width="66" height="30" fill="#fff7e6"/><path d="M136 32q10-24 20-8t16-8 14 12" fill="none" stroke="#7a4a6a" stroke-width="4"/>`);
  if (kind === "science") return `${svg(210, 50, `<rect width="210" height="50" fill="#13243a"/><circle cx="26" cy="25" r="12" fill="#ffcf6b"/><g fill="none" stroke="#ffffff33"><ellipse cx="26" cy="25" rx="46" ry="17"/><ellipse cx="26" cy="25" rx="88" ry="30"/><ellipse cx="26" cy="25" rx="150" ry="44"/></g><circle cx="70" cy="22" r="5" fill="#d98a5a"/><circle cx="112" cy="32" r="8" fill="#7fb0c9"/><circle cx="168" cy="20" r="10" fill="#d9b98a"/><ellipse cx="168" cy="20" rx="18" ry="4" fill="none" stroke="#fff0cf" stroke-width="2"/>`, "shop-art")}`;
  if (kind === "sport") return box(seq(3, i => { const x = 36 + i * 68; return `<path d="M${x - 13} 8h26q0 20-10 23v6h7v6h-20v-6h7v-6q-10-3-10-23z" fill="#d9a93a"/><path d="M${x - 13} 12h-7q0 12 10 13M${x + 13} 12h7q0 12-10 13" fill="none" stroke="#d9a93a" stroke-width="3"/>`; }));
  return "";
}
