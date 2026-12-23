// cabinets.js: a small living pixel scene on each game's cabinet screen.
//
// Painted with the Pixel Worlds kit (github.com/finktheartist/pixel-worlds, MIT, see vendor/pixel-worlds/LICENSE):
// paint smooth in true colours, multiply by the light, crush every pixel to one fixed palette with a 4x4 dither.
// The lighting follows the LutLight2D idea (github.com/NullTale/LutLight2D, technique only, no code): one number
// per cabinet, its power, drives every light in the scene, and the palette lookup keeps the result in '96 colours.
// Idle cabinets run dim in attract mode. Hover, focus or (on a phone) scrolling one to the middle powers it up.
import "./vendor/pixel-worlds/kit.js";

const W = 128, H = 96;
const PAL = [
  "#04030a", "#0b0618", "#120b22", "#1c1235", "#2b1653", "#3a2a63", "#4a1f7a",
  "#0b0a24", "#1d1f4a", "#2a2d55", "#3a3f70", "#1a3a7a", "#2f5fae", "#4fa8f0", "#6fa8ff", "#8ea6e0", "#6ec6ff", "#bfe8ff", "#e4f4ff",
  "#701560", "#b0228f", "#ff4f9a", "#ff9ccb", "#f6b6c6", "#5a4a8a", "#7a7ab8", "#9a8ad0", "#b9addf",
  "#3a1d02", "#7a4206", "#c4800f", "#ff7a3d", "#ffc83d", "#ffe08a", "#fff4cc", "#c4502a", "#8a3a4a", "#6a2a4a",
  "#8a5a2a", "#c47a3a", "#a8602e", "#f4d6a0", "#6a3a2a",
  "#04210f", "#0b4a26", "#1d6a3a", "#2f7a3a", "#2f8a3a", "#3a9a44", "#4fb04a", "#8ad06a",
  "#ffffff", "#6a5c50", "#3c3430",
];
const k = PixelKit({ w: W, h: H, palette: PAL, spread: 12 });
const { rc, hash } = k;

const still = draw => { const c = document.createElement("canvas"); c.width = W; c.height = H; k.on(c.getContext("2d"), draw); return c; };
const mixN = (a, b, v) => Math.round(a + (b - a) * v);
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, v) => { const A = hex(a), B = hex(b); return `rgb(${A.map((x, i) => mixN(x, B[i], v)).join(",")})`; };
// paint a still into a layer, light it, rim it, put it down
function lay(src, S, rim) {
  const L = k.layer(() => k.g.drawImage(src, 0, 0));
  k.lit(L, S);
  if (rim) for (const r of rim) k.rim(L, ...r);
  k.g.drawImage(L, 0, 0); k.release(L);
}
// a ball, a football: one arc over the top of the screen, from a to b, peaking near the top edge
function arc(p, ax, ay, bx, peak) { return [Math.round(ax + (bx - ax) * p), Math.round(ay - Math.sin(p * Math.PI) * (ay - peak))]; }

/* ───────── FLOODED LA: rain over downtown at night, the flood in the street ───────── */
function floodedLA() {
  const B = [[0, 10, 46], [9, 14, 62], [22, 9, 38], [30, 11, 54], [86, 12, 50], [97, 9, 66], [105, 13, 44], [117, 11, 58]];
  const WIN = [];
  for (const [x, w, h] of B) for (let y = 78 - h + 3; y < 74; y += 4) for (let xx = x + 2; xx < x + w - 2; xx += 3) WIN.push([xx, y, hash(xx, y)]);
  const sky = still(() => { k.g.fillStyle = k.lin(0, 0, 0, 78, "#070616", "#1d1f4a", "#2a2d55"); k.g.fillRect(0, 0, W, 78); });
  const city = still(() => {
    for (const [x, w, h] of B) { rc(x, 78 - h, w, h, "#3a3f70"); rc(x, 78 - h, w, 1, "#5a4a8a"); }
    rc(46, 50, 2, 28, "#6a5c50"); rc(44, 48, 7, 2, "#6a5c50");   // the streetlamp
  });
  const water = still(() => { k.g.fillStyle = k.lin(0, 78, 0, 96, "#2f5fae", "#1a3a7a"); k.g.fillRect(0, 78, W, 18); });
  return (t, v) => {
    const ph = t % 6.5, flash = ph < 0.08 ? 1 : ph > 0.16 && ph < 0.22 ? 0.6 : 0;
    k.begin(); k.g.drawImage(sky, 0, 0);
    if (flash) { k.g.globalAlpha = flash * 0.5; rc(0, 0, W, 78, "#9a8ad0"); k.g.globalAlpha = 1; }
    const S = { amb: `rgb(${mixN(70, 190, flash)},${mixN(74, 190, flash)},${mixN(130, 230, flash)})`, lights: [[47, 52, 28 + 30 * v, "255,190,90", 0.15 + 0.85 * v]] };
    lay(city, S, [[-1.2, 0, 47, 52, 40, "255,200,120", 0.7 * v]]);
    lay(water, S);
    const on = 0.18 + 0.72 * v;
    for (const [x, y, h] of WIN) if (h < on) rc(x, y, 1, 2, h < on * 0.5 ? "#ffc83d" : "#ffe08a");
    k.glow(47, 50, 8 + 8 * v, "255,200,110", 0.25 + 0.6 * v);
    rc(45, 49, 4, 2, v > 0.3 ? "#fff4cc" : "#7a4206");
    const art = k.crush();
    k.on(k.actx, () => {
      // the windows, broken up in the water
      for (const [x, y, h] of WIN) if (h < on && (x * 7 + ((t * 8) | 0)) % 5 < 2) { const ry = 79 + ((78 - y) * 0.22) | 0; if (ry < 95) rc(x + Math.round(Math.sin(t * 3 + y) * 1.5), ry, 1, 1, "#c4800f"); }
      for (let i = 0; i < 14; i++) { const y = 80 + ((i * 5) % 15), x = (((i * 37 + t * (6 + (i % 3) * 3)) % (W + 8)) - 4) | 0; rc(x, y, 3, 1, "#6fa8ff"); }
      // rain, slanting the way it does on the game's icon
      for (let i = 0; i < 64; i++) {
        const sp = 90 + (i % 5) * 14, y = ((hash(i, 2) * H + t * sp) % (H + 8)) - 4, x = Math.round(hash(i, 1) * (W + 30) - y * 0.3), yy = y | 0;
        rc(x, yy, 1, 2, i % 3 ? "#8ea6e0" : "#bfe8ff"); rc(x - 1, yy + 2, 1, 1, "#8ea6e0");
      }
      if (flash > 0.5) { let x = 112; for (let y = 0; y < 34; y += 3) { const nx = x + Math.round((hash(y, (t / 6.5) | 0) - 0.5) * 5); rc(Math.min(x, nx), y, Math.abs(nx - x) + 1, 1, "#ffffff"); rc(nx, y, 1, 3, "#ffffff"); x = nx; } }
    });
    return art;
  };
}

