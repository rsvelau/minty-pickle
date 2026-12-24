// Meshopt-compress .glb files exported by Blender (in place), the way Blender 5.3's own exporter does it when its
// MeshOptimizer bridge library is present (io_scene_gltf2/io/exp/meshopt.py + blender/exp/accessors.py):
// EXT_meshopt_compression, vertex codec version 0 (three.js 0.170), index codec version 1;
//   POSITION, NORMAL, TANGENT, animation times, translations and scales: EXPONENTIAL filter, 12 bits, shared
//     per vector (the data stays float32);
//   animation rotations: QUATERNION filter, 8 bits, stored as normalized int16 (stride 8);
//   other attributes (UVs, joints, weights, and colours, which Blender itself leaves unpacked): no filter, lossless;
//   triangle indices: TRIANGLES mode; inverse bind matrices and images: left as they are.
// Every buffer view gets its compressed copy in buffer 0; buffer 1 is the uncompressed fallback, declared but
// not stored ({fallback: true}), so loaders without the extension fail loudly.
//
// Why: the Linux `bpy` wheel (pip install bpy) ships without that bridge library, so its exports come out
// uncompressed (twice the size). Run this on them:   node tools/blender/meshopt_glb.mjs <file.glb> [...]
// A file that already uses EXT_meshopt_compression is left alone. --keep-static keeps every animation channel.
//
// --thin=<degrees>: an animation file loses the frames that can be left out without any bone being further than that from
// where it was (all of a clip's channels keep the same ones). It also stores each clip's turns together,
// which halves the file: use it for the event clips (0.25).
//
// --building: a premade building (one big static mesh in vertex colours; docs/ASSET_BUDGET.md's 150 KB). Packed much
// tighter, for the game's own loader (src/render/buildingModels.js): positions as 14-bit integers (KHR_mesh_quantization,
// about 1 mm over a 2 x 3 building; the node scales them back), colours as 8-bit square roots of the linear value
// (`colours: "sqrt"` on the node: 8 linear bits would band in the dark; another viewer shows them washed out), no
// normals (the game makes them, smooth below `crease` degrees), and vertices that are then the same welded.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder } from 'meshoptimizer';

const FLOAT = 5126, SHORT = 5122, USHORT = 5123, UINT = 5125;
const SIZE = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const COMPS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
const EXP_BITS = 12, QUAT_BITS = 8;

function readGlb(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a .glb');
  let off = 12, json = null, bin = null;
  while (off < buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    const chunk = buf.subarray(off + 8, off + 8 + len);
    if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8'));
    else if (type === 0x004e4942) bin = chunk;
    off += 8 + len;
  }
  return { json, bin };
}

// The same file in fewer words: bounds as the shortest number that is the same float32, no draw-target hints (optional,
// and three.js ignores them), no mesh names that only repeat their node's. With many small parts it's several KB.
function terse(json) {
  const short = (v) => { for (let p = 1; p < 10; p++) { const n = Number(v.toPrecision(p)); if (Math.fround(n) === Math.fround(v)) return n; } return v; };
  for (const a of json.accessors ?? []) if (a.componentType === FLOAT) for (const k of ['min', 'max']) if (a[k]) a[k] = a[k].map(short);
  for (const v of json.bufferViews ?? []) delete v.target;
  for (const n of json.nodes ?? []) if (n.mesh !== undefined && json.meshes[n.mesh].name === n.name) delete json.meshes[n.mesh].name;
}

function writeGlb(json, bin) {
  terse(json);
  const pad = (b, fill) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4), fill)]) : b);
  const j = pad(Buffer.from(JSON.stringify(json), 'utf8'), 0x20), b = pad(bin, 0);
  const head = Buffer.alloc(12);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + b.length, 8);
  const ch = (len, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(len, 0); h.writeUInt32LE(type, 4); return h; };
  return Buffer.concat([head, ch(j.length, 0x4e4f534a), j, ch(b.length, 0x004e4942), b]);
}

