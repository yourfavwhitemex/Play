/* ---------------- takeoff ----------------
   The opening cutscene: Santa's sleigh rolls down the North Pole runway, lifts off past the workshop and climbs across
   the moon toward the player's own town. Plays when a run starts from the title with location on (no location = the run
   already starts at the Pole). It also covers the street-map download. Any press skips it. */
const TO = { t: 0, eve: false, x: 0, v: 0, wait: 0, end: 0, lights: 0, fx: [], roll: false, up: false };
const TO_ROLL = 1.9, TO_LIFT = 4.0, TO_END = 7.0, TO_VMAX = 430;
const toEase = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
function takeoffStart(eve) {
  Object.assign(TO, { t: 0, eve: !!eve, x: 0, v: 0, wait: 0, end: 0, lights: 0, fx: [], roll: false, up: false });
  S.mode = 'takeoff'; S.iris = 1; S.irisTarget = 1; S.shake = 0;
  sfx('start', 0.6); music(''); ambienceBed('wind', 0.3);
}
function takeoffSkip() { if (S.mode === 'takeoff' && TO.t > 0.35) takeoffDone(); }
function takeoffDone() { ambienceBed('', 0); startFromMenu(TO.eve); }
function takeoffUpdate(dt) {
  TO.t += dt; const t = TO.t;
  const lit = t > 1.75 ? 4 : t > 1.35 ? 3 : t > 0.95 ? 2 : t > 0.55 ? 1 : 0;
  if (lit !== TO.lights) { TO.lights = lit; sfx('lock', 0.35, lit === 4 ? 1.7 : 1, 0); }
  if (t > TO_ROLL && !TO.roll) { TO.roll = true; sfx('boost', 0.8); music('night'); }
  if (t > TO_LIFT && !TO.up) { TO.up = true; sfx('boost', 0.7, 1.35); sfx('life', 0.5); }
  TO.v = t < TO_ROLL ? 0 : TO_VMAX * Math.pow(clamp((t - TO_ROLL) / 2.4, 0, 1), 1.5); TO.x += TO.v * dt;
  S.shake = TO.roll && !TO.up ? 0.4 + 1.2 * TO.v / TO_VMAX : Math.max(0, S.shake - dt * 4);
  const p = takeoffPose();
  if (TO.roll && !TO.up) for (let i = 0; i < 2; i++) if (Math.random() < 0.3 + TO.v / TO_VMAX) TO.fx.push({ x: p.x - p.w * 0.42 + rr(-4, 4), y: p.y + rr(-1, 2), vx: -TO.v * rr(0.25, 0.7), vy: rr(-46, -8), l: rr(0.3, 0.7), c: Math.random() < 0.6 ? '#ffffff' : '#c8d8f4', g: 90 });
  if (TO.up && Math.random() < dt * 60) TO.fx.push({ x: p.x - p.w * 0.4 + rr(-3, 3), y: p.y - p.h * 0.3 + rr(-3, 3), vx: -90, vy: rr(-4, 14), l: rr(0.6, 1.3), c: ['#ffd24a', '#fff6c0', '#ffffff'][Math.random() * 3 | 0], g: 0 });
  for (const f of TO.fx) { f.l -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; } TO.fx = TO.fx.filter(f => f.l > 0);
  if (t > TO_END) { // hold among the clouds while the street map finishes (up to 8 seconds)
    if (!TO.end && !TO.eve && OSM.state === 'loading' && TO.wait < 8) TO.wait += dt; else TO.end += dt;
    if (TO.end > 0.55) takeoffDone();
  }
}
function takeoffPose() { // where the sleigh is on screen
  const t = TO.t, sc = VW > 300 ? 2 : 1.5, ry = Math.round(VH * 0.76), k = toEase((t - TO_LIFT) / 2.6), bobA = TO.roll ? 0 : 1;
  const x = VW * (0.34 + 0.16 * toEase((t - TO_ROLL) / 3.4)), y = ry - k * (ry - VH * 0.36) + (TO.up ? Math.sin(t * 3.2) * 2 * k : Math.round(Math.sin(t * 5)) * 0.5 * bobA);
  return { x, y, sc, w: 70 * sc, h: 28 * sc, ry, k, tilt: -0.24 * toEase((t - TO_LIFT + 0.25) / 0.7) * (1 - 0.55 * toEase((t - TO_LIFT - 1.6) / 1.2)) };
}
function toStack(name, x, y, z, ang = 0) { // a sprite stack standing in the scene, seen from low down like the cockpit view
  if (x < -70 * z || x > VW + 70 * z || y - 60 * z > VH) return;
  const b = bake(name, angIdx(ang), SQS); ctx.drawImage(b.c, rp(x - b.ax * z), rp(y - b.ay * z), b.w * z, b.h * z);
  if (b.e) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.9; ctx.drawImage(b.e, rp(x - b.ex * z), rp(y - b.ey * z), b.ew * z, b.eh * z); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; }
}
function toElf(x, y, z, wave, coat) { // a ground-crew elf with two light wands
  const r = (a, b, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x + a * z), Math.round(y + b * z), Math.ceil(w * z), Math.ceil(h * z)); };
  if (x < -20 || x > VW + 20) return;
  r(-3, -13, 6, 13, '#0b0a14'); r(-2, -12, 4, 2, coat); r(-1, -14, 2, 2, coat); r(0, -15, 1, 1, '#ffffff'); r(-2, -10, 4, 3, '#f0b890'); r(-2, -7, 4, 4, coat); r(-2, -5, 4, 1, '#ffd24a'); r(-2, -3, 1, 3, '#3a2a20'); r(1, -3, 1, 3, '#3a2a20');
  for (const s of [-1, 1]) { const a = -1.2 + Math.sin(wave) * 0.9, ex = s * (3 + Math.cos(a) * 4), ey = -6 + Math.sin(a) * 5; r(s * 2.5, -7, 1.5, 2, coat); ctx.fillStyle = '#ff9a3a'; ctx.fillRect(Math.round(x + ex * z), Math.round(y + ey * z), Math.ceil(1.5 * z), Math.ceil(3 * z)); ctx.globalCompositeOperation = 'lighter'; addGlow('#ff8a2a', x + ex * z, y + (ey + 1) * z, 5 * z, 0.8); ctx.globalCompositeOperation = 'source-over'; }
}
function drawTakeoff() {
  const t = TO.t, p = takeoffPose(), Z = VW > 300 ? 2 : 1, X = TO.x, lift = toEase((t - TO_LIFT - 0.1) / 2.4), gd = lift * VH * 0.75, gy = Math.round(VH * 0.62 + gd * 0.8), ry = p.ry + gd * 1.25;
  // sky
  const bands = ['#070a20', '#0a0e2a', '#0e1436', '#131a42', '#19224e', '#202b5a']; const top = Math.max(gy, VH * 0.62), bh = Math.ceil(top / bands.length); bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * bh, VW, bh + 1); });
  for (let i = 0; i < 80; i++) { const sx = ((i * 97.3 - X * 0.01) % VW + VW) % VW, sy = (i * 53.7 + gd * 0.06) % (VH * 0.95); ctx.fillStyle = i % 5 ? '#6a78b8' : Math.sin(t * 3 + i) > -0.3 ? '#ffffff' : '#8a96c8'; ctx.fillRect(Math.round(sx), Math.round(sy), 1, 1); }
  { // the moon Santa ends up crossing
    const r = Math.round(Math.min(VW * 0.27, VH * 0.23)), mx = Math.round(VW * 0.5 + (1 - lift) * VW * 0.2), my = Math.round(VH * 0.33 + (1 - lift) * -VH * 0.04);
    ctx.globalCompositeOperation = 'lighter'; addGlow('#5a6ab0', mx, my, Math.round(r * 1.7), 0.5); ctx.globalCompositeOperation = 'source-over';
    for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y)); ctx.fillStyle = y < -r * 0.3 ? '#f6f2dc' : y < r * 0.45 ? '#ebe5c8' : '#d8d0b0'; ctx.fillRect(mx - w, my + y, w * 2, 1); }
    ctx.fillStyle = '#cfc7a6'; for (const [a, b, q] of [[-0.4, -0.3, 0.17], [0.32, 0.12, 0.13], [-0.08, 0.5, 0.2], [0.42, -0.44, 0.09], [-0.56, 0.22, 0.08]]) { const cr = Math.max(1, Math.round(q * r)); for (let y = -cr; y <= cr; y++) { const w = Math.floor(Math.sqrt(cr * cr - y * y)); ctx.fillRect(Math.round(mx + a * r) - w, Math.round(my + b * r) + y, w * 2, 1); } }
  }
  ['#3aff9a', '#2ad8c8', '#a060ff'].forEach((c, b) => { ctx.fillStyle = c; ctx.globalAlpha = 0.13 + 0.04 * Math.sin(t * 0.7 + b); for (let x = 0; x < VW; x += 2) { const y = VH * (0.08 + b * 0.09) + Math.sin(x * 0.018 + t * 0.4 + b * 2) * 14 + Math.sin(x * 0.05 - t * 0.9) * 4, h = 10 + Math.sin(x * 0.03 + t + b) * 6; ctx.fillRect(x, Math.round(y), 2, Math.round(h)); ctx.fillRect(x, Math.round(y + h), 2, 3); } }); ctx.globalAlpha = 1;
  if (gy < VH + 60) {
    // far mountains
    for (const [amp, par, col, cap, off] of [[46, 0.03, '#27336a', '#8a9ad0', 0], [28, 0.08, '#36447e', '#b4c2e8', 40]]) for (let x = 0; x < VW; x += 2) { const q = x + X * par + off, h = (Math.abs(((q * 0.021) % 2) - 1) * 0.65 + Math.abs(((q * 0.047 + 0.6) % 2) - 1) * 0.35) * amp * Z * 0.8; ctx.fillStyle = col; ctx.fillRect(x, Math.round(gy - h), 2, Math.ceil(h) + 2); ctx.fillStyle = cap; ctx.fillRect(x, Math.round(gy - h), 2, Math.max(1, Math.round(h * 0.16))); }
    // snow field
    ctx.fillStyle = '#6f80b4'; ctx.fillRect(0, gy, VW, VH - gy + 2); ctx.fillStyle = '#8799c8'; ctx.fillRect(0, Math.round(gy + (ry - gy) * 0.3), VW, VH); ctx.fillStyle = '#9fb0d8'; ctx.fillRect(0, Math.round(gy + (ry - gy) * 0.62), VW, VH);
    // the village behind the runway, back row then front row
    const at = (wx, par) => VW * 0.5 + (wx * Z) - X * par, y1 = gy + (ry - gy) * 0.34, y2 = gy + (ry - gy) * 0.62;
    for (let i = 0; i < 26; i++) { const x = at(-150 + i * 34 + (i * 37 % 19), 0.42); toStack('pine', x, y1 - 3 + (i % 3), Z * 0.8, i); }
    for (const [n, wx] of [['cabin_a', -92], ['kota', 74], ['lap_d', 118], ['cabin_a', 190], ['lap_d', 262], ['kota', 330], ['cabin_a', 392]]) toStack(n, at(wx, 0.42), y1 + 4, Z * 0.9, 0.2);
    toStack('workshop', at(6, 0.6), y2, Z, 0.12); toStack('north_pole', at(66, 0.6), y2 + 2, Z, 0); toStack('xmas_tree', at(-62, 0.6), y2 + 1, Z, 0);
    for (const [n, wx] of [['snowman', 88], ['stall_a', 114], ['deer', 142], ['deer', 156], ['pine', 176], ['snowman', 214], ['pine', 240], ['pine', 300], ['lap_d', 352], ['pine', 402], ['pine', 470], ['pine', 520]]) toStack(n, at(wx, 0.6), y2 + 3, Z, 0.2);
    // runway: packed ice, painted centre line, lights on both edges
    const rh = Math.round((VW > 300 ? 17 : 15) * Math.max(1, Z * 0.75)), rt = Math.round(ry - rh * 0.62), RL = 1080, ex = Math.round(VW * 0.34 + RL - X), sx0 = Math.round(-VW * 0.4 - X), rw = Math.min(VW, ex) - Math.max(0, sx0);
    if (rw > 0) {
      const l = Math.max(0, sx0); ctx.fillStyle = '#dfe8fa'; ctx.fillRect(l, rt - 2, rw, rh + 4); ctx.fillStyle = '#3c4668'; ctx.fillRect(l, rt, rw, rh); ctx.fillStyle = '#4a5680'; ctx.fillRect(l, rt, rw, Math.round(rh * 0.3));
      ctx.fillStyle = '#f2f6ff'; for (let x = -(X % 44) - 44; x < Math.min(VW, ex); x += 44) if (x + 22 > l) ctx.fillRect(Math.round(x), Math.round(rt + rh * 0.55), Math.min(22, ex - x), Math.max(1, Z));
      for (let q = 0; q < 5; q++) { ctx.fillRect(Math.round(VW * 0.34 + 74 * Z - X), rt + 2 + Math.round(q * (rh - 4) / 5), 14 * Z, Math.max(1, Math.round(rh / 11))); }   // threshold bars
      const blur = Math.round(1 + TO.v / TO_VMAX * 12);
      for (const [yy, sp, s] of [[rt - 2, 52, 1], [rt + rh + 1, 60, 1.35]]) for (let x = -((X * s) % sp) - sp; x < VW + sp; x += sp) { if (x > ex || x < l - 2) continue; const g = Math.max(2, Math.round(2 * Z * s)), id = Math.round((x + X * s) / sp), on = TO.roll || Math.floor(t * 8 - id) % 4 === 0; ctx.fillStyle = '#0b0a14'; ctx.fillRect(Math.round(x) - 1, Math.round(yy) - g, g + 2, g + 1); ctx.fillStyle = on ? '#ffe08a' : '#8a7440'; ctx.fillRect(Math.round(x) - (TO.roll ? blur : 0), Math.round(yy) - g + 1, g + (TO.roll ? blur * 2 : 0), g - 1); if (on) { ctx.globalCompositeOperation = 'lighter'; addGlow('#ffc050', x, yy - g / 2, 7 * Z * s, 0.55); ctx.globalCompositeOperation = 'source-over'; } }
      { // start lights: three reds, then green
        const gx = Math.round(VW * 0.34 + 50 * p.sc - X), hgt = 30 * Z; if (gx > -20 && gx < VW + 20) { ctx.fillStyle = '#0b0a14'; ctx.fillRect(gx - 4 * Z, rt - hgt, 8 * Z, 24 * Z); ctx.fillRect(gx - Z, rt - hgt, 2 * Z, hgt); for (let i = 0; i < 4; i++) { const go = i === 3, on = go ? TO.lights === 4 : TO.lights > i && TO.lights < 4, yy = rt - hgt + (2 + i * 5.6) * Z; ctx.fillStyle = on ? (go ? '#4aff7a' : '#ff4a4a') : '#2a2a44'; ctx.fillRect(gx - 2 * Z, Math.round(yy), 4 * Z, 4 * Z); if (on) { ctx.globalCompositeOperation = 'lighter'; addGlow(go ? '#3aff6a' : '#ff3a3a', gx, yy + 2 * Z, 12 * Z, 0.9); ctx.globalCompositeOperation = 'source-over'; } } }
      }
    }
    const ez = VW > 300 ? 2 : 1.4; toElf(VW * 0.34 - 58 * p.sc * 0.8 - X, rt - 1, ez, t * 7, '#3aa85a'); toElf(VW * 0.34 + 82 * p.sc * 0.8 - X, rt - 1, ez, t * 7 + 1, '#d8323c'); toElf(VW * 0.34 + 330 - X, rt - 1, ez, t * 12, '#3aa85a'); toElf(VW * 0.34 + 352 - X, rt - 1, ez, t * 12 + 2, '#d8323c');
    // shadow on the ice
    const sh = 1 - lift; if (sh > 0.02) { ctx.fillStyle = `rgba(8,10,30,${0.5 * sh})`; ctx.beginPath(); ctx.ellipse(p.x, ry + 1, p.w * 0.46 * (0.6 + 0.4 * sh), 3 * Z, 0, 0, TAU); ctx.fill(); }
  }
  if (gy < VH + 60) for (let i = 0; i < 7; i++) { const x = VW * 0.1 + i * 150 * Z - X * 1.35; toStack(i % 3 === 2 ? 'snowman' : 'pine', x, ry + (VH - p.ry) * 0.62 + (i % 2) * 5, Z * 1.5, i); } // foreground trees
  // clouds rush past on the way up
  if (lift > 0.02) for (let i = 0; i < 9; i++) { const s = 0.5 + (i % 3) * 0.35, w = (34 + (i * 23 % 40)) * s * Z, cx = ((i * 131 - (X - 300) * (0.25 + s * 0.5)) % (VW + 160) + VW + 160) % (VW + 160) - 80, cy = VH * (0.52 + (i * 0.137 % 0.5)) + (1 - lift) * -VH * 0.7; ctx.globalAlpha = 0.22 + 0.2 * s; ctx.fillStyle = '#b8c6ee'; ctx.fillRect(Math.round(cx - w / 2), Math.round(cy), Math.round(w), Math.round(5 * s * Z)); ctx.fillRect(Math.round(cx - w * 0.3), Math.round(cy - 4 * s * Z), Math.round(w * 0.5), Math.round(5 * s * Z)); ctx.fillStyle = '#e6edff'; ctx.fillRect(Math.round(cx - w * 0.22), Math.round(cy - 6 * s * Z), Math.round(w * 0.28), Math.round(3 * s * Z)); } ctx.globalAlpha = 1;
  // speed lines while rolling
  if (TO.roll && TO.v > 120 && lift < 0.6) { ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.28 * TO.v / TO_VMAX * (1 - lift); for (let i = 0; i < 14; i++) { const y = VH * (0.3 + (i * 0.0617 % 0.55)), x = ((i * 71 - X * (1.3 + i % 3 * 0.3)) % (VW + 60) + VW + 60) % (VW + 60) - 30; ctx.fillRect(Math.round(x), Math.round(y), 14 + i % 4 * 8, 1); } ctx.globalAlpha = 1; }
  for (const f of TO.fx) { ctx.globalAlpha = Math.min(1, f.l * 2.4); ctx.fillStyle = f.c; ctx.fillRect(Math.round(f.x), Math.round(f.y), f.l > 0.4 ? 2 : 1, f.l > 0.4 ? 2 : 1); } ctx.globalAlpha = 1;
  if (TEAM.im) drawTeam(ctx, -Math.PI / 2, p.x + shX, p.y - p.h * 0.5 + shY, p.sc, TO.roll ? Math.floor(t * (8 + 8 * TO.v / TO_VMAX)) : 0, p.tilt);
  { ctx.globalCompositeOperation = 'lighter'; const c = Math.cos(p.tilt), s = Math.sin(p.tilt), nx = p.w * 0.47, ny = -p.h * 0.02; addGlow('#ff3030', p.x + c * nx - s * ny, p.y - p.h * 0.5 + s * nx + c * ny, Math.round(6 * p.sc), 0.7 + 0.3 * Math.sin(t * 9)); ctx.globalCompositeOperation = 'source-over'; } // Rudolph
  for (let i = 0; i < 60; i++) { const s = 0.5 + (i % 4) * 0.25, x = ((i * 61.7 - t * 9 * s - X * 0.5 * s) % VW + VW) % VW, y = ((i * 43.1 + t * 26 * s - gd * 0.2) % VH + VH) % VH; ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.35 + 0.4 * s; ctx.fillRect(Math.round(x), Math.round(y), i % 7 ? 1 : 2, i % 7 ? 1 : 2); } ctx.globalAlpha = 1;
  // tower radio + destination, letterboxed
  const bar = Math.round(14 * toEase(t / 0.4)) + SAFE.t; ctx.fillStyle = '#05060f'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - 14 - SAFE.b, VW, 14 + SAFE.b);
  const dest = TO.eve ? REGIONS[0].name : HOME.name, line = t < TO_LIFT ? 'SANTA ONE, YOU ARE CLEARED FOR TAKEOFF' : TO.wait ? 'MAPPING YOUR STREETS' + '...'.slice(0, 1 + Math.floor(t * 3) % 3) : 'DESTINATION: ' + dest, t0 = t < TO_LIFT ? 0.5 : TO.wait ? -9 : TO_LIFT + 0.5, shown = line.slice(0, Math.max(0, Math.floor((t - t0) * 34)));
  if (shown) { const big = t >= TO_LIFT && !TO.wait && textW(line, 2) < VW - 12 ? 2 : 1, y = Math.round(VH * 0.88) - SAFE.b, w = textW(line, big) + 12, x = Math.round(VW / 2 - w / 2); ctx.fillStyle = 'rgba(5,6,20,0.78)'; ctx.fillRect(x, y - 5, w, 5 * big + 10); if (t < TO_LIFT) textC('NORTH POLE TOWER', VW / 2, y - 14, '#ffd24a'); text(shown, x + 6, y, t < TO_LIFT ? '#cfe0ff' : '#7dff9a', big); }
  textC(touchUI() ? 'TAP TO SKIP' : 'SPACE TO SKIP', VW / 2, VH - 9 - SAFE.b, '#7a86b4');
  if (TO.end) drawTransition(1 - clamp(TO.end / 0.5, 0, 1), 'star', p.x, p.y - p.h * 0.5);
  else if (t < 0.5) drawTransition(toEase(t / 0.5), 'iris', p.x, p.y - p.h * 0.5);
}
