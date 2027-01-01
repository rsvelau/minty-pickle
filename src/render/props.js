// Cell props: the walkable and blocked look of every surface.
//
// Blocked cells no longer rise as blocks. Each subcategory has two variants,
// chosen by the cell's `walkable` flag (see VARIANTS below). Props are built
// to real-world scale (metres -> cells via `m`), drawn with one InstancedMesh
// per prop kind, and rebuilt from the grid after every change.
import * as THREE from 'three';
import { flickerize } from './dread.js';
import { m } from '../core/scale.js';
import { terrainify } from './terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { isLandmark, pathMask } from '../core/state.js';
import { STREET_LIFT } from './street.js';
import { BUILDING_TYPES, buildingIds, roomIds, typeAt, unitRooms } from '../core/buildings.js';
import { clutterOf } from '../core/clutter.js';
import { interiorKinds } from './interiorProps.js';
import { marketKinds } from './marketProps.js';
import { pieceMaterial, pieceModel, wantPieces } from './pieceModels.js';


// --- geometry helpers --------------------------------------------------------

// The start van is parked very slightly askew (PARK_SKEW radians), headlights
// and all. Over their 15 m that angle swings the beams ~1.2 m to one side, so
// the whole van sits VAN_SHIFT to the other side of its cell: the beams then
// stay between the sides of the cells they shine into (inside a bridge's
// railings), and the van stays well inside its own cell.
const PARK_SKEW = 0.08;
const VAN_SHIFT = m(15) * Math.sin(PARK_SKEW);

// Bake a flat colour into a geometry (so one material serves every prop).
function part(geo, hex) {
  geo = geo.index ? geo.toNonIndexed() : geo;
  geo.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}
// Box sitting on y = 0 at (x, z), size in metres.
const box = (w, h, d, hex, x = 0, z = 0, y = 0) =>
  part(new THREE.BoxGeometry(m(w), m(h), m(d)).translate(m(x), m(y) + m(h) / 2, m(z)), hex);
const merge = (...parts) => mergeGeometries(parts);

// --- Pacific Northwest nature (designer, 2026-12-10) ---------------------------------------------------------
// Invasive Himalayan blackberry, the trees of a wet PNW wood (western red cedar, bigleaf maple, red alder,
// old-growth Douglas fir, dead snags) and the ground under them (sword fern, salal, old-growth stumps,
// mushrooms, skunk cabbage, mossy rocks, windfall). Metres, base at y = 0.
// A lumpy blob: an icosahedron with its corners nudged (seeded), flattened by sy.
function lump(r, sy, hex, rnd, [x, y, z] = [0, 0, 0], detail = 1) {
  const g = new THREE.IcosahedronGeometry(m(r), detail);
  const pos = g.attributes.position;
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const k = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
    if (!seen.has(k)) seen.set(k, 0.82 + rnd() * 0.36);
    const f = seen.get(k);
    pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * sy, pos.getZ(i) * f);
  }
  return part(g.translate(m(x), m(y), m(z)), hex);
}
// A cane or branch: a tube along a quadratic curve a -> c (control b), metres.
const arc = (a, b, c, r, hex, seg = 7) => part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(
  new THREE.Vector3(...a.map(m)), new THREE.Vector3(...b.map(m)), new THREE.Vector3(...c.map(m))), seg, m(r), 3, false), hex);
