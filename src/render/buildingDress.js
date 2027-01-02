// The outside of typed buildings (src/core/buildings.js): a sign board over
// the front door (lit ones glow and flicker at midnight; painted ones have lamps
// over them) and, for shops, a striped awning above it. Drawn on the outside face of the door's wall,
// between the door's top (2.1 m) and the wall's (2.6 m); hidden with low walls.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { BUILDING_TYPES } from '../core/buildings.js';
import { flickerize } from './dread.js';
import { terrainify } from './terrain.js';

const texCache = new Map();
function signTexture(type) {
  if (texCache.has(type)) return texCache.get(type);
  const s = BUILDING_TYPES[type].sign;
  const c = document.createElement('canvas');
  const wide = s.text.length > 2;
  c.width = wide ? 512 : 128; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = s.bg; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = 'rgba(0,0,0,0.5)'; x.lineWidth = 8; x.strokeRect(4, 4, c.width - 8, c.height - 8);
  x.font = `800 ${wide ? 70 : 96}px Georgia, 'Times New Roman', serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle';
  if (s.glow) { x.shadowColor = s.fg; x.shadowBlur = 16; }
  x.fillStyle = s.fg;
  // Squeeze long names to fit the board.
  const w = x.measureText(s.text).width, room = c.width - 40;
  if (w > room) { x.save(); x.scale(room / w, 1); x.fillText(s.text, (c.width / 2) * (w / room), c.height / 2 + 4); x.restore(); } else x.fillText(s.text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(type, t);
  return t;
}
// The board's width in metres: short marks (a cross) are small squares.
const signWidth = (type) => {
  const s = BUILDING_TYPES[type].sign;
  return s.w ?? Math.min(2.4, 0.9 + s.text.length * 0.15);
};

export function createBuildingDress(group) {
  const root = new THREE.Group();
  root.name = 'buildingDress';
  group.add(root);
  const mats = new Map();
  const signMat = (type) => {
    if (mats.has(type)) return mats.get(type);
    const s = BUILDING_TYPES[type].sign;
    const mat = s.glow
      ? new THREE.MeshBasicMaterial({ map: signTexture(type), fog: true })
      : new THREE.MeshLambertMaterial({ map: signTexture(type) });
    terrainify(mat, { none: true });            // placed at the wall's own level, like the walls
    if (s.glow) flickerize(mat);
    mats.set(type, mat);
    return mat;
  };
  // The rest is one mesh a door, in vertex colours: the sign's board, frame and lamps, and the awning.
  const woodMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  terrainify(woodMat, { none: true });
  const geoCache = new Map();
  function dressGeo(type) {
    if (geoCache.has(type)) return geoCache.get(type);
    const def = BUILDING_TYPES[type], pos = [], col = [], c = new THREE.Color();
    const quad = (hex, a, b, d, e) => {
      c.set(hex);
      for (const p of [a, b, d, a, d, e]) { pos.push(m(p[0]), m(p[1]), m(p[2])); col.push(c.r, c.g, c.b); }
    };
    // A box from (x0, y0, z0) to (x1, y1, z1): all but its back.
    const box = (hex, x0, x1, y0, y1, z0, z1) => {
      quad(hex, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
      quad(hex, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
      quad(hex, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
      quad(hex, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
      quad(hex, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    };
    const w = signWidth(type), x = w / 2, y0 = 2.15, y1 = 2.57, f = 0.05, frame = def.sign.glow ? '#2c2f33' : '#4a3020';
    box(frame, -x - f, x + f, y1, y1 + f, 0, 0.11);
    box(frame, -x - f, x + f, y0 - f, y0, 0, 0.11);
    for (const q of [-1, 1]) box(frame, q > 0 ? x : -x - f, q > 0 ? x + f : -x, y0, y1, 0, 0.11);
    if (!def.sign.glow && w > 0.8) {   // painted boards have a gooseneck lamp or two over them
      for (const q of w > 1.5 ? [-0.3, 0.3] : [0]) {
        const lx = q * w;
        box('#1e2022', lx - 0.015, lx + 0.015, y1 + f, y1 + 0.2, 0.02, 0.05);
        box('#1e2022', lx - 0.015, lx + 0.015, y1 + 0.17, y1 + 0.2, 0.05, 0.32);
        quad('#2f4a3c', [lx - 0.03, y1 + 0.2, 0.29], [lx + 0.03, y1 + 0.2, 0.29], [lx + 0.1, y1 + 0.1, 0.42], [lx - 0.1, y1 + 0.1, 0.42]);
        quad('#ffdf9a', [lx - 0.09, y1 + 0.1, 0.24], [lx + 0.09, y1 + 0.1, 0.24], [lx + 0.09, y1 + 0.1, 0.4], [lx - 0.09, y1 + 0.1, 0.4]);
      }
    }
    if (def.awning) {   // striped canvas sagging a little between its ribs, scalloped along the front, on two stays
      const n = 9, W = 2.1, top = 2.14, low = 2.03, out = 0.85, cream = '#e8dcc0';      // (over the door and over people's heads: 2027-01-02, it hung to 1.58)
      const at = (k) => -W / 2 + (W * k) / n;
      for (let k = 0; k < n; k++) {
        const hex = k % 2 ? cream : def.awning, a = at(k), b = at(k + 1), mid = (a + b) / 2, sag = 0.03;
        quad(hex, [a, top, 0.02], [b, top, 0.02], [b, (top + low) / 2 - sag, out / 2], [a, (top + low) / 2 - sag, out / 2]);
        quad(hex, [a, (top + low) / 2 - sag, out / 2], [b, (top + low) / 2 - sag, out / 2], [b, low, out], [a, low, out]);
        quad(hex, [a, low, out], [b, low, out], [b, low - 0.07, out + 0.01], [a, low - 0.07, out + 0.01]);
        quad(hex, [a, low - 0.07, out + 0.01], [b, low - 0.07, out + 0.01], [mid + 0.05, low - 0.13, out + 0.01], [mid - 0.05, low - 0.13, out + 0.01]);
      }
      for (const q of [-W / 2, W / 2]) {
        quad(def.awning, [q, top, 0.02], [q, low - 0.06, 0.02], [q, low - 0.06, out], [q, low, out]);
        quad('#1e2022', [q, 1.7, 0.01], [q, 1.73, 0.01], [q, low, out - 0.02], [q, low - 0.03, out - 0.02]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.userData.shared = true;
    geoCache.set(type, g);
    return g;
  }

  // list: [{ type, cx, cz, y (wall base level, cell units), out: [dx, dy], off (wall face) }]
  function update(list, { visible }) {
    for (const o of [...root.children]) { root.remove(o); o.geometry?.dispose?.(); }
    root.visible = visible;
    if (!visible) return;
    for (const d of list) {
      const rot = Math.atan2(d.out[0], d.out[1]);   // +z of the sign faces out of the building
      const g = new THREE.Group();
      g.position.set(d.cx + d.out[0] * d.off, d.y, d.cz + d.out[1] * d.off);   // just outside the wall's face
      g.rotation.y = rot;
      const w = signWidth(d.type);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(m(w), m(0.42)), signMat(d.type));
      sign.position.set(0, m(2.36), m(0.04));
      sign.raycast = () => {};
      g.add(sign);
      const dress = new THREE.Mesh(dressGeo(d.type), woodMat);
      dress.castShadow = !!BUILDING_TYPES[d.type].awning;
      dress.receiveShadow = true;
      dress.raycast = () => {};
      g.add(dress);
      root.add(g);
    }
  }
  function clear() { update([], { visible: false }); group.remove(root); }
  return { update, clear };
}
