// PA Giant Pawprints (redesigned 2026-12-29). A wallow of churned mud. Somebody ran across it: three shoeprints, then
// four fingers raked through the mud, and no more of them. The other tracks go on, in the same line, and from there
// the water standing in them is red.
// Beat: the next print sinks into the mud with nothing there to make it, blood wells up in it, and the mud closes.
//
// True of every holder (wolf, black dog, hellhound, a man running as an animal): a dog's print, no other sign of it.
// The mud takes the colour of the ground it lies on (GROUNDS), and runs along a street.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const W = 6.2, D = 3.4;                    // the patch, metres
const DEEP = 0.022;                        // the floor of a print, above the ground
// The trail runs along +x: [x, z, turn]. The last is the beat's.
const PAWS = [[-2.08, 0.5, 0.10], [-0.72, -0.04, -0.08], [0.64, 0.58, 0.10], [2.02, 0.04, -0.06]];
const SHOES = [[-2.25, -0.55, 0.12], [-1.5, -0.92, -0.04], [-0.62, -0.78, 0.16]];
const NEW = PAWS.length - 1, BIG = 1.28;
// A dog's foot in metres, pointing along +x: [x, z, half length, half width, turn]. The heel pad is three lobes.
const PADS = [[-0.13, 0, 0.13, 0.15, 0], [-0.19, -0.11, 0.09, 0.085, 0.3], [-0.19, 0.11, 0.09, 0.085, -0.3],
  [0.03, -0.235, 0.115, 0.075, -0.30], [0.03, 0.235, 0.115, 0.075, 0.30], [0.185, -0.09, 0.125, 0.078, -0.10], [0.185, 0.09, 0.125, 0.078, 0.10]];
const CLAWS = [[0.17, -0.29, 0.055, 0.02, -0.4], [0.17, 0.29, 0.055, 0.02, 0.4], [0.365, -0.115, 0.07, 0.022, -0.1], [0.365, 0.115, 0.07, 0.022, 0.1]];
const SOLE = [[0.09, 0, 0.15, 0.072, 0], [-0.12, 0, 0.075, 0.056, 0]];
const PAD_KEEP = 0.62;

// How far inside an oval: 0 at its middle, 1 on its line.
const oval = (x, z, [cx, cz, a, b, r]) => { const c = Math.cos(r), s = Math.sin(r), u = x - cx, v = z - cz; return Math.hypot((u * c + v * s) / a, (v * c - u * s) / b); };
const local = (x, z, [px, pz, r]) => { const c = Math.cos(r), s = Math.sin(r), u = x - px, v = z - pz; return [u * c + v * s, v * c - u * s]; };
const wobble = (x, z) => (noise(x * 9, z * 9) - 0.5) * 0.16;

// One paw at a spot: [how far sunk 0..1, the mud squeezed up round it 0..1, inside the whole foot 0..1].
const NONE = [0, 0, 0];
function paw(x, z, at) {
  const l = local(x, z, at), u = l[0] / BIG, v = l[1] / BIG;
  if (Math.abs(u) > 0.62 || Math.abs(v) > 0.52) return NONE;
  const w = wobble(x, z);
  let near = 9, claw = 9;
  for (const p of PADS) near = Math.min(near, oval(u, v, p));
  for (const p of CLAWS) claw = Math.min(claw, oval(u, v, p));
  near += w; claw += w;
  const sink = Math.max(1 - step(0.74, 1.05, near), 0.9 * (1 - step(0.6, 1.15, claw)));
  const foot = 1 - step(0.75, 1.08, Math.hypot((u - 0.02) / 0.36, v / 0.33) + w);
  // Squeezed up between the toes and in lumps round the foot, most where the weight rolled off it.
  const lump = clamp01(noise(x * 7 + 40, z * 7) * 1.9 - 0.35) * (0.6 + 0.4 * step(-0.3, 0.25, u));
  return [sink, Math.exp(-(((near - 1.42) / 0.3) ** 2)) * lump * (1 - sink), foot];
}
function shoe(x, z, at) {
  const l = local(x, z, at), u = l[0] / 1.25, v = l[1] / 1.25;
  if (Math.abs(u) > 0.4 || Math.abs(v) > 0.22) return [0, 0];
  const q = Math.min(...SOLE.map((p) => oval(u, v, p))) + wobble(x, z) * 0.8;
  const tread = 0.8 + 0.2 * step(-0.2, 0.3, Math.sin(u * 105));
  return [(1 - step(0.78, 1.05, q)) * tread, Math.exp(-(((q - 1.3) / 0.2) ** 2))];
}
// Four fingers, raked back through the mud from where the last shoe slid.
function fingers(x, z) {
  if (x < 0.02 || x > 1.0 || z < -1.3 || z > -0.4) return [0, 0];
  let sink = 0, rim = 0;
  for (let k = 0; k < 4; k++) {
    const x0 = 0.16 + Math.abs(k - 1.4) * 0.05, x1 = 0.93 - Math.abs(k - 1.2) * 0.08, t = clamp01((x - x0) / (x1 - x0));
    const line = -0.98 + k * 0.105 + t * (0.16 - k * 0.012) + Math.sin(t * 5 + k) * 0.012;
    const off = Math.abs(z - line) / 0.034, ends = step(x0 - 0.03, x0 + 0.05, x) * (1 - step(x1 - 0.12, x1 + 0.02, x) * 0.999);
    sink = Math.max(sink, (1 - step(0.45, 1.1, off)) * ends); rim = Math.max(rim, Math.exp(-(((off - 1.35) / 0.4) ** 2)) * ends);
  }
  return [sink, rim * (1 - sink)];
}

