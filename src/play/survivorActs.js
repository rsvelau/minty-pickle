// What happens in each survivor's scene (docs/EVENT_SCENES.md): acts as in eventActs.js, for survivorSights.js. The points where
// hands meet are also in tools/blender/make_event_anims_4.py to _6.py: change both.
import * as THREE from 'three';
import { SURVIVORS, theirClip } from './survivorSights.js';
import { halo, softBall } from './softLight.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };
const BACK = 0.5;          // from where they'd stand to what's behind them, sat down
const CAR = { wide: 1.0, along: 0.15 };

// The survivor (or `who`, the other of two), playing what goes with whatever the investigator is at. Returns { them, tick }.
function other(kit, who = SURVIVORS[kit.id], model = kit.out.model) {
  const clip = (part) => theirClip(kit.id, part, kit.short(), who), once = (part) => typeof who.theirs[part] !== 'string';     // (a clip with no short version is a loop, or their leave)
  const them = kit.person(model, clip('find'));
  them.root.position.set(who.at[0], 0, who.at[1]); them.root.rotation.y = who.turn;
  for (const d of who.dress ?? []) { const o = kit.part(d.part); o.position.set(...d.on); them.ch.root.getObjectByName(d.bone).add(o); }
  let stage = kit.stage;
  them.act(clip('find'), once('find') ? who.theirs.hold : clip('find'));
  them.ch.update(0.5, {}); them.ch.oneShot.action.time = 0;      // (as they are from the first frame, not getting there)
  return { them, tick() {
    if (kit.stage === stage) return;
    stage = kit.stage;
    if (stage === 'hold') them.act(who.theirs.hold); else them.act(clip(stage), stage === 'leave' ? null : once(stage) ? 'Idle' : clip(stage));
  } };
}
// Away from them, from the clip's `turn` on: round to the open side, and off.
function walkOff(kit) {
  let k = 0;
  return (dt) => {
    if (kit.stage !== 'leave' || !kit.done.turn) { kit.once('turn', () => {}); return; }
    k += dt;
    const way = -2.5 * ease(k / 0.75), far = 0.95 * Math.max(0, k - 0.3);
    kit.place(Math.cos(-2.5) * far, 0, way, true, Math.sin(-2.5) * far);
  };
}

// How far through [a, b] of the clip's events they are, 0-1.
const through = (kit, t, a, b) => (kit.ev[a] === undefined ? 0 : ease((t - kit.ev[a]) / (kit.ev[b] - kit.ev[a])));
// What's behind someone sat on the ground.
function behind(kit) {
  const s = SURVIVORS[kit.id], { stand, sight } = kit, far = 0.5 + (sight.deep ?? 0.02);
  stand.position.set(s.at[0] - Math.sin(s.turn) * far, 0, s.at[1] - Math.cos(s.turn) * far);
  stand.rotation.y = s.turn - Math.PI;
}
// A card's own prop, by the grip, `turn` about it. An empty group for one with nothing to hold.
function gripped(kit, card, turn = 0) { const h = new THREE.Group(), o = card && kit.gear(card.id); if (o) { o.rotation.y = turn; h.add(o); } return h; }
// Something in the survivor's right (or left) hand; returns what takes it out again.
function inTheirs(them, o, side = 'R') { them.ch.socket(`socket_hand_${side}`).add(o); return () => o.removeFromParent(); }
// What the card gave, out of their hand and into the investigator's: `draw`, `give`, `stow` in the clip's events.
function handOver(kit, them) {
  let drop = null, held = null;
  const card = () => kit.answer?.got?.[0];
  return () => {
    kit.once('draw', () => { if (card()) drop = inTheirs(them, gripped(kit, card(), Math.PI)); });
    kit.once('give', () => { drop?.(); drop = null; if (!card()) return; kit.sound('use'); held = kit.hold(gripped(kit, card())); });
    kit.once('stow', () => { if (held) { kit.root.remove(kit.let(held)); held = null; } });
  };
}

