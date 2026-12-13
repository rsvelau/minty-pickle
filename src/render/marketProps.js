// The market's clutter pieces (core/clutter.js lays them out; render/props.js draws them, one InstancedMesh per
// kind). Real size in metres. A piece that fills one sub (7/6 m) is modelled S long along x, so modules in a row
// meet seamlessly; backed at -z, its front +z (wall pieces stand with their back on the wall).
// Helpers come from props.js: box(w, h, d, hex, x, z, y), cyl(r, h, hex, x, z, y, seg), ball(r, hex, x, z, y, sy),
// merge(...geos), lay(geo, rx, rz, lift), rows(w, d, levels, y0, dy, colours, opts), part(geo, hex).
import * as THREE from 'three';
import { m } from '../core/scale.js';

const S = 7 / 6;                     // one sub, metres
const STEEL = '#a7adb1', STEEL_DK = '#6a6e72', WOOD = '#7a5a3a', WOOD_DK = '#5a3e26';
// Packaging colours by aisle, a few palettes so runs don't repeat.
const PALETTES = {
  A: ['#c8402a', '#e0b030', '#f0e6c8', '#3a7ac0', '#d86a2a'],     // cereal, canned
  B: ['#40a060', '#e0e0d0', '#2a4a8a', '#a03a7a', '#c8c040'],     // household, pasta
  C: ['#8a2a1a', '#e8a040', '#5a3a2a', '#d0d0c0', '#3a8a8a'],     // snacks, baking
};
const FRUIT = { apples: ['#b8282a', '#c83a2a', '#8a1a1a'], oranges: ['#e8892a', '#f0a030'], melons: ['#5a8a3a', '#6a9a4a', '#4a7a2a'],
  greens: ['#3a7a2a', '#5a9a3a'], bananas: ['#e8d040'], grapes: ['#5a2a5a'], lemons: ['#e8e050'], tomatoes: ['#d03a2a'] };

