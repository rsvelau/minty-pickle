// WD Esoteric Symbols (redesigned 2027-01-02). Somebody was afraid of something, and hung a door with everything they knew: holed stones, bones and
// twigs bound in cord, each on its own nail, for years. All of it has been ripped off and lies at the foot of the door, and the salt before it has been
// swept open by a hand. In each clean place where a charm hung, a letter is chalked, in a script nobody reads.
// One was left, or is the last to go: it hangs in the middle, on its cord.
// Beat (every 13 s): with no wind, it lifts off the door, and strains on its cord, straight out into the room. Then it drops, and knocks on the wood.
//
// How it got there: a hand did this (the salt, the chalk), for what was to come in. True of every holder: what charms keep out, and what is called, or
// written awake. The charms are of no one country, and the letters of none (loops with barbs: not runes, not any alphabet); no cross, no paper talisman.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HALF_T as FACE } from '../doorSize.js';
import { parts } from './parts.js';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

// The board's leaf, in metres: u along it from the hinge, v up it (see lockedClaws.js).
const LEAF_W = 1.2, W = 2.04, D = 1.19, MID = 1.04, TAU = Math.PI * 2, EVERY = 13;
const rnd = (i, n) => noise(i * 13.7 + 0.5, n * 9.1 + 0.5), seg = (x, y, a, b, c, d) => { const p = c - a, q = d - b, t = clamp01(((x - a) * p + (y - b) * q) / (p * p + q * q)); return Math.hypot(x - a - p * t, y - b - q * t); };
// Where they hung: the middle of each, half its width and height, and whether it was a slip of cloth (0) or something round or bound (1).
const HUNG = [[0.29, 1.70, 0.10, 0.15, 1], [0.95, 1.66, 0.095, 0.17, 0], [0.27, 1.27, 0.085, 0.16, 0], [0.93, 1.25, 0.10, 0.12, 1], [0.60, 1.06, 0.105, 0.135, 1], [0.31, 0.86, 0.10, 0.12, 1], [0.60, 0.68, 0.085, 0.15, 0], [0.90, 0.60, 0.10, 0.15, 1], [0.28, 0.46, 0.09, 0.14, 0]];
const NAIL = [0.6, 1.84], HANGS = 0.5;            // the one that is left, and how far down it comes

