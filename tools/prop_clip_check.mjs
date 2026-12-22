// Hand props through the body: for every skill (each card's prop on each clip it plays), pose the figure through
// the clip and measure how deep the prop's vertices go inside the body (docs/SKILL_ANIMATIONS.md).
//
//   node tools/prop_clip_check.mjs [who=mikey] [min depth cm=1.5] [filter: clip or card id substring]
//
// The body is the figure's own skinned mesh, posed at each sample: a prop vertex counts as inside when it lies
// behind the nearest body vertex's surface (against its normal), within 8 cm of it, and behind the nearest triangle. The holding hand (and both
// hands on a two-handed clip) don't count, nor the prop's handle inside the fist (within 6 cm of the grip) or against
// its own wrist (12 cm). The prop is scaled as the game draws it (propGrow: it grows in and out of the hand).
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { createCharacters, LIBRARY, SOCKET_SCALE } from '../src/render/characters.js';
import { heldPropOf, propGrow, KIT, SIGNATURE } from '../src/render/handProps.js';
import { skillClip, TWO_HANDED } from '../src/play/skillAnims.js';
import { EQUIPMENT_CARDS } from '../src/game/cards/equipment.js';

const [who = 'mikey', minArg = '1.5', filter = ''] = process.argv.slice(2);
const MIN = Number(minArg) / 100;
const root = new URL('../public/models/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('manifest.json', root), 'utf8'));
const file = manifest.investigators[who]?.file ?? manifest.investigators[who];
// A model's bytes with its textures taken out (node has no image decoder; only the shapes matter here).
async function buf(p) {
  const b = await readFile(new URL(p, root));
  const len = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  for (const m of json.materials ?? []) {
    if (m.pbrMetallicRoughness) { delete m.pbrMetallicRoughness.baseColorTexture; delete m.pbrMetallicRoughness.metallicRoughnessTexture; }
    delete m.normalTexture; delete m.emissiveTexture; delete m.occlusionTexture;
  }
  delete json.textures; delete json.images; delete json.samplers;
  let text = Buffer.from(JSON.stringify(json), 'utf8');
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, 0x20)]);
  const rest = b.subarray(20 + len);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8);
  head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  const out = Buffer.concat([head, text, rest]);
  return out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength);
}

const warn = console.warn; console.warn = () => {}; const err = console.error; console.error = () => {};
const chars = createCharacters({ base: '/' });
await chars.fromBuffer(`inv:${who}`, await buf(file));
await chars.fromBuffer(LIBRARY, await buf(manifest.skillClips));
await chars.fromBuffer(`prop:${KIT}`, await buf(manifest.props[KIT]));
await chars.fromBuffer(`prop:${SIGNATURE}`, await buf(manifest.props[SIGNATURE]));
console.warn = warn; console.error = err;
const ch = chars.make(`inv:${who}`, { keepStatic: true });
const scene = new THREE.Scene();
scene.add(ch.root);
const toMetres = 1 / ch.model.scale.x;

// The body: every skinned mesh but the shadow stand-in; each vertex's main bone.
const bodies = [];
ch.model.traverse((o) => {
  if (!o.isSkinnedMesh || o.name === 'shadow' || o.parent?.name === 'shadow') return;
  const sw = o.geometry.attributes.skinWeight, si = o.geometry.attributes.skinIndex;
  const main = new Array(sw.count);
  for (let i = 0; i < sw.count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (sw.getComponent(i, k) > sw.getComponent(i, best)) best = k;
    main[i] = o.skeleton.bones[si.getComponent(i, best)]?.name ?? '';
  }
  bodies.push({ mesh: o, main, index: o.geometry.index });
});
const HAND = (s) => new RegExp(`^(hand|finger|thumb|socket_hand|index|middle|ring|pinky)[^]*_${s}$`);