const rod = (a, b, r, hex, seg = 5) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const g = new THREE.CylinderGeometry(m(r), m(r), m(A.distanceTo(B)), seg)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  const mid = A.add(B).multiplyScalar(0.5);
  return part(g.translate(m(mid.x), m(mid.y), m(mid.z)), hex);
};
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function natureKinds() {
  let rnd = seeded(4242);
  // Himalayan blackberry in late autumn (designer, 2026-12-22: "more dead, like blackberries in late autumn"): bare
  // purple-brown canes arching up out of a crown and down to root at their tips, grey ones long dead and some snapped
  // off, a few curled leaves still hanging on in rust, bronze and wine, shrivelled berries, all over a bed of
  // rotting leaves. (Its own random numbers, so the plants after it keep their shapes.)
  const thorn = seeded(1031), pick = (list) => list[Math.floor(thorn() * list.length)];
  const CANE = ['#6a3a36', '#5c3030', '#74483a', '#4e302a'], DEAD = ['#7f705d', '#695c4c'], LITTER = '#3a2d20';
  const LEAF = ['#6e4028', '#5a3626', '#7a5a38', '#4e2a28', '#5e4a32', '#8a4a26', '#44402a'];
  const tri = (list, hex) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(list.flat().map(m)), 3));
    g.computeVertexNormals();
    return part(g, hex);
  };
  const along = (A, B, C, t) => [0, 1, 2].map((i) => (1 - t) ** 2 * A[i] + 2 * (1 - t) * t * B[i] + t * t * C[i]);
  // A cane: three-sided, tapering from r0 to r1 along the curve A -> C (control B), up to `end` of it (snapped there).
  const cane = (A, B, C, r0, r1, hex, seg = 4, end = 1) => {
    const rings = [];
    const flat = Math.hypot(C[0] - A[0], C[2] - A[2]) || 1, sx = -(C[2] - A[2]) / flat, sz = (C[0] - A[0]) / flat;   // across it
    for (let k = 0; k <= seg; k++) {
      const p = along(A, B, C, (end * k) / seg), r = r0 + ((r1 - r0) * k) / seg;
      const q = along(A, B, C, Math.min(1, (end * k) / seg + 0.02)), o = along(A, B, C, Math.max(0, (end * k) / seg - 0.02));
      const dh = Math.hypot(q[0] - o[0], q[2] - o[2]), dy = q[1] - o[1], l = Math.hypot(dh, dy) || 1;
      const up = [(-dy / l) * sz, dh / l, (dy / l) * sx];   // square to the cane, on its upper side
      rings.push([0, 1, 2].map((j) => { const a = (j * Math.PI * 2) / 3 + Math.PI / 2, c = Math.cos(a) * r, u = Math.sin(a) * r; return [p[0] + sx * c + up[0] * u, p[1] + up[1] * u, p[2] + sz * c + up[2] * u]; }));
    }
    const out = [];
    for (let k = 0; k < seg; k++) for (let j = 0; j < 3; j++) {
      const n = (j + 1) % 3, [a, b, c, d] = [rings[k][j], rings[k][n], rings[k + 1][n], rings[k + 1][j]];
      out.push(a, b, c, a, c, d);
    }
    return tri(out, hex);
  };
  // A dead leaf: folded along its rib, its sides curled down, hanging from `at` towards bearing a.
  const leaf = ([x, y, z], a, len, hex) => {
    const c = Math.cos(a), s = Math.sin(a), w = len * 0.42, drop = len * (0.15 + thorn() * 0.7);
    const T = (l, side, h) => [x + c * l - s * side, y + h, z + s * l + c * side];
    const base = T(0, 0, 0), tip = T(len, 0, -drop), L = T(len * 0.45, w, -drop * 0.4 - w * 0.5), R = T(len * 0.45, -w, -drop * 0.4 - w * 0.5);
    return tri([base, L, tip, base, tip, R], hex);
  };
  const shrivelled = ([x, y, z]) => part(new THREE.TetrahedronGeometry(m(0.09)).translate(m(x), m(y), m(z)), thorn() < 0.3 ? '#5a1a20' : '#1c1218');
  const thicket = (R, H, canes) => {
    const out = [lump(R, 0.09, LITTER, thorn, [0, 0.02, 0], 0)];   // a low bed of rotting leaves
    const at = (a, d, y) => [Math.cos(a) * d, y, Math.sin(a) * d];
    // The tangle: canes from one side of it to the other, low and high, every which way.
    for (let k = 0; k < canes; k++) {
      const a = (k / canes) * Math.PI * 2 + thorn() * 0.7, b = a + Math.PI + (thorn() - 0.5) * 2.2;
      const d0 = R * (0.45 + thorn() * 0.45), d1 = R * (0.7 + thorn() * 0.6), h = H * (0.5 + (k % 3) * 0.32 + thorn() * 0.25), dead = k % 2;
      const A = at(a, d0, 0), Bc = at(a + 1.2, R * 0.3 * thorn(), h * 1.75), C = at(b, d1, 0.05);
      out.push(cane(A, Bc, C, dead ? 0.045 : 0.055, 0.022, pick(dead ? DEAD : CANE), 4));
      if (k % 2 === 0) out.push(leaf(along(A, Bc, C, 0.25 + thorn() * 0.6), thorn() * 6.28, 0.2 + thorn() * 0.14, pick(LEAF)));
    }
    // This year's canes, arching up out of it and over to root outside; some snapped off, bare and grey.
    for (let k = 0; k < Math.ceil(canes * 0.6); k++) {
      const a = k * 2.4 + thorn() * 0.5, swing = a + (thorn() - 0.5) * 1.1, snapped = k % 4 === 3;
      const d1 = R * (1.25 + thorn() * 0.4), A = at(a + 2.5, R * 0.25, 0.1), Bc = at(a, d1 * 0.55, H * (1.75 + thorn() * 0.45)), C = at(swing, d1, 0.04);
      out.push(cane(A, Bc, C, snapped ? 0.045 : 0.06, snapped ? 0.03 : 0.02, pick(snapped ? DEAD : CANE), snapped ? 3 : 4, snapped ? 0.5 : 1));
      if (snapped) continue;
      for (let j = 0; j < 3; j++) out.push(leaf(along(A, Bc, C, 0.35 + j * 0.2 + thorn() * 0.1), thorn() * 6.28, 0.2 + thorn() * 0.16, pick(LEAF)));
      if (k % 2 === 0) { const P = along(A, Bc, C, 0.62); out.push(shrivelled([P[0], P[1] - 0.1, P[2]]), shrivelled([P[0] + 0.08, P[1] - 0.17, P[2] + 0.05])); }
    }
    // Leaves fallen round it.
    for (let k = 0; k < canes; k++) out.push(leaf(at(thorn() * 6.28, R * (0.5 + thorn() * 0.7), 0.2), thorn() * 6.28, 0.24, pick(LEAF)));
    return mergeGeometries(out);
  };
  // One long cane creeping in along the ground (walkable cells at a thicket's edge), +x.
  const creeper = () => {
    const A = [0, 0.03, 0], Bc = [1.2, 1.5, 0.2], C = [2.6, 0.04, 0.4], A2 = [0.2, 0.03, 0.1], B2 = [1.0, 1.0, -0.5], C2 = [2.0, 0.04, -0.9];
    const out = [cane(A, Bc, C, 0.05, 0.02, CANE[0], 5), cane(A2, B2, C2, 0.045, 0.02, DEAD[0], 4)];
    for (const t of [0.3, 0.5, 0.65, 0.85]) out.push(leaf(along(A, Bc, C, t), thorn() * 6.28, 0.26, pick(LEAF)));
    for (const [x, z] of [[0.6, 0.5], [1.7, -0.3], [2.3, 0.1]]) out.push(leaf([x, 0.14, z], thorn() * 6.28, 0.26, pick(LEAF)));
    out.push(shrivelled([1.4, 0.62, 0.2]), shrivelled([1.5, 0.55, 0.28]));
    return mergeGeometries(out);
  };
  // Western red cedar (~15 m): a buttressed, fluted red-brown trunk and drooping, layered sprays.
  const cedar = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.35), m(0.75), m(6), 9).translate(0, m(3), 0), '#6a3a2a'),
      part(new THREE.CylinderGeometry(m(0.9), m(1.1), m(0.6), 9).translate(0, m(0.3), 0), '#5a3224')];
    for (let t = 0; t < 7; t++) {
      const r = 3.0 - t * 0.38, y = 3 + t * 1.6;
      out.push(part(new THREE.ConeGeometry(m(r), m(2.4), 9).translate(0, m(y + 1.2), 0), t % 2 ? '#1f3d29' : '#23452e'));
      // the sprays droop: a skirt hanging below each tier
      out.push(part(new THREE.CylinderGeometry(m(r * 0.98), m(r * 1.06), m(0.7), 9, 1, true).translate(0, m(y + 0.1), 0), '#1b3624'));
    }
    out.push(part(new THREE.ConeGeometry(m(0.3), m(1.6), 6).rotateZ(0.35).translate(m(0.25), m(15), 0), '#23452e'));   // nodding leader
    return mergeGeometries(out);
  };
  // Bigleaf maple (~11 m): a thick trunk furred with moss and licorice fern, forking low, a broad lumpy crown.
  const maple = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.4), m(0.6), m(3.2), 8).translate(0, m(1.6), 0), '#4c5236')];
    for (const [x, z] of [[-1.8, 0.6], [1.6, -0.8], [0.3, 1.9]]) out.push(rod([0, 3.0, 0], [x, 7, z], 0.24, '#4c5236', 6));
    out.push(lump(0.7, 0.5, '#3e5a2a', rnd, [0.35, 2.2, 0.2], 0));       // moss
    for (const [x, y, z, r] of [[-1.8, 8, 0.6, 2.6], [1.7, 8.2, -0.8, 2.5], [0.3, 8.6, 1.9, 2.4], [0, 9.8, 0, 2.6]]) out.push(lump(r, 0.72, rnd() < 0.5 ? '#2f4a22' : '#36542a', rnd, [x, y, z]));
    return mergeGeometries(out);
  };
  // Red alder (~10 m): a slim pale trunk with dark eyes, a small oval crown.
  const alder = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.14), m(0.2), m(7), 6).translate(0, m(3.5), 0), '#a8a69a')];
    for (const y of [1.6, 2.9, 4.1]) out.push(part(new THREE.BoxGeometry(m(0.08), m(0.12), m(0.2)).translate(m(0.15), m(y), 0), '#3a3a34'));
    out.push(lump(1.6, 1.5, '#324e2c', rnd, [0, 7.4, 0]));
    out.push(lump(1.0, 1.2, '#2c4628', rnd, [0.7, 6.2, 0.4]));
    return mergeGeometries(out);
  };
  // A dead snag (~10 m): silver-grey, its top snapped off jagged, a few stub branches, a woodpecker's holes.
  const snag = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.32), m(0.5), m(9), 7).translate(0, m(4.5), 0), '#8a8478'),
      part(new THREE.ConeGeometry(m(0.3), m(1.4), 5).rotateZ(0.2).translate(m(0.12), m(9.6), 0), '#7a7468')];
    for (const [y, a, l] of [[5.5, 0.4, 1.6], [6.8, 2.6, 1.2], [4.2, 4.4, 1.0], [7.8, 1.4, 0.8]]) out.push(rod([0, y, 0], [Math.cos(a) * l, y + 0.5, Math.sin(a) * l], 0.06, '#6e685c', 4));
    for (const y of [3.4, 3.9, 6.1]) out.push(part(new THREE.BoxGeometry(m(0.12), m(0.16), m(0.1)).translate(m(0.36), m(y), 0), '#1a1816'));
    return mergeGeometries(out);
  };
  // Old-growth Douglas fir (~22 m): a massive furrowed trunk bare to well overhead, then a ragged crown.
  const oldFir = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.8), m(1.35), m(12), 10).translate(0, m(6), 0), '#4a3426')];
    for (let k = 0; k < 10; k++) { const a = k * 0.63; out.push(part(new THREE.BoxGeometry(m(0.12), m(10), m(0.16)).rotateY(-a).translate(m(Math.cos(a) * 1.05), m(5), m(Math.sin(a) * 1.05)), '#3a281c')); }   // furrows
    for (let t = 0; t < 5; t++) out.push(lump(3.4 - t * 0.55, 0.55, t % 2 ? '#22402f' : '#274834', rnd, [(rnd() - 0.5) * 0.8, 12 + t * 2.3, (rnd() - 0.5) * 0.8]));
    out.push(part(new THREE.ConeGeometry(m(0.8), m(2.6), 7).translate(0, m(23.6), 0), '#274834'));
    return mergeGeometries(out);
  };
  // Sword fern: a fountain of long dark fronds, rising then arching over (~1.6 m across).
  const fern = () => {
    const out = [];
    const seg = (len, w, tilt, a, [x, y, z], hex) => out.push(part(new THREE.ConeGeometry(m(w), m(len), 3).scale(1, 1, 0.3)
      .translate(0, m(len / 2), 0).rotateZ(-tilt).rotateY(a).translate(m(x), m(y), m(z)), hex));
    for (let k = 0; k < 12; k++) {
      const a = k * 0.53 + rnd() * 0.3, t0 = 0.45 + rnd() * 0.25, l0 = 0.5 + rnd() * 0.15, l1 = 0.45 + rnd() * 0.15;
      const hex = k % 2 ? '#2b5a2e' : '#245028';
      // the lower half rises, the upper half bends over from where it ends
      const ex = Math.sin(t0) * l0, ey = Math.cos(t0) * l0;
      seg(l0 * 1.1, 0.1, t0, a, [0, 0.05, 0], hex);
      seg(l1, 0.08, t0 + 0.9, a, [Math.cos(a) * ex, 0.05 + ey, -Math.sin(a) * ex], hex);
    }
    return mergeGeometries(out);
  };
  const salal = () => mergeGeometries([lump(0.7, 0.55, '#2a4a2c', rnd, [0, 0.35, 0]), lump(0.45, 0.6, '#30522f', rnd, [0.5, 0.3, 0.3], 0), lump(0.4, 0.6, '#264428', rnd, [-0.5, 0.25, -0.2], 0)]);
  // An old-growth stump (~2.2 m across): springboard notches cut by the fallers, a mossy top, a huckleberry on it.
  const stump = () => mergeGeometries([
    part(new THREE.CylinderGeometry(m(0.95), m(1.2), m(1.7), 10).translate(0, m(0.85), 0), '#4a3628'),
    part(new THREE.CylinderGeometry(m(0.9), m(0.9), m(0.06), 10).translate(0, m(1.72), 0), '#8a7558'),
    lump(0.6, 0.3, '#3e5a2e', rnd, [0.25, 1.75, 0.1], 0),
    part(new THREE.BoxGeometry(m(0.3), m(0.14), m(0.3)).translate(m(1.0), m(1.0), 0), '#1c1612'),
    part(new THREE.BoxGeometry(m(0.3), m(0.14), m(0.3)).translate(m(-0.95), m(0.8), m(0.3)), '#1c1612'),
    lump(0.35, 1.0, '#2f5a30', rnd, [-0.2, 2.05, -0.2], 0),
    rod([-0.2, 1.75, -0.2], [-0.2, 2.0, -0.2], 0.03, '#5a3a2a', 4),
  ]);
  const mushrooms = () => {
    const out = [];
    for (let k = 0; k < 6; k++) {
      const x = (rnd() - 0.5) * 0.6, z = (rnd() - 0.5) * 0.6, h = 0.08 + rnd() * 0.12, r = 0.06 + rnd() * 0.06;
      out.push(part(new THREE.CylinderGeometry(m(0.018), m(0.025), m(h), 4).translate(m(x), m(h / 2), m(z)), '#d8d0bc'));
      out.push(part(new THREE.SphereGeometry(m(r), 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(m(x), m(h), m(z)), k % 3 ? '#b08050' : '#a8422e'));
    }
    return mergeGeometries(out);
  };
  // Skunk cabbage: a yellow hood among huge paddle leaves (it grows where the ground stays wet).
  const skunkCabbage = () => {
    const out = [part(new THREE.ConeGeometry(m(0.12), m(0.45), 6).scale(1, 1, 0.7).translate(0, m(0.23), 0), '#d8c23a')];
    for (let k = 0; k < 5; k++) out.push(part(new THREE.SphereGeometry(m(0.5), 6, 4).scale(0.35, 0.08, 1).translate(0, m(0.2), m(0.45)).rotateX(-0.45).rotateY(k * 1.26), '#3a6a2a'));
    return mergeGeometries(out);
  };
  const mossRock = () => mergeGeometries([lump(0.95, 0.7, '#555c54', rnd, [0, 0.45, 0], 1), lump(0.8, 0.3, '#3d5a30', rnd, [0.05, 0.9, 0], 1)]);
  const talus = () => mergeGeometries([lump(1.7, 0.75, '#5a5e5a', rnd, [0, 0.9, 0], 0), lump(1.2, 0.25, '#3d5a30', rnd, [0.2, 1.95, -0.1], 1), lump(0.8, 0.8, '#646862', rnd, [1.6, 0.4, 0.8], 0)]);
  // Windfall: a fallen trunk (~8 m, along x) with its root wad torn up on end, soil still in it.
  const rootWad = () => {
    const out = [part(new THREE.CylinderGeometry(m(0.45), m(0.6), m(8), 8).rotateZ(Math.PI / 2).translate(m(1.3), m(0.55), 0), '#4a3a2a'),
      lump(0.6, 0.3, '#30482a', rnd, [2.2, 1.0, 0], 0),
      part(new THREE.CylinderGeometry(m(1.8), m(1.8), m(0.55), 10).rotateZ(Math.PI / 2).translate(m(-2.85), m(1.6), 0), '#3a2c20')];
    for (let k = 0; k < 9; k++) { const a = k * 0.7; out.push(rod([-3.1, 1.6 + Math.sin(a) * 1.4, Math.cos(a) * 1.4], [-3.5, 1.6 + Math.sin(a) * 2.1, Math.cos(a) * 2.1], 0.06, '#2e241a', 4)); }
    return mergeGeometries(out);
  };
  const deadfall = () => mergeGeometries([
    part(new THREE.CylinderGeometry(m(0.42), m(0.5), m(7.5), 8).rotateZ(Math.PI / 2).translate(0, m(0.45), 0), '#3e3226'),
    ...[-2.4, -0.6, 1.4].map((x, k) => lump(0.55 + k * 0.1, 0.35, k % 2 ? '#30482a' : '#2c4226', rnd, [x, 0.82, 0.05], 0)),   // moss, in patches
    rod([1.8, 0.7, 0], [2.4, 1.6, 0.6], 0.07, '#3e3226', 4), rod([-1.4, 0.7, 0], [-2.0, 1.2, -0.8], 0.06, '#3e3226', 4),
  ]);
  const branches = () => mergeGeometries(Array.from({ length: 7 }, (_, k) => {
    const a = rnd() * 6.28, l = 0.8 + rnd() * 1.2, x = (rnd() - 0.5) * 0.8, z = (rnd() - 0.5) * 0.8;
    return rod([x, 0.06 + k * 0.02, z], [x + Math.cos(a) * l, 0.08 + k * 0.02, z + Math.sin(a) * l], 0.035, k % 2 ? '#4a3a2a' : '#5a4836', 4);
  }));
  // Swallowed by the thicket: a sagging barbed-wire fence (posts along x) and a rusted-out car.
  const fence = () => mergeGeometries([
    ...[-3, -1, 1, 3].map((x, k) => part(new THREE.CylinderGeometry(m(0.08), m(0.09), m(1.3), 5).translate(0, m(0.65), 0).rotateZ(k === 2 ? 0.35 : 0.06 * (k - 1)).translate(m(x), 0, 0), '#5a4a38')),
    ...[0.5, 0.85, 1.15].map((y) => rod([-3, y, 0], [3, y - 0.15, 0], 0.012, '#6a6058', 3)),
  ]);
  const carHulk = () => mergeGeometries([
    box(4.2, 0.75, 1.75, '#6a3a22', 0, 0, 0.25), box(2.2, 0.6, 1.6, '#5a321e', -0.3, 0, 1.0),
    box(2.1, 0.45, 1.62, '#1a1a18', -0.3, 0, 1.05),
    ...[[1.3, 0.85], [-1.4, -0.85]].map(([x, z]) => part(new THREE.CylinderGeometry(m(0.33), m(0.33), m(0.2), 8).rotateX(Math.PI / 2).translate(m(x), m(0.3), m(z)), '#1a1612')),
  ]);
  // --- The Oregon coast (Cape Lament, 2026-12-14) ---------------------------------------------------------------
  // Shore pine (~7 m): a lodgepole bent by the onshore wind, its trunk leaning and twisting, the crown a flat,
  // dark, ragged shelf swept to one side (+x, downwind).
  const shorePine = () => {
    const out = [rod([0, 0, 0], [0.9, 2.6, 0.1], 0.26, '#4a3a2e', 6), rod([0.9, 2.6, 0.1], [2.2, 4.4, -0.2], 0.2, '#4a3a2e', 6),
      rod([2.2, 4.4, -0.2], [3.4, 5.4, 0.1], 0.13, '#4a3a2e', 5), rod([1.4, 3.3, 0], [0.2, 4.6, 0.6], 0.09, '#4a3a2e', 4)];
    for (const [x, y, z, r, sy] of [[2.6, 5.4, 0, 2.2, 0.38], [3.8, 5.6, 0.4, 1.5, 0.4], [0.5, 4.8, 0.6, 1.3, 0.45], [1.8, 4.4, -0.8, 1.4, 0.4]]) {
      out.push(lump(r, sy, rnd() < 0.5 ? '#1c2e20' : '#22361f', rnd, [x, y, z], 1));
    }
    return mergeGeometries(out);
  };
  // Driftwood (designer, 2026-12-14: "the grey colour and the identical orientation of all the logs breaks the
  // illusion"): weathered wood in warm tans, bleached on top and dark where it's wet, the colour mottled along each
  // log. Four shapes (straight with a root wad, bent with snapped branches, a short split chunk, a thin limb), and
  // the cells turn them every which way (VARIANTS.beach). Each lies along local x, metres.
  const DRIFT = [['#a88c68', '#8a6e50'], ['#94714c', '#76583c'], ['#6e5238', '#57402c'], ['#b09a76', '#8e7656']];
  // Weathering: each vertex a little lighter or darker, darker still low down (wet from the sand and the tide).
  const weather = (geo) => {
    const col = geo.attributes.color, pos = geo.attributes.position;
    for (let v = 0; v < col.count; v++) {
      const f = (0.82 + rnd() * 0.3) * (pos.getY(v) < m(0.25) ? 0.78 : 1);
      col.setXYZ(v, col.getX(v) * f, col.getY(v) * f, col.getZ(v) * f);
    }
    return geo;
  };
  // A tapered piece of wood from a to b (radius r0 at a, r1 at b), metres.
  const wood = (a, b, r0, r1, hex, seg = 7) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const g = new THREE.CylinderGeometry(m(r1), m(r0), m(A.distanceTo(B)), seg)
      .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    const mid = A.add(B).multiplyScalar(0.5);
    return part(g.translate(m(mid.x), m(mid.y), m(mid.z)), hex);
  };
  const driftLogs = [
    // A long, nearly straight trunk with its root wad.
    ([c, d]) => [wood([-3.2, 0.4, 0], [0.4, 0.36, 0.1], 0.44, 0.38, c), wood([0.4, 0.36, 0.1], [3.4, 0.3, -0.15], 0.38, 0.27, c),
      lump(0.85, 0.85, d, rnd, [-3.3, 0.65, 0], 0),
      wood([-3.4, 0.7, 0.1], [-4.1, 1.5, 0.7], 0.12, 0.05, d, 4), wood([-3.4, 0.5, -0.1], [-4.2, 0.25, -0.7], 0.1, 0.04, d, 4),
      wood([-3.5, 1.0, -0.2], [-3.9, 1.7, -0.6], 0.09, 0.03, d, 4)],
    // Bent in the middle, two branches snapped short.
    ([c, d]) => [wood([-2.6, 0.3, -0.5], [0.1, 0.34, 0.15], 0.34, 0.3, c), wood([0.1, 0.34, 0.15], [2.4, 0.26, -0.45], 0.3, 0.2, c),
      wood([-0.9, 0.45, -0.05], [-0.7, 0.75, 0.75], 0.1, 0.06, d, 4), wood([1.2, 0.4, -0.1], [1.8, 0.85, 0.3], 0.08, 0.04, d, 4)],
    // A short, thick chunk, split at one end.
    ([c, d]) => [wood([-1.5, 0.45, 0], [1.2, 0.45, 0.05], 0.5, 0.46, c, 8),
      wood([1.1, 0.55, 0.15], [1.8, 0.6, 0.3], 0.2, 0.12, d, 5), wood([1.1, 0.35, -0.15], [1.7, 0.3, -0.35], 0.18, 0.1, d, 5)],
    // A thin limb with a fork.
    ([c, d]) => [wood([-2.4, 0.18, 0], [2.0, 0.16, 0.2], 0.17, 0.1, c, 6), wood([0.6, 0.18, 0.1], [2.1, 0.22, -0.7], 0.09, 0.05, d, 5)],
  ];
  const driftLog = (k) => weather(mergeGeometries(driftLogs[k](DRIFT[k])));
  // A driftwood log jam: storm-thrown logs piled across each other, higher than your head, each its own shade.
  const driftJam = () => {
    const out = [];
    for (let k = 0; k < 8; k++) {
      const a = rnd() * Math.PI, y = 0.35 + Math.floor(k / 3) * 0.55 + rnd() * 0.15, l = 4 + rnd() * 3.5, r = 0.25 + rnd() * 0.2;
      const [c] = DRIFT[Math.floor(rnd() * DRIFT.length)];
      const tilt = (rnd() - 0.5) * 0.25;
      out.push(part(new THREE.CylinderGeometry(m(r * 0.75), m(r), m(l), 7).rotateZ(Math.PI / 2 + tilt).rotateY(a)
        .translate(m((rnd() - 0.5) * 1.6), m(y), m((rnd() - 0.5) * 1.6)), c));
    }
    out.push(lump(0.9, 0.8, DRIFT[2][1], rnd, [1.8, 0.7, 1.4], 0), lump(0.7, 0.7, DRIFT[0][1], rnd, [-1.9, 0.6, -1.1], 0));
    return weather(mergeGeometries(out));
  };
  // Bull kelp washed up: a dark brown tangle of stipes with their bulbs.
  const kelp = () => {
    const out = [];
    for (let k = 0; k < 4; k++) {
      const a = rnd() * 6.28, l = 1.6 + rnd();
      out.push(arc([0, 0.05, 0], [Math.cos(a + 0.5) * l * 0.5, 0.12, Math.sin(a + 0.5) * l * 0.5], [Math.cos(a) * l, 0.05, Math.sin(a) * l], 0.04, '#4a3a1a', 5));
      out.push(part(new THREE.SphereGeometry(m(0.12), 6, 4).translate(m(Math.cos(a) * l), m(0.1), m(Math.sin(a) * l)), '#5a4620'));
    }
    out.push(lump(0.5, 0.25, '#3e3418', rnd, [0, 0.08, 0], 0));
    return mergeGeometries(out);
  };
  // European beach grass: a tuft of pale, stiff blades (~1 m).
  const beachGrass = () => {
    const out = [];
    for (let k = 0; k < 11; k++) {
      const a = rnd() * 6.28, tilt = 0.2 + rnd() * 0.35, h = 0.8 + rnd() * 0.5;
      out.push(part(new THREE.ConeGeometry(m(0.05), m(h), 3).translate(0, m(h / 2), 0).rotateZ(-tilt).rotateY(a)
        .translate(m((rnd() - 0.5) * 0.4), 0, m((rnd() - 0.5) * 0.4)), k % 3 ? '#8a8a5a' : '#a8a070'));
    }
    return mergeGeometries(out);
  };
  // A dune: a long sandy hump (~2.5 m high) furred with beach grass.
  const dune = () => {
    const out = [lump(3.4, 0.42, '#6a6450', rnd, [0, 0.2, 0], 1), lump(2.4, 0.42, '#726a54', rnd, [1.8, 0.1, 1.2], 1)];
    for (let k = 0; k < 9; k++) {
      const a = rnd() * 6.28, d = rnd() * 2.2, x = Math.cos(a) * d, z = Math.sin(a) * d;
      for (let b = 0; b < 4; b++) out.push(part(new THREE.ConeGeometry(m(0.05), m(0.9), 3).translate(0, m(0.45), 0).rotateZ(-0.3).rotateY(rnd() * 6.28)
        .translate(m(x), m(1.3 - d * 0.4), m(z)), b % 2 ? '#7a7a4e' : '#8a865a'));
    }
    return mergeGeometries(out);
  };
  // Columnar basalt: a cluster of black hexagonal columns at different heights, broken tops.
  const basaltCols = () => {
    const out = [];
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4, d = k ? 0.6 + (k % 3) * 0.55 : 0, h = 1.2 + rnd() * 2.6 - d * 0.5;
      out.push(part(new THREE.CylinderGeometry(m(0.45), m(0.48), m(h), 6).translate(m(Math.cos(a) * d), m(h / 2), m(Math.sin(a) * d)), k % 2 ? '#2e3030' : '#3a3c3a'));
    }
    out.push(lump(1.1, 0.6, '#323434', rnd, [1.6, 0.4, -1.2], 0), lump(0.4, 0.3, '#3a4a32', rnd, [0, 3.2, 0], 0));
    return mergeGeometries(out);
  };
  // A tide-pool shelf: a flat black rock with pools of dark water, green anemones and a purple sea star.
  const tidePool = () => mergeGeometries([
    lump(1.4, 0.18, '#2e3030', rnd, [0, 0.12, 0], 1),
    part(new THREE.CylinderGeometry(m(0.5), m(0.5), m(0.04), 8).translate(m(0.3), m(0.27), m(-0.2)), '#18262c'),
    part(new THREE.CylinderGeometry(m(0.35), m(0.35), m(0.04), 8).translate(m(-0.5), m(0.25), m(0.4)), '#18262c'),
    ...[[0.1, -0.5], [-0.2, 0.2], [0.7, 0.3]].map(([x, z]) => part(new THREE.SphereGeometry(m(0.1), 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(m(x), m(0.27), m(z)), '#4a8a6a')),
    ...[0, 1, 2, 3, 4].map((k) => part(new THREE.BoxGeometry(m(0.28), m(0.05), m(0.07)).translate(m(0.14), 0, 0).rotateY(k * 1.2566).translate(m(-0.6), m(0.28), m(-0.3)), '#7a3a6a')),
  ]);
  // --- Ground (designer, 2026-12-14): muddy grass, and why you wouldn't walk across a blocked patch of it in town ----
  // Nothing dumped there: deep standing water, churned-up mud, a patch gone to weeds, a hedge. Metres, base at y = 0.
  // A flat, ragged blob of radius r (n corners), lying at height y.
  const blob = (r, y, hex, { n = 22, rough = 0.14, sx = 1, x = 0, z = 0 } = {}) => {
    const sh = new THREE.Shape();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, rr = m(r) * (1 - rough / 2 + rnd() * rough);
      const px = Math.cos(a) * rr * sx, pz = Math.sin(a) * rr;
      if (k) sh.lineTo(px, pz); else sh.moveTo(px, pz);
    }
    return part(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2).translate(m(x), m(y), m(z)), hex);
  };
  const MUD = ['#584832', '#4e402c', '#62503a'], TUFT = ['#4e5a30', '#5a6236', '#6a6640'];
  // A tuft of rough grass (~0.5 m).
  const tuft = (x, z, h = 0.5, out = []) => {
    for (let k = 0; k < 6; k++) {
      const a = rnd() * 6.28, tilt = 0.15 + rnd() * 0.4, hh = h * (0.6 + rnd() * 0.6);
      out.push(part(new THREE.ConeGeometry(m(0.04), m(hh), 3).translate(0, m(hh / 2), 0).rotateZ(-tilt).rotateY(a)
        .translate(m(x + (rnd() - 0.5) * 0.25), 0, m(z + (rnd() - 0.5) * 0.25)), TUFT[k % 3]));
    }
    return out;
  };
  // Soft reeds round the wet edge (~1 m): taller, straighter blades.
  const reeds = (x, z, _h, out = []) => {
    for (let k = 0; k < 9; k++) {
      const a = rnd() * 6.28, h = 0.8 + rnd() * 0.5;
      out.push(part(new THREE.ConeGeometry(m(0.03), m(h), 3).translate(0, m(h / 2), 0).rotateZ(-0.1 - rnd() * 0.2).rotateY(a)
        .translate(m(x + (rnd() - 0.5) * 0.4), 0, m(z + (rnd() - 0.5) * 0.4)), k % 2 ? '#5a6a38' : '#6e6a42'));
    }
    return out;
  };
  // Water: dark, deepest in the middle (drawn with the glossy puddle material, which catches the moon).
  const pool = (r, opts = {}) => [blob(r, 0.05, '#3a4a50', opts), blob(r * 0.62, 0.055, '#30404a', { ...opts, rough: 0.2 })];
  // Its muddy bank: a wider blob of mud a touch lower, low slumped heaps along the edge, grass and reeds.
  const bank = (r, opts = {}, wet = 3) => {
    const out = [blob(r * 1.18, 0.03, MUD[0], { ...opts, rough: 0.3 })];
    for (let k = 0; k < 6; k++) {
      const a = rnd() * 6.28, rr = r * (opts.sx ?? 1) * 1.05;
      out.push(lump(0.45 + rnd() * 0.3, 0.14, MUD[1 + (k % 2)], rnd, [(opts.x ?? 0) + Math.cos(a) * rr, 0.02, (opts.z ?? 0) + Math.sin(a) * r * 1.05], 0));
    }
    for (let k = 0; k < wet; k++) {
      const a = rnd() * 6.28, x = (opts.x ?? 0) + Math.cos(a) * r * (opts.sx ?? 1) * 1.15, z = (opts.z ?? 0) + Math.sin(a) * r * 1.15;
      (k ? tuft : reeds)(x, z, 0.55, out);
    }
    return out;
  };
  // A deep puddle across most of the space (~5 m), and a pair of puddles run together.
  const P1 = { x: 0, z: 0 }, P2a = { x: -1.0, z: 0.7, sx: 1.2 }, P2b = { x: 1.2, z: -0.9 };
  const puddleWater = () => mergeGeometries(pool(2.3, P1));
  const puddleBank = () => mergeGeometries(bank(2.3, P1, 4));
  const puddlesWater = () => mergeGeometries([...pool(1.5, P2a), ...pool(1.3, P2b)]);
  const puddlesBank = () => mergeGeometries([...bank(1.5, P2a, 3), ...bank(1.3, P2b, 2)]);
  // Churned mud: deep ruts full of water where something heavy got stuck, the ridges between them heaped up.
  const RUTS = [-1.0, 1.0];
  const rutsWater = () => mergeGeometries(RUTS.flatMap((z) => [blob(0.55, 0.05, '#3a4a50', { z, sx: 4.6, rough: 0.12, n: 24 }),
    blob(0.3, 0.055, '#30404a', { z, x: (rnd() - 0.5) * 2, sx: 3, rough: 0.15 })]));
  const rutsMud = () => {
    const out = [blob(3.1, 0.03, MUD[0], { rough: 0.2, sx: 1.05 })];
    // Heaped ridges between and beside the ruts, and a few clods thrown up.
    for (const z of [-2.1, 0, 2.1]) for (const x of [-2.1, -0.7, 0.7, 2.1]) out.push(lump(0.42 + rnd() * 0.18, 0.3, MUD[1 + Math.floor(rnd() * 2)], rnd, [x + (rnd() - 0.5) * 0.4, 0.02, z + (rnd() - 0.5) * 0.2], 0));
    for (const [x, z] of [[-2.6, -2.5], [2.5, 2.5], [2.4, -2.6]]) tuft(x, z, 0.5, out);
    return mergeGeometries(out);
  };
  // Gone to weeds: knee-to-chest-high grass and a few scrubby bushes, too thick to push through.
  const weeds = () => {
    const out = [blob(2.9, 0.025, '#4a4a2c', { rough: 0.2 })];
    // Scrubby bushes, each a cluster of small leafy clumps (not one ball), and rank grass shoulder-high between them.
    for (const [x, z, r] of [[-1.4, -0.9, 0.7], [1.2, 1.1, 0.6], [0.9, -1.6, 0.5]]) {
      for (let k = 0; k < 4; k++) {
        const a = rnd() * 6.28, d = r * 0.6;
        out.push(lump(r * (0.55 + rnd() * 0.25), 1.1, ['#2c4028', '#34482a', '#3a4e2c'][k % 3], rnd, [x + Math.cos(a) * d, r * (0.5 + rnd() * 0.5), z + Math.sin(a) * d], 0));
      }
    }
    for (let k = 0; k < 26; k++) tuft((rnd() - 0.5) * 5.2, (rnd() - 0.5) * 5.2, 0.9 + rnd() * 0.6, out);
    return mergeGeometries(out);
  };
  // A clipped hedge across the space (~6 m long, 1.4 m high), a little ragged on top.
  const hedge = () => {
    const out = [part(new THREE.BoxGeometry(m(6.2), m(1.1), m(1.1)).translate(0, m(0.55), 0), '#22382a')];
    for (let k = 0; k < 9; k++) out.push(lump(0.55 + rnd() * 0.15, 0.6, k % 2 ? '#284230' : '#2e4a32', rnd, [-2.8 + k * 0.7, 1.15, (rnd() - 0.5) * 0.2], 0));
    for (const x of [-2.4, -0.6, 1.4]) { tuft(x, 1.0, 0.5, out); tuft(x + 0.7, -1.0, 0.5, out); }
    return mergeGeometries(out);
  };
  // Walkable ground: a few tufts of grass and a smear of mud, kept to the corners.
  const grassTufts = () => mergeGeometries([...tuft(0, 0, 0.45), ...tuft(0.5, 0.3, 0.35)]);
  const mudPatch = () => mergeGeometries([blob(0.9, 0.03, MUD[0], { rough: 0.35, sx: 1.4 }), blob(0.35, 0.035, '#40525a', { rough: 0.3, x: 0.2 })]);
  return {
    puddleWater: puddleWater(), puddleBank: puddleBank(), puddlesWater: puddlesWater(), puddlesBank: puddlesBank(),
    rutsWater: rutsWater(), rutsMud: rutsMud(), weeds: weeds(), hedge: hedge(), grassTufts: grassTufts(), mudPatch: mudPatch(),
    shorePine: shorePine(), driftLog: driftLog(0), driftLog2: driftLog(1), driftLog3: driftLog(2), driftLog4: driftLog(3),
    driftJam: driftJam(), driftJam2: driftJam(), kelp: kelp().scale(1.4, 1.4, 1.4),
    beachGrass: beachGrass().scale(1.5, 1.4, 1.5), dune: dune(), basaltCols: basaltCols(), tidePool: tidePool(),
    blackberry: thicket(1.7, 1.7, 9), blackberryLow: thicket(1.2, 0.9, 6), blackberryCane: creeper(),
    cedar: cedar(), maple: (rnd = seeded(31635857), maple()) /* reseeded: these keep the shapes they've always had */, alder: alder(), snag: snag(), oldFir: oldFir(),
    // (Ground plants drawn a little larger than life, so they read from the camera at board scale.)
    swordFern: fern().scale(1.7, 1.5, 1.7), salal: salal().scale(1.5, 1.4, 1.5), stump: stump().scale(1.15, 1.15, 1.15),
    mushrooms: mushrooms().scale(2.2, 2.2, 2.2), skunkCabbage: skunkCabbage().scale(1.7, 1.7, 1.7),
    mossRock: mossRock(), talus: talus(), rootWad: rootWad(), deadfall: deadfall(), branches: branches(),
    wireFence: fence(), carHulk: carHulk(),
  };
}

