/* ---------------- Real streets: your own town from OpenStreetMap ----------------
   Map data (c) OpenStreetMap contributors, ODbL 1.0 (openstreetmap.org/copyright), fetched live from the Overpass API.
   The map is rasterised onto a pixel grid (one land type per world pixel, no anti-aliasing), then painted in the
   game's palette with curbs, roof outlines and drop walls. Houses become sprite-stacked homes with chimneys;
   bigger buildings become flat roofs (or towers); parks, water, pools, lamps, parked and moving cars follow the
   real map. If the data is thin or can't load, the generated town is used instead. */
const OSM = { key: null, data: null, state: 'idle', lat: NaN, lon: NaN, on: false }; // OSM.* mirrors the HOME town for the title screen
const OSMC = {}; // every town: key -> { state: 'queued'|'loading'|'ready'|'failed', data, lat, lon }
const OSM_SC = 3; // world px per metre
const OSM_EP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.openstreetmap.fr/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'];
const OSM_DRIVE = { motorway: 30, trunk: 28, primary: 26, secondary: 24, tertiary: 22, motorway_link: 16, trunk_link: 16, primary_link: 16, secondary_link: 16, tertiary_link: 16, unclassified: 18, residential: 18, living_street: 16, road: 18, service: 9 };
const OSM_MAJOR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road']);
const osmKey = (lat, lon) => lat.toFixed(3) + ',' + lon.toFixed(3);
// where each tour stop's real map is taken from: a lived-in neighbourhood (houses = chimneys), near the city in its name
const OSM_SPOT = { LAPLAND: [66.5005, 25.7445], ASIA: [35.6438, 139.6676], AUSTRALIA: [-33.8565, 151.1795], EUROPE: [50.0868, 14.4048], 'SOUTH AMERICA': [-22.9705, -43.1865], 'NORTH AMERICA': [41.9205, -87.6475] };
const osmSpot = reg => reg.home ? [reg.lat, reg.lon] : (OSM_SPOT[reg.name] || [reg.lat, reg.lon]);
function osmFor(reg) { const [la, lo] = osmSpot(reg), e = OSMC[osmKey(la, lo)]; return e && e.state === 'ready' ? e.data : null; }
function osmStateFor(reg) { const [la, lo] = osmSpot(reg), e = OSMC[osmKey(la, lo)]; return e ? e.state : 'idle'; }
let OSM_Q = [], OSM_BUSY = false;
function osmSync() { const e = OSMC[osmKey(HOME.lat, HOME.lon)]; OSM.key = osmKey(HOME.lat, HOME.lon); OSM.state = e ? (e.state === 'queued' ? 'loading' : e.state) : 'idle'; OSM.data = e && e.data; OSM.err = e && e.err; }
function osmRetry() { const k = osmKey(HOME.lat, HOME.lon); delete OSMC[k]; osmFetch(HOME.lat, HOME.lon, true); }
// queue a town; `first` puts it at the front (your home town)
function osmFetch(lat, lon, first = true) {
  if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 85) return; // nothing to map at the North Pole
  const key = osmKey(lat, lon); let e = OSMC[key];
  if (e && (e.state === 'ready' || e.state === 'loading')) { osmSync(); return; }
  if (!e) {
    e = OSMC[key] = { state: 'queued', data: null, lat, lon };
    try { const c = JSON.parse(localStorage.getItem('sn96_osm_' + key) || 'null'); if (c && c.v === 4) { if (osmUsable(c.d)) { e.data = c.d; e.state = 'ready'; osmSync(); osmReady(key); return; } localStorage.removeItem('sn96_osm_' + key); } } catch (er) {}
  }
  e.state = 'queued'; OSM_Q = OSM_Q.filter(k => k !== key); if (first) OSM_Q.unshift(key); else OSM_Q.push(key);
  osmSync(); osmPump();
}
function osmFetchTour(regs) { for (const r of regs) { if (r.pole) continue; const [la, lo] = osmSpot(r); osmFetch(la, lo, !!r.home); } }
// ask the public map servers in turn; a 200 answer can still be a refusal (Overpass puts "runtime error" in `remark`)
async function osmAsk(q) {
  for (const ep of OSM_EP) {
    const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!r.ok) continue;
      const j = await r.json();
      if (!j || !Array.isArray(j.elements) || /error|timed out|out of memory/i.test(j.remark || '')) continue;
      return j;
    } catch (er) {} finally { clearTimeout(tm); }
  }
  return null;
}
function osmQuery(lat, lon) {
  const half = WS / 2 / OSM_SC + 25, dLat = half / 110540, dLon = half / (111320 * Math.cos(lat * Math.PI / 180));
  const bb = [lat - dLat, lon - dLon, lat + dLat, lon + dLon].map(v => v.toFixed(6)).join(',');
  return `[out:json][timeout:30];(way["highway"](${bb});way["building"](${bb});way["landuse"](${bb});way["leisure"](${bb});way["natural"~"^(water|wood|scrub|sand|beach|grassland|heath|bare_rock|coastline)$"](${bb});way["amenity"~"^(parking|school)$"](${bb});way["waterway"~"^(river|canal|stream|drain|ditch|riverbank)$"](${bb});relation["natural"="water"](${bb});relation["leisure"="park"](${bb});relation["natural"="wood"](${bb});node["natural"="tree"](${bb}););out geom qt;`;
}
// The map is only about 510 m across, so a town's centre point can land in open desert or a car park.
// Find the closest cluster of residential streets and fly there instead.
async function osmNearest(lat, lon) {
  const kx = 111.32 * Math.cos(lat * Math.PI / 180), ky = 110.54;
  for (const rad of [3000, 10000]) {
    const j = await osmAsk(`[out:json][timeout:25];way["highway"~"^(residential|living_street)$"](around:${rad},${lat.toFixed(5)},${lon.toFixed(5)});out ids center qt 5000;`);
    if (!j) return null;
    const pts = j.elements.filter(e => e.center).map(e => [(e.center.lon - lon) * kx, (e.center.lat - lat) * ky]);
    const C = 0.2, cell = new Map(), ck = (x, y) => Math.floor(x / C) + ',' + Math.floor(y / C);
    for (const q of pts) { const k = ck(q[0], q[1]); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(q); }
    let best = null, bs = -Infinity;
    for (const q of pts) {
      let n = 0; for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) for (const o of cell.get(ck(q[0] + ox * C, q[1] + oy * C)) || []) if (Math.abs(o[0] - q[0]) < 0.24 && Math.abs(o[1] - q[1]) < 0.24) n++;
      if (n < 6) continue;
      const sc = Math.min(n, 14) - Math.hypot(q[0], q[1]) * 2; if (sc > bs) { bs = sc; best = q; }
    }
    if (best) return [lat + best[1] / ky, lon + best[0] / kx];
  }
  return null;
}
// Many towns have their streets mapped but not their buildings: line the real residential streets with houses.
function osmFillHomes(d) {
  if (d.bldg.filter(b => osmHouseish(b[0])).length >= 12) return d;
  const all = []; for (const [t, f, p] of d.roads) { const w = OSM_DRIVE[t]; if (w) osmWalk(p, 12, (x, y) => all.push([x, y, w / 2 + 19])); }
  const taken = d.bldg.map(b => { const [x, y] = osmCentroid(b[2]); return [x, y, Math.sqrt(osmArea(b[2])) / 2 + 22]; });
  const wet = d.areas.filter(a => a[0] !== 'resid' && a[0] !== 'scrub' && a[0] !== 'sand').map(a => a[1]);
  let sd = 1996; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (const [t, f, p] of d.roads) {
    if (!/^(residential|living_street|unclassified)$/.test(t)) continue;
    osmWalk(p, t === 'unclassified' ? 110 : 52, (x, y, dx, dy) => { for (const sdn of [-1, 1]) {
      if (rn() < 0.1) continue;
      const off = OSM_DRIVE[t] / 2 + 27, cx = x - dy * off * sdn, cy = y + dx * off * sdn;
      if (cx < 24 || cy < 24 || cx > WS - 24 || cy > WS - 24) continue;
      if (all.some(q => Math.hypot(q[0] - cx, q[1] - cy) < q[2]) || taken.some(q => Math.hypot(q[0] - cx, q[1] - cy) < q[2] + 2) || wet.some(q => osmInPoly(q, cx, cy))) continue;
      const a = (rn() < 0.35 ? 23 : 18), b = 16, c = (u, v) => [Math.round(cx + dx * u - dy * v), Math.round(cy + dy * u + dx * v)];
      d.bldg.push(['house', 1, [...c(-a, -b), ...c(a, -b), ...c(a, b), ...c(-a, b), ...c(-a, -b)]]); taken.push([cx, cy, 38]);
    } });
  }
  return d;
}
async function osmPump() { // one download at a time, so the public map servers aren't hammered
  if (OSM_BUSY || !OSM_Q.length) return; OSM_BUSY = true;
  const key = OSM_Q.shift(), e = OSMC[key], { lat, lon } = e; e.state = 'loading'; e.err = null; osmSync();
  try {
    let j = await osmAsk(osmQuery(lat, lon));
    if (!j) e.state = 'failed';
    else {
      let d = osmFillHomes(osmCompact(j, lat, lon));
      if (!osmUsable(d)) {
        const near = await osmNearest(lat, lon);
        if (near && (j = await osmAsk(osmQuery(near[0], near[1])))) { const d2 = osmFillHomes(osmCompact(j, near[0], near[1])); if (osmUsable(d2)) d = d2; }
      }
      e.data = d; e.state = 'ready'; if (osmUsable(d)) osmStore(key, d); // a thin map is never kept, so the next visit tries again
    }
  } catch (er) { console.warn('map data', er); e.state = 'failed'; e.err = 'data'; }
  osmSync(); if (e.state === 'ready') osmReady(key);
  OSM_BUSY = false; setTimeout(osmPump, 400);
}
function osmStore(key, d) { // keep each town on the device; drop the oldest ones if storage is full
  const val = JSON.stringify({ v: 4, t: Date.now(), d });
  for (let tries = 0; tries < 8; tries++) {
    try { localStorage.setItem('sn96_osm_' + key, val); return; } catch (er) {
      let old = null, ot = Infinity;
      for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k || !k.startsWith('sn96_osm_') || k === 'sn96_osm_' + key) continue; try { const t = JSON.parse(localStorage.getItem(k)).t || 0; if (t < ot) { ot = t; old = k; } } catch (e2) { old = k; break; } }
      if (!old) return; localStorage.removeItem(old);
    }
  }
}
// join relation member ways into closed rings
function osmRings(members) {
  const segs = members.filter(m => m.type === 'way' && m.geometry && m.geometry.length > 1 && m.geometry.every(Boolean)).map(m => ({ role: m.role, g: m.geometry.slice() }));
  const same = (a, b) => a.lat === b.lat && a.lon === b.lon, out = [];
  for (const role of ['outer', 'inner']) {
    let left = segs.filter(s => (s.role || 'outer') === role).map(s => s.g);
    while (left.length) {
      let ring = left.shift(), grew = true;
      while (!same(ring[0], ring[ring.length - 1]) && grew) {
        grew = false;
        for (let i = 0; i < left.length; i++) {
          const g = left[i], end = ring[ring.length - 1];
          if (same(end, g[0])) ring = ring.concat(g.slice(1)); else if (same(end, g[g.length - 1])) ring = ring.concat(g.slice(0, -1).reverse()); else continue;
          left.splice(i, 1); grew = true; break;
        }
      }
      if (ring.length > 3 && same(ring[0], ring[ring.length - 1])) out.push(ring);
    }
  }
  return out;
}
// street name in the game's lettering: "East Palmdale Boulevard" -> "E PALMDALE BLVD"; names it can't spell are left off
const OSM_ABBR = { NORTH: 'N', SOUTH: 'S', EAST: 'E', WEST: 'W', STREET: 'ST', BOULEVARD: 'BLVD', DRIVE: 'DR', ROAD: 'RD', LANE: 'LN', COURT: 'CT', PLACE: 'PL', CIRCLE: 'CIR', PARKWAY: 'PKWY', HIGHWAY: 'HWY', TERRACE: 'TER', FREEWAY: 'FWY' };
function osmName(t) {
  for (const raw of [t.name, t['name:en'], t.int_name]) {
    if (!raw) continue; const n = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019`]/g, "'").toUpperCase(); if (/[^A-Z0-9 .'\/&()-]/.test(n)) continue;
    const w = n.split(/\s+/), q = w.map((x, i) => i === 0 && w.length < 3 && /^(NORTH|SOUTH|EAST|WEST)$/.test(x) ? x : w.length > 1 && OSM_ABBR[x] ? OSM_ABBR[x] : x).join(' ').replace(/^(.*)\bAVENUE$/, '$1AVE');
    return q.slice(0, 22).trim();
  }
  return '';
}
// project to world px and keep only what the builder needs
function osmCompact(j, lat0, lon0) {
  const mLat = 110540 * OSM_SC, mLon = 111320 * Math.cos(lat0 * Math.PI / 180) * OSM_SC;
  const P2 = g => { const a = []; for (const p of g) if (p) a.push(Math.round(WS / 2 + (p.lon - lon0) * mLon), Math.round(WS / 2 - (p.lat - lat0) * mLat)); return a; };
  const d = { at: [lat0, lon0], roads: [], bldg: [], areas: [], lines: [], trees: [], coast: [], multi: [] };
  for (const e of j.elements || []) {
    const t = e.tags || {};
    if (e.type === 'node') { if (t.natural === 'tree') d.trees.push(P2([e])); continue; }
    if (e.type === 'relation') { const rings = osmRings(e.members || []).map(P2); if (rings.length) d.multi.push([t.natural === 'water' ? 'water' : t.natural === 'wood' ? 'wood' : 'park', rings]); continue; }
    if (!e.geometry || e.geometry.length < 2) continue;
    const p = P2(e.geometry), closed = e.geometry.length > 3 && e.geometry[0] && e.geometry[e.geometry.length - 1] && e.geometry[0].lat === e.geometry[e.geometry.length - 1].lat && e.geometry[0].lon === e.geometry[e.geometry.length - 1].lon;
    if (t.natural === 'coastline') { d.coast.push(p); continue; }
    if (t.building && closed && t.building !== 'roof') { d.bldg.push([t.building, +t['building:levels'] || 0, p]); continue; }
    if (t.highway) {
      if (t.tunnel && t.tunnel !== 'no') continue; if (+t.layer < 0) continue;
      if (t.area === 'yes' && closed) { d.areas.push(['paved', p]); continue; }
      d.roads.push([t.highway, (t.bridge && t.bridge !== 'no' ? 1 : 0) | (t.oneway === 'yes' ? 2 : 0) | (t.service ? 4 : 0), p, OSM_MAJOR.has(t.highway) ? osmName(t) : '']); continue;
    }
    if (t.waterway === 'riverbank' && closed) { d.areas.push(['water', p]); continue; }
    if (t.waterway) { d.lines.push([t.waterway === 'river' ? 30 : t.waterway === 'canal' ? 20 : 8, p]); continue; }
    if (!closed) continue;
    const cat = t.leisure === 'swimming_pool' ? 'pool' : t.leisure === 'pitch' ? 'pitch'
      : (t.natural === 'water' || t.landuse === 'reservoir' || t.landuse === 'basin') ? 'water'
      : /^(park|garden|playground|recreation_ground|golf_course|dog_park|common|nature_reserve)$/.test(t.leisure || '') || /^(grass|recreation_ground|village_green|meadow|cemetery|allotments)$/.test(t.landuse || '') ? 'park'
      : t.natural === 'wood' || /^(forest|orchard)$/.test(t.landuse || '') ? 'wood'
      : /^(farmland|farmyard|vineyard|greenhouse_horticulture)$/.test(t.landuse || '') ? 'farm'
      : /^(scrub|heath|grassland)$/.test(t.natural || '') ? 'scrub'
      : /^(sand|beach|bare_rock)$/.test(t.natural || '') || t.landuse === 'quarry' ? 'sand'
      : t.amenity === 'parking' || /^(commercial|retail|industrial|railway|construction|garages)$/.test(t.landuse || '') ? 'paved'
      : t.amenity === 'school' ? 'school' : t.landuse === 'residential' ? 'resid' : null;
    if (cat) d.areas.push([cat, p]);
  }
  return d;
}
let OSMW = null; // label raster of the current real-streets world (null = generated town)
const L_ = { BASE: 0, LAWN: 1, PARK: 2, WOOD: 3, FARM: 4, SCRUB: 5, SAND: 6, PAVED: 7, WATER: 8, POOL: 9, WALK: 10, ROAD: 11, LANE: 12, DRIVE: 13, ROOF_R: 14, ROOF_C: 15, ROOF_I: 16, ROOF_S: 17, WALL: 18, BRIDGE: 19, PITCH: 20, TRACK: 21, FOOT: 22, MWAY: 23, YARD: 24 };
function osmUsable(d) {
  if (!d) return false;
  const homes = d.bldg.filter(b => osmHouseish(b[0]) && osmArea(b[2]) / (OSM_SC * OSM_SC) < 400).length;
  return d.roads.length >= 6 && (homes >= 12 || d.bldg.length >= 25);
}
function osmReady(key) { if (typeof MODELS === 'undefined' || !MODELS) return; if (key === osmKey(HOME.lat, HOME.lon) && typeof S !== 'undefined' && (S.mode === 'title' || S.mode === 'splash') && typeof R !== 'undefined' && R === HOME) { buildWorld(HOME); if (typeof bakeClear === 'function') bakeClear(); } }
const osmHouseish = t => /^(house|detached|residential|semidetached_house|bungalow|terrace|farm|cabin|yes|static_caravan)$/.test(t);
function osmArea(p) { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a) / 2; }
function osmCentroid(p) { let x = 0, y = 0, n = p.length / 2 - 1; for (let i = 0; i < n * 2; i += 2) { x += p[i]; y += p[i + 1]; } return [x / n, y / n]; }
function osmAxis(p) { let best = 0, ang = 0; for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1], L = dx * dx + dy * dy; if (L > best) { best = L; ang = Math.atan2(dy, dx); } } return ang; }
function osmInPoly(p, x, y) { let c = false; for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const yi = p[i + 1], yj = p[j + 1]; if ((yi > y) !== (yj > y) && x < (p[j] - p[i]) * (y - yi) / (yj - yi) + p[i]) c = !c; } return c; }

// ---- raster helpers (label grid, no anti-aliasing) ----
function osmFillPoly(Lb, p, v, only) { // even-odd scanline fill; `only` = set of labels it may overwrite
  let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  y0 = Math.max(0, Math.ceil(y0)); y1 = Math.min(WS - 1, Math.floor(y1)); const xs = [];
  for (let y = y0; y <= y1; y++) {
    xs.length = 0; const yc = y + 0.5;
    for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const ya = p[j + 1], yb = p[i + 1]; if ((ya > yc) !== (yb > yc)) xs.push(p[j] + (yc - ya) / (yb - ya) * (p[i] - p[j])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.round(xs[k])), b = Math.min(WS - 1, Math.round(xs[k + 1]) - 1), row = y * WS; for (let x = a; x <= b; x++) if (!only || only.has(Lb[row + x])) Lb[row + x] = v; }
  }
}
function osmFillRings(Lb, rings, v, only) { // even-odd over several rings (multipolygons with holes)
  let y0 = Infinity, y1 = -Infinity; for (const p of rings) for (let i = 1; i < p.length; i += 2) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
  y0 = Math.max(0, Math.ceil(y0)); y1 = Math.min(WS - 1, Math.floor(y1)); const xs = [];
  for (let y = y0; y <= y1; y++) {
    xs.length = 0; const yc = y + 0.5;
    for (const p of rings) for (let i = 0, n = p.length, j = n - 2; i < n; j = i, i += 2) { const ya = p[j + 1], yb = p[i + 1]; if ((ya > yc) !== (yb > yc)) xs.push(p[j] + (yc - ya) / (yb - ya) * (p[i] - p[j])); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a = Math.max(0, Math.round(xs[k])), b = Math.min(WS - 1, Math.round(xs[k + 1]) - 1), row = y * WS; for (let x = a; x <= b; x++) if (!only || only.has(Lb[row + x])) Lb[row + x] = v; }
  }
}
// sea from coastlines: OSM draws land on the left of a coastline, so flood the right-hand side
function osmSea(Lb, coast) {
  const BAR = 250; for (const p of coast) osmLine(Lb, p, 3, BAR);
  const flood = side => {
    const st = []; let n = 0;
    for (const p of coast) osmWalk(p, 6, (x, y, dx, dy) => { const sx = Math.round(x - dy * 4 * side), sy = Math.round(y + dx * 4 * side); if (sx >= 0 && sy >= 0 && sx < WS && sy < WS && Lb[sy * WS + sx] === 0) st.push(sy * WS + sx); });
    while (st.length) { const i = st.pop(); if (Lb[i] !== 0) continue; Lb[i] = L_.WATER; n++; const x = i % WS; if (x > 0) st.push(i - 1); if (x < WS - 1) st.push(i + 1); if (i >= WS) st.push(i - WS); if (i < WS * (WS - 1)) st.push(i + WS); }
    return n;
  };
  let n = flood(1);
  if (n > WS * WS * 0.93) { for (let i = 0; i < Lb.length; i++) if (Lb[i] === L_.WATER) Lb[i] = 0; n = flood(-1); if (n > WS * WS * 0.93) for (let i = 0; i < Lb.length; i++) if (Lb[i] === L_.WATER) Lb[i] = 0; }
  for (let i = 0; i < Lb.length; i++) if (Lb[i] === BAR) Lb[i] = 0;
}
function osmDisc(Lb, cx, cy, r, v, only) { const r2 = r * r; for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(WS - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(WS - 1, Math.ceil(cx + r)); x++) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy; if (dx * dx + dy * dy <= r2 && (!only || only.has(Lb[y * WS + x]))) Lb[y * WS + x] = v; } }
function osmLine(Lb, p, w, v, only, caps = true) { // thick polyline = quads + round joints
  const h = w / 2;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = p[i], y0 = p[i + 1], x1 = p[i + 2], y1 = p[i + 3], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L * h, ny = dx / L * h;
    if (Math.max(x0, x1) < -w || Math.min(x0, x1) > WS + w || Math.max(y0, y1) < -w || Math.min(y0, y1) > WS + w) continue;
    osmFillPoly(Lb, [x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, x0 + nx, y0 + ny], v, only);
    if (caps || i > 0) osmDisc(Lb, x0, y0, h, v, only);
  }
  if (caps && p.length >= 2) osmDisc(Lb, p[p.length - 2], p[p.length - 1], h, v, only);
}
function osmWalk(p, step, fn) { // call fn(x, y, dirx, diry) every `step` px along a polyline
  let carry = step / 2;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = p[i], y0 = p[i + 1], dx = p[i + 2] - x0, dy = p[i + 3] - y0, L = Math.hypot(dx, dy); if (L < 0.01) continue;
    for (let s = carry; s < L; s += step) fn(x0 + dx * s / L, y0 + dy * s / L, dx / L, dy / L);
    carry = (carry - L) % step; if (carry < 0) carry += step;
  }
}
const osmLbl = (x, y) => (x < 0 || y < 0 || x >= WS || y >= WS) ? -1 : OSMW[(y | 0) * WS + (x | 0)];
function osmWaterAt(x, y) { const v = osmLbl(x, y); return v === L_.WATER; }
function osmPathInfo(p) { const cum = [0]; for (let i = 0; i + 3 < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1])); return { p, cum, L: cum[cum.length - 1] }; }
function osmAlong(pi, s) { // position + heading at distance s along a path
  s = Math.max(0, Math.min(pi.L, s)); let k = 1; while (k < pi.cum.length - 1 && pi.cum[k] < s) k++;
  const a = pi.cum[k - 1], b = pi.cum[k], t = b > a ? (s - a) / (b - a) : 0, i = (k - 1) * 2, p = pi.p;
  const dx = p[i + 2] - p[i], dy = p[i + 3] - p[i + 1]; return [p[i] + dx * t, p[i + 1] + dy * t, Math.atan2(dy, dx)];
}
let OSM_ROADS = [], OSM_ROADPTS = [], OSM_SIGNS = [];
let MINE = null; // the player's own house, when we know where they are

function buildWorldOSM(reg, d) {
  R = reg; seed = 1996 + [...(reg.name || 'HOME')].reduce((a, ch) => a + ch.charCodeAt(0), 0) * 7;
  gDirty = true; gData = null;
  K = KITS[R.kit] || {}; waterSet = new Set(); bridges = []; cars = []; train = null; tumbles = [];
  statics = []; houses = []; searchlights = []; OSM_ROADS = []; OSM_ROADPTS = []; OSM_SIGNS = []; MINE = null;
  const Lb = new Uint8Array(WS * WS); OSMW = Lb;
  const snowyLand = R.ground[0][2] > 220 && R.ground[0][0] > 180, deserty = R.ground[0][0] > 180 && R.ground[0][2] < 170;
  // ---- land ----
  const order = ['resid', 'scrub', 'sand', 'farm', 'park', 'wood', 'school', 'paved', 'pitch', 'water', 'pool'];
  const LV = { resid: L_.LAWN, scrub: L_.SCRUB, sand: L_.SAND, farm: L_.FARM, park: L_.PARK, wood: L_.WOOD, school: L_.PAVED, paved: L_.PAVED, pitch: L_.PITCH, water: L_.WATER, pool: L_.POOL };
  if (d.coast && d.coast.length) osmSea(Lb, d.coast);
  for (const cat of order) for (const [c, p] of d.areas) if (c === cat) osmFillPoly(Lb, p, LV[cat]);
  for (const [c, rings] of (d.multi || [])) if (c !== 'water') osmFillRings(Lb, rings, LV[c]);
  for (const [c, rings] of (d.multi || [])) if (c === 'water') osmFillRings(Lb, rings, L_.WATER);
  for (const [w, p] of d.lines) osmLine(Lb, p, w, L_.WATER);
  // ---- roads: sidewalks, then asphalt, then lane marks; bridges last ----
  const walkable = new Set([L_.BASE, L_.LAWN, L_.SCRUB, L_.SAND, L_.PARK, L_.WOOD, L_.FARM, L_.PAVED, L_.YARD]);
  const rank = t => (OSM_DRIVE[t] || 4);
  const roads = d.roads.slice().sort((a, b) => rank(a[0]) - rank(b[0]));
  for (const [t, f, p] of roads) {
    const w = OSM_DRIVE[t];
    if (w && OSM_MAJOR.has(t) && t !== 'motorway' && !(f & 1)) osmLine(Lb, p, w + 10, L_.WALK, walkable);
    if (/^(footway|path|cycleway|steps|pedestrian|bridleway)$/.test(t) && !(f & 1)) osmLine(Lb, p, t === 'pedestrian' ? 10 : 3, L_.FOOT, walkable);
    if (t === 'track') osmLine(Lb, p, 7, L_.TRACK, walkable);
  }
  for (const [t, f, p, nm] of roads) {
    const w = OSM_DRIVE[t]; if (!w || (f & 1)) continue;
    osmLine(Lb, p, w, t === 'motorway' || t === 'trunk' ? L_.MWAY : L_.ROAD);
    if (t !== 'service') { const pi = osmPathInfo(p); OSM_ROADS.push({ t, w, one: !!(f & 2), pi }); osmWalk(p, 24, (x, y) => { if (x > 20 && y > 20 && x < WS - 20 && y < WS - 20) OSM_ROADPTS.push([x, y, nm || '']); }); if (nm) osmWalk(p, 210, (x, y) => { if (x > 60 && y > 60 && x < WS - 60 && y < WS - 60 && OSM_SIGNS.every(q => Math.hypot(q.x - x, q.y - y) > (q.n === nm ? 330 : 90))) OSM_SIGNS.push({ x, y, n: nm }); }); }
  }
  for (const [t, f, p] of roads) { // dashed centre lines on bigger roads
    const w = OSM_DRIVE[t]; if (!w || w < 22 || (f & 1) || (f & 2)) continue;
    let k = 0; osmWalk(p, 4, (x, y) => { if ((k++ % 4) < 2) { const xi = x | 0, yi = y | 0; for (const [ox, oy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (osmLbl(xi + ox, yi + oy) === L_.ROAD || osmLbl(xi + ox, yi + oy) === L_.MWAY) Lb[(yi + oy) * WS + xi + ox] = L_.LANE; } });
  }
  for (const [t, f, p] of roads) { const w = OSM_DRIVE[t]; if (!w || !(f & 1)) continue; osmLine(Lb, p, w + 4, L_.BRIDGE); osmLine(Lb, p, w, L_.ROAD); OSM_ROADS.push({ t, w, one: !!(f & 2), pi: osmPathInfo(p) }); }
  // ---- buildings ----
  const models = [], rooftops = [], me = osmMe(d);
  for (const [bt, lv, p] of d.bldg) {
    const aM = osmArea(p) / (OSM_SC * OSM_SC), [cx, cy] = osmCentroid(p);
    if (cx < -40 || cy < -40 || cx > WS + 40 || cy > WS + 40) continue;
    if (osmHouseish(bt) && aM >= 45 && aM < 400 && bt !== 'yes' || (bt === 'yes' && aM >= 60 && aM < 260)) { models.push({ kind: 'house', p, cx, cy, aM }); continue; }
    if (aM < 30) continue;
    if ((bt === 'apartments' || bt === 'residential') && aM < 1400) { models.push({ kind: 'apt', p, cx, cy, aM, mine: me && osmInPoly(p, me[0], me[1]) }); osmFillPoly(Lb, p, L_.PAVED); continue; }
    if (lv >= 8 && aM < 3000) { models.push({ kind: 'tall', p, cx, cy, aM }); osmFillPoly(Lb, p, L_.PAVED); continue; }
    const roof = /^(commercial|retail|office|supermarket|hotel|kiosk)$/.test(bt) ? L_.ROOF_C : /^(industrial|warehouse|garage|garages|shed|hangar|manufacture|storage_tank)$/.test(bt) ? L_.ROOF_I
      : /^(school|church|public|civic|university|hospital|college|kindergarten|government|train_station|cathedral|chapel|mosque|temple)$/.test(bt) ? L_.ROOF_S : (osmHouseish(bt) && aM < 700) ? L_.ROOF_R : L_.ROOF_C;
    const off = Math.min(9, 2 + (lv || (aM > 1500 ? 3 : 2)) * 1.4);
    osmFillPoly(Lb, p.map((v, i) => i % 2 ? v + off : v + off * 0.4), L_.WALL, new Set([L_.BASE, L_.LAWN, L_.PAVED, L_.SCRUB, L_.SAND, L_.PARK, L_.WALK, L_.FOOT, L_.YARD]));
    osmFillPoly(Lb, p, roof); rooftops.push({ p, cx, cy, aM, roof });
  }
  // ---- paint the label grid ----
  const id = gctx.createImageData(WS, WS), px = id.data;
  const [g0, g1, g2] = R.ground;
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const T = c => c.map(hex);
  const ws = K.wstyle, WCOL = T(ws === 'ice' ? ['#b4c8e2', '#d4e2f2', '#96aecb'] : ws === 'harbour' || ws === 'sea' ? ['#1e4a7e', '#2e62a0', '#163a68'] : ws === 'canal' ? ['#22405e', '#2e5274', '#1a3450'] : ['#2a4a7a', '#3c64a0', '#1e3a66']);
  const PAL = [];
  PAL[L_.BASE] = [g0, g1, g2];
  PAL[L_.LAWN] = snowyLand ? T(['#dfe7f4', '#c9d5ea', '#b8c8a8']) : deserty ? T(['#c8b088', '#b49a74', '#a08a6a']) : T(['#5a8a46', '#4e7a3e', '#6a9a52']);
  PAL[L_.YARD] = PAL[L_.LAWN];
  PAL[L_.PARK] = snowyLand ? T(['#e4ecf8', '#ccd8ec', '#b4c4a4']) : T(['#4e8a40', '#447a38', '#5e9a4a']);
  PAL[L_.WOOD] = snowyLand ? T(['#c8d4e4', '#3e5a44', '#e8eef8']) : T(['#3a6232', '#30562a', '#46703c']);
  PAL[L_.FARM] = snowyLand ? T(['#c8d2e6', '#a8b4cc', '#d8e0f0']) : T(['#7a6a4a', '#5e5038', '#8a7a58']);
  PAL[L_.SCRUB] = [g0.map((v, i) => v - [14, 6, 14][i]), g1.map((v, i) => v - [10, 2, 12][i]), [110, 126, 82]];
  PAL[L_.SAND] = T(['#d8c49a', '#c8b488', '#e6d4aa']);
  PAL[L_.PAVED] = T(['#5e6068', '#585a62', '#686a72']);
  PAL[L_.WATER] = WCOL; PAL[L_.POOL] = T([R.pond[0], R.pond[1], R.pond[1]]);
  const SWC = snowyLand ? ['#c8d0e2', '#aab4cc'] : deserty ? ['#dcd4c4', '#c4bcac'] : ['#a4a6b2', '#8a8c9a'];
  PAL[L_.WALK] = T([SWC[0], SWC[1], SWC[0]]); PAL[L_.FOOT] = T([SWC[0], SWC[1], SWC[0]]);
  PAL[L_.ROAD] = T([R.road, R.road, '#4a4e5c']); PAL[L_.MWAY] = T(['#34363f', '#30323a', '#3a3c46']);
  PAL[L_.LANE] = T([R.lane, R.lane, R.lane]); PAL[L_.DRIVE] = T([R.drive, R.drive, R.drive]);
  PAL[L_.ROOF_R] = T(['#a85a48', '#9a4e3e', '#b4664e']); PAL[L_.ROOF_C] = T(['#8a8e98', '#7e828c', '#969aa4']);
  PAL[L_.ROOF_I] = T(['#9a968a', '#8a867a', '#a6a296']); PAL[L_.ROOF_S] = T(['#b8a888', '#a89878', '#c4b494']);
  PAL[L_.WALL] = T(['#2e2a36', '#2e2a36', '#36323e']); PAL[L_.BRIDGE] = T(['#9a9cac', '#8a8c9c', '#9a9cac']);
  PAL[L_.PITCH] = T(['#4a8a3e', '#44803a', '#4a8a3e']); PAL[L_.TRACK] = T(['#8a7458', '#7a6448', '#9a8468']);
  const roofish = v => v >= L_.ROOF_R && v <= L_.ROOF_S, roady = v => v === L_.ROAD || v === L_.MWAY || v === L_.LANE;
  const s = rnd; // deterministic noise per town
  for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
    const i = y * WS + x, v = Lb[i], pal = PAL[v] || PAL[0], n = s();
    let c = n < 0.08 ? pal[1] : n > 0.97 ? pal[2] : pal[0];
    const up = y > 0 ? Lb[i - WS] : v, dn = y < WS - 1 ? Lb[i + WS] : v, lf = x > 0 ? Lb[i - 1] : v, rt = x < WS - 1 ? Lb[i + 1] : v;
    if (roofish(v)) { if (up !== v || dn !== v || lf !== v || rt !== v) c = [42, 38, 48]; else if (v === L_.ROOF_R && y % 3 === 0) c = pal[1]; else if (v === L_.ROOF_C && (x * 7 + y * 13) % 97 === 0) c = [70, 72, 80]; }
    else if (roady(v) && v !== L_.LANE) { if (up === L_.WALK || dn === L_.WALK || lf === L_.WALK || rt === L_.WALK) c = [90, 92, 104]; }
    else if (v === L_.WALK) { if (x % 8 === 0 || y % 8 === 0) c = pal[1]; }
    else if (v === L_.POOL) { if (up !== v || dn !== v || lf !== v || rt !== v) c = [232, 224, 200]; else if (n < 0.02) c = [200, 240, 255]; }
    else if (v === L_.PITCH) { if (up !== v || dn !== v || lf !== v || rt !== v) c = [230, 232, 236]; }
    else if (v === L_.WATER) { if ((up !== v && up !== L_.BRIDGE) || (dn !== v && dn !== L_.BRIDGE) || (lf !== v && lf !== L_.BRIDGE) || (rt !== v && rt !== L_.BRIDGE)) c = hex(K.shore ? K.shore[0] : '#9a9488'); else if (n < 0.04) c = pal[1].map(q => q + 20); }
    else if (v === L_.FARM) { if (y % 5 < 2) c = pal[1]; }
    else if (v === L_.PAVED) { if ((x + y) % 23 === 0 && n < 0.5) c = [76, 78, 88]; }
    const o = i * 4; px[o] = c[0]; px[o + 1] = c[1]; px[o + 2] = c[2]; px[o + 3] = 255;
  }
  gctx.putImageData(id, 0, 0);
  // ---- things that stand up ----
  const RES = []; // spots reserved for the region's landmark
  const free = (x, y, r = 3) => { for (const [qx, qy, qr] of RES) if (Math.hypot(x - qx, y - qy) < qr) return false; for (const [ox, oy] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) { const v = osmLbl(x + ox, y + oy); if (v < 0 || !(v === L_.BASE || v === L_.LAWN || v === L_.PARK || v === L_.WOOD || v === L_.SCRUB || v === L_.SAND || v === L_.YARD || v === L_.FARM)) return false; } return true; };
  const tree = () => R.trees[rnd() * R.trees.length | 0];
  const grid = new Map(), gk = (x, y) => (x >> 5) + ',' + (y >> 5);
  for (const q of OSM_ROADPTS) { const k = gk(q[0], q[1]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
  const nearRoad = (x, y, maxR = 120) => { let best = null, bd = maxR * maxR; for (let gy = (y >> 5) - 4; gy <= (y >> 5) + 4; gy++) for (let gx = (x >> 5) - 4; gx <= (x >> 5) + 4; gx++) for (const q of grid.get(gx + ',' + gy) || []) { const dd = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (dd < bd) { bd = dd; best = q; } } return best; };
  const put = (kind, x, y, h, r, extra) => { const o = Object.assign({ kind, x, y, h, r }, extra || {}); statics.push(o); return o; };
  const bushK = snowyLand ? 'bush_snow' : deserty ? 'shrub' : 'bush';
  for (const m of models) {
    const nr = nearRoad(m.cx, m.cy), ax = osmAxis(m.p), hd = nr ? ax + Math.round((Math.atan2(nr[1] - m.cy, nr[0] - m.cx) - ax) / H) * H : ax; // square to the real walls, front door toward the street
    if (m.kind === 'house') {
      const big = m.aM > 170, fit = R.houses.filter(n => MODELS[n] && !!MODELS[n].big === big), pool = fit.length ? fit : R.houses; // match the real footprint
      const o = put(pool[rnd() * pool.length | 0], m.cx, m.cy, hd, 18, { house: true, st: nr ? nr[2] : '' }); houses.push(o); if (me && osmInPoly(m.p, me[0], me[1])) MINE = o;
      if (nr) { // a driveway out to the street, a mailbox, a car, some bushes
        const dx = Math.cos(hd), dy = Math.sin(hd), sx = -dy * 9, sy = dx * 9, Ld = Math.hypot(nr[0] - m.cx, nr[1] - m.cy);
        if (Ld < 75) { const dw = []; for (let t = 12; t < Ld - 4; t += 1) dw.push(m.cx + sx + dx * t, m.cy + sy + dy * t); if (dw.length > 3) { gctx.fillStyle = R.drive; for (let k = 0; k < dw.length; k += 2) gctx.fillRect(dw[k] - 3 | 0, dw[k + 1] - 3 | 0, 7, 7); } if (rnd() < 0.45) put(carKind(), m.cx + sx + dx * 26, m.cy + sy + dy * 26, hd + Math.PI, 7, { prop: true }); put('mailbox', m.cx + sx * 1.8 + dx * (Ld - 12), m.cy + sy * 1.8 + dy * (Ld - 12), hd, 2, { prop: true }); }
        for (const b of [-1, 1]) if (rnd() < 0.8) { const bx = m.cx + dx * 17 + (-dy) * b * 8, by = m.cy + dy * 17 + dx * b * 8; if (free(bx, by, 1)) put(bushK, bx, by, rnd() * TAU, 4, { prop: true }); }
        for (let k = 0; k < 2; k++) { const a = hd + Math.PI + rr(-1.2, 1.2), tx = m.cx + Math.cos(a) * rr(26, 40), ty = m.cy + Math.sin(a) * rr(26, 40); if (free(tx, ty, 4)) put(tree(), tx, ty, rnd() * TAU, 7); }
      }
    } else if (m.kind === 'apt') { const o = put(R.tall || 'apartment', m.cx, m.cy, (Math.round(osmAxis(m.p) / H) * H), 22); if (m.mine) { o.house = true; o.st = nr ? nr[2] : ''; houses.push(o); MINE = o; } }
    else put(R.talls ? R.talls[rnd() * R.talls.length | 0] : (R.tall || 'apartment'), m.cx, m.cy, Math.round(osmAxis(m.p) / H) * H, 22);
  }
  osmLandmarks(put, free, RES);
  for (const r of rooftops.filter(r => r.aM > 700).sort(() => rnd() - 0.5).slice(0, 3)) searchlights.push({ x: r.cx, y: r.cy, a: rnd() * TAU, sp: rr(0.4, 0.8) * (rnd() < .5 ? -1 : 1), ph: rnd() * 10 });
  for (const t of d.trees) if (free(t[0], t[1], 2)) put(tree(), t[0], t[1], rnd() * TAU, 7);
  for (const [c, p] of d.areas) { // trees in parks and woods
    if (c !== 'park' && c !== 'wood') continue;
    const a = osmArea(p), n = Math.min(c === 'wood' ? 60 : 24, Math.round(a / (c === 'wood' ? 700 : 2400)));
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    for (let k = 0, tries = 0; k < n && tries < n * 6; tries++) { const x = x0 + rnd() * (x1 - x0), y = y0 + rnd() * (y1 - y0); if (osmInPoly(p, x, y) && free(x, y, 5)) { put(tree(), x, y, rnd() * TAU, 7); k++; } }
  }
  for (let k = 0; k < 140; k++) { const x = rnd() * WS, y = rnd() * WS, v = osmLbl(x, y); if ((v === L_.LAWN || v === L_.BASE || v === L_.SCRUB) && free(x, y, 6) && statics.every(o => !o.house || Math.hypot(o.x - x, o.y - y) > 24)) put(R.extra && rnd() < 0.1 ? R.extra : tree(), x, y, rnd() * TAU, 7); }
  // street furniture along the real roads
  for (const rd of OSM_ROADS) {
    if (!OSM_MAJOR.has(rd.t)) continue;
    let side = 1;
    osmWalk(rd.pi.p, 96, (x, y, dx, dy) => {
      side = -side; const off = rd.w / 2 + 4, lx = x - dy * off * side, ly = y + dx * off * side;
      if (lx < 4 || ly < 4 || lx > WS - 4 || ly > WS - 4) return;
      const v = osmLbl(lx, ly); if (v === L_.WATER || roofish(v) || roady(v)) return;
      put('lamp', lx, ly, Math.atan2(y - ly, x - lx), 3, { prop: true, lamp: true });
      if (rnd() < 0.2) put('hydrant', lx + dx * 8, ly + dy * 8, 0, 2, { prop: true });
    });
    if (rd.t === 'residential' || rd.t === 'unclassified' || rd.t === 'living_street') osmWalk(rd.pi.p, 34, (x, y, dx, dy) => {
      if (rnd() > 0.22) return; const sd = rnd() < 0.5 ? 1 : -1, off = rd.w / 2 - 4, cx2 = x - dy * off * sd, cy2 = y + dx * off * sd;
      if (osmLbl(cx2, cy2) !== L_.ROAD || cx2 < 8 || cy2 < 8 || cx2 > WS - 8 || cy2 > WS - 8) return;
      put(carKind(), cx2, cy2, Math.atan2(dy, dx) + (sd > 0 ? Math.PI : 0), 6, { prop: true, parked: true });
    });
  }
  // a couple of burnt-out wrecks on the streets (it's still a war night)
  for (let k = 0; k < 4 && OSM_ROADPTS.length; k++) { const q = OSM_ROADPTS[rnd() * OSM_ROADPTS.length | 0]; if (Math.hypot(q[0] - WS / 2, q[1] - WS / 2) > 200) { put('wreck', q[0], q[1], rnd() * TAU, 12, { fire: rnd() < 0.5 }); scorch(q[0], q[1], rr(8, 14), true); } }
  // outskirts beyond the map, same as the generated town
  for (let i = 0; i < 420; i++) { const x = rr(-420, WS + 420), y = rr(-420, WS + 420); if (x > -20 && x < WS + 20 && y > -20 && y < WS + 20) continue; statics.push({ kind: tree(), x, y, h: rnd() * TAU, r: 7 }); }
  // traffic on the real roads (right-hand lanes; wraps at the ends)
  const drivable = OSM_ROADS.filter(r => OSM_MAJOR.has(r.t) && r.pi.L > 180);
  const busy = drivable.filter(r => r.w >= 22), pool = busy.length >= 3 ? busy.concat(drivable) : drivable;
  for (let i = 0; i < (K.cars || 4) * 3 && pool.length; i++) { const rd = pool[rnd() * pool.length | 0], dir = rd.one ? 1 : (rnd() < 0.5 ? 1 : -1); cars.push({ path: rd.pi, p: rnd() * rd.pi.L, dir, sp: rr(28, 48) + (rd.w >= 26 ? 20 : 0), kind: carKind(), off: rd.one ? 0 : rd.w / 4 }); }
  // the world-edge patterns
  { const t = document.createElement('canvas'); t.width = t.height = 64; const tg = t.getContext('2d'); const td = tg.createImageData(64, 64);
    for (let i = 0; i < 64 * 64; i++) { const n = rnd(); const c = n < 0.08 ? g1 : n > 0.97 ? g2 : g0; td.data.set([c[0], c[1], c[2], 255], i * 4); }
    tg.putImageData(td, 0, 0); snowPat = ctx.createPattern(t, 'repeat');
    const w = document.createElement('canvas'); w.width = w.height = 64; const wg = w.getContext('2d'); wg.fillStyle = '#2a4a7a'; wg.fillRect(0, 0, 64, 64); seaPat = ctx.createPattern(w, 'repeat'); }
  if (me && !MINE) { let bd = Math.max(75, Math.min(135, (PICK.acc || 0) * OSM_SC)); for (const h of houses) { const q = Math.hypot(h.x - me[0], h.y - me[1]); if (q < bd) { bd = q; MINE = h; } } } // between walls (phones drift): the closest house
  for (const h of houses) { const m = MODELS[h.kind], a = h.h - Math.PI / 2, [lx, ly] = m.chim || [0, 0]; h.cx = h.x + lx * Math.cos(a) - ly * Math.sin(a); h.cy = h.y + lx * Math.sin(a) + ly * Math.cos(a); }
  OSM.on = true;
}
// where the player is standing, in world px (null when unknown, too vague, or off this map). Never leaves the device.
function osmMe(d) {
  if (!R.home || !PICK.ex || !d.at || (PICK.acc || 0) > 150) return null;
  const x = WS / 2 + (PICK.ex[1] - d.at[1]) * 111320 * Math.cos(d.at[0] * Math.PI / 180) * OSM_SC, y = WS / 2 - (PICK.ex[0] - d.at[0]) * 110540 * OSM_SC;
  return x > 30 && y > 30 && x < WS - 30 && y < WS - 30 ? [x, y] : null;
}
// the street under the sleigh
let OSM_ST = { t: -1, n: '' };
function osmStreet() {
  if (S.t - OSM_ST.t > 0.25 || S.t < OSM_ST.t) { let n = '', bd = 110; for (const q of OSM_ROADPTS) { if (!q[2]) continue; const e = Math.hypot(q[0] - P.x, q[1] - P.y); if (e < bd) { bd = e; n = q[2]; } } OSM_ST = { t: S.t, n }; }
  return OSM_ST.n;
}
function osmPlate(g, n, x, y, bg = '#1c6a40', fg = '#ffffff') { // a little street sign
  const w = textW(n) + 6; x = Math.round(x - w / 2); y = Math.round(y); g.fillStyle = '#0b0a14'; g.fillRect(x - 1, y - 1, w + 2, 11); g.fillStyle = fg; g.fillRect(x, y, w, 9); g.fillStyle = bg; g.fillRect(x + 1, y + 1, w - 2, 7); text(n, x + 3, y + 2, fg, 1, null, g);
}
function osmLabelsTop() { // overhead view
  const [px, py] = proj(P.x, P.y), sy0 = py - PA();
  for (const q of OSM_SIGNS) { const [x, y] = proj(q.x, q.y); const hw = textW(q.n) / 2 + 5; if (x < hw || x > VW - hw || y < SAFE.t + 50 || y > VH - 26 || (Math.abs(x - px) < 40 && y > sy0 - 40 && y < py + 16)) continue; osmPlate(ctx, q.n, x, y - 5); }
  if (MINE) { const [x, y] = proj(MINE.cx, MINE.cy); if (onScreen(x, y, 40)) osmPlate(ctx, 'YOUR HOUSE', x, y - 44 + Math.round(Math.sin(S.t * 4)), '#8a1a28', '#ffd24a'); }
}
function osmLabelsCockpit(g) {
  const L = []; for (const q of OSM_SIGNS) { const pr = cproj(q.x, q.y, 20); const hw = textW(q.n) / 2 + 5; if (pr && pr[3] > 70 && pr[3] < 420 && pr[0] > hw && pr[0] < VW - hw) L.push([pr[3], pr, q]); }
  L.sort((a, b) => b[0] - a[0]);
  for (const [, pr, q] of L.slice(-6)) { const ft = cproj(q.x, q.y, 0); g.fillStyle = '#8a8e98'; g.fillRect(Math.round(pr[0]), Math.round(pr[1]), Math.max(1, Math.round(pr[2])), Math.max(1, Math.round(ft[1] - pr[1]))); osmPlate(g, q.n, pr[0], pr[1] - 6); }
  if (MINE) { const pr = cproj(MINE.cx, MINE.cy, 46); if (pr && pr[3] < 1100) osmPlate(g, 'YOUR HOUSE', pr[0], pr[1] - 5, '#8a1a28', '#ffd24a'); }
}
// cars and tanks that follow a path (real roads)
function osmCarStep(c, dt) {
  c.p += c.dir * c.sp * dt; const L = c.path.L;
  if (c.p > L) c.p -= L; if (c.p < 0) c.p += L;
  const [x, y, a] = osmAlong(c.path, c.p), h = c.dir > 0 ? a : a + Math.PI, ox = -Math.sin(h) * c.off, oy = Math.cos(h) * c.off;
  c.x = x + ox; c.y = y + oy; c.h = h;
}
// test hook: feed an Overpass response directly (used by the offline test harness)
window.__osmInject = (j, lat, lon, asLat = lat, asLon = lon) => { const d = osmCompact(j, lat, lon); OSMC[osmKey(asLat, asLon)] = { state: 'ready', data: d, lat: asLat, lon: asLon }; osmSync(); return { roads: d.roads.length, bldg: d.bldg.length, coast: d.coast.length, multi: d.multi.length, usable: osmUsable(d) }; };

// each region keeps its signature landmark, set on a real open spot (a park, a square, a car park) near the middle
function osmLandmarks(put, free, RES) {
  const kit = R.kit; if (R.home) return;
  const openL = v => v === L_.PARK || v === L_.LAWN || v === L_.PAVED || v === L_.BASE || v === L_.SCRUB || v === L_.SAND || v === L_.PITCH || v === L_.WALK || v === L_.FOOT;
  const spot = (r, nearWater = false, avoid = []) => {
    let best = null, bs = -Infinity;
    for (let y = 120; y < WS - 120; y += 24) for (let x = 120; x < WS - 120; x += 24) {
      if (avoid.some(([ax, ay, ar]) => Math.hypot(x - ax, y - ay) < ar + r)) continue;
      let ok = 0, tot = 0; for (let a = 0; a < 16; a++) for (const f of [0.35, 0.7, 1]) { tot++; if (openL(osmLbl(x + Math.cos(a / 16 * TAU) * r * f, y + Math.sin(a / 16 * TAU) * r * f))) ok++; }
      if (!openL(osmLbl(x, y))) continue;
      if (statics.some(o => (o.house || o.r > 15) && Math.hypot(o.x - x, o.y - y) < r)) continue;
      let sc = ok / tot - Math.hypot(x - WS / 2, y - WS / 2) / WS * 0.6;
      if (nearWater) { let w = 0; for (let a = 0; a < 12; a++) if (osmLbl(x + Math.cos(a / 12 * TAU) * (r + 30), y + Math.sin(a / 12 * TAU) * (r + 30)) === L_.WATER) w++; sc += w / 12 * 0.6; }
      if (sc > bs) { bs = sc; best = [x, y]; }
    }
    if (best) { RES.push([best[0], best[1], r]); for (let i = statics.length - 1; i >= 0; i--) { const o = statics[i]; if (!o.house && Math.hypot(o.x - best[0], o.y - best[1]) < r) statics.splice(i, 1); } }
    return best;
  };
  if (kit === 'tokyo') { const s = spot(72); if (s) { const [cx, cy] = s; put('pagoda', cx, cy - 10, 0, 26); put('torii', cx, cy + 58, H, 10); put('torii', cx, cy + 36, H, 10); for (const [dx, dy] of [[-50, -46], [50, -46], [-50, 24], [50, 24], [-28, 62], [28, 62]]) put('cherry', cx + dx, cy + dy, rnd() * TAU, 8); } }
  if (kit === 'sydney') { const s = spot(50, true); if (s) { const [cx, cy] = s; put('opera', cx, cy, -H, 30); for (let i = 0; i < 3; i++) put('palm', cx - 44 + i * 44, cy + 44, rnd() * TAU, 8); } }
  if (kit === 'prague') {
    const s = spot(80); if (s) { const [cx, cy] = s; put('xmas_tree', cx, cy, 0, 16); put('fountain', cx + 40, cy - 40, 0, 10); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; put(i & 1 ? 'stall_a' : 'stall_b', cx + Math.cos(a) * 60, cy + Math.sin(a) * 60, a + Math.PI - H, 9); } }
    const c2 = spot(46, false, RES.slice()); if (c2) put('cathedral', c2[0], c2[1], H, 34);
  }
  if (kit === 'rio') for (let i = 0; i < 3; i++) { const s = spot(36, false, RES.slice()); if (s) { put('favela', s[0], s[1], (rnd() * 4 | 0) * H, 26); put('palm', s[0] + 30, s[1] + 26, 0, 7); } }
  if (kit === 'chicago') { const s = spot(40); if (s) put('xmas_tree', s[0], s[1], 0, 16); }
  if (kit === 'lapland') for (let i = 0; i < 2; i++) { const s = spot(40, false, RES.slice()); if (s) { put('kota', s[0], s[1], rnd() * TAU, 14); for (let k = 0; k < 3; k++) put('deer', s[0] + rr(-30, 30), s[1] + rr(-30, 30), rnd() * TAU, 6); } }
}