// What each accessor is, by where it's used.
function uses(json) {
  const use = new Map();
  for (const m of json.meshes || []) for (const p of m.primitives) {
    for (const [k, v] of Object.entries(p.attributes)) use.set(v, k);
    if (p.indices !== undefined) use.set(p.indices, (p.mode ?? 4) === 4 ? 'TRIANGLES' : 'INDICES');
  }
  for (const a of json.animations || []) for (const c of a.channels) {
    const s = a.samplers[c.sampler];
    use.set(s.input, 'TIME');
    use.set(s.output, c.target.path.toUpperCase());
  }
  return use;
}

// Drops animation channels that hold a node at its rest value in every clip (the exporter keeps a translation
// and a scale channel for every bone in every clip, "Force Keeping Channels for Bones"; only `hips` ever moves and
// nothing scales). Safe with three.js's mixer: no clip changes those values, so a missing track never leaves a
// stale pose behind. Channels that move in any clip are kept in all of them. Orphaned accessors and buffer views
// go too.
function dropStatic(json, bin) {
  const anims = json.animations || [];
  if (!anims.length) return 0;
  const read = (ai) => {
    const a = json.accessors[ai], bv = json.bufferViews[a.bufferView];
    if (a.componentType !== FLOAT || bv.byteStride) return null;
    const off = (bv.byteOffset || 0) + (a.byteOffset || 0);
    return new Float32Array(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + a.count * COMPS[a.type] * 4));
  };
  const rest = (node, path) => node[path] ?? (path === 'scale' ? [1, 1, 1] : path === 'rotation' ? [0, 0, 0, 1] : [0, 0, 0]);
  const moving = new Set();
  for (const a of anims) for (const c of a.channels) {
    const key = `${c.target.node}/${c.target.path}`;
    if (moving.has(key)) continue;
    const s = a.samplers[c.sampler];
    const v = c.target.path === 'weights' ? null : read(s.output);
    const r = rest(json.nodes[c.target.node], c.target.path);
    const n = r.length;
    let still = !!v && s.interpolation !== 'CUBICSPLINE';
    for (let i = 0; still && i < v.length; i++) {
      let d = Math.abs(v[i] - r[i % n]);
      if (c.target.path === 'rotation' && d > 1e-5) d = Math.abs(-v[i] - r[i % n]);   // q and -q are one turn
      if (d > 1e-5) still = false;
    }
    if (!still) moving.add(key);
  }
  let dropped = 0;
  for (const a of anims) {
    const keep = a.channels.filter((c) => moving.has(`${c.target.node}/${c.target.path}`));
    dropped += a.channels.length - keep.length;
    const used = [...new Set(keep.map((c) => c.sampler))];
    const remap = new Map(used.map((s, i) => [s, i]));
    a.samplers = used.map((s) => a.samplers[s]);
    a.channels = keep.map((c) => ({ ...c, sampler: remap.get(c.sampler) }));
  }
  json.animations = anims.filter((a) => a.channels.length);
  // Accessors and buffer views still referenced; renumber them everywhere.
  const accUsed = new Set();
  for (const m of json.meshes || []) for (const p of m.primitives) {
    Object.values(p.attributes).forEach((v) => accUsed.add(v));
    if (p.indices !== undefined) accUsed.add(p.indices);
    for (const t of p.targets || []) Object.values(t).forEach((v) => accUsed.add(v));
  }
  for (const s of json.skins || []) if (s.inverseBindMatrices !== undefined) accUsed.add(s.inverseBindMatrices);
  for (const a of json.animations) for (const s of a.samplers) { accUsed.add(s.input); accUsed.add(s.output); }
  const accList = [...accUsed].sort((x, y) => x - y), accMap = new Map(accList.map((a, i) => [a, i]));
  json.accessors = accList.map((i) => json.accessors[i]);
  for (const m of json.meshes || []) for (const p of m.primitives) {
    for (const k of Object.keys(p.attributes)) p.attributes[k] = accMap.get(p.attributes[k]);
    if (p.indices !== undefined) p.indices = accMap.get(p.indices);
    for (const t of p.targets || []) for (const k of Object.keys(t)) t[k] = accMap.get(t[k]);
  }
  for (const s of json.skins || []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = accMap.get(s.inverseBindMatrices);
  for (const a of json.animations) for (const s of a.samplers) { s.input = accMap.get(s.input); s.output = accMap.get(s.output); }
  const bvUsed = new Set(json.accessors.map((a) => a.bufferView).filter((v) => v !== undefined));
  for (const im of json.images || []) if (im.bufferView !== undefined) bvUsed.add(im.bufferView);
  const bvList = [...bvUsed].sort((x, y) => x - y), bvMap = new Map(bvList.map((b, i) => [b, i]));
  json.bufferViews = bvList.map((i) => json.bufferViews[i]);
  for (const a of json.accessors) if (a.bufferView !== undefined) a.bufferView = bvMap.get(a.bufferView);
  for (const im of json.images || []) if (im.bufferView !== undefined) im.bufferView = bvMap.get(im.bufferView);
  return dropped;
}

