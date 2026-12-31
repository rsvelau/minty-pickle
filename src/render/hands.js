// The investigators' hands (designer, 2026-12-31: too small, and what they held went through them). The models' hands are a palm, four
// fingers and a thumb with no joints, 11 cm long on a figure 1.79 m tall (a real one is 19). As a figure loads its hands are made again
// at a person's size, with three joints to a finger (fitHands). Each frame, after the clips, a hand is posed (poseHand): empty, it hangs
// a little curled, or lies flat to what it's pressed against; holding something, it turns to lie along the handle as far as a wrist and a
// forearm go, the handle against the palm, and closes round it. The arm is moved to suit, so what is held stays where the clip put it.
//
// A hand's own axes: Y from the wrist to the fingers, T to the thumb, P out of the palm. Metres, in the figure's scale.
import * as THREE from 'three';
import { easeWrist, wristsOf } from './wrists.js';

const RAD = Math.PI / 180, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), clamp = THREE.MathUtils.clamp;
const UP = new THREE.Vector3(0, 1, 0);

// ---- the shape (parts of the hand's length, wrist to the middle fingertip) ----------------------------------
export const HAND = {
  length: 0.2,                     // of the hips' height (0.107 of a person's)
  // Where each finger springs from (across, along), its three bones, how thick.
  fingers: [[0.142, 0.495, [0.225, 0.135, 0.11], 0.047], [0.047, 0.505, [0.24, 0.15, 0.115], 0.049], [-0.047, 0.49, [0.225, 0.14, 0.115], 0.047], [-0.137, 0.46, [0.175, 0.105, 0.105], 0.041]],
  thumb: { at: [0.12, 0.13, 0.02], bones: [0.22, 0.165, 0.135], r: 0.055 },
  palm: 0.068,                     // half its thickness
  grip: 0.4,                       // how far along it a handle lies
};
// The old palm's rows (metres, before its size), and where they go: along, half width.
const ROWS = [[-0.022, null, 1], [0.01, 0.1, 0.165], [0.04, 0.3, 0.205], [0.066, 0.515, 0.192]], WIDE = [0.027, 0.031, 0.04, 0.0415];

const RELAXED = [[16, 24, 14], [20, 28, 16], [24, 32, 18], [28, 34, 20]].map((f) => f.map((d) => d * RAD));
const THUMB_LOOSE = [[0.74, 0.58, 0.34], [0.88, 0.36, 0.32], [0.93, 0.2, 0.3]], THUMB_FLAT = [[0.68, 0.72, 0.14], [0.84, 0.53, 0.1], [0.9, 0.43, 0.06]];

// Give a loaded model's hands their size and joints. Once a model (its copies share the geometry); nothing for one that has no such hands.
export function fitHands(scene) {
  if (scene.getObjectByName('rig')?.userData.plan !== 'investigator' || scene.userData.hands) return;
  const wrists = wristsOf(scene), hips = scene.getObjectByName('hips');
  const meshes = [];
  scene.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); });
  if (!meshes.length || !hips || wrists.length < 2) return;
  scene.updateMatrixWorld(true);
  const L = hips.getWorldPosition(V()).y * HAND.length, joints = {};
  for (const w of wrists) joints[w.hand.name] = addJoints(w, L);
  for (const o of meshes) {
    const shadow = o.name === 'shadow' || o.parent?.name === 'shadow';
    if (shadow) stretch(o, wrists, L); else rebuild(o, wrists, L, joints);
  }
  scene.userData.hands = L;
}

const nameOf = (side, f, j) => `finger_${f}_${j}_${side}`;
function addJoints(w, L) {
  const side = w.hand.name.slice(-1), at = (x, y, p) => V().copy(w.thumb).multiplyScalar(x * L).addScaledVector(UP, y * L).addScaledVector(w.palm, p * L), out = [];
  for (let f = 0; f < 5; f++) {
    const [x, y, bones] = f < 4 ? HAND.fingers[f] : [0, 0, HAND.thumb.bones], chain = [];
    let parent = w.hand;
    for (let j = 0; j < 3; j++) {
      const b = new THREE.Bone();
      b.name = nameOf(side, f, j);
      if (j) b.position.set(0, bones[j - 1] * L, 0); else b.position.copy(f < 4 ? at(x, y, 0) : at(...HAND.thumb.at));
      parent.add(b); parent = b; chain.push(b);
    }
    out.push(chain);
  }
  return out;
}

