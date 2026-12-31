// Animated figures from Blender: investigators and monsters made to docs/CHARACTER_RIGS.md.
//
// public/models/manifest.json lists the models that exist (nothing is requested otherwise):
//   {
//     "investigators": { "mikey": { "name": "Mikey", "file": "investigators/grunge.glb" } },
//     "seats": ["mikey", null, null, null],
//     "monsters": { "werewolf": "monsters/werewolf.glb" },
//     "props": { "coffin": "props/coffin.glb" }
//   }
// `investigators`: each character by id, with its name and file (or just the file). `seats`: who
// each player is (P1, P2...); a seat with null, or past the end of the list, keeps the code-built
// figure. Only characters given a seat are loaded. `props`: static models (the Strigoi's coffin), fetched
// when first wanted (want('prop:coffin')); prop(id) dresses a copy. With `lazyMonsters`, monsters too are
// fetched only when wanted (want(id)): a game needs one monster, not the whole roster. (The older one-model form,
// "investigator": "file.glb", still works: every seat gets it.)
// Each .glb holds `rig` (with `stride`, `stride_run` and `events` as extras), a skinned `body`, an
// optional `shadow` stand-in, and one animation per clip. Meshes are Meshopt-compressed. `body` is
// coloured by its vertex colours, or by one small colour texture (times the vertex colours, if any).
//
// createCharacters() loads them once; make(key) returns a Character (or null, and the game keeps its
// code-built figure). A Character is placed and turned by the game like any figure; it picks its own
// clips: Idle / Walk / Run from how fast it moves (Walk at the speed its stride says, so feet don't
// slide), and one-shots (attacks, Hit, Death) when asked, cross-fading 0.15 s.
import * as THREE from 'three';
import { fitHands, gripOf, handsOf, poseHands } from './hands.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { m, METERS_PER_CELL } from '../core/scale.js';

export const FADE = 0.15;                 // seconds of cross-fade between clips
export const RUN_FROM = 2.5;              // m/s: faster than this uses Run (when there is one)
// Clips that loop. The cutscene clips (docs/BLENDER_ASSETS.md P1-B) that loop are held poses or gaits: played, they
// run until something else is played (or, for a gait, while the figure moves: update's `gait`).
export const LOOPS = new Set(['Idle', 'Walk', 'Run', 'Aim_Pistol', 'Drag_Pull', 'Dragged', 'Lie_Rest', 'Stumble_Walk',
  'Idle_Reckless', 'Idle_Rushed', 'Idle_Meticulous', 'Idle_Protective', 'Idle_Curious', 'Idle_Mighty', 'Idle_Shepherd', 'Hold_Hourglass',
  'Hold_Board', 'Hold_Tape', 'Hold_Cards', 'Hold_Portrait', 'Hold_Chalk', 'Hold_Mirror', 'Hold_Hide', 'Hold_Cypher', 'Hold_Boards', 'Hold_Passage',
  'Sit_Talk', 'Carry_Walk', 'Carried', 'Hold_Deputy', 'Deputy_Hurt',
  'Hold_Someone', 'Hold_Low', 'Hold_Roof', 'Hold_Shelf', 'Injured_Loop', 'Huddled_Loop', 'Insane_Loop', 'Trapped_Loop', 'Nurse_Loop', 'Drunk_Loop',
  'Priest_Loop', 'Prophet_Loop', 'He_Loop', 'She_Loop', 'Mechanic_Loop', 'Shop_Loop', 'Doctor_Loop', 'Possessed_Loop', 'Sleep_Loop', 'Sleep_Walk', 'Inmate_Loop']);
