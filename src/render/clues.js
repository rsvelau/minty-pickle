// The 29 Observations on the board (the evidence realignment, 2026-12-17): placeholder assets until the Blender
// models come. docs/EVIDENCE_ART.md holds the paint notes each one follows.
//
// Each clue is an ordinary thing with one wrong detail, and the wrong detail is what moves:
//   paint(g, r)  the ground stain, drawn once into a 256 px canvas (centre = cell centre; about 40 px a metre)
//   glow         the stain glows (additive) rather than darkens the ground
//   prop(k, P)   builds the 3D piece into P, a group in metres with its origin on the ground at the cell's
//                centre (k: the kit below); returns tick(t), the wrong beat, called every frame with seconds
// One picture for every holder: nothing here may differ by monster (the picture would name it).
import * as THREE from 'three';
import { METERS_PER_CELL } from '../core/scale.js';

const S = 256;
const TAU = Math.PI * 2;
const GROUND = 0.1;                                 // flat props sit just above the ground stain
const NIGHT_LIFT = 0.3;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const wave = (t, period, from, to) => clamp01(((t % period) - from) / (to - from));   // 0→1 over [from, to] of each period
const smooth = (x) => x * x * (3 - 2 * x);

// --- shared paint helpers -------------------------------------------------------------------------------------
function blob(g, x, y, r, rnd, n = 14) {
  g.beginPath();
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * TAU, rr = r * (0.75 + rnd() * 0.45);
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (k) g.lineTo(px, py); else g.moveTo(px, py);
  }
  g.closePath(); g.fill();
}
function soft(g, x, y, r, colour, a0 = 0.6) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, colour.replace('A', a0)); gr.addColorStop(1, colour.replace('A', 0));
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
}
function specks(g, rnd, n, colour, x0 = 20, y0 = 20, w = 216, h = 216, s = 3) {
  g.fillStyle = colour;
  for (let k = 0; k < n; k++) { g.beginPath(); g.arc(x0 + rnd() * w, y0 + rnd() * h, 0.8 + rnd() * s, 0, TAU); g.fill(); }
}
function paw(g, x, y, s, a) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.ellipse(0, 4 * s, 9 * s, 8 * s, 0, 0, TAU); g.fill();
  for (const [tx, ty] of [[-9, -6], [-3.5, -11], [3.5, -11], [9, -6]]) { g.beginPath(); g.ellipse(tx * s, ty * s, 3.2 * s, 4.2 * s, 0, 0, TAU); g.fill(); }
  g.restore();
}
function hoof(g, x, y, s, a) {
  g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 4 * s; g.lineCap = 'round';
  g.beginPath(); g.arc(0, 0, 7 * s, Math.PI * 0.15, Math.PI * 0.85, true); g.stroke();
  g.restore();
}

// --- the kit: materials, shapes and textures, all in metres ----------------------------------------------------
export function createClueKit(terrainify = () => {}) {
  const cache = new Map();
  // Night readability: every lit piece carries a little of its own colour as glow, so a clue still reads on a dark
  // street (the board's night is much darker than a daylit model).
  const tf = (mat) => {
    if (mat.emissive && mat.color && !mat.map) mat.emissive.copy(mat.color).multiplyScalar(NIGHT_LIFT);
    terrainify(mat, { instance: true });
    return mat;
  };
  const k = {
    lit(c, o = {}) {
      const key = `l${c}${JSON.stringify(o)}`;
      if (!cache.has(key)) cache.set(key, tf(new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o })));
      return cache.get(key);
    },
    // A material of its own (for one that fades, glows or changes): never shared.
    own(c, o = {}) { return tf(new THREE.MeshLambertMaterial({ color: c, flatShading: true, transparent: true, ...o })); },
    glow(c, opacity = 1) {
      return tf(new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
    },
    flat(c, o = {}) { return tf(new THREE.MeshBasicMaterial({ color: c, ...o })); },
    texMat(tex, o = {}) {
      return tf(new THREE.MeshLambertMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, alphaTest: 0.05, ...o }));
    },
    tex(name, w, h, draw) {
      const key = `t${name}`;
      if (!cache.has(key)) {
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        cache.set(key, t);
      }
      return cache.get(key);
    },
    add(par, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = !mat.transparent;
      par.add(o); return o;
    },
    // A box standing on y (its base), like the Lair props.
    box(par, mat, w, h, d, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const o = k.add(par, new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
      o.geometry.translate(0, h / 2, 0); return o;
    },
    cyl(par, mat, rt, rb, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, seg = 10) {
      const o = k.add(par, new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
      o.geometry.translate(0, h / 2, 0); return o;
    },
    ball(par, mat, r, x = 0, y = 0, z = 0, detail = 1) { return k.add(par, new THREE.IcosahedronGeometry(r, detail), mat, x, y, z); },
    plane(par, mat, w, h, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return k.add(par, new THREE.PlaneGeometry(w, h), mat, x, y, z, rx, ry, rz); },
    tube(par, mat, pts, r, seg = 24) {
      const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
      return k.add(par, new THREE.TubeGeometry(curve, seg, r, 6, false), mat);
    },
    group(par, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g); return g; },
    // A glowing point: a bright core and a soft halo (both fade together through .set(a)).
    orb(par, colour, r, x, y, z) {
      const core = k.ball(par, k.glow(colour, 1), r, x, y, z, 1);
      const halo = k.ball(core, k.glow(colour, 0.28), r * 2.6, 0, 0, 0, 1);
      return { core, halo, set(a) { core.material.opacity = a; halo.material.opacity = 0.28 * a; } };
    },
    // A doorway: two posts and a lintel; the opening is w × h, facing +z. Returns the group.
    frame(par, x = 0, z = 0, ry = 0, w = 1.1, h = 2.2, wood = '#4a3020') {
      const g = k.group(par, x, 0, z, ry), m = k.lit(wood);
      k.box(g, m, 0.14, h + 0.14, 0.18, -w / 2 - 0.07, 0, 0);
      k.box(g, m, 0.14, h + 0.14, 0.18, w / 2 + 0.07, 0, 0);
      k.box(g, m, w + 0.28, 0.14, 0.18, 0, h, 0);
      return g;
    },
    // A door hung in a frame, swinging on its left edge: returns the door's pivot group.
    door(par, w = 1.1, h = 2.2, colour = '#5a3a24') {
      const pivot = k.group(par, -w / 2, 0, 0);
      k.box(pivot, k.lit(colour), w - 0.02, h - 0.02, 0.07, w / 2, 0.01, 0);
      k.box(pivot, k.lit('#2e2118'), w - 0.3, 0.06, 0.08, w / 2, h * 0.3, 0);   // panel rails
      k.box(pivot, k.lit('#2e2118'), w - 0.3, 0.06, 0.08, w / 2, h * 0.7, 0);
      return pivot;
    },
    // A plain wall piece standing on the ground, facing +z.
    wall(par, w, h, x = 0, z = 0, ry = 0, colour = '#8d8577') { return k.box(par, k.lit(colour), w, h, 0.18, x, 0, z, 0, ry); },
  };
  return k;
}

