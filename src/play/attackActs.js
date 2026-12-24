// What an Attack Obol does to the air and the furniture (docs/ATTACK_SCENES.md): acts as in eventActs.js, for attackSights.js.
// The clips (tools/blender/make_event_anims_8.py) leave the investigator on the spot: how far they are flung, dragged,
// shoved or lifted is here, between the clip's events, and always ends where they stand on the board.
//   Physical   things move: furniture, rugs, leaves, dust
//   Mental     nothing moves but them: blue rings that close on whatever it has hold of
//   Spiritual  a pale green breath of air: through them, under them, or down on top of them
// The sounds are their own (`atk-`: tools/sounds/recipes.py), harder and deeper the harder the tier; the long ones stop with the
// moment they belong to. What the wound itself sounds like is play.js's (woundSound).
import * as THREE from 'three';
import { fade, halo, poolOf, softBall } from './softLight.js';
import { dust } from './townActs.js';
import { FORCE, falls, lands } from './attackSights.js';
import { TIER_INFO } from '../game/attackTiers.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (u) => Math.min(1, Math.max(0, u));
const ease = (u) => { const k = clamp(u); return k * k * (3 - 2 * k); };
const thin = (out) => (out.lit ? 0.4 : 1);      // (light added to a bright room washes it out)
const LIT = 0.07;                  // (as townActs.js)
const BLUE = 0x2456ff, GREEN = 0x86d8a0;

// What every type shares: which clip is on, how hard it is, and what comes up beside them afterwards.
function base(kit) {
  const { out } = kit, name = () => kit.clip.replace(/_Short$/, ''), f = FORCE[out.tier] ?? 0.5;
  const through = lands(out.outcome) && out.tier !== 'sluggish';
  let pool = null, up = 0, puff = null, held = null;
  const loud = (g = 1, more) => ({ gain: g * (0.75 + 0.45 * f), rate: 1.07 - 0.13 * f, ...more });
  const say = (n, g, more) => kit.sound(n, loud(g, more));
  return {
    f, through, say,
    // One long sound at a time, until quiet().
    hold: (n, g) => { held?.stop(0.05); held = kit.sustain(n, loud(g)); },
    quiet: (fade) => { held?.stop(fade); held = null; },
    // (Not one who has died: that sound has its own fall.)
    down: (g) => out.fell || say(out.inside ? 'atk-land-floor' : 'atk-land-ground', g),
    is: (p) => name().startsWith(p),
    // Moved over the ground only if they're going to get up again (else the Death clip has them).
    moved: through && !falls(out.outcome),
    // How far between two of the clip's events, 0 to 1.
    span: (t, a, b) => clamp((t - (kit.ev[a] ?? 0)) / Math.max(0.05, (kit.ev[b] ?? kit.ev[a] + 0.3) - kit.ev[a])),
    rise(dt) {
      if (!name().startsWith('Rise') || !out.riserAt) return;
      kit.once('rise', () => {
        const big = out.tier === 'devastating', at = kit.root.worldToLocal(out.riserAt.clone()), r = big ? 1.5 : 1.0;
        pool = kit.glow(poolOf(r), TIER_INFO[out.tier].colour);
        pool.position.set(at.x, 0.02, at.z); kit.root.add(pool);
        puff = dust(kit, at.x, at.z, big ? 1.3 : 0.8, thin(out));
        kit.sound(big ? 'atk-ground-big' : 'atk-ground');
      });
      kit.once('land', () => this.down(0.8));
      if (!pool) return;
      up += dt;
      const k = Math.min(1, up / 0.3) * Math.max(0, 1 - (up - 0.9) / 1.4);
      pool.material.opacity = 0.4 * thin(out) * k * (0.85 + 0.15 * Math.sin(up * 23));
      kit.lit(TIER_INFO[out.tier].colour, (out.tier === 'devastating' ? 0.09 : 0.06) * k * LIT);
      puff(dt);
    },
  };
}
// Leaves on the ground round them.
function litter(kit, n, wide, deep, z = 0) {
  return Array.from({ length: n }, () => { const o = kit.part('leaf'); o.position.set(kit.rnd(-wide, wide), 0.012, z + kit.rnd(-deep, deep)); o.rotation.y = kit.rnd(0, 6); o.scale.setScalar(kit.rnd(1.3, 1.9)); kit.root.add(o); return o; });
}
const scatter = (kit, o, v) => kit.fling(o, o.position.clone(), v, 0.012, V(kit.rnd(-6, 6), kit.rnd(-6, 6), kit.rnd(-6, 6)), 0.25);