export const SURVIVOR_ACTS = {
  // Off their bicycle, or only down: two slats and a bandage.
  injured(kit) {
    const { root, once, sound, sight } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit);
    behind(kit);
    if (sight.also) { const o = kit.part(sight.also); o.position.set(-0.75, 0, 1.6); o.rotation.y = 0.5; root.add(o); }
    const splint = kit.part(s.wears.part);
    splint.position.y = s.wears.along; splint.visible = false; them.ch.root.getObjectByName(s.wears.bone).add(splint);
    let roll = null;
    return (dt) => {
      tick(); off(dt);
      once('down', () => sound('rustle'));
      if (kit.stage !== 'live') return;
      once('slats', () => { splint.visible = true; sound('use'); roll = kit.hold(kit.part('gauze')); });
      once('wrap', () => sound('rustle'));
      once('tie', () => { sound('rustle'); if (roll) { root.remove(kit.let(roll)); roll = null; } });
      once('up', () => sound('footstep'));
    };
  },
  // Under a table with it: then a weapon to hold on to, and out.
  huddled(kit) {
    const { root, stand, once, sound } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit);
    stand.position.set(0, 0, 0.92); stand.scale.y = 1.07;
    let mine = null, theirs = null;
    return (dt, t) => {
      tick(); off(dt);
      if (kit.stage !== 'live') return;
      const gave = kit.answer?.gave?.[0];
      once('take', () => { sound('rustle'); if (gave) { mine = gripped(kit, gave); mine.rotation.z = 1.45; mine = kit.hold(mine); } });     // (level: there's a table over it)
      once('give', () => { if (mine) { root.remove(kit.let(mine)); mine = null; theirs = gripped(kit, gave); inTheirs(them, theirs); } sound('use'); });
      once('out', () => sound('rustle'));
      const u = (t - kit.ev.out) / (kit.ev.clear - kit.ev.out), k = ease(u / 0.6);      // (out from under it first, then up)
      them.root.position.z = s.at[1] - 0.62 * k;
      if (theirs) theirs.rotation.z = 1.45 * (1 - ease((u - 0.6) / 0.4));
      if (u > -0.3) kit.place(-0.3 * ease(u + 0.3), 0, 0);
    };
  },
  insane(kit) {
    const { stand, once, sound } = kit, { tick } = other(kit), off = walkOff(kit);
    stand.position.set(0.1, 0, 1.6);
    return (dt) => { tick(); off(dt); once('hurt', () => sound('hit')); once('grab', () => sound('rustle')); };
  },
  // The beam across the backs of their legs, a pipe under it, and the investigator on the other end.
  trapped(kit) {
    const { root, stand, sight, once, sound, where, rnd } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit), give = handOver(kit, them);
    stand.position.set(0, 0, 1.95);
    const beam = kit.part(sight.thing), low = sight.thing === 'trunk' ? 0.33 : 0.3;
    beam.position.set(0, low, 1.97); beam.rotation.set(0, 0.12, 0.05); root.add(beam);
    const pipe = kit.line(0x6a6e72, 0.034), A = V(), B = V(), tip = V(), way = V();
    pipe.show(false);
    let fall = 0, away = null;
    return (dt, t) => {
      tick(); off(dt);
      if (kit.stage !== 'live') return;
      give();
      once('take', () => { sound('reload'); pipe.show(true); });
      once('lift', () => sound('timber'));
      once('out', () => sound('rustle'));
      const up = kit.done.drop ? 0 : 0.2 * through(kit, t, 'lift', 'high');
      if (kit.done.drop) fall = Math.min(1, fall + dt / 0.16);
      beam.position.y = kit.done.drop ? low + 0.2 - (0.2 + low - 0.12) * fall * fall : low + up;
      beam.rotation.z = 0.05 + up * 0.5;
      them.root.position.z = s.at[1] - 0.6 * through(kit, t, 'out', 'clear');
      once('drop', () => {
        sound('blocked'); away = V(-0.34, 0.5, 0.95);
        for (let k = 0; k < 10; k++) kit.fling(kit.shape(new THREE.BoxGeometry(0.03, 0.03, 0.04), 0x8a8478), V(rnd(-0.6, 0.6), 0.15, 1.9), V(rnd(-0.8, 0.8), rnd(0.4, 1.3), rnd(-0.6, 0.2)), 0.015, V(rnd(-8, 8), rnd(-8, 8), 0));
      });
      if (kit.done.take && !away) {
        where('R', A); where('L', B); tip.set(-0.3, 0.14 + up, 1.95);
        way.subVectors(A, tip).normalize(); A.addScaledVector(way, 0.14); pipe.set(tip, A);
      } else if (away) { away.y = Math.max(0.02, away.y - dt * 2.4); pipe.set(tip.set(-0.42, 0.02, 1.7), A.set(-0.5, away.y, 0.45)); }
    };
  },
  // Her hands held till they stop; two Obols in them; then the kit.
  nurse(kit) {
    const { root, stand, once, sound, where } = kit, { them, tick } = other(kit), off = walkOff(kit);
    stand.position.set(-0.15, 0, 1.6);
    const box = kit.part('kitbox'), lid = kit.part('kitlid'), hinge = new THREE.Group();
    hinge.position.set(0, 0.142, 0.1); hinge.add(lid); lid.rotation.y = 0; box.add(hinge);
    box.position.set(-0.05, 0, 0.42); box.rotation.y = 0.12; root.add(box);
    let open = 0, drop = null;
    const strip = kit.line(0xc9c4b4, 0.026), A = V(), B = V();
    strip.show(false);
    return (dt, t) => {
      tick(); off(dt);
      if (kit.done.open) open = Math.min(1, open + dt * 4);
      hinge.rotation.x = 1.75 * ease(open);
      if (kit.stage !== 'live') return;
      once('calm', () => sound('rustle'));
      once('pay', () => sound('coin'));
      once('open', () => sound('reload'));
      once('gauze', () => { drop = inTheirs(them, kit.part('gauze')); });
      once('wrap', () => { sound('rustle'); strip.show(true); });
      if (kit.done.wrap && !kit.done.tie) { where('R', A); where(them.ch.socket('socket_hand_R'), B); strip.set(A, B); }
      once('tie', () => { strip.show(false); drop?.(); });
    };
  },
  // Shaken awake, hauled up; a ring of keys, at the third pocket.
  drunk(kit) {
    const { root, once, sound } = kit, { them, tick } = other(kit), off = walkOff(kit);
    behind(kit);
    const bottle = kit.part('flask'); bottle.rotation.set(0, 0, 0); bottle.position.set(0.0, -0.03, 0.02); bottle.rotation.x = Math.PI / 2;
    let empty = inTheirs(them, bottle), ring = null, mine = null;
    return (dt) => {
      tick(); off(dt);
      if (kit.stage !== 'live') return;
      once('wake', () => { empty?.(); empty = null; root.add(bottle); bottle.position.set(0.95, 0.036, 0.62); bottle.rotation.set(0, 0.8, Math.PI / 2); sound('reload'); });
      once('up', () => sound('rustle'));
      once('find', () => sound('rustle'));
      once('keys', () => { ring = inTheirs(them, kit.part('keys')); sound('coin'); });
      once('give', () => { ring?.(); ring = null; mine = kit.hold(kit.part('keys')); sound('coin'); });
      once('stow', () => { if (mine) { root.remove(kit.let(mine)); mine = null; } });
    };
  },
  // Nothing to see of what clings to him: only their breath, all at once.
  priest(kit) {
    const { root, stand, once, sound } = kit, { them, tick } = other(kit), off = walkOff(kit), give = handOver(kit, them), breath = [];
    stand.position.set(0.32, 0, 1.15);
    return (dt) => {
      tick(); off(dt);
      if (kit.stage === 'live') give();
      once('cold', () => {
        sound('heartbeat');
        for (const [x, z] of [[0, 0.3], [0.64, 0.42]]) for (let k = 0; k < 5; k++) { const o = kit.shape(new THREE.IcosahedronGeometry(0.024, 1), 0xb8c8d0, { clear: 0.88 }); o.position.set(x, 1.0, z); root.add(o); breath.push({ o, age: -k * 0.06, x: (k % 3 - 1) * 0.05 }); }
      });
      for (const b of breath) { b.age += dt; const k = Math.max(0, b.age); b.o.position.z += dt * 0.32 * Math.max(0, 1 - k); b.o.position.y += dt * 0.09; b.o.position.x += dt * b.x; b.o.visible = k > 0 && k < 1.1; b.o.scale.setScalar(0.6 + 2.4 * k * Math.max(0.05, 1 - k / 1.1)); }
      once('bless', () => sound('heal'));
      once('up', () => sound('rustle'));
    };
  },
  // Up on what he preaches from, down off it, and much too close.
  prophet(kit) {
    const { root, stand, sight, once, sound } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit), UP = 0.3;
    stand.position.set(0, 0, 1.0);
    if (sight.also) { const o = kit.part(sight.also, sight.words.also); o.position.set(-0.75, 0, 1.35); o.rotation.y = 0.25; root.add(o); }
    them.root.position.y = UP;
    return (dt, t) => {
      tick(); off(dt);
      once('see', () => sound('voices'));
      if (kit.stage !== 'live') return;
      const k = through(kit, t, 'down', 'land');
      them.root.position.z = s.at[1] - 0.52 * k; them.root.position.y = k < 0.55 ? UP : UP * (1 - ease((k - 0.55) / 0.45));
      once('land', () => sound('footstep'));
      once('grab', () => sound('rustle'));
      once('point', () => sound('voices'));
    };
  },
  couple(kit) {
    const { stand, once, sound } = kit, s = SURVIVORS[kit.id], he = other(kit), she = other(kit, s.mate, kit.out.mate), off = walkOff(kit), give = handOver(kit, he.them);
    stand.position.set(0, 0, 1.0);
    return (dt) => { he.tick(); she.tick(); off(dt); if (kit.stage === 'live') { give(); once('hold', () => sound('rustle')); once('up', () => sound('footstep')); } };
  },
  // Boots, and then the rest of him.
  mechanic(kit) {
    const { root, stand, once, sound } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit), OUT = 0.9, NEAR = 0.75, H = 0.09;
    stand.position.set(0.72, 0, 1.95);
    const board = kit.part('creeper'); root.add(board);
    board.rotation.y = Math.PI;
    const wrench = gripped(kit, { id: 'pipe-wrench' }), lamp = kit.shape(new THREE.SphereGeometry(0.03, 8, 6), 0xffd890, { glow: 1 });
    let drop = inTheirs(them, wrench);
    lamp.position.set(0.85, 0.46, 2.35); root.add(lamp);
    return (dt, t) => {
      tick(); off(dt);
      let out = 0, up = H, near = NEAR * (kit.stage === 'find' ? ease((t - kit.ev.see) / (kit.ev.down - kit.ev.see)) : 1);
      if (kit.stage === 'live') {
        once('knock', () => sound('use')); once('knock2', () => sound('use'));
        once('roll', () => { sound('reload'); drop?.(); drop = null; });
        out = through(kit, t, 'roll', 'out');
        near = NEAR * (1 - ease((t - kit.ev.roll * 0.95) / (kit.ev.sit - kit.ev.roll)));
        up = H * (1 - through(kit, t, 'up', 'reveal'));
        once('up', () => sound('rustle'));
      }
      them.root.position.z = s.at[1] - OUT * out; them.root.position.y = up;
      board.position.set(s.at[0], 0, s.at[1] - OUT * (out - (kit.stage === 'live' ? through(kit, t, 'up', 'reveal') : 0)));     // (and back under it, as he gets up)
      if (kit.stage !== 'leave') kit.place(near, 0, 0);
      else if (!kit.done.turn) kit.place(NEAR, 0, 0);
    };
  },
  // Coins under it; the sign; the lock; and him, waving them in.
  shopkeeper(kit) {
    const { root, stand, sight, once, sound } = kit, { them, tick } = other(kit), off = walkOff(kit), DOOR = 0.95;
    stand.position.set(0, 0, DOOR);
    const leaf = new THREE.Group(), sign = new THREE.Group(); leaf.add(kit.part('shopleaf'));
    leaf.position.set(-0.405, 0, DOOR); root.add(leaf);
    const shut = kit.part('doorsign', sight.words.shut), open = kit.part('doorsign', sight.words.open); open.rotation.y = Math.PI; open.position.z = 0.002;
    sign.add(shut, open); sign.position.set(0.405, 1.78, 0.03); leaf.add(sign);
    const coins = [0, 1].map((k) => { const o = kit.part('obol'); o.visible = false; o.position.set(-0.02 + k * 0.05, 0.008, 0.6 + k * 0.03); root.add(o); return o; });
    const lamp = kit.shape(new THREE.PlaneGeometry(0.61, 1.13), 0xffc878, { glow: 0.55, clear: 0.35 }); lamp.position.set(0.405, 1.33, 0.062); lamp.rotation.y = Math.PI; leaf.add(lamp);
    lamp.visible = false;
    let flip = 0, wide = 0;
    them.root.visible = false;
    return (dt, t) => {
      tick(); off(dt);
      if (kit.stage !== 'live') return;
      once('knock', () => sound('blocked')); once('knock2', () => sound('blocked'));
      once('coin', () => { sound('coin'); for (const o of coins) o.visible = true; });
      coins.forEach((o, k) => { o.position.z = 0.6 + k * 0.03 + 0.42 * through(kit, t, 'slide', 'gone'); if (kit.done.gone) o.visible = false; });
      once('gone', () => { sound('rustle'); lamp.visible = true; });
      once('flip', () => sound('use'));
      if (kit.done.flip) flip = Math.min(1, flip + dt * 4);
      sign.rotation.y = Math.PI * ease(flip);
      once('open', () => { sound('reload'); them.root.visible = true; });
      const to = kit.done.open ? 1 : 0;
      wide += (to - wide) * Math.min(1, dt * 7);
      them.root.position.z = 1.75 - 0.45 * ease((t - kit.ev.open - 0.15) / 0.5);     // (into the doorway)
      leaf.rotation.y = -2.3 * wide;
    };
  },
  // Her bag, picked up for her; a light in each eye.
  doctor(kit) {
    const { root, stand, once, sound } = kit, { them, tick } = other(kit), off = walkOff(kit), bag = kit.part('docbag');
    stand.position.set(-0.1, 0, 1.6);
    bag.position.set(-0.2, 0.3, 0.46); bag.rotation.y = 0.5; root.add(bag);
    const pen = new THREE.Group(), barrel = kit.shape(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 6), 0x2a2c30), bulb = kit.shape(new THREE.SphereGeometry(0.009, 6, 5), 0xfff4d0, { glow: 1 });
    bulb.position.y = 0.064; pen.add(barrel, bulb);
    let mine = null, drop = null;
    const upright = (o) => { const p = o.parent; if (p) { const q = new THREE.Quaternion(); p.getWorldQuaternion(q); o.quaternion.copy(q.invert()).multiply(root.getWorldQuaternion(new THREE.Quaternion())); } };    // (it hangs, whatever the hand does)
    return (dt) => {
      tick(); off(dt);
      if (kit.stage !== 'live') return;
      once('lift', () => { bag.rotation.y = 0; mine = kit.hold(bag); sound('use'); });
      once('pass', () => { if (mine) { bag.removeFromParent(); mine = null; } inTheirs(them, bag, 'L'); sound('rustle'); });
      if (kit.done.lift) upright(bag);
      once('light', () => { drop = inTheirs(them, pen); sound('reload'); });
      once('dark', () => { drop?.(); drop = null; });
    };
  },
  // The one survivor with something in him, and only while it speaks.
  possessed(kit) {
    const { root, stand, once, sound } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit);
    stand.position.set(-0.1, 0, 1.75);
    const cold = halo(kit.glow(softBall(0.9), 0x5a8a9a), 0.9), mist = [];
    cold.position.set(s.at[0], 1.35, s.at[1] + 0.25); root.add(cold);
    let has = 0, mine = null, since = 0;
    return (dt, t) => {
      tick(); off(dt);
      if (kit.stage !== 'live') { cold.material.opacity = 0; return; }
      const on = kit.done.still && !kit.done.gone ? 1 : 0;
      has += (on - has) * Math.min(1, dt * (on ? 3.5 : 14));
      since += dt;
      cold.material.opacity = 0.26 * has * (0.8 + 0.2 * Math.sin(since * 23));
      them.root.position.y = 0.11 * has;
      them.root.position.z = s.at[1] - 0.12 * through(kit, t, 'gone', 'caught');
      once('still', () => { sound('heartbeat'); const g = kit.answer?.gave?.[0]; if (g) mine = kit.hold(gripped(kit, g)); });
      once('speak', () => sound('voices'));
      if (kit.done.speak && on && mist.length < 14 && since > mist.length * 0.09 + kit.ev.speak) { const o = kit.shape(new THREE.IcosahedronGeometry(0.024, 1), 0xa8c0c8, { clear: 0.86 }); o.position.set(s.at[0], 1.68, s.at[1] - 0.14); root.add(o); mist.push({ o, age: 0 }); }
      for (const q of mist) { q.age += dt; q.o.position.z -= dt * 0.35 * Math.max(0, 1 - q.age); q.o.position.y -= dt * 0.12; q.o.scale.setScalar(0.5 + 2.2 * q.age * Math.max(0.05, 1 - q.age / 1.3)); q.o.visible = q.age < 1.3; }
      once('gone', () => { sound('death'); if (mine) { root.remove(kit.let(mine)); mine = null; } });
      once('caught', () => sound('rustle'));
    };
  },
  // Walking when they see him, walking when they've let him by.
  sleeper(kit) {
    const { stand, sight, once, sound } = kit, s = SURVIVORS[kit.id], { them, tick } = other(kit), off = walkOff(kit), PACE = 0.62 / 1.4, FAST = 1.7;
    stand.position.set(sight.stand === 'cot' ? 1.0 : 0.5, 0, sight.stand === 'cot' ? 1.3 : 2.9); if (sight.stand === 'cot') stand.rotation.y = 0.5;
    const len = kit.short() ? 1.1 : 2.2;
    return (dt, t) => {
      tick(); off(dt);
      const a = them.ch.oneShot?.action; if (a) a.timeScale = kit.stage === 'live' || kit.stage === 'find' ? FAST : 1;
      if (kit.stage === 'find') them.root.position.z = s.at[1] + PACE * FAST * Math.max(0, len - t);
      if (kit.stage !== 'live') return;
      const w = kit.ev.walk;
      if (a && t < w) a.timeScale = 0.25;
      them.root.position.z = s.at[1] - PACE * FAST * Math.max(0, t - w);
      once('aside', () => sound('footstep'));
      const k = ease((t - kit.ev.aside) / 0.55);
      kit.place(0, 0, 0, true, -0.62 * k);
    };
  },
  // The weapon, weighed; then his.
  inmate(kit) {
    const { root, stand, once, sound, where } = kit, { them, tick } = other(kit), off = walkOff(kit), chain = ['L', 'R'].map(() => kit.line(0x9a9ea2, 0.009, 0.015)), A = V(), B = V();     // (what's left of a chain, on each)
    stand.position.set(0, 0, 1.65);
    const wrists = ['L', 'R'].map((x) => { const o = new THREE.Group(); o.position.y = 0.235; them.ch.root.getObjectByName(`forearm_${x}`).add(o); return o; });
    let mine = null;
    return (dt) => {
      tick(); off(dt);
      wrists.forEach((w, k) => { where(w, A); A.y -= 0.03; B.copy(A); B.y -= 0.09; chain[k].set(A, B); });
      once('see', () => sound('reload'));
      if (kit.stage !== 'live') return;
      const g = kit.answer?.gave?.[0];
      once('draw', () => { sound('rustle'); if (g) mine = kit.hold(gripped(kit, g)); });
      once('give', () => { sound('use'); if (mine) { root.remove(kit.let(mine)); mine = null; inTheirs(them, gripped(kit, g)); } });
    };
  },
  deputy(kit) {
    const { root, stand, sight, once, where, sound } = kit, s = SURVIVORS[kit.id], two = other(kit), { them } = two, off = walkOff(kit);
    stand.position.set(s.at[0] - Math.sin(s.turn) * BACK, 0, s.at[1] - Math.cos(s.turn) * BACK);
    stand.rotation.y = s.turn - Math.PI;
    let blue = null;
    if (sight.car) {
      const car = new THREE.Group();
      car.rotation.y = Math.PI / 2; car.position.set(CAR.along, 0, CAR.wide);
      car.add(kit.part('shell'));
      for (const x of [0.84, -0.84]) for (const z of [1.53, -1.61]) { const h = new THREE.Group(); h.position.set(x, 0.35, z); if (x < 0) h.rotation.y = Math.PI; h.add(kit.part('tyre')); car.add(h); }
      blue = halo(kit.glow(softBall(0.7), 0x3050ff), 0.7); blue.position.set(0.36, 1.56, -0.31); car.add(blue);
      stand.add(car);
    } else for (const o of stand.children) o.position.z += sight.deep;
    const radio = kit.part('walkie'), led = kit.shape(new THREE.SphereGeometry(0.006, 6, 5), 0xff3020, { glow: 1 });
    radio.position.set(-0.62, 0.002, -0.42); radio.rotation.y = 0.7; led.position.set(-0.018, 0.04, -0.056); radio.add(led); stand.add(radio);
    const band = kit.part(s.wears.part), arm = them.ch.root.getObjectByName(s.wears.bone), strip = kit.line(0xc9c4b4, 0.028), A = V(), B = V();
    band.position.y = s.wears.along; band.visible = false; arm.add(band);
    const show = (on) => { strip.show(on); };
    show(false);
    let roll = null, gun = null, wrap = 0, t0 = 0;
    // What he hands over is whatever the card dealt (his sidearm, more often something stranger), grip first if it has one.
    const grip = (turn) => { const h = new THREE.Group(), g = kit.answer?.got?.[0], o = g && kit.gear(g.id); if (o) { o.rotation.y = turn; h.add(o); } return h; };
    return (dt, t) => {
      two.tick(); off(dt);
      t0 += dt;
      led.visible = Math.sin(t0 * 5) > 0;
      if (blue) blue.material.opacity = 0.5 * Math.max(0, Math.sin(t0 * 6.5)) * (Math.sin(t0 * 1.7) > -0.3 ? 1 : 0.1);     // (its lamp on its last legs)
      once('see', () => sound('walkie'));
      once('down', () => sound('rustle'));
      if (kit.stage !== 'live') return;
      once('take', () => { const o = kit.part('gauze'); roll = kit.hold(o); });
      once('wrap', () => { sound('rustle'); band.visible = true; show(true); });
      if (kit.done.wrap && !kit.done.tie) wrap = Math.min(1, (t - kit.ev.wrap) / (kit.ev.tie - kit.ev.wrap));
      band.scale.set(1, 0.25 + 0.75 * wrap, 1);
      if (kit.done.wrap && roll) { where(band, A); where(roll, B); strip.set(A, B); }
      once('tie', () => { sound('rustle'); show(false); wrap = 1; if (roll) { root.remove(kit.let(roll)); roll = null; } });
      once('draw', () => { gun = grip(Math.PI); them.ch.socket('socket_hand_R').add(gun); });
      once('give', () => { gun?.removeFromParent(); gun = null; if (!kit.answer?.got?.length) return; sound('use'); gun = kit.hold(grip(0)); });
      once('stow', () => { if (gun?.children.length) { root.remove(kit.let(gun)); gun = null; } });
      once('up', () => sound('rustle'));
    };
  },
};