const localOf = (o, i) => new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[i], o.bindMatrix);
function stretch(o, wrists, L) {
  const g = o.geometry, a = g.attributes, pos = new Float32Array(a.position.count * 3), p = V();
  for (let k = 0; k < a.position.count; k++) p.fromBufferAttribute(a.position, k).toArray(pos, k * 3);
  for (const { hand } of wrists) {
    const i = o.skeleton.bones.indexOf(hand), M = localOf(o, i), back = M.clone().invert(), mine = [];
    let top = 0;
    for (let k = 0; k < a.position.count; k++) for (let c = 0; c < 4; c++) if (a.skinIndex.getComponent(k, c) === i && a.skinWeight.getComponent(k, c) > 0.5) { mine.push(k); top = Math.max(top, p.fromArray(pos, k * 3).applyMatrix4(M).y); }
    if (top > 0.02) for (const k of mine) { p.fromArray(pos, k * 3).applyMatrix4(M); if (p.y > 0) p.y *= L * 0.8 / top; p.applyMatrix4(back).toArray(pos, k * 3); }
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
}

function rebuild(o, wrists, L, joints) {
  const g = o.geometry, a = g.attributes, n = a.position.count, ix = g.index, names = Object.keys(a);
  const old = Array.from({ length: n }, (_, k) => V().fromBufferAttribute(a.position, k));
  // Points at one place are one point; what triangles join is one piece.
  const place = new Map(), id = [], up = [], find = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
  for (let k = 0; k < n; k++) { const key = old[k].clone().applyMatrix4(o.bindMatrix).toArray().map((v) => Math.round(v * 1e5)).join(); if (!place.has(key)) { place.set(key, up.length); up.push(up.length); } id[k] = place.get(key); }
  for (let t = 0; t < ix.count; t += 3) { const [x, y, z] = [0, 1, 2].map((q) => find(id[ix.getX(t + q)])); up[y] = x; up[find(z)] = x; }
  const pieces = new Map();
  for (let k = 0; k < n; k++) { const r = find(id[k]); if (!pieces.has(r)) pieces.set(r, []); pieces.get(r).push(k); }
  const gone = new Set(), data = { position: [], normal: [], uv: [], color: [], skinIndex: [], skinWeight: [] }, tris = [], size = (nm) => a[nm]?.itemSize ?? 0;
  for (const w of wrists) {
    const i = o.skeleton.bones.indexOf(w.hand), M = localOf(o, i), back = M.clone().invert(), N = new THREE.Matrix3().getNormalMatrix(back);
    const on = (ks) => ks.some((k) => [0, 1, 2, 3].some((c) => a.skinIndex.getComponent(k, c) === i && a.skinWeight.getComponent(k, c) > 0));
    const mine = [...pieces.values()].filter(on).map((ks) => ({ ks, many: new Set(ks.map((k) => id[k])).size, at: ks.map((k) => old[k].clone().applyMatrix4(M)) }));
    const palm = mine.find((c) => c.many === 32), thumb = mine.find((c) => c.many === 15), fingers = mine.filter((c) => c.many === 12);
    if (!palm || !thumb || fingers.length < 3) continue;
    // The palm keeps its points (the wrist's row stays in the sleeve), drawn out to its new length.
    const k0 = Math.max(...palm.at.map((p) => p.y)) / 0.066;
    palm.ks.forEach((k, q) => {
      const p = palm.at[q], y = p.y / k0, r = clamp(ROWS.findIndex(([v]) => v >= y - 1e-3), 1, 3), f = clamp((y - ROWS[r - 1][0]) / (ROWS[r][0] - ROWS[r - 1][0]), 0, 1);
      const wide = (j) => (ROWS[j][1] === null ? 1 : ROWS[j][2] * L / (WIDE[j] * k0)), along = (j) => (ROWS[j][1] === null ? ROWS[j][0] * k0 : ROWS[j][1] * L);
      const s = wide(r - 1) + (wide(r) - wide(r - 1)) * f, x = p.dot(w.thumb), z = p.dot(w.palm), full = (HAND.palm * L) / (0.0145 * k0), thick = r === 1 ? 1 + (full - 1) * f : r === 3 ? full * (1 - 0.34 * f) : full;
      old[k] = V().copy(w.thumb).multiplyScalar(x * s).addScaledVector(w.palm, z * thick).addScaledVector(UP, along(r - 1) + (along(r) - along(r - 1)) * f).applyMatrix4(back);
    });
    const look = (k) => ({ color: size('color') ? Array.from({ length: size('color') }, (_, c) => a.color.getComponent(k, c)) : [], uv: size('uv') ? [a.uv.getX(k), a.uv.getY(k)] : [] });
    let palmLook = null;
    // The colours of a finger: at its root, past the first joint (a glove without fingers), at the very tip (nails).
    const looks = (c, whole = false) => {
      const mean = c.at.map((p) => p.y), lo = Math.min(...mean), hi = Math.max(...mean), corners = (test) => {
        const seen = new Map();
        for (let t = 0; t < ix.count; t += 3) {
          const v = [0, 1, 2].map((q) => ix.getX(t + q)), y = v.map((k) => c.ks.indexOf(k));
          if (y[0] < 0 || !test(y.map((q) => (c.at[q].y - lo) / (hi - lo)))) continue;
          const l = look(v[0]), key = l.color.map((x) => x.toFixed(3)).join(); if (!seen.has(key)) seen.set(key, { l, count: 0 }); seen.get(key).count += 1;
        }
        return [...seen.values()].sort((p, q) => q.count - p.count)[0]?.l;
      };
      if (whole) return corners((y) => Math.min(...y) > 0.2 && Math.min(...y) < 0.9);
      const root = palmLook ?? look(c.ks[0]), tip = corners((y) => Math.max(...y) > 0.9 && Math.min(...y) < 0.75 && Math.min(...y) > 0.25) ?? root, nail = corners((y) => Math.min(...y) > 0.75) ?? tip;
      return { root, tip, nail };
    };
    palmLook = looks(palm, true);
    const skin = looks(fingers[0]), side = joints[w.hand.name];
    for (const c of [...fingers, thumb]) for (const k of c.ks) gone.add(k);
    side.forEach((chain, f) => {
      const bones = f < 4 ? HAND.fingers[f][2] : HAND.thumb.bones, r = (f < 4 ? HAND.fingers[f][3] : HAND.thumb.r) * L, l = f < 4 ? skin : looks(thumb);
      finger({ data, tris, back, N, w, L, bones, r, look: l, thumb: f === 4, root: rootOf(chain), index: (j) => boneIndex(o, chain[j], w.hand, i) });
    });
  }
  // Everything else as it was, then the new fingers.
  const keep = [], to = new Map();
  for (let t = 0; t < ix.count; t += 3) { const v = [0, 1, 2].map((q) => ix.getX(t + q)); if (v.some((k) => gone.has(k))) continue; for (const k of v) { if (!to.has(k)) to.set(k, to.size); keep.push(to.get(k)); } }
  const m = to.size, order = [...to.keys()], add = data.position.length / 3, fresh = new THREE.BufferGeometry();
  for (const nm of names) {
    const s = a[nm].itemSize, arr = nm === 'skinIndex' ? new Uint16Array((m + add) * s) : new Float32Array((m + add) * s);
    order.forEach((k, q) => { if (nm === 'position') old[k].toArray(arr, q * 3); else for (let c = 0; c < s; c++) arr[q * s + c] = a[nm].getComponent(k, c); });
    if (data[nm]?.length) arr.set(data[nm], m * s);
    fresh.setAttribute(nm, new THREE.BufferAttribute(arr, s));
  }
  fresh.setIndex([...keep, ...tris.map((k) => k + m)]);
  fresh.name = g.name; fresh.boundingSphere = g.boundingSphere; fresh.boundingBox = g.boundingBox;
  o.geometry = fresh;
}
const rootOf = (chain) => chain.map((b) => b.position.clone());
// A joint's place in the mesh's skeleton, added (straight, as the shape is made).
function boneIndex(o, bone, hand, h) {
  let i = o.skeleton.bones.indexOf(bone);
  if (i >= 0) return i;
  const at = V();
  for (let b = bone; b !== hand; b = b.parent) at.add(b.position);
  const { bones, boneInverses } = o.skeleton;
  o.bind(new THREE.Skeleton([...bones, bone], [...boneInverses, new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z).multiply(boneInverses[h])]), o.bindMatrix);
  return o.skeleton.bones.indexOf(bone);
}