// --- the letters --------------------------------------------------------------------------------------------------------
// Each: a loop that winds in, a tail from it, and barbs off the tail; some of them stand on their loop. [start, turns, lean of the tail, barbs]
const LETTERS = [[0.2, 1.3, 0.25, 2], [2.9, -0.7, -0.3, 1], [1.2, 0.8, -0.1, 3], [4.1, -1.4, 0.35, 2], [0.9, 1.7, 0.0, 1], [3.6, 0.75, -0.35, 3], [5.2, -1.2, 0.2, 1], [2.2, 0.7, 0.3, 2], [0.0, -1.5, -0.2, 2]].map(([a0, turns, lean, barbs], i) => {
  const lines = [], loop = []; for (let s = 0; s <= 11; s++) { const q = s / 11, a = a0 + q * turns * TAU, r = 0.55 * (1 - 0.72 * q); loop.push([Math.cos(a) * r * 1.05, 0.38 + Math.sin(a) * r * 0.95]); }
  for (let s = 1; s < loop.length; s++) lines.push([...loop[s - 1], ...loop[s]]);
  const [x, y] = loop[0], foot = [lean * 1.2, -1.0], knee = [x * 0.55 + lean * 0.3, -0.25]; lines.push([x, y, ...knee], [...knee, ...foot], [...foot, foot[0] + (lean > 0 ? -0.34 : 0.34), -0.8]);
  for (let b = 0; b < barbs; b++) { const q = (b + 0.6) / (barbs + 0.4), bx = mix(knee[0], foot[0], q), by = mix(knee[1], foot[1], q), l = 0.3 + 0.16 * rnd(i, b), side = (b + i) % 2 ? 1 : -1; lines.push([bx - side * 0.08, by + 0.03, bx + side * l * 1.25, by + 0.12], [bx + side * l * 1.25, by + 0.12, bx + side * l * 1.5, by - 0.12]); }
  // (Nothing above the loop, and not all of them the same way up: they aren't to look like little people.)
  return i % 2 ? lines.map(([p, r, n, o]) => [p, -r, n, -o]) : lines;
});
function written(u, v) {
  let m = 0, dust = 0;
  HUNG.forEach(([cu, cv, hw, hh], i) => {
    const x = (u - cu) / (hw * 1.12), y = (v - cv) / (hh * 0.92); if (Math.abs(x) > 1.4 || y > 1.5 || y < -2.4) return;
    if (y > -1.4) { let d = 9; for (const [a, b, c, e] of LETTERS[i]) d = Math.min(d, seg((u - cu), (v - cv), a * hw * 1.12, b * hh * 0.92, c * hw * 1.12, e * hh * 0.92)); m = Math.max(m, step(0.0115, 0.0065, d + 0.003 * (noise(u * 190, v * 190) - 0.5)) * (0.72 + 0.28 * step(0.25, 0.5, noise(u * 260, v * 150)))); dust = Math.max(dust, 0.13 * step(0.028, 0.008, d) * (0.4 + noise(u * 120, v * 120))); }
    // (Pressed so hard that it came off on the door below.)
    dust = Math.max(dust, 0.22 * step(1, 0.5, Math.abs(x)) * step(-2.3, -0.9, y) * step(-0.2, -0.9, y) * step(0.5, 0.75, noise(u * 90, v * 9)));
  });
  return [m, dust];
}
function clean(u, v) {      // how far inside a clean place it is, in metres (below 0: out of it)
  let best = -1, which = 0;
  HUNG.concat([[NAIL[0], 1.5, 0.085, 0.17, 1]]).forEach(([cu, cv, hw, hh, round], i) => {
    const x = Math.abs(u - cu), y = Math.abs(v - cv), d = round ? (1 - Math.hypot(x / hw, y / hh)) * hw : Math.min(hw - x, hh - y); if (d > best) { best = d; which = i; }
  });
  return [best + 0.02 * (fbm(u * 24, v * 24, 2) - 0.5), which];
}
const sculpt = (x, z) => {
  const u = LEAF_W / 2 - z, v = MID - x, [chalk, dust] = written(u, v), [d] = clean(u, v);
  // The dirt of years, thickest round the edge of what kept it off; and the wood that came away with the nails.
  const grime = step(-0.13, -0.006, d) * step(0.006, -0.004, d) * (0.45 + 0.5 * noise(u * 18, v * 7)), bare = step(-0.002, 0.01, d);
  let rip = 0; HUNG.forEach(([cu, cv, , hh], i) => { const a = (u - cu) + 0.01 * (noise(v * 60, i) - 0.5), b = v - cv - hh * 0.95; rip = Math.max(rip, step(1.05, 0.7, Math.hypot(a / (0.014 + 0.01 * rnd(i, 3)), (b + 0.015) / (0.02 + 0.022 * rnd(i, 7))) + 0.5 * (noise(u * 150, v * 20) - 0.5))); });
  const edge = step(0, 0.02, Math.min(u, LEAF_W - u));
  return { h: 0.004 - 0.003 * rip, chalk, dust, grime, bare, rip, u, v, a: clamp01(Math.max(chalk * 0.95, dust, grime * 0.72, bare * 0.26, rip * 0.95)) * edge };
};
const CHALK = lin('#e9e6da'), DIRT = lin('#120d09'), BARE = lin('#b39a78'), RAW = lin('#6e5b44');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function surface(x, z, p) {
  let c = lerp3(DIRT, BARE, p.bare); c = lerp3(c, lerp3(RAW, DIRT, 0.5 * noise(p.u * 160, p.v * 12)), p.rip); c = lerp3(c, CHALK, clamp01(Math.max(p.chalk, p.dust * 2.6)));
  return { c, wet: 0, a: p.a };
}