// One-shots that hold their last frame rather than going back to Idle (until the figure moves or plays another).
const HOLDS = new Set(['Death', 'Kneel_Check', 'Flashlight_Raise', 'Startle_Turn']);
// Clips a figure that is down (after Death) can still play: being dragged, lying in a bed.
const WHILE_DOWN = new Set(['Dragged', 'Lie_Rest', 'Death']);
// The rig's stride for each gait (metres a cycle covers; `stride_*` on the rig).
const STRIDE_OF = { Walk: 'stride', Run: 'strideRun', Drag_Pull: 'strideDrag', Stumble_Walk: 'strideStumble' };
const INVESTIGATOR_CLIPS = {
  Melee_Swing: 'Attack_Close', Melee_Stab: 'Attack_Close', Throw: 'Attack_Ranged',
  Shoot_Pistol: 'Attack_Ranged', Shoot_Long: 'Attack_Ranged', Reload: 'Attack_Ranged',
  Cast: 'Attack_Ranged', Use: 'Attack_Close',
};
// The skill and action clips of docs/SKILL_ANIMATIONS.md (§4.1, §5): each falls back to one of the eight
// above (or a cutscene clip), so a figure without it still moves as before. They come from the shared clip
// library (investigators/skill-clips.glb), bound to every investigator.
export const CLIP_FALLBACK = {
  Swing_1H: 'Melee_Swing', Swing_2H: 'Melee_Swing', Chop_Overhead: 'Melee_Swing', Butt_Strike: 'Melee_Swing',
  Choke: 'Melee_Swing', Clamp: 'Melee_Swing', Saw_Rip: 'Melee_Swing', Parry: 'Melee_Swing',
  Stab_1H: 'Melee_Stab', Thrust_2H: 'Melee_Stab',
  Shoot_Hip: 'Shoot_Pistol', Shoot_Sky: 'Shoot_Pistol', Harpoon_Reel: 'Shoot_Long', Draw_Bow: 'Shoot_Long',
  Sling: 'Throw', Lob: 'Throw',
  Spray: 'Cast', Cast_Bolt: 'Cast', Poppet_Pin: 'Cast', Present: 'Cast', Read_Aloud: 'Cast', Sprinkle: 'Cast',
  Ring_Bell: 'Cast', Shout: 'Cast', Sacrifice: 'Cast',
  Pray: 'Use', Hold_Up: 'Use', Raise_Lantern: 'Hold_Up', Drink: 'Use', Bandage: 'Use', Brace: 'Use', Veil_Up: 'Use', Fidget: 'Use',
  Pour_Circle: 'Use', Set_Low: 'Use', Hammer_Nail: 'Use', Wrap_Lock: 'Use', Pry: 'Use', Crank: 'Use', Tug: 'Use',
  Lunge_Step: 'Run',
  // Board actions (§5).
  Search_Low: 'Kneel_Check', Pick_Up: 'Use', Hand_Over: 'Use', Duck: 'Use', Shoulder_Barge: 'Melee_Swing',
  Reach_Up: 'Press_Button', Bow: 'Use', Tinker: 'Use', Stare: 'Use', Push: 'Press_Button', Beckon: 'Cast',
  Radio: 'Use',
};

// The clip to play for `name`, given the clips a model has: the docs' fallbacks, in order.
// null means "none": the caller keeps its code-built motion (the lunge, the flinch).
export function resolveClip(name, has) {
  const seen = new Set();
  let n = name;
  while (n && !seen.has(n)) {
    if (has(n)) return n;
    seen.add(n);
    if (n === 'Run') n = 'Walk';
    else if (n === 'Attack_Ranged') n = 'Attack_Close';
    else if (CLIP_FALLBACK[n]) n = CLIP_FALLBACK[n];
    else if (INVESTIGATOR_CLIPS[n]) n = INVESTIGATOR_CLIPS[n];
    else n = null;   // Walk, Idle, Hit, Death, Attack_Close, a card ability: nothing further
  }
  return null;
}

// Does a clip move anything? A clip whose every track holds one value (the rest pose
// exported as a placeholder) counts as missing, so the figure falls back rather than freezing.
export function clipMoves(clip, eps = 1e-3) {
  for (const t of clip?.tracks ?? []) {
    const n = t.getValueSize(), v = t.values;
    for (let i = n; i < v.length; i++) if (Math.abs(v[i] - v[i % n]) > eps) return true;
  }
  return false;
}

// How fast to play a walk/run clip so one cycle covers `stride` metres at `speed` m/s.
export function strideTimeScale(speed, stride, duration) {
  if (!(stride > 0) || !(duration > 0) || !(speed > 0)) return 1;
  return (speed / stride) * duration;
}

// The rig's extras: { stride, strideRun, events: { clip: { hit } } }, with safe defaults.
export function readExtras(extras = {}) {
  let events = {};
  try { events = typeof extras.events === 'string' ? JSON.parse(extras.events) : (extras.events ?? {}); } catch { events = {}; }
  const stride = Number(extras.stride) > 0 ? Number(extras.stride) : 1.4;
  const strideRun = Number(extras.stride_run) > 0 ? Number(extras.stride_run) : stride * 1.8;
  const strideDrag = Number(extras.stride_drag) > 0 ? Number(extras.stride_drag) : stride * 0.5;
  const strideStumble = Number(extras.stride_stumble) > 0 ? Number(extras.stride_stumble) : stride * 0.6;
  return { stride, strideRun, strideDrag, strideStumble, events: events && typeof events === 'object' ? events : {} };
}