// The wallow's edge: 1 in the mud, 0 beyond it, with tongues running out.
function mud(x, z) {
  const r = Math.hypot(x / 3.0, z / 1.5), tongue = fbm(x * 1.1 + 5, z * 1.5 + 8, 4) - 0.5;
  let near = 9;
  for (const [px, pz] of PAWS) near = Math.min(near, Math.hypot(x - px, (z - pz) * 1.1));
  for (const [px, pz] of SHOES) near = Math.min(near, 0.2 + Math.hypot(x - px, (z - pz) * 1.4));
  return Math.max(0.86 - r, 0.62 - near * 0.8) + tongue * 0.75;   // (always mud under a print)
}
const alphaAt = (x, z, m = mud(x, z)) => step(0.02, 0.2, m) * step(0, 0.12, W / 2 - Math.abs(x)) * step(0, 0.12, D / 2 - Math.abs(z));

const BARE = { h: 0.002, m: -1, sink: 0, small: 0, red: 0, rim: 0, rake: 0 };
function sculpt(x, z, count) {
  const m = mud(x, z);
  if (m < 0) return BARE;
  const bank = step(0, 0.42, m);
  let h = 0.008 + bank * (0.08 + 0.05 * fbm(x * 1.7, z * 1.7, 2)) + bank * 0.035 * (fbm(x * 6, z * 6, 3) - 0.5);
  h += bank * 0.02 * step(0.55, 0.8, noise(x * 9 + z * 6 + 3, z * 9 - x * 6));   // clots
  let sink = 0, rim = 0, foot = 0, red = 0;
  for (let k = 0; k < count; k++) {
    const [s, r, f] = paw(x, z, PAWS[k]);
    if (s > sink) sink = s;
    if (r > rim) rim = r;
    if (f > foot) foot = f;
    if (k === 2) red = f;
  }
  let small = 0, lip = 0;
  if (z < -0.2) { for (const at of SHOES) { const [s, r] = shoe(x, z, at); small = Math.max(small, s); lip = Math.max(lip, r); } }
  const [rake, ridge] = fingers(x, z);
  small = Math.max(small, rake) * (1 - foot); lip = Math.max(lip, ridge) * (1 - foot);
  h += bank * (lip * 0.018 + rim * 0.075);
  h = mix(h, DEEP + 0.055 + (h - 0.08) * 0.6, foot * 0.55);         // the whole foot presses the mud down
  h = mix(h, DEEP, sink * PAD_KEEP + sink * sink * (1 - PAD_KEEP)); // and the pads go to the bottom
  h = mix(h, h * 0.3, small);
  return { h, m, sink, small, red, rim: Math.max(rim, lip), rake };
}

