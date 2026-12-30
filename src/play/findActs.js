// How a clue is found (findSights.js): acts as in eventActs.js. `out.clue` is the clue itself, for as long as the scene
// lasts (render/discoveries.js stage()): `show` is what its picture lets the act set. What they face is straight ahead of
// them in the scene's frame; they come along it from their left to their right (-x).
import * as THREE from 'three';
import { fade, halo, softBall } from './softLight.js';
import { PACE, leadOf } from './findSights.js';

const clamp = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => { const k = clamp(u); return k * k * (3 - 2 * k); };
const over = (t, a, b) => ease((t - a) / Math.max(0.01, b - a));
const blink = (t, at, len) => over(t, at, at + len * 0.4) - over(t, at + len * 0.55, at + len);

// A flashlight in their left hand, and its light in the air: aim(at, turn, k), `k` of the way from the ground ahead of someone
// turned `turn` to `at` (the scene's frame), where it is brighter.
const LENS = 0.14;      // metres from the hand to the glass of it
function light(kit) {
  const o = kit.gear(kit.sight.gear), up = new THREE.Vector3(0, 1, 0), hand = new THREE.Vector3(), way = new THREE.Vector3(), to = new THREE.Vector3();
  if (o) kit.hold(o, 'L');
  const cone = kit.glow(fade(new THREE.CylinderGeometry(0.24, 0.022, 1, 20, 6, true).translate(0, 0.5, 0), (x, y) => (1 - y) ** 1.6), 0xffe9c0);
  const lens = halo(kit.glow(softBall(0.11), 0xfff0d0), 0.11), q = new THREE.Quaternion(), world = new THREE.Vector3();
  kit.root.add(cone, lens);
  return (at, turn, k) => {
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
    lens.material.opacity = 0.55 + 0.3 * k;
    cone.material.opacity = 0.06 + 0.12 * k;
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

export const FIND_ACTS = { findEyes };
