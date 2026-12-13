// The furniture of every building type but the Market (core/clutterTypes.js lays it out; render/props.js draws it,
// one InstancedMesh per kind). Real size in metres, modelled along x with its back at -z and its front +z, inside
// its footprint: a sub is S = 7/6 m, so a piece one sub wide is at most S across; a wall piece is centred on its
// own depth (the planner stands it back against the wall).
// Helpers come from props.js: box(w, h, d, hex, x, z, y), cyl(r, h, hex, x, z, y, seg), ball(r, hex, x, z, y, sy),
// merge(...geos), lay(geo, rx, rz, lift), rows(w, d, levels, y0, dy, colours, opts), part(geo, hex).
import * as THREE from 'three';
import { m } from '../core/scale.js';

const S = 7 / 6;
const OAK = '#5a3a24', DARK = '#3e271a', WALNUT = '#4a2e1e', PINE = '#8a6a44', STEEL = '#9aa0a4', CHROME = '#c0c6ca';
const CREAM = '#e6dcc4', LINEN = '#e8e2d2', BRASS = '#b08a3a', BLACK = '#1c1c1e', RED = '#8a1c22', GREEN = '#2e5a32';
const BOOKS = ['#7a2a24', '#2a4a6a', '#3a5a3a', '#8a6a2a', '#4a2a4a', '#6a6a5a', '#8a4a2a'];
const CLOTHES = ['#7a3a52', '#2a3a5a', '#c8b89a', '#5a2a2a', '#3a5a4a', '#8a7a9a', '#2a2a2a', '#c86a4a'];

