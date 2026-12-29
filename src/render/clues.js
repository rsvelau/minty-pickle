// The 29 Observations on the board (the evidence realignment, 2026-12-17): placeholder assets until the Blender
// models come. docs/EVIDENCE_ART.md holds the paint notes each one follows.
//
// Each clue is an ordinary thing with one wrong detail, and the wrong detail is what moves:
//   paint(g, r)      the ground stain, drawn once into a 256 px canvas (about 40 px a metre). Its centre is the
//                    space's centre; for a clue on a door, wall or window the top of the canvas faces that edge, and
//                    for one that points somewhere (to water, to a front door) the right of the canvas points there.
//   glow             the stain glows (additive) rather than darkens the ground
//   on               'door' | 'wall' | 'window': it dresses the board's own door, wall or window (game/cluePlaces.js
//                    says which side of the space; render/discoveries.js puts it there, at true size)
//   lean             'wall': it stands against a wall of the room if there is one, else in the middle
//   prop(k, P, c)    builds the 3D piece into P, a group in metres (k: the kit below); returns tick(t), the wrong
//                    beat, called every frame with seconds. c, where it stands:
//                      c.indoor              in a room (two stagings choose by it)
//                      c.edge                the edge it stands against ('door', 'wall', 'window'...) or null; then
//                                            P's origin is on the ground at the middle of that edge, +z into the
//                                            space, x along the edge (else the middle of the space)
//                      c.wall                a group in P for what hangs on the wall or the doorframe: it comes down
//                                            with the walls in the cut-away view
//                      c.leaf, c.face        a door's leaf as the board hangs it (origin at the hinge, x along the
//                                            leaf to the latch, KNOB below); c.face (±1) is the z of the face that
//                                            looks into the space. It follows the leaf (ajar, shut) and hides when
//                                            there is none (boarded, broken in)
//                      c.hingeX, c.latchX    the hinge and latch jambs, along the edge
//                      c.beyondIndoor        the space past the edge is a room
//                      c.sub                 what the space's ground is ('street', 'beach', 'cemetery'...)
// A clue redesigned since 2026-12-29 has a file of its own in clues/.
// One picture for every holder: nothing here may differ by monster (the picture would name it).
import * as THREE from 'three';
import { METERS_PER_CELL } from '../core/scale.js';
import { pawprints } from './clues/pawprints.js';