// --thin (above). Fresh accessors and views are added; dropStatic clears out the old ones.
function thinClips(json, bin, degrees) {
  const near = Math.cos((degrees * Math.PI) / 360), FAR = 0.002;          // (metres: the hips)
  const read = (ai) => { const a = json.accessors[ai], bv = json.bufferViews[a.bufferView], off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0); return new Float32Array(bin.buffer.slice(off, off + a.count * COMPS[a.type] * 4)); };
  const extra = [];
  let len = bin.length;
  const add = (data, like) => {
    const buf = Buffer.from(data.buffer), n = COMPS[like.type], ends = (f) => Array.from({ length: n }, (_, c) => { let m = data[c]; for (let i = c; i < data.length; i += n) m = f(m, data[i]); return m; });
    json.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: buf.length });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: FLOAT, count: data.length / n, type: like.type, min: ends(Math.min), max: ends(Math.max) });
    extra.push(buf); len += buf.length;
    return json.accessors.length - 1;
  };
  for (const a of json.animations || []) {
    for (const s of a.samplers) if (s.interpolation === 'LINEAR') delete s.interpolation;   // (what it is when not said)
    const longest = Math.max(...a.samplers.map((s) => json.accessors[s.input].count)), clock = a.samplers.find((s) => json.accessors[s.input].count === longest).input, times = read(clock);
    const tracks = a.channels.map((c) => ({ s: a.samplers[c.sampler], path: c.target.path })).filter(({ s }) => json.accessors[s.input].count === longest && s.interpolation !== 'STEP' && s.interpolation !== 'CUBICSPLINE');
    for (const t of tracks) { t.v = read(t.s.output); t.n = t.path === 'rotation' ? 4 : 3; }
    const fits = (i, j) => tracks.every(({ v, n, path }) => {
      for (let k = i + 1; k < j; k++) {
        const u = (times[k] - times[i]) / (times[j] - times[i]);
        if (path !== 'rotation') { for (let c = 0; c < n; c++) if (Math.abs(v[i * n + c] * (1 - u) + v[j * n + c] * u - v[k * n + c]) > FAR) return false; continue; }
        let ends = 0, len2 = 0, dot = 0;
        for (let c = 0; c < 4; c++) ends += v[i * 4 + c] * v[j * 4 + c];
        for (let c = 0; c < 4; c++) { const q = v[i * 4 + c] * (1 - u) + v[j * 4 + c] * u * Math.sign(ends || 1); len2 += q * q; dot += q * v[k * 4 + c]; }
        if (Math.abs(dot) / Math.sqrt(len2) < near) return false;
      }
      return true;
    });
    const keep = [0];
    for (let i = 0; i < longest - 1;) { let j = i + 1; while (j + 1 < longest && fits(i, j + 1)) j++; keep.push(j); i = j; }
    const input = add(Float32Array.from(keep, (k) => times[k]), json.accessors[clock]);
    // All of a clip's turns go in one buffer view: a view each is a line of JSON each, which is most of such a file.
    const turns = [], turnsAt = len, part = (v, n) => { const out = new Float32Array(keep.length * n); keep.forEach((k, at) => out.set(v.subarray(k * n, k * n + n), at * n)); return out; };
    for (const { s, v, n, path } of tracks) { s.input = input; if (path === 'rotation') turns.push([s, part(v, n)]); }
    if (turns.length) {
      json.bufferViews.push({ buffer: 0, byteOffset: turnsAt, byteLength: turns.length * keep.length * 16 });
      turns.forEach(([s, v], k) => {
        json.accessors.push({ bufferView: json.bufferViews.length - 1, ...(k ? { byteOffset: k * keep.length * 16 } : {}), componentType: FLOAT, count: keep.length, type: 'VEC4' });
        s.output = json.accessors.length - 1;
        extra.push(Buffer.from(v.buffer)); len += v.byteLength;
      });
    }
    for (const { s, v, n, path } of tracks) if (path !== 'rotation') s.output = add(part(v, n), json.accessors[s.output]);
  }
  return Buffer.concat([bin, ...extra]);
}