export function interiorKinds({ box, cyl, ball, merge, lay, rows, part }) {
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const tilt = (geo, ry, x = 0, z = 0, y = 0) => geo.rotateY(ry).translate(m(x), m(y), m(z));
  const cone = (r, h, hex, x = 0, z = 0, y = 0, seg = 8) => part(new THREE.ConeGeometry(m(r), m(h), seg).translate(m(x), m(y) + m(h) / 2, m(z)), hex);
  // A flat ring (torus lying down), and an upright wheel along x.
  const torus = (r, t, hex, x = 0, z = 0, y = 0) => part(new THREE.TorusGeometry(m(r), m(t), 5, 14).rotateX(Math.PI / 2).translate(m(x), m(y), m(z)), hex);
  const wheel = (r, t, hex, x = 0, z = 0, y = 0) => part(new THREE.TorusGeometry(m(r), m(t), 5, 14).translate(m(x), m(y), m(z)), hex);
  // A simple chair facing +z (seat 0.45 m), and one with arms.
  const chair = (hex = OAK, x = 0, z = 0, ry = 0) => tilt(merge(box(0.44, 0.05, 0.44, hex, 0, 0, 0.45), box(0.44, 0.5, 0.05, hex, 0, -0.2, 0.47),
    ...[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([a, b]) => box(0.04, 0.45, 0.04, DARK, a, b))), ry, x, z);
  const stool = (x = 0, z = 0, top = '#7a2a2a', h = 0.75) => merge(cyl(0.18, 0.06, top, x, z, h), cyl(0.03, h, STEEL, x, z), cyl(0.18, 0.03, STEEL, x, z));
  // A crate of loose things, a stack of boxes (seeded so each kind keeps its look).
  const boxPile = (seed, n = 4, spread = 0.3, cols = ['#a8844e', '#9a7a4a', '#b8945a', '#8a6a3e']) => {
    const r = seeded(seed), out = [];
    let y = 0;
    for (let k = 0; k < n; k++) {
      const w = 0.45 + r() * 0.35, d = 0.4 + r() * 0.3, h = 0.3 + r() * 0.3;
      out.push(part(new THREE.BoxGeometry(m(w), m(h), m(d)).rotateY((r() - 0.5) * 0.6).translate(m((r() - 0.5) * spread), m(y + h / 2), m((r() - 0.5) * spread)), cols[k % cols.length]));
      y += h * (r() < 0.7 ? 1 : 0.2);
    }
    return merge(...out);
  };
  // A heap: random boxes, planks and lumps tipped every way, up to `h` tall.
  const heap = (seed, cols, n = 9, h = 1.2, w = 1.0) => {
    const r = seeded(seed), out = [];
    for (let k = 0; k < n; k++) {
      const a = 0.2 + r() * 0.5, b = 0.08 + r() * 0.4, c = 0.2 + r() * 0.5;
      out.push(part(new THREE.BoxGeometry(m(a), m(b), m(c)).rotateX(r() * 1.2).rotateY(r() * 6).rotateZ(r() * 1.2)
        .translate(m((r() - 0.5) * w * 0.8), m(b / 2 + r() * h * (1 - k / n)), m((r() - 0.5) * w * 0.8)), cols[k % cols.length]));
    }
    return merge(...out);
  };
  // Double-sided wooden stack (library) / shelving (outdoor store): one sub long, goods both sides.
  const stack = (wood, goods, h = 2.0, levels = 4) => merge(
    box(S, 0.1, 0.62, wood), box(S, h, 0.04, wood, 0, 0, 0.1),
    ...Array.from({ length: levels + 1 }, (_, k) => box(S, 0.03, 0.6, wood, 0, 0, 0.1 + (k * (h - 0.15)) / levels)),
    box(S, 0.04, 0.64, wood, 0, 0, h),
    ...rows(S - 0.04, 0.24, levels, 0.13, (h - 0.15) / levels, goods, { h: 0.3, n: 6, z: 0.15 }),
    ...rows(S - 0.04, 0.24, levels, 0.13, (h - 0.15) / levels, [...goods].reverse(), { h: 0.28, n: 6, z: -0.15 }),
  );
  const stackEnd = (wood, goods, h = 2.0) => merge(stack(wood, goods, h).rotateY(Math.PI / 2), box(0.64, h, 0.04, wood, 0, S / 2 - 0.02), box(0.5, 0.3, 0.03, '#e8e0c8', 0, S / 2, h - 0.35));
  // One-sided wall shelving with goods.
  const wallShelf = (wood, goods, h = 1.9, levels = 5, n = 5) => merge(
    box(S, h, 0.04, wood, 0, -0.2), box(0.04, h, 0.44, wood, -S / 2 + 0.02), box(0.04, h, 0.44, wood, S / 2 - 0.02),
    ...Array.from({ length: levels }, (_, k) => box(S, 0.03, 0.42, wood, 0, 0, 0.08 + (k * (h - 0.1)) / (levels - 0.5))),
    ...rows(S - 0.08, 0.28, levels - 1, 0.11, (h - 0.1) / (levels - 0.5), goods, { h: 0.24, n, z: -0.02 }),
  );
  const rug = (w, d, base, border, pattern) => merge(
    box(w, 0.012, d, border), box(w - 0.2, 0.014, d - 0.2, base),
    ...(pattern ? [box(w * 0.35, 0.016, d * 0.35, pattern), box(w - 0.5, 0.015, 0.05, pattern, 0, (d - 0.5) / 2), box(w - 0.5, 0.015, 0.05, pattern, 0, -(d - 0.5) / 2)] : []),
  );
  const bedFrame = (w, l, cover, head = WALNUT) => merge(
    box(w, 0.35, l, head, 0, 0.04), box(w - 0.06, 0.22, l - 0.1, LINEN, 0, 0.06, 0.35),
    box(w - 0.02, 0.1, l * 0.62, cover, 0, l * 0.18, 0.55), ball(0.22, '#f0ece0', -w / 4, -l / 2 + 0.3, 0.62, 0.45), ...(w > 1.2 ? [ball(0.22, '#f0ece0', w / 4, -l / 2 + 0.3, 0.62, 0.45)] : []),
    box(w + 0.04, 1.0, 0.08, head, 0, -l / 2 + 0.04),
  );
  const sofaGeo = (hex, w = 2.0) => merge(box(w, 0.42, 0.85, hex), box(w, 0.45, 0.2, hex, 0, -0.33, 0.42), box(0.18, 0.25, 0.85, hex, -w / 2 + 0.09, 0, 0.42), box(0.18, 0.25, 0.85, hex, w / 2 - 0.09, 0, 0.42));
  const glassCase = (w, d, h, frame, goods) => merge(
    box(w, h * 0.55, d, frame), box(w, 0.02, d, '#a8c0c4', 0, 0, h), box(0.03, h * 0.45, d, frame, -w / 2 + 0.015, 0, h * 0.55), box(0.03, h * 0.45, d, frame, w / 2 - 0.015, 0, h * 0.55),
    ...goods,
  );

  return {
    // --- shared -----------------------------------------------------------------------------------------------------
    ixCrateStack: merge(box(1.0, 0.75, 0.9, PINE), box(0.85, 0.6, 0.8, '#7a5a3a', 0.05, 0.02, 0.75), box(0.55, 0.45, 0.5, '#9a7a4a', -0.15, 0.1, 1.35),
      ...[0.2, 0.55].map((y) => box(1.02, 0.05, 0.92, '#6a4a2a', 0, 0, y))),
    ixRubble: merge(heap(31, ['#6a645a', '#7a7468', '#5a5448', '#8a7a64', '#4a4238'], 12, 0.7, 1.05), box(1.3, 0.12, 0.18, '#4a3a2a', 0.0, 0.1, 0.5).rotateZ(0.15)),
    ixFurniturePile: merge(
      lay(merge(box(1.0, 0.45, 0.5, OAK), box(0.9, 0.04, 0.02, DARK, 0, 0.26, 0.3)), 0, Math.PI / 2, 0.25),
      chair(OAK).rotateZ(2.2).translate(m(0.2), m(0.9), m(0.1)), box(0.9, 0.05, 0.6, '#6e4a2e', -0.1, -0.2, 0.55).rotateX(0.4),
      box(0.5, 0.5, 0.5, '#8a6a48', 0.3, -0.25),
    ),
    ixCoffeeTable: merge(box(1.2, 0.05, 0.6, WALNUT, 0, 0, 0.42), ...[[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].map(([x, z]) => box(0.05, 0.42, 0.05, DARK, x, z)),
      box(0.3, 0.04, 0.22, '#c8c0a0', -0.25, 0.05, 0.47), cyl(0.05, 0.1, '#e8e0d0', 0.3, 0, 0.47)),
    ixRug: rug(2.6, 1.8, '#6a2a2a', '#3a1a1a', '#b08a4a'),
    ixRugOld: rug(2.6, 1.8, '#4a3a30', '#2a201a', '#6a5a40'),
    ixRunner: rug(S, 0.9, '#5a1e24', '#3a1418', null),
    ixConsole: merge(box(1.0, 0.05, 0.38, WALNUT, 0, 0, 0.8), ...[-0.45, 0.45].flatMap((x) => [box(0.04, 0.8, 0.04, DARK, x, -0.15), box(0.04, 0.8, 0.04, DARK, x, 0.15)]),
      cyl(0.08, 0.35, BRASS, 0.25, 0, 0.85), cone(0.18, 0.22, '#e8dcb0', 0.25, 0, 1.18), box(0.25, 0.3, 0.12, '#6a8a6a', -0.2, 0, 0.85)),
    ixDiningSet: merge(box(1.1, 0.05, 1.1, OAK, 0, 0, 0.74), cyl(0.06, 0.74, DARK), box(0.6, 0.03, 0.6, DARK),
      chair(OAK, 0, -0.75, 0), chair(OAK, 0, 0.75, Math.PI), chair(OAK, -0.75, 0, Math.PI / 2), chair(OAK, 0.75, 0, -Math.PI / 2),
      box(0.25, 0.02, 0.25, '#f0ece0', -0.25, 0, 0.77), box(0.25, 0.02, 0.25, '#f0ece0', 0.25, 0.2, 0.77)),
    ixClothes: merge(...[[-0.2, 0.1, 0.4, '#3a5a8a'], [0.15, -0.1, 1.5, '#8a3a3a'], [0.05, 0.25, 2.6, '#c8b89a']].map(([x, z, r, c]) => part(new THREE.BoxGeometry(m(0.5), m(0.04), m(0.4)).rotateY(r).translate(m(x), m(0.02), m(z)), c))),
    ixClothesPile: heap(41, CLOTHES, 14, 0.9, 1.0),
    ixCoatStand: merge(cyl(0.22, 0.04, DARK), cyl(0.03, 1.8, DARK), ...[0, 1.6, 3.2, 4.8].map((a) => part(new THREE.BoxGeometry(m(0.25), m(0.03), m(0.03)).rotateZ(0.6).rotateY(a).translate(0, m(1.7), 0), DARK)),
      box(0.4, 0.7, 0.2, '#3a3a4a', 0.12, 0.1, 1.0), box(0.3, 0.6, 0.18, '#5a3a2a', -0.12, -0.08, 1.05)),
    ixDesk: merge(box(1.1, 0.05, 0.6, OAK, 0, 0, 0.74), box(0.4, 0.7, 0.55, OAK, 0.33, 0, 0.02), box(0.04, 0.72, 0.55, OAK, -0.52),
      box(0.4, 0.3, 0.05, '#2a2a2a', -0.1, -0.15, 0.79), box(0.35, 0.02, 0.25, '#e8e2d2', 0.1, 0.12, 0.79), chair(OAK, -0.1, 0.45, Math.PI)),

    // --- Pharmacy ---------------------------------------------------------------------------------------------------
    phWallShelfA: wallShelf('#d8d8d0', ['#f0f0f0', '#2a7ac0', '#e83a3a', '#40a060', '#f0d040'], 1.9, 6, 7),
    phWallShelfB: wallShelf('#d8d8d0', ['#8ac0e0', '#f0f0f0', '#c040a0', '#e8a040', '#3a6ab0'], 1.9, 6, 7),
    phGondolaA: merge(box(S, 0.1, 0.9, '#8a8e92'), box(S, 1.5, 0.05, CHROME, 0, 0, 0.1), ...[0.12, 0.47, 0.82, 1.17].flatMap((y) => [box(S, 0.03, 0.38, CHROME, 0, 0.23, y), box(S, 0.03, 0.38, CHROME, 0, -0.23, y)]),
      ...rows(S - 0.04, 0.28, 4, 0.15, 0.35, ['#f0f0f0', '#2a7ac0', '#e83a3a', '#40a060'], { h: 0.2, n: 7, z: 0.24 }), ...rows(S - 0.04, 0.28, 4, 0.15, 0.35, ['#f0d040', '#c040a0', '#f0f0f0', '#3a6ab0'], { h: 0.18, n: 7, z: -0.24 })),
    phGondolaB: merge(box(S, 0.1, 0.9, '#8a8e92'), box(S, 1.5, 0.05, CHROME, 0, 0, 0.1), ...[0.12, 0.47, 0.82, 1.17].flatMap((y) => [box(S, 0.03, 0.38, CHROME, 0, 0.23, y), box(S, 0.03, 0.38, CHROME, 0, -0.23, y)]),
      ...rows(S - 0.04, 0.28, 4, 0.15, 0.35, ['#e8a040', '#f0f0f0', '#8ac0e0', '#e83a3a'], { h: 0.2, n: 7, z: 0.24 }), ...rows(S - 0.04, 0.28, 4, 0.15, 0.35, ['#40a060', '#f0f0f0', '#c8c040', '#2a7ac0'], { h: 0.18, n: 7, z: -0.24 })),
    phGondolaEnd: merge(box(0.9, 0.1, S, '#8a8e92'), box(0.05, 1.5, S, CHROME, 0, 0, 0.1), box(0.9, 1.5, 0.04, CHROME, 0, S / 2 - 0.05, 0.1),
      ...rows(0.8, 0.25, 3, 0.15, 0.45, ['#e83a3a', '#f0f0f0', '#2a7ac0'], { h: 0.3, n: 4, z: S / 2 + 0.06 }), box(0.7, 0.28, 0.03, '#2aa05a', 0, S / 2 - 0.05, 1.7)),
    phSpinner: merge(cyl(0.3, 0.05, '#3a3a3a'), cyl(0.03, 1.6, STEEL), ...[0, 1, 2, 3].flatMap((k) => [box(0.35, 1.0, 0.02, '#c8ccd0', 0, 0.12, 0.5).rotateY(k * Math.PI / 2),
      ...[0.6, 0.9, 1.2].map((y, j) => box(0.28, 0.16, 0.04, ['#e83a3a', '#2a7ac0', '#f0d040'][(k + j) % 3], 0, 0.15, y).rotateY(k * Math.PI / 2))]), box(0.4, 0.15, 0.4, '#2aa05a', 0, 0, 1.6)),
    phBPMachine: merge(box(0.6, 0.75, 0.6, '#d8d8d0'), box(0.55, 0.05, 0.5, '#3a6ab0', 0, 0, 0.75), box(0.6, 0.6, 0.15, '#d8d8d0', 0, -0.22, 0.8), box(0.4, 0.25, 0.02, '#1a2a3a', 0, -0.14, 1.1),
      box(0.45, 0.4, 0.45, '#3a6ab0', 0, 0.5, 0.0), box(0.45, 0.08, 0.45, '#2a4a8a', 0, 0.5, 0.4)),

    // --- Church -----------------------------------------------------------------------------------------------------
    chPew: (() => {
      const wood = '#5a3a22';
      return merge(box(2.2, 0.06, 0.42, wood, 0, 0.05, 0.45), box(2.2, 0.55, 0.06, wood, 0, -0.17, 0.5), box(0.07, 0.95, 0.5, '#4a2e1a', -1.07, 0.0), box(0.07, 0.95, 0.5, '#4a2e1a', 1.07, 0.0),
        box(2.1, 0.06, 0.18, wood, 0, -0.3, 0.75), box(2.0, 0.08, 0.14, '#6a2a2a', 0, 0.33, 0.12), box(0.25, 0.05, 0.16, '#2a2a3a', -0.6, -0.3, 0.8));
    })(),
    chPewShort: merge(box(1.05, 0.06, 0.42, '#5a3a22', 0, 0.05, 0.45), box(1.05, 0.55, 0.06, '#5a3a22', 0, -0.17, 0.5), box(0.07, 0.95, 0.5, '#4a2e1a', -0.5), box(0.07, 0.95, 0.5, '#4a2e1a', 0.5)),
    chAltar: merge(box(2.1, 0.15, 1.0, '#8a8478'), box(1.9, 0.95, 0.8, '#d8d0bc', 0, 0, 0.15), box(2.0, 0.04, 0.9, '#f0ece0', 0, 0, 1.1), box(1.4, 0.7, 0.02, '#8a1c22', 0, 0.41, 0.3),
      box(0.06, 0.6, 0.06, BRASS, 0, -0.2, 1.14), box(0.36, 0.06, 0.06, BRASS, 0, -0.2, 1.55), ...[-0.6, 0.6].flatMap((x) => [cyl(0.05, 0.12, BRASS, x, -0.1, 1.14), cyl(0.03, 0.3, '#f0e8d0', x, -0.1, 1.26)]),
      box(0.35, 0.06, 0.25, '#6a2a1a', 0.35, 0.15, 1.14)),
    chCandleStand: merge(cyl(0.2, 0.05, BRASS), cyl(0.035, 1.3, BRASS), cyl(0.09, 0.06, BRASS, 0, 0, 1.3), cyl(0.04, 0.35, '#f0e8d0', 0, 0, 1.36)),
    chPulpit: merge(box(1.0, 0.25, 1.0, '#6a4a2a'), box(0.9, 1.2, 0.9, '#5a3a22', 0, 0, 0.25), box(0.95, 0.06, 0.95, '#7a5a3a', 0, 0, 1.45), part(new THREE.BoxGeometry(m(0.6), m(0.04), m(0.45)).rotateX(-0.35).translate(0, m(1.55), m(0.15)), '#7a5a3a'),
      box(0.5, 0.5, 0.02, '#8a1c22', 0, 0.46, 0.75), box(0.12, 0.3, 0.025, BRASS, 0, 0.46, 0.85), box(0.25, 0.08, 0.025, BRASS, 0, 0.46, 0.95)),
    chLectern: merge(box(0.4, 0.05, 0.4, '#5a3a22'), cyl(0.05, 1.05, '#5a3a22'), part(new THREE.BoxGeometry(m(0.55), m(0.04), m(0.42)).rotateX(-0.4).translate(0, m(1.12), 0), '#6a4a2a'),
      part(new THREE.BoxGeometry(m(0.45), m(0.05), m(0.32)).rotateX(-0.4).translate(0, m(1.16), m(0.0)), '#e8e2d2'), box(0.04, 0.02, 0.3, RED, 0.05, 0.02, 1.16)),
    chStatue: merge(box(0.6, 0.6, 0.5, '#8a8478'), box(0.4, 0.9, 0.3, '#c8c2b4', 0, 0, 0.6), cone(0.28, 0.6, '#b8b2a4', 0, 0, 0.6), ball(0.13, '#d0cabc', 0, 0, 1.65),
      box(0.5, 0.12, 0.1, '#c8c2b4', 0, 0.12, 1.25), torus(0.12, 0.015, BRASS, 0, -0.02, 1.82)),
    chStatueFallen: merge(box(0.6, 0.6, 0.5, '#8a8478'), lay(merge(box(0.4, 0.9, 0.3, '#c8c2b4'), cone(0.28, 0.6, '#b8b2a4'), ball(0.13, '#d0cabc', 0, 0, 1.05)), Math.PI / 2, 0.3, 0.2).translate(m(0.1), 0, m(0.3)),
      ball(0.12, '#c8c2b4', -0.35, -0.3, 0.1)),
    chCandleRack: merge(box(0.9, 0.8, 0.4, '#4a2e1a'), part(new THREE.BoxGeometry(m(0.9), m(0.05), m(0.45)).rotateX(-0.3).translate(0, m(0.88), m(0.02)), '#2a2a2a'),
      ...[-0.3, -0.1, 0.1, 0.3].flatMap((x, k) => [-0.08, 0.1].map((z, j) => cyl(0.03, 0.06 + ((k + j) % 3) * 0.03, (k + j) % 2 ? '#d84a3a' : '#e8e0c8', x, z, 0.9 + z * -0.3))),
      box(0.15, 0.25, 0.12, BRASS, 0.38, 0.12, 0.6)),
    chFont: merge(cyl(0.3, 0.12, '#8a8478', 0, 0, 0, 8), cyl(0.12, 0.75, '#a8a294', 0, 0, 0.12, 8), cyl(0.42, 0.25, '#b8b2a4', 0, 0, 0.85, 10), cyl(0.36, 0.02, '#5a7a8a', 0, 0, 1.1, 10)),
    chHymnals: merge(box(0.9, 0.05, 0.45, '#5a3a22', 0, 0, 0.8), box(0.85, 0.8, 0.04, '#4a2e1a', 0, -0.18), box(0.04, 0.8, 0.4, '#4a2e1a', -0.42), box(0.04, 0.8, 0.4, '#4a2e1a', 0.42),
      ...rows(0.8, 0.18, 2, 0.84, 0.0, ['#5a1a1a', '#1a2a4a', '#5a1a1a'], { h: 0.22, n: 7, z: 0.0 }).slice(0, 7), box(0.3, 0.1, 0.22, '#5a1a1a', 0.2, 0.05, 0.85)),
    chRunner: rug(S + 0.01, 1.1, '#7a1a1e', '#b08a3a', null),
    chPewPile: merge(lay(box(2.2, 0.06, 0.42, '#5a3a22').translate(0, 0, 0), 0.5, 0.3, 0.5).translate(0, 0, 0), part(new THREE.BoxGeometry(m(1.1), m(0.5), m(0.42)).rotateZ(0.6).rotateY(0.4).translate(m(-0.1), m(0.45), m(0.1)), '#4a2e1a'),
      part(new THREE.BoxGeometry(m(1.0), m(0.06), m(0.45)).rotateZ(-0.5).rotateY(-0.7).translate(m(0.15), m(0.8), m(-0.1)), '#5a3a22'), heap(5, ['#5a3a22', '#4a2e1a', '#6a645a'], 6, 0.5, 0.9)),

    // --- Hotel and Apartments ---------------------------------------------------------------------------------------
    htBed: merge(bedFrame(1.6, 2.05, '#6a3a4a'), ...[-0.65, 0.65].map((x) => box(0.08, 1.15, 0.08, WALNUT, x, -0.98))),
    apBed: bedFrame(1.0, 2.0, '#3a5a7a', OAK),
    htDresserTV: merge(box(2.0, 0.8, 0.5, WALNUT), ...[0.15, 0.42, 0.66].map((y) => box(1.9, 0.02, 0.02, DARK, 0, 0.26, y)), box(0.75, 0.48, 0.42, '#2a2a2c', -0.4, 0, 0.8), box(0.62, 0.38, 0.02, '#3a4a4a', -0.4, 0.21, 0.85),
      cyl(0.08, 0.3, BRASS, 0.6, 0, 0.8), cone(0.2, 0.25, '#e8dcb0', 0.6, 0, 1.1)),
    htLuggageRack: merge(...[-0.3, 0.3].flatMap((x) => [part(new THREE.BoxGeometry(m(0.03), m(0.6), m(0.03)).rotateX(0.35).translate(m(x), m(0.3), m(0.1)), BRASS), part(new THREE.BoxGeometry(m(0.03), m(0.6), m(0.03)).rotateX(-0.35).translate(m(x), m(0.3), m(-0.1)), BRASS)]),
      box(0.65, 0.03, 0.4, '#6a2a2a', 0, 0, 0.58), box(0.6, 0.28, 0.4, '#3a2a1a', 0, 0, 0.6), box(0.15, 0.03, 0.03, BRASS, 0, 0.21, 0.82)),
    htLuggageCart: merge(box(0.9, 0.05, 0.55, '#3a1a1a', 0, 0, 0.2), ...[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z]) => cyl(0.05, 0.05, BLACK, x, z, 0, 6)),
      ...[-0.42, 0.42].map((x) => box(0.04, 1.6, 0.04, BRASS, x, 0, 0.2)), box(0.9, 0.04, 0.04, BRASS, 0, 0, 1.8), wheel(0.42, 0.02, BRASS, 0, 0, 1.8),
      box(0.6, 0.4, 0.25, '#5a2a2a', -0.1, -0.1, 0.25), box(0.45, 0.3, 0.2, '#2a3a5a', 0.15, 0.1, 0.65)),
    apFridge: merge(box(0.7, 1.75, 0.7, '#e8e4d8'), box(0.68, 0.02, 0.02, '#a8a49a', 0, 0.36, 1.15), box(0.04, 0.35, 0.03, '#a8a49a', 0.28, 0.37, 1.35), box(0.04, 0.5, 0.03, '#a8a49a', 0.28, 0.37, 0.6),
      box(0.12, 0.1, 0.01, '#e83a3a', -0.15, 0.36, 1.4), box(0.1, 0.12, 0.01, '#3a8ae8', 0.05, 0.36, 1.5)),
    apTable: merge(box(0.8, 0.04, 0.8, '#c8b89a', 0, 0, 0.74), cyl(0.05, 0.74, CHROME), cyl(0.3, 0.03, CHROME), cyl(0.12, 0.02, '#f0ece0', 0.15, 0, 0.77), cyl(0.04, 0.12, '#3a6a8a', -0.15, 0.1, 0.77)),
    apBike: merge(wheel(0.33, 0.025, BLACK, -0.5, 0, 0.36), wheel(0.33, 0.025, BLACK, 0.5, 0, 0.36), box(0.9, 0.04, 0.04, '#2a6a8a', 0, 0, 0.6).rotateZ(0.05),
      box(0.04, 0.5, 0.04, '#2a6a8a', -0.15, 0, 0.45), box(0.04, 0.5, 0.04, '#2a6a8a', 0.4, 0, 0.5), box(0.25, 0.05, 0.12, BLACK, -0.15, 0, 0.92), box(0.04, 0.04, 0.5, STEEL, 0.4, 0, 1.0)).scale(0.62, 1, 1),
    apTrash: merge(cyl(0.3, 0.9, '#3a4a3a', -0.25), cyl(0.31, 0.05, '#2a3a2a', -0.25, 0, 0.9), cyl(0.3, 0.9, '#3a3a4a', 0.3, 0.1), cyl(0.31, 0.05, '#2a2a3a', 0.3, 0.1, 0.9), ball(0.25, BLACK, 0.05, 0.35, 0.15, 0.7)),
    apStairs: (() => {
      const out = [];
      for (let k = 0; k < 10; k++) out.push(box(1.9, 0.18 * (k + 1), 0.32, k % 2 ? '#6a4a2e' : '#5a3a22', 0, 1.6 - k * 0.32 - 0.16));
      out.push(box(0.06, 0.9, 3.3, DARK, 0.95, 0, 1.0), box(0.06, 2.6, 0.06, DARK, 0.95, -1.6), box(0.06, 1.0, 0.06, DARK, 0.95, 1.6));
      return merge(...out);
    })(),

    // --- Boutique -----------------------------------------------------------------------------------------------------
    btWindowMannequin: merge(box(0.9, 0.3, 0.6, '#e8e0d0'), cyl(0.02, 0.9, STEEL, 0, 0, 0.3), box(0.4, 0.55, 0.22, CREAM, 0, 0, 1.2), box(0.5, 0.95, 0.32, '#7a3a52', 0, 0, 0.75), ball(0.11, CREAM, 0, 0, 1.95), box(0.25, 0.15, 0.2, '#2a2a2a', 0, 0, 2.05)),
    btFitting: merge(box(2.2, 2.1, 0.05, '#e8e0d0', 0, -0.5), box(0.05, 2.1, 1.0, '#e8e0d0', -1.08), box(0.05, 2.1, 1.0, '#e8e0d0', 0, 0), box(0.05, 2.1, 1.0, '#e8e0d0', 1.08),
      box(2.2, 0.03, 0.03, BRASS, 0, 0.5, 2.0), box(0.95, 1.8, 0.03, '#7a3a52', -0.55, 0.48, 0.2), box(0.6, 1.8, 0.03, '#7a3a52', 0.75, 0.48, 0.2), box(0.4, 0.6, 0.02, '#b8c8cc', 0.5, -0.47, 1.0)),
    btCubby: merge(box(1.1, 1.9, 0.42, '#e8e0d0'), ...[0, 1, 2, 3].flatMap((r) => [-0.27, 0.27].map((x, k) => box(0.45, 0.22, 0.32, CLOTHES[(r * 2 + k) % CLOTHES.length], x, 0.05, 0.15 + r * 0.45)))),
    btMirror: merge(box(0.7, 1.9, 0.08, BRASS), box(0.6, 1.75, 0.02, '#c0d0d4', 0, 0.05, 0.07), box(0.5, 0.06, 0.4, BRASS, 0, 0.1)),
    btRoundRack: merge(cyl(0.3, 0.05, CHROME), cyl(0.03, 1.3, CHROME), torus(0.45, 0.015, CHROME, 0, 0, 1.3),
      ...Array.from({ length: 12 }, (_, k) => box(0.07, 0.75, 0.38, CLOTHES[k % CLOTHES.length], Math.cos(k * 0.52) * 0.45, Math.sin(k * 0.52) * 0.45, 0.5).rotateY(0))),
    btTable: merge(box(1.0, 0.05, 0.8, '#e8e0d0', 0, 0, 0.75), ...[[-0.45, -0.35], [0.45, -0.35], [-0.45, 0.35], [0.45, 0.35]].map(([x, z]) => box(0.04, 0.75, 0.04, BRASS, x, z)),
      ...[[-0.25, -0.15], [0.2, -0.15], [-0.25, 0.2], [0.2, 0.2]].flatMap(([x, z], k) => [box(0.35, 0.08, 0.3, CLOTHES[k], x, z, 0.8), box(0.35, 0.08, 0.3, CLOTHES[k + 3], x, z, 0.88)])),

    // --- Bar ----------------------------------------------------------------------------------------------------------
    brBackBar: merge(box(S, 0.9, 0.5, DARK), box(S, 1.3, 0.04, '#7a8a90', 0, -0.22, 0.9), ...[1.35, 1.8].map((y) => box(S, 0.04, 0.25, OAK, 0, -0.1, y)),
      ...rows(S - 0.06, 0.08, 2, 1.39, 0.45, ['#3a6a3a', '#8a5a1a', '#c8c0a0', '#5a1a1a', '#2a4a2a'], { h: 0.32, n: 6, z: -0.1 }), box(S, 0.03, 0.5, '#6a4a30', 0, 0, 0.9)),
    // The counter (one sub of it) with a stool before it: two subs deep, the counter at the back.
    brCounter: merge(box(S, 1.05, 0.65, DARK, 0, -0.75), box(S, 0.06, 0.75, '#6a4a30', 0, -0.72, 1.05), box(S, 0.04, 0.04, BRASS, 0, -0.38, 0.2), stool(0, 0.1, '#7a2a2a', 0.76),
      cyl(0.05, 0.22, '#4a2a1a', 0.3, -0.7, 1.1), cyl(0.04, 0.1, '#c8a040', -0.2, -0.75, 1.1)),
    brBooth: merge(box(0.8, 0.05, 0.7, WALNUT, 0, 0, 0.74), box(0.1, 0.72, 0.1, DARK),
      ...[-0.75, 0.75].flatMap((z) => [box(1.05, 0.45, 0.5, '#6a1a1a', 0, z), box(1.05, 0.65, 0.12, '#5a1414', 0, z + Math.sign(z) * 0.3, 0.45)]), cyl(0.04, 0.2, '#c8a040', 0.2, 0, 0.78)),
    brHighTop: merge(cyl(0.32, 0.04, DARK, 0, 0, 1.05, 12), cyl(0.04, 1.05, BLACK), cyl(0.25, 0.03, BLACK), stool(-0.38, 0, '#7a2a2a', 0.72), stool(0.38, 0.05, '#7a2a2a', 0.72), cyl(0.04, 0.16, '#c8a040', 0.1, 0, 1.09)),
    brPoolTable: merge(box(2.2, 0.15, 1.1, '#3a2014', 0, 0, 0.66), box(2.0, 0.02, 0.9, '#1e6a3a', 0, 0, 0.81), ...[[-1.0, -0.45], [1.0, -0.45], [-1.0, 0.45], [1.0, 0.45]].map(([x, z]) => box(0.16, 0.66, 0.16, '#2a160e', x, z)),
      ...[[-0.5, 0.1, '#e8e0c8'], [0.5, -0.1, '#c8302a'], [0.6, 0.15, '#e8c040'], [0.45, 0.25, '#2a4a8a'], [0.7, -0.05, BLACK]].map(([x, z, c]) => ball(0.03, c, x, z, 0.85)),
      box(1.4, 0.03, 0.03, '#c8a060', -0.2, 0.3, 0.86).rotateY(0.15)),
    brJukebox: merge(box(0.9, 1.1, 0.6, '#6a2a1a'), cyl(0.45, 0.6, '#8a3a1a', 0, 0, 1.1, 12).rotateX(0), box(0.6, 0.5, 0.02, '#e8a040', 0, 0.31, 0.6), box(0.7, 0.04, 0.02, '#4ad0e0', 0, 0.31, 1.05)),
    brDartboard: merge(cyl(0.23, 0.04, BLACK, 0, 0, 0).rotateX(Math.PI / 2).translate(0, m(1.73), m(0.03)), cyl(0.14, 0.045, '#c8302a', 0, 0, 0).rotateX(Math.PI / 2).translate(0, m(1.73), m(0.035)), cyl(0.05, 0.05, '#2a8a3a', 0, 0, 0).rotateX(Math.PI / 2).translate(0, m(1.73), m(0.04))),
    brKegs: merge(...[[-0.25, -0.2, 0], [0.25, 0.2, 0], [0, 0, 0.62]].map(([x, z, y]) => merge(cyl(0.24, 0.6, STEEL, x, z, y, 12), cyl(0.25, 0.04, '#7a8084', x, z, y + 0.15, 12), cyl(0.25, 0.04, '#7a8084', x, z, y + 0.45, 12)))),
    brStoolPile: merge(stool(-0.2, 0), lay(merge(stool()), Math.PI / 2, 0.2, 0.2).translate(m(0.2), 0, m(0.2)), stool(0.1, -0.15, '#7a2a2a', 0.75).translate(0, m(0.8), 0), lay(stool(), 0.4, 1.4, 0.9)),

    // --- Library -------------------------------------------------------------------------------------------------------
    lbStackA: stack(OAK, BOOKS),
    lbStackB: stack(DARK, [...BOOKS].reverse()),
    lbStackEnd: stackEnd(OAK, BOOKS),
    lbDesk: merge(box(2.2, 1.05, 0.7, WALNUT), box(2.3, 0.05, 0.8, OAK, 0, 0, 1.05), box(0.5, 0.35, 0.05, '#2a2a2a', -0.5, -0.15, 1.1), box(0.45, 0.3, 0.03, '#2a4a3a', -0.5, -0.12, 1.12),
      ...rows(0.6, 0.2, 1, 1.1, 0, BOOKS, { h: 0.25, n: 5, z: 0.1 }).map((g) => g.translate(m(0.55), 0, 0)), box(0.15, 0.1, 0.1, BRASS, 0.1, 0.1, 1.1)),
    lbCatalog: merge(box(0.9, 1.3, 0.5, OAK), ...[0, 1, 2, 3, 4].flatMap((r) => [-0.3, 0, 0.3].map((x) => box(0.24, 0.18, 0.02, '#6a4a2a', x, 0.26, 0.15 + r * 0.24))),
      ...[0, 1, 2, 3, 4].flatMap((r) => [-0.3, 0, 0.3].map((x) => box(0.06, 0.03, 0.02, BRASS, x, 0.27, 0.22 + r * 0.24))), box(0.95, 0.04, 0.55, DARK, 0, 0, 1.3)),
    lbReadingChair: merge(box(0.85, 0.42, 0.8, '#5a2a1e'), box(0.85, 0.6, 0.18, '#5a2a1e', 0, -0.32, 0.42), box(0.15, 0.25, 0.8, '#4a2218', -0.35, 0, 0.42), box(0.15, 0.25, 0.8, '#4a2218', 0.35, 0, 0.42),
      cyl(0.02, 1.5, BRASS, 0.5, -0.2), cyl(0.12, 0.03, BRASS, 0.5, -0.2), cone(0.18, 0.2, '#2a6a3a', 0.5, -0.2, 1.45)),
    lbGlobe: merge(cyl(0.22, 0.05, WALNUT), ...[0, 2.1, 4.2].map((a) => part(new THREE.BoxGeometry(m(0.04), m(0.75), m(0.04)).rotateZ(0.25).rotateY(a).translate(0, m(0.4), 0), WALNUT)),
      ball(0.3, '#4a7a9a', 0, 0, 1.05), ball(0.18, '#8a9a5a', 0.12, 0.12, 1.15, 0.8), torus(0.33, 0.015, BRASS, 0, 0, 1.05)),
    lbTableSet: merge(box(2.0, 0.06, 0.9, OAK, 0, 0, 0.72), ...[[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]].map(([x, z]) => box(0.07, 0.72, 0.07, DARK, x, z)),
      box(0.1, 0.3, 0.1, BRASS, 0, 0, 0.78), box(0.36, 0.1, 0.16, '#2a6a3a', 0, 0, 1.06),
      chair(OAK, -0.5, -0.7, 0), chair(OAK, 0.5, -0.7, 0), chair(OAK, -0.5, 0.7, Math.PI), chair(OAK, 0.5, 0.7, Math.PI),
      box(0.3, 0.05, 0.22, '#7a2a24', -0.5, -0.2, 0.78), box(0.4, 0.02, 0.3, '#e8e2d2', 0.5, 0.2, 0.78)),
    lbBookHeap: heap(77, BOOKS, 16, 0.9, 1.0),
    bookshelfFallen: merge(lay(merge(box(1.8, 2.0, 0.08, DARK, 0, -0.16), box(0.06, 2.0, 0.36, DARK, -0.87), box(0.06, 2.0, 0.36, DARK, 0.87)), -Math.PI / 2 + 0.2, 0, 0.3).scale(0.6, 1, 0.6), heap(78, BOOKS, 10, 0.4, 1.0)),

    // --- Curio Shop ------------------------------------------------------------------------------------------------------
    cuCounter: merge(box(2.2, 1.0, 0.7, WALNUT), box(2.1, 0.75, 0.02, '#9ab0b4', 0, 0.36, 0.1), box(2.3, 0.05, 0.78, OAK, 0, 0, 1.0),
      box(0.45, 0.3, 0.35, BRASS, 0.6, -0.1, 1.05), box(0.4, 0.15, 0.1, '#8a6a2a', 0.6, 0.08, 1.35), cyl(0.06, 0.08, BRASS, -0.6, 0.1, 1.05), ...rows(1.8, 0.2, 2, 0.15, 0.35, ['#b08a3a', '#c8c0a0', '#6a3a2a', '#3a4a5a'], { h: 0.18, n: 7, z: 0.1 })),
    cuArmour: merge(box(0.6, 0.12, 0.5, '#4a4a4a'), ...[-0.12, 0.12].map((x) => box(0.14, 0.85, 0.16, '#a8aeb2', x, 0, 0.12)), box(0.48, 0.6, 0.32, '#b8bec2', 0, 0, 0.95), box(0.62, 0.15, 0.3, '#a0a6aa', 0, 0, 1.45),
      ...[-0.33, 0.33].map((x) => box(0.12, 0.6, 0.14, '#a8aeb2', x, 0, 0.9)), ball(0.16, '#a8aeb2', 0, 0, 1.75, 1.2), box(0.2, 0.04, 0.02, BLACK, 0, 0.15, 1.75), box(0.04, 1.8, 0.04, '#5a4a3a', 0.4, 0.05, 0.1), cone(0.08, 0.25, '#c8ccd0', 0.4, 0.05, 1.9)),
    cuStag: merge(box(0.9, 0.5, 0.5, DARK), box(0.75, 0.45, 0.35, '#7a5a3a', 0, 0, 1.0), ...[[-0.25, -0.1], [0.25, -0.1], [-0.25, 0.1], [0.25, 0.1]].map(([x, z]) => box(0.07, 0.5, 0.07, '#6a4a2a', x, z, 0.5)),
      box(0.18, 0.45, 0.2, '#7a5a3a', 0.35, 0, 1.3).rotateZ(-0.3), box(0.3, 0.16, 0.16, '#7a5a3a', 0.55, 0, 1.6), ...[-1, 1].flatMap((s) => [part(new THREE.CylinderGeometry(m(0.015), m(0.025), m(0.5), 4).rotateX(s * 0.6).translate(m(0.5), m(1.9), m(s * 0.15)), '#d8c8a8'),
        part(new THREE.CylinderGeometry(m(0.012), m(0.02), m(0.25), 4).rotateZ(0.8).rotateX(s * 0.5).translate(m(0.6), m(2.0), m(s * 0.2)), '#d8c8a8')])).scale(1.1, 1, 1),
    cuShelf: merge(box(1.1, 2.1, 0.4, DARK), ...[0.15, 0.6, 1.05, 1.5].map((y) => box(1.05, 0.03, 0.36, OAK, 0, 0.02, y)),
      ...[0.18, 0.63, 1.08, 1.53].flatMap((y, r) => [ball(0.1, ['#b08a3a', '#8a2a2a', '#3a5a6a', '#c8c0a0'][r], -0.3, 0.05, y + 0.1), box(0.18, 0.28, 0.12, BOOKS[r], 0.0, 0.05, y), cyl(0.07, 0.2, '#6a8a5a', 0.3, 0.05, y),
        box(0.12, 0.2, 0.02, '#e8e0c8', -0.1, 0.12, y + 0.02)]), box(0.4, 0.3, 0.3, '#8a6a2a', 0.2, 0, 1.85)),
    cuCase: glassCase(0.9, 0.6, 1.0, WALNUT, [ball(0.08, '#b08a3a', -0.2, 0, 0.62), box(0.15, 0.1, 0.12, '#c8c0a0', 0.1, 0.1, 0.56), cyl(0.05, 0.2, '#3a5a6a', 0.25, -0.1, 0.56), box(0.12, 0.04, 0.08, '#8a2a2a', -0.05, -0.15, 0.56)]),
    cuTable: merge(box(2.1, 0.05, 0.9, OAK, 0, 0, 0.75), ...[[-0.95, -0.4], [0.95, -0.4], [-0.95, 0.4], [0.95, 0.4]].map(([x, z]) => box(0.06, 0.75, 0.06, DARK, x, z)), heap(91, ['#b08a3a', '#8a2a2a', '#3a5a6a', '#c8c0a0', '#6a8a5a', '#4a3a2a'], 12, 0.35, 1.8).translate(0, m(0.8), 0),
      cyl(0.12, 0.35, '#c8c0a0', 0.7, 0.2, 0.8), box(0.3, 0.4, 0.25, '#4a2a1a', -0.7, -0.15, 0.8)),
    cuGramophone: merge(box(0.6, 0.55, 0.6, '#6a4a2a'), box(0.45, 0.15, 0.45, WALNUT, 0, 0, 0.55), cyl(0.2, 0.02, BLACK, 0, 0, 0.7), part(new THREE.ConeGeometry(m(0.3), m(0.6), 10, 1, true).rotateX(-0.9).translate(m(0.05), m(1.05), m(-0.15)), BRASS)),
    cuRolledRug: merge(lay(cyl(0.15, 1.1, '#7a3a2a', 0, 0, 0, 8), 0, Math.PI / 2, 0.15), lay(cyl(0.12, 0.9, '#3a4a6a', 0, 0, 0, 8), 0, Math.PI / 2 - 0.3, 0.12).translate(0, 0, m(0.25))),
    cuJunkPile: merge(heap(93, ['#6a4a2a', '#b08a3a', '#3a4a5a', '#8a2a2a', '#c8c0a0', '#4a2a1a'], 16, 1.3, 1.05), box(0.5, 0.9, 0.08, '#8a6a2a', -0.2, -0.3, 0.4).rotateZ(0.2)),

    // --- Florist ----------------------------------------------------------------------------------------------------------
    flCooler: merge(box(S, 2.1, 0.85, '#e0e4e2'), box(S - 0.1, 1.7, 0.02, '#a8c8d4', 0, 0.43, 0.2), box(0.03, 1.7, 0.03, '#c8ccd0', 0, 0.44, 0.2),
      ...[0.25, 0.95].flatMap((y, r) => [-0.3, 0, 0.3].flatMap((x, k) => [cyl(0.12, 0.3, '#7a8a8a', x, 0, y), ball(0.17, ['#c84a6a', '#e8d040', '#e8e0f0', '#d0603a', '#8a4ac0', '#f0a0b0'][(r * 3 + k) % 6], x, 0, y + 0.4, 0.8)])),
      box(S, 0.18, 0.04, '#e8f4ff', 0, 0.42, 1.9)),
    flBuckets: merge(...[[-0.25, -0.15], [0.2, -0.2], [-0.1, 0.22], [0.3, 0.2]].flatMap(([x, z], k) => [cyl(0.15, 0.35, '#7a8a8a', x, z), ball(0.22, ['#c84a6a', '#e8d040', '#e8e0f0', '#d0603a'][k], x, z, 0.5, 0.8),
      ball(0.15, ['#3a6a2a', '#4a7a3a'][k % 2], x + 0.08, z, 0.45, 0.8)])),
    flWorkTable: merge(box(2.0, 0.05, 0.85, PINE, 0, 0, 0.88), ...[[-0.92, -0.38], [0.92, -0.38], [-0.92, 0.38], [0.92, 0.38]].map(([x, z]) => box(0.06, 0.88, 0.06, '#6a4a2a', x, z)),
      box(1.9, 0.04, 0.8, '#7a5a3a', 0, 0, 0.3), lay(cyl(0.08, 0.7, '#e8c8c8', 0, 0, 0, 8), 0, Math.PI / 2, 0.98).translate(m(-0.5), 0, m(-0.25)), lay(cyl(0.08, 0.7, '#c8d8b8', 0, 0, 0, 8), 0, Math.PI / 2, 0.98).translate(m(-0.5), 0, m(-0.05)),
      ball(0.2, '#c84a6a', 0.4, 0.1, 1.0, 0.7), ball(0.15, '#e8e0f0', 0.6, -0.1, 0.98, 0.7), box(0.1, 0.02, 0.3, STEEL, 0.1, 0.2, 0.93), cyl(0.14, 0.3, '#7a8a8a', 0.8, -0.2, 0.3)),
    flPotted: merge(cyl(0.3, 0.5, '#8a4a2a', 0, 0, 0, 10), ball(0.55, '#2e5a32', 0, 0, 1.1, 1.3), ball(0.35, '#3a6a3a', 0.2, 0.1, 1.6, 1.2), ball(0.3, '#2a4a2a', -0.2, -0.1, 0.8, 1)),

    // --- Cafe -------------------------------------------------------------------------------------------------------------
    cfCounterCase: merge(box(S, 0.9, 0.7, '#5a2e1e'), box(S, 0.04, 0.72, '#c8b89a', 0, 0, 0.9), box(S - 0.06, 0.4, 0.6, '#c8dcdc', 0, 0, 0.94), box(S - 0.1, 0.02, 0.55, '#e8e0d0', 0, 0, 1.08),
      ...[-0.35, -0.12, 0.12, 0.35].map((x, k) => ball(0.07, ['#c8883a', '#e8c070', '#8a4a2a', '#e8d0a0'][k], x, 0.05, 1.12, 0.6))),
    cfCounterMachine: merge(box(S, 0.9, 0.7, '#5a2e1e'), box(S, 0.04, 0.72, '#c8b89a', 0, 0, 0.9), box(0.7, 0.45, 0.45, CHROME, 0, -0.08, 0.94), box(0.5, 0.06, 0.2, '#3a3a3a', 0, 0.15, 1.15),
      cyl(0.04, 0.12, '#2a2a2a', -0.15, 0.2, 1.0), cyl(0.04, 0.12, '#2a2a2a', 0.15, 0.2, 1.0), cyl(0.05, 0.06, '#f0ece0', -0.15, 0.2, 0.94)),
    cfCounterTill: merge(box(S, 0.9, 0.7, '#5a2e1e'), box(S, 0.04, 0.72, '#c8b89a', 0, 0, 0.9), box(0.4, 0.22, 0.35, '#2a2a2a', 0, 0, 0.94), box(0.35, 0.2, 0.03, '#3a5a3a', 0, -0.12, 1.16), cyl(0.1, 0.18, '#e8e0d0', 0.4, 0.15, 0.94)),
    cfBackCounter: merge(box(S, 0.9, 0.6, '#5a2e1e'), box(S, 0.04, 0.62, '#c8b89a', 0, 0, 0.9), box(S, 0.04, 0.3, OAK, 0, -0.15, 1.6), ...[-0.4, -0.15, 0.1, 0.35].map((x, k) => cyl(0.08, 0.25, ['#e8e0d0', '#3a2418', '#c8b89a', '#8a4a2a'][k], x, -0.15, 1.64)),
      box(0.3, 0.3, 0.3, CHROME, 0.3, 0, 0.94)),
    cfFridge: merge(box(S - 0.1, 1.9, 0.6, '#d8dcd8'), box(S - 0.2, 1.5, 0.02, '#a8c8d4', 0, 0.3, 0.25), ...rows(S - 0.25, 0.2, 3, 0.35, 0.45, ['#e83a3a', '#f0f0f0', '#e8a040', '#3a8ae8'], { h: 0.22, n: 6, z: 0.15 })),
    cfWindowBar: merge(box(S, 0.05, 0.4, OAK, 0, -0.25, 1.05), ...[-0.5, 0.5].map((x) => box(0.05, 1.05, 0.05, DARK, x, -0.35)), stool(0, 0.15, '#3a2418', 0.72), cyl(0.05, 0.1, '#e8e0d0', 0.2, -0.25, 1.08)),
    cfCondiments: merge(box(0.9, 0.9, 0.45, '#5a2e1e'), box(0.95, 0.04, 0.5, '#c8b89a', 0, 0, 0.9), ...[-0.3, -0.1, 0.1, 0.3].map((x, k) => cyl(0.05, 0.18, [CHROME, '#e8e0d0', '#c8883a', CHROME][k], x, 0, 0.94)), box(0.25, 0.15, 0.15, '#e8e0d0', 0.0, -0.1, 0.94)),
    cfTable2: merge(cyl(0.35, 0.04, '#e8e0d0', 0, 0, 0.74, 14), cyl(0.04, 0.74, '#2a2a2a'), cyl(0.22, 0.03, '#2a2a2a'), chair('#3a2418', -0.65, 0, Math.PI / 2), chair('#3a2418', 0.65, 0, -Math.PI / 2),
      cyl(0.05, 0.1, '#f0ece0', -0.1, 0.05, 0.78), cyl(0.05, 0.1, '#f0ece0', 0.12, -0.05, 0.78)),
    cfChairStack: merge(...[0, 1, 2, 3].map((k) => chair('#3a2418').translate(0, m(k * 0.12), m(k * 0.03))), cafeTableTipped()),

    // --- Outdoor Store -----------------------------------------------------------------------------------------------------
    odShelf: stack(PINE, ['#3a5a2a', '#c86a1a', '#8a2a1a', '#2a4a6a', '#5a5a3a', '#e8c040'], 1.8, 3),
    odShelfEnd: stackEnd(PINE, ['#c86a1a', '#3a5a2a', '#e8c040'], 1.8),
    odBarrel: merge(cyl(0.38, 0.8, '#6a4a2a', 0, 0, 0, 12), cyl(0.39, 0.04, BLACK, 0, 0, 0.15, 12), cyl(0.39, 0.04, BLACK, 0, 0, 0.65, 12), ...[-0.15, 0, 0.15].map((x, k) => cyl(0.02, 1.2, ['#c8a060', '#4a6a3a', '#8a3a1a'][k], x, 0.05 * k, 0.3))),
    odMannequin: merge(cyl(0.2, 0.04, '#2a2a2a'), cyl(0.02, 0.9, STEEL), box(0.5, 0.75, 0.32, '#c86a1a', 0, 0, 0.9), box(0.4, 0.2, 0.3, '#a85a1a', 0, 0, 1.6), ball(0.11, CREAM, 0, 0, 1.78), box(0.25, 0.12, 0.22, '#3a5a2a', 0, 0, 1.88),
      box(0.4, 0.5, 0.2, '#3a5a2a', 0, -0.25, 1.1)),
    odBootWall: merge(box(1.1, 2.0, 0.08, PINE, 0, -0.18), ...[0.1, 0.55, 1.0, 1.45].flatMap((y, r) => [box(1.1, 0.03, 0.3, PINE, 0, -0.02, y),
      ...[-0.32, 0, 0.32].map((x, k) => merge(box(0.12, 0.25, 0.28, ['#5a3a1a', '#3a3a3a', '#7a5a2a', '#2a3a4a'][(r + k) % 4], x - 0.06, 0, y + 0.03), box(0.12, 0.25, 0.28, ['#5a3a1a', '#3a3a3a', '#7a5a2a', '#2a3a4a'][(r + k) % 4], x + 0.07, 0, y + 0.03)))])),
    odRodRack: merge(box(1.0, 0.15, 0.35, PINE), box(1.0, 0.1, 0.1, PINE, 0, -0.12, 1.5), ...[-0.4, -0.25, -0.1, 0.05, 0.2, 0.35].map((x, k) => cyl(0.012, 2.0, ['#2a2a2a', '#8a3a1a', '#3a5a2a'][k % 3], x, -0.05, 0.1)),
      ...[-0.3, 0, 0.3].map((x) => cyl(0.04, 0.05, CHROME, x, -0.05, 0.4))),
    gearRackFallen: lay(merge(box(1.6, 1.8, 0.08, '#4a4a40', 0, -0.2), ...['#3a5a2a', '#c86a1a', '#8a2a1a', '#2a4a6a', '#5a5a3a'].map((c, k) => box(0.26, 0.8, 0.35, c, -0.6 + k * 0.3, 0, 0.65))), -Math.PI / 2 + 0.15, 0, 0.25).scale(0.65, 1, 0.7),

    // --- Funeral Parlor ---------------------------------------------------------------------------------------------------
    fnKneeler: merge(box(1.0, 0.18, 0.4, '#5a1a2a', 0, 0.15), box(0.06, 0.8, 0.06, WALNUT, -0.45, -0.15), box(0.06, 0.8, 0.06, WALNUT, 0.45, -0.15), box(1.0, 0.08, 0.2, WALNUT, 0, -0.15, 0.8)),
    fnPodium: merge(box(0.45, 0.05, 0.45, WALNUT), cyl(0.05, 1.05, WALNUT), part(new THREE.BoxGeometry(m(0.55), m(0.04), m(0.42)).rotateX(-0.3).translate(0, m(1.1), 0), WALNUT),
      part(new THREE.BoxGeometry(m(0.5), m(0.04), m(0.36)).rotateX(-0.3).translate(0, m(1.14), 0), '#f0ece0'), cyl(0.008, 0.15, BLACK, 0.15, 0.05, 1.15), box(0.25, 0.2, 0.15, '#f0ece0', 0.15, 0.05, 0.0)),
    fnChairStack: merge(...[0, 1, 2, 3, 4].map((k) => merge(box(0.46, 0.05, 0.44, '#6a6a6a', 0, 0, 0.45 + k * 0.1), box(0.46, 0.45, 0.04, '#6a6a6a', 0, -0.2, 0.48 + k * 0.1))), box(0.04, 0.45, 0.44, '#4a4a4a', -0.2), box(0.04, 0.45, 0.44, '#4a4a4a', 0.2),
      lay(merge(box(0.46, 0.05, 0.44, '#6a6a6a', 0, 0, 0.45), box(0.46, 0.45, 0.04, '#6a6a6a', 0, -0.2, 0.48)), 0.3, 1.5, 0.25).translate(m(0.3), 0, m(0.3))),
    fnCasketStand: merge(box(0.9, 0.6, 1.1, '#3a3a40'), box(0.75, 0.55, 1.0, '#3a1e14', 0, 0, 0.6), box(0.8, 0.08, 1.05, '#5a2e1e', 0, 0, 1.15), box(0.78, 0.03, 0.05, BRASS, 0, 0.5, 0.85)),

    // --- Hospital --------------------------------------------------------------------------------------------------------
    hsBed: merge(box(0.95, 0.5, 2.0, '#d8dcdc', 0, 0, 0.1), box(0.9, 0.15, 1.95, '#f0f0ec', 0, 0, 0.6), box(0.92, 0.08, 1.2, '#8ab0c8', 0, 0.35, 0.72), box(0.5, 0.12, 0.35, '#f4f4f0', 0, -0.7, 0.78),
      box(0.95, 0.9, 0.06, CHROME, 0, -0.98, 0.1), box(0.95, 0.5, 0.06, CHROME, 0, 0.98, 0.1), ...[-0.48, 0.48].map((x) => box(0.03, 0.25, 0.9, CHROME, x, -0.1, 0.65)),
      ...[[-0.4, -0.9], [0.4, -0.9], [-0.4, 0.9], [0.4, 0.9]].map(([x, z]) => cyl(0.05, 0.1, BLACK, x, z, 0, 6))),
    hsCurtain: merge(box(0.03, 0.03, 2.2, CHROME, -0.62, 0, 2.5), ...[-1.0, -0.4, 0.2, 0.8].map((z, k) => box(0.03, 1.9, 0.62, k % 2 ? '#9ac0b8' : '#a8ccc4', -0.62, z + 0.3, 0.55)).slice(0, 2),
      ...[-0.3, 0.3].map((z) => box(0.02, 1.0, 0.02, CHROME, -0.62, z, 2.5))),
    hsNurseStation: merge(box(2.2, 1.1, 0.75, '#c8ccd0'), box(2.3, 0.05, 0.85, '#8a9aa0', 0, 0, 1.1), box(2.2, 0.8, 0.05, '#a8b0b4', 0, 0.35, 0.3), box(0.5, 0.35, 0.05, '#2a2a2a', -0.5, -0.2, 1.15),
      box(0.45, 0.3, 0.03, '#2a4a6a', -0.5, -0.17, 1.17), box(0.5, 0.35, 0.05, '#2a2a2a', 0.4, -0.2, 1.15), box(0.4, 0.1, 0.3, '#e8e2d2', 0.0, 0.2, 1.15), box(0.25, 0.25, 0.2, '#2a5a8a', 0.9, 0.1, 1.15)),
    hsVending: merge(box(1.0, 1.85, 0.8, '#8a1c22'), box(0.65, 1.3, 0.02, '#3a4a5a', -0.1, 0.41, 0.35), ...rows(0.6, 0.1, 5, 0.45, 0.25, ['#e8c040', '#e83a3a', '#3a8ae8', '#40a060'], { h: 0.15, n: 5, z: 0.3 }).map((g) => g.translate(m(-0.1), 0, 0)),
      box(0.2, 0.3, 0.02, '#c8ccd0', 0.35, 0.41, 1.1), box(0.5, 0.15, 0.02, BLACK, -0.1, 0.41, 0.15)),
    hsCabinet: merge(box(1.0, 1.9, 0.5, '#e0e4e2'), box(0.48, 1.0, 0.02, '#a8c8d4', -0.25, 0.26, 0.85), box(0.48, 1.0, 0.02, '#a8c8d4', 0.25, 0.26, 0.85), box(0.98, 0.02, 0.02, '#a8aeb2', 0, 0.26, 0.6),
      ...rows(0.85, 0.2, 2, 0.95, 0.45, ['#f0f0f0', '#3a8ae8', '#e8c040', '#f0f0f0'], { h: 0.18, n: 6, z: 0.05 }), box(0.15, 0.15, 0.02, '#c8302a', 0, 0.26, 1.7)),
    hsBedJam: merge(lay(box(0.95, 0.5, 2.0, '#d8dcdc'), 0.3, 0.2, 0.3).scale(0.9, 1, 0.5), part(new THREE.BoxGeometry(m(0.9), m(0.15), m(1.0)).rotateZ(0.5).translate(m(0.1), m(0.6), 0), '#f0f0ec'),
      box(0.4, 0.9, 0.06, CHROME, -0.3, 0.3, 0.2).rotateZ(-0.3), cyl(0.02, 1.6, CHROME, 0.35, -0.3, 0).rotateX(0.5), box(0.5, 0.5, 0.4, '#e0e4e2', 0.25, 0.3, 0.0)),

    // --- Creepy Mansion -----------------------------------------------------------------------------------------------------
    msChandelier: merge(cyl(0.015, 0.6, '#2a2622', 0, 0, 2.6), torus(0.4, 0.025, '#3a3228', 0, 0, 2.55), torus(0.22, 0.02, '#3a3228', 0, 0, 2.7),
      ...Array.from({ length: 6 }, (_, k) => cyl(0.025, 0.12, '#d8d0b8', Math.cos(k * 1.05) * 0.4, Math.sin(k * 1.05) * 0.4, 2.58)), ...Array.from({ length: 4 }, (_, k) => ball(0.04, '#a8c0c8', Math.cos(k * 1.57 + 0.4) * 0.3, Math.sin(k * 1.57 + 0.4) * 0.3, 2.42, 1.6))),
    msStairs: (() => {
      const out = [];
      for (let k = 0; k < 10; k++) out.push(box(2.1, 0.19 * (k + 1), 0.32, k % 2 ? '#3a2418' : '#2e1c14', 0, 1.6 - k * 0.32 - 0.16), box(1.4, 0.012, 0.32, '#5a1e24', 0, 1.6 - k * 0.32 - 0.16, 0.19 * (k + 1)));
      for (const x of [-1.02, 1.02]) out.push(part(new THREE.BoxGeometry(m(0.07), m(0.07), m(3.5)).rotateX(0.53).translate(m(x), m(2.0), 0), WALNUT), box(0.14, 1.2, 0.14, WALNUT, x, -1.6, 1.9), ball(0.1, WALNUT, x, -1.6, 3.15),
        box(0.16, 1.1, 0.16, WALNUT, x, 1.55), ball(0.12, WALNUT, x, 1.55, 1.15),
        ...[-1.2, -0.6, 0, 0.6, 1.2].map((z) => box(0.035, 0.9, 0.035, WALNUT, x, z, 0.95 - z * 0.58)));
      return merge(...out);
    })(),
    msWardrobe: merge(box(1.1, 2.2, 0.6, '#2e1c14'), box(0.52, 1.8, 0.02, '#3a2418', -0.27, 0.31, 0.2), box(0.52, 1.8, 0.02, '#3a2418', 0.27, 0.31, 0.2), box(1.15, 0.12, 0.65, '#3a2418', 0, 0, 2.2),
      box(0.03, 0.15, 0.03, BRASS, -0.04, 0.33, 1.1), box(0.03, 0.15, 0.03, BRASS, 0.04, 0.33, 1.1), part(new THREE.BoxGeometry(m(0.5), m(1.7), m(0.02)).rotateY(-0.9).translate(m(0.5), m(1.1), m(0.55)), '#3a2418')),
    msVanity: merge(box(1.0, 0.75, 0.5, '#3a2418'), box(0.8, 0.9, 0.04, '#3a2418', 0, -0.2, 0.75), box(0.65, 0.75, 0.02, '#8a9a9c', 0, -0.17, 0.82), box(0.4, 0.45, 0.4, '#5a2a34', 0, 0.45),
      cyl(0.04, 0.12, '#c8b0a0', -0.3, 0.1, 0.75), cyl(0.05, 0.08, BRASS, 0.3, 0.05, 0.75)),
    msDiningTable: merge(box(3.4, 0.07, 1.1, '#2e1c14', 0, 0, 0.74), ...[[-1.55, -0.45], [1.55, -0.45], [-1.55, 0.45], [1.55, 0.45]].map(([x, z]) => box(0.1, 0.74, 0.1, '#2a1810', x, z)),
      box(3.0, 0.01, 0.5, '#d8d0bc', 0, 0, 0.78), ...[-1.1, -0.35, 0.4, 1.15].flatMap((x) => [chair('#2e1c14', x, -0.8, 0), chair('#2e1c14', x, 0.8, Math.PI),
        cyl(0.12, 0.02, '#e8e2d2', x, -0.35, 0.78), cyl(0.12, 0.02, '#e8e2d2', x, 0.35, 0.78)]), chair('#2e1c14', -1.95, 0, Math.PI / 2), chair('#2e1c14', 1.95, 0, -Math.PI / 2),
      cyl(0.12, 0.05, '#2a2622', 0, 0, 0.78), cyl(0.02, 0.45, '#2a2622', 0, 0, 0.8), box(0.5, 0.02, 0.02, '#2a2622', 0, 0, 1.2), ...[-0.25, 0, 0.25].map((x) => cyl(0.02, 0.15, '#e8e0c4', x, 0, 1.22)),
      ball(0.15, '#4a3a2a', -0.6, 0, 0.85, 0.6)).scale(0.85, 1, 0.95),
    msSideboard: merge(box(2.1, 0.9, 0.5, '#2e1c14'), box(2.2, 0.05, 0.55, '#3a2418', 0, 0, 0.9), ...[-0.7, 0, 0.7].map((x) => box(0.6, 0.6, 0.02, '#3a2418', x, 0.26, 0.15)),
      box(1.6, 0.9, 0.05, '#5a4a30', 0, -0.22, 1.0), box(1.4, 0.75, 0.02, '#7a8a8c', 0, -0.19, 1.07), cyl(0.12, 0.25, '#c8c0a8', -0.6, 0, 0.95), cyl(0.08, 0.3, '#5a7a6a', 0.6, 0, 0.95)),
    msFireplace: merge(box(2.1, 1.3, 0.5, '#5a5048'), box(1.2, 0.9, 0.3, '#1a1614', 0, 0.12), box(2.3, 0.12, 0.6, '#6a6058', 0, 0, 1.3), box(1.2, 0.04, 0.4, '#2a2622', 0, 0.1, 0.05),
      ...[-0.25, 0, 0.25].map((x) => lay(cyl(0.06, 0.5, '#3a2a1a', 0, 0, 0, 6), 0, Math.PI / 2, 0.15).translate(m(x * 0.5), 0, m(0.1))), box(0.6, 0.9, 0.06, '#8a6a2a', 0, -0.15, 1.45), box(0.5, 0.75, 0.02, '#2a2420', 0, -0.11, 1.52),
      cyl(0.06, 0.25, BRASS, -0.8, 0, 1.42), cyl(0.06, 0.25, BRASS, 0.8, 0, 1.42)),
    msDesk: merge(box(1.9, 0.06, 0.85, '#2e1c14', 0, 0, 0.76), box(0.5, 0.74, 0.8, '#2e1c14', -0.65), box(0.5, 0.74, 0.8, '#2e1c14', 0.65), box(0.5, 0.02, 0.35, '#3a5a3a', 0, 0, 0.82),
      box(0.4, 0.04, 0.3, '#e8e2d2', 0.3, 0.1, 0.83), cyl(0.04, 0.15, BLACK, -0.5, -0.2, 0.82), cyl(0.02, 0.4, BRASS, 0.7, -0.25, 0.82), cone(0.15, 0.15, '#2a6a3a', 0.7, -0.25, 1.15),
      merge(box(0.55, 0.45, 0.5, '#5a2a1e', 0, 0, 0.05), box(0.55, 0.6, 0.12, '#5a2a1e', 0, 0.25, 0.5)).translate(0, 0, m(0.8))),
  };
  function cafeTableTipped() { return lay(merge(cyl(0.35, 0.04, '#e8e0d0', 0, 0, 0.74, 14), cyl(0.04, 0.74, '#2a2a2a'), cyl(0.22, 0.03, '#2a2a2a')), 0, Math.PI / 2, 0.35).translate(m(0.3), 0, m(0.25)); }
}