// All prop shapes, modelled along the x axis (rotate 90 degrees to run along z).
export function buildKinds() {
  const stone = '#8b908c';
  const iron = '#3c3e42';
  return {
    ...natureKinds(),
    headstone: merge(box(0.6, 0.9, 0.2, stone)),
    // Round-topped headstone ~0.6 m wide, 0.9 m tall.
    roundstone: merge(
      box(0.6, 0.6, 0.2, '#9a9d98'),
      part(new THREE.CylinderGeometry(m(0.3), m(0.3), m(0.2), 12, 1, false, 0, Math.PI)
        .rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, m(0.6), 0), '#9a9d98'),
    ),
    // Stone cross ~1.2 m tall on a low plinth.
    cross: merge(
      box(0.45, 0.15, 0.3, '#7d817c'),
      box(0.14, 1.1, 0.12, '#858984', 0, 0, 0.15),
      box(0.6, 0.14, 0.12, '#858984', 0, 0, 0.8),
    ),
    // Large: obelisk ~3 m tall on a stepped base.
    obelisk: merge(
      box(1.1, 0.3, 1.1, '#6c706b'),
      box(0.8, 0.4, 0.8, '#767a75', 0, 0, 0.3),
      part(new THREE.CylinderGeometry(m(0.2), m(0.32), m(2.2), 4).rotateY(Math.PI / 4).translate(0, m(0.7) + m(1.1), 0), '#8d918c'),
      part(new THREE.ConeGeometry(m(0.24), m(0.35), 4).rotateY(Math.PI / 4).translate(0, m(2.9) + m(0.17), 0), '#8d918c'),
    ),
    // Large: wide family monument ~1.4 m wide, ~2 m tall.
    monument: merge(
      box(1.6, 0.3, 0.7, '#6c706b'),
      box(1.4, 1.3, 0.35, '#868a85', 0, 0, 0.3),
      part(new THREE.CylinderGeometry(m(0.7), m(0.7), m(0.35), 16, 1, false, 0, Math.PI)
        .rotateX(Math.PI / 2).rotateZ(Math.PI / 2).translate(0, m(1.6), 0), '#868a85'),
    ),
    boulder: merge(part(new THREE.IcosahedronGeometry(m(0.8), 0).scale(1, 0.7, 1).translate(0, m(0.35), 0), '#5d615e')),
    shrub: merge(part(new THREE.IcosahedronGeometry(m(0.9), 1).scale(1, 0.8, 1).translate(0, m(0.6), 0), '#284034')),
    // Sawhorse barricade, ~2.4 m wide, orange/white rails.
    barricade: merge(
      box(0.1, 1.0, 0.5, '#4a4a48', -1.0), box(0.1, 1.0, 0.5, '#4a4a48', 1.0),
      box(2.4, 0.22, 0.06, '#d8742a', 0, 0, 0.75), box(2.4, 0.22, 0.06, '#e0dcd0', 0, 0, 0.4),
    ),
    cone: merge(
      box(0.4, 0.04, 0.4, '#c8602a'),
      part(new THREE.ConeGeometry(m(0.16), m(0.7), 10).translate(0, m(0.39), 0), '#e07030'),
    ),
    // Dumpster ~1.9 x 1.1 m, 1.3 m tall.
    dumpster: merge(box(1.9, 1.2, 1.1, '#2f4a3a'), box(2.0, 0.1, 1.2, '#3c5a48', 0, 0, 1.2)),
    // Fallen log ~3.6 m long, 0.7 m thick, with a broken stub branch.
    log: merge(
      part(new THREE.CylinderGeometry(m(0.35), m(0.4), m(3.6), 8).rotateZ(Math.PI / 2).translate(0, m(0.35), 0), '#3e2c1f'),
      part(new THREE.CylinderGeometry(m(0.08), m(0.1), m(0.8), 5).rotateZ(-0.6).translate(m(0.6), m(0.7), 0), '#3e2c1f'),
    ),
    // Wrought-iron gate ~3.6 m wide, 1.8 m tall: two stone posts, bars, rails.
    gate: merge(
      box(0.35, 2.0, 0.35, stone, -1.8), box(0.35, 2.0, 0.35, stone, 1.8),
      box(3.4, 0.06, 0.06, iron, 0, 0, 1.6), box(3.4, 0.06, 0.06, iron, 0, 0, 0.3),
      ...Array.from({ length: 11 }, (_, i) => box(0.04, 1.75, 0.04, iron, -1.5 + i * 0.3)),
    ),
    crate: merge(box(1.0, 1.0, 1.0, '#8a6a40'), box(1.02, 0.08, 1.02, '#6e5232', 0, 0, 0.5)),
    // Wardrobe 1.4 m wide, 2 m tall.
    cabinet: merge(box(1.4, 2.0, 0.6, '#5a3a24'), box(0.02, 1.7, 0.02, '#2a1a10', 0, 0.31, 0.15)),
    // 90s sofa, 2.2 m long, dusty teal.
    sofa: merge(
      box(2.2, 0.45, 0.9, '#4f6b6b'), box(2.2, 0.55, 0.22, '#4f6b6b', 0, -0.34, 0.45),
      box(0.2, 0.3, 0.9, '#45605f', -1.0, 0, 0.45), box(0.2, 0.3, 0.9, '#45605f', 1.0, 0, 0.45),
    ),
    armchair: merge(
      box(0.9, 0.45, 0.9, '#6b4f5c'), box(0.9, 0.5, 0.2, '#6b4f5c', 0, -0.35, 0.45),
    ),
    table: merge(box(1.1, 0.06, 0.6, '#6e4a2e', 0, 0, 0.4), box(0.9, 0.4, 0.4, '#4e321e')),
    // Church pew facing +z (seat at the front, back behind), dark old oak with
    // carved end panels and a hymnal shelf on the back. 1.4 m long: a church
    // cell holds four, a pair each side of a central aisle, in its corners, so
    // the pawn spots and the lanes between them stay clear.
    pew: (() => {
      const oak = '#5a3820', end = '#43291a', L = 1.4, h = L / 2;
      return merge(
        box(L, 0.07, 0.5, oak, 0, 0.02, 0.42),               // seat
        box(L, 0.6, 0.07, oak, 0, -0.24, 0.48),              // back
        box(L, 0.05, 0.12, end, 0, -0.24, 1.08),             // top rail
        box(L - 0.2, 0.05, 0.12, oak, 0, -0.33, 0.74),       // hymnal shelf (behind)
        box(L - 0.2, 0.08, 0.16, end, 0, 0.42, 0.12),        // kneeler
        box(0.09, 1.0, 0.62, end, -h, -0.02, 0),             // end panels
        box(0.09, 1.0, 0.62, end, h, -0.02, 0),
        box(0.3, 0.2, 0.05, '#2a2a30', -0.3, -0.31, 0.79),   // a hymnal
      );
    })(),
    // The pulpit end of the church, facing +z (towards the pews): a raised
    // oak dais with a red runner and front step, a carved octagonal pulpit
    // with a sloped reading desk and open Bible, an altar in white cloth
    // with candlesticks behind it, and a tall wooden cross at the back.
    pulpit: (() => {
      const oak = '#5a3820', dark = '#3f2616', cloth = '#ddd3bc', brass = '#a08440';
      const desk = part(new THREE.BoxGeometry(m(0.78), m(0.04), m(0.5)).rotateX(0.32)
        .translate(0, m(0.35 + 1.22), m(0.62)), dark);
      const bible = part(new THREE.BoxGeometry(m(0.5), m(0.06), m(0.36)).rotateX(0.32)
        .translate(0, m(0.35 + 1.27), m(0.62)), '#f0e8d4');
      return merge(
        box(6.2, 0.35, 5.0, '#4a3020', 0, -0.4),             // dais
        box(3.0, 0.17, 0.6, '#4a3020', 0, 2.4),              // front step
        box(1.6, 0.02, 4.9, '#6a1820', 0, -0.35, 0.35),      // red runner
        part(new THREE.CylinderGeometry(m(0.66), m(0.58), m(1.15), 8)
          .translate(0, m(0.35 + 0.575), m(0.45)), oak),     // pulpit body
        part(new THREE.CylinderGeometry(m(0.74), m(0.74), m(0.07), 8)
          .translate(0, m(0.35 + 1.18), m(0.45)), dark),     // top rim
        part(new THREE.CylinderGeometry(m(0.5), m(0.66), m(0.1), 8)
          .translate(0, m(0.35 + 0.05), m(0.45)), dark),     // base moulding
        desk, bible,
        box(2.0, 0.95, 0.8, cloth, 0, -1.7, 0.35),           // altar
        box(2.1, 0.05, 0.9, '#efe8d6', 0, -1.7, 1.3),        // altar top
        box(0.05, 0.4, 0.05, brass, -0.7, -1.7, 1.35),       // candlesticks
        box(0.05, 0.4, 0.05, brass, 0.7, -1.7, 1.35),
        box(0.06, 0.16, 0.06, '#f4ecd2', -0.7, -1.7, 1.75),  // candles
        box(0.06, 0.16, 0.06, '#f4ecd2', 0.7, -1.7, 1.75),
        box(0.16, 2.8, 0.12, '#6e4a26', 0, -2.65, 0.35),     // cross
        box(1.3, 0.16, 0.12, '#6e4a26', 0, -2.65, 2.3),
      );
    })(),
    // --- Hospital (modelled at real size; see VARIANTS.hospital) ---
    // Adjustable ward bed ~2.1 x 0.95 m along x, head at -x: wheeled steel
    // frame, pale blue mattress raised at the head, pillow, blanket, rails.
    hospitalBed: (() => {
      const steel = '#b4b8b8', board = '#d6d4c8';
      const tilt = (w, h, d, hex, x, y) => part(new THREE.BoxGeometry(m(w), m(h), m(d))
        .rotateZ(-0.45).translate(m(x), m(y), 0), hex);
      return merge(
        ...[[-0.9, -0.38], [-0.9, 0.38], [0.9, -0.38], [0.9, 0.38]].flatMap(([x, z]) => [
          box(0.1, 0.1, 0.05, '#222', x, z),                 // castor
          box(0.05, 0.22, 0.05, steel, x, z, 0.08),          // leg
        ]),
        box(2.0, 0.1, 0.86, steel, 0, 0, 0.3),               // frame
        box(1.3, 0.16, 0.84, '#a6c2c8', 0.32, 0, 0.4),       // mattress (flat part)
        tilt(0.75, 0.16, 0.84, '#a6c2c8', -0.62, 0.66),      // mattress (raised head)
        tilt(0.32, 0.12, 0.6, '#ecebe4', -0.72, 0.84),       // pillow
        box(1.1, 0.05, 0.88, '#7d9cab', 0.38, 0, 0.53),      // blanket
        box(0.05, 1.0, 0.94, board, -1.04, 0, 0.22),         // headboard
        box(0.05, 0.7, 0.94, board, 1.04, 0, 0.22),          // footboard
        box(0.04, 0.12, 0.3, '#7a8a90', 1.08, 0, 0.62),      // chart clipboard
        box(0.9, 0.04, 0.03, steel, 0.15, 0.47, 0.72),       // side rails
        box(0.9, 0.04, 0.03, steel, 0.15, -0.47, 0.72),
        box(0.04, 0.3, 0.03, steel, -0.27, 0.47, 0.44),
        box(0.04, 0.3, 0.03, steel, 0.57, 0.47, 0.44),
        box(0.04, 0.3, 0.03, steel, -0.27, -0.47, 0.44),
        box(0.04, 0.3, 0.03, steel, 0.57, -0.47, 0.44),
      );
    })(),
    // Wheeled stretcher ~2 x 0.6 m along x, a folded sheet on top.
    gurney: (() => {
      const steel = '#a8acac';
      return merge(
        ...[[-0.85, -0.24], [-0.85, 0.24], [0.85, -0.24], [0.85, 0.24]].flatMap(([x, z]) => [
          box(0.09, 0.09, 0.04, '#222', x, z),
          box(0.04, 0.72, 0.04, steel, x, z, 0.08),
        ]),
        box(1.9, 0.06, 0.6, steel, 0, 0, 0.8),
        box(1.85, 0.08, 0.56, '#2c4a52', 0, 0, 0.86),        // vinyl pad
        box(0.5, 0.06, 0.5, '#e4e2da', 0.55, 0, 0.94),       // folded sheet
        box(1.6, 0.03, 0.03, steel, 0, 0.32, 0.98),          // rails
        box(1.6, 0.03, 0.03, steel, 0, -0.32, 0.98),
      );
    })(),
    // IV drip stand ~1.95 m tall: five-legged base, pole, hook bar, a bag.
    ivStand: merge(
      ...[0, 1, 2, 3, 4].map((k) => part(new THREE.BoxGeometry(m(0.3), m(0.03), m(0.04))
        .translate(m(0.15), m(0.06), 0).rotateY(k * Math.PI * 2 / 5), '#9a9e9e')),
      part(new THREE.CylinderGeometry(m(0.015), m(0.015), m(1.85), 6).translate(0, m(0.08 + 0.925), 0), '#c4c8c8'),
      box(0.36, 0.02, 0.02, '#c4c8c8', 0, 0, 1.88),
      box(0.12, 0.2, 0.05, '#d4e4dc', 0.15, 0, 1.62),      // bag
      box(0.01, 0.6, 0.01, '#d4e4dc', 0.15, 0, 1.02),       // line
    ),
    // Folding privacy screen ~2.4 m wide, 1.8 m tall along x: three pale
    // green fabric panels on a steel tube frame with castors.
    screen: (() => {
      const tube = '#c0c4c4', fabric = '#86a89a';
      const out = [];
      for (let k = 0; k < 3; k++) {
        const x = -0.8 + k * 0.8, tw = (k - 1) * 0.12; // panels zig-zag a little
        out.push(part(new THREE.BoxGeometry(m(0.72), m(1.4), m(0.02)).rotateY(tw)
          .translate(m(x), m(0.3 + 0.7), 0), fabric));
      }
      for (const x of [-1.2, -0.4, 0.4, 1.2]) {
        out.push(box(0.035, 1.75, 0.035, tube, x, 0, 0.06), box(0.08, 0.06, 0.08, '#222', x, 0));
      }
      out.push(box(2.44, 0.03, 0.03, tube, 0, 0, 1.78), box(2.44, 0.03, 0.03, tube, 0, 0, 0.26));
      return merge(...out);
    })(),
    // Vital-signs monitor on a wheeled cart, green trace on the screen.
    monitorCart: merge(
      box(0.5, 0.06, 0.42, '#5a5e5e', 0, 0, 0.06),
      box(0.04, 0.72, 0.04, '#a8acac', 0, 0, 0.12),
      box(0.48, 0.05, 0.4, '#c8cac4', 0, 0, 0.84),
      box(0.44, 0.34, 0.3, '#d2d0c6', 0, 0, 0.89),           // monitor case
      box(0.34, 0.24, 0.01, '#123a26', 0, 0.152, 0.94),      // screen
      box(0.28, 0.03, 0.012, '#3fd88a', 0, 0.155, 1.04),     // trace
      box(0.08, 0.06, 0.012, '#d8483c', 0.1, 0.155, 0.97),   // alarm readout
    ),
    // Folding wheelchair, facing +z.
    wheelchair: (() => {
      const frame = '#8c9090', vinyl = '#2a2c30';
      const wheel = (x) => part(new THREE.CylinderGeometry(m(0.3), m(0.3), m(0.03), 14)
        .rotateZ(Math.PI / 2).translate(m(x), m(0.3), -m(0.08)), '#1e1f22');
      return merge(
        wheel(-0.29), wheel(0.29),
        box(0.06, 0.08, 0.06, '#1e1f22', -0.2, 0.26), box(0.06, 0.08, 0.06, '#1e1f22', 0.2, 0.26),
        box(0.03, 0.4, 0.03, frame, -0.2, 0.24, 0.08), box(0.03, 0.4, 0.03, frame, 0.2, 0.24, 0.08),
        box(0.46, 0.05, 0.44, vinyl, 0, 0.02, 0.48),           // seat
        box(0.46, 0.42, 0.03, vinyl, 0, -0.2, 0.56),           // back
        box(0.03, 0.5, 0.03, frame, -0.24, -0.22, 0.5), box(0.03, 0.5, 0.03, frame, 0.24, -0.22, 0.5),
        box(0.36, 0.03, 0.12, frame, 0, 0.38, 0.12),           // footrest
      );
    })(),
    // Used early-80s full-size van, ~4.8 m long, 2 m wide, 2.1 m tall, along
    // x with the front at +x: two-tone cream and brown with an orange stripe,
    // rust spots, chrome bumpers, a spare on the back door.
    van: (() => {
      const cream = '#e6d6a6', brown = '#8a5530', glass = '#1a252d', tyre = '#141414', rust = '#7a3e1c';
      const wheel = (x, z) => part(new THREE.CylinderGeometry(m(0.36), m(0.36), m(0.24), 12)
        .rotateX(Math.PI / 2).translate(m(x), m(0.36), m(z)), tyre);
      return merge(
        wheel(1.55, 0.92), wheel(1.55, -0.92), wheel(-1.6, 0.92), wheel(-1.6, -0.92),
        box(4.8, 0.85, 1.98, cream, 0, 0, 0.32),            // lower body
        box(4.82, 0.16, 2.0, '#cf7a2e', 0, 0, 1.12),         // orange stripe
        box(4.7, 0.78, 1.96, brown, -0.05, 0, 1.28),         // upper body
        box(4.5, 0.1, 1.86, cream, -0.1, 0, 2.06),           // roof
        box(1.2, 0.12, 1.4, '#3a3d40', -0.6, 0, 2.16),       // roof rack
        box(0.06, 0.62, 1.7, glass, 2.4, 0, 1.3),            // windshield
        box(0.9, 0.5, 0.03, glass, 1.7, 0.99, 1.38),         // cab windows
        box(0.9, 0.5, 0.03, glass, 1.7, -0.99, 1.38),
        box(2.6, 0.42, 0.03, glass, -0.6, 0.99, 1.42),       // side windows
        box(2.6, 0.42, 0.03, glass, -0.6, -0.99, 1.42),
        box(0.06, 0.45, 1.2, glass, -2.41, 0, 1.4),          // rear windows
        box(0.14, 0.24, 2.04, '#9a9c9e', 2.44, 0, 0.36),     // bumpers
        box(0.14, 0.24, 2.04, '#9a9c9e', -2.44, 0, 0.36),
        box(0.05, 0.3, 0.9, '#2a2c2e', 2.43, 0, 0.72),       // grille
        box(0.7, 0.3, 0.02, rust, -1.3, 1.0, 0.42),          // rust
        box(0.45, 0.25, 0.02, rust, 0.9, -1.0, 0.5),
        box(0.3, 0.2, 0.02, rust, 2.0, 1.0, 1.0),
        part(new THREE.CylinderGeometry(m(0.34), m(0.34), m(0.22), 12)   // spare tyre
          .rotateZ(Math.PI / 2).translate(-m(2.55), m(1.1), 0), tyre),
      );
    })(),
    // Glowing bits (separate unlit materials): headlights + tail lights,
    // blinking hazards, headlight beams on the road, painted start box.
    vanLights: merge(
      // 80s-90s sealed-beam / early halogen lamps: warm yellowish white (~3200 K).
      box(0.04, 0.2, 0.32, '#ffe1ae', 2.47, 0.68, 0.62), box(0.04, 0.2, 0.32, '#ffe1ae', 2.47, -0.68, 0.62),
      box(0.04, 0.28, 0.16, '#ff3020', -2.47, 0.86, 0.8), box(0.04, 0.28, 0.16, '#ff3020', -2.47, -0.86, 0.8),
    ),
    vanHazard: merge(
      box(0.1, 0.12, 0.18, '#ffffff', 2.42, 0.9, 0.95), box(0.1, 0.12, 0.18, '#ffffff', 2.42, -0.9, 0.95),
      box(0.1, 0.12, 0.18, '#ffffff', -2.42, 0.9, 1.15), box(0.1, 0.12, 0.18, '#ffffff', -2.42, -0.9, 1.15),
    ),
    vanBeam: (() => {
      const sh = new THREE.Shape();
      // Out across the start cell in front and into the next one (~15 m).
      sh.moveTo(m(2.5), -m(0.9)); sh.lineTo(m(15), -m(3.0)); sh.lineTo(m(15), m(3.0)); sh.lineTo(m(2.5), m(0.9));
      sh.closePath();
      return part(new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2).translate(0, 0.03, 0), '#ffc480');
    })(),
    // Soft beams of light in the air from each headlamp: narrow at the lamp,
    // ~1.9 m wide after 13 m, brightest at the lamp and fading out.
    vanCone: (() => {
      const L = m(13), lampX = m(2.47), lampY = m(0.62);
      const warm = new THREE.Color('#ffbf78');
      const cone = (z) => {
        let g = new THREE.CylinderGeometry(m(1.9), m(0.12), L, 18, 8, true) // top (wide) -> far end
          .rotateZ(-Math.PI / 2)                                             // axis along +x
          .translate(lampX + L / 2, lampY, m(z));
        g = g.toNonIndexed();
        g.deleteAttribute('uv');
        const pos = g.attributes.position;
        // Light stops at the road: flatten anything below road level.
        for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(pos.getY(i), m(0.04)));
        const col = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const t = Math.min(1, Math.max(0, (pos.getX(i) - lampX) / L));
          const k = Math.pow(1 - t, 1.6);
          col.set([warm.r * k, warm.g * k, warm.b * k], i * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        return g;
      };
      return merge(cone(0.68), cone(-0.68));
    })(),
    // Painted box around the cell edge (cell units) plus corner chevrons.
    startFrame: (() => {
      const y = 0.022, t = 0.065, e = 0.45, hex = '#ffffff';
      const strip = (w, d, x, z) => part(new THREE.BoxGeometry(w, 0.006, d).translate(x, y, z), hex);
      return merge(
        strip(2 * e + t, t, 0, -e), strip(2 * e + t, t, 0, e), strip(t, 2 * e, -e, 0), strip(t, 2 * e, e, 0),
        strip(0.2, t * 1.5, -e + 0.1, -e + 0.08), strip(t * 1.5, 0.2, -e + 0.08, -e + 0.1),
        strip(0.2, t * 1.5, e - 0.1, e - 0.08), strip(t * 1.5, 0.2, e - 0.08, e - 0.1),
        strip(0.2, t * 1.5, e - 0.1, -e + 0.08), strip(t * 1.5, 0.2, e - 0.08, -e + 0.1),
        strip(0.2, t * 1.5, -e + 0.1, e - 0.08), strip(t * 1.5, 0.2, -e + 0.08, e - 0.1),
      );
    })(),
    // Soft amber wash over the whole start cell.
    startFill: part(new THREE.PlaneGeometry(0.94, 0.94).rotateX(-Math.PI / 2).translate(0, 0.02, 0), '#ffffff'),
    // Flat stepping stone for a ford.
    steppingStone: merge(part(new THREE.CylinderGeometry(m(0.5), m(0.55), m(0.25), 7), '#727670')),
    ...buildingKinds(),
  };
}