// Read the manifest's investigators and seats into { bySeat, names, files } (files: only the
// characters some seat uses).
export function seatPlan(manifest = {}) {
  const bySeat = [], names = {}, files = {};
  const list = { ...(manifest.investigators ?? {}) };
  let seatIds = Array.isArray(manifest.seats) ? manifest.seats : [];
  if (manifest.investigator && !Object.keys(list).length) {
    // The older one-model form: everyone is it.
    list.investigator = manifest.investigator;
    seatIds = [0, 1, 2, 3].map(() => 'investigator');
  }
  for (const [k, id] of seatIds.entries()) {
    const entry = id ? list[id] : null;
    const file = typeof entry === 'string' ? entry : entry?.file;
    bySeat[k] = file ? id : null;
    if (!file) continue;
    files[id] = file;
    names[id] = (typeof entry === 'object' && entry.name) || id;
  }
  return { bySeat, names, files };
}

// base64 -> ArrayBuffer (a .glb wrapped in JSON).
export function base64Buffer(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export function createCharacters({ terrainify = () => {}, base = import.meta.env?.BASE_URL ?? './', fetchFn = globalThis.fetch, lazyMonsters = false, lazyInvestigators = false } = {}) {
  const gripsOf = new Map();     // 'prop/part' -> gripOf
  const templates = new Map();   // key ('investigator' or a monster id) -> { scene, animations }
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const url = (p) => `${base.replace(/\/?$/, '/')}models/${p}`;

  // Shared materials: vertex colours, lifted with the terrain like the code-built figures.
  const bodyMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  terrainify(bodyMat, { bridge: true });
  // A textured figure: its colour texture, times its vertex colours when it has them (so a shared
  // texture can be tinted per figure). One material per texture, shared by every copy.
  const texMats = new Map();
  // `tint` (a THREE.Color, or null) multiplies it again: one pack member a shade darker or redder.
  // `both`: draw the back of a face too (investigators: the lining of a coat, a shoe or hair shell left open where it's covered).
  const texMat = (map, vertexColors, tint = null, both = false) => {
    const key = `${map.uuid}|${vertexColors}|${tint ? tint.getHexString() : ''}|${both}`;
    if (!texMats.has(key)) {
      map.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshLambertMaterial({ map, vertexColors, side: both ? THREE.DoubleSide : THREE.FrontSide });
      if (tint) mat.color.copy(tint);
      terrainify(mat, { bridge: true });
      texMats.set(key, mat);
    }
    return texMats.get(key);
  };
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  terrainify(depthMat, { bridge: true });
  const hiddenMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });   // casts, isn't seen
  const glowMats = new Map();
  const glowMat = (c) => {
    const key = c.getHexString();
    if (!glowMats.has(key)) { const g = new THREE.MeshBasicMaterial({ color: c }); terrainify(g, { bridge: true }); glowMats.set(key, g); }
    return glowMats.get(key);
  };

  // Who each seat is (from the manifest): { bySeat: [id|null...], names: { id: name }, files: { id: file } }.
  const seats = { bySeat: [], names: {}, files: {} };
  let loading = null;
  const listed = new Map();      // key -> file: in the manifest, fetched only when wanted
  const pending = new Map();     // key -> Promise<bool>
  async function fetchModel(key, file) {
    try {
      // A .json file is a model wrapped as { "glb": base64 } (hosts that won't serve .glb).
      // If the manifest names a .glb such a host doesn't have, its wrapped twin is tried before giving up.
      const wrapped = async (f) => loader.parseAsync(base64Buffer((await (await fetchFn(url(f))).json()).glb), '');
      const gltf = file.endsWith('.json') ? await wrapped(file)
        : await loader.loadAsync(url(file)).catch((err) => wrapped(`${file}.json`).catch(() => { throw err; }));
      fitHands(gltf.scene);
    templates.set(key, { scene: gltf.scene, animations: gltf.animations });
    } catch (err) { console.warn(`Model ${file} didn't load; keeping the built-in figure.`, err); }
  }
  function load() {
    loading ??= (async () => {
      let manifest;
      try {
        const res = await fetchFn(url('manifest.json'));
        if (!res.ok) return templates;
        manifest = await res.json();
      } catch { return templates; }            // no manifest: every figure stays code-built
      const wanted = [];
      const plan = seatPlan(manifest);
      Object.assign(seats, plan);
      for (const [id, file] of Object.entries(plan.files)) { if (lazyInvestigators) listed.set(`inv:${id}`, file); else wanted.push([`inv:${id}`, file]); }
      // Every other listed investigator (34 and counting): fetched only when wanted (want('inv:<id>')), when
      // someone seats them or the Characters screen shows them. A phone shouldn't download the whole roster.
      for (const [id, e] of Object.entries(manifest.investigators ?? {})) {
        const file = typeof e === 'string' ? e : e?.file;
        if (file && !plan.files[id]) listed.set(`inv:${id}`, file);
      }
      for (const [id, file] of Object.entries(manifest.monsters ?? {})) {
        if (file) { if (lazyMonsters) listed.set(id, file); else wanted.push([id, file]); }
      }
      for (const [id, file] of Object.entries(manifest.props ?? {})) if (file) listed.set(`prop:${id}`, file);
      // The shared skill clips (docs/SKILL_ANIMATIONS.md D1): every investigator plays them.
      if (manifest.skillClips) wanted.push([LIBRARY, manifest.skillClips]);
      // And the event clips (docs/EVENT_SCENES.md): reactions to what turns up, and how each Mindset stands.
      [].concat(manifest.eventClips ?? []).forEach((file, k) => wanted.push([[EVENT_LIBRARY, EVENT_LIBRARY_2, EVENT_LIBRARY_3, EVENT_LIBRARY_4, EVENT_LIBRARY_5, EVENT_LIBRARY_6, EVENT_LIBRARY_7, EVENT_LIBRARY_8, EVENT_LIBRARY_9][k], file]));
      await Promise.all(wanted.map(([key, file]) => fetchModel(key, file)));
      return templates;
    })();
    return loading;
  }

  // Fetch a model the manifest lists but load() left for later (a monster, a prop). Resolves true once
  // make(key) / prop(id) can use it, false when there's none (or it didn't load).
  async function want(key) {
    await load();
    if (templates.has(key)) return true;
    const file = listed.get(key);
    if (!file) return false;
    if (!pending.has(key)) pending.set(key, fetchModel(key, file).then(() => templates.has(key)));
    return pending.get(key);
  }

  // A model from bytes (tests, or a file dropped in later): same as a manifest entry.
  async function fromBuffer(key, buffer) {
    const gltf = await loader.parseAsync(buffer, '');
    fitHands(gltf.scene);
    templates.set(key, { scene: gltf.scene, animations: gltf.animations });
  }

  // A Character for `key`, or null. A model whose Idle and Walk don't move (placeholder clips
  // that hold the rest pose) isn't used: the game keeps its code-built figure, which at least
  // jogs. `keepStatic` uses it anyway, still clips (for tests and checking a rig).
  // `tint`: a colour multiplying its texture (pack members told apart).
  function make(key, { keepStatic = false, tint = null } = {}) {
    const t = templates.get(key);
    if (!t) return null;
    const ch = new Character(t, mats, { keepStatic, tint: tint ? new THREE.Color(tint) : null, library: libraryFor(t), both: key.startsWith('inv:') });
    if (!ch.usable) { ch.dispose(); return null; }
    return ch;
  }
  // Vertex colours times a tint (a hand prop's colour: the kit's shapes shared by several cards).
  const tintMats = new Map();
  const tintMat = (c) => {
    const key = c.getHexString();
    if (!tintMats.has(key)) { const t = new THREE.MeshLambertMaterial({ vertexColors: true, color: c }); terrainify(t, { bridge: true }); tintMats.set(key, t); }
    return tintMats.get(key);
  };
  const mats = { bodyMat, depthMat, hiddenMat, glowMat, texMat, tintMat };

  // The skill clips fitted to one investigator's skeleton (cached per model): an investigator is any model
  // whose rig says plan "investigator". Rotations carry over as they are; the hips' moves are scaled by
  // the two rigs' hip heights (the rigs are built at each figure's height, 1.65-1.83 m).
  const fitted = new WeakMap();
  function libraryFor(t) {
    const libs = [LIBRARY, EVENT_LIBRARY, EVENT_LIBRARY_2, EVENT_LIBRARY_3, EVENT_LIBRARY_4, EVENT_LIBRARY_5, EVENT_LIBRARY_6, EVENT_LIBRARY_7, EVENT_LIBRARY_8, EVENT_LIBRARY_9].map((k) => templates.get(k)).filter(Boolean);
    if (!libs.length || libs.includes(t)) return null;
    const rig = t.scene.getObjectByName('rig');
    if (rig?.userData?.plan !== 'investigator') return null;
    if (!fitted.has(t)) {
      fitted.set(t, withShorts({
        animations: libs.flatMap((lib) => fitClips(lib, t.scene)),
        events: Object.assign({}, ...libs.map((lib) => readExtras(lib.scene.getObjectByName('rig')?.userData).events)),
      }));
    }
    return fitted.get(t);
  }

  // A pack of `count` copies of one model (the Hellhounds), each its own size and shade, spread round
  // the cell (radius in metres). Behaves as one Character: the game moves the pack, they all act.
  function makePack(key, count, { radius = 1.9, scales = PACK_SCALES, tints = PACK_TINTS } = {}) {
    const members = [];
    for (let k = 0; k < Math.max(1, count); k++) {
      const ch = make(key, { tint: tints[k % tints.length] });
      if (!ch) break;
      const a = (k / count) * Math.PI * 2 + 0.6, r = count > 1 ? radius : 0;
      ch.root.position.set(m(Math.cos(a) * r), 0, m(Math.sin(a) * r));
      ch.root.rotation.y = 0.35 * Math.sin(k * 2.3);
      ch.root.scale.setScalar(scales[k % scales.length]);
      ch.mixer.update(k * 0.37);              // out of step with one another
      members.push(ch);
    }
    return members.length ? new Pack(members) : null;
  }

  // A static model from the manifest's props (want(`prop:${id}`) first), dressed like the figures: its
  // texture lit as theirs, its `shadow` stand-in casting unseen. null when it isn't loaded.
  function prop(id) {
    const t = templates.get(`prop:${id}`);
    if (!t) return null;
    const model = cloneSkinned(t.scene);
    model.scale.setScalar(m(1));
    model.userData.grip = null;
    dress(model, mats);
    return model;
  }

  // One named part of a prop model (want(`prop:${id}`) first): a hand-kit family. Scaled to cells like a prop,
  // tinted when asked. null when the prop or the part isn't there.
  function propPart(id, name, { tint = null } = {}) {
    const node = templates.get(`prop:${id}`)?.scene.getObjectByName(name);
    if (!node) return null;
    const model = new THREE.Group();
    model.add(node.clone(true));
    model.children[0].position.set(0, 0, 0);
    const measure = `${id}/${name}`;
    if (!gripsOf.has(measure)) gripsOf.set(measure, gripOf(model, name));
    model.userData.grip = gripsOf.get(measure);           // how a hand closes on it (hands.js)
    model.scale.setScalar(m(1));
    dress(model, mats, tint ? new THREE.Color(tint) : null);
    return model;
  }

  // The character playing seat k (a Character), or null: that player keeps the code-built figure.
  function forSeat(k) {
    const id = seats.bySeat[k];
    return id ? make(`inv:${id}`) : null;
  }
  return { load, want, fromBuffer, make, makePack, prop, propPart, forSeat, templateOf: (key) => templates.get(key), seatName: (k) => seats.names[seats.bySeat[k]] ?? null, seatId: (k) => seats.bySeat[k] ?? null, has: (key) => templates.has(key) };
}

