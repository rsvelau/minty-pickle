// The Home Base's stations as landmarks on the factory board (game/home/factory.js): one bay per station, built in
// metres with the front at +z, and dressed by the station's level (designer, 2026-12-09: the board should show the
// base growing). Level 0 is a ruin (not yet renovated); every level adds to the bay; a damaged station smokes.
//
// factoryBuilders(kit) returns { [sub]: (w, d, look) => { g, ticks } }; render/landmarks.js adds them to its
// fixed-footprint builders, and gives each the look { level, damaged } from ctx.levels.
//
// The bays are pieces from Blender (tools/blender/make_set_base.py, BASE_PIECES) once those have loaded: a shell, and
// one piece for what each level brings; station() below puts them together and adds what's live. The ones built here in
// code stand there meanwhile.
import * as THREE from 'three';
import { m } from '../core/scale.js';

const RUST = ['#6a3f26', '#7a4a2a', '#5a3522', '#8a5a34'];
const STEEL = '#5a5e62', DARK = '#2a2b2d', CONCRETE = '#4e4b46', WOOD = '#6a4a30';
// Each station's colour (its stripe, sign and lamps).
const ACCENT = {
  hbShop: '#e0a030', hbSanctuary: '#e8d8a0', hbApothecary: '#60d080', hbLibrary: '#d0a060', hbArmory: '#d04030',
  hbPawn: '#40c0e0', hbGuard: '#e0e0e0', hbSituation: '#ff5050', hbDispatch: '#50a0ff', hbYard: '#f0c040',
  hbAltar: '#a060ff', hbDorm: '#ffb060', hbRubble: '#606060',
};
const SIGN = {
  hbShop: 'MECHANIC SHOP', hbSanctuary: 'SANCTUARY', hbApothecary: 'APOTHECARY', hbLibrary: 'LIBRARY', hbArmory: 'ARMORY',
  hbPawn: 'PAWN', hbGuard: 'GUARD POST', hbSituation: 'SITUATION ROOM', hbDispatch: 'DISPATCH', hbYard: 'TRAINING YARD',
  hbAltar: '???', hbDorm: 'DORMITORY',
};

// How many levels' pieces each station has (bsShop1 ... bsShop4).
const STEPS = { Shop: 4, Sanctuary: 4, Apothecary: 4, Library: 4, Armory: 4, Pawn: 1, Guard: 4, Situation: 4, Dispatch: 4, Yard: 4, Dorm: 4 };
export const BASE_PIECES = [
  'bsBay', 'bsBayWide', 'bsRuinA', 'bsRuinB', 'bsRuinWide', 'bsLamp', 'bsScorch', 'bsBag', 'bsAltar', 'bsAltarRing', 'bsBunkA', 'bsBunkB', 'bsBunkC', 'bsTrunk',
  ...Object.entries(STEPS).flatMap(([s, n]) => Array.from({ length: n }, (_, k) => `bs${s}${k + 1}`)),
];

