// What happens to the props in each Mindset's scene, timed by the clip's events (docs/EVENT_SCENES.md). An act is given
// the kit (eventStage.js) and returns its tick(dt, t). Metres, in the scene's frame: x to the investigator's left, y up,
// z ahead of them; the stand is already there. The points where hands meet things are also in
// tools/blender/make_event_anims.py: change both.
import * as THREE from 'three';
import { STAND_TOP, BOX } from './eventSights.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = 9.8, AHEAD = 0.72;
const FLAT = new Set(['sheet', 'slip', 'shirt']);
const LAND = [0.92, 0.3];     // where Reckless's box comes down (to their left, ahead)
const HELD = -Math.PI / 4;    // turns a sheet in the right hand so its face is to theirs

export const ACTS = {
  // `take` one out of the box, `toss` it, `grab` the box, `hit`: it leaves the hands for the ground, and spills.
  reckless(kit) {
    const { sight, root, once, rnd, fling, where, sound, done } = kit, flat = FLAT.has(sight.loose), beer = sight.loose === 'beer';
    const rest = V(0, STAND_TOP + BOX.h / 2, AHEAD - 0.08), box = kit.part(sight.box, sight.words.box), A = V(), B = V();
    box.position.copy(rest);
    root.add(box);
    let loose = null, grabbed = null, v = null;
    function spill(p) {
      sound('door-bash');
      const n = beer ? 5 : sight.loose === 'shirt' ? 6 : 11;
      for (let k = 0; k < n; k++) {
        const o = kit.loose(), a = rnd(0, Math.PI * 2), r = rnd(0.4, 1.5);
        o.rotation.set(rnd(-2, 2), rnd(-3, 3), rnd(-2, 2));
        fling(o, V(p.x, 0.2, p.z), V(Math.cos(a) * r, rnd(1.4, 2.8), Math.sin(a) * r), beer ? 0.032 : 0.006 + k * 0.0022, V(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)), flat ? 0.45 : 1);
      }
    }
    return (dt, t) => {
      once('take', () => { sound('card'); const o = kit.loose(); if (flat) o.rotation.y = HELD; loose = kit.hold(o); });
      once('toss', () => {
        if (!loose) return;
        sound('throw');
        const o = kit.let(loose);
        loose = null;
        o.rotation.set(0.4, 0.3, 1);
        fling(o, o.position.clone(), V(-1.7, 1.0, 0.7), beer ? 0.032 : 0.008, V(3, 5, 4), flat ? 0.5 : 1);
      });
      once('grab', () => { grabbed = t; });
      if (grabbed !== null && !done.hit) {
        where('R', A); where('L', B);
        const mid = A.add(B).multiplyScalar(0.5), k = Math.min(1, (t - grabbed) / 0.14);
        box.position.lerpVectors(rest, mid, k);
        box.rotation.x = -k * Math.max(0, Math.min(0.7, (mid.y - 1.2) * 0.8));     // tips back over the head
      }
      once('hit', () => {
        sound('swing');
        const p = box.position, T = 0.26, floor = BOX.h / 2;       // (thrown, not dropped: there in a quarter of a second)
        v = V((LAND[0] - p.x) / T, (floor - p.y) / T + (G * T) / 2, (LAND[1] - p.z) / T);
      });
      if (v) {
        v.y -= G * dt;
        box.position.addScaledVector(v, dt);
        box.rotation.x += dt * 5; box.rotation.z -= dt * 2;
        if (box.position.y <= BOX.h / 2) {
          v = null;
          box.position.y = BOX.d / 2;                              // on its side, open towards them
          box.rotation.set(Math.PI / 2, 0, 0.5);
          spill(box.position);
        }
      }
    };
  },

  // The receiver swings on its cord; `take` it, `drop` it: it swings again. Or a note, which flutters down.
  rushed(kit) {
    const { sight, root, once, where, sound, fling } = kit, o = kit.loose(), hang = sight.hang;
    let held = null, swing = 0.42, since = 0;
    root.add(o);
    if (!hang) { o.position.set(-0.14, STAND_TOP + 0.008, 0.62); o.rotation.set(-Math.PI / 2, 0, Math.PI + 0.12); }
    const cord = hang && kit.line('#141416', 0.011, 0.05), from = hang && V(...hang.from), END = 0.1, A = V(), B = V(), down = V();
    return (dt) => {
      since += dt;
      once('take', () => { sound(hang ? 'use' : 'card'); o.rotation.set(0, hang ? 0 : HELD, 0); held = kit.hold(o); });
      once('drop', () => {
        if (!held) return;
        const p = where(held, V());
        kit.let(held);
        held = null;
        if (hang) { sound('hit-weak'); swing = Math.max(-1, Math.min(1, Math.atan2(p.x - from.x, hang.len) * 1.4 - 0.5)); since = 0; }
        else fling(o, p, V(-0.5, 0.2, 0.2), 0.008, V(1.5, 2.5, 1), 0.22);
      });
      if (!hang) return;
      if (held) { where(held, A); o.localToWorld(B.set(0, -END, 0)); root.worldToLocal(B); cord.set(from, B, 0.1); return; }
      const a = swing * Math.exp(-0.22 * since) * Math.cos(Math.sqrt(G / hang.len) * since);
      down.set(Math.sin(a), -Math.cos(a), 0);
      B.copy(from).addScaledVector(down, hang.len);               // (it hangs from the end the cord goes into)
      cord.set(from, B, 0.012);
      o.position.copy(B).addScaledVector(down, END);
      o.rotation.set(0, Math.PI, Math.PI - a, 'ZYX');
    };
  },

  // The string goes from a fixed pin to one in the wrong place; `take` it out, `set` it where it belongs.
  meticulous(kit) {
    const { root, once, where, sound, done } = kit, Z = 0.53, FIX = V(0.2, 1.52, Z), BAD = V(-0.24, 1.22, Z), GOOD = V(-0.24, 1.5, Z);
    const string = kit.line('#c8281c', 0.009), fixed = kit.part('pin'), pin = kit.part('pin'), at = BAD.clone(), A = V();
    fixed.position.copy(FIX);
    root.add(fixed, pin);
    let k = 0;
    return (dt) => {
      once('take', () => sound('ui-tap'));
      once('set', () => sound('dice-slot'));
      if (done.take && !done.set) { k = Math.min(1, k + dt / 0.12); where('R', A); A.z = Math.min(Z, A.z + 0.05); at.lerp(A, k); }
      if (done.set) at.lerp(GOOD, Math.min(1, dt * 18));
      pin.position.copy(at);
      string.set(FIX, at);
    };
  },

  // Leaves have blown over it: each `wipe` brushes some away.
  protective(kit) {
    const { sight, root, once, rnd, fling, sound, ev } = kit;
    if (sight.top) { const top = kit.part(sight.top); top.position.set(0, 0.82, AHEAD + 0.02); top.rotation.y = 0.35; root.add(top); }
    const face = { plaque: 0.55, wall: 0.55, chair: 0.52 }[sight.stand] - 0.012, leaves = [];
    for (let k = 0; k < 9; k++) {
      const o = kit.part('leaf');
      o.position.set(rnd(-0.21, 0.21), 0.44 + (k / 9) * 0.24, face - 0.003 * (k % 3) + (sight.stand === 'plaque' ? (k / 9) * 0.035 : 0));
      o.rotation.set(-1.45, rnd(-3, 3), 0, 'XYZ');
      root.add(o);
      leaves.push(o);
    }
    const brush = (n) => {
      sound('footstep');
      for (const o of leaves.splice(-n)) fling(o, o.position.clone(), V(rnd(0.3, 0.9), rnd(0.1, 0.6), rnd(-0.6, -0.2)), 0.006, V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)), 0.22);
    };
    return () => {
      once('wipe', () => brush(ev.wipe2 === undefined ? 9 : 5));
      once('wipe2', () => brush(9));
    };
  },

  // `press`: the tape plays, the briefcase's lid comes open a crack, the card falls off the key.
  curious(kit) {
    const { sight, root, once, sound, done } = kit, up = sight.up, thing = kit.part(sight.thing);
    const moving = [], at = V(-0.02, up, AHEAD - 0.1);
    thing.position.copy(at);
    root.add(thing);
    const card = sight.card && kit.part(sight.card, sight.words.card);
    if (card) { card.position.set(sight.does === 'fall' ? -0.02 : 0.34, up, sight.does === 'fall' ? AHEAD - 0.13 : AHEAD + 0.08); card.rotation.y = sight.does === 'fall' ? 0 : -0.35; card.scale.setScalar(1.45); root.add(card); }
    if (sight.does === 'fall') thing.position.z = AHEAD + 0.06;
    if (sight.does === 'play') for (const x of [-0.09, 0.09]) { const r = kit.part('reel'); r.position.set(at.x + x, up + 0.092, at.z + 0.035); root.add(r); moving.push(r); }
    if (sight.does === 'open') {
      const lid = kit.part('caselid');
      lid.position.copy(at); root.add(lid); moving.push(lid);
      const chain = kit.line('#8a8f94', 0.014, 0.07);
      chain.set(V(at.x + 0.05, up + 0.375, at.z + 0.035), V(0.55, up + 0.17, AHEAD + 0.02));
    }
    let k = 0, turn = 0;
    return (dt) => {
      once('press', () => sound(sight.does === 'play' ? 'ui-tap' : sight.does === 'open' ? 'reload' : 'card'));
      if (!done.press) return;
      k = Math.min(1, k + dt * (sight.does === 'fall' ? 3.2 : 2));
      if (sight.does === 'play') { turn += dt * 2.6 * k; for (const r of moving) r.rotation.y = -turn; }
      if (sight.does === 'open') moving[0].rotation.x = -0.34 * k * (2 - k);
      if (sight.does === 'fall') { card.rotation.x = -1.35 * k * k; card.position.z = AHEAD - 0.13 - 0.05 * k; }
    };
  },

  // It lies tipped over towards them, on its hinge. `grab`, `slip`: a finger's width and back down. `lift`, `shove`: the
  // hands take it up, and it stands. What was under it runs for it.
  mighty(kit) {
    const { sight, stand, root, once, where, sound, done } = kit, L = sight.len, hinge = 0.46 + L, A = V(), B = V();
    const thick = { newsbox: 0.43, striker: 0.29, shelves: 0.27 }[sight.stand], reach = Math.hypot(L, thick);
    // How far up it is when the edge in their hands is `h` high. It lies on what's under it, that end 0.43 m off the ground.
    const tilt = (h) => Math.max(0, Math.asin(Math.min(0.985, h / reach)) - Math.atan2(thick, L)), REST = tilt(0.43), GRIP = 0.095;
    const pet = kit.part(sight.under), start = V(0.27, 0, 0.82);
    pet.position.copy(start);
    pet.rotation.y = -1.45;
    root.add(pet);
    stand.position.set(0, 0, hinge);
    let up = REST, speed = 0, free = null, stood = false;
    const LIE = 0.035;
    return (dt, t) => {
      once('grab', () => sound('use'));
      once('slip', () => sound('hit-weak'));
      once('lift', () => sound('use'));
      once('shove', () => sound('swing'));
      const holding = (done.grab && !done.slip) || (done.lift && !done.shove);
      if (holding) {
        where('R', A); where('L', B);
        const want = Math.max(REST, tilt((A.y + B.y) / 2 - GRIP));
        up += (want - up) * Math.min(1, dt * 22);
        speed = 0;
      } else if (done.shove) {
        if (!stood) {
          speed += dt * 9; up += (speed + 1.3) * dt;
          if (up >= Math.PI / 2 - LIE) { stood = true; speed = 0; up = Math.PI / 2 - LIE; sound(sight.stand === 'striker' ? 'midnight-bell' : 'crate-drop'); }
        } else { speed += dt; up = Math.PI / 2 - LIE + 0.05 * Math.exp(-5 * speed) * Math.sin(speed * 16); }
      } else if (up > REST) { speed += dt * 9; up = Math.max(REST, up - speed * dt); }
      // (face down with its front on the ground: turned about its foot, which rises by its thickness)
      const a = Math.PI / 2 - LIE - up;
      stand.rotation.x = -a;
      stand.position.y = thick * Math.max(0, Math.sin(a));
      if (free === null && up > REST + 0.4) { free = t; sound('footstep'); }
      if (free !== null) {
        const s = Math.max(0, t - free), k = Math.min(1, s / 0.75), run = k * k * (3 - 2 * k);
        pet.position.set(start.x + 0.36 * Math.sin(run * 2.2), 0.07 * Math.abs(Math.sin(k * Math.PI * 4)), start.z - 0.42 * run);
        pet.rotation.y = k < 1 ? -1.45 + 1.5 * run : 0.05 + Math.min(1, (s - 0.75) * 3) * 1.15;       // (round to their feet, and looks up at them)
        pet.rotation.x = k < 1 ? 0.18 * Math.sin(k * Math.PI * 8) : 0;
      } else if (!done.lift) pet.rotation.y = -1.45 + 0.12 * Math.sin(t * 9);                // caught, and wriggling
    };
  },

  // The hourglass (a Cursed Object: kit.stage is 'find', 'hold', 'heads', 'tails' or 'leave'). It stays between the hands,
  // its ends in them; one hand alone holds it by its end. Used, it runs like any other, stops, and runs *up*.
  hourglass(kit) {
    const { sight, root, once, rnd, fling, where, sound, done } = kit, D = 0.14, Y = V(0, 1, 0), SAND = '#c07a1c';
    kit.tail = 0;                                                  // (each part ends in its last pose)
    const rest = V(-0.06, STAND_TOP + D, AHEAD - 0.16), R = V(), L = V(), at = V(), up = V(0, 1, 0), want = V();
    if (sight.card) { const c = kit.part(sight.card, null, sight.art); c.position.set(0.26, STAND_TOP, AHEAD - 0.06); c.rotation.y = -0.3; c.scale.setScalar(1.3); root.add(c); }
    const o = kit.part('hourglass');
    o.position.copy(rest);
    root.add(o);
    // Glass and sand: the top bulb's sand is a cone standing in the neck, the bottom's a heap on its floor.
    const bulb = (s) => [[0.113, 0.044], [0.095, 0.05], [0.06, 0.044], [0.03, 0.022], [0.006, 0.006]].map(([y, r]) => new THREE.Vector2(r, y * s));
    for (const s of [1, -1]) o.add(kit.shape(new THREE.LatheGeometry(s > 0 ? bulb(1).reverse() : bulb(-1), 12), '#cfe4ea', { clear: 0.72 }));
    const cone = new THREE.LatheGeometry([[0, 0.004], [0.019, 0.03], [0.04, 0.06], [0.044, 0.078], [0, 0.074]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
    const heap = new THREE.LatheGeometry([[0.043, 0], [0.047, 0.018], [0.04, 0.045], [0, 0.072]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
    const ends = [1, -1].map((s) => {
      const g = new THREE.Group(), a = kit.shape(cone, SAND, { glow: 0.35 }), b = kit.shape(heap, SAND, { glow: 0.35 });
      b.position.y = -0.113;                                       // (in a frame where this bulb is the bottom one)
      const low = new THREE.Group(); low.add(b); if (s > 0) low.rotation.z = Math.PI;
      if (s < 0) a.rotation.z = Math.PI;
      g.add(a, low); o.add(g);
      return { s, full: s < 0 ? 1 : 0, a, b };
    });
    const stream = kit.shape(new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5), SAND, { glow: 0.5 }), bits = [];
    o.add(stream);
    const grit = new THREE.BoxGeometry(0.009, 0.009, 0.009);
    for (let k = 0; k < 6; k++) { const g = kit.shape(grit, '#ffc050', { glow: 1 }); o.add(g); bits.push(g); }
    let held = 0, flow = 0, clock = 0, coin = null, gone = 0, next = 0, inHand = false;
    return (dt, t) => {
      clock += dt;
      const one = kit.stage === 'find' ? !done.both : (kit.stage === 'tails' || kit.stage === 'leave') && done.one;
      once('take', () => { inHand = true; sound('use'); });
      once('both', () => {});
      once('one', () => {});
      once('turn', () => sound('use'));
      once('run', () => { flow = -0.55; });
      once('back', () => { flow = 1.1; sound('heal'); });
      once('drop', () => { flow = -9; sound('hit-weak'); });
      once('coin', () => { if (kit.answer?.lost !== null) { coin = kit.part('obol'); root.add(coin); } });
      once('down', () => { inHand = false; sound('dice-slot'); });
      once('reveal', () => sound(kit.stage === 'heads' ? 'evidence' : 'trap'));
      where('R', R); where('L', L);
      if (inHand) {
        // `up`: which way its first end points. The right hand has that end.
        if (one) want.set(0, kit.stage === 'tails' ? -1 : 1, 0); else want.subVectors(R, L).normalize();
        up.lerp(want, Math.min(1, dt * (one ? 9 : 26))).normalize();
        at.copy(R).addScaledVector(up, -D);
        held = Math.min(1, held + dt / 0.12);
      } else { up.lerp(Y, Math.min(1, dt * 12)).normalize(); at.copy(rest); held = Math.max(0, held - dt / 0.15); }
      o.position.lerpVectors(rest, at, inHand ? held : 0);
      o.quaternion.setFromUnitVectors(Y, up);
      // The sand. `flow`: how fast the top fills (below 0: it falls, as sand does).
      const top = ends[up.y >= 0 ? 0 : 1], low = ends[up.y >= 0 ? 1 : 0];
      const move = Math.max(-top.full, Math.min(low.full, flow * dt));
      top.full += move; low.full -= move;
      for (const e of ends) {
        const isTop = e === top;
        e.a.visible = isTop && e.full > 0.01; e.b.visible = !isTop && e.full > 0.01;
        e.a.scale.setScalar(Math.max(0.01, Math.cbrt(e.full)));
        e.b.scale.set(0.45 + 0.55 * Math.sqrt(e.full), Math.max(0.01, e.full), 0.45 + 0.55 * Math.sqrt(e.full));
      }
      const running = Math.abs(move) > 1e-6, dir = up.y >= 0 ? 1 : -1, floor = 0.113 - 0.072 * low.full;
      stream.visible = running;
      stream.scale.y = Math.max(0.001, floor); stream.position.y = -dir * floor / 2;
      bits.forEach((b, k) => {
        b.visible = running && flow > 0;
        const u = (clock * 2.4 + k / bits.length) % 1;
        b.position.set(0.004 * Math.sin(k * 7), -dir * floor * (1 - u), 0.004 * Math.cos(k * 5));
      });
      // Heads: it goes on up, out of the glass.
      if (kit.stage === 'heads' && done.back && (next -= dt) <= 0) {
        next = 0.035;
        fling(kit.shape(grit, '#ffc050', { glow: 1 }), V(at.x + rnd(-0.05, 0.05), at.y + D + rnd(0, 0.03), at.z + rnd(-0.05, 0.05)), V(rnd(-0.22, 0.22), rnd(0.15, 0.4), rnd(-0.18, 0.18)), -9, V(rnd(-4, 4), rnd(-4, 4), 0), -0.03);
      }
      // Tails: the Obol in their other palm goes to sand, and runs through their fingers.
      if (coin) {
        coin.position.set(L.x, L.y + 0.035, L.z + 0.015);
        if (done.reveal) {
          gone = Math.min(1, gone + dt / 0.55);
          coin.scale.set(1 - gone * 0.75, Math.max(0.05, 1 - gone), 1 - gone * 0.75);
          coin.visible = gone < 1;
          if (gone < 1 && (next -= dt) <= 0) {
            next = 0.025;
            fling(kit.shape(grit, SAND, { glow: 0.5 }), V(L.x + rnd(-0.03, 0.03), L.y - 0.02, L.z + rnd(-0.03, 0.03)), V(rnd(-0.08, 0.08), 0, rnd(-0.08, 0.08)), 0.005, V(0, rnd(-3, 3), 0), 0.5);
          }
        }
      }
    };
  },

  // It leans on the post; `take` it, and it's theirs to the end.
  shepherd(kit) {
    const { root, once, sound } = kit, o = kit.loose();
    kit.tail = 0;                                                  // (it ends held high: no arm coming down with it)
    o.position.set(-0.16, 1.0, 0.56);
    o.rotation.set(0, Math.PI, -0.06);
    root.add(o);
    return () => once('take', () => { sound('use'); o.rotation.set(0, HELD, 0); kit.hold(o); });
  },
};
