// The props of an event scene, moved with the clip the investigator plays (docs/EVENT_SCENES.md). The words and the
// choice of sight are in eventSights.js, the clips in tools/blender/make_event_anims.py, the camera in play.js.
//
// This file has what every scene shares: the parts with their words, things flying and landing, the hands, cords. What
// happens in each Mindset's scene is in eventActs.js.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { EVENT_PROPS, BOX, PARTS_OF } from './eventSights.js';
import { CURSE, CURSED_PARTS, CURSED_PROPS } from './cursedSights.js';
import { OFFERS } from './offers.js';
import { HAZARD_PARTS, HAZARD_PROPS } from './hazardSights.js';
import { OPPORTUNITY_PARTS, OPPORTUNITY_PROPS } from './opportunitySights.js';
import { TOWN, TOWN_PARTS, TOWN_PROPS, CRUISER_PROPS } from './townSights.js';
import { CRUISER_PARTS, STAND_PARTS, SURVIVOR_PARTS, SURVIVOR_PROPS, SURVIVOR_STANDS } from './survivorSights.js';
import { handPropOf } from '../render/handProps.js';
import { ACTS } from './eventActs.js';
import { ART } from './eventArt.js';

export const AHEAD = 0.72;     // metres from the investigator to the middle of the stand
const TAIL = 0.7;              // seconds on the last pose before the scene ends
const G = 9.8;
// The words on each part, in metres: `size` [width, height] and `at`: where each copy is [x, y, z, turned round (1: to the
// back, towards them), leaning]. In the part's own frame: -z is towards the investigator.
const both = (z, y = 0) => [[0, y, -z, 1], [0, y, z, 0]];
const BOXED = { size: [BOX.w * 0.86, BOX.h * 0.6], at: both(BOX.d / 2 + 0.002), ink: ['#2a1c10', '#d8c8a0'] };
const BOARD = { size: [0.84, 0.64], at: [[0, 1.4, -0.1775, 1]] };
const WORDS = {
  box: BOXED, shirts: BOXED, cashbox: BOXED,
  sheet: { size: [0.19, 0.26], at: both(0.003, 0.115), ink: ['#a81c1c', '#e6dfcc'], typed: true },
  slip: { size: [0.11, 0.15], at: both(0.003, 0.055), ink: ['#1c2a4a', '#e6dfcc'], typed: true },
  shirt: { size: [0.24, 0.24], at: both(0.0075, 0.2), ink: ['#f0e8d8', '#20242a'] },
  stall: { size: [1.08, 0.4], at: [[0, 1.63, 0.252, 1], [0, 1.63, 0.288, 0]], ink: ['#ffd860', '#2a2620'] },
  plinth: { size: [0.6, 0.26], at: [[0, 0.52, -0.232, 1, 0.055], [0, 0.52, 0.232, 0, -0.055]], ink: ['#35352f', '#8f8f8a'] },
  phone: { size: [0.36, 0.13], at: [[0, 1.65, -0.1515, 1], [0, 1.65, 0.1515, 0]], ink: ['#f4f0e0', '#2f5a8a'] },
  easel: BOARD, mapboard: BOARD, bookstand: BOARD,
  plaque: { size: [0.5, 0.29], at: [[0, 0.595, -0.1705, 1, 0.0855], [0, 0.48, 0.2025, 0]], ink: ['#3a2a10', '#b8923e'] },
  wall: { size: [1.1, 0.68], at: [[0, 0.4, -0.172, 1], [0, 0.4, 0.102, 0]], clear: true },
  chair: { size: [0.2, 0.15], at: [[0, 0.62, -0.197, 1, 0.03], [0, 0.7, -0.108, 0]], ink: ['#2a2a4a', '#ece6d2'] },
  tent: { size: [0.22, 0.12], at: [[0, 0.07, -0.025, 1, 0.31], [0, 0.07, 0.025, 0, -0.31]], ink: ['#a81c1c', '#ece6d2'] },
  newsbox: { size: [0.42, 0.13], at: [[0, 0.88, -0.422, 1], [0, 0.8, 0.002, 0]], ink: ['#fff4d8', '#b82a20'] },
  striker: { size: [0.48, 0.24], at: [[0, 0.98, -0.218, 1], [0, 0.98, -0.097, 0]], ink: ['#b82a20', '#f0e0b0'] },
  paddle: { size: [0.27, 0.12], at: both(0.0095, 0.3), ink: ['#ffffff', '#b82a20'] },
  tourpost: { size: [0.22, 0.3], at: both(0.0335, 0.97), ink: ['#1c2a4a', '#ece6d2'] },
  flag: { size: [0.32, 0.2], at: [[0.18, 0.47, -0.0055, 1], [0.18, 0.47, 0.0055, 0]], ink: ['#2a1c10', '#c8a030'] },
  yardtable: { size: [0.54, 0.24], at: [[0, 0.59, -0.324, 1], [0, 0.59, 0.324, 0]], ink: ['#a81c1c', '#b08a5c'] },
  donations: { size: [0.25, 0.09], at: [[-0.335, 0.86, -0.1225, 1], [-0.335, 0.86, 0.1225, 0]], ink: ['#3a2410', '#e6dfcc'] },
  lostdesk: { size: [0.3, 0.13], at: [[-0.37, 0.825, -0.0725, 1], [-0.37, 0.825, 0.1925, 0]], ink: ['#2a2a4a', '#ece6d2'] },
  spiritboard: { size: [0.42, 0.28], at: [[0, 0.0135, 0, 1, Math.PI / 2]] },
  boxlid: { size: [0.42, 0.17], at: both(0.0265, 0.11), ink: ['#e8d8a0', '#7a2a2a'] },
  tape: { size: [0.13, 0.036], at: [[0, 0.0136, -0.028, 1, Math.PI / 2]], ink: ['#2a2a4a', '#ece6d2'] },
  portrait: { size: [0.18, 0.12], at: [[-0.3, 0.9, -0.052, 1]], ink: ['#a81c1c', '#ece6d2'] },
  blackboard: { size: [0.18, 0.12], at: [[-0.53, 1.66, -0.018, 1]], ink: ['#a81c1c', '#ece6d2'] },
  tallmirror: { size: [0.17, 0.12], at: [[-0.3, 0.3, -0.034, 1]], ink: ['#a81c1c', '#ece6d2'] },
  hymnboard: { size: [0.5, 0.62], at: [[0, 1.32, 0.012, 1]] },
  shutters: { size: [1.1, 0.17], at: [[0, 1.46, 0.128, 1]], ink: ['#a81c1c', '#d6d2c6'] },
  windowkit: { size: [0.96, 0.23], at: [[0, 1.48, 0.133, 1]], ink: ['#2a1c10', '#d8a62c'] },
  placard: { size: [0.62, 0.5], at: [[0, 1.225, -0.002, 1]], ink: ['#a81c1c', '#d8d6cc'] },
  keyhook: { size: [0.5, 0.12], at: [[0, 1.5, 0.008, 1]], ink: ['#2a2a4a', '#d6d2c6'] },
  salesign: { size: [0.8, 0.52], at: [[0, 1.155, -0.007, 1], [0, 1.155, 0.022, 0]], ink: ['#a81c1c', '#d6d2c6'] },
  doorsign: { size: [0.46, 0.23], at: [[0, -0.27, -0.0175, 1]], ink: ['#2a1c10', '#e6dfcc'] },
  shopsign: { size: [1.16, 0.56], at: both(0.0365), ink: ['#e8d8a0', '#2f4a3c'] },
  pegs: { size: [0.84, 0.13], at: both(0.0215, 1.215), ink: ['#5a2a1a', '#d8b878'] },
};

