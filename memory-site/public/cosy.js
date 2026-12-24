// Weather, smoke, the cat and quiet sound. Nothing here is needed for the site to work.
const now = new Date(), month = now.getMonth(), hour = now.getHours();
export const season = month === 11 || month < 2 ? "winter" : month < 5 ? "spring" : month < 8 ? "summer" : "autumn";
document.body.dataset.season = season;
document.body.dataset.night = hour >= 22 || hour < 5 ? "late" : "evening";
const calm = matchMedia("(prefers-reduced-motion:reduce)");
const day = now.getFullYear() * 400 + month * 32 + now.getDate();
const hash = s => { let x = day; for (const c of s) x = Math.imul(x ^ c.charCodeAt(0), 16777619); return (x ^ x >>> 15) >>> 0; };

/* Snow in winter, petals in spring, fireflies in summer, leaves in autumn */
export function weather(canvas, quiet) {
  const g = canvas.getContext("2d"); let w, h, bits = [], last = 0;
  const make = y => { const r = Math.random(); return { x: Math.random() * w, y: y ?? -10, s: 1 + r * 2.2, v: .25 + r * .6, p: Math.random() * 7, c: season === "autumn" ? ["#d98a3a", "#b8522f", "#e0b04f"][Math.floor(r * 3)] : "#f7c9cf" }; };
  const size = () => { const b = canvas.parentElement.getBoundingClientRect(); w = canvas.width = b.width; h = canvas.height = b.height; const n = Math.round(w * (season === "winter" ? .11 : season === "summer" ? .025 : .022)); bits = Array.from({ length: n }, () => make(Math.random() * h)); };
  const draw = t => {
    requestAnimationFrame(draw);
    if (t - last < 33 || document.hidden || quiet() || calm.matches) return;
    const k = Math.min(3, (t - last) / 16); last = t; g.clearRect(0, 0, w, h);
    for (const b of bits) {
      if (season === "summer") { // fireflies wander low over the street
        b.x += Math.sin(t / 1900 + b.p) * .5 * k; b.y += Math.cos(t / 2300 + b.p * 2) * .35 * k; if (b.y < h * .45) b.y = h * (.5 + Math.random() * .45);
        const a = Math.max(0, Math.sin(t / 900 + b.p * 3)); g.fillStyle = `rgba(255,232,140,${a * .25})`; g.beginPath(); g.arc(b.x, b.y, 7, 0, 7); g.fill(); g.fillStyle = `rgba(255,244,190,${a})`; g.beginPath(); g.arc(b.x, b.y, 1.8, 0, 7); g.fill(); continue;
      }
      b.y += b.v * k * (season === "winter" ? 1 : 1.3); b.x += Math.sin(t / 1400 + b.p) * .35 * k;
      if (b.y > h + 8) Object.assign(b, make());
      if (season === "winter") { g.fillStyle = `rgba(255,252,244,${.35 + b.s * .17})`; g.beginPath(); g.arc(b.x, b.y, b.s, 0, 7); g.fill(); }
      else { g.save(); g.translate(b.x, b.y); g.rotate(Math.sin(t / 800 + b.p) * 1.4 + b.p); g.fillStyle = b.c; g.beginPath(); g.ellipse(0, 0, 2 + b.s * 1.3, 1 + b.s * .7, 0, 0, 7); g.fill(); g.restore(); }
    }
  };
  size(); new ResizeObserver(size).observe(canvas.parentElement); requestAnimationFrame(draw);
}