// One finger, straight: rings of six from its root (inside the palm) to its tip, a bend at each joint, the nail on its back.
function finger({ data, tris, back, N, w, L, bones, r, look, thumb, root, index }) {
  const [a, b, c] = bones.map((x) => x * L), base = root[0], start = data.position.length / 3, SIDES = 6;
  const rings = [[thumb ? -0.03 * L : -0.05 * L, thumb ? 1.25 : 1.02, [0, 1], 'root'], [thumb ? a * 0.55 : a * 0.12, thumb ? 1.3 : 1.12, [0, 1], 'root'], [a, 1, [0, 0.5], 'root'], [a, 1, [0, 0.5], 'tip'], [a + b * 0.55, 0.9, [1, 1], 'tip'], [a + b, 0.92, [1, 0.5], 'tip'], [a + b + c * 0.62, 0.84, [2, 1], 'tip'], [a + b + c * 0.94, 0.5, [2, 1], 'nail']];
  const p = V(), nrm = V(), put = (y, x, z, nx, ny, nz, [j, k], l) => {
    p.copy(base).addScaledVector(w.thumb, x).addScaledVector(w.palm, z).addScaledVector(UP, y).applyMatrix4(back);
    nrm.copy(w.thumb).multiplyScalar(nx).addScaledVector(w.palm, nz).addScaledVector(UP, ny).applyMatrix3(N).normalize();
    data.position.push(p.x, p.y, p.z); data.normal.push(nrm.x, nrm.y, nrm.z); data.uv.push(...l.uv); data.color.push(...l.color);
    data.skinIndex.push(index(j), k < 1 ? index(j + 1) : 0, 0, 0); data.skinWeight.push(k, 1 - k, 0, 0);
  };
  rings.forEach(([y, s, bone, l]) => {
    for (let q = 0; q < SIDES; q++) { const t = (q + 0.5) / SIDES * Math.PI * 2, x = Math.cos(t), z = Math.sin(t); put(y, x * r * s, z * r * s * 0.94, x, l === 'nail' ? 0.7 : 0, z, bone, l === 'nail' && z > 0 ? look.tip : look[l]); }
  });
  put(a + b + c, 0, 0, 0, 1, 0, [2, 1], look.nail);
  const cross = V().crossVectors(w.thumb, UP).dot(w.palm) < 0;     // which way round is outward
  const tri = (x, y, z) => tris.push(...(cross ? [x, z, y] : [x, y, z]).map((k) => k + start));
  for (let q = 0; q < rings.length - 1; q++) {
    if (rings[q][3] === 'root' && rings[q + 1][3] === 'tip') continue;   // the same ring twice, for its two colours
    for (let s = 0; s < SIDES; s++) { const i = q * SIDES + s, j = q * SIDES + (s + 1) % SIDES; tri(i, i + SIDES, j); tri(j, i + SIDES, j + SIDES); }
  }
  const last = (rings.length - 1) * SIDES;
  for (let s = 0; s < SIDES; s++) tri(last + s, last + SIDES, last + (s + 1) % SIDES);
}

