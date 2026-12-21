/* ---------------- progression: XP + levels, end-of-night results, garage, trophies, daily run ----------------
   Everything is saved on the device (localStorage 'sn96_prof'). */
const PROF = (() => {
  const base = { v: 1, xp: 0, lvl: 1, gifts: 0, loops: 0, nights: 0, runs: 0, ach: {}, skin: 'classic', trail: 'none', daily: { last: '', streak: 0, best: {} } };
  try { const p = JSON.parse(localStorage.getItem('sn96_prof') || 'null'); if (p && p.v === 1) return Object.assign(base, p, { daily: Object.assign(base.daily, p.daily || {}) }); } catch (e) {}
  return base;
})();
function profSave() { try { localStorage.setItem('sn96_prof', JSON.stringify(PROF)); } catch (e) {} }
const xpNeed = l => 250 + 150 * (l - 1); // XP from one level to the next

// ---- paint jobs + trails ----
const SKINS = [
  { id: 'classic', name: 'CLASSIC RED', lvl: 1 },
  { id: 'gold', name: 'GOLD RUSH', lvl: 3, hue: 44, sat: 1.0, val: 1.15 },
  { id: 'frost', name: 'FROSTBITE', lvl: 5, hue: 198, sat: 0.85, val: 1.1 },
  { id: 'mint', name: 'CANDY MINT', lvl: 7, hue: 150, sat: 0.8, val: 1.05 },
  { id: 'neon', name: "NEON '96", lvl: 10, hue: 300, sat: 1.0, val: 1.15 },
  { id: 'midnight', name: 'MIDNIGHT', ach: 'flawless', hue: 240, sat: 0.25, val: 0.45 },
];
const TRAILS = [
  { id: 'none', name: 'NO TRAIL', lvl: 1 },
  { id: 'stardust', name: 'STARDUST', lvl: 2, cols: ['#fff6c0', '#ffd24a', '#ffffff'] },
  { id: 'candy', name: 'CANDY CANE', lvl: 4, cols: ['#ff3a4a', '#ffffff', '#ff8a9a'] },
  { id: 'aurora', name: 'AURORA', lvl: 6, cols: ['#7dffb0', '#6ad0ff', '#c89aff'] },
  { id: 'fire', name: "KRAMPUS FIRE", ach: 'krampus', cols: ['#ff6a1a', '#ffd24a', '#ff3a1a'] },
];
const unlocked = it => it.ach ? !!PROF.ach[it.ach] : PROF.lvl >= (it.lvl || 1);
const SKIN_CACHE = new Map();
function rgb2hsv(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx ? d / mx : 0, mx / 255]; }
function hsv2rgb(h, s, v) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
// repaint the sleigh's reds (and Santa's suit) in the chosen paint job; cached per image + skin
function skinned(im) {
  const sk = SKINS.find(s => s.id === PROF.skin); if (!im || !sk || !sk.hue && sk.hue !== 0) return im;
  const key = sk.id; let per = SKIN_CACHE.get(im); if (!per) { per = {}; SKIN_CACHE.set(im, per); } if (per[key]) return per[key];
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i + 3] < 10) continue; const [h, s, v] = rgb2hsv(a[i], a[i + 1], a[i + 2]);
    if ((h < 16 || h > 340) && s > 0.42 && v > 0.22) { const [r, gg, b] = hsv2rgb(sk.hue, Math.min(1, s * sk.sat), Math.min(1, v * sk.val)); a[i] = r; a[i + 1] = gg; a[i + 2] = b; }
  }
  g.putImageData(d, 0, 0); per[key] = c; return c;
}
function trailStep(dt, x, y, alt) {
  const tr = TRAILS.find(t => t.id === PROF.trail); if (!tr || !tr.cols) return;
  if (Math.random() < dt * 40) part({ x: x + rr(-3, 3), y: y + rr(-3, 3), alt: alt + rr(-2, 4), va: -2, life: rr(0.5, 0.9), col: tr.cols[Math.random() * tr.cols.length | 0], add: true });
}

