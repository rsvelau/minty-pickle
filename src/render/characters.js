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
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { m, METERS_PER_CELL } from '../core/scale.js';

export const FADE = 0.15;                 // seconds of cross-fade between clips
export const RUN_FROM = 2.5;              // m/s: faster than this uses Run (when there is one)
const LOOPS = new Set(['Idle', 'Walk', 'Run']);
const INVESTIGATOR_CLIPS = {
  Melee_Swing: 'Attack_Close', Melee_Stab: 'Attack_Close', Throw: 'Attack_Ranged',
  Shoot_Pistol: 'Attack_Ranged', Shoot_Long: 'Attack_Ranged', Reload: 'Attack_Ranged',
  Cast: 'Attack_Ranged', Use: 'Attack_Close',
  Press_Button: 'Use',   // (the cutscene clips: docs/BLENDER_ASSETS.md P1-B; the rest fall back to nothing)
};
// Looping cutscene clips that walk: their rig extra (metres per cycle), so the feet don't slide.
const CLIP_STRIDES = { Drag_Pull: 'stride_drag', Stumble_Walk: 'stride_stumble' };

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

// The rig's extras: { stride, strideRun, events: { clip: { hit } }, clipStrides: { clip: metres } }, with safe defaults.
export function readExtras(extras = {}) {
  let events = {};
  try { events = typeof extras.events === 'string' ? JSON.parse(extras.events) : (extras.events ?? {}); } catch { events = {}; }
  const stride = Number(extras.stride) > 0 ? Number(extras.stride) : 1.4;
  const strideRun = Number(extras.stride_run) > 0 ? Number(extras.stride_run) : stride * 1.8;
  const clipStrides = {};
  for (const [clip, key] of Object.entries(CLIP_STRIDES)) if (Number(extras[key]) > 0) clipStrides[clip] = Number(extras[key]);
  return { stride, strideRun, events: events && typeof events === 'object' ? events : {}, clipStrides };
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
  const texMat = (map, vertexColors, tint = null) => {
    const key = `${map.uuid}|${vertexColors}|${tint ? tint.getHexString() : ''}`;
    if (!texMats.has(key)) {
      map.colorSpace = THREE.SRGBColorSpace;
      const mat = new THREE.MeshLambertMaterial({ map, vertexColors });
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
      const gltf = file.endsWith('.json')
        ? await loader.parseAsync(base64Buffer((await (await fetchFn(url(file))).json()).glb), '')
        : await loader.loadAsync(url(file));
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
    templates.set(key, { scene: gltf.scene, animations: gltf.animations });
  }

  // A Character for `key`, or null. A model whose Idle and Walk don't move (placeholder clips
  // that hold the rest pose) isn't used: the game keeps its code-built figure, which at least
  // jogs. `keepStatic` uses it anyway, still clips (for tests and checking a rig).
  // `tint`: a colour multiplying its texture (pack members told apart).
  function make(key, { keepStatic = false, tint = null } = {}) {
    const t = templates.get(key);
    if (!t) return null;
    const ch = new Character(t, mats, { keepStatic, tint: tint ? new THREE.Color(tint) : null });
    if (!ch.usable) { ch.dispose(); return null; }
    return ch;
  }
  const mats = { bodyMat, depthMat, hiddenMat, glowMat, texMat };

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
    dress(model, mats);
    return model;
  }

  // The character playing seat k (a Character), or null: that player keeps the code-built figure.
  function forSeat(k) {
    const id = seats.bySeat[k];
    return id ? make(`inv:${id}`) : null;
  }
  return { load, want, fromBuffer, make, makePack, prop, forSeat, templateOf: (key) => templates.get(key), seatName: (k) => seats.names[seats.bySeat[k]] ?? null, seatId: (k) => seats.bySeat[k] ?? null, has: (key) => templates.has(key) };
}