// ---- what is held --------------------------------------------------------------------------------------------
// The handle runs along the socket's Y, but for guns: theirs stands across the barrel, its top to the back of the hand. PINNED: held one way
// round (flat things, things that hang), so the hand doesn't turn about them.
const GUNS = { revolver: 0, pistol: 0, spear_gun: 0.2, harpoon_gun: 0.35, sprayer: 0.2, long_gun: 0.8, crossbow: 0.8 };
const PINNED = new Set(['medkit', 'brick', 'book', 'beads', 'bowl', 'lantern', 'bag', 'cards', 'charm', 'watch', 'necro_grimoire', 'boombox', 'shield', 'poppet', 'relic', 'bow']);
const BACK = { L: new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2), R: new THREE.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2) };

// { r, lo, hi, gun, pinned } of a model in metres, its grip at its origin: how thick it is there, how far it runs along Y. null: nothing solid.
export function gripOf(model, family = '') {
  const inv = new THREE.Matrix4(), M = new THREE.Matrix4(), v = [V(), V(), V()], p = V(), far = new Float32Array(8);
  let lo = Infinity, hi = -Infinity;
  model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert();
  model.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.name === 'shadow' || [].concat(o.material).some((mt) => mt?.transparent) || !o.geometry.attributes.position) return;
    const P = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : P.count;
    M.multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t + 2 < n; t += 3) {
      v.forEach((w, j) => { w.fromBufferAttribute(P, ix ? ix.getX(t + j) : t + j).applyMatrix4(M); lo = Math.min(lo, w.y); hi = Math.max(hi, w.y); });
      for (let e = 0; e < 3; e++) for (let s = 0; s < 12; s++) { p.lerpVectors(v[e], v[(e + 1) % 3], s / 12); if (Math.abs(p.y) < 0.04) { const d = Math.hypot(p.x, p.z), q = Math.floor((Math.atan2(p.z, p.x) / Math.PI + 1) * 4) % 8; if (d < 0.06) far[q] = Math.max(far[q], d); } }
    }
  });
  if (!(hi > lo)) return null;
  const known = [...far].filter((d) => d > 0.002), r = known.length ? known.reduce((s, d) => s + d, 0) / known.length : 0.014;
  return { r: clamp(family in GUNS ? Math.min(r, 0.016) : r, 0.007, 0.034), lo, hi, gun: GUNS[family] ?? null, pinned: PINNED.has(family) };
}