// ---- trophies ----
const ACH = [
  { id: 'first', name: 'FIRST DELIVERY', d: 'DROP YOUR FIRST GIFT' },
  { id: 'gifts100', name: 'CHIMNEY CHAMP', d: 'DELIVER 100 GIFTS IN TOTAL' },
  { id: 'flawless', name: 'FLAWLESS NIGHT', d: 'CLEAR A NIGHT WITHOUT A SCRATCH' },
  { id: 'loops10', name: 'LOOP DE LOOP', d: 'FLY 10 LOOPS' },
  { id: 'magnet', name: 'MISSILE MAGNET', d: 'SHAKE 2 MISSILES IN ONE LOOP' },
  { id: 'radar', name: 'UNDER THE RADAR', d: 'DELIVER WHILE FLYING LOW' },
  { id: 'combo5', name: 'ON A ROLL', d: 'HIT A X5 COMBO' },
  { id: 'blimp', name: 'BLIMP BUSTER', d: 'BRING DOWN AN IRON BLIMP' },
  { id: 'krampus', name: 'KRAMPUS DOWN', d: 'BEAT THE KRAMPUS ZEPPELIN' },
  { id: 'world', name: 'AROUND THE WORLD', d: 'FINISH THE WHOLE TOUR' },
  { id: 'daily3', name: 'REGULAR', d: 'PLAY THE DAILY RUN 3 DAYS IN A ROW' },
  { id: 'eve', name: "SANTA'S REAL NIGHT", d: 'FLY ON CHRISTMAS EVE' },
];
const TOASTS = [];
function award(id) {
  if (PROF.ach[id]) return; const a = ACH.find(x => x.id === id); if (!a) return;
  PROF.ach[id] = Date.now(); profSave(); TOASTS.push({ t: 0, title: 'TROPHY: ' + a.name, sub: a.d, col: '#ffd24a' });
  for (const it of [...SKINS, ...TRAILS]) if (it.ach === id) TOASTS.push({ t: 0, title: 'UNLOCKED: ' + it.name, sub: 'IN THE GARAGE', col: '#7dffb0' });
  try { sfx('life', 0.6, 1.2); } catch (e) {}
}
// game events
function progGift(lowAlt) { PROF.gifts++; if (PROF.gifts === 1) award('first'); if (PROF.gifts >= 100) award('gifts100'); if (lowAlt) award('radar'); if (S.combo >= 5) award('combo5'); }
function progLoop(shook) { PROF.loops++; if (PROF.loops >= 10) award('loops10'); if (shook >= 2) award('magnet'); profSave(); }
function progBoss(final) { award(final ? 'krampus' : 'blimp'); }

