// The cutscene format: what a scene may say, checked before it plays (pure: no DOM, no three.js).
//
// A scene (play/cutscenes.js) is
//   { id, cast: { name: { investigator | monster, at, face, hidden, down } }, steps: [ step... ], end: 'restore' | 'stay' }
// and plays its steps in order, each one finished before the next starts (unless it says `wait: false`).
//
// Where things are (a "spot"): a cell label ('D14'), '@name' (a cast member, at chest height), or [x, y, z]
// in world units. A spot may carry an offset: { at: 'D14', dx, dy, dz } (in cells).
//
// The steps:
//   { cam: { look, yaw, pitch, dist } , over }  the camera circles `look`: yaw in degrees (0 = from the south,
//                                               the higher row numbers; 90 = from the east), pitch in degrees
//                                               above the horizon, dist in cells
//   { cam: { from, look }, over }               or stands at a spot, looking at another
//       (both: `over` seconds, 0 = a cut; `ease`: 'inOut' (default), 'in', 'out', 'linear')
//   { move: name, path: [spot...], speed, run } walk (or run) along the spots; speed in m/s
//   { face: name, to: spot, over }              turn to look at a spot
//   { place: name, at: spot, face: spot }       put them there at once
//   { show: name } / { hide: name }
//   { anim: name, clip }                        a one-shot clip: Attack, Hit, Death, Cast... (waits for it)
//   { die: name }                               Death (a code-built figure tips over)
//   { say: key, who }                           a caption: the line `key` from play/cutsceneText.js, said by
//                                               `who` (a display name); waits for a tap, or `for` seconds
//   { fade: 'out' | 'in', over, colour }        to and from black (or `colour`)
//   { flash: colour, over }                     a quick flash (a gunshot)
//   { light: name, at: spot, colour, power, over }  a point light, faded up (power 0 fades it away)
//   { sfx: name }                               a sound from app/sound.js
//   { wait: seconds }
//   { together: [step...] }                     these at once, finished when the last one is
// Any step may say `wait: false`: the next starts at once and this one plays on beside it.

export const STEP_KINDS = ['cam', 'move', 'face', 'place', 'show', 'hide', 'anim', 'die', 'say', 'fade', 'flash', 'light', 'sfx', 'wait', 'together'];
const NAMED = new Set(['move', 'face', 'place', 'show', 'hide', 'anim', 'die']);
const EASES = new Set(['inOut', 'in', 'out', 'linear']);
const LABEL = /^[A-Z]+\d+$/;

export function stepKind(step) {
  return STEP_KINDS.find((k) => step && Object.hasOwn(step, k)) ?? null;
}

// A spot's problem, or null.
function spotProblem(spot, cast) {
  if (spot && typeof spot === 'object' && !Array.isArray(spot)) return spotProblem(spot.at, cast);
  if (Array.isArray(spot)) return spot.length === 3 && spot.every(Number.isFinite) ? null : 'a point needs [x, y, z]';
  if (typeof spot !== 'string') return 'no spot given';
  if (spot.startsWith('@')) return cast[spot.slice(1)] ? null : `nobody called ${spot.slice(1)} in the cast`;
  return LABEL.test(spot) ? null : `"${spot}" isn't a cell label`;
}

