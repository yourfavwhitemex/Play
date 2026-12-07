// The Arcade's effects layer: one pixelated canvas over the page.
// Fireworks and the coin burst are pixelfx effects (github.com/patch-gg/pixelfx, MIT; see vendor/pixelfx/NOTICE.md).
// The launch iris is the shape reveal from Universal-Transition-Shader (github.com/cashew-olddew, CC0),
// redrawn with a Bayer-dithered edge and gold rim, the same one FLOODED LA uses.
// Sounds: HAP 8-Bit SFX & Music Pack V2 (Hunter Audio Production), used under its game license, see sfx/NOTICE.txt.
import { createFrame, clearFrame, createFx, composite } from "./vendor/pixelfx/src/core/index.js";
import * as firework from "./vendor/pixelfx/src/fx/explosions/firework-burst.js";
import * as burst from "./vendor/pixelfx/src/fx/pickups/collect-burst.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const cv = document.getElementById("fx");
const ctx = cv.getContext("2d");
let S = 3, frame, img, live = [], iris = null, last = 0, raf = 0;

function size() {
  S = innerWidth < 700 ? 2 : 3;
  const w = Math.ceil(innerWidth / S), h = Math.ceil(innerHeight / S);
  if (frame && frame.w === w && frame.h === h) return;
  cv.width = w; cv.height = h;
  frame = createFrame(w, h);
  img = new ImageData(w, h);
}
size();
addEventListener("resize", size);

/* ---------- sound ---------- */
const KEY = "arcade-sound";
let soundOn = true;
try { soundOn = localStorage.getItem(KEY) !== "off"; } catch {}
const clips = {};
for (const n of ["hap-select", "hap-click", "hap-coin", "hap-start", "hap-boom"]) {
  const a = new Audio(`sfx/${n}.mp3`); a.preload = "auto"; clips[n] = a;
}
export function play(n, vol = 0.6) {
  if (!soundOn) return;
  const a = clips[n].cloneNode(); a.volume = vol;
  a.play().catch(() => {});
}
export function setSound(on) {
  soundOn = on;
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {}
}
export const soundIsOn = () => soundOn;

/* ---------- effects ---------- */
const toFx = (cx, cy) => ({ x: Math.round(cx / S), y: Math.round(cy / S) });
const GOLDS = ["#3a1d02", "#7a4206", "#c4800f", "#ffc83d", "#ffe08a", "#fff4cc", "#ffffff"];
const PINKS = ["#3d0a33", "#701560", "#b0228f", "#ff4f9a", "#ff9ccb", "#ffd2f6", "#ffffff"];
const MINTS = ["#04210f", "#0b4a26", "#1d8a4c", "#58f29a", "#a8ffd0", "#e2fff0", "#ffffff"];

export function fireworkAt(cx, cy, k = 0) {
  if (calm) return;
  const p = toFx(cx, cy);
  live.push(createFx(firework, { ...p, seed: 3 + k * 7, palette: [PINKS, GOLDS, MINTS][k % 3] }));
  kick();
}
export function burstAt(cx, cy) {
  if (calm) return;
  const p = toFx(cx, cy);
  live.push(createFx(burst, { ...p, y: p.y + 20, seed: 5 }));
  kick();
}

/** Close a pixel iris onto (cx, cy), then call done. */
export function irisTo(cx, cy, done, dur = 0.5) {
  if (calm) { done(); return; }
  iris = { x: cx / S, y: cy / S, t: 0, dur, done };
  kick();
}
export function reset() { live = []; iris = null; draw(); }

const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (B[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const ease = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function drawIris() {
  const w = cv.width, h = cv.height, p = Math.min(1, iris.t / iris.dur);
  const max = Math.hypot(w, h), r = max * (1 - ease(p));
  const cx = Math.round(iris.x), cy = Math.round(iris.y);
  ctx.fillStyle = "#08050f";
  if (r < 1) { ctx.fillRect(0, 0, w, h); return; }
  const R2 = (r + 3) * (r + 3);
  for (let y = 0; y < h; y++) {
    const dy = y - cy;
    if (dy * dy >= R2) { ctx.fillRect(0, y, w, 1); continue; }
    const hw = Math.sqrt(R2 - dy * dy) | 0;
    if (cx - hw > 0) ctx.fillRect(0, y, cx - hw, 1);
    if (cx + hw < w) ctx.fillRect(cx + hw, y, w - cx - hw, 1);
  }
  for (let y = Math.max(0, cy - r - 3); y < Math.min(h, cy + r + 3); y++)
    for (let x = Math.max(0, cx - r - 3); x < Math.min(w, cx + r + 3); x++) {
      const d = Math.hypot(x - cx, y - cy) - r;
      if (d >= 0 && d < 3 && d / 3 <= bay(x, y)) ctx.fillRect(x, y, 1, 1);
    }
  if (r > 4) {
    ctx.fillStyle = "#ffc83d";
    const n = Math.max(12, (r * 4) | 0);
    for (let q = 0; q < n; q++) {
      const a = (q / n) * Math.PI * 2, px = Math.round(cx + Math.cos(a) * (r - 1)), py = Math.round(cy + Math.sin(a) * (r - 1));
      if ((px + py) & 1) ctx.fillRect(px, py, 1, 1);
    }
  }
}

function draw() {
  clearFrame(frame);
  for (const f of live) f.draw(frame);
  composite(frame, img.data, null);
  ctx.putImageData(img, 0, 0);
  if (iris) drawIris();
}

function tick(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
  live = live.filter(f => { f.update(dt); return f.t < f.meta.duration; });
  if (iris) {
    iris.t += dt;
    if (iris.t >= iris.dur + 0.08 && iris.done) { const d = iris.done; iris.done = null; d(); }
  }
  draw();
  raf = live.length || iris ? requestAnimationFrame(tick) : 0;
}
function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

// coming back with the browser's back button restores the page as it was left: clear the iris
addEventListener("pageshow", e => { if (e.persisted) reset(); });