// Half of each shoved thing's length, the way it travels; how it's turned.
const SIDEWAYS = { newsbox: 0.24, bench: 0.2, shelves: 0.42, pew: 0.03, gurney: 0.72, table: 0.5 };

function physical(kit) {
  const { sight, out, root, once, sound } = kit, b = base(kit), { f } = b, how = sight.how, inside = out.inside;
  const far = (out.room ?? 1) * (b.moved ? (how === 'Shoved' ? 0.45 + 0.7 * f : 0.6 + 0.9 * f) : 0);
  const start = far * (how === 'Thrown' ? -1 : 1);       // where the scene finds them: it ends where they really are
  const puffs = [], thing = sight.thing === 'leaf' || (how === 'Shoved' && out.tier === 'sluggish') ? null : kit.part(sight.thing, sight.words.sign), half = SIDEWAYS[sight.thing] ?? 0;
  const leaves = sight.thing === 'leaf' ? litter(kit, 30, 0.55, 0.5 + far / 2, start / 2) : [];
  const puff = (x, z, w) => puffs.push(dust(kit, x, z, w, thin(out)));
  const tin = ['newsbox', 'gurney', 'bins'].includes(sight.thing), made = tin ? 'metal' : 'wood';
  let x = 0, z = 0, y = 0, tip = -1, rock = -1, px = 0, ran = false;
  if (thing && how === 'Shoved') { x = start; px = start + 0.5 + 1.2 * (out.room ?? 1) + half; if (sight.side) thing.rotation.y = Math.PI / 2; } else z = start;
  if (thing) {
    if (how === 'Thrown') thing.position.set(sight.thing === 'chair' ? 0.12 : 0, 0, start - (sight.thing === 'chair' ? 0.72 : 1.0));
    if (how === 'Dragged') thing.position.set(0, 0.004, start + 0.75);
    if (how === 'Shoved') thing.position.set(px, 0, sight.side ? 0 : sight.thing === 'newsbox' ? 0.22 : sight.thing === 'shelves' ? 0.15 : 0);
    root.add(thing);
  }
  const back = thing?.position.z ?? 0, home = px, touch = 0.24 + half;
  return (dt, t) => {
    b.rise(dt);
    once('creak', () => { if (thing && how === 'Shoved') b.say(`atk-budge-${made}`); else b.say('atk-tug', b.is('Feeble') ? 1.3 : 1); });
    if (b.is('Omen') || b.is('Feeble')) {
      // A first small movement; and it's off.
      if (how === 'Shoved' && kit.ev.creak !== undefined && t >= kit.ev.creak) {
        const nudge = 0.12 * ease((t - kit.ev.creak) / 0.15);
        const end = kit.ev.hurt ?? kit.len(), run = ease((t - (end - 0.34)) / 0.34) ** 1.6;
        if (thing && !ran && t >= end - 0.34) { ran = true; b.say(`atk-slide-${made}`); }
        const to = b.is('Feeble') ? home - 0.4 : start + (b.through ? touch : 0.42 + half);
        px = home - nudge - (home - nudge - to) * run;
      }
      if (how === 'Dragged' && leaves.length && kit.ev.creak !== undefined && t >= kit.ev.creak) { const o = leaves[Math.floor(t * 60) % leaves.length]; if (o.position.y < 0.02) o.rotation.y += dt * 12; }
    }
    once('hurt', () => {
      if (b.is('Ward')) b.say('atk-guard');
      else if (b.is('Feeble')) b.say('atk-tug', 1.2);
      else b.say(how === 'Shoved' && thing ? `atk-ram-${made}` : 'atk-yank');
      if (b.is('Ward') && thing && how === 'Shoved') b.say(`atk-ram-${made}`, 0.5);
      if (b.is('Blow') && f > 0.5) b.say('atk-boom', 0.9);
      rock = 0;
      if (how === 'Thrown') tip = 0;
      if (b.is('Ward')) { puff(0, 0.1, 0.45); for (const o of leaves.slice(0, 12)) scatter(kit, o, V(o.position.x * 2.5, kit.rnd(0.4, 1.1), -0.8)); }
    });
    once('land', () => { if (b.is('Rise')) return; b.down(); puff(x, z + 0.45, 0.35 + 0.4 * f); if (how === 'Thrown' || how === 'Dragged') for (const o of leaves.splice(0, 8)) scatter(kit, o, V(kit.rnd(-0.9, 0.9), kit.rnd(0.5, 1.2), kit.rnd(-0.4, 0.6))); });
    once('fly', () => b.say('atk-fling'));
    once('drag', () => { if (!out.fell) b.hold(inside ? 'atk-drag-floor' : 'atk-drag-leaves'); });
    once('free', () => { b.quiet(0.12); });
    once('up', () => { if (!out.fell) { sound('atk-gasp'); sound('rustle', { gain: 0.6 }); } });
    if (b.is('Blow') && b.moved) {
      if (how === 'Thrown') {
        // Back off their heels, then the whole way forward.
        const p = b.span(t, 'hurt', 'fly'), q = b.span(t, 'fly', 'land');
        z = start - 0.32 * ease(p) + (0.32 - start) * (q * (1.6 - 0.6 * q)); y = 0.14 * f * 4 * q * (1 - q);
        if (q >= 1) z = 0;
      }
      if (how === 'Dragged') {
        const u = b.span(t, 'drag', 'free'), was = z;
        z = start * (1 - (u + 0.05 * Math.sin(u * Math.PI * 4)));      // (in jerks)
        if (u >= 1) z = 0;
        if (z < was - 1e-4) for (let k = leaves.length - 1; k >= 0; k--) if (leaves[k].position.z > z - 0.7 && leaves[k].position.z < z + 0.5) scatter(kit, leaves.splice(k, 1)[0], V(kit.rnd(-0.7, 0.7), kit.rnd(0.3, 1), kit.rnd(-0.9, -0.1)));
        if (u > 0 && u < 1 && !inside && Math.floor(u * 5) !== Math.floor((u - dt) * 5) && puffs.length < 6) puff(0, z - 0.6, 0.3);
      }
      if (how === 'Shoved') x = start * (1 - ease(b.span(t, 'shove', 'land')) ** 0.7);
    }
    // The furniture.
    if (thing && how === 'Thrown' && tip >= 0) {
      tip = Math.min(1, tip + dt / 0.42);
      if (sight.thing === 'chair') { thing.rotation.x = -1.5 * tip * tip; thing.position.z = back - 0.3 * tip; thing.position.y = 0.2 * tip * tip; if (tip >= 1 && rock >= 0) { rock = -1; b.say('atk-chair'); puff(0.12, back - 0.7, 0.4); } }
      else { thing.position.z = back - 0.22 * ease(tip); thing.rotation.y = 0.16 * ease(tip) + 0.05 * Math.sin(tip * 20) * (1 - tip); if (rock >= 0) { rock = -1; b.say('atk-bins'); puff(0, back, 0.6); } }
    }
    if (thing && how === 'Dragged') { const u = b.is('Omen') ? 0 : clamp(b.moved ? (start - z) / Math.max(0.01, start) : rock >= 0 ? (rock += dt) / 0.3 : 0); thing.position.z = back - (b.moved ? 0.8 * (start - z) : 0.25 * ease(u)); thing.scale.z = 1 - 0.28 * ease(u); thing.scale.y = 1 + 3 * ease(u); }
    if (thing && how === 'Shoved') {
      if (b.is('Blow')) px = Math.min(px, Math.max(x + touch, 0.5 * start + touch));
      if (b.is('Ward') && rock >= 0) px = Math.min(home, px + dt * 0.5 * Math.exp(-rock * 5));
      if (rock >= 0) { rock += dt; thing.rotation.z = (sight.thing === 'shelves' ? 0.16 : 0.09) * Math.exp(-rock * 4) * Math.sin(rock * 13); thing.position.y = half * Math.abs(Math.sin(thing.rotation.z)); }
      thing.position.x = px;
    }
    for (const p of puffs) p(dt);
    if (out.fell) { x = y = z = 0; }
    kit.place(z, y, 0, true, x);
  };
}