// The skinned body at the current pose, in metres: positions, normals, a hash grid, the bone per vertex.
function posedBody(skip) {
  const pts = [], nrm = [], keep = [], bone = [], tris = [];
  const v = new THREE.Vector3();
  for (const b of bodies) {
    const n = b.mesh.geometry.attributes.position.count;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      b.mesh.getVertexPosition(i, v);
      v.applyMatrix4(b.mesh.matrixWorld).multiplyScalar(toMetres);
      pos.set([v.x, v.y, v.z], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    if (b.index) g.setIndex(b.index);
    g.computeVertexNormals();
    const nn = g.attributes.normal.array;
    const at = keep.length, ix = b.index;
    for (let i = 0; i < (ix ? ix.count : n); i += 3) {
      const t = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k));
      if (t.some((k) => !skip(b.main[k]))) tris.push(at + t[0], at + t[1], at + t[2]);
    }
    for (let i = 0; i < n; i++) {
      pts.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
      nrm.push(nn[i * 3], nn[i * 3 + 1], nn[i * 3 + 2]);
      keep.push(!skip(b.main[i]));
      bone.push(b.main[i]);
    }
    g.dispose();
  }
  const grid = new Map(), C = 0.04;
  const key = (x, y, z) => `${Math.floor(x / C)},${Math.floor(y / C)},${Math.floor(z / C)}`;
  for (let i = 0; i < keep.length; i++) {
    if (!keep[i]) continue;
    const k = key(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }
  return { pts, nrm, grid, C, bone, tris };
}
// How far p (metres) is inside the body (0 when outside), and the bone there (B.hit).
function depthInside(B, p) {
  const { pts, nrm, grid, C } = B;
  const cx = Math.floor(p.x / C), cy = Math.floor(p.y / C), cz = Math.floor(p.z / C);
  let best = -1, bd = Infinity;
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) {
    for (const i of grid.get(`${cx + dx},${cy + dy},${cz + dz}`) ?? []) {
      const d = (pts[i * 3] - p.x) ** 2 + (pts[i * 3 + 1] - p.y) ** 2 + (pts[i * 3 + 2] - p.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
  }
  if (best < 0 || bd > 0.08 ** 2) return 0;
  const along = (p.x - pts[best * 3]) * nrm[best * 3] + (p.y - pts[best * 3 + 1]) * nrm[best * 3 + 1] + (p.z - pts[best * 3 + 2]) * nrm[best * 3 + 2];
  B.hit = B.bone[best];
  return along < -MIN ? surfaceDepth(B, p, B.hit) : 0;
}
// The same against the nearest triangle, for the points the quick test flags: beside an open edge (a cuff, a hem)
// the nearest vertex's averaged normal can point away from a prop that's out in the open.
const tri = new THREE.Triangle(), near = new THREE.Vector3(), tn = new THREE.Vector3();
function surfaceDepth({ pts, tris }, p, bone) {
  let bd = Infinity, side = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 3;
    if (Math.abs(pts[a] - p.x) > 0.25 || Math.abs(pts[a + 1] - p.y) > 0.25 || Math.abs(pts[a + 2] - p.z) > 0.25) continue;
    tri.a.fromArray(pts, a); tri.b.fromArray(pts, tris[i + 1] * 3); tri.c.fromArray(pts, tris[i + 2] * 3);
    tri.closestPointToPoint(p, near);
    const d = near.distanceTo(p);
    if (d > bd + 1e-6) continue;
    const s = tri.getNormal(tn).dot(near.sub(p).negate());
    if (d < bd - 1e-6 || Math.abs(s) > Math.abs(side)) side = s;      // on a shared edge: the face seen most squarely
    bd = Math.min(bd, d);
  }
  // (a forearm is under 6 cm from its skin to its middle: "deeper" is beyond an open cuff, not inside)
  return side < 0 && !(bd > 0.06 && /arm/.test(bone)) ? bd : 0;
}