// What a socket holds: { grip, q (its turn in the socket), o }, or null. `grips` keeps what has been measured.
const grips = new WeakMap(), _h = { grip: null, q: Q(), o: null };
function heldIn(socket) {
  const look = (o, q) => {
    if (!o.visible || o.scale.x < 1e-3) return false;
    const now = q.clone().multiply(o.quaternion);
    if (o.isBone) return false;
    let g = o.userData.grip;
    if (g === undefined && o.isMesh && !o.isSkinnedMesh) { g = grips.get(o); if (g === undefined) { g = null; if (![].concat(o.material).some((mt) => mt?.transparent) && !o.userData.light) g = measured(o); grips.set(o, g); } }
    if (g) { _h.grip = g; _h.q.copy(now); _h.o = o; return true; }
    return o.children.some((c) => look(c, now));
  };
  return socket.children.some((c) => look(c, Q())) ? _h : null;
}
// Something with no grip of its own, a plain mesh in the hand: measured at the size it's drawn.
function measured(o) {
  const g = o.geometry; if (!g?.attributes.position || g.type === 'CircleGeometry') return null;
  g.computeBoundingBox();
  const b = g.boundingBox, s = o.scale, x = Math.min(b.max.x - b.min.x, b.max.z - b.min.z) * s.x / 2;
  return x > 0.002 && x < 0.06 ? { r: clamp(x, 0.007, 0.034), lo: b.min.y * s.y, hi: b.max.y * s.y, gun: null, pinned: true } : null;
}

// ---- posing -------------------------------------------------------------------------------------------------
// Both hands of a figure, each with what posing it needs. [] when the model has none (its hands stay as they were).
export function handsOf(model) {
  const L = model.userData.hands;
  return wristsOf(model).map((w) => {
    const side = w.hand.name.slice(-1), shoulder = w.forearm.parent;
    return { ...w, side, L, upper: shoulder, collar: shoulder.parent, at0: w.socket.position.clone(), fingers: [0, 1, 2, 3, 4].map((f) => [0, 1, 2].map((j) => model.getObjectByName(nameOf(side, f, j)))), curl: null, rel: null, hold: 0, was: null };
  });
}

const _e = V(), _w = V(), _g = V(), _s = V(), _u = V(), _f = V(), _a = V(), _t = V(), _n = V(), _x = V(), _y = V(), _z = V();
const qU = Q(), qF = Q(), qH = Q(), qS = Q(), q1 = Q(), q2 = Q(), m4 = new THREE.Matrix4();

// Pose the pair. `dt` null: at once (a still). `save(bone)` before a bone the clips own is turned.
export function poseHands(pair, dt, save) {
  if (!pair.length) return;
  const seen = pair.map((h) => (h.L ? heldIn(h.socket) && { ..._h, q: _h.q.clone() } : null));
  // Whoever holds something first; the other may have hold of the same thing.
  const order = seen[1] || !seen[0] ? [1, 0] : [0, 1];
  let rod = null;
  for (const k of order) if (pair[k]) { const r = poseHand(pair[k], seen[k], rod, dt, save); if (r && !rod) rod = r; }
}