/* ───────── GOLFFELLAS: an Arizona fairway at sundown ───────── */
function golffellas() {
  const mesas = still(() => {
    k.poly([[0, 63], [0, 50], [6, 50], [9, 46], [24, 46], [28, 52], [34, 52], [38, 63]], "#8a3a4a");
    k.poly([[84, 63], [89, 54], [95, 54], [98, 48], [118, 48], [121, 53], [128, 53], [128, 63]], "#6a2a4a");
  });
  const ground = still(() => {
    k.g.fillStyle = k.lin(0, 62, 0, 74, "#c47a3a", "#a8602e"); k.g.fillRect(0, 62, W, 12);
    for (let y = 74; y < 96; y++) rc(0, y, W, 1, ((y - 74) >> 2) & 1 ? "#2f8a3a" : "#3a9a44");
    rc(0, 74, W, 1, "#4fb04a");
    for (const [x, y] of [[4, 68], [40, 66], [82, 70], [123, 67]]) k.ell(x, y, 2, 1, "#6a3a2a");
  });
  const cactus = (x, y, h, c) => {
    rc(x - 2, y - h, 4, h, c); rc(x - 1, y - h - 1, 2, 1, c);
    rc(x - 6, y - h + 9, 4, 2, c); rc(x - 6, y - h + 3, 3, 7, c);
    rc(x + 2, y - h + 13, 4, 2, c); rc(x + 3, y - h + 7, 3, 7, c);
  };
  const cacti = still(() => { cactus(14, 74, 26, "#2f7a3a"); cactus(118, 74, 20, "#2f7a3a"); cactus(30, 66, 10, "#1d6a3a"); });
  return (t, v) => {
    const sx = 106, sy = 59;
    k.begin();
    k.g.fillStyle = k.lin(0, 0, 0, 63, mixHex("#120b22", "#2b1653", v), mixHex("#701560", "#ff4f9a", v), mixHex("#c4502a", "#ffc83d", v));
    k.g.fillRect(0, 0, W, 63);
    k.glow(sx, sy, 14 + 16 * v, "255,200,80", 0.3 + 0.5 * v);
    k.ell(sx, sy, 8, 8, v > 0.5 ? "#ffe08a" : "#ff7a3d");
    const S = { amb: `rgb(${mixN(112, 175, v)},${mixN(80, 125, v)},${mixN(130, 125, v)})`, lights: [[sx, sy - 4, 70 + 50 * v, "255,170,90", 0.35 + 0.65 * v]] };
    lay(mesas, S, [[-1.2, 0, sx, sy, 100, "255,210,120", 0.4 + 0.5 * v]]);
    lay(ground, S);
    lay(cacti, S, [[-1.2, 0, sx, sy, 120, "255,220,140", 0.5 + 0.5 * v]]);
    const art = k.crush();
    k.on(k.actx, () => {
      for (let i = 0; i < 20; i++) if (hash(i, 7) > v + 0.15 && ((t * 2 + i) | 0) % 5) rc((hash(i, 9) * W) | 0, (hash(i, 8) * 28) | 0, 1, 1, "#ffe08a");
      const fx = 96, fy = 61;
      rc(fx, fy, 1, 14, "#fff4cc"); rc(fx - 1, fy + 14, 3, 1, "#04210f");
      const wv = ((t * 5) | 0) % 2; rc(fx + 1, fy, 5, 3, "#ff4f9a"); rc(fx + 6, fy + wv, 1, 2, "#ff4f9a");
      // a drive every 3.2 s, up over the screen and down by the pin
      const p = (t % 3.2) / 2.1;
      if (p < 1) { const [x, y] = arc(p, 6, 82, 92, 3); rc(x, Math.round(82 + (75 - 82) * p), 2, 1, "#1d6a3a"); rc(x, y, 2, 2, "#ffffff"); }
      else if (p < 1.4) { const x = Math.round(92 + (p - 1) * 6); rc(x, 75, 2, 2, "#ffffff"); }
    });
    return art;
  };
}

/* ───────── OPEN HOUSE '96: a sunny street in the valley, sign out on the lawn ───────── */
function openHouse() {
  const sky = still(() => { k.g.fillStyle = k.lin(0, 0, 0, 58, "#4fa8f0", "#6ec6ff", "#bfe8ff"); k.g.fillRect(0, 0, W, 60); });
  const hills = still(() => k.poly([[0, 60], [0, 46], [12, 40], [22, 44], [36, 36], [52, 42], [64, 38], [80, 44], [94, 37], [108, 42], [120, 39], [128, 42], [128, 60]], "#7a7ab8"));
  const homes = still(() => {
    // the far side of the street: hedges and treetops, then the road
    rc(0, 58, W, 18, "#2f8a3a"); for (let x = 0; x < W; x += 7) k.ell(x + 3, 58, 5, 4, x % 14 ? "#3a9a44" : "#2f7a3a");
    rc(0, 74, W, 6, "#9a8ad0"); rc(0, 74, W, 1, "#b9addf"); for (let x = 2; x < W; x += 12) rc(x, 77, 6, 1, "#fff4cc");
    rc(0, 58, 30, 22, "#f4d6a0"); k.poly([[-3, 59], [15, 48], [33, 59]], "#c4502a");
    rc(4, 64, 8, 6, "#2f5fae"); rc(4, 64, 8, 1, "#e4f4ff"); rc(19, 67, 6, 13, "#8a5a2a"); rc(23, 73, 1, 1, "#ffc83d");
    rc(98, 60, 30, 20, "#f6b6c6"); k.poly([[95, 61], [113, 50], [131, 61]], "#c4502a");
    rc(103, 66, 8, 6, "#2f5fae"); rc(103, 66, 8, 1, "#e4f4ff"); rc(117, 67, 6, 13, "#5a4a8a");
    for (let y = 80; y < 96; y++) rc(0, y, W, 1, ((y - 80) >> 2) & 1 ? "#4fb04a" : "#3a9a44");
    rc(0, 80, W, 1, "#8ad06a");
    for (const x of [32, 90]) { k.ell(x, 79, 5, 3, "#2f7a3a"); }
  });
  const palm = (x, base, h, sway) => {
    for (let i = 0; i < h; i++) { const f = i / h, dx = Math.round(sway * f * f * 3); rc(x + dx, base - i, 2, 1, i % 3 ? "#8a5a2a" : "#6a3a2a"); }
    const tx = x + Math.round(sway * 3), ty = base - h;
    for (const [a, l] of [[-2.7, 10], [-2.2, 11], [-1.6, 8], [-0.9, 11], [-0.4, 10]]) {
      const b = a + sway * 0.12; k.strokeP("#2f8a3a", 2, c => { c.moveTo(tx + 1, ty); c.quadraticCurveTo(tx + 1 + Math.cos(b) * l * 0.6, ty + Math.sin(b) * l * 0.6 - 2, tx + 1 + Math.cos(b) * l, ty + Math.sin(b) * l + 4); });
    }
  };
  return (t, v) => {
    k.begin(); k.g.drawImage(sky, 0, 0);
    for (let i = 0; i < 3; i++) { const x = ((i * 53 + t * (3 + i)) % (W + 40)) - 20, y = 8 + i * 9; k.ell(x, y, 9, 3, "#ffffff"); k.ell(x + 5, y - 2, 5, 3, "#ffffff"); k.ell(x, y + 2, 9, 1.5, "#bfe8ff"); }
    const S = { amb: `rgb(${mixN(200, 255, v)},${mixN(196, 248, v)},${mixN(222, 235, v)})`, lights: [[14, 4, 120, "255,230,170", 0.3 * v]] };
    lay(hills, S);
    lay(homes, S, [[1.2, 0, 14, 4, 140, "255,245,210", 0.5 * v]]);
    const sw = Math.sin(t * 1.3);
    const P = k.layer(() => { palm(8, 82, 34, sw); palm(122, 82, 28, Math.sin(t * 1.3 + 1)); });
    k.lit(P, S); k.g.drawImage(P, 0, 0); k.release(P);
    const art = k.crush();
    k.on(k.actx, () => {
      // the sign, and two balloons on it
      rc(111, 90, 1, 6, "#6a5c50");
      rc(97, 80, 29, 11, "#c4502a"); rc(98, 81, 27, 9, "#fff4cc");
      k.ptext("OPEN", 100, 82, "#c4502a");
      for (const [bx, c, ph] of [[97, "#ff4f9a", 0], [125, "#ffc83d", 1.7]]) {
        const by = 70 + Math.round(Math.sin(t * 2 + ph) * 1.5);
        rc(bx, by + 4, 1, 81 - by - 4, "#fff4cc"); rc(bx - 2, by, 5, 4, c); rc(bx - 1, by - 1, 3, 1, c); rc(bx - 1, by + 4, 3, 1, c); rc(bx - 1, by, 1, 1, "#ffffff");
      }
      // a sprinkler on the front lawn
      const ang = Math.sin(t * 1.4) * 0.9;
      for (let i = 0; i < 10; i++) { const p = (t * 1.2 + i / 10) % 1, x = Math.round(36 + Math.sin(ang) * p * 22), y = Math.round(90 - Math.sin(p * Math.PI) * 8 - p * 2); rc(x, y, 1, 1, i % 2 ? "#bfe8ff" : "#e4f4ff"); }
      rc(35, 90, 3, 2, "#6a5c50");
    });
    return art;
  };
}

