// The cutscene format: what a scene may say, checked before it plays (pure: no DOM, no three.js).
//
// A scene (play/cutscenes.js) is
//   { id, indoor, cast: { name: { investigator | monster | prop | model, at, face, hidden, down, holds, beam, replaces, level, shadows } },
//     steps: [ step... ], end: 'restore' | 'stay' }
// and plays its steps in order, each one finished before the next starts (unless it says `wait: false`).
//
// Where things are (a "spot"): a cell label ('D14'), '@name' (a cast member, at chest height), '$name' (a spot the
// caller gives when it plays the scene: playCutscene(scene, { vars })), '#name' (a place the stage knows: Home Base's
// '#bed'), or [x, y, z] in world units. A spot may carry an offset: { at: 'D14', dx, dy, dz } (in cells).
//
// The steps:
//   { cam: { look, yaw, pitch, dist } , over }  the camera circles `look`: yaw in degrees (0 = from the south,
//                                               the higher row numbers; 90 = from the east), pitch in degrees
//                                               above the horizon, dist in cells
//   { cam: { from, look }, over }               or stands at a spot, looking at another
//       (both: `over` seconds, 0 = a cut; `ease`: 'inOut' (default), 'in', 'out', 'linear')
//   { move: name, path: [spot...], speed, run } walk (or run) along the spots; speed in m/s; `backward`, `stagger`, `gait`
//                                               (a clip to walk with: Stumble_Walk); `leap: metres`: an arc
//                                               that high, `lift: metres`: starting that far up (out of a window)
//   { face: name, to: spot, over }              turn to look at a spot
//   { place: name, at: spot, face: spot }       put them there at once
//   { show: name } / { hide: name }
//   { anim: name, clip }                        a one-shot clip: Attack, Hit, Death, Cast... (waits for it); a looping
//                                               clip (Aim_Pistol, Lie_Rest) starts and holds until the next, at once
//   { die: name, instant }                      Death (a code-built figure tips over); instant: already down
//   { rise: name }                              up again after Death
//   { drag: name, by: [name, name], path, speed }  they drag him by the shoulders along the path, walking backward
//                                               (Drag_Pull; he plays Dragged); `reach`: metres from his origin to theirs
//   { grip: name, R: model | null, L: model | null }  a hand prop (models/manifest.json props, or 'kit:<family>' from
//                                               the hand-prop kit) in their hand, or put away
//   { shatter: name, over, speed }              a model's pieces (the glass burst's shards) fly out along its front and
//                                               fall; the `remnant` stays
//   { live: true | false, speed, without: [id] }  the stage's own people go about their day (Home Base: a time
//                                               lapse at `speed`; `without`: character ids left out)
//   { days: n, over }                           the light grows to day and falls back to night n times
//   { say: key, who }                           a caption: the line `key` from play/cutsceneText.js, said by
//                                               `who` (a display name); waits for a tap, or `for` seconds;
//                                               `text`: the words themselves (a dev review's labels)
//   { fade: 'out' | 'in', over, colour }        to and from black (or `colour`)
//   { flash: colour, over }                     a quick flash (a gunshot)
//   { light: name, at: spot, colour, power, over }  a point light, faded up (power 0 fades it away)
//   { sfx: name }                               a sound from app/sound.js
//   { wait: seconds }
//   { act: name, do, from, to, over }           a prop's own motion, from 0 to 1 (the van: 'door')
//   { knock: spot, from: spot, radius }         set pieces round the spot tumble away from `from`
//   { together: [step...] }                     these at once, finished when the last one is
// A scene indoors (designer, 2026-12-20) says `indoor: k`: the sky's ambient light is turned down to k of itself while
// it plays (the moon is kept out by the roof, a set piece: Home Base's 'factoryShell'), and the stage's own lamps and
// glows go dark (stage.powerDown), so only the scene's lights (headlights, flashlight beams, a lantern) light it.
// A cast member may say `level: y` (world units): stood at that height, not on what's under its spot (the roof).
// A cast member is an investigator (their model), a monster (as the board draws it) or a prop: a detailed set
// piece (render/heroProps.js; the van), which drives (its wheels turn) where a figure would walk; or a model: a
// static prop from Blender (models/manifest.json props: 'glass-burst', 'altar-hero'), facing where it faces (`scale`: drawn that much bigger), its
// `replaces`: the stage's own piece hidden while the scene plays (Home Base: 'altar'). An investigator may carry
// `holds: { R, L }` (hand props from the start) and `beam: true` (a flashlight's light from the left hand, dark until
// a light step turns up 'beam:<name>'; `beam: 'ahead'`: from the hand but aimed along the way they face, a little
// down, so it lights the way as they walk rather than swinging with the arm). A prop may say `shadows: true`: its
// lights cast shadows (indoors, the van's headlights stop at the walls and come in only through the open door).
// The board's own vehicles and street pieces near the scene's cameras are swapped for detailed copies while it
// plays (app/cutsceneSet.js).
// Any step may say `wait: false`: the next starts at once and this one plays on beside it; and `delay: seconds`:
// it starts that long after its turn comes (inside a `together`, a step timed against the others); and
// `if: 'name'` (or '!name'): it plays only when the caller's vars.name is true (false): one scene, two ways in.