const S = 256;
const TAU = Math.PI * 2;
const GROUND = 0.1;                                 // flat props sit just above the ground stain
// The board's doors and walls (render/board.js), in metres: the leaf (1.2 m wide, its handle), how far the wall's
// face and the door's casing stand out from the middle of the edge.
const DOOR_U = 1.2;
const KNOB = { u: 1.06, v: 0.95, z: 0.19 };
const WALL_FACE = 0.18;
const CASING_FACE = 0.3;
const GLASS_FACE = 0.07;   // just off the faces of a window's glass (render/board.js: WALL_T * 0.35 thick)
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
// lazy: baked textures are painted a little at a time by kit.work(ms), called every frame; otherwise at once.
export function createClueKit(terrainify = () => {}, { lazy = false } = {}) {
  const cache = new Map(), unliftedCache = new Map(), jobs = [];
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
    // A glowing picture seen from its front only (+z): from behind, nothing.
    // The same material, not lifted by the terrain shader: for the pieces on a door or wall, which the board places
    // at their final height on the CPU (render/board.js), so every piece of one wall stands on one floor.
    unlifted(mat) {
      if (!unliftedCache.has(mat)) {
        const twin = mat.clone();
        twin.userData = {};
        terrainify(twin, { none: true });
        unliftedCache.set(mat, twin);
      }
      return unliftedCache.get(mat);
    },
    glowCard(tex) { return tf(new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); },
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
    // A baked texture (render/clues/relief.js), painted once whatever the number of copies.
    bake(name, make) {
      if (!cache.has(`b${name}`)) {
        const b = make();
        cache.set(`b${name}`, b); jobs.push(b.work);
        if (!lazy) k.work(Infinity);
      }
      return cache.get(`b${name}`);
    },
    work(ms) {
      const end = ms === Infinity ? Infinity : performance.now() + ms;
      while (jobs.length && performance.now() < end) if (jobs[0].next().done) jobs.shift();
    },
    // Sculpted ground (render/clues/relief.js): a material the terrain shader leaves alone, and a mesh laid on the
    // space's own slope, vertex by vertex, once the clue is placed (render/discoveries.js).
    ground(mat) { terrainify(mat, { none: true }); return mat; },
    lay(par, geo, mat) { const o = k.add(par, geo, mat); o.castShadow = false; o.userData.drape = true; return o; },
    // Clods of earth in one mesh: at(i, rnd) gives each { x, y, z, s (radius), c (colour) }, or null for none.
    clods(n, at) {
      let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const pos = [], col = [], c = new THREE.Color(), shape = new THREE.OctahedronGeometry(1, 0).attributes.position;
      for (let i = 0; i < n; i++) {
        const d = at(i, rnd); if (!d) continue;
        c.set(d.c); const a = rnd() * TAU, jit = Array.from({ length: 6 }, () => 0.7 + rnd() * 0.6);
        for (let v = 0; v < shape.count; v++) {
          const x = shape.getX(v), y = shape.getY(v), z = shape.getZ(v), j = jit[x > 0.5 ? 0 : x < -0.5 ? 1 : y > 0.5 ? 2 : y < -0.5 ? 3 : z > 0.5 ? 4 : 5] * d.s;
          pos.push(d.x + (x * Math.cos(a) + z * Math.sin(a)) * j * 1.25, d.y + y * j * 0.8, d.z + (z * Math.cos(a) - x * Math.sin(a)) * j); col.push(c.r, c.g, c.b);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
      return g;
    },
    group(par, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; par.add(g); return g; },
    // A glowing point: a bright core and a soft halo (both fade together through .set(a)).
    orb(par, colour, r, x, y, z) {
      const core = k.ball(par, k.glow(colour, 1), r, x, y, z, 1);
      const halo = k.ball(core, k.glow(colour, 0.28), r * 2.6, 0, 0, 0, 1);
      return { core, halo, set(a) { core.material.opacity = a; halo.material.opacity = 0.28 * a; } };
    },
  };
  return k;
}

// --- the clues ------------------------------------------------------------------------------------------------
export const CLUES = {
  // PA Giant Pawprints: a wallow of churned mud, a person's tracks ending in it, the paws going on.
  pawprints,

  // CM Claw Marks in a Locked Room: gouges on the inside of a door, the bolt still shot. On the board's own door,
  // on the face toward the room. Beat: a fresh gouge drags itself down the wood, with nothing there to make it.
  lockedClaws: {
    on: 'door',
    paint(g, r) {
      g.fillStyle = 'rgba(200,170,120,0.7)';   // splinters at the foot of the door (the top of the stain)
      for (let k = 0; k < 22; k++) { g.save(); g.translate(98 + r() * 60, 6 + r() * 34); g.rotate(r() * 6.3); g.fillRect(-6, -1, 12, 2); g.restore(); }
      soft(g, 128, 10, 80, 'rgba(20,14,10,A)', 0.35);
    },
    prop(k, P, c) {
      const leaf = c.leaf, f = c.face, gouge = k.lit('#1a0f08');
      const set = (u0, v0, grow) => Array.from({ length: 4 }, (_, i) => {
        const o = k.box(leaf, grow ? k.own('#1a0f08') : gouge, 0.03, 0.7, 0.025, u0 + i * 0.07, v0, f * 0.11, 0, 0, -0.3);
        o.geometry.translate(0, -0.7, 0);   // hangs from its top: it is clawed downward
        return o;
      });
      set(0.22, 1.85, false); set(0.62, 1.55, false);
      const fresh = set(0.38, 1.25, true);
      k.box(leaf, k.lit('#9c7a34'), 0.3, 0.07, 0.05, DOOR_U - 0.2, 1.05, f * 0.12);              // the bolt, shot home
      k.box(c.wall, k.lit('#9c7a34'), 0.08, 0.12, 0.06, c.latchX + Math.sign(c.latchX) * 0.06, 1.02, 0.28);   // its keeper
      const chip = k.lit('#c9a476');
      for (let i = 0; i < 7; i++) k.box(P, chip, 0.12, 0.02, 0.04, -0.4 + i * 0.13, GROUND, 0.35 + (i % 3) * 0.15, 0, i * 0.9);
      return (t) => {
        const s = t % 6;
        fresh.forEach((o, i) => { o.scale.y = 0.02 + smooth(clamp01((s - 1 - i * 0.12) / 0.45)); });
      };
    },
  },

  // GL Glass Broken Outward: a window smashed, every shard lying outside. In the board's own window: a hole in the
  // glass, and the shards on the outdoor side of it. Beat: one shard after another catches the light.
  glassOut: {
    on: 'window',
    paint(g) { soft(g, 128, 0, 110, 'rgba(150,185,220,A)', 0.22); },   // cold light through the hole
    prop(k, P, c) {
      const out = c.indoor ? -1 : 1;   // the shards lie outdoors: beyond the glass, seen from a room
      const shape = new THREE.Shape();
      const rim = [[-0.9, 1.0], [-0.6, 1.25], [-0.75, 1.6], [-0.4, 1.75], [-0.55, 2.2], [-0.1, 2.05], [0.15, 2.35], [0.35, 1.95],
        [0.8, 2.1], [0.6, 1.65], [0.95, 1.4], [0.5, 1.2], [0.6, 0.95], [0.1, 1.1], [-0.3, 0.9]];
      rim.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
      // The hole, on both faces of the board's glass (a slab 0.12 m thick: anything inside it is hidden).
      const hole = new THREE.ShapeGeometry(shape), dark = k.flat('#04060a', { side: THREE.DoubleSide });
      for (const z of [-GLASS_FACE, GLASS_FACE]) k.add(c.wall, hole, dark, 0, 0, z);
      const shards = [];
      const glass = (par, mat, pts) => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); geo.computeVertexNormals();
        return k.add(par, geo, mat);
      };
      const pane = k.own('#a8d0ea', { opacity: 0.6, side: THREE.DoubleSide });
      const f = out * GLASS_FACE;   // teeth left in the frame
      glass(c.wall, pane, [[-0.9, 1.0, f], [-0.75, 1.6, f], [-1.05, 1.3, f]]);
      glass(c.wall, pane, [[0.95, 1.4, f], [0.8, 2.1, f], [1.1, 1.8, f]]);
      for (let i = 0; i < 16; i++) {
        const mat = k.own('#bfe0f5', { opacity: 0.85, side: THREE.DoubleSide, emissive: '#000000' });
        const x = -1.6 + ((i * 0.83) % 3.2), z = out * (0.35 + (i * 0.37) % 2.2), s = 0.12 + (i % 4) * 0.05;
        shards.push(glass(P, mat, [[x, GROUND, z], [x + s, GROUND + 0.01, z + s * 0.4 * out], [x + s * 0.3, GROUND, z + s * out]]));
      }
      return (t) => shards.forEach((sh, i) => {
        const a = Math.max(0, 1 - Math.abs(((t * 0.9 + i * 0.53) % 4) - 0.3) * 3);
        sh.material.emissive.setRGB(0.2 + a * 0.7, 0.25 + a * 0.7, 0.3 + a * 0.7);
      });
    },
  },

  // EY Eyes in the Dark: eyes in a dark doorway, a pair too high and a pair too low. At the board's own door, on
  // this side of it. Beat: they hold the flashlight's glint and drift, slowly, to keep you in view; one pair blinks
  // at a time.
  eyeshine: {
    on: 'door',
    paint(g) {
      const gr = g.createLinearGradient(128, 0, 128, 120);   // the dark spilling from the doorway
      gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(100, 0); g.lineTo(156, 0); g.lineTo(196, 120); g.lineTo(60, 120); g.fill();
    },
    prop(k, P, c) {
      // A pair far too high and a pair far too low, blinking one pair at a time. Each pair is a card that faces this
      // space only: from beyond the door, nothing is looking. Where they are follows the board's leaf: opened toward
      // this space, they peer round its edge; opened away, the high pair is in the dark of the doorway, past the
      // leaf; shut, the low pair looks out of the crack under it.
      const tex = k.tex('eyes', 64, 24, (g) => {
        for (const x of [16, 48]) {
          const gr = g.createRadialGradient(x, 12, 0, x, 12, 12);
          gr.addColorStop(0, 'rgba(240,255,190,1)'); gr.addColorStop(0.3, 'rgba(216,255,112,0.9)'); gr.addColorStop(1, 'rgba(216,255,112,0)');
          g.fillStyle = gr; g.fillRect(x - 12, 0, 24, 24);
        }
      });
      const high = k.plane(c.wall, k.glowCard(tex), 0.36, 0.135), low = k.plane(c.wall, k.glowCard(tex), 0.27, 0.1);
      const inGap = c.latchX - Math.sign(c.latchX) * 0.22;
      return (t) => {
        const r = c.leaf.rotation.y, ax = Math.cos(r), az = -Math.sin(r);   // the leaf, from its hinge (render/discoveries.js)
        const ex = c.hingeX + ax * DOOR_U, ez = az * DOOR_U;                 // its latch edge
        const sway = Math.sin(t * 0.35) * 0.04;
        if (az > 0.05) {
          high.position.set(ex + ax * 0.1 + sway, 1.85, ez - 0.1);
          low.position.set(ex + ax * 0.08, 0.22, ez - 0.1);
        } else {
          high.position.set(inGap + sway, 1.85, -0.2);
          low.position.set(0.1 + Math.sin(t * 0.27 + 2) * 0.25, 0.06, 0.03);
        }
        [high, low].forEach((e, i) => {
          const w = wave(t, 5, i * 2.4 + 1.6, i * 2.4 + 1.8), blink = w > 0 && w < 1 ? 0.05 : 1;
          e.material.opacity = (0.7 + 0.3 * Math.max(0, Math.sin(t * 1.3 + i)) ** 6) * blink;
        });
      };
    },
  },

  // CK Every Clock Stopped: a tall clock stopped, the mirror beside it draped in black, as for a death. It stands
  // against a wall of the room if it has one. Beat: the second hand tries to move on, and falls back to the same
  // minute.
  stoppedClocks: {
    lean: 'wall',
    paint(g, r) {
      g.fillStyle = 'rgba(50,20,18,0.5)'; g.fillRect(70, 40, 116, 70);   // the rug before it
      specks(g, r, 30, 'rgba(180,170,150,0.25)', 60, 20, 136, 116, 1.5);
    },
    prop(k, P, c) {
      const back = c.edge ? 0.4 : 0;   // its back to the wall
      const wood = k.lit('#3b2416'), clock = k.group(P, -0.55, 0, back);
      k.box(clock, wood, 0.55, 1.5, 0.38); k.box(clock, wood, 0.65, 0.55, 0.42, 0, 1.5); k.box(clock, wood, 0.7, 0.1, 0.45, 0, 2.05);
      k.cyl(clock, k.lit('#e6dcc0'), 0.2, 0.2, 0.02, 0, 1.78, 0.21, Math.PI / 2, 0, 0, 20);
      const hand = (len, w, a, col = '#111') => { const h = k.box(clock, k.lit(col), w, len, 0.01, 0, 0, 0.235); h.position.y = 1.78; h.rotation.z = a; return h; };
      hand(0.11, 0.025, -2.2); hand(0.17, 0.018, -1.05);
      const second = hand(0.18, 0.008, 0.5, '#8a1010');
      k.box(clock, k.own('#9fc0d0', { opacity: 0.25 }), 0.3, 0.9, 0.02, 0, 0.35, 0.2);
      k.cyl(clock, k.lit('#b08a3a'), 0.007, 0.007, 0.6, 0, 0.55, 0.15); k.cyl(clock, k.lit('#b08a3a'), 0.09, 0.09, 0.015, 0, 0.5, 0.15, Math.PI / 2, 0, 0, 14);
      const mirror = k.group(P, 0.75, 0, back + 0.05);
      k.box(mirror, k.lit('#6d5a2a'), 0.08, 1.1, 0.08, -0.35); k.box(mirror, k.lit('#6d5a2a'), 0.08, 1.1, 0.08, 0.35);
      k.box(mirror, k.lit('#6d5a2a'), 0.8, 1.0, 0.06, 0, 1.0);
      k.box(mirror, k.lit('#0c0c10'), 0.95, 0.95, 0.04, 0, 1.05, 0.06);   // the black crape over it
      k.box(mirror, k.lit('#0c0c10'), 0.95, 0.4, 0.02, 0, 0.7, 0.08, -0.15);
      return (t) => { const s = t % 4; second.rotation.z = 0.5 - (s < 0.12 ? s / 0.12 : s < 0.35 ? 1 - (s - 0.12) / 0.23 : 0) * 0.1; };
    },
  },

  // WT Drag Marks to the Water: two heel furrows toward the water's edge, none coming back. The space turns so the
  // furrows run toward the nearest water (its local +x). Beat: the wet in the furrows runs on, toward the water, as
  // if the dragging had only just passed.
  dragMarks: {
    paint(g, r) {
      g.strokeStyle = 'rgba(30,20,12,0.85)'; g.lineCap = 'round';
      for (const dy of [-9, 9]) {
        g.lineWidth = 7; g.beginPath(); g.moveTo(10, 120 + dy); g.bezierCurveTo(80, 110 + dy, 160, 140 + dy, 250, 126 + dy); g.stroke();
      }
      specks(g, r, 30, 'rgba(40,28,16,0.55)', 20, 95, 220, 60, 2);
    },
    prop(k, P) {
      const mud = k.lit('#2e2014'), sheen = [];
      for (const dz of [-0.24, 0.24]) {
        for (let i = 0; i < 12; i++) {
          const x = -3.1 + i * 0.55, z = dz + Math.sin(i * 0.9) * 0.08;
          k.box(P, mud, 0.38, 0.05, 0.07, x, GROUND, z, 0, Math.sin(i) * 0.1);
          if (dz > 0) sheen.push(k.add(P, new THREE.PlaneGeometry(0.5, 0.5), k.glow('#6a8a9a', 0), x, GROUND + 0.06, 0, -Math.PI / 2));
        }
      }
      return (t) => sheen.forEach((p, i) => {
        const u = ((t * 0.5) % 2.4) * 5 - i;   // a pulse running along +x
        p.material.opacity = 0.35 * Math.max(0, 1 - Math.abs(u));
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

  // HL A Hollow Body: a human form under a sheet that weighs almost nothing; the bed's head against a wall, if the
  // room has one. Beat: the sheet sinks flat, empty, and slowly fills out again.
  hollowShape: {
    lean: 'wall',
    paint(g) { soft(g, 128, 128, 105, 'rgba(10,10,14,A)', 0.5); },
    prop(k, P, c) {
      const B = c.edge ? k.group(P, 0, 0, 1.4, -Math.PI / 2) : P;   // head to the wall
      const wood = k.lit('#4a3322');
      k.box(B, wood, 2.3, 0.3, 1.0, 0, 0, 0); k.box(B, k.lit('#cfc6b0'), 2.2, 0.12, 0.92, 0, 0.3, 0);
      const form = k.group(B, 0, 0.42, 0), cloth = k.lit('#ece8de');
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

  // IR Mirrors Turned to the Wall: every mirror turned round, its hook scratched. Hung on the board's own wall.
  // Beat: one swings on its nail, as if just turned.
  turnedMirrors: {
    on: 'wall',
    paint(g, r) {
      g.fillStyle = 'rgba(220,210,190,0.55)';   // plaster flakes under the hooks
      for (let k = 0; k < 18; k++) { g.beginPath(); g.arc(60 + r() * 136, 4 + r() * 30, 0.8 + r() * 1.6, 0, TAU); g.fill(); }
    },
    prop(k, P, c) {
      const W = c.wall, z0 = WALL_FACE;
      const back = k.lit('#6a4c30'), gilt = k.lit('#a88a3c'), scratch = k.lit('#d8cbb0');
      const hang = (x, y, w, h) => {
        const g = k.group(W, x, y, z0);
        k.box(g, gilt, w + 0.1, h + 0.1, 0.05, 0, -h - 0.05, 0.03);
        k.box(g, back, w, h, 0.03, 0, -h, 0.07);                                           // the backing board
        k.box(g, k.lit('#d8ccb0'), w * 0.4, h * 0.18, 0.01, w * 0.15, -h * 0.55, 0.09);      // a framer's label
        k.tube(g, k.lit('#8a8a8a'), [[-w * 0.4, -h * 0.2, 0.09], [0, -0.02, 0.09], [w * 0.4, -h * 0.2, 0.09]], 0.008, 8);   // the wire
        k.cyl(W, k.lit('#555'), 0.012, 0.012, 0.08, x, y + 0.02, z0, Math.PI / 2);
        for (let i = 0; i < 4; i++) k.box(W, scratch, 0.012, 0.18, 0.005, x - 0.08 + i * 0.05, y - 0.05, z0 + 0.002, 0, 0, 0.4 - i * 0.25);
        return g;
      };
      hang(-0.8, 2.0, 0.6, 0.85);
      hang(1.5, 1.85, 0.4, 0.5);
      const swinging = hang(0.55, 2.1, 0.5, 0.7);
      return (t) => { const s = t % 6; swinging.rotation.z = Math.sin(s * 4) * 0.2 * Math.exp(-s * 0.9); };
    },
  },

  // GS Grave Soil Indoors: churchyard earth trailed across the floor, a coffin splinter and a funeral lily in it.
  // Beat: the last clod rolls on a little way by itself, and stops.
  graveSoil: {
    paint(g, r) {
      g.fillStyle = 'rgba(32,22,14,0.7)';
      for (let k = 0; k < 16; k++) blob(g, 40 + k * 10 + r() * 10, 200 - k * 6 + r() * 14, 5 + r() * 8, r, 8);
      specks(g, r, 60, 'rgba(25,18,10,0.6)', 30, 120, 170, 110, 2.5);
    },
    prop(k, P) {
      const soil = k.lit('#2a1d12');
      const clods = [[-2.2, 1.8], [-1.8, 1.6], [-1.3, 1.2], [-0.9, 1.0], [-0.4, 0.7], [0.1, 0.5], [0.6, 0.3], [1.0, 0.1]];
      clods.forEach(([x, z], i) => k.add(P, new THREE.DodecahedronGeometry(0.1 + (i % 3) * 0.04, 0), soil, x, GROUND + 0.04, z));
      k.box(P, k.lit('#cdb48a'), 0.06, 0.03, 0.6, -0.6, GROUND, 1.3, 0, 0.6);                 // a splinter of coffin wood
      const lily = k.group(P, -1.0, GROUND, 0.4, 0.8);
      k.tube(lily, k.lit('#4a6a2a'), [[0, 0, 0], [0.15, 0.04, 0], [0.35, 0.03, 0.05]], 0.012, 8);
      k.add(lily, new THREE.ConeGeometry(0.08, 0.22, 6, 1, true), k.lit('#d9d2b8', { side: THREE.DoubleSide }), 0.45, 0.05, 0.05, 0, 0, Math.PI / 2 + 0.3);
      const rolling = k.add(P, new THREE.DodecahedronGeometry(0.11, 0), soil);
      return (t) => {
        const s = t % 6, u = smooth(clamp01((s - 2) / 1.4));
        rolling.position.set(1.0 + u * 0.9, GROUND + 0.05, 0.1 - u * 0.35);
        rolling.rotation.z = -u * 6;
      };
    },
  },

  // FL Flies at a Sealed Door: a swarm at a door no one has opened, tape across it. At the board's own door. Beat:
  // the flies, never still, and a few crawling in under the door.
  sealedFlies: {
    on: 'door',
    paint(g, r) {
      soft(g, 128, 10, 60, 'rgba(50,60,20,A)', 0.55);
      specks(g, r, 40, 'rgba(10,10,6,0.6)', 70, 0, 116, 60, 1.2);
    },
    prop(k, P, c) {
      const tape = k.lit('#c8b070');
      k.box(c.leaf, tape, 1.5, 0.08, 0.01, DOOR_U / 2, 0.55, c.face * 0.115, 0, 0, 0.9);   // the tape across it
      k.box(c.leaf, tape, 1.5, 0.08, 0.01, DOOR_U / 2, 0.55, c.face * 0.12, 0, 0, -0.9);
      const fly = new THREE.BoxGeometry(0.035, 0.02, 0.035), black = k.lit('#050505');
      const swarm = Array.from({ length: 40 }, (_, i) => ({ m: k.add(P, fly, black), a: i * 2.39, r: 0.15 + (i % 7) * 0.08, h: 0.2 + (i % 11) * 0.13, sp: 2 + (i % 5) * 0.7 }));
      const crawl = Array.from({ length: 6 }, (_, i) => ({ m: k.add(P, fly, black), x: -0.4 + i * 0.16, o: i * 0.37 }));
      const cx = c.latchX * 0.3;
      return (t) => {
        swarm.forEach((f) => {
          const a = f.a + t * f.sp;
          f.m.position.set(cx + Math.cos(a) * f.r * 1.6, f.h + Math.sin(a * 1.7) * 0.08, 0.45 + Math.sin(a) * f.r * 0.6);
        });
        crawl.forEach((f) => {
          const u = (t * 0.25 + f.o) % 1;   // from the swarm to the crack under the door, and gone
          f.m.position.set(cx + f.x, GROUND + 0.01, 0.7 * (1 - u));
          f.m.visible = u < 0.95;
        });
      };
    },
  },

  // TB Knotted Bedsheets: sheets braided into hard knots, the mattress crushed in at the chest; the bed's head
  // against a wall, if the room has one. Beat: the knot draws itself tighter.
  knottedSheets: {
    lean: 'wall',
    paint(g) { soft(g, 128, 128, 110, 'rgba(8,8,12,A)', 0.45); },
    prop(k, P, c) {
      const B = c.edge ? k.group(P, 0, 0, 1.4, -Math.PI / 2) : P;   // head to the wall
      const wood = k.lit('#4a3322');
      for (const [x, z] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) k.box(B, wood, 0.08, 0.5, 0.08, x, 0, z);
      k.box(B, wood, 0.1, 1.0, 1.1, -1.15, 0, 0);
      k.box(B, k.lit('#cfc6b0'), 2.2, 0.2, 1.0, 0, 0.3, 0);
      k.add(B, new THREE.CircleGeometry(0.3, 16), k.flat('#1a1612'), -0.2, 0.505, 0, -Math.PI / 2).scale.set(1, 0.7, 1);
      const cloth = k.lit('#ebe6da');
      const knot = k.add(B, new THREE.TorusKnotGeometry(0.22, 0.06, 64, 8, 2, 3), cloth, 0.5, 0.68, 0.1, Math.PI / 2);
      k.tube(B, cloth, [[-0.9, 0.52, 0.45], [-0.3, 0.58, 0.3], [0.3, 0.55, 0.38], [0.5, 0.62, 0.15]], 0.05, 20);
      k.tube(B, cloth, [[0.6, 0.6, -0.1], [0.9, 0.55, -0.35], [1.2, 0.3, -0.5], [1.3, GROUND, -0.6]], 0.05, 16);
      return (t) => { knot.rotation.z = t * 0.25; knot.scale.setScalar(1 - 0.06 * (0.5 + 0.5 * Math.sin(t * 0.8))); };
    },
  },

  // US A Shadow With No Owner: a shadow on the board's own wall that doesn't move when the lamp does. Beat: the
  // lantern on its bracket swings, the shadow stays; now and then it is suddenly facing the other way.
  ownerlessShadow: {
    on: 'wall',
    paint(g) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.beginPath(); g.ellipse(120, 18, 30, 16, 0, 0, TAU); g.fill();   // its feet, at the wall
    },
    prop(k, P, c) {
      const W = c.wall;
      const sil = k.tex('silhouette', 128, 256, (g) => {
        g.fillStyle = 'rgba(0,0,0,0.85)';
        g.beginPath(); g.arc(70, 40, 20, 0, TAU); g.fill();                        // head, turned: the nose on the right
        g.beginPath(); g.moveTo(88, 42); g.lineTo(96, 48); g.lineTo(86, 52); g.fill();
        g.beginPath(); g.moveTo(44, 70); g.quadraticCurveTo(70, 56, 96, 70); g.lineTo(100, 150); g.lineTo(92, 250); g.lineTo(76, 250);
        g.lineTo(70, 165); g.lineTo(62, 250); g.lineTo(46, 250); g.lineTo(40, 150); g.closePath(); g.fill();
      });
      const shadow = k.plane(W, k.texMat(sil, { color: '#ffffff' }), 0.9, 1.8, -0.3, 0.95, WALL_FACE + 0.01);
      const iron = k.lit('#222');
      k.box(W, iron, 0.04, 0.04, 0.35, 0.9, 1.9, WALL_FACE + 0.17);                     // a bracket on the wall
      const lamp = k.group(W, 0.9, 1.9, WALL_FACE + 0.32);
      k.cyl(lamp, k.lit('#333'), 0.005, 0.005, 0.18, 0, -0.18); k.box(lamp, k.lit('#2a2a2a'), 0.16, 0.22, 0.16, 0, -0.42);
      k.orb(lamp, '#ffcf80', 0.05, 0, -0.31, 0);
      return (t) => {
        lamp.rotation.x = Math.sin(t * 1.4) * 0.35;
        shadow.scale.x = (t % 7) < 5.5 ? 1 : -1;
      };
    },
  },

  // CS Frost That Won't Melt: frost on the board's own window, beside a lit stove, handprints in it from outside.
  // Beat: another handprint presses into the frost; the stove burns on, and changes nothing.
  frostHands: {
    on: 'window',
    glow: true,
    paint(g, r) {
      soft(g, 128, 10, 80, 'rgba(170,210,255,A)', 0.3);
      g.strokeStyle = 'rgba(230,245,255,0.4)'; g.lineWidth = 1.1;
      for (let n = 0; n < 9; n++) {
        let x = 128 + (r() - 0.5) * 120, y = 14 + r() * 40, a = r() * 6.3;
        g.beginPath(); g.moveTo(x, y);
        for (let s = 0; s < 6; s++) { a += r() - 0.5; x += Math.cos(a) * 7; y += Math.sin(a) * 7; g.lineTo(x, y); }
        g.stroke();
      }
    },
    prop(k, P, c) {
      const W = c.wall, out = c.indoor ? -1 : 1;   // the handprints are on the outside of the glass
      const frost = k.tex('frostPane', 128, 128, (g) => {
        const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
        gr.addColorStop(0, 'rgba(225,240,255,0.92)'); gr.addColorStop(1, 'rgba(225,240,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
        g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 1;
        for (let n = 0; n < 60; n++) { const x = (n * 37) % 128, y = (n * 53) % 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 5); g.lineTo(x + 3, y + 12); g.stroke(); }
      });
      k.plane(W, k.texMat(frost), 2.6, 1.8, 0, 1.55, -out * GLASS_FACE);   // on the inside face of the glass
      const handTex = k.tex('handprint', 64, 64, (g) => {
        g.fillStyle = 'rgba(40,60,80,1)';
        g.beginPath(); g.ellipse(32, 40, 13, 15, 0, 0, TAU); g.fill();
        for (const [x, a] of [[18, -0.5], [25, -0.15], [33, 0], [41, 0.15], [47, 0.9]]) { g.save(); g.translate(x, 28); g.rotate(a); g.fillRect(-3, -20, 6, 20); g.restore(); }
      });
      const hands = [[-0.5, 1.9], [0.2, 1.5], [-0.15, 1.3]].map(([x, y]) => k.plane(W, k.texMat(handTex, { opacity: 0, color: '#ffffff' }), 0.24, 0.24, x, y, out * GLASS_FACE));
      const stove = k.group(P, 1.9, 0, 0.9);
      k.box(stove, k.lit('#1a1a1c'), 0.7, 0.8, 0.6); k.cyl(stove, k.lit('#1a1a1c'), 0.08, 0.08, 1.6, 0.15, 0.8, -0.1);
      const fire = k.orb(stove, '#ff7a20', 0.09, 0, 0.35, 0.31);
      return (t) => {
        hands.forEach((h, i) => { h.material.opacity = 0.85 * smooth(wave(t, 9, 1 + i * 2.2, 2 + i * 2.2)) * (1 - wave(t, 9, 8, 8.9)); });
        fire.set(0.75 + 0.25 * Math.sin(t * 11) * Math.sin(t * 5.3));
      };
    },
  },

  // BA Barricaded From Inside: furniture stacked against the board's own door from the inside, the room empty (it
  // stands just clear of the leaf's swing). Beat: the top of the pile shifts and settles, with no one here to touch
  // it.
  emptyBarricade: {
    on: 'door',
    paint(g, r) {
      g.strokeStyle = 'rgba(200,180,150,0.45)'; g.lineWidth = 2;   // scrapes, where it was dragged to the door
      for (let k = 0; k < 6; k++) { const x = 90 + k * 14 + r() * 6; g.beginPath(); g.moveTo(x, 40); g.lineTo(x - 20 + r() * 40, 170); g.stroke(); }
    },
    prop(k, P) {
      const wood = k.lit('#5a3c26'), dark = k.lit('#3a2618');
      k.box(P, wood, 1.3, 1.0, 0.5, 0, 0, 0.85);                                          // a dresser hard against it
      k.box(P, dark, 1.2, 0.05, 0.02, 0, 0.35, 1.11); k.box(P, dark, 1.2, 0.05, 0.02, 0, 0.7, 1.11);
      const table = k.group(P, 0.2, 1.0, 0.85, 0.2);
      k.box(table, wood, 0.9, 0.06, 0.6); for (const [x, z] of [[-0.4, -0.25], [0.4, -0.25], [-0.4, 0.25], [0.4, 0.25]]) k.box(table, dark, 0.05, 0.5, 0.05, x, 0.06, z);
      const chair = k.group(P, -0.3, 1.0, 1.1, -0.5);
      k.box(chair, wood, 0.45, 0.05, 0.45, 0, 0.45); k.box(chair, wood, 0.45, 0.5, 0.05, 0, 0.5, -0.2);
      for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.box(chair, dark, 0.04, 0.45, 0.04, x, 0, z);
      k.box(P, wood, 0.5, 0.7, 0.5, 1.05, 0, 0.75, 0, 0.3);                              // a chest jammed in beside
      return (t) => { const s = t % 5.5; chair.rotation.z = s < 0.5 ? Math.sin(s * 40) * 0.05 * (1 - s * 2) : 0; };
    },
  },

  // LH A Doorway That Repeats: the board's own doorway, and the same doorway again, and again, stepping out of it
  // into the room, each fainter (the picture: through it, the same room again, and your own back). Beat: the
  // doorways keep coming.
  repeatingDoor: {
    on: 'door',
    glow: true,
    paint(g) { soft(g, 128, 6, 90, 'rgba(140,90,255,A)', 0.35); },
    prop(k, P, c) {
      const echoes = [];
      for (let i = 0; i < 4; i++) {
        const g = k.group(c.wall, 0, 0, 0), mat = k.glow('#a070ff', 0);
        k.plane(g, mat, 0.12, 2.2, -0.66, 1.1, 0); k.plane(g, mat, 0.12, 2.2, 0.66, 1.1, 0); k.plane(g, mat, 1.44, 0.12, 0, 2.16, 0);
        k.plane(g, k.glow('#2a1050', 0), 1.2, 2.1, 0, 1.05, -0.01);   // a darker room seen through each
        echoes.push(g);
      }
      return (t) => echoes.forEach((g, i) => {
        const u = ((t * 0.18 + i / 4) % 1);
        g.position.z = 0.3 + u * 1.9;
        g.children.forEach((o, n) => { o.material.opacity = (n < 3 ? 0.7 : 0.25) * Math.sin(Math.PI * u); });
      });
    },
  },

  // PL Wandering Lights: pale lights low over wet ground; a dropped flashlight, still on. Beat: the lights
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

  // RF Roots Grown Overnight: roots up through the floorboards, or the pavement, that weren't there yesterday, with
  // pale blossoms. Two stagings: boards prised up indoors, slabs heaved up outdoors. Beat:
  // the blossoms open and close, slowly, as if breathing.
  overnightRoots: {
    paint(g, r) {
      g.strokeStyle = 'rgba(20,12,6,0.7)'; g.lineWidth = 2;
      for (let k = 0; k < 9; k++) { const x = 40 + r() * 170, y = 40 + r() * 170; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50); g.stroke(); }
      soft(g, 128, 128, 90, 'rgba(30,20,10,A)', 0.4);
    },
    prop(k, P, c) {
      if (c.indoor) {
        const plank = k.lit('#6a4a30');
        for (let i = 0; i < 6; i++) k.box(P, plank, 0.38, 0.06, 2.8, -1.1 + i * 0.42, 0.02, 0, i === 2 ? 0.25 : 0, 0, i === 3 ? -0.3 : 0);
      } else {
        const slab = k.lit('#4a4a48');
        for (let i = 0; i < 5; i++) { const a = i * 1.26 + 0.3; k.box(P, slab, 0.9, 0.12, 0.7, Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75, Math.sin(a) * 0.35, a, -Math.cos(a) * 0.35); }
        for (let i = 0; i < 8; i++) k.add(P, new THREE.DodecahedronGeometry(0.08, 0), k.lit('#2a1d12'), Math.cos(i) * 1.3, GROUND, Math.sin(i * 1.7) * 1.2);
      }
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

  // CH A Child's Shoe: one small shoe, laces still tied, pointing away from home. The space turns toward the
  // nearest front door (its local +x); the toe points the other way. Beat: the laces stir with no wind.
  childShoe: {
    paint(g, r) {
      g.fillStyle = 'rgba(40,30,20,0.35)';   // small scuffs leading away from the door
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(170 - k * 26, 128 + (k % 2 ? 8 : -8), 6, 3.5, 0, 0, TAU); g.fill(); }
      specks(g, r, 20, 'rgba(30,24,16,0.4)', 60, 90, 140, 80, 1.5);
    },
    prop(k, P) {
      const shoe = k.group(P, -0.4, GROUND, 0.1, Math.PI + 0.25);   // toe pointing away from the door
      shoe.scale.setScalar(2.2);                                     // twice life size, to read
      k.box(shoe, k.lit('#e8e4dc'), 0.42, 0.05, 0.18, 0, 0, 0);
      k.add(shoe, new THREE.CapsuleGeometry(0.075, 0.24, 3, 8), k.lit('#b02028'), 0.02, 0.1, 0, 0, 0, Math.PI / 2);
      k.box(shoe, k.lit('#8a1820'), 0.14, 0.12, 0.16, -0.12, 0.05, 0);
      const lace = k.lit('#f4f2ee'), bow = k.group(shoe, 0.02, 0.19, 0);
      const loops = [-1, 1].map((s) => k.add(bow, new THREE.TorusGeometry(0.035, 0.008, 4, 10), lace, 0, 0, s * 0.03, Math.PI / 2, 0, s * 0.6));
      k.tube(bow, lace, [[0, 0, 0], [0.05, -0.04, 0.05], [0.08, -0.1, 0.06]], 0.006, 6);
      return (t) => loops.forEach((l, i) => { l.rotation.y = Math.sin(t * 2.3 + i * 2) * 0.35; });
    },
  },

  // HR Long Wet Hair: a strand wound round the handle of the board's own door, wet, longer than anyone in town
  // wears it; it follows the leaf. Beat: it drips, steadily, onto a dry floor.
  wetHair: {
    on: 'door',
    paint(g, r) {
      g.fillStyle = 'rgba(15,25,30,0.5)'; blob(g, 128, 18, 22, r, 12);   // the wet at the door
      specks(g, r, 12, 'rgba(15,25,30,0.4)', 100, 30, 56, 60, 2);       // drips leading off
    },
    prop(k, P, c) {
      const L = c.leaf, f = c.face, hair = k.lit('#1c1816', { emissive: '#101820' });
      const kx = KNOB.u, ky = KNOB.v, kz = f * KNOB.z;
      k.add(L, new THREE.CircleGeometry(0.32, 14), k.own('#0e1a20', { opacity: 0.8 }), kx, GROUND + 0.005, f * 0.4, -Math.PI / 2);
      const ends = [];
      for (let i = 0; i < 9; i++) {
        const pts = [];
        for (let s = 0; s < 8; s++) { const a = s * 1.3 + i * 0.4; pts.push([kx + Math.cos(a) * 0.06, ky + Math.sin(a) * 0.06, kz + f * s * 0.006]); }
        const a = i * 0.7, end = [kx + Math.cos(a) * 0.18, GROUND + 0.01, f * (0.42 + Math.sin(a) * 0.12)];
        pts.push([kx + (i - 4) * 0.008, ky - 0.4, kz + f * 0.03], [kx + (i - 4) * 0.015, 0.2, kz + f * 0.1], [kx + (i - 4) * 0.03, GROUND + 0.02, f * 0.34], end);
        k.tube(L, hair, pts, 0.016, 40);
        if (i % 3 === 0) ends.push([kx + (i - 4) * 0.01, ky - 0.45, kz + f * 0.04]);
      }
      const drops = ends.map(() => k.add(L, new THREE.SphereGeometry(0.025, 6, 4), k.own('#9cc4d8', { opacity: 0.85 })));
      return (t) => drops.forEach((d, i) => {
        const u = ((t * 0.8 + i * 0.37) % 1), e = ends[i];
        d.position.set(e[0], e[1] - (e[1] - GROUND) * u * u, e[2]); d.scale.y = 1 + u;
      });
    },
  },

  // PB Blood With No Body: a pool with no trail and no victim; a fresh drop falls into it from above, from
  // nothing (one staging for a room or out of doors: the board draws no ceilings, so it falls out of the air).
  // Beat: the drop gathers in the empty air, falls, and rings the pool.
  woundlessBlood: {
    paint(g, r) {
      g.fillStyle = 'rgba(48,2,4,0.95)'; blob(g, 128, 132, 36, r, 20);
      g.fillStyle = 'rgba(85,6,10,0.6)'; blob(g, 122, 127, 20, r, 12);
      g.fillStyle = 'rgba(255,200,200,0.14)'; g.beginPath(); g.ellipse(114, 120, 10, 4, -0.4, 0, TAU); g.fill();
    },
    prop(k, P) {
      const drop = k.add(P, new THREE.SphereGeometry(0.04, 8, 6), k.lit('#6a0008'));
      const ring = k.add(P, new THREE.RingGeometry(0.85, 1, 24), k.own('#7a0a10', { opacity: 0, side: THREE.DoubleSide }), 0, GROUND + 0.02, 0.1, -Math.PI / 2);
      return (t) => {
        const u = (t % 1.8) / 1.8;
        const fall = clamp01((u - 0.25) / 0.35);
        drop.visible = u > 0.05 && fall < 1;
        drop.position.set(0, 2.5 - (2.5 - GROUND) * fall * fall, 0.1);
        drop.scale.setScalar(u < 0.25 ? 0.3 + u * 2.8 : 1);
        drop.scale.y *= 1 + fall * 1.5;
        const sp = clamp01((u - 0.6) / 0.4);
        ring.scale.setScalar(0.05 + sp * 0.25); ring.material.opacity = sp > 0 ? 0.9 * (1 - sp) : 0;
      };
    },
  },

  // SY Torn Open From Above: part of a roof wrenched away from above. Two stagings: in a room,
  // the roof come down onto the floor (a split rafter, shingles, laths); outdoors, against the board's own wall,
  // what fell from its top (a gutter torn down, shingles at its foot). Beat: ragged dark scraps drift down from
  // above, and one caught on a nail lifts and falls: feather or hide, nobody could say (a bat leaves it as well as a
  // bird; designer, 2026-12-29).
  skyTorn: {
    on: 'wall',
    paint(g, r) {
      g.fillStyle = 'rgba(40,36,34,0.7)';
      for (let k = 0; k < 18; k++) { g.save(); g.translate(60 + r() * 140, 30 + r() * 140); g.rotate(r() * 6.3); g.fillRect(-8, -4, 16, 8); g.restore(); }
    },
    prop(k, P, c) {
      const shingle = k.lit('#4a423c'), rafter = k.lit('#8a6a44');
      const outside = !!c.edge;   // against a wall, out of doors
      const z0 = outside ? 0.9 : 0, top = outside ? 2.6 : 3.4;
      for (let i = 0; i < 9; i++) k.box(P, shingle, 0.32, 0.04, 0.25, -1.2 + (i % 5) * 0.55 + Math.sin(i) * 0.2, GROUND, z0 + (Math.floor(i / 5) - 0.5) * 0.7 + Math.cos(i * 2) * 0.2, 0, i * 0.8, 0.15);
      let scrap;
      if (outside) {
        const W = c.wall, tin = k.lit('#6a6e70');
        k.box(W, tin, 1.6, 0.12, 0.16, -0.6, 2.45, WALL_FACE + 0.08);                       // the gutter still up
        const torn = k.group(W, 0.2, 2.5, WALL_FACE + 0.1);
        k.box(torn, tin, 1.5, 0.12, 0.16, 0.75, -0.06, 0); torn.rotation.z = -1.1;          // and the length torn down
        scrap = k.group(W, -1.2, 2.2, WALL_FACE + 0.02);
      } else {
        const beam = k.group(P, 0.2, GROUND, 0.3, 0.5);
        k.box(beam, rafter, 2.6, 0.14, 0.14, 0, 0, 0, 0, 0, 0.12);                          // a rafter come down
        for (let i = 0; i < 3; i++) k.box(beam, rafter, 0.06, 0.5, 0.06, 1.25, 0.1, -0.06 + i * 0.06, 0, 0, -0.9 + i * 0.3);   // split end
        for (let i = 0; i < 5; i++) k.box(P, k.lit('#a08a6a'), 1.1, 0.02, 0.05, -1.0 + i * 0.2, GROUND, -0.8 + i * 0.12, 0, 0.4 + i * 0.3);   // laths
        scrap = k.group(beam, -0.9, 0.2, 0.08);
      }
      // A torn scrap, ragged all round, hanging from its top: neither a feather's blade nor a neat piece of hide.
      const rag = new THREE.ShapeGeometry(new THREE.Shape([[-0.3, 0], [0.12, 0.04], [0.42, -0.1], [0.3, -0.34], [0.5, -0.56], [0.2, -0.62], [0.16, -1], [-0.06, -0.7], [-0.26, -0.86], [-0.3, -0.5], [-0.5, -0.36]].map(([x, y]) => new THREE.Vector2(x, y))));
      const dark = k.lit('#1a1411', { side: THREE.DoubleSide });
      k.add(scrap, rag, dark, 0, 0, 0).scale.set(0.26, 0.32, 1);
      const scraps = Array.from({ length: 6 }, (_, i) => {
        const m = k.add(P, rag, dark), s = 0.13 + (i % 3) * 0.03;
        m.scale.set(s, s * 1.2, 1);
        return { m, a: i * 1.7 };
      });
      return (t) => {
        scrap.rotation.x = 0.4 + Math.sin(t * 2.1) * 0.35;
        scraps.forEach((f, i) => {
          const u = ((t * 0.16 + i / 6) % 1);
          f.m.position.set(Math.sin(t * 0.9 + f.a) * 0.8, top + 0.8 - u * (top + 0.7), z0 + 0.3 + Math.cos(t * 0.7 + f.a) * 0.5);
          f.m.rotation.set(t * 1.5 + f.a, t + f.a, Math.sin(t * 2 + f.a));
        });
      };
    },
  },

  // BN Bones Picked Clean: stacked by size, like firewood. Beat: the top bone rolls, and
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

  // BU A Burn That Didn't Spread: a scorch in the floorboards, or the dry grass, and nothing around it singed. A
  // plain scorch, no print in it (a paw would name the Hellhounds; designer, 2026-12-29). Two stagings: boards indoors, a ring of dry grass outdoors. Beat: thin smoke, and embers that breathe.
  coldBurn: {
    paint(g, r) { specks(g, r, 30, 'rgba(15,10,8,0.35)', 60, 60, 136, 136, 3); },
    prop(k, P, c) {
      if (c.indoor) {
        const plank = k.lit('#7a5a3a');
        for (let i = 0; i < 6; i++) k.box(P, plank, 0.4, 0.06, 2.6, -1.05 + i * 0.42, 0.02, 0);
      } else {
        const straw = k.lit('#9a8a52');   // dry grass, all round it and untouched
        for (let i = 0; i < 26; i++) {
          const a = i * 2.4, r = 0.95 + (i % 5) * 0.12;
          k.add(P, new THREE.ConeGeometry(0.06, 0.3 + (i % 3) * 0.08, 4), straw, Math.cos(a) * r, 0.15, Math.sin(a) * r, Math.sin(i) * 0.3, 0, Math.cos(i) * 0.3);
        }
      }
      const scorch = k.tex('scorch', 128, 128, (g) => {
        const gr = g.createRadialGradient(64, 70, 4, 64, 70, 46);
        gr.addColorStop(0, 'rgba(5,3,2,1)'); gr.addColorStop(0.7, 'rgba(25,12,6,0.95)'); gr.addColorStop(1, 'rgba(60,30,10,0)');
        g.fillStyle = gr; g.beginPath();   // one uneven patch, its edge licked out all round
        for (let i = 0; i < 40; i++) {
          const a = (i / 40) * TAU, r = 37 + Math.sin(a * 3 + 1) * 4 + Math.sin(a * 7) * 3 + (i % 2) * 2.5;
          g.lineTo(64 + Math.cos(a) * r, 70 + Math.sin(a) * r);
        }
        g.closePath(); g.fill();
      });
      k.plane(P, k.texMat(scorch, { color: '#ffffff' }), 2.2, 2.2, 0, 0.085, 0, -Math.PI / 2);
      const embers = k.add(P, new THREE.CircleGeometry(0.26, 12), k.glow('#ff5a10', 0.3), 0, 0.09, 0.08, -Math.PI / 2);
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

  // SM A Dismantled Engine: an engine taken apart bolt by bolt and laid out in a row, still running, slick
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

  // CP Pavement Cracked by Footsteps: a line of cracks one stride apart, from something far too heavy. Beat: the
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

  // HF Hoofprints From Nowhere: hoofprints that begin from nothing and lead to a front door. The space
  // turns toward the nearest front door (its local +x); the prints begin from nothing and run that way. Beat: they
  // press in again from where they begin, one after another, toward the door.
  hoofprints: {
    paint(g) {
      g.strokeStyle = 'rgba(20,14,10,0.45)';
      for (let k = 0; k < 6; k++) hoof(g, 40 + k * 36, 128 + (k % 2 ? 12 : -12), 1.6, Math.PI / 2);
    },
    prop(k, P) {
      const prints = [];
      for (let i = 0; i < 8; i++) {
        const mat = k.own('#160f0a', { opacity: 0 });
        prints.push(k.add(P, new THREE.TorusGeometry(0.13, 0.04, 4, 12, Math.PI * 1.4), mat, -2.6 + i * 0.75, GROUND, (i % 2 ? 0.3 : -0.3), -Math.PI / 2, 0, -Math.PI / 2 + 0.35));
      }
      return (t) => prints.forEach((m, i) => {
        const a = wave(t, 8, i * 0.7, i * 0.7 + 0.2), out = wave(t, 8, 7.1, 7.8);
        m.material.opacity = 0.95 * smooth(a) * (1 - out);
      });
    },
  },

  // WD Wards Torn Down: charms torn from the board's own doorframe, a salt line scattered across the threshold, fresh
  // letters chalked on the wall beside it in a script no one here reads. Beat: a torn charm flutters; the chalk
  // glows, faintly, and fades.
  tornWards: {
    on: 'door',
    paint(g, r) {
      g.fillStyle = 'rgba(240,240,235,0.75)';   // the salt line, just inside the door: broken in the middle
      for (let k = 0; k < 120; k++) {
        const x = 40 + k * 1.5 + (r() - 0.5) * 4, gap = x > 110 && x < 150;
        if (!gap || r() < 0.15) { g.beginPath(); g.arc(x, 16 + (r() - 0.5) * (gap ? 30 : 5), 1.4, 0, TAU); g.fill(); }
      }
    },
    prop(k, P, c) {
      const W = c.wall;
      const charm = k.tex('charm', 32, 96, (g) => {
        g.fillStyle = '#d8b84a'; g.fillRect(0, 0, 32, 96);
        g.strokeStyle = '#a01818'; g.lineWidth = 2;
        for (let l = 0; l < 6; l++) { g.beginPath(); g.moveTo(8, 10 + l * 14); g.lineTo(24, 14 + l * 14); g.lineTo(10, 20 + l * 14); g.stroke(); }
      });
      const charmMat = k.texMat(charm, { emissive: '#4a3c12' });   // paper catches what light there is
      const post = DOOR_U / 2 + 0.06;
      k.plane(W, charmMat, 0.1, 0.36, c.hingeX + Math.sign(c.hingeX) * 0.06, 1.6, CASING_FACE, 0, 0, 0.1);   // the one left
      const torn = k.group(W, c.latchX + Math.sign(c.latchX) * 0.06, 1.9, CASING_FACE);
      k.plane(torn, charmMat, 0.1, 0.24, 0, -0.12, 0);
      k.plane(P, charmMat, 0.14, 0.42, 0.3, GROUND, 0.9, -Math.PI / 2, 0, 0.7);                               // and one on the floor
      const chalk = k.tex('chalk', 64, 128, (g) => {
        g.strokeStyle = 'rgba(240,240,255,0.95)'; g.lineWidth = 2.2; g.lineCap = 'round';
        for (let l = 0; l < 5; l++) {
          const y = 14 + l * 24;
          g.beginPath(); g.moveTo(14, y); g.lineTo(26, y + 10); g.lineTo(38, y); g.moveTo(44, y + 2); g.arc(48, y + 8, 6, 3.5, 1.5); g.stroke();
        }
      });
      const glyphs = [-1, 1].map((s) => k.plane(W, k.texMat(chalk, { emissive: '#000000', color: '#ffffff' }), 0.45, 0.9, s * (post + 0.55), 1.2, WALL_FACE + 0.01));
      k.box(P, k.lit('#7a7a74'), 0.12, 0.05, 0.12, -0.3, GROUND, 0.55); k.box(P, k.lit('#7a7a74'), 0.1, 0.05, 0.09, -0.15, GROUND, 0.65, 0, 0.7);   // a hagstone in pieces
      return (t) => {
        torn.rotation.x = 0.3 * Math.sin(t * 3.1) * Math.sin(t * 0.7);
        const g = 0.25 * (0.5 + 0.5 * Math.sin(t * 0.8)); glyphs.forEach((p) => p.material.emissive.setRGB(g * 0.8, g * 0.8, g));
      };
    },
  },
};

// Build a clue's prop at cell scale: returns { group, tick, ctx }. ctx: where it stands (see the top of this file);
// c.wall and c.leaf are made here, for render/discoveries.js to keep up with the board.
export function buildClue(kit, visual, ctx = {}) {
  const clue = CLUES[visual];
  if (!clue?.prop) return null;
  const group = new THREE.Group();
  const P = new THREE.Group();
  P.scale.setScalar(1 / METERS_PER_CELL);
  group.add(P);
  const c = { indoor: false, edge: null, door: false, hingeX: -DOOR_U / 2, latchX: DOOR_U / 2, face: 1, beyondIndoor: false, ...ctx };
  c.wall = kit.group(P);
  c.leaf = kit.group(P, c.hingeX, 0, 0, c.hingeX < 0 ? 0 : Math.PI);
  if (!c.edge) c.wall.visible = c.leaf.visible = false;   // nothing to hang on: only what stands on the ground shows
  const tick = clue.prop(kit, P, c) ?? null;
  // What hangs on the edge stands on the edge's floor (render/discoveries.js sets its height), not on the ground of
  // whichever space each piece's centre happens to be over.
  if (c.edge) for (const part of [c.wall, c.leaf]) part.traverse((o) => { if (o.isMesh) o.material = kit.unlifted(o.material); });
  group.traverse((o) => { if (o.isMesh) o.raycast = () => {}; });
  return { group, tick, ctx: c };
}