/* ───────── The Fernando Mendoza Experience: a stadium at night, lights coming on ───────── */
function mendoza() {
  const sky = still(() => { k.g.fillStyle = k.lin(0, 0, 0, 48, "#0b0618", "#2b1653", "#4a1f7a"); k.g.fillRect(0, 0, W, 50); });
  const FANS = ["#b9addf", "#ff9ccb", "#f4d6a0", "#8a5a2a", "#ffc83d", "#9a8ad0", "#ffffff"];
  const stands = still(() => {
    rc(0, 40, W, 27, "#2b1653");
    for (let y = 42; y < 66; y += 4) rc(0, y + 2, W, 1, "#3a2a63");
    for (let y = 42; y < 66; y += 2) for (let x = (y & 2); x < W; x += 2) if (hash(x, y) < 0.8) rc(x, y, 1, 1, FANS[(hash(y, x) * FANS.length) | 0]);
    rc(0, 40, W, 1, "#ffc83d");
    for (const x of [9, 117]) { rc(x, 14, 2, 26, "#6a5c50"); rc(x - 6, 7, 14, 8, "#3c3430"); }
  });
  const field = still(() => {
    for (let y = 67; y < 96; y++) rc(0, y, W, 1, ((y - 67) / 5 | 0) & 1 ? "#2f8a3a" : "#3a9a44");
    rc(0, 67, W, 1, "#fff4cc");
    for (let i = -3; i <= 11; i++) k.strokeP("rgba(228,244,246,.85)", 1, c => { c.moveTo(64 + (i * 12 - 64) * 0.55, 68); c.lineTo(i * 12, 96); });
  });
  return (t, v) => {
    k.begin(); k.g.drawImage(sky, 0, 0);
    const S = { amb: "rgb(78,66,140)", lights: [[10, 12, 60 + 70 * v, "255,250,230", v], [118, 12, 60 + 70 * v, "255,250,230", v]] };
    lay(stands, S, [[0, 1.2, 64, 0, 140, "255,240,200", 0.4 * v]]);
    lay(field, S);
    for (const bx of [4, 112]) {
      k.glow(bx + 6, 11, 6 + 22 * v, "255,250,230", 0.6 * v);
      for (let j = 0; j < 6; j++) for (let r = 0; r < 2; r++) rc(bx + 1 + j * 2, 8 + r * 3, 1, 2, v > 0.15 + (j + r * 6) * 0.06 ? "#fff4cc" : "#3a2a63");
    }
    const art = k.crush();
    k.on(k.actx, () => {
      for (let i = 0; i < 16; i++) if (hash(i, 7) > v * 1.4) rc((hash(i, 9) * W) | 0, (hash(i, 8) * 30) | 0, 1, 1, "#b9addf");
      // camera flashes in the crowd
      const n = 2 + Math.round(8 * v), f = (t * 8) | 0;
      for (let i = 0; i < n; i++) if (hash(i, f) < 0.35) { const x = (hash(i * 3, f) * W) | 0, y = 42 + ((hash(f, i) * 22) | 0); rc(x, y, 1, 1, "#ffffff"); rc(x - 1, y, 3, 1, "#fff4cc"); rc(x, y - 1, 1, 3, "#fff4cc"); }
      // pennants on the rim
      for (let x = 4; x < W; x += 10) { const wv = ((t * 4 + x) | 0) % 2; rc(x, 35, 1, 5, "#6a5c50"); rc(x + 1, 35, 3, 2, x % 20 ? "#ffc83d" : "#9a8ad0"); rc(x + 4, 35 + wv, 1, 1, x % 20 ? "#ffc83d" : "#9a8ad0"); }
      // a spiral, every 3.6 s
      const p = (t % 3.6) / 2.4;
      if (p < 1) { const [x, y] = arc(p, 8, 86, 120, 2); rc(x, y, 4, 2, "#c47a3a"); rc(x + 1, y - 1, 2, 1, "#c47a3a"); rc(x + 1, y + 2, 2, 1, "#8a5a2a"); rc(x + 2, y, 1, 1, "#ffffff"); }
    });
    return art;
  };
}

