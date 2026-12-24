// The Hazards as they lie on the board (docs/EVENT_SCENES.md): one object each, there all night. Its scene opens it.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { pitGeometry, pitMaterial } from '../render/pit.js';
import { floodGeometry, floodMaterial } from '../render/flood.js';
import { HAZARD_PROPS, flicker } from './hazardSights.js';

const DEEP = 0.075;     // metres of water

export function createHazardProps({ characters, terrainify }) {
  const pits = new Map(), flats = new Map(), time = { value: 0 }, lamps = new Set();
  let disc = null;
  const part = (name) => { const o = characters.propPart(HAZARD_PROPS, name); o?.scale.setScalar(1); return o; };
  const once = (key, fn) => { if (!flats.has(key)) flats.set(key, fn()); return flats.get(key); };
  // A picture lying or standing in the scene, drawn once: draw(g, w, h).
  const picture = (key, w, h, px, draw, Mat = THREE.MeshLambertMaterial) => once(key, () => {
    const c = document.createElement('canvas');
    c.width = px; c.height = Math.round((px * h) / w);
    draw(c.getContext('2d'), c.width, c.height);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new Mat({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    terrainify(mat, { bridge: true });
    return mat;
  });
  const plane = (w, h, mat, [x, y, z], flat = false) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    o.position.set(x, y, z);
    if (flat) { o.rotation.x = -Math.PI / 2; o.renderOrder = 2; } else o.rotation.y = Math.PI;       // (facing whoever found it)
    return o;
  };
  const plain = (o) => ({ o, open: (k) => { o.visible = k > 0.01; } });

  // A lamp: its glass and its pool of light, together as bright as flicker() has it, or as the scene says (open(1, level)).
  function lamp(name, col, glass, pool) {
    const body = part(name);
    if (!body) return null;
    const o = new THREE.Group(), on = new THREE.Color(col), off = new THREE.Color(0x2a2824);
    const mat = new THREE.MeshBasicMaterial(name === 'neon' ? { color: on, transparent: true, depthWrite: false, map: neonText() } : { color: on });
    terrainify(mat, { bridge: true });
    const light = new THREE.MeshBasicMaterial({ color: on, map: once('glow', glowText), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    terrainify(light, { bridge: true });
    const pane = glass(mat), halo = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), light);
    halo.position.copy(pane.position);
    o.add(body, pane, halo, plane(3.2, 3.2, light, [0, 0.02, pool], true));
    const l = { o, halo, set: null, seed: Math.random() * 100, show(k) { mat.color.lerpColors(off, on, k); light.opacity = 0.42 * k; l.now = k; }, now: 1, drop() { mat.dispose(); light.dispose(); lamps.delete(l); } };
    if (name !== 'bulb') o.rotation.y = -0.75;                            // (part turned, to be seen from the side too)
    lamps.add(l);
    return { o, open: (k, level = null, side = 0) => { o.visible = k > 0.01; if (side && name !== 'bulb') o.rotation.y = -0.75 * side; l.set = level; if (level !== null) l.show(level); }, level: () => l.now, drop: l.drop };
  }
  const glowText = () => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = c.height = 64;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  };
  const neonText = () => once('neon', () => {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 512; c.height = 216;
    g.font = '700 150px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.shadowColor = '#fff'; g.shadowBlur = 16; g.strokeStyle = '#fff';
    g.lineWidth = 7; g.strokeText('Open', 256, 104, 440);
    g.lineWidth = 6; g.beginPath(); g.moveTo(70, 192); g.quadraticCurveTo(256, 172, 442, 192); g.stroke();
    const map = new THREE.CanvasTexture(c);
    map.anisotropy = 4;
    return map;
  });

  const MAKE = {
    // A hole with its broken edge. open(k): 0 not there yet, 1 all of it.
    sinkhole(kind) {
      const rim = part(`rim${kind}`);
      if (!rim) return null;
      disc ??= pitGeometry();
      if (!pits.has(kind)) pits.set(kind, pitMaterial(kind, terrainify));
      const o = new THREE.Group(), pit = new THREE.Mesh(disc, pits.get(kind));
      rim.traverse((n) => { if (n.isMesh) { n.material.polygonOffset = true; n.material.polygonOffsetFactor = n.material.polygonOffsetUnits = -3; } });   // (over the pit)
      pit.position.y = 0.012;
      pit.renderOrder = 14;                                   // (over the rings, lights and lit-up spaces painted on the ground)
      o.add(rim, pit);
      return { o, turn: false, open: (k) => { o.visible = k > 0.01; const s = Math.max(0.01, k); rim.scale.set(s, Math.min(1, k * k), s); pit.scale.set(s, 1, s); } };
    },
    // Where it comes from, and the water over every space it slows. open(k): how far it has spread.
    'flooded-out'(kind, { cells, wet, at, bare }) {
      const o = new THREE.Group(), body = bare ? null : part(kind);
      if (!bare && !body) return null;
      if (body) o.add(body);
      const mat = floodMaterial(time, terrainify), sheet = new THREE.Mesh(floodGeometry(cells, wet, m(DEEP), at), mat);
      const most = Math.max(...sheet.geometry.attributes.wetFar.array) + 0.3;
      sheet.renderOrder = 1;
      return { o, also: sheet, open: (k) => { o.visible = k > 0; sheet.visible = k > 0.01; mat.userData.spread.value = most * k; }, drop: () => { sheet.geometry.dispose(); mat.dispose(); } };
    },
    'flickering-lights'(kind) {
      if (kind === 'bulb') return lamp(kind, 0xffcf80, (mat) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), mat); b.position.y = 1.645; b.scale.y = 1.2; return b; }, 0);
      if (kind === 'worklight') return lamp(kind, 0xfff0c8, (mat) => plane(0.29, 0.19, mat, [0, 1.6, -0.072]), -0.9);
      return lamp(kind, 0xff5a48, (mat) => {        // (lettered on both sides)
        const o = new THREE.Group(), back = plane(0.8, 0.34, mat, [0, 0, 0.045]);
        back.rotation.y = 0;
        o.position.set(0, 1.61, 0);
        o.add(plane(0.8, 0.34, mat, [0, 0, -0.03]), back);
        return o;
      }, -0.3);
    },
    'overgrown-brambles'(kind, { wall }) {
      const a = part('thicket'), b = part('thicket'), c = part('thicket'), by = kind === 'window' && wall === undefined ? null : part(kind);
      if (!a || !b) return null;
      const o = new THREE.Group();
      b.rotation.y = 2.3; b.scale.set(0.92, 0.88, 0.92);
      c.rotation.y = 4.1; c.scale.set(1.05, 0.62, 1.05);
      o.add(a, b, c);
      if (by) { by.position.z = kind === 'window' ? wall : 0.62; o.add(by); }
      return plain(o);
    },
    'consecrated-ash'(kind) {
      const body = part(kind);
      if (!body) return null;
      const o = new THREE.Group();
      const ash = picture('ash', 1, 1, 256, (g, w) => {
        let s = 11;
        const r = () => (s = (s * 16807) % 2147483647) / 2147483647, c = w / 2;
        for (let k = 0; k < 1500; k++) {
          const a = r() * 6.283, d = c * (0.9 - 0.42 * r() * r() - (k % 5 ? 0 : 0.35 * r())), z = 0.8 + r() * r() * 4.5;
          g.fillStyle = `rgba(${['168,163,153', '140,135,126', '192,187,176'][k % 3]},${0.12 + r() * 0.3})`;
          g.beginPath(); g.ellipse(c + Math.cos(a) * d, c + Math.sin(a) * d, z * 1.4, z, r() * 3, 0, 6.283); g.fill();
        }
      });
      if (kind === 'bonfire') {
        o.add(plane(0.64, 0.31, picture('doyle', 0.64, 0.31, 384, (g, w, h) => {
          g.fillStyle = '#7e6040'; g.fillRect(0, 0, w, h);
          g.fillStyle = '#efe8d8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${h * 0.34}px Impact, "Arial Narrow", sans-serif`;
          g.fillText('BLESSED BY', w / 2, h * 0.3, w * 0.86); g.fillText('FR. DOYLE', w / 2, h * 0.7, w * 0.86);
        }), [0, 0.95, 0.53]));
      }
      const ring = plane(2.1, 2.1, ash, [0, 0.014, 0], true);
      o.add(body, ring);
      return { ...plain(o), ring };
    },
  };
  // `at`: where its middle is; `yaw`: which way it faces away from its finder; `size`: 1, or less where there isn't the
  // room; `cells`, `wet`: a flood's. null until its model is here.
  function make(id, kind, { at, yaw = 0, size = 1, ...more }) {
    const h = MAKE[id]?.(kind, { at, size, ...more });
    if (!h) return null;
    const root = new THREE.Group(), held = new THREE.Group();
    held.add(h.o);
    held.position.copy(at); held.scale.setScalar(m(1) * size); held.rotation.y = h.turn === false ? 0 : yaw;
    root.add(held);
    if (h.also) root.add(h.also);
    root.traverse((n) => { n.frustumCulled = false; n.raycast = () => {}; });      // (the terrain lifts it in the shader)
    return { root, open: h.open, level: h.level, drop: h.drop ?? (() => {}), at, size };
  }
  const turn = new THREE.Quaternion();
  function tick(dt, eye) {
    time.value += dt;
    for (const l of lamps) {
      if (!l.o.visible) continue;
      if (l.set === null) l.show(flicker(time.value + l.seed));
      l.halo.quaternion.copy(l.o.getWorldQuaternion(turn).invert()).multiply(eye.quaternion);     // (its glow, turned to the camera)
    }
  }
  return { make, tick };
}
