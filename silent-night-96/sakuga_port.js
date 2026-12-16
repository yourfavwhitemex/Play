/* ---------------- Sakuga VFX (port) ----------------
   Anime effects after github.com/finktheartist/sakuga-vfx (MIT, (c) 2026 Justin Finkelman):
   impact rays, star nova, kira sparkles, focus (speed) lines, starburst, Itano corkscrew contrails,
   afterimages, and the traced katakana sound words (WORDS paths copied from core.js).
   Re-drawn here at game scale, stepped "on twos" (12 fps) and snapped to the pixel grid. */
const SK = { fx: [], words: {}, wordT: 0, P: { fill: '#ffffff', shade: '#b8b3ff', line: '#5a4fd8', accent: '#ff5fa8', gold: '#ffd24a', ink: '#0b0a14' } };
const skOut = k => 1 - (1 - k) * (1 - k), skIn = k => k * k, skBack = k => { const c = 1.9; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const skCl = v => Math.max(0, Math.min(1, v));
async function loadSakuga() {
  try { const W = await (await fetch('sprites/sakuga_words.json')).json(); for (const [k, [w, h, d]] of Object.entries(W)) SK.words[k] = { w, h, p: new Path2D(d) }; } catch (e) {}
}
const skLite = () => HD < 2; // slower phones get fewer, simpler effects
// world-anchored (wx, wy, alt) or screen-anchored (screen: true, x, y)
function skAdd(life, at, draw) { SK.fx.push(Object.assign({ t: 0, life, draw }, at)); if (SK.fx.length > 40) SK.fx.shift(); }
function updateSakuga(dt) { for (const f of SK.fx) f.t += dt; SK.fx = SK.fx.filter(f => f.t < f.life); SK.wordT = Math.max(0, SK.wordT - dt); }
function drawSakuga(top) {
  for (const f of SK.fx) {
    if (!!f.top !== top) continue;
    let x, y;
    if (f.screen) { x = f.x; y = f.y; }
    else if (cockpitOn()) { if (typeof CK === 'undefined' || !CK) continue; const pr = cproj(f.wx, f.wy, f.alt || 0); if (!pr || pr[3] > 520) continue; x = pr[0]; y = pr[1]; }
    else { const p = proj(f.wx, f.wy); x = p[0]; y = p[1] - (f.alt || 0); }
    if (x < -120 || x > VW + 120 || y < -120 || y > VH + 120) continue;
    const tq = Math.floor(f.t * 12) / 12; // on twos
    ctx.save(); ctx.translate(rp(x), rp(y)); f.draw(skCl(tq / f.life), tq, f.t); ctx.restore();
  }
}
function skSleighScreen() { if (cockpitOn()) return [VW / 2, VH * 0.5]; const [x, y] = proj(P.x, P.y); return [x, y - PA()]; }
function skPoly(pts) { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); ctx.closePath(); }

