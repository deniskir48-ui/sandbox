// The model of the city, seen from above at an angle. One rule: a street is a year, a house is a craft, a window is a person.
// Everything is drawn from the list of people, so the city grows by itself.
const U = 20, CX = .866, CY = .42, CZ = .92; // pixels in a unit, and the angle of view
export const CRAFTS = ["music", "film", "word", "stage", "science", "sport"];
export const WALL = { music: "#8a3b3d", film: "#3f6a80", word: "#a56d33", stage: "#6b4668", science: "#53608a", sport: "#35685c" };
const COLS = 3, W = 15.6, D = 11.6, GAP = 2.2, PITCH = 2.05, SLOT = 1.2;
const pt = (x, y, z = 0) => `${((x - y) * CX * U).toFixed(1)},${((x + y) * CY * U - z * CZ * U).toFixed(1)}`;
const poly = (p, fill, e = "") => `<polygon points="${p.map(a => pt(...a)).join(" ")}" fill="${fill}"${e}/>`;
const shade = (c, k) => "#" + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k))).toString(16).padStart(2, "0")).join("");
const flat = (x, y, size, text, cls) => `<text transform="matrix(${CX} ${CY} ${-CX} ${CY} ${pt(x, y).replace(",", " ")})" font-size="${size * U}" class="${cls}">${text}</text>`;
const box = (x, y, w, d, z, h, c) => poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], shade(c, .92)) + poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], shade(c, .66)) + poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], shade(c, 1.28));
const at = (x, y, z) => { const [a, b] = pt(x, y, z).split(","); return [+a, +b]; };

const ROOF = {
  music(x, y, z) { const [a, b] = at(x, y, z + .05); return `<ellipse cx="${a}" cy="${b}" rx="9.500" ry="4.700" fill="#17171c"/><ellipse cx="${a}" cy="${b}" rx="6.500" ry="3.200" fill="none" stroke="#44444f" stroke-width=".5"/><ellipse cx="${a}" cy="${b}" rx="3" ry="1.500" fill="#e2654a"/>`; },
  film(x, y, z) { return box(x - .3, y + .18, .62, .1, z, .42, "#b8323a") + [.08, .24, .4, .54].map(u => { const [a, b] = at(x - .3 + u, y + .28, z + .21); return `<circle cx="${a}" cy="${b}" r="1" fill="#fff0c4"/>`; }).join(""); },
  word(x, y, z) { const a = x - .4, b = x + .4, c = y - .36, d = y + .36, t = z + .42; return poly([[a, c, z], [b, c, z], [b, y, t], [a, y, t]], "#b9a583") + poly([[a, d, z], [b, d, z], [b, y, t], [a, y, t]], "#e0cfa9") + poly([[b, c, z], [b, d, z], [b, y, t]], "#8f7c5e"); },
  stage(x, y, z) { return [-.36, -.1, .16].map(u => { const a = x + u, c = y - .34, d = y + .34; return poly([[a, d, z], [a + .24, d, z], [a, d, z + .3]], "#3a3340") + poly([[a + .24, c, z], [a + .24, d, z], [a, d, z + .3], [a, c, z + .3]], "#ffdc93"); }).join(""); },
  science(x, y, z) { const [a, b] = at(x, y, z); return `<path d="M${a - 8} ${b}a8 8.500 0 0 1 16 0a8 3.800 0 0 1-16 0z" fill="#cfd8dc"/><path d="M${a + 1} ${b - 8.4}q5 2 6 8l-4 2.500q0-6-4-9.500z" fill="#26364a"/><path d="M${a + 3} ${b - 4}l8-6" stroke="#e0b04f" stroke-width="2.600"/>`; },
  sport(x, y, z) { const [a, b] = at(x - .1, y, z); return poly([[x - .3, y - .26, z + .01], [x + .3, y - .26, z + .01], [x + .3, y + .26, z + .01], [x - .3, y + .26, z + .01]], "#6fae62") + `<path d="M${a} ${b}v-14" stroke="#e7e2d6" stroke-width="1"/><path d="M${a} ${b - 14}l9 2.500-9 3z" fill="#e2654a"/>`; }
};
const rnd = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ h >>> 13) >>> 0) / 2 ** 32; };
function tree(x, y, s) { const [a, b] = at(x, y, 0), k = .75 + s * .6, c = ["#24483f", "#2c5546", "#366047"][Math.floor(s * 3)]; return `<ellipse cx="${a + 2}" cy="${b + .6}" rx="${4 * k}" ry="${1.8 * k}" fill="#0002"/><path d="M${a} ${b}v${-4 * k}" stroke="#3a2a22" stroke-width="1.300"/><ellipse cx="${a}" cy="${b - 7 * k}" rx="${3.9 * k}" ry="${4.8 * k}" fill="${c}"/>`; }
function lamp(x, y) { const [a, b] = at(x, y, 0); return `<ellipse cx="${a}" cy="${b}" rx="15" ry="7" fill="#ffd58a" opacity=".16"/><path d="M${a} ${b}v-9" stroke="#141a22" stroke-width=".9"/><circle cx="${a}" cy="${b - 9.5}" r="1.800" fill="#fff0c4"/>`; }