// A clip whose events say how long its short version is (`short`, seconds) has one made of it: <name>_Short, the same, quicker.
function withShorts({ animations, events }) {
  const all = [...animations], ev = { ...events };
  for (const clip of animations) {
    const { short, ...at } = ev[clip.name] ?? {};
    if (!short) continue;
    const k = short / clip.duration, quick = clip.clone();
    quick.name = `${clip.name}_Short`;
    for (const t of quick.tracks) t.times = t.times.map((s) => s * k);
    quick.duration = short;
    all.push(quick);
    ev[clip.name] = at;
    ev[quick.name] = Object.fromEntries(Object.entries(at).map(([n, s]) => [n, s * k]));
  }
  return { animations: all, events: ev };
}

// The key the skill-clip library is kept under.
export const LIBRARY = 'lib:skill-clips';
export const EVENT_LIBRARY = 'lib:event-clips', EVENT_LIBRARY_2 = 'lib:event-clips-2', EVENT_LIBRARY_3 = 'lib:event-clips-3', EVENT_LIBRARY_4 = 'lib:event-clips-4', EVENT_LIBRARY_5 = 'lib:event-clips-5', EVENT_LIBRARY_6 = 'lib:event-clips-6', EVENT_LIBRARY_7 = 'lib:event-clips-7', EVENT_LIBRARY_8 = 'lib:event-clips-8', EVENT_LIBRARY_9 = 'lib:event-clips-9';