// impact rays: bold tapered wedges + razor needles (boss hits, getting hit)
function skImpact(wx, wy, alt, { inner = 10, outer = 46, life = 0.4, accent = SK.P.accent } = {}) {
  const wedges = [-2.42, -0.72, 0.68, 2.36, 1.62].map((a, i) => ({ a, hw: 0.09 - i * 0.004, l: 1 + (i % 2) * 0.12 }));
  const n = skLite() ? 10 : 18, spikes = Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + rr(-0.07, 0.07), r0: inner * rr(0.84, 1.1), r1: outer * rr(0.8, 1.25), w: rr(0.02, 0.05), pink: i % 3 === 0 }));
  skAdd(life, { wx, wy, alt }, k => {
    const en = skOut(skCl(k / 0.22)), ex = skIn(skCl((k - 0.34) / 0.66)); if (ex > 0.96) return;
    ctx.scale(1, 0.8);
    for (const w of wedges) {
      const r0 = inner * (0.76 + 0.65 * ex), r1 = outer * w.l * (0.42 + 0.68 * en); if (r1 - r0 < 3) continue; const hw = w.hw * (1 - ex * 0.8);
      skPoly([[Math.cos(w.a - hw) * r0, Math.sin(w.a - hw) * r0], [Math.cos(w.a) * r1, Math.sin(w.a) * r1], [Math.cos(w.a + hw) * r0, Math.sin(w.a + hw) * r0]]);
      ctx.fillStyle = SK.P.fill; ctx.fill(); ctx.strokeStyle = SK.P.ink; ctx.lineWidth = 0.6; ctx.stroke();
    }
    for (const s of spikes) {
      const r0 = s.r0 + (s.r1 - s.r0) * ex * 0.85, r1 = s.r0 + (s.r1 - s.r0) * en; if (r1 - r0 < 2) continue; const hw = s.w * (1 - ex * 0.75);
      skPoly([[Math.cos(s.a) * r1, Math.sin(s.a) * r1], [Math.cos(s.a - hw) * r0, Math.sin(s.a - hw) * r0], [Math.cos(s.a + hw) * r0, Math.sin(s.a + hw) * r0]]);
      ctx.fillStyle = s.pink ? accent : SK.P.ink; ctx.fill();
    }
  });
}
// spiky starburst flash at the start of an explosion
function skBurst(wx, wy, alt, { r = 16, spikes = 11, life = 0.28 } = {}) {
  const jit = Array.from({ length: spikes * 2 }, (_, i) => i % 2 ? rr(0.38, 0.5) : rr(0.85, 1.15));
  skAdd(life, { wx, wy, alt }, k => {
    const s = skBack(skCl(k / 0.3)) * (1 - skIn(skCl((k - 0.5) / 0.5))); if (s < 0.05) return;
    const pts = jit.map((j, i) => { const a = i / jit.length * TAU + k * 0.4; return [Math.cos(a) * r * s * j, Math.sin(a) * r * s * j * 0.85]; });
    skPoly(pts); ctx.fillStyle = SK.P.gold; ctx.fill(); ctx.strokeStyle = SK.P.ink; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.scale(0.55, 0.55); skPoly(pts); ctx.fillStyle = SK.P.fill; ctx.fill();
  });
}
// four-point star nova + floating mini stars (deliveries, night clear)
function skNova(wx, wy, alt, { r = 22, life = 0.42, top = false } = {}) {
  const minis = [[-0.5, -0.7, 0.13], [-1.1, 0.55, 0.15], [0.9, -0.45, 0.11]];
  skAdd(life, { wx, wy, alt, top }, (k, t) => {
    const s = skBack(skCl(t / 0.08)) * (1 - skIn(skCl((k - 0.54) / 0.46))); if (s < 0.06) return; const R = r * s;
    const cross = (V, Hh, D, wa, col, sw) => {
      skPoly([[0, -V], [wa, -wa], [D, -D], [wa * 1.15, -wa * 0.45], [Hh, 0], [wa * 1.15, wa * 0.45], [D, D], [wa, wa], [0, V], [-wa, wa], [-D, D], [-wa * 1.15, wa * 0.45], [-Hh, 0], [-wa * 1.15, -wa * 0.45], [-D, -D], [-wa, -wa]]);
      if (sw) { ctx.strokeStyle = SK.P.ink; ctx.lineWidth = sw; ctx.lineJoin = 'miter'; ctx.stroke(); } ctx.fillStyle = col; ctx.fill();
    };
    cross(R * 1.12, R * 0.9, R * 0.46, R * 0.16, SK.P.accent, 0.8); cross(R * 0.68, R * 0.54, R * 0.24, R * 0.09, SK.P.fill, 0);
    for (const [ox, oy, mr0] of minis) {
      const mx = ox * r * (0.88 + 0.24 * skOut(k)), my = oy * r * (0.88 + 0.24 * skOut(k)), mr = mr0 * r * 3 * s; const pts = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i / 10 * TAU, q = i % 2 ? mr * 0.44 : mr; pts.push([mx + Math.cos(a) * q, my + Math.sin(a) * q]); }
      skPoly(pts); ctx.fillStyle = SK.P.gold; ctx.fill(); ctx.strokeStyle = SK.P.ink; ctx.lineWidth = 0.6; ctx.stroke();
    }
  });
}
// kira: a twinkling four-point sparkle
function skKira(wx, wy, alt, { r = 4, life = 0.6, col = SK.P.fill } = {}) {
  skAdd(life, { wx, wy, alt }, (k, t) => {
    const s = r * Math.pow(Math.sin(k * Math.PI), 0.6), q = s * 0.16; if (s < 0.4) return;
    ctx.rotate(Math.sin(t * 3) * 0.18); ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(q, -q, s * 0.72, 0); ctx.quadraticCurveTo(q, q, 0, s); ctx.quadraticCurveTo(-q, q, -s * 0.72, 0); ctx.quadraticCurveTo(-q, -q, 0, -s);
    ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = SK.P.gold; ctx.lineWidth = 0.6; ctx.stroke();
  });
}
// focus (speed) lines converging on a screen point; redrawn on twos
function skFocus(x, y, { rx = 34, ry = 26, n = 34, life = 0.42, heavy = 0.45 } = {}) {
  if (skLite()) n = Math.round(n * 0.5);
  const make = () => Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + rr(-0.05, 0.05), s: rr(0.88, 1.24), w: rr(0.01, 0.03), h: Math.random() < heavy, pink: Math.random() < 0.07 }));
  let spokes = make(), last = -1;
  skAdd(life, { screen: true, x, y, top: true }, (k, tq) => {
    const step = Math.round(tq * 12); if (step !== last) { last = step; spokes = make(); }
    const outer = Math.hypot(VW, VH) * 0.75, en = skOut(skCl(k / 0.22)), ex = skIn(skCl((k - 0.42) / 0.58));
    for (const s of spokes) {
      const ca = Math.cos(s.a), sa = Math.sin(s.a), rin = Math.hypot(rx * ca, ry * sa) * s.s;
      const r0 = outer * 0.85 + (rin - outer * 0.85) * en + (outer - rin) * ex, r1 = outer * (1 + ex * 0.25); if (r1 - r0 < 3) continue; const hw = s.w * (1 - ex * 0.7);
      skPoly([[ca * r0, sa * r0], [Math.cos(s.a - hw) * r1, Math.sin(s.a - hw) * r1], [Math.cos(s.a + hw) * r1, Math.sin(s.a + hw) * r1]]);
      ctx.fillStyle = s.pink ? SK.P.accent : s.h ? 'rgba(255,255,255,0.85)' : 'rgba(184,179,255,0.7)'; ctx.fill();
    }
  });
}
// a traced katakana sound word stamped into the scene (one at a time so they read)
function skWord(name, wx, wy, alt, { w = 54, life = 0.9, col = SK.P.fill, edge = SK.P.ink, tilt = -0.12, force = false, screen = false } = {}) {
  const W = SK.words[name]; if (!W || (SK.wordT > 0 && !force)) return; SK.wordT = Math.min(life, 0.5);
  const sc = w / W.w, at = screen ? { screen: true, x: wx, y: wy, top: true } : { wx, wy, alt, top: true };
  skAdd(life, at, (k, t) => {
    const s = skBack(skCl(t / 0.14)), fade = 1 - skIn(skCl((k - 0.7) / 0.3)); if (fade <= 0) return;
    ctx.globalAlpha = fade; ctx.rotate(tilt); ctx.scale(sc * s, sc * s); ctx.translate(-W.w / 2, -W.h / 2 - k * 30);
    ctx.lineJoin = 'round'; ctx.strokeStyle = edge; ctx.lineWidth = 2.2 / sc; ctx.stroke(W.p); ctx.fillStyle = col; ctx.fill(W.p);
  });
}
// Itano-circus corkscrew contrail: a two-tone ribbon that spirals around a missile's flight path
function skTrailPush(o, dt) {
  o.trail = o.trail || []; o.trT = (o.trT || 0) + dt; if (o.trT < 0.035) return; o.trT = 0;
  o.trail.push([o.x, o.y, o.alt]); if (o.trail.length > (skLite() ? 12 : 22)) o.trail.shift();
}
function skDrawContrail(o) {
  const tr = o.trail; if (!tr || tr.length < 3) return; const n = tr.length, ph = S.t * 9 + (o.seed || 0);
  const pts = tr.map(([x, y, a], i) => { const p = proj(x, y); return [p[0], p[1] - a]; });
  const side = []; // perpendicular corkscrew offset grows toward the tail
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    const amp = 4 * (1 - i / n) + 0.6, off = Math.sin(ph - i * 0.9) * amp; side.push([pts[i][0] - dy / L * off, pts[i][1] + dx / L * off]);
  }
  for (const [lw, col] of [[3.2, SK.P.ink], [2, '#e8e6ff'], [0.9, SK.P.fill]]) {
    ctx.lineWidth = lw; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < n; i++) { ctx.globalAlpha = Math.min(1, i / n * 1.4); ctx.beginPath(); ctx.moveTo(side[i - 1][0], side[i - 1][1]); ctx.lineTo(side[i][0], side[i][1]); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
}
