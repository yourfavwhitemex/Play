// hero.js: the arcade room at the top of the page, and the carpet under everything.
//
// The room is painted once with the Pixel Worlds kit (MIT, see vendor/pixel-worlds/LICENSE), crushed to one palette,
// then only the small moving parts (sign bulbs, screens, players' elbows) are redrawn on top, 12 times a second.
// One cabinet per game, in list order, in the game's own colour. Tapping one jumps to it further down.
import "./vendor/pixel-worlds/kit.js";

const PAL = ["#07040f", "#0d0818", "#140c26", "#1c1235", "#281a4a", "#362462", "#4a2f80", "#6a46a8", "#2a0d2c", "#4a1448", "#701560", "#b0228f", "#ff4f9a", "#ff9ccb",
  "#3a1d02", "#7a4206", "#c4800f", "#ffc83d", "#ffe08a", "#fff4cc", "#0b2238", "#1a3a7a", "#2f5fae", "#6fa8ff", "#04210f", "#1d6a3a", "#4fb04a", "#8ad06a", "#5a1218", "#d4202c", "#ff7a3d", "#8a3d16"];
const L = {   // the sign's letters, 7 x 9
  T: ["#######", "#######", "..##...", "..##...", "..##...", "..##...", "..##...", "..##...", "..##..."],
  H: ["##...##", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##", "##...##"],
  E: ["#######", "#######", "##.....", "#####..", "#####..", "##.....", "##.....", "#######", "#######"],
  A: ["..###..", ".#####.", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##"],
  R: ["######.", "#######", "##...##", "##...##", "######.", "#####..", "##.###.", "##..###", "##...##"],
  C: [".#####.", "#######", "##...##", "##.....", "##.....", "##.....", "##...##", "#######", ".#####."],
  D: ["#####..", "######.", "##..###", "##...##", "##...##", "##...##", "##..###", "######.", "#####.."],
};
const WORD = "THE ARCADE", GAP = 1, SPACE = 4;
const wordW = z => [...WORD].reduce((a, c) => a + ((c === " " ? SPACE : L[c][0].length) + GAP) * z, -GAP * z);
const H = 116;
const dim = (hex, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(",");

/** Paint the room into `cv`, filling its CSS width. games: [{i, c}] (icon name, colour). onPick(index) on tap. */
export function mountHero(cv, games, onPick) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cx = cv.getContext("2d");
  const icons = games.map(g => { const im = new Image(); im.onload = () => { if (W) paint(); }; im.src = `icons/${g.i}.png?v=2`; return im; });
  let W = 0, still, cabs = [], sign, hot = -1, seen = true, raf = 0, last = 0, t = 0;

  function layout() {
    const css = cv.parentElement.clientWidth, S = css < 700 ? Math.min(2, css / 192) : 3, w = Math.ceil(css / S);   // tiny phones: shrink the room to fit the sign
    if (w === W) return; W = w; cv.width = W; cv.height = H; cv.style.width = W * S + "px"; cv.style.height = H * S + "px";
    const z = wordW(3) + 40 < W ? 3 : 2, n = games.length, room = W - 8;
    const cw = Math.min(30, Math.floor(room / n) - 2), ch = Math.round(cw * 1.1 + 13), gap = Math.min(12, Math.floor((room - cw * n) / (n - 1))), x0 = Math.round((W - (cw * n + gap * (n - 1))) / 2);
    cabs = games.map((g, i) => ({ x: x0 + i * (cw + gap), y: 104 - ch, w: cw, h: ch, c: g.c }));
    const sw = wordW(z) + 20, sh = 9 * z + 15; sign = { z, x: Math.round((W - sw) / 2), y: z === 3 ? 6 : 17, w: sw, h: sh };
    build(); paint();
  }

  function build() {
    const k = PixelKit({ w: W, h: H, palette: PAL, spread: 14 }), { rc } = k, FL = 92;
    k.begin();
    // the wall: panels, a neon stripe, the sign's light falling down it
    k.g.fillStyle = k.lin(0, 0, 0, FL, "#0d0818", "#1c1235", "#281a4a"); k.g.fillRect(0, 0, W, FL);
    for (let x = (W / 2 % 24) | 0; x < W; x += 24) { rc(x, 0, 1, FL, "#0d0818"); rc(x + 1, 0, 1, FL, "#281a4a"); }
    k.glow(W / 2, sign.y + sign.h / 2, sign.w * 0.62, "255,120,150", 0.42); k.glow(W / 2, sign.y + sign.h, sign.w * 0.36, "255,200,90", 0.3);
    rc(0, FL - 4, W, 4, "#0d0818"); rc(0, FL - 4, W, 1, "#4a2f80");
    // the floor, taking each cabinet's colour
    k.g.fillStyle = k.lin(0, FL, 0, H, "#281a4a", "#140c26"); k.g.fillRect(0, FL, W, H - FL);
    for (const c of cabs) { k.g.save(); k.g.translate(c.x + c.w / 2, 104); k.g.scale(1, 0.5); k.glow(0, 0, c.w * 1.05, rgb(c.c), 0.55); k.g.restore(); k.glow(c.x + c.w / 2, c.y + 6, c.w * 0.9, rgb(c.c), 0.28); }
    const art = k.crush();
    k.on(k.actx, () => {
      const r = k.rc;
      // carpet flecks, thrown in perspective
      for (let i = 0; i < W * 0.7; i++) { const y = FL + 1 + ((k.hash(i, 2) * (H - FL - 1)) | 0), c = ["#4a2f80", "#701560", "#1a3a7a", "#7a4206"][i % 4]; r((k.hash(i, 1) * W) | 0, y, y > 104 ? 3 : 2, 1, c); }
      // the sign
      const { x, y, w, h, z } = sign;
      for (const sx of [x + 14, x + w - 16]) r(sx, 0, 2, y, "#07040f");
      r(x - 1, y - 1, w + 2, h + 2, "#07040f"); r(x, y, w, h, "#4a1448"); r(x + 5, y + 5, w - 10, h - 10, "#140c26"); r(x, y, w, 1, "#b0228f"); r(x, y + h - 1, w, 1, "#2a0d2c");
      let lx = x + 10; const ly = y + 7;
      for (const pass of [0, 1, 2]) { lx = x + 10; for (const c of WORD) { const G = L[c]; if (G) G.forEach((row, j) => [...row].forEach((p, i) => { if (p !== "#") return; const X = lx + i * z, Y = ly + j * z;
        if (pass === 0) r(X + 2, Y + 2, z, z, "#701560"); else if (pass === 1) r(X + 1, Y + 1, z, z, "#ff4f9a"); else r(X, Y, z, z, j < 3 ? "#ffe08a" : j < 7 ? "#ffc83d" : "#ff9a3d"); })); lx += ((G ? G[0].length : SPACE) + GAP) * z; } }
      // the cabinets
      for (const c of cabs) {
        const { x, y, w, h } = c, m = Math.max(4, Math.round(h * 0.15)), sh = Math.round(w * 0.72);
        r(x - 1, y - 1, w + 2, h + 2, "#07040f"); r(x, y, w, h, dim(c.c, 0.34)); r(x, y, 2, h, dim(c.c, 0.62)); r(x + w - 2, y, 2, h, dim(c.c, 0.22));
        r(x + 1, y + 1, w - 2, m, c.c); r(x + 1, y + 1, w - 2, 1, "#fff4cc"); for (let i = x + 4; i < x + w - 4; i += 3) r(i, y + 1 + (m >> 1), 2, 1, dim(c.c, 0.45));
        c.s = { x: x + 3, y: y + m + 3, w: w - 6, h: sh }; r(c.s.x - 1, c.s.y - 1, c.s.w + 2, sh + 2, "#07040f");
        const d = c.s.y + sh + 2; r(x - 1, d, w + 2, 4, "#07040f"); r(x, d, w, 3, "#6a46a8"); r(x, d, w, 1, "#9a78d8"); r(x + 4, d - 2, 1, 3, "#d8d0f0"); r(x + 3, d - 3, 3, 2, "#d4202c");
        for (let i = 0; i < (w > 24 ? 3 : 2); i++) r(x + w - 6 - i * 4, d + 1, 2, 1, ["#ffc83d", "#6fa8ff", "#4fb04a"][i]);
        const cy = d + 6; if (y + h - cy > 5) { r(x + (w >> 1) - 4, cy, 9, Math.min(8, y + h - cy - 1), "#07040f"); r(x + (w >> 1) - 2, cy + 2, 1, 3, "#ffc83d"); r(x + (w >> 1) + 2, cy + 2, 1, 3, "#ffc83d"); }
      }
    });
    still = document.createElement("canvas"); still.width = W; still.height = H; still.getContext("2d").drawImage(art, 0, 0);
  }

  const rect = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(x, y, w, h); };
  // somebody at a machine, seen from behind: cap, shirt, jeans
  function player(c, cap, shirt, k) {
    const x = c.x + (c.w >> 1), f = 109, u = c.h > 40 ? 1 : 0, e = calm ? 0 : ((t * 5 + k * 2) | 0) % 7 === 0 ? 1 : 0, h = u ? 34 : 26, y = f - h, bw = u ? 12 : 9;
    rect(x - (bw >> 1), f, bw + 1, 1, "#07040f");
    rect(x - (bw >> 1) + 1, f - (u ? 13 : 10), (bw >> 1) - 1, u ? 13 : 10, "#1a2a55"); rect(x + 1, f - (u ? 13 : 10), (bw >> 1) - 1, u ? 13 : 10, "#22366b");
    rect(x - (bw >> 1), f - 2, 5, 2, "#e4e0f4"); rect(x + 1, f - 2, 5, 2, "#e4e0f4");
    rect(x - (bw >> 1), y + (u ? 9 : 7), bw, u ? 13 : 10, shirt); rect(x - (bw >> 1), y + (u ? 9 : 7), bw, 1, c.c);
    rect(x - (bw >> 1) - 2, y + (u ? 10 : 8), 2, (u ? 8 : 6) - e, shirt); rect(x + (bw >> 1), y + (u ? 10 : 8), 2, (u ? 8 : 6) - (e ^ 1), shirt);
    rect(x - 3, y + 3, 6, u ? 6 : 4, "#6a3a22"); rect(x - 4, y, 8, 4, cap); rect(x - 4, y, 8, 1, c.c);
  }

  function paint() {
    if (!still) return; cx.imageSmoothingEnabled = false; cx.drawImage(still, 0, 0);
    // every screen shows its game
    cabs.forEach((c, i) => {
      const { x, y, w, h } = c.s, im = icons[i]; rect(x, y, w, h, dim(c.c, 0.4));
      if (im.complete && im.naturalWidth) { const q = im.naturalWidth, hh = q * h / w; cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high"; cx.drawImage(im, 0, (q - hh) / 2, q, hh, x, y, w, h); cx.imageSmoothingEnabled = false; }
      if (!calm) { const s = ((t * 9 + i * 5) | 0) % (h + 14); if (s < h) rect(x, y + s, w, 1, "rgba(255,255,255,.22)"); }
      if (i === hot) { rect(c.x - 2, c.y - 2, c.w + 4, 1, "#ffc83d"); rect(c.x - 2, c.y + c.h + 1, c.w + 4, 1, "#ffc83d"); rect(c.x - 2, c.y - 2, 1, c.h + 4, "#ffc83d"); rect(c.x + c.w + 1, c.y - 2, 1, c.h + 4, "#ffc83d"); }
    });
    // bulbs run round the sign
    const { x, y, w, h } = sign, step = calm ? 0 : (t * 4) | 0, P = [];
    const nx = Math.round((w - 6) / 7), ny = Math.max(2, Math.round((h - 6) / 7));
    for (let i = 0; i <= nx; i++) P.push([x + 2 + Math.round(i * (w - 6) / nx), y + 2]); for (let i = 1; i <= ny; i++) P.push([x + w - 4, y + 2 + Math.round(i * (h - 6) / ny)]);
    for (let i = nx - 1; i >= 0; i--) P.push([x + 2 + Math.round(i * (w - 6) / nx), y + h - 4]); for (let i = ny - 1; i > 0; i--) P.push([x + 2, y + 2 + Math.round(i * (h - 6) / ny)]);
    P.forEach(([a, b], i) => rect(a, b, 2, 2, (i + 300 - step) % 3 ? "#ffc83d" : "#7a4206"));
    const n = cabs.length; if (n > 3) { player(cabs[1], "#d4202c", "#3c2f66", 0); if (cabs[0].w > 24) { player(cabs[n - 3], "#1d6a3a", "#5a3a2a", 1); } player(cabs[n - 1], "#1a3a7a", "#6a2a4a", 2); }
  }

  function tick(now) { raf = 0; if (now - last > 80) { t += Math.min(0.2, (now - last) / 1000); last = now; paint(); } go(); }
  function go() { if (!raf && !calm && seen && !document.hidden) raf = requestAnimationFrame(tick); }
  const at = e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height; return cabs.findIndex(c => x >= c.x - 2 && x <= c.x + c.w + 2 && y >= c.y - 3 && y <= 112); };
  cv.addEventListener("click", e => { const i = at(e); if (i >= 0) { e.stopPropagation(); onPick(i); } });
  cv.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; const i = at(e); cv.style.cursor = i >= 0 ? "pointer" : ""; if (i !== hot) { hot = i; paint(); } });
  cv.addEventListener("pointerleave", () => { hot = -1; paint(); });
  new IntersectionObserver(es => { seen = es[0].isIntersecting; go(); }).observe(cv);
  document.addEventListener("visibilitychange", go);
  addEventListener("resize", layout); layout(); go();
  return { mark(i) { if (i !== hot) { hot = i; paint(); } } };
}