// --- the salt: a line of it, thick, and the middle of it swept aside ------------------------------------------------------
const FW = 1.84, FD = 0.86, LINE = -0.2;
function salt(x, z) {
  const wob = 0.03 * (fbm(x * 5, 2, 2) - 0.5), line = step(0.075, 0.018, Math.abs(z - LINE - wob) + 0.03 * (noise(x * 26, z * 26) - 0.5)) * step(0.9, 0.82, Math.abs(x));
  // The hand: four fingers and the heel of it, from the left, round and out into the room.
  const open = step(-0.37, -0.31, x) * step(0.35, 0.27, x), q = clamp01((x + 0.4) / 0.9), arc = LINE - 0.05 + 0.3 * q * q; let ridge = 0, rub = 0;
  for (let i = 0; i < 5; i++) { const c = arc + (i - 2) * 0.038 * (1 + 0.25 * q) + 0.016 * (fbm(x * 6, i * 9, 2) - 0.5) + 0.02 * (rnd(i, 80) - 0.5), wide = 0.013 + 0.007 * rnd(i, 81); rub = Math.max(rub, step(wide, wide * 0.6, Math.abs(z - c))); ridge = Math.max(ridge, step(0.011 + 0.008 * noise(x * 14, i * 4), 0.003, Math.abs(z - c - wide - 0.004)) * (0.35 + 0.9 * noise(x * 22 + i * 5, i)) * step(1.1 - 0.35 * rnd(i, 82), 0.5, q)); }
  const on = step(-0.36, -0.28, x) * step(0.5, 0.38, x), heap = step(1.05, 0.2, Math.hypot((x - 0.47) / 0.14, (z - 0.09) / 0.15) + 0.3 * (noise(x * 20, z * 20) - 0.5));
  const film = on * step(0.15, 0.08, Math.abs(z - arc)) * (0.3 + 0.5 * noise(x * 16, z * 110)) * (1 - 0.85 * rub), grains = step(0.77, 0.83, noise(x * 110, z * 110)) * step(0.55, 0.15, Math.hypot(x * 0.55, z));
  const h = Math.max(line * (1 - open), 0.55 * ridge * on, 0.9 * heap), a = Math.max(h > 0.03 ? clamp01(h * 2.2) : 0, film, grains * 0.85);
  return { h: 0.004 + 0.026 * h * (0.75 + 0.5 * noise(x * 50, z * 50)), a: clamp01(a) * step(0, 0.05, Math.min(FW / 2 - Math.abs(x), FD / 2 - Math.abs(z))) };
}
const SALT = lin('#cfcabd'), GREY = lin('#6f6a60');
const saltSurface = (x, z, p, dent) => ({ c: lerp3(SALT, GREY, clamp01(0.55 * noise(x * 9, z * 9) + dent * 26)).map((n) => n * (0.86 + 0.28 * noise(x * 140, z * 140))), wet: 0.05, a: p.a });