function poseHand(h, held, rod, dt, save) {
  if (!h.L || !h.fingers[0][0]) { easeWrist(h, save); return null; }
  const { upper, forearm, hand, socket, L } = h;
  save(upper); save(forearm); save(hand);
  socket.position.copy(h.at0); socket.quaternion.copy(h.rest);
  // Where the clip has it all, in the chest's frame.
  const base = h.collar, chest = (v, q) => v.applyQuaternion(q);
  qU.copy(base.quaternion).multiply(upper.quaternion);
  _s.copy(upper.position).applyQuaternion(base.quaternion).add(base.position);
  _e.copy(forearm.position); chest(_e, qU).add(_s);
  qF.copy(qU).multiply(forearm.quaternion);
  _w.copy(hand.position); chest(_w, qF).add(_e);
  qH.copy(qF).multiply(hand.quaternion);
  _g.copy(h.at0); chest(_g, qH).add(_w);
  qS.copy(qH).multiply(h.rest);
  _u.subVectors(_e, _s).normalize(); _f.subVectors(_w, _e).normalize();
  const backBend = Math.asin(clamp(-_x.copy(UP).applyQuaternion(qH).dot(_y.copy(h.palm).applyQuaternion(qF)), -1, 1));

  // What it has hold of: its own, or the other hand's, where it lies along it.
  let grip = held?.grip ?? null, axis = null, line = null;
  if (grip) {
    axis = _a.copy(UP);
    if (grip.gun !== null) axis.copy(BACK[h.side]).addScaledVector(UP, grip.gun).normalize();
    axis.applyQuaternion(held.q).applyQuaternion(qS);
    line = { at: _g.clone(), dir: UP.clone().applyQuaternion(held.q).applyQuaternion(qS), lo: grip.lo, hi: grip.hi, r: grip.r };
  } else if (rod) {
    const along = _x.subVectors(_g, rod.at).dot(rod.dir), off = _y.copy(rod.dir).multiplyScalar(along).add(rod.at).distanceTo(_g);
    if (off < (h.was === 'other' ? 0.1 : 0.07) && along > rod.lo - 0.02 && along < rod.hi + 0.02 && Math.abs(along) > 0.07) {
      grip = { r: rod.r, gun: null, pinned: false }; _g.lerp(_y, h.hold);
      axis = _a.copy(rod.dir); if (_x.copy(UP).applyQuaternion(qS).dot(axis) < 0) axis.negate();
    }
  }
  const same = held?.o ?? (grip ? 'other' : null);
  if (same !== h.was || dt === null) { h.was = same; h.lie = null; }
  h.hold += ((grip ? 1 : 0) - h.hold) * (dt === null ? 1 : 1 - Math.exp(-dt * 18));
  if (grip) h.last = { r: grip.r };

  // The hand's turn: eased, when it's empty; along the handle, when it isn't.
  const phi = { v: h.phi ?? 0 };
  if (grip) { q1.copy(qH); along(h, grip, axis, q1, phi); qH.copy(q1); } else {
    easeWrist(h, () => {});
    q1.copy(qU).multiply(forearm.quaternion);
    qH.copy(q1).multiply(hand.quaternion);
    // (A hand already bent back, laid against something, stays as it is.)
    const p = Math.asin(clamp(-_f.dot(_x.copy(h.palm).applyQuaternion(qH)), -1, 1)) / RAD, k = clamp((p + 2 * COCKED) / (2 * COCKED), 0, 1) * clamp(1.15 + _f.y, 0.25, 1);
    qH.multiply(q2.setFromAxisAngle(_y.crossVectors(h.palm, UP), COCKED * k * RAD));
  }
  // Kept as a turn against what the clip has it hold, and changed no faster than a hand shifts its hold.
  q2.copy(qS).invert().multiply(qH);
  if (h.rel && dt !== null) h.rel.rotateTowards(q2, Math.min(h.rel.angleTo(q2) * (1 - Math.exp(-dt * 16)), 8 * dt)); else h.rel = q2.clone();
  qH.copy(qS).multiply(h.rel);
  h.phi = phi.v = dt === null ? phi.v : (h.phi ?? phi.v) + (phi.v - (h.phi ?? phi.v)) * (1 - Math.exp(-dt * 16));
  // The handle against the palm; an empty hand's palm where the clip had it.
  const r = h.last?.r ?? 0.014, gy = seat(phi.v, r, L), gz = HAND.palm * L * 0.92 + r;
  _z.copy(h.at0).lerp(_x.copy(UP).multiplyScalar(gy).addScaledVector(h.palm, gz), h.hold);
  _x.copy(_z).applyQuaternion(qH).negate().add(_g);
  if (h.hold > 0.001) reach(h, _w.lerp(_x, h.hold).clone());
  // The forearm takes its share of the turn; the hand has the way it was given; what is held, the way the clip gave it.
  q1.copy(qF).invert().multiply(qH);
  let turn = 2 * Math.atan2(q1.y, q1.w); if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
  qF.multiply(q2.setFromAxisAngle(UP, turn * 0.6));
  upper.quaternion.copy(base.quaternion).invert().multiply(qU);
  forearm.quaternion.copy(qU).invert().multiply(qF);
  hand.quaternion.copy(qF).invert().multiply(qH);
  socket.position.copy(_z);
  socket.quaternion.copy(qH).invert().multiply(qS);
  curl(h, grip ? 1 : 0, r, phi.v, clamp((backBend - 0.6) / 0.5, 0, 1), dt);
  return line;
}

