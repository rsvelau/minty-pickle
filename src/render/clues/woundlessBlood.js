// PB Blood With No Body (redesigned 2027-01-01). Somebody lay here while it spread round them, and it dried round them: there is
// a clean space in it in the shape of a person, one arm flung out. They are gone. Nothing was dragged through it, and nobody
// stepped in it. What is wrong: it still drips, out of the empty air over where they lay: where the chest was, the head, the
// open hand, as if they were up there yet, just as they lay, and there is nothing there.
//
// True of every holder (each of them has the blood, and leaves no body): no weapon, no claw, no way it went. The drops
// come from no height anyone could climb to or fly from: a little over a person's head, under any ceiling.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const W = 4.9, D = 3.9;      // metres; whoever finds it comes from +z, and the person lay across their way, their head at +x
const SIZE = 1.16, MID = [0.12, 0.3], AIR = 2.15;
// (Painted a dot at a time, and there are 200,000 of them: nothing here is worked out where it can't show.)
const len = (x, y) => Math.sqrt(x * x + y * y);
const lerp3 = (a, b, t) => { const k = clamp01(t); return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]; };

// Where they lay, in their own metres: [x0, z0, r0, x1, z1, r1], each a limb tapering from one end to the other.
const LIMBS = [
  [0.7, 0.03, 0.098, 0.79, 0.045, 0.1], [0.5, 0, 0.066, 0.64, 0.02, 0.062],                                           // head, neck
  [0.4, 0, 0.19, 0.02, 0.015, 0.15], [0.43, -0.15, 0.08, 0.43, 0.15, 0.08], [-0.05, -0.035, 0.145, -0.05, 0.05, 0.145],  // trunk, shoulders, hips
  [0.43, 0.17, 0.066, 0.53, 0.42, 0.052], [0.53, 0.42, 0.05, 0.45, 0.68, 0.034],                                      // the arm flung out
  [0.43, -0.17, 0.066, 0.2, -0.33, 0.052], [0.2, -0.33, 0.05, 0.05, -0.17, 0.036],                                     // the other, over their side
  [-0.08, 0.085, 0.092, -0.5, 0.2, 0.064], [-0.5, 0.2, 0.062, -0.89, 0.09, 0.044], [-0.9, 0.09, 0.046, -0.985, 0.19, 0.034],
  [-0.08, -0.07, 0.092, -0.52, -0.1, 0.064], [-0.52, -0.1, 0.06, -0.93, -0.16, 0.044], [-0.95, -0.16, 0.046, -1.0, -0.27, 0.034],
];
const PALM = [0.435, 0.755], HAND = [[PALM[0], 0.725, 0.043, PALM[0] - 0.004, 0.775, 0.042],
  ...[[-0.062, 0.075, 0.035], [-0.03, 0.05, 0.098], [-0.008, 0.045, 0.108], [0.016, 0.045, 0.1], [0.04, 0.035, 0.078]].map(([x, z0, z1], i) => [PALM[0] + (i ? x * 0.8 : -0.03), PALM[1] + (i ? z0 : -0.02), 0.0125, PALM[0] + x * 1.25 - (i ? 0 : 0.012), PALM[1] + z1, 0.0105])];