/* ───────── CLEEROY'S COCK FIGHT CLUB: a county fair barn ring at night, two roosters trading jabs ───────── */
function cockFightClub() {
  const barn = still(() => {
    // plank wall, a beam, and the crowd in the stands
    for (let x = 0; x < W; x += 6) rc(x, 0, 6, 66, (x / 6) & 1 ? "#3a1d02" : "#6a3a2a");
    for (let x = 0; x < W; x += 6) rc(x, 0, 1, 66, "#3a1d02");
    rc(0, 14, W, 3, "#7a4206"); rc(0, 14, W, 1, "#a8602e");
    for (let x = 2; x < W; x += 5) k.ell(x + 2, 56 + (hash(x, 3) * 3 | 0), 2.5, 3, hash(x, 5) < 0.5 ? "#3c3430" : "#6a5c50");
  });
  const ring = still(() => {
    // the canvas, then the ropes and two striped corner posts
    for (let y = 66; y < 96; y++) rc(0, y, W, 1, (y >> 2) & 1 ? "#c4800f" : "#c47a3a");
    rc(0, 66, W, 1, "#f4d6a0");
    for (const y of [50, 56, 62]) { rc(0, y, W, 2, "#c4502a"); rc(0, y, W, 1, "#ff7a3d"); }
    for (const x of [4, 120]) { for (let y = 44; y < 70; y += 2) rc(x, y, 4, 2, (y >> 1) & 1 ? "#fff4cc" : "#c4502a"); rc(x - 1, 43, 6, 2, "#ffe08a"); }
  });
  // a rooster: brown or white body, red comb, gold beak; dir 1 faces right
  const rooster = (x, y, dir, body, wing, jab) => {
    k.ell(x, y, 7, 7, body);                                 // body
    k.ell(x - dir * 6, y - 4, 3, 5, wing);                   // tail
    k.ell(x + dir * 3, y - 9, 4, 4, body);                   // head
    rc(x + dir * 2 - 1, y - 15, 3, 3, "#c4502a");            // comb
    rc(x + (dir > 0 ? 6 : -8), y - 10, 3, 2, "#ffc83d");     // beak
    rc(x + dir * 4, y - 10, 1, 1, "#04030a");                // eye
    rc(x + (dir > 0 ? 5 + jab : -7 - jab), y - 3, 3, 3, "#ffffff"); // glove
    rc(x - 3, y + 6, 1, 5, "#ffc83d"); rc(x + 2, y + 6, 1, 5, "#ffc83d"); // legs
  };
  return (t, v) => {
    k.begin();
    const S = { amb: `rgb(${mixN(70, 140, v)},${mixN(52, 104, v)},${mixN(60, 90, v)})`, lights: [[64, 20, 40 + 60 * v, "255,200,110", 0.2 + 0.8 * v]] };
    lay(barn, S);
    lay(ring, S, [[0, 1.2, 64, 20, 90, "255,220,150", 0.5 * v]]);
    k.glow(64, 20, 6 + 14 * v, "255,210,120", 0.3 + 0.6 * v);
    const art = k.crush();
    k.on(k.actx, () => {
      // the lamp, and the bulbs chasing along the beam
      rc(61, 0, 1, 16, "#3c3430"); rc(57, 16, 9, 3, "#2f7a3a"); rc(59, 19, 5, 1, v > 0.2 ? "#fff4cc" : "#7a4206");
      const ch = (t * (4 + 8 * v)) | 0;
      for (let x = 3, i = 0; x < W; x += 6, i++) rc(x, 13, 2, 1, (i + ch) % 3 === 0 && v > 0.1 ? "#fff4cc" : "#7a4206");
      // the two fighters bob and trade jabs on the beat
      const beat = t * 2.2, a = Math.max(0, Math.sin(beat * Math.PI)) ** 4, b = Math.max(0, Math.sin((beat + 0.5) * Math.PI)) ** 4;
      const ya = 80 + Math.round(Math.sin(t * 6) * 1), yb = 80 + Math.round(Math.sin(t * 6 + 2) * 1);
      rooster(20 - Math.round(b * 2), ya, 1, "#8a5a2a", "#3a1d02", Math.round(a * 6));
      rooster(108 + Math.round(a * 2), yb, -1, "#f4d6a0", "#ffffff", Math.round(b * 6));
      // a star where a jab lands
      for (const [hit, x] of [[a, 35], [b, 93]]) if (hit > 0.7) { const y = 75; rc(x, y - 2, 1, 5, "#ffe08a"); rc(x - 2, y, 5, 1, "#ffe08a"); rc(x, y, 1, 1, "#ffffff"); }
      // camera flashes in the stands
      const f = (t * 7) | 0, n = 1 + Math.round(5 * v);
      for (let i = 0; i < n; i++) if (hash(i, f) < 0.3) { const x = (hash(i * 5, f) * W) | 0, y = 52 + ((hash(f, i) * 8) | 0); rc(x, y, 1, 1, "#ffffff"); rc(x - 1, y, 3, 1, "#fff4cc"); }
    });
    return art;
  };
}