export function marketKinds({ box, cyl, ball, merge, lay, rows, part }) {
  // A heap of fruit: n balls of radius r in colours, over a w x d patch, mounded to height h, from y0.
  const heap = (w, d, h, r, colours, y0, seed, x = 0, z = 0, n = 14) => {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = [];
    for (let k = 0; k < n; k++) {
      const u = rnd() - 0.5, v = rnd() - 0.5;
      const mound = (1 - Math.min(1, Math.hypot(u * 1.6, v * 1.6))) * h;
      out.push(ball(r, colours[k % colours.length], x + u * (w - r * 2), z + v * (d - r * 2), y0 + r * 0.7 + mound * rnd()));
    }
    return out;
  };
  // Double-sided gondola module: plinth, pegboard spine, four shelves a side, goods both sides.
  const gondola = (pal) => merge(
    box(S, 0.12, 0.92, STEEL_DK), box(S, 1.62, 0.05, STEEL, 0, 0, 0.12),
    ...[0.12, 0.52, 0.92, 1.32].flatMap((y) => [box(S, 0.03, 0.42, STEEL, 0, 0.24, y), box(S, 0.03, 0.42, STEEL, 0, -0.24, y)]),
    ...rows(S - 0.02, 0.3, 4, 0.15, 0.4, pal, { h: 0.27, n: 5, z: 0.25 }),
    ...rows(S - 0.02, 0.3, 4, 0.15, 0.4, [...pal].reverse(), { h: 0.25, n: 5, z: -0.25 }),
    box(S, 0.05, 0.94, STEEL, 0, 0, 1.72),
  );
  // Wall shelving: one-sided, 2 m, goods on five shelves, a price rail.
  const wallShelf = (pal) => merge(
    box(S, 2.0, 0.04, STEEL, 0, -0.25), box(S, 0.12, 0.52, STEEL_DK),
    ...[0.12, 0.5, 0.88, 1.26, 1.64].map((y) => box(S, 0.03, 0.48, STEEL, 0, 0.0, y)),
    ...rows(S - 0.02, 0.32, 5, 0.15, 0.38, pal, { h: 0.26, n: 5, z: -0.02 }),
  );
  // A shopping cart (wire basket shown as a hollow box of thin bars), handle at -x.
  const cart = () => {
    const wire = '#b8bec2';
    const out = [];
    for (const [x, z] of [[-0.42, -0.24], [0.4, -0.24], [-0.42, 0.24], [0.4, 0.24]]) out.push(cyl(0.05, 0.05, '#222', x, z, 0.0, 6), box(0.03, 0.42, 0.03, wire, x, z, 0.05));
    out.push(box(0.88, 0.03, 0.52, wire, 0, 0, 0.18));                          // bottom rack
    out.push(box(0.9, 0.02, 0.55, wire, 0, 0, 0.5));                             // basket floor
    out.push(box(0.9, 0.42, 0.02, wire, 0, -0.27, 0.5), box(0.9, 0.42, 0.02, wire, 0, 0.27, 0.5));
    out.push(box(0.02, 0.42, 0.55, wire, 0.45, 0, 0.5), box(0.02, 0.42, 0.55, wire, -0.45, 0, 0.5));
    for (const x of [-0.3, -0.15, 0, 0.15, 0.3]) out.push(box(0.012, 0.42, 0.012, wire, x, 0.27, 0.5), box(0.012, 0.42, 0.012, wire, x, -0.27, 0.5));
    out.push(box(0.04, 0.04, 0.58, '#c8302a', -0.56, 0, 1.0), box(0.14, 0.02, 0.5, wire, -0.5, 0, 0.95));   // red handle
    return merge(...out);
  };
  const cardboard = ['#a8844e', '#9a7a4a', '#b8945a', '#8a6a3e'];
  const boxStack = (seed) => {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const out = [];
    let y = 0;
    for (let k = 0; k < 4; k++) {
      const w = 0.5 + rnd() * 0.35, d = 0.4 + rnd() * 0.3, h = 0.3 + rnd() * 0.25;
      out.push(part(new THREE.BoxGeometry(m(w), m(h), m(d)).rotateY((rnd() - 0.5) * 0.5).translate(m((rnd() - 0.5) * 0.2), m(y + h / 2), m((rnd() - 0.5) * 0.2)), cardboard[k % 4]));
      y += h;
    }
    return merge(...out);
  };
  const pallet = merge(
    ...[-0.45, 0, 0.45].map((z) => box(1.1, 0.1, 0.12, WOOD, 0, z)), box(1.1, 0.03, 1.1, '#9a7a4a', 0, 0, 0.1),
    box(1.0, 1.15, 1.0, '#a8844e', 0, 0, 0.13), box(1.03, 1.0, 1.03, '#c8ccd0', 0, 0, 0.2),   // shrink wrap over the boxes
    box(0.4, 0.25, 0.01, '#e8e0c8', 0.2, 0.52, 0.7),
  );
  const barrel = (fruit, seed) => merge(
    cyl(0.4, 0.68, WOOD, 0, 0, 0, 12), cyl(0.41, 0.05, '#3a3a3a', 0, 0, 0.12, 12), cyl(0.41, 0.05, '#3a3a3a', 0, 0, 0.56, 12),
    ...heap(0.7, 0.7, 0.16, 0.085, FRUIT[fruit], 0.62, seed, 0, 0, 16),
    box(0.3, 0.18, 0.02, '#f0e8d0', 0, 0.41, 0.72),                               // price card
  );
  return {
    mkGondolaA: gondola(PALETTES.A), mkGondolaB: gondola(PALETTES.B), mkGondolaC: gondola(PALETTES.C),
    // End cap: the run's end, facing +z (the gondola runs along z behind it), promo stock stacked high and a
    // topper card.
    mkGondolaEnd: merge(
      gondola(PALETTES.A).rotateY(Math.PI / 2),
      box(0.92, 1.62, 0.05, STEEL, 0, S / 2 - 0.05, 0.12),
      ...[0.12, 0.62, 1.12].map((y) => box(0.9, 0.03, 0.36, STEEL, 0, S / 2 + 0.12, y)),
      ...rows(0.86, 0.28, 3, 0.15, 0.5, ['#e8c040', '#c8302a', '#e8e0c8'], { h: 0.38, n: 4, z: S / 2 + 0.12 }),
      box(0.8, 0.32, 0.03, '#c8302a', 0, S / 2 - 0.02, 1.95), box(0.7, 0.1, 0.031, '#f0e0a0', 0, S / 2 - 0.01, 2.0),
    ),
    mkWallShelfA: wallShelf(PALETTES.A), mkWallShelfB: wallShelf(PALETTES.B), mkWallShelfC: wallShelf(PALETTES.C),
    // Upright freezer: white cabinet, two glass doors over frosty shelves of cartons, a lit header strip.
    mkCoolerA: merge(
      box(S, 2.05, 0.85, '#dfe3e2'), box(S - 0.1, 1.6, 0.02, '#8ab4c8', 0, 0.43, 0.2),
      box(0.03, 1.6, 0.03, '#c8ccd0', 0, 0.44, 0.2),
      ...rows(S - 0.15, 0.25, 4, 0.25, 0.4, ['#f0f0f0', '#3a6ab0', '#e8e0a0', '#c84a3a', '#a8d0e0'], { h: 0.24, n: 6, z: 0.24 }),
      box(S, 0.18, 0.04, '#e8f4ff', 0, 0.42, 1.86), box(0.03, 0.4, 0.03, '#b0b6ba', 0.1, 0.45, 0.9),
    ),
    // Open dairy case: multideck shelves of milk and yoghurt, the front open, a kick plate.
    mkCoolerB: merge(
      box(S, 2.05, 0.15, '#dfe3e2', 0, -0.35), box(0.05, 2.05, 0.85, '#dfe3e2', -S / 2 + 0.025), box(0.05, 2.05, 0.85, '#dfe3e2', S / 2 - 0.025),
      box(S, 0.4, 0.85, '#2a4a5a'), box(S, 0.05, 0.85, '#c8ccd0', 0, 0, 0.4),
      ...[0.85, 1.25, 1.65].map((y) => box(S - 0.1, 0.03, 0.6, '#c8ccd0', 0, -0.05, y)),
      ...rows(S - 0.15, 0.3, 4, 0.45, 0.4, ['#f4f4f0', '#f4f4f0', '#5a8ac8', '#e8c040', '#c84a5a'], { h: 0.3, n: 6, z: 0.0 }),
      box(S, 0.2, 0.85, '#e8f4ff', 0, 0, 1.95),
    ),
    // Checkout lane: counter with a black belt, register and card reader at the far end, a rack of gum and
    // tabloids at the near end, the bagging shelf.
    mkCheckout: merge(
      box(2.2, 0.85, 0.75, '#c8c0b0'), box(1.3, 0.04, 0.5, '#1a1a1a', -0.35, 0.0, 0.86),
      box(0.42, 0.25, 0.4, '#2a2a2a', 0.62, -0.1, 0.87), box(0.4, 0.22, 0.04, '#3a5a3a', 0.62, -0.12, 1.12),
      box(0.12, 0.1, 0.16, '#3a3a3a', 0.62, 0.22, 0.87), cyl(0.02, 0.35, STEEL, 0.95, -0.25, 0.85),
      box(0.25, 0.25, 0.25, '#e8e0c8', 0.95, -0.25, 1.2),                         // lane light box (the sign hangs above it)
      box(0.25, 1.35, 0.4, STEEL_DK, -1.05, 0.55), ...rows(0.22, 0.12, 4, 0.2, 0.28, ['#e83a5a', '#3a9ae8', '#f0d040', '#5ac85a'], { h: 0.2, n: 2, z: 0.62 }).map((g) => g.translate(m(-1.05), 0, 0)),
      box(0.6, 0.6, 0.5, '#b0aaa0', 1.4, -0.05),                                     // bagging shelf
    ),
    // Produce table: a slanted wooden stand of crates, two rows of mounded fruit and veg, price cards.
    mkProduceTable: merge(
      box(2.2, 0.62, 1.0, WOOD_DK), ...[-0.83, 0, 0.83].flatMap((x, k) => [
        part(new THREE.BoxGeometry(m(0.7), m(0.18), m(0.45)).rotateX(0.25).translate(m(x), m(0.74), m(0.22)), WOOD),
        part(new THREE.BoxGeometry(m(0.7), m(0.18), m(0.45)).rotateX(-0.25).translate(m(x), m(0.74), m(-0.22)), WOOD),
        ...heap(0.62, 0.38, 0.1, 0.07, FRUIT[['apples', 'oranges', 'greens'][k]], 0.8, 11 + k, x, 0.24, 10),
        ...heap(0.62, 0.38, 0.1, 0.07, FRUIT[['lemons', 'tomatoes', 'grapes'][k]], 0.8, 23 + k, x, -0.24, 10),
        box(0.18, 0.12, 0.01, '#f0e8d0', x, 0.5, 0.82),
      ]),
    ),
    mkBarrelApples: barrel('apples', 3), mkBarrelOranges: barrel('oranges', 5), mkBarrelMelons: merge(
      cyl(0.42, 0.55, WOOD, 0, 0, 0, 12), ...heap(0.7, 0.7, 0.12, 0.17, FRUIT.melons, 0.5, 7, 0, 0, 8), box(0.3, 0.18, 0.02, '#f0e8d0', 0, 0.43, 0.6),
    ),
    // Bakery rack: a tall wire rack of loaves and buns in trays.
    mkBakery: merge(
      ...[[-1.05, -0.3], [1.05, -0.3], [-1.05, 0.3], [1.05, 0.3]].map(([x, z]) => box(0.04, 1.7, 0.04, STEEL, x, z)),
      ...[0.3, 0.7, 1.1, 1.5].flatMap((y, r) => [box(2.12, 0.03, 0.62, STEEL, 0, 0, y),
        ...[-0.8, -0.4, 0, 0.4, 0.8].map((x, k) => part(new THREE.CapsuleGeometry(m(0.09), m(0.2), 2, 6).rotateZ(Math.PI / 2).translate(m(x), m(y + 0.1), m(((r + k) % 2) * 0.2 - 0.1)), ['#b8783a', '#d8a050', '#8a5a2a'][(r + k) % 3]))]),
    ),
    // Cart corral by the door: a rail round a nested row of carts.
    mkCartCorral: merge(
      box(2.2, 0.04, 0.04, STEEL, 0, -0.35, 0.9), box(2.2, 0.04, 0.04, STEEL, 0, 0.35, 0.9),
      box(0.04, 0.9, 0.04, STEEL, -1.1, -0.35), box(0.04, 0.9, 0.04, STEEL, -1.1, 0.35), box(0.04, 0.9, 0.04, STEEL, 1.1, -0.35), box(0.04, 0.9, 0.04, STEEL, 1.1, 0.35),
      ...[-0.6, -0.3, 0, 0.3, 0.6].map((x) => cart().scale(0.85, 1, 0.95).translate(m(x), 0, 0)),
    ),
    mkCart: cart(),
    mkCartTipped: lay(cart(), 0, Math.PI / 2 * 0.98, 0.3),
    // A pile of carts jammed together, one on its back.
    mkCartPile: merge(cart().rotateY(0.4), lay(cart(), Math.PI / 2, 0, 0.3).translate(m(0.1), 0, m(0.15)), cart().rotateY(-0.9).translate(0, m(0.45), 0)),
    // Spilled stock: a dropped basket, cans and oranges rolled across the floor, a split sack.
    mkSpill: merge(
      box(0.45, 0.22, 0.32, '#c8302a', -0.15, -0.1), ...[[0.2, 0.1], [0.32, -0.15], [0.05, 0.3], [-0.3, 0.25], [0.4, 0.35]].map(([x, z], k) => (k % 2
        ? lay(cyl(0.05, 0.11, ['#c8402a', '#3a7ac0'][k % 2], 0, 0), 0, Math.PI / 2, 0.05).translate(m(x), 0, m(z))
        : ball(0.06, '#e8892a', x, z, 0.06))),
      part(new THREE.BoxGeometry(m(0.5), m(0.12), m(0.35)).rotateY(0.6).translate(m(0.2), m(0.06), m(-0.3)), '#d8c8a0'),
    ),
    mkBoxes: merge(box(0.6, 0.42, 0.5, '#a8844e'), part(new THREE.BoxGeometry(m(0.5), m(0.38), m(0.45)).rotateY(0.5).translate(m(0.05), m(0.61), m(0.02)), '#9a7a4a'), box(0.45, 0.3, 0.4, '#b8945a', 0.35, 0.3, 0)),
    mkBoxStack: boxStack(17),
    mkPallet: pallet,
    // A gondola toppled over, its stock across the floor.
    mkGondolaFallen: merge(
      lay(merge(gondola(PALETTES.B).translate(m(-S / 2), 0, 0), gondola(PALETTES.C).translate(m(S / 2), 0, 0)), Math.PI / 2 - 0.15, 0, 0.5),
      ...[[-0.8, 0.9], [0.3, 1.0], [0.9, -0.9], [-0.2, -1.1]].map(([x, z], k) => box(0.25, 0.3, 0.2, PALETTES.A[k], x, z)),
    ),
    // A promo dump bin of cans.
    mkDisplay: merge(box(0.8, 0.6, 0.8, '#c8302a'), ...[0, 1, 2].flatMap((r) => [-1, 0, 1].slice(0, 3 - r).flatMap((k) => [-1, 0, 1].slice(0, 3 - r).map((j) =>
      cyl(0.08, 0.14, PALETTES.A[(r + k + j + 3) % 5], (k + r / 2) * 0.2, (j + r / 2) * 0.2, 0.6 + r * 0.14, 8))))),
  };
}
