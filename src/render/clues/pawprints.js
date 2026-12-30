// PA Giant Pawprints (redesigned 2026-12-29; revised the same day by the designer: no victim's tracks and no blood,
// shallower, the trail to the end of the space; it begins in the mud and fades after it). It stepped in a bit of mud:
// the first giant prints are in it, rain standing in them, none before it; past it the prints go on to the end of the
// space over bare ground, each fainter than the last.
// Beat: the last print presses itself down with nothing there to make it, water seeps into it, and it fades again.
//
// True of every holder (wolf, black dog, hellhound, a man running as an animal): a dog's print, no other sign of it.
// The mud takes the colour of the ground it lies on (GROUNDS), and runs along a street.
import * as THREE from 'three';
import { clamp01, step, mix, fbm, noise, lin, bakeRelief, reliefGeometry, reliefMaterial } from './relief.js';

const W = 8.2, D = 2.9;                    // the patch, metres (drawn at 80%: the whole length of a space)
// The trail runs along +x: [x, z, turn]. The last is the beat's.
const PAWS = [[-2.7, 0.3, 0.08], [-1.2, -0.26, -0.07], [0.3, 0.3, 0.09], [1.8, -0.24, -0.08], [3.28, 0.26, 0.05]];
const NEW = PAWS.length - 1, BIG = 1.15;
// A dog's foot in metres, pointing along +x: [x, z, half length, half width, turn]. The heel pad is three lobes.
const PADS = [[-0.13, 0, 0.13, 0.15, 0], [-0.19, -0.11, 0.09, 0.085, 0.3], [-0.19, 0.11, 0.09, 0.085, -0.3],
  [0.03, -0.235, 0.115, 0.075, -0.30], [0.03, 0.235, 0.115, 0.075, 0.30], [0.185, -0.09, 0.125, 0.078, -0.10], [0.185, 0.09, 0.125, 0.078, 0.10]];
const CLAWS = [[0.17, -0.29, 0.055, 0.02, -0.4], [0.17, 0.29, 0.055, 0.02, 0.4], [0.365, -0.115, 0.07, 0.022, -0.1], [0.365, 0.115, 0.07, 0.022, 0.1]];

// How far inside an oval: 0 at its middle, 1 on its line.
const oval = (x, z, [cx, cz, a, b, r]) => { const c = Math.cos(r), s = Math.sin(r), u = x - cx, v = z - cz; return Math.hypot((u * c + v * s) / a, (v * c - u * s) / b); };
const local = (x, z, [px, pz, r]) => { const c = Math.cos(r), s = Math.sin(r), u = x - px, v = z - pz; return [u * c + v * s, v * c - u * s]; };
const wobble = (x, z) => (noise(x * 9, z * 9) - 0.5) * 0.16;

// How thick the mud is along the trail (1 at its middle, 0 past its ends), and how much of it is still on the paws.
const MIDDLE = -1.75;
const muddy = (x) => 1 - step(0.9, 2.7, Math.abs(x - MIDDLE));
const tracked = (x) => 1 - step(-0.4, 3.9, x);

// One paw at a spot: [how far sunk 0..1, the mud squeezed up round it 0..1].
const NONE = [0, 0];
function paw(x, z, at) {
  const l = local(x, z, at), u = l[0] / BIG, v = l[1] / BIG;
  if (Math.abs(u) > 0.62 || Math.abs(v) > 0.52) return NONE;
  const w = wobble(x, z);
  let near = 9, claw = 9;
  for (const p of PADS) near = Math.min(near, oval(u, v, p));
  for (const p of CLAWS) claw = Math.min(claw, oval(u, v, p));
  near += w; claw += w;
  const sink = Math.max(1 - step(0.62, 1.08, near), 0.7 * (1 - step(0.5, 1.15, claw)));
  const lump = clamp01(noise(x * 7 + 40, z * 7) * 1.9 - 0.35);
  return [sink, Math.exp(-(((near - 1.4) / 0.32) ** 2)) * lump * (1 - sink)];
}

// The mud: above 0 in it, with tongues, and islands toward its ends.
function mud(x, z) {
  const u = Math.abs(x - MIDDLE), tongue = fbm(x * 1.1 + 5, z * 1.5 + 8, 4) - 0.5;
  const first = Math.hypot(x - PAWS[0][0] + 0.1, z - PAWS[0][1]);   // (the first print is well inside it)
  return Math.max(0.76 - Math.hypot(u / 3.0, z / 1.45), 0.92 - first * 0.85) + tongue * (0.75 + 0.15 * u);
}

