// CM Claw Marks in a Locked Room (redesigned 2026-12-29). The board's own door, on the room's side: it has been clawed
// from top to bottom, over and over, by something that wanted out. The old gouges have gone grey; the newest are raw,
// pale wood. They crowd round the bolt, which is still shot, and the wood under it is dug out in a hollow: it knew what
// held it, and never worked out the bolt. Splinters hang from the leaf and lie in a drift at its foot.
// Beat: four fresh gouges drag themselves down the wood in three pulls, with nothing there to make them; the shavings
// drop to the floor.
//
// True of every holder (a man turning into a wolf, iron talons, a great bat): four claws, and no sign of whose.
// Where the wood is whole nothing is drawn: it is the board's own leaf. The damage steps up over the leaf's two rails,
// and hangs with the leaf, ajar or shut.
import { HALF_T as FACE, RAIL_OUT } from '../doorSize.js';
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

// The board's leaf (render/board.js), in metres: u along it from the hinge, v up it.
const LEAF_W = 1.2, RAILS = [[0.617, 0.687], [1.441, 1.511]], RAIL_U = [0.168, 1.032];
// The patch: x runs down the door from its top, z across it (toward the hinge).
const W = 2.04, D = 1.16, MID = 1.04;
const BOLT_V = 1.22;

// The sets: [u of the first claw, v it starts at, how far it drags, lean, size, age 0 raw .. 1 grey].
const SETS = [
  [0.50, 2.00, 0.66, 0.10, 1.10, 0.9], [0.77, 1.86, 0.50, -0.05, 0.95, 0.5],
  [0.55, 1.47, 0.40, 0.30, 0.95, 0.1], [0.21, 0.78, 0.56, 0.08, 1.05, 0.85],
  [0.50, 1.02, 0.60, 0.10, 1.10, 0.45], [0.76, 0.86, 0.60, -0.08, 1.05, 0.05], [0.52, 0.40, 0.30, 0.12, 0.9, 0.2],
];
const FRESH = [0.22, 1.42, 0.60, 0.06, 1.1, 0], BEAT = { u: 0.345, v: 1.12, r: 0.355 };
const DUG = [0.85, 1.05, 0.10, 0.15];   // the hollow under the bolt: u, v, half width, half height

const strokes = ([u, v, len, lean, size, age], seed) => [0, 1, 2, 3].map((i) => ({
  u: u + i * 0.066 * size, v: v - [0.035, 0, 0.012, 0.05][i], len: len * [0.8, 1, 0.94, 0.7][i], lean: lean + (i - 1.5) * 0.035,
  w: 0.0195 * size * [0.85, 1.1, 1, 0.8][i], age, seed: seed * 7.3 + i * 3.1,
}));
const OLD = SETS.flatMap(strokes), NEW = strokes(FRESH, 31);