// --- the charms -----------------------------------------------------------------------------------------------------------
const CORD = '#6e2a20', TWIG = '#6a4e34', BONE = '#f0d9a4', STONE = '#94826a', IRON = '#5a4f49';
// The one that hangs, down from its nail (0, 0, 0).
function last() {
  const p = parts(), r = (i, n) => rnd(i, n) - 0.5;
  p.rod([0, 0, 0], [0.004, -0.2, 0], 0.0055, CORD, 4);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, c = Math.cos(a) * 0.024, d = Math.sin(a) * 0.018; p.rod([c * 1.3 + 0.02 * r(i, 1), -0.175 - 0.02 * rnd(i, 2), d], [c * 1.6 + 0.045 * r(i, 3), -0.4 - 0.05 * rnd(i, 4), d * 1.3], 0.0065, i % 3 === 1 ? BONE : TWIG, 4, 0.0045); }
  for (const y of [-0.22, -0.235, -0.3, -0.345]) p.ring(0.034, 0.0065, [0, y, 0], CORD, 7);
  p.rod([0, -0.36, 0], [0, -0.43, 0], 0.004, CORD, 3);
  // A stone with a hole through it, and two finger bones, on the ends of the cord.
  p.rod([0.035, -0.34, 0.012], [0.055, -0.455, 0.012], 0.0075, BONE, 4, 0.006); p.rod([-0.03, -0.34, 0.01], [-0.052, -0.47, 0.01], 0.0075, BONE, 4, 0.006);
  return mergeGeometries([p.done(), holed(3, 0.032, 0.017, 10).applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, -0.465, 0))]);
}
// A stone with a hole worn through it, no two the same shape; lying flat.
function holed(i, r = 0.034, thick = 0.018, seg = 8) {
  const g = new THREE.TorusGeometry(r, thick, 3, seg).toNonIndexed().applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2)), a = g.attributes.position;
  for (let k = 0; k < a.count; k++) { const q = Math.atan2(a.getZ(k), a.getX(k)), w = 0.82 + 0.5 * noise(2 + Math.cos(q) * 1.3 + i * 5, 2 + Math.sin(q) * 1.3); a.setXYZ(k, a.getX(k) * w * 1.15, a.getY(k) * (0.7 + 0.5 * w), a.getZ(k) * w); }
  g.computeVertexNormals(); g.deleteAttribute('uv');
  const n = g.attributes.normal, c = new THREE.Color(STONE), out = []; for (let k = 0; k < a.count; k++) { const l = 0.6 + 0.35 * n.getY(k) + 0.25 * noise(a.getX(k) * 90, a.getZ(k) * 90); out.push(c.r * l, c.g * l, c.b * l); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(out, 3)); return g;
}
// The others: each was much like it, and broken in its own way; lying on its side (its length along x).
function torn(i) {
  const p = parts(), r = (n) => rnd(i + 20, n) - 0.5, twigs = 3;
  for (let k = 0; k < twigs; k++) { const a = r(k) * 0.9, l = 0.07 + 0.06 * rnd(i, k + 2), x = 0.03 * r(k + 11), y = 0.008 + 0.011 * k, z = (k - 1) * 0.013; p.rod([x - Math.cos(a) * l, y, z - Math.sin(a) * l], [x + Math.cos(a) * l * 1.2, y + 0.008 * rnd(i, k), z + Math.sin(a) * l], 0.0075, TWIG, 3, 0.004); }
  // A bone in it: thin in the middle, and a knuckle at each end.
  { const a = 0.5 * r(30) + 0.4, e = [Math.cos(a) * 0.075, Math.sin(a) * 0.075]; p.rod([-e[0], 0.02, -e[1]], [e[0], 0.016, e[1]], 0.006, BONE, 3); for (const q of [-1, 1]) p.box(0.019, 0.015, 0.024, [q * e[0], 0.018, q * e[1]], [0, -a, 0], BONE); }
  // What bound it, loose now.
  p.ring(0.026, 0.007, [0.02 * r(1), 0.014, 0.01 * r(2)], CORD, 6);
  let [x, z] = [0.0, 0.02], a = r(5) * 2 + 1.5; for (let k = 0; k < 3; k++) { const X = x + 0.06 * Math.cos(a), Z = z + 0.06 * Math.sin(a); p.rod([x, 0.007, z], [X, 0.006, Z], 0.0045, CORD, 3); x = X; z = Z; a += 1.3 * r(k + 40) * 2; }
  const g = p.done(); return i % 2 ? mergeGeometries([g, holed(i).translate(x * 1.15, 0.014, z * 1.15)]) : g;
}
const LIE = [[-0.44, 0.0, 0.5], [-0.16, 0.15, 2.3], [0.13, -0.02, 4.0], [0.4, 0.25, 1.2], [-0.5, 0.33, 5.2], [0.02, 0.38, 3.1], [0.58, -0.02, 0.2]];
function heap() {
  const all = LIE.map(([x, z, a], i) => torn(i).applyMatrix4(new THREE.Matrix4().makeRotationY(a).setPosition(x, 0.002, z))), p = parts();
  for (let i = 0; i < 6; i++) { const x = (rnd(i, 51) - 0.5) * 1.1, z = 0.3 * rnd(i, 52) + 0.02, a = rnd(i, 53) * TAU; p.rod([x, 0.008, z], [x + 0.055 * Math.cos(a), 0.008, z + 0.055 * Math.sin(a)], 0.0045, IRON, 3); }
  return mergeGeometries([...all, p.done()]);
}
// What is still in the door: the nails, bent down by what was dragged off them, and an end of cord on some.
function nails(f) {
  const p = parts();
  HUNG.forEach(([u, v, , hh], i) => {
    const y = v + hh * 0.95, o = f * FACE, x = u + 0.03 * (rnd(i, 61) - 0.5), b = 0.012 + 0.03 * rnd(i, 62);
    p.rod([u, y, o], [x, y - b, o + f * 0.038], 0.005, IRON, 3);
    if (i % 3 !== 1) p.rod([x, y - b + 0.005, o + f * 0.03], [x + 0.03 * (rnd(i, 63) - 0.5), y - b - 0.06 - 0.06 * rnd(i, 64), o + f * 0.012], 0.0045, CORD, 3);
  });
  p.rod([NAIL[0], NAIL[1] + 0.008, f * FACE], [NAIL[0], NAIL[1] + 0.012, f * (FACE + 0.05)], 0.006, IRON, 4);
  return p.done();
}

