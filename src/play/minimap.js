// The map (designer, 2026-12-13): a small icon in the top right corner; tapped, a see-through map of the whole board
// opens across the top of the screen, and stays open until the icon is tapped again (remembered between games).
//
// North up, sized to the screen's width. It shows:
//   - the ground the investigators can walk on (streets, paths and floors lighter, water blue), walls, windows and
//     doors (a gap; still locked: amber; blocked or nailed by the game: red). Walkable cells no way leads to
//     (stranded: walled in, cut off by water) are left dark, like everything that can't be walked;
//   - the spaces no one has seen yet, darker (game/sight.js seenCells: the same sight that finds the markers);
//   - every marker the team has seen, as a dot in its marker colour (hollow once collected or used);
//   - Hazards (red diamonds) and traps (amber diamonds), and the townsfolk (small pale dots);
//   - the investigators as arrows in their colour (the one who is up outlined), the monsters as red dots, and the
//     camera's view as a faint wedge;
//   - the Global event in play, by name: tapped, its card opens.
// Tapping an investigator or a monster sends the camera there (the travelling camera, for now only between the
// figures: play.js focusOn / visitMonster).
import { grid, ui } from '../app/config.js';
import { camera, wake } from '../render/scene.js';
import { markerExtras, markerHidden, markerUsed } from '../render/board.js';
import { MARKER_STYLE } from '../render/markers.js';
import { EVENT_BY_ID } from '../game/cards/events.js';
import { doorOverride } from '../game/eventPlay.js';
import { unlockedFn } from '../game/rules.js';
import { sightOn } from '../game/sight.js';
import { parseEdgeKey } from '../core/state.js';
import { $ } from '../app/dom.js';

const KEY = 'minty-pickle.map';
let play = null;
let open = false;
let canvas, ctx, panel, btn, chip, pop;
let cs = 10, dpr = 1;        // cell size (CSS px), device pixel ratio
let lastDraw = 0, raf = 0;
let figs = { players: [], monsters: [], npcs: [] };
let ping = null;              // { x, y, t }: the figure just tapped
let reach = null, reachKey = '';

export function initMap(p) {
  play = p;
  btn = document.createElement('button');
  btn.id = 'mapBtn'; btn.className = 'map-btn'; btn.type = 'button'; btn.hidden = true;
  btn.setAttribute('aria-label', 'Map');
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="currentColor" stroke-width="1.4"/></svg>';
  panel = document.createElement('div');
  panel.id = 'mapPanel'; panel.className = 'map-panel'; panel.hidden = true;
  canvas = document.createElement('canvas');
  canvas.className = 'map-canvas';
  chip = document.createElement('button');
  chip.type = 'button'; chip.className = 'map-global'; chip.hidden = true;
  pop = document.createElement('div');
  pop.className = 'map-global-pop'; pop.hidden = true;
  panel.append(canvas, chip, pop);
  document.body.append(panel, btn);
  ctx = canvas.getContext('2d');
  btn.addEventListener('click', () => setOpen(!open));
  chip.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; });
  pop.addEventListener('click', () => { pop.hidden = true; });
  canvas.addEventListener('click', onTap);
  grid.onChange(() => { reach = null; });
  window.addEventListener('resize', () => { if (open) layout(); });
  try { open = localStorage.getItem(KEY) === '1'; } catch { open = false; }
  syncMap();
}

const wanted = () => !!play && ui.tool === 'play' && ui.mode === 'game' && !!play.session?.state && play.state.phase !== 'nostart';

// Show or hide the icon (and the map) as the game comes and goes: from renderClock, every update.
export function syncMap() {
  if (!btn) return;
  const on = wanted();
  btn.hidden = !on;
  const show = on && open;
  if (panel.hidden === show) { panel.hidden = !show; document.body.classList.toggle('map-open', show); if (show) layout(); else centreView(0); }
  btn.classList.toggle('on', show);
  if (show) renderGlobal();
  if (show && !raf) raf = requestAnimationFrame(frame);
}

function setOpen(on) {
  open = on;
  try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ }
  if (!on) pop.hidden = true;
  syncMap();
}