// What the claws did at a spot: cut 0..1 (how deep), torn 0..1 (wood ripped up at its lips), along (0..1 down the cut).
const WHOLE = { cut: 0, torn: 0, age: 0, along: 0 };
function clawed(u, v, list) {
  let cut = 0, torn = 0, age = 0, along = 0;
  for (const s of list) {
    const q = (s.v - v) / s.len;
    if (q < -0.06 || q > 1.12 || Math.abs(u - s.u - s.lean * q * s.len) > 0.07) continue;
    const at = s.u + s.lean * q * s.len + 0.012 * Math.sin(q * 3 + s.seed) + (noise(v * 9, s.seed) - 0.5) * 0.012;
    const w = s.w * step(-0.02, 0.07, q) * (1 - 0.75 * step(0.35, 1.05, q)) * (0.8 + 0.4 * noise(v * 34, s.seed + 5));
    const off = Math.abs(u - at);
    const c = clamp01(1 - (off / (w + 1e-5)) ** 2) * (1 - 0.6 * step(0.3, 1.02, q));
    // The lips: fibres torn along the grain, ragged, longest where the claw came away.
    const fibre = noise(u * 150, v * 7 + s.seed), reach = w * (1.12 + 0.95 * fibre * fibre) + 0.006 * step(0.75, 1, q) * fibre;
    const l = q > -0.03 ? clamp01((reach - off) / (w * 0.6 + 0.002)) * (1 - step(1.0, 1.1, q)) : 0;
    if (c > cut) cut = c;
    if (l > torn) { torn = l; age = s.age; along = clamp01(q); }
  }
  if (list !== NEW) {   // the hollow, bitten out in short strokes
    const d = Math.hypot((u - DUG[0]) / DUG[2], (v - DUG[1]) / DUG[3]) + (noise(u * 48 + 3, v * 5) - 0.5) * 0.85 + (noise(u * 13, v * 11) - 0.5) * 0.4;
    const c = (1 - step(0.55, 1, d)) * (0.72 + 0.28 * noise(u * 60, v * 12)), l = 1 - step(0.98, 1.22, d + 0.3 * noise(u * 150, v * 7));
    if (c > cut) cut = c;
    if (l > torn) { torn = l; age = 0.1; along = 0.2; }
  }
  return torn || cut ? { cut, torn, age, along } : WHOLE;
}
// Round the worst of it the varnish is scraped off, in streaks down the grain.
const scraped = (u, v) => {
  const near = Math.max(1 - Math.hypot((u - 0.86) / 0.36, (v - 1.18) / 0.62), 0.75 - Math.hypot((u - 0.76) / 0.42, (v - 0.4) / 0.42), 0);
  return near ? step(0.52, 0.8, noise(u * 95, v * 3.2) * 0.65 + fbm(u * 5, v * 3, 2) * 0.35 + near * 0.28) * step(0, 0.35, near) : 0;
};

const uv = (x, z) => [LEAF_W / 2 - z, MID - x];
const sculpt = (list) => (x, z) => {
  const [u, v] = uv(x, z), s = clawed(u, v, list);
  const rub = scraped(u, v);
  const edge = step(0, 0.02, D / 2 - Math.abs(z)) * step(0, 0.02, W / 2 - Math.abs(x));
  const lift = s.torn * (1 - s.cut) * (0.4 + 0.6 * noise(u * 150, v * 7));
  return { h: 0.004 + lift * 0.007 - s.cut * 0.016 - rub * 0.0012, s, rub, a: Math.max(step(0, 0.35, s.torn), step(0, 0.3, s.cut), rub * 0.4) * edge };
};
const both = [...OLD, ...NEW];
const all = sculpt(both), before = sculpt(OLD);

const RAW = lin('#c4935a'), GREY = lin('#66503a'), DEEP = lin('#120a06'), RUBBED = lin('#7d5c3c');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function surface(x, z, { s, rub, a }) {
  const [u, v] = uv(x, z), grain = noise(u * 170, v * 6), knot = fbm(u * 9, v * 5, 2);
  if (!s.torn && !s.cut) return { c: RUBBED.map((n) => n * (0.6 + 0.7 * grain)), wet: 0.03, a };
  let c = lerp3(RAW, GREY, s.age * 0.85);
  c = c.map((n) => n * (0.5 + 0.6 * grain + 0.25 * knot));
  c = lerp3(c, DEEP, step(0.08, 0.6, s.cut) * (0.96 - 0.3 * s.along));
  return { c, wet: 0.04 + 0.05 * grain, a };
}
// The order in which the claws reach a spot of the fresh set.
const order = (x, z) => {
  const [u, v] = uv(x, z), s = clawed(u, v, NEW);
  // (The whole clear stretch of wood it is in, not only the cuts: else their edges would show ahead of the claws.)
  return s === WHOLE && !(u < 0.47 && v > 0.81) ? 0 : 0.05 + 0.9 * clamp01((FRESH[1] - v) / FRESH[2]);
};

// The grid of the mesh: close pairs where the leaf's rails step out.
const lines = (from, to, n, pairs) => {
  const out = Array.from({ length: n + 1 }, (_, i) => from + (to - from) * i / n);
  for (const p of pairs) out.push(p - 0.0015, p + 0.0015);
  return out.sort((a, b) => a - b);
};
const XS = lines(-W / 2, W / 2, 20, RAILS.flat().map((v) => MID - v)), ZS = lines(-D / 2, D / 2, 11, RAIL_U.map((u) => LEAF_W / 2 - u));
const onRail = (x, z) => {
  const [u, v] = uv(x, z);
  return u > RAIL_U[0] - 1e-4 && u < RAIL_U[1] + 1e-4 && RAILS.some(([a, b]) => v > a - 0.001 && v < b + 0.001) ? RAIL_OUT : 0;
};
const shape = (x, z) => ({ h: 0.004 + onRail(x, z) });