// The pairs to check: each (clip, prop part) once, with the cards that bring it.
const pairs = new Map();
for (const c of EQUIPMENT_CARDS) for (const a of c.abilities ?? []) {
  const clip = skillClip(c, a);
  const p = clip && heldPropOf(c.id, clip);
  if (!p || !ch.has(clip)) continue;
  const k = `${clip}|${p.model}|${p.family}|${p.hand}`;
  if (!pairs.has(k)) pairs.set(k, { clip, p, cards: [] });
  pairs.get(k).cards.push(c.id);
}

const rows = [];
for (const { clip, p, cards } of pairs.values()) {
  if (filter && !clip.includes(filter) && !cards.some((id) => id.includes(filter)) && !p.family.includes(filter)) continue;
  const sock = ch.socket(`socket_hand_${p.hand}`);
  const part = chars.propPart(p.model, p.family);
  if (!sock || !part) continue;
  const holder = new THREE.Group();
  holder.scale.setScalar(SOCKET_SCALE);
  holder.add(part);
  sock.add(holder);
  const both = TWO_HANDED.has(clip);
  const skip = (bone) => HAND(p.hand).test(bone) || (both && HAND(p.hand === 'R' ? 'L' : 'R').test(bone));
  const verts = [];
  part.traverse((o) => { if (o.isMesh) { const a = o.geometry.attributes.position; for (let i = 0; i < a.count; i++) verts.push([o, i]); } });
  const action = ch.actions[clip];
  ch.mixer.stopAllAction();
  action.reset().play();
  action.setEffectiveWeight(1);
  const dur = action.getClip().duration;
  let worst = { d: 0, t: 0, n: 0 }, worstMid = { d: 0, t: 0, n: 0 };
  const prof = [];
  const v = new THREE.Vector3(), grip = new THREE.Vector3();
  for (let s = 1; s <= 24; s++) {
    const t = (dur * s) / 25;
    action.time = t;
    ch.mixer.update(0);
    const grow = propGrow(t, dur);              // as the game draws it (play.js tickHeld)
    if (grow < 0.05) continue;
    holder.scale.setScalar(SOCKET_SCALE * grow);
    scene.updateMatrixWorld(true);
    const B = posedBody(skip);
    holder.getWorldPosition(grip).multiplyScalar(toMetres);
    let d = 0, n = 0, hb = '', hz = 0;
    for (const [o, i] of verts) {
      v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(o.matrixWorld).multiplyScalar(toMetres);
      if (v.distanceTo(grip) < 0.06) continue;
      let k = depthInside(B, v);
      // A handle's end against its own wrist (the heel of the hand is skinned to the forearm): not a clip.
      if (B.hit === `forearm_${p.hand}` && v.distanceTo(grip) < 0.12) k = 0;
      if (k > 0.005) n++;
      if (k > d) { d = k; hb = B.hit; hz = o.geometry.attributes.position.getY(i); }
    }
    if (d > worst.d) worst = { d, t, n, bone: hb, z: hz };
    if (d > worstMid.d && t > 0.15 && t < dur - 0.15) worstMid = { d, t, n, bone: hb };
    prof.push(Math.round(d * 100));
  }
  holder.removeFromParent();
  rows.push({ clip, part: `${p.model === SIGNATURE ? 'sig' : 'kit'}:${p.family}`, hand: p.hand, cards, ...worst, dur, mid: worstMid, prof });
}
rows.sort((a, b) => b.d - a.d);
const bad = rows.filter((r) => r.d >= MIN);
for (const r of bad) {
  console.log(`${(r.d * 100).toFixed(1).padStart(5)} cm  ${r.clip.padEnd(14)} ${r.part.padEnd(22)} ${r.hand}  at ${r.t.toFixed(2)}/${r.dur.toFixed(2)} s  ${r.n} verts in ${r.bone} (prop ${r.z >= 0 ? '+' : ''}${(r.z * 100).toFixed(0)} cm)  [${r.prof.join(' ')}]  (${r.cards.slice(0, 3).join(', ')}${r.cards.length > 3 ? '…' : ''})`);
}
console.log(`${who}: ${rows.length} clip/prop pairs checked, ${bad.length} at ${(MIN * 100).toFixed(1)} cm or deeper`);