/* ───────── SILENT NIGHT '96: Santa's sleigh crossing a snowy town at night, searchlights and flak in the sky ───────── */
function silentNight() {
  const sky = still(() => {
    for (let y = 0; y < 70; y++) rc(0, y, W, 1, y < 18 ? "#0b0a24" : y < 36 ? "#1d1f4a" : y < 54 ? "#2a2d55" : "#3a3f70");
    for (let i = 0; i < 46; i++) rc((hash(i, 1) * W) | 0, (hash(i, 2) * 52) | 0, 1, 1, hash(i, 3) < 0.25 ? "#ffffff" : "#8ea6e0");
  });
  const town = still(() => {
    for (let x = 0; x < W; x += 2) { const h = 22 + Math.round(Math.sin(x * 0.09) * 2 + Math.sin(x * 0.03) * 3); rc(x, H - h, 2, h, "#e4f4ff"); rc(x, H - h, 2, 1, "#bfe8ff"); }
    for (const [x, w, h] of [[6, 18, 14], [30, 16, 18], [52, 20, 13], [78, 16, 17], [100, 20, 15]]) {
      const y = H - 18 - h; rc(x, y, w, h, "#3a3f70");                                  // house
      for (let r = 0; r < 6; r++) rc(x - 2 + r, y - r, w + 4 - r * 2, 1, r < 2 ? "#e4f4ff" : "#bfe8ff"); // snowy roof
      rc(x + w - 6, y - 9, 3, 6, "#8a3a4a");                                            // chimney
      rc(x + 3, y + 4, 3, 3, "#ffc83d"); rc(x + w - 6, y + 4, 3, 3, "#ffc83d");          // lit windows
    }
  });
  return (t, v) => {
    k.begin();
    const S = { amb: `rgb(${mixN(60, 120, v)},${mixN(64, 124, v)},${mixN(110, 170, v)})`, lights: [[102, 16, 30 + 40 * v, "255,224,150", 0.2 + 0.5 * v]] };
    lay(sky, S); lay(town, S, [[0, 1.2, 102, 16, 90, "255,230,170", 0.4 * v]]);
    k.glow(102, 16, 6 + 10 * v, "255,224,150", 0.25 + 0.5 * v);
    const art = k.crush();
    k.on(k.actx, () => {
      k.ell(102, 16, 9, 9, "#ffe08a"); k.ell(106, 13, 8, 8, "#0b0a24");                 // crescent moon, unlit so it stays crisp
      // two searchlights sweeping up from the town
      for (const [x0, sp, ph] of [[22, 0.7, 0], [96, -0.55, 2]]) { const a = -Math.PI / 2 + Math.sin(t * sp + ph) * 0.6; for (let r = 4; r < 70; r += 1) { const x = Math.round(x0 + Math.cos(a) * r), y = Math.round(H - 30 + Math.sin(a) * r); if (y < 0) break; rc(x, y, 1, 1, r % 3 ? "#3a3f70" : "#8ea6e0"); } }
      // flak bursting in the sky, more often when powered up
      const f = (t * 1.6) | 0;
      for (let i = 0; i < 1 + Math.round(2 * v); i++) { const h2 = hash(i, f), x = 10 + ((h2 * 108) | 0), y = 8 + ((hash(f, i) * 30) | 0), p = (t * 1.6) % 1; if (h2 < 0.6 && p < 0.35) { rc(x, y - 2, 1, 5, "#ffc83d"); rc(x - 2, y, 5, 1, "#ffc83d"); rc(x, y, 1, 1, "#ffffff"); if (p > 0.15) rc(x - 1, y - 1, 3, 3, "#ff7a3d"); } }
      // the sleigh crossing the sky with three reindeer, Rudolph's nose blinking
      const sx = ((t * (14 + 18 * v)) % (W + 60)) - 40, sy = 34 + Math.round(Math.sin(t * 2.4) * 2);
      const gal = ((t * 8) | 0) % 2;
      rc(sx, sy, 12, 5, "#c4502a"); rc(sx, sy - 2, 3, 2, "#c4502a"); rc(sx, sy + 5, 13, 1, "#ffc83d"); rc(sx + 12, sy + 3, 2, 2, "#ffc83d"); // sleigh + runner
      k.ell(sx + 6, sy - 3, 2.5, 2.5, "#c4502a"); rc(sx + 5, sy - 7, 3, 2, "#c4502a"); rc(sx + 7, sy - 8, 1, 1, "#ffffff"); rc(sx + 6, sy - 2, 3, 2, "#ffffff"); // Santa
      k.ell(sx + 2, sy - 2, 2, 2, "#7a4206");                                                // sack
      for (const [dx, dy] of [[17, 0], [25, -1], [33, -2]]) { rc(sx + dx, sy + dy, 6, 3, "#8a5a2a"); rc(sx + dx + 5, sy + dy - 3, 2, 3, "#8a5a2a"); rc(sx + dx + 6, sy + dy - 5, 1, 2, "#f4d6a0"); rc(sx + dx + (gal ? 0 : 1), sy + dy + 3, 1, 2, "#3a1d02"); rc(sx + dx + (gal ? 5 : 4), sy + dy + 3, 1, 2, "#3a1d02"); }
      rc(sx + 13, sy + 1, 4, 1, "#a8602e"); rc(sx + 23, sy, 2, 1, "#a8602e"); rc(sx + 31, sy - 1, 2, 1, "#a8602e");   // reins
      if (((t * 3) | 0) % 2 || v > 0.5) rc(sx + 40, sy - 4, 2, 2, "#ff4f9a");                // Rudolph
      // snowfall
      for (let i = 0; i < 28; i++) { const x = ((hash(i, 7) * W + t * (4 + i % 3)) % W) | 0, y = ((hash(i, 9) * H + t * (10 + i % 4) * 2) % H) | 0; rc(x, y, 1, 1, "#e4f4ff"); }
    });
    return art;
  };
}

/* ───────── TOP SHELF: a corner shop at sunset, jars on the shelves, a bag on the scale ───────── */
function topShelf() {
  const back = still(() => {
    rc(0, 0, W, H, "#6a2a4a");
    k.g.fillStyle = k.lin(0, 6, 0, 58, "#ff4f9a", "#ff7a3d", "#ffc83d"); k.g.fillRect(34, 6, 60, 52);          // the window
    k.ell(64, 44, 12, 12, "#ffe08a");
    k.poly([[34, 58], [34, 50], [46, 47], [58, 51], [74, 46], [94, 51], [94, 58]], "#701560");
    rc(32, 4, 64, 2, "#3a1d02"); rc(32, 58, 64, 2, "#3a1d02"); rc(32, 4, 2, 56, "#3a1d02"); rc(94, 4, 2, 56, "#3a1d02");
  });
  // jars: glass, lid, buds
  const jar = (x, y, c, hi) => {
    rc(x, y, 9, 10, "#bfe8ff"); rc(x + 1, y + 1, 7, 8, "#6a5c50");
    for (let i = 0; i < 7; i++) for (let j = 0; j < 6; j++) rc(x + 1 + i, y + 3 + j, 1, 1, hash(i + x, j + y) < 0.3 ? hi : c);
    rc(x - 1, y - 2, 11, 2, "#b9addf"); rc(x + 1, y + 1, 1, 6, "#ffffff");
  };
  const JARS = [["#4fb04a", "#8ad06a"], ["#4a1f7a", "#9a8ad0"], ["#ff7a3d", "#ffc83d"], ["#2f7a3a", "#4fb04a"], ["#b0228f", "#ff9ccb"]];
  const shelves = still(() => {
    let n = 0;
    for (const y of [26, 52]) for (const x0 of [2, 98]) {
      if (x0 === 98 && y === 52) continue;                                                                    // the scale stands here
      rc(x0 - 2, y, 32, 3, "#b0228f"); rc(x0 - 2, y, 32, 1, "#ff4f9a"); rc(x0 - 2, y + 3, 32, 1, "#3a1d02");
      for (const dx of [2, 16]) { const [c, h] = JARS[n++ % JARS.length]; jar(x0 + dx, y - 10, c, h); }
    }
    rc(0, 76, W, 20, "#8a5a2a"); rc(0, 76, W, 2, "#f4d6a0"); rc(0, 78, W, 1, "#3a1d02");                      // the counter
    for (let x = 0; x < W; x += 16) rc(x, 80, 1, 16, "#6a3a2a");
    rc(99, 64, 25, 2, "#e4f4ff"); rc(110, 66, 3, 2, "#6a5c50"); rc(101, 68, 21, 8, "#3c3430");                // the scale
  });
  return (t, v) => {
    k.begin(); k.g.drawImage(back, 0, 0);
    k.glow(64, 44, 14 + 14 * v, "255,210,110", 0.25 + 0.45 * v);
    const S = { amb: `rgb(${mixN(112, 200, v)},${mixN(84, 165, v)},${mixN(120, 170, v)})`, lights: [[64, 40, 60 + 50 * v, "255,180,100", 0.3 + 0.5 * v]] };
    lay(shelves, S, [[0, 1.2, 64, 30, 120, "255,225,160", 0.5 * v]]);
    const art = k.crush();
    k.on(k.actx, () => {
      // a pour every 4 s: buds drop, the pile grows, the readout climbs, then it seals green
      const p = (t % 4) / 4, pour = Math.min(1, p / 0.7), done = p > 0.7;
      const pile = Math.round(pour * 5);
      for (let r = 0; r < pile; r++) { const w = 13 - r * 2; for (let i = 0; i < w; i++) rc(111 - (w >> 1) + i, 63 - r, 1, 1, hash(i, r) < 0.35 ? "#8ad06a" : "#4fb04a"); }
      if (!done) for (let i = 0; i < 4; i++) { const f = (t * 1.6 + i / 4) % 1, y = 32 + f * f * (30 - pile); rc(109 + ((hash(i, 4) * 5) | 0), y | 0, 2, 2, i % 2 ? "#8ad06a" : "#4fb04a"); }
      rc(103, 69, 17, 6, "#04210f");
      for (let i = 0; i < 5; i++) rc(104 + i * 3, 71, 2, 2, i < Math.round(pour * 5) ? (done ? "#8ad06a" : "#ffc83d") : "#0b4a26");
      if (done && ((t * 6) | 0) % 2) for (const [x, y] of [[100, 58], [122, 56], [111, 53]]) { rc(x, y - 1, 1, 3, "#fff4cc"); rc(x - 1, y, 3, 1, "#fff4cc"); }
      // order tickets waiting on the counter
      for (const [x, c] of [[4, "#ff4f9a"], [18, "#ffc83d"]]) { const b = v > 0.3 && ((t * 2 + x) | 0) % 4 === 0 ? 1 : 0; rc(x, 63 - b, 11, 13, "#fff4cc"); rc(x, 63 - b, 11, 2, c); for (const y of [67, 70, 73]) rc(x + 2, y - b, y === 73 ? 4 : 7, 1, "#6a5c50"); }
      // the boss's camera, sweeping the shop with its light on
      const cx = Math.round(Math.sin(t * 0.9) * 2); rc(110, 2, 2, 4, "#3c3430"); rc(105 + cx, 6, 11, 5, "#3c3430"); rc(103 + cx, 7, 2, 3, "#6a5c50");
      rc(113 + cx, 7, 1, 1, ((t * 2) | 0) % 2 ? "#ff4f9a" : "#6a2a4a");
    });
    return art;
  };
}

