// What a Global does to the town, for as long as it lasts (docs/EVENT_SCENES.md, "The Globals"): "the town acts". Its light
// (read by app/loop.js through `mood`), its lamps (dread.js uOut), its trees, and what's put up in it. One at a time.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { parseEdgeKey } from '../core/state.js';
import { terrainHeight, terrainify } from './terrain.js';
import { dreadUniforms } from './dread.js';
import { fade, halo, poolOf, softBall } from '../play/softLight.js';

// How far each has come over the town (0 to 1), and what the night's light is to make of it.
export const mood = { moon: 0, wind: 0, storm: 0, flash: 0 };
const EASE = 1.1;              // seconds, without a scene
const quiet = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const smooth = (u) => { const k = Math.max(0, Math.min(1, u)); return k * k * (3 - 2 * k); };

// `sound(name, opts)`; `lit(cell)`: whether a space is lit now; `church()`: its spaces; `goingOut(fn)`: which
// spaces' lights are out so far (tileLook.js setGoingOut).
export function createTownMood({ group, grid, cellToWorld, size, sound, lit, church, ids, eye, goingOut }) {
  let id = null, k = 1, secs = EASE, t = 0, cur = null, scene = false, next = 0;
  const own = (o) => { o.traverse((n) => { n.raycast = () => {}; n.frustumCulled = false; }); return o; };
  const mat = (col, more = {}, lift = false) => { const x = new THREE.MeshBasicMaterial({ color: col, ...more }); terrainify(x, lift ? { bridge: true } : { none: true }); return x; };
  // (Drawn after the glass and the water, or they'd hide it.)
  const last = (o, n = 5) => { o.renderOrder = n; return o; };
  const light = (geo, col, opacity, lift = false) => last(new THREE.Mesh(geo, mat(col, { transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: !!geo.attributes.color }, lift)));
  const at = (i) => { const { x, y } = grid.coords(i); return cellToWorld(x, y); };
  const inside = (i) => i >= 0 && grid.cells[i]?.area === 'indoor';
  const van = () => grid.cells.findIndex((c) => c.sub === 'start');
  const height = (x, z) => terrainHeight(x, z, { bridge: true });
  const drop = (root) => { group.remove(root); root.traverse((o) => { o.geometry?.dispose(); for (const x of [].concat(o.material ?? [])) { x.map?.dispose(); x.dispose(); } o.dispose?.(); }); };

  // The edges of a kind with a room on one side: { p: its middle, vertical, inn: the space inside, dir: +1 when that's the east or south one }.
  function edges(fits) {
    const out = [];
    for (const [key, type] of grid.allEdges()) {
      if (!fits(type)) continue;
      const { o, x, y } = parseEdgeKey(key), ax = o === 'v' ? x - 1 : x, ay = o === 'v' ? y : y - 1;
      const a = grid.inBounds(ax, ay) ? grid.index(ax, ay) : -1, b = grid.inBounds(x, y) ? grid.index(x, y) : -1;
      if (inside(a) === inside(b)) continue;
      const inn = inside(b) ? b : a, dir = inside(b) ? 1 : -1, c = at(inn), vertical = o === 'v';
      out.push({ p: new THREE.Vector3(c.x - (vertical ? 0.5 * dir : 0), height(c.x, c.z) + size().floor, c.z - (vertical ? 0 : 0.5 * dir)), vertical, inn, dir });
    }
    return out;
  }
  // Something flat at an edge, `off` metres to the inside of it, `up` metres off the floor.
  const place = (o, e, up, off) => { const d = m(off) * e.dir; o.position.set(e.p.x + (e.vertical ? d : 0), e.p.y + m(up), e.p.z + (e.vertical ? 0 : d)); o.rotation.y = e.vertical ? Math.PI / 2 : 0; return o; };

  const MAKE = {
    // Cloud over the roofs, drawing off: its shadow goes with it.
    'bright-moon'(root) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      for (let n = 0; n < 46; n++) { const a = n * 2.4, r = 44 * Math.sqrt(n / 46), x = 64 + r * Math.cos(a), y = 64 + r * Math.sin(a), R = 13 + (n * 7) % 9, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(255,255,255,.55)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat(0x05070c, { map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
      const W = Math.max(grid.cols, grid.rows) * 1.9;
      cloud.scale.set(W, 1, W); cloud.position.y = m(11); cloud.renderOrder = 8; root.add(cloud);
      return (dt, u) => { mood.moon = u; cloud.visible = u < 1; cloud.position.x = W * 0.95 * u; cloud.material.opacity = 0.9 * Math.min(1, 2.4 * (1 - u)); };
    },
    // Leaves and paper streaming down the wind (the trees bend by dread.js, the same way). None indoors.
    'strong-winds'(root) {
      const N = 340, leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), col = new THREE.Color(), o = new THREE.Object3D();
      terrainify(leaves.material, { none: true });
      const w = grid.cols / 2 + 2, d = grid.rows / 2 + 2, bits = Array.from({ length: N }, (_, n) => ({ x: (Math.random() * 2 - 1) * w, z: (Math.random() * 2 - 1) * d, y: 0.05 + 0.4 * Math.random() ** 2, v: 1.5 + 1.7 * Math.random(), s: Math.random() * 9, big: n % 5 === 0 }));
      bits.forEach((b, n) => leaves.setColorAt(n, col.set(b.big ? '#7c7a70' : ['#4a3216', '#5c4018', '#38341a', '#472a14'][n % 4])));
      root.add(leaves);
      let a = 0, told = false;
      return (dt, n0) => {
        const u = Math.min(1, n0 * 3);
        mood.wind = u; a += dt;
        if (scene && !told) { told = true; sound('gale'); }
        bits.forEach((b, n) => {
          const gust = 0.65 + 0.35 * Math.sin(a * 0.9 + b.x * 0.2);
          b.x += b.v * gust * dt; b.z += b.v * 0.3 * gust * dt;
          if (b.x > w) { b.x = -w; b.z = (Math.random() * 2 - 1) * d; }
          if (b.z > d) b.z = -d;
          const i = grid.inBounds(Math.floor(b.x + grid.cols / 2), Math.floor(b.z + grid.rows / 2)) ? grid.index(Math.floor(b.x + grid.cols / 2), Math.floor(b.z + grid.rows / 2)) : -1, far = scene && t < secs ? 2.6 : 1, k2 = inside(i) ? 0 : u * far * m(b.big ? 0.36 : 0.26);     // (bigger from up there)
          o.position.set(b.x, height(b.x, b.z) + b.y * far + 0.07 * Math.sin(a * 2.3 + b.s), b.z);
          o.rotation.set(a * (3 + b.v) + b.s, a * 2.1 + b.s, a * 1.3);
          o.scale.set(k2, k2 * (b.big ? 1.3 : 0.6), k2); o.updateMatrix(); leaves.setMatrixAt(n, o.matrix);
        });
        leaves.instanceMatrix.needsUpdate = true;
      };
    },
    // One strike close by, then far flashes: one swell of light each, seconds apart (never a strobe).
    'lightning-storm'(root) {
      const bolt = new THREE.Group(), glow = halo(light(softBall(3.2), 0xa8c0ff, 0), 0.4), skin = mat(0xe8f0ff, { transparent: true, depthWrite: false, fog: false });
      const spot = new THREE.Vector3(-grid.cols * 0.16, 0, -grid.rows / 2 - 1.2); spot.y = height(spot.x, spot.z);
      const rod = (a, b, r) => { const v = b.clone().sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, v.length(), 5), skin); o.position.copy(a).addScaledVector(v, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); bolt.add(o); };
      let p = spot.clone(), s = 5;
      const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1;
      for (let n = 0; n < 13; n++) {
        const q = new THREE.Vector3(p.x + rnd() * 0.42, p.y + 0.72, p.z + rnd() * 0.3);
        rod(p, q, 0.032);
        if (n % 3 === 2) { let a = q; for (let j = 0; j < 3; j++) { const b = new THREE.Vector3(a.x + (0.3 + 0.2 * rnd()) * (n % 2 ? 1 : -1), a.y - 0.3 - 0.15 * rnd(), a.z + 0.15 * rnd()); rod(a, b, 0.014); a = b; } }
        p = q;
      }
      glow.position.copy(spot).y += 0.6; root.add(bolt, glow);
      let f = 0, strike = 0, struck = false;
      next = 9;
      return (dt, u) => {
        mood.storm = u;
        if (scene && !struck && u > 0.16) { struck = true; strike = 1; f = 1; sound('thunderclap'); }
        if ((next -= dt) <= 0) { next = 10 + 14 * Math.random(); f = 0.4; sound('thunder', { gain: 0.8 }); }
        f = Math.max(0, f - dt * (strike > 0 ? 1.7 : 1.3)); strike = Math.max(0, strike - dt * 1.9);
        bolt.visible = glow.visible = strike > 0; skin.opacity = Math.min(1, strike * 1.7); glow.material.opacity = strike * 0.8;
        mood.flash = f * f * (quiet() ? 0.3 : 1);
      };
    },
    // Out from the edges in, a block at a time, the clocktower last. The van's own lights stay on.
    'power-outage'() {
      const [t0] = grid.clocktowers(), mid = t0 >= 0 ? at(t0) : new THREE.Vector3(), v = van(), h = v >= 0 ? at(v) : new THREE.Vector3(1e3, 0, 0), far = Math.hypot(grid.cols, grid.rows) * 0.62;
      dreadUniforms.uOutKeep.value.set(h.x, h.z, v >= 0 ? 3.4 : 0);
      let step = -1;
      return (dt, u) => {
        const r = far * (1 - Math.min(1, u * 1.08));
        dreadUniforms.uOut.value.set(mid.x, mid.z, u >= 0.93 ? -1 : r, scene && u < 1 ? 1 : 0);
        const n = Math.floor(u * 6);
        if (scene && n !== step && u < 1) {
          step = n; sound('breaker');
          // (The light on the floors goes with the lamps: every space out there, by the same blocks as dread.js.)
          const q = (v) => (Math.floor(v / 3) + 0.5) * 3, r1 = far * (1 - Math.min(1, ((n + 1) / 6) * 1.08));
          if (n > 0) goingOut((i) => { const p = at(i); return Math.hypot(q(p.x) - mid.x, q(p.z) - mid.z) > r1; });
        }
      };
    },
    // Lights go on, and curtains are pulled across them. They stay shut.
    'town-in-panic'(root) {
      const W = 1.42, H = 2.1, list = edges((x) => x === 'window'), cloth = last(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0, 0), new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.94, emissive: 0x140d08 }), list.length * 2), 6), o = new THREE.Object3D(), c = new THREE.Color();
      terrainify(cloth.material, { none: true });
      const warm = light(new THREE.PlaneGeometry(m(W * 3.6), m(H)), 0xffb860, 0), panes = list.map((e) => { const p = place(warm.clone(), e, 1.72, 0.16); root.add(p); return p; });
      list.forEach((e, n) => { for (const s of [0, 1]) cloth.setColorAt(n * 2 + s, c.set(['#6a4038', '#4c5a48', '#6a5a3c', '#3c4a60', '#5a3a50'][(n * 7 + 3) % 5])); });
      if (list.length) root.add(cloth);
      let told = 0;
      return (dt, u) => {
        warm.material.opacity = u < 0.18 ? u * 3 : 0.54 - 0.4 * smooth((u - 0.45) / 0.4);
        for (const p of panes) p.material = warm.material;
        list.forEach((e, n) => {
          const late = ((n * 37) % 11) / 11, shut = smooth((u - 0.28 - 0.4 * late) / 0.22), half = m(2.9);
          for (const s of [-1, 1]) {
            place(o, e, 1.72, 0.3);
            const x = half * s; o.position.x += e.vertical ? 0 : x; o.position.z += e.vertical ? -x : 0;
            o.rotation.y = (e.vertical ? Math.PI / 2 : 0) + (s > 0 ? Math.PI : 0);
            o.scale.set(half * (0.14 + 0.88 * shut), m(H), m(0.06)); o.updateMatrix(); cloth.setMatrixAt(n * 2 + (s > 0 ? 1 : 0), o.matrix);
          }
        });
        cloth.instanceMatrix.needsUpdate = true;
        if (scene && !told) { told = 1; sound('voices'); }
        if (scene && told === 1 && u > 0.35) { told = 2; sound('alarm'); }
      };
    },
    // The church's windows and doorways, warm from the inside; light on the ground before its doors.
    'church-sanctuary'(root) {
      const cells = new Set(church()), on = (e) => cells.has(e.inn), glows = [];
      const add = (o, k0) => { root.add(o); glows.push([o, k0]); return o; };
      for (const e of edges((x) => x === 'window').filter(on)) { add(place(light(new THREE.PlaneGeometry(m(5.9), m(2.2)), 0xffb050, 0), e, 1.72, 0.12), 0.5); add(place(light(poolOf(m(4)), 0xffa040, 0, true), e, 0, -2.4), 0.3).position.y = 0.012; }
      for (const e of edges((x) => /door/i.test(x)).filter(on)) {
        add(place(light(new THREE.PlaneGeometry(m(1.15), m(2.05)), 0xffc070, 0), e, 1.05, 0.02), 0.85);
        add(place(light(poolOf(m(6)), 0xffb050, 0, true), e, 0, -3), 0.6).position.y = 0.014;
        const ball = add(place(halo(light(softBall(m(2.2)), 0xffb050, 0), 0.3), e, 1.7, -0.3), 0.5); ball.rotation.y = 0;
      }
      for (const i of cells) { const p = at(i), o = add(light(poolOf(m(6)), 0xffa040, 0, true), 0.22); o.position.set(p.x, size().floor + 0.01, p.z); }
      let told = false;
      return (dt, u) => { for (const [o, k0] of glows) o.material.opacity = k0 * smooth(u * 1.6) * (0.94 + 0.06 * Math.sin(t * 1.7 + o.position.x * 3)); if (scene && !told && u > 0.12) { told = true; sound('door-creak'); } };
    },
    // A lit sign over the doors of every building with a light on in it.
    'emergency-shelter'(root) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 80;
      const g = c.getContext('2d'); g.fillStyle = '#123a22'; g.fillRect(0, 0, 256, 80); g.strokeStyle = '#e8f0e0'; g.lineWidth = 5; g.strokeRect(6, 6, 244, 68); g.fillStyle = '#f4f8ea'; g.font = '900 50px "Arial Narrow", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SHELTER', 128, 43);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      const face = mat(0xffffff, { map }), rim = mat(0x20241f), W = 2.7, H = 0.84, signs = [];
      for (const e of shelterDoors()) {
        const s = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(m(W), m(H), m(0.14)), rim), a = new THREE.Mesh(new THREE.PlaneGeometry(m(W), m(H)), face), glow = light(poolOf(m(4)), 0x90ffb0, 0, true);
        place(s, e, 0, -0.36); s.position.y = e.p.y + size().doorTop + m(0.62);
        a.position.z = m(0.075) * -e.dir; if (e.dir > 0) a.rotation.y = Math.PI;
        if (e.vertical) { a.position.z = m(0.075) * -e.dir; }
        s.add(box, a); root.add(s);
        place(glow, e, 0, -1.7).position.y = 0.014; root.add(glow);
        signs.push({ s, a, glow, wait: 0 });
      }
      signs.sort((p, q) => p.s.position.x - q.s.position.x).forEach((s, n) => { s.wait = 0.26 + 0.5 * (n / Math.max(1, signs.length - 1)); });
      return (dt, u) => { for (const s of signs) { const on = u >= s.wait || !scene; if (on && !s.on && scene) sound('breaker', { gain: 0.6 }); s.on = on; s.a.visible = on; s.glow.material.opacity = on ? 0.3 : 0; } };
    },
    // From a lamp on the van's roof, round the town and back, all night. Always the whole beam: a light with nothing
    // behind it is evidence.
    searchlight(root) {
      const v = van(), h = v >= 0 ? at(v) : new THREE.Vector3(0, 0, grid.rows / 2), up = height(h.x, h.z) + m(4.2), from = new THREE.Vector3(h.x, up, h.z);
      const strip = new THREE.PlaneGeometry(2, 1, 12, 10).translate(0, 0.5, 0);
      fade(strip, (x, y) => (1 - Math.abs(x)) ** 1.6 * (1 - y ** 2.2));     // (flat, turned to whoever looks: a cone has an edge)
      for (let n = 0, p = strip.attributes.position; n < p.count; n++) p.setX(n, p.getX(n) * (0.09 + 1.2 * p.getY(n)));
      const beam = light(strip, 0xdfe8ff, 0), pool = light(poolOf(1.35), 0xe8eeff, 0, true), lamp = halo(light(softBall(0.75), 0xe8eeff, 0), 0.3);
      lamp.position.copy(from); root.add(beam, pool, lamp);
      const aim = Math.atan2(-h.x, -h.z), to = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), face = new THREE.Vector3(), turn = new THREE.Matrix4();
      let a = -1.2, told = false;
      return (dt, u) => {
        a += dt * (scene && k < 1 ? 0.85 : 0.2);
        const yaw = aim + 0.72 * Math.sin(a), d = 8.5 + 3.5 * Math.sin(a * 0.63);
        to.set(h.x + Math.sin(yaw) * d, 0, h.z + Math.cos(yaw) * d); pool.position.set(to.x, 0.02, to.z);
        to.y = height(to.x, to.z) + 0.3;
        for (let n = 1; n < 8; n++) { const f = n / 8, y = height(h.x + (to.x - h.x) * f, h.z + (to.z - h.z) * f) + 0.5; to.y = Math.max(to.y, from.y + (y - from.y) / f); }     // (over the banks and most roofs on the way)
        way.subVectors(to, from);
        const L = way.length(); way.normalize();
        side.crossVectors(way, face.subVectors(eye.position, from)).normalize(); face.crossVectors(side, way);
        beam.position.copy(from); beam.quaternion.setFromRotationMatrix(turn.makeBasis(side, way, face)); beam.scale.set(1, L, 1);
        const on = smooth(u * 4); beam.material.opacity = 0.42 * on; pool.material.opacity = 0.42 * on; lamp.material.opacity = 0.9 * on;
        if (scene && !told) { told = true; sound('breaker'); }
      };
    },
  };
  // The doors on the street of the buildings that are a shelter now.
  function shelterDoors() {
    const doors = edges((x) => /door/i.test(x) && x !== 'boardedDoor'), bid = ids(), warm = new Set(grid.cells.map((c, i) => (inside(i) && lit(i) ? bid[i] : -1)).filter((b) => b >= 0));
    return doors.filter((e) => warm.has(bid[e.inn]));
  }
  // Where the camera looks as it happens: { at, wide: spaces across, from: the way it looks from (radians, 0 from the south), exposure }.
  function shot(which) {
    const whole = { at: new THREE.Vector3(), wide: Math.max(grid.cols, grid.rows) * 0.62, exposure: 1.9 };
    if (which === 'church-sanctuary') {
      const list = [...church()].map(at), doors = edges((x) => /door/i.test(x)).filter((e) => church().has(e.inn)), mid = list.reduce((p, q) => p.add(q), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, list.length)), e = doors.sort((p, q) => q.p.z - p.p.z)[0];
      return { at: e ? mid.lerp(e.p, 0.6).setY(0) : mid, wide: 6, from: e ? (e.vertical ? (e.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : e.dir > 0 ? Math.PI : 0) + 0.45 : 0, exposure: 1.9 };
    }
    if (which === 'emergency-shelter') { const e = shelterDoors().sort((p, q) => q.p.z - p.p.z)[0]; return e ? { at: e.p.clone().setY(0), wide: 5, from: (e.vertical ? (e.dir > 0 ? -Math.PI / 2 : Math.PI / 2) : e.dir > 0 ? Math.PI : 0) + 0.4, exposure: 2 } : whole; }
    if (which === 'town-in-panic') { 
      // The street front with the most windows, and nothing tall before it.
      const all = edges((x) => x === 'window').filter((x) => !x.vertical && x.dir < 0), open = (e) => [1, 2, 3, 4].every((n) => { const { x, y } = grid.coords(e.inn); return !grid.inBounds(x, y + n) || (grid.cells[grid.index(x, y + n)].area === 'outdoor' && grid.cells[grid.index(x, y + n)].walkable !== false); });
      const near = (e) => all.filter((q) => q.p.z === e.p.z && Math.abs(q.p.x - e.p.x) < 2.1).length + (open(e) ? 4 : 0) + (lit(e.inn) ? 1.5 : 0) - 0.05 * Math.hypot(e.p.x, e.p.z), e = all.sort((p, q) => near(q) - near(p))[0];
      return e ? { at: e.p.clone().setY(0), wide: 4.6, pitch: 0.42, from: 0.3, exposure: 2 } : whole; }
    if (which === 'strong-winds') { const list = grid.cells.map((c, i) => i).filter((i) => grid.cells[i].area === 'outdoor'), e = list.map(at).sort((p, q) => Math.hypot(p.x, p.z - 3) - Math.hypot(q.x, q.z - 3))[0]; return { ...whole, at: e ? e.clone().setY(0) : whole.at, wide: 9, pitch: 0.42, exposure: 2.6 }; }
    if (which === 'searchlight') { const v = van(), h = v >= 0 ? at(v) : new THREE.Vector3(); return { ...whole, at: h.clone().multiplyScalar(0.55), wide: 13, from: Math.atan2(h.x, h.z) + 0.5 }; }
    if (which === 'power-outage') { const [t0] = grid.clocktowers(); return { ...whole, at: t0 >= 0 ? at(t0).multiplyScalar(0.7) : whole.at, exposure: 1.5 }; }
    if (which === 'lightning-storm') return { ...whole, at: new THREE.Vector3(-grid.cols * 0.1, 0, -grid.rows * 0.2), low: true };
    return whole;
  }

  function clear() {
    if (cur) drop(cur.root);
    cur = null; mood.moon = mood.wind = mood.storm = mood.flash = 0;
    dreadUniforms.uOut.value.w = 0; goingOut(null);
  }
  // `over`: seconds it takes to come over the town, with its sounds (a scene); null: at once, or nearly.
  function set(to, over = null) {
    if (to === id) return;
    clear();
    id = to; t = 0; scene = over !== null; secs = over ?? EASE; k = id === 'power-outage' && !scene ? 1 : 0;
    if (!id || !MAKE[id]) return;
    const root = new THREE.Group();
    cur = { root, run: MAKE[id](root) };
    own(root); group.add(root);
    cur.run(0, k);
  }
  return {
    set, shot, clear: () => { clear(); id = null; },
    get id() { return id; },
    // The lamps are to be really off (the board drawn without them): the last block has gone.
    get dark() { return id === 'power-outage' && k >= 1; },
    // It all keeps moving, though nobody does (app/loop.js: not at the still board's few frames a second).
    get restless() { return !!cur && (k < 1 || ['strong-winds', 'searchlight', 'lightning-storm'].includes(id)); },
    tick(dt) {
      if (!cur) return;
      t += dt; k = Math.min(1, k + dt / secs);
      cur.run(dt, k);
    },
  };
}
