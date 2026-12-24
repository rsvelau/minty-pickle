// What happens in each plain Event's scene (docs/EVENT_SCENES.md): acts as in eventActs.js, for townSights.js's events. The
// points where hands meet things are also in tools/blender/make_event_anims_3.py: change both.
import * as THREE from 'three';
import { fade, halo, poolOf, softBall } from './softLight.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };
const TOP = 0.74;
// Straight up and down whatever the hand does, its front to them.
function plumb(kit, o, turn = Math.PI) {
  const q = new THREE.Quaternion(), p = new THREE.Quaternion();
  return () => { kit.root.getWorldQuaternion(q); o.parent.getWorldQuaternion(p).invert(); o.quaternion.copy(p.multiply(q)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn)); };
}
// Dust where something came down: puffs that spread and go.
export function dust(kit, x, z, wide, thick = 1) {
  const puffs = Array.from({ length: 7 }, (_, k) => { const o = halo(kit.glow(softBall(0.3), 0x8a8478), 0.3); o.position.set(x, 0.05, z); kit.root.add(o); return { o, a: (k / 7) * Math.PI * 2, w: wide * (0.7 + 0.3 * ((k * 5) % 7) / 7) }; });
  let t = 0;
  return (dt) => { t += dt; const k = 1 - Math.exp(-t * 5); for (const { o, a, w } of puffs) { o.position.set(x + Math.cos(a) * w * k, 0.08 + 0.14 * k, z + Math.sin(a) * w * k); o.scale.setScalar(0.5 + 0.9 * k); o.material.opacity = 0.15 * thick * Math.max(0, 1 - t / 1.3); } };
}

// How bright light falling on somebody is, for the acts' 0 to 1.
const LIT = 0.07;