// --- Building furniture (src/core/buildings.js types) --------------------------
// Modelled along x, backed against a wall at -z (front facing +z), real size.
const cyl = (r, h, hex, x = 0, z = 0, y = 0, seg = 10) =>
  part(new THREE.CylinderGeometry(m(r), m(r), m(h), seg).translate(m(x), m(y) + m(h) / 2, m(z)), hex);
const ball = (r, hex, x = 0, z = 0, y = 0, sy = 1) =>
  part(new THREE.IcosahedronGeometry(m(r), 0).scale(1, sy, 1).translate(m(x), m(y), m(z)), hex);
const BOOKS = ['#7a2a24', '#2a4a6a', '#3a5a3a', '#8a6a2a', '#4a2a4a', '#6a6a5a'];
const GOODS = ['#c8402a', '#e0b030', '#3a7ac0', '#40a060', '#e0e0d0', '#a03a7a'];
// Rows of coloured blocks on shelves (books, goods, bottles).
function rows(w, d, levels, y0, dy, colours, { h = 0.28, z = 0, n = 6 } = {}) {
  const out = [];
  for (let r = 0; r < levels; r++) for (let k = 0; k < n; k++) {
    const bw = (w - 0.1) / n;
    out.push(box(bw * 0.92, h * (0.75 + ((r * 7 + k * 3) % 5) * 0.06), d, colours[(r * 3 + k) % colours.length], -w / 2 + 0.05 + bw * (k + 0.5), z, y0 + r * dy));
  }
  return out;
}
function buildingKinds() {
  const oak = '#5a3a24', darkOak = '#3e271a', steel = '#9aa0a4', cream = '#e6dcc4';
  return {
    // Library / shop: tall bookcase 1.8 m wide, 2 m tall, books on four shelves.
    bookshelf: merge(
      box(1.8, 2.0, 0.08, darkOak, 0, -0.16), box(0.06, 2.0, 0.36, darkOak, -0.87), box(0.06, 2.0, 0.36, darkOak, 0.87),
      ...[0.05, 0.52, 0.99, 1.46, 1.94].map((y) => box(1.8, 0.04, 0.36, oak, 0, 0, y)),
      ...rows(1.7, 0.24, 4, 0.09, 0.47, BOOKS, { h: 0.34, n: 9 }),
    ),
    // Market / pharmacy: steel gondola shelving with goods, 1.8 m wide, 1.6 m tall.
    storeShelf: merge(
      box(1.8, 1.6, 0.06, steel, 0, -0.22), ...[0.1, 0.55, 1.0, 1.45].map((y) => box(1.8, 0.04, 0.48, steel, 0, 0, y)),
      box(1.8, 0.1, 0.5, '#6a6e72'), ...rows(1.7, 0.3, 3, 0.14, 0.45, GOODS, { h: 0.26, n: 8 }),
    ),
    // Shop counter 1.8 m with a cash register.
    counter: merge(
      box(1.8, 0.95, 0.6, oak), box(1.9, 0.05, 0.66, '#8a6a48', 0, 0, 0.95),
      box(0.4, 0.22, 0.35, '#3a3a3a', 0.5, -0.05, 1.0), box(0.36, 0.08, 0.18, '#d8d0b8', 0.5, 0.1, 1.2),
    ),
    // Boutique: clothes rail 1.5 m with garments hanging.
    rack: merge(
      box(0.04, 1.5, 0.04, steel, -0.72), box(0.04, 1.5, 0.04, steel, 0.72), box(1.5, 0.03, 0.03, steel, 0, 0, 1.48),
      box(0.4, 0.03, 0.4, steel, -0.72), box(0.4, 0.03, 0.4, steel, 0.72),
      ...['#7a3a52', '#2a3a5a', '#c8b89a', '#5a2a2a', '#3a5a4a', '#8a7a9a', '#2a2a2a'].map((c, k) => box(0.12, 0.85, 0.45, c, -0.6 + k * 0.2, 0, 0.6)),
    ),
    mannequin: merge(
      cyl(0.18, 0.04, '#2a2a2a'), cyl(0.02, 0.9, steel), box(0.42, 0.6, 0.24, cream, 0, 0, 0.9),
      box(0.36, 0.45, 0.26, '#7a3a52', 0, 0, 0.95), ball(0.11, cream, 0, 0, 1.68),
    ),
    // Bar: a long dark counter with a brass foot rail, and the back bar.
    barCounter: merge(
      box(2.6, 1.05, 0.6, darkOak), box(2.7, 0.06, 0.7, '#6a4a30', 0, 0, 1.05),
      box(2.6, 0.04, 0.04, '#b08a3a', 0, 0.36, 0.2),
    ),
    backBar: merge(
      box(2.4, 0.9, 0.45, darkOak), box(2.4, 1.2, 0.06, '#7a8a90', 0, -0.2, 0.9),   // mirror
      box(2.4, 0.04, 0.25, oak, 0, -0.08, 1.4), box(2.4, 0.04, 0.25, oak, 0, -0.08, 1.85),
      ...rows(2.2, 0.08, 2, 1.44, 0.45, ['#3a6a3a', '#8a5a1a', '#c8c0a0', '#5a1a1a', '#2a4a2a'], { h: 0.32, n: 10, z: -0.08 }),
    ),
    stool: merge(cyl(0.2, 0.06, '#7a2a2a', 0, 0, 0.72), cyl(0.03, 0.72, steel), cyl(0.2, 0.03, steel)),
    chair: merge(box(0.44, 0.05, 0.44, oak, 0, 0, 0.45), box(0.44, 0.5, 0.05, oak, 0, -0.2, 0.47),
      ...[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([x, z]) => box(0.04, 0.45, 0.04, darkOak, x, z))),
    // Cafe: a small round table.
    cafeTable: merge(cyl(0.35, 0.04, '#e8e0d0', 0, 0, 0.74, 14), cyl(0.04, 0.74, '#2a2a2a'), cyl(0.22, 0.03, '#2a2a2a')),
    // Library: reading table with a green banker's lamp.
    readingTable: merge(
      box(2.0, 0.06, 0.9, oak, 0, 0, 0.72), ...[[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]].map(([x, z]) => box(0.07, 0.72, 0.07, darkOak, x, z)),
      box(0.1, 0.3, 0.1, '#b08a3a', 0, 0, 0.78), box(0.36, 0.1, 0.16, '#2a6a3a', 0, 0, 1.06),
    ),
    // Curio shop: glass-fronted cabinet of oddities; a grandfather clock.
    curioCabinet: merge(
      box(1.2, 2.0, 0.45, darkOak), box(1.1, 1.5, 0.02, '#9ab0b4', 0, 0.23, 0.35),
      ...rows(1.0, 0.2, 3, 0.45, 0.5, ['#b08a3a', '#c8c0a0', '#6a3a2a', '#3a4a5a', '#8a2a2a'], { h: 0.22, n: 4, z: 0.05 }),
    ),
    clock: merge(box(0.5, 2.1, 0.35, '#4a2a1a'), cyl(0.18, 0.03, cream, 0, 0.18, 1.7), box(0.06, 0.6, 0.02, '#b08a3a', 0, 0.18, 0.7)),
    // Florist: tiered stand of flower buckets; a single bucket.
    flowerStand: merge(
      box(1.4, 0.4, 0.6, '#6a5a3a'), box(1.4, 0.4, 0.4, '#6a5a3a', 0, -0.1, 0.4), box(1.4, 0.4, 0.2, '#6a5a3a', 0, -0.2, 0.8),
      ...[[0, 0.15, 0.4], [1, -0.05, 0.8], [2, -0.2, 1.2]].flatMap(([r, z, y]) => [-0.45, 0, 0.45].flatMap((x, k) => [
        cyl(0.13, 0.25, '#7a8a8a', x, z, y), ball(0.2, ['#c84a6a', '#e8d040', '#e8e0f0', '#d0603a', '#8a4ac0'][(r * 3 + k) % 5], x, z, y + 0.38, 0.8)])),
    ),
    flowerBucket: merge(cyl(0.16, 0.35, '#7a8a8a'), ball(0.26, '#c84a6a', 0, 0, 0.5, 0.8), ball(0.18, '#e8d040', 0.12, 0.08, 0.62, 0.8)),
    // Outdoor store: gear rack of jackets and packs; a pitched tent; a canoe on stands.
    gearRack: merge(
      box(1.6, 1.8, 0.08, '#4a4a40', 0, -0.2), box(1.6, 0.04, 0.4, '#4a4a40', 0, 0, 1.5),
      ...['#3a5a2a', '#c86a1a', '#8a2a1a', '#2a4a6a', '#5a5a3a'].map((c, k) => box(0.26, 0.8, 0.35, c, -0.6 + k * 0.3, 0, 0.65)),
      box(0.45, 0.55, 0.3, '#c86a1a', -0.4, 0, 0), box(0.45, 0.55, 0.3, '#3a5a2a', 0.3, 0, 0),
    ),
    tent: merge(part(new THREE.ConeGeometry(m(1.2), m(1.4), 4).rotateY(Math.PI / 4).translate(0, m(0.7), 0), '#d8742a'), box(0.5, 0.9, 0.02, '#3a2a1a', 0, 0.62, 0)),
    canoe: merge(part(new THREE.CylinderGeometry(m(0.38), m(0.38), m(4.2), 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI).translate(0, m(0.85), 0), '#a82a1a'),
      box(0.1, 0.6, 0.8, '#5a4a30', -1.3), box(0.1, 0.6, 0.8, '#5a4a30', 1.3)),
    // Funeral parlor: a casket on a draped bier with a spray of lilies; rows of chairs; a wreath on an easel.
    casket: merge(
      box(2.3, 0.7, 0.8, '#4a3a4a'), box(2.1, 0.55, 0.65, '#3a1e14', 0, 0, 0.7), box(2.15, 0.08, 0.7, '#5a2e1e', 0, 0, 1.25),
      box(2.12, 0.04, 0.05, '#b08a3a', 0, 0.34, 0.95), ball(0.3, '#ece8dc', 0, 0, 1.4, 0.5), ball(0.2, '#4a6a3a', 0.3, 0, 1.36, 0.5),
    ),
    chairRow: merge(...[-0.75, 0, 0.75].flatMap((x) => [box(0.46, 0.05, 0.44, '#6a6a6a', x, 0, 0.45), box(0.46, 0.45, 0.04, '#6a6a6a', x, -0.2, 0.48),
      box(0.04, 0.45, 0.44, '#4a4a4a', x - 0.2), box(0.04, 0.45, 0.44, '#4a4a4a', x + 0.2)])),
    wreath: merge(box(0.04, 1.4, 0.04, oak, 0, -0.1), box(0.6, 0.04, 0.04, oak, 0, 0.1, 0.1),
      part(new THREE.TorusGeometry(m(0.35), m(0.09), 5, 12).translate(0, m(1.3), m(0.02)), '#3a5a2a'), ball(0.12, '#ece8dc', 0, 0.08, 1.0)),
    // Hotel and apartments: a bed, nightstand, dresser, kitchenette; the front desk
    // and its key board; a bank of mailboxes; a potted plant.
    bed: merge(
      box(2.0, 0.4, 1.0, oak), box(1.9, 0.18, 0.92, cream, 0, 0, 0.4), box(1.2, 0.12, 0.94, '#6a3a4a', 0.35, 0, 0.5),
      box(0.4, 0.12, 0.7, '#f0ece0', -0.7, 0, 0.6), box(0.08, 0.9, 1.0, darkOak, -1.0),
    ),
    nightstand: merge(box(0.45, 0.55, 0.4, oak), cyl(0.07, 0.3, '#c8b890', 0, 0, 0.55), cyl(0.14, 0.18, '#e8dcb0', 0, 0, 0.85)),
    dresser: merge(box(1.2, 0.85, 0.5, oak), ...[0.15, 0.42, 0.68].map((y) => box(1.1, 0.02, 0.02, darkOak, 0, 0.26, y)), box(0.7, 0.5, 0.04, '#8a9aa0', 0, -0.2, 0.9)),
    kitchenette: merge(
      box(2.0, 0.9, 0.6, cream), box(2.0, 0.04, 0.62, '#6a6a62', 0, 0, 0.9), box(0.6, 0.02, 0.5, '#2a2a2a', 0.5, 0, 0.92),
      box(2.0, 0.6, 0.35, cream, 0, -0.12, 1.45), box(0.4, 0.3, 0.4, '#d8d8d0', -0.6, 0, 0.92),
    ),
    frontDesk: merge(
      box(2.4, 1.05, 0.7, '#5a2a1e'), box(2.5, 0.05, 0.78, '#8a6a48', 0, 0, 1.05), cyl(0.06, 0.06, '#c8a040', 0.7, 0.15, 1.1),
      box(1.4, 0.9, 0.12, darkOak, 0, -0.45, 1.25), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2].map((r) => box(0.06, 0.12, 0.02, '#b08a3a', -0.5 + c * 0.33, -0.38, 1.38 + r * 0.25))),
    ),
    mailboxes: merge(box(1.4, 1.2, 0.3, '#8a6a3a', 0, 0, 0.6), ...[0, 1, 2, 3].flatMap((c) => [0, 1, 2].map((r) => box(0.28, 0.3, 0.02, '#c8a040', -0.5 + c * 0.33, 0.16, 0.72 + r * 0.36)))),
    plant: merge(cyl(0.22, 0.4, '#8a4a2a'), ball(0.45, '#2e5a32', 0, 0, 0.8, 1.1)),
    // Pharmacy counter with a green cross over it.
    pharmCounter: merge(box(2.0, 1.0, 0.6, cream), box(2.1, 0.05, 0.66, '#6a8a7a', 0, 0, 1.0), box(0.5, 0.15, 0.05, '#2aa05a', 0, -0.2, 1.8), box(0.15, 0.5, 0.05, '#2aa05a', 0, -0.2, 1.62)),
    // Market: angled produce bins.
    produce: merge(box(1.8, 0.7, 0.9, '#7a5a3a'), ...[[-0.6, '#c8402a'], [0, '#e0a030'], [0.6, '#5a9a3a']].map(([x, c]) => ball(0.32, c, x, 0, 0.75, 0.45))),
    // Creepy Mansion: Victorian furniture left to rot. A four-poster bed under a
    // torn canopy, a grand piano with its lid up, dust sheets over the chairs
    // and the sofa, an iron candelabra, a tall gilt-framed portrait.
    fourPoster: (() => {
      const wood = '#2e1c14', cover = '#5a2a34', linen = '#bdb39c', canopy = '#4a2630';
      return merge(
        box(2.1, 0.45, 1.5, wood), box(2.0, 0.2, 1.42, linen, 0, 0, 0.45), box(1.3, 0.14, 1.46, cover, 0.33, 0, 0.58),
        box(0.4, 0.14, 0.5, '#d2c8b0', -0.72, -0.33, 0.66), box(0.4, 0.14, 0.5, '#d2c8b0', -0.72, 0.33, 0.66),
        box(0.08, 1.3, 1.5, wood, -1.02, 0, 0.45),                                       // headboard
        ...[[-1.0, -0.71], [1.0, -0.71], [-1.0, 0.71], [1.0, 0.71]].map(([x, z]) => box(0.09, 2.2, 0.09, wood, x, z)),
        box(2.1, 0.08, 0.08, wood, 0, -0.71, 2.15), box(2.1, 0.08, 0.08, wood, 0, 0.71, 2.15),
        box(0.08, 0.08, 1.5, wood, -1.0, 0, 2.15), box(0.08, 0.08, 1.5, wood, 1.0, 0, 2.15),
        box(1.9, 0.02, 1.36, canopy, -0.05, 0, 2.18),                                     // sagging canopy
        box(0.03, 1.2, 0.5, canopy, -1.0, -0.5, 0.95), box(0.03, 0.9, 0.4, canopy, 1.0, 0.52, 1.25),   // torn drapes
      );
    })(),
    grandPiano: (() => {
      const black = '#141214', lid = part(new THREE.BoxGeometry(m(1.5), m(0.03), m(1.3)).rotateX(-0.75).translate(0, m(1.45), m(-0.25)), '#1c1a1c');
      return merge(
        box(1.5, 0.35, 1.9, black, 0, 0, 0.62), box(1.5, 0.12, 0.3, '#e8e0cc', 0, 0.98, 0.72), box(1.5, 0.05, 0.3, black, 0, 0.98, 0.84),
        ...[[-0.65, 0.85], [0.65, 0.85], [0, -0.8]].map(([x, z]) => box(0.1, 0.62, 0.1, black, x, z)),
        lid, box(0.04, 0.75, 0.04, black, 0.6, 0.1, 0.97),
        box(0.9, 0.48, 0.35, black, 0, 1.45),                                              // bench
      ).translate(0, 0, m(-0.2));
    })(),
    sheeted: merge(
      box(0.95, 0.5, 0.95, '#c4beb0'), box(0.95, 0.5, 0.28, '#cfc9bb', 0, -0.34, 0.5),
      ball(0.5, '#d3cdbf', 0, -0.1, 0.55, 0.5), box(1.05, 0.06, 1.05, '#b6b0a2', 0, 0, 0),
    ),
    sheetedSofa: merge(
      box(2.3, 0.5, 0.95, '#c4beb0'), box(2.3, 0.55, 0.28, '#cfc9bb', 0, -0.34, 0.5),
      ball(0.6, '#d3cdbf', -0.55, -0.05, 0.55, 0.45), ball(0.6, '#d3cdbf', 0.55, -0.05, 0.55, 0.45), box(2.4, 0.06, 1.05, '#b6b0a2'),
    ),
    candelabra: merge(
      cyl(0.18, 0.05, '#2a2622'), cyl(0.025, 1.5, '#2a2622'), box(0.6, 0.03, 0.03, '#2a2622', 0, 0, 1.5),
      ...[-0.28, 0, 0.28].flatMap((x) => [cyl(0.04, 0.05, '#2a2622', x, 0, 1.52), cyl(0.025, x ? 0.16 : 0.22, '#e8e0c4', x, 0, 1.57)]),
    ),
    portrait: merge(
      box(1.0, 1.5, 0.08, '#8a6a2a', 0, 0, 0.3), box(0.84, 1.3, 0.02, '#2a2420', 0, 0.05, 0.4),
      box(0.36, 0.5, 0.02, '#4a3a34', 0, 0.065, 0.85), ball(0.13, '#8a7a6a', 0, 0.07, 1.25, 1.2),
      box(1.0, 0.3, 0.3, '#3a2a20'),
    ),
    ...lampKinds(),
    ...clutterKinds(),
    ...marketKinds({ box, cyl, ball, merge, lay, rows, part }),
    ...interiorKinds({ box, cyl, ball, merge, lay, rows, part }),
  };
}