/** The carpet: one 96 px tile of '90s arcade squiggles, as a data URL. */
export function carpet() {
  const n = 96, c = document.createElement("canvas"); c.width = c.height = n; const x = c.getContext("2d");
  x.fillStyle = "#120b22"; x.fillRect(0, 0, n, n);
  const put = (px, py, w, h, col) => { x.fillStyle = col; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) x.fillRect(px + dx, py + dy, w, h); };
  const V = "#2c1c58", M = "#3d1240", B = "#14294f", G = "#38240c";
  const wave = (ox, oy, len, col, v) => { for (let i = 0; i < len; i++) { const s = Math.round(Math.sin(i * 0.42) * 4); v ? put(ox + s, oy + i, 2, 1, col) : put(ox + i, oy + s, 1, 2, col); } };
  const tri = (ox, oy, h, col) => { for (let i = 0; i < h; i++) { put(ox - i, oy + i, 1, 1, col); put(ox + i, oy + i, 1, 1, col); } put(ox - h, oy + h, h * 2 + 1, 1, col); };
  const zig = (ox, oy, k, col) => { for (let i = 0; i < k * 5; i++) { const s = Math.abs((i % 10) - 5); put(ox + i, oy + s, 1, 2, col); } };
  const ring = (ox, oy, r, col) => { for (let a = 0; a < 40; a++) put(Math.round(ox + Math.cos(a * 0.157) * r), Math.round(oy + Math.sin(a * 0.157) * r), 1, 1, col); };
  wave(6, 14, 30, V); wave(70, 40, 28, V, 1); wave(30, 76, 26, M); tri(58, 10, 9, M); tri(18, 44, 7, B); zig(38, 32, 5, B); zig(4, 86, 4, G); ring(82, 18, 6, G); ring(46, 58, 5, V); ring(14, 66, 3, M);
  for (const [a, b, col] of [[50, 44, G], [90, 60, M], [28, 28, M], [64, 88, B], [4, 34, G], [84, 80, V], [38, 6, B], [72, 28, V], [56, 70, G], [22, 92, V]]) { put(a, b, 2, 2, col); }
  return c.toDataURL();
}
