// Hanging signs in cluttered buildings (core/clutter.js): aisle numbers with their category, PRODUCE, BAKERY,
// DAIRY and the like over their sections, hung on two wires; a checkout's lane number lit over its till. Readable
// from both sides. Board space -> world: x - cols / 2, as render/scene.js cellToWorld.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { clutterOf } from '../core/clutter.js';
import { terrainify } from './terrain.js';
import { flickerize } from './dread.js';

const texCache = new Map();
function signTexture(text, sub, colour, lamp) {
  const key = `${text}|${sub ?? ''}|${colour}|${lamp ? 1 : 0}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  const wide = !lamp;
  c.width = wide ? 512 : 128; c.height = wide ? (sub ? 256 : 128) : 128;
  const x = c.getContext('2d');
  x.fillStyle = lamp ? '#1a0a0a' : colour; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = lamp ? colour : '#f0ead8'; x.lineWidth = 8; x.strokeRect(6, 6, c.width - 12, c.height - 12);
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (lamp) { x.shadowColor = '#ff5a4a'; x.shadowBlur = 18; }
  x.fillStyle = lamp ? '#ff6a5a' : '#f8f2e0';
  const fit = (t, size, y, weight = 800) => {
    x.font = `${weight} ${size}px 'Helvetica Neue', Arial, sans-serif`;
    const w = x.measureText(t).width, room = c.width - 36;
    if (w > room) { x.save(); x.scale(room / w, 1); x.fillText(t, (c.width / 2) * (w / room), y); x.restore(); } else x.fillText(t, c.width / 2, y);
  };
  if (sub) { fit(text, 120, 92); fit(sub, 54, 196, 700); } else fit(text, lamp ? 96 : 84, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

export function createClutterSigns(group) {
  const root = new THREE.Group();
  root.name = 'clutterSigns';
  group.add(root);
  const mats = new Map();
  const matFor = (s) => {
    const key = `${s.text}|${s.sub ?? ''}|${s.colour}|${s.lamp ? 1 : 0}`;
    if (mats.has(key)) return mats.get(key);
    const map = signTexture(s.text, s.sub, s.colour, s.lamp);
    const mat = s.lamp ? new THREE.MeshBasicMaterial({ map, fog: true }) : new THREE.MeshLambertMaterial({ map });
    terrainify(mat, { none: true });
    if (s.lamp) flickerize(mat);
    mats.set(key, mat);
    return mat;
  };
  const wireMat = new THREE.MeshLambertMaterial({ color: '#2a2a2a' });
  terrainify(wireMat, { none: true });
  const wireGeo = new THREE.CylinderGeometry(m(0.008), m(0.008), 1, 4);

  // ctx: { visible, baseY(i) }
  function update(grid, { visible, baseY }) {
    for (const o of [...root.children]) { root.remove(o); o.traverse?.((k) => { if (k.geometry && k.geometry !== wireGeo) k.geometry.dispose(); }); }
    root.visible = visible;
    if (!visible) return;
    for (const s of clutterOf(grid).signs) {
      const g = new THREE.Group();
      g.position.set(s.x - grid.cols / 2, baseY(s.cell), s.z - grid.rows / 2);
      g.rotation.y = s.rot;
      const w = m(s.width), h = m(s.lamp ? 0.4 : s.sub ? 0.7 : 0.4);
      // Two faces back to back, so the words read the right way round from either side.
      const plane = new THREE.PlaneGeometry(w, h);
      for (const turn of [0, Math.PI]) {
        const face = new THREE.Mesh(plane, matFor(s));
        face.position.set(0, m(s.height), turn ? -0.002 : 0.002);
        face.rotation.y = turn;
        face.raycast = () => {};
        g.add(face);
      }
      // Hung from above on two wires (up to the top of the walls, 2.6 m and a little over).
      if (!s.lamp) {
        const top = m(3.0), y0 = m(s.height) + h / 2;
        for (const dx of [-w * 0.4, w * 0.4]) {
          const wire = new THREE.Mesh(wireGeo, wireMat);
          wire.scale.y = top - y0;
          wire.position.set(dx, (top + y0) / 2, 0);
          wire.raycast = () => {};
          g.add(wire);
        }
      }
      root.add(g);
    }
  }
  function clear() { update({ cols: 0, rows: 0 }, { visible: false }); group.remove(root); }
  return { update, clear };
}