// Many slivers of wood as one mesh: [x, y, z, length, width, thick, rx, ry, rz], each a tapering splint (8 triangles).
function slivers(list) {
  const pos = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3();
  for (const [x, y, z, l, w, t, rx, ry, rz] of list) {
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    const c = [[0, -w, -t], [0, w, -t], [0, w, t], [0, -w, t], [l * 0.55, -w * 0.8, t * 0.6], [l * 0.55, w * 0.55, t * 0.6], [l, w * 0.1, t * 1.4]].map((a) => p.set(...a).applyMatrix4(m).toArray());
    for (const f of [[0, 4, 5], [0, 5, 1], [3, 5, 4], [3, 2, 5], [4, 6, 5], [0, 3, 4], [1, 5, 2], [0, 1, 2]]) for (const i of f) pos.push(...c[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
// Boxes and rods as one mesh.
function join(parts) {
  const pos = [];
  for (const [geo, x, y, z, rx = 0, ry = 0, rz = 0] of parts) {
    const g = geo.toNonIndexed(); g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); g.translate(x, y, z);
    pos.push(...g.attributes.position.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rod = (r, l) => new THREE.CylinderGeometry(r, r, l, 7).rotateZ(Math.PI / 2);
const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export const lockedClaws = {
  on: 'door',
  paint(g, r) {
    // The top of the stain is the door's foot: scuffed dark, with sawdust in it.
    const gr = g.createRadialGradient(128, 8, 0, 128, 8, 62);
    gr.addColorStop(0, 'rgba(12,8,6,0.5)'); gr.addColorStop(1, 'rgba(12,8,6,0)');
    g.fillStyle = gr; g.fillRect(60, 0, 136, 72);
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(150,116,78,${0.12 + r() * 0.2})`; g.fillRect(96 + (r() + r()) * 34, 4 + r() * r() * 46, 0.6 + r() * 1.6, 0.6 + r()); }   // sawdust
  },
  prop(k, P, c) {
    const f = c.face, r = rand(4711);
    const baked = k.bake('lockedClaws', () => bakeRelief({ w: W, d: D, sample: all, surface,
      beat: { x: MID - BEAT.v, z: LEAF_W / 2 - BEAT.u, r: BEAT.r, sample: before, surface, well: order } }));
    // Laid on the leaf's face: its x down the door, its height out of the wood. The leaf's other face is its mirror
    // image, so that the bolt side is the bolt side on both.
    const mat = k.ground(reliefMaterial(baked, { shine: 0.12, lift: 0.34, bare: true, grow: true, mirror: f < 0 }));
    const geo = reliefGeometry(baked, { xs: XS, zs: ZS, sample: shape, alpha: (x, z) => all(x, z).a, mirror: f < 0 });
    const panel = k.add(c.leaf, geo, mat, LEAF_W / 2, MID, f * FACE);
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, f), new THREE.Vector3(-f, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;

    // Splinters still hanging from the leaf, at the lips of the newer cuts.
    const hang = [];
    for (const s of OLD) {
      if (s.age > 0.6) continue;
      for (const q of [0.3, 0.72, 0.98]) {
        if (r() < 0.3) continue;
        const v = s.v - q * s.len, u = s.u + s.lean * q * s.len + (r() - 0.5) * 0.02;
        hang.push([u, v, f * (FACE + 0.004 + onRail(MID - v, LEAF_W / 2 - u)), 0.05 + r() * 0.08, 0.004 + r() * 0.004, 0.002, 0, -f * (0.25 + r() * 0.5), Math.PI / 2 * (r() < 0.75 ? -1 : 1) + (r() - 0.5) * 0.5]);
      }
    }
    k.add(c.leaf, slivers(hang), k.lit('#a97d4e', { side: THREE.DoubleSide }));
    // The drift of them at its foot.
    const heap = [];
    for (let i = 0; i < 78; i++) {
      const out = 0.24 + r() * r() * 0.95;
      heap.push([(r() + r() - 1) * 0.62 + c.latchX * 0.25, 0.055 + r() * 0.03 * (1.2 - out), out, 0.05 + r() ** 3 * 0.36, 0.006 + r() * 0.016, 0.004, (r() - 0.5) * 0.7, r() * 6.3, (r() - 0.35) * 0.3]);
    }
    k.add(P, slivers(heap), k.lit('#9c744a', { side: THREE.DoubleSide }));

    // The bolt, still shot, and the plate it goes into: on a shut door in the side of the doorway (the board's wall
    // laps the leaf's edges by 0.17 m); on one since forced, torn half off, the bolt left sticking out past the leaf.
    const z = f * FACE, s = Math.sign(c.latchX), forced = c.edge !== 'lockedDoor', b = forced ? 0 : -0.17;
    k.add(c.leaf, join([
      [box(0.30, 0.085, 0.012), 0.98 + b, BOLT_V, z + f * 0.008],
      [box(0.028, 0.062, 0.05), 0.87 + b, BOLT_V, z + f * 0.03], [box(0.028, 0.062, 0.05), 1.09 + b, BOLT_V, z + f * 0.03],
      [rod(0.016, 0.42), 1.06 + b, BOLT_V, z + f * 0.034], [new THREE.CylinderGeometry(0.009, 0.013, 0.07, 6), 0.975 + b, BOLT_V - 0.02, z + f * 0.066, f * 1.15],
    ]), k.lit('#473d35'));
    k.add(c.wall, join(forced ? [[box(0.012, 0.17, 0.085), c.latchX - s * 0.03, BOLT_V - 0.05, 0.17, 0.5, 0, s * 0.35]]
      : [[box(0.012, 0.16, 0.08), c.latchX - s * 0.181, BOLT_V, FACE + 0.036], [box(0.03, 0.07, 0.05), c.latchX - s * 0.196, BOLT_V, FACE + 0.034]]), k.lit('#473d35'));

    // The beat's shavings: they curl off ahead of the claws, then drop.
    const curl = k.own('#d09c60', { side: THREE.DoubleSide });
    const falls = k.add(c.leaf, slivers(NEW.flatMap((n, i) => [0, 1].map((j) => [n.u, -j * 0.012, f * 0.004, 0.05 + 0.02 * ((i + j) % 3), 0.008, 0.002, 0, -f * (0.7 + j * 0.6), -1.4 + i * 0.12]))), curl, 0, 0, f * (FACE + 0.006));
    falls.castShadow = false;
    const u = mat.userData.beat;
    // (For whoever finds it: the beat's clock; where a hand goes in the old cuts, and the new ones, [across the leaf's face, up].)
    const show = c.show = { beat: null, frame: 'leaf', hand: [f * (0.62 - LEAF_W / 2), 1.4], fresh: [f * (BEAT.u - LEAF_W / 2), BEAT.v], reach: LEAF_W / 2, out: FACE, side: f,
      light(x, y, k) { u.uTorch.value.set(MID - y, -f * x, k); u.uLamp.value.set(0.35, 0.6, 0.72); } };
    return (t) => {
      const q = show.beat ?? t % 9;
      const drag = 0.34 * step(1.8, 2.3, q) + 0.36 * step(2.7, 3.25, q) + 0.30 * step(3.6, 4.0, q);   // three pulls
      u.uWell.value = drag; u.uShut.value = step(7.8, 9, q);                                          // (and the wood is whole again)
      const drop = q < 4.1 ? 0 : Math.min(1, ((q - 4.1) / 0.5) ** 2), from = FRESH[1] - FRESH[2] * drag;
      falls.visible = drag > 0.02 && q < 9;
      falls.position.y = mix(from, 0.07, drop); falls.position.z = f * (FACE + 0.006 + drop * 0.16);
      falls.rotation.x = f * drop * 1.45;
      falls.scale.set(1, 0.3 + 0.7 * drag, 0.3 + 0.7 * drag);
      curl.opacity = 1 - step(7.8, 9, q);
    };
  },
};