// --- Lamps that the Lit lamp brush switches on (src/core/state.js LAMP_KINDS) ---------------------------
// Path lanterns (designer, 2026-12-10): antique carriage lanterns at path junctions, in four styles. Each style
// is three pieces: the fixture (iron or stone, always there), its glass dark (`Off`) or burning (`On`, unlit
// material, flickers at midnight) and, when burning, a soft halo. Creepy Mansion gaslights: brass wall sconces
// with tulip glass (a standing gas lamp where a cell has no wall), drawn only while lit.
export const LANTERN_STYLES = ['lanternPost', 'lanternHook', 'lanternTwin', 'lanternStone'];
const IRON = '#1c2420', IRON_HI = '#2c3830';
const GLASS_OFF = '#2f3a36';
// A carriage lantern whose base plate sits at height y (m): plate, corner posts, top plate, pyramid roof,
// finial and a hanging ring. Its glass, 0.2 x 0.3 m, is centred LANTERN_GLASS above y.
const LANTERN_GLASS = 0.2;
function lanternHead(x, y, z) {
  const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => box(0.025, 0.34, 0.025, IRON, x + a * 0.11, z + b * 0.11, y + 0.03));
  return [
    box(0.26, 0.04, 0.26, IRON, x, z, y), ...posts, box(0.27, 0.03, 0.27, IRON_HI, x, z, y + 0.36),
    part(new THREE.ConeGeometry(m(0.2), m(0.16), 4).rotateY(Math.PI / 4).translate(m(x), m(y + 0.39 + 0.08), m(z)), IRON),
    ball(0.035, IRON_HI, x, z, y + 0.5), cyl(0.05, 0.03, IRON, x, z, y - 0.04),
  ];
}
const lanternGlass = (x, y, z) => box(0.2, 0.3, 0.2, '#ffffff', x, z, y + LANTERN_GLASS - 0.15);
const lanternHalo = (x, y, z) => part(new THREE.SphereGeometry(m(0.6), 12, 8).translate(m(x), m(y + LANTERN_GLASS), m(z)), '#ffffff');
// Where each style's lanterns hang: [x, base y, z] in metres (the style's arm points along +x).
const LANTERN_HEADS = {
  lanternPost: [[0, 2.25, 0]],                    // a slim iron post, the lantern on top
  lanternHook: [[0.52, 1.92, 0]],                  // a shepherd's hook, the lantern hanging from its arm
  lanternTwin: [[-0.42, 1.98, 0], [0.42, 1.98, 0]],   // a crossbar post, a lantern hanging from each end
  lanternStone: [[0, 1.2, 0]],                    // a lantern on a squat stone pillar (cemetery paths)
};
function lampKinds() {
  const stone = '#7d817c', stoneHi = '#8d918c';
  const post = (h) => [cyl(0.13, 0.08, IRON), part(new THREE.CylinderGeometry(m(0.05), m(0.09), m(0.4), 8).translate(0, m(0.08 + 0.2), 0), IRON),
    cyl(0.035, h, IRON, 0, 0, 0.45), cyl(0.06, 0.05, IRON_HI, 0, 0, 1.2)];
  const fixtures = {
    lanternPost: [...post(1.8), cyl(0.06, 0.05, IRON_HI, 0, 0, 2.2)],
    lanternHook: [...post(2.0), box(0.58, 0.035, 0.035, IRON, 0.27, 0, 2.4), ball(0.05, IRON_HI, 0, 0, 2.47),
      part(new THREE.TorusGeometry(m(0.06), m(0.015), 4, 10, Math.PI * 1.5).translate(m(0.58), m(2.38), 0), IRON),
      box(0.015, 0.12, 0.015, IRON, 0.52, 0, 2.31)],
    lanternTwin: [...post(2.15), box(1.0, 0.04, 0.04, IRON, 0, 0, 2.55), ball(0.05, IRON_HI, 0, 0, 2.62),
      ...[-0.42, 0.42].map((x) => box(0.015, 0.1, 0.015, IRON, x, 0, 2.45)),
      ...[-1, 1].map((sx) => part(new THREE.BoxGeometry(m(0.3), m(0.025), m(0.025)).rotateZ(sx * 0.7).translate(m(sx * 0.12), m(2.44), 0), IRON))],
    lanternStone: [box(0.46, 0.14, 0.46, stone), box(0.32, 0.9, 0.32, stoneHi, 0, 0, 0.14), box(0.42, 0.12, 0.42, stone, 0, 0, 1.04),
      box(0.3, 0.04, 0.3, '#3a3e3a', 0, 0, 1.16)],
  };
  const out = {};
  for (const style of LANTERN_STYLES) {
    const heads = LANTERN_HEADS[style];
    out[style] = merge(...fixtures[style], ...heads.flatMap(([x, y, z]) => lanternHead(x, y, z)));
    out[`${style}Off`] = merge(...heads.map(([x, y, z]) => part(lanternGlass(x, y, z), GLASS_OFF)));
    out[`${style}On`] = merge(...heads.map(([x, y, z]) => lanternGlass(x, y, z)));
    out[`${style}Halo`] = merge(...heads.map(([x, y, z]) => lanternHalo(x, y, z)));
  }
  // Gaslight: a brass backplate on the wall (local -z), a curved arm, the burner cup and an etched tulip shade
  // (the glowing part), ~1.75 m up. Modelled with its back at z = 0.
  const brass = '#8a6a2a', brassHi = '#b08a3a';
  const SHADE_Y = 1.78, SHADE_Z = 0.2;
  out.gasSconce = merge(
    box(0.1, 0.24, 0.025, brass, 0, 0.012, 1.55), ball(0.03, brassHi, 0, 0.03, 1.67),
    part(new THREE.BoxGeometry(m(0.025), m(0.025), m(0.2)).rotateX(-0.35).translate(0, m(1.62), m(0.1)), brass),
    box(0.025, 0.08, 0.025, brass, 0, SHADE_Z, 1.62), cyl(0.045, 0.04, brassHi, 0, SHADE_Z, 1.69),
  );
  out.gasShade = merge(part(new THREE.CylinderGeometry(m(0.09), m(0.045), m(0.15), 10).translate(0, m(1.73 + 0.075), m(SHADE_Z)), '#ffffff'));
  out.gasHalo = merge(part(new THREE.SphereGeometry(m(0.32), 10, 8).translate(0, m(SHADE_Y), m(SHADE_Z)), '#ffffff'));
  // A standing gas lamp: a turned iron pedestal and column, the same tulip shade on top.
  out.gasStandard = merge(cyl(0.17, 0.05, IRON), part(new THREE.CylinderGeometry(m(0.04), m(0.12), m(0.3), 10).translate(0, m(0.2), 0), IRON),
    cyl(0.022, 1.25, brass, 0, 0, 0.35), cyl(0.045, 0.06, brassHi, 0, 0, 0.9), cyl(0.045, 0.05, brassHi, 0, 0, 1.6));
  out.gasStandardShade = merge(part(new THREE.CylinderGeometry(m(0.1), m(0.05), m(0.16), 10).translate(0, m(1.65 + 0.08), 0), '#ffffff'));
  out.gasStandardHalo = merge(part(new THREE.SphereGeometry(m(0.32), 10, 8).translate(0, m(1.73), 0), '#ffffff'));
  return out;
}

// --- Clutter: small things left where they fell -----------------------------------
// For walkable cells: each fits in a cell's corner (within ~0.8 m of its
// centre), clear of where people stand and walk. Built upright, then laid down.
const lay = (geo, rx, rz, lift) => geo.rotateX(rx).rotateZ(rz).translate(0, m(lift), 0);
function clutterKinds() {
  const oak = '#5a3a24', darkOak = '#3e271a', steel = '#9aa0a4', paper = '#d8d2c0';
  const chair = () => merge(box(0.44, 0.05, 0.44, oak, 0, 0, 0.45), box(0.44, 0.5, 0.05, oak, 0, -0.2, 0.47),
    ...[[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]].map(([x, z]) => box(0.04, 0.45, 0.04, darkOak, x, z)));
  const stone = '#8b908c';
  return {
    // A chair knocked over on its back, legs in the air; a bar stool on its side.
    chairTipped: lay(chair(), -Math.PI / 2, 0, 0.22),
    // An armchair on its back; a side table on its side; a wardrobe fallen flat, doors split.
    armchairTipped: lay(merge(box(0.9, 0.45, 0.9, '#6b4f5c'), box(0.9, 0.5, 0.2, '#6b4f5c', 0, -0.35, 0.45)), -Math.PI / 2, 0, 0.45),
    tableTipped: lay(merge(box(0.9, 0.05, 0.6, '#6e4a2e', 0, 0, 0.7), ...[[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]].map(([x, z]) => box(0.05, 0.7, 0.05, '#4e321e', x, z))), 0, Math.PI / 2, 0.3),
    cabinetFallen: merge(box(1.4, 0.6, 2.0, '#5a3a24', 0, 0, 0), box(0.68, 0.03, 1.8, '#4a2e1c', -0.34, 0.12, 0.6), part(new THREE.BoxGeometry(m(0.66), m(0.03), m(1.7)).rotateY(0.4).translate(m(0.6), m(0.02), m(0.5)), '#4a2e1c')),
    stoolTipped: lay(merge(cyl(0.2, 0.06, '#7a2a2a', 0, 0, 0.72), cyl(0.03, 0.72, steel), cyl(0.2, 0.03, steel)), 0, Math.PI / 2, 0.2),
    // A slumped heap of books, one splayed open.
    bookPile: merge(...[0, 1, 2, 3, 4].map((k) => part(new THREE.BoxGeometry(m(0.32), m(0.06), m(0.24)).rotateY(k * 0.7).translate(m((k % 3 - 1) * 0.12), m(0.03 + (k < 3 ? 0 : 0.06)), m((k % 2) * 0.1 - 0.05)), BOOKS[k])),
      part(new THREE.BoxGeometry(m(0.5), m(0.02), m(0.3)).rotateY(2.2).translate(m(0.3), m(0.02), m(0.25)), paper)),
    // Loose pages and letters across the floor.
    papers: merge(...[[-0.3, -0.1, 0.3], [0.1, 0.2, 1.4], [0.35, -0.25, 2.2], [-0.05, 0.35, 0.8], [-0.35, 0.3, 2.9]].map(([x, z, r]) =>
      part(new THREE.BoxGeometry(m(0.22), m(0.005), m(0.3)).rotateY(r).translate(m(x), m(0.004), m(z)), paper))),
    // Bottles: one standing, one rolled over, green glass shards.
    bottles: merge(cyl(0.04, 0.3, '#3a6a3a', -0.15, 0.1), lay(cyl(0.04, 0.3, '#5a3a1a', 0, 0), 0, Math.PI / 2, 0.04),
      ...[[0.25, -0.1], [0.32, 0.05], [0.18, 0.15]].map(([x, z], k) => part(new THREE.TetrahedronGeometry(m(0.04)).rotateY(k).translate(m(x), m(0.02), m(z)), '#6a9a6a'))),
    // A standing lamp fallen across the floor, its shade rolled off.
    lampToppled: merge(cyl(0.16, 0.04, '#2a2a2a', -0.6), part(new THREE.CylinderGeometry(m(0.015), m(0.015), m(1.4), 6).rotateZ(Math.PI / 2).translate(m(0.1), m(0.05), 0), '#b08a3a'),
      part(new THREE.CylinderGeometry(m(0.12), m(0.22), m(0.28), 10, 1, true).rotateZ(1.2).translate(m(0.85), m(0.16), m(0.1)), '#d8c890')),
    // An old porcelain doll sitting against nothing, head tilted.
    doll: merge(box(0.18, 0.2, 0.12, '#e8dcd0', 0, 0, 0.0), box(0.2, 0.06, 0.24, '#6a2a3a', 0, 0.06, 0), ball(0.09, '#efe6dc', 0.03, 0, 0.3),
      box(0.04, 0.04, 0.02, '#1a1a1a', 0.0, 0.08, 0.32), box(0.16, 0.05, 0.05, '#4a2a1a', 0.03, -0.02, 0.38)),
    // Candle stubs burned down in a pool of wax.
    candles: merge(cyl(0.22, 0.01, '#e8e0c8'), cyl(0.04, 0.16, '#f0ead8', -0.08, 0.02), cyl(0.04, 0.09, '#f0ead8', 0.07, -0.05), lay(cyl(0.035, 0.2, '#f0ead8', 0, 0), 0, Math.PI / 2, 0.035)),
    // A dark stain soaked into the floor.
    stain: merge(part(new THREE.CircleGeometry(m(0.55), 9).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).translate(0, m(0.006), 0), '#2a0e0c'),
      part(new THREE.CircleGeometry(m(0.18), 7).rotateX(-Math.PI / 2).translate(m(0.6), m(0.007), m(0.3)), '#2a0e0c')),
    // A suitcase dropped open, clothes spilling out.
    suitcase: merge(box(0.7, 0.12, 0.45, '#5a3a2a'), lay(box(0.7, 0.45, 0.06, '#5a3a2a', 0, 0, 0), -1.9, 0, 0.18).translate(0, 0, m(-0.28)),
      box(0.5, 0.08, 0.3, '#8a8aa0', 0.05, 0.02, 0.1), box(0.3, 0.04, 0.3, '#a06a6a', 0.45, 0.2)),
    // A picture frame face down, glass shards round it.
    frameDown: merge(box(0.5, 0.04, 0.4, darkOak), ...[[0.35, 0.1], [0.3, -0.2], [-0.35, 0.2]].map(([x, z], k) => part(new THREE.TetrahedronGeometry(m(0.05)).rotateY(k * 2).translate(m(x), m(0.02), m(z)), '#b8c8cc'))),
    // A stack of cardboard boxes, the top one slid off and split.
    boxes: merge(box(0.6, 0.45, 0.5, '#9a7a4a'), box(0.5, 0.4, 0.45, '#8a6a3e', 0.05, 0.02, 0.45),
      part(new THREE.BoxGeometry(m(0.45), m(0.35), m(0.4)).rotateZ(0.5).translate(m(0.55), m(0.2), m(0.1)), '#a6865a')),
    // A tube television face down, its back cracked open.
    tvBroken: merge(lay(merge(box(0.6, 0.5, 0.5, '#3a3a36'), box(0.5, 0.4, 0.02, '#1a1e22', 0, 0.26, 0.05)), -1.2, 0.2, 0.25)),
    // A child's shoe on its side.
    shoe: lay(merge(box(0.12, 0.08, 0.26, '#7a2a2a'), box(0.1, 0.06, 0.1, '#7a2a2a', 0, -0.07, 0.08)), 0, Math.PI / 2.4, 0.06),
    // A florist's bucket on its side, dead flowers spilled brown across the floor.
    bucketTipped: merge(lay(cyl(0.16, 0.35, '#7a8a8a'), 0, Math.PI / 2, 0.16), ...[[0.3, 0.05], [0.42, -0.1], [0.5, 0.12], [0.36, 0.2]].map(([x, z], k) =>
      part(new THREE.BoxGeometry(m(0.4), m(0.02), m(0.03)).rotateY(k * 0.6).translate(m(x), m(0.02), m(z)), '#5a4a2a')), ...[[0.55, 0.0], [0.6, 0.18]].map(([x, z]) => ball(0.07, '#6a4a3a', x, z, 0.04, 0.6))),
    deadFlowers: merge(box(0.3, 0.02, 0.5, paper, 0, 0, 0), ...[[-0.05, -0.15], [0.05, 0], [0, 0.12]].map(([x, z]) => ball(0.08, '#5a3a3a', x, z, 0.06, 0.6)),
      box(0.04, 0.02, 0.4, '#4a5a2a', 0.02, 0.18, 0.02)),
    // A pot plant knocked over, soil across the floor.
    plantTipped: merge(lay(cyl(0.2, 0.36, '#8a4a2a'), 0, Math.PI / 2, 0.2), ball(0.36, '#3a4a2a', 0.5, 0, 0.25, 0.8), part(new THREE.CircleGeometry(m(0.3), 7).rotateX(-Math.PI / 2).translate(m(-0.3), m(0.006), m(0.2)), '#3a2a1e')),
    // A mannequin fallen face down.
    mannequinFallen: lay(merge(box(0.42, 0.6, 0.24, '#e6dcc4', 0, 0, 0.9), box(0.36, 0.45, 0.26, '#7a3a52', 0, 0, 0.95), ball(0.11, '#e6dcc4', 0, 0, 1.68), box(0.12, 0.9, 0.12, '#e6dcc4', 0, 0, 0)), Math.PI / 2, 0, 0.12).translate(0, 0, m(-0.7)),
    // A wheelchair on its side; a drip stand fallen across the floor.
    wheelchairTipped: lay(merge(
      part(new THREE.CylinderGeometry(m(0.3), m(0.3), m(0.03), 14).rotateZ(Math.PI / 2).translate(m(-0.29), m(0.3), -m(0.08)), '#1e1f22'),
      part(new THREE.CylinderGeometry(m(0.3), m(0.3), m(0.03), 14).rotateZ(Math.PI / 2).translate(m(0.29), m(0.3), -m(0.08)), '#1e1f22'),
      box(0.46, 0.05, 0.44, '#2a2c30', 0, 0.02, 0.48), box(0.46, 0.42, 0.03, '#2a2c30', 0, -0.2, 0.56)), 0, Math.PI / 2, 0.31),
    ivFallen: merge(part(new THREE.CylinderGeometry(m(0.015), m(0.015), m(1.85), 6).rotateZ(Math.PI / 2).translate(0, m(0.03), 0), '#c4c8c8'),
      box(0.12, 0.05, 0.2, '#d4e4dc', 0.85, 0.15), cyl(0.2, 0.03, '#9a9e9e', -0.9)),
    // Market: cans and fruit rolled across the floor.
    spilled: merge(...[[-0.3, -0.2, '#c8402a'], [0.2, -0.3, '#e0a030'], [0.35, 0.15, '#5a9a3a'], [-0.1, 0.3, '#c8402a'], [0.05, 0.0, '#e0a030']].map(([x, z, c]) => ball(0.06, c, x, z, 0.05)),
      ...[[-0.35, 0.15], [0.4, -0.05]].map(([x, z]) => lay(cyl(0.05, 0.12, '#b8b8b0', 0, 0), 0, Math.PI / 2, 0.05).translate(m(x), 0, m(z)))),
    // Camping: a lantern on its side and a coil of rope.
    lantern: merge(lay(merge(cyl(0.1, 0.05, '#2a3a2a'), cyl(0.08, 0.2, '#c8b878', 0, 0, 0.05), cyl(0.1, 0.05, '#2a3a2a', 0, 0, 0.25)), 0, Math.PI / 2, 0.1),
      part(new THREE.TorusGeometry(m(0.2), m(0.03), 4, 12).rotateX(Math.PI / 2).translate(m(0.45), m(0.03), m(0.1)), '#a08a5a')),
    // Planks fallen from boarded windows, a crowbar on top.
    planks: merge(...[[0, 0.3], [0.08, -0.2], [-0.06, 0.9]].map(([z, r]) => part(new THREE.BoxGeometry(m(1.2), m(0.03), m(0.15)).rotateY(r).translate(0, m(0.02), m(z)), '#7a6a4a')),
      part(new THREE.BoxGeometry(m(0.7), m(0.03), m(0.03)).rotateY(1.9).translate(m(0.1), m(0.06), m(0.05)), '#3a3a3a')),
    // Upright, ordinary versions of the knocked-over things.
    floorLamp: merge(cyl(0.16, 0.04, '#2a2a2a'), cyl(0.015, 1.4, '#b08a3a', 0, 0, 0.04),
      part(new THREE.CylinderGeometry(m(0.14), m(0.22), m(0.28), 10, 1, true).translate(0, m(1.5), 0), '#d8c8a0')),
    tvSet: merge(box(0.7, 0.45, 0.45, darkOak), box(0.6, 0.5, 0.5, '#3a3a36', 0, 0, 0.45), box(0.48, 0.38, 0.02, '#1a1e22', 0, 0.26, 0.51)),
    urn: merge(cyl(0.16, 0.06, stone), cyl(0.14, 0.4, stone, 0, 0, 0.06), cyl(0.18, 0.06, stone, 0, 0, 0.46),
      ball(0.08, '#5a3a3a', 0, 0, 0.55, 0.6), ball(0.07, '#6a6a4a', 0.06, 0.04, 0.56, 0.6)),
    lanternUp: merge(cyl(0.1, 0.05, '#2a3a2a'), cyl(0.08, 0.2, '#c8b878', 0, 0, 0.05), cyl(0.1, 0.05, '#2a3a2a', 0, 0, 0.25),
      part(new THREE.TorusGeometry(m(0.2), m(0.03), 4, 12).rotateX(Math.PI / 2).translate(m(0.45), m(0.03), m(0.1)), '#a08a5a')),
    angel: merge(box(0.4, 0.3, 0.4, stone), box(0.28, 0.7, 0.2, '#9a9e9a', 0, 0, 0.3), ball(0.12, '#9a9e9a', 0, 0, 1.1),
      box(0.5, 0.35, 0.04, '#a4a8a4', 0, -0.12, 0.65)),
    // Cemetery: a headstone tipped over, a wilted bouquet, a toppled urn,
    // a lantern left burning out, a dropped shovel by a sunken grave.
    stoneTipped: merge(part(new THREE.BoxGeometry(m(0.6), m(0.9), m(0.2)).translate(0, m(0.45), 0).rotateX(-1.25).translate(0, m(0.1), 0), stone),
      part(new THREE.BoxGeometry(m(0.7), m(0.1), m(0.3)).translate(0, m(0.05), m(0.45)), '#6c706c')),
    bouquet: merge(box(0.06, 0.02, 0.4, '#3a4a2a'), ball(0.08, '#6a3a3a', 0, 0.2, 0.05, 0.6), ball(0.07, '#7a6a5a', 0.06, 0.25, 0.05, 0.6), box(0.1, 0.02, 0.1, '#c8c0b0', 0, -0.05, 0.02)),
    urnTipped: merge(lay(merge(cyl(0.14, 0.4, stone), cyl(0.18, 0.06, stone, 0, 0, 0.4)), 0, Math.PI / 2, 0.16), ...[[0.4, 0.1], [0.5, -0.05]].map(([x, z]) => ball(0.06, '#4a3a2a', x, z, 0.03, 0.5))),
    graveLantern: merge(box(0.18, 0.04, 0.18, '#2a2a2a'), box(0.14, 0.22, 0.14, '#c8a060', 0, 0, 0.04), box(0.18, 0.06, 0.18, '#2a2a2a', 0, 0, 0.26)),
    shovel: merge(part(new THREE.BoxGeometry(m(1.1), m(0.04), m(0.04)).translate(m(-0.2), m(0.03), 0), '#6a5034'), box(0.28, 0.02, 0.22, '#5a5c5e', 0.45, 0, 0.01),
      part(new THREE.CircleGeometry(m(0.5), 8).rotateX(-Math.PI / 2).scale(1, 1, 0.6).translate(m(0.1), m(0.005), m(0.35)), '#3a2e22')),
    angelBroken: merge(box(0.4, 0.3, 0.4, stone), lay(merge(box(0.28, 0.7, 0.2, '#9a9e9a'), ball(0.12, '#9a9e9a', 0, 0, 0.8)), -Math.PI / 2, 0.3, 0.1).translate(m(0.35), 0, m(0.3)),
      part(new THREE.BoxGeometry(m(0.35), m(0.03), m(0.12)).rotateY(0.7).translate(m(-0.35), m(0.02), m(0.25)), '#a4a8a4')),
  };
}

