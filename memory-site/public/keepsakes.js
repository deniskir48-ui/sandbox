import { ICONS } from "./icons.js";
import { THINGS } from "./things.js";
// One small thing on the shelf that belongs to one person. Flat drawings, 100 x 100.
const S = (d, w = 3, c = "#2b2320") => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const F = (d, c) => `<path d="${d}" fill="${c}"/>`;
const O = (x, y, r, c, e = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${e}/>`;
const hat = (c, band, crown = "M26 78V52q0-22 24-22t24 22v26z", brim = 44) => F(crown, c) + F("M26 68h48v10H26z", band) + `<ellipse cx="50" cy="82" rx="${brim}" ry="8" fill="${c}"/>`;
const guitar = (c, d) => `<g transform="rotate(14 50 60)">` + F("M47 4h6v52h-6z", "#5b3a26") + F("M43 0h14v12H43z", "#3a2418") + F("M50 48c14-4 20 6 15 15 12 6 8 35-15 35S23 69 35 63c-5-9 1-19 15-15z", c) + O(50, 68, 7, d) + F("M42 84h16v4H42z", "#3a2418") + S("M48.5 6v78M51.5 6v78", .8, "#f4ead2") + `</g>`;
const ball = O(50, 66, 32, "#f4efe4") + F("M50 52l13 9-5 15H42l-5-15z", "#26262b") + S("M50 52V36M63 61l16-6M58 76l9 15M42 76l-9 15M37 61l-16-6", 3, "#26262b");
const helmet = (c, stripe, v = "#1d2a38") => F("M14 92V62q0-40 38-40 36 0 36 38v10l-4 22z", c) + F("M16 50q8-26 36-28v9Q28 34 24 52z", stripe) + F("M46 50h41q2 10 0 20H50q-8-8-4-20z", v) + F("M54 54h22l-4 6H56z", "#ffffff66");
const glasses = c => S("M10 62q2-10 8-10M90 62q-2-10-8-10M46 62q4-5 8 0", 3, c) + `<circle cx="30" cy="66" r="16" fill="#cfe3ea88" stroke="${c}" stroke-width="3.500"/><circle cx="70" cy="66" r="16" fill="#cfe3ea88" stroke="${c}" stroke-width="3.500"/>`;
const vase = F("M36 64h28l-5 34H41z", "#7fa3b5");
const lily = (x, y) => F(`M${x} ${y + 16}q-16-10-12-24 8 2 12 10 4-8 12-10 4 14-12 24z`, "#fffaf0") + O(x, y + 4, 2.5, "#e0a030");
const flower = (x, y, c, d, n = 10, r = 13) => Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${y - r}" rx="${r * .36}" ry="${r * .8}" fill="${c}" transform="rotate(${i * 360 / n} ${x} ${y})"/>`).join("") + O(x, y, r * .62, d);
const bird = c => F("M14 64q14-4 22-18 6-18 24-18 14 0 17 12l11 5-11 4q-1 26-26 30-18 2-28-7z", c) + F("M40 56q16-6 24 6-10 14-26 10z", "#00000033") + O(67, 40, 2.5, "#17171c") + S("M50 79v17M58 77v19M45 97h20", 3, "#6b4429");