function mental(kit) {
  const { sight, out, root, once, sound } = kit, b = base(kit), { f } = b, how = sight.how, H = V(), R = V();
  // A ring in the air, bright at its rim, facing whoever watches; or flat (the vertigo's, round their feet).
  const ring = (flat) => { const g = fade(new THREE.RingGeometry(0.8, 1, 48, 4), (x, y) => { const u = (Math.hypot(x, y) - 0.8) / 0.2; return 4 * u * (1 - u); }); if (flat) g.rotateX(-Math.PI / 2); const o = kit.glow(g, BLUE); root.add(o); return flat ? o : halo(o, 0); };
  const flat = how === 'Vertigo', N = 5, rings = Array.from({ length: N }, () => ({ o: ring(flat), u: -1, from: 0, to: 0, life: 1, side: 0, k: 0 }));
  const glowAt = halo(kit.glow(softBall(0.42), BLUE), 0.42); root.add(glowAt);
  let n = 0, clock = 0, grip = 0, next = 0, tilt = 0;
  const send = (from, to, life, k, side = 0) => Object.assign(rings[n++ % N], { u: 0, from, to, life, k, side });
  return (dt, t) => {
    b.rise(dt);
    clock += dt;
    kit.head(H); kit.where('R', R);
    const at = how === 'Puppet' && !b.is('Ward') && !b.is('Feeble') ? R : H, wide = flat ? 1.5 : 0.75;
    once('creak', () => { if (b.is('Feeble')) b.say('atk-ear', 0.8, { pan: 0.7 }); else if (how === 'Whisper') b.say('atk-ear', 1, { pan: 0.8 }); else b.say(how === 'Puppet' ? 'atk-knuckles' : 'atk-sway'); send(wide, flat ? 0.9 : 0.24, 0.8, 0.35, how === 'Whisper' ? 1 : 0); });
    once('again', () => { b.say('atk-ear', 1.15, { pan: -0.8 }); send(wide, 0.24, 0.6, 0.45, -1); });
    once('hurt', () => {
      grip = 1; next = 0;
      if (b.is('Feeble')) b.say('atk-mumble');
      else b.hold(b.is('Ward') ? 'atk-press' : { Whisper: 'atk-inside', Puppet: 'atk-clamp', Vertigo: 'atk-spin' }[how]);
      if (b.is('Blow') && f > 0.5) b.say('atk-boom', 0.7);
    });
    once('land', () => { if (!b.is('Rise')) b.down(0.6); });
    const holding = grip > 0 && !(kit.ev.free !== undefined && t >= kit.ev.free) && (b.is('Blow') || b.is('Ward') || b.is('Feeble'));
    // It closes, and closes again; harder the harder it is.
    if (holding && (next -= dt) <= 0) { next = 0.34 - 0.12 * f; send(flat ? 1.6 : 0.6 + 0.3 * f, flat ? 0.5 : b.is('Ward') ? 0.4 : 0.2, 0.42, 0.35 + 0.5 * f); }
    once('free', () => { grip = 0; b.quiet(0.06); if (!out.fell && !b.is('Feeble')) { b.say('atk-release'); sound('atk-gasp'); } send(flat ? 0.5 : 0.24, flat ? 2.2 : 1.3, 0.55, 0.7); });
    if (out.fell && grip) { grip = 0; b.quiet(0.5); }
    if (flat) { tilt = (holding ? 0.2 + 0.15 * f : 0.1) * Math.min(1, clock); }
    for (const r of rings) {
      if (r.u < 0) { r.o.visible = false; continue; }
      r.u += dt / r.life;
      if (r.u >= 1) { r.u = -1; r.o.visible = false; continue; }
      const e = 1 - (1 - r.u) ** 2;
      r.o.visible = true;
      r.o.scale.setScalar(r.from + (r.to - r.from) * e);
      r.o.material.opacity = r.k * Math.sin(Math.PI * Math.min(1, r.u * 1.15 + 0.05));
      if (flat) { r.o.position.set(0, 0.75, 0); r.o.rotation.set(tilt * Math.sin(clock * 3.1), 0, tilt * Math.cos(clock * 2.3)); }
      else r.o.position.set(at.x + r.side * 0.42 * (1 - e), at.y + (at === H ? 0.08 : 0), at.z);
    }
    const on = holding ? (0.6 + 0.4 * Math.sin(clock * 17)) * (0.35 + 0.65 * f) : 0;
    glowAt.position.set(at.x, at.y + (at === H ? 0.08 : 0), at.z);
    glowAt.material.opacity += (0.28 * on - glowAt.material.opacity) * Math.min(1, dt * 10);
    if (!b.is('Rise')) kit.lit(BLUE, 0.35 * on * LIT);
  };
}