export const STEP_KINDS = ['cam', 'move', 'place', 'face', 'show', 'hide', 'anim', 'die', 'rise', 'drag', 'grip', 'shatter', 'live', 'days', 'act', 'say', 'fade', 'flash', 'light', 'sfx', 'wait', 'knock', 'together'];
const NAMED = new Set(['move', 'face', 'place', 'show', 'hide', 'anim', 'die', 'rise', 'drag', 'grip', 'shatter', 'act']);
export const MODELS = ['glass-burst', 'altar-hero'];
export const HAND_PROPS = ['revolver', 'flashlight'];
// A hand prop: one of those, a shape from the hand-prop kit ('kit:bat') or a signature prop ('sig:sword'): render/handProps.js.
const handProp = (id) => HAND_PROPS.includes(id) || /^(kit|sig):\w+$/.test(id);
export const PROPS = ['van', 'shutter', 'cot', 'lantern', 'factoryShell'];
const EASES = new Set(['inOut', 'in', 'out', 'linear']);
const LABEL = /^[A-Z]+\d+$/;

// (In this order: a place step may also say where to face.)
// Whether a step plays, given the caller's vars (its `if`).
export function stepOn(step, vars = {}) {
  if (typeof step?.if !== 'string') return true;
  const not = step.if.startsWith('!');
  return !!vars?.[not ? step.if.slice(1) : step.if] !== not;
}

export function stepKind(step) {
  return STEP_KINDS.find((k) => step && Object.hasOwn(step, k)) ?? null;
}

// A spot's problem, or null.
function spotProblem(spot, cast, vars) {
  if (spot && typeof spot === 'object' && !Array.isArray(spot)) return spotProblem(spot.at, cast, vars);
  if (Array.isArray(spot)) return spot.length === 3 && spot.every(Number.isFinite) ? null : 'a point needs [x, y, z]';
  if (typeof spot !== 'string') return 'no spot given';
  if (spot.startsWith('@')) return cast[spot.slice(1)] ? null : `nobody called ${spot.slice(1)} in the cast`;
  if (spot.startsWith('$')) return !vars || vars[spot.slice(1)] !== undefined ? null : `no ${spot} given`;
  if (spot.startsWith('#')) return /^#\w+$/.test(spot) ? null : `"${spot}" isn't a place name`;
  return LABEL.test(spot) ? null : `"${spot}" isn't a cell label`;
}

// Everything wrong with a scene, as readable lines ([] when it can play). `cellOk(label)` (optional) says
// whether a cell label is on the map.
// `vars` (optional): the '$name' spots it will be given.
export function sceneProblems(scene, { cellOk = null, vars = null } = {}) {
  const out = [];
  if (!scene || typeof scene !== 'object') return ['no scene'];
  const cast = scene.cast ?? {};
  const spot = (where, s) => {
    const p = spotProblem(s, cast, vars);
    if (p) out.push(`${where}: ${p}`);
    else if (cellOk) {
      let label = typeof s === 'string' ? s : typeof s?.at === 'string' ? s.at : null;
      if (label?.startsWith('$')) label = vars ? (typeof vars[label.slice(1)] === 'string' ? vars[label.slice(1)] : vars[label.slice(1)]?.at ?? null) : null;
      if (typeof label !== 'string') label = null;
      if (label && !label.startsWith('@') && !label.startsWith('#') && !cellOk(label)) out.push(`${where}: ${label} isn't on this map`);
    }
  };
  for (const [name, c] of Object.entries(cast)) {
    if (!c?.investigator && !c?.monster && !c?.prop && !c?.model) out.push(`cast ${name}: needs an investigator, a monster, a prop or a model`);
    if (c?.prop && !PROPS.includes(c.prop)) out.push(`cast ${name}: no prop called ${c.prop}`);
    if (c?.model && !MODELS.includes(c.model)) out.push(`cast ${name}: no model called ${c.model}`);
    for (const id of Object.values(c?.holds ?? {})) if (!handProp(id)) out.push(`cast ${name}: no hand prop called ${id}`);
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
      if (st.if !== undefined && !/^!?\w+$/.test(st.if)) out.push(`${where}: if must name a var ('ambush' or '!ambush')`);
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
      if (kind === 'act' && typeof st.do !== 'string') out.push(`${where}: act needs what to do`);
      if (kind === 'knock') { spot(where, st.knock); if (st.from !== undefined) spot(`${where} (from)`, st.from); }
      if (kind === 'say' && typeof st.say !== 'string') out.push(`${where}: say needs a line key`);
      if (kind === 'fade' && !['in', 'out'].includes(st.fade)) out.push(`${where}: fade is 'in' or 'out'`);
      if (kind === 'wait' && !(st.wait >= 0)) out.push(`${where}: wait needs seconds`);
      if (kind === 'drag') {
        if (!Array.isArray(st.path) || !st.path.length) out.push(`${where}: a drag needs a path`);
        else st.path.forEach((s, j) => spot(`${where} (path ${j + 1})`, s));
        for (const n of st.by ?? []) if (!cast[n]) out.push(`${where}: nobody called ${n} in the cast`);
      }
      if (kind === 'grip') {
        if (!['R', 'L'].some((h) => Object.hasOwn(st, h))) out.push(`${where}: grip needs R or L`);
        for (const h of ['R', 'L']) if (st[h] && !handProp(st[h])) out.push(`${where}: no hand prop called ${st[h]}`);
      }
      if (kind === 'shatter' && cast[st.shatter] && !cast[st.shatter].model) out.push(`${where}: only a model shatters`);
      if (kind === 'days' && !(st.days > 0)) out.push(`${where}: days needs how many`);
      if (kind === 'live' && typeof st.live !== 'boolean') out.push(`${where}: live is true or false`);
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