/* ───────── KORY'S BIG WATER: sundown off the dock, a bobber out, something big under it ───────── */
function korysBigWater() {
  const HZ = 46;
  const trees = still(() => {
    for (let x = 0; x < W; x += 2) { const h = 4 + Math.round(hash(x, 1) * 4 + Math.sin(x * 0.13) * 2); rc(x, HZ - h, 2, h, "#5a4a8a"); }
    for (const [x, h] of [[8, 34], [27, 26], [101, 28], [119, 38]]) {                       // cypress, moss hanging off them
      rc(x, HZ - h + 6, 3, h - 5, "#6a3a2a"); rc(x - 1, HZ - 3, 5, 3, "#6a3a2a");
      k.ell(x + 1, HZ - h + 5, 10, 5, "#2f7a3a"); k.ell(x - 5, HZ - h + 8, 6, 3, "#1d6a3a"); k.ell(x + 7, HZ - h + 8, 6, 3, "#1d6a3a");
      for (let i = -9; i < 11; i += 3) rc(x + i, HZ - h + 10, 1, 2 + ((hash(x, i) * 5) | 0), "#8ad06a");
    }
  });
  const dock = still(() => {
    k.poly([[2, 96], [12, 72], [34, 72], [40, 96]], "#a8602e");
    for (let y = 75; y < 96; y += 4) { const f = (y - 72) / 24, l = Math.round(12 - 10 * f); rc(l, y, Math.round(34 + 6 * f) - l, 1, "#6a3a2a"); }
    rc(11, 69, 2, 6, "#8a5a2a"); rc(33, 69, 2, 6, "#8a5a2a");
    rc(30, 78, 6, 4, "#c4502a"); rc(32, 77, 2, 1, "#ffc83d");                              // tackle box
  });
  return (t, v) => {
    k.begin();
    k.g.fillStyle = k.lin(0, 0, 0, HZ, mixHex("#1c1235", "#4a1f7a", v), mixHex("#701560", "#ff4f9a", v), mixHex("#c4502a", "#ffc83d", v)); k.g.fillRect(0, 0, W, HZ);
    k.g.fillStyle = k.lin(0, HZ, 0, H, mixHex("#8a3a4a", "#ff7a3d", v), mixHex("#2b1653", "#5a4a8a", v), "#1d1f4a"); k.g.fillRect(0, HZ, W, H - HZ);
    k.glow(96, 38, 14 + 14 * v, "255,205,110", 0.3 + 0.5 * v); k.ell(96, 38, 7, 7, "#ffe08a");
    const S = { amb: `rgb(${mixN(96, 170, v)},${mixN(70, 125, v)},${mixN(120, 150, v)})`, lights: [[96, 40, 60 + 50 * v, "255,180,100", 0.3 + 0.6 * v]] };
    lay(trees, S, [[-1.2, 0, 96, 38, 90, "255,210,130", 0.5 * v]]);
    k.g.globalAlpha = 1; lay(dock, S, [[1.2, 0, 96, 40, 120, "255,210,130", 0.5 * v]]);
    const art = k.crush();
    k.on(k.actx, () => {
      // sun on the water, and slow ripples
      for (let y = HZ + 2; y < 92; y += 3) { const w = 3 + ((Math.sin(t * 2 + y) + 1) * 3 | 0); rc(96 - w + Math.round(Math.sin(t + y * 0.7) * 3), y, w * 2, 1, "#ffe08a"); }
      for (let i = 0; i < 16; i++) { const y = HZ + 6 + ((i * 7) % 42), x = ((i * 41 + t * (3 + i % 3)) % (W + 10)) - 6 | 0; if (y > 70 && x < 42) continue; rc(x, y, 4, 1, "#9a8ad0"); }
      // every 6 s: the shadow slides in, the bobber dips, the fish jumps
      const p = (t % 6) / 6, bx = 106, by = 80, bite = p > 0.55 && p < 0.7, up = p >= 0.7 && p < 0.9;
      if (p > 0.15 && p < 0.7) { const f = (p - 0.15) / 0.55, sx = Math.round(136 - f * 28); k.ell(sx, by + 7, 13, 3, "#0b0a24"); rc(sx + 12, by + 5 + ((t * 4 | 0) % 2), 4, 4, "#0b0a24"); }
      if (!up) { const d = bite ? ((t * 12) | 0) % 2 + 2 : Math.round(Math.sin(t * 2.4)); rc(bx, by - 3 + d, 3, 2, "#ff4f9a"); rc(bx, by - 1 + d, 3, 2, "#ffffff"); rc(bx - 3, by + 2, 9, 1, "#bfe8ff"); if (bite) { rc(bx - 6, by + 1, 15, 1, "#ffffff"); rc(bx - 2, by - 6, 1, 2, "#ffffff"); rc(bx + 5, by - 7, 1, 3, "#ffffff"); } }
      else { const f = (p - 0.7) / 0.2, fy = Math.round(by - Math.sin(f * Math.PI) * 26), a = f < 0.5 ? -1 : 1;
        for (let i = -9; i <= 9; i++) { const h = Math.round(3.4 * Math.sqrt(1 - (i / 10) ** 2)), yy = fy + Math.round(i * 0.5 * a); rc(bx - i, yy - h, 1, h, "#2f7a3a"); rc(bx - i, yy, 1, h, "#f4d6a0"); }
        rc(bx - 7, fy - 2 + Math.round(3.5 * a), 1, 1, "#ffffff"); rc(bx + 9, fy - Math.round(5 * a) - 3, 4, 6, "#1d6a3a");
        for (let i = 0; i < 9; i++) rc(bx - 9 + ((hash(i, 5) * 20) | 0), by - ((Math.sin(f * Math.PI) * hash(i, 6) * 14) | 0), 1, 2, i % 2 ? "#ffffff" : "#bfe8ff"); }
      // Kory on the end of the dock: cap, teal hoodie, rod
      const kx = 19, ky = 57, pull = bite || up ? 1 : 0;
      rc(kx + 1, ky + 14, 3, 7, "#8a5a2a"); rc(kx + 5, ky + 14, 3, 7, "#8a5a2a"); rc(kx, ky + 21, 4, 1, "#3a1d02"); rc(kx + 5, ky + 21, 4, 1, "#3a1d02");
      rc(kx - 1, ky + 6, 11, 9, "#1c4a4e"); rc(kx, ky + 6, 9, 8, "#2e7276"); rc(kx, ky + 6, 9, 1, "#a9bcb8"); rc(kx + 8, ky + 8, 5, 3, "#2e7276"); rc(kx + 13, ky + 8, 2, 2, "#f4d6a0");
      rc(kx + 1, ky + 1, 7, 5, "#6a3a2a"); rc(kx, ky - 2, 9, 4, "#f4d6a0"); rc(kx + 8, ky + 1, 4, 1, "#c47a3a"); rc(kx + 1, ky - 3, 7, 1, "#c47a3a");
      const tx = kx + 26 - pull * 3, ty = ky - 12 + pull * 4;
      k.strokeP("#3a1d02", 1, c => { c.moveTo(kx + 14, ky + 9); c.quadraticCurveTo(kx + 20, ky - 2, tx, ty); });
      k.strokeP("#fff4cc", 1, c => { c.moveTo(tx, ty); c.quadraticCurveTo(66, up || bite ? 48 : 74, bx, up ? by - 20 * Math.sin((p - 0.7) / 0.2 * Math.PI) : by - 3); });
      // the seaplane, going over
      const px = ((t * 11) % (W + 50)) - 24 | 0, py = 9 + Math.round(Math.sin(t * 1.1)); rc(px, py, 15, 3, "#ffffff"); rc(px - 3, py - 3, 3, 5, "#ff7a3d"); rc(px + 4, py - 2, 8, 1, "#ff7a3d"); rc(px + 2, py + 5, 12, 1, "#ff7a3d"); rc(px + 5, py + 3, 1, 2, "#6a5c50"); rc(px + 10, py + 3, 1, 2, "#6a5c50"); rc(px + 11, py, 2, 1, "#2f5fae"); rc(px + 16, py - 1 + ((t * 14) | 0) % 2, 1, 3, "#e4f4ff");
    });
    return art;
  };
}