const BARE = { h: 0.006, m: -1, sink: 0, fresh: 0, k: 0, a: 0 };
function sculpt(x, z, count) {
  const m = mud(x, z);
  let sink = 0, rim = 0, fresh = 0;
  for (let i = 0; i < count; i++) {
    const [s, r] = paw(x, z, PAWS[i]);
    if (s > sink) { sink = s; fresh = i === NEW ? 1 : 0; }
    if (r > rim) rim = r;
  }
  if (m <= 0 && !sink) return BARE;
  const k = tracked(x), bank = step(0, 0.45, m);
  let h = 0.006 + bank * (0.03 + 0.035 * fbm(x * 1.7, z * 1.7, 2) + 0.022 * (fbm(x * 6, z * 6, 3) - 0.5) + rim * 0.022 * k);
  h = mix(h, 0.012, sink * 0.85 * bank);
  // Mud, or past it only the wet print of a muddy foot, less of it each step.
  const edge = step(0, 0.12, W / 2 - Math.abs(x)) * step(0, 0.12, D / 2 - Math.abs(z));
  return { h, m, sink, fresh, k, a: Math.max(step(0.0, 0.4, m) * mix(0.3, 0.96, muddy(x)), step(0.05, 0.6, sink) * mix(0.38, 0.96, k)) * edge };
}

const MUD = lin('#46372a'), WET = lin('#261d15'), PALE = lin('#6b5a45'), POOL = lin('#2c3436');
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const NOTHING = { c: WET, wet: 0, a: 0 };
function surface(x, z, s, dent) {
  if (s === BARE) return NOTHING;
  const grain = fbm(x * 14, z * 14, 2);
  let c = lerp3(WET, MUD, clamp01(0.35 + grain * 0.7 - dent * 8));
  c = lerp3(c, PALE, clamp01(-dent * 24 - 0.1) * 0.6);                         // the ridges have dried a little
  const shade = (1 - 0.5 * clamp01(dent * 16)) * (0.86 + 0.28 * grain);
  c = c.map((n) => n * shade);
  // Rain stands in the prints, less of it where they are shallow. (The beat's fills by itself: reliefMaterial.)
  const pool = step(0.55, 0.95, s.sink) * mix(0.2, 1, s.k) * (1 - s.fresh);
  c = lerp3(c, POOL, pool * 0.85);
  return { c, wet: clamp01(0.2 + pool * 0.6 + (grain - 0.5) * 0.25), a: s.a };
}

const all = (x, z) => sculpt(x, z, PAWS.length), before = (x, z) => sculpt(x, z, NEW);
// The order the water seeps in; above 0 over the whole print.
const well = (x, z) => { const [s] = paw(x, z, PAWS[NEW]); return s < 0.01 ? 0 : 0.04 + 0.4 * s + 0.2 * s * noise(x * 7, z * 7); };
// What the ground is made of where it lies, as a tint on the mud (above 1: paler): wet sand on the beach, silt on a road.
const SAND = [1.45, 1.85, 2.6];
export const GROUNDS = { street: [0.95, 1.02, 1.15], beach: SAND, dunes: SAND, basalt: [0.9, 1.1, 1.4] };

export const pawprints = {
  along: true,   // it runs along a street
  paint(g, r) {
    // The damp round the mud, and flecks of it.
    for (let k = 0; k < 14; k++) {
      const x = 72 + (r() - 0.5) * 84, z = 128 + (r() - 0.5) * 46, q = 20 + r() * 20, gr = g.createRadialGradient(x, z, 0, x, z, q);
      gr.addColorStop(0, 'rgba(14,12,10,0.24)'); gr.addColorStop(1, 'rgba(14,12,10,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, z, q, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 40; k++) {
      const x = 74 + (r() + r() - 1) * 66, side = r() < 0.5 ? -1 : 1, s = 0.5 + r() * r() * 1.8;
      g.fillStyle = `rgba(26,20,15,${0.3 + r() * 0.4})`;
      g.beginPath(); g.ellipse(x, 128 + side * (30 + r() * 20), s * 1.4, s, r() * 3, 0, Math.PI * 2); g.fill();
    }
  },
  prop(k, P, c) {
    const tint = new THREE.Color(...(GROUNDS[c.sub] ?? [1, 1, 1]));
    const baked = k.bake('pawprints', () => bakeRelief({ w: W, d: D, sample: all, surface,
      beat: { x: PAWS[NEW][0], z: PAWS[NEW][1], r: 0.7, sample: before, surface, well } }));
    const mat = k.ground(reliefMaterial(baked, { tint, well: '#48433a', shine: 0.36, bare: true }));
    k.lay(P, reliefGeometry(baked, { nx: 60, nz: 24, sample: all, alpha: (x, z) => all(x, z).a }), mat).receiveShadow = true;
    const u = mat.userData.beat, K = c.size ?? 0.8;
    // (For whoever finds it: the beat's clock, and where its prints are, [along the trail, right of it], the best first; a light on it there.)
    const show = c.show = { beat: null, frame: 'trail', prints: [2, 3, 1].map((i) => [PAWS[i][0] * K, PAWS[i][1] * K]), last: [PAWS[NEW][0] * K, PAWS[NEW][1] * K],
      light(along, right, k) { u.uTorch.value.set(along / K, right / K, k); u.uLamp.value.set(-0.72, 0, 0.69); } };
    return (t) => {
      const s = show.beat ?? t % 9;                                                             // bare ground for 2 s, then:
      u.uShut.value = s < 2 ? 1 : s < 2.2 ? 1 - ((s - 2) / 0.2) ** 2 : s < 7.6 ? 0 : step(7.6, 9, s);
      u.uWell.value = s < 2.4 ? 0 : 0.45 * step(2.4, 4.8, s);
    };
  },
};