// Everything wrong with a scene, as readable lines ([] when it can play). `cellOk(label)` (optional) says
// whether a cell label is on the map.
export function sceneProblems(scene, { cellOk = null } = {}) {
  const out = [];
  if (!scene || typeof scene !== 'object') return ['no scene'];
  const cast = scene.cast ?? {};
  const spot = (where, s) => {
    const p = spotProblem(s, cast);
    if (p) out.push(`${where}: ${p}`);
    else if (cellOk) {
      const label = typeof s === 'string' ? s : typeof s?.at === 'string' ? s.at : null;
      if (label && !label.startsWith('@') && !cellOk(label)) out.push(`${where}: ${label} isn't on this map`);
    }
  };
  for (const [name, c] of Object.entries(cast)) {
    if (!c?.investigator && !c?.monster) out.push(`cast ${name}: needs an investigator or a monster`);
    spot(`cast ${name}`, c?.at);
    if (c?.face) spot(`cast ${name} (face)`, c.face);
  }
  const walk = (steps, path) => {
    if (!Array.isArray(steps)) { out.push(`${path}: steps must be a list`); return; }
    steps.forEach((st, n) => {
      const where = `${path}${n + 1}`;
      const kind = stepKind(st);
      if (!kind) { out.push(`${where}: unknown step ${JSON.stringify(st)}`); return; }
      if (NAMED.has(kind) && !cast[st[kind]]) out.push(`${where}: nobody called ${st[kind]} in the cast`);
      if (st.ease && !EASES.has(st.ease)) out.push(`${where}: ease must be ${[...EASES].join(', ')}`);
      if (kind === 'cam') {
        const c = st.cam ?? {};
        spot(`${where} (look)`, c.look);
        if (c.from !== undefined) spot(`${where} (from)`, c.from);
        else if (![c.yaw, c.pitch, c.dist].every(Number.isFinite)) out.push(`${where}: a camera needs from, or yaw, pitch and dist`);
      }
      if (kind === 'move') {
        if (!Array.isArray(st.path) || !st.path.length) out.push(`${where}: a move needs a path`);
        else st.path.forEach((s, j) => spot(`${where} (path ${j + 1})`, s));
      }
      if (kind === 'face') spot(`${where}`, st.to);
      if (kind === 'place') { spot(`${where}`, st.at); if (st.face) spot(`${where} (face)`, st.face); }
      if (kind === 'light') { if (typeof st.light !== 'string') out.push(`${where}: a light needs a name`); if (st.at !== undefined) spot(where, st.at); }
      if (kind === 'anim' && typeof st.clip !== 'string') out.push(`${where}: anim needs a clip`);
      if (kind === 'say' && typeof st.say !== 'string') out.push(`${where}: say needs a line key`);
      if (kind === 'fade' && !['in', 'out'].includes(st.fade)) out.push(`${where}: fade is 'in' or 'out'`);
      if (kind === 'wait' && !(st.wait >= 0)) out.push(`${where}: wait needs seconds`);
      if (kind === 'together') walk(st.together, `${where}.`);
    });
  };
  walk(scene.steps, 'step ');
  return out;
}

// How long a caption stays when nobody taps: a reading pace, between 2.5 and 9 seconds.
export function readingTime(text) {
  const words = String(text ?? '').trim().split(/\s+/).filter(Boolean).length;
  return Math.min(9, Math.max(2.5, 1.2 + words * 0.32));
}

// The eases, 0..1 -> 0..1.
export function ease(name, k) {
  k = Math.min(1, Math.max(0, k));
  if (name === 'linear') return k;
  if (name === 'in') return k * k * k;
  if (name === 'out') return 1 - (1 - k) ** 3;
  return k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
}

// A polyline's points ([{x, y, z}...]) as a walk: its total length and where you are `d` along it
// ({ x, y, z, dx, dz }: the point, and the direction of the leg you are on).
export function polyline(points) {
  const legs = [];
  let total = 0;
  for (let k = 1; k < points.length; k++) {
    const a = points[k - 1], b = points[k];
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    legs.push({ a, b, len, from: total });
    total += len;
  }
  const at = (d) => {
    if (!legs.length) { const p = points[0]; return { x: p.x, y: p.y, z: p.z, dx: 0, dz: 1 }; }
    d = Math.min(total, Math.max(0, d));
    const leg = legs.find((l) => d <= l.from + l.len) ?? legs[legs.length - 1];
    const t = leg.len ? (d - leg.from) / leg.len : 1;
    const { a, b } = leg;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
  };
  return { total, at };
}

// An orbit camera's position: around `look` ({x, y, z}), yaw/pitch in degrees, dist in world units.
export function orbit(look, yaw, pitch, dist) {
  const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
  return { x: look.x + Math.sin(y) * Math.cos(p) * dist, y: look.y + Math.sin(p) * dist, z: look.z + Math.cos(y) * Math.cos(p) * dist };
}
