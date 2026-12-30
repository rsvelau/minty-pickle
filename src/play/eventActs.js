// What happens to the props in each Mindset's scene, timed by the clip's events (docs/EVENT_SCENES.md). An act is given
// the kit (eventStage.js) and returns its tick(dt, t). Metres, in the scene's frame: x to the investigator's left, y up,
// z ahead of them; the stand is already there. The points where hands meet things are also in
// tools/blender/make_event_anims.py: change both.
import * as THREE from 'three';
import { STAND_TOP, BOX } from './eventSights.js';
import { ART } from './eventArt.js';
import { TOWN_ACTS } from './townActs.js';
import { SURVIVOR_ACTS } from './survivorActs.js';
import { PLACE_ACTS } from './placeActs.js';
import { ATTACK_ACTS } from './attackActs.js';
import { FIND_ACTS } from './findActs.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const G = 9.8, AHEAD = 0.72;
const FLAT = new Set(['sheet', 'slip', 'shirt']);
const LAND = [0.92, 0.3];     // where Reckless's box comes down (to their left, ahead)
const HELD = -Math.PI / 4;    // turns a sheet in the right hand so its face is to theirs

export const ACTS = {
  ...TOWN_ACTS, ...SURVIVOR_ACTS, ...PLACE_ACTS, ...ATTACK_ACTS, ...FIND_ACTS,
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
  // The Hiding Spot, which is on the board (hideouts.js): its cover opens and shuts, and they go in (`sight.way`).
  // The page goes where the hands go, its face to theirs; then letters come off it, and a word is left.
  cypher(kit) {
    const { sight, root, once, where, sound, done } = kit, [w, h] = sight.size, from = V(...sight.from), A = V(), B = V(), at = V();
    kit.tail = 0.5;
    const pic = kit.picture(w, h, { px: 288, glow: 0.1 }), page = new THREE.Group(), turn = new THREE.Quaternion(), seat = kit.part(sight.seat);
    pic.o.rotation.y = 0;
    const back = kit.shape(new THREE.BoxGeometry(w, h, sight.page === 'book' ? 0.02 : 0.0015), sight.page === 'book' ? '#6a2a2a' : '#d8d0ba');
    back.position.z = sight.page === 'book' ? -0.011 : -0.0012;
    page.add(pic.o, back);
    page.position.copy(from);
    page.rotation.set(sight.up ? 0 : -Math.PI / 2, sight.up ? Math.PI : 0, sight.up ? 0 : Math.PI, 'YXZ');
    const rest = page.quaternion.clone();
    root.add(page);
    seat.position.set(0.42, 0, -0.42); seat.rotation.y = 0.4;
    root.add(seat);
    const drawn = V(0.42, 0, -0.42);
    let struck = 0, ring = 0, mark = false, u = 0, fold = 0, pencil = null;
    const draw = () => pic.draw(ART.cypher, sight.page, struck, ring, mark);
    draw();
    const strike = (n) => { struck = n; draw(); sound('scribble'); };
    return (dt) => {
      once('take', () => sound('card'));
      once('sit', () => { drawn.set(0, 0, -0.42); sound('footstep'); });      // (drawn up behind them)
      once('pencil', () => { const p = kit.part('pencil'); p.rotation.set(0.9, 0, -0.35); pencil = kit.hold(p); p.position.set(0, -0.03, 0.05); });
      once('x1', () => strike(1)); once('x2', () => strike(2)); once('x3', () => strike(4));
      once('line', () => { mark = true; draw(); sound('scribble'); });
      once('ring', () => { ring = 0.01; sound('scribble'); });
      once('wave', () => sound('use'));
      once('fold', () => sound('card'));
      once('put', () => sound('rustle'));
      seat.position.lerp(drawn, Math.min(1, dt * 14));
      if (ring > 0 && ring < 1) { ring = Math.min(1, ring + dt / 0.4); draw(); }
      if (done.fold) fold = Math.min(1, fold + dt / 0.25);
      page.scale.x = 1 - 0.5 * fold;
      const taken = kit.stage !== 'find' || done.take, put = kit.stage === 'leave' && done.put;
      u = Math.max(0, Math.min(1, u + ((taken && !put ? 1 : -1) * dt) / 0.22));
      where('R', A); where('L', B);
      // Between the hands; in the left one while the right has the pencil, or is at their mouth.
      const one = kit.stage === 'use' ? 1 : kit.stage === 'late' ? (done.wave ? 1 : 0) : 0, both = Math.min(1, u * 1.4);
      if (kit.stage === 'find' && u < 1) at.copy(A); else at.lerpVectors(A, B, 0.5);
      if (one) { at.lerp(B, (kit.solo = Math.min(1, (kit.solo ?? 0) + dt / 0.2))); at.x -= w * 0.4 * kit.solo; }
      page.position.copy(at).lerp(from, 1 - both);
      page.position.y += h * (done.wave ? 0.45 : kit.stage === 'use' ? 0.1 : 0.32) * both;
      kit.toEyes(page);
      turn.copy(page.quaternion);
      page.quaternion.copy(rest).slerp(turn, both);
      if (pencil) pencil.visible = kit.stage === 'use';
    };
  },

  // A plank off the bench, then the hammer; the nailed one prised off, and what's behind it. Or, on a door (`bar`), two put up.
  boards(kit) {
    const { root, stand, once, where, sound, fling, done } = kit, A = V(), B = V(), add = (x, y, z, turn = 0, wide = 1) => { const o = kit.part('board'); o.position.set(x, y, z); o.rotation.set(-Math.PI / 2 * (turn ? 0 : 1), 0, 0); o.scale.x = wide; root.add(o); return o; };
    kit.tail = 0.5;
    const pile = [add(0.02, 0.753, 0.62), add(-0.03, 0.753, 0.78), add(0.01, 0.778, 0.6)], nailed = [add(0, 1.02, 0.86, 1, 0.52), add(0, 1.15, 0.86, 1, 0.5)], top = pile[2], home = top.position.clone();
    const hammer = kit.part('hammer');
    nailed[1].rotation.z = 0.07;
    hammer.position.set(-0.36, 0.76, 0.55); hammer.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.2, 'YXZ');
    root.add(hammer);
    let held = null, up = false, pry = 0, bar = null, back = 0;
    const take = () => { if (held) return; sound('use'); hammer.rotation.set(0, 0, 0); held = kit.hold(hammer); };
    const spark = () => sound('hammer');
    return (dt, t) => {
      once('lift', () => { up = true; sound('rustle'); });
      once('down', () => { up = false; sound('hit'); });
      once('take', take);
      if (up) { where('R', A); where('L', B); top.position.lerpVectors(A, B, 0.5); top.position.z += 0.03; top.rotation.z = Math.atan2(B.y - A.y, B.x - A.x); }
      else { top.position.lerp(home, Math.min(1, dt * 20)); top.rotation.z *= 0.8; }
      if (kit.stage === 'use') {
        once('creak', () => { pry = 0.1; sound('door-creak'); }); once('creak2', () => { pry = 0.16; sound('door-creak'); });
        once('pop', () => { pry = 0; sound('door-bash'); nailed.forEach((o, k) => fling(o, o.position.clone(), V(-0.9 - k * 0.5, 1.4 + k * 0.5, -0.5 - k * 0.3), 0.02 + k * 0.026, V(3, 2 - k, 4))); });
        once('reveal', () => sound('found'));
        if (!done.pop) nailed.forEach((o, k) => { o.rotation.y += (pry * (k ? 0.5 : 1) - o.rotation.y) * Math.min(1, dt * 16); o.position.x = 0.3 * (1 - Math.cos(o.rotation.y)); o.position.z = 0.86 - 0.3 * Math.sin(o.rotation.y); });
      }
      if (kit.stage === 'leave') {
        once('put', () => { if (!held) return; kit.let(held); held = null; hammer.position.set(-0.36, 0.76, 0.55); hammer.rotation.set(-Math.PI / 2, 0, Math.PI / 2 + 0.2, 'YXZ'); sound('hit'); });
        once('pat', () => sound('footstep')); once('pat2', () => sound('footstep'));
      }
      if (kit.stage !== 'bar') return;
      // At a door now: the bench stayed where it was.
      if (!bar) {
        take();
        stand.visible = false;
        for (const o of [...pile, ...nailed]) o.visible = false;
        bar = [add(0, 1.36, 0.6, 1, 1.25), add(0.5, 0.62, 0.55, 1, 1.25)];
        bar[0].rotation.z = 0.03; bar[1].rotation.set(-0.12, 0, Math.PI / 2 - 0.05);
      }
      for (const n of ['hit', 'hit2', 'hit3', 'hit4']) once(n, spark);
      once('next', () => sound('rustle'));
      if (done.next) { const o = bar[1], k = Math.min(1, dt * 14); o.position.lerp(V(0, 0.98, 0.6), k); o.rotation.z += (-0.05 - o.rotation.z) * k; o.rotation.x *= 1 - k; }
      once('turn', () => sound('footstep'));
      once('back', () => sound('door-bash'));
      if (done.turn) { back = Math.min(1, back + dt / 0.45); const e = back * back * (3 - 2 * back); kit.place(0.3 * e, 0, -Math.PI * e); }
    };
  },

  // The keys off their hook, or off the sign. (The camera goes to the truck: play.js.)
  truck(kit) {
    const { root, once, sound } = kit, keys = kit.loose();
    kit.tail = 0;
    keys.position.set(-0.08, 1.33, 0.665);
    root.add(keys);
    let held = null, swing = 0, t0 = 0;
    return (dt) => {
      t0 += dt;
      once('take', () => { sound('coin'); held = kit.hold(keys); swing = 0.5; });
      once('jingle', () => { sound('coin'); swing = 0.7; });
      once('reveal', () => sound('coin'));
      swing *= 1 - dt * 0.8;
      // (hung from their fingers, straight down whatever the hand does)
      if (held) { root.getWorldQuaternion(keys.quaternion); keys.quaternion.premultiply(held.getWorldQuaternion(new THREE.Quaternion()).invert()); keys.rotateZ(swing * Math.sin(t0 * 14)); }
    };
  },

  // At the driver's door: `open(k)` is the truck's own.
  boarding(kit) {
    const { open, once, sound, place, ev, done } = kit, ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    kit.tail = 0;
    const smear = kit.shape(new THREE.CircleGeometry(0.17, 14), '#5a6a70', { clear: 0.45 });
    smear.rotation.y = Math.PI; smear.position.set(0.06, 1.36, 0.6); smear.scale.set(1.2, 0.85, 1); smear.visible = false;
    kit.root.add(smear);
    return (dt, t) => {
      once('rub', () => sound('rustle')); once('rub2', () => { sound('rustle'); smear.visible = true; });
      once('stick', () => sound('blocked'));
      once('open', () => { smear.visible = false; sound('door-creak'); });
      once('shut', () => sound('door-bash'));
      const step = ease(ev.open - 0.05, ev.in - 0.05, t), into = ease(ev.duck, ev.up, t);
      open(ease(ev.open, ev.in - 0.05, t) * (1 - ease(ev.up - 0.02, ev.shut + 0.05, t)));
      place(-0.34 * step + 1.36 * into, 0.3 * ease(ev.duck - 0.05, ev.duck + 0.25, t), Math.PI / 2 * ease(ev.up - 0.3, ev.up, t), !(done.shut), -0.12 * step + 0.02 * into);
    };
  },

  hiding(kit) {
    const { sight, far, open, place, ev, once, sound } = kit;
    const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    const high = (u) => { const w = sight.way; for (let k = 1; k < w.length; k++) if (u <= w[k][0]) { const [a, p] = w[k - 1], [b, q] = w[k]; return p + (q - p) * ease(a, b, u); } return w.at(-1)[1]; };
    kit.tail = 0;
    return (dt, t) => {
      once('lift', () => sound('rustle'));
      once('drop', () => sound('rustle'));
      once('pat', () => sound('footstep'));
      once('pat2', () => sound('footstep'));
      once('shut', () => sound('hide'));
      if (/^Find/.test(kit.clip)) { open(ease(ev.lift, ev.open, t)); return; }
      if (/^Leave/.test(kit.clip)) { open(1 - ease(ev.drop, ev.shut, t)); return; }
      const u = Math.min(1, Math.max(0, (t - ev.in) / (ev.turn - ev.in)));
      place((far + (sight.deep ?? 0)) * ease(0, 1, u), high(u), Math.PI * ease(ev.turn - 0.1, ev.pull, t), t < ev.pull + (ev.shut - ev.pull) * (sight.gone ?? 1));
      open(1 - ease(ev.pull, ev.shut, t), t >= ev.shut);
    };
  },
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

  // The rest of the Cursed Objects: ordinary until they're used.
  // The Spirit Board: `wipe` the dust off; the pointer goes where their hands go (it is taking them), and at `hurt` flies off.
  'spirit board'(kit) {
    const { sight, root, once, where, sound, fling } = kit, at = V(0, STAND_TOP, AHEAD - 0.05), R = V(), L = V(), to = V();
    kit.tail = 0;
    priced(kit, 0.32);
    const lid = kit.part('boxlid', null, 'spiritbox'), board = kit.part('spiritboard', null, 'spiritboard'), o = kit.part('planchette');
    lid.position.set(0.02, STAND_TOP, AHEAD + 0.14); board.position.copy(at);
    const dust = kit.picture(0.44, 0.3, { clear: true, px: 256 });
    lying(dust.o); dust.o.position.set(at.x, at.y + 0.016, at.z);
    dust.draw(ART.dust, 1);
    o.position.set(0, STAND_TOP + 0.012, at.z - 0.02);
    root.add(lid, board, dust.o, o);
    let gone = false, moan = 0;
    return (dt) => {
      once('wipe', () => { sound('card'); dust.draw(ART.dust, kit.ev.wipe2 ? 0.45 : 0); });
      once('wipe2', () => { sound('card'); dust.draw(ART.dust, 0); });
      once('pull', () => sound('coin'));
      once('fast', () => sound('coin'));
      once('reveal', () => sound('evidence'));
      once('hurt', () => { gone = true; fling(o, o.position.clone(), V(0.5, 1.9, 1.1), 0.012, V(5, 9, 3)); });
      if (gone || kit.stage === 'find' || kit.stage === 'leave') return;
      where('R', R); where('L', L);
      to.addVectors(R, L).multiplyScalar(0.5);
      to.x = Math.max(-0.17, Math.min(0.17, to.x)); to.z = Math.max(at.z - 0.09, Math.min(at.z + 0.09, to.z + 0.09)); to.y = STAND_TOP + 0.012;
      moan += dt;
      o.rotation.y = (o.position.x - to.x) * 2.5 + 0.05 * Math.sin(moan * 3);
      o.position.lerp(to, Math.min(1, dt * 25));
    };
  },

  // The tape: `take` it off the set, `feed` it, `in`: the screen wakes. Each Jolt_Tape is an Attack on it; `off`: nothing more.
  tape(kit) {
    const { root, once, where, sound } = kit, telly = V(0, STAND_TOP, AHEAD + 0.05), face = telly.z - 0.143, R = V(), mouth = V(-0.02, STAND_TOP + 0.0725, face);
    kit.tail = 0;
    priced(kit, 0.34);
    const set = kit.part('telly'), o = kit.part('tape', kit.sight.words.label ?? 'HOME MOVIES'), screen = kit.picture(0.32, 0.21, { glow: 0.9, px: 256 });
    set.position.copy(telly); screen.o.position.set(0, STAND_TOP + 0.235, face);
    screen.mat.emissiveIntensity = 0; screen.draw(ART.telly, 0, 0);
    // Its light: a haze round the glass, and on them.
    const haze = kit.picture(1.0, 0.8, { glow: 0.6, clear: true, px: 128 });
    haze.o.position.set(0, STAND_TOP + 0.24, face - 0.02); haze.mat.depthWrite = false; haze.o.visible = false;
    haze.draw((g, w, h) => { const r = g.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w * 0.4); r.addColorStop(0, 'rgba(90,150,255,.5)'); r.addColorStop(1, 'rgba(90,150,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    const rest = V(-0.04, STAND_TOP + 0.3735, AHEAD + 0.05);
    o.position.copy(rest);
    root.add(set, screen.o, haze.o, o);
    let held = null, feeding = 0, on = false, clock = 0, frame = 0, seen = 0, inside = false;
    return (dt) => {
      clock += dt;
      once('take', () => { sound('use'); const g = new THREE.Group(); o.position.set(0, 0, 0); o.rotation.set(-Math.PI / 2, 0, 0); g.add(o); g.rotation.y = HELD; held = kit.hold(g); });
      once('feed', () => { const p = kit.where(held, V()); held.removeFromParent(); held = null; root.add(o); o.position.copy(p); o.rotation.set(-Math.PI / 2, 0, 0); feeding = 1; });
      once('in', () => { sound('dice-slot'); feeding = 2; });
      once('reveal', () => { on = true; sound('evidence'); });
      once('hurt', () => { seen = 0.42; sound('hit-weak'); });
      once('off', () => { on = false; screen.mat.emissiveIntensity = 0; screen.draw(ART.telly, 0, 0); sound('dice-slot'); });
      once('away', () => { if (!held) return; const p = kit.where(held, V()); held.removeFromParent(); held = null; root.add(o); o.position.copy(p); feeding = -1; });
      if (feeding === 1) { where('R', R); R.z += 0.07; o.position.lerp(R, Math.min(1, dt * 14)); o.rotation.x *= 1 - Math.min(1, dt * 12); }
      if (feeding === 2 && !inside) { o.rotation.x = 0; o.position.lerp(mouth, Math.min(1, dt * 16)); mouth.z += dt * 0.3; if (mouth.z > face + 0.07) { inside = true; o.visible = false; on = true; } }
      if (feeding === -1) { o.position.lerp(rest, Math.min(1, dt * 14)); o.rotation.x *= 1 - Math.min(1, dt * 14); }
      seen -= dt;
      haze.o.visible = on;
      if (!on && inside) kit.lit('#000000', 0);
      if (on && (frame -= dt) <= 0) {
        frame = 0.07;
        const mode = seen > 0 ? 3 : kit.done.reveal || kit.clip === 'Jolt_Tape' || kit.clip === 'Quiet_Tape' ? 2 : 1;
        screen.draw(ART.telly, mode, 1 + (clock * 60 | 0));
        screen.mat.emissiveIntensity = seen > 0 ? 1.6 : 0.8 + 0.25 * Math.sin(clock * 31);
kit.lit('#3a7aff', seen > 0 ? 0.028 : 0.009 + 0.004 * Math.sin(clock * 23));
      }
    };
  },

  // The tarot deck: `take` it, `fan` it, `lay` three. `card`, `card2` are turned; `card3` turns itself. `last` comes up to them.
  'tarot deck'(kit) {
    const { root, once, sound } = kit, w = 0.105, h = 0.175, y = STAND_TOP + 0.004, Z = AHEAD - 0.1;
    kit.tail = 0;
    priced(kit, 0.36);
    const back = kit.picture(w, h, { px: 128 });
    back.draw(ART.tarotback);
    const slab = new THREE.BoxGeometry(w, h, 0.001);
    // A card on its own axes: its back towards -z, whatever it says towards +z.
    const card = (which) => {
      const g = new THREE.Group(), b = back.o.clone();
      b.position.z = -0.0012; g.add(kit.shape(slab, '#e8dcc0'), b);
      if (which === undefined) { const c = back.o.clone(); c.rotation.y = 0; c.position.z = 0.0012; g.add(c); }
      else { const f = kit.picture(w, h, { px: 192, glow: 0.12 }); f.draw(ART.tarot, which); f.o.rotation.y = 0; f.o.position.z = 0.0012; g.add(f.o); }
      return g;
    };
    const deck = new THREE.Group();
    for (let k = 0; k < 6; k++) { const c = card(); c.position.y = k * 0.003; c.rotation.set(Math.PI / 2, 0, 0); deck.add(c); }
    deck.position.set(0, y, AHEAD - 0.14);
    root.add(deck);
    const fan = new THREE.Group();
    for (let k = 0; k < 7; k++) { const p = new THREE.Group(), c = card(); c.position.y = h * 0.42; p.add(c); p.position.z = k * 0.003; fan.add(p); }
    // On the table: `turn` 0: its back up, 1: its face.
    const row = [0.14, 0, -0.14, 0].map((x, k) => { const g = new THREE.Group(), c = card(k); g.add(c); g.position.set(x, y + (k === 3 ? 0 : 0.003), Z); g.visible = false; root.add(g); return { g, c, turn: 0, to: 0 }; });
    const pose = (r) => { r.c.rotation.set(Math.PI / 2, 0, 0); r.g.rotation.z = Math.PI * r.turn; r.g.position.y = y + 0.003 + Math.sin(Math.PI * r.turn) * w * 0.6; };
    row.forEach(pose);
    let held = null, open = 0, spread = 0, laid = 0;
    const flip = (k) => { row[k].to = 1; sound('card'); };
    return (dt) => {
      once('take', () => { sound('card'); held = kit.hold(deck); deck.rotation.set(-Math.PI / 2, HELD, 0); });
      once('fan', () => { sound('card'); held.removeFromParent(); held = null; const g = new THREE.Group(); g.add(fan); g.rotation.y = -HELD; kit.hold(g, 'L'); open = 1; });
      once('lay', () => { laid = 0.001; });
      once('card', () => flip(0));
      once('card2', () => flip(1));
      once('card3', () => { flip(2); sound('night-warning'); });
      once('last', () => { const r = row[3]; sound('card'); r.g.rotation.set(0, 0, 0); r.g.position.set(0, 0, 0); r.c.rotation.set(0, Math.PI, 0); const g = new THREE.Group(); g.add(r.g); g.rotation.y = HELD; r.g.position.y = h * 0.3; kit.hold(g); r.taken = true; });
      once('reveal', () => sound('evidence'));
      once('away', () => { open = -1; sound('card'); });
      if (laid > 0) { laid += dt; row.forEach((r, k) => { if (!r.g.visible && laid > 0.13 * Math.min(k, 2)) { r.g.visible = true; sound('card'); } }); }
      for (const r of row) if (!r.taken && r.turn < r.to) { r.turn = Math.min(1, r.turn + dt / 0.3); pose(r); }
      spread += (Math.max(0, open) - spread) * Math.min(1, dt * 9);
      fan.children.forEach((p, k) => { p.rotation.z = (k - 3) * 0.17 * spread; });
      if (open < 0 && spread < 0.25 && fan.parent?.parent) { fan.parent.removeFromParent(); root.add(deck); deck.position.set(0.02, y, AHEAD - 0.14); deck.rotation.set(0, 0, 0); }
    };
  },

  // The portrait: the sheet comes off (`take`, `pull`); from `touch` on what ails them goes into it; `smile`.
  portrait(kit) {
    const { stand, root, once, where, sound, rnd } = kit, sheet = kit.part('dustsheet'), pic = kit.picture(0.5, 0.66), R = V(), REST = V(0, 1.765, AHEAD - 0.005), DOWN = V(-0.62, 0.1, 0.42);
    kit.tail = 0;
    pic.o.position.set(0, 1.35, -0.004); stand.add(pic.o);
    pic.draw(ART.portrait);
    sheet.position.copy(REST); root.add(sheet);
    const motes = [];
    let pull = -1, hurt = 0, going = false, drawn = 0;
    return (dt) => {
      once('take', () => sound('use'));
      once('pull', () => { pull = 0; sound('throw'); });
      once('touch', () => { going = true; sound('heal'); });
      once('reveal', () => {});
      once('smile', () => { pic.draw(ART.portrait, 1, 1); sound('night-warning'); });
      if (pull >= 0 && pull < 1) {
        pull = Math.min(1, pull + dt / 0.5);
        const e = pull * pull * (3 - 2 * pull);
        sheet.position.lerpVectors(REST, DOWN, e); sheet.position.y += 0.18 * Math.sin(Math.PI * Math.min(1, pull * 1.6));
        sheet.position.z = REST.z + (DOWN.z - REST.z) * Math.min(1, pull * 2.2);
        sheet.scale.set(1 - 0.35 * e, 1 - 0.9 * e, 1 + 1.6 * e); sheet.rotation.set(0, 0.7 * e, 0.4 * Math.sin(Math.PI * pull));
      }
      if (going && hurt < 1) {
        hurt = Math.min(1, hurt + dt / Math.max(0.4, (kit.ev.smile - kit.ev.touch) * 0.7));
        if (hurt - drawn > 0.07 || hurt === 1) { drawn = hurt; pic.draw(ART.portrait, hurt, 0); }
        if (motes.length < 26) { const o = kit.shape(MOTE, '#8a5ac8', { glow: 0.8 }); motes.push({ o, u: 0, a: V(rnd(-0.12, 0.12), rnd(0.95, 1.4), 0.16), b: V(rnd(-0.12, 0.1), rnd(1.3, 1.55), AHEAD - 0.02) }); root.add(o); }
      }
      where('R', R);
      for (const m of motes) {
        if (m.u >= 1) continue;
        m.u = Math.min(1, m.u + dt / 0.6);
        // Out of them, along the arm, into the paint.
        if (m.u < 0.6) m.o.position.lerpVectors(m.a, R, m.u / 0.6); else m.o.position.lerpVectors(R, m.b, (m.u - 0.6) / 0.4);
        m.o.scale.setScalar(1 - 0.6 * m.u);
        m.o.visible = m.u < 1;
      }
    };
  },

  // Its card, drawn again: the portrait is there, and it's them.
  curse(kit) {
    const { stand, once, sound } = kit, pic = kit.picture(0.5, 0.66);
    kit.tail = 2.1;                                                // (they fall in it)
    pic.o.position.set(0, 1.35, -0.004); stand.add(pic.o);
    pic.draw(ART.portrait, 0, 0, kit.likeness());
    return () => { once('see', () => sound('night-warning')); once('hurt', () => {}); };
  },

  // The sinkhole: `sag`: it gives a little; `go`: it falls in, and what stood on it goes after; then the dust.
  sinkhole(kit) {
    const { stand, far, open, once, rnd, fling, sound, root, sight } = kit, boards = sight.made === 'boards';
    const COLS = { road: ['#4a4c50', '#5a5c60', '#7a7264'], ground: ['#4a5636', '#4a3828', '#5e4a34'], boards: ['#8a6844', '#9c7850', '#5c4229'] }[sight.made];
    const puffs = [], start = V(0.35, 0, far + 1.0);
    const soft = kit.picture(1, 1, { clear: true, px: 64 });
    soft.draw((g, w) => { const c = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2), col = boards ? '150,136,116' : '140,132,122'; c.addColorStop(0, `rgba(${col},0.42)`); c.addColorStop(0.5, `rgba(${col},0.2)`); c.addColorStop(1, `rgba(${col},0)`); g.fillStyle = c; g.fillRect(0, 0, w, w); });
    soft.mat.depthWrite = false; soft.mat.polygonOffset = false;
    let went = null, tip = 0, v = 0, set = false;
    open(0);
    const way = V(0, 0, 0), axis = V(0, 0, 0), turn = new THREE.Quaternion(), q = new THREE.Quaternion(), up = V(0, 1, 0);
    // What stands by it is on the side away from the camera, where the hole doesn't hide it.
    const place = () => {
      if (kit.eye) { const e = root.worldToLocal(V(0, 0, 0).copy(kit.eye.position)); start.x = e.x > 0 ? -0.85 : 0.85; start.z = far + 0.8; }
      stand.position.copy(start);
      way.set(-start.x, 0, far - start.z).normalize(); axis.set(way.z, 0, -way.x);
      turn.setFromAxisAngle(up, boards ? 0.9 : 0.4); stand.quaternion.copy(turn);
    };
    stand.position.copy(start);
    const puff = (n, r, x, z) => { for (let k = 0; k < n; k++) { const a = rnd(0, 6.28), o = soft.o.clone(); o.position.set(x + Math.cos(a) * r, 0.12, z + Math.sin(a) * r); root.add(o); puffs.push({ o, age: 0, size: rnd(0.7, 1.3), v: V(Math.cos(a) * 0.3, rnd(0.25, 0.55), Math.sin(a) * 0.3) }); } };
    return (dt, t) => {
      if (!set) { set = true; root.updateMatrixWorld(true); place(); }
      once('sag', () => { sound('throw'); puff(3, 0.15, 0.09, far - 1.05); });
      once('go', () => {
        went = t; sound('door-bash');
        for (let k = 0; k < 12; k++) {
          const a = rnd(0, 6.28), r = rnd(0.1, 0.8), o = kit.shape(new THREE.BoxGeometry(rnd(0.12, 0.3), 0.04, boards ? 0.12 : rnd(0.12, 0.26)), COLS[k % 3]);
          o.rotation.y = rnd(0, 3);
          fling(o, V(Math.cos(a) * r, 0.05, far + Math.sin(a) * r), V(-Math.cos(a) * 0.3, rnd(0, 0.9), -Math.sin(a) * 0.3), -2.6, V(rnd(-4, 4), rnd(-2, 2), rnd(-4, 4)));
        }
        puff(12, 0.95, 0, far);
      });
      if (went !== null) {
        // It goes in two bites: most of it, then the rest of the edge.
        const s = t - went, bite = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
        open(0.2 + 0.55 * bite(s / 0.22) + 0.25 * bite((s - 0.4) / 0.25));
        // What stood by it: the edge goes from under it, it tips, and slides in.
        if (s > 0.45 && stand.visible) {
          tip = Math.min(1.9, tip + dt * (1.2 + tip * 4)); v += dt * 1.9;
          stand.position.addScaledVector(way, Math.min(v, 1.6) * dt);
          if (tip > 0.8) stand.position.y -= dt * (1 + (tip - 0.8) * 5);
          stand.quaternion.copy(q.setFromAxisAngle(axis, tip)).multiply(turn);
          if (stand.position.y < -1.2) { stand.visible = false; sound('coin'); }
        }
      }
      for (const p of puffs) {
        p.age += dt;
        const k = p.age / 1.5;
        p.o.visible = k < 1;
        if (kit.eye) p.o.quaternion.copy(root.quaternion).invert().multiply(kit.eye.quaternion);
        p.o.position.addScaledVector(p.v, dt * (1 - 0.5 * k));
        p.o.scale.setScalar(p.size * (0.4 + 1.2 * Math.sqrt(Math.min(1, k * 2))) * (k > 0.4 ? Math.max(0.01, 1 - (k - 0.4) / 0.6) : 1));
      }
    };
  },

  // Flooded Out: `rush`: it comes, from the split pipe or up the drain; `up`, `down`: a foot out of it, and in again.
  'flooded-out'(kit) {
    const { far, open, once, rnd, fling, sound } = kit, drop = new THREE.BoxGeometry(0.03, 0.03, 0.03);
    let rush = null, gap = 0;
    open(0.001);
    const splash = (x, z, n, v = 1) => { for (let k = 0; k < n; k++) { const a = rnd(0, 6.28), s = rnd(0.3, 0.9) * v; fling(kit.shape(drop, k % 2 ? '#a8c4cc' : '#7f9ea8'), V(x, 0.08, z), V(Math.cos(a) * s, rnd(0.8, 2) * v, Math.sin(a) * s), 0.03, V(rnd(-6, 6), 0, rnd(-6, 6))); } };
    return (dt, t) => {
      once('rush', () => { rush = t; sound('splash'); splash(0, far, 14, 1.3); });
      if (rush !== null) {
        const u = Math.min(1, (t - rush) / 2.2);
        open(Math.max(0.02, 1 - (1 - u) * (1 - u)));
        gap -= dt;
        if (gap < 0) { gap = 0.12; splash(rnd(-0.15, 0.15), far - rnd(0.1, 0.4), 2, 0.7); }
      }
      once('up', () => { sound('splash'); splash(0.12, 0.2, 7); }); once('down', () => splash(0.12, 0.2, 9));
      once('up2', () => { sound('splash'); splash(-0.12, 0.2, 7); }); once('down2', () => splash(-0.12, 0.2, 9));
    };
  },

  // Flickering Lights: `tap`: it brightens at a finger, `die`: it goes, `back`: and comes on again, as bad as before.
  'flickering-lights'(kit) {
    const { open, once, sound, lit, sight } = kit, col = { bulb: '#ffcf80', worklight: '#fff0c8', neon: '#ff5a48' }[sight.made];
    let tap = -9, died = null, back = false, side = 0;
    const buzz = (t) => (Math.floor(t * 13) * 7919 % 10 > 4 ? 0.9 : 0.2);
    return (dt, t) => {
      once('tap', () => { tap = t; sound('blocked'); }); once('tap2', () => { tap = t; sound('blocked'); });
      once('die', () => { died = t; sound('spark'); });
      once('back', () => { back = true; sound('spark'); });
      const k = back ? buzz(t) : died !== null ? Math.max(0, t - died < 0.07 ? 1 : 0) : t - tap < 0.16 ? 0.05 : tap > 0 ? 1 : t < 0.3 ? 1 : buzz(t);
      if (!side || t < 0.35) side = kit.eye ? Math.sign(kit.root.worldToLocal(kit.eye.position.clone()).x) || 1 : 1;     // (its face to the camera's side)
      open(1, k, side);
      lit(col, 0.007 * k);
    };
  },

  // Overgrown Brambles: `snag`, `snag2`: a cane has hold of a sleeve; `tear`: they're loose of both.
  'overgrown-brambles'(kit) {
    const { far, open, once, rnd, fling, sound, line, where } = kit, held = {}, hand = V(0, 0, 0), leaf = new THREE.BoxGeometry(0.05, 0.004, 0.03);
    open(1);
    const from = { R: V(-0.42, 0.62, far - 0.45), L: V(0.4, 0.55, far - 0.45) };
    const bits = (p, n, v) => { for (let k = 0; k < n; k++) fling(kit.shape(leaf, k % 2 ? '#7a5a30' : '#5a3c2c'), V(p.x, p.y, p.z), V(rnd(-0.8, 0.8) * v, rnd(0.2, 1.5) * v, rnd(-1, 0.2) * v), 0.01, V(rnd(-5, 5), rnd(-5, 5), 0), 0.5); };
    const snag = (s) => { held[s] = line('#5a3a2c', 0.016, 0.05); sound('rustle'); where(s, hand); bits(hand, 4, 0.6); };
    return () => {
      once('snag', () => snag('R')); once('snag2', () => snag('L'));
      once('tear', () => { sound('swing'); sound('rustle'); for (const s of Object.keys(held)) { where(s, hand); bits(hand, 9, 1); held[s].set(from[s], V(from[s].x, from[s].y - 0.2, from[s].z - 0.05)); delete held[s]; } });
      // (To the forearm, a little above the hand.)
      for (const s of Object.keys(held)) { where(s, hand); hand.y += 0.07; held[s].set(from[s], hand, 0.02); }
    };
  },

  // Consecrated Ash: `scoop`: a handful, `run`: it runs out through their fingers.
  'consecrated-ash'(kit) {
    const { ev, open, once, rnd, fling, sound, hold, where } = kit, grain = new THREE.BoxGeometry(0.012, 0.012, 0.012), palm = V(0, 0, 0);
    const pile = kit.shape(new THREE.SphereGeometry(0.05, 8, 5), '#d2cdc0');
    let h = null, gap = 0;
    open(1);
    return (dt, t) => {
      once('scoop', () => { h = hold(pile); pile.scale.set(1, 0.5, 1); pile.position.set(0, -0.02, 0.05); sound('footstep'); });
      once('run', () => sound('heal'));
      if (h && ev.run && t > ev.run) {
        const left = 1 - (t - ev.run) / (ev.reveal - ev.run + 0.5);
        pile.visible = left > 0.05; pile.scale.set(0.3 + 0.7 * Math.max(0, left), 0.5 * Math.max(0.05, left), 0.3 + 0.7 * Math.max(0, left));
        gap -= dt;
        while (left > 0 && gap < 0) { gap += 0.018; where('R', palm); fling(kit.shape(grain, gap > 0.009 ? '#d8d3c8' : '#bdb7a9'), V(palm.x + rnd(-0.03, 0.03), palm.y - 0.04, palm.z + 0.05 + rnd(-0.03, 0.03)), V(rnd(-0.06, 0.06), 0, rnd(-0.06, 0.06)), 0.015, V(3, 0, 3), 0.7); }
      }
    };
  },

  // The blackboard: `write`: it goes on by itself, faster and faster; `reveal`: the last line; `drop`: so does the chalk.
  blackboard(kit) {
    const { stand, root, once, sound, fling } = kit, pic = kit.picture(1, 0.8, { px: 768 });
    kit.tail = 0;
    const LINES = ['THE LIGHTS WENT OUT AT NINE.', 'THEY SAID THEY CAME TO HELP.', 'THEY LOOKED IN EVERY ROOM.', 'IT WATCHED THEM LOOKING.', 'THEY WERE RIGHT ABOUT IT ALL.', 'IT WAS NEARLY MIDNIGHT.', `${(kit.name || 'YOU').toUpperCase()} KNEW.`];
    const upTo = (n) => LINES.slice(0, n).reduce((a, l) => a + l.length, 0), FOUND = upTo(2), BODY = upTo(6), ALL = upTo(7);
    pic.o.position.set(0, 1.36, -0.004); stand.add(pic.o);
    pic.draw(ART.chalkboard, LINES, FOUND);
    const chalk = kit.shape(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6), '#f4f6f0', { glow: 0.3 });
    chalk.position.set(-0.3, 0.985, AHEAD - 0.05); chalk.rotation.z = Math.PI / 2;
    root.add(chalk);
    let shown = FOUND, drawn = FOUND, fell = false, tick = 0;
    const head = V();
    return (dt, t) => {
      once('touch', () => {});
      once('write', () => sound('card'));
      once('reveal', () => sound('evidence'));
      once('drop', () => { shown = ALL; fell = true; sound('dice-slot'); fling(chalk, chalk.position.clone(), V(-0.1, 0.3, -0.5), 0.01, V(3, 2, 9)); });
      if (kit.stage !== 'use' || t < kit.ev.write) return;
      const e = kit.ev;
      if (!fell) {
        shown = t < e.reveal ? FOUND + (BODY - FOUND) * Math.pow((t - e.write) / (e.reveal - e.write), 1.5) : BODY + (ALL - BODY) * Math.min(1, (t - e.reveal) / ((e.drop - e.reveal) * 0.75));
        // The chalk is where the writing is; nobody has it.
        let k = 0, n = Math.floor(shown);
        while (k < 6 && n >= LINES[k].length) n -= LINES[k++].length;
        head.set(0.45 - 0.9 * Math.min(1, n / Math.max(24, LINES[k].length)), 1.76 - 0.8 * (0.15 + 0.119 * k + (k === 6 ? 0.03 : 0)), AHEAD - 0.03);
        chalk.position.lerp(head, Math.min(1, dt * 22)); chalk.rotation.set(0.9, 0, 0.5 + 0.3 * Math.sin(t * 40));
      }
      if (Math.floor(shown) !== drawn) { drawn = Math.floor(shown); pic.draw(ART.chalkboard, LINES, drawn); if ((tick += dt) > 0.12) { tick = 0; sound('card'); } }
    };
  },

  // The mirror: `touch`: the glass gives, and rings go out from it; `out`: they have their hand back.
  mirror(kit) {
    const { stand, once, where, sound } = kit, W = 0.56, H = 1.5, pic = kit.picture(W, H, { glow: 0.12, px: 192 }), R = V();
    kit.tail = 0;
    stand.position.z = 0.62;                                       // (near enough to reach into)
    pic.o.position.set(0, 0.97, 0); stand.add(pic.o);
    let awake = 0, ring = 0, on = false, frame = 0;
    const px = pic.mat.map.image.width, py = pic.mat.map.image.height, at = [px / 2, py / 2];
    pic.draw(ART.glass, 0, 0, 0, 0);
    return (dt) => {
      once('see', () => {});
      once('touch', () => { on = true; ring = 0.02; sound('heal'); });
      once('out', () => { ring = 0.02; sound('hit-weak'); });
      once('reveal', () => sound('evidence'));
      if (!on) return;
      awake = Math.min(1, awake + dt / 0.5); ring += dt * 0.9;
      where('R', R);
      if (ring > 1.7 && !kit.done.out) ring = 0.02;
      if (!kit.done.out) { at[0] = px * (0.5 - R.x / W); at[1] = py * (0.5 - (R.y - 0.97) / H); }
      pic.mat.emissiveIntensity = 0.12 + 0.16 * awake;
      if ((frame -= dt) <= 0) { frame = 0.04; pic.draw(ART.glass, awake, ring, ...at); }
    };
  },
};

const MOTE = new THREE.BoxGeometry(0.014, 0.014, 0.014);
// A picture laid on a table, read from their side.
function lying(o) { o.rotation.set(-Math.PI / 2, Math.PI, 0, 'YXZ'); }
// The curio shop's price, beside it.
function priced(kit, x) {
  const { sight, root } = kit;
  if (!sight.card) return;
  const c = kit.part(sight.card, null, sight.art);
  c.position.set(x, STAND_TOP, AHEAD - 0.06); c.rotation.y = -0.3; c.scale.setScalar(1.3);
  root.add(c);
}