export async function compress(path, { keepStatic = false, thin = 0 } = {}) {
  await MeshoptEncoder.ready;
  const glb = readGlb(readFileSync(path)), { json } = glb;
  if ((json.extensionsUsed || []).includes('EXT_meshopt_compression')) return { path, skipped: true };
  const bin = thin ? thinClips(json, glb.bin, thin) : glb.bin;
  const dropped = keepStatic ? 0 : dropStatic(json, bin);
  const use = uses(json);
  const byView = new Map();
  json.accessors.forEach((a, i) => { if (a.bufferView !== undefined) byView.set(a.bufferView, [...(byView.get(a.bufferView) || []), i]); });
  const out = [];          // compressed chunks (buffer 0)
  let outLen = 0, fallbackLen = 0;
  const views = [];
  const put = (bytes) => { const at = outLen; out.push(Buffer.from(bytes)); outLen += bytes.length; const p = (4 - (outLen % 4)) % 4; if (p) { out.push(Buffer.alloc(p)); outLen += p; } return at; };
  json.bufferViews.forEach((bv, vi) => {
    const src = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
    const accs = byView.get(vi) || [];
    const turns = accs.length > 1 && accs.every((i) => use.get(i) === 'ROTATION');       // (a thinned clip's, all in one)
    const acc = accs.length === 1 || turns ? json.accessors[accs[0]] : null;
    const kind = acc ? use.get(accs[0]) : null;
    const plain = () => { views.push({ buffer: 0, byteOffset: put(src), byteLength: bv.byteLength, ...(bv.byteStride ? { byteStride: bv.byteStride } : {}), ...(bv.target ? { target: bv.target } : {}) }); };
    // Only single-accessor, tightly packed views: what Blender writes. Anything else stays as it is.
    if (!acc || bv.byteStride || (!turns && (acc.byteOffset || 0) !== 0) || !kind) return plain();
    const comps = COMPS[acc.type], size = SIZE[acc.componentType] * comps;
    const count = turns ? bv.byteLength / size : acc.count;
    if (kind === 'TRIANGLES' || kind === 'INDICES') {
      if (acc.componentType !== USHORT && acc.componentType !== UINT) return plain();
      const enc = MeshoptEncoder.encodeGltfBuffer(new Uint8Array(src), count, SIZE[acc.componentType], kind);
      const at = fallbackLen; fallbackLen += align4(bv.byteLength);
      views.push({ buffer: 1, byteOffset: at, byteLength: bv.byteLength, ...(bv.target ? { target: bv.target } : {}),
        extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: put(enc), byteLength: enc.length, byteStride: SIZE[acc.componentType], count, mode: kind } } });
      return;
    }
    const f32 = acc.componentType === FLOAT ? new Float32Array(src.buffer.slice(src.byteOffset, src.byteOffset + src.byteLength)) : null;
    let filter = null, data = new Uint8Array(src), stride = size;
    if (f32 && ['POSITION', 'NORMAL', 'TANGENT', 'TIME', 'TRANSLATION', 'SCALE'].includes(kind)) {
      filter = 'EXPONENTIAL';
      data = MeshoptEncoder.encodeFilterExp(f32, count, size, EXP_BITS, 'SharedVector');
    } else if (f32 && kind === 'ROTATION' && comps === 4) {
      filter = 'QUATERNION';
      stride = 8;
      data = MeshoptEncoder.encodeFilterQuat(f32, count, 8, QUAT_BITS);
      for (const i of accs) {
        const a = json.accessors[i];
        a.componentType = SHORT;
        a.normalized = true;
        if (a.byteOffset) a.byteOffset /= 2;
        delete a.min; delete a.max;
      }
    } else if (stride % 4 !== 0 || stride > 256) {
      return plain();
    }
    const enc = MeshoptEncoder.encodeGltfBuffer(data, count, stride, 'ATTRIBUTES', 0);
    const length = count * stride;
    const at = fallbackLen; fallbackLen += align4(length);
    views.push({ buffer: 1, byteOffset: at, byteLength: length, ...(bv.target ? { target: bv.target } : {}),
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: put(enc), byteLength: enc.length, byteStride: stride, count, mode: 'ATTRIBUTES', ...(filter ? { filter } : {}) } } });
  });
  json.bufferViews = views;
  const body = Buffer.concat(out);
  json.buffers = [{ byteLength: body.length }, { byteLength: fallbackLen, extensions: { EXT_meshopt_compression: { fallback: true } } }];
  json.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'EXT_meshopt_compression'])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'EXT_meshopt_compression'])];
  const before = bin.length;
  writeFileSync(path, writeGlb(json, body));
  return { path, before, after: body.length, dropped, total: readFileSync(path).length };
}

