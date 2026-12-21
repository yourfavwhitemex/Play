/* ---------------- keyboard play ----------------
   Every screen can be used with the keys alone: arrows or WASD move the highlight, Enter or Space picks it, Esc goes back.
   While flying, the thumb buttons become a small row of key caps. Touching the screen brings the phone controls back. */
const NAV = { i: 0, screen: '' };
const navScreen = () => S.mode === 'title' && PANEL.open ? 'p_' + PANEL.open : S.mode;
// the things that can be picked on the current screen: [box, action, start here?]
function navItems() {
  const L = [], add = (b, fn, first) => { if (b) L.push([b, fn, !!first]); };
  if (S.mode === 'title') {
    if (PANEL.open) { for (const [b, fn] of PANEL.hits || []) add(b, fn, true); add(btns.p_close, () => { PANEL.open = null; }, PANEL.open === 'trophies'); return L; }
    add(btns.eve, () => { S.daily = null; begin(true); }, true);
    add(btns.play, () => { S.daily = null; begin(false); }, !btns.eve);
    add(btns.loc, () => locate(true)); add(btns.mapRetry, () => osmRetry());
    for (const id of ['daily', 'garage', 'trophies']) add(btns['p_' + id], () => { PANEL.open = id; });
  } else if (S.mode === 'over' && S.overT > 1) { add(btns.again, () => { S.daily = null; begin(S.eve); }, true); add(btns.share, shareRun); add(btns.overTitle, toTitle); }
  else if (S.mode === 'shop') { (btns.shop || []).forEach((b, i) => add(b, () => buy(i))); add(btns.fly, leaveShop, true); }
  else if (S.mode === 'ending' && S.endT > 4) { add(btns.endShare, shareRun); add(btns.endGo, keepFlying, true); add(btns.endTitle, toTitle); }
  else if (S.mode === 'pause') { add(btns.resume, () => { S.mode = 'play'; }, true); add(btns.quit, toTitle); }
  return L;
}
function navSync(L) { if (!L.length) { NAV.screen = ''; return; } const s = navScreen(); if (NAV.screen !== s) { NAV.screen = s; NAV.i = Math.max(0, L.findIndex(q => q[2])); } if (NAV.i >= L.length) NAV.i = Math.max(0, L.length - 1); }
function navMove(dx, dy) { // the closest item in that direction
  const L = navItems(); navSync(L); if (!L.length) return; const c = L[NAV.i][0], cx = c.x + c.w / 2, cy = c.y + c.h / 2; let best = -1, bs = Infinity;
  L.forEach(([b], i) => { if (i === NAV.i) return; const x = b.x + b.w / 2 - cx, y = b.y + b.h / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (along < 3) return; const sc = along + off * (dy ? 0.6 : 2.5); if (sc < bs) { bs = sc; best = i; } });
  if (best >= 0) { NAV.i = best; sfx('drop', 0.3, 1.6); }
}
function navPick() { const L = navItems(); navSync(L); if (L[NAV.i]) { sfx('drop', 0.4, 1.3); L[NAV.i][1](); return true; } return false; }
function drawNav() { // the highlight
  if (touchUI()) return; const L = navItems(); navSync(L); const q = L[NAV.i]; if (!q) return; const b = q[0], o = 2 + Math.round((Math.sin(S.t * 6) + 1) * 0.5), x = Math.round(b.x) - o, y = Math.round(b.y) - o, w = Math.round(b.w) + o * 2, h = Math.round(b.h) + o * 2;
  ctx.fillStyle = '#ffd24a'; for (const [a, c, d, e] of [[x, y, w, 1], [x, y + h - 1, w, 1], [x, y, 1, h], [x + w - 1, y, 1, h]]) ctx.fillRect(a, c, d, e);
  for (let i = 0; i < 4; i++) { ctx.fillRect(x - 6 + i, y + (h >> 1) - 3 + i, 1, 7 - i * 2); }
}
function menuButton(b, label, bg, col = '#ffffff') { ctx.fillStyle = '#0b0a14'; ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2); ctx.fillStyle = bg; ctx.fillRect(b.x, b.y, b.w, b.h); textC(label, b.x + b.w / 2, b.y + Math.round((b.h - 5) / 2), col, 1, null); }
// ---- flying: key caps instead of thumb buttons ----
const KEYROW = [['cam', 'C', 'VIEW', '#7dffb0'], ['flare', 'F', 'FLARE', '#ffb04a'], ['loop', 'Q', 'LOOP', '#c89aff'], ['boost', 'SHIFT', 'BOOST', '#6ad0ff'], ['drop', 'SPACE', 'DROP', '#ff5a64']];
function layoutKeys() { let x = VW - 5 - SAFE.r; const y = VH - 24 - SAFE.b; for (const [k, cap, lab] of KEYROW.slice().reverse()) { const w = Math.max(textW(cap) + 8, textW(lab) + 2); x -= w; Object.assign(btns[k], { x, y, w, h: 20 }); x -= 5; } }
function drawKeys() {
  for (const [k, cap, lab, col] of KEYROW) {
    const b = btns[k], hot = k === 'drop' && S.aimBest, on = b.down || (k === 'boost' && P.boosting) || (k === 'loop' && P.loopT) || (k === 'drop' && P.dropCD > 0.15) || (k === 'flare' && S.t - (S.flareShot || -9) < 0.25), empty = (k === 'flare' && P.flares < 1) || (k === 'loop' && (P.boost < 0.25 || P.loopCD > 0) && !P.loopT) || (k === 'boost' && P.boost < 0.06), d = on ? 1 : 0;
    ctx.globalAlpha = empty ? 0.45 : 0.95; ctx.fillStyle = '#0b0a14'; ctx.fillRect(b.x - 1, b.y - 1, b.w + 2, 14); ctx.fillStyle = hot ? '#1f7a3c' : '#4a4e78'; ctx.fillRect(b.x, b.y + 1, b.w, 11); ctx.fillStyle = hot ? '#4aff7a' : on ? col : '#d8def6'; ctx.fillRect(b.x, b.y + d, b.w, 10); textC(cap, b.x + b.w / 2, b.y + 3 + d, '#15142a', 1, null);
    if (k === 'boost') { ctx.fillStyle = '#0b0a14'; ctx.fillRect(b.x, b.y + 11, b.w, 1); ctx.fillStyle = col; ctx.fillRect(b.x, b.y + 11, Math.round(b.w * clamp(P.boost, 0, 1)), 1); }
    textC(hot && Math.floor(S.t * 8) % 2 ? 'NOW!' : lab, b.x + b.w / 2, b.y + 15, hot ? '#4aff7a' : col); ctx.globalAlpha = 1;
  }
}
function drawPause() {
  ctx.fillStyle = 'rgba(5,6,15,0.8)'; ctx.fillRect(0, 0, VW, VH); const kb = !touchUI(), y0 = Math.round(VH * (kb ? 0.12 : 0.32)); textC('PAUSED', VW / 2, y0, '#fff', 3); let y = y0 + 28;
  if (kb) { for (const [a, b] of [['ARROWS / WASD', 'STEER, CLIMB, DIVE'], ['SPACE', 'DROP A PRESENT'], ['SHIFT / B', 'BOOST'], ['Q / E', 'LOOP-THE-LOOP'], ['F / Z', 'FLARE'], ['C', 'CHANGE VIEW'], ['M', 'SOUND'], ['P / ESC', 'PAUSE']]) { text(a, Math.round(VW / 2 - 6 - textW(a)), y, '#ffd24a'); text(b, Math.round(VW / 2 + 6), y, '#cfe0ff'); y += 10; } y += 8; }
  const w = Math.min(130, VW - 40), x = Math.round(VW / 2 - w / 2); btns.resume = { x, y, w, h: 16 }; btns.quit = { x, y: y + 22, w, h: 16 }; menuButton(btns.resume, 'KEEP FLYING', '#2a8a4a'); menuButton(btns.quit, 'BACK TO TITLE', '#26214a');
}
// ---- the keys ----
const NAVKEY = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser shortcuts alone
  const c = e.code, ok = c === 'Enter' || c === 'NumpadEnter' || c === 'Space';
  if (c === 'Space' || c.startsWith('Arrow') || (c === 'Tab' && S.mode !== 'boot')) e.preventDefault();
  if (UI_TOUCH && c && c !== 'Unidentified') { UI_TOUCH = false; layoutButtons(); }
  keys[c] = true; audioUnlock(); if (e.repeat && !(c === 'Space' && S.mode === 'play') && !(NAVKEY[c] && S.mode !== 'play')) return;
  if (c === 'KeyM') { toggleMute(); return; }
  if (S.mode === 'splash') { S.mode = 'title'; return; }
  if (S.mode === 'takeoff') { if (ok || c === 'Escape') takeoffSkip(); return; }
  if (S.mode === 'play') {
    if (c === 'KeyP' || c === 'Escape') { S.mode = 'pause'; return; }
    if (c === 'KeyC' || c === 'KeyV') toggleView();
    else if (c === 'Space') input.drop = true;
    else if (c === 'KeyQ' || c === 'KeyE' || c === 'KeyL') input.loop = true;
    else if (c === 'KeyF' || c === 'KeyZ') input.flare = true;
    else if (c === 'Enter' && TUT.on) tutEnd(true);
    return;
  }
  if (S.mode === 'pause' && (c === 'KeyP' || c === 'Escape')) { S.mode = 'play'; return; }
  if (S.mode === 'shop' && /^Digit[1-6]$/.test(c)) { buy(+c.slice(5) - 1); return; }
  if (c === 'Escape') { if (S.mode === 'title') PANEL.open = null; else if (S.mode === 'over' || (S.mode === 'ending' && S.endT > 4)) toTitle(); return; }
  if (S.mode === 'title' && S.wait) { if (ok) begin(S.wait.eve); return; }
  if (c === 'Tab') { const L = navItems(); navSync(L); if (L.length) NAV.i = (NAV.i + (e.shiftKey ? L.length - 1 : 1)) % L.length; return; }
  if (NAVKEY[c]) { navMove(...NAVKEY[c]); return; }
  if (ok) navPick();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (S.mode === 'play' && !touchUI()) S.mode = 'pause'; }); // switched windows: nothing stays held down