// --- variants ----------------------------------------------------------------
// Each entry: (ctx) => list of placements [kind, dx, dz, rotY, scale?, dy?]
// in cell units from the cell centre. `ctx.across` is the rotation that lays a
// prop across the direction the neighbouring cells run; `ctx.along` lays it
// along that direction. `ctx.rnd()` is a stable per-cell random number.

const jit = (r, a) => (r() - 0.5) * a;
// An n x n grid of jittered placements across the cell; `make(k)` returns
// [kind, scale] for the k-th spot.
function scatter(rnd, n, wobble, make) {
  const out = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const [kind, scale] = make(j * n + i);
      out.push([kind, ((i + 0.5) / n - 0.5) * 0.9 + jit(rnd, wobble / n), ((j + 0.5) / n - 0.5) * 0.9 + jit(rnd, wobble / n), rnd() * 6, scale]);
    }
  }
  return out;
}
// Turn a whole layout (offsets and headings) by angle `a` about the cell
// centre, so a room's furniture follows the way the room runs.
function turn(list, a) {
  const c = Math.cos(a), sn = Math.sin(a);
  return list.map(([kind, x, z, rot = 0, ...rest]) => [kind, x * c + z * sn, -x * sn + z * c, rot + a, ...rest]);
}
// Mostly plain headstones, some round-topped, the odd cross.
const smallMarker = (r) => { const v = r(); return v < 0.5 ? 'headstone' : v < 0.85 ? 'roundstone' : 'cross'; };

const VARIANTS = {
  ground: {
    // Muddy grass (designer, 2026-12-14): a tuft or two and a smear of mud in the corners.
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      const out = [['grassTufts', a[0] * CORNER, a[1] * CORNER, rnd() * 6, 0.8 + rnd() * 0.4]];
      if (rnd() < 0.5) out.push(['mudPatch', b[0] * 0.3, b[1] * 0.3, rnd() * 6, 0.7 + rnd() * 0.4]);
      else if (rnd() < 0.5) out.push(['grassTufts', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.7]);
      return out;
    },
    // Why nobody walks across it, in the middle of town as well as out of it (designer, 2026-12-14: not random junk):
    // deep standing water most often, else churned-up mud with flooded ruts, a patch gone to weeds or a hedge.
    blocked: ({ rnd, along }) => {
      const v = rnd(), rot = rnd() * 6, s = 0.95 + rnd() * 0.1;
      if (v < 0.3) return [['puddleWater', 0, 0, rot, s], ['puddleBank', 0, 0, rot, s]];
      if (v < 0.5) return [['puddlesWater', 0, 0, rot, s], ['puddlesBank', 0, 0, rot, s]];
      if (v < 0.68) { const r = along + jit(rnd, 0.3); return [['rutsWater', 0, 0, r, s], ['rutsMud', 0, 0, r, s]]; }
      if (v < 0.88) return [['weeds', 0, 0, rot, s]];
      return [['hedge', 0, jit(rnd, 0.1), along + (rnd() < 0.5 ? 0 : Math.PI), 0.95], ['grassTufts', 0.3, 0.32, rnd() * 6], ['grassTufts', -0.3, -0.34, rnd() * 6]];
    },
  },
  street: {
    // Two sawhorse barricades across both lanes, cones on the sidewalk edge.
    blocked: ({ across, rnd }) => {
      const alongX = across !== 0; // road runs along x when barricades turn
      const off = (t) => (alongX ? [0, t] : [t, 0]);
      const [ax, az] = off(-0.18), [bx, bz] = off(0.18);
      const [cx, cz] = off(0.38), [dx, dz] = off(-0.38);
      return [
        ['barricade', ax, az, across],
        ['barricade', bx, bz, across + jit(rnd, 0.15)],
        ['cone', cx + (alongX ? 0.15 : 0), cz + (alongX ? 0 : 0.15), 0],
        ['cone', dx - (alongX ? 0.12 : 0), dz - (alongX ? 0 : 0.12), 0],
      ];
    },
  },
  path: {
    blocked: ({ across, rnd }) => [
      ['log', 0, jit(rnd, 0.1), across + jit(rnd, 0.3)],
      ['boulder', 0.3, 0.28, rnd() * 6, 0.7],
      ['boulder', -0.32, -0.25, rnd() * 6, 0.6],
    ],
  },
  cemetery: {
    // Markers in the corners (clear of where people walk), and something
    // left behind or knocked down: a tipped headstone, a wilted bouquet, a
    // toppled urn, a grave lantern, a shovel by a sunken grave, a broken angel.
    walkable: ({ rnd }) => {
      const spots = shuffled(rnd, CORNERS);
      const out = [];
      const n = 2 + (rnd() < 0.4 ? 1 : 0);
      for (let k = 0; k < n; k++) out.push([smallMarker(rnd), spots[k][0] * CORNER, spots[k][1] * CORNER, jit(rnd, 0.5), 0.85 + rnd() * 0.2]);
      if (n < 4 && rnd() < 0.85) {
        const kind = calmKind(rnd, GRAVE_CLUTTER[Math.floor(rnd() * GRAVE_CLUTTER.length)]);
        out.push([kind, spots[n][0] * CORNER, spots[n][1] * CORNER, rnd() * 6.28, 0.8 + rnd() * 0.15]);
      }
      return out;
    },
    // Packed rows of markers with one or two large monuments among them.
    blocked: ({ rnd }) => {
      const out = [];
      const large = [];
      const corners = [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]];
      const bigCount = 1 + (rnd() < 0.4 ? 1 : 0);
      for (let k = 0; k < bigCount; k++) {
        const [dx, dz] = corners.splice(Math.floor(rnd() * corners.length), 1)[0];
        large.push([dx, dz]);
        out.push([rnd() < 0.5 ? 'obelisk' : 'monument', dx, dz, jit(rnd, 0.25), 0.9 + rnd() * 0.2]);
      }
      // Four rows of four small markers, skipping spots the monuments take.
      for (const dz of [-0.36, -0.12, 0.12, 0.36]) {
        for (const dx of [-0.36, -0.12, 0.12, 0.36]) {
          if (large.some(([lx, lz]) => Math.abs(lx - dx) < 0.3 && Math.abs(lz - dz) < 0.3)) continue;
          out.push([smallMarker(rnd), dx + jit(rnd, 0.05), dz + jit(rnd, 0.05), jit(rnd, 0.35), 0.75 + rnd() * 0.3]);
        }
      }
      return out;
    },
  },
  cemeteryPath: {
    blocked: ({ across }) => [['gate', 0, 0, across]],
  },
  forestCemetery: {
    walkable: ({ rnd }) => [
      ['fir', -0.3, -0.3, rnd() * 6, 0.75],
      [smallMarker(rnd), 0.25, 0.2, jit(rnd, 0.5)],
    ],
    blocked: ({ rnd }) => [
      ['fir', -0.25, -0.25, rnd() * 6, 1],
      ['fir', 0.25, -0.15, rnd() * 6, 0.85],
      ['fir', -0.1, 0.28, rnd() * 6, 0.9],
      [smallMarker(rnd), 0.28, 0.25, jit(rnd, 0.6)],
      [smallMarker(rnd), 0.05, -0.05, jit(rnd, 0.6), 0.9],
    ],
  },
  // Forest (designer, 2026-12-10: more tree configurations). Each cell picks one stand.
  forest: {
    walkable: ({ rnd }) => {
      const [sx, sz] = CORNERS[Math.floor(rnd() * 4)], [ox, oz] = [-sx, -sz];
      const v = rnd();
      if (v < 0.35) return [['fir', 0.3 * sx, 0.3 * sz, rnd() * 6, 0.7]];                     // one young fir
      if (v < 0.6) return [['stump', CORNER * sx, CORNER * sz, rnd() * 6, 0.7], ['swordFern', CORNER * ox, CORNER * sz, rnd() * 6, 0.8], ['swordFern', CORNER * sx, CORNER * oz, rnd() * 6, 0.7]];
      if (v < 0.8) return [['alder', CORNER * sx, CORNER * sz, rnd() * 6, 0.8], ['swordFern', CORNER * ox, CORNER * oz, rnd() * 6, 0.8], ['mushrooms', 0.42 * sx, 0.1 * sz, rnd() * 6]];
      return [['cedar', 0.36 * sx, 0.36 * sz, rnd() * 6, 0.55], ['salal', CORNER * ox, CORNER * sz, rnd() * 6, 0.6]];
    },
    blocked: ({ rnd }) => {
      const v = rnd();
      // Dense stand of young firs with undergrowth.
      if (v < 0.3) return [...scatter(rnd, 3, 0.3, () => ['fir', 0.85 + rnd() * 0.45]), ['shrub', jit(rnd, 0.5), jit(rnd, 0.5), 0, 0.9]];
      // Firs round a red cedar, and a dead snag.
      if (v < 0.55) return [['cedar', jit(rnd, 0.2), jit(rnd, 0.2), rnd() * 6, 0.75 + rnd() * 0.2], ['fir', -0.32, 0.3, rnd() * 6, 0.9], ['fir', 0.3, -0.3, rnd() * 6, 1.05], ['snag', 0.3, 0.32, rnd() * 6, 0.8], ['swordFern', -0.3, -0.3, rnd() * 6]];
      // One old-growth Douglas fir, ferns at its feet.
      if (v < 0.75) return [['oldFir', jit(rnd, 0.1), jit(rnd, 0.1), rnd() * 6, 0.75 + rnd() * 0.15], ...CORNERS.map(([sx, sz]) => ['swordFern', sx * 0.36, sz * 0.36, rnd() * 6, 0.9 + rnd() * 0.3])];
      // Cedars and an alder over salal and ferns.
      return [['cedar', -0.24, -0.2, rnd() * 6, 0.7], ['cedar', 0.26, 0.22, rnd() * 6, 0.6], ['alder', 0.3, -0.3, rnd() * 6, 0.9], ['salal', -0.3, 0.3, rnd() * 6, 1.1], ['swordFern', 0, 0.02, rnd() * 6, 1.1]];
    },
  },
  // Himalayan blackberry (designer, 2026-12-10: the invasive PNW brambles; 2026-12-22: died back, late autumn): a
  // tangle of bare arching canes with a few rust-brown leaves left; it swallows fences and fallen logs.
  brambles: {
    // A low mound in a corner, its canes creeping out along one or both edges (the middle stays clear).
    walkable: ({ rnd }) => {
      const [sx, sz] = CORNERS[Math.floor(rnd() * 4)];
      const out = [['blackberryLow', CORNER * sx, CORNER * sz, rnd() * 6, 0.8 + rnd() * 0.2],
        ['blackberryCane', 0.3 * sx, 0.42 * sz, sx > 0 ? Math.PI : 0, 0.9]];                      // along the x edge
      if (rnd() < 0.6) out.push(['blackberryCane', 0.42 * sx, 0.3 * sz, sz > 0 ? Math.PI / 2 : -Math.PI / 2, 0.8]);   // and the z edge
      return out;
    },
    blocked: ({ rnd, across }) => {
      const v = rnd();
      const mounds = (n) => scatter(rnd, n, 0.3, () => ['blackberry', 0.85 + rnd() * 0.35]);
      // A solid thicket, higher than your head.
      if (v < 0.5) return [...mounds(2), ['blackberry', jit(rnd, 0.1), jit(rnd, 0.1), rnd() * 6, 1.1]];
      // An old barbed-wire fence it has swallowed, posts poking out.
      if (v < 0.75) return [['wireFence', 0, jit(rnd, 0.1), across + jit(rnd, 0.2)], ...mounds(2)];
      // A fallen log it has grown over. (No rusted-out car any more, designer 2026-12-12: a red car repeating
      // across a big bramble patch gave the tiling away.)
      return [['deadfall', jit(rnd, 0.1), jit(rnd, 0.1), rnd() * 6, 0.7], ['blackberry', -0.25, -0.2, rnd() * 6, 1.1], ['blackberry', 0.25, 0.22, rnd() * 6, 1.0], ['blackberry', 0.3, -0.3, rnd() * 6, 0.8]];
    },
  },
  // New PNW ground (designer, 2026-12-10). Walkable cells keep their middle clear (pawns stand there): things
  // grow in the corners and along the edges.
  ferns: {
    walkable: ({ rnd }) => shuffled(rnd, CORNERS).slice(0, 3).map(([sx, sz], k) => [k === 2 && rnd() < 0.5 ? 'salal' : 'swordFern', sx * CORNER, sz * CORNER, rnd() * 6, 0.8 + rnd() * 0.35]),
    blocked: ({ rnd }) => [...scatter(rnd, 3, 0.25, (k) => [k % 4 === 1 ? 'salal' : 'swordFern', 1.1 + rnd() * 0.4]), ['deadfall', 0, jit(rnd, 0.2), rnd() * 6, 0.6]],
  },
  mossyClearing: {
    walkable: ({ rnd }) => {
      const [a, b, c] = shuffled(rnd, CORNERS);
      return [['mossRock', a[0] * CORNER, a[1] * CORNER, rnd() * 6, 0.8], ['skunkCabbage', b[0] * CORNER, b[1] * CORNER, rnd() * 6], ['skunkCabbage', b[0] * 0.25, b[1] * 0.42, rnd() * 6, 0.8],
        ['mushrooms', c[0] * CORNER, c[1] * CORNER, rnd() * 6], ['branches', -a[0] * 0.05, a[1] * 0.42, rnd() * 6, 0.8]];
    },
    blocked: ({ rnd }) => [['mossRock', -0.25, -0.22, rnd() * 6, 1.6], ['mossRock', 0.28, 0.2, rnd() * 6, 1.3], ['deadfall', 0, 0.05, rnd() * 6, 0.75], ['skunkCabbage', -0.3, 0.3, rnd() * 6, 1.2], ['mushrooms', 0.3, -0.3, rnd() * 6]],
  },
  stumps: {
    walkable: ({ rnd }) => {
      const [a, b, c] = shuffled(rnd, CORNERS);
      return [['stump', a[0] * 0.35, a[1] * 0.35, rnd() * 6, 0.85], ['swordFern', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.8], ['mushrooms', c[0] * CORNER, c[1] * CORNER, rnd() * 6]];
    },
    blocked: ({ rnd }) => [['stump', -0.26, -0.24, rnd() * 6, 1.1], ['stump', 0.26, 0.04, rnd() * 6, 0.95], ['stump', -0.2, 0.3, rnd() * 6, 0.8], ['swordFern', 0.3, 0.34, rnd() * 6], ['salal', 0.32, -0.32, rnd() * 6]],
  },
  mixedWoods: {
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      return [[rnd() < 0.5 ? 'alder' : 'maple', a[0] * 0.36, a[1] * 0.36, rnd() * 6, 0.6], ['swordFern', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.8]];
    },
    blocked: ({ rnd }) => {
      const v = rnd();
      if (v < 0.35) return [['maple', -0.15, -0.1, rnd() * 6, 0.85], ['alder', 0.3, 0.25, rnd() * 6, 0.9], ['alder', 0.32, -0.32, rnd() * 6, 0.75], ['swordFern', -0.3, 0.3, rnd() * 6, 1.1], ['salal', 0.05, 0.38, rnd() * 6]];
      if (v < 0.7) return [['cedar', -0.25, 0.2, rnd() * 6, 0.65], ['maple', 0.2, -0.2, rnd() * 6, 0.75], ['snag', 0.32, 0.32, rnd() * 6, 0.7], ['swordFern', -0.32, -0.32, rnd() * 6, 1.0]];
      return [['cedar', 0.22, 0.2, rnd() * 6, 0.7], ['alder', -0.3, -0.28, rnd() * 6, 0.85], ['alder', -0.32, 0.3, rnd() * 6, 0.7], ['fir', 0.3, -0.3, rnd() * 6, 0.75], ['salal', 0, 0, rnd() * 6, 1.0]];
    },
  },
  oldGrowth: {
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      return [['oldFir', a[0] * 0.38, a[1] * 0.38, rnd() * 6, 0.5], ['swordFern', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.9]];
    },
    blocked: ({ rnd }) => [[rnd() < 0.6 ? 'oldFir' : 'cedar', jit(rnd, 0.08), jit(rnd, 0.08), rnd() * 6, 0.85 + rnd() * 0.2],
      ...CORNERS.map(([sx, sz], k) => [k === 1 ? 'salal' : 'swordFern', sx * 0.36, sz * 0.36, rnd() * 6, 1.0 + rnd() * 0.3]), ['mushrooms', 0.18, -0.02, rnd() * 6]],
  },
  windfall: {
    walkable: ({ rnd, along }) => [['deadfall', 0, CORNER * (rnd() < 0.5 ? 1 : -1), along + jit(rnd, 0.2), 0.75], ['branches', 0.3, -0.3, rnd() * 6]],
    blocked: ({ rnd }) => {
      const a = rnd() * 3;
      return [['rootWad', 0.05, -0.12, a, 0.75], ['deadfall', 0, 0.18, a + 1.0 + jit(rnd, 0.3), 0.85], ['deadfall', 0.05, 0.05, a - 0.6, 0.7], ['snag', -0.32, 0.32, rnd() * 6, 0.75], ['branches', 0.28, 0.3, rnd() * 6]];
    },
  },
  boulders: {
    walkable: ({ rnd }) => shuffled(rnd, CORNERS).slice(0, 2).map(([sx, sz], k) => [k ? 'swordFern' : 'mossRock', sx * CORNER, sz * CORNER, rnd() * 6, 0.8]),
    blocked: ({ rnd }) => [['talus', -0.2, -0.18, rnd() * 6, 1.05], ['talus', 0.24, 0.2, rnd() * 6, 0.9], ['mossRock', 0.3, -0.3, rnd() * 6, 1.2], ['swordFern', -0.3, 0.32, rnd() * 6]],
  },
  hardwood: {
    // A storeroom: wardrobes along the back, stacked crates in front.
    blocked: ({ along, rnd }) => [
      ['cabinet', -0.2, -0.32, along],
      ['cabinet', 0.12, -0.32, along],
      ['crate', -0.25, 0.05, jit(rnd, 0.4)],
      ['crate', -0.25, 0.05, jit(rnd, 0.6), 0.8, m(1.0)],
      ['crate', 0.05, 0.12, jit(rnd, 0.4), 0.95],
      ['crate', 0.3, 0.05, jit(rnd, 0.4), 0.9],
      ['crate', 0.3, 0.05, jit(rnd, 0.5), 0.75, m(0.9)],
      ['crate', -0.05, 0.36, jit(rnd, 0.4), 0.85],
      ['crate', 0.25, 0.34, jit(rnd, 0.4), 1.0],
    ],
  },
  // Condemned: rubble, junk and fallen boards inside.
  condemned: {
    blocked: ({ rnd }) => scatter(rnd, 2, 0.5, (k) => (k % 2 ? ['crate', 0.7 + rnd() * 0.3] : ['boulder', 0.5 + rnd() * 0.3])),
    walkable: (ctx) => litter({ ...ctx, wrecked: true }, [], ['planks', 'boxes', 'stain', 'chairTipped', 'tvBroken', 'bottles', 'crate']),
  },
  carpet: {
    // A cluttered living room: two sofas facing over a coffee table, armchairs.
    blocked: ({ along }) => [
      ['sofa', 0, -0.25, along],
      ['sofa', 0, 0.25, along + Math.PI],
      ['table', 0, 0, along],
      ['armchair', -0.33, 0, along + Math.PI / 2],
      ['armchair', 0.33, 0, along - Math.PI / 2],
    ],
  },
  // Hospital: pale linoleum. Walkable cells are mostly clear with the odd
  // parked wheelchair, drip stand or gurney against an edge; a blocked cell
  // is a ward bay: two beds with a privacy screen between them, drip stands,
  // a monitor cart, and a gurney left across the front.
  hospital: {
    // Against a wall: a parked wheelchair, a drip stand or a gurney; in the
    // corners, one tipped over, a drip stand fallen, files, a stain.
    walkable: (ctx) => litter(ctx, [[['wheelchair', 0.2, W + 0.05, 0]], [['ivStand', -0.25, W + 0.04, 0], ['ivStand', 0.1, W + 0.04, 0]], [['gurney', 0, W + 0.06, 0]]],
      ['wheelchairTipped', 'ivFallen', 'papers', 'stain', 'boxes', 'frameDown']),
    blocked: ({ along, rnd }) => turn([
      ['hospitalBed', -0.2, -0.08, -Math.PI / 2],
      ['hospitalBed', 0.2, -0.08, -Math.PI / 2],
      ['screen', 0, -0.06, Math.PI / 2],
      ['ivStand', -0.34, -0.28, rnd() * 6],
      ['ivStand', 0.07, -0.3, rnd() * 6],
      ['monitorCart', 0.36, -0.3, jit(rnd, 0.4)],
      ['gurney', -0.12, 0.33, jit(rnd, 0.12)],
      ['wheelchair', 0.3, 0.3, rnd() * 6],
    ], along + (rnd() < 0.5 ? 0 : Math.PI)),
  },
  // Water: a ford of stepping stones when walkable; open water otherwise.
  lake: { walkable: (ctx) => ford(ctx) },
  river: { walkable: (ctx) => ford(ctx) },
  sea: { walkable: (ctx) => ford(ctx) },
  // The Oregon coast (Cape Lament, 2026-12-14). Walkable cells keep their middle clear for the pawns.
  beach: {
    // Driftwood (designer, 2026-12-14: not all lying the same way): one log, sometimes two, each one of four shapes,
    // turned any way at all and lying across the cell's edge (tangent to a ring round the middle, so the pawns'
    // spot stays clear); a tangle of kelp or a tuft of grass in a corner.
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      const out = [driftAt(rnd, rnd() * Math.PI * 2)];
      if (rnd() < 0.35) out.push(driftAt(rnd, out[0][3] + Math.PI + jit(rnd, 1.2), 0.75));
      out.push(rnd() < 0.6 ? ['kelp', a[0] * CORNER, a[1] * CORNER, rnd() * 6] : ['beachGrass', a[0] * CORNER, a[1] * CORNER, rnd() * 6]);
      if (rnd() < 0.4) out.push(['kelp', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.8]);
      return out;
    },
    blocked: ({ rnd }) => [[rnd() < 0.5 ? 'driftJam' : 'driftJam2', jit(rnd, 0.1), jit(rnd, 0.1), rnd() * 6, 0.95 + rnd() * 0.15],
      ['kelp', 0.32, -0.34, rnd() * 6], driftAt(rnd, rnd() * Math.PI * 2, 0.8)],
  },
  dunes: {
    walkable: ({ rnd }) => shuffled(rnd, CORNERS).slice(0, 3).map(([sx, sz]) => ['beachGrass', sx * CORNER, sz * CORNER, rnd() * 6, 0.8 + rnd() * 0.4]),
    blocked: ({ rnd }) => [['dune', jit(rnd, 0.1), jit(rnd, 0.1), rnd() * 6, 0.9 + rnd() * 0.15], ['beachGrass', -0.36, 0.36, rnd() * 6, 1.2], ['beachGrass', 0.38, -0.36, rnd() * 6]],
  },
  shorePines: {
    // Every pine leans the same way: the wind off the sea (from the west) bends them east.
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      return [['shorePine', a[0] * 0.34, a[1] * 0.34, jit(rnd, 0.5), 0.55], ['salal', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.7]];
    },
    blocked: ({ rnd }) => [['shorePine', -0.3, -0.2, jit(rnd, 0.5), 0.95 + rnd() * 0.2], ['shorePine', 0.05, 0.28, jit(rnd, 0.5), 0.8], ['shorePine', 0.2, -0.32, jit(rnd, 0.5), 0.7],
      ['salal', 0.32, 0.3, rnd() * 6, 1.1], ['salal', -0.32, 0.34, rnd() * 6, 0.9], ['beachGrass', 0.36, -0.05, rnd() * 6]],
  },
  basalt: {
    walkable: ({ rnd }) => {
      const [a, b] = shuffled(rnd, CORNERS);
      return [['tidePool', a[0] * 0.3, a[1] * 0.3, rnd() * 6, 0.9], ['mossRock', b[0] * CORNER, b[1] * CORNER, rnd() * 6, 0.6]];
    },
    blocked: ({ rnd }) => [['basaltCols', jit(rnd, 0.15), jit(rnd, 0.15), rnd() * 6, 1.0 + rnd() * 0.2], ['talus', 0.3, 0.3, rnd() * 6, 0.7], ['basaltCols', -0.3, 0.32, rnd() * 6, 0.6]],
  },
};