// Sized to the screen's width, the board's shape, at most ~46% of the screen's height.
function layout() {
  const maxW = Math.min(window.innerWidth - 12, 560), maxH = window.innerHeight * 0.46;
  cs = Math.max(4, Math.min(maxW / grid.cols, maxH / grid.rows));
  const w = Math.round(cs * grid.cols), h = Math.round(cs * grid.rows);
  dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
  document.body.style.setProperty('--map-h', `${panel.getBoundingClientRect().height || h + 12}px`);
  requestAnimationFrame(() => {
    const mh = panel.getBoundingClientRect().height;
    document.body.style.setProperty('--map-h', `${mh}px`);
    centreView(mh);
  });
  lastDraw = 0;
}
// With the map open, the middle of the 3D view moves down to the middle of what the map leaves uncovered (so the
// investigator the camera looks at isn't tucked under the map's edge).
function centreView(mapH) {
  const W = window.innerWidth, H = window.innerHeight;
  if (mapH > 0) camera.setViewOffset(W, H, 0, -mapH / 2, W, H);
  else camera.clearViewOffset();
  wake();
}

function frame(now) {
  raf = 0;
  if (panel.hidden) return;
  if (!wanted()) { syncMap(); return; }   // (back to the title or the editor: the map goes, the view re-centres)
  if (now - lastDraw > 90) { lastDraw = now; draw(); }
  raf = requestAnimationFrame(frame);
}

function renderGlobal() {
  const g = play.session.state?.global;
  const card = g ? EVENT_BY_ID[g.id] : null;
  chip.hidden = !card;
  if (!card) { pop.hidden = true; return; }
  const label = `🌐 ${card.name}`;
  if (chip.textContent !== label) { chip.textContent = label; pop.innerHTML = `<b>Global: ${esc(card.name)}</b><p>${esc(card.text ?? '')}</p>`; }
}
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// --- what can be walked to ---------------------------------------------------------------------------------------
// Every walkable cell some way leads to, by any means: from the van (and wherever an investigator stands), through
// any door (locked, one-way or boarded: a key, an event or a monster may open it) and the Hidden Passages and Mirrors
// found. Cells shut off from all of it (walled in, an island) are stranded: the map leaves them dark.
function reachable(st) {
  const links = [...(st.travel?.passages ?? []), ...(st.travel?.mirrors ?? [])];
  const key = `${grid.cols}x${grid.rows}|${links.map((l) => `${l.a}-${l.b}`).join(',')}`;
  if (reach && key === reachKey) return reach;
  const n = grid.cells.length;
  const seen = new Uint8Array(n);
  const queue = [];
  const push = (i) => { if (i >= 0 && i < n && !seen[i] && grid.cells[i].walkable) { seen[i] = 1; queue.push(i); } };
  grid.cells.forEach((c, i) => { if (c.sub === 'start') push(grid.startFront(i)); });
  for (const pl of st.players ?? []) push(pl.pos);
  const anyDoor = () => true;
  const open = (k, t) => (t === 'boardedDoor' ? 'door' : t);
  const jumps = new Map();
  for (const l of links) { (jumps.get(l.a) ?? jumps.set(l.a, []).get(l.a)).push(l.b); (jumps.get(l.b) ?? jumps.set(l.b, []).get(l.b)).push(l.a); }
  while (queue.length) {
    const i = queue.shift();
    const { x, y } = grid.coords(i);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) if (grid.canStep(x, y, dx, dy, anyDoor, open)) push(grid.index(x + dx, y + dy));
    for (const j of jumps.get(i) ?? []) push(j);
  }
  reach = seen; reachKey = key;
  return seen;
}

// --- drawing ------------------------------------------------------------------------------------------------------
const GROUND = {
  street: 'rgba(214,219,228,0.62)', start: 'rgba(214,219,228,0.62)', path: 'rgba(196,186,150,0.6)', cemeteryPath: 'rgba(196,186,150,0.6)',
};
function groundOf(c) {
  if (c.bridge) return 'rgba(176,150,112,0.7)';
  if (c.area === 'indoor') return 'rgba(206,176,128,0.6)';
  return GROUND[c.sub] ?? 'rgba(128,148,134,0.5)';
}
const UNSEEN = 'rgba(5,7,14,0.62)';   // laid over a space no one has seen
const toMap = (wx, wz) => [(wx + grid.cols / 2) * cs, (wz + grid.rows / 2) * cs];
const cellXY = (i, ox = 0, oy = 0) => { const { x, y } = grid.coords(i); return [(x + 0.5 + ox) * cs, (y + 0.5 + oy) * cs]; };