// --- the clues ------------------------------------------------------------------------------------------------
export const CLUES = {
  // PA Pawprints Too Large: a dog's prints the size of dinner plates, stride far too long. Beat: the next print
  // presses into the mud with nothing there to make it, one after another.
  pawprints: {
    paint(g, r) {
      soft(g, 128, 128, 120, 'rgba(40,28,16,A)', 0.45);
      g.fillStyle = 'rgba(70,50,30,0.5)';
      for (let k = 0; k < 5; k++) paw(g, 70 + k * 30 + (k % 2) * 14, 220 - k * 46, 1.5, 0.35);
      specks(g, r, 40, 'rgba(30,20,10,0.5)');
    },
    prop(k, P) {
      const prints = [];
      for (let i = 0; i < 5; i++) {
        const mat = k.own('#3e2c1a', { opacity: 0 });
        const g = k.group(P, -1.3 + i * 0.6 + (i % 2) * 0.35, GROUND, 2.4 - i * 1.15, 0.35);
        k.cyl(g, mat, 0.26, 0.3, 0.03, 0, 0, 0.06, 0, 0, 0, 12);
        for (const [tx, tz] of [[-0.26, -0.16], [-0.1, -0.32], [0.1, -0.32], [0.26, -0.16]]) k.cyl(g, mat, 0.09, 0.1, 0.03, tx, 0, tz, 0, 0, 0, 8);
        prints.push({ g, mat });
      }
      return (t) => prints.forEach(({ g, mat }, i) => {
        const a = wave(t, 7, i * 0.9, i * 0.9 + 0.25), out = wave(t, 7, 6, 6.8);
        mat.opacity = 0.92 * smooth(a) * (1 - out);
        g.position.y = GROUND - 0.04 * smooth(a);
      });
    },
  },

  // CM Claw Marks in a Locked Room: gouges on the inside of a door, the bolt still shot. Beat: the locked door
  // shudders in its frame, struck from the side the bolt is on.
  lockedClaws: {
    paint(g, r) {
      g.fillStyle = 'rgba(200,170,120,0.7)';
      for (let k = 0; k < 26; k++) { g.save(); g.translate(100 + r() * 60, 120 + r() * 50); g.rotate(r() * 6.3); g.fillRect(-6, -1, 12, 2); g.restore(); }
      soft(g, 128, 128, 90, 'rgba(20,14,10,A)', 0.4);
    },
    prop(k, P) {
      k.frame(P, 0, 0, 0);
      const door = k.door(P);
      const gouge = k.lit('#1a0f08');
      for (const [ox, oy] of [[0.2, 1.1], [0.55, 1.45]]) {
        for (let c = 0; c < 4; c++) k.box(door, gouge, 0.035, 0.75, 0.02, ox + c * 0.075, oy - 0.35, 0.045, 0, 0, -0.35);
      }
      k.box(door, k.lit('#9c7a34'), 0.32, 0.07, 0.06, 0.95, 1.05, 0.06);   // the bolt, shot home
      k.box(P, k.lit('#9c7a34'), 0.1, 0.12, 0.08, 0.6, 1.02, 0.07);           // its keeper on the frame
      return (t) => {
        const s = t % 4.2;
        door.rotation.y = s > 3.6 ? Math.sin(s * 60) * 0.025 * (4.2 - s) / 0.6 : 0;
      };
    },
  },

  // GL Glass Broken Outward: a window smashed, every shard lying outside. Beat: one shard after another catches
  // the light, all of them on the outer side.
  glassOut: {
    paint(g, r) {
      soft(g, 128, 175, 85, 'rgba(160,200,230,A)', 0.25);
      g.fillStyle = 'rgba(210,235,255,0.65)';
      for (let k = 0; k < 40; k++) { const x = 60 + r() * 136, y = 140 + r() * 90; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 * r(), y + 4); g.lineTo(x - 3, y + 6 * r()); g.fill(); }
    },
    prop(k, P) {
      const wall = k.lit('#8d8577');
      k.box(P, wall, 0.75, 2.4, 0.2, -0.95, 0, 0); k.box(P, wall, 0.75, 2.4, 0.2, 0.95, 0, 0);
      k.box(P, wall, 1.15, 0.9, 0.2, 0, 0, 0); k.box(P, wall, 1.15, 0.5, 0.2, 0, 1.9, 0);
      k.frame(P, 0, 0.02, 0, 1.0, 1.0, '#3a2a1a').position.y = 0.9;
      const glass = (mat, pts) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); geo.computeVertexNormals();
        return k.add(P, geo, mat);
      };
      const pane = k.own('#a8d0ea', { opacity: 0.55, side: THREE.DoubleSide });
      glass(pane, [[-0.5, 0.9, 0], [-0.5, 1.6, 0], [-0.2, 1.15, 0]]);   // jagged teeth left in the frame
      glass(pane, [[0.5, 1.9, 0], [0.5, 1.2, 0], [0.15, 1.75, 0]]);
      const shards = [];
      for (let i = 0; i < 14; i++) {
        const mat = k.own('#bfe0f5', { opacity: 0.8, side: THREE.DoubleSide, emissive: '#000000' });
        const x = -1.2 + Math.sin(i * 7.3) * 1.2 + i * 0.08, z = 0.5 + (i * 0.37) % 1.9, s = 0.12 + (i % 4) * 0.05;
        shards.push(glass(mat, [[x, GROUND, z], [x + s, GROUND + 0.01, z + s * 0.4], [x + s * 0.3, GROUND, z + s]]));
      }
      return (t) => shards.forEach((sh, i) => {
        const a = Math.max(0, 1 - Math.abs(((t * 0.9 + i * 0.53) % 4) - 0.3) * 3);
        sh.material.emissive.setRGB(0.2 + a * 0.7, 0.25 + a * 0.7, 0.3 + a * 0.7);
      });
    },
  },

  // EY Eyeshine That Isn't Animal: eyes in a dark doorway, too high, that never blink. Beat: they hold the
  // flashlight's glint and drift, slowly, to keep you in view.
  eyeshine: {
    paint(g) {
      const gr = g.createLinearGradient(128, 128, 128, 250);
      gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(96, 128); g.lineTo(160, 128); g.lineTo(200, 250); g.lineTo(56, 250); g.fill();
    },
    prop(k, P) {
      const wall = k.lit('#7d766a');
      k.box(P, wall, 1.0, 2.6, 0.2, -1.05, 0, 0); k.box(P, wall, 1.0, 2.6, 0.2, 1.05, 0, 0); k.box(P, wall, 1.1, 0.4, 0.2, 0, 2.2, 0);
      k.frame(P, 0, 0.02);
      k.plane(P, k.flat('#020202'), 1.1, 2.2, 0, 1.1, 0.01);
      const eyes = k.group(P, 0, 2.0, 0.05);
      const pair = [k.orb(eyes, '#d8ff70', 0.045, -0.09, 0, 0), k.orb(eyes, '#d8ff70', 0.045, 0.09, 0, 0)];
      return (t) => {
        eyes.position.x = Math.sin(t * 0.35) * 0.22;
        const catchLight = 0.55 + 0.45 * Math.max(0, Math.sin(t * 1.3)) ** 6;
        pair.forEach((o) => o.set(catchLight));
      };
    },
  },

  // CK Every Clock Stopped: a tall clock stopped, the mirror beside it draped in black, as for a death. Beat: the
  // second hand tries to move on, and falls back to the same minute.
  stoppedClocks: {
    paint(g, r) {
      g.fillStyle = 'rgba(50,20,18,0.5)'; g.fillRect(70, 96, 116, 70);
      specks(g, r, 30, 'rgba(180,170,150,0.25)', 60, 70, 136, 116, 1.5);
    },
    prop(k, P) {
      const wood = k.lit('#3b2416'), clock = k.group(P, -0.55, 0, 0);
      k.box(clock, wood, 0.55, 1.5, 0.38); k.box(clock, wood, 0.65, 0.55, 0.42, 0, 1.5); k.box(clock, wood, 0.7, 0.1, 0.45, 0, 2.05);
      k.cyl(clock, k.lit('#e6dcc0'), 0.2, 0.2, 0.02, 0, 1.78, 0.21, Math.PI / 2, 0, 0, 20);
      const hand = (len, w, a, c = '#111') => { const h = k.box(clock, k.lit(c), w, len, 0.01, 0, 0, 0.235); h.position.y = 1.78; h.rotation.z = a; return h; };
      hand(0.11, 0.025, -2.2); hand(0.17, 0.018, -1.05);
      const second = hand(0.18, 0.008, 0.5, '#8a1010');
      k.box(clock, k.own('#9fc0d0', { opacity: 0.25 }), 0.3, 0.9, 0.02, 0, 0.35, 0.2);
      k.cyl(clock, k.lit('#b08a3a'), 0.007, 0.007, 0.6, 0, 0.55, 0.15); k.cyl(clock, k.lit('#b08a3a'), 0.09, 0.09, 0.015, 0, 0.5, 0.15, Math.PI / 2, 0, 0, 14);
      const mirror = k.group(P, 0.75, 0, 0.05);
      k.box(mirror, k.lit('#6d5a2a'), 0.08, 1.1, 0.08, -0.35); k.box(mirror, k.lit('#6d5a2a'), 0.08, 1.1, 0.08, 0.35);
      k.box(mirror, k.lit('#6d5a2a'), 0.8, 1.0, 0.06, 0, 1.0);
      k.box(mirror, k.lit('#0c0c10'), 0.95, 0.95, 0.04, 0, 1.05, 0.06);   // the black crape over it
      k.box(mirror, k.lit('#0c0c10'), 0.95, 0.4, 0.02, 0, 0.7, 0.08, -0.15);
      return (t) => { const s = t % 4; second.rotation.z = 0.5 - (s < 0.12 ? s / 0.12 : s < 0.35 ? 1 - (s - 0.12) / 0.23 : 0) * 0.1; };
    },
  },

  // WT Drag Marks to the Water: two heel furrows down to the water's edge, none coming back. Beat: rings spread on
  // the water where the marks end, as if something just went under.
  dragMarks: {
    paint(g, r) {
      g.fillStyle = 'rgba(20,40,52,0.85)'; blob(g, 200, 128, 58, r, 18);
      g.strokeStyle = 'rgba(30,20,12,0.85)'; g.lineCap = 'round';
      for (const dy of [-9, 9]) {
        g.lineWidth = 7; g.beginPath(); g.moveTo(30, 118 + dy); g.bezierCurveTo(80, 110 + dy, 120, 140 + dy, 160, 126 + dy); g.stroke();
      }
      specks(g, r, 30, 'rgba(40,28,16,0.55)', 30, 95, 130, 60, 2);
    },
    prop(k, P) {
      k.add(P, new THREE.CircleGeometry(1.35, 20), k.own('#173040', { opacity: 0.85, side: THREE.DoubleSide }), 2.0, GROUND + 0.01, 0, -Math.PI / 2);
      const mud = k.lit('#2e2014');
      for (const dz of [-0.24, 0.24]) for (let i = 0; i < 6; i++) k.box(P, mud, 0.38, 0.05, 0.07, -2.4 + i * 0.55, GROUND, dz + Math.sin(i) * 0.05, 0, Math.sin(i) * 0.1);
      const rings = [0, 1, 2].map(() => k.add(P, new THREE.RingGeometry(0.9, 1, 28), k.glow('#9cc8dc', 0), 1.35, GROUND + 0.03, 0, -Math.PI / 2));
      return (t) => rings.forEach((rg, i) => {
        const a = ((t * 0.45 + i / 3) % 1);
        rg.scale.setScalar(0.1 + a * 0.9); rg.material.opacity = 0.7 * (1 - a);
      });
    },
  },

  // OF Offerings Licked Clean: a bowl left for the dead or the spirits, licked down to the glaze, its rim gnawed.
  // Beat: the bowl rocks on its foot, as if just set down by whatever emptied it; the candle gutters.
  lickedBowl: {
    paint(g, r) {
      soft(g, 128, 128, 70, 'rgba(60,50,30,A)', 0.35);
      specks(g, r, 26, 'rgba(235,225,200,0.6)', 70, 70, 116, 116, 1.2);
    },
    prop(k, P) {
      k.box(P, k.lit('#6e6a62'), 1.0, 0.35, 0.7);
      const bowl = k.group(P, -0.1, 0.35, 0);
      const pts = [[0, 0], [0.12, 0], [0.13, 0.03], [0.2, 0.06], [0.27, 0.14], [0.3, 0.2], [0.28, 0.2], [0.25, 0.15], [0.18, 0.08], [0, 0.07]];
      k.add(bowl, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 18), k.lit('#f1ede2', { side: THREE.DoubleSide }));
      for (let i = 0; i < 5; i++) { const a = i * 0.7 + 0.4; k.box(bowl, k.lit('#2a2018'), 0.04, 0.04, 0.03, Math.cos(a) * 0.29, 0.17, Math.sin(a) * 0.29, 0, -a); }
      k.cyl(P, k.lit('#e8e0c8'), 0.05, 0.05, 0.12, 0.35, 0.35, 0.15, 0, 0, 0, 10);
      const flame = k.orb(P, '#ffb050', 0.03, 0.35, 0.52, 0.15);
      return (t) => {
        const s = t % 5; bowl.rotation.z = s < 1.6 ? Math.sin(s * 9) * 0.12 * (1 - s / 1.6) : 0;
        flame.set(0.7 + 0.3 * Math.sin(t * 13) * Math.sin(t * 7.1));
      };
    },
  },

  // HL A Hollow Shape: a human form under a sheet that weighs almost nothing. Beat: the sheet sinks flat, empty,
  // and slowly fills out again.
  hollowShape: {
    paint(g) { soft(g, 128, 128, 105, 'rgba(10,10,14,A)', 0.5); },
    prop(k, P) {
      const wood = k.lit('#4a3322');
      k.box(P, wood, 2.3, 0.3, 1.0, 0, 0, 0); k.box(P, k.lit('#cfc6b0'), 2.2, 0.12, 0.92, 0, 0.3, 0);
      const form = k.group(P, 0, 0.42, 0), cloth = k.lit('#ece8de');
      const body = k.add(form, new THREE.CapsuleGeometry(0.26, 1.2, 4, 10), cloth, 0.1, 0.05, 0, 0, 0, Math.PI / 2);
      body.scale.set(1, 1, 0.55);
      k.ball(form, cloth, 0.2, -0.9, 0.08, 0);
      k.box(form, cloth, 2.25, 0.02, 1.0, 0, -0.02, 0);
      return (t) => {
        const s = t % 9, a = s < 4 ? 0 : s < 6 ? smooth((s - 4) / 2) : s < 7 ? 1 : 1 - smooth((s - 7) / 2);
        form.scale.y = 1 - 0.8 * a;
      };
    },
  },

  // IR Mirrors Turned to the Wall: every mirror turned round, its hook scratched. Beat: one swings on its nail, as
  // if just turned.
  turnedMirrors: {
    paint(g, r) {
      g.strokeStyle = 'rgba(210,200,180,0.5)'; g.lineWidth = 1.2;
      for (let k = 0; k < 14; k++) { const x = 70 + r() * 116, y = 110 + r() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 * r(), y + 8); g.stroke(); }
    },
    prop(k, P) {
      k.wall(P, 2.8, 2.4, 0, -0.1);
      const back = k.lit('#6a4c30'), gilt = k.lit('#a88a3c'), scratch = k.lit('#d8cbb0');
      const hang = (x, y, w, h) => {
        const g = k.group(P, x, y, 0.02);
        k.box(g, gilt, w + 0.1, h + 0.1, 0.05, 0, -h - 0.05, 0);
        k.box(g, back, w, h, 0.03, 0, -h, 0.04);                                       // the backing board
        k.box(g, k.lit('#d8ccb0'), w * 0.4, h * 0.18, 0.01, w * 0.15, -h * 0.55, 0.075);   // a framer's label
        k.tube(g, k.lit('#8a8a8a'), [[-w * 0.4, -h * 0.2, 0.07], [0, -0.02, 0.07], [w * 0.4, -h * 0.2, 0.07]], 0.008, 8);   // the wire
        k.cyl(P, k.lit('#555'), 0.012, 0.012, 0.08, x, y + 0.02, 0.02, Math.PI / 2);
        for (let i = 0; i < 4; i++) k.box(P, scratch, 0.012, 0.18, 0.005, x - 0.08 + i * 0.05, y - 0.05, 0.005, 0, 0, 0.4 - i * 0.25);
        return g;
      };
      hang(-0.7, 2.0, 0.6, 0.85);
      const swinging = hang(0.65, 2.1, 0.5, 0.7);
      return (t) => { const s = t % 6; swinging.rotation.z = Math.sin(s * 4) * 0.2 * Math.exp(-s * 0.9); };
    },
  },

  // GS Grave Soil Indoors: churchyard earth trailed across the floor and up the stairs, a coffin splinter in it.
  // Beat: a clod tumbles down a step, dropped from above by nothing.
  graveSoil: {
    paint(g, r) {
      g.fillStyle = 'rgba(32,22,14,0.7)';
      for (let k = 0; k < 16; k++) blob(g, 40 + k * 10 + r() * 10, 200 - k * 6 + r() * 14, 5 + r() * 8, r, 8);
      specks(g, r, 60, 'rgba(25,18,10,0.6)', 30, 120, 170, 110, 2.5);
    },
    prop(k, P) {
      const step = k.lit('#5a4030');
      for (let i = 0; i < 4; i++) k.box(P, step, 1.4, 0.22 * (i + 1), 0.4, 1.4, 0, -0.6 - i * 0.4 + 0.8);
      const soil = k.lit('#2a1d12');
      const clods = [[-1.8, 1.6], [-1.3, 1.2], [-0.9, 1.0], [-0.4, 0.7], [0.1, 0.5], [0.6, 0.3]];
      clods.forEach(([x, z], i) => k.add(P, new THREE.DodecahedronGeometry(0.1 + (i % 3) * 0.04, 0), soil, x, GROUND + 0.04, z));
      k.add(P, new THREE.DodecahedronGeometry(0.08, 0), soil, 1.3, 0.48, 0.0);
      k.box(P, k.lit('#cdb48a'), 0.06, 0.03, 0.6, -0.6, GROUND, 1.3, 0, 0.6);                 // a splinter of coffin wood
      const lily = k.group(P, -1.0, GROUND, 0.4, 0.8);
      k.tube(lily, k.lit('#4a6a2a'), [[0, 0, 0], [0.15, 0.04, 0], [0.35, 0.03, 0.05]], 0.012, 8);
      k.add(lily, new THREE.ConeGeometry(0.08, 0.22, 6, 1, true), k.lit('#d9d2b8', { side: THREE.DoubleSide }), 0.45, 0.05, 0.05, 0, 0, Math.PI / 2 + 0.3);
      const falling = k.add(P, new THREE.DodecahedronGeometry(0.09, 0), soil);
      const path = [[1.4, 0.95, -0.4], [1.4, 0.72, 0.1], [1.4, 0.5, 0.5], [1.4, 0.27, 0.9], [1.3, GROUND + 0.05, 1.3]];
      return (t) => {
        const s = (t % 5) / 1.6;
        if (s > 1) { falling.position.set(...path[4]); return; }
        const f = s * (path.length - 1), i = Math.min(path.length - 2, Math.floor(f)), u = f - i, A = path[i], B = path[i + 1];
        falling.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + Math.sin(u * Math.PI) * 0.08, A[2] + (B[2] - A[2]) * u);
        falling.rotation.x = t * 4;
      };
    },
  },

  // FL Flies at a Sealed Door: a swarm at a door no one has opened. Beat: the flies, never still.
  sealedFlies: {
    paint(g, r) {
      soft(g, 128, 120, 60, 'rgba(50,60,20,A)', 0.55);
      specks(g, r, 40, 'rgba(10,10,6,0.6)', 70, 90, 116, 70, 1.2);
    },
    prop(k, P) {
      k.wall(P, 0.9, 2.5, -1.0); k.wall(P, 0.9, 2.5, 1.0); k.wall(P, 1.1, 0.3, 0, 0).position.y = 2.2;
      k.frame(P, 0, 0.02); k.door(P);
      const tape = k.lit('#c8b070');
      k.box(P, tape, 1.5, 0.08, 0.01, 0, 0.7, 0.1, 0, 0, 0.75); k.box(P, tape, 1.5, 0.08, 0.01, 0, 0.7, 0.11, 0, 0, -0.75);
      const fly = new THREE.BoxGeometry(0.035, 0.02, 0.035), black = k.lit('#050505');
      const flies = Array.from({ length: 46 }, (_, i) => ({ m: k.add(P, fly, black), a: i * 2.39, r: 0.15 + (i % 7) * 0.08, h: 0.2 + (i % 11) * 0.13, sp: 2 + (i % 5) * 0.7 }));
      return (t) => flies.forEach((f) => {
        const a = f.a + t * f.sp;
        f.m.position.set(Math.cos(a) * f.r * 1.6, f.h + Math.sin(a * 1.7) * 0.08, 0.25 + Math.sin(a) * f.r * 0.6);
      });
    },
  },

  // TB Sheets Knotted in Sleep: sheets braided into knots around a hollow pressed deep at the chest. Beat: the
  // knot draws itself tighter.
  knottedSheets: {
    paint(g) { soft(g, 128, 128, 110, 'rgba(8,8,12,A)', 0.45); },
    prop(k, P) {
      const wood = k.lit('#4a3322');
      for (const [x, z] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) k.box(P, wood, 0.08, 0.5, 0.08, x, 0, z);
      k.box(P, wood, 0.1, 1.0, 1.1, -1.15, 0, 0);
      k.box(P, k.lit('#cfc6b0'), 2.2, 0.2, 1.0, 0, 0.3, 0);
      k.add(P, new THREE.CircleGeometry(0.3, 16), k.flat('#1a1612'), -0.2, 0.505, 0, -Math.PI / 2).scale.set(1, 0.7, 1);
      const cloth = k.lit('#ebe6da');
      const knot = k.add(P, new THREE.TorusKnotGeometry(0.22, 0.06, 64, 8, 2, 3), cloth, 0.5, 0.68, 0.1, Math.PI / 2);
      k.tube(P, cloth, [[-0.9, 0.52, 0.45], [-0.3, 0.58, 0.3], [0.3, 0.55, 0.38], [0.5, 0.62, 0.15]], 0.05, 20);
      k.tube(P, cloth, [[0.6, 0.6, -0.1], [0.9, 0.55, -0.35], [1.2, 0.3, -0.5], [1.3, GROUND, -0.6]], 0.05, 16);
      return (t) => { knot.rotation.z = t * 0.25; knot.scale.setScalar(1 - 0.06 * (0.5 + 0.5 * Math.sin(t * 0.8))); };
    },
  },

  // US A Shadow With No Owner: a shadow on a wall that doesn't move when the lamp does. Beat: the lamp swings, the
  // shadow stays; now and then it is suddenly facing the other way.
  ownerlessShadow: {
    paint(g) {
      g.fillStyle = 'rgba(0,0,0,0.55)';
      g.beginPath(); g.ellipse(120, 140, 26, 70, 0.1, 0, TAU); g.fill();
    },
    prop(k, P) {
      k.wall(P, 2.8, 2.6, 0, -0.2);
      const sil = k.tex('silhouette', 128, 256, (g) => {
        g.fillStyle = 'rgba(0,0,0,0.85)';
        g.beginPath(); g.arc(70, 40, 20, 0, TAU); g.fill();                        // head, turned: the nose on the right
        g.beginPath(); g.moveTo(88, 42); g.lineTo(96, 48); g.lineTo(86, 52); g.fill();
        g.beginPath(); g.moveTo(44, 70); g.quadraticCurveTo(70, 56, 96, 70); g.lineTo(100, 150); g.lineTo(92, 250); g.lineTo(76, 250);
        g.lineTo(70, 165); g.lineTo(62, 250); g.lineTo(46, 250); g.lineTo(40, 150); g.closePath(); g.fill();
      });
      const shadow = k.plane(P, k.texMat(sil, { color: '#ffffff' }), 0.9, 1.8, -0.3, 1.05, -0.1);
      const post = k.group(P, 1.0, 0, 0.6);
      k.cyl(post, k.lit('#222'), 0.04, 0.05, 2.4); k.box(post, k.lit('#222'), 0.5, 0.04, 0.04, -0.2, 2.35);
      const lamp = k.group(post, -0.4, 2.35, 0);
      k.cyl(lamp, k.lit('#333'), 0.005, 0.005, 0.2, 0, -0.2); k.box(lamp, k.lit('#2a2a2a'), 0.16, 0.2, 0.16, 0, -0.38);
      k.orb(lamp, '#ffcf80', 0.05, 0, -0.28, 0);
      return (t) => {
        lamp.rotation.x = Math.sin(t * 1.4) * 0.35;
        shadow.scale.x = (t % 7) < 5.5 ? 1 : -1;
      };
    },
  },

  // CS Frost That Won't Melt: frost on a window beside a lit stove, handprints in it from outside. Beat: another
  // handprint presses into the frost; the stove burns on, and changes nothing.
  frostHands: {
    glow: true,
    paint(g, r) {
      soft(g, 100, 128, 70, 'rgba(170,210,255,A)', 0.3);
      g.strokeStyle = 'rgba(230,245,255,0.4)'; g.lineWidth = 1.1;
      for (let n = 0; n < 9; n++) {
        let x = 100 + (r() - 0.5) * 90, y = 130 + (r() - 0.5) * 60, a = r() * 6.3;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 6; s++) { a += r() - 0.5; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
        g.stroke();
      }
    },
    prop(k, P) {
      const wall = k.lit('#8d8577');
      k.box(P, wall, 0.7, 2.4, 0.2, -1.55, 0, 0); k.box(P, wall, 0.5, 2.4, 0.2, 0.25, 0, 0);
      k.box(P, wall, 1.1, 0.9, 0.2, -0.65, 0, 0); k.box(P, wall, 1.1, 0.5, 0.2, -0.65, 1.9, 0);
      k.box(P, wall, 1.2, 2.4, 0.2, 1.1, 0, 0);
      const frost = k.tex('frostPane', 128, 128, (g) => {
        g.fillStyle = 'rgba(225,240,255,0.92)'; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 1;
        for (let n = 0; n < 60; n++) { const x = (n * 37) % 128, y = (n * 53) % 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 5); g.lineTo(x + 3, y + 12); g.stroke(); }
      });
      k.plane(P, k.texMat(frost), 1.0, 1.0, -0.65, 1.4, 0.02);
      const handTex = k.tex('handprint', 64, 64, (g) => {
        g.fillStyle = 'rgba(40,60,80,1)';
        g.beginPath(); g.ellipse(32, 40, 13, 15, 0, 0, TAU); g.fill();
        for (const [x, a] of [[18, -0.5], [25, -0.15], [33, 0], [41, 0.15], [47, 0.9]]) { g.save(); g.translate(x, 28); g.rotate(a); g.fillRect(-3, -20, 6, 20); g.restore(); }
      });
      const hands = [[-0.9, 1.6], [-0.45, 1.25], [-0.7, 1.15]].map(([x, y]) => k.plane(P, k.texMat(handTex, { opacity: 0, color: '#ffffff' }), 0.24, 0.24, x, y, 0.035));
      const stove = k.group(P, 0.9, 0, 0.6);
      k.box(stove, k.lit('#1a1a1c'), 0.7, 0.8, 0.6); k.cyl(stove, k.lit('#1a1a1c'), 0.08, 0.08, 1.6, 0.15, 0.8, -0.1);
      const fire = k.orb(stove, '#ff7a20', 0.09, 0, 0.35, 0.31);
      return (t) => {
        hands.forEach((h, i) => { h.material.opacity = 0.85 * smooth(wave(t, 9, 1 + i * 2.2, 2 + i * 2.2)) * (1 - wave(t, 9, 8, 8.9)); });
        fire.set(0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 5.3));
      };
    },
  },

  // BA Barricade, Empty Room: furniture stacked against the door from the inside, the room empty. Beat: the top
  // of the pile shifts and settles, though there's no one here to touch it.
  emptyBarricade: {
    paint(g, r) {
      g.strokeStyle = 'rgba(200,180,150,0.45)'; g.lineWidth = 2;
      for (let k = 0; k < 6; k++) { const y = 150 + k * 9; g.beginPath(); g.moveTo(40 + r() * 20, y); g.lineTo(160 + r() * 20, y - 30); g.stroke(); }
    },
    prop(k, P) {
      k.wall(P, 0.9, 2.5, -1.0, -0.4); k.wall(P, 0.9, 2.5, 1.0, -0.4); k.wall(P, 1.1, 0.3, 0, -0.4).position.y = 2.2;
      k.frame(P, 0, -0.38); k.door(P).position.z = -0.38;
      const wood = k.lit('#5a3c26'), dark = k.lit('#3a2618');
      k.box(P, wood, 1.3, 1.0, 0.5, 0, 0, 0);                                          // a dresser hard against it
      k.box(P, dark, 1.2, 0.05, 0.02, 0, 0.35, 0.26); k.box(P, dark, 1.2, 0.05, 0.02, 0, 0.7, 0.26);
      const table = k.group(P, 0.2, 1.0, 0.0, 0.2);
      k.box(table, wood, 0.9, 0.06, 0.6); for (const [x, z] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) k.box(table, dark, 0.05, 0.5, 0.05, x, 0.06, z);
      const chair = k.group(P, -0.3, 1.0, 0.25, -0.5);
      k.box(chair, wood, 0.45, 0.05, 0.45, 0, 0.45); k.box(chair, wood, 0.45, 0.5, 0.05, 0, 0.5, -0.2);
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.box(chair, dark, 0.04, 0.45, 0.04, x, 0, z);
      return (t) => { const s = t % 5.5; chair.rotation.z = s < 0.5 ? Math.sin(s * 40) * 0.05 * (1 - s * 2) : 0; };
    },
  },

  // LH A Doorway That Repeats: through it, the same room again, and your own back. Beat: the frames inside slide
  // endlessly inward.
  repeatingDoor: {
    glow: true,
    paint(g) { soft(g, 128, 140, 90, 'rgba(140,90,255,A)', 0.35); },
    prop(k, P) {
      k.frame(P, 0, 0, 0, 1.2, 2.3);
      const inner = [];
      for (let i = 0; i < 7; i++) {
        const g = k.group(P, 0, 0, 0);
        const m = k.glow('#a070ff', 0.8);
        k.box(g, m, 0.05, 2.3, 0.02, -0.6, 0, 0); k.box(g, m, 0.05, 2.3, 0.02, 0.6, 0, 0); k.box(g, m, 1.25, 0.05, 0.02, 0, 2.28, 0);
        inner.push(g);
      }
      // No wall around it: a doorway standing on its own, and through it the same doorway again, and again. At the
      // end of it, small, someone with their back turned (you).
      k.plane(P, k.flat('#07040c'), 1.2, 2.3, 0, 1.15, -0.32);
      const you = k.group(P, 0, 0.55, -0.3);
      k.add(you, new THREE.CapsuleGeometry(0.045, 0.14, 2, 6), k.flat('#1c1030'), 0, 0.12, 0); k.ball(you, k.flat('#1c1030'), 0.035, 0, 0.27, 0);
      return (t) => inner.forEach((g, i) => {
        const u = ((i + t * 0.35) % 7) / 7, s = 1 - u * 0.82;
        g.scale.set(s, s, 1); g.position.set(0, u * 0.55, -u * 0.3);
        g.children.forEach((c) => { c.material.opacity = 0.85 * (1 - u) * Math.min(1, u * 6); });
      });
    },
  },

  // PL Lights Where No One Walks: pale lights low over wet ground; a dropped flashlight, still on. Beat: the lights
  // bob and drift on; the flashlight's beam stutters.
  marshLights: {
    glow: true,
    paint(g, r) {
      soft(g, 150, 110, 70, 'rgba(180,230,200,A)', 0.3);
      soft(g, 90, 170, 50, 'rgba(255,240,190,A)', 0.4);
      specks(g, r, 40, 'rgba(120,170,160,0.3)', 40, 40, 176, 176, 2);
    },
    prop(k, P) {
      const torch = k.group(P, -0.9, GROUND + 0.05, 0.9, 0.7);
      k.cyl(torch, k.lit('#1a1a1a'), 0.04, 0.04, 0.3, 0, 0, 0, 0, 0, Math.PI / 2); k.cyl(torch, k.lit('#2a2a2a'), 0.065, 0.045, 0.08, 0, 0, 0, 0, 0, -Math.PI / 2);
      const beam = k.add(torch, new THREE.ConeGeometry(0.5, 1.8, 16, 1, true), k.glow('#fff2c0', 0.12), -0.98, 0.0, 0, 0, 0, -Math.PI / 2);
      const wisps = [0, 1, 2].map((i) => ({ o: k.orb(P, '#d8ffe8', 0.07, 0, 0, 0), a: i * 2.1, r: 1.1 + i * 0.4, h: 0.7 + i * 0.25 }));
      return (t) => {
        wisps.forEach((w) => {
          const a = w.a + t * 0.22;
          w.o.core.position.set(0.5 + Math.cos(a) * w.r, w.h + Math.sin(t * 1.3 + w.a) * 0.18, -0.3 + Math.sin(a) * w.r * 0.7);
          w.o.set(0.6 + 0.4 * Math.sin(t * 2 + w.a));
        });
        beam.material.opacity = (t % 3.7) < 0.15 ? 0.02 : 0.12;
      };
    },
  },

  // RF Roots Overnight: roots through the floorboards that weren't there yesterday, with blossoms that smell sweet
  // and rotten. Beat: the blossoms open and close, slowly, as if breathing.
  overnightRoots: {
    paint(g, r) {
      g.strokeStyle = 'rgba(20,12,6,0.7)'; g.lineWidth = 2;
      for (let k = 0; k < 9; k++) { const x = 40 + r() * 170, y = 40 + r() * 170; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50); g.stroke(); }
      soft(g, 128, 128, 90, 'rgba(30,20,10,A)', 0.4);
    },
    prop(k, P) {
      const plank = k.lit('#6a4a30');
      for (let i = 0; i < 6; i++) k.box(P, plank, 0.38, 0.06, 2.8, -1.1 + i * 0.42, 0.02, 0, i === 2 ? 0.25 : 0, 0, i === 3 ? -0.3 : 0);
      const bark = k.lit('#3a2a1c'), roots = k.group(P);
      const tips = [];
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26, x0 = -0.15 + Math.cos(a) * 0.2, z0 = Math.sin(a) * 0.2;
        const tip = [Math.cos(a) * (1.0 + (i % 2) * 0.4), 0.9 + (i % 3) * 0.35, Math.sin(a) * (0.9 + (i % 2) * 0.3)];
        k.tube(roots, bark, [[x0, -0.1, z0], [x0 * 2, 0.4, z0 * 2], [tip[0] * 0.7, tip[1] * 0.9, tip[2] * 0.7], tip], 0.05 - i * 0.004, 18);
        tips.push(tip);
      }
      const blooms = tips.map(([x, y, z], i) => {
        const g = k.group(roots, x, y, z), petal = k.lit(i % 2 ? '#f2e4ec' : '#f6efd8');
        for (let p = 0; p < 5; p++) k.add(g, new THREE.SphereGeometry(0.07, 6, 4), petal, Math.cos(p * 1.26) * 0.06, 0, Math.sin(p * 1.26) * 0.06).scale.set(1, 0.45, 1);
        k.ball(g, k.lit('#7a5a20'), 0.03, 0, 0.02, 0, 0);
        return g;
      });
      return (t) => {
        blooms.forEach((b, i) => b.scale.setScalar(0.75 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.7 + i))));
        roots.scale.y = 1 + 0.03 * Math.sin(t * 0.4);
      };
    },
  },

  // CH A Child's Shoe: one small shoe, laces still tied, pointing away from home. Beat: the laces stir with no wind.
  childShoe: {
    paint(g, r) {
      g.fillStyle = 'rgba(120,90,60,0.35)'; g.fillRect(40, 60, 70, 46);           // the doormat it walked away from
      specks(g, r, 20, 'rgba(30,24,16,0.4)', 120, 120, 100, 100, 1.5);
    },
    prop(k, P) {
      k.box(P, k.lit('#6e6a62'), 1.6, 0.2, 0.9, -1.4, 0, -1.2);                       // a doorstep
      k.box(P, k.lit('#7a5a3a'), 0.9, 0.02, 0.55, -1.4, 0.2, -0.95);
      const shoe = k.group(P, 0.6, GROUND, 0.6, -0.75);                               // toe pointing away
      shoe.scale.setScalar(2.2);                                                       // twice life size, to read
      k.box(shoe, k.lit('#e8e4dc'), 0.42, 0.05, 0.18, 0, 0, 0);
      k.add(shoe, new THREE.CapsuleGeometry(0.075, 0.24, 3, 8), k.lit('#b02028'), 0.02, 0.1, 0, 0, 0, Math.PI / 2);
      k.box(shoe, k.lit('#8a1820'), 0.14, 0.12, 0.16, -0.12, 0.05, 0);
      const lace = k.lit('#f4f2ee'), bow = k.group(shoe, 0.02, 0.19, 0);
      const loops = [-1, 1].map((s) => k.add(bow, new THREE.TorusGeometry(0.035, 0.008, 4, 10), lace, 0, 0, s * 0.03, Math.PI / 2, 0, s * 0.6));
      k.tube(bow, lace, [[0, 0, 0], [0.05, -0.04, 0.05], [0.08, -0.1, 0.06]], 0.006, 6);
      return (t) => loops.forEach((l, i) => { l.rotation.y = Math.sin(t * 2.3 + i * 2) * 0.35; });
    },
  },

  // HR Long Wet Hair: a strand wound round a door handle, wet, longer than anyone in town wears it. Beat: it drips,
  // steadily, onto a dry step.
  wetHair: {
    paint(g, r) {
      g.fillStyle = 'rgba(15,25,30,0.5)'; blob(g, 140, 140, 22, r, 12);           // the wet on the step
      specks(g, r, 12, 'rgba(15,25,30,0.4)', 120, 150, 50, 60, 2);                 // drips leading off
    },
    prop(k, P) {
      k.wall(P, 0.9, 2.5, -1.0); k.wall(P, 0.9, 2.5, 1.0); k.wall(P, 1.1, 0.3, 0).position.y = 2.2;
      k.frame(P, 0, 0.02); k.door(P);
      k.ball(P, k.lit('#b09040'), 0.05, 0.42, 1.0, 0.1);
      const hair = k.lit('#0b0908');
      k.add(P, new THREE.CircleGeometry(0.35, 14), k.own('#0e1a20', { opacity: 0.8 }), 0.45, GROUND + 0.005, 0.5, -Math.PI / 2);
      const ends = [];
      for (let i = 0; i < 9; i++) {
        const pts = [];
        for (let s = 0; s < 8; s++) { const a = s * 1.3 + i * 0.4; pts.push([0.42 + Math.cos(a) * 0.06, 1.0 + Math.sin(a) * 0.06, 0.1 + s * 0.006]); }
        const a = i * 0.7, end = [0.45 + Math.cos(a) * 0.18, GROUND + 0.01, 0.5 + Math.sin(a) * 0.12];
        pts.push([0.43 + (i - 4) * 0.008, 0.6, 0.13], [0.44 + (i - 4) * 0.015, 0.2, 0.22], [0.45 + (i - 4) * 0.03, GROUND + 0.02, 0.38], end);
        k.tube(P, hair, pts, 0.01, 40);
        if (i % 3 === 0) ends.push([0.43 + (i - 4) * 0.01, 0.5, 0.15]);
      }
      const drops = ends.map(() => k.add(P, new THREE.SphereGeometry(0.025, 6, 4), k.own('#9cc4d8', { opacity: 0.85 })));
      return (t) => drops.forEach((d, i) => {
        const u = ((t * 0.8 + i * 0.37) % 1), e = ends[i];
        d.position.set(e[0], e[1] - (e[1] - GROUND) * u * u, e[2]); d.scale.y = 1 + u;
      });
    },
  },

  // PB Blood Without a Wound: a pool with no trail and no victim; a drop falls from a dry ceiling. Beat: the drop,
  // and the ring it makes.
  woundlessBlood: {
    paint(g, r) {
      g.fillStyle = 'rgba(48,2,4,0.95)'; blob(g, 128, 132, 36, r, 20);
      g.fillStyle = 'rgba(85,6,10,0.6)'; blob(g, 122, 127, 20, r, 12);
      g.fillStyle = 'rgba(255,200,200,0.14)'; g.beginPath(); g.ellipse(114, 120, 10, 4, -0.4, 0, TAU); g.fill();
    },
    prop(k, P) {
      const wood = k.lit('#5a4632');
      k.box(P, wood, 0.12, 2.6, 0.12, -1.3, 0, -0.9); k.box(P, wood, 0.12, 2.6, 0.12, 1.3, 0, -0.9);
      k.box(P, wood, 2.9, 0.14, 1.6, 0, 2.6, -0.2);                                    // the dry ceiling
      const drop = k.add(P, new THREE.SphereGeometry(0.04, 8, 6), k.lit('#6a0008'));
      const ring = k.add(P, new THREE.RingGeometry(0.85, 1, 24), k.own('#7a0a10', { opacity: 0, side: THREE.DoubleSide }), 0, GROUND + 0.02, 0.1, -Math.PI / 2);
      return (t) => {
        const u = (t % 1.8) / 1.8;
        const fall = clamp01((u - 0.25) / 0.35);
        drop.visible = u > 0.05 && fall < 1;
        drop.position.set(0, 2.58 - (2.58 - GROUND) * fall * fall, 0.1);
        drop.scale.set(1, 1 + fall * 1.5 + (u < 0.25 ? u * 2 : 0), 1);
        const sp = clamp01((u - 0.6) / 0.4);
        ring.scale.setScalar(0.05 + sp * 0.25); ring.material.opacity = sp > 0 ? 0.9 * (1 - sp) : 0;
      };
    },
  },

  // SY Torn Open From the Sky Side: a roof forced from outside and above. Beat: black feathers drift down through
  // the hole; a leathery scrap on a nail lifts and falls.
  skyTorn: {
    paint(g, r) {
      g.fillStyle = 'rgba(40,36,34,0.7)';
      for (let k = 0; k < 18; k++) { g.save(); g.translate(60 + r() * 140, 60 + r() * 140); g.rotate(r() * 6.3); g.fillRect(-8, -4, 16, 8); g.restore(); }
    },
    prop(k, P) {
      const wall = k.lit('#6d6458');
      k.box(P, wall, 2.2, 1.5, 0.15, 0, 0, -0.9); k.box(P, wall, 2.2, 1.5, 0.15, 0, 0, 0.9);
      k.box(P, wall, 0.15, 1.5, 1.8, -1.05, 0, 0); k.box(P, wall, 0.15, 1.5, 1.8, 1.05, 0, 0);
      const roof = k.lit('#3a3532');
      for (const s of [-1, 1]) k.box(P, roof, 2.4, 0.08, 1.15, 0, 1.75, s * 0.48, s * 0.45, 0, 0);
      const shingle = k.lit('#4a423c');
      for (let i = 0; i < 6; i++) k.box(P, shingle, 0.3, 0.04, 0.25, -0.3 + (i % 3) * 0.28, 2.05, 0.3 + Math.floor(i / 3) * 0.2, -0.9 - (i % 2) * 0.4, (i - 3) * 0.3, 0);
      k.plane(P, k.flat('#050505'), 0.9, 0.6, -0.05, 2.0, 0.45, -Math.PI / 2 + 0.45);  // the hole
      const rafter = k.lit('#8a6a44');                                                   // its splinters bent up, outward
      for (let i = 0; i < 4; i++) k.box(P, rafter, 0.06, 0.55, 0.06, -0.4 + i * 0.25, 1.95, 0.25 + (i % 2) * 0.35, -0.5 - (i % 2) * 0.4, 0, (i - 1.5) * 0.35);
      const scrap = k.group(P, 0.5, 2.1, 0.75);
      k.plane(scrap, k.lit('#2a1c14', { side: THREE.DoubleSide }), 0.22, 0.3, 0, -0.15, 0);
      const feathers = Array.from({ length: 6 }, (_, i) => ({ m: k.plane(P, k.lit('#0c0c0e', { side: THREE.DoubleSide }), 0.06, 0.22), a: i * 1.7 }));
      return (t) => {
        scrap.rotation.x = 0.4 + Math.sin(t * 2.1) * 0.35;
        feathers.forEach((f, i) => {
          const u = ((t * 0.16 + i / 6) % 1);
          f.m.position.set(-0.05 + Math.sin(t * 0.9 + f.a) * 0.6, 3.6 - u * 3.4, 0.45 + Math.cos(t * 0.7 + f.a) * 0.5);
          f.m.rotation.set(t * 1.5 + f.a, t + f.a, Math.sin(t * 2 + f.a));
        });
      };
    },
  },

  // BN Bones Picked Clean: stacked by size, the tooth marks too fine and too many. Beat: the top bone rolls, and
  // settles back where it was.
  pickedBones: {
    paint(g, r) {
      soft(g, 128, 128, 80, 'rgba(20,16,10,A)', 0.35);
      specks(g, r, 30, 'rgba(230,220,195,0.55)', 60, 60, 136, 136, 1.2);
    },
    prop(k, P) {
      const ivory = k.lit('#e4dcc4');
      const bone = (par, len, r, x, y, z, ry = 0) => {
        const g = k.group(par, x, y, z, ry);
        k.cyl(g, ivory, r, r, len, 0, -len / 2, 0, 0, 0, 0, 7).rotation.z = Math.PI / 2;
        g.children[0].position.set(-len / 2, 0, 0); g.children[0].geometry.translate(0, -len / 2, 0); g.children[0].position.set(0, 0, 0);
        for (const s of [-1, 1]) { k.ball(g, ivory, r * 1.9, s * len / 2, 0, -r * 0.6, 0); k.ball(g, ivory, r * 1.9, s * len / 2, 0, r * 0.6, 0); }
        return g;
      };
      const rows = [[1.3, 0.06, 4], [1.0, 0.05, 3], [0.75, 0.045, 3], [0.5, 0.035, 2]];
      let top = null, y = GROUND + 0.07;
      rows.forEach(([len, r, n], j) => {
        for (let i = 0; i < n; i++) {
          const off = (i - (n - 1) / 2) * r * 5;
          top = bone(P, len, r, j % 2 ? off : 0, y, j % 2 ? 0 : off, j % 2 ? Math.PI / 2 : 0);   // each course crosswise
        }
        y += r * 3.4;
      });
      return (t) => { const s = t % 6; top.rotation.x = s < 1.2 ? Math.sin(s * Math.PI / 1.2) * 0.9 : 0; };
    },
  },

  // BU A Burn That Didn't Spread: a scorch in the boards that nothing around it caught from. Beat: thin smoke,
  // and embers that breathe.
  coldBurn: {
    paint(g, r) { specks(g, r, 30, 'rgba(15,10,8,0.35)', 60, 60, 136, 136, 3); },
    prop(k, P) {
      const plank = k.lit('#7a5a3a');
      for (let i = 0; i < 6; i++) k.box(P, plank, 0.4, 0.06, 2.6, -1.05 + i * 0.42, 0.02, 0);
      const scorch = k.tex('scorch', 128, 128, (g) => {
        const gr = g.createRadialGradient(64, 70, 4, 64, 70, 46);
        gr.addColorStop(0, 'rgba(5,3,2,1)'); gr.addColorStop(0.7, 'rgba(25,12,6,0.95)'); gr.addColorStop(1, 'rgba(60,30,10,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(64, 74, 30, 34, 0, 0, TAU); g.fill();
        for (const [x, y] of [[34, 30], [52, 20], [76, 20], [94, 30]]) { g.beginPath(); g.ellipse(x, y, 10, 13, 0, 0, TAU); g.fill(); }
      });
      k.plane(P, k.texMat(scorch, { color: '#ffffff' }), 1.3, 1.3, 0, 0.085, 0, -Math.PI / 2);
      const embers = k.add(P, new THREE.CircleGeometry(0.35, 12), k.glow('#ff5a10', 0.3), 0, 0.09, 0.05, -Math.PI / 2);
      const smoke = [0, 1, 2, 3].map(() => k.ball(P, k.own('#8a8580', { opacity: 0, depthWrite: false }), 0.12, 0, 0, 0, 1));
      return (t) => {
        embers.material.opacity = 0.18 + 0.15 * (0.5 + 0.5 * Math.sin(t * 1.7));
        smoke.forEach((s, i) => {
          const u = (t * 0.25 + i / 4) % 1;
          s.position.set(Math.sin(u * 5 + i) * 0.15, 0.15 + u * 2.2, Math.cos(u * 4 + i) * 0.1);
          s.scale.setScalar(0.6 + u * 2); s.material.opacity = 0.35 * Math.sin(u * Math.PI);
        });
      };
    },
  },

  // SM Machinery Gone Wrong: an engine taken apart bolt by bolt and laid out in a row, still ticking over, slick
  // with something that isn't oil. Beat: its fan turns on, and the whole block shudders.
  machinery: {
    paint(g, r) {
      g.fillStyle = 'rgba(40,8,4,0.8)'; blob(g, 150, 150, 40, r, 14);
      g.fillStyle = 'rgba(140,60,20,0.25)'; g.beginPath(); g.ellipse(140, 140, 16, 7, -0.3, 0, TAU); g.fill();
    },
    prop(k, P) {
      k.box(P, k.lit('#3a3a34'), 2.4, 0.02, 1.0, -0.3, GROUND - 0.08, 1.1);           // the tarp
      const block = k.group(P, 0.3, 0, -0.5), steel = k.lit('#6a6e72'), dark = k.lit('#3a3c40');
      k.box(block, steel, 1.0, 0.7, 0.7); for (let i = 0; i < 4; i++) k.box(block, dark, 0.14, 0.18, 0.5, -0.33 + i * 0.22, 0.7, 0);
      const fan = k.group(block, 0, 0.4, 0.4);
      for (let i = 0; i < 4; i++) k.box(fan, dark, 0.06, 0.32, 0.02, 0, 0, 0, 0, 0, i * Math.PI / 2).geometry.translate(0, 0, 0);
      k.cyl(fan, steel, 0.05, 0.05, 0.05, 0, 0, 0, Math.PI / 2);
      const bolt = new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6);
      for (let i = 0; i < 12; i++) k.add(P, bolt, steel, -1.35 + i * 0.16, GROUND + 0.02, 1.0);
      for (let i = 0; i < 4; i++) k.cyl(P, k.lit('#8a8e92'), 0.08, 0.08, 0.22, -1.2 + i * 0.32, GROUND - 0.06, 1.35, 0, 0, Math.PI / 2, 10);
      k.add(P, new THREE.TorusGeometry(0.15, 0.04, 6, 14), steel, 0.5, GROUND + 0.02, 1.3, -Math.PI / 2);
      return (t) => {
        fan.rotation.z = t * 9;
        block.position.y = Math.abs(Math.sin(t * 23)) * 0.012;
      };
    },
  },

  // VN A Wall of Missing Posters: dozens of faces going back decades, the newest still wet with paste. Beat: the
  // newest one's corner peels and lifts, and it glistens.
  missingPosters: {
    paint(g, r) {
      g.fillStyle = 'rgba(210,200,170,0.45)';
      for (let k = 0; k < 10; k++) { g.save(); g.translate(70 + r() * 120, 140 + r() * 70); g.rotate(r() * 6.3); g.fillRect(-7, -9, 14, 18); g.restore(); }
    },
    prop(k, P) {
      const poster = (name, paper, ink) => k.tex(`poster-${name}`, 64, 88, (g) => {
        g.fillStyle = paper; g.fillRect(0, 0, 64, 88);
        g.fillStyle = ink; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText('MISSING', 32, 13);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(14, 18, 36, 38);
        g.fillStyle = ink; g.beginPath(); g.arc(32, 33, 8, 0, TAU); g.fill(); g.fillRect(20, 43, 24, 13);
        for (let l = 0; l < 4; l++) g.fillRect(10, 62 + l * 6, 44 - (l % 2) * 10, 2);
      });
      const kinds = [poster('old', '#b49a64', '#3a2a14'), poster('mid', '#d6caa4', '#2a2218'), poster('new', '#f4f2ec', '#101010')];
      k.box(P, k.lit('#5a3e28'), 2.4, 1.8, 0.1, 0, 0.6, -0.05);                         // the board
      k.box(P, k.lit('#4a3020'), 0.12, 2.6, 0.12, -1.0, 0, -0.1); k.box(P, k.lit('#4a3020'), 0.12, 2.6, 0.12, 1.0, 0, -0.1);
      let n = 0;
      for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) {
        const kind = (row * 6 + col) % 7 === 0 ? 1 : (row + col) % 3 === 0 ? 1 : 0;
        k.plane(P, k.texMat(kinds[kind]), 0.36, 0.5, -0.95 + col * 0.38 + (row % 2) * 0.04, 0.95 + row * 0.52, 0.01 + n++ * 0.0006, 0, 0, Math.sin(row * 3 + col) * 0.08);
      }
      const fresh = k.group(P, 0.25, 1.48, 0.03);
      const sheet = k.plane(fresh, k.texMat(kinds[2], { emissive: '#000000' }), 0.4, 0.55, 0, 0, 0);
      const corner = k.group(fresh, 0.2, -0.275, 0);
      k.plane(corner, k.lit('#f4f2ec', { side: THREE.DoubleSide }), 0.14, 0.14, -0.07, 0.07, 0);
      return (t) => {
        corner.rotation.y = -0.2 - 0.6 * (0.5 + 0.5 * Math.sin(t * 1.6));
        const g = Math.max(0, Math.sin(t * 0.9)) ** 8 * 0.35; sheet.material.emissive.setRGB(g, g, g);
      };
    },
  },

  // CP Pavement Cracked Underfoot: a line of cracks one stride apart, from something far too heavy. Beat: the
  // footfalls land again, one after another, each a jolt and a puff of grit.
  crackedPavement: {
    paint(g, r) {
      g.strokeStyle = 'rgba(10,10,10,0.85)'; g.lineCap = 'round';
      for (let s = 0; s < 4; s++) {
        const cx = 60 + s * 46, cy = 200 - s * 48;
        g.fillStyle = 'rgba(10,10,10,0.55)'; g.beginPath(); g.ellipse(cx, cy, 15, 10, -0.8, 0, TAU); g.fill();
        for (let k = 0; k < 7; k++) {
          let x = cx, y = cy, a = (k / 7) * TAU + r();
          g.lineWidth = 2; g.beginPath(); g.moveTo(x, y);
          for (let n = 0; n < 4; n++) { a += (r() - 0.5) * 0.8; x += Math.cos(a) * (6 + r() * 6); y += Math.sin(a) * (6 + r() * 6); g.lineTo(x, y); }
          g.stroke();
        }
      }
    },
    prop(k, P) {
      const asphalt = k.lit('#2c2c2e');
      const steps = [];
      for (let s = 0; s < 4; s++) {
        const g = k.group(P, -1.6 + s * 1.15, 0, 1.75 - s * 1.2);
        for (let i = 0; i < 5; i++) {
          const a = i * 1.25 + s;
          k.box(g, asphalt, 0.32, 0.06, 0.24, Math.cos(a) * 0.3, GROUND - 0.03, Math.sin(a) * 0.3, Math.sin(a) * 0.4, a, Math.cos(a) * 0.4);
        }
        const dust = k.ball(g, k.own('#9a948a', { opacity: 0, depthWrite: false }), 0.25, 0, 0.2, 0, 1);
        steps.push({ g, dust });
      }
      return (t) => steps.forEach(({ g, dust }, i) => {
        const u = ((t % 6) - i * 0.9) / 0.9;
        const hit = u >= 0 && u < 1 ? u : -1;
        g.position.y = hit >= 0 && hit < 0.15 ? -0.03 : 0;
        dust.material.opacity = hit >= 0 ? 0.4 * (1 - hit) : 0;
        dust.scale.setScalar(hit >= 0 ? 0.6 + hit * 1.6 : 0.6);
      });
    },
  },

  // HF Hoofprints From Nowhere: hoofprints that begin in the middle of the road and end at a front door. Beat:
  // they press in again from where they begin, one after another, up to the step.
  hoofprints: {
    paint(g) {
      g.fillStyle = 'rgba(110,100,90,0.35)'; g.fillRect(150, 40, 80, 50);           // the stoop
      g.strokeStyle = 'rgba(20,14,10,0.45)';
      for (let k = 0; k < 5; k++) hoof(g, 60 + k * 24, 220 - k * 30, 1.6, 0.6);
    },
    prop(k, P) {
      k.box(P, k.lit('#6e6a62'), 1.6, 0.3, 0.8, 1.4, 0, -1.65);
      k.wall(P, 0.9, 2.5, 0.4, -2.15); k.wall(P, 0.9, 2.5, 2.4, -2.15); k.wall(P, 1.1, 0.3, 1.4, -2.15).position.y = 2.2;
      k.door(k.frame(P, 1.4, -2.08));
      const prints = [];
      for (let i = 0; i < 6; i++) {
        const mat = k.own('#160f0a', { opacity: 0 });
        const m = k.add(P, new THREE.TorusGeometry(0.13, 0.04, 4, 12, Math.PI * 1.4), mat, -1.6 + i * 0.55 + (i % 2) * 0.2, GROUND, 1.9 - i * 0.62, -Math.PI / 2, 0, 0.8);
        prints.push(m);
      }
      return (t) => prints.forEach((m, i) => {
        const a = wave(t, 7.5, i * 0.8, i * 0.8 + 0.2), out = wave(t, 7.5, 6.6, 7.3);
        m.material.opacity = 0.95 * smooth(a) * (1 - out);
      });
    },
  },

  // WD Wards Torn Down: charms torn from a doorframe, a salt line scattered, fresh letters chalked beside them in a
  // script no one here reads. Beat: a torn charm flutters; the chalk glows, faintly, and fades.
  tornWards: {
    paint(g, r) {
      g.fillStyle = 'rgba(240,240,235,0.75)';
      for (let k = 0; k < 120; k++) {
        const x = 40 + k * 1.5 + (r() - 0.5) * 4, gap = x > 110 && x < 150;
        if (!gap || r() < 0.15) { g.beginPath(); g.arc(x, 150 + (r() - 0.5) * (gap ? 30 : 5), 1.4, 0, TAU); g.fill(); }
      }
    },
    prop(k, P) {
      k.wall(P, 0.9, 2.5, -1.0, -0.2); k.wall(P, 0.9, 2.5, 1.0, -0.2); k.wall(P, 1.1, 0.3, 0, -0.2).position.y = 2.2;
      k.frame(P, 0, -0.18); k.door(P).position.z = -0.18;
      const charm = k.tex('charm', 32, 96, (g) => {
        g.fillStyle = '#d8b84a'; g.fillRect(0, 0, 32, 96);
        g.strokeStyle = '#a01818'; g.lineWidth = 2;
        for (let l = 0; l < 6; l++) { g.beginPath(); g.moveTo(8, 10 + l * 14); g.lineTo(24, 14 + l * 14); g.lineTo(10, 20 + l * 14); g.stroke(); }
      });
      const charmMat = k.texMat(charm);
      k.plane(P, charmMat, 0.14, 0.42, -0.62, 1.7, -0.06, 0, 0, 0.1);
      const torn = k.group(P, 0.62, 1.95, -0.06);
      k.plane(torn, charmMat, 0.14, 0.3, 0, -0.15, 0);
      k.plane(P, charmMat, 0.14, 0.42, 0.4, GROUND, 0.6, -Math.PI / 2, 0, 0.7);
      const chalk = k.tex('chalk', 64, 128, (g) => {
        g.strokeStyle = 'rgba(240,240,255,0.95)'; g.lineWidth = 2.2; g.lineCap = 'round';
        for (let l = 0; l < 5; l++) {
          const y = 14 + l * 24;
          g.beginPath(); g.moveTo(14, y); g.lineTo(26, y + 10); g.lineTo(38, y); g.moveTo(44, y + 2); g.arc(48, y + 8, 6, 3.5, 1.5); g.stroke();
        }
      });
      const glyphs = [-1.0, 1.0].map((x) => k.plane(P, k.texMat(chalk, { emissive: '#000000', color: '#ffffff' }), 0.45, 0.9, x, 1.2, -0.1));
      k.box(P, k.lit('#7a7a74'), 0.12, 0.05, 0.12, -0.3, GROUND, 0.35); k.box(P, k.lit('#7a7a74'), 0.1, 0.05, 0.09, -0.15, GROUND, 0.45, 0, 0.7);   // a hagstone in pieces
      return (t) => {
        torn.rotation.x = 0.3 * Math.sin(t * 3.1) * Math.sin(t * 0.7);
        const g = 0.25 * (0.5 + 0.5 * Math.sin(t * 0.8)); glyphs.forEach((p) => p.material.emissive.setRGB(g * 0.8, g * 0.8, g));
      };
    },
  },
};

// Build a clue's prop at cell scale: returns { group, tick }.
export function buildClue(kit, visual) {
  const clue = CLUES[visual];
  if (!clue?.prop) return null;
  const group = new THREE.Group();
  const P = new THREE.Group();
  P.scale.setScalar(1 / METERS_PER_CELL);
  group.add(P);
  const tick = clue.prop(kit, P) ?? null;
  group.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
  return { group, tick };
}