// --- Typed buildings (src/core/buildings.js) ----------------------------------
// ctx adds `back`: the turn that puts a piece's back (-z) against a wall of
// this cell (or `along` when it has none), and `unit`: the cell is in a
// private room (a hotel room, a flat). Walkable cells only get something
// against a wall, leaving the floor clear to walk; blocked cells are full.
const W = -0.43;   // against the back wall (cell units)
// Walkable cells: people stand at the quarter points (±0.2) and walk in
// straight lines through them (monsters through the middle), so clutter goes
// only in the four corners, and big pieces only against a real wall of the
// cell (where no one crosses). Each corner piece stays within ~0.12 of its
// spot. `walls`: lists of wall pieces to pick from; `pool`: corner clutter.
const CORNER = 0.37;
const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// A driftwood log (props: driftLog .. driftLog4) lying along `angle`, pushed off the middle at right angles to it.
const DRIFT_KINDS = ['driftLog', 'driftLog2', 'driftLog3', 'driftLog4'];
function driftAt(rnd, angle, size = 1) {
  const d = 0.36 + rnd() * 0.08;
  return [DRIFT_KINDS[Math.floor(rnd() * DRIFT_KINDS.length)], Math.sin(angle) * d, Math.cos(angle) * d, angle, (0.65 + rnd() * 0.25) * size];
}
function shuffled(rnd, list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Pieces too long to turn freely in a corner are drawn smaller.
const LONG = new Set(['lampToppled', 'ivFallen', 'cabinetFallen', 'plantTipped']);
// Small things tucked in beside a corner's main piece.
const BITS = ['papers', 'stain', 'bottles', 'shoe', 'frameDown', 'candles', 'bookPile'];
// Knocked-over and broken things only unsettle if they're rare: each one
// stays that way 1 time in 10, otherwise it's drawn as its ordinary,
// upright self (a tipped chair is just a chair; a stain is a stack of books).
const BROKEN_CHANCE = 0.1;
const UPRIGHT = {
  chairTipped: 'chair', armchairTipped: 'armchair', tableTipped: 'table', cabinetFallen: 'dresser',
  stoolTipped: 'stool', lampToppled: 'floorLamp', tvBroken: 'tvSet', plantTipped: 'plant',
  bucketTipped: 'flowerBucket', mannequinFallen: 'mannequin', wheelchairTipped: 'wheelchair',
  ivFallen: 'ivStand', stoneTipped: 'headstone', urnTipped: 'urn', angelBroken: 'angel',
  lantern: 'lanternUp', deadFlowers: 'flowerBucket', spilled: 'boxes', stain: 'bookPile',
  shoe: 'bookPile', frameDown: 'bookPile', shovel: 'bouquet', doll: 'bookPile',
};
const calmKind = (rnd, kind) => (UPRIGHT[kind] && rnd() >= BROKEN_CHANCE ? UPRIGHT[kind] : kind);
function litter(ctx, walls, pool, bits = BITS) {
  const { rnd } = ctx;
  // A condemned building is wrecked throughout: nothing gets set upright.
  const calm = ctx.wrecked ? (r, k) => k : calmKind;
  const calmList = (r, list) => list.map(([kind, ...rest]) => [calm(r, kind), ...rest]);
  const out = [];
  if (ctx.walled && walls.length && rnd() < 0.8) out.push(...calmList(rnd, walls[Math.floor(rnd() * walls.length)]));
  const n = 3 + (rnd() < 0.5 ? 1 : 0);
  for (const [sx, sz] of shuffled(rnd, CORNERS).slice(0, n)) {
    const kind = calm(rnd, pool[Math.floor(rnd() * pool.length)]);
    const scale = LONG.has(kind) ? 0.78 + rnd() * 0.1 : 1.0 + rnd() * 0.15;
    out.push([kind, sx * CORNER + jit(rnd, 0.03), sz * CORNER + jit(rnd, 0.03), rnd() * Math.PI * 2, scale]);
    // Often something small beside it, further into the corner.
    if (rnd() < 0.4) out.push([calm(rnd, bits[Math.floor(rnd() * bits.length)]), sx * 0.43, sz * 0.43 - sz * 0.1, rnd() * Math.PI * 2, 0.8]);
  }
  return turn(out, ctx.walled ? ctx.back : ctx.along);
}
const GRAVE_CLUTTER = ['stoneTipped', 'bouquet', 'urnTipped', 'graveLantern', 'shovel', 'angelBroken', 'candles', 'bouquet'];
// Untyped indoor floor (hardwood, carpet) left walkable: the aftermath of whatever happened.
const HOUSE_CLUTTER = ['chairTipped', 'bookPile', 'lampToppled', 'boxes', 'doll', 'tvBroken', 'armchairTipped', 'tableTipped', 'cabinetFallen', 'suitcase', 'chairTipped'];
const atWall = (ctx, list) => turn(list, ctx.back);

// A path junction's lantern(s), by the shape of the junction (`mask`: N=1, E=2, S=4, W=8 sides joined to path)
// and a per-cell hash: at a T, beside the path on its closed side; at a crossing, on a corner (a hook leaning
// in over the crossing, a twin-armed post, or a pair of posts on opposite corners). Cemetery paths get stone
// lanterns. Lit: its glass burns and a halo shows. Everything stays clear of the middle and the quarter points
// where people stand.
const SIDE_DIR = { 1: [0, -1], 2: [1, 0], 4: [0, 1], 8: [-1, 0] };
const toward = (vx, vz) => Math.atan2(-vz, vx);   // the turn that points a style's +x arm along (vx, vz)
export function lanternLayout(mask, hash, cemetery) {
  const open = [1, 2, 4, 8].filter((b) => mask & b);
  const spots = [];   // [style, x, z, rot]
  if (open.length === 3) {
    const closed = [1, 2, 4, 8].find((b) => !(mask & b));
    const [ex, ez] = SIDE_DIR[closed];
    const slide = (hash & 1 ? 1 : -1) * 0.2;
    const x = ex * 0.42 + (ez ? slide : 0), z = ez * 0.42 + (ex ? slide : 0);
    const style = cemetery ? 'lanternStone' : ['lanternPost', 'lanternHook', 'lanternPost'][hash % 3];
    spots.push([style, x, z, toward(-ex, -ez)]);          // a hook reaches out over the path
  } else {
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    const [cx, cz] = corners[hash % 4];
    const at = 0.41;
    const config = cemetery ? 2 : (hash >> 2) % 3;
    if (config === 0) spots.push(['lanternHook', cx * at, cz * at, toward(-cx, -cz)]);
    else if (config === 1) spots.push(['lanternTwin', cx * at, cz * at, toward(-cz, cx)]);   // crossbar across the corner
    else {
      const style = cemetery ? 'lanternStone' : 'lanternPost';
      spots.push([style, cx * at, cz * at, 0], [style, -cx * at, -cz * at, 0]);
    }
  }
  return spots;
}
function lanternItems(spots, lit) {
  const out = [];
  for (const [style, x, z, rot] of spots) {
    out.push([style, x, z, rot], [`${style}${lit ? 'On' : 'Off'}`, x, z, rot]);
    if (lit) out.push([`${style}Halo`, x, z, rot]);
  }
  return out;
}
// A lit Creepy Mansion cell's gaslights: a pair of sconces on its wall (the side `wt` turns local -z onto), or,
// with no wall of its own, a standing gas lamp in a corner.
const SCONCE_Z = -0.5 + 0.025 + 0.004;   // just off the wall's inner face (WALL_T / 2)
function gaslightItems(wt, rnd) {
  if (wt !== null) {
    return turn([-0.28, 0.28].flatMap((x) => [['gasSconce', x, SCONCE_Z, 0], ['gasShade', x, SCONCE_Z, 0], ['gasHalo', x, SCONCE_Z, 0]]), wt);
  }
  const [sx, sz] = CORNERS[Math.floor(rnd() * 4)];
  return [['gasStandard', sx * 0.4, sz * 0.4, 0], ['gasStandardShade', sx * 0.4, sz * 0.4, 0], ['gasStandardHalo', sx * 0.4, sz * 0.4, 0]];
}
const BUILDING_VARIANTS = {
  hotel: {
    walkable: (ctx) => (ctx.unit ? litter(ctx, [[['dresser', 0, W + 0.02, 0]], [['nightstand', 0.1, W + 0.02, 0]]], ['suitcase', 'lampToppled', 'tableTipped', 'chairTipped', 'doll', 'armchairTipped'])
      : litter(ctx, [[['armchair', 0, W + 0.07, 0]], [['plant', 0, W + 0.05, 0]]], ['chairTipped', 'armchairTipped', 'plantTipped', 'suitcase', 'tableTipped', 'boxes'])),
    blocked: (ctx) => atWall(ctx, ctx.unit
      ? [['bed', -0.05, -0.28, 0], ['nightstand', 0.35, W + 0.02, 0], ['dresser', 0.05, 0.36, Math.PI]]
      : ctx.rnd() < 0.45 ? [['frontDesk', 0, -0.25, 0], ['plant', 0.4, 0.3, 0]]
        : [['sofa', 0, -0.25, 0], ['table', 0, 0.05, 0], ['armchair', -0.33, 0.3, Math.PI * 0.85], ['armchair', 0.33, 0.3, -Math.PI * 0.85]]),
  },
  apartments: {
    walkable: (ctx) => (ctx.unit ? litter(ctx, [[['armchair', 0, W + 0.07, 0]], [['dresser', 0, W + 0.02, 0]]], ['tvBroken', 'doll', 'boxes', 'cabinetFallen', 'chairTipped', 'tableTipped', 'armchairTipped'])
      : litter(ctx, [[['mailboxes', 0, W + 0.02, 0]], [['plant', 0, W + 0.05, 0]]], ['boxes', 'plantTipped', 'boxes', 'chairTipped', 'suitcase'])),
    blocked: (ctx) => atWall(ctx, ctx.unit
      ? (ctx.rnd() < 0.5 ? [['bed', -0.05, -0.28, 0], ['nightstand', 0.35, W + 0.02, 0], ['dresser', 0.05, 0.36, Math.PI]]
        : [['kitchenette', 0, W + 0.04, 0], ['table', 0, 0.12, 0], ['chair', -0.15, 0.3, Math.PI], ['sofa', 0, 0.38, Math.PI]])
      : [['mailboxes', 0, W + 0.02, 0], ['plant', 0.38, -0.1, 0], ['crate', -0.3, 0.2, 0.3, 0.6]]),
  },
  boutique: {
    walkable: (ctx) => litter(ctx, [[['rack', 0, W + 0.05, 0]], [['mannequinFallen', 0, W + 0.04, Math.PI / 2, 0.9]], [['mannequin', -0.1, W + 0.06, 0.3]]], ['shoe', 'boxes', 'papers', 'frameDown', 'shoe']),
    blocked: (ctx) => atWall(ctx, [['rack', 0, -0.3, 0], ['rack', 0, 0.05, 0], ['mannequin', -0.3, 0.35, 0.4], ['mannequin', 0.3, 0.35, -0.4], ['counter', 0, W + 0.0, 0, 0.0]].filter((p) => p[4] !== 0)),
  },
  market: {
    walkable: (ctx) => litter(ctx, [[['produce', 0, W + 0.04, 0]], [['storeShelf', 0, W + 0.04, 0]]], ['spilled', 'boxes', 'papers', 'bottles', 'spilled']),
    blocked: (ctx) => atWall(ctx, [['storeShelf', 0, -0.03, Math.PI], ['storeShelf', 0, 0.03, 0], ['produce', 0, W + 0.04, 0], ['produce', 0, 0.42, Math.PI]]),
  },
  bar: {
    walkable: (ctx) => litter(ctx, [[['cafeTable', 0, W + 0.05, 0, 0.8], ['stool', -0.12, W + 0.07, 0]], [['backBar', 0, W + 0.02, 0, 0.7]]], ['stoolTipped', 'bottles', 'chairTipped', 'stain', 'papers']),
    blocked: (ctx) => atWall(ctx, [['backBar', 0, W + 0.02, 0], ['barCounter', 0, -0.05, Math.PI], ['stool', -0.3, 0.22, 0], ['stool', 0, 0.22, 0], ['stool', 0.3, 0.22, 0]]),
  },
  library: {
    walkable: (ctx) => litter(ctx, [[['bookshelf', 0, W + 0.02, 0]]], ['bookPile', 'papers', 'chairTipped', 'lampToppled', 'candles', 'bookPile']),
    blocked: (ctx) => atWall(ctx, ctx.rnd() < 0.6
      ? [['bookshelf', 0, -0.03, Math.PI], ['bookshelf', 0, 0.03, 0], ['bookshelf', 0, W + 0.02, 0], ['bookshelf', 0, 0.45, Math.PI]]
      : [['bookshelf', 0, W + 0.02, 0], ['readingTable', 0, 0.1, 0], ['chair', -0.25, -0.1, 0], ['chair', 0.25, -0.1, 0], ['chair', -0.25, 0.3, Math.PI], ['chair', 0.25, 0.3, Math.PI]]),
  },
  curio: {
    walkable: (ctx) => litter(ctx, [[['curioCabinet', 0, W + 0.04, 0]], [['clock', 0, W + 0.03, 0]]], ['doll', 'candles', 'frameDown', 'boxes', 'tvBroken', 'doll']),
    blocked: (ctx) => atWall(ctx, [['curioCabinet', -0.2, W + 0.04, 0], ['clock', 0.3, W + 0.03, 0], ['curioCabinet', 0, 0.05, 0], ['crate', -0.3, 0.35, 0.4, 0.7], ['crate', 0.25, 0.3, -0.3, 0.6], ['armchair', 0.3, 0.05, -0.8]]),
  },
  florist: {
    walkable: (ctx) => litter(ctx, [[['flowerBucket', -0.12, W + 0.05, 0], ['flowerBucket', 0.12, W + 0.05, 1]]], ['bucketTipped', 'deadFlowers', 'plantTipped', 'papers', 'flowerBucket']),
    blocked: (ctx) => atWall(ctx, [['flowerStand', 0, -0.3, 0], ['flowerStand', 0, 0.3, Math.PI], ['flowerBucket', -0.4, 0, 0], ['flowerBucket', 0.4, 0, 1], ['counter', 0, 0.02, 0, 0.0]].filter((p) => p[4] !== 0)),
  },
  cafe: {
    walkable: (ctx) => litter(ctx, [[['cafeTable', 0, W + 0.06, 0, 0.9], ['chair', -0.12, W + 0.07, Math.PI / 2]]], ['chairTipped', 'bottles', 'papers', 'stain', 'chair']),
    blocked: (ctx) => atWall(ctx, ctx.rnd() < 0.5
      ? [['backBar', 0, W + 0.02, 0], ['counter', 0, -0.05, Math.PI], ['stool', -0.25, 0.2, 0], ['stool', 0.25, 0.2, 0]]
      : [['cafeTable', -0.22, -0.2, 0], ['cafeTable', 0.22, 0.2, 0], ...[[-0.22, -0.2], [0.22, 0.2]].flatMap(([x, z]) => [['chair', x - 0.12, z, Math.PI / 2], ['chair', x + 0.12, z, -Math.PI / 2]])]),
  },
  outdoor: {
    walkable: (ctx) => litter(ctx, [[['gearRack', 0, W + 0.04, 0]]], ['lantern', 'boxes', 'shoe', 'papers', 'lantern']),
    blocked: (ctx) => atWall(ctx, [['gearRack', 0, W + 0.04, 0], ctx.rnd() < 0.5 ? ['tent', 0, 0.12, 0.4] : ['canoe', 0, 0.12, 0]]),
  },
  funeral: {
    walkable: (ctx) => litter(ctx, [[['wreath', 0, W + 0.04, 0]], [['chairRow', 0, W + 0.05, 0, 0.9]]], ['candles', 'deadFlowers', 'chairTipped', 'frameDown', 'stain']),
    blocked: (ctx) => atWall(ctx, [['casket', 0, -0.2, 0], ['wreath', -0.38, W + 0.04, 0.3], ['wreath', 0.38, W + 0.04, -0.3], ['chairRow', 0, 0.32, Math.PI]]),
  },
  // Creepy Mansion: a dead family's house. Walkable rooms keep a grandfather
  // clock, a portrait or a sheeted chair against the wall; blocked cells are a
  // bedroom (four-poster), a music room (piano) or a parlour under dust sheets.
  mansion: {
    walkable: (ctx) => litter(ctx, [[['clock', 0, W + 0.03, 0]], [['portrait', 0, W + 0.02, 0]], [['sheeted', 0, W + 0.08, 0]],
      [['candelabra', -0.18, W + 0.04, 0], ['candelabra', 0.18, W + 0.04, 0]]],
    ['candles', 'sheeted', 'frameDown', 'doll', 'bookPile', 'chairTipped', 'lampToppled', 'candelabra'], [...BITS, 'candles']),
    blocked: (ctx) => {
      const r = ctx.rnd();
      return atWall(ctx, r < 0.4
        ? [['fourPoster', -0.02, -0.25, 0], ['nightstand', 0.4, W + 0.03, 0], ['candelabra', -0.4, -0.05, 0], ['dresser', 0.05, 0.38, Math.PI], ['clock', -0.4, 0.36, Math.PI]]
        : r < 0.7
          ? [['grandPiano', -0.08, -0.12, 0.25], ['portrait', 0.32, W + 0.02, 0], ['candelabra', 0.38, 0.05, 0], ['sheeted', 0.3, 0.33, Math.PI * 0.8], ['chair', -0.35, 0.35, 2.4]]
          : [['sheetedSofa', 0, -0.26, 0], ['table', 0, 0.04, 0], ['sheeted', -0.33, 0.3, Math.PI * 0.85], ['sheeted', 0.33, 0.3, -Math.PI * 0.85], ['portrait', -0.38, W + 0.02, 0], ['candelabra', 0.42, -0.2, 0]]);
    },
  },
  pharmacy: {
    walkable: (ctx) => litter(ctx, [[['storeShelf', 0, W + 0.04, 0]], [['pharmCounter', 0, W + 0.05, 0, 0.9]]], ['boxes', 'papers', 'bottles', 'chairTipped', 'stain']),
    blocked: (ctx) => atWall(ctx, ctx.rnd() < 0.4 ? [['pharmCounter', 0, W + 0.05, 0], ['storeShelf', 0, 0.3, Math.PI]]
      : [['storeShelf', 0, -0.03, Math.PI], ['storeShelf', 0, 0.03, 0], ['storeShelf', 0, W + 0.04, 0]]),
  },
};
// Which way a cell's furniture backs onto a wall: the turn (radians) that
// puts local -z against a walled side (a wall or window of its own, or the
// building's edge; not a door), or null if it has none. N 0, E -π/2, S π, W π/2.
const SIDE_TURN = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]];
function wallTurn(grid, i, ids) {
  const { x, y } = grid.coords(i);
  const auto = grid.autoEdges();
  const walled = SIDE_TURN.filter(([dx, dy]) => {
    const k = dx ? `v${dx > 0 ? x + 1 : x},${y}` : `h${x},${dy > 0 ? y + 1 : y}`;
    const t = grid.edges.get(k) ?? auto.get(k);
    if (t && /door/i.test(t) && t !== 'boardedDoor') return false;
    if (t) return true;
    const n = grid.inBounds(x + dx, y + dy) ? grid.index(x + dx, y + dy) : -1;
    return n < 0 || ids[n] !== ids[i];
  });
  if (!walled.length) return null;
  return walled[(x * 7 + y * 13) % walled.length][2];
}