/* The city cat. It sits somewhere on tonight's street, and every day it visits other rooms. */
const FUR = "#2a2226";
export const catSitting = `<button type="button" class="cat" data-cat aria-label="The city cat"><svg viewBox="0 0 90 92"><path class="tail" d="M66 84q24 2 20-20-2-12-9-10 5 14-13 18z" fill="${FUR}"/><path d="M24 90q-6-34 14-44h16q20 12 14 44z" fill="${FUR}"/><path d="M22 14l8 12q14-5 28 0l8-12 2 26q-2 16-23 16T20 40z" fill="${FUR}"/><g class="eyes" fill="#ffd36b"><ellipse cx="36" cy="36" rx="4.500" ry="5.500"/><ellipse cx="54" cy="36" rx="4.500" ry="5.500"/></g><path d="M35.500 32v8M54.500 32v8" stroke="#17171c" stroke-width="1.800"/><path d="M43 44h4l-2 2.500z" fill="#d98a8a"/><path d="M33 90q-1-16 3-24M57 90q1-16-3-24" stroke="#443840" stroke-width="2" fill="none"/></svg></button>`;
export const catAsleep = id => hash(id) % 4 ? "" : `<figure class="nap"><button type="button" class="cat" data-cat aria-label="The city cat, asleep"><svg viewBox="0 0 150 70"><ellipse cx="75" cy="58" rx="70" ry="12" fill="#a8483a"/><ellipse cx="75" cy="53" rx="64" ry="10" fill="#c96a50"/><g class="breath"><path d="M22 52q0-34 48-34 52 0 56 32-4 9-52 9T22 52z" fill="${FUR}"/><path d="M26 40l2-15 10 8q9-3 17 1l10-6 1 16q-1 13-20 13T26 42z" fill="${FUR}"/><path d="M34 43q4 3 8 0M50 43q4 3 8 0" stroke="#ffd36b" stroke-width="1.800" fill="none" stroke-linecap="round"/><path d="M124 48q8 12-14 12-34 1-50-3" stroke="#3b3036" stroke-width="7" fill="none" stroke-linecap="round"/></g></svg></button><figcaption>The city cat came in to sleep</figcaption></figure>`;
export const smoke = `<span class="smoke" aria-hidden="true"><i></i><i></i><i></i></span>`;

/* Sound, only after the button: wind and far bells on the street, a crackling record in a room */
let ac, out, wind, crackle, bell, inRoom = false; export let sounding = false;
function noise(brown) {
  const b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < d.length; i++) { const r = Math.random() * 2 - 1; if (brown) { l = (l + .02 * r) / 1.02; d[i] = l * 3; } else d[i] = Math.random() < .00035 ? r * Math.random() : r * .006; }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); return g;
}
function ring() {
  if (sounding && !inRoom) {
    const f = [392, 440, 523.25, 587.33, 659.25][Math.floor(Math.random() * 5)], t = ac.currentTime;
    for (const [m, v] of [[1, .035], [2.01, .012], [3.02, .005]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + 4); o.connect(g).connect(out); o.start(t); o.stop(t + 4.1); }
  }
  bell = setTimeout(ring, 3500 + Math.random() * 6500);
}
function mix() { if (!ac) return; const t = ac.currentTime; wind.gain.setTargetAtTime(inRoom ? .012 : .09, t, .6); crackle.gain.setTargetAtTime(inRoom ? .5 : 0, t, .6); }
export function room(inside) { inRoom = inside; mix(); }
export function hush(on) { if (ac && sounding) on ? ac.suspend() : ac.resume(); } // while a song plays
export function toggleSound() {
  sounding = !sounding;
  if (!ac) { ac = new AudioContext(); out = ac.createGain(); out.gain.value = .8; out.connect(ac.destination); wind = noise(true); crackle = noise(false); ring(); }
  sounding ? ac.resume() : ac.suspend(); mix(); return sounding;
}
export function purr(el) {
  el.classList.remove("petted"); void el.offsetWidth; el.classList.add("petted");
  try { const c = new AudioContext(), o = c.createOscillator(), l = c.createOscillator(), a = c.createGain(), g = c.createGain(), t = c.currentTime; o.type = "sawtooth"; o.frequency.value = 52; l.frequency.value = 23; a.gain.value = .05; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t + .3); g.gain.linearRampToValueAtTime(0, t + 1.8); const f = c.createBiquadFilter(); f.frequency.value = 260; l.connect(a).connect(g.gain); o.connect(f).connect(g).connect(c.destination); o.start(); l.start(); o.stop(t + 1.9); l.stop(t + 1.9); o.onended = () => c.close(); } catch {}
}