function spiritual(kit) {
  const { sight, out, root, once, sound } = kit, b = base(kit), { f } = b, how = b.through ? sight.how : 'Through', N = 20, M = V();
  const motes = Array.from({ length: N }, (_, k) => { const r = kit.rnd(0.16, 0.34), o = halo(kit.glow(softBall(r), GREEN), r); root.add(o); return { o, a: (k / N) * Math.PI * 2, h: kit.rnd(0, 1), s: kit.rnd(-1, 1), lag: kit.rnd(0, 0.35) }; });
  const breath = halo(kit.glow(softBall(0.12), 0xb8c8c0), 0.12); root.add(breath);
  const leaves = sight.thing === 'leaf' ? litter(kit, 22, 0.75, 0.75) : [], puffs = [], lie = leaves.map((o) => o.position.clone());
  let clock = 0, air = 0, breathed = -1, y = 0, vy = 0, since = -1, gone = -1, blown = false;
  return (dt, t) => {
    b.rise(dt);
    clock += dt;
    once('creak', () => b.say('atk-draught'));
    once('breath', () => { breathed = 0; sound('atk-shiver'); });
    once('lift', () => { if (how === 'Lifted') b.hold('atk-lift'); });
    once('hurt', () => {
      since = 0;
      if (b.is('Ward')) b.say('atk-part');
      else if (b.is('Feeble')) sound('atk-shiver', { gain: 1.3 });
      else if (how === 'Weighed') { b.hold('atk-weigh'); if (out.inside) sound('door-creak', { rate: 0.55, gain: 1.4 }); }
      else if (how === 'Through') b.say('atk-through');
      if (b.is('Blow') && f > 0.5) b.say('atk-boom', 0.8);
    });
    once('free', () => { gone = 0; b.quiet(how === 'Lifted' ? 0.05 : 0.35); if (!out.fell && b.is('Blow')) sound('atk-gasp'); });
    once('land', () => { if (b.is('Rise')) return; b.down(how === 'Lifted' ? 1 : 0.7); puffs.push(dust(kit, 0, 0.2, 0.4 + 0.3 * f, thin(out))); });
    if (out.fell && gone < 0) { gone = 0; b.quiet(0.5); }
    if (since >= 0) since += dt;
    if (gone >= 0) gone += dt;
    // Up off the ground, and let go.
    if (how === 'Lifted' && b.is('Blow')) {
      const top = 0.35 + 0.5 * f;
      if (out.fell || (kit.ev.drop !== undefined && t >= kit.ev.drop)) { vy += 9.8 * dt; y = Math.max(0, y - vy * dt); if (!out.fell && t >= kit.ev.land) y = 0; }
      else y = top * ease((t - (kit.ev.lift ?? 0)) / 0.5) + 0.025 * Math.sin(clock * 4) * ease((t - 0.5) / 0.3);
    } else y = 0;
    kit.place(0, y, 0);
    const omen = b.is('Omen') || (b.is('Feeble') && since < 0), end = gone >= 0 || b.is('Rise') || out.fell;
    air += ((omen ? 0.3 : end ? 0 : 0.45 + 0.55 * f) - air) * Math.min(1, dt * (end ? 2.4 : 5));
    for (const { o, a, h, s, lag } of motes) {
      let dim = 1;
      if (how === 'Through') {
        // It gathers behind them, goes in, comes out in front; or round both sides of someone it can't get into.
        if (since < 0) o.position.set(0.55 * s, 0.7 + 0.9 * h, -1.5 + 0.5 * ease(clock) + 0.15 * Math.sin(clock * 2 + a));
        else {
          const u = clamp((since - lag) / (b.is('Ward') ? 0.95 : 0.6)), pass = Math.sin(Math.PI * clamp(u * 1.1)), wide = b.is('Ward') || b.is('Feeble');
          const side = wide ? (s < 0 ? -1 : 1) * (0.25 + 0.4 * pass) + 0.15 * s : 0.55 * s * (1 - 0.8 * pass) + 0.5 * s * Math.max(0, u - 0.6);
          o.position.set(side, (0.7 + 0.9 * h) * (1 - 0.4 * pass * (wide ? 0 : 1)) + 0.5 * pass * (wide ? 0 : 1), -1.0 + 3 * u);
          dim = Math.min(1, 4 * (1 - u));
        }
      } else if (how === 'Lifted') {
        const turn = a + clock * (1.4 + 2 * f), up = (h + clock * 0.55) % 1, r = 0.62 - 0.22 * up;
        o.position.set(Math.cos(turn) * r, 0.05 + up * (since < 0 && b.is('Omen') ? 0.4 : y + 1.0), Math.sin(turn) * r);
        dim = Math.sin(Math.PI * up);
      } else {
        // Over them; then on them; and out along the ground.
        const k = since < 0 ? 0 : ease(since / 0.35), out_ = since < 0 ? 0 : clamp((since - lag) / 0.9);
        const r = (0.5 + 0.2 * h) * (1 - k * 0.5) + 1.0 * out_ * h;
        o.position.set(Math.cos(a + clock * 0.4) * r, (2.35 - 0.25 * ease(clock)) * (1 - k) + k * (0.15 + 0.95 * (1 - h) * (1 - 0.5 * out_)), Math.sin(a + clock * 0.4) * r);
      }
      o.material.opacity = 0.2 * thin(out) * air * dim;
      o.scale.setScalar(1 + 0.4 * f);
    }
    if (breathed >= 0) { breathed += dt; if (breathed < 0.1) { kit.head(M); breath.position.set(M.x, M.y, M.z + 0.16); } breath.position.z += dt * 0.28; breath.position.y += dt * 0.08; breath.scale.setScalar(0.7 + breathed * 2); breath.material.opacity = 0.3 * Math.max(0, 1 - breathed / 0.9) * Math.min(1, breathed * 8); }
    // Leaves go up with them, and come down; or are pressed out from under them.
    if (leaves.length && how === 'Lifted') {
      if (y > 0.02 && !blown) leaves.forEach((o, k) => { o.position.y = 0.012 + y * (0.5 + 1.6 * ((k * 7) % 10) / 10); o.position.x = lie[k].x * Math.cos(clock * 0.9) - lie[k].z * Math.sin(clock * 0.9); o.position.z = lie[k].z * Math.cos(clock * 0.9) + lie[k].x * Math.sin(clock * 0.9); o.rotation.x += dt * (1 + k % 3); });
      if (!blown && vy > 0) { blown = true; b.say('atk-leaves', 0.8); for (const o of leaves) scatter(kit, o, V(kit.rnd(-0.3, 0.3), 0, kit.rnd(-0.3, 0.3))); }
    } else if (leaves.length && !blown && since > (how === 'Weighed' ? 0.22 : 0.05)) { blown = true; b.say('atk-leaves'); for (const o of leaves) scatter(kit, o, how === 'Weighed' ? V(o.position.x * 2.6, kit.rnd(0.15, 0.4), o.position.z * 2.6) : V(o.position.x, kit.rnd(0.3, 0.8), 2)); }
    for (const p of puffs) p(dt);
    if (!b.is('Rise')) kit.lit(GREEN, 0.22 * air * (since < 0 ? 0.4 : 1) * LIT);
  };
}

export const ATTACK_ACTS = { 'attack-P': physical, 'attack-M': mental, 'attack-S': spiritual };