/* ───────── SILENT NIGHT: WORLD WAR III: low through a polar canyon, missiles coming up ───────── */
function silentNightWW3() {
  const HZ = 50;
  const peaks = still(() => {
    k.poly([[0, HZ], [0, 6], [10, 0], [22, 14], [30, 12], [44, 36], [54, HZ]], "#3a3f70"); k.poly([[0, 20], [8, 4], [16, 16], [10, 22]], "#bfe8ff"); k.poly([[24, 20], [30, 12], [36, 24], [30, 28]], "#8ea6e0");
    k.poly([[128, HZ], [128, 10], [118, 4], [106, 20], [98, 18], [86, 38], [76, HZ]], "#2a2d55"); k.poly([[128, 22], [119, 5], [110, 20], [118, 26]], "#8ea6e0");
    for (let i = 0; i < 60; i++) { const x = (hash(i, 1) * W) | 0, y = 14 + ((hash(i, 2) * 34) | 0); if (x < 40 + (y - 14) * 0.3 || x > 90 - (y - 14) * 0.3) rc(x, y, 1, 3, "#1d1f4a"); }
  });
  const snow = still(() => { k.g.fillStyle = k.lin(0, HZ, 0, H, "#6fa8ff", "#8ea6e0", "#bfe8ff"); k.g.fillRect(0, HZ, W, H - HZ); });
  return (t, v) => {
    k.begin();
    k.g.fillStyle = k.lin(0, 0, 0, HZ, "#0b0a24", "#1a3a7a", mixHex("#2a2d55", "#9a8ad0", v)); k.g.fillRect(0, 0, W, HZ);
    k.glow(64, 44, 20 + 16 * v, "255,150,200", 0.15 + 0.4 * v);
    // when something goes off, the whole canyon lights up
    const bp = (t % 3) / 3, boom = bp > 0.62 && bp < 0.8 ? 1 - (bp - 0.62) / 0.18 : 0, bxx = ((t / 3) | 0) % 2 ? 20 : 108, byy = 16;
    const S = { amb: `rgb(${mixN(80, 150, v)},${mixN(90, 155, v)},${mixN(150, 210, v)})`, lights: [[64, 44, 60 + 30 * v, "255,170,210", 0.2 + 0.4 * v], [bxx, byy, 70, "255,190,90", boom]] };
    lay(peaks, S); lay(snow, S);
    if (boom) k.glow(bxx, byy, 26, "255,190,90", boom * 0.8);
    const art = k.crush();
    k.on(k.actx, () => {
      for (let i = 0; i < 16; i++) rc(44 + ((hash(i, 9) * 42) | 0), (hash(i, 8) * 26) | 0, 1, 1, "#e4f4ff");
      // pines rushing past on the canyon floor
      const sp = 0.35 + 0.4 * v;
      for (let i = 0; i < 16; i++) {
        const z = (hash(i, 3) + t * sp * 0.6) % 1, q = z * z, side = i % 2 ? 1 : -1, x = Math.round(64 + side * (8 + hash(i, 4) * 26) * (0.3 + q * 3)), y = Math.round(HZ + 2 + q * 50), h = 2 + Math.round(q * 15);
        for (let r = 0; r < h; r++) { const w = 1 + ((r % 5) + r * 0.35) * 0.6 | 0; rc(x - w, y - h + r, w * 2 + 1, 1, r % 5 === 0 ? "#e4f4ff" : "#0b4a26"); }
      }
      // a missile climbs, smoke behind it, a lock-on box around it, then the burst
      if (bp < 0.62) { const f = bp / 0.62, x0 = bxx < 64 ? 4 : 124, x = Math.round(x0 + (bxx - x0) * f), y = Math.round(92 + (byy - 92) * f);
        for (let i = 1; i < 14; i++) { const g = f - i * 0.03; if (g < 0) break; const xx = Math.round(x0 + (bxx - x0) * g), yy = Math.round(92 + (byy - 92) * g); rc(xx - (i > 6 ? 1 : 0), yy, i > 6 ? 3 : 2, 2, i < 3 ? "#ffc83d" : i < 5 ? "#ff7a3d" : "#b9addf"); }
        rc(x, y - 4, 2, 5, "#ffffff"); rc(x, y - 5, 2, 1, "#c4502a");
        if (((t * 6) | 0) % 2) for (const [a, b] of [[-6, -9], [6, -9], [-6, 4], [6, 4]]) { rc(x + a, y + b, 2, 1, "#ff4f9a"); rc(x + a + (a > 0 ? 1 : 0), y + b + (b > 0 ? -1 : 1), 1, 1, "#ff4f9a"); } }
      else if (boom) { const r = 3 + (1 - boom) * 9; k.ell(bxx, byy, r, r, boom > 0.5 ? "#ffc83d" : "#ff7a3d"); k.ell(bxx, byy, r * 0.5, r * 0.5, "#fff4cc"); for (let i = 0; i < 10; i++) { const a = i * 0.63, d = r + 3; rc(Math.round(bxx + Math.cos(a) * d), Math.round(byy + Math.sin(a) * d), 1, 1, "#ffe08a"); } }
      // the sleigh from behind, banking along the canyon floor
      const x = Math.round(64 + Math.sin(t * 0.9) * 30), y = 80 + Math.round(Math.sin(t * 1.7) * 2), b = Math.round(Math.cos(t * 0.9) * 2);
      for (const [dx, dy] of [[-4, -8], [3, -8], [-3, -12], [3, -12]]) { rc(x + dx + b, y + dy, 3, 3, "#8a5a2a"); rc(x + dx + b, y + dy - 2, 1, 2, "#f4d6a0"); rc(x + dx + b + 2, y + dy - 2, 1, 2, "#f4d6a0"); }
      rc(x + b, y - 15, 2, 2, "#ff4f9a");
      rc(x - 8, y, 17, 7, "#8a3a4a"); rc(x - 7, y, 15, 6, "#c4502a"); rc(x - 8, y, 17, 1, "#ffc83d"); rc(x - 9, y + 8, 3, 1, "#ffc83d"); rc(x + 7, y + 8, 3, 1, "#ffc83d"); rc(x - 8, y + 7, 1, 1, "#ffc83d"); rc(x + 8, y + 7, 1, 1, "#ffc83d");
      rc(x - 3, y - 5, 7, 5, "#ff4f9a"); rc(x - 3, y - 1, 7, 1, "#ffffff"); rc(x - 2, y - 8, 5, 3, "#c4502a"); rc(x - 2, y - 6, 5, 1, "#ffffff"); rc(x + 2, y - 9, 2, 2, "#ffffff"); k.ell(x - 6, y - 2, 3, 3, "#7a4206");
      for (let i = 0; i < 24; i++) { const a = hash(i, 11) * 6.28, d = ((hash(i, 12) + t * (0.4 + 0.5 * v)) % 1); const xx = 64 + Math.cos(a) * d * 90, yy = 44 + Math.sin(a) * d * 70; rc(xx | 0, yy | 0, 1, d > 0.6 ? 2 : 1, "#e4f4ff"); }
    });
    return art;
  };
}