// ---- XP + end-of-night results ----
const RES = { on: false };
function progNightClear() {
  const st = S.nightStart || {}, used = (st.time0 || 1) - S.time, frac = S.time / Math.max(1, st.time0 || 1);
  const flawless = (S.nightHits || 0) === 0, stars = 1 + (flawless ? 1 : 0) + (frac > 0.3 ? 1 : 0);
  const gained = Math.max(0, S.score - (st.score || 0)), xp = Math.round(gained / 10) + stars * 40 + (S.daily ? 60 : 0);
  if (flawless) award('flawless');
  PROF.nights++; const lv0 = PROF.lvl, xp0 = PROF.xp; PROF.xp += xp; const unl = [];
  while (PROF.xp >= xpNeed(PROF.lvl)) { PROF.xp -= xpNeed(PROF.lvl); PROF.lvl++; for (const it of [...SKINS, ...TRAILS]) if (!it.ach && it.lvl === PROF.lvl) unl.push(it.name); }
  profSave();
  Object.assign(RES, { on: true, t: 0, stars, flawless, timeLeft: Math.round(S.time), gifts: S.targets, gained, xp, lv0, xp0, lv1: PROF.lvl, xp1: PROF.xp, unl, used });
  for (const n of unl) TOASTS.push({ t: 0, title: 'UNLOCKED: ' + n, sub: 'LEVEL ' + PROF.lvl + ' - IN THE GARAGE', col: '#7dffb0' });
}
function drawResults() {
  if (!RES.on || S.mode !== 'clear' || S.clearT < 0.5 || S.clearT > 4.1) return;
  const t = S.clearT - 0.5, w = Math.min(VW - 20, 200), h = 104, x = Math.round(VW / 2 - w / 2), y = Math.round(VH * 0.5 - h / 2) + 10;
  const slide = Math.min(1, t / 0.25), out = S.clearT > 3.8 ? (S.clearT - 3.8) / 0.3 : 0;
  ctx.save(); ctx.globalAlpha = Math.min(slide, 1 - out); ctx.imageSmoothingEnabled = true; ctx.translate(0, (1 - slide) * 20);
  ctx.fillStyle = 'rgba(8,8,24,0.88)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, 8) : ctx.rect(x, y, w, h); ctx.fill(); ctx.strokeStyle = 'rgba(255,210,74,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  textC(S.daily ? 'DAILY RUN DONE' : 'NIGHT ' + S.night + ' COMPLETE', VW / 2, y + 7, '#ffffff');
  for (let i = 0; i < 3; i++) { // stars pop in one by one
    const on = i < RES.stars, k = clamp((t - 0.25 - i * 0.22) / 0.2, 0, 1), sx = VW / 2 + (i - 1) * 26, sy = y + 30, r = 9 * (on ? (k < 1 ? 0.6 + k * 0.6 : 1) : 1);
    if (!on || k > 0) { ctx.fillStyle = on ? '#ffd24a' : 'rgba(255,255,255,0.15)'; ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? r * 0.45 : r; ctx.lineTo(sx + Math.cos(a) * q, sy + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
  }
  textC((RES.flawless ? 'NO DAMAGE  ' : '') + 'TIME LEFT ' + RES.timeLeft + 'S', VW / 2, y + 46, '#cfe0ff');
  textC('+' + RES.gained + ' POINTS   +' + RES.xp + ' XP', VW / 2, y + 56, '#7dff9a');
  // XP bar fills from where it was
  const k = clamp((t - 0.9) / 1.0, 0, 1), bw = w - 30, bx = x + 15, by = y + 74;
  const lvShown = k < 1 ? RES.lv0 : RES.lv1, frac = k < 1 ? (RES.xp0 + RES.xp * k) / xpNeed(RES.lv0) : RES.xp1 / xpNeed(RES.lv1);
  textC('LEVEL ' + lvShown + (k >= 1 && RES.lv1 > RES.lv0 ? '  LEVEL UP!' : ''), VW / 2, y + 65, k >= 1 && RES.lv1 > RES.lv0 ? '#ffd24a' : '#e4e8ff');
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(bx, by, bw, 4); ctx.fillStyle = '#6ad0ff'; ctx.fillRect(bx, by, Math.round(bw * Math.min(1, frac)), 4);
  if (S.daily) textC('STREAK ' + PROF.daily.streak + (PROF.daily.streak === 1 ? ' DAY' : ' DAYS'), VW / 2, y + 86, '#ffb04a');
  ctx.restore();
}
function drawToasts(dt) {
  if (!TOASTS.length) return; const T = TOASTS[0]; T.t += dt;
  const life = 2.6, k = T.t < 0.25 ? T.t / 0.25 : T.t > life - 0.3 ? (life - T.t) / 0.3 : 1, w = Math.min(VW - 16, Math.max(textW(T.title), textW(T.sub)) + 20), x = Math.round(VW / 2 - w / 2), y = Math.round(22 + SAFE.t + (k - 1) * 16);
  ctx.save(); ctx.globalAlpha = Math.max(0, k); ctx.imageSmoothingEnabled = true; ctx.fillStyle = 'rgba(8,8,24,0.92)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, 22, 6) : ctx.rect(x, y, w, 22); ctx.fill(); ctx.strokeStyle = T.col; ctx.lineWidth = 1; ctx.stroke();
  textC(T.title, VW / 2, y + 4, T.col); textC(T.sub, VW / 2, y + 13, '#cfe0ff'); ctx.restore();
  if (T.t > life) TOASTS.shift();
}

// ---- daily run: one seeded stop + two twists, same for everyone that day ----
const DAILY_MODS = [
  { id: 'jets', name: 'DOUBLE JETS' }, { id: 'noflare', name: 'NO FLARES' }, { id: 'fastmis', name: 'FAST MISSILES' },
  { id: 'tight', name: 'TIGHT TIMER' }, { id: 'glass', name: 'GLASS SLEIGH (2 HEARTS, X2 SCORE)' }, { id: 'cookies', name: 'COOKIE RAIN' },
];
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function dailyInfo() {
  const key = dayKey(), seed = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), r = seeded(seed);
  const reg = REGIONS[Math.floor(r() * REGIONS.length)], mods = []; while (mods.length < 2) { const m = DAILY_MODS[Math.floor(r() * DAILY_MODS.length)]; if (!mods.includes(m)) mods.push(m); }
  return { key, seed, reg, mods, best: PROF.daily.best[key] || 0 };
}
const dmod = id => !!(S.daily && S.daily.mods.some(m => m.id === id));
function dailyStart() {
  const di = dailyInfo(); S.daily = di; const prev = PROF.daily.last, y = new Date(); y.setDate(y.getDate() - 1);
  if (prev !== di.key) { PROF.daily.streak = prev === dayKey(y) ? PROF.daily.streak + 1 : 1; PROF.daily.last = di.key; profSave(); }
  if (PROF.daily.streak >= 3) award('daily3');
}
function dailyEnd() { if (!S.daily) return; const k = S.daily.key; PROF.daily.best[k] = Math.max(PROF.daily.best[k] || 0, S.score); profSave(); }

// ---- title: GARAGE / TROPHIES / DAILY ----
const PANEL = { open: null, scroll: 0 };
function progMenu() {
  const y = VH - 58 - SAFE.b, gap = 4, labs = [['daily', 'DAILY RUN', '#ffb04a'], ['garage', 'GARAGE', '#7dffb0'], ['trophies', 'TROPHIES', '#ffd24a']];
  const bw = Math.min(70, Math.floor((VW - 16 - gap * 2) / 3)), x0 = Math.round(VW / 2 - (bw * 3 + gap * 2) / 2);
  labs.forEach(([id, lab, col], i) => {
    const b = btns['p_' + id] = { x: x0 + i * (bw + gap), y, w: bw, h: 14 };
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.fillStyle = 'rgba(14,14,36,0.85)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 7) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); ctx.restore();
    textC(lab, b.x + b.w / 2, b.y + 4, col, 1, null);
  });
  textC('LEVEL ' + PROF.lvl + '  ' + Object.keys(PROF.ach).length + '/' + ACH.length + ' TROPHIES', VW / 2, y - 10, '#9aa8d8');
  if (PANEL.open) drawPanel();
}
function panelBox() { const w = Math.min(VW - 12, 240), h = Math.min(VH - 30 - SAFE.t - SAFE.b, 300); return { x: Math.round(VW / 2 - w / 2), y: Math.round(VH / 2 - h / 2), w, h }; }
function drawPanel() {
  const P2 = panelBox(); ctx.fillStyle = 'rgba(3,4,12,0.8)'; ctx.fillRect(0, 0, VW, VH);
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.fillStyle = 'rgba(14,14,36,0.97)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(P2.x, P2.y, P2.w, P2.h, 10) : ctx.rect(P2.x, P2.y, P2.w, P2.h); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.stroke(); ctx.restore();
  btns.p_close = { x: P2.x + P2.w - 22, y: P2.y + 4, w: 18, h: 12 }; textC('X', btns.p_close.x + 9, btns.p_close.y + 3, '#cfe0ff');
  PANEL.hits = [];
  if (PANEL.open === 'garage') {
    textC('GARAGE', VW / 2, P2.y + 8, '#7dffb0', 2); textC('LEVEL ' + PROF.lvl + '  -  ' + PROF.xp + '/' + xpNeed(PROF.lvl) + ' XP', VW / 2, P2.y + 24, '#9aa8d8');
    textC('PAINT JOB', P2.x + 40, P2.y + 36, '#cfe0ff');
    const cols = 3, cw = Math.floor((P2.w - 16) / cols), ch = Math.min(46, Math.floor((P2.h - 134) / 2));
    SKINS.forEach((sk, i) => {
      const cx = P2.x + 8 + (i % cols) * cw, cy = P2.y + 44 + Math.floor(i / cols) * (ch + 4), ok = unlocked(sk), sel = PROF.skin === sk.id;
      ctx.fillStyle = sel ? 'rgba(125,255,176,0.18)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(cx + 1, cy, cw - 2, ch);
      if (sel) { ctx.strokeStyle = '#7dffb0'; ctx.strokeRect(cx + 1.5, cy + 0.5, cw - 3, ch - 1); }
      const prev = PROF.skin; PROF.skin = sk.id; ctx.globalAlpha = ok ? 1 : 0.35;
      if (TEAM.im) drawTeam(ctx, Math.PI / 2, cx + cw / 2, cy + Math.round(ch * 0.37), 0.62, Math.floor(S.t * 8)); ctx.globalAlpha = 1; PROF.skin = prev;
      textC(ok ? sk.name : (sk.ach ? 'TROPHY: ' + ACH.find(a => a.id === sk.ach).name.split(' ')[0] : 'LEVEL ' + sk.lvl), cx + cw / 2, cy + ch - 10, ok ? '#e4e8ff' : '#8a8ca8');
      if (ok) PANEL.hits.push([{ x: cx, y: cy, w: cw, h: ch }, () => { PROF.skin = sk.id; profSave(); }]);
    });
    const ty = P2.y + 44 + 2 * (ch + 4) + 6; textC('TRAIL', P2.x + 30, ty, '#cfe0ff');
    TRAILS.forEach((tr, i) => {
      const bx = P2.x + 8, by = ty + 9 + i * 13, ok = unlocked(tr), sel = PROF.trail === tr.id, bw2 = P2.w - 16;
      ctx.fillStyle = sel ? 'rgba(125,255,176,0.18)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(bx, by, bw2, 11);
      if (tr.cols) tr.cols.forEach((c, j) => { ctx.fillStyle = c; ctx.fillRect(bx + 4 + j * 5, by + 3, 4, 5); });
      text(ok ? tr.name : tr.name + (tr.ach ? ' - TROPHY: KRAMPUS DOWN' : ' - LEVEL ' + tr.lvl), bx + 22, by + 3, ok ? (sel ? '#7dffb0' : '#e4e8ff') : '#6a6c88');
      if (ok) PANEL.hits.push([{ x: bx, y: by, w: bw2, h: 11 }, () => { PROF.trail = tr.id; profSave(); }]);
    });
  } else if (PANEL.open === 'trophies') {
    textC('TROPHIES', VW / 2, P2.y + 8, '#ffd24a', 2); textC(Object.keys(PROF.ach).length + ' OF ' + ACH.length, VW / 2, P2.y + 24, '#9aa8d8');
    const rh = Math.min(20, Math.floor((P2.h - 40) / ACH.length));
    ACH.forEach((a, i) => {
      const got = !!PROF.ach[a.id], y = P2.y + 36 + i * rh;
      ctx.fillStyle = got ? '#ffd24a' : 'rgba(255,255,255,0.15)'; ctx.beginPath(); const sx = P2.x + 14, sy = y + 6; for (let j = 0; j < 10; j++) { const an = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? 2.4 : 5; ctx.lineTo(sx + Math.cos(an) * q, sy + Math.sin(an) * q); } ctx.closePath(); ctx.fill();
      text(a.name, P2.x + 26, y + 1, got ? '#ffd24a' : '#8a8ca8'); text(a.d, P2.x + 26, y + 9, got ? '#cfe0ff' : '#5a5c78');
    });
  } else if (PANEL.open === 'daily') {
    const di = dailyInfo(); textC('DAILY RUN', VW / 2, P2.y + 8, '#ffb04a', 2); textC(di.key, VW / 2, P2.y + 24, '#9aa8d8');
    textC('TODAY: ' + di.reg.city, VW / 2, P2.y + 44, '#ffffff'); textC(di.reg.sub, VW / 2, P2.y + 53, '#9aa8d8');
    textC('TWISTS', VW / 2, P2.y + 70, '#cfe0ff'); di.mods.forEach((m, i) => textC(m.name, VW / 2, P2.y + 80 + i * 9, '#ffb04a'));
    textC('ONE NIGHT. SAME RUN FOR EVERYONE TODAY.', VW / 2, P2.y + 108, '#8a9ac0');
    textC('YOUR BEST TODAY: ' + di.best, VW / 2, P2.y + 124, '#ffd24a'); textC('STREAK: ' + PROF.daily.streak + (PROF.daily.streak === 1 ? ' DAY' : ' DAYS'), VW / 2, P2.y + 134, '#ffb04a');
    const b = { x: Math.round(VW / 2 - 50), y: P2.y + 150, w: 100, h: 18 };
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.fillStyle = '#ffb04a'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(b.x, b.y, b.w, b.h, 9) : ctx.rect(b.x, b.y, b.w, b.h); ctx.fill(); ctx.restore();
    textC('FLY IT', VW / 2, b.y + 6, '#1a1020', 1, null);
    PANEL.hits.push([b, () => { PANEL.open = null; dailyStart(); startFromMenu(false); }]);
  }
}
// returns true if the tap was used by the progression UI
function progTap(p) {
  if (S.mode !== 'title') return false;
  const inb = (b, q) => b && q.x >= b.x && q.x <= b.x + b.w && q.y >= b.y && q.y <= b.y + b.h;
  if (PANEL.open) {
    if (inb(btns.p_close, p)) { PANEL.open = null; return true; }
    for (const [b, fn] of PANEL.hits || []) if (inb(b, p)) { fn(); try { sfx('drop', 0.4, 1.4); } catch (e) {} return true; }
    if (!inb(panelBox(), p)) PANEL.open = null; return true;
  }
  for (const id of ['daily', 'garage', 'trophies']) if (inb(btns['p_' + id], p)) { PANEL.open = id; try { sfx('drop', 0.4, 1.2); } catch (e) {} return true; }
  return false;
}