// kit: landmarks.js's helpers; assembled(list) makes one mesh of pieces, ready() says whether BASE_PIECES are here.
export function factoryBuilders({ parts, lightPanel, plane, signTex, halo, rng, assembled, ready = () => false }) {
  const B = {};

  // The bay every station stands in: a concrete pad, a corrugated back wall and side partitions, a gantry beam, a
  // name board and work lamps (one a level). Level 0: rusted, half fallen, dark. Returns { p, g, ticks, L }.
  function bay(sub, w, d, { level = 0, damaged = false } = { level: 2 }) {   // (no look: the editor, at level 2)
    const p = parts(), g = new THREE.Group(), ticks = [];
    const rnd = rng(sub.length * 97 + w);
    const acc = ACCENT[sub];
    const ruin = level <= 0;
    p.box(w, 0.2, d, [0, 0, 0], CONCRETE);
    // Back wall: corrugated sheets (alternating shades), missing panels in a ruin.
    const panels = Math.max(4, Math.round(w / 2.2));
    for (let k = 0; k < panels; k++) {
      if (ruin && rnd() < 0.35) continue;
      const h = ruin ? 1.5 + rnd() * 2.5 : 4;   // (low enough not to hide whoever stands behind it, in front of the next bay)
      p.box(w / panels - 0.08, h, 0.25, [-w / 2 + (k + 0.5) * w / panels, 0.2, -d / 2 + 0.2], RUST[k % RUST.length]);
    }
    // Side partitions (half the depth) and steel posts.
    for (const sx of [-1, 1]) {
      p.box(0.25, ruin ? 2.5 : 4, d * 0.5, [sx * (w / 2 - 0.15), 0.2, -d * 0.25], ruin ? RUST[2] : '#5e5a54');
      p.box(0.4, 5, 0.4, [sx * (w / 2 - 0.3), 0.2, -d / 2 + 0.3], STEEL);
    }
    // The gantry beam over the back (fallen at one end in a ruin).
    if (ruin) p.box(w * 0.9, 0.5, 0.5, [0, 1.2, -d * 0.3], STEEL, [0, 0.15, 0.22]);
    else p.box(w, 0.5, 0.5, [0, 5, -d / 2 + 0.3], STEEL);
    // A painted stripe along the wall once it's in use; brighter as it grows.
    if (!ruin) p.box(w * 0.94, 0.35, 0.1, [0, 2.6, -d / 2 + 0.36], acc);
    if (ruin) {
      // Rubble, a broken drum, weeds of rust.
      for (let k = 0; k < 7; k++) p.box(0.8 + rnd() * 1.6, 0.3 + rnd() * 0.9, 0.8 + rnd() * 1.4, [(rnd() - 0.5) * w * 0.8, 0.2, (rnd() - 0.5) * d * 0.7], k % 2 ? CONCRETE : RUST[k % 4], [0, rnd() * 3, 0]);
      p.cyl(0.5, 0.5, 1.1, [w * 0.3, 0.2, d * 0.2], RUST[3], [Math.PI / 2, 0, 0.4]);
      p.box(w * 0.7, 0.05, 0.12, [0, 1.1, d / 2 - 0.4], '#d8c020');           // caution tape
      for (const sx of [-1, 1]) p.box(0.12, 1.2, 0.12, [sx * w * 0.35, 0.2, d / 2 - 0.4], '#c8c0a8');
    }
    // Name board on the wall's top edge: dark in a ruin, lit (in the station's colour) from level 2.
    if (SIGN[sub]) {
      const lit = level >= 2 && !damaged;
      const sign = plane(signTex(SIGN[sub], { fg: lit ? acc : '#8a8070', bg: '#1a1816', glowCol: lit ? acc : null, font: '800 56px system-ui', w: 512, h: 96 }), Math.min(w * 0.7, 10), 1.5, { lit, flick: lit });
      sign.position.set(0, m(ruin ? 3.2 : 4.6), m(-d / 2 + 0.5));
      if (ruin) sign.rotation.z = 0.12;
      g.add(sign);
    }
    // Work lamps: one per level, on the gantry, each with a pool of light.
    for (let k = 0; k < Math.min(4, Math.max(0, level)) && !damaged; k++) {
      const x = -w / 2 + (k + 0.5) * w / Math.min(4, level);
      p.box(0.6, 0.4, 0.6, [x, 4.6, -d / 2 + 0.9], DARK);
      const bulb = lightPanel(0.5, 0.5, [x, 4.58, -d / 2 + 0.9], '#fff2c8', { flick: k === 0 });
      bulb.rotation.x = Math.PI / 2;
      const pool = halo('#ffe0a0', 9, 0.18);
      pool.position.set(m(x), m(1.5), m(-d / 2 + 2.5));
      g.add(bulb, pool);
    }
    // Level 4: the station's colour glowing round the bay.
    if (level >= 4 && !damaged) {
      const h = halo(acc, 18, 0.22);
      h.position.set(0, m(3), 0);
      g.add(h);
    }
    // Damaged: a scorched floor and smoke.
    if (damaged) {
      p.box(w * 0.6, 0.05, d * 0.5, [0, 0.21, 0], '#141210');
      smoke(g, ticks);
    }
    return { p, g, ticks, L: ruin ? 0 : level, acc, rnd };
  }
  function smoke(g, ticks) {
    const puffs = [0, 1, 2].map((k) => { const s = halo('#3a3634', 6, 0.5); s.position.set(m((k - 1) * 3), m(3 + k * 2), m(-1)); g.add(s); return s; });
    ticks.push((t) => puffs.forEach((s, k) => { const u = (t * 0.25 + k / 3) % 1; s.position.y = m(2 + u * 9); s.material.opacity = 0.55 * (1 - u); s.scale.setScalar(m(4 + u * 7)); }));
    const ember = lightPanel(1.2, 0.4, [0, 0.3, 0.5], '#ff5020');
    ember.rotation.x = -Math.PI / 2;
    g.add(ember);
  }
  const done = ({ p, g, ticks }) => { g.add(p.mesh()); return { g, ticks }; };
  // n things spread across the bay's width (x positions), centred.
  const spread = (n, w) => Array.from({ length: n }, (_, k) => -w / 2 + (k + 0.5) * w / n);

  B.hbShop = (w, d, look) => {
    const b = bay('hbShop', w, d, look), { p, g, L, ticks } = b;
    if (L >= 1) {
      p.box(4, 1, 1.4, [-w * 0.28, 0.2, -d / 2 + 1.4], WOOD);                  // workbench
      p.box(4, 1.8, 0.2, [-w * 0.28, 1.2, -d / 2 + 0.6], '#3a3c3e');           // pegboard
      for (const k of [0, 1, 2]) p.cyl(0.8, 0.8, 0.5, [w * 0.35, 0.2 + k * 0.5, d * 0.25], '#151515', undefined, 12);   // tyres
      p.box(1.4, 1.2, 1, [w * 0.1, 0.2, -d * 0.2], '#4a4e52');                // engine block
      p.beam([w * 0.1 - 1, 0.2, -d * 0.2 - 0.6], [w * 0.1, 4, -d * 0.2], 0.12, '#c0a020');   // hoist
    }
    if (L >= 2) {                                                              // a car on the lift
      p.box(4.6, 0.2, 2.2, [w * 0.05, 1.4, d * 0.1], '#c0a020');
      p.box(4.4, 0.9, 1.8, [w * 0.05, 1.6, d * 0.1], '#3a5a7a');
      p.box(2.4, 0.7, 1.7, [w * 0.0, 2.5, d * 0.1], '#2e4a66');
    }
    if (L >= 3) {
      p.box(1.2, 1.6, 0.8, [-w * 0.42, 0.2, d * 0.1], '#8a2020');             // toolchest
      const spark = lightPanel(0.5, 0.5, [-w * 0.28, 1.5, -d / 2 + 1.6], '#9ad0ff');
      g.add(spark);
      ticks.push((t) => { spark.visible = Math.sin(t * 23) > 0.2 && Math.sin(t * 1.3) > -0.4; });
    }
    if (L >= 4) { p.box(4.2, 1.1, 1.8, [-w * 0.2, 0.2, d * 0.3], '#7a2a2a'); p.box(2.2, 0.7, 1.7, [-w * 0.22, 1.3, d * 0.3], '#6a2222'); }
    return done(b);
  };

  B.hbSanctuary = (w, d, look) => {
    const b = bay('hbSanctuary', w, d, look), { p, g, L, ticks } = b;
    if (L >= 1) {
      p.box(3, 1.1, 1.2, [0, 0.2, -d / 2 + 1.6], '#d8d0c0');                  // altar table
      p.box(0.3, 3.2, 0.3, [0, 0.2, -d / 2 + 0.6], '#b8a070');                // cross
      p.box(1.8, 0.3, 0.3, [0, 2.4, -d / 2 + 0.6], '#b8a070');
      for (const z of [0.1, 0.35].slice(0, L >= 2 ? 2 : 1)) for (const sx of [-1, 1]) p.box(w * 0.32, 0.9, 0.7, [sx * w * 0.2, 0.2, z * d], WOOD);   // pews
    }
    const n = L >= 3 ? 9 : L >= 1 ? 3 : 0;
    const flames = [];
    for (let k = 0; k < n; k++) {
      const x = -1.2 + (k % 3) * 1.2, z = -d / 2 + 1.3 - Math.floor(k / 3) * 0.3;
      p.cyl(0.08, 0.08, 0.4, [x, 1.3, z], '#f0ead0');
      const f = lightPanel(0.14, 0.22, [x, 1.85, z + 0.05], '#ffc060');
      flames.push(f); g.add(f);
    }
    if (flames.length) ticks.push((t) => flames.forEach((f, k) => { f.scale.y = 0.8 + 0.3 * Math.sin(t * 9 + k * 1.7); }));
    if (L >= 2) { const glass = lightPanel(3, 3.2, [0, 3.2, -d / 2 + 0.45], '#7060c0', { flick: false }); g.add(glass); }
    if (L >= 4) { const glass = lightPanel(2, 2.4, [-w * 0.3, 3.2, -d / 2 + 0.45], '#c06060', { flick: false }); const g2 = lightPanel(2, 2.4, [w * 0.3, 3.2, -d / 2 + 0.45], '#60a0c0', { flick: false }); g.add(glass, g2); }
    return done(b);
  };

  B.hbApothecary = (w, d, look) => {
    const b = bay('hbApothecary', w, d, look), { p, g, L, ticks } = b;
    const shelves = L >= 3 ? 3 : L >= 1 ? 2 : 0;
    const jars = [];
    spread(shelves, w * 0.8).forEach((x, s) => {
      p.box(3, 3.2, 0.7, [x, 0.2, -d / 2 + 0.8], WOOD);
      for (let k = 0; k < 6; k++) {
        const jx = x - 1.1 + (k % 3) * 1.1, jy = 1 + Math.floor(k / 3) * 1.2;
        const c = ['#60d080', '#d06060', '#60a0e0', '#e0c060', '#c060e0'][(k + s) % 5];
        const j = lightPanel(0.4, 0.55, [jx, jy, -d / 2 + 1.2], c, { flick: false });
        jars.push(j); g.add(j);
      }
    });
    if (L >= 1) {
      p.cyl(1, 0.8, 1.2, [w * 0.2, 0.2, d * 0.15], '#2a2a2a', undefined, 12);   // the still
      p.cyl(0.4, 0.4, 2.4, [w * 0.2 + 1.2, 0.2, d * 0.15], '#b87333', undefined, 10);
      p.beam([w * 0.2 + 1.2, 2.6, d * 0.15], [w * 0.2, 1.6, d * 0.15], 0.08, '#b87333');
      p.box(3, 1, 1.3, [-w * 0.2, 0.2, d * 0.2], WOOD);                        // mixing table
      const brew = lightPanel(1.4, 1.4, [w * 0.2, 1.42, d * 0.15], '#60e080');
      brew.rotation.x = -Math.PI / 2;
      g.add(brew);
      ticks.push((t) => { brew.material.color.setHSL(0.36 + 0.04 * Math.sin(t * 1.3), 0.7, 0.45 + 0.1 * Math.sin(t * 3)); });
    }
    if (L >= 2) { const steam = halo('#80ffa0', 5, 0.3); steam.position.set(m(w * 0.2), m(2.4), m(d * 0.15)); g.add(steam); }
    if (L >= 4) { p.cyl(0.9, 0.9, 1.6, [-w * 0.38, 0.2, d * 0.25], '#5a4a3a', undefined, 10); }
    void jars;
    return done(b);
  };

  B.hbLibrary = (w, d, look) => {
    const b = bay('hbLibrary', w, d, look), { p, g, L } = b;
    const cols = ['#7a2a2a', '#2a4a6a', '#3a5a2a', '#6a5a2a', '#4a2a5a'];
    const rows = L >= 3 ? 3 : L >= 1 ? 2 : 0;
    for (let r = 0; r < rows; r++) {
      const z = -d / 2 + 0.8 + r * 2.2;
      for (const x of spread(r === 0 ? 3 : 2, w * (r === 0 ? 0.85 : 0.7))) {
        p.box(3.4, 3.4 - r * 0.6, 0.8, [x, 0.2, z], '#3a2a1c');
        for (let s = 0; s < 3 - r; s++) for (let k = 0; k < 7; k++) p.box(0.36, 0.8, 0.6, [x - 1.4 + k * 0.45, 0.4 + s * 1.05, z + 0.12], cols[(k + s + r) % 5]);
      }
    }
    if (L >= 1) {
      p.box(3.2, 1, 1.6, [0, 0.2, d * 0.28], WOOD);                             // reading table
      const lamp = lightPanel(0.8, 0.4, [0.8, 1.55, d * 0.28], '#90ff90');
      p.cyl(0.05, 0.05, 0.4, [0.8, 1.2, d * 0.28], '#c0a050');
      g.add(lamp);
    }
    if (L >= 4) { const tome = lightPanel(0.8, 0.6, [-0.6, 1.22, d * 0.28], '#c080ff'); tome.rotation.x = -Math.PI / 2; const h = halo('#c080ff', 4, 0.4); h.position.set(m(-0.6), m(1.6), m(d * 0.28)); g.add(tome, h); }
    return done(b);
  };

  B.hbArmory = (w, d, look) => {
    const b = bay('hbArmory', w, d, look), { p, g, L } = b;
    // A cage of mesh round the front, with a roll-up door in the middle (the door raiders go for).
    if (L >= 1) {
      for (const x of spread(6, w * 0.92)) if (Math.abs(x) > 1.8) p.box(w * 0.92 / 6 - 0.1, 3.4, 0.08, [x, 0.2, d / 2 - 0.4], '#4a4e50');
      p.box(3.4, 3.6, 0.3, [0, 0.2, d / 2 - 0.35], '#7a6a3a');                 // the door
      for (let k = 0; k < 6; k++) p.box(3.5, 0.06, 0.34, [0, 0.6 + k * 0.5, d / 2 - 0.35], '#5a4e2a');
      p.box(0.5, 0.5, 0.4, [1.2, 1.4, d / 2 - 0.1], '#202020');               // padlock
    }
    const racks = Math.min(4, L + (L >= 1 ? 1 : 0));
    spread(racks, w * 0.85).forEach((x, k) => {
      p.box(2.4, 2.6, 0.5, [x, 0.2, -d / 2 + 0.7], '#3a3c3e');
      for (let s = 0; s < 4; s++) p.box(0.12, 1.8, 0.12, [x - 0.9 + s * 0.6, 0.8, -d / 2 + 1], ['#2a2a2a', WOOD, '#4a4a4a', WOOD][(s + k) % 4], [0, 0, 0.15]);
    });
    for (let k = 0; k < (L >= 2 ? 4 : L >= 1 ? 2 : 0); k++) p.box(1.2, 0.9, 1, [-w * 0.3 + (k % 2) * 1.4, 0.2 + Math.floor(k / 2) * 0.9, 0], '#4a5a3a');   // ammo crates
    if (L >= 3) for (const x of [w * 0.25, w * 0.35]) p.box(0.9, 3, 0.8, [x, 0.2, -d * 0.05], '#5a6a5a');   // lockers
    if (L >= 4) { const rl = lightPanel(0.5, 0.5, [0, 4.1, d / 2 - 0.3], '#ff3020'); g.add(rl); b.ticks.push((t) => { rl.visible = Math.sin(t * 4) > 0; }); }
    return done(b);
  };

  B.hbPawn = (w, d, look) => {
    const b = bay('hbPawn', w, d, look), { p, g, L } = b;
    if (L >= 1) {
      p.box(w * 0.6, 1.1, 1, [0, 0.2, d * 0.15], '#5a4a3a');                    // counter
      p.box(w * 0.58, 0.1, 0.9, [0, 1.3, d * 0.15], '#9ab0b8');                 // glass top
      for (const x of spread(3, w * 0.8)) p.box(3, 3, 0.6, [x, 0.2, -d / 2 + 0.7], '#3a3028');
      const stuff = ['#c0a040', '#8080a0', '#a04040', '#40a080', '#a0a0a0'];
      for (let k = 0; k < 15; k++) p.box(0.5 + (k % 3) * 0.2, 0.5, 0.4, [-w * 0.4 + (k % 5) * w * 0.2, 0.8 + Math.floor(k / 5) * 0.9, -d / 2 + 0.9], stuff[k % 5]);
      p.box(1.2, 1.6, 1.2, [w * 0.35, 0.2, d * 0.2], '#2a2a2a');               // safe
      const neon = plane(signTex('PAWN · BUY · SELL', { fg: '#40e0ff', glowCol: '#40e0ff', font: '800 60px system-ui', w: 512, h: 96 }), 7, 1.3, { flick: true });
      neon.position.set(0, m(2.4), m(-d / 2 + 1.1));
      g.add(neon);
    }
    return done(b);
  };

  B.hbGuard = (w, d, look) => {
    const b = bay('hbGuard', w, d, look), { p, g, L, ticks } = b;
    if (L >= 1) {
      // A watch platform with a ladder, and sandbags (more a level).
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(0.3, 5, 0.3, [w * 0.25 + sx * 1.3, 0.2, -d * 0.1 + sz * 1.3], WOOD);
      p.box(3.2, 0.3, 3.2, [w * 0.25, 5.2, -d * 0.1], WOOD);
      for (let k = 0; k < 6; k++) p.box(0.1, 0.1, 0.8, [w * 0.25 - 1.45, 0.6 + k * 0.8, -d * 0.1 + 1.45], '#8a6a40');
    }
    const bags = L * 5;
    for (let k = 0; k < bags; k++) p.box(1.1, 0.45, 0.6, [-w * 0.4 + (k % 7) * 1.15, 0.2 + Math.floor(k / 7) * 0.45, d / 2 - 1], '#8a7a58', [0, (k % 2) * 0.1, 0]);
    if (L >= 2) {
      const beam = new THREE.Group();
      const lens = lightPanel(0.7, 0.7, [0, 0, 0.5], '#ffffff', { flick: false });
      const cone = halo('#ffffe0', 12, 0.25);
      cone.position.set(0, 0, m(5));
      beam.add(lens, cone);
      beam.position.set(m(w * 0.25), m(6.2), m(-d * 0.1));
      g.add(beam);
      ticks.push((t) => { beam.rotation.y = Math.sin(t * 0.5) * 1.1; });
    }
    if (L >= 3) { p.box(1.6, 1.2, 1, [-w * 0.3, 0.2, -d * 0.25], '#3a4a3a'); p.box(1.4, 0.1, 0.1, [-w * 0.3 + 0.8, 1.2, -d * 0.25 + 0.5], '#202020'); }
    return done(b);
  };

  B.hbSituation = (w, d, look) => {
    const b = bay('hbSituation', w, d, look), { p, g, L, ticks } = b;
    if (L >= 1) {
      p.box(w * 0.7, 3, 0.15, [0, 1, -d / 2 + 0.5], '#8a6a4a');                // cork board
      const board = plane(signTex('✕ — ✕ — ✕', { fg: '#ff3030', bg: '#b89a70', font: '700 70px system-ui', w: 512, h: 220 }), w * 0.66, 2.7, { lit: false });
      board.position.set(0, m(2.5), m(-d / 2 + 0.6));
      g.add(board);
      p.box(w * 0.6, 1, 1.4, [0, 0.2, d * 0.05], '#4a4a48');                  // desk
    }
    const screens = L >= 1 ? Math.min(6, 1 + L) : 0;
    const mons = spread(screens, w * 0.55).map((x) => {
      p.box(1, 0.8, 0.8, [x, 1.2, d * 0.05 - 0.2], '#202020');
      const s = lightPanel(0.85, 0.6, [x, 1.6, d * 0.05 + 0.21], '#40ff80', { flick: false });
      g.add(s); return s;
    });
    if (mons.length) ticks.push((t) => mons.forEach((s, k) => { s.material.color.setHSL(0.33 - (Math.sin(t * 0.7 + k) > 0.8 ? 0.33 : 0), 0.8, 0.4 + 0.1 * Math.sin(t * 6 + k)); }));
    if (L >= 3) { p.cyl(0.08, 0.1, 9, [w * 0.4, 0.2, -d * 0.35], '#9a9a9a'); const tip = lightPanel(0.4, 0.4, [w * 0.4, 9.3, -d * 0.35], '#ff2020'); g.add(tip); ticks.push((t) => { tip.visible = Math.sin(t * 3) > 0.3; }); }
    return done(b);
  };

  B.hbDispatch = (w, d, look) => {
    const b = bay('hbDispatch', w, d, look), { p, g, L } = b;
    if (L >= 1) {
      p.box(w * 0.4, 2.4, 0.12, [-w * 0.2, 1, -d / 2 + 0.5], '#c8c0a0');       // map
      const map = plane(signTex('· HAWTHORN ·', { fg: '#304050', bg: '#c8c0a0', font: '700 54px Georgia, serif', w: 512, h: 220 }), w * 0.38, 2.2, { lit: false });
      map.position.set(m(-w * 0.2), m(2.2), m(-d / 2 + 0.6));
      g.add(map);
      p.box(2.4, 1, 1.2, [w * 0.25, 0.2, -d * 0.25], '#4a4a48');                // radio desk
      p.box(1.2, 0.7, 0.6, [w * 0.25, 1.2, -d * 0.25], '#3a3a2a');
    }
    for (let k = 0; k < Math.min(3, L); k++) {                                  // bikes
      const x = -w * 0.35 + k * 2.2, z = d * 0.2;
      p.cyl(0.55, 0.55, 0.12, [x - 0.7, 0.2, z], '#151515', [Math.PI / 2, 0, 0], 10);
      p.cyl(0.55, 0.55, 0.12, [x + 0.7, 0.2, z], '#151515', [Math.PI / 2, 0, 0], 10);
      p.box(1.6, 0.4, 0.25, [x, 0.9, z], ['#a03030', '#3050a0', '#c0a030'][k]);
    }
    if (L >= 4) { p.box(4.4, 1.6, 2, [w * 0.25, 0.2, d * 0.25], '#5a5a50'); p.box(1.6, 1.2, 1.9, [w * 0.25 + 1.6, 1.8, d * 0.25], '#4a4a44'); }
    return done(b);
  };

  B.hbYard = (w, d, look) => {
    const b = bay('hbYard', w, d, look), { p, g, L, ticks } = b;
    if (L >= 1) {
      p.box(w * 0.5, 0.1, d * 0.45, [-w * 0.15, 0.2, d * 0.1], '#3a4a5a');      // mats
      p.box(0.3, 2.2, 0.3, [w * 0.3, 0.2, d * 0.1], WOOD);                      // dummy
      p.box(1.2, 0.3, 0.3, [w * 0.3, 1.8, d * 0.1], WOOD);
      p.ball(0.4, [w * 0.3, 2.6, d * 0.1], '#c8b080');
    }
    const bags = [];
    for (let k = 0; k < Math.min(3, L); k++) {
      const bag = new THREE.Group();
      const q = parts();
      q.cyl(0.45, 0.45, 1.6, [0, -2.4, 0], ['#8a2020', '#204a8a', '#3a3a3a'][k], undefined, 10);
      q.cyl(0.02, 0.02, 0.8, [0, -0.8, 0], '#909090');
      bag.add(q.mesh());
      bag.position.set(m(-w * 0.35 + k * 2.4), m(6.8), m(-d * 0.3));
      g.add(bag); bags.push(bag);
    }
    if (bags.length) ticks.push((t) => bags.forEach((o, k) => { o.rotation.z = 0.08 * Math.sin(t * 1.6 + k * 2); }));
    if (L >= 2) for (let k = 0; k < 2; k++) { p.box(2.4, 0.15, 0.15, [w * 0.1, 0.7, -d * 0.35 + k * 1.2], '#909090'); for (const sx of [-1, 1]) p.cyl(0.5, 0.5, 0.2, [w * 0.1 + sx * 1.1, 0.25, -d * 0.35 + k * 1.2], '#202020', [0, 0, Math.PI / 2], 10); }
    if (L >= 3) { p.box(0.2, 3, 3, [w * 0.42, 0.2, -d * 0.2], '#c8b090'); for (const r of [1.2, 0.8, 0.4]) p.cyl(r, r, 0.05, [w * 0.42 - 0.12, 1.7, -d * 0.2], r === 0.4 ? '#c02020' : r === 0.8 ? '#f0f0f0' : '#c02020', [0, 0, Math.PI / 2], 14); }
    return done(b);
  };

  B.hbAltar = (w, d, look) => {
    const b = bay('hbAltar', w, d, look), { g, ticks } = b;
    // Whatever it is, it was here before the factory. (Its own mesh: the homecoming's close-up altar,
    // props/altar-hero.glb, stands in for it and the glyph panel while the scene plays: userData.altarPieces.)
    const q = parts();
    q.box(4.2, 1.3, 2.2, [0, 0.2, -d * 0.1], '#2a2630');
    q.box(4.6, 0.25, 2.6, [0, 1.5, -d * 0.1], '#3a3440');
    for (const [x, z] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) q.cyl(0.35, 0.5, 2.6 + Math.abs(x + z) * 0.2, [x, 0.2, -d * 0.1 + z], '#3a3a40', undefined, 6);
    const stone = q.mesh();
    const glyph = lightPanel(2.6, 1.6, [0, 1.77, -d * 0.1], '#a060ff', { flick: true });
    glyph.rotation.x = -Math.PI / 2;
    const h = halo('#8040ff', 10, 0.3);
    h.position.set(0, m(2.2), m(-d * 0.1));
    g.add(stone, glyph, h);
    g.userData.altar = [0, 0.2, -d * 0.1];   // the altar stone's foot (the homecoming cutscene's '#altar')
    g.userData.altarFront = [0, 0.2, -d * 0.1 + 3];   // in front of it (its long side faces +z)
    g.userData.altarPieces = [stone, glyph];
    ticks.push((t) => { h.material.opacity = 0.2 + 0.15 * Math.sin(t * 0.9); });
    return done(b);
  };

  B.hbDorm = (w, d, look) => {
    const b = bay('hbDorm', w, d, look), { p, g, L, ticks } = b;
    // Bunks along the back (more with each level: the roster grows), footlockers, a barrel fire.
    const bunks = L >= 1 ? 2 + 2 * L : 1;
    g.userData.beds = spread(bunks, w * 0.9).map((x) => [x, 1.25, -d / 2 + 2.6]);   // each lower mattress's top
    g.userData.cot = [-w * 0.3, 0.2, 0];   // a clear spot on the pad for the injured's cot (the homecoming cutscene)
    spread(bunks, w * 0.9).forEach((x, k) => {
      for (const y of [0.2, 1.7]) {
        p.box(1.8, 0.35, 4.2, [x, y + 0.5, -d / 2 + 2.6], '#4a4a3e');
        p.box(1.6, 0.2, 3.8, [x, y + 0.85, -d / 2 + 2.6], ['#6a6a5a', '#5a6a7a', '#7a5a5a'][(k + (y > 1 ? 1 : 0)) % 3]);
      }
      for (const sz of [-1, 1]) p.box(0.15, 3, 0.15, [x - 0.9, 0.2, -d / 2 + 2.6 + sz * 2], STEEL);
      if (L >= 2) p.box(1.2, 0.6, 0.7, [x, 0.2, -d / 2 + 5.2], '#3a4a3a');
    });
    p.cyl(0.6, 0.6, 1.3, [w * 0.1, 0.2, d * 0.3], '#3a3028', undefined, 10);
    const fire = halo('#ff8020', 4, 0.8);
    fire.position.set(m(w * 0.1), m(1.8), m(d * 0.3));
    const coals = lightPanel(1, 1, [w * 0.1, 1.52, d * 0.3], '#ff6010');
    coals.rotation.x = -Math.PI / 2;
    g.add(fire, coals);
    ticks.push((t) => { fire.material.opacity = 0.6 + 0.25 * Math.sin(t * 11) * Math.sin(t * 3.7); });
    if (L >= 3) { p.box(3, 0.9, 1.4, [-w * 0.2, 0.2, d * 0.32], WOOD); for (const sx of [-1, 1]) p.box(0.6, 0.5, 0.6, [-w * 0.2 + sx * 2, 0.2, d * 0.32], WOOD); }
    return done(b);
  };

  // A spare plot: a collapsed bay nobody has cleared.
  B.hbRubble = (w, d) => done(bay('hbRubble', w, d, { level: 0 }));

  // --- the same, from the pieces ----------------------------------------------------------------------------------
  const flat = (o) => { o.rotation.x = -Math.PI / 2; return o; };
  // What's live at each station: (g, ticks, L (its level), w, d).
  const LIVE = {
    hbShop(g, ticks, L) {
      if (L < 3) return;
      const spark = lightPanel(0.5, 0.5, [-5.4, 1.65, -4.5], '#9ad0ff');
      g.add(spark);
      ticks.push((t) => { spark.visible = Math.sin(t * 23) > 0.2 && Math.sin(t * 1.3) > -0.4; });
    },
    hbSanctuary(g, ticks, L) {   // the altar's candles
      const flames = [-1.9, 1.9].slice(0, L ? 2 : 0).map((x) => { const h = halo('#ffc060', 2.2, 0.5); h.position.set(m(x), m(1.0), m(-3.4)); g.add(h); return h; });
      ticks.push((t) => flames.forEach((f, k) => { f.material.opacity = 0.4 + 0.12 * Math.sin(t * 9 + k * 1.7); }));
    },
    hbApothecary(g, ticks, L) {
      const brew = flat(lightPanel(1.3, 1.3, [3.86, 1.42, 1.93], '#60e080'));
      g.add(brew);
      ticks.push((t) => { brew.material.color.setHSL(0.36 + 0.04 * Math.sin(t * 1.3), 0.7, 0.45 + 0.1 * Math.sin(t * 3)); });
      if (L >= 2) { const steam = halo('#80ffa0', 5, 0.3); steam.position.set(m(3.86), m(2.4), m(1.93)); g.add(steam); }
    },
    hbLibrary(g, ticks, L) {
      if (L < 4) return;
      const tome = flat(lightPanel(0.7, 0.5, [-0.7, 1.26, 3.6], '#c080ff')), h = halo('#c080ff', 4, 0.4);
      h.position.set(m(-0.7), m(1.6), m(3.6));
      g.add(tome, h);
    },
    hbArmory(g, ticks, L) {
      if (L < 4) return;
      const red = lightPanel(0.5, 0.4, [0, 4.5, 6.2], '#ff3020');
      g.add(red);
      ticks.push((t) => { red.visible = Math.sin(t * 4) > 0; });
    },
    hbPawn(g) {
      const neon = plane(signTex('PAWN · BUY · SELL', { fg: '#40e0ff', glowCol: '#40e0ff', font: '800 60px system-ui', w: 512, h: 96 }), 7, 1.3, { flick: true });
      neon.position.set(0, m(3.0), m(-5.7));
      g.add(neon);
    },
    hbGuard(g, ticks, L) {
      if (L < 2) return;
      const beam = new THREE.Group(), cone = halo('#ffffe0', 12, 0.25);
      cone.position.set(0, 0, m(5));
      beam.add(lightPanel(0.7, 0.7, [0, 0, 0.5], '#ffffff', { flick: false }), cone);
      beam.position.set(m(4.83), m(6.2), m(-1.29));
      g.add(beam);
      ticks.push((t) => { beam.rotation.y = Math.sin(t * 0.5) * 1.1; });
    },
    hbSituation(g, ticks, L) {
      const screens = [0, -2, 2, -4, 4].slice(0, 1 + L).map((x) => { const s = lightPanel(0.86, 0.64, [x, 1.68, 0.83], '#40ff80', { flick: false }); g.add(s); return s; });
      ticks.push((t) => screens.forEach((s, k) => { s.material.color.setHSL(0.33 - (Math.sin(t * 0.7 + k) > 0.8 ? 0.33 : 0), 0.8, 0.4 + 0.1 * Math.sin(t * 6 + k)); }));
      if (L >= 3) { const tip = lightPanel(0.4, 0.4, [7.73, 9.3, -3.2], '#ff2020'); g.add(tip); ticks.push((t) => { tip.visible = Math.sin(t * 3) > 0.3; }); }
    },
    hbYard(g, ticks, L) {
      const bags = Array.from({ length: Math.min(3, L) }, (_, k) => { const o = assembled([['bsBag']]); o.position.set(m(-6.76 + k * 2.4), m(4.75), m(-3.86)); g.add(o); return o; });
      ticks.push((t) => bags.forEach((o, k) => { o.rotation.z = 0.08 * Math.sin(t * 1.6 + k * 2); }));
    },
    hbDorm(g, ticks) {
      const fire = halo('#ff8020', 4, 0.8), coals = flat(lightPanel(0.8, 0.8, [4.5, 1.42, 3.86], '#ff6010'));
      fire.position.set(m(4.5), m(1.8), m(3.86));
      g.add(fire, coals);
      ticks.push((t) => { fire.material.opacity = 0.6 + 0.25 * Math.sin(t * 11) * Math.sin(t * 3.7); });
    },
  };
  let ruins = 0;   // (no two ruins in a row alike)
  function station(sub, w, d, { level = 0, damaged = false } = { level: 2 }) {
    const g = new THREE.Group(), ticks = [], name = sub.slice(2), acc = ACCENT[sub];
    const wide = w > 30, L = Math.max(0, level), altar = sub === 'hbAltar';
    if (sub === 'hbRubble') level = 0;
    const lamps = damaged || level <= 0 ? 0 : Math.min(4, L), zl = -d / 2 + 0.9;
    const at = Array.from({ length: lamps }, (_, k) => -w / 2 + (k + 0.5) * w / lamps);
    const list = [[level > 0 ? (wide ? 'bsBayWide' : 'bsBay') : wide ? 'bsRuinWide' : ruins++ % 2 ? 'bsRuinA' : 'bsRuinB']];
    for (const x of at) list.push(['bsLamp', x, 4.58, zl]);
    if (level > 0) for (let k = 1; k <= Math.min(L, STEPS[name] ?? 0); k++) list.push([`bs${name}${k}`]);
    if (altar) list.push(['bsAltarRing']);
    if (sub === 'hbDorm') {
      const beds = spread(L >= 1 ? 2 + 2 * L : 1, w * 0.9);
      beds.forEach((x, k) => {
        list.push([`bsBunk${'ABC'[k % 3]}`, x, 0.2, -d / 2 + 2.6]);
        if (L >= 2) list.push(['bsTrunk', x, 0.2, -d / 2 + 5.0]);
      });
      g.userData.beds = beds.map((x) => [x, 1.25, -d / 2 + 2.6]);   // each lower mattress's top
      g.userData.cot = [-w * 0.3, 0.2, 0];   // a clear spot on the pad for the injured's cot (the homecoming cutscene)
    }
    if (damaged) list.push(['bsScorch']);
    g.add(assembled(list));
    if (SIGN[sub]) {
      const lit = level >= 2 && !damaged;
      const sign = plane(signTex(SIGN[sub], { fg: lit ? acc : '#8a8070', bg: '#1a1816', glowCol: lit ? acc : null, font: '800 56px system-ui', w: 512, h: 96 }), 10, 1.5, { lit, flick: lit });
      sign.position.set(0, m(level > 0 ? 4.6 : 3.2), m(-d / 2 + 0.52));
      if (level <= 0) sign.rotation.z = 0.12;
      g.add(sign);
    }
    at.forEach((x, k) => {
      const bulb = lightPanel(0.5, 0.5, [x, 4.58, zl], '#fff2c8', { flick: k === 0 }), pool = halo('#ffe0a0', 9, 0.18);
      bulb.rotation.x = Math.PI / 2;
      pool.position.set(m(x), m(1.5), m(-d / 2 + 2.5));
      g.add(bulb, pool);
    });
    if (level >= 4 && !damaged) { const h = halo(acc, 18, 0.22); h.position.set(0, m(3), 0); g.add(h); }
    if (damaged) smoke(g, ticks);
    if (altar) {   // (the homecoming's close-up altar stands in for the stone and its glyph: userData.altarPieces)
      const stone = assembled([['bsAltar', 0, 0.2, -d * 0.1]]), glyph = flat(lightPanel(2.6, 1.6, [0, 1.79, -d * 0.1], '#a060ff', { flick: true })), h = halo('#8040ff', 10, 0.3);
      h.position.set(0, m(2.2), m(-d * 0.1));
      g.add(stone, glyph, h);
      Object.assign(g.userData, { altar: [0, 0.2, -d * 0.1], altarFront: [0, 0.2, -d * 0.1 + 3], altarPieces: [stone, glyph] });
      ticks.push((t) => { h.material.opacity = 0.2 + 0.15 * Math.sin(t * 0.9); });
    } else if (level > 0) LIVE[sub]?.(g, ticks, L);
    return { g, ticks };
  }
  for (const [sub, code] of Object.entries(B)) B[sub] = (w, d, look) => (ready() ? station(sub, w, d, look) : code(w, d, look));

  return B;
}