function draw() {
  const st = play.session.state;
  if (!st) return;
  renderGlobal();
  const w = grid.cols * cs, h = grid.rows * cs;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const ok = reachable(st);
  // (Hidden markers switched off, or a game saved before spaces were remembered: nothing is darkened.)
  const seen = sightOn(st) && st.seenCells ? new Set(st.seenCells) : null;
  const waiting = play.state.unseenYet;
  // Ground.
  grid.cells.forEach((c, i) => {
    const { x, y } = grid.coords(i);
    let fill = null;
    if (c.walkable && ok[i]) fill = groundOf(c);
    else if (c.area === 'water' && !c.bridge) fill = 'rgba(46,96,140,0.42)';
    else if (c.sub === 'start') fill = 'rgba(214,219,228,0.35)';
    if (!fill) return;
    ctx.fillStyle = fill;
    const x0 = Math.round(x * cs), y0 = Math.round(y * cs);   // (whole pixels: no seams between cells)
    const cw = Math.round((x + 1) * cs) - x0, ch = Math.round((y + 1) * cs) - y0;
    ctx.fillRect(x0, y0, cw, ch);
    if (seen && (!seen.has(i) || waiting.has(i))) { ctx.fillStyle = UNSEEN; ctx.fillRect(x0, y0, cw, ch); }
  });
  // The van.
  grid.cells.forEach((c, i) => {
    if (c.sub !== 'start') return;
    const [px, py] = cellXY(i);
    ctx.fillStyle = 'rgba(240,240,236,0.9)';
    ctx.fillRect(px - cs * 0.28, py - cs * 0.18, cs * 0.56, cs * 0.36);
  });
  // Walls, windows and doors, as the game has them now.
  const override = doorOverride(st);
  const unlocked = unlockedFn(st, play.board);
  ctx.lineCap = 'round';
  for (const [k, drawn] of grid.allEdges()) {
    const t = override ? override(k, drawn) : drawn;
    let col = null, lw = 1.5;
    if (t === 'wall') { col = drawn !== 'wall' ? '#ff5a46' : 'rgba(244,238,226,0.9)'; lw = drawn !== 'wall' ? 2.2 : 1.5; }
    else if (t === 'window') { col = 'rgba(150,196,236,0.85)'; lw = 1; }
    else if (t === 'boardedDoor' || t === 'boardedWindow') { col = 'rgba(160,120,80,0.95)'; lw = 1.6; }
    else if (t === 'lockedDoor' || t?.startsWith('oneWayDoor')) { if (!unlocked?.(k)) { col = '#e6c25a'; lw = 2; } }
    if (!col) continue;   // (a door: the gap in the wall)
    const { o, x, y } = parseEdgeKey(k);
    ctx.strokeStyle = col; ctx.lineWidth = lw;
    ctx.beginPath();
    if (o === 'v') { ctx.moveTo(x * cs, y * cs); ctx.lineTo(x * cs, (y + 1) * cs); }
    else { ctx.moveTo(x * cs, y * cs); ctx.lineTo((x + 1) * cs, y * cs); }
    ctx.stroke();
  }
  // The camera's view.
  const dir = camera.getWorldDirection(camera.position.clone());
  if (Math.hypot(dir.x, dir.z) > 0.05) {
    const [cx, cy] = toMap(camera.position.x, camera.position.z);
    const a = Math.atan2(dir.z, dir.x);
    const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    const len = cs * 5;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, len);
    g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, len, a - half, a + half); ctx.closePath(); ctx.fill();
  }
  // Markers the team has seen (hollow once used).
  const r = Math.max(2.2, cs * 0.2);
  const dot = (i, type) => {
    const sty = MARKER_STYLE[type];
    if (!sty) return;
    const [px, py] = cellXY(i);
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2);
    if (markerUsed(i)) { ctx.strokeStyle = sty.ring; ctx.lineWidth = 1.2; ctx.stroke(); }
    else { ctx.fillStyle = sty.ring; ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 0.8; ctx.stroke(); }
  };
  grid.cells.forEach((c, i) => { if (c.marker && !markerHidden(i)) dot(i, c.marker); });
  for (const { i, type } of markerExtras()) dot(i, type);
  // Hazards and traps (in the corner of their cell, as on the board).
  const d = Math.max(2.6, cs * 0.2);
  for (const hz of st.hazards ?? []) {
    if (hz.used || (hz.until !== undefined && st.round >= hz.until) || hz.cell < 0 || hz.cell >= grid.cells.length) continue;
    const [px, py] = cellXY(hz.cell, 0.25, 0.25);
    ctx.fillStyle = hz.by === 'player' ? '#e6b060' : '#ff4a32';
    ctx.beginPath(); ctx.moveTo(px, py - d); ctx.lineTo(px + d, py); ctx.lineTo(px, py + d); ctx.lineTo(px - d, py); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 0.8; ctx.stroke();
  }
  // The figures.
  figs = play.mapFigures();
  for (const v of figs.npcs) {
    const [px, py] = cellXY(v.cell, -0.25, 0.25);
    ctx.fillStyle = v.alive ? 'rgba(236,232,220,0.95)' : 'rgba(140,140,140,0.8)';
    ctx.beginPath(); ctx.arc(px, py, Math.max(1.6, cs * 0.11), 0, Math.PI * 2); ctx.fill();
  }
  const t = performance.now() / 1000;
  for (const m of figs.monsters) {
    const [px, py] = toMap(m.x, m.z);
    const rr = Math.max(5, cs * 0.42);
    ctx.fillStyle = `rgba(255,60,50,${0.25 + 0.15 * Math.sin(t * 4)})`;
    ctx.beginPath(); ctx.arc(px, py, rr * 1.8, 0, Math.PI * 2); ctx.fill();
    // (Larger than a marker, outlined white, with a dark eye: not to be taken for an Objective marker's red dot.)
    ctx.fillStyle = '#c8140c'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(px, py, rr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#16020a';
    ctx.beginPath(); ctx.ellipse(px, py, rr * 0.42, rr * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  }
  const s = Math.max(4.5, cs * 0.38);
  for (const p of [...figs.players].sort((a, b) => a.cur - b.cur)) {
    const [px, py] = toMap(p.x, p.z);
    const fx = Math.sin(p.face), fy = Math.cos(p.face);   // yaw 0 faces +z: down the map
    ctx.beginPath();
    ctx.moveTo(px + fx * s, py + fy * s);
    ctx.lineTo(px - fx * s * 0.7 + fy * s * 0.65, py - fy * s * 0.7 - fx * s * 0.65);
    ctx.lineTo(px - fx * s * 0.35, py - fy * s * 0.35);
    ctx.lineTo(px - fx * s * 0.7 - fy * s * 0.65, py - fy * s * 0.7 + fx * s * 0.65);
    ctx.closePath();
    ctx.fillStyle = p.colour; ctx.fill();
    ctx.strokeStyle = p.cur ? '#ffffff' : 'rgba(0,0,0,0.75)'; ctx.lineWidth = p.cur ? 1.6 : 1; ctx.stroke();
  }
  // The figure just tapped.
  if (ping) {
    const k = (performance.now() - ping.t) / 700;
    if (k >= 1) ping = null;
    else { ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(ping.x, ping.y, 4 + k * cs * 0.9, 0, Math.PI * 2); ctx.stroke(); }
  }
}

// --- the travelling camera ---------------------------------------------------------------------------------------
function onTap(e) {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left, y = e.clientY - rect.top;
  let best = null, bd = Math.max(18, cs * 0.9);
  const near = (px, py, hit) => { const dd = Math.hypot(px - x, py - y); if (dd < bd) { bd = dd; best = hit; } };
  for (const p of figs.players) { const [px, py] = toMap(p.x, p.z); near(px, py, { seat: p.seat, px, py }); }
  for (const m of figs.monsters) { const [px, py] = toMap(m.x, m.z); near(px, py, { monster: m.id, px, py }); }
  if (!best) return;
  ping = { x: best.px, y: best.py, t: performance.now() };
  if (best.monster !== undefined) play.visitMonster(best.monster);
  else window.dispatchEvent(new CustomEvent('focus-player', { detail: { seat: best.seat }, cancelable: true }));
  wake(4000);
}