export const tornWards = {
  on: 'door',
  paint() {},
  prop(k, P, c) {
    const f = c.face, baked = k.bake('tornWards', () => bakeRelief({ w: W, d: D, sample: sculpt, surface })), mat = k.ground(reliefMaterial(baked, { shine: 0.1, lift: 0.34, mirror: f < 0 }));
    const panel = k.add(c.leaf, reliefGeometry(baked, { nx: 2, nz: 2, sample: () => ({ h: 0.004 }), alpha: () => 1, mirror: f < 0 }), mat, LEAF_W / 2, MID, f * FACE);
    panel.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, f), new THREE.Vector3(-f, 0, 0)));
    panel.castShadow = false; panel.receiveShadow = true; panel.renderOrder = 3;
    const poured = k.bake('tornWardsSalt', () => bakeRelief({ w: FW, d: FD, sample: salt, surface: saltSurface })), white = k.ground(reliefMaterial(poured, { shine: 0.1, lift: 0.4 }));
    k.lay(k.group(P, 0, 0, 0.66), reliefGeometry(poured, { nx: 16, nz: 7, sample: (x, z) => ({ h: 0.4 * salt(x, z).h }), alpha: (x, z) => salt(x, z).a }), white).receiveShadow = true;
    const made = k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#2c2620', emissiveIntensity: 0.4 }));
    k.lay(k.group(P, 0, 0, 0.62), heap(), made).castShadow = true;
    k.add(c.leaf, nails(f), made).castShadow = false;
    const pivot = k.group(c.leaf, NAIL[0], NAIL[1], f * (FACE + 0.045)), ward = k.add(pivot, last(), made); ward.castShadow = true;
    const u = mat.userData.beat, w = white.userData.beat;
    // (For whoever finds it, across the leaf's face and up: `hand` the one that hangs; `nail` what it hangs from, `long` its length. `lift`, radians: how far off
    // the door it has risen; `aside`: turned toward the hinge; `shake`: how hard it strains.)
    const show = c.show = { beat: null, frame: 'leaf', hand: [f * (NAIL[0] - LEAF_W / 2), 1.44], nail: NAIL[1], long: HANGS, reach: LEAF_W / 2, out: FACE, side: f, indoor: !!c.indoor, lift: 0, aside: 0, shake: 0, zoom: 0, close: { at: [0, 1.2, 0.2], from: [-1.3, 1.6, 2.2] },
      light(x, y, a) { u.uTorch.value.set(MID - y, -f * x, a); u.uLamp.value.set(0.35, 0.5, 0.8); w.uTorch.value.set(0, 0, 0); made.emissiveIntensity = 0.9; },
      lightFloor(x, out, a) { w.uTorch.value.set(x, out - 0.66, a); w.uLamp.value.set(0, 0.5, 0.86); } };
    return (t) => {
      if (show.beat === null) {
        const s = t % EVERY, off = s - 10.2;
        Object.assign(show, { lift: off < 0 ? 1.3 * step(6.8, 8.4, s) : wardFalls(off, 1.3), aside: 0, shake: step(8, 8.5, s) * (off < 0 ? 1 : 0) });
        u.uTorch.value.z = w.uTorch.value.z = 0; made.emissiveIntensity = 0.4;
      }
      pivot.rotation.set(-f * (show.lift + 0.03 * show.shake * Math.sin(t * 37)), -f * show.aside * Math.min(1, show.lift), 0.03 * show.shake * Math.sin(t * 29 + 1));
    };
  },
};
// It drops, and knocks: twice, the second time hardly. `s` seconds since; from `high`.
export function wardFalls(s, high) {
  const T = 0.3; if (s < T) return high * (1 - (s / T) ** 2);
  const a = (s - T) / 0.34, b = (s - T - 0.34) / 0.22; return a < 1 ? 0.34 * 4 * a * (1 - a) : b < 1 ? 0.1 * 4 * b * (1 - b) : 0;
}