const SCENES = { korysbigwater: korysBigWater(), silentnightww3: silentNightWW3(), topshelf: topShelf(), floodedla: floodedLA(), golffellas: golffellas(), openhouse96: openHouse(), mendoza: mendoza(), cockfightclub: cockFightClub(), silentnight96: silentNight() };

/* ───────── wiring: one painter, one loop, every cabinet ───────── */
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const hoverable = matchMedia("(hover: hover) and (pointer: fine)").matches;
const cabs = [];

function show(c) {
  const art = SCENES[c.id](c.t, c.v);
  const x = c.cv.getContext("2d"); x.imageSmoothingEnabled = false; x.drawImage(art, 0, 0);
}

/** Put a scene in each card that has one. onPower(card) is called when a cabinet powers up. */
export function mountCabinets(cards, onPower) {
  for (const card of cards) {
    const id = card.dataset.scene; if (!SCENES[id]) continue;
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; cv.className = "world"; cv.setAttribute("aria-hidden", "true");
    card.querySelector(".scr").prepend(cv);
    const c = { card, id, cv, t: hash(cabs.length, 3) * 5, v: 0.25, want: 0.25, seen: false, hot: false };
    cabs.push(c);
    const set = on => { if (on === c.hot) return; c.hot = on; c.want = on ? 1 : 0.25; card.classList.toggle("on", on); if (on && onPower) onPower(card); kick(); };
    c.set = set;
    if (hoverable) { card.addEventListener("pointerenter", () => set(true)); card.addEventListener("pointerleave", () => { if (document.activeElement !== card) set(false); }); }
    card.addEventListener("focus", () => set(true)); card.addEventListener("blur", () => set(false));
    show(c);
  }
  if (calm) { for (const c of cabs) { c.v = 1; c.t = 1.2; show(c); } return; }
  // only paint cabinets that are on screen
  const vis = new IntersectionObserver(es => { for (const e of es) { const c = cabs.find(c => c.card === e.target); if (c) c.seen = e.isIntersecting; } kick(); });
  // on a phone there is no hover: the cabinet in the middle of the screen is the one that's on
  const mid = !hoverable && new IntersectionObserver(es => { for (const e of es) { const c = cabs.find(c => c.card === e.target); if (c) c.set(e.isIntersecting); } }, { rootMargin: "-38% 0px -38% 0px" });
  for (const c of cabs) { vis.observe(c.card); if (mid) mid.observe(c.card); }
  document.addEventListener("visibilitychange", kick);
  kick();
}

let raf = 0, last = 0, acc = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; acc += dt;
  if (acc >= 1 / 30) {   // 30 fps is plenty for pixel art and kind to phones
    const step = Math.min(acc, 0.1); acc = 0;
    for (const c of cabs) {
      if (!c.seen) continue;
      c.t += step;
      c.v += Math.max(-step / 0.5, Math.min(step / 0.35, c.want - c.v));
      show(c);
    }
  }
  raf = document.hidden || !cabs.some(c => c.seen) ? 0 : requestAnimationFrame(tick);
}
function kick() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }

// for the test script: paint every cabinet at a chosen time and power, with the clock stopped
window.__cabinets = { cabs, paint(t, v) { cancelAnimationFrame(raf); raf = -1; for (const c of cabs) { c.t = t; c.v = v; show(c); } } };