const limb = (x, z, [x0, z0, r0, x1, z1, r1]) => { const dx = x1 - x0, dz = z1 - z0, t = clamp01(((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)); return len(x - x0 - dx * t, z - z0 - dz * t) - mix(r0, r1, t); };
const soft = (a, b, k) => { const h = clamp01(0.5 + 0.5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h); };
// Metres from the edge of them (inside: below 0).
function lay(x, z) {
  const u = (x - MID[0]) / SIZE, v = (z - MID[1]) / SIZE;
  let d = 9; for (const l of LIMBS) d = soft(d, limb(u, v, l), 0.035);
  if (len(u - PALM[0], v - PALM[1]) < 0.3) for (const l of HAND) d = soft(d, limb(u, v, l), 0.008);
  return d * SIZE;
}
const at = ([u, v]) => [MID[0] + u * SIZE, MID[1] + v * SIZE];
// Where it drips: the chest, the open hand, the head. How wide what has come down there is.
export const DRIPS = [[...at([0.27, 0.01]), 0.1], [...at([PALM[0], PALM[1] + 0.005]), 0.026], [...at([0.755, 0.04]), 0.045]];

const NONE = { h: 0.004, blood: 0, fresh: 0, dry: 0, crack: 0, wall: 0, smear: 0, a: 0 };
function sculpt(x, z) {
  const d = lay(x, z), ragged = (fbm(x * 9, z * 9, 3) - 0.5) * 0.016 + (fbm(x * 42, z * 42, 2) - 0.5) * 0.012 * step(0.02, 0.3, Math.abs(z - DRIPS[1][1]) + Math.abs(x - DRIPS[1][0]));
  if (d > 1.9) return NONE;
  // How far in from its outer edge. It ran out in lobes, farther away from whoever comes than toward them.
  const warp = (fbm(x * 0.75 + 31, z * 0.75 + 8, 3) - 0.5) * 1.5 + (fbm(x * 2.6 + 5, z * 2.6, 2) - 0.5) * 0.3;
  const close = step(0.25, 1.15, z), pool = mix(0.9, 0.125, close) + warp * mix(1, 0.12, close) - Math.max(0, d);
  const lap = step(0.004, 0.016, d + ragged);                // (0: they lay here)
  // What has come down since, and what it threw about.
  let fresh = 0;
  DRIPS.forEach(([cx, cz, r], i) => {
    const q = len(x - cx, z - cz); if (q > r * 4.2) return;
    const a = Math.atan2(z - cz, x - cx), e = r * (0.85 + 0.4 * (noise(a * 2.2 + i * 9 + 20, 3) - 0.5) * 2 * 0.6);
    fresh = Math.max(fresh, step(e, e * 0.82, q));
    for (let k = 0; k < 13; k++) { const b = k * 2.4 + i, far = r * (1.35 + 2.4 * noise(k * 7.3, i * 5 + 1) ** 1.6), s = r * 0.16 * (0.4 + noise(k * 3.7 + 9, i) * 1.2) * (i === 1 ? 1.5 : 1); fresh = Math.max(fresh, step(s + 0.004, s - 0.002, len(x - cx - Math.cos(b) * far, z - cz - Math.sin(b) * far))); }
  });
  const edge = step(0, 0.016, pool), dry = step(0.34, 0.04, pool + (fbm(x * 5, z * 5, 2) - 0.5) * 0.16);
  // It has begun to crack where it is thin.
  const cx = x * 27, cz = z * 27; let n1 = 0, n2 = 9;
  if (dry > 0.02 && edge > 0 && lap > 0) for (let i = (n1 = 9, -1); i <= 1; i++) for (let j = -1; j <= 1; j++) { const p = Math.floor(cx) + i, q = Math.floor(cz) + j, l = len(p + noise(p * 7.1 + 0.5, q * 3.3 + 0.5) - cx, q + noise(p * 2.7 + 0.5, q * 8.9 + 0.5) - cz); if (l < n1) { n2 = n1; n1 = l; } else if (l < n2) n2 = l; }
  const crack = step(0.13, 0.03, n2 - n1) * dry * edge * lap;
  const wall = Math.exp(-(((pool - 0.035) / 0.03) ** 2)) + Math.exp(-(((d - 0.03) / 0.02) ** 2)) * (d > 0 ? 1 : 0.3);
  const blood = edge * lap, h = 0.004 + blood * (0.004 + 0.007 * Math.min(1.2, wall) - 0.002 * crack + 0.003 * (1 - dry) * fbm(x * 3, z * 3, 2)) + fresh * (1 - blood) * 0.006;
  // The straw-coloured water that parts from it, at its edge.
  const thin = step(-0.07, -0.01, pool + (fbm(x * 6 + 9, z * 6, 2) - 0.5) * 0.07) * (1 - edge) * step(-0.02, 0.03, d);
  const smear = step(-0.05, -0.004, d + ragged) * (1 - lap) * edge * fbm(x * 30, z * 9, 2);
  fresh *= 1 - blood;
  return { h, blood, fresh, dry, crack, wall, smear, a: Math.max(blood * mix(0.985, 0.93, dry), fresh * 0.96, thin * 0.35, smear * 0.6) };
}
const DEEP = lin('#190204'), RED = lin('#3d0508'), BROWN = lin('#200807'), BLACK = lin('#0b0304'), FRESH = lin('#5e0408'), STRAW = lin('#3a2417');
const CLEAR = { c: [0, 0, 0], wet: 0, a: 0 };
function surface(x, z, s) {
  if (s.a < 0.002) return CLEAR;
  const clot = fbm(x * 4 + 40, z * 4 + 11, 3), grain = noise(x * 70, z * 70);
  let c = lerp3(RED, DEEP, step(0.34, 0.6, clot) * 0.85 + 0.15 * s.wall); c = lerp3(c, BROWN, s.dry * 0.85); c = lerp3(c, BLACK, s.crack * 0.55 + 0.35 * Math.min(1, s.wall) * s.dry);
  c = c.map((n) => n * (0.85 + 0.3 * grain));
  if (s.blood < 0.5 && s.fresh > 0.02) c = FRESH; else if (s.blood < 0.5) c = lerp3(STRAW, RED, s.smear);
  return { c, wet: s.fresh > 0.3 ? 0.8 : s.blood > 0.5 ? mix(0.82, 0.22, s.dry) * (1 - 0.6 * s.crack) : 0.3, a: s.a };
}
const XS = Array.from({ length: 23 }, (_, i) => (i / 22 - 0.5) * W), ZS = Array.from({ length: 18 }, (_, i) => (i / 17 - 0.5) * D);
const CYCLE = 2.9, GATHER = 1.5, G = 9.8, FALL = Math.sqrt(2 * AIR / G), ORDER = [0, 1, 0, 2];

// A drop: round below, drawn out to a thread above.
function dropGeometry() {
  return new THREE.LatheGeometry([[0, -1], [0.55, -0.84], [0.94, -0.36], [1, 0], [0.84, 0.5], [0.45, 1.2], [0.14, 2], [0, 2.9]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
}

export const woundlessBlood = {
  full: true,      // (drawn at true size: most of its space)
  clears: () => [[0, 0, 1.35], [-1.35, 0.1, 0.8], [1.35, 0.1, 0.8], [0.6, 1.5, 0.7]],
  paint() {},
  prop(k, P, c) {
    const baked = k.bake('noBody', () => bakeRelief({ w: W, d: D, sample: sculpt, surface }));
    const hard = c.indoor || ['street', 'path', 'cemeteryPath'].includes(c.sub), mat = k.ground(reliefMaterial(baked, { shine: hard ? 0.34 : 0.2, lift: 0.3 }));
    const pool = k.lay(P, reliefGeometry(baked, { xs: XS, zs: ZS, sample: sculpt, alpha: (x, z) => sculpt(x, z).a }), mat); pool.receiveShadow = true;
    const red = () => k.ground(new THREE.MeshPhongMaterial({ color: '#7a0a10', emissive: '#3a0306', specular: '#ffd9cf', shininess: 90 }));
    const drop = k.add(P, dropGeometry(), red()); drop.castShadow = false;
    const ring = k.add(P, new THREE.RingGeometry(0.86, 1, 28).rotateX(-Math.PI / 2), k.ground(new THREE.MeshBasicMaterial({ color: '#b5323a', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -20 }))); ring.castShadow = false; ring.renderOrder = 6;
    const spray = k.add(P, new THREE.BufferGeometry(), red()); spray.castShadow = false;
    { const pos = []; for (let i = 0; i < 7; i++) { const a = i * 0.9, q = new THREE.TetrahedronGeometry(0.0065 + 0.003 * (i % 3)); q.translate(Math.cos(a), 0, Math.sin(a)); pos.push(...q.attributes.position.array); } spray.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); spray.geometry.computeVertexNormals(); }
    // (The floor under each of them, once the clue is laid on it.)
    const p = pool.geometry.attributes.position, near = DRIPS.map(([x, z]) => { let b = 0, w = 9; for (let i = 0; i < p.count; i++) { const q = len(p.getX(i) - x, p.getZ(i) - z); if (q < w) { w = q; b = i; } } return [b, p.getY(b)]; });
    const floorAt = (i) => p.getY(near[i][0]) - near[i][1] + 0.01, glow = new THREE.Color('#3a0306');
    // One drop, `age` seconds after it began to gather `up` over drip `i`; `to`: what it lands on is so far up.
    const fall = (i, age, big, to = 0, [x, z] = DRIPS[i]) => {
      const f = Math.max(0, age - GATHER), y = AIR - G / 2 * f * f, y0 = floorAt(i), down = y <= to, g = clamp01(age / GATHER), since = age - GATHER - Math.sqrt(2 * (AIR - to) / G);
      drop.visible = age > 0.02 && !down;
      // (It swells, hangs, draws out and lets go.)
      const s = big * (0.25 + 0.75 * g ** 0.6), long = f > 0 ? 1 + Math.min(1.1, f * 3) : 1 + 0.5 * step(0.7, 1, g);
      drop.position.set(x, y0 + y + (f > 0 ? 0 : -big * 0.6 * step(0.6, 1, g)), z); drop.scale.set(s / Math.sqrt(long), s * long, s / Math.sqrt(long));
      ring.visible = since > 0 && since < 0.5 && to < 0.02; spray.visible = since > 0 && since < 0.3;
      const wide = (i === 1 ? 0.03 : 0.1) * (big / 0.016) ** 0.5;
      ring.position.set(x, y0 + 0.006, z); ring.scale.setScalar(0.01 + wide * clamp01(since / 0.45) ** 0.6); ring.material.opacity = 0.75 * (1 - clamp01(since / 0.5));
      const u = clamp01(since / 0.3); spray.position.set(x, y0 + to + 0.22 * u * (1 - u), z); spray.scale.set(0.02 + 0.13 * u, 1, 0.02 + 0.13 * u);
    };
    const g = mat.userData.beat;
    // (For whoever finds it: along is ahead of them, right to their right. They stop at the hand.)
    const show = c.show = { beat: null, frame: 'trail', prints: [[-DRIPS[1][1], DRIPS[1][0]]], way: Math.PI / 2, zoom: 0, air: AIR, gather: GATHER, drips: DRIPS.map(([x, z]) => [-z, x]), close: { at: [0, 0, 0], from: [0, 0, 0] },
      // The drop falling now: over which of them, how old, and (`hand`: [along, right, up]) what it falls on instead.
      drop: null,
      light(along, right, a, high = 0) { g.uTorch.value.set(right, -along, a * 0.5); g.uLamp.value.set(0, 0.6, 0.8); drop.material.emissive.copy(glow).multiplyScalar(1 + 2.2 * high); } };
    return (t) => {
      if (show.beat !== null) { const d = show.drop; if (d) fall(d.i, d.age, d.hand ? 0.014 : 0.021, d.hand ? d.hand[2] : 0, d.hand ? [d.hand[1], -d.hand[0]] : undefined); else drop.visible = ring.visible = spray.visible = false; return; }
      g.uTorch.value.set(0.1, 0.35, 0.22); g.uLamp.value.set(-0.3, 0.4, 0.86);      // (a little light to see it by, from up there)
      const n = Math.floor(t / CYCLE); drop.material.emissive.copy(glow).multiplyScalar(1.8);
      fall(ORDER[n % 4], t - n * CYCLE, 0.034);
    };
  },
};
