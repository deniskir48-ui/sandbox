// The picture a visitor can take away: an evening house and the window they lit. Drawn in the browser, sent nowhere.
const W = 1080, H = 1920, SERIF = '"Young Serif", Georgia, serif', SANS = "Figtree, system-ui, sans-serif";
const X0 = 84, X1 = W - X0, GROUND = 1672, SIGN = 1544;

function lines(c, text, max) { // breaks between words, and inside a word only when it is wider than the paper
  const out = [];
  for (const part of text.split("\n")) {
    let l = "";
    for (let w of part.split(/\s+/)) {
      if (l && c.measureText(`${l} ${w}`).width > max) { out.push(l); l = ""; }
      while (c.measureText(w).width > max) { let n = w.length; while (n > 1 && c.measureText(w.slice(0, n)).width > max) n--; out.push(w.slice(0, n)); w = w.slice(n); }
      l = l ? `${l} ${w}` : w;
    }
    if (l) out.push(l);
  }
  return out;
}
function title(c, name) { // one line if it stays large, otherwise the most even two
  const at = (l, s) => { c.font = `400 ${s}px ${SERIF}`; return Math.max(...l.map(x => c.measureText(x).width)) <= W - 150; };
  const w = name.split(" "), two = w.slice(1).map((_, i) => [w.slice(0, i + 1).join(" "), w.slice(i + 1).join(" ")]).sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0];
  for (let s = 132; s >= 92; s -= 4) if (at([name], s)) return [[name], s];
  for (let s = 112; s >= 48; s -= 4) if (at(two || [name], s)) return [two || [name], s];
  return [two || [name], 48];
}
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* p: name and years; src: portrait; wall: colour of the house; note: the visitor's own words, if any */
export async function card({ name, years, src, wall, credit, site, note, by }) {
  await Promise.all([[`400 100px ${SERIF}`, name + "A Light Still On"], [`500 40px ${SANS}`, name + (note || "") + (by || "")], [`600 40px ${SANS}`, "abc"]].map(([f, t]) => document.fonts.load(f, t).catch(() => 0)));
  const img = src && await load(src).catch(() => null);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"), box = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(x, y, w, h); };
  const text = (t, x, y, font, fill, align = "center") => { c.font = font; c.fillStyle = fill; c.textAlign = align; c.fillText(t, x, y); };

  // the evening
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  [[0, "#1b2340"], [.3, "#3b3358"], [.55, "#8a4c5c"], [.8, "#d07a52"], [1, "#eaa566"]].forEach(([o, k]) => sky.addColorStop(o, k)); box(0, 0, W, H, sky);
  for (let i = 0, s = 7; i < 70; i++) { s = s * 48271 % 2147483647; const x = s % W, y = s % 9973 / 9973 * 760; c.globalAlpha = .25 + s % 60 / 100; c.fillStyle = "#fff"; c.beginPath(); c.arc(x, y, 1.2 + s % 3, 0, 7); c.fill(); } c.globalAlpha = 1;

  // who it is for
  const [nm, size] = title(c, name); let y = 250;
  text("I left a light on for", W / 2, y, `500 46px ${SANS}`, "#ffdf9e");
  y += 26; for (const l of nm) text(l, W / 2, y += size * 1.04, `400 ${size}px ${SERIF}`, "#fff8ea");
  text(years, W / 2, y += 72, `500 42px ${SANS}`, "#f3dfd0");

  // the street: dark houses on both sides, and theirs
  const top = y + 74;
  for (const [x, w, t, k] of [[-40, 160, top + 190, "#3c2f49"], [W - 120, 160, top + 110, "#2f3d4d"]]) {
    box(x, t, w, GROUND - t, k); box(x - 12, t - 16, w + 24, 20, "#d9cdbd");
    for (let r = t + 70; r < GROUND - 160; r += 190) box(x < 0 ? 8 : W - 62, r, 54, 104, "#1f1d2c");
  }
  c.save(); c.shadowColor = "#0007"; c.shadowBlur = 40; box(X0, top, X1 - X0, GROUND - top, wall); c.restore();
  const shade = c.createLinearGradient(X0, 0, X1, 0); [[0, "#0006"], [.25, "#0000"], [.75, "#0000"], [1, "#0006"]].forEach(([o, k]) => shade.addColorStop(o, k)); box(X0, top, X1 - X0, GROUND - top, shade);
  box(X0 - 22, top - 24, X1 - X0 + 44, 30, "#f6ecdb"); box(X0 - 10, top + 6, X1 - X0 + 20, 12, "#0004");
  for (let x = X0 + 34; x < X1 - 10; x += 47) { c.save(); c.shadowColor = "#ffc45c"; c.shadowBlur = 16; c.fillStyle = "#ffd98a"; c.beginPath(); c.arc(x, top + 36, 6, 0, 7); c.fill(); c.restore(); }

  // the visitor's note takes the room it needs, the window takes the rest
  const from = top + 92, till = SIGN - 34; let paper = null;
  if (note) for (let s = 44; ; s -= 2) {
    c.font = `500 ${s}px ${SANS}`; const l = lines(c, note, 780), h = l.length * s * 1.36 + (by ? s * 1.5 : 0) + 92;
    if (h <= (till - from) * .4 || s <= 28) { paper = { s, l, h }; break; }
  }
  const h = Math.min(760, till - from - 62 - (paper ? paper.h + 44 : 0)), w = h * .8, x = (W - w) / 2, wy = from + Math.max(0, (till - from - 62 - (paper ? paper.h + 44 : 0) - h) / 2);
  c.save(); c.globalCompositeOperation = "lighter"; const R = w * 1.25, g = c.createRadialGradient(W / 2, wy + h / 2, w * .3, W / 2, wy + h / 2, R);
  g.addColorStop(0, "#ffbe5ccc"); g.addColorStop(.5, "#ff9d3a55"); g.addColorStop(1, "#ff9d3a00"); c.beginPath(); c.rect(X0, top + 18, X1 - X0, SIGN - top - 18); c.clip(); box(0, 0, W, H, g); c.restore();
  c.save(); c.shadowColor = "#ffd27a"; c.shadowBlur = 90; box(x - 18, wy - 18, w + 36, h + 36, "#ffe7b3"); c.shadowBlur = 40; box(x - 18, wy - 18, w + 36, h + 36, "#ffe7b3"); c.restore();
  if (img) { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight), sw = w / k, sh = h / k; c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, wy, w, h); }
  else { box(x, wy, w, h, "#f3c877"); text(name.split(" ").map(a => a[0]).join(""), W / 2, wy + h / 2 + 50, `400 150px ${SERIF}`, "#5b3a26"); }
  box(x - 44, wy + h + 18, w + 88, 26, "#fff4dd"); box(x - 34, wy + h + 44, w + 68, 8, "#0004");

  if (paper) {
    const pw = 868, py = wy + h + 96; c.save(); c.translate(W / 2, py + paper.h / 2); c.rotate(-.012); c.translate(-W / 2, -py - paper.h / 2);
    c.save(); c.shadowColor = "#0008"; c.shadowBlur = 26; c.shadowOffsetY = 10; box((W - pw) / 2, py, pw, paper.h, "#fff6e3"); c.restore();
    c.fillStyle = "#c14f3c"; c.beginPath(); c.arc(W / 2, py + 24, 11, 0, 7); c.fill();
    let ty = py + 46; for (const l of paper.l) text(l, (W - 780) / 2, ty += paper.s * 1.36, `500 ${paper.s}px ${SANS}`, "#2a1f22", "left");
    if (by) text(by, (W - 780) / 2, ty + paper.s * 1.5, `500 ${paper.s * .84}px ${SANS}`, "#6b5a55", "left");
    c.restore();
  }

  // the sign, the door and the pavement
  box(X0, SIGN, X1 - X0, GROUND - SIGN, "#0000004d"); box(X0, SIGN - 6, X1 - X0, 6, "#ffffff26");
  text("A Light Still On", X0 + 48, SIGN + 86, `400 58px ${SERIF}`, "#fff3da", "left");
  c.save(); c.shadowColor = "#ffc45c"; c.shadowBlur = 40; c.fillStyle = "#ffd27a"; c.beginPath(); c.moveTo(X1 - 126, GROUND); c.lineTo(X1 - 126, SIGN + 62); c.arc(X1 - 90, SIGN + 62, 36, Math.PI, 0); c.lineTo(X1 - 54, GROUND); c.fill(); c.restore();
  box(0, GROUND, W, H - GROUND, "#2b2126"); box(0, GROUND, W, 14, "#f6ecdb");
  if (site) text(site, W / 2, GROUND + 96, `600 42px ${SANS}`, "#ffdf9e");
  if (credit) { c.font = `500 24px ${SANS}`; lines(c, credit, W - 160).slice(0, 2).forEach((l, i) => text(l, W / 2, GROUND + (site ? 168 : 120) + i * 32, `500 24px ${SANS}`, "#c4b4b2")); }
  return new Promise(ok => cv.toBlob(ok, "image/jpeg", .9));
}