const K = {
  "charlie-chaplin": ["Bowler hat and cane", hat("#26262b", "#4a4a52") + S("M92 98V40q0-12-9-12t-8 9", 4, "#8a5a34")],
  "buster-keaton": ["Pork pie hat", hat("#8b7a63", "#2d2622", "M24 78V52h52v26z", 46)],
  "leonard-cohen": ["Fedora", hat("#3a3b45", "#17171c", "M24 78l5-40q10-8 21 0 11-8 21 0l5 40z")],
  "clint-eastwood": ["Dusty hat", hat("#7d5a3a", "#3a2418", "M27 78l4-38q9-10 19-2 10-8 19 2l4 38z", 49)],
  "terry-pratchett": ["Black hat", hat("#1b1b20", "#3b3b44", "M25 78l3-36q22-14 44 0l3 36z", 48)],
  "frank-sinatra": ["Fedora, tilted", `<g transform="rotate(-12 50 60)">${hat("#5b6470", "#23262b", "M24 78l5-38q10-8 21 0 11-8 21 0l5 38z")}</g>`],
  "john-lennon": ["Round glasses", glasses("#c9a24a")],
  "anton-chekhov": ["Pince-nez", glasses("#3a3a40") + S("M86 70q10 14 2 28", 2, "#3a3a40")],
  "jimi-hendrix": ["Guitar, strung for the left hand", `<g transform="translate(100 0) scale(-1 1)">${guitar("#f3ead6", "#c14f3c")}</g>`],
  "johnny-cash": ["Black guitar", guitar("#1d1d22", "#e8c98e")],
  "b-b-king": ["Lucille", guitar("#7c1f24", "#e8c98e")],
  "bob-marley": ["Football, for every free hour", ball],
  "pele": ["Match ball", ball],
  "johan-cruyff": ["Match ball", ball],
  "diogo-jota": ["Match ball", ball],
  "louis-armstrong": ["Trumpet", F("M94 34v36L74 57V47z", "#d9a93a") + S("M80 52H10M26 52v18q0 7 8 7h28q8 0 8-7V52M38 52V40M48 52V40M58 52V40", 6, "#d9a93a") + F("M4 46h7v12H4z", "#b98a28")],
  "edith-piaf": ["A sparrow", bird("#8a6a4c")],
  "nikola-tesla": ["A visitor from the park", bird("#e9e9ee")],
  "freddie-mercury": ["Half a microphone stand", `<g transform="rotate(24 50 50)">${S("M50 34v62", 5, "#b9bdc4")}${F("M42 14h16l-3 22H45z", "#2b2b30")}<ellipse cx="50" cy="12" rx="11" ry="10" fill="#8d9199"/></g>`],
  "david-bowie": ["A flash of lightning", F("M60 4L22 56h22L34 98l44-58H54z", "#d9402f") + F("M60 4l10 0L62 34h24L34 98l44-58H54z", "#3a78b5")],
  "kurt-cobain": ["White lilies", vase + S("M50 66V34M46 66L30 40M54 66l17-28", 3, "#4d7a4a") + lily(50, 18) + lily(28, 26) + lily(73, 24)],
  "vincent-van-gogh": ["Sunflowers", vase + S("M50 66V34M46 66L28 46M54 66l18-24", 3, "#6b7a35") + flower(50, 24, "#e8b02e", "#6b4422", 12, 15) + flower(25, 42, "#d99a22", "#6b4422", 12, 13) + flower(76, 40, "#e8b02e", "#6b4422", 12, 13)],
  "frida-kahlo": ["Flowers for her hair", flower(30, 68, "#d9402f", "#e8b02e", 9, 17) + flower(68, 72, "#d94f86", "#fff0c4", 9, 15) + flower(52, 40, "#e8872e", "#7a2a1a", 9, 15)],
  "antoine-de-saint-exupery": ["A rose under glass", S("M50 90V52", 3, "#4d7a4a") + F("M50 74q10-12 16-6-4 10-16 6z", "#4d7a4a") + O(50, 44, 11, "#c22f3a") + S("M44 44q6-8 12 0-6 8-8 1", 2, "#7d1720") + `<path d="M24 90V42a26 26 0 0 1 52 0v48z" fill="#ffffff2e" stroke="#ffffffaa" stroke-width="2.500"/>` + F("M16 90h68v8H16z", "#6b4429")],
  "yayoi-kusama": ["Pumpkin with dots", F("M50 34q-9 0-12 5C16 38 10 56 14 74s20 22 36 22 32-4 36-22-2-36-24-35q-3-5-12-5z", "#eab51f") + F("M46 36q0-14 10-18l5 6q-6 4-5 12z", "#4d5a2a") + [[30, 52, 4], [28, 66, 5], [31, 81, 4], [50, 46, 4], [50, 60, 6], [50, 76, 5], [50, 89, 3], [70, 52, 4], [72, 66, 5], [69, 81, 4], [19, 62, 2.5], [81, 62, 2.5]].map(([x, y, r]) => O(x, y, r, "#17171c")).join("")],
  "yuri-gagarin": ["Helmet", F("M12 96q0-14 10-18h56q10 4 10 18z", "#e8762e") + O(50, 48, 36, "#f1f1ee") + F("M24 42q4-16 26-16t26 16v12q-4 16-26 16T24 54z", "#26384a") + F("M32 40q4-8 14-8l-8 22q-8-4-6-14z", "#ffffff55") + `<text x="50" y="23" text-anchor="middle" font-size="9" font-weight="700" fill="#c22f3a" font-family="sans-serif">CCCP</text>`],
  "neil-armstrong": ["A piece of the Moon", O(50, 62, 34, "#d5d3cb") + O(38, 52, 8, "#b5b2a8") + O(62, 74, 10, "#b5b2a8") + O(64, 46, 5, "#b5b2a8") + O(40, 78, 5, "#b5b2a8")],
  "stephen-hawking": ["Invitation to a party that is over", F("M8 36h84v58H8z", "#fff7e6") + S("M8 36l42 34 42-34M8 94l30-32M92 94L62 62", 3, "#b8a48c") + O(50, 68, 8, "#c22f3a")],
  "carl-sagan": ["A pale blue dot", F("M12 20h76v78H12z", "#5b3a26") + F("M18 26h64v66H18z", "#0d1016") + F("M56 26h12L50 92H36z", "#8a7a5a55") + O(55, 56, 2.5, "#a8d4ff")],
  "marie-curie": ["Something that glows", F("M42 14h16v26l22 44q4 12-8 12H28q-12 0-8-12l22-44z", "#dfeaec88") + F("M34 60h32l13 26q3 9-6 9H27q-9 0-6-9z", "#8fe36a") + O(44, 76, 4, "#d8ffc4") + O(58, 84, 3, "#d8ffc4") + F("M39 9h22v7H39z", "#8a5a34")],
  "agatha-christie": ["A small bottle, labelled", F("M42 10h16v12H42z", "#8a5a34") + F("M40 22h20v12q14 6 14 20v44H26V54q0-14 14-20z", "#3f7a5e") + F("M31 56h38v26H31z", "#fff7e6") + `<text x="50" y="74" text-anchor="middle" font-size="12" font-weight="700" fill="#241a1c" font-family="serif">Poison</text>`],
  "j-r-r-tolkien": ["A plain gold ring", `<ellipse cx="50" cy="68" rx="32" ry="24" fill="none" stroke="#d9a93a" stroke-width="10"/><path d="M22 58q8-14 28-14" fill="none" stroke="#fff0b8" stroke-width="3"/>`],
  "douglas-adams": ["A towel", F("M24 14h52v84H24z", "#6fa6b8") + F("M24 26h52v8H24zM24 80h52v6H24z", "#fff7e6") + F("M52 14h24v84H52z", "#00000018") + S("M14 14h72", 5, "#8a5a34")],
  "bob-ross": ["Palette and brush", F("M50 34c26 0 42 12 42 30S74 96 48 96c-10 0-6-10-14-14S8 82 8 64s16-30 42-30z", "#c89a62") + O(32, 54, 6, "#3a78b5") + O(50, 47, 6, "#f4efe4") + O(68, 54, 6, "#d9402f") + O(77, 69, 6, "#4d7a4a") + O(62, 82, 6, "#e8b02e") + S("M88 10L58 66", 4, "#6b4429")],
  "robin-williams": ["A lamp worth rubbing", F("M22 66q-14-2-18-18 14 0 20 8 10-8 28-8t26 10q14-2 18-12-2 26-24 32-8 6-22 6-22 0-28-18z", "#d9a93a") + F("M38 84h28l6 10H32z", "#b98a28") + O(52, 42, 5, "#b98a28") + S("M80 60q18 0 12 16t-22 8", 4, "#d9a93a") + S("M6 44q-4-12 4-18t2-16", 3, "#8fb8e8")],
  "jim-henson": ["Two halves of a ping-pong ball", F("M10 80a18 18 0 0 1 36 0zM54 80a18 18 0 0 1 36 0z", "#fffdf6") + O(28, 72, 4, "#17171c") + O(72, 72, 4, "#17171c") + F("M4 80h92v14q-46 8-92 0z", "#5fa844")],
  "audrey-hepburn": ["Coffee, in front of a shop window", F("M30 34h40l-5 62H35z", "#fff7e6") + F("M27 26h46v9H27z", "#3a2418") + F("M32 52h36l-2 20H34z", "#8fc9c4")],
  "muhammad-ali": ["Boxing glove", F("M30 72Q16 60 20 42t28-18 32 18q4 16-6 32z", "#c22f3a") + F("M24 60q-12-6-10-16t14-6q8 6 4 18z", "#a82531") + F("M32 72h42v24H32z", "#f4efe4") + S("M32 80h42", 3, "#c22f3a")],
  "george-foreman": ["Boxing glove", F("M30 72Q16 60 20 42t28-18 32 18q4 16-6 32z", "#2f5a8a") + F("M24 60q-12-6-10-16t14-6q8 6 4 18z", "#244a74") + F("M32 72h42v24H32z", "#f4efe4") + S("M32 80h42", 3, "#2f5a8a")],
  "ayrton-senna": ["Yellow helmet", helmet("#f0c92a", "#2f7a4a")],
  "niki-lauda": ["Red cap", F("M18 76q0-40 34-40t34 40z", "#c22f3a") + F("M14 74h50q-2 14-30 14T4 82q2-8 10-8z", "#a82531") + F("M40 52h26v12H40z", "#fff7e6")],
  "alex-zanardi": ["Helmet", helmet("#2f5a8a", "#c22f3a")],
  "boris-spassky": ["White king", F("M46 6h8v7h7v8h-7v9h-8v-9h-7v-8h7zM34 34q16-10 32 0l-7 38H41zM34 74h32l6 14H28zM22 88h56v10H22z", "#f4ead2") + S("M38 72h24M32 88h36", 2, "#b8a48c")],
  "jacques-cousteau": ["Red knitted cap", F("M18 78q0-46 32-46t32 46z", "#c22f3a") + F("M14 74h72v16H14z", "#a82531") + O(50, 28, 7, "#a82531") + S("M26 74v16M38 74v16M50 74v16M62 74v16M74 74v16", 2, "#7d1720")],
  "jane-goodall": ["Binoculars", F("M14 48h28v44H14zM58 48h28v44H58z", "#2f3a30") + F("M20 30h18v20H20zM62 30h18v20H62z", "#465246") + F("M42 54h16v14H42z", "#465246") + F("M14 84h28v8H14zM58 84h28v8H58z", "#8fb0b8")],
  "dolly-parton": ["A butterfly", F("M50 52Q24 14 10 30t8 34q14 6 32-4zM50 52q26-38 40-22t-8 34q-14 6-32-4z", "#d94f86") + F("M50 60q-22 2-24 18t18 12zM50 60q22 2 24 18t-18 12z", "#e8872e") + S("M50 44v46M50 44q-4-14-12-18M50 44q4-14 12-18", 3, "#3a2418")],
  "bonnie-tyler": ["A total eclipse", O(50, 58, 36, "#ffd58a") + O(50, 58, 29, "#17171c")],
  "fred-rogers": ["Blue canvas shoes", F("M8 88V58h22l12 14 44 8q8 2 8 8z", "#3a62a8") + F("M6 86h88v8H6z", "#fff7e6") + S("M34 64l8-5M40 71l8-5M48 75l7-5", 3, "#fff7e6")],
  "avicii": ["Black cap, worn backwards", F("M22 76q0-40 34-40t34 40z", "#1d1d22") + F("M26 74h-6q-14 0-16 10 18 6 36-6z", "#2f2f36") + S("M56 36v40", 1.5, "#3f3f48")]
};
const drawn = id => { if (K[id]) return K[id]; const t = THINGS[id]; return t && ICONS[t[0]] && [t[2], ICONS[t[0]](t[1], t[3])]; };
const picture = d => `<svg viewBox="0 0 100 100" aria-hidden="true">${d[1]}</svg>`;
export const keepsake = id => { const d = drawn(id); return d && `<button type="button" class="keep" data-thing="Keep">${picture(d)}<span>${d[0]}</span></button>`; };
export const story = async id => { const d = drawn(id), { WHY } = await import("./why.js"); return `<li class="story">${picture(d)}<div><h3>${d[0]}</h3><p>${WHY[id] || ""}</p></div></li>`; };
export const KEPT = Object.keys(K);