// Two bones from the shoulder to the wrist at `to`: qU, qF turned to suit, the elbow kept on its side.
function reach(h, to) {
  const l1 = h.forearm.position.length(), l2 = h.hand.position.length(), d0 = _x.subVectors(to, _s), d = clamp(d0.length(), Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.001);
  d0.normalize();
  _y.copy(_e).sub(_s); _y.addScaledVector(d0, -_y.dot(d0));
  if (_y.lengthSq() < 1e-8) return;
  _y.normalize();
  const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), up = _t.copy(d0).multiplyScalar(c).addScaledVector(_y, Math.sqrt(Math.max(0, 1 - c * c)));
  const fore = _n.copy(d0).multiplyScalar(d).addScaledVector(up, -l1).normalize();
  q2.setFromUnitVectors(_u, up); qU.premultiply(q2); qF.premultiply(q2);
  q2.setFromUnitVectors(_x.copy(UP).applyQuaternion(qF), fore); qF.premultiply(q2);
  _f.copy(fore); _u.copy(up);
}

// How a hand lies along a handle: turned about it, and slantwise across the palm (`phi`), whichever way asks least of the wrist and forearm.
// A live hand is cocked back a little at the wrist, not limp (designer, 2026-12-31): degrees, less with the arm hanging straight down.
const COCKED = 24;
const LIES = { thumb: 16, little: 28, palm: 42, back: 48, turn: 75, slant: 62, fat: 42 };
function along(h, grip, axis, q, phi) {
  const left = h.side === 'L', P0 = _x.copy(h.palm).applyQuaternion(q), before = h.lie ? 1 : 0;
  const N0 = V().copy(P0).addScaledVector(axis, -P0.dot(axis)); if (N0.lengthSq() < 1e-6) N0.set(1, 0, 0).cross(axis); N0.normalize();
  const N1 = V().crossVectors(axis, N0), up = V().copy(_u).negate(), bent = Math.sqrt(Math.max(0, 1 - _u.dot(_f) ** 2)); up.addScaledVector(_f, -up.dot(_f)).normalize();
  // (Something slim lies well along the palm, and the wrist stays straight; something fat can't: the fingers wouldn't go round it.)
  const slant = LIES.slant + (LIES.fat - LIES.slant) * clamp((grip.r - 0.02) / 0.012, 0, 1);
  const P = V(), Y0 = V(), T = V(), Y = V(), best = { c: Infinity, th: 0, ph: 0 }, was = h.lie;
  const cost = (th, ph) => {
    P.copy(N0).multiplyScalar(Math.cos(th)).addScaledVector(N1, Math.sin(th));
    if (left) Y0.crossVectors(axis, P); else Y0.crossVectors(P, axis);
    Y.copy(Y0).multiplyScalar(Math.cos(ph)).addScaledVector(axis, Math.sin(ph)); T.copy(axis).multiplyScalar(Math.cos(ph)).addScaledVector(Y0, -Math.sin(ph));
    const a = -_f.dot(T), b = -_f.dot(P), s = Math.hypot(a, b) || 1, bend = Math.acos(clamp(_f.dot(Y), -1, 1)) / RAD, t = bend * a / s, p = bend * b / s;
    let c = (t / (t > 0 ? LIES.thumb : LIES.little)) ** 2 + ((p + COCKED) / (p > -COCKED ? LIES.palm : LIES.back)) ** 2 * 1.6;
    const across = _t.copy(T).addScaledVector(_f, a).normalize();
    c += bent * (Math.acos(clamp(across.dot(up), -1, 1)) / RAD / LIES.turn) ** 2 + 0.5 * (ph / RAD / slant) ** 2 + (grip.pinned ? 6 : 0.12) * (th / (Math.PI / 2)) ** 2;
    if (before && was) c += before * (1 - P.dot(was)) ;
    return c;
  };
  const at = (th, ph) => { const c = cost(th, ph); if (c < best.c) { best.c = c; best.th = th; best.ph = ph; } };
  for (let i = -5; i <= 6; i++) for (let j = 0; j <= 3; j++) at(i * 30 * RAD, (j * (slant + 15) / 3 - 15) * RAD);
  for (let step = 14; step > 0.6; step /= 2) { const { th, ph } = best; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) at(th + i * step * RAD, clamp(ph + j * step * RAD, -17 * RAD, slant * RAD)); }
  cost(best.th, best.ph);
  h.lie = (h.lie ?? V()).copy(P); phi.v = best.ph;
  // (T, Y, P) as the hand has them: its own axes brought onto these.
  q.setFromRotationMatrix(m4.makeBasis(T, Y, left ? P.negate() : P)).multiply(turnOf(h));
}
// From the hand bone's axes to (T, Y, ±P), a right-handed frame either side.
function turnOf(h) {
  h.own ??= Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(h.thumb, UP, h.side === 'L' ? h.palm.clone().negate() : h.palm)).invert();
  return h.own;
}