// Which way a church cell faces, as a unit step (fx, fz) along one axis.
// A pulpit (blocked church cell) faces its congregation: the average
// direction to every pew in its church. Pews all face back along that line,
// towards their nearest pulpit, like a nave (so a pew beside the pulpit
// still faces the front, not sideways). With no pulpit, north.
function churchCells(grid, i) {
  const seen = new Set([i]);
  const order = [i];
  for (let q = 0; q < order.length; q++) {
    const { x, y } = grid.coords(order[q]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!grid.inBounds(nx, ny)) continue;
      const k = grid.index(nx, ny);
      if (!seen.has(k) && typeAt(grid, k) === 'church') { seen.add(k); order.push(k); }
    }
  }
  return order; // breadth-first from i: nearest first
}
const snapAxis = (vx, vy, fallback) => (vx === 0 && vy === 0 ? fallback
  : Math.abs(vx) >= Math.abs(vy) ? [Math.sign(vx), 0] : [0, Math.sign(vy)]);
function pulpitFacing(grid, j, cells = churchCells(grid, j)) {
  const { x: px, y: py } = grid.coords(j);
  let vx = 0, vy = 0;
  for (const k of cells) {
    if (!grid.cells[k].walkable) continue;
    const { x, y } = grid.coords(k);
    vx += x - px; vy += y - py;
  }
  return snapAxis(vx, vy, [0, 1]);
}
function churchFacing(grid, i) {
  const cells = churchCells(grid, i);
  if (!grid.cells[i].walkable) return pulpitFacing(grid, i, cells);
  const pulpit = cells.find((k) => !grid.cells[k].walkable);
  if (pulpit === undefined) return [0, -1];
  const [fx, fz] = pulpitFacing(grid, pulpit, cells);
  return [-fx, -fz];
}

// Which sides of an outdoor cell must stay clear: a neighbour that is
// indoors, a clocktower, or an edge piece (wall, door, window) between them.
function guardedSides(grid, x, y) {
  const g = { e: false, w: false, n: false, s: false };
  const wallish = (o, ex, ey) => !!grid.edgeAt(`${o}${ex},${ey}`);
  const solid = (nx, ny) => {
    if (!grid.inBounds(nx, ny)) return false;
    const n = grid.cells[grid.index(nx, ny)];
    return n.area === 'indoor' || isLandmark(n.sub);
  };
  g.e = solid(x + 1, y) || wallish('v', x + 1, y);
  g.w = solid(x - 1, y) || wallish('v', x, y);
  g.s = solid(x, y + 1) || wallish('h', x, y + 1);
  g.n = solid(x, y - 1) || wallish('h', x, y);
  return g;
}
const EDGE_PAD = 0.04; // cells kept clear of a guarded edge (walls are ~0.05 thick)
function keepInside(grid, x, y, list, reach) {
  const g = guardedSides(grid, x, y);
  if (!g.e && !g.w && !g.n && !g.s) return list;
  return list.map((p) => {
    let [kind, dx, dz, rot = 0, scale = 1, dy = 0] = p;
    let r = (reach[kind] ?? 0.2) * scale;
    // Largest reach that still fits: between two guarded edges it must fit
    // in half the cell; against one it may overhang the open side, but its
    // centre stays inside its own cell.
    const limit = (a, b) => (a && b ? 0.5 - EDGE_PAD : a || b ? 1 - EDGE_PAD : Infinity);
    const most = Math.min(limit(g.e, g.w), limit(g.n, g.s));
    if (r > most) { scale *= most / r; r = most; }
    if (g.e) dx = Math.max(-0.5, Math.min(dx, 0.5 - EDGE_PAD - r));
    if (g.w) dx = Math.min(0.5, Math.max(dx, -0.5 + EDGE_PAD + r));
    if (g.s) dz = Math.max(-0.5, Math.min(dz, 0.5 - EDGE_PAD - r));
    if (g.n) dz = Math.min(0.5, Math.max(dz, -0.5 + EDGE_PAD + r));
    return [kind, dx, dz, rot, scale, dy];
  });
}

// The van faces (fx, fz); the painted start box sits on the cell in front.
function startSpace(fx, fz) {
  const rot = Math.atan2(-fz, fx) + PARK_SKEW; // parked, very slightly askew
  // Back a touch, and over to the side the skew swings the beams away from
  // (the van's right, looking ahead).
  const x = -fx * 0.04 - fz * VAN_SHIFT, z = -fz * 0.04 + fx * VAN_SHIFT;
  // The van stands on the asphalt (lifted STREET_LIFT above the tile); the
  // flat light on the road keeps its old height, just under a bridge deck
  // ahead (level with it, the two flicker against each other).
  const d = -STREET_LIFT;
  return [
    ['van', x, z, rot], ['vanLights', x, z, rot],
    ['vanHazard', x, z, rot], ['vanBeam', x, z, rot, 1, d],
    ['vanCone', x, z, rot, 1, d],
    ['startFrame', fx, fz, 0, 1, d], ['startFill', fx, fz, 0, 1, d],
  ];
}

function ford({ along, rnd }) {
  const out = [];
  for (const t of [-0.32, 0, 0.32]) {
    const a = along === 0 ? [t, jit(rnd, 0.14)] : [jit(rnd, 0.14), t];
    out.push(['steppingStone', a[0], a[1], rnd() * 6, 0.9 + rnd() * 0.3]);
  }
  return out;
}

// --- renderer ------------------------------------------------------------------

// `onModel`: called when a pack of Blender-made pieces has arrived and replaced the code-built ones (redraw the board).
export function createProps(group, { firGeo, firMat, onModel = () => {} }) {
  const kinds = buildKinds();
  // The pieces made in Blender (render/pieceModels.js), once their pack has loaded; firs bend in the wind.
  const pieceMat = pieceMaterial(), firPieceMat = pieceMaterial();
  const plainPiece = firPieceMat.onBeforeCompile, bend = firMat.userData.bend;
  firPieceMat.onBeforeCompile = (shader) => { plainPiece(shader); bend?.(shader); };
  firPieceMat.customProgramCacheKey = () => 'pieces-fir';
  for (const mat of [pieceMat, firPieceMat]) { flickerize(mat, { part: 'emissive' }); terrainify(mat, { instance: true }); }
  const geoOf = (kind) => pieceModel(kind)?.geo ?? (kind === 'fir' ? firGeo : kinds[kind]);
  let last = null, gone = false, kept = [];
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  // Unlit, glowing materials for the start space.
  const glow = {
    vanLights: new THREE.MeshBasicMaterial({ vertexColors: true }),
    vanHazard: new THREE.MeshBasicMaterial({ color: '#ffa424' }),
    vanBeam: new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.58, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    vanCone: new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    startFill: new THREE.MeshBasicMaterial({
      color: '#ffb43a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }),
    startFrame: new THREE.MeshBasicMaterial({ color: '#ffd23a', transparent: true, opacity: 0.95 }),
  };
  // Standing water in the ground's puddles and ruts: dark, glossy enough to catch the moon and the street lamps.
  const puddleMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0 });
  terrainify(puddleMat, { instance: true });
  Object.assign(glow, { puddleWater: puddleMat, puddlesWater: puddleMat, rutsWater: puddleMat });
  // Lamps the Lit lamp brush switches on: burning glass, and a soft halo round it (both flicker at midnight).
  const flame = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
  const gasFlame = new THREE.MeshBasicMaterial({ color: '#ffc982' });
  const halo = new THREE.MeshBasicMaterial({ color: '#ffc370', transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending });
  const gasHalo = new THREE.MeshBasicMaterial({ color: '#f0a050', transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const mat of [flame, gasFlame, halo, gasHalo]) { flickerize(mat); terrainify(mat, { instance: true }); }
  for (const style of LANTERN_STYLES) { glow[`${style}On`] = flame; glow[`${style}Halo`] = halo; }
  Object.assign(glow, { gasShade: gasFlame, gasStandardShade: gasFlame, gasHalo, gasStandardHalo: gasHalo });
  // Headlight beams are lifted as a whole by the van's cell (not point by
  // point), so they stay level with the road and bridge deck instead of
  // dipping into a lowered river ahead.
  for (const k of ['vanLights', 'vanBeam', 'vanCone']) flickerize(glow[k]); // headlights flicker at midnight
  // Upright props rise as one piece with the ground at their base.
  terrainify(material, { instance: true });
  terrainify(firMat, { instance: true });
  // How far each prop reaches from its centre (cells, at scale 1), for
  // keeping it clear of neighbouring walls. Firs are scaled specially.
  const reach = {};
  const measure = (kind, geo) => {
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    reach[kind] = Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z));
  };
  for (const [kind, geo] of Object.entries(kinds)) measure(kind, geo);
  reach.fir = m(7) * 0.3;
  // The ground's water and its bank are placed as one: the same reach, so keepInside moves and shrinks them together.
  for (const [w, b] of [['puddleWater', 'puddleBank'], ['puddlesWater', 'puddlesBank'], ['rutsWater', 'rutsMud']]) reach[w] = reach[b] = Math.max(reach[w], reach[b]);
  terrainify(glow.vanCone, { centre: true });
  terrainify(glow.vanBeam, { centre: true });
  // The painted start box and glow follow the start cell only (their edges
  // would otherwise be pulled down to a lowered river next door).
  terrainify(glow.startFrame, { centre: true });
  terrainify(glow.startFill, { centre: true });
  const meshes = {};
  const tmpM = new THREE.Matrix4();
  const tmpP = new THREE.Vector3();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpC = new THREE.Color();
  const UP = new THREE.Vector3(0, 1, 0);

  // Culling chunks: a kind with lots of triangles on the board (forest firs,
  // thickets, packed cemeteries...) is drawn as one batch per CHUNK x CHUNK
  // cells instead of one for the whole board, so the renderer can skip the
  // batches that are off screen. Light kinds stay one batch (fewer draw calls).
  const CHUNK = 6;
  const CHUNK_MIN_TRIS = 20000;
  const trisPer = (kind) => { const g = geoOf(kind); return (g.index ? g.index.count : g.attributes.position.count) / 3; };

  // `key` is the kind, or kind@chunk for a chunked kind.
  function meshFor(key, kind, needed) {
    let mesh = meshes[key];
    if (mesh && mesh.instanceMatrix.count >= needed) return mesh;
    if (mesh) { group.remove(mesh); mesh.dispose(); }
    const cap = Math.max(64, Math.ceil(needed * 1.5));
    const model = pieceModel(kind);
    mesh = new THREE.InstancedMesh(geoOf(kind), model ? (kind === 'fir' ? firPieceMat : pieceMat) : kind === 'fir' ? firMat : glow[kind] ?? material, cap);
    mesh.castShadow = model ? model.cast : !glow[kind];
    if (glow[kind] && !model) mesh.renderOrder = 3;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    mesh.count = 0;
    mesh.name = key;
    meshes[key] = mesh;
    group.add(mesh);
    return mesh;
  }

  // ctx: { visible, cellToWorld(x,y), baseY(i) }
  function update(grid, ctx) {
    last = [grid, ctx];
    const placements = {}; // kind -> array of [x, y, z, rot, scale]
    if (ctx.visible) {
      const ids = buildingIds(grid);
      const units = unitRooms(grid);
      // Cluttered buildings (core/clutter.js, the Market): their pieces, by the cell each belongs to.
      const clutter = clutterOf(grid);
      const clutterIn = new Map();
      for (const it of clutter.items) (clutterIn.get(it.cell) ?? clutterIn.set(it.cell, []).get(it.cell)).push(it);
      grid.cells.forEach((c, i) => {
        const variant = VARIANTS[c.sub]?.[c.walkable || c.pond ? 'walkable' : 'blocked'];
        const { x, y } = grid.coords(i);
        let list = variant ? null : [];
        const type = c.area === 'indoor' ? typeAt(grid, i) : null;
        if (clutter.cells.has(i)) {
          list = (clutterIn.get(i) ?? []).filter((it) => it.kind).map((it) => [it.kind, it.x - (x + 0.5), it.z - (y + 0.5), it.rot, it.scale, it.y ?? 0]);
          // Its lamps, when lit (the Creepy Mansion's gaslights).
          if (BUILDING_TYPES[type]?.gaslights && ctx.lampsOn?.[i]) {
            let seed = (i * 2654435761) % 2147483647 || 1;
            list.push(...gaslightItems(wallTurn(grid, i, ids), () => ((seed = (seed * 16807) % 2147483647) / 2147483647)));
          }
        } else
        // Church: a pew facing the pulpit, or the pulpit facing the pews.
        if (type === 'church') {
          const [fx, fz] = churchFacing(grid, i);
          list = c.walkable ? turn(CORNERS.map(([sx, sz]) => ['pew', sx * 0.38, sz * 0.38, 0]), Math.atan2(fx, fz)) : [['pulpit', 0, 0, Math.atan2(fx, fz)]];
        } else if (type === 'hospital' || BUILDING_VARIANTS[type]) {
          // A typed building: its own furniture, backed onto a wall.
          let seed = (i * 2654435761) % 2147483647 || 1;
          const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          const axis = runAxis(grid, x, y, c);
          const along = axis === 'x' ? 0 : Math.PI / 2;
          const wt = wallTurn(grid, i, ids);
          const unit = !!BUILDING_TYPES[type]?.rooms && units.has(roomIds(grid)[i]);
          const v = type === 'hospital' ? VARIANTS.hospital : BUILDING_VARIANTS[type];
          const make = v[c.walkable ? 'walkable' : 'blocked'];
          list = make ? make({ rnd, along, across: along + Math.PI / 2, back: wt ?? along, walled: wt !== null, unit }) : [];
          // Its lamps, when lit (the Creepy Mansion's gaslights).
          if (BUILDING_TYPES[type]?.gaslights && ctx.lampsOn?.[i]) list = [...list, ...gaslightItems(wt, rnd)];
        } else if (c.area === 'indoor' && c.walkable && (c.sub === 'hardwood' || c.sub === 'carpet' || c.sub === 'condemned')) {
          // Plain indoor floor, walkable: things left where they fell.
          let seed = (i * 2654435761) % 2147483647 || 1;
          const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          const along = runAxis(grid, x, y, c) === 'x' ? 0 : Math.PI / 2;
          const wt = wallTurn(grid, i, ids);
          const ctx = { rnd, along, back: wt ?? along, walled: wt !== null };
          list = c.sub === 'condemned' ? VARIANTS.condemned.walkable(ctx) : rnd() < 0.8 ? litter(ctx, [], HOUSE_CLUTTER) : [];
        } else
        // Start space: the van, facing along the road.
        if (c.sub === 'start') {
          const [fx, fz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][grid.startFacing(i)];
          list = startSpace(fx, fz);
        } else if (c.bridge) {
          list = c.walkable ? [] : [['barricade', 0, 0, grid.bridgeAxis(x, y) === 'x' ? Math.PI / 2 : 0]];
        } else if (variant) {
          let seed = (i * 2654435761) % 2147483647 || 1;
          const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
          const axis = runAxis(grid, x, y, c);
          list = variant({ rnd, along: axis === 'x' ? 0 : Math.PI / 2, across: axis === 'x' ? Math.PI / 2 : 0 });
        }
        // A path junction's lantern(s): always standing, burning when its lamp is on.
        if ((c.sub === 'path' || c.sub === 'cemeteryPath') && grid.pathLanterns?.().has(i)) {
          const hash = (x * 31 + y * 17) >>> 0;
          list = [...(list ?? []), ...lanternItems(lanternLayout(pathMask(grid, x, y), hash, c.sub === 'cemeteryPath'), !!ctx.lampsOn?.[i])];
        }
        if (!list.length) return;
        // Outdoors, next to a building, a wall or the clocktower, props stay
        // inside their own cell on that side so trees and thickets never
        // poke through the neighbour's walls (big props shrink to fit).
        if (c.area === 'outdoor' && c.sub !== 'start' && !c.bridge) list = keepInside(grid, x, y, list, reach);
        const centre = ctx.cellToWorld(x, y);
        const base = ctx.baseY(i);
        for (const [kind, dx, dz, rot = 0, scale = 1, dy = 0] of list) {
          if (kept.some((s) => Math.hypot(centre.x + dx - s.x, centre.z + dz - s.z) < s.r)) continue;
          (placements[kind] ??= []).push([centre.x + dx, base + dy, centre.z + dz, rot, scale, i]);
        }
      });
    }
    askFor(Object.keys(placements));
    const batches = {}; // key -> placements
    for (const [kind, list] of Object.entries(placements)) {
      const chunked = list.length * trisPer(kind) >= CHUNK_MIN_TRIS;
      for (const pl of list) {
        let key = kind;
        if (chunked) { const { x, y } = grid.coords(pl[5]); key = `${kind}@${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`; }
        (batches[key] ??= []).push(pl);
      }
    }
    // Batches that emptied go (a chunk the forest no longer reaches).
    for (const key of Object.keys(meshes)) {
      if (!batches[key]) { group.remove(meshes[key]); meshes[key].dispose(); delete meshes[key]; }
    }
    for (const [key, list] of Object.entries(batches)) {
      const kind = key.split('@')[0];
      const mesh = meshFor(key, kind, list.length);
      list.forEach(([x, y, z, rot, scale, i], n) => {
        // Code-built firs are unit-height geometry: scale to young trees ~5-8 m.
        const s = kind === 'fir' && !pieceModel(kind)
          ? tmpS.set(m(7) * 0.3 * scale, m(7) * scale, m(7) * 0.3 * scale)
          : tmpS.setScalar(scale);
        tmpM.compose(tmpP.set(x, y, z), tmpQ.setFromAxisAngle(UP, rot), s);
        mesh.setMatrixAt(n, tmpM);
        mesh.setColorAt(n, glow[kind] ? tmpC.setScalar(1) : tmpC.setScalar(0.85 + ((i * 37 + n * 11) % 30) / 100));
      });
      mesh.count = list.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      // The terrain shader lifts props a little: keep culling on the safe side.
      mesh.boundingSphere.radius += 0.5;
    }
  }

  // Spots on the board (world, `r` round) where a clue stands: no furniture there.
  function keepClear(spots) {
    if (JSON.stringify(spots) === JSON.stringify(kept)) return;
    kept = spots;
    if (last && !gone) update(...last);
  }

  function clear() {
    gone = true;
    drop();
  }
  function drop() {
    for (const k in meshes) { group.remove(meshes[k]); meshes[k].dispose(); delete meshes[k]; }
  }

  // The Blender pieces for what's on the board: drawn afresh as each pack arrives.
  const asked = new Set();
  function askFor(list) {
    const news = new Set(list.filter((k) => !asked.has(k) && !pieceModel(k)));
    if (!news.size) return;
    for (const k of news) asked.add(k);
    wantPieces(news, () => {
      if (gone || !last) return;
      for (const kind of Object.keys(kinds)) if (pieceModel(kind) && kind !== 'fir') measure(kind, pieceModel(kind).geo);
      drop();
      update(...last);
      onModel();
    });
  }

  // Hazards blink; the painted start box pulses.
  function tick(t) {
    glow.vanHazard.color.set(Math.sin(t * 5.5) > 0 ? '#ffa424' : '#2a1804');
    glow.startFrame.opacity = 0.65 + 0.35 * Math.sin(t * 2.4);
    glow.startFill.opacity = 0.16 + 0.1 * Math.sin(t * 2.4);
  }

  // The start space's painted box is for the player (the van's own lights are the town's): not in a scene (board.js showAids).
  const showAids = (on) => { glow.startFrame.visible = glow.startFill.visible = on; };

  return { update, clear, keepClear, tick, showAids };
}

// Which way the surrounding cells run: 'x' (east-west) or 'y' (north-south).
// For roads, paths and gates that's neighbours of the same surface; for a
// walkable cemetery or a ford, walkable neighbours (where the path leads),
// with same-surface neighbours counting double.
function runAxis(grid, x, y, c) {
  const water = c.area === 'water';
  const sameRun = ['street', 'start', 'path', 'cemeteryPath'].includes(c.sub);
  const pred = (nx, ny) => {
    if (!grid.inBounds(nx, ny)) return 0;
    const n = grid.cells[grid.index(nx, ny)];
    const roadLike = (k) => k.sub === 'street' || k.sub === 'start' || k.bridge;
    if (c.sub === 'start') return roadLike(n) ? 1 : 0;
    if (sameRun) return n.sub === c.sub || (c.sub === 'street' && n.bridge) ? 1 : 0;
    // Paths and fords lead on to walkable cells, preferring the same surface.
    if (water || c.sub === 'cemetery') return n.walkable ? (n.sub === c.sub ? 2 : 1) : 0;
    return 0;
  };
  const ew = pred(x - 1, y) + pred(x + 1, y);
  const ns = pred(x, y - 1) + pred(x, y + 1);
  return ew >= ns ? 'x' : 'y';
}