export const TOWN_ACTS = {
  // Lights sweep over them; what's coming is somewhere else (townVisits.js, from `cut`).
  hail(kit) {
    const { once, done, sound } = kit, siren = kit.id !== 'volunteer-firefighters';
    let k = 0;
    return (dt) => {
      once('lights', () => { sound(siren ? 'siren' : 'voices'); k = 0.001; });
      if (!done.lights || done.cut) { if (done.cut && k) { k = 0; kit.lit(0xffffff, 0); } return; }
      k += dt;
      if (siren) kit.lit(k > 0.5 && Math.floor(k * 5) % 2 ? 0x4060c0 : 0xe0d8b0, 0.15 * Math.min(1, k * 4) * LIT); else kit.lit(0xe0c890, 0.09 * Math.min(1, k * 3) * LIT);
      once('cut', () => {});
    };
  },
  heli(kit) {
    const { root, once, done, sound } = kit, out = kit.sight.id === 'above', beam = kit.glow(fade(new THREE.CylinderGeometry(0.35, 1.5, 9, 24, 6, true).translate(0, 4.5, 0), (x, y) => 0.6 * Math.min(1, y / 4) ** 1.2), 0xdfe8ff), pool = kit.glow(poolOf(1.7), 0xdfe8ff);
    beam.visible = pool.visible = false; root.add(beam, pool);
    let k = 0;
    return (dt) => {
      once('lights', () => sound('rotor'));
      once('cut', () => { beam.visible = pool.visible = false; kit.lit(0xffffff, 0); });
      if (!done.lights || done.cut) return;
      k += dt;
      const on = Math.min(1, k * 3), x = 1.6 * Math.exp(-k * 2.4) * Math.cos(k * 5), z = 1.2 * Math.exp(-k * 2.4) * Math.sin(k * 4);
      beam.visible = pool.visible = out;
      beam.position.set(x, 0, z); pool.position.set(x, 0, z);
      beam.material.opacity = 0.11 * on; pool.material.opacity = 0.22 * on;
      kit.lit(0xc8d4f0, on * (out ? 0.42 : 0.4 * Math.max(0, Math.sin(k * 3.4))) * LIT);
    };
  },
  // Up onto a landing, and through it: the gap's 1.0 to 1.32 beyond the stand's origin.
  'fall-through'(kit) {
    const { root, stand, once, done, sound } = kit, halves = [['treadl', 0.73], ['treadr', -0.73]].map(([n, x]) => { const h = new THREE.Group(), o = kit.part(n); o.position.x = -x; h.position.set(x, 0.36, 1.16); h.add(o); root.add(h); return { h, s: Math.sign(x) }; });
    const tin = new THREE.Group();
    tin.add(kit.shape(new THREE.BoxGeometry(0.17, 0.09, 0.12), 0x7a8a70), kit.shape(new THREE.BoxGeometry(0.175, 0.02, 0.125).translate(0, 0.045, 0), 0x5a6854));
    stand.position.z = 0;
    let z = 0, y = 0, t0 = 0, puff = null, held = null, out = 0;
    return (dt, t) => {
      once('up', () => { t0 = t; sound('footstep'); });
      if (done.up && !done.crack) { const k = Math.min(1, (t - t0) / Math.max(0.1, kit.ev.crack - kit.ev.up)); z = 0.98 * ease(k); y = z < 0.25 ? 0.18 * ease(z / 0.25) : 0.18 + 0.18 * ease((z - 0.3) / 0.25); }
      once('crack', () => { sound('door-bash'); t0 = t; puff = dust(kit, 0, 1.16, 0.6); });
      if (done.crack) for (const { h, s } of halves) { const k = Math.min(1, (t - t0) / 0.16); h.rotation.z = s * 1.25 * k * k; }
      once('find', () => { sound('rustle'); held = kit.hold(tin); tin.position.set(0, 0, 0.03); });
      once('reveal', () => sound('found'));
      once('out', () => { t0 = t; if (held) { held.visible = false; } sound('rustle'); });
      if (done.out) { out = ease((t - t0) / 0.55); z = 0.98 - 0.3 * out; }
      kit.place(z, y, 0);
      puff?.(dt);
    };
  },
  // What covers it swept back, the lid up on its hinge, 1.57 ahead.
  passage(kit) {
    const { sight, root, stand, once, done, where, sound } = kit, lid = new THREE.Group(), R = V(), FULL = 1.95;
    kit.tail = 0.2;
    stand.position.z = 1.12;
    lid.position.set(0, 0.07, 1.57); lid.add(kit.part(sight.thing)); root.add(lid);
    const rug = sight.card === 'rug' ? kit.part('rug') : null, roll = rug ? kit.part('rugroll') : null, leaves = [];
    if (rug) { rug.position.set(0, 0.106, 1.66); root.add(rug, roll); roll.scale.set(1, 0.001, 0.001); }
    else for (let k = 0; k < 46; k++) { const o = kit.part('leaf'); o.position.set(kit.rnd(-0.62, 0.62), 0.11 + 0.01 * (k % 4), kit.rnd(0.55, 1.65)); o.rotation.set(-Math.PI / 2 + kit.rnd(-0.25, 0.25), 0, kit.rnd(0, 6)); o.scale.setScalar(1.6); root.add(o); leaves.push(o); }
    let k = 0, up = 0, v = 0;
    const gust = leaves.map(() => [kit.rnd(-0.6, 0.6), kit.rnd(0.4, 1.1), kit.rnd(1.2, 2.6)]);
    return (dt) => {
      once('sweep', () => sound('rustle'));
      if (done.sweep && k < 1) {
        k = Math.min(1, k + dt / 0.55);
        if (rug) { const e = ease(k), r = 0.02 + 0.07 * e; rug.scale.z = Math.max(0.02, 1 - e); roll.scale.set(1, r, r); roll.position.set(0, 0.1 + r, 1.66 - 1.15 * (1 - e)); roll.rotation.x = 8 * e; if (e > 0.98) { rug.visible = false; roll.position.z = 1.86; roll.position.y = r; } }
        else leaves.forEach((o, n) => { const [x, y, z] = gust[n]; o.position.x += x * dt * 1.5; o.position.y = Math.max(0.012, 0.11 + y * 0.6 * Math.sin(Math.PI * k) * (1 - k * 0.4) - 0.1 * k); o.position.z += z * dt * 0.8 * (n % 2 ? 1 : -0.25); o.rotation.z += dt * 6; if (k >= 1 && Math.abs(o.position.x) < 0.58 && o.position.z > 0.5 && o.position.z < 1.7) o.visible = false; });
      }
      once('lift', () => { sound('door-creak'); });
      if (done.lift && !done.go) { where('R', R); up = Math.max(up, Math.atan2(R.y - 0.1, 1.57 - R.z)); }
      once('go', () => { up = Math.max(up, 0.8); v = 1.2; });
      if (done.go && up < FULL) { v += dt * 9; up += v * dt; if (up >= FULL) { up = FULL; sound('door-bash'); } }
      if (kit.stage !== 'find') { up = FULL; }
      lid.rotation.x = up;
      once('cut', () => {}); once('reveal', () => sound('found'));
    };
  },
  'nailed-shut'(kit) {
    const { once, sound } = kit;
    return () => { for (const n of ['tug', 'tug2', 'tug3']) once(n, () => sound('blocked-door')); once('creak', () => sound('door-creak')); once('reveal', () => {}); };
  },
  lockdown(kit) {
    const { root, sight, once, done, sound } = kit, box = kit.part(sight.thing), lamp = kit.shape(new THREE.SphereGeometry(0.05, 10, 8), 0xff3020, { glow: 1 }), ring = halo(kit.glow(softBall(0.3), 0xff3020), 0.3);
    box.position.set(0.52, 1.95, 0.63); lamp.position.set(0.52, 2.13, 0.64); ring.position.copy(lamp.position); lamp.visible = ring.visible = false; root.add(box, lamp, ring);
    let k = 0, wait = 0;
    return (dt) => {
      for (const n of ['bolt', 'bolt2', 'bolt3', 'bolt4', 'bolt5']) once(n, () => sound('bolt'));
      once('tug', () => sound('blocked-door'));
      once('alarm', () => { k = 0.001; });
      if (!done.alarm) return;
      k += dt; wait -= dt;
      if (wait <= 0) { wait = 0.55; sound('alarm'); }
      const on = Math.max(0, Math.sin(k * 11.4));
      lamp.visible = ring.visible = on > 0.1; ring.material.opacity = 0.8 * on;
      kit.lit(0xb02818, 0.3 * on * LIT);
    };
  },
  // The lock tried, a lamp hung, a sign hung. (The board keeps both: townVisits.js.)
  'safe-house'(kit) {
    const { root, sight, once, done, sound } = kit, lamp = kit.part('lantern'), sign = kit.part('doorsign', sight.words.card), glow = halo(kit.glow(softBall(0.34), 0xffc060), 0.34), flame = kit.shape(new THREE.SphereGeometry(0.03, 8, 6), 0xffd890, { glow: 1 });
    lamp.position.set(-0.36, 0.4, 0.34); flame.position.set(0, -0.27, 0); flame.visible = false; lamp.add(flame); glow.visible = false; glow.position.copy(LAMP); root.add(lamp, glow);
    let held = null, plate = null, k = 0;
    const steady = plumb(kit, lamp);
    return (dt) => {
      once('tug', () => sound('blocked-door'));
      once('lamp', () => { sound('use'); held = kit.hold(lamp); });
      once('hook', () => { sound('coin'); if (held) { kit.let(held); held = null; } lamp.position.copy(LAMP); lamp.quaternion.setFromAxisAngle(V(0, 1, 0), Math.PI); flame.visible = glow.visible = true; });
      if (held) steady();
      once('board', () => { plate = new THREE.Group(); plate.add(sign); root.add(plate); sound('rustle'); });
      if (plate && !done.hung) { const R = kit.where('R', V(0, 0, 0)), L = kit.where('L', V(0, 0, 0)); plate.position.lerpVectors(R, L, 0.5); plate.position.y += 0.27; plate.position.z += 0.03; }
      once('hung', () => { sound('hit'); plate.position.copy(SIGN); });
      once('reveal', () => sound('found'));
      if (done.hook) { k = Math.min(1, k + dt * 3); glow.material.opacity = 0.45 * k; kit.lit(0xd89040, 0.16 * k * LIT); }
    };
  },
  'distant-gunshots'(kit) {
    const { root, once, sound } = kit, spots = [[-7, 5, -24], [6, 4, -26], [-3, 6, -24]], flash = spots.map(([x, y, z]) => { const o = halo(kit.glow(softBall(4), 0xffc070), 4); o.position.set(x, y, z); o.visible = false; root.add(o); return o; });
    // Indoors nothing outside shows: each one throws a window's shape of light across the floor and over them.
    const inside = kit.sight.id === 'window', panes = inside ? spots.map((_, n) => {
      const w = new THREE.Group(), mat = [];
      for (const x of [-0.3, 0.3]) for (const z of [-0.42, 0.42]) { const o = kit.glow(new THREE.PlaneGeometry(0.54, 0.76).rotateX(-Math.PI / 2), 0xffb860); o.position.set(x, 0.012, z); w.add(o); mat.push(o.material); }
      w.position.set([0.55, -0.5, 0.2][n], 0, [0.5, 0.35, 0.75][n]); w.rotation.y = [0.5, -0.45, 0.15][n]; w.visible = false; root.add(w);
      return { w, mat };
    }) : [];
    let k = 0, cur = null;
    const bang = (n) => () => { sound('far-shot'); k = 1; cur = flash[n]; };
    return (dt) => {
      once('bang', bang(0)); once('bang2', bang(1)); once('bang3', bang(2)); once('reveal', () => {});
      k = Math.max(0, k - dt * 3.6);
      flash.forEach((o, n) => { o.visible = !inside && o === cur && k > 0; o.material.opacity = k; if (inside) { panes[n].w.visible = o === cur && k > 0; for (const mt of panes[n].mat) mt.opacity = 0.34 * k; } });
      kit.lit(0xe0a060, 0.42 * k * LIT);
    };
  },
  // A Global, once the camera is back on them: what light there is of it on them.
  global(kit) {
    const { once, id } = kit;
    let f = 0;
    return (dt, t) => {
      once('back', () => { f = 0; }); once('reveal', () => {}); once('flash', () => { f = 1; }); once('beam', () => { f = 1; });
      const on = t >= (kit.ev.back ?? 0);
      f = Math.max(0, f - dt * (id === 'searchlight' ? 0.75 : 2.2));
      if (id === 'bright-moon') kit.lit(0xa8bce8, on ? 0.2 * LIT : 0);
      if (id === 'lightning-storm' || id === 'searchlight') kit.lit(0xc8d8ff, 0.28 * f * LIT);
    };
  },
  'distant-screams'(kit) {
    const { once, sound } = kit;
    return () => { once('scream', () => sound('scream')); once('reveal', () => {}); };
  },
  // The dish on their right, the jar on their left; as many coins as were saved.
  'grateful-townsfolk'(kit) {
    const { root, sight, once, done, where, sound } = kit, n = Math.min(3, kit.out.live ?? 0), DISH = V(-0.17, TOP, 0.62), JAR = V(0.2, TOP + 0.09, 0.61), P = V();
    const dish = kit.part('dish'), cover = kit.part('dishlid'), jar = new THREE.Group(), card = kit.part('tent', sight.words.card), steam = halo(kit.glow(softBall(0.09), 0xb8b4a8), 0.09);
    dish.position.copy(DISH); cover.position.set(DISH.x, DISH.y + 0.185, DISH.z); jar.position.copy(JAR); jar.add(kit.part(sight.thing)); card.position.set(0.03, TOP, 0.88); card.scale.setScalar(1.5); steam.visible = false;
    root.add(dish, cover, jar, card, steam);
    const coins = Array.from({ length: n }, (_, k) => { const o = kit.shape(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 12), 0xe0b048, { glow: 0.35 }); o.position.set(0.012 * (k - 1), -0.078 + 0.007 * k, 0.01 * (k % 2)); jar.add(o); return o; });
    let lid = null, held = null, t0 = 0, st = 0;
    return (dt, t) => {
      once('lid', () => { sound('use'); lid = true; steam.visible = true; });
      if (lid && !done.down) { cover.position.copy(where('R', P)); cover.position.y -= 0.01; }
      once('down', () => { cover.position.set(DISH.x, DISH.y + 0.185, DISH.z); steam.visible = false; sound('hit'); });
      if (steam.visible) { st += dt; steam.position.set(DISH.x + 0.02 * Math.sin(st * 5), DISH.y + 0.2 + 0.28 * (st % 0.8), DISH.z); steam.material.opacity = 0.3 * Math.sin(Math.PI * ((st % 0.8) / 0.8)); steam.scale.setScalar(0.7 + (st % 0.8)); }
      once('jar', () => { sound('coin'); held = kit.hold(jar); });
      if (held && done.pour) { coins.forEach((o, k) => { const u = (t - t0) * 3.2 - k * 0.35; if (u > 0 && o.parent !== root) { where(o, P); root.add(o); o.position.copy(P); sound('coin'); } if (o.parent === root) { where('L', P); o.position.lerp(P.add(V(0.012 * (k - 1), 0.03 + 0.006 * k, 0)), Math.min(1, dt * 14)); } }); }
      once('pour', () => { t0 = t; if (!n) sound('use'); });
      once('reveal', () => sound(n ? 'found' : 'rustle'));
      once('put', () => { if (!held) return; kit.let(held); held = null; jar.position.copy(JAR); jar.rotation.set(0, 0, 0); sound('hit'); });
      if (done.put && t > kit.ev.put + 0.3) for (const o of coins) o.visible = false;      // (in their fist)
    };
  },
  'survivors-guilt'(kit) {
    const { root, sight, stand, once, done, sound } = kit, box = kit.part(sight.thing), lamp = kit.shape(new THREE.SphereGeometry(0.014, 8, 6), 0xff3020, { glow: 1 }), ring = halo(kit.glow(softBall(0.06), 0xff3020), 0.06);
    kit.tail = 0;
    stand.position.z = 0.74;
    box.position.set(-0.05, 0.84, 0.66); lamp.position.set(-0.1, 0.915, 0.6); ring.position.copy(lamp.position); root.add(box, lamp, ring);
    let t0 = 0, k = 0, voice = 0;
    return (dt, t) => {
      k += dt;
      const on = done.play ? 0.9 : Math.sin(k * 7) > 0 ? 1 : 0;
      lamp.visible = ring.visible = on > 0; ring.material.opacity = 0.9 * on;
      once('play', () => { sound('use'); voice = 0.25; });
      if (voice > 0 && (voice -= dt) <= 0) { sound('machine-voice'); voice = done.sit ? 0 : 1.1; }
      once('reveal', () => {});
      once('turn', () => { t0 = t; sound('footstep'); });
      once('sit', () => sound('hide'));
      if (done.turn) { const e = ease((t - t0) / 0.4); kit.place(0.14 * e, 0, Math.PI * e); }
    };
  },
  // They sit in a blanket and tell it; or the blanket's there, and nobody's in it.
  'survivors-testimony'(kit) {
    const { root, stand, sight, once, where, sound } = kit;
    stand.position.z = kit.out.live ? 1.42 : 0.72;
    if (!kit.out.live) {
      const fold = kit.part('blanketfold');
      fold.position.set(0, 0.455, 0.7); root.add(fold);
      return () => { once('touch', () => sound('rustle')); once('reveal', () => {}); };
    }
    const them = kit.person(kit.out.teller ?? 'okoro', 'Sit_Talk'), wrap = kit.part(sight.card), pad = kit.part(sight.thing), pencil = kit.part('pencil'), N = V(), H = V();
    them.root.position.set(0, 0, 1.08); them.root.rotation.y = Math.PI;
    root.add(wrap);
    const neck = them.ch.root.getObjectByName('neck') ?? them.ch.aimBones.head, hips = them.ch.root.getObjectByName('hips');
    kit.hold(pad, 'L'); kit.hold(pencil, 'R');
    pad.position.set(0, 0, 0.0); pencil.rotation.z = -0.5;
    const steady = plumb(kit, pad);
    return () => {
      them.root.updateMatrixWorld(true);
      where(neck, N);
      if (hips) where(hips, H); else H.set(N.x, N.y - 0.5, N.z);
      wrap.position.set(N.x, N.y - 0.05, N.z);
      wrap.rotation.set(-Math.atan2(H.z - N.z, N.y - H.y) * 0.8, Math.PI * 0, 0);
      steady(); pad.rotateX(-0.75);
      once('write', () => sound('scribble')); once('write2', () => sound('scribble')); once('line', () => sound('scribble')); once('reveal', () => sound('evidence'));
    };
  },
  // It hangs over where they're going, and then it doesn't.
  'guardian-angel'(kit) {
    const { root, sight, once, done, sound, ev } = kit, o = kit.part(sight.thing, sight.words.loose), flat = sight.thing === 'shopsign', AT = V(0, 0, flat ? 0.86 : 0.92), HIGH = 3.1, LOW = flat ? 0.34 : 0.14;
    o.position.set(AT.x, HIGH, AT.z); root.add(o);
    let t0 = 0, down = 0, puff = null;
    return (dt, t) => {
      once('fall', () => { t0 = t; sound('door-creak'); });
      if (done.fall && !done.hit) { const u = Math.min(1, (t - t0) / Math.max(0.2, ev.hit - ev.fall)), e = Math.max(0, (u - 0.25) / 0.75); o.position.y = HIGH - (HIGH - LOW) * e * e; o.rotation.z = 0.16 * Math.min(1, u * 4) * (1 - e); }
      once('hit', () => { sound('door-bash'); o.position.y = LOW; puff = dust(kit, 0, AT.z, 0.8); });
      if (done.hit) {
        down = Math.min(1, down + dt / 0.35);
        if (flat) { const e = down * down; o.rotation.x = -(Math.PI / 2 - 0.02) * e; o.position.y = LOW * (1 - e) + 0.05 * e; o.position.z = AT.z + 0.28 * e; } else { o.rotation.z = 0.2 * ease(down); o.rotation.x = 0.06 * down; o.position.y = LOW + 0.07 * Math.sin(Math.PI * Math.min(1, down * 1.4)) * (1 - down); }
        puff?.(dt);
      }
      once('reveal', () => sound('heal'));
    };
  },
  adrenaline(kit) {
    const { once, sound, done } = kit;
    let beat = 0;
    return (dt) => { once('beat', () => { beat = 0.01; }); once('reveal', () => sound('heal')); if (done.beat && !done.reveal && (beat -= dt) <= 0) { sound('heartbeat'); beat = 0.52; } };
  },
};
// Where the Safe House's lamp and sign hang, from where they stand at its door.
export const LAMP = V(-0.46, 1.66, 0.6), SIGN = V(0, 1.71, 0.62);
