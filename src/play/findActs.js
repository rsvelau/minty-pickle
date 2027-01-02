// How a clue is found (findSights.js): acts as in eventActs.js. `out.clue` is the clue itself, for as long as the scene
// lasts (render/discoveries.js stage()): `show` is what its picture lets the act set. What they face is straight ahead of
// them in the scene's frame; they walk up to it, or along it from their left to their right (-x). A clue with a beat of its
// own (`show.beat`, seconds into it) does it here when the act says, and stays on the board afterwards.
import * as THREE from 'three';
import { fade, halo, softBall } from './softLight.js';
import { PACE, leadOf, paceOf } from './findSights.js';
import { wardFalls } from '../render/clues/tornWards.js';

const clamp = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => { const k = clamp(u); return k * k * (3 - 2 * k); };
const over = (t, a, b) => ease((t - a) / Math.max(0.01, b - a));
const blink = (t, at, len) => over(t, at, at + len * 0.4) - over(t, at + len * 0.55, at + len);

// A flashlight in their left hand, and its light in the air: aim(at, turn, k), `k` of the way from the ground ahead of someone
// turned `turn` to `at` (the scene's frame), where it is brighter.
const LENS = 0.14;      // metres from the hand to the glass of it
// Where it falls on the ground, a pool. `size`: of the glare off its glass.
function light(kit, size = 1) {
  const o = kit.gear(kit.sight.gear), up = new THREE.Vector3(0, 1, 0), hand = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3();
  if (o) kit.hold(o, 'L');
  const cone = kit.glow(fade(new THREE.CylinderGeometry(0.24, 0.022, 1, 20, 6, true).translate(0, 0.5, 0), (x, y) => (1 - y) ** 1.6), 0xffe9c0);
  const lens = halo(kit.glow(softBall(0.11), 0xfff0d0), 0.11), q = new THREE.Quaternion(), world = new THREE.Vector3();
  const pool = kit.glow(fade(new THREE.CircleGeometry(0.62, 28).rotateX(-Math.PI / 2), (x, y, z) => Math.max(0, 1 - Math.hypot(x, z) / 0.62) ** 1.5), 0xffe9c0);
  Object.assign(pool.material, { polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -40 });
  lens.scale.multiplyScalar(size);
  kit.root.add(cone, lens, pool);
  return (at, turn, k, thin = 1, lit = 1) => {      // (`thin`: how much of it hangs in the air; `lit`: 0, it's off)
    kit.where('L', hand);
    way.set(hand.x + Math.sin(turn) * 2.1, 0.05, hand.z + Math.cos(turn) * 2.1);
    if (at) way.lerp(to.copy(at), k);
    way.sub(hand);
    const far = Math.max(0.1, way.length() - LENS);
    cone.quaternion.setFromUnitVectors(up, way.normalize());
    // The flashlight points where its light goes, however the clip has the hand.
    if (o) { world.copy(way).applyQuaternion(kit.root.getWorldQuaternion(q)); o.quaternion.copy(o.parent.getWorldQuaternion(q).invert()).multiply(q.setFromUnitVectors(up, world)); }
    cone.position.copy(hand).addScaledVector(way, LENS);
    cone.scale.set(1, far, 1);
    lens.position.copy(cone.position);
    pool.visible = !!at && at.y < 0.12 && k > 0.01;
    if (pool.visible) { pool.position.set(at.x, 0.03, at.z); pool.rotation.y = Math.atan2(at.x - hand.x, at.z - hand.z); pool.scale.set(1, 1, 1.25); pool.material.opacity = 0.16 * k; }
    lens.material.opacity = (0.55 + 0.3 * k) * size * lit;
    cone.material.opacity = (0.06 + 0.12 * k) * thin * lit;
  };
}

// Walking in: how far they still have to come, and (along a wall, from their left, or `back` along it from their right) round to what they face between `turn` and `face`.
// Returns how far they are turned.
function come(kit, t, back = 0) {
  const { sight, ev } = kit, lead = kit.out.lead ?? leadOf(sight, kit.short()), left = kit.leading ? lead * paceOf(sight) * (1 - clamp(t / lead)) : 0;
  if (sight.walk === 'up') { kit.place(-left - back, kit.out.clue.rise?.(kit.out.clue.stop.x, kit.out.clue.stop.z + left + back) ?? 0, 0); return 0; }
  const way = sight.walk === 'back' ? -1 : 1, turned = -way * Math.PI / 2 * (1 - (kit.leading ? 0 : over(t, ev.turn, ev.face)));
  kit.place(-back, 0, turned, true, way * left);
  return turned;
}

// Giant Pawprints: a hand over one of them; and the next, with nobody in it.
function findPaws(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), off = new THREE.Vector3();
  // The prints from where they are: [to their left, ahead].
  const here = ([along, right]) => [stop.x - right, along + stop.z], [px, pz] = here(show.prints[stop.print]), [nx, nz] = here(show.last);
  let beat = null;
  show.beat = 0;
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.5 * over(t, ev.up, ev.up + 0.45);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    kit.once('press', () => { kit.sound('monster-step', { gain: 0.55, rate: 0.75 }); });
    kit.once('water', () => { kit.sound('splash', { gain: 0.3, rate: 0.7 }); });
    kit.once('up', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    // It sinks in as something steps there, and the water comes into it.
    show.beat = t < ev.press ? 0 : Math.min(7.5, 2 + (t - ev.press) * 1.3);
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    // The light: on the print under their hand; on the new one; then past it, for whatever is there.
    const k = over(t, ev.see, ev.kneel), on = over(t, ev.press + 0.12, ev.press + 0.45), past = over(t, ev.search, ev.search + 0.5), sway = Math.sin((t - ev.search) * 2.4) * past;
    beam.set(px, 0.04, pz).lerp(off.set(nx, 0.04, nz), on).lerp(off.set(nx + sway * 1.3, 0.5, nz + 2.6), past);
    torch(beam, 0, k);
    show.light(beam.z - stop.z, stop.x - beam.x, 1.6 * k);
    kit.lit(0xbfd0e0, 0.004 * k);
  };
}

// Drag Marks to the Water: a hand in the furrow, and the water rises in it, with nothing to make it.
function findDrag(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), off = new THREE.Vector3();
  const [along, right] = show.prints[stop.print], px = stop.x - right, pz = along + stop.z, far = show.last[0] + stop.z;
  let beat = null;
  show.beat = 0;
  return (dt, t) => {
    come(kit, t, kit.leading ? 0 : 0.45 * over(t, ev.up, ev.up + 0.45));
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('rise', () => { kit.sound('splash', { gain: 0.22, rate: 0.55 }); });
    kit.once('over', () => { kit.sound('splash', { gain: 0.35, rate: 0.9 }); kit.sound('atk-gasp', { gain: 0.7 }); });
    // Its water (dragMarks.js): up from 2 to 4.6, down from 6.4.
    show.beat = t < ev.rise ? 0 : Math.min(11, 2 + (t - ev.rise) * 2.05);
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    // The light: on the shoe, just past their hand; then along the furrows to where they go, and about there.
    const k = over(t, ev.see, ev.kneel), past = over(t, ev.up + 0.2, ev.search + 0.4), sway = Math.sin((t - ev.search) * 1.8) * over(t, ev.search, ev.search + 0.6);
    beam.set(px, 0.04, pz + 0.22).lerp(off.set(stop.x + sway * 0.8, 0.1, far + 0.4), past);
    torch(beam, 0, k);
    show.light(beam.z - stop.z, stop.x - beam.x, 1.5 * k);
    kit.lit(0xbfd0e0, 0.004 * k);
  };
}