const MUD = lin('#4a3827'), WET = lin('#241a12'), PALE = lin('#8a7354'), POOL = lin('#1b2830'), BLOOD = lin('#6e060b'), DARK = lin('#2c0205');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const NOTHING = { c: WET, wet: 0, a: 0 };
function surface(x, z, s, dent) {
  if (s === BARE) return NOTHING;
  const grain = fbm(x * 14, z * 14, 2);
  let c = lerp3(WET, MUD, clamp01(0.35 + grain * 0.7 - dent * 9));
  c = lerp3(c, PALE, clamp01(-dent * 26 - 0.12) * 0.75);                        // the ridges have dried pale
  const shade = 1 - 0.72 * clamp01(dent * 17);                                 // the hollows are dark
  c = c.map((n) => n * shade * (0.86 + 0.28 * grain));
  // Water stands in the prints; from the third on, blood in it.
  const pool = step(0.55, 0.9, s.sink);
  c = lerp3(c, POOL, pool * 0.85 + step(0.6, 0.95, s.small) * 0.5);
  const smear = s.red * step(0.42, 0.7, fbm(x * 5 + 2, z * 5 + 7, 3) + s.sink * 0.4) + s.rake * 0.8 + drips(x, z);
  c = lerp3(c, lerp3(BLOOD, DARK, clamp01(grain * 0.9 - 0.1)), clamp01(smear) * 0.92);
  return { c, wet: clamp01(0.2 + pool * 0.8 + clamp01(smear) * 0.4 + (grain - 0.5) * 0.3), a: alphaAt(x, z, s.m) };
}
// Drops flung forward along the trail from where the fingers end.
const DROPS = Array.from({ length: 34 }, (_, k) => { const t = noise(k * 3.7, 1.5), q = noise(k * 5.1, 7.5) - 0.5; return [0.75 + t * 1.75, -0.55 + t * 0.55 + q * (0.35 + t), 0.012 + 0.03 * noise(k * 2.3, 4.5) ** 2 * 2]; });
function drips(x, z) {
  if (x < 0.62 || z < -0.95 || z > 0.6) return 0;
  let a = 0;
  for (const [dx, dz, r] of DROPS) { if (Math.abs(x - dx) < 0.12 && Math.abs(z - dz) < 0.08) a = Math.max(a, 1 - step(0.8, 1.15, Math.hypot((x - dx) / 1.7, z - dz) / r)); }
  return a;
}

const all = (x, z) => sculpt(x, z, PAWS.length), before = (x, z) => sculpt(x, z, NEW);
// What the ground is made of where it lies, as a tint on the mud (above 1: paler): wet sand on the beach, silt on a road.
const SAND = [1.45, 1.85, 2.6], GROUNDS = { street: [0.95, 1.02, 1.15], beach: SAND, dunes: SAND, basalt: [0.9, 1.1, 1.4] };

export const pawprints = {
  along: true,   // it runs along a street
  paint(g, r) {
    // The damp the wallow has let into the ground round it, and what was flung out of it.
    const cx = 128, cz = 128;
    for (let k = 0; k < 16; k++) {
      const x = cx + (r() - 0.5) * 150, z = cz + (r() - 0.5) * 60, q = 26 + r() * 22, gr = g.createRadialGradient(x, z, 0, x, z, q);
      gr.addColorStop(0, 'rgba(14,12,10,0.32)'); gr.addColorStop(1, 'rgba(18,13,9,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, z, q, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 70; k++) {
      const a = r() * Math.PI * 2, d = 0.82 + r() * 0.35, s = 0.6 + r() * r() * 2.6;
      g.fillStyle = `rgba(26,20,15,${0.5 + r() * 0.4})`;
      g.beginPath(); g.ellipse(cx + Math.cos(a) * 100 * d, cz + Math.sin(a) * 54 * d, s * 1.5, s, a, 0, Math.PI * 2); g.fill();
    }
  },
  prop(k, P, c) {
    const bake = () => bakeRelief({ w: W, d: D, sample: all, surface,
      beat: { x: PAWS[NEW][0], z: PAWS[NEW][1], r: 0.72, sample: before, surface, well: (x, z) => { const [s] = paw(x, z, PAWS[NEW]); return s < 0.25 ? 0 : clamp01(0.12 + s * 0.6 + 0.3 * noise(x * 7, z * 7)); } } });
    const tint = new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1]));
    const baked = k.bake('pawprints', bake);
    const mat = k.ground(reliefMaterial(baked, { tint, well: '#62050a' }));
    const mesh = k.lay(P, reliefGeometry(baked, { nx: 46, nz: 24, sample: all, alpha: alphaAt }), mat);
    mesh.receiveShadow = true;
    // Clods thrown up along the trail.
    const clods = k.clods(26, (i, r) => {
      const [px, pz] = PAWS[i % PAWS.length], a = r() * 6.28, d = 0.62 + r() * 0.35, x = px - 0.15 + Math.cos(a) * d, z = pz + Math.sin(a) * d;
      return mud(x, z) < -0.25 || Math.hypot(x - PAWS[NEW][0], z - PAWS[NEW][1]) < 0.75 ? null : { x, z, y: before(x, z).h * 0.8, s: 0.025 + r() * r() * 0.07, c: r() < 0.3 ? '#6b553c' : '#3b2b1d' };
    });
    k.lay(P, clods, k.ground(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, color: tint })));
    const u = mat.userData.beat;
    return (t) => {
      const s = t % 9;                                                             // 3 s of nothing, then:
      u.uShut.value = s < 3 ? 1 : s < 3.16 ? 1 - ((s - 3) / 0.16) ** 2 : s < 7.6 ? 0 : step(7.6, 8.9, s);   // it lands; later the mud closes
      u.uWell.value = s < 3.4 ? 0 : s < 7.4 ? step(3.4, 6.2, s) : 1 - step(7.4, 8.2, s);
    };
  },
};