// `terrainify`: the board's own (materials lifted with the ground). `group`: what the figures stand in.
export function createEventStage({ group, characters, terrainify, sound = () => {} }) {
  const mats = new Map();
  function wordsMat(text, name, art) {
    const kind = WORDS[name], key = `${name}|${art ?? text}`;
    if (mats.has(key)) return mats.get(key);
    const [w, h] = kind.size, [ink, paper] = kind.ink ?? [];
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round((512 * h) / w);
    const g = c.getContext('2d');
    if (art) ART[art](g, c.width, c.height);
    else {
      g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height);
      if (kind.typed) {      // typed lines under the stamp
        g.fillStyle = '#a49c88';
        for (let y = 40; y < c.height - 30; y += 34) g.fillRect(36, y, c.width * (0.55 + 0.3 * Math.abs(Math.sin(y))), 7);
      }
      const lines = text.split('\n'), room = c.height * 0.84;
      let size = room / lines.length;
      g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`;
      const widest = Math.max(...lines.map((l) => g.measureText(l).width));
      size *= Math.min(1, (c.width * 0.88) / widest);
      g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`;
      g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      lines.forEach((l, k) => g.fillText(l, c.width / 2, c.height / 2 + (k - (lines.length - 1) / 2) * size));
    }
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial({ map, transparent: !!kind.clear, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    terrainify(mat, { bridge: true });
    mats.set(key, mat);
    return mat;
  }
  const plain = (col, glow = 0, clear = 0) => {
    const key = `${col}|${glow}|${clear}`;
    if (!mats.has(key)) {
      const mat = new THREE.MeshLambertMaterial({ color: col, emissive: glow ? col : 0, emissiveIntensity: glow, transparent: !!clear, opacity: 1 - clear, depthWrite: !clear });
      terrainify(mat, { bridge: true });
      mats.set(key, mat);
    }
    return mats.get(key);
  };
  const propOf = (name) => characters.propPart(CURSED_PARTS.has(name) ? CURSED_PROPS : HAZARD_PARTS.has(name) ? HAZARD_PROPS : OPPORTUNITY_PARTS.has(name) ? OPPORTUNITY_PROPS : TOWN_PARTS.has(name) ? TOWN_PROPS : STAND_PARTS.has(name) ? SURVIVOR_STANDS : SURVIVOR_PARTS.has(name) ? SURVIVOR_PROPS : CRUISER_PARTS.has(name) ? CRUISER_PROPS :  EVENT_PROPS, name);
  // A part of the props with its words (or a drawing) on it, in metres.
  function part(name, text, art = null) {
    const inner = propOf(name);
    if (!inner) return null;
    const o = new THREE.Group(), kind = WORDS[name];
    inner.scale.setScalar(1);
    inner.traverse((n) => { n.frustumCulled = false; });
    o.add(inner);
    if ((text || art) && kind) {
      const geo = new THREE.PlaneGeometry(...kind.size);
      for (const [x, y, z, back, lean = 0] of kind.at) {
        const p = new THREE.Mesh(geo, wordsMat(text, name, art));
        p.position.set(x, y, z);
        p.rotation.set(back && lean > 1 ? -lean : lean, back ? Math.PI : 0, 0, back && lean > 1 ? 'YXZ' : 'XYZ');   // (lying: read from their side)
        p.raycast = () => {};
        p.frustumCulled = false;                                   // (the terrain lifts it in the shader: culled where it isn't)
        o.add(p);
      }
    }
    return o;
  }

  // Its clip and its props are here (they load with the board: a card can turn up before them).
  const ready = ({ id, ch, sight, clip, out }) => (!TOWN[id]?.person || !out?.live || characters.has(`inv:${out.teller}`)) && ch.has(clip) && (PARTS_OF[id] ?? ['stand', 'thing', 'card', 'also']).every((k) => !sight[k] || !!propOf(sight[k]));

  // Set the scene in front of someone at `at` facing `yaw`. `ch` plays `clip`. Returns the scene, or null.
  // `name`: whose scene it is; likeness(): a canvas of their face; on(event): each of the clips' events as it comes.
  // A Hazard is what stays on the board: `far` metres ahead of them, and open(k) opens it (hazardProps.js).
  // So does a Hiding Spot. `then`: clips to follow `clip`.
  // `lead`: { clip, secs }: a gait they come in on before it (the act moves them: kit.place).
  // With a `hold` clip it doesn't end there: it is `held` on that until next() gives it the rest of the scene.
  function start({ id, ch, at, yaw, sight, clip, hold = null, name = '', likeness = null, on = () => {}, far = AHEAD, open = () => {}, level = () => 1, then = [], lead = null, eye = null, out = {} }) {
    if (!ready({ id, ch, sight, clip, out })) return null;
    const root = new THREE.Group();
    root.position.copy(at); root.rotation.y = yaw; root.scale.setScalar(m(1));
    const stand = !sight.stand ? new THREE.Group() : part(sight.stand, sight.words.sign, WORDS[sight.stand] ? sight.art : null);
    stand.position.set(0, 0, AHEAD);
    root.add(stand);
    group.add(root);

    const ev = { ...ch.events[clip] }, sockets = { R: ch.socket('socket_hand_R'), L: ch.socket('socket_hand_L') };
    const flying = [], held = [], done = {},
      told = new Set(), own = [], lamp = [], people = [];
    const eyes = new THREE.Vector3();
    let t = 0, over = false, tail = 0, seed = 7, waiting = false, queue = lead ? [clip, ...then] : [...then], leading = lead;
    // What the acts work with (metres, in the scene's frame: x to their left, y up, z ahead of them).
    const kit = {
      id, out, sight,
      // An Equipment card's own prop, as it's held (null: nothing to hold).
      gear(cardId) {
        const p = handPropOf(cardId), inner = p && characters.propPart(p.model, p.family);
        if (!inner) return null;
        const o = new THREE.Group(); inner.position.set(0, 0, 0); inner.scale.setScalar(1); o.add(inner); return o;
      },
      short: () => /_Short$/.test(clip), root, stand, far, open, level, eye, ev, done, sound, part, tail: TAIL, stage: hold ? 'find' : 'all', answer: null, clip,
      // A shape of the game's own (glass, sand), in a flat colour: `glow` 0-1, `clear`: how much shows through it.
      shape: (geo, col, { glow = 0, clear = 0 } = {}) => { const o = new THREE.Mesh(geo, plain(col, glow, clear)); o.frustumCulled = false; o.raycast = () => {}; return o; },
      // Light in the air: its opacity is the act's to set.
      glow: (geo, col) => { const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: !!geo.attributes.color }); terrainify(mat, { bridge: true }); const o = new THREE.Mesh(geo, mat); o.frustumCulled = false; o.raycast = () => {}; own.push(() => { mat.dispose(); geo.dispose(); }); return o; },
      // Somebody else in the scene (a model of the roster), playing `loop`.
      person: (model, loop) => {
        const them = characters.make(`inv:${model}`), o = new THREE.Group();
        o.add(them.root); o.scale.setScalar(1 / m(1)); root.add(o);
        them.play(loop);
        const p = { ch: them, loop, once: null };
        people.push(p); own.push(() => them.dispose());
        // act(clip, then): once through, and on to `then` (null: they stay as it leaves them).
        return { root: o, ch: them, act: (c, then = c) => { p.loop = then; p.once = c; them.play(c); if (c !== then) them.oneShot.hold = true; } };
      },
      // A picture of the game's own, in metres, facing them: draw(g, w, h, ...args) paints it, again whenever it's called.
      // `glow`: it lights itself. `px`: how wide it's drawn.
      picture: (w, h, { glow = 0, clear = false, px = 384 } = {}) => {
        const c = document.createElement('canvas');
        c.width = px; c.height = Math.round((px * h) / w);
        const map = new THREE.CanvasTexture(c);
        map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
        const mat = new THREE.MeshLambertMaterial({ map, transparent: clear, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}), polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
        terrainify(mat, { bridge: true });
        const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
        o.rotation.y = Math.PI; o.frustumCulled = false; o.raycast = () => {};
        own.push(() => { map.dispose(); mat.dispose(); o.geometry.dispose(); });
        return { o, mat, draw: (fn, ...args) => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height, ...args); map.needsUpdate = true; } };
      },
      // Light falling on them from what they're looking at: 0 for none.
      lit: (col, k) => {
        if (!lamp.length) ch.root.traverse((o) => { for (const mt of [].concat(o.material ?? [])) if (mt.emissive && !lamp.some((l) => l.mt === mt)) lamp.push({ mt, col: mt.emissive.clone(), k: mt.emissiveIntensity }); });
        for (const l of lamp) { l.mt.emissive.set(col); l.mt.emissiveIntensity = k; }
      },
      // Move them bodily (metres ahead and up, radians round), or out of sight: put right when the scene ends.
      // Lean them forward from the feet, in radians.
      lean(a) { ch.body.rotation.x = a; },
      place: (z, y, turn, seen = true, x = 0) => { ch.body.position.set(m(x), m(y), m(z)); ch.body.rotation.y = turn; ch.body.visible = seen; },
      // Turn something in the scene to their eyes (its front is +z).
      toEyes: (o) => { const h = ch.aimBones?.head; if (h) { h.getWorldPosition(eyes); eyes.y += m(0.08); o.lookAt(eyes); } },
      // Coming in still (`lead`). Where their head is in the world.
      get leading() { return !!leading; },
      headAt: (out) => (ch.aimBones?.head ?? ch.root).getWorldPosition(out),
      // Where their head is; how long the clip on now is.
      head: (out) => { const h = ch.aimBones?.head; return h ? kit.where(h, out) : out.set(0, 1.6, 0); },
      len: () => ch.actions[clip].getClip().duration,
      name, likeness: (photo) => likeness?.(photo) ?? null,
      // A sound that lasts until something in the scene (or the scene itself) ends it: .stop(seconds to fade).
      sustain: (name, opts) => { const s = sound(name, opts); if (s) own.push(() => s.stop(0.15)); return { stop: (fade) => s?.stop(fade) }; },
      loose: () => part(sight.loose, sight.words.loose),
      rnd: (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((seed % 10007) / 10007) * (b - a); },
      // Where a hand (or anything hung from the figure) is.
      where: (o, out) => { (sockets[o] ?? o).getWorldPosition(out); return root.worldToLocal(out); },
      once: (name, fn) => { if (!done[name] && ev[name] !== undefined && t >= ev[name]) { done[name] = true; fn(); } },
      // How high they are themselves, right under a point of the scene (null: nothing of them is there).
      topOf: (p) => {
        const from = root.localToWorld(new THREE.Vector3(p.x, p.y + 0.2, p.z)), ray = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0), 0, m(0.35)), on = [];
        ch.root.updateMatrixWorld(true);
        ch.body.traverse((o) => { if (o.isSkinnedMesh && o.visible) { o.computeBoundingSphere(); THREE.SkinnedMesh.prototype.raycast.call(o, ray, on); } });
        return on.length ? root.worldToLocal(on.reduce((a, b) => (a.distance < b.distance ? a : b)).point.clone()).y : null;
      },
      // Put something in a hand; let() takes it out again, back into the scene where it is.
      hold: (o, side = 'R') => { const h = new THREE.Group(); h.add(o); sockets[side].add(h); held.push(h); o.position.set(0, 0, 0); return h; },
      // Something on them that they aren't holding (their fingers stay as they are).
      wear: (o, side = 'R') => { const h = new THREE.Group(); h.add(o); (sockets[side].parent ?? sockets[side]).add(h); held.push(h); return h; },
      let: (h) => { const o = h.children[0], p = kit.where(h, new THREE.Vector3()); h.removeFromParent(); held.splice(held.indexOf(h), 1); root.add(o); o.position.copy(p); return o; },
      fling: (o, p, v, floor, spin, slow = 1) => { root.add(o); o.position.copy(p); flying.push({ o, v, floor, spin, slow, down: false }); },
      // A cord or a string between two points: line.set(a, b).
      line: (col, thick, sag = 0) => {
        const n = sag ? 5 : 1, geo = new THREE.BoxGeometry(thick, thick, 1), bits = [], A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3(), look = new THREE.Vector3(0, 0, 1);
        for (let k = 0; k < n; k++) { const b = new THREE.Mesh(geo, plain(col)); b.frustumCulled = false; b.raycast = () => {}; root.add(b); bits.push(b); }
        return { show(on) { for (const b of bits) b.visible = on; }, set(a, b, slack = sag) {
          const on = (u, out) => out.lerpVectors(a, b, u).addScaledVector(up, -slack * 4 * u * (1 - u));
          bits.forEach((bit, k) => {
            on(k / n, A); on((k + 1) / n, B);
            bit.position.lerpVectors(A, B, 0.5);
            way.subVectors(B, A);
            bit.scale.z = Math.max(1e-4, way.length() * 1.04);
            bit.quaternion.setFromUnitVectors(look, way.normalize());
          });
        } };
      },
    };
    const act = (ACTS[sight.act] ?? ACTS[id] ?? ACTS[TOWN[id] ? TOWN[id].act : id === CURSE.id ? CURSE.act : OFFERS[id].name])(kit);
    function tick(dt) {
      if (over) return;
      if (waiting && ch.oneShot?.name !== hold) ch.play(hold);       // (something cut in: a flinch)
      const os = !waiting && !leading && ch.oneShot?.name === clip ? ch.oneShot : null;
      t = os ? Math.max(t, os.action.time) : t + dt;
      for (const p of people) {
        p.ch.update(dt, {});
        const o = p.ch.oneShot;
        if (p.once && o?.name === p.once && (!p.loop || o.action.time < o.action.getClip().duration - 0.03)) continue;
        if (p.loop && o?.name !== p.loop) { p.once = null; p.ch.play(p.loop); }
      }
      root.updateMatrixWorld(true);
      ch.root.updateMatrixWorld(true);
      act(dt, t);
      if (over) return;
      tell();
      for (const f of flying) {
        if (f.down) continue;
        f.v.y -= G * f.slow * dt;
        f.v.x *= 1 - 0.9 * dt; f.v.z *= 1 - 0.9 * dt;
        f.o.position.addScaledVector(f.v, dt);
        f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt;
        if (f.o.position.y <= f.floor) {
          f.down = true;
          f.o.position.y = f.floor;
          f.o.rotation.set(f.flat ?? -Math.PI / 2, 0, f.o.rotation.y);       // flat on the ground, words up
        }
      }
      if (leading) { if (t >= leading.secs) { leading = null; play(queue.shift()); } return; }
      if (t >= ch.actions[clip].getClip().duration - 0.02) { tail += dt; if (waiting) return; if (hold) rest(); else if (queue.length) play(queue.shift()); else if (tail >= kit.tail) stop(); }
    }
    function tell() { for (const n of Object.keys(ev)) if (t >= ev[n] && !told.has(n)) { told.add(n); on(n); if (over) return; } }
    // The next clip of the same part.
    function play(to) {
      clip = to; t = 0; tail = 0; kit.clip = to;
      for (const k of Object.keys(done)) delete done[k];
      for (const k of Object.keys(ev)) delete ev[k];
      told.clear();
      Object.assign(ev, ch.events[to]);
      ch.play(to);
    }
    function stop() {
      if (over) return;
      over = true;
      for (const h of held) h.removeFromParent();
      root.removeFromParent();
      ch.body.position.set(0, 0, 0); ch.body.rotation.x = ch.body.rotation.y = 0; ch.body.visible = true;
      for (const f of own) f();
      for (const l of lamp) { l.mt.emissive.copy(l.col); l.mt.emissiveIntensity = l.k; }
    }
    // On to the hold: whatever was still to happen in the clip has happened (a tap can bring it here early).
    function rest() {
      if (over || waiting || !hold) return;
      t = ch.actions[clip].getClip().duration;
      act(0.2, t);
      waiting = true; kit.stage = 'hold';
      ch.play(hold);
    }
    // The rest of the scene: `stage` names it, `to` is its clip (or several, one after another), `answer` is what the rules said.
    function next(stage, to, answer) {
      if (over) return;
      rest();
      hold = null; waiting = false;
      kit.stage = stage; kit.answer = answer;
      queue = [].concat(to);
      play(queue.shift());
    }
    // Somewhere else, on a cut.
    function move(to, face) { root.position.copy(to); root.rotation.y = face; }
    if (lead) { ch.play(lead.clip); ch.oneShot.action.timeScale = lead.rate ?? 1; } else ch.play(clip);
    act(0, 0);
    return { tick, stop, rest, next, move, did: (name) => !!done[name] || (ev[name] !== undefined && t >= ev[name]), get held() { return waiting; }, get stage() { return kit.stage; }, root, get over() { return over; }, get t() { return t; }, sight };
  }
  // A part's words by themselves, to put on one that is on the board.
  function words(name, text) {
    const kind = WORDS[name], o = new THREE.Group(), geo = new THREE.PlaneGeometry(...kind.size);
    for (const [x, y, z, back, lean = 0] of kind.at) { const p = new THREE.Mesh(geo, wordsMat(text, name)); p.position.set(x, y, z); p.rotation.set(lean, back ? Math.PI : 0, 0); o.add(p); }
    return o;
  }
  return { start, ready, words };
}