function house(x, y, k, list, street, lit, esc) {
  const w = 1.06, d = .9, floors = Math.ceil(list.length / 5), fh = .66, h = floors * fh + .34, c = WALL[k];
  let s = box(x, y, w, d, 0, h, c);
  list.forEach((p, i) => { // three windows on the street side, two round the corner
    const f = Math.floor(i / 5), j = i % 5, z = .24 + f * fh, t = z + .42;
    const q = j < 3 ? [[x + .1 + j * .31, y + d, z], [x + .33 + j * .31, y + d, z], [x + .33 + j * .31, y + d, t], [x + .1 + j * .31, y + d, t]] : [[x + w, y + d - .14 - (j - 3) * .37, z], [x + w, y + d - .38 - (j - 3) * .37, z], [x + w, y + d - .38 - (j - 3) * .37, t], [x + w, y + d - .14 - (j - 3) * .37, t]];
    s += `<polygon points="${q.map(a => pt(...a)).join(" ")}" data-win="${p.id}" class="pw${lit(p.id) ? " lit" : ""}"/>`;
  });
  return `<g class="hs" data-street="${street}" data-craft="${k}"><title>${esc(`${street}, ${k === "word" ? "books" : k === "stage" ? "art and stage" : k}: ${list.map(p => p.name).join(", ")}`)}</title>${s}${ROOF[k](x + w / 2, y + d / 2, h)}</g>`;
}

/* streets: [{ key, district, slot, people }] in order; districts: [{ key, name }] nine of them, oldest first */
export function drawModel({ districts, streets, lit, esc, built }) {
  let ground = "", things = []; const view = {};
  districts.forEach((ds, i) => {
    const first = things.length;
    const ox = (i % COLS) * (W + GAP), oy = Math.floor(i / COLS) * (D + GAP), e = D + 1.1;
    ground += `<g data-in="${ds.key}"><g class="dist" data-d="${ds.key}">` + poly([[ox - .4, oy + e, -.5], [ox + W, oy + e, -.5], [ox + W, oy + e, 0], [ox - .4, oy + e, 0]], "#7a5438") + poly([[ox + W, oy - .4, -.5], [ox + W, oy + e, -.5], [ox + W, oy + e, 0], [ox + W, oy - .4, 0]], "#50361f")
      + poly([[ox - .4, oy - .4], [ox + W, oy - .4], [ox + W, oy + e], [ox - .4, oy + e]], "#34544f", ` class="lawn"`) + poly([[ox + 7.25, oy], [ox + 7.85, oy], [ox + 7.85, oy + D - 1.3], [ox + 7.25, oy + D - 1.3]], "#1c2733") + flat(ox + .4, oy + D + .72, 1.35, ds.name, "dname") + `</g>`;
    const xs = [], ys = [];
    for (const [x, y, z] of [[ox - .4, oy - .4, 1.6], [ox + W, oy + e, -.5], [ox - .4, oy + e, 0], [ox + W, oy - .4, 0]]) { const [a, b] = at(x, y, z); xs.push(a); ys.push(b); }
    view[ds.key] = [Math.min(...xs) - 8, Math.min(...ys) - 8, Math.max(...xs) - Math.min(...xs) + 16, Math.max(...ys) - Math.min(...ys) + 16];
    streets.filter(s => s.district === ds.key).forEach(st => {
      const x0 = ox + (st.slot > 4 ? 8 : 0), y0 = oy + (st.slot % 5) * PITCH;
      if (!built(st)) return; // years to come are still grass
      ground += `<g class="road" data-street="${st.key}">` + poly([[x0, y0 + 1], [x0 + 7.3, y0 + 1], [x0 + 7.3, y0 + 1.66], [x0, y0 + 1.66]], "#1c2733") + flat(x0 + .25, y0 + 1.52, .58, st.key, "yname") + `</g>`;
      things.push([x0 + 7 + y0 + 1.8, lamp(x0 + 6.9, y0 + 1.78) + lamp(x0 + 3.2, y0 + 1.78)]);
      CRAFTS.forEach((k, n) => {
        const l = st.people.filter(p => p.kind === k), x = x0 + n * SLOT;
        if (l.length) things.push([x + y0 + .8, house(x, y0 + .04, k, l, st.key, lit, esc)]);
        else for (let t = 0; t < 2; t++) { const a = rnd(st.key + k + t), b = rnd(k + t + st.key); if (a > .5) things.push([x + y0 + b * .6 + .5, `<g class="tr">${tree(x + .2 + t * .42 + b * .1, y0 + .2 + b * .5, a)}</g>`]); }
      });
    });
    for (let q = first; q < things.length; q++) things[q][1] = `<g data-in="${ds.key}">${things[q][1]}</g>`;
    ground += "</g>";
  });
  const X = COLS * (W + GAP), Y = Math.ceil(districts.length / COLS) * (D + GAP), l = at(0, Y, 0)[0], r = at(X, 0, 0)[0], b = at(X, Y, 0)[1];
  view.all = [l + 8, -44, r - l + 6, b + 40];
  things.sort((a, b) => a[0] - b[0]);
  return { view, svg: `<svg id="map" viewBox="${view.all.join(" ")}" aria-hidden="true">${ground}${things.map(t => t[1]).join("")}</svg>` };
}