// Offerings Licked Clean: the light goes to one corner of the room and another, quick; it finds the shrine, and stays; then sinks to
// what was set out before it, and the camera with it, slowly. Nobody touches anything.
function findShrine(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.7), beam = new THREE.Vector3(), wall = stop.z - 0.2, s = show.corner || 1;
  const here = ([x, y, z]) => new THREE.Vector3(stop.x - x, y, stop.z - z), shrine = here(show.shrine), food = here(show.food);
  // (The corner is close on one side of them; the other way the wall runs on.)
  const to = (way, y) => new THREE.Vector3(way * (way === -s ? 0.85 : 2.5), y, wall);
  const path = [[ev.see, to(1, 0.3)], [ev.dart1, to(1, 2.15)], [ev.dart2, to(-1, 2.2)], [ev.dart3, to(-1, 0.35)], [ev.dart4, to(1, 1.5)], [ev.shrine, shrine]];
  const patch = kit.glow(fade(new THREE.CircleGeometry(0.42, 26).rotateY(Math.PI), (x, y) => Math.max(0, 1 - Math.hypot(x, y) / 0.42) ** 1.4), 0xffe4b8);
  kit.root.add(patch);
  let beat = null;
  show.beat = 0; show.draw = ev.draw; show.zoom = 0;
  return (dt, t) => {
    come(kit, t);
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('shrine', () => { kit.sound('atk-gasp', { gain: 0.45 }); });
    kit.once('draw', () => { kit.sound('atk-draught', { gain: 0.35 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    const quick = kit.short() ? 0.12 : 0.22, k = over(t, 0, ev.see), down = over(t, ev.down, ev.food);
    beam.copy(path[0][1]);
    for (const [when, p] of path.slice(1)) beam.lerp(p, over(t, when, when + quick));
    beam.lerp(food, down);
    torch(beam, 0, k, 1 - 0.9 * over(t, ev.zoom, ev.food));     // (the camera goes in through it)
    // Its patch of light: on the walls while it searches; on the shrine; then what it is on is lit itself.
    const found = over(t, ev.shrine, ev.shrine + quick * 1.5);
    patch.position.copy(beam).setZ(Math.min(beam.z, wall) - 0.01); patch.material.opacity = 0.34 * k * (1 - found);
    show.light[0] = found * (1 - 0.8 * down); show.light[1] = 0.25 * found + 0.75 * down;
    show.zoom = over(t, ev.zoom, kit.len() - 0.15);
    kit.lit(0xe8a860, 0.008 + 0.014 * found);
  };
}

// A Hollow Body: a hand on the sleeper's shoulder, and it dents. The covers drawn down; the light put to the split, and the whole of it
// shines like a paper lantern, with nobody in it. The light comes away, and it folds in on itself.
function findHollow(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), K = show.K, beam = new THREE.Vector3(), hand = new THREE.Vector3();
  const here = ([x, y, z]) => new THREE.Vector3(stop.x - x, y, stop.z - z), sleeper = here(show.sleeper), tear = here(show.tear), foot = sleeper.clone().setX(sleeper.x - 1.2 * K);
  let beat = null;
  Object.assign(show, { beat: 0, gone: 0, press: 0, drawn: 0, lit: 0, zoom: 0 });
  return (dt, t) => {
    come(kit, t);
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('touch', () => { kit.sound('rustle', { gain: 0.5 }); });
    kit.once('press', () => { kit.sound('husk-dent', { gain: 0.8 }); beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('grab', () => { kit.sound('rustle', { gain: 1 }); });
    kit.once('away', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    kit.once('fall', () => { kit.sound('husk-fold', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // The dent is where the hand was; the covers come with it (its wrist goes from -0.44 to 0.04 along the bed).
    kit.where('R', hand);
    const hx = (stop.x - hand.x) / K, hz = (stop.z - hand.z) / K - show.Z;
    if (t < ev.press) { show.at[0] = hx; show.at[1] = Math.max(-0.05, Math.min(0.08, hz)); }
    show.press = over(t, ev.touch, ev.press);
    if (t >= ev.grab && t < ev.away) show.drawn = Math.max(show.drawn, Math.min(1, (hx + 0.44) / 0.48));
    show.drawn = Math.max(show.drawn, over(t, ev.drawn - 0.1, ev.drawn + 0.3));      // (all the way, though a slow machine missed the hand)
    show.lit = over(t, ev.drawn + 0.1, ev.lit) * (1 - over(t, ev.away, ev.away + 0.35));
    show.gone = over(t, ev.fall, ev.flat);
    beam.copy(foot).lerp(sleeper, over(t, ev.see, ev.touch - 0.1)).lerp(tear, over(t, ev.grab, ev.drawn));
    const k = over(t, 0, ev.see);
    show.light[0] = (stop.x - beam.x) / K; show.light[1] = (stop.z - beam.z) / K - show.Z; show.light[2] = 0.55 * k;
    show.zoom = 0.85 * over(t, ev.grab + 0.2, ev.lit);
    torch(beam, 0, k, 1 - 0.8 * over(t, ev.drawn, ev.lit));
    kit.lit(0xe8d0a8, 0.008 * k);
  };
}

// A Shadow With No Owner (the designer's scene, 2026-12-31): into a dark room; an old lantern lit; an arm's shadow on the wall. The flame
// goes slowly up it to the head, which is in profile. It goes out, and comes on, and the head is looking at them. The lantern falls;
// they back off, looking about them, and go.
function findShadow(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, hand = new THREE.Vector3(), lead = out.lead ?? leadOf(kit.sight, kit.short()), side = stop.x > 0 ? 1 : -1;
  let beat = null, from = null;
  Object.assign(show, { beat: 0, lit: 0, front: 0, dim: 1, zoom: 0, reach: 0, bright: 5, tight: 5 });
  // Where the clue has a thing that is here.
  const there = (v) => [stop.x - v.x, v.y, stop.z - v.z];
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.95 * over(t, ev.drop, ev.look + 0.55), go = kit.leading ? 0 : clamp((t - ev.leave) / (kit.len() - ev.leave)), away = go * go * 1.6;
    kit.place((kit.leading ? -lead * PACE * (1 - clamp(t / lead)) : 0) - back - away * 0.8, 0, kit.leading ? 0 : -2.3 * side * over(t, ev.leave - 0.15, ev.leave + 0.35), true, -away * 0.75 * side);
    // In their hand, hanging straight; and when they let go of it, down on its side, one bounce, and there it stays.
    kit.where('L', hand);
    const [x, y, z] = there(hand);
    if (kit.leading || t < ev.drop) show.lamp = [x, y - 0.03, z, 0, 0, 0.09 * Math.sin((kit.leading ? t : t + lead) * 4.2)];
    else {
      from ??= [x, y, z, 0, 0, 0.1];
      const { at, turn } = show.rests, to = [...at, ...turn], k = clamp((t - ev.drop) / (ev.floor - ev.drop)), after = Math.max(0, t - ev.floor), hop = 0.09 * Math.abs(Math.sin(after * 8)) * Math.exp(-after * 5);
      show.lamp = to.map((v, i) => (i === 1 ? from[1] + (v - from[1]) * k * k + hop : from[i] + (v - from[i]) * k) + (i === 5 ? 0.5 * hop : 0));
    }
    if (kit.leading) { kit.lit(0, 0); return; }
    show.beat = t;
    kit.once('light', () => { kit.sound('lamp-light', { gain: 0.9 }); });
    kit.once('arm', () => { beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('out', () => { kit.sound('lamp-dip', { gain: 0.8 }); });
    kit.once('on', () => { kit.sound('atk-gasp', { gain: 1 }); });
    kit.once('floor', () => { kit.sound('lamp-drop', { gain: 1 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // It takes a moment to catch; it goes out; it is on again; the fall nearly kills it.
    const catching = over(t, ev.light, ev.light + 0.5) * (1 - 0.7 * blink(t, ev.light + 0.18, 0.22)), dead = over(t, ev.out, ev.out + 0.07) * (1 - over(t, ev.on - 0.03, ev.on + 0.04)) - 0.35 * blink(t, ev.out + 0.1, 0.09);
    show.lit = catching * (1 - Math.max(0, dead)) * (1 - 0.8 * blink(t, ev.floor - 0.02, 0.3));
    show.front = t > (ev.out + ev.on) / 2 ? 1 : 0;
    // On the floor it lights the wall from below, all the way up.
    show.reach = over(t, ev.floor - 0.1, ev.floor + 0.25);
    show.bright = 5 + 7 * show.reach;
    show.dim = 1 - 0.16 * show.reach;
    // With the light: at the arm, up to the head; and out again as they back into the picture.
    const up = over(t, ev.pan, ev.head);
    show.tight = 6 - 3 * up;
    const near = over(t, ev.arm - 0.2, ev.pan + 0.2);
    show.close.at[1] = 0.98 + 0.62 * up; show.close.from[1] = 1.2 + 0.42 * up; show.close.from[2] = 1.5 - 0.2 * up;
    show.close.at[0] = show.man[0] + 0.27 - 0.13 * up; show.close.from[0] = show.man[0] + 0.3 - 0.62 * up;
    show.zoom = 0.9 * near * (1 - over(t, ev.floor - 0.12, ev.floor + 0.5));
    kit.lit(0xb86c34, 0.24 * show.lit * (1 - 0.35 * show.reach));
  };
}

// Frost That Won't Melt (the designer's scene, 2026-12-31): a clean window but for one print, and a little frost round it. They don't want
// to; they put a finger to it. It runs out from under their hand over the whole of the glass, and it is full of hands.
function findFrost(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.7), beam = new THREE.Vector3(), next = new THREE.Vector3(), mouth = new THREE.Vector3();
  const here = ([x, y, z], v = next) => v.set(stop.x - x, y, stop.z - z);
  const breaths = [0, 1, 2].map(() => { const o = halo(kit.glow(softBall(0.12), 0x9fb4c4), 0.12); kit.root.add(o); return { o, at: new THREE.Vector3(), n: -1 }; });
  let beat = null, all = 0;
  Object.assign(show, { beat: 0, melt: 0, spread: 0, zoom: 0, beam: [0, 0, 0] });
  return (dt, t) => {
    all += dt;
    come(kit, t, kit.leading ? 0 : 0.42 * over(t, ev.touch + 0.12, ev.touch + 0.85));
    // It is cold enough here to see them breathe, a yard from a lit stove.
    kit.head(mouth);
    breaths.forEach((b, i) => {
      const T = all / 1.5 - i / 3, n = Math.floor(T), u = T - n;
      if (n !== b.n) { b.n = n; b.at.copy(mouth).add(next.set(0, 0.02, 0.13)); }
      b.o.position.set(b.at.x + 0.03 * i, b.at.y + 0.1 * u, b.at.z + 0.17 * Math.sqrt(u)); b.o.scale.setScalar(0.35 + 0.9 * u); b.o.material.opacity = 0.15 * Math.min(1, u * 7) * (1 - u);
    });
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('reach', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('touch', () => { kit.sound('frost-spread', { gain: 1 }); });
    kit.once('pull', () => { kit.sound('atk-gasp', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    show.spread = clamp((t - ev.touch) / (ev.spread - ev.touch));
    show.zoom = 0.95 * over(t, ev.see + 0.15, ev.reach + 0.35) * (1 - over(t, ev.touch + 0.18, ev.touch + 0.95));
    // On the one print; and then up, and across, over all the rest.
    here(show.spot, beam).lerp(here(show.high), over(t, ev.touch + 0.4, ev.high)).lerp(here(show.over), over(t, ev.high + 0.1, ev.over));
    const k = over(t, 0, 0.3);
    show.beam = [stop.x - beam.x, beam.y, k * (0.75 + 0.35 * show.spread)];
    torch(beam, 0, k, 1 - 0.6 * show.zoom);
    kit.lit(0xd89860, 0.02 * k);
  };
}

// Barricaded From Inside: along the wall to the side of the wardrobe, and a shoulder to it. It rocks, and settles; again, and it goes.
// They go to the door it was keeping, and pull it open; and there is its other side. (A locked one doesn't open: it is seen from beyond.)
function findBarricade(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), hand = new THREE.Vector3(), on = new THREE.Vector3(), full = show.REST;
  // Where they are, across the doorway and out from it: at its side; after it, as it goes; at the door; and back, as it opens.
  const walk = [[stop.x, stop.z], [stop.x + 0.26, stop.z], [0.2, 0.86], show.locked ? [0.2, 0.86] : [0.52, 2.0]];
  const path = [[0, 1.2, 0.5], [0.2, 2.1, 0.4], [-0.3, 1.25, 0.6], [1.6, 0.35, 0.7], [0.42, 1.0, 0.1], [-0.3, 1.1, 0.62]].map((q) => new THREE.Vector3(...q));
  const puffs = [[0.7, 1.15, 0.5], [1.5, 1.2, 0.7], [2.2, 1.0, 0.6], [1.1, 0.7, 0.4]].map(([x, z, r]) => { const o = kit.glow(softBall(r), 0x8a7c66); o.position.set(stop.x - x, 0.12, stop.z - z); kit.root.add(o); return o; });
  let beat = null;
  Object.assign(show, { beat: 0, over: 0, flung: 0, dropped: 0, shift: 0, open: 0, shake: 0, zoom: 0, close: null, torch: [0, 0, 0, 0] });
  return (dt, t) => {
    if (kit.leading) { come(kit, t); torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('shove', () => { kit.sound('atk-budge-wood', { gain: 0.9 }); });
    kit.once('heave', () => { kit.sound('atk-slide-wood', { gain: 0.6 }); kit.sound('door-creak', { gain: 0.5 }); });
    kit.once('thud', () => { kit.sound('wardrobe-down', { gain: 1 }); });
    kit.once('grip', () => { beat = kit.sustain('heartbeat', { gain: 0.5 }); if (show.locked) kit.sound('atk-tug', { gain: 0.6 }); });
    kit.once('pull', () => { kit.sound(show.locked ? 'atk-tug' : 'door-creak', { gain: 0.9 }); });
    kit.once('seen', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // The wardrobe: a rock, and back; up onto its edge, and hanging there; and over.
    const rock = 0.075 * over(t, ev.shove, ev.shove + 0.2) * (1 - over(t, ev.shove + 0.25, ev.heave - 0.08)), up = 0.27 * over(t, ev.heave, ev.go), fall = clamp((t - ev.go) / (ev.thud - ev.go)) ** 2.4, since = t - ev.thud;
    show.over = since < 0 ? rock + up + (full - 0.27) * fall : full - 0.05 * Math.abs(Math.sin(since * 16)) * Math.exp(-since * 7);
    show.shift = 0.12 * over(t, ev.shove, ev.go);
    show.flung = clamp((t - ev.thud + 0.16) / 0.62); show.dropped = clamp((t - ev.thud - 0.12) / 0.5);
    show.shake = since < 0 ? 0 : Math.exp(-since * 6.5) + 0.35 * (since > 0.5 ? Math.exp(-(since - 0.5) * 9) : 0);
    puffs.forEach((o, i) => { const q = clamp((since - 0.03 * i) / 1.3); o.material.opacity = since > 0 ? 0.1 * over(q, 0, 0.12) * (1 - q) : 0; o.scale.setScalar(0.5 + 1.3 * Math.sqrt(q)); });
    // Where they are.
    const at = [...walk[0]]; [[ev.heave, ev.thud - 0.12], [ev.turn, ev.grip - 0.1], [ev.pull, ev.wide]].forEach(([a, b], i) => { const q = over(t, a, b); at[0] += (walk[i + 1][0] - at[0]) * q; at[1] += (walk[i + 1][1] - at[1]) * q; });
    const turn = -Math.PI / 2 * (1 - over(t, ev.turn, ev.grip - 0.2)) + (show.locked ? 0 : 0.6 * over(t, ev.pull + 0.3, ev.back));
    kit.place(stop.z - at[1], 0, turn, true, stop.x - at[0]);
    // The door, as far as their hand has it, and then on by its own weight.
    kit.where('R', hand);
    const hx = stop.x - hand.x + 0.6, hz = stop.z - hand.z - 0.15, held = clamp(Math.atan2(hz, hx) / 0.7) * 0.7;
    show.open = show.locked ? 0.012 * Math.max(0, Math.sin((t - ev.grip) * 24)) * (t > ev.grip && t < ev.back ? 1 : 0)
      : t < ev.pull ? 0 : Math.max(held * over(t, ev.pull, ev.pull + 0.15) * (1 - over(t, ev.let, ev.let + 0.2)), show.swing * over(t, ev.pull, ev.wide));
    on.copy(path[0]);
    [[0, 0.3], [0.35, ev.shove], [ev.go, ev.thud], [ev.turn + 0.1, ev.grip], [ev.let, ev.wide]].forEach(([a, b], i) => { if (i < 4 || !show.locked) on.lerp(path[i + 1], over(t, a, b)); });
    const k = over(t, 0, 0.25), far = show.locked && t > ev.back;
    // (From beyond, what light there is comes through the holes in it.)
    show.torch = far ? [0.06, 1.15, -0.32, 1.1] : [on.x, on.y, on.z, k];
    beam.set(stop.x - on.x, on.y, stop.z - on.z);
    show.close = show.beyond;
    show.zoom = show.locked ? (far ? 1 : 0) : 0.97 * over(t, ev.wide - 0.3, ev.look);
    torch(beam, 0, k, far ? 0.4 : 1 - 0.8 * show.zoom);
    kit.lit(0xd8c8b0, 0.006 * k);
  };
}

// A Doorway That Repeats: the door open, and somebody stands in there with their back turned. They go tense, ready for it, and so does
// that one, and the one beyond. The farthest room goes dark, then the next, and the door slams of itself. They snatch it open again:
// the ordinary room. (Designer, 2026-12-31: as if it had been a hallucination.) A locked door stays shut (the rules): they see it through a
// panel split out of it, and then the panel is whole.
// (What is in there is the room itself, drawn again: render/clues/repeatingDoor.js. So nobody in it needs to be acted.)
function findRepeat(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), hand = new THREE.Vector3(), on = new THREE.Vector3(), here = [stop.x, stop.z];
  // Where they are: at the door; back with it as it opens; facing what's there; at the door again; back with it; and looking through.
  const walk = show.locked ? [here, [0.12, 0.95], [0.16, 1.2], [0.36, 0.95], [0.4, 1.05], [0.3, 1.15]] : [here, [0.62, 1.95], [0.58, 1.6], here, [0.62, 1.95], [0.5, 1.6]];
  const moves = [[ev.pull, ev.let + 0.15], [ev.let + 0.25, ev.see + 0.35], [ev.shut + 0.2, ev.grab], [ev.yank, ev.wide], [ev.wide + 0.25, ev.ease]];
  let beat = null;
  Object.assign(show, { beat: 0, open: 0, gone: false, lights: [1, 1, 1], torch: 0, shake: 0, zoom: 0, close: null });
  return (dt, t) => {
    if (kit.leading) { come(kit, t); torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('pull', () => { kit.sound(show.locked ? 'atk-tug' : 'door-creak', { gain: 0.9 }); });
    kit.once('see', () => { kit.sound('atk-gasp', { gain: 0.5 }); beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    kit.once('shut', () => { kit.sound('door-bash', { gain: 1 }); });
    kit.once('yank', () => { kit.sound('atk-tug', { gain: 0.9 }); if (!show.locked) kit.sound('door-creak', { gain: 0.8, rate: 1.7 }); });
    if (t > ev.ease) beat?.stop(0.8);
    const at = [...walk[0]]; moves.forEach(([a, b], i) => { const q = over(t, a, b); at[0] += (walk[i + 1][0] - at[0]) * q; at[1] += (walk[i + 1][1] - at[1]) * q; });
    kit.place(stop.z - at[1], 0, show.locked ? 0 : 0.25 * (over(t, ev.pull, ev.let) * (1 - over(t, ev.let, ev.see)) + over(t, ev.yank, ev.wide) * (1 - over(t, ev.wide, ev.ease))), true, stop.x - at[0]);
    kit.where('R', hand);
    // The door: as far as their hand has it, and on by its own weight; shut by nobody; and open again, at a pull.
    const held = clamp(Math.atan2(stop.z - hand.z - 0.15, stop.x - hand.x + 0.6) / 0.8) * 0.8;
    const pulled = (from, let_, to) => (t < from ? 0 : Math.max(held * over(t, from, from + 0.1) * (1 - over(t, let_, let_ + 0.2)), show.swing * over(t, from, to)));
    show.open = show.locked ? 0 : t < ev.shut ? pulled(ev.pull, ev.let, ev.see) * (1 - clamp((t - ev.slam) / (ev.shut - ev.slam)) ** 2) : pulled(ev.yank, ev.yank + 0.2, ev.wide);
    show.gone = t >= ev.shut;
    // The rooms go dark, the farthest first; each flickers once as it goes.
    show.lights = [ev.third, ev.second, ev.first].map((e) => { const q = t - e; return q < 0 ? 1 : q < 0.06 ? 0.15 : q < 0.13 ? 0.7 : 0.0; });
    const since = t - ev.shut; show.shake = since < 0 ? 0 : 0.6 * Math.exp(-since * 7);
    const inside = show.locked && t > ev.see - 0.15 && t < ev.shut;
    // (Their light goes with it, a moment, when it slams.)
    const k = over(t, 0, 0.3) * (since > 0 && since < 0.09 ? 0.25 : 1), deep = show.locked ? 0.1 : -1.6;
    on.set(0.3, 1.0, 0.1).lerp(beam.set(0, 1.15, deep), over(t, ev.let, ev.see)).lerp(beam.set(0.15, 1.1, 0.1), over(t, ev.slam, ev.shut)).lerp(beam.set(-0.25, 0.9, deep), over(t, ev.yank + 0.1, ev.wide)).lerp(beam.set(0.35, 1.2, deep), over(t, ev.wide + 0.2, ev.ease + 0.3));
    show.torch = k * (0.5 + 0.5 * over(t, ev.slam, ev.shut));
    show.close = show.beyond; show.zoom = show.locked ? (inside ? 1 : 0) : 0.96 * over(t, ev.pull + 0.1, ev.see + 0.2);
    torch(beam.set(stop.x - on.x, on.y, stop.z - on.z), 0, k, inside ? 0 : 0.45);
    kit.lit(0xd8c8b0, 0.006 * k);
  };
}

// Knotted Bedsheets: a hand to one of the cuffs, and it shuts on it, and every braid on the bed draws in. They tear loose; and
// the light finds the hollow under the knot.
function findKnots(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), K = show.K, beam = new THREE.Vector3(), hand = new THREE.Vector3();
  const here = ([x, y, z]) => new THREE.Vector3(stop.x - x, y, stop.z - z), feet = here(show.feet), cuff = here(show.cuff), chest = here(show.chest), rest = [...show.at];
  let beat = null;
  Object.assign(show, { beat: 0, tight: 0, held: 0, zoom: 0 });
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.35 * over(t, ev.free + 0.1, ev.up + 0.3);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('kneel', () => { kit.sound('rustle', { gain: 0.35, rate: 0.8 }); });
    kit.once('take', () => { kit.sound('rustle', { gain: 0.6 }); });
    kit.once('shut', () => { kit.sound('sheets-shut', { gain: 1 }); kit.sound('atk-gasp', { gain: 0.7 }); beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    kit.once('free', () => { kit.sound('sheets-tear', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // The cuff goes with their wrist from when it is lifted till it is torn off, and then snaps back.
    kit.where('R', hand);
    show.held = over(t, ev.take, ev.take + 0.2) * (1 - over(t, ev.free, ev.free + 0.14));
    if (t < ev.free) { show.at[0] = (stop.x - hand.x) / K; show.at[1] = hand.y / K; show.at[2] = (stop.z - hand.z) / K - show.Z; } else if (show.held === 0) show.at.splice(0, 3, ...rest);
    show.tight = over(t, ev.shut, ev.shut + 0.22);
    beam.copy(feet).lerp(cuff, over(t, ev.see, ev.kneel)).lerp(chest, over(t, ev.up, ev.look));
    const k = over(t, 0, ev.see);
    show.light(stop.x - beam.x, stop.z - beam.z, 0.6 * k);
    show.zoom = 0.8 * over(t, ev.look - 0.3, kit.len() - 0.3);
    torch(beam, 0, k);
    kit.lit(0xd8c8b0, 0.006 * k);
  };
}

// Flies at a Sealed Door: a hand out to it, and it comes off the door at them; and what it was on.
const FLOWN = 3.9;       // sealedFlies.js: seconds till the last of them is gone
function findFlies(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.5), beam = new THREE.Vector3(), to = new THREE.Vector3(), deep = stop.z - show.out;
  const on = ([x, y], v) => v.set(stop.x - x, y, deep);
  Object.assign(show, { beat: 0, zoom: 0 });
  let hum = null, beat = null;
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.45 * over(t, ev.rise + 0.05, ev.over + 0.4);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('see', () => { hum = kit.sustain('flies-on', { gain: 0.6 }); });
    kit.once('rise', () => { hum?.stop(0.2); kit.sound('flies-rise', { gain: 1 }); });
    kit.once('over', () => { kit.sound('atk-gasp', { gain: 0.7 }); });
    kit.once('look', () => { beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    show.beat = t < ev.rise ? 0 : (t - ev.rise) / (kit.len() - 0.3 - ev.rise) * FLOWN;
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    const k = over(t, 0, ev.see + 0.15), wild = over(t, ev.rise, ev.rise + 0.15) * (1 - over(t, ev.thin, ev.look));
    on(show.on, beam).lerp(on(show.hands, to), over(t, ev.reach - 0.3, ev.reach)).lerp(on(show.on, to), over(t, ev.over, ev.thin)).lerp(on(show.hands, to), over(t, ev.thin, ev.thin + 0.4)).lerp(on(show.on, to), over(t, ev.look - 0.4, ev.look));
    const low = over(t, ev.look + 0.1, ev.look + 0.6);      // (and down, to what lies where they sat)
    beam.lerp(to.set(stop.x - show.roll[0], show.roll[1], stop.z - show.roll[2]), low);
    beam.x += wild * 0.45 * Math.sin(t * 9); beam.y += wild * 0.4 * Math.sin(t * 7 + 1); beam.z += back;
    torch(beam, 0, k);
    show.light(stop.x - beam.x, beam.y, k * (1 - 0.55 * low));
    show.zoom = 0.75 * over(t, ev.look - 0.2, kit.len() - 0.2);
    kit.lit(0xd8c8b0, 0.004 * k);
  };
}

// Coffin Under the Floorboards: the light along the earth to the hole, and down into it; and the board under their hand gives.
function findSoil(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r], v) => v.set(stop.x - r, 0.03, a + stop.z), [near, foot, head] = show.body;
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 0 });
  return (dt, t) => {
    come(kit, t);
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('touch', () => { kit.sound('soil-press', { gain: 0.6 }); });
    kit.once('gives', () => { kit.sound('soil-gives', { gain: 0.95 }); });
    kit.once('back', () => { kit.sound('atk-gasp', { gain: 0.7 }); });
    show.beat = Math.max(0, t - ev.gives);
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    const k = over(t, 0, ev.see + 0.1);
    on(near, beam).lerp(on(foot, to), over(t, ev.see + 0.2, ev.kneel)).lerp(on(head, to), over(t, ev.touch, ev.gives - 0.15)).lerp(on([0.02, 0], to), 0.6 * over(t, ev.gives, ev.up));
    torch(beam, 0, k, 1 - 0.55 * over(t, ev.kneel, ev.look));
    show.light(beam.z - stop.z, stop.x - beam.x, 1.5 * k);
    show.zoom = over(t, ev.kneel - 0.1, ev.look + 0.2) * (1 - over(t, ev.back, ev.still + 0.3));
    kit.lit(0xe0d0b0, 0.005 * k);
  };
}

// Roots Grown Overnight: trudging on in the dark; the light put on, on what is ahead. It goes out along one of them, to its end, which is moving.
function findRoots(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r, y], v) => v.set(stop.x - r, y, a + stop.z);
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 0 });
  return (dt, t) => {
    come(kit, t);
    kit.lean(kit.leading ? 0.13 : 0.13 * (1 - over(t, 0, 0.35)));      // (head down, leaning into it)
    show.dim = kit.leading || t < ev.on ? 0.52 : 0;      // (next to nothing to be seen, till the light is on)
    if (kit.leading) { torch(null, 0, 0, 0, 0); return; }
    show.beat = t;
    kit.once('on', () => { kit.sound('light-on', { gain: 0.7 }); });
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    for (const k of ['creep1', 'creep2', 'creep3']) kit.once(k, () => { kit.sound('roots-creep', { gain: 0.6 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    const lit = t < ev.on ? 0 : 1, far = over(t, ev.along, ev.tip), sway = 0.06 * Math.sin(t * 2.1);
    on(show.out(0), beam).lerp(on(show.out(far), to), lit);
    beam.x += sway * (1 - far);
    torch(beam, 0, lit, 1 - 0.55 * show.zoom, lit);
    show.light(beam.z - stop.z, stop.x - beam.x, beam.y, (1.8 + 1.6 * show.zoom) * lit);
    const end = show.out(1), side = Math.sign(end[1]) || 1;
    // (From past the end of it, low, with them behind it.)
    show.close.at = [end[1] - 0.6 * side, 0.62, 0.35 - end[0]]; show.close.from = [end[1] + 0.6 * side, 0.95, -1.4 - end[0]];
    show.zoom = over(t, ev.along + 0.1, ev.tip + 0.4);
    kit.lit(0xe0d0b0, 0.005 * lit);
  };
}

// A Child's Shoe: their fingers on the laces, still tied; the light goes up, and across, and there are others, wherever it
// falls (childShoe.js). Back to the one by their hand; they get up, and light the same ground again: they all stand there still.
function findShoe(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = (a, r, v) => v.set(stop.x - r, 0.05, a + stop.z), [sa, sr] = show.shoe, palm = new THREE.Vector3();
  let beat = null, dx = 0, dz = 0;
  Object.assign(show, { beat: 0, zoom: 0, seen: 0, found: -9 });
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.4 * over(t, ev.up, ev.up + 0.5);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); show.light(sa, sr, 0); return; }
    // (No two of them are built alike: each kneels where it is the shoe that their own hand comes down on.)
    if (t > ev.see && t < ev.raise) {
      const k = Math.min(1, dt * 7), near = (v, by) => Math.max(-0.22, Math.min(0.22, v + by * k));
      kit.where('R', palm); dx = near(dx, stop.x - sr - palm.x); dz = near(dz, sa - 0.02 + stop.z - palm.z);
    }
    kit.place(dz - back, 0, 0, true, dx);
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    kit.once('touch', () => { kit.sound('atk-press', { gain: 0.2 }); });
    kit.once('others', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    const k = over(t, ev.see, ev.kneel), up = over(t, ev.raise, ev.others), down = over(t, ev.back, ev.back + 0.35), again = over(t, ev.again, ev.again + 0.45);
    // (Out past the shoe; across, from one side of them to the other.)
    const side = t < ev.again ? mix3(-0.5, 0.95, over(t, ev.others, ev.back - 0.15)) : mix3(0.7, -0.55, over(t, ev.again + 0.4, ev.bare));
    on(sa, sr, beam).lerp(on(show.far, sr + side, to), up * (1 - down) + again);
    torch(beam, 0, k, 0.8);
    show.light(beam.z - stop.z, stop.x - beam.x, 1.9 * k, 0.55 + 0.55 * (up * (1 - down) + again));
    // (What the light has been over stays: `found` is how far across it has come, and by the last look it has come to them all.)
    show.seen = up;
    if (t > ev.others) show.found = Math.max(show.found, sr + Math.min(side, t < ev.again ? 0.95 : 9) + 3 * over(t, ev.back - 0.3, ev.back + 0.3));
    // (Down by the shoe with them, and along the ground past it; and back as they get up.)
    show.close.at = [sr + 0.1, 0.2, -sa - 0.45]; show.close.from = [sr + 1.05, 0.62, -sa + 0.72];
    show.zoom = 0.9 * over(t, ev.see + 0.3, ev.touch) * (1 - over(t, ev.up - 0.1, ev.again + 0.2));
    kit.lit(0xe0d0b0, 0.004 * k);
  };
}
const mix3 = (a, b, u) => a + (b - a) * u;

// Blood With No Body: the light comes in along the trail to where they lay, and a drop comes down on the chest. Their hand over the
// place where a hand lay; the next lands on it. They look at it, and up, and the light with them, slowly: nothing, as high as
// it goes. Then one gathers there, out of nothing, in the light, and falls (woundlessBlood.js).
// A drop that has come down on something: a low round of it, and what it threw out.
function splat(r) {
  const g = new THREE.SphereGeometry(r, 18, 6), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.3 * Math.sin(a * 5 + 1) * Math.sin(a * 2 + 0.6) + 0.12 * Math.sin(a * 9); p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.3, p.getZ(i) * k * 1.15); }
  g.computeVertexNormals(); return g;
}
function findNobody(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3(), palm = new THREE.Vector3();
  const on = (a, r, v, y = 0.05) => v.set(stop.x - r, y, a + stop.z), [chest, hand, head] = show.drips, fall = (h) => Math.sqrt(2 * h / 9.8);
  const spot = kit.shape(splat(0.017), 0x6a070c, { glow: 0.25 }), at = new THREE.Vector3(), q = new THREE.Quaternion();
  spot.visible = false; const worn = kit.wear(spot, 'R');
  // The middle of their hand: on from the wrist's end of it, the way the fingers go.
  const middle = (v) => { kit.where('R', v); worn.updateWorldMatrix(true, false); at.set(0, 1, 0).transformDirection(worn.matrixWorld); kit.root.getWorldQuaternion(q).invert(); return v.addScaledVector(at.applyQuaternion(q), 0.085); };
  let beat = null, dx = 0, dz = 0, wet = false, top = 0.045;
  Object.assign(show, { beat: 0, zoom: 0, drop: null });
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.45 * over(t, ev.go + 0.25, ev.go + 0.75);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); show.light(chest[0], chest[1], 0); return; }
    // (No two of them are built alike: each comes down where it is the hand's place that their own is over.)
    middle(palm);      // (as they would be without it: come() has just put them there)
    if (t > ev.see && t < ev.over) {
      const k = Math.min(1, dt * 7), near = (v, by) => v + (Math.max(-0.25, Math.min(0.25, by)) - v) * k;
      dx = near(dx, stop.x - hand[1] - palm.x); dz = near(dz, hand[0] + stop.z - palm.z);
    }
    kit.place(dz - back, 0, 0, true, dx);
    middle(palm);
    show.beat = t;
    kit.once('over', () => { const y = kit.topOf(palm); if (y !== null) top = Math.max(0, Math.min(0.08, y - palm.y)); });      // (the back of their hand)
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    kit.once('one', () => { kit.sound('blood-drip', { gain: 0.8 }); });
    kit.once('hit', () => { kit.sound('blood-drip', { gain: 0.5, rate: 1.35 }); });
    kit.once('up', () => { beat?.stop(0.3); beat = kit.sustain('heartbeat', { gain: 0.55 }); });
    const lands = ev.next + show.gather + fall(show.air);
    if (!kit.short() && t > lands && !show.landed) { show.landed = true; kit.sound('blood-drip', { gain: 1 }); }
    kit.once('go', () => { kit.sound('atk-gasp', { gain: 0.5 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // The drops, each timed to come down when it is looked for: on the chest, on the back of their hand; and the last, from the start.
    if (t < ev.head) show.drop = { i: 0, age: t - ev.one + show.gather + fall(show.air) };
    else if (t < ev.look) show.drop = { i: 1, age: t - ev.hit + show.gather + fall(show.air - palm.y - top), hand: [palm.z - stop.z, stop.x - palm.x, palm.y + top] };
    else show.drop = { i: 0, age: t - ev.next };
    if (t >= ev.hit && !wet) {
      // (On whatever of the hand is uppermost, and it stays there as the hand turns.)
      wet = true; const h = spot.parent; kit.root.localToWorld(at.copy(palm).add(to.set(0, top, 0))); h.worldToLocal(at); spot.position.copy(at);
      spot.quaternion.copy(h.getWorldQuaternion(q).invert()); spot.visible = true;
    }
    // The light: along the way they were hauled, back to where they lay, to the head, to the hand; then up, as slowly as they dare.
    const k = over(t, ev.see, ev.see + 0.4), rise = over(t, ev.up, ev.air + 0.25), sway = Math.sin(t * 1.9) * 0.1 * rise * (1 - over(t, ev.next + 0.3, ev.next + 0.8));
    on(show.trail[0], show.trail[1] + 0.5, beam).lerp(on(head[0], head[1], to), over(t, ev.see, ev.head)).lerp(on(hand[0], hand[1], to), over(t, ev.head + 0.1, ev.kneel + 0.2));
    beam.lerp(on(chest[0], chest[1] + sway, to, show.air - 0.05), rise);
    torch(beam, 0, k, 1 - 0.35 * show.zoom);
    show.light(beam.z - stop.z, stop.x - beam.x, 1.5 * k * (1 - 0.8 * rise), rise);
    // A cut, in on the two hands; then down on the far side, low over the blood, looking up at them, and at what they are looking at.
    const look = over(t, ev.look + 0.1, ev.air + 0.1), low = (a, b) => a + (b - a) * look;
    const held = over(t, ev.look - 0.3, ev.look + 0.2);
    // (The camera can't look up: it stands as high as it has to.)
    const drop = Math.max(0, t - ev.next - show.gather), follow = over(drop, 0.06, fall(show.air) + 0.12);      // (and the camera goes down with the last of them)
    show.close.at = [low(hand[1] - 0.1, chest[1] + 0.12 - 0.95 * follow), low(0.3 + 0.6 * held, 1.7 - 1.38 * follow), -low(hand[0] - 0.05 - 0.15 * held, hand[0] + 0.25)];
    show.close.from = [low(hand[1] + 0.5, chest[1] + 1.05 - 0.5 * follow), low(1.3 - 0.1 * held, 1.5 + 0.35 * follow), -low(hand[0] + 0.6 + 0.5 * held, chest[0] + 2.2)];
    // (A phone is too narrow for the trail at the last: them and the shape, from higher up.)
    const { at: a, from: f } = show.close;
    show.closeTall = { at: [a[0] + 0.85 * follow, a[1], a[2]], from: [f[0] + 0.35 * follow, f[1] + 0.9 * follow, f[2] + 0.25 * follow] };      // (no farther: there may be a wall behind it)
    show.zoom = t < ev.kneel + 0.4 ? 0 : 1;
    kit.lit(0xe0d0b0, 0.004 * k);
  };
}

// Torn Open From Above: the light over the piece of roof, to the scrap on its nail. They take it in their fingers, and it closes on them. Then up, at where
// it came from (the ceiling's own hole: render/sceneShell.js), and out from under that.
function findSky(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3(), palm = new THREE.Vector3();
  const on = ([a, r, y = 0.05], v) => v.set(stop.x - r, y, a + stop.z), [low, high] = show.slab, [ta, tr, ty] = show.tip;
  const at = new THREE.Vector3(), q = new THREE.Quaternion(), hand = kit.wear(new THREE.Group(), 'R');
  const middle = (v) => { kit.where('R', v); hand.updateWorldMatrix(true, false); at.set(0, 1, 0).transformDirection(hand.matrixWorld); kit.root.getWorldQuaternion(q).invert(); return v.addScaledVector(at.applyQuaternion(q), 0.1); };
  const blend = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const roof = show.roof ?? 3.3;      // (a church's is a long way up)
  let beat = null, dx = 0, dz = 0;
  Object.assign(show, { beat: 0, zoom: 0, curl: 0, pull: 0, up: 0 });
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.62 * over(t, ev.go, ev.go + 0.7);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); show.light(0, 0, 0, 0); return; }
    // (No two are built alike: each stands where their own hand comes to it.)
    middle(palm);
    if (t > ev.see && t < ev.snatch) { const k = Math.min(1, dt * 7), near = (v, by) => v + (Math.max(-0.22, Math.min(0.22, by)) - v) * k; if (t > ev.touch - 0.5) { dx = near(dx, stop.x - tr - palm.x); dz = near(dz, ta - 0.07 + stop.z - palm.z); } }
    kit.place(dz - back, 0, 0, true, dx);
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    kit.once('touch', () => { kit.sound('atk-press', { gain: 0.15 }); });
    kit.once('curl', () => { kit.sound('rag-curl', { gain: 0.9 }); });
    kit.once('snatch', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('up', () => { beat?.stop(0.3); beat = kit.sustain('heartbeat', { gain: 0.55 }); kit.sound('roof-groan', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // (Its own spring, when it is let go: out after the hand, and back.)
    const free = Math.max(0, t - ev.snatch);
    show.curl = over(t, ev.curl, ev.snatch - 0.1) * (1 - 0.55 * over(t, ev.up + 0.3, ev.go + 1));
    show.pull = free > 0 ? Math.exp(-free * 2.6) * Math.cos(free * 9) : 0.25 * over(t, ev.touch, ev.curl);
    const k = over(t, ev.see, ev.see + 0.35), rise = over(t, ev.up - 0.1, ev.over), sway = 0.16 * Math.sin(t * 1.7) * rise;
    on(low, beam).lerp(on(high, to), over(t, ev.see + 0.1, ev.see + 0.6)).lerp(on(show.tip, to), over(t, ev.touch - 0.5, ev.touch));
    beam.lerp(on([show.hole[0] + 0.25, show.hole[1] - 0.45 + sway, roof - 0.05], to), rise);
    torch(beam, 0, k, 1 - 0.4 * show.zoom);
    show.light(beam.z - stop.z, stop.x - beam.x, beam.y, 1.5 * k);
    // In on the scrap and the hand; a cut, and from low on the far side of them, up past their face to the hole.
    show.up = t > ev.up + 0.2 && t < ev.go + 0.55 ? 1 : 0;
    const rising = over(t, ev.up + 0.2, ev.over + 0.3);
    if (show.up) Object.assign(show.close, { at: blend([tr - 0.3, 1.5, -ta + 0.1], [tr - 0.1, 2.3 + 0.35 * (roof - 3.3), -ta + 0.15], rising), from: [tr - 1.15, 0.5, -ta - 1.7] });
    else Object.assign(show.close, { at: [tr + 0.02, ty + 0.12, -ta + 0.1], from: [tr - 0.98, ty + 0.42, -ta + 0.12] });
    show.zoom = t > ev.go + 0.55 ? 0 : show.up ? 1 : over(t, ev.touch - 0.45, ev.touch + 0.1);
    kit.lit(0xb8c8f0, 0.006 * k);
  };
}

// Bones Picked Clean (the designer's own scene, 2027-01-01): the camera comes in ahead of them, on the front of them. They stop, and put the
// light to their feet: a bone, white, its end chewed off. Up from that, a second; a third; and the heap of them. The skull at the top of it rocks, and is still.
function findBones(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.5), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r, y = 0.05], v) => v.set(stop.x - r, y, a + stop.z), mid = (a, b, k) => a + (b - a) * k, blend = (A, B, k) => A.map((x, i) => mid(x, B[i], k));
  const [b1, b2, b3] = show.trail, [h1, h2, h3] = show.heap, spot = ([a, r, y]) => [r, y, -a], lead = out.lead ?? 1.5;
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 1, rocks: null });
  show.light(0, 0, 0, 0.3);
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.35 * over(t, ev.back, ev.back + 0.5);
    come(kit, t, back);
    // Ahead of them, and going with them, on their chest and face.
    const z = stop.z + (kit.leading ? lead * paceOf(kit.sight) * (1 - clamp(t / lead)) : 0);
    if (kit.leading || t < ev.feet) Object.assign(show.close, { at: [stop.x, 1.36, z], from: [stop.x + 0.2, 1.3, z - 1.45] });
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.3 }); });
    kit.once('feet', () => { kit.sound('bone-tick', { gain: 0.35 }); });
    kit.once('heap', () => { beat?.stop(0.3); beat = kit.sustain('heartbeat', { gain: 0.6 }); });
    kit.once('rock', () => { kit.sound('bone-tick', { gain: 1 }); });
    kit.once('back', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    show.rocks = Math.max(0, t - ev.rock);
    // The light: down to their feet; from bone to bone, staying on each; up over the heap, and onto the skull.
    const two = over(t, ev.second, ev.second + 0.4), three = over(t, ev.third, ev.third + 0.35), heap = over(t, ev.heap, ev.heap + 0.5), low = over(t, ev.heap + 0.7, ev.heap + 1.3), top = over(t, ev.rock - 0.15, ev.rock + 0.25);
    on(b1, beam).lerp(on(b2, to), two).lerp(on(b3, to), three).lerp(on(h1, to), heap).lerp(on(h2, to), low).lerp(on(h3, to), top);
    beam.x += 0.02 * Math.sin(t * 9) * heap; beam.y += 0.015 * Math.sin(t * 7.3) * heap;
    const k = over(t, ev.see, ev.see + 0.3);
    torch(beam, 0, k, 1 - heap);
    show.light(beam.z - stop.z, stop.x - beam.x, k, 0.3 + 0.25 * heap);
    show.dim = t < ev.feet ? 0 : 0.42;
    if (t < ev.feet) return;
    // A cut: over their shoulder, down at their feet; then it goes where the light goes, and past them, and in on the heap.
    const look = blend(blend(blend(spot(b1), spot(b2), two), spot(b3), three), [0, 0.3, -h1[0] + 0.1], heap), push = over(t, ev.heap, kit.len());
    const from = blend(blend(blend([stop.x + 0.72, 1.5, stop.z - 0.2], [stop.x + 0.62, 1.5, stop.z - 0.35], two), [stop.x + 0.42, 1.4, stop.z - 0.7], three), [stop.x + 0.2, 1.15, stop.z - 0.95], heap);
    Object.assign(show.close, { at: blend(look, [h3[1], h3[2] - 0.14, -h3[0]], push), from: blend(from, [0.16, 1.0, -h3[0] + 1.95], push) });
  };
}

// Spontaneous Combustion: a chair with its back to them, whole, and smoke going up from it, as from somebody sitting there with a cigarette.
// They put a hand on it, and lean over. From in front: nobody; what the fire left. Their light falls on the feet; and the embers brighten, as at a breath.
function findBurn(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.5), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r, y], v) => v.set(stop.x - r, y, a + stop.z), blend = (A, B, k) => A.map((x, i) => x + (B[i] - x) * k);
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 1, heat: 0.3 });
  show.light(0, 0, 0, 0.3);
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.42 * over(t, ev.back, ev.back + 0.4);
    come(kit, t, back);
    const k = kit.leading ? clamp(t / 0.6) : 1, inn = kit.leading ? 0 : over(t, ev.lean, ev.over), down = kit.leading ? 0 : over(t, ev.feet - 0.25, ev.feet + 0.2);
    // The light: on the back of it; over, and in; and from there to the floor in front.
    on([show.top[0] + 0.05, show.top[1] + 0.12, 0.72], beam).lerp(on(show.seat, to), inn).lerp(on(show.feet, to), down);
    torch(beam, 0, k, 1 - 0.6 * inn);
    show.light(beam.z - stop.z, stop.x - beam.x, k * (0.75 + 0.25 * inn), 0.3 + 0.2 * inn);
    if (kit.leading || t < ev.cut) { show.dim = 0.25; Object.assign(show.close, behind(kit.leading ? 0 : over(t, 0, ev.cut))); return; }
    show.beat = t;
    kit.once('cut', () => { beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    kit.once('back', () => { kit.sound('atk-gasp', { gain: 0.9 }); });
    kit.once('flare', () => { kit.sound('ember-breath', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    show.heat = 0.3 + 1.25 * over(t, ev.flare, ev.flare + 0.5) * (1 - over(t, ev.flare + 0.75, ev.flare + 1.5)) - 0.15 * over(t, ev.flare + 0.9, ev.flare + 1.5);
    show.dim = 0.42;
    kit.lit(0xff8a48, 0.004 + 0.012 * show.heat);      // (from under them)
    const low = over(t, ev.feet - 0.2, ev.feet + 0.75), push = over(t, ev.flare + 0.7, kit.len() + 0.2);      // (and in on the feet, to end)
    Object.assign(show.close, { at: blend(blend([0.02, 0.95, 0.25], [-0.08, 0.8, 0.05], low), [-0.36, 0.34, -0.24], push), from: blend(blend([-1.35, 1.2, -1.2], [-1.66, 0.62, -1.55], low), [-1.3, 0.55, -1.12], push) });
    // (A phone's narrow screen: more to where they stand.)
    const { at, from } = show.close, aside = 1 - 0.6 * push; show.closeTall = { at: [at[0] - 0.2 * aside, at[1], at[2] + 0.25 * aside], from: [from[0] - 0.1, from[1], from[2] - 0.05] };
  };
  // From behind it, them coming in on the left.
  function behind(k) { return { at: blend([0.05, 0.95, 0.65], [0.12, 0.98, 0.5], k), from: blend([2.1, 1.35, 2.5], [1.85, 1.35, 2.15], k) }; }
}

// One unbroken move of the camera through `keys` ([seconds, at, from], in order): it never stops on the way, and never jumps.
function glide(keys, c) {
  const n = keys.length, i = Math.max(0, Math.min(n - 2, keys.findLastIndex(([w]) => w <= c))), [w0] = keys[i], [w1] = keys[i + 1], h = w1 - w0, u = clamp((c - w0) / h);
  const of = (part) => keys[i][part].map((a, j) => {
    const b = keys[i + 1][part][j], speed = (q) => (q === 0 || q === n - 1 ? 0 : (keys[q + 1][part][j] - keys[q - 1][part][j]) / (keys[q + 1][0] - keys[q - 1][0]));
    return (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * h * speed(i) + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * h * speed(i + 1);
  });
  return { at: of(1), from: of(2) };
}
// A Dismantled Engine: over the side of a car with its lamps on, with the light: nothing in it. It is beside them, in heaps. Their light
// goes from one to the next: like with like. They go down to the pistons and put a hand out; the top one slides, and the hand comes back wet.
function findEngine(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r, y], v) => v.set(stop.x - r, y, a + stop.z), led = out.lead ?? leadOf(kit.sight, kit.short());
  // Where they go down to it: [right, along] of the clue.
  const DOWN = [0.36, 0.0], dx = stop.x - DOWN[0], dz = DOWN[1] + stop.z;
  // One shot: over the heaps, which are under it and out of sight, at the car; back and down, as they turn, to find them; and slowly in on the block.
  // (The short version plays the same, quicker: `q`.)
  const q = ev.up / 4.45, SHOT = [[-led, [-0.5, 1.0, -0.35], [2.0, 1.8, 0.75]], [0.9 * q, [-0.35, 0.92, -0.75], [1.75, 1.75, 0.35]], [3.1 * q, [0.8, 0.56, -0.3], [2.9, 1.95, 1.85]], [4.6 * q, [0.92, 0.64, -0.5], [2.85, 1.8, 1.75]], [6.1 * q, [1.2, 0.46, -1.0], [2.4, 1.4, 1.0]]];
  const TALL = [...SHOT.slice(0, 3), [4.6 * q, [1.0, 0.55, -0.55], [2.85, 1.8, 1.7]], [6.1 * q, [1.35, 0.42, -1.0], [2.5, 1.55, 1.0]]];      // (a phone held upright: further over, to have the block in)
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 1, slip: 0, lamps: 0.9 });
  return (dt, t) => {
    if (kit.leading) {
      const k = clamp(t / led);
      come(kit, t); torch(on(show.bay, beam), 0, 0.75 * k); show.light(show.bay[1], show.bay[0], 0.7 * k, 0.7); show.dim = 0.2;
      Object.assign(show.close, glide(SHOT, t - led)); show.closeTall = glide(TALL, t - led);
      return;
    }
    show.beat = t;
    const go = over(t, ev.turn, ev.face + 0.15), off = 0.5 * over(t, ev.up, ev.up + 0.45);
    kit.place(dz * go, 0, -Math.PI / 2 * over(t, ev.turn, ev.face), true, dx * go + off);
    kit.once('look', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('slip', () => { kit.sound('parts-slide', { gain: 0.9 }); });
    kit.once('wet', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.4);
    show.slip = over(t, ev.slip, ev.slip + 0.5); show.lamps = show.failing(t - ev.look);
    // The light: about the bay; over the heaps, one after another; on the pistons; and, from back there, on the block, and what has come out of it.
    const poke = Math.sin(t * 4.2) * 0.28 * (1 - over(t, ev.look, ev.turn)), block = over(t, ev.up + 0.3, ev.block);
    on([show.bay[0], show.bay[1] + poke, show.bay[2]], beam);
    show.heaps.forEach((h, i) => beam.lerp(on(h, to), over(t, ev.turn + 0.15 + i * 0.36, ev.turn + 0.4 + i * 0.36)));
    beam.lerp(on(show.pistons, to), over(t, ev.kneel - 0.1, ev.slip - 0.15)).lerp(on(show.block, to), block);
    torch(beam, 0, 1, 0.55);
    show.light(beam.z - stop.z, stop.x - beam.x, 0.85 - 0.2 * block, 0.7); show.dim = 0.25;
    kit.lit(0xffb765, 0.014 * show.lamps * over(t, ev.turn, ev.face));
    Object.assign(show.close, glide(SHOT, t)); show.closeTall = glide(TALL, t);
  };
}

// Pavement Cracked by Footsteps: up the line of them with the light, to the one with a bicycle under it. Its front wheel is still going
// round. They kneel, and stop it with their hand. Then the road cracks, by itself, from the crater to their knee; they are up and back from it,
// and their light goes along the line, as far as it reaches.
function findTread(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const on = ([a, r, y = 0.05], v) => v.set(stop.x - r, y, a + stop.z), led = out.lead ?? leadOf(kit.sight, kit.short()), [, first, hit, last] = show.craters;
  // One move: over the line of them, as they come; down and in to the wheel; and up and out again, till the whole line is in it. (`q`: the short version, quicker.)
  const q = ev.snatch / 3.25;
  const SHOT = [[-led, [-0.5, 0.95, -0.1], [2.6, 1.9, 1.9]], [0.7 * q, [-0.1, 0.9, -0.15], [2.1, 1.55, 1.7]], [2.5 * q, [0.08, 0.62, -0.1], [1.55, 1.2, 1.3]], [3.3 * q, [0.14, 0.6, -0.08], [1.6, 1.3, 1.35]], [4.7 * q, [0.25, 0.8, -0.1], [2.6, 2.0, 1.85]], [6.1 * q, [0.4, 0.78, -0.1], [3.1, 2.4, 2.1]]];
  const TALL = SHOT.map(([t, at, from], i) => { const l = [0.3, 0.2, 0.2, 0.2, 0.5, 0.62][i]; return [t, [at[0] - l, at[1], at[2]], [from[0] + 0.15 - l * 0.6, from[1] + 0.2, from[2] + 0.5]]; });      // (a phone held upright: further back, and more of them in it)
  const film = (c) => { Object.assign(show.close, glide(SHOT, c)); show.closeTall = glide(TALL, c); };
  // The wheel: how far round it is, `s` seconds after they came in sight of it. Slower and slower; and their hand.
  const free = (s) => 3.3 * s - 0.16 * s * s, turn = (t) => { const s = t + led, h = ev.touch + led, d = ev.still - ev.touch; return s < h ? free(s) : free(h) + (3.3 - 0.32 * h) * d / 2 * (1 - (1 - clamp((s - h) / d)) ** 2); };
  let beat = null, ticks = 0;
  Object.assign(show, { beat: 0, zoom: 1, spin: 0, run: 0 });
  return (dt, t) => {
    const c = kit.leading ? t - led : t; film(c); show.dim = 0.12;
    show.spin = turn(c); if (Math.floor(show.spin / Math.PI) > ticks) { ticks++; kit.sound('bone-tick', { gain: 0.5 }); }      // (it is buckled: it catches, twice a turn)
    if (kit.leading) { const k = clamp(t / led); come(kit, t); torch(on([first[0] + 0.2, first[1] + 0.3], beam), 0, 0.5 + 0.5 * k); show.light(beam.z - stop.z, stop.x - beam.x, 0.8 * k, 0.7); return; }
    show.beat = t;
    kit.place(-0.42 * over(t, ev.up - 0.05, ev.back), 0, 0);
    kit.once('kneel', () => { beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('crack', () => { kit.sound('atk-ground', { gain: 0.9 }); kit.sound('soil-gives', { gain: 0.5 }); });
    kit.once('snatch', () => { kit.sound('atk-gasp', { gain: 0.7 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.5);
    show.run = over(t, ev.crack, ev.crack + 0.4);
    // The light: on to the wheel; what it is the front of; the crack, as it comes; and away along the line.
    on([first[0] + 0.2, first[1] + 0.3], beam).lerp(on([show.wheel[0], show.wheel[1], show.wheel[2]], to), over(t, 0.1, ev.see + 0.1)).lerp(on([0.72, 0.28, 0.08], to), 0.6 * over(t, ev.see + 0.3, ev.kneel) * (1 - over(t, ev.kneel + 0.1, ev.touch)))
      .lerp(on(show.near, to), over(t, ev.crack + 0.05, ev.snatch + 0.15)).lerp(on([hit[0], hit[1] - 0.15], to), over(t, ev.up, ev.back)).lerp(on([last[0], last[1] + 0.1], to), over(t, ev.back, ev.ahead)).lerp(on([5.6, 0.1], to), over(t, ev.ahead + 0.15, ev.ahead + 0.9));
    torch(beam, 0, 1, 0.5); show.light(beam.z - stop.z, stop.x - beam.x, 0.85, 0.7);
    kit.lit(0xd0d4dc, 0.005 * clamp(t / 0.6));
  };
}

// A Wall of Missing Posters: along it with the light, from the oldest. The newest has folded down over itself; they lift it by its top edge and
// press it flat. It is a picture of them. They let go as if it burned; it comes slowly down again; and they turn round, to whoever put it up.
function findPosters(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3(), palm = new THREE.Vector3();
  const [px, py] = show.hand, W = show.back, led = out.lead ?? leadOf(kit.sight, kit.short()), on = (x, y, v, z = W) => v.set(stop.x - x, y, stop.z - z), wall = stop.z - W;
  // One move: along the faces, to the last; in on it, as it is lifted; and out into the road again, to see them with their back to it.
  const q = ev.snatch / 3.7, K = (t, at, from) => [t, [px + at[0], at[1], W + at[2]], [px + from[0], from[1], W + from[2]]];
  const SHOT = [K(-led, [-1.0, 1.32, 0.1], [1.05, 1.62, 2.1]), K(0.8 * q, [-0.35, 1.4, 0.1], [0.98, 1.62, 1.75]), K(2.3 * q, [-0.1, 1.53, 0.05], [0.62, 1.62, 1.15]), K(3.4 * q, [-0.06, 1.57, 0.03], [0.4, 1.6, 1.0]), K(4.6 * q, [-0.2, 1.46, 0.25], [0.35, 1.58, 1.95]), K(6.1 * q, [-0.3, 1.42, 0.3], [-0.2, 1.52, 2.9])];
  const TALL = [...SHOT.slice(0, 4), K(4.6 * q, [-0.36, 1.46, 0.25], [0.2, 1.58, 1.95]), K(6.1 * q, [-0.52, 1.4, 0.3], [-0.42, 1.5, 2.9])];      // (a phone held upright: on them, at the end)
  const film = (c) => { Object.assign(show.close, glide(SHOT, c)); show.closeTall = glide(TALL, c); };
  let beat = null, seen = false, had = 0;
  Object.assign(show, { beat: 0, zoom: 1, lift: 0, swing: 0 });
  return (dt, t) => {
    if (kit.leading) {
      come(kit, t); const x = px - 1.35 + 0.75 * clamp(t / led); torch(on(x, 1.42, beam), 0, 0.9); show.light(x, 1.42, 0.8, 0.7); show.dim = 0.2; film(t - led); return;
    }
    show.beat = t; film(t); show.dim = 0.2;
    const round = over(t, ev.behind, ev.round), back = 0.3 * over(t, ev.snatch, ev.snatch + 0.4);
    come(kit, t, back); if (round > 0) kit.place(-back, 0, -Math.PI * 0.8 * round, true);
    if (!seen && t >= ev.face) { seen = true; show.who(kit.likeness({ turn: -0.17, tip: 0.17 })); }      // (as they are, now that they stand before it)
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('take', () => { kit.sound('rustle', { gain: 0.6, rate: 0.8 }); });
    kit.once('snatch', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('fall', () => { kit.sound('rustle', { gain: 0.5, rate: 0.65 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.5);
    // Its top edge goes where their hand does, till it is flat; and comes away again by itself, slowly, and then all at once.
    if (t < ev.fall) {
      kit.where('R', palm); const out_ = Math.max(0.01, wall - palm.z), angle = Math.atan2(out_, palm.y - show.hinge[0]);
      const held = clamp(1 - angle / show.hung), k = over(t, ev.take - 0.1, ev.take + 0.15); had = Math.max(had, held * k); show.lift = had + (1 - had) * over(t, ev.flat - 0.25, ev.flat);
    } else { const s = clamp((t - ev.fall) / (ev.down - ev.fall)); show.lift = 1 - s ** 2.4; show.swing = s >= 1 ? 0.3 * Math.sin((t - ev.down) * 11) * Math.exp(-(t - ev.down) * 4) : 0; }
    // The light: on to the wet one, and steady on it; then round with them, over the road, one way and the other.
    const k = over(t, 0, ev.face), x = px - 0.6 + 0.6 * k, sway = Math.sin((t - ev.round) * 2.3) * over(t, ev.round, ev.round + 0.3);
    on(x, 1.42 + (py - 1.42) * k, beam).lerp(to.set(0.9 * sway - 2.0, 0.05, -2.2), round);
    torch(beam, 0, 1, 0.5); show.light(x, 1.42 + (py - 1.42) * k, 0.8 * (1 - 0.7 * round), 0.7);
    kit.lit(0xffe4c0, 0.02 * over(t, ev.take, ev.flat) + 0.004 * round);
  };
}

// Scorched Room: the light goes along the burn to the corner, and comes back along it. A hand held near the wall: it is hot. The paper
// they have it over lets go at the top, and rolls down; there is a hole behind, and the wires. Fire runs along the edges once more.
function findScorch(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), U = 2.76, Y = 1.22;
  const patch = kit.glow(fade(new THREE.CircleGeometry(0.62, 28).rotateY(Math.PI), (x, y) => Math.max(0, 1 - Math.hypot(x, y) / 0.62) ** 1.4), 0xffe4b8);
  kit.root.add(patch);
  let beat = null;
  Object.assign(show, { beat: 0, peel: 0, spot: [0, 0, 0], run: [-9, 0], heat: 1, zoom: 0 });
  return (dt, t) => {
    come(kit, t, kit.leading ? 0 : 0.3 * over(t, ev.off, ev.off + 0.4));
    if (kit.leading) { torch(null, 0, 0); patch.material.opacity = 0; return; }
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('peel', () => { kit.sound('rustle', { gain: 0.9 }); });
    kit.once('off', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('glow', () => { kit.sound('ember-breath', { gain: 0.8 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // Along it, to the corner; and back to where they stand.
    const u = 4.7 + (show.ends - 4.7) * over(t, ev.see, ev.corner) + (U - show.ends) * over(t, ev.corner + 0.1, ev.reach + 0.15), y = Y + 0.05 * Math.sin(t * 4) * (1 - over(t, ev.reach, ev.touch)), k = over(t, 0, ev.see);
    const [x, Y1, z] = show.at(u, y); beam.set(stop.x - x, Y1, stop.z - z);
    show.spot = [u, y, 0.95 * k]; torch(beam, 0, k, 0.16 - 0.12 * over(t, ev.open, ev.look));
    patch.position.copy(beam); patch.position.z -= 0.03;
    patch.material.opacity = 0.17 * k * (1 - 0.75 * over(t, ev.peel, ev.open));
    // It goes slowly, and then all at once.
    const p = clamp((t - ev.peel) / (ev.open - ev.peel)); show.peel = p * p * (2.2 - 1.2 * p) + (p >= 1 ? 0.03 * Math.sin((t - ev.open) * 13) * Math.exp(-(t - ev.open) * 4) : 0);
    show.run = [0.9 + 4.2 * clamp((t - ev.glow) / 1.5), over(t, ev.glow, ev.glow + 0.25) * (1 - over(t, ev.glow + 1.0, ev.glow + 1.5))];
    show.zoom = 0.92 * over(t, ev.look, kit.len() - 0.25);
    kit.lit(0xe0a468, 0.01 * k);
  };
}

// Long Wet Hair: they take hold of it to clear the knob, and it comes out of the lock, and comes (wetHair.js); it is drawn tight, and
// their hand with it, and the knob goes round. They let go; it runs back in, as far as it was.
function findHair(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.5), beam = new THREE.Vector3(), knob = new THREE.Vector3(), aside = new THREE.Vector3(1.9, 0.5, 0.2), palm = new THREE.Vector3(), deep = stop.z - show.out, x0 = stop.x - show.hand[0];
  // (What their fingers close on: never seen, the hair is.)
  const held = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.15, 7), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  held.visible = false; kit.hold(held, 'R');
  const FLOOR = 0.12;      // (the door is hung from under the floor they stand on)
  let beat = null, dx = 0;
  Object.assign(show, { beat: 0, zoom: 0, hold: 0, taut: 0, turn: 0, more: 0 });
  // They come along the wall, the door at their right shoulder. The room, that they are looking at: the floor of it, and the light going slowly over that.
  const room = (s) => beam.set(0.5 + 0.35 * Math.sin(s * 1.3), 0.05, -2.1 + 0.3 * Math.sin(s * 0.9 + 1));
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.34 * over(t, ev.pull + 0.06, ev.pull + 0.4) + 0.3 * over(t, ev.lit - 0.1, ev.lit + 0.35);
    const turned = come(kit, t, back);
    if (kit.leading) { torch(room(t - (out.lead ?? 1.5)), 0, 1); return; }
    // (Each stands where it is the hair that their own hand closes on.)
    if (t > 0.3 && t < ev.pull) { kit.where('R', palm); dx = Math.max(-0.22, Math.min(0.22, dx + (x0 - palm.x) * Math.min(1, dt * 7))); }
    kit.place(-back, out.clue.rise?.(stop.x, stop.z + back) ?? 0, turned, true, dx);
    kit.where('R', palm);
    show.beat = t;
    kit.once('take', () => { kit.sound('husk-dent', { gain: 0.5, rate: 1.4 }); });
    kit.once('pull', () => { kit.sound('atk-gasp', { gain: 0.9 }); kit.sound('roots-creep', { gain: 0.5, rate: 1.7 }); });
    kit.once('lit', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('shake', () => { kit.sound('rustle', { gain: 0.35, rate: 1.3 }); });
    kit.once('wipe', () => { kit.sound('rustle', { gain: 0.45, rate: 0.9 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    // A handful of it comes away with their hand, and slips out of it.
    const slip = ev.pull + 0.2;
    show.hold = over(t, ev.take, ev.pull) * (1 - over(t, slip, slip + 0.3));
    held.visible = t > ev.take - 0.08 && t < slip;
    if (t < slip + 0.04) show.at = [show.reach + (stop.x - palm.x) * show.side, palm.y + FLOOR, Math.max(0.06, stop.z - palm.z)];
    show.taut = 0.7 * over(t, ev.pull, ev.pull + 0.12) * (1 - over(t, slip, slip + 0.3));
    show.turn = 0.35 * over(t, ev.take, ev.pull) * (1 - over(t, slip, slip + 0.25));
    const k = over(t, ev.round, ev.lit);
    // (Round by their left, as they turn: not through them.)
    knob.set(x0, show.hand[1] - FLOOR, deep + back); room(t).lerp(aside, k); beam.lerp(knob.lerpVectors(aside, knob, k), k);
    torch(beam, 0, 1);
    show.light(stop.x - x0, show.hand[1] - 0.02, 0.5 * over(t, ev.lit - 0.12, ev.lit + 0.05));
    show.close.at = [show.hand[0], 0.9, 0.34]; show.close.from = [show.hand[0] - show.side * 1.45, 1.2, 1.1];     // (from the side of its hinges: from the other, the frame is in the way)
    show.zoom = 0.6 * over(t, 0.1, ev.take) * (1 - 0.65 * over(t, ev.pull, ev.lit)) + 0.5 * over(t, ev.shake - 0.3, kit.len());
    kit.lit(0xd8d4cc, 0.008 * k);
  };
}

// Mirrors Turned to the Wall: one of them turned round, and looked into; and it turns its back again, on its own cord.
function findMirrors(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), next = new THREE.Vector3(), deep = stop.z - show.out;
  const on = ([x, y], v = beam, z = deep) => v.set(stop.x - x, y, z), [left, right] = [show.others[0], show.others[4]];
  let beat = null;
  Object.assign(show, { beat: 0, turn: 0, lit: 0, zoom: 0, swing: 0 });
  return (dt, t) => {
    come(kit, t, kit.leading ? 0 : 0.18 * over(t, ev.off, ev.off + 0.35));
    if (kit.leading) { torch(null, 0, 0); return; }
    show.beat = t;
    kit.once('touch', () => { kit.sound('atk-press', { gain: 0.2 }); });
    kit.once('turn', () => { kit.sound('mirror-turn', { gain: 0.8 }); });
    kit.once('faced', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('off', () => { kit.sound('atk-gasp', { gain: 0.6 }); });
    kit.once('back', () => { kit.sound('mirror-turn', { gain: 0.7, rate: 0.9 }); });
    kit.once('shut', () => { kit.sound('mirror-knock', { gain: 0.9 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    const u = clamp((t - ev.back) / (ev.shut - ev.back)), after = Math.max(0, t - ev.shut);
    show.turn = over(t, ev.turn, ev.faced) * (1 - u * u * (1.6 - 0.6 * u)) + (after > 0 ? 0.05 * Math.abs(Math.sin(after * 9)) * Math.exp(-after * 4) : 0);
    show.swing = after > 0 ? 0.05 * Math.sin(after * 11) * Math.exp(-after * 3) : 0;
    show.lit = over(t, ev.faced - 0.35, ev.lit) * (1 - over(t, ev.back + 0.1, ev.back + 0.5));
    show.zoom = 0.9 * over(t, ev.touch + 0.3, ev.faced + 0.1) * (1 - 0.45 * over(t, ev.back + 0.3, ev.shut));
    // Along the backs of them, from one end to the other; on this one; and in the glass.
    on(left).lerp(on(right, next), over(t, ev.see + 0.1, ev.see + 0.6)).lerp(on(show.glass, next), over(t, ev.touch - 0.25, ev.touch + 0.1));
    const k = over(t, 0, ev.see);
    beam.z += 0.12 * over(t, ev.turn, ev.faced);
    torch(beam, 0, k, 1 - 0.7 * over(t, ev.faced - 0.2, ev.lit));
    kit.lit(0xe8d8b0, 0.006 * k);
  };
}

// Claw Marks in a Locked Room: their fingers down the old ones; and new ones, beside them, that nothing makes.
const PULLS = [[1.8, 2.3], [2.7, 3.25], [3.6, 4.0], [4.1, 4.6]];      // lockedClaws.js: its three pulls, and the shavings' fall
function findClaws(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.4), beam = new THREE.Vector3(), new_ = new THREE.Vector3(), when = ['pull1', 'pull2', 'pull3', 'drop'];
  const deep = stop.z - show.out;
  let beat = null;
  show.beat = 0;
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.2 * over(t, ev.snatch, ev.snatch + 0.3) + 0.4 * over(t, ev.pull3 - 0.1, ev.pull3 + 0.5);
    come(kit, t, back);
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('touch', () => { kit.sound('atk-drag-floor', { gain: 0.22, rate: 1.5 }); beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    when.forEach((n, i) => kit.once(n, () => { if (i < 3) kit.sound('atk-budge-wood', { gain: 0.8, rate: 0.75 + i * 0.1 }); else kit.sound('rustle', { gain: 0.5 }); }));
    kit.once('snatch', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    // The beat's own clock, held between one pull and the next.
    show.beat = 0;
    when.forEach((n, i) => { const q = (t - ev[n]) / (kit.short() ? 0.24 : 0.45); if (q >= 0) show.beat = PULLS[i][0] + (PULLS[i][1] - PULLS[i][0]) * Math.min(1, q); });
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    const k = over(t, 0.05, 0.4), on = over(t, ev.pull1, ev.pull1 + 0.3), down = over(t, ev.drop, ev.drop + 0.3) * (1 - over(t, ev.drop + 0.6, ev.drop + 1));
    // (Up the door and down it, on the hand, and over to the new ones.)
    beam.set(stop.x - show.hand[0], 1.45 + 0.35 * Math.sin(clamp(t / ev.touch) * Math.PI), deep);
    beam.lerp(new_.set(stop.x - show.fresh[0], show.fresh[1] + 0.2 - 0.35 * over(t, ev.pull1, ev.drop), deep), on);
    beam.y -= down * 0.9;
    beam.z += back;
    torch(beam, 0, k);
    show.light(stop.x - beam.x, beam.y, 0.9 * k);
    kit.lit(0xd8c8b0, 0.004 * k);
  };
}

// Glass Broken Outward: what lies outside it stirs, piece after piece, going away. Out of doors that is past them, and they
// turn after it; indoors they see it go, through the hole.
function findGlass(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, outside = kit.sight.area === 'outdoor', torch = light(kit), beam = new THREE.Vector3(), off = new THREE.Vector3();
  const hx = stop.x - show.hole[0];
  let beat = null, walked = 0;
  show.beat = 0;
  return (dt, t) => {
    let turned = come(kit, t);
    if (outside && kit.leading && t > walked + 0.5 / PACE) { walked = t; kit.sound('spark', { gain: 0.18, rate: kit.rnd(1.3, 1.7) }); }   // (glass underfoot)
    if (kit.leading) { torch(null, turned, 0); return; }
    kit.once('look', () => { beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    // The last splinter falls, and that's all that moves: they jump, and then they see where the rest of it lies.
    kit.once('stir', () => { kit.sound('smash', { gain: 0.6, rate: 1.3 }); kit.sound('atk-gasp', { gain: 0.7 }); });
    show.beat = Math.max(0, show.breaks + t - ev.stir);
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    const k = over(t, ev.turn, ev.look), fell = over(t, ev.stir + 0.05, ev.stir + 0.3), lx = stop.x - show.loose[0], past = over(t, ev.past, ev.gone);
    if (outside) {
      const round = over(t, ev.round, ev.faced);
      turned += round * Math.PI;
      kit.place(0, 0, turned);
      // On the hole, and what's hanging in it; on where that fell; then over all the rest, out behind them, and up into the dark.
      beam.set(hx, show.hole[1], stop.z + 0.2).lerp(off.set(lx, show.loose[1], stop.z + 0.1), over(t, ev.stir - 0.8, ev.stir - 0.45)).lerp(off.set(lx, 0.15, stop.z - 0.6), fell);
      if (round > 0.3) beam.lerp(off.set(hx * 0.4 + 0.7 * Math.sin((t - ev.faced) * 2.2), 0.05 + 0.6 * over(t, ev.gone, ev.gone + 0.4), -1.0 - 1.2 * past), over(round, 0.3, 0.8));
    } else {
      beam.set(hx, 0.02, stop.z + 1.2).lerp(off.set(lx, show.loose[1], stop.z + 0.1), over(t, ev.stir - 0.8, ev.stir - 0.45)).lerp(off.set(lx, 0.15, stop.z + 0.6), fell);
      beam.lerp(off.set(hx + 0.5 * Math.sin((t - ev.past) * 2.2), 0.05 + 0.6 * over(t, ev.gone, ev.gone + 0.4), stop.z + 1.2 + 1.8 * past), over(t, ev.past, ev.past + 0.4));
    }
    torch(beam, turned, k);
    kit.lit(0xbfd0e0, 0.004 * k);
  };
}

// Every Clock Stopped: an ear to it; their own watch; and it strikes, with its hands where they were.
function findClocks(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.7), beam = new THREE.Vector3(), off = new THREE.Vector3(), hand = new THREE.Vector3();
  const deep = stop.z - show.out, spot = ([x, y]) => off.set(stop.x - x, y, deep + 0.02);
  // Their watch: a pale face on the inside of the wrist, turned to them; at midnight, like the clocks.
  const watch = new THREE.Group();
  watch.add(kit.shape(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 14).rotateX(Math.PI / 2), 0x57493a), kit.shape(new THREE.CircleGeometry(0.022, 14).translate(0, 0, 0.007), 0xe6dcc0, { glow: 0.25 }), kit.shape(new THREE.PlaneGeometry(0.003, 0.017).translate(0, 0.007, 0.009), 0x15100c), kit.shape(new THREE.PlaneGeometry(0.003, 0.012).translate(0, 0.005, 0.009), 0x15100c));
  kit.root.add(watch);
  let beat = null;
  show.beat = 0;
  return (dt, t) => {
    come(kit, t, kit.leading ? 0 : 0.35 * over(t, ev.strike + 0.02, ev.strike + 0.35));
    watch.visible = false;
    if (kit.leading) { torch(null, 0, 0); return; }
    kit.once('touch', () => { kit.sound('atk-press', { gain: 0.2 }); });
    kit.once('try', () => { kit.sound('clock-strain', { gain: 0.6 }); });
    kit.once('watch', () => { beat = kit.sustain('heartbeat', { gain: 0.45 }); });
    kit.once('strike', () => { kit.sound('clock-strike', { gain: 0.9 }); kit.sound('atk-gasp', { gain: 0.7 }); });
    // (The hands try at `try`, and again as it strikes.)
    show.beat = t < ev.try ? 0 : t < ev.strike ? Math.min(show.tries * 0.99, t - ev.try) : show.tries + Math.min(show.tries * 0.99, t - ev.strike);
    if (t > kit.len() - 0.4) beat?.stop(0.8);
    const k = over(t, 0.05, 0.4), up = over(t, ev.watch, ev.watch + 0.3) * (1 - over(t, ev.strike, ev.strike + 0.15)), round = over(t, ev.round, ev.round + 0.4);
    // On its face; in at the pendulum while they listen; on their wrist; its face again; and along the others.
    beam.copy(spot(show.dial)).lerp(spot([show.hand[0], show.hand[1] - 0.2]), over(t, ev.touch, ev.touch + 0.35) * (1 - over(t, ev.watch, ev.watch + 0.3)));
    kit.where('R', hand);
    beam.lerp(hand, up).lerp(spot(show.others[0]), round);
    torch(beam, 0, k);
    if (t > ev.watch + 0.05 && t < ev.strike + 0.5) { watch.visible = true; watch.position.set(hand.x - 0.075, hand.y + 0.03, hand.z - 0.012); kit.toEyes(watch); }
    kit.lit(0xe8d8b0, 0.004 * k);
  };
}

// Eyes in the Dark: past the window, watched; round on it; and it goes.
function findEyes(kit) {
  const { out, ev } = kit, { show } = out.clue, short = kit.short(), lead = out.lead ?? leadOf(kit.sight, short), from = lead * PACE;
  const head = new THREE.Vector3(), spot = new THREE.Vector3(), level = show.spots[2];
  const torch = light(kit);
  let past = 0, was = 0, lid = 0, beat = null;
  Object.assign(show, { dark: 0, lid: 0, far: 0, eyes: 0, roll: 0, creep: 0, mist: [0, 0], breathAt: [0, 2] });
  show.beam.set(level[0], level[1], 0);
  return (dt, t) => {
    if (t < was) past = lead;          // (on from the walk to the clip)
    was = t;
    const walking = kit.leading, T = walking ? t : past + t, at = (n) => ev[n] ?? Infinity;
    // Along the wall, slowing as they stop; and round to the glass.
    const u = clamp(T / lead), left = walking ? from * (1 - u) : 0;
    const turned = -Math.PI / 2 * (1 - (walking ? 0 : over(t, at('turn'), at('face'))));
    kit.place(0, 0, turned, true, left);

    show.look = kit.headAt(head);
    show.dark = over(T, 0, lead * 0.75);
    // They're watched from high up as they come. It closes; and is open again where they've stopped.
    const shut = lead - (short ? 0.1 : 0.25);
    if (T < shut + 0.12) {
      show.eyes = 0;
      lid = over(T, lead * 0.28, lead * 0.28 + 0.25) * (1 - over(T, shut - 0.12, shut)) * (1 - (short ? 0 : blink(T, lead * 0.62, 0.3)));
      show.creep = 0.45 * over(T, lead * 0.3, shut);      // (after them)
    } else {
      if (show.eyes !== 2) { show.eyes = 2; show.creep = 0; }
      lid = over(T, shut + 0.16, shut + 0.4);
    }
    show.mist[0] = over(T, lead * 0.4, lead * 0.9) * (1 - over(T, lead + 0.6, lead + 2.6));
    if (walking) { show.lid = lid; torch(null, turned, 0); return; }

    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.7 }); });
    kit.once('face', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('back', () => { kit.sound('atk-draught', { gain: 0.7, rate: 0.8 }); beat?.stop(0.8); });
    // Faced: it doesn't blink. Its head goes over, a little; then back, and back, and the dark closes on where it was.
    const gone = over(t, at('back'), at('gone')), k = gone * gone * 0.35 + gone * 0.65;
    show.roll = -0.42 * over(t, at('face') + 0.15, at('back'));
    show.far = k;
    show.lid = lid * (1 - 0.3 * over(t, at('light'), at('light') + 0.35)) * (1 - over(t, at('gone') - 0.18, at('gone')));
    show.mist[1] = over(t, at('look'), at('back')) * (0.55 + 0.45 * over(t, at('back'), at('gone'))) * (1 - over(t, kit.len() - 0.5, kit.len() + kit.tail - 0.1));
    show.dark = 1 - over(t, at('gone') - 0.05, at('gone') + (kit.len() - at('gone')) * 0.62);

    // The light: up onto it, over the glass when there's nothing there, and down.
    const lit = over(t, at('light') - 0.15, at('light') + 0.1) * (1 - over(t, kit.len() - 0.55 * (short ? 0.6 : 1), kit.len()));
    const sweep = over(t, at('gone'), at('gone') + 0.2) * Math.sin((t - at('gone')) / Math.max(0.1, kit.len() - at('gone')) * Math.PI * 2);
    show.beam.set(level[0] - 0.55 * sweep, level[1] - 0.02, lit);
    torch(spot.set(0.55 * sweep, level[1] - 0.02, out.clue.away), turned, lit);
    kit.lit(0xbfd0e0, 0.006 * lit);
  };
}

// Wandering Lights: a hand out to one of them, and it draws off; a step after it, through the weed; and they all go out. Then
// their own light down the hole they made: somebody else's is on the bottom.
function findLights(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit), beam = new THREE.Vector3(), to = new THREE.Vector3();
  const [along, right] = show.prints[stop.print], gap = new THREE.Vector3(stop.x - right, 0.03, along + stop.z);
  const rise = out.clue.rise(stop.x, stop.z);
  let beat = null;
  Object.assign(show, { beat: 0, lure: 0, lit: 1, open: 0, ring: -1, deep: 1, zoom: 0 });
  return (dt, t) => {
    come(kit, t);
    // (A clip keeps their feet on the ground: here there is none. `rise`: the spaces' own plates, over the smooth land.)
    if (!kit.leading) kit.place(-0.28 * over(t, ev.up + 0.05, ev.up + 0.5), rise - 0.55 * over(t, ev.in - 0.08, ev.out + 0.06) * (1 - over(t, ev.up - 0.2, ev.up + 0.25)), 0, t < kit.len() - 0.04);      // (out of the close-up as it ends, before they let their arms fall)
    if (kit.leading) { torch(null, 0, 0); kit.lit(0xa8e0c8, 0.005 * clamp(t)); return; }
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    kit.once('in', () => { kit.sound('splash', { gain: 1, rate: 0.72 }); kit.sound('soil-gives', { gain: 0.3, rate: 0.8 }); });
    kit.once('out', () => { kit.sound('atk-draught', { gain: 0.5 }); kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('up', () => { kit.sound('splash', { gain: 0.45, rate: 1.05 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
    // It draws off as their fingers come near, and no faster than they do.
    show.lure = 0.35 * over(t, ev.reach, ev.draw) + 0.65 * over(t, ev.draw, ev.in);
    show.open = t < ev.in ? 0 : 0.3 + 0.7 * over(t, ev.in, ev.up + 0.3);
    show.ring = t < ev.in ? -1 : t - ev.in;
    show.lit = 1 - clamp((t - ev.out) / 0.1);
    // Their own light: let fall while they look at those; then into the hole.
    const k = over(t, ev.up - 0.1, ev.look - 0.1), low = over(t, 0, ev.see + 0.3) * (1 - over(t, ev.step, ev.in));
    beam.set(0.35, 0.03, 0.35).lerp(to.copy(gap).setX(gap.x + 0.14 * Math.sin(t * 1.7)), k);
    torch(beam, 0, Math.max(0.35 * low, k), 1 - 0.75 * over(t, ev.look - 0.3, ev.look + 0.3));
    show.light(beam.z - stop.z, stop.x - beam.x, 1.0 * k + 0.25 * low);
    show.zoom = 0.85 * over(t, ev.up + 0.15, kit.len() - 0.5);
    if (show.lit > 0) kit.lit(0xa8e0c8, 0.011 * show.lit); else kit.lit(0xe8d8a0, 0.005 * k);
  };
}

// Hoofprints From Nowhere: back along a line of them with the light, to find where they come from. It is a wall. Their light goes along the foot of it, one
// way and the other: nothing; and back the way they came. Then up: they come down the wall, one after another, from over the top of it.
function findHooves(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3(), led = out.lead ?? leadOf(kit.sight, kit.short());
  const on = (x, y, far, v) => v.set(stop.x - x, y, stop.z - far), W = show.out, q = ev.climb / 3.5;
  // One move: along behind them, low over the prints; to the foot of the wall; and up it after their light.
  const K = (t, at, from) => [t * q, at, from];
  const SHOT = [K(-led / q, [0.15, 0.55, 3.5], [-1.35, 1.75, 6.9]), K(0.5, [0.15, 0.62, 1.3], [-1.45, 1.5, 4.9]), K(2.9, [0.15, 0.72, 0.55], [-1.5, 1.3, 4.3]), K(5.0, [0.15, 1.6, 0.3], [-1.6, 0.8, 4.3]), K(6.1, [0.15, 1.72, 0.3], [-1.7, 0.7, 4.7])];
  const TALL = SHOT.map(([t, [ax, ay, az], [x, y, z]], i) => [t, [i > 2 ? 0.38 : ax, ay, az], [x * 0.75, y, z + (i > 2 ? 0.5 : 0)]]);      // (a phone held upright: more from behind)
  const film = (c) => { Object.assign(show.close, glide(SHOT, c)); show.closeTall = glide(TALL, c); };
  let beat = null, lit = 0;
  Object.assign(show, { beat: 0, zoom: 1, up: 1, fall: 0, seen: -1 });
  return (dt, t) => {
    film(kit.leading ? t - led : t); show.dim = 0.06; show.lightWall(0, 0, 0);
    // (Their light a step and a half ahead of them, from one print to the next.)
    if (kit.leading) { const far = Math.max(0.9, stop.z - 1.3 + paceOf(kit.sight) * (led - t)); come(kit, t); torch(on(0, 0.05, far, beam), 0, 0.9); show.light(0, far, 0.85); return; }
    show.beat = t;
    const back = 0.4 * over(t, ev.start, ev.start + 0.5);
    come(kit, t, back);
    kit.once('wall', () => { beat = kit.sustain('heartbeat', { gain: 0.4 }); });
    kit.once('climb', () => { kit.sound('bone-tick', { gain: 0.5 }); });
    kit.once('start', () => { kit.sound('atk-gasp', { gain: 0.8 }); });
    kit.once('crumb', () => { kit.sound('soil-gives', { gain: 0.4, rate: 1.2 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.5);
    show.fall = t < ev.crumb ? 0 : Math.min(1, 0.4 * clamp((t - ev.crumb) / (0.4 * q)) ** 1.5 + 0.6 * clamp((t - ev.crumb - 0.4 * q) / (0.4 * q)));
    // The light: to the last of them; along the foot of the wall, left and right; back along the prints; and up.
    const near = Math.max(0.9, stop.z - 1.3), k = over(t, 0, ev.wall), side = -1.6 * (over(t, ev.wall, ev.left) - over(t, ev.left + 0.12 * q, ev.right)) + 1.9 * (over(t, ev.left + 0.12 * q, ev.right) - over(t, ev.right + 0.1 * q, ev.behind));
    const far = near + (W + 0.12 - near) * k + 0.95 * (over(t, ev.right + 0.1 * q, ev.behind) - over(t, ev.behind + 0.15 * q, ev.climb)), high = over(t, ev.climb - 0.1 * q, ev.top, 1), y = 0.05 + (Math.min(3.5, show.roof) - 0.3) * high, up = clamp(high * 12);
    on(side, y, far, beam).lerp(on(0, y, W, to), up);
    torch(beam, 0, 1, 0.5);
    show.seen = t < ev.climb - 0.1 * q ? -1 : t >= ev.top ? 9 : y + 0.5;
    lit = Math.max(lit, over(t, ev.climb - 0.1 * q, ev.climb + 0.1 * q));
    show.light(side, far, 0.85 * (1 - 0.7 * high)); show.lightWall(side, y, 0.95 * lit);
    kit.lit(0xd0d4dc, 0.008 * clamp(t / 0.6));
  };
}

// Esoteric Symbols: the light from the charms at the foot of the door, up over the letters, to the one that still hangs. They put a hand out to it. Before they
// touch it, it lifts off the door: straight out, past them, straining on its cord at the dark at their back. They turn round. Nothing. It drops, and knocks on the wood.
function findWards(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3(), led = out.lead ?? leadOf(kit.sight, kit.short());
  const FLOOR = 0.12, deep = stop.z - show.out, on = (x, y, v, z = deep) => v.set(stop.x - x, y - FLOOR, z), s = -show.side, q = ev.lift / 1.75;      // (s: toward its hinges, from where the latch's jamb isn't in the way)
  // One move: in, to the charm beside them; and round by the wall, till what it points at is before us too.
  const K = (t, [a, b, c], [x, y, z]) => [t * q, [a * s, b, c], [x * s, y, z]];
  const SHOT = [K(-led / q, [0, 0.95, 0.5], [1.25, 1.75, 3.7]), K(0.7, [0, 1.15, 0.3], [1.3, 1.65, 2.6]), K(1.9, [0, 1.42, 0.42], [1.42, 1.6, 1.75]), K(3.3, [0, 1.42, 0.75], [1.5, 1.58, 1.0]), K(4.9, [-0.05, 1.4, 0.85], [1.5, 1.56, 0.72]), K(6.1, [0, 1.42, 0.6], [1.55, 1.6, 1.15])];
  const TALL = SHOT.map(([t, [a, b, e], [x, y, z]], i) => [t, [a, b, i > 4 ? 0.74 : i > 2 ? 0.82 : i > 1 ? 0.72 : e], [x * (i > 2 ? 1.5 : 1.1), y, z + (i > 2 ? 0.85 : 0.5)]]);      // (a phone held upright: farther off, and both of them in it)
  let beat = null;
  Object.assign(show, { beat: 0, zoom: 1, lift: 0, aside: 0, shake: 0 });
  return (dt, t) => {
    const c = kit.leading ? t - led : t; Object.assign(show.close, glide(SHOT, c)); show.closeTall = glide(TALL, c); show.dim = !show.indoor ? 0.1 : 0.5 + 0.2 * (kit.leading ? 0 : over(t, ev.lift, ev.round));
    if (kit.leading) { come(kit, t); torch(on(0, 0.9, beam), 0, 0.9); show.light(0, 0.8, 0.6); show.lightFloor(0, 0.5, 0.2); return; }
    show.beat = t;
    const round = over(t, ev.behind, ev.round) - over(t, ev.start, ev.face), back = 0.22 * over(t, ev.lift + 0.12, ev.lift + 0.45);
    kit.place(-back, out.clue.rise?.(stop.x, stop.z + back) ?? 0, s * Math.PI * round, true, 0);
    kit.once('lift', () => { kit.sound('bone-tick', { gain: 0.5 }); beat = kit.sustain('heartbeat', { gain: 0.5 }); });
    kit.once('snatch', () => { kit.sound('atk-gasp', { gain: 0.75 }); });
    kit.once('knock', () => { kit.sound('bone-tick', { gain: 0.9, rate: 0.7 }); kit.sound('husk-dent', { gain: 0.6 }); });
    if (t > kit.len() - 0.4) beat?.stop(0.5);
    const rise = over(t, ev.lift, ev.lift + 0.6 * q);
    show.lift = t < ev.knock - 0.3 ? 1.42 * rise : wardFalls(t - ev.knock + 0.3, 1.42);
    show.aside = -0.3 * s * show.side; show.shake = t < ev.knock - 0.3 ? over(t, ev.lift + 0.4, ev.lift + 0.8) : 0;
    // The light: the foot of the door; up over what is written on it, one way and the other; the charm, and out along it; round over the dark, and back, quickly, to the door.
    const up = over(t, 0.45 * q, ev.reach), y = mixes(0.15, show.hand[1], up), x = 0.25 * Math.sin(up * 5) * (1 - up), search = 1.5 * Math.sin(clamp((t - ev.round) / (ev.knock - ev.round)) * 2 * Math.PI);
    on(x, y, beam, deep - 0.35 * (1 - up)).lerp(on(0, show.nail - 0.06, to, deep - 0.4), rise);
    beam.lerp(to.set(search, 0.05, -3.2), round);
    torch(beam, 0, 1, 0.5);
    show.light(x, y, 0.85 * (1 - round)); show.lightFloor(0, 0.5, 0.8 * (1 - up) * (1 - round));
    kit.lit(0xd8d4cc, (show.indoor ? 0.01 : 0.02) * clamp(t / 0.6));
  };
}
const mixes = (a, b, t) => a + (b - a) * t;

// The Transformation Site, a Lair: from somebody's folded clothes the camera goes with them, along the hands. Their light runs ahead from one to the next.
// They kneel, and their own hand goes down in one of them, and it smokes round it: it's warm. They have it back; the light goes on, to the last, and past it.
function findChanged(kit) {
  const { out, ev } = kit, { show, stop } = out.clue, torch = light(kit, 0.6), beam = new THREE.Vector3(), to = new THREE.Vector3(), palm = new THREE.Vector3();
  const on = ([a, r], v) => v.set(stop.x - r, 0.05, a + stop.z), [ha, hr] = show.held, H = show.hands, lead = out.lead ?? 1.7, last = H[H.length - 1], other = H[H.length - 2];
  let beat = null, dx = 0, dz = 0;
  Object.assign(show, { beat: 0, zoom: 1, steam: 0.3, dim: 0.15 });
  return (dt, t) => {
    const back = kit.leading ? 0 : 0.4 * over(t, ev.up + 0.1, ev.up + 0.7);
    come(kit, t, back);
    if (!kit.leading) {
      // (No two of them are built alike: each comes down where it is the palm of it that their own is over.)
      if (t > ev.see && t < ev.touch + 0.2) { const k = Math.min(1, dt * 7), near = (v, by) => v + (Math.max(-0.32, Math.min(0.32, by)) - v) * k; kit.where('R', palm); dx = near(dx, stop.x - hr - 0.02 - palm.x); dz = near(dz, ha - 0.04 + stop.z - palm.z); }
      kit.place(dz - back, 0, 0, true, dx);
    }
    // The light: over the hands, one after another, and onto the one; up along its longest finger, and back; then on.
    const c = kit.leading ? t : lead + t, walk = over(c, 0, lead + ev.see + 0.3), tip = over(t, ev.touch + 0.1, ev.warm - 0.1) * (1 - over(t, ev.warm, ev.warm + 0.2)), on2 = over(t, ev.on, ev.on + 0.5), past = over(t, ev.last, ev.last + 0.7);
    on([mixes(H[2][0], ha + 0.12, walk), mixes(0, hr, walk)], beam);
    if (!kit.leading) beam.lerp(on([ha + 0.5, hr + 0.06], to), tip).lerp(on(other, to), on2).lerp(on(last, to), over(t, ev.on + 0.45, ev.last)).lerp(on([last[0] + 1.3, 0.1], to), past);
    beam.x += 0.03 * Math.sin(c * 2.3) * (1 - on2);
    const k = over(c, 0, 0.3);
    torch(beam, 0, k, 0.8);
    show.light(beam.z - stop.z, stop.x - beam.x, 1.15 * k, 0.55);
    show.steam = 0.3 + 0.45 * over(t, ev.touch, ev.warm + 0.2) * (kit.leading ? 0 : 1);
    kit.lit(0xe0d0b0, 0.004 * k);
    // One slow move: from behind the clothes, along beside them on the side of that hand, and round before them, low, with the whole way they came behind.
    const A = (a, r, y) => [r, y, -a], all = lead + kit.len(), w = lead + ev.kneel;
    Object.assign(show.close, glide(kit.short()
      ? [[0, A(0.35, 0.25, 0.75), A(0.8, 2.3, 1.5)], [w, A(0.85, 0.4, 0.38), A(1.35, 1.95, 1.3)], [all, A(0.75, 0.28, 0.8), A(2.6, 1.5, 1.4)]]
      : [[0, A(-1.6, 0.2, 0.5), A(-3.42, 0.95, 1.5)], [w * 0.55, A(-0.05, 0.25, 0.78), A(-1.6, 2.3, 1.55)], [w, A(0.85, 0.36, 0.4), A(1.05, 1.95, 1.2)], [lead + ev.warm, A(0.85, 0.32, 0.5), A(1.9, 1.6, 1.2)], [lead + ev.up + 0.35, A(0.75, 0.25, 0.88), A(2.75, 1.45, 1.4)], [all, A(0.7, 0.2, 0.9), A(3.3, 1.05, 1.4)]], c));
    if (kit.leading) return;
    show.beat = t;
    kit.once('see', () => { beat = kit.sustain('heartbeat', { gain: 0.35 }); });
    kit.once('touch', () => { kit.sound('atk-press', { gain: 0.25 }); });
    kit.once('warm', () => { kit.sound('atk-gasp', { gain: 0.6 }); beat?.stop(0.3); beat = kit.sustain('heartbeat', { gain: 0.55 }); });
    if (t > kit.len() - 0.5) beat?.stop(0.8);
  };
}

export const FIND_ACTS = { findHooves, findTread, findRoots, findShoe, findNobody, findSky, findBones, findBurn, findScorch, findEngine, findPosters, findHair, findLights, findPaws, findDrag, findShrine, findHollow, findMirrors, findSoil, findFlies, findKnots, findShadow, findFrost, findBarricade, findRepeat, findClaws, findGlass, findClocks, findEyes, findWards, findChanged };