// The game's materials on a loaded model: glow for emissive parts, the texture (times the vertex colours, and
// `tint`) for textured ones, vertex colours otherwise; a `shadow` stand-in casts unseen in their place.
function dress(model, mats, tint = null) {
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
      : map ? mats.texMat(map, !!o.geometry.attributes.color, tint)
        : mats.bodyMat;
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
  constructor({ scene, animations }, mats, { keepStatic = false, tint = null } = {}) {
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
    this.sockets = {};
    this.model.traverse((o) => { if (o.isBone && o.name.startsWith('socket_')) this.sockets[o.name] = o; });
    dress(this.model, mats, tint);

    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    this.still = new Set();                 // clips that move nothing (treated as missing)
    this.keyed = {};                        // clip -> the bone names it keys
    for (const clip of animations) {
      if (!keepStatic && !clipMoves(clip)) { this.still.add(clip.name); continue; }
      this.keyed[clip.name] = new Set(clip.tracks.map((t) => t.name.split('.')[0]));
      const a = this.mixer.clipAction(clip);
      if (!LOOPS.has(clip.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions[clip.name] = a;
    }
    this.baseName = null;
    this.oneShot = null;                    // { name, action, hit, fired, onHit, hold }
    this.dead = false;
    this.loopName = null;                   // a looping clip held in place of Idle / Walk (a cutscene's Drag_Pull)
    this.loopSpeed = 1;
    this.held = [];                         // things in the hands: { obj, when } (render/handProps.js)
    this.usable = this.has('Idle') || this.has('Walk');
    // Layered on top of the clips (the game's own motion): the flashlight arm's aim and the head.
    this.aimBones = { arm: this.model.getObjectByName('upperarm_L'), head: this.model.getObjectByName('head') };
    this.aimAt = { yaw: 0, pitch: 0 };
    this.aimSaved = new Map();              // bone -> its pose before the aim was layered on
    this.mixer.addEventListener('finished', (ev) => {
      if (!this.oneShot || ev.action !== this.oneShot.action) return;
      if (this.oneShot.hold) return;        // Death: stay down
      this.oneShot = null;
      this.#toBase(this.baseName ?? 'Idle', true);
    });
    this.#toBase('Idle');
  }

  has(name) { return !!this.actions[name]; }
  socket(name) { return this.sockets[name] ?? null; }

  // `from`: a one-shot just let go of (held at its last frame), blended out of too.
  #toBase(name, force = false, from = null) {
    const clip = resolveClip(name, (n) => this.has(n)) ?? resolveClip('Idle', (n) => this.has(n));
    if (!clip) return;
    if (clip === this.baseName && !force) return;
    const prev = this.baseName ? this.actions[this.baseName] : null;
    this.baseName = clip;
    if (this.oneShot) return;               // takes over when the one-shot ends
    const next = this.actions[clip];
    next.enabled = true;
    next.reset().play();
    const olds = new Set([prev, from]);
    if (force) for (const a of Object.values(this.actions)) if (a.isRunning()) olds.add(a);
    olds.delete(next);
    olds.delete(null);
    for (const a of olds) next.crossFadeFrom(a, FADE, false);
  }
  // Let go of a one-shot held at its end (Death, a kneel), blending back to the base clip.
  #release() {
    const from = this.oneShot?.action ?? null;
    this.oneShot = null;
    this.dead = false;
    this.#toBase(this.loopName ?? this.baseName ?? 'Idle', true, from);
  }

  // Play a one-shot (an attack, a skill, Hit, Death). Returns the clip's length in seconds, or 0 when the
  // model has nothing for it (the caller keeps its code-built motion). onHit fires at the clip's `hit` time
  // (from the rig's events; 40% in when not given). `hold`: stay on its last frame (a kneel) until the next clip,
  // loop(), or moving off.
  play(name, { onHit = null, hold = false } = {}) {
    if (this.dead) return 0;
    const clip = resolveClip(name, (n) => this.has(n));
    if (!clip) return 0;
    const action = this.actions[clip];
    const from = this.oneShot?.action ?? (this.baseName ? this.actions[this.baseName] : null);
    action.enabled = true;
    action.reset().play();
    if (from && from !== action) action.crossFadeFrom(from, FADE, false);
    const dur = action.getClip().duration;
    const hit = Number(this.events[clip]?.hit ?? this.events[name]?.hit);
    this.oneShot = { name: clip, action, hit: hit >= 0 ? hit : dur * 0.4, fired: !onHit, onHit, hold: hold || clip === 'Death' };
    if (clip === 'Death') { this.dead = true; this.loopName = null; }
    return dur;
  }
  // Hold a looping clip in place of Idle / Walk / Run (a cutscene's Drag_Pull, Dragged, Aim_Pistol, Lie_Rest): it
  // blends in from whatever plays, Death's last frame included (up off the ground, as the clip has it). A clip with
  // a stride (Drag_Pull, Stumble_Walk) is timed to the ground speed while moving; else played at `speed`. null lets
  // go. Returns whether the model has the clip (when not, nothing changes: the caller's fallback stands).
  loop(name, { speed = 1 } = {}) {
    if (name && !this.has(name)) return false;
    this.loopName = name || null;
    this.loopSpeed = speed;
    if (this.oneShot?.hold) this.#release();
    else this.#toBase(this.loopName ?? 'Idle', true);
    return !!name;
  }
  // What it plays now (a one-shot, else the base clip).
  clipNow() { return this.oneShot?.name ?? this.baseName; }
  // Hang `obj` (in metres) at a socket bone; `when` (a RegExp of clip names): shown only while one of them plays.
  attach(socket, obj, { when = null } = {}) {
    const bone = this.socket(socket);
    if (!bone) return false;
    bone.add(obj);
    obj.visible = !when || when.test(this.clipNow() ?? '');
    this.held.push({ obj, when });
    return true;
  }
  hit() { return this.play('Hit'); }
  die() { return this.play('Death'); }
  // Back on their feet (a Sacrifice, a discard that undid the blow, a new game).
  revive() {
    if (!this.dead && !this.loopName) return;
    this.loopName = null;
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

  // Each frame: moving (bool) and speed (m/s on the ground).
  update(dt, { moving = false, speed = 0 } = {}) {
    if (!this.dead) {
      if (moving && this.oneShot?.hold) this.#release();   // (up off one knee to walk away)
      const want = this.loopName ?? (moving ? (speed > RUN_FROM && this.has('Run') ? 'Run' : 'Walk') : 'Idle');
      this.#toBase(want);
      const base = this.baseName && this.actions[this.baseName];
      if (base && this.baseName === this.loopName) {
        const stride = this.clipStrides?.[this.loopName];
        base.timeScale = moving && stride ? strideTimeScale(speed, stride, base.getClip().duration) : this.loopSpeed;
      } else if (base) {
        const stride = this.baseName === 'Run' ? this.strideRun : this.stride;
        base.timeScale = this.baseName === 'Idle' ? 1 : strideTimeScale(speed, stride, base.getClip().duration);
      }
    }
    // Undo last frame's aim first: the mixer only rewrites a bone when its value changes, so on a
    // held pose the offset would pile up.
    for (const [bone, q] of this.aimSaved) bone.quaternion.copy(q);
    this.aimSaved.clear();
    this.mixer.update(dt);
    this.#layerAim();
    const os = this.oneShot;
    if (os && !os.fired && os.action.time >= os.hit) { os.fired = true; try { os.onHit?.(); } catch (e) { console.error(e); } }
    if (this.held.length) { const now = this.clipNow() ?? ''; for (const h of this.held) if (h.when) h.obj.visible = h.when.test(now); }
  }

  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); }
}

// The game's metres -> cells factor, for things hung on sockets in cell units.
export const CELLS_PER_METRE = m(1);
export const SOCKET_SCALE = METERS_PER_CELL;   // undo the model's m(1) for cell-unit children