// The library's clips with every hips position track moved onto `scene`'s hips: rest + (value - libRest) * k,
// k the ratio of the hips' rest heights.
export function fitClips(lib, scene) {
  const from = lib.scene.getObjectByName('hips')?.position, to = scene.getObjectByName('hips')?.position;
  if (!from || !to) return lib.animations;
  const k = from.length() > 1e-6 ? to.length() / from.length() : 1;
  return lib.animations.map((clip) => {
    const c = clip.clone();
    for (const tr of c.tracks) {
      if (tr.name !== 'hips.position') continue;
      const v = tr.values = tr.values.slice();
      for (let i = 0; i < v.length; i += 3) {
        v[i] = to.x + (v[i] - from.x) * k;
        v[i + 1] = to.y + (v[i + 1] - from.y) * k;
        v[i + 2] = to.z + (v[i + 2] - from.z) * k;
      }
    }
    return c;
  });
}

// The game's materials on a loaded model: glow for emissive parts, the texture (times the vertex colours, and
// `tint`) for textured ones, vertex colours otherwise; a `shadow` stand-in casts unseen in their place.
function dress(model, mats, tint = null, both = false) {
  let shadow = null;
  const meshes = [];
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.raycast = () => {};
    o.frustumCulled = false;              // skinned bounds don't follow the pose
    if (o.name === 'shadow' || o.parent?.name === 'shadow') shadow = o; else meshes.push(o);
  });
  for (const o of meshes) {
    const e = o.material?.emissive;
    const map = o.material?.map ?? null;   // a small colour texture (docs/CHARACTER_RIGS.md), if the model has one
    o.material = e && (e.r + e.g + e.b) > 0 ? mats.glowMat(e)
      : map ? mats.texMat(map, !!o.geometry.attributes.color, tint, both)
        : tint && mats.tintMat ? mats.tintMat(tint) : mats.bodyMat;
    o.castShadow = !shadow;
    o.customDepthMaterial = mats.depthMat;
  }
  if (shadow) {
    shadow.material = mats.hiddenMat;
    shadow.castShadow = true;
    shadow.customDepthMaterial = mats.depthMat;
  }
}