// How far along the palm a handle lies at its middle: slantwise, it goes from the heel to the root of the first finger, not past it.
const seat = (phi, r, L) => (HAND.grip - Math.max(0, 0.142 * Math.abs(Math.tan(phi)) - 0.02)) * L + (r - 0.014) * 0.4;
// The angle (from Y towards P) of a line from `y, p` that just touches a circle at `cy, cp`, on its far side (`s` 1) or its near (-1).
function touching(y, p, cy, cp, rho, s) {
  const dy = cy - y, dp = cp - p, d = Math.hypot(dy, dp);
  return Math.atan2(dp, dy) - s * Math.asin(Math.min(1, rho / Math.max(d, 1e-6)));
}
const _want = Array.from({ length: 5 }, () => [Q(), Q(), Q()]);
function curl(h, hold, r, phi, flat, dt) {
  const { L } = h, bend = _t.crossVectors(UP, h.palm), aim = (v) => _x.copy(h.thumb).multiplyScalar(v[1]).addScaledVector(UP, v[0]).addScaledVector(h.palm, v[2]).normalize();
  const gy = seat(phi, r, L), gz = HAND.palm * L * 0.92 + r;
  HAND.fingers.forEach(([x, y, bones, thick], f) => {
    const cy = gy + x * L * Math.tan(phi), rho = r + thick * L * 0.9;
    let at = y * L, up = 0, before = 0;
    for (let j = 0; j < 3; j++) {
      let a;
      if (hold) { let to = touching(at, up, cy, gz, rho, 1); if (to < before - Math.PI / 2) to += 2 * Math.PI; a = clamp(to - before, j ? 4 * RAD : -8 * RAD, [92, 104, 74][j] * RAD); } else a = THREE.MathUtils.lerp(RELAXED[f][j], 4 * RAD, flat);
      before += a; at += Math.cos(before) * bones[j] * L; up += Math.sin(before) * bones[j] * L;
      _want[f][j].setFromAxisAngle(bend, a);
    }
  });
  // The thumb: out from the heel, then round the other way to meet the fingers.
  const { at: [tx, ty, tp], bones, r: thick } = HAND.thumb, dirs = hold ? [] : THUMB_LOOSE.map((v, j) => v.map((c, k) => THREE.MathUtils.lerp(c, THUMB_FLAT[j][k], flat)));
  if (hold) {
    const x = (tx + 0.42 * bones[0]) * L, cy = gy + x * Math.tan(phi), rho = r + thick * L;
    const out = clamp(touching(ty * L, tp * L, cy, gz, rho * 1.12, -1), 36 * RAD, 100 * RAD), c0 = Math.cos(out) * 0.91, s0 = Math.sin(out) * 0.91;
    let y = (ty + c0 * bones[0]) * L, p = (tp + s0 * bones[0]) * L, before = Infinity;
    dirs.push([c0, 0.42, s0]);
    for (let j = 1; j < 3; j++) { let a = touching(y, p, cy, gz, rho, -1); if (a > out + Math.PI / 2) a -= 2 * Math.PI; a = Math.max(Math.min(a, before - 5 * RAD), (before > 9 ? out : before) - 75 * RAD); before = a; y += Math.cos(a) * bones[j] * L; p += Math.sin(a) * bones[j] * L; dirs.push([Math.cos(a), j === 1 ? 0.05 : -0.2, Math.sin(a)]); }
  }
  q1.identity();
  for (let j = 0; j < 3; j++) { q2.setFromUnitVectors(UP, aim(dirs[j])); _want[4][j].copy(q1).invert().multiply(q2); q1.copy(q2); }
  const k = dt === null || !h.curl ? 1 : 1 - Math.exp(-dt * 16);
  h.curl = true;
  for (let f = 0; f < 5; f++) for (let j = 0; j < 3; j++) h.fingers[f][j]?.quaternion.slerp(_want[f][j], k);
}