// --building (above): every mesh of the file, written afresh.
export async function packBuilding(path, { crease = 33 } = {}) {
  await MeshoptEncoder.ready;
  const { json, bin } = readGlb(readFileSync(path));
  if ((json.extensionsUsed || []).includes('EXT_meshopt_compression')) return { path, skipped: true };
  const TYPES = { [FLOAT]: Float32Array, [USHORT]: Uint16Array, [UINT]: Uint32Array, 5121: Uint8Array };
  const read = (ai) => {
    const a = json.accessors[ai], bv = json.bufferViews[a.bufferView], T = TYPES[a.componentType];
    if (bv.byteStride) throw new Error('interleaved buffers: not what Blender writes');
    const off = bin.byteOffset + (bv.byteOffset || 0) + (a.byteOffset || 0);
    return new T(bin.buffer.slice(off, off + a.count * COMPS[a.type] * T.BYTES_PER_ELEMENT));
  };
  const out = [], views = [], accessors = [];
  let len = 0, fallback = 0;
  const add = (data, count, stride, mode, target, acc) => {
    const enc = Buffer.from(MeshoptEncoder.encodeGltfBuffer(new Uint8Array(data.buffer), count, stride, mode, 0));
    views.push({ buffer: 1, byteOffset: fallback, byteLength: count * stride, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), target,
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: len, byteLength: enc.length, byteStride: stride, count, mode } } });
    fallback += align4(count * stride);
    out.push(enc, Buffer.alloc(align4(enc.length) - enc.length));
    len += align4(enc.length);
    accessors.push({ bufferView: views.length - 1, count, ...acc });
    return accessors.length - 1;
  };
  const MAX = 16383;
  for (const node of json.nodes) {
    if (node.mesh === undefined) continue;
    if (node.translation || node.rotation || node.scale || node.matrix) throw new Error(`${node.name}: apply its transforms first`);
    const prims = json.meshes[node.mesh].primitives;
    const all = prims.map((p) => read(p.attributes.POSITION));
    const lo = [0, 1, 2].map((c) => all.reduce((m, v) => { for (let i = c; i < v.length; i += 3) m = Math.min(m, v[i]); return m; }, Infinity));
    const size = [0, 1, 2].reduce((m, c) => all.reduce((n, v) => { for (let i = c; i < v.length; i += 3) n = Math.max(n, v[i] - lo[c]); return n; }, m), 1e-6);
    prims.forEach((p, k) => {
      const pos = all[k], col = p.attributes.COLOR_0 === undefined ? null : read(p.attributes.COLOR_0);
      const full = col instanceof Float32Array ? 1 : col instanceof Uint8Array ? 255 : 65535, per = col ? col.length / (pos.length / 3) : 0;
      const seen = new Map(), P = [], C = [];
      const map = Array.from({ length: pos.length / 3 }, (_, i) => {
        const q = [0, 1, 2].map((c) => Math.round(((pos[i * 3 + c] - lo[c]) / size) * MAX));
        const l = col ? [0, 1, 2].map((c) => Math.round(Math.sqrt(Math.min(1, col[i * per + c] / full)) * 255)) : [];
        const key = `${q}|${l}`;
        if (!seen.has(key)) { seen.set(key, seen.size); P.push(...q, 0); if (col) C.push(...l, 255); }
        return seen.get(key);
      });
      const idx = Uint32Array.from(read(p.indices), (i) => map[i]);
      const [remap, count] = MeshoptEncoder.reorderMesh(idx, true, true);
      const sorted = (src, T) => { const o = new T(count * 4); for (let i = 0; i < seen.size; i++) for (let c = 0; c < 4; c++) o[remap[i] * 4 + c] = src[i * 4 + c]; return o; };
      const PP = sorted(P, Uint16Array);
      const ends = (f) => [0, 1, 2].map((c) => { let m = PP[c]; for (let i = c; i < PP.length; i += 4) m = f(m, PP[i]); return m; });
      const attributes = { POSITION: add(PP, count, 8, 'ATTRIBUTES', 34962, { componentType: USHORT, type: 'VEC3', min: ends(Math.min), max: ends(Math.max) }) };
      if (col) attributes.COLOR_0 = add(sorted(C, Uint8Array), count, 4, 'ATTRIBUTES', 34962, { componentType: 5121, normalized: true, type: 'VEC4' });
      p.attributes = attributes;
      p.indices = add(idx, idx.length, 4, 'TRIANGLES', 34963, { componentType: UINT, type: 'SCALAR' });
    });
    node.translation = lo;
    node.scale = [size / MAX, size / MAX, size / MAX];
    node.extras = { crease, ...(json.meshes[node.mesh].extras ?? {}), ...(node.extras ?? {}), colours: 'sqrt' };
  }
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: len }, { byteLength: fallback, extensions: { EXT_meshopt_compression: { fallback: true } } }] });
  json.extensionsUsed = [...new Set([...(json.extensionsUsed || []), 'EXT_meshopt_compression', 'KHR_mesh_quantization'])];
  json.extensionsRequired = [...new Set([...(json.extensionsRequired || []), 'EXT_meshopt_compression', 'KHR_mesh_quantization'])];
  writeFileSync(path, writeGlb(json, Buffer.concat(out)));
  return { path, before: bin.length, after: len, dropped: 0, total: readFileSync(path).length };
}

function align4(n) { return (n + 3) & ~3; }

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const keepStatic = args.includes('--keep-static');
  const thin = Number(args.find((a) => a.startsWith('--thin='))?.slice(7) ?? 0);
  for (const f of args.filter((a) => !a.startsWith('--'))) {
    const r = args.includes('--building') ? await packBuilding(f) : await compress(f, { keepStatic, thin });
    console.log(r.skipped ? `${f}: already compressed`
      : `${f}: ${(r.before / 1024).toFixed(0)} KB of data -> ${(r.after / 1024).toFixed(0)} KB; ${r.dropped} static channels dropped; file ${(r.total / 1024).toFixed(0)} KB`);
  }
}