// Pack members: each a little bigger or smaller, a little redder or sootier than the model.
const PACK_SCALES = [1.0, 0.9, 1.1, 0.95];
const PACK_TINTS = ['#ffffff', '#d8ccc4', '#ffd6c0', '#b8b0ac'];

// Several Characters acting as one (makePack): played, hit and moved together.
export class Pack {
  constructor(members) {
    this.members = members;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    for (const ch of members) this.body.add(ch.root);
    this.root.userData.character = this;
    this.root.userData.body = this.body;
    this.usable = true;
    const lead = members[0];
    Object.assign(this, { stride: lead.stride, strideRun: lead.strideRun, events: lead.events, actions: lead.actions, sockets: lead.sockets });
  }
  get dead() { return this.members.every((ch) => ch.dead); }
  has(name) { return this.members[0].has(name); }
  socket(name) { return this.members[0].socket(name); }
  // The lead's onHit only (one strike, however many jaws).
  play(name, opts = {}) { return Math.max(0, ...this.members.map((ch, k) => ch.play(name, k ? {} : opts))); }
  hit() { return this.play('Hit'); }
  die() { return this.play('Death'); }
  revive() { for (const ch of this.members) ch.revive(); }
  busy() { return this.members.some((ch) => ch.busy()); }
  aim(yaw, pitch) { for (const ch of this.members) ch.aim(yaw, pitch); }
  update(dt, opts) { for (const ch of this.members) ch.update(dt, opts); }
  dispose() { for (const ch of this.members) ch.dispose(); }
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _axis = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Character {
  // `library`: { animations, events } shared by every investigator (the skill clips), its clips used in place
  // of the model's own of the same name.
  constructor({ scene, animations }, mats, { keepStatic = false, tint = null, library = null, both = false } = {}) {
    this.root = new THREE.Group();          // the game places and turns this
    this.body = new THREE.Group();          // the game may nudge this (a lunge)
    this.model = cloneSkinned(scene);
    this.model.scale.setScalar(m(1));       // metres -> cells
    this.root.add(this.body);
    this.body.add(this.model);
    this.root.userData.character = this;
    this.root.userData.body = this.body;

    const rig = this.model.getObjectByName('rig');
    Object.assign(this, readExtras(rig?.userData));
    if (library) this.events = { ...this.events, ...library.events };
    this.sockets = {};
    this.model.traverse((o) => { if (o.isBone && o.name.startsWith('socket_')) this.sockets[o.name] = o; });
    dress(this.model, mats, tint, both);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    this.still = new Set();                 // clips that move nothing (treated as missing)
    this.keyed = {};                        // clip -> the bone names it keys
    const libNames = new Set((library?.animations ?? []).map((c) => c.name));
    for (const clip of [...animations.filter((c) => !libNames.has(c.name)), ...(library?.animations ?? [])]) {
      if (!keepStatic && !clipMoves(clip)) { this.still.add(clip.name); continue; }
      this.keyed[clip.name] = new Set(clip.tracks.map((t) => t.name.split('.')[0]));
      const a = this.mixer.clipAction(clip);
      if (!LOOPS.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[clip.name] = a;
    }
    this.baseName = null;
    this.idle = 'Idle';                     // how they stand: a Mindset's own idle while they have it (stand())
    this.oneShot = null;                    // { name, action, hit, fired, onHit, hold }
    this.dead = false;
    this.usable = this.has('Idle') || this.has('Walk');
    // Layered on top of the clips (the game's own motion): the flashlight arm's aim and the head.
    this.aimBones = { arm: this.model.getObjectByName('upperarm_L'), head: this.model.getObjectByName('head') };
    this.aimAt = { yaw: 0, pitch: 0 };
    this.aimSaved = new Map();              // bone -> its pose before the aim (or a wrist's limits) was layered on
    this.saveBone = (bone) => { if (!this.aimSaved.has(bone)) this.aimSaved.set(bone, bone.quaternion.clone()); };
    this.wrists = rig?.userData.plan === 'investigator' ? handsOf(this.model) : [];
    this.mixer.addEventListener('finished', (ev) => {
      if (!this.oneShot || ev.action !== this.oneShot.action) return;
      if (this.oneShot.hold) return;        // Death: stay down
      this.oneShot = null;
      this.#toBase(this.baseName ?? this.idle, true);
    });
    this.#toBase('Idle');
  }

  has(name) { return !!this.actions[name]; }
  // Stand like this from now on (a Mindset's Idle_*); null or a clip it hasn't got: the plain Idle.
  stand(name) { this.idle = name && this.has(name) ? name : 'Idle'; }
  loops(name) { return LOOPS.has(resolveClip(name, (n) => this.has(n)) ?? ''); }
  socket(name) { return this.sockets[name] ?? null; }

  #toBase(name, force = false) {
    const clip = resolveClip(name, (n) => this.has(n)) ?? resolveClip('Idle', (n) => this.has(n));
    if (!clip) return;
    if (clip === this.baseName && !force) return;
    const prev = this.baseName ? this.actions[this.baseName] : null;
    this.baseName = clip;
    if (this.oneShot) return;               // takes over when the one-shot ends
    const next = this.actions[clip];
    next.enabled = true;
    next.reset().play();
    if (prev && prev !== next) next.crossFadeFrom(prev, FADE, false);
    else if (force) {
      // isScheduled, not isRunning: a finished one-shot is clamped on its last frame and still blends in
      for (const a of Object.values(this.actions)) if (a !== next && a.isScheduled()) next.crossFadeFrom(a, FADE, false);
    }
  }

  // Play a one-shot (an attack, a skill, Hit, Death). Returns the clip's length in seconds, or 0 when the
  // model has nothing for it (the caller keeps its code-built motion). onHit fires at the clip's `hit` time
  // (from the rig's events; 40% in when not given). A looping clip (LOOPS: a held aim, being dragged) plays on
  // until another is played; a figure that is down can play only WHILE_DOWN clips (and stays down).
  play(name, { onHit = null } = {}) {
    const clip = resolveClip(name, (n) => this.has(n));
    if (!clip) return 0;
    if (this.dead && !WHILE_DOWN.has(clip)) return 0;
    if (this.dead && clip === 'Death') return 0;
    const action = this.actions[clip];
    const from = this.oneShot?.action ?? (this.baseName ? this.actions[this.baseName] : null);
    action.enabled = true;
    action.reset().play();
    if (from && from !== action) action.crossFadeFrom(from, FADE, false);
    for (const a of Object.values(this.actions)) {   // a clip left clamped at its end would blend into this one
      if (a !== action && a !== from && a.isScheduled() && !a.isRunning()) a.fadeOut(FADE);
    }
    const dur = action.getClip().duration;
    const hit = Number(this.events[clip]?.hit ?? this.events[name]?.hit);
    this.oneShot = { name: clip, action, hit: hit >= 0 ? hit : dur * 0.4, fired: !onHit, onHit, hold: HOLDS.has(clip) || LOOPS.has(clip) };
    if (clip === 'Death') this.dead = true;
    return dur;
  }
  // Cut a one-shot short: back to standing.
  stopShot() {
    if (!this.oneShot || this.dead) return;
    this.oneShot = null;
    this.#toBase(this.idle, true);
  }
  hit() { return this.play('Hit'); }
  die() { return this.play('Death'); }
  // Back on their feet (a Sacrifice, a discard that undid the blow, a new game).
  revive() {
    if (!this.dead) return;
    for (const [bone, q] of this.aimSaved) bone.quaternion.copy(q);
    this.aimSaved.clear();
    this.dead = false;
    this.oneShot?.action.stop();
    this.oneShot = null;
    this.#toBase('Idle', true);
  }
  // Playing a one-shot right now (the game draws at full rate while it does).
  busy() { return !!this.oneShot && this.oneShot.action.isRunning(); }
  // Where the flashlight points, relative to straight ahead (radians), as the game wanders it.
  aim(yaw, pitch) { this.aimAt.yaw = yaw; this.aimAt.pitch = pitch; }

  // Turn a bone about a world axis, after the mixer has posed it.
  #turn(bone, axis, angle) {
    if (!bone?.parent || !angle) return;
    if (!this.aimSaved.has(bone)) this.aimSaved.set(bone, bone.quaternion.clone());
    bone.parent.getWorldQuaternion(_q2);
    _axis.copy(axis).applyQuaternion(_q2.invert());
    bone.quaternion.premultiply(_q.setFromAxisAngle(_axis, angle));
  }
  #layerAim() {
    const keyed = this.keyed[this.baseName];
    if (this.dead || this.oneShot || !keyed) return;   // attacks and deaths play as authored
    const { arm, head } = this.aimBones;
    this.root.updateMatrixWorld(true);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.root.getWorldQuaternion(_q));
    // Only bones the clip keys (the mixer resets them each frame; others would drift).
    if (arm && keyed.has(arm.name)) { this.#turn(arm, UP, this.aimAt.yaw); this.#turn(arm, right, this.aimAt.pitch); }
    if (head && keyed.has(head.name)) this.#turn(head, UP, this.aimAt.yaw * 0.6);
  }

  #unlayer() {
    for (const [bone, q] of this.aimSaved) bone.quaternion.copy(q);
    this.aimSaved.clear();
  }
  // As the game would draw the clips where they are now (for tools that set an action's time themselves).
  pose() {
    this.#unlayer();
    this.mixer.update(0);
    poseHands(this.wrists, null, this.saveBone);
  }

  // Each frame: moving (bool) and speed (m/s on the ground). `gait`: the clip to move with in place of Walk / Run
  // (a cutscene's Drag_Pull, Stumble_Walk), timed by its own stride.
  update(dt, { moving = false, speed = 0, gait = null } = {}) {
    if (!this.dead) {
      // A held pose (a kneel, an aim) lets go when the figure sets off.
      if (moving && this.oneShot?.hold) { this.oneShot = null; this.baseName = null; }
      const want = moving ? (gait && this.has(gait) ? gait : speed > RUN_FROM && this.has('Run') ? 'Run' : 'Walk') : this.idle;
      this.#toBase(want, !this.baseName);
      const base = this.baseName && this.actions[this.baseName];
      if (base) {
        const stride = this[STRIDE_OF[this.baseName] ?? 'stride'] ?? this.stride;
        base.timeScale = !moving ? 1 : strideTimeScale(speed, stride, base.getClip().duration);
      }
    }
    // Undo last frame's aim first: the mixer only rewrites a bone when its value changes, so on a
    // held pose the offset would pile up.
    this.#unlayer();
    this.mixer.update(dt);
    this.#layerAim();
    poseHands(this.wrists, dt, this.saveBone);
    const os = this.oneShot;
    if (os && !os.fired && os.action.time >= os.hit) { os.fired = true; try { os.onHit?.(); } catch (e) { console.error(e); } }
  }

  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); }
}

// The game's metres -> cells factor, for things hung on sockets in cell units.
export const CELLS_PER_METRE = m(1);
export const SOCKET_SCALE = METERS_PER_CELL;   // undo the model's m(1) for cell-unit children
