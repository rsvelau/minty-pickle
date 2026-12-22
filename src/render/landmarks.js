// Ready-made landmarks: blocked tiles that arrive fully dressed.
//
// - Fixed footprints (LANDMARK_SUBS[sub].footprint = [w, h]) are built once per
//   whole block of cells, facing the nearest road.
// - 'fill' landmarks (motel strip, trailer park, junkyard, clear-cut, log
//   deck, quarantine fence, fishing dock) dress every painted cell, aware of
//   their neighbours (fences run round the outside, a sign on the first cell).
//
// Everything is built in metres (m() converts to cells), low-poly with vertex
// colours, plus a few glowing bits (signs, lit windows, warning lights) that
// flicker at midnight, and small idle animations.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { m, METERS_PER_CELL } from '../core/scale.js';
import { LANDMARK_SUBS, AREAS, FOLLOW_GROUND, wreckedCarFace } from '../core/state.js';
import { BASE_PIECES, factoryBuilders } from './factoryProps.js';
import { terrainHeight, cellLevel, terrainId } from './terrain.js';
import { buildingModel, wantBuilding } from './buildingModels.js';
import { pieceMaterial, pieceModel, piecesFor, piecesHere } from './pieceModels.js';
import { powerOut as powerIsOut } from './tileLook.js';   // a live binding: the Power Outage switch

const CELL = METERS_PER_CELL;
const FACES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // N E S W
const ROAD = (c) => c && (c.sub === 'street' || c.sub === 'path' || c.sub === 'start' || c.bridge);

// Flat decals (windows, posters, signs) are pulled slightly toward the camera
// when drawn, so a decal never flickers against the wall it is mounted on.
// Models also keep every decal at least ~8 cm off its wall and every trim
// strictly larger than what it wraps: no two surfaces share a plane.
const DECAL = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 };

// `onModel`: called when a building's Blender model has arrived and replaced its code-built one (redraw the board).
export function createLandmarks(parent, { terrainify, flickerize, onModel = () => {} }) {
  const root = new THREE.Group();
  root.name = 'landmarks';
  parent.add(root);

  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const sheet = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
  terrainify(solid, { instance: true });
  terrainify(sheet, { instance: true });
  // Fitted to the ground on the CPU (the overturned school bus: `drape`), so the shader leaves them be.
  const solidDraped = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  terrainify(solidDraped, { none: true });
  const glowDraped = new THREE.MeshBasicMaterial({ color: '#ff9a20', fog: false });
  terrainify(glowDraped, { none: true });
  const glowMats = {};
  // draped: for a model fitted to the ground on the CPU (the hermit's cabin), which the shader leaves be.
  const glow = (hex, flick = true, draped = false) => {
    const k = `${hex}${flick}${draped}`;
    if (!glowMats[k]) {
      const mat = new THREE.MeshBasicMaterial({ color: hex, fog: false, ...DECAL });
      terrainify(mat, draped ? { none: true } : { instance: true });
      if (flick) flickerize(mat);
      glowMats[k] = mat;
    }
    return glowMats[k];
  };
  // The buildings made in Blender (render/buildingModels.js): curves shaded smooth (their normals say which), one lit
  // material, one glowing, and an unseen stand-in that casts the shadow.
  const modelMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  terrainify(modelMat, { instance: true });
  const modelGlow = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  terrainify(modelGlow, { instance: true });
  flickerize(modelGlow);
  const pieceMat = pieceMaterial(), pieceDraped = pieceMaterial();   // (draped: fitted to the ground on the CPU)
  flickerize(pieceMat, { part: 'emissive' }); flickerize(pieceDraped, { part: 'emissive' });
  terrainify(pieceMat, { instance: true }); terrainify(pieceDraped, { none: true });
  const casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  terrainify(casterMat, { instance: true });
  const casterDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  terrainify(casterDepth, { instance: true });
  const spriteTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const halo = (hex, size, opacity = 0.6) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex, color: hex, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    s.scale.setScalar(m(size));
    s.raycast = () => {};
    return s;
  };
  // A sign / poster / headline drawn on a canvas, as a flat plane (metres).
  const texCache = {};
  function signTex(text, { fg = '#ffffff', bg = 'rgba(0,0,0,0)', font = '700 64px system-ui, sans-serif', w = 512, h = 128, glowCol = null } = {}) {
    const key = [text, fg, bg, font, w, h, glowCol].join('|');
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
    if (glowCol) { x.shadowColor = glowCol; x.shadowBlur = 18; }
    x.fillStyle = fg;
    x.fillText(text, w / 2, h / 2 + 4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    texCache[key] = t;
    return t;
  }
  function plane(tex, w, h, { lit = true, flick = false } = {}) {
    const mat = lit ? new THREE.MeshBasicMaterial({ map: tex, transparent: true, fog: false, side: THREE.DoubleSide, ...DECAL })
      : new THREE.MeshLambertMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, ...DECAL });
    terrainify(mat, { instance: true });
    if (flick) flickerize(mat);
    const o = new THREE.Mesh(new THREE.PlaneGeometry(m(w), m(h)), mat);
    o.raycast = () => {};
    o.userData.text = true; // un-mirrored when the building is flipped
    return o;
  }

  // A bag of coloured parts in metres, merged into one mesh.
  function parts() {
    const list = [];
    const add = (geo, hex) => {
      geo = geo.index ? geo.toNonIndexed() : geo;
      if (geo.attributes.uv) geo.deleteAttribute('uv');
      const c = new THREE.Color(hex);
      const col = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      list.push(geo);
      return geo;
    };
    const place = (geo, [x, y, z], [rx, ry, rz] = [0, 0, 0]) => geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(m(x), m(y), m(z));
    const api = {
      add,
      // Box sitting on y (base at y), centred on x, z.
      box: (w, h, d, [x, y, z], hex, rot) => add(place(new THREE.BoxGeometry(m(w), m(h), m(d)).translate(0, m(h) / 2, 0), [x, y, z], rot), hex),
      cyl: (r1, r2, h, [x, y, z], hex, rot, seg = 8) => add(place(new THREE.CylinderGeometry(m(r1), m(r2), m(h), seg).translate(0, m(h) / 2, 0), [x, y, z], rot), hex),
      ball: (r, [x, y, z], hex, [sx, sy, sz] = [1, 1, 1]) => add(place(new THREE.SphereGeometry(m(r), 8, 6).scale(sx, sy, sz), [x, y, z]), hex),
      cone: (r, h, [x, y, z], hex, rot, seg = 8) => add(place(new THREE.ConeGeometry(m(r), m(h), seg).translate(0, m(h) / 2, 0), [x, y, z], rot), hex),
      // Hipped roof over a w x d footprint starting at height y.
      roof: (w, d, h, [x, y, z], hex) => add(new THREE.ConeGeometry(Math.SQRT1_2 * m(Math.max(w, d)), m(h), 4).rotateY(Math.PI / 4)
        .scale(w >= d ? 1 : w / d, 1, w >= d ? d / w : 1).translate(m(x), m(y + h / 2), m(z)), hex),
      // Gable roof along x (ridge parallel to x).
      gable: (w, d, h, [x, y, z], hex) => {
        const sh = new THREE.Shape([new THREE.Vector2(-m(d / 2), 0), new THREE.Vector2(m(d / 2), 0), new THREE.Vector2(0, m(h))]);
        const g = new THREE.ExtrudeGeometry(sh, { depth: m(w), bevelEnabled: false }).translate(0, 0, -m(w) / 2).rotateY(Math.PI / 2);
        return add(g.translate(m(x), m(y), m(z)), hex);
      },
      // The top half of a cylinder lying along x, flat side down at y (railcar roofs).
      halfBarrel: (r, len, [x, y, z], hex) => add(new THREE.CylinderGeometry(m(r), m(r), m(len), 14, 1, false, Math.PI, Math.PI)
        .rotateZ(-Math.PI / 2).translate(m(x), m(y), m(z)), hex),
      // A beam from a to b (metres).
      beam: (a, b, r, hex) => {
        const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
        const g = new THREE.CylinderGeometry(m(r), m(r), m(A.distanceTo(B)), 6);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
        const mid = A.add(B).multiplyScalar(0.5);
        return add(g.translate(m(mid.x), m(mid.y), m(mid.z)), hex);
      },
      mesh: (mat = solid) => {
        if (!list.length) return new THREE.Group();
        const o = new THREE.Mesh(mergeGeometries(list), mat);
        o.castShadow = o.receiveShadow = mat === solid || mat === solidDraped;
        o.raycast = () => {};
        o.userData.ground = true;   // (not for picking, but a cutscene's figures step up onto a dais: app/cutscene.js)
        return o;
      },
    };
    return api;
  }
  // A glowing panel (window, sign face) in metres; `face` 'z' faces +z, 'x' faces +x.
  function lightPanel(w, h, [x, y, z], hex, { face = 'z', flick = true, draped = false } = {}) {
    const g = face === 'z' ? new THREE.PlaneGeometry(m(w), m(h)) : new THREE.PlaneGeometry(m(w), m(h)).rotateY(Math.PI / 2);
    const o = new THREE.Mesh(g, glow(hex, flick, draped));
    o.position.set(m(x), m(y), m(z));
    o.raycast = () => {};
    return o;
  }
  const rng = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9) >>> 0) / 4294967296); };

  // --- the fixed-footprint landmarks: build(w, d) in metres, front at +z ---------------
  const B = {};
  const lot = (p, w, d, hex = '#2a2c2e') => p.box(w, 0.15, d, [0, 0, 0], hex);

  B.videoStore = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d);
    const bw = w * 0.78, bd = d * 0.6, bz = -d * 0.12;
    p.box(bw, 4.2, bd, [0, 0, bz], '#5a4a5e');
    p.box(bw + 0.3, 0.9, bd + 0.3, [0, 4.2, bz], '#3a2e3e');               // parapet
    p.box(bw * 0.9, 0.08, 0.1, [0, 2.6, bz + bd / 2 + 0.05], '#20181f');
    p.box(0.8, 0.5, 0.4, [bw * 0.38, 0.9, bz + bd / 2 + 0.2], '#30302e');    // returns slot
    g.add(p.mesh());
    g.add(lightPanel(bw * 0.8, 2.2, [0, 1.4, bz + bd / 2 + 0.08], '#1c2440'));   // dark glass
    const posters = ['#d04040', '#40a0d0', '#e0c040', '#60c060'];
    posters.forEach((c, k) => g.add(lightPanel(0.9, 1.3, [-bw * 0.32 + k * 1.3, 1.5, bz + bd / 2 + 0.16], c, { flick: false })));
    const stat = lightPanel(1.2, 0.9, [bw * 0.25, 1.4, bz + bd / 2 + 0.16], '#c8c8d0');
    g.add(stat);
    const sign = plane(signTex('VIDEO', { fg: '#ff4fd0', glowCol: '#ff4fd0', font: '800 92px system-ui' }), bw * 0.7, 1.6, { flick: true });
    sign.position.set(0, m(5.2), m(bz + bd / 2 + 0.25));
    const sh = halo('#ff40c0', 7, 0.35);
    sh.position.set(0, m(5.2), m(bz + bd / 2 + 0.8));
    g.add(sign, sh);
    ticks.push((t) => { stat.visible = Math.sin(t * 9) > -0.3; stat.material.color.setScalar(0.5 + 0.5 * Math.random()); sign.material.opacity = Math.sin(t * 13) > 0.92 ? 0.3 : 1; });
    return { g, ticks };
  };

  B.diner = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d);
    const bw = w * 0.82, bd = d * 0.45;
    p.box(bw, 3.2, bd, [0, 0.5, 0], '#b8bcc0');                          // railcar body
    p.box(bw + 0.12, 0.35, bd + 0.16, [0, 1.4, 0], '#a02020');            // red stripe, wrapping the body
    p.halfBarrel(bd / 2 + 0.15, bw + 0.2, [0, 3.7, 0], '#9aa0a4');  // barrel roof sitting on top, slight overhang
    p.box(bw - 0.4, 0.5, bd - 0.4, [0, 0, 0], '#4a4c4e');                  // skirt, tucked under
    p.box(2.2, 0.3, 1.6, [bw * 0.3, 0, bd / 2 + 0.8], '#6a6a66');          // steps
    const sz = bd / 2 + 0.4;                                                // the sign's face, out past the eave
    for (const sx of [-1.8, 1.8]) p.box(0.08, 0.08, 0.6, [-bw * 0.2 + sx, 4.4, sz - 0.3], '#3a3c3e');   // its brackets
    g.add(p.mesh());
    for (let k = 0; k < 6; k++) g.add(lightPanel(1.4, 1.1, [-bw / 2 + 1.6 + k * (bw - 3) / 5, 2.4, bd / 2 + 0.09], k === 4 ? '#ffd890' : '#1a2228', { flick: k === 4 }));
    const sign = plane(signTex('DINER', { fg: '#40e0ff', glowCol: '#40e0ff', font: '800 96px Georgia, serif' }), 5, 1.4, { flick: true });
    // Over the front, just clear of the roof's curve at the eave, on two brackets.
    sign.position.set(m(-bw * 0.2), m(4.95), m(sz));
    const closed = plane(signTex('CLOSED', { fg: '#ff4040', bg: '#200a0a', font: '800 60px system-ui', w: 256, h: 96 }), 1.2, 0.45);
    closed.position.set(m(bw * 0.3), m(2.3), m(bd / 2 + 0.16));
    g.add(sign, closed);
    ticks.push((t) => { sign.material.opacity = Math.sin(t * 2.3) > 0.97 ? 0.15 : 1; });
    return { g, ticks };
  };

  // The diner from Blender (tools/blender/make_diner.py), once it has loaded; B.diner stands in until then. Halos where
  // its light is strongest: the roof letters, the lit booth, the cup's fin, the sign on the corner.
  const HALOS = {
    diner: [['#40d8ff', 8, 0.3, [-4.3, 5.8, 1.9]], ['#ffb050', 4.5, 0.3, [-4.0, 2.6, 2.7]], ['#ff5070', 5, 0.22, [0.6, 5.6, 3.9]], ['#ffc070', 6, 0.26, [8.05, 5.9, 5.6]]],
    gasStation: [['#5dffa0', 8, 0.2, [1.5, 6.5, 3.6]], ['#dff0ff', 7, 0.2, [1.4, 4.4, 1.0]], ['#ffc860', 5, 0.24, [3.2, 2.2, -1.2]], ['#ff9040', 3.6, 0.3, [-6.9, 1.2, -1.6]], ['#70ffa8', 7, 0.24, [8.35, 6.4, 5.8]]],
  };
  function fromModel(sub, flip) {
    const g = new THREE.Group(), model = buildingModel(sub, flip);
    const add = (geo, mat) => { const o = new THREE.Mesh(geo, mat); o.raycast = () => {}; g.add(o); return o; };
    const body = add(model.body, modelMat);
    body.receiveShadow = true;
    body.userData.ground = true;
    if (model.glow) add(model.glow, modelGlow);
    if (model.shadow) {
      const s = add(model.shadow, casterMat);
      s.name = 'shadow';
      s.castShadow = true;
      s.customDepthMaterial = casterDepth;
    } else body.castShadow = true;
    const ticks = [];
    for (const [hex, size, opacity, [x, y, z], flame] of HALOS[sub] ?? model.halos) {
      const h = halo(hex, size, opacity), seed = x + z;
      if (flame) ticks.push((t) => h.scale.setScalar(m(size * (0.85 + 0.15 * Math.sin(t * 7.3 + seed) * Math.sin(t * 3.1 + seed * 2)))));
      h.position.set(m(x), m(y), m(z));
      g.add(h);
    }
    LIVE[sub]?.(g, ticks);
    return { g, ticks };
  }

  // A piece from Blender (render/pieceModels.js) as one mesh of its own; `geo` to change its corners first.
  const piece = (kind, mat = pieceMat) => {
    const { geo, cast } = pieceModel(kind), o = new THREE.Mesh(mat === pieceMat ? geo : geo.clone(), mat);
    o.castShadow = cast; o.receiveShadow = true;
    o.raycast = () => {};
    o.userData.ground = true;
    return o;
  };
  // A premade part that is fitted to the ground where it stands (`drape`): the piece if it's loaded, else as built in code.
  const partOr = (kind, build, [x, y, z] = [0, 0, 0]) => {
    if (!piecesHere([kind])) return build();
    const o = piece(kind, pieceDraped);
    o.geometry.translate(m(x), m(y), m(z));
    return o;
  };
  // Several pieces as one mesh (one draw call): [kind, x, y, z (metres), turn about y] each.
  const assembled = (list) => {
    const geo = mergeGeometries(list.map(([kind, x = 0, y = 0, z = 0, ry = 0]) => pieceModel(kind).geo.clone().rotateY(ry).translate(m(x), m(y), m(z))));
    const o = new THREE.Mesh(geo, pieceMat);
    o.castShadow = o.receiveShadow = true;
    o.raycast = () => {};
    return o;
  };
  // The pieces a landmark needs before its Blender look can stand.
  const ONLY_PIECES = new Set(['schoolBus', 'wreckedCar', 'hermitCabin']);   // no .glb of their own: fitted to the ground
  const NEEDS = {
    schoolBus: ['busWreck', 'busGround'], wreckedCar: ['carWreck', 'carGround'],
    hermitCabin: ['hcCabin', 'hcWoodpile', 'hcBarrel', 'hcOuthouse', 'hcBlock', 'hcPost', 'hcWash'],
    rectory: ['bellRope'], cannery: ['canneryPier'], burnedHouse: ['swingSeat'], playground: ['swingSeat', 'merryGoRound'],
  };
  for (const [sub, def] of Object.entries(LANDMARK_SUBS)) if (sub.startsWith('hb') && def.footprint) { ONLY_PIECES.add(sub); NEEDS[sub] = BASE_PIECES; }   // the Home Base's bays
  const ready = (sub) => (NEEDS[sub] ? piecesHere(NEEDS[sub]) : true) && (ONLY_PIECES.has(sub) || !!buildingModel(sub));

  // What still moves, blinks or runs on a building from Blender (tools/blender/make_set_*.py say where), drawn over it.
  const put = (g, o, x, y, z) => { o.position.set(m(x), m(y), m(z)); g.add(o); return o; };
  const LIVE = {
    videoStore: (g, ticks) => {   // static on the set in the window
      const stat = lightPanel(0.76, 0.56, [1.35, 1.77, 2.13], '#c8c8d0');
      g.add(stat);
      ticks.push((t) => { stat.visible = Math.sin(t * 9) > -0.3; stat.material.color.setScalar(0.35 + 0.5 * Math.random()); });
    },
    laundromat: (g, ticks) => {   // one machine still turning
      const drum = put(g, new THREE.Group(), 0.06, 1.2, 0.93);
      const blade = new THREE.Mesh(new THREE.CircleGeometry(m(0.27), 10), glow('#5d7482', false));
      drum.add(blade);
      for (const [a, c] of [[0, '#c8c4b8'], [2.1, '#7a2c30'], [4.2, '#33485c']]) {
        const rag = new THREE.Mesh(new THREE.CircleGeometry(m(0.1), 5), glow(c, false));
        rag.position.set(m(Math.cos(a) * 0.13), m(Math.sin(a) * 0.13), m(0.012));
        drum.add(rag);
      }
      ticks.push((t) => { drum.rotation.z = t * 4; });
    },
    lumberMill: (g, ticks) => {   // steam from the stack, though nobody has lit the boiler since the spring
      const steam = [0, 1, 2].map(() => { const h = halo('#9a9aa0', 5, 0.35); h.material.blending = THREE.NormalBlending; g.add(h); return h; });
      ticks.push((t) => steam.forEach((h, k) => { const ph = (t * 0.25 + k / 3) % 1; h.position.set(m(9.4 + ph * 3), m(14.2 + ph * 8), m(-7.2)); h.scale.setScalar(m(3 + ph * 6)); h.material.opacity = 0.35 * (1 - ph); }));
    },
    radioTower: (g, ticks) => {
      const light = put(g, new THREE.Mesh(new THREE.SphereGeometry(m(0.3), 8, 6), glow('#ff2020', false)), 0, 40.5, 0);
      const h = put(g, halo('#ff2020', 6, 0.8), 0, 40.5, 0);
      ticks.push((t) => { const skip = (Math.floor(t / 1.5) * 7) % 11 === 0; light.visible = h.visible = !skip && (t % 1.5) < 0.5; });
    },
    lighthouse: (g, ticks) => {   // the lantern and its two beams
      const lh = put(g, halo('#ffe0a0', 16, 0.55), -1.8, 18.0, -1.5);
      const spin = put(g, new THREE.Group(), -1.8, 18.0, -1.5);
      const b1 = beam(42, 4.5), b2 = beam(42, 4.5);
      b2.rotation.y = Math.PI;
      b1.rotation.z = b2.rotation.z = -0.06;   // tipped a little down, to sweep the ground
      spin.add(b1, b2);
      ticks.push((t) => { spin.rotation.y = t * 0.5; lh.material.opacity = 0.4 + 0.25 * Math.abs(Math.sin(t * 0.5)); });
    },
    cannery: (g) => { put(g, piece('canneryPier'), 0, 0, -6.6); },   // out over the bay behind it, off its own spaces
    tsunamiSiren: (g, ticks) => {
      const beacon = put(g, new THREE.Mesh(new THREE.SphereGeometry(m(0.2), 8, 6), glow('#ff2a1a')), 0, 12.45, -0.6);
      const h = put(g, halo('#ff3020', 4, 0.6), 0, 12.45, -0.6);
      ticks.push((t) => { beacon.visible = h.visible = (t % 2.2) < 0.25; });
    },
    rectory: (g, ticks) => {
      const rope = put(g, piece('bellRope'), 2.95, 7.3, -0.75);
      ticks.push((t) => { rope.rotation.z = 0.09 * Math.sin(t * 0.9); });
    },
    burnedHouse: (g, ticks) => {
      const swing = put(g, piece('swingSeat'), 3.3, 2.7, 1.0);
      ticks.push((t) => { swing.rotation.x = 0.25 * Math.sin(t * 1.4); });
    },
    playground: (g, ticks) => {
      const mg = put(g, piece('merryGoRound'), -2.9, 0.3, -2.4);
      const swing = put(g, piece('swingSeat'), 4.5, 2.76, -2.7);
      ticks.push((t) => { mg.rotation.y = t * 0.35; swing.rotation.x = 0.3 * Math.sin(t * 1.25); });
    },
    memorial: (g, ticks) => {
      const flames = [0, 1, 2, 3, 4, 5].map((k) => put(g, halo('#ffb040', 0.6, 0.8), -1.05 + 0.42 * k, 0.42, 0.78 + 0.16 * (k % 2)));
      ticks.push((t) => flames.forEach((f, k) => f.scale.setScalar(m(0.45 + 0.15 * Math.sin(t * 9 + k * 2)))));
    },
    headlessAngel: (g, ticks) => {
      const flame = put(g, halo('#ffb040', 0.55, 0.85), -0.5, 0.56, 1.05);
      ticks.push((t) => { const f = Math.sin(t * 7) * Math.sin(t * 2.3 + 1); flame.scale.setScalar(m(f < -0.85 ? 0.12 : 0.4 + 0.12 * Math.sin(t * 11))); });
    },
    arcade: (g, ticks) => {
      const door = lightPanel(1.7, 2.5, [3.375, 1.42, 0.83], '#ff40ff');
      door.material = door.material.clone();
      const over = plane(signTex('GAME OVER', { fg: '#ff3030', glowCol: '#ff3030', font: '800 64px monospace' }), 3, 0.6);
      put(g, over, -2.7, 2.6, 2.86);
      g.add(door);
      ticks.push((t) => { door.material.color.setHSL((t * 0.15) % 1, 0.9, 0.4); over.visible = Math.sin(t * 3) > 0; });
    },
    substation: (g, ticks) => {
      const lampMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', fog: false, ...DECAL });
      terrainify(lampMat, { instance: true });
      const lamp = put(g, new THREE.Mesh(new THREE.CircleGeometry(m(0.06), 10), lampMat), -2.98, 1.8, 3.03);
      const lampGlow = put(g, halo('#ff3020', 0.9, 0.7), -2.98, 1.8, 3.03);
      const at = [-2.6, 0, 2.6];
      const spark = put(g, halo('#bfe0ff', 1.6, 0.9), -2.6, 5.35, -1.9);
      const hum = at.map((x) => put(g, halo('#7fb8ff', 0.7, 0.25), x, 5.4, -1.9));
      void lamp;
      ticks.push((t) => {
        const on = !powerIsOut || Math.sin(t * 5) > 0;
        lampMat.color.set(!powerIsOut ? '#30ff60' : on ? '#ff2a1a' : '#3a0a08');
        lampGlow.visible = on;
        lampGlow.material.color.set(powerIsOut ? '#ff3020' : '#30ff60');
        spark.visible = powerIsOut && Math.sin(t * 0.7) > 0.9 && Math.sin(t * 53) > 0.3;
        if (spark.visible) spark.position.x = m(at[Math.floor(t * 3) % 3]);
        for (const [k, h] of hum.entries()) { h.visible = !powerIsOut; h.material.opacity = 0.18 + 0.07 * Math.sin(t * 6 + k); }
      });
    },
  };

  B.gasStation = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#28292b');
    const cw = w * 0.55, cd = d * 0.42, cz = d * 0.12;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.box(0.35, 4.6, 0.35, [sx * cw * 0.4, 0, cz + sz * cd * 0.35], '#d0d0cc');
    p.box(cw, 0.7, cd, [0, 4.6, cz], '#d8d8d2');                          // canopy
    p.box(cw + 0.2, 0.35, cd + 0.2, [0, 4.9, cz], '#c03028');              // canopy stripe
    for (const sx of [-1, 1]) { p.box(0.9, 1.7, 0.6, [sx * cw * 0.18, 0, cz], '#c8c0a8'); p.box(0.7, 0.4, 0.72, [sx * cw * 0.18, 1.2, cz], '#20201e'); }
    p.box(w * 0.3, 3.2, d * 0.22, [-w * 0.18, 0, -d * 0.33], '#8a8070');  // kiosk
    p.box(1.2, 1.6, 0.9, [w * 0.1, 0, -d * 0.36], '#d8dce0');             // ice machine
    p.box(0.15, 2, 0.15, [w * 0.3, 0, -d * 0.2], '#4a4c4e');               // payphone post
    p.box(0.6, 0.8, 0.4, [w * 0.3, 1.4, -d * 0.2], '#3a5aa0');
    p.box(0.12, 0.3, 0.1, [w * 0.3 + 0.3, 0.6, -d * 0.2 + 0.25], '#101010');  // hanging handset
    p.box(0.2, 6, 0.2, [w * 0.4, 0, d * 0.42], '#4a4c4e');                 // price sign pole
    p.box(2.2, 1.6, 0.25, [w * 0.4, 6, d * 0.42], '#e8e4d8');
    g.add(p.mesh());
    const under = lightPanel(cw * 0.9, cd * 0.9, [0, 4.52, cz], '#e8f0ff');
    under.rotation.x = Math.PI / 2;
    const kiosk = lightPanel(w * 0.2, 1.6, [-w * 0.18, 1.6, -d * 0.33 + d * 0.11 + 0.09], '#f0e8c0');
    const price = plane(signTex('1.19⁹', { fg: '#101010', bg: '#e8e4d8', font: '800 80px system-ui', w: 256, h: 128 }), 2, 1.2, { lit: false });
    price.position.set(m(w * 0.4), m(6.8), m(d * 0.42 + 0.22));
    g.add(under, kiosk, price);
    ticks.push((t) => { under.material.color.setScalar(Math.sin(t * 40) > 0.85 && Math.sin(t * 1.7) > 0.6 ? 0.4 : 1); });
    return { g, ticks };
  };

  B.laundromat = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d);
    const bw = w * 0.85, bd = d * 0.7;
    p.box(bw, 3.6, bd, [0, 0, -d * 0.05], '#7a7a70');
    p.box(bw + 0.2, 0.5, bd + 0.2, [0, 3.6, -d * 0.05], '#4a4a44');
    for (let k = 0; k < 5; k++) p.box(0.9, 1.0, 0.8, [-bw / 2 + 1.2 + k * (bw - 2.4) / 4, 0, -d * 0.05 + bd / 2 - 1.2], '#e0e0dc');
    g.add(p.mesh());
    const front = lightPanel(bw * 0.85, 2.2, [0, 1.6, -d * 0.05 + bd / 2 + 0.08], '#d8f0e0');
    front.material = front.material.clone();
    front.material.transparent = true; front.material.opacity = 0.45;
    g.add(front);
    const drum = new THREE.Mesh(new THREE.CircleGeometry(m(0.35), 10), glow('#9ab0c0', false));
    drum.position.set(m(-bw / 2 + 1.2 + 2 * (bw - 2.4) / 4), m(0.55), m(-d * 0.05 + bd / 2 - 0.74));
    const slot = new THREE.Mesh(new THREE.PlaneGeometry(m(0.5), m(0.1)), glow('#303840', false));
    slot.position.z = m(0.04);
    drum.add(slot);
    g.add(drum);
    const sign = plane(signTex('LAUNDROMAT', { fg: '#e8ffe8', glowCol: '#80ff90', font: '700 70px system-ui' }), bw * 0.6, 0.8, { flick: true });
    sign.position.set(0, m(3.0), m(-d * 0.05 + bd / 2 + 0.16));
    g.add(sign);
    // A tired fluorescent tube: steady, with a brief stutter every few seconds (not a constant strobe).
    ticks.push((t) => { slot.rotation.z = t * 4; front.material.opacity = Math.sin(t * 0.9) > 0.96 && Math.sin(t * 37) > 0.2 ? 0.25 : 0.45; });
    return { g, ticks };
  };

  // The Substation (the tutorial, docs/TUTORIAL.md §2): a gravel yard behind chain-link and barbed wire, two pad
  // transformers with cooling fins, a steel gantry of insulators and lines, warning signs, and the breaker box on the
  // fence by the gate, facing the road (the Objective marker's space). Power out: its fault lamp blinks red and the
  // insulators spit sparks now and then; power on: a steady green lamp and a faint hum on the bushings.
  B.substation = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#57554e');                                                     // gravel
    const fw = w * 0.9, fd = d * 0.84, fz = -d * 0.02, fh = 2.4;                 // the fence
    const front = fz + fd / 2, back = fz - fd / 2, gateW = 3.2;
    const post = (x, z) => { p.cyl(0.05, 0.05, fh + 0.35, [x, 0, z], '#8a8c8e', undefined, 6); p.beam([x, fh, z], [x, fh + 0.35, z - 0.25], 0.03, '#8a8c8e'); };
    const run = (x0, z0, x1, z1, n) => { for (let k = 0; k <= n; k++) post(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n); };
    run(-fw / 2, back, fw / 2, back, 6);
    run(-fw / 2, back, -fw / 2, front, 3);
    run(fw / 2, back, fw / 2, front, 3);
    run(-fw / 2, front, -gateW / 2, front, 2);
    run(gateW / 2, front, fw / 2, front, 2);
    for (const [a, b] of [[[-fw / 2, back], [fw / 2, back]], [[-fw / 2, back], [-fw / 2, front]], [[fw / 2, back], [fw / 2, front]],
      [[-fw / 2, front], [-gateW / 2, front]], [[gateW / 2, front], [fw / 2, front]]]) {
      p.beam([a[0], fh, a[1]], [b[0], fh, b[1]], 0.03, '#8a8c8e');                // top rail
      for (const k of [1, 2]) p.beam([a[0], fh + 0.12 * k, a[1] - 0.1 * k], [b[0], fh + 0.12 * k, b[1] - 0.1 * k], 0.012, '#6a6c6e');   // barbed wire
    }
    // The gate: two leaves, chained shut.
    p.box(gateW / 2 - 0.1, fh - 0.2, 0.06, [-gateW / 4, 0.1, front], '#7a7c7e');
    p.box(gateW / 2 - 0.1, fh - 0.2, 0.06, [gateW / 4, 0.1, front], '#7a7c7e');
    p.beam([-0.15, 1.1, front + 0.06], [0.15, 1.0, front + 0.06], 0.04, '#b0b2b4');
    p.box(0.14, 0.18, 0.08, [0.05, 0.85, front + 0.1], '#c8a030');               // padlock
    // Two pad transformers with cooling fins.
    for (const x of [-w * 0.2, w * 0.17]) {
      const z = fz - fd * 0.12;
      p.box(2.4, 0.25, 2.0, [x, 0, z], '#7a786e');                               // concrete pad
      p.box(1.9, 2.0, 1.5, [x, 0.25, z], '#5d6a5a');
      for (let k = 0; k < 6; k++) p.box(0.06, 1.5, 0.35, [x - 0.8 + k * 0.32, 0.4, z + 0.92], '#55604f');
      p.box(2.0, 0.12, 1.6, [x, 2.25, z], '#4e5a4b');
      for (const dx of [-0.55, 0, 0.55]) {                                       // bushings
        p.cyl(0.09, 0.12, 0.8, [x + dx, 2.37, z], '#a86a3a', undefined, 8);
        for (let k = 0; k < 3; k++) p.cyl(0.17, 0.17, 0.05, [x + dx, 2.47 + k * 0.22, z], '#8a5530', undefined, 8);
      }
    }
    // The gantry: two lattice towers and a cross beam, lines down to the transformers and away over the back fence.
    const gz = back + 1.0, gx = fw / 2 - 0.9, gh = 6.2;
    for (const x of [-gx, gx]) {
      for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) p.beam([x + dx, 0, gz + dz], [x + dx * 0.5, gh, gz + dz * 0.5], 0.05, '#9a9c9e');
      for (let k = 1; k < 6; k++) { const y = k * gh / 6, s = 0.3 - 0.15 * k / 6; p.beam([x - s, y, gz - s], [x + s, y + gh / 6, gz + s], 0.025, '#8a8c8e'); }
    }
    p.box(gx * 2 + 0.6, 0.3, 0.3, [0, gh, gz], '#9a9c9e');
    const ins = [-gx * 0.55, 0, gx * 0.55];
    for (const x of ins) {
      for (let k = 0; k < 4; k++) p.cyl(0.16, 0.16, 0.06, [x, gh - 0.35 - k * 0.14, gz], '#d8d4c8', undefined, 8);
      p.beam([x, gh - 0.9, gz], [x * 0.6 - w * 0.02, 3.2, fz - fd * 0.12], 0.018, '#202020');
      p.beam([x, gh - 0.4, gz], [x, gh - 0.2, gz - d * 0.6], 0.018, '#202020');
    }
    // A low control cabinet and a cable trench lid.
    p.box(1.4, 1.6, 0.8, [fw / 2 - 1.3, 0, fz + fd * 0.22], '#8a8a80');
    p.box(fw * 0.6, 0.06, 0.5, [-fw * 0.05, 0, fz + fd * 0.3], '#6e6c64');
    // The breaker box, on its own post at the fence by the gate, facing the road.
    const bx = -gateW / 2 - 1.2, bz = front + 0.35;
    p.box(0.12, 1.2, 0.12, [bx, 0, bz - 0.12], '#7a7c7e');
    p.box(0.8, 1.0, 0.35, [bx, 1.0, bz], '#6f7a70');
    p.box(0.84, 0.08, 0.42, [bx, 2.0, bz], '#5c665d');                          // rain hood
    p.box(0.08, 0.38, 0.08, [bx + 0.18, 1.35, bz + 0.22], '#202020');           // the handle
    p.box(0.18, 0.08, 0.1, [bx + 0.18, 1.7, bz + 0.22], '#c03028');             // its red grip
    g.add(p.mesh());
    // The fence's chain-link mesh: see-through sheets.
    const mesh = parts();
    for (const [x, z, len, rot] of [[0, back, fw, 0], [-fw / 2, fz, fd, Math.PI / 2], [fw / 2, fz, fd, Math.PI / 2],
      [-(fw / 2 + gateW / 2) / 2, front, fw / 2 - gateW / 2, 0], [(fw / 2 + gateW / 2) / 2, front, fw / 2 - gateW / 2, 0]]) {
      mesh.box(len, fh - 0.1, 0.01, [x, 0.05, z], '#4c5358', [0, rot, 0]);
    }
    g.add(mesh.mesh(sheet));
    // Signs: on the gate and by the breaker box.
    const danger = plane(signTex('DANGER · HIGH VOLTAGE', { fg: '#ffffff', bg: '#b81e1e', font: '900 52px system-ui', w: 512, h: 128 }), 1.5, 0.38, { lit: false });
    danger.position.set(m(-gateW / 4), m(1.55), m(front + 0.1));
    const name = plane(signTex('HAWTHORN P.U.D. · SUBSTATION 7', { fg: '#101010', bg: '#e8e4d0', font: '800 40px system-ui', w: 768, h: 128 }), 2.2, 0.36, { lit: false });
    name.position.set(m(gateW / 4 + 0.2), m(1.55), m(front + 0.1));
    const label = plane(signTex('MAIN BREAKER', { fg: '#ffe040', bg: '#202020', font: '800 56px system-ui', w: 384, h: 96 }), 0.7, 0.18, { lit: false });
    label.position.set(m(bx), m(2.2), m(bz + 0.2));
    g.add(danger, name, label);
    // The fault lamp on the box, and sparks at the bushings.
    const lampMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', fog: false, ...DECAL });
    terrainify(lampMat, { instance: true });
    const lamp = new THREE.Mesh(new THREE.CircleGeometry(m(0.07), 10), lampMat);
    lamp.position.set(m(bx - 0.2), m(1.75), m(bz + 0.18));
    const lampGlow = halo('#ff3020', 0.9, 0.7);
    lampGlow.position.copy(lamp.position);
    const spark = halo('#bfe0ff', 1.6, 0.9);
    spark.position.set(m(ins[0]), m(gh - 0.6), m(gz));
    const hum = ins.map((x) => { const h = halo('#7fb8ff', 0.7, 0.25); h.position.set(m(x), m(gh - 0.5), m(gz)); return h; });
    g.add(lamp, lampGlow, spark, ...hum);
    ticks.push((t) => {
      if (powerIsOut) {
        const on = Math.sin(t * 5) > 0;
        lampMat.color.set(on ? '#ff2a1a' : '#3a0a08');
        lampGlow.visible = on;
        const crack = Math.sin(t * 0.7) > 0.9 && Math.sin(t * 53) > 0.3;
        spark.visible = crack;
        if (crack) spark.position.x = m(ins[Math.floor(t * 3) % 3]);
        for (const h of hum) h.visible = false;
      } else {
        lampMat.color.set('#30ff60');
        lampGlow.visible = true;
        lampGlow.material.color.set('#30ff60');
        spark.visible = false;
        for (const [k, h] of hum.entries()) { h.visible = true; h.material.opacity = 0.18 + 0.07 * Math.sin(t * 6 + k); }
      }
      if (powerIsOut) lampGlow.material.color.set('#ff3020');
    });
    return { g, ticks };
  };

  B.arcade = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d);
    const bw = w * 0.8, bd = d * 0.62, bz = -d * 0.1;
    p.box(bw, 5, bd, [0, 0, bz], '#2a2630');
    p.box(bw * 0.9, 2.6, 0.1, [0, 0.6, bz + bd / 2 + 0.05], '#08080a');    // blacked-out windows
    g.add(p.mesh());
    const door = lightPanel(1.6, 2.2, [bw * 0.3, 1.1, bz + bd / 2 + 0.18], '#ff40ff');
    door.material = door.material.clone();
    const sign = plane(signTex('ARCADE', { fg: '#ffe040', glowCol: '#ff8020', font: '900 96px system-ui' }), bw * 0.6, 1.4, { flick: true });
    sign.position.set(0, m(4.0), m(bz + bd / 2 + 0.12));
    const over = plane(signTex('GAME OVER', { fg: '#ff3030', glowCol: '#ff3030', font: '800 64px monospace' }), 3, 0.6);
    over.position.set(m(-bw * 0.25), m(2), m(bz + bd / 2 + 0.18));
    g.add(door, sign, over);
    ticks.push((t) => { door.material.color.setHSL((t * 0.15) % 1, 0.9, 0.55); over.visible = Math.sin(t * 3) > 0; });
    return { g, ticks };
  };

  B.payphone = (w, d) => {
    const p = parts(), g = new THREE.Group();
    p.box(w * 0.7, 0.12, d * 0.5, [0, 0, 0], '#5a5c5e');                   // slab
    p.box(0.15, 2.2, 0.15, [-1, 0, 0], '#4a4c4e');
    p.box(0.7, 0.9, 0.45, [-1, 1.3, 0.1], '#3a5aa0');
    p.box(0.12, 0.3, 0.1, [-0.75, 0.55, 0.45], '#101010');                  // dangling handset
    p.beam([-0.75, 1.3, 0.35], [-0.75, 0.7, 0.45], 0.02, '#202020');        // cord
    for (const [x, c] of [[0.5, '#c02020'], [1.2, '#2050a0'], [1.9, '#d0b020']]) p.box(0.55, 1.1, 0.5, [x, 0, 0.05], c);
    g.add(p.mesh());
    const head = plane(signTex('LOCAL TEEN STILL MISSING', { fg: '#101010', bg: '#e8e4d8', font: '800 34px Georgia, serif', w: 512, h: 96 }), 0.48, 0.12, { lit: false });
    head.position.set(m(0.5), m(0.95), m(0.37));
    g.add(head);
    return { g, ticks: [] };
  };

  B.lumberMill = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#3a3126');
    const sw = w * 0.55, sd = d * 0.45;
    for (let k = 0; k < 9; k++) p.box(sw / 9, 7, sd, [-w * 0.18 - sw / 2 + (k + 0.5) * sw / 9, 0, -d * 0.18], k % 2 ? '#6a6e70' : '#5a5e60'); // corrugated shed
    p.gable(sw, sd, 2.5, [-w * 0.18, 7, -d * 0.18], '#4a3a30');
    p.box(w * 0.28, 4.5, d * 0.3, [w * 0.3, 0, -d * 0.3], '#5e5444');
    p.box(1.2, 0.4, 9, [w * 0.12, 3, d * 0.05], '#4a4440', [0.35, 0, 0]);  // conveyor
    for (let r = 0; r < 3; r++) for (let k = 0; k < 6 - r; k++) p.cyl(0.45, 0.45, 8, [-w * 0.15 - 3 + k * 0.95 + r * 0.47, 0.45 + r * 0.82, d * 0.3], k % 2 ? '#6a4a2c' : '#7a5634', [0, 0, Math.PI / 2], 8);
    p.cyl(1.6, 1.6, 0.15, [w * 0.33, 1.7, d * 0.15], '#7a3a1c', [Math.PI / 2, 0, 0], 16); // rusted saw blade
    p.cyl(0.8, 0.9, 14, [w * 0.35, 0, -d * 0.38], '#4a3e34');               // stack
    g.add(p.mesh());
    g.add(lightPanel(2.2, 1.2, [-w * 0.18, 3.5, -d * 0.18 + sd / 2 + 0.1], '#e0c080'));
    const steam = [0, 1, 2].map((k) => { const s = halo('#9a9aa0', 5, 0.35); s.material = s.material.clone(); s.material.blending = THREE.NormalBlending; g.add(s); return s; });
    ticks.push((t) => steam.forEach((s, k) => { const ph = (t * 0.25 + k / 3) % 1; s.position.set(m(w * 0.35 + ph * 3), m(14 + ph * 8), m(-d * 0.38)); s.scale.setScalar(m(3 + ph * 6)); s.material.opacity = 0.4 * (1 - ph); }));
    return { g, ticks };
  };

  B.lookout = (w, d) => {
    const p = parts(), g = new THREE.Group();
    const H = 15, a = 2.6, top = 1.6;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.beam([sx * a, 0, sz * a], [sx * top, H, sz * top], 0.16, '#5a4632');
    for (let k = 1; k < 4; k++) {
      const y = (H * k) / 4, r = a - (a - top) * (k / 4);
      for (const [x1, z1, x2, z2] of [[-r, -r, r, r], [r, -r, -r, r]]) p.beam([x1, y - 3.7, z1], [x2, y, z2], 0.06, '#4a3a28');
      p.box(r * 2, 0.12, 0.12, [0, y, r], '#4a3a28'); p.box(r * 2, 0.12, 0.12, [0, y, -r], '#4a3a28');
    }
    p.box(4, 0.3, 4, [0, H, 0], '#5a4632');
    p.box(3.6, 2.4, 3.6, [0, H + 0.3, 0], '#7a6a50');
    p.roof(4.4, 4.4, 1.6, [0, H + 2.7, 0], '#2c2a26');
    p.beam([1.6, 0.2, 2.4], [1.6, H, 1.8], 0.05, '#3a2e22');                  // stair stringer
    g.add(p.mesh());
    g.add(lightPanel(1.2, 0.8, [0, H + 1.7, 1.9], '#ffd080'));
    return { g, ticks: [] };
  };

  B.grange = (w, d) => {
    const p = parts(), g = new THREE.Group();
    lot(p, w, d, '#33402f');
    const bw = w * 0.8, bd = d * 0.55;
    p.box(bw, 4, bd, [0, 0.4, -d * 0.05], '#dcdad0');
    for (let k = 0; k < 14; k++) p.box(bw + 0.12, 0.05, bd + 0.12, [0, 0.6 + k * 0.27, -d * 0.05], '#b8b6ac');
    p.gable(bw + 0.6, bd + 0.6, 3, [0, 4.4, -d * 0.05], '#3a3a40');
    p.box(2.4, 0.4, 1.6, [0, 0, -d * 0.05 + bd / 2 + 0.6], '#8a8a84');       // steps
    p.box(1.6, 2.6, 0.14, [0, 0.4, -d * 0.05 + bd / 2 + 0.07], '#5a2a1c');    // door
    p.box(2.4, 1.6, 0.14, [-bw * 0.3, 1.2, -d * 0.05 + bd / 2 + 0.11], '#5a4632'); // bulletin board
    g.add(p.mesh());
    const flyers = document.createElement('canvas');
    flyers.width = 256; flyers.height = 160;
    const fx = flyers.getContext('2d');
    fx.fillStyle = '#5a4632'; fx.fillRect(0, 0, 256, 160);
    for (let k = 0; k < 7; k++) {
      const x = 10 + (k % 4) * 60 + (k * 13) % 9, y = 10 + Math.floor(k / 4) * 76;
      fx.fillStyle = '#ece6d4'; fx.fillRect(x, y, 52, 66);
      fx.fillStyle = '#101010'; fx.font = '700 12px system-ui'; fx.fillText('MISSING', x + 3, y + 14);
      fx.fillStyle = '#7a7a70'; fx.fillRect(x + 12, y + 20, 28, 28);
    }
    const t = new THREE.CanvasTexture(flyers); t.colorSpace = THREE.SRGBColorSpace;
    const board = plane(t, 2.2, 1.4, { lit: false });
    board.position.set(m(-bw * 0.3), m(2.0), m(-d * 0.05 + bd / 2 + 0.24));
    g.add(board);
    g.add(lightPanel(0.3, 0.3, [1.2, 3.4, -d * 0.05 + bd / 2 + 0.14], '#ffc070'));
    return { g, ticks: [] };
  };

  B.cairn = (w, d) => {
    const p = parts(), g = new THREE.Group();
    const r = rng(7);
    for (const [cx, cz, n] of [[-1.2, 0.4, 6], [1.1, -0.8, 4], [0.3, 1.5, 3]]) {
      let y = 0;
      for (let k = 0; k < n; k++) { const s = 0.5 - k * 0.06; p.ball(s, [cx + (r() - 0.5) * 0.1, y + s * 0.6, cz], k % 2 ? '#8a8a84' : '#6e6e6a', [1.2, 0.6, 1]); y += s * 1.1; }
    }
    for (let k = 0; k < 5; k++) { const a = k * 1.25; p.beam([Math.cos(a) * 1.8, 0, Math.sin(a) * 1.8], [Math.cos(a) * 0.4, 3.2 + r() * 0.8, Math.sin(a) * 0.4], 0.1, '#c8bca4'); }
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  // Tall cedars, ferns and a mossy nurse log.
  B.cedarGrove = (w, d) => {
    const p = parts(), g = new THREE.Group(), r = rng(31);
    for (let k = 0; k < 6; k++) {
      const x = (r() - 0.5) * w * 0.8, z = (r() - 0.5) * d * 0.8, h = 15 + r() * 7;
      p.cyl(0.9, 1.3, h * 0.5, [x, 0, z], '#4a3426', [0, 0, 0], 8);
      for (let t = 0; t < 4; t++) p.cone(3.4 - t * 0.7, 4.5, [x, h * 0.3 + t * h * 0.15, z], t % 2 ? '#1a3322' : '#16301e', [0, 0, 0], 8);
    }
    for (let k = 0; k < 18; k++) p.cone(0.8, 0.9, [(r() - 0.5) * w * 0.9, 0, (r() - 0.5) * d * 0.9], '#2a5a32', [0, 0, 0], 6);
    p.cyl(0.8, 0.8, 9, [-3, 0.8, 2], '#3a4a2a', [0, 0.6, Math.PI / 2], 8);   // mossy nurse log
    for (let k = 0; k < 4; k++) p.cone(0.25, 1.6, [-5 + k * 2.2, 1.4, 2 + k * 0.9], '#24402a');
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  // --- Set pieces for dark hillside trails (designer, 2026-12-10). Front (+z) faces the trail. -----------------
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // A small flame that flickers: a glowing bead and its halo (lanterns, embers, a flashlight left on).
  const ember = (g, ticks, [x, y, z], hex, size, r = 0.08, seed = 1, draped = false) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(m(r), 6, 4), glow(hex, true, draped));
    b.position.set(m(x), m(y), m(z));
    const h = halo(hex, size, 0.55);
    h.position.copy(b.position);
    g.add(b, h);
    ticks.push((t) => h.scale.setScalar(m(size * (0.85 + 0.15 * Math.sin(t * 7.3 + seed) * Math.sin(t * 3.1 + seed * 2)))));
  };
  const stones = (p, [cx, cz], r, n = 9) => { for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; p.ball(0.22, [cx + Math.cos(a) * r, 0.08, cz + Math.sin(a) * r], k % 2 ? '#6e6c66' : '#5a5854', [1.2, 0.7, 1]); } };

  // Trailhead kiosk: a shake-roofed map board, the trail register, a fingerpost, a missing hiker's flyer, and
  // a flashlight someone dropped, still on.
  B.trailhead = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.box(w * 0.9, 0.06, d * 0.8, [0, 0, 0], '#5a5446');                          // gravel pad
    const kz = -d * 0.2;
    for (const x of [-1.4, 1.4]) p.box(0.22, 2.7, 0.22, [x, 0, kz], '#4a3626');
    p.box(3.0, 1.5, 0.12, [0, 1.0, kz], '#3a2c1e');
    p.gable(3.6, 1.4, 0.7, [0, 2.7, kz], '#3a3a2c');
    p.box(0.2, 1.1, 0.2, [2.2, 0, kz + 1.4], '#4a3626');                          // register box on its post
    p.box(0.5, 0.4, 0.35, [2.2, 1.1, kz + 1.4], '#6a5a3e');
    p.box(0.14, 2.6, 0.14, [-2.4, 0, kz + 2.2], '#4a3626');                       // fingerpost
    p.box(1.6, 0.3, 0.06, [-2.4 + 0.75, 2.05, kz + 2.2], '#7a5a34');
    p.box(1.5, 0.3, 0.06, [-2.4 - 0.7, 1.6, kz + 2.2], '#7a5a34', [0, 0.5, 0]);
    p.box(0.4, 0.12, 0.16, [0.9, 0.02, kz + 3.1], '#2a2a2a', [0, 0.7, 0]);         // the dropped flashlight
    g.add(p.mesh());
    const map = canvasTex(512, 256, (x) => {
      x.fillStyle = '#d8ccaa'; x.fillRect(0, 0, 512, 256);
      x.strokeStyle = 'rgba(120,100,70,0.5)'; x.lineWidth = 2;
      for (let k = 0; k < 9; k++) { x.beginPath(); x.ellipse(300 + k * 4, 130, 40 + k * 22, 24 + k * 11, 0.3, 0, Math.PI * 2); x.stroke(); }
      x.strokeStyle = '#a02a20'; x.lineWidth = 4; x.setLineDash([10, 8]);
      x.beginPath(); x.moveTo(40, 220); x.bezierCurveTo(140, 140, 220, 230, 300, 120); x.bezierCurveTo(350, 60, 420, 90, 480, 40); x.stroke();
      x.setLineDash([]); x.fillStyle = '#a02a20'; x.beginPath(); x.arc(40, 220, 9, 0, 7); x.fill();
      x.fillStyle = '#2a2418'; x.font = '700 20px system-ui'; x.fillText('YOU ARE HERE', 56, 226); x.fillText('LOST LAKE', 400, 30);
      x.fillStyle = '#ece6d4'; x.fillRect(430, 150, 66, 90);
      x.fillStyle = '#101010'; x.font = '800 13px system-ui'; x.fillText('MISSING', 436, 166); x.fillText('HIKER', 444, 232);
      x.fillStyle = '#7a7a70'; x.fillRect(444, 172, 38, 44);
    });
    const board = plane(map, 2.8, 1.35, { lit: false });
    board.position.set(0, m(1.75), m(kz + 0.07));
    g.add(board);
    for (const [txt, y, x, ry] of [['LOST LAKE  2.1 MI', 2.2, -2.4 + 0.75, 0], ['RIDGE TRAIL  4.6 MI', 1.75, -3.1, 0.5]]) {
      const sgn = plane(signTex(txt, { fg: '#f0e6c8', font: '700 52px system-ui', w: 512, h: 96 }), 1.45, 0.26, { lit: false });
      sgn.position.set(m(x), m(y), m(kz + 2.24));
      sgn.rotation.y = ry;
      g.add(sgn);
    }
    ember(g, ticks, [0.72, 0.08, kz + 3.0], '#fff2c0', 1.4, 0.05, 3);
    return { g, ticks };
  };

  // Abandoned campsite: a collapsed tent, a cold fire ring, a knocked-over chair and cooler, a sleeping bag
  // dragged off toward the trees, the food bag still hung from a dead tree, a lantern left burning on a stump.
  B.campsite = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.ball(1.6, [-1.5, 0, -1.3], '#a8582a', [1.25, 0.32, 1]);                      // the tent, fallen in
    p.beam([-2.6, 0.1, -1.0], [-1.7, 1.1, -1.9], 0.03, '#2a2a2a');                // a snapped pole
    p.box(1.2, 0.04, 0.9, [-0.4, 0.05, -0.6], '#b8682e', [0.2, 0.6, 0.1]);        // a torn flap
    stones(p, [0.9, 0.5], 0.75);
    p.cyl(0.62, 0.62, 0.04, [0.9, 0, 0.5], '#2a2622', [0, 0, 0], 10);             // ash
    for (const a of [0.3, 1.6, 2.6]) p.beam([0.9 + Math.cos(a) * 0.5, 0.1, 0.5 + Math.sin(a) * 0.5], [0.9 - Math.cos(a) * 0.3, 0.2, 0.5 - Math.sin(a) * 0.3], 0.07, '#1a1614');
    p.box(0.7, 0.45, 0.45, [2.1, 0, -0.5], '#3a6a9a', [0, 0.4, Math.PI / 2]);     // cooler on its side
    p.box(0.72, 0.06, 0.47, [2.6, 0, 0.3], '#e0e0d8', [0, 1.1, 0]);               // its lid
    p.box(0.55, 0.05, 0.5, [1.9, 0.3, 1.6], '#2a4a6a', [1.1, 0.3, 0]);            // camp chair, tipped
    p.beam([1.6, 0, 1.4], [2.2, 0.5, 1.9], 0.02, '#888');
    p.beam([2.2, 0, 1.4], [1.6, 0.5, 1.9], 0.02, '#888');
    p.box(0.8, 0.22, 2.2, [-2.2, 0, 1.6], '#5a2a3a', [0, 0.7, 0]);                // sleeping bag, dragged
    p.box(0.08, 0.01, 1.8, [-2.9, 0.01, 2.6], '#2e2a20', [0, 0.7, 0]);            // drag marks
    p.box(0.08, 0.01, 1.8, [-2.6, 0.01, 2.8], '#2e2a20', [0, 0.7, 0]);
    p.cyl(0.2, 0.32, 5.5, [2.6, 0, -2.4], '#7a7468', [0, 0, 0], 6);               // dead tree, food bag hung
    p.beam([2.6, 4.6, -2.4], [0.8, 5.0, -2.4], 0.07, '#6e685c');
    p.beam([1.2, 4.9, -2.4], [1.2, 3.0, -2.4], 0.01, '#c8c0a8');
    p.ball(0.3, [1.2, 2.75, -2.4], '#3a4a3a', [1, 1.3, 1]);
    p.cyl(0.35, 0.42, 0.55, [-0.3, 0, 1.9], '#4a3628', [0, 0, 0], 8);             // stump
    p.cyl(0.08, 0.1, 0.3, [-0.3, 0.55, 1.9], '#3a3a36', [0, 0, 0], 6);            // its lantern
    g.add(p.mesh());
    ember(g, ticks, [-0.3, 0.75, 1.9], '#ffcf80', 2.4, 0.09, 5);
    return { g, ticks };
  };

  // Trail shelter: a three-sided log lean-to, the roof sloping down to the back, a plank sleeping platform, a
  // fire ring out front with the last embers in it, log benches, a woodpile and the shelter's carved name.
  B.trailShelter = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    const SW = 5.4, back = -d / 2 + 0.6, front = back + 3.4, hiF = 3.1, hiB = 1.7;
    for (let y = 0.2; y < hiB; y += 0.34) p.cyl(0.17, 0.17, SW + 0.5, [0, y, back], y % 0.68 < 0.34 ? '#5a4632' : '#4e3c2a', [0, 0, Math.PI / 2], 7);   // back wall logs
    for (const sx of [-1, 1]) {
      const sh = new THREE.Shape([new THREE.Vector2(m(back), 0), new THREE.Vector2(m(front), 0), new THREE.Vector2(m(front), m(hiF)), new THREE.Vector2(m(back), m(hiB))]);
      p.add(new THREE.ExtrudeGeometry(sh, { depth: m(0.2), bevelEnabled: false }).rotateY(-Math.PI / 2).translate(m(sx * SW / 2 + 0.1), 0, 0), '#4a3a28');
      p.box(0.24, hiF, 0.24, [sx * SW / 2, 0, front], '#3e2e20');
    }
    const len = Math.hypot(front - back + 0.8, hiF - hiB), ang = Math.atan2(hiF - hiB, front - back + 0.8);
    p.box(SW + 0.8, 0.16, len, [0, (hiF + hiB) / 2 - 0.08, (front + back) / 2 + 0.1], '#3a4632', [-ang, 0, 0]);   // the roof (mossy shakes)
    p.box(SW - 0.4, 0.45, 2.2, [0, 0, back + 1.25], '#5a4630');                      // sleeping platform
    p.box(SW + 0.3, 0.3, 0.3, [0, hiF - 0.3, front], '#3e2e20');                       // front beam
    stones(p, [0, front + 2.0], 0.7);
    p.cyl(0.6, 0.6, 0.04, [0, 0, front + 2.0], '#2a2622', [0, 0, 0], 10);
    for (const sx of [-1, 1]) p.cyl(0.24, 0.26, 2.2, [sx * 1.9, 0.25, front + 2.0], '#5a4632', [Math.PI / 2, 0, 0], 7);   // log benches
    for (let k = 0; k < 9; k++) p.cyl(0.14, 0.14, 0.8, [SW / 2 + 1.0 + (k % 3) * 0.3, 0.15 + Math.floor(k / 3) * 0.27, back + 1.2], '#6a5038', [Math.PI / 2, 0, 0], 6);   // woodpile
    p.box(0.5, 0.5, 0.5, [-SW / 2 - 0.9, 0, front + 0.6], '#4a3628');                   // chopping block
    p.beam([-SW / 2 - 0.9, 0.5, front + 0.6], [-SW / 2 - 0.5, 1.1, front + 0.4], 0.03, '#6a4a2a');   // axe handle
    p.box(0.3, 0.18, 0.05, [-SW / 2 - 0.5, 1.0, front + 0.4], '#7a7e80', [0, 0, 0.6]);
    g.add(p.mesh());
    const name = plane(signTex('MARTEN CREEK SHELTER', { fg: '#e8dcb8', bg: '#3a2a1c', font: '700 44px Georgia, serif', w: 640, h: 80 }), 2.6, 0.33, { lit: false });
    name.position.set(0, m(hiF - 0.15), m(front + 0.17));
    g.add(name);
    for (const [x, z, k] of [[-0.15, 0.1, 1], [0.2, -0.1, 2], [0.05, 0.25, 3]]) ember(g, ticks, [x, 0.08, front + 2.0 + z], '#ff5a20', 1.2, 0.07, k);
    return { g, ticks };
  };

  // Old mine entrance: a timbered adit dug into the hillside, boarded up (badly), rails running out to a rusted
  // ore cart, a tailings heap, a warning sign, and a light deep inside that shouldn't be there.
  B.mineAdit = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [], r = rng(57);
    const pz = -d / 2 + 2.4;                                                          // the portal's face
    for (let k = 0; k < 9; k++) {
      const x = -w / 2 + 0.8 + k * (w - 1.6) / 8, h = 3.6 + r() * 2.2 - Math.abs(x) * 0.12;
      // the hillside behind, kept back from the portal (its face is at pz)
      p.ball(2.6 + r() * 0.8, [x, h * 0.45, -d / 2 - 0.1 + r() * 0.3], k % 2 ? '#4a463e' : '#3e3a34', [1, h / 5.2, 0.6]);
      if (r() < 0.6) p.ball(1.2, [x + 0.3, h * 0.88, -d / 2 - 0.2], '#34442c', [1.3, 0.35, 1]);                       // moss on top
      if (k % 3 === 1) p.cone(1.0, 3.4, [x, h * 0.85, -d / 2 - 0.4], '#1f3826', [0, 0, 0], 7);                         // a fir clinging on
    }
    p.box(2.5, 3.0, 1.6, [0, 0, pz - 0.8], '#050505');                               // the dark
    for (const x of [-1.35, 1.35]) p.box(0.38, 3.2, 0.38, [x, 0, pz], '#5a4632');
    p.box(3.4, 0.42, 0.45, [0, 3.1, pz], '#4e3c2a');
    p.box(2.6, 0.22, 0.06, [0, 2.0, pz + 0.24], '#7a6448', [0, 0, 0.15]);            // boards across it
    p.box(2.6, 0.22, 0.06, [0, 1.1, pz + 0.24], '#7a6448', [0, 0, -0.1]);
    p.box(2.4, 0.22, 0.06, [0.4, 0.15, pz + 0.24], '#6e5a40', [0, 0, 0.9]);          // one hanging loose
    p.box(2.2, 0.06, 0.22, [0.6, 0.03, pz + 1.0], '#6e5a40', [0, 0.4, 0]);           // one torn off
    for (const x of [-0.45, 0.45]) p.box(0.08, 0.1, d / 2 - pz + 1.0, [x, 0.05, (pz - 1.2 + d / 2) / 2], '#5a4a40');   // rails
    for (let z = pz - 1.0; z < d / 2 - 0.2; z += 0.6) p.box(1.3, 0.06, 0.18, [0, 0, z], '#3a2e22');                   // sleepers
    p.box(1.2, 0.85, 1.6, [0.05, 0.25, pz + 2.6], '#6a4a32', [0.08, 0, 0.12]);        // ore cart, off true
    for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) p.cyl(0.2, 0.2, 0.1, [x, 0.2, pz + 2.6 + z], '#2a2420', [0, 0, Math.PI / 2], 8);
    p.ball(2.2, [w / 2 - 2.2, 0, pz + 1.6], '#6a5e4e', [1.2, 0.45, 1]);               // tailings
    p.box(0.12, 1.9, 0.12, [-2.6, 0, pz + 1.2], '#5a4632');
    g.add(p.mesh());
    const sign = plane(signTex('DANGER · KEEP OUT', { fg: '#b01a14', bg: '#e8e2d0', font: '800 52px system-ui', w: 512, h: 96 }), 1.5, 0.3, { lit: false });
    sign.position.set(m(-2.6), m(1.75), m(pz + 1.28));
    sign.rotation.z = 0.08;
    g.add(sign);
    ember(g, ticks, [0.3, 1.0, pz - 1.4], '#ffb050', 1.8, 0.05, 9);
    return { g, ticks };
  };

  // Hermit's cabin: a small shake cabin with one window still lit, a porch and a rocking chair, antlers over
  // the door, a stovepipe, a woodpile, an outhouse, a chopping block and laundry hung out in the dark.
  // Hermit's cabin. Nothing is levelled (FOLLOW_GROUND, designer 2026-12-11: no retaining walls on a slope).
  // The cabin is one rigid, level house standing on timber posts and stone footings down to the ground under it,
  // with steps from the porch when it stands high; each yard piece (woodpile, outhouse, rain barrel, chopping
  // block, clothesline posts) stands upright where it is; the stepping stones lie on the slope (`drape`).
  B.hermitCabin = (w, d) => {
    const g = new THREE.Group(), ticks = [];
    const CW = 6.2, CD = 4.6, cz = -d * 0.12, fz = cz + CD / 2, PZ = fz + 1.7;   // PZ: the porch's front edge
    const cab = new THREE.Group();
    g.add(cab);
    const p = parts();
    p.box(CW + 0.2, 0.22, CD + 0.2, [0, 0, cz], '#2e2418');                            // sill logs
    p.box(CW, 2.7, CD, [0, 0.2, cz], '#4a3a2a');
    for (let y = 0.5; y < 2.8; y += 0.38) p.box(CW + 0.12, 0.05, CD + 0.12, [0, y, cz], '#3a2c1e');   // log courses
    p.gable(CW + 0.8, CD + 0.9, 2.2, [0, 2.9, cz], '#34402c');
    p.cyl(0.14, 0.14, 1.6, [-1.8, 3.6, cz - 0.6], '#2a2a2a', [0, 0, 0], 6);           // stovepipe
    p.box(1.0, 2.0, 0.08, [-0.9, 0.2, fz + 0.02], '#2e2218');                         // door
    p.box(0.9, 0.8, 0.06, [-2.3, 1.2, fz + 0.03], '#101214');                         // dark window
    p.box(CW, 0.25, 1.7, [0, 0, fz + 0.85], '#5a4630');                              // porch
    for (const x of [-CW / 2 + 0.15, CW / 2 - 0.15]) p.box(0.16, 2.4, 0.16, [x, 0.25, PZ - 0.1], '#3e2e20');
    p.box(CW + 0.3, 0.1, 1.9, [0, 2.65, fz + 0.9], '#34402c', [-0.12, 0, 0]);           // porch roof
    p.box(0.55, 0.06, 0.5, [1.0, 0.7, fz + 0.9], '#5a4632');                          // rocking chair
    p.box(0.55, 0.7, 0.06, [1.0, 0.7, fz + 0.65], '#5a4632', [-0.2, 0, 0]);
    p.box(0.08, 0.1, 0.7, [0.75, 0.3, fz + 0.9], '#5a4632', [0.3, 0, 0]);
    p.box(0.08, 0.1, 0.7, [1.25, 0.3, fz + 0.9], '#5a4632', [0.3, 0, 0]);
    for (const sx of [-1, 1]) { p.beam([-0.9, 2.45, fz + 0.06], [-0.9 + sx * 0.6, 2.95, fz + 0.1], 0.04, '#d8ccb0'); p.beam([-0.9 + sx * 0.35, 2.66, fz + 0.08], [-0.9 + sx * 0.5, 3.0, fz + 0.1], 0.03, '#d8ccb0'); }   // antlers
    cab.add(partOr('hcCabin', () => p.mesh(solidDraped)));
    if (!piecesHere(['hcCabin'])) cab.add(lightPanel(0.9, 0.8, [1.9, 1.6, fz + 0.06], '#ffb060', { draped: true }));   // the one lit window
    ember(cab, ticks, [1.9, 1.6, fz + 0.3], '#ffb060', 2.2, 0.01, 4, true);

    // The yard: each piece its own rigid mesh, stood on the ground at its feet (the lowest of `pts`).
    const yard = [];
    const ring = (x, z, r) => [[x, z], [x - r, z - r], [x + r, z - r], [x - r, z + r], [x + r, z + r]];
    const item = (pts, build, kind, at) => { const o = partOr(kind, () => { const q = parts(); build(q); return q.mesh(solidDraped); }, at); g.add(o); yard.push([o, pts]); };
    for (let j = 0; j < 5; j++) {                                                        // woodpile, a stack at a time
      const z = cz - 1.4 + j * 0.62;
      item(ring(-CW / 2 - 0.86, z + 0.37, 0.4), (q) => {
        for (let r = 0, rows = 3 + (j % 2) - (j === 4 ? 2 : 0); r < rows; r++) for (let c = 0; c < 2; c++) {
          q.cyl(0.15, 0.15, 0.75, [-CW / 2 - 0.55 - c * 0.31 - (r % 2) * 0.05, 0.15 + r * 0.28, z], (r + c + j) % 3 ? '#6a5038' : '#7a5e42', [Math.PI / 2, 0, 0], 6);
        }
      }, 'hcWoodpile', [-CW / 2 - 0.9, 0, z]);
    }
    item(ring(CW / 2 + 0.4, fz - 0.4, 0.4), (q) => q.cyl(0.4, 0.4, 0.9, [CW / 2 + 0.4, 0, fz - 0.4], '#3a3a36', [0, 0, 0], 10), 'hcBarrel', [CW / 2 + 0.45, 0, fz - 0.4]);   // rain barrel
    const ox = w / 2 - 1.6, oz = -d / 2 + 1.6;                                        // outhouse
    item(ring(ox, oz, 0.65), (q) => {
      q.box(1.4, 0.2, 1.4, [ox, -0.1, oz], '#4a4036');
      q.box(1.3, 2.2, 1.3, [ox, 0, oz], '#5a4632');
      q.box(1.5, 0.1, 1.6, [ox, 2.25, oz], '#34402c', [-0.15, 0, 0]);
      q.ball(0.1, [ox, 1.75, oz + 0.66], '#0a0a0a', [1, 1, 0.3]);                     // its crescent moon
    }, 'hcOuthouse', [ox, 0, oz]);
    const bx = -2.8, bz = d / 2 - 1.6;                                                // chopping block and axe
    item(ring(bx, bz, 0.4), (q) => {
      q.cyl(0.4, 0.45, 0.6, [bx, 0, bz], '#4a3628', [0, 0, 0], 8);
      q.beam([bx, 0.62, bz], [bx + 0.4, 1.3, bz - 0.2], 0.03, '#6a4a2a');
      q.box(0.3, 0.18, 0.05, [bx + 0.4, 1.2, bz - 0.2], '#7a7e80', [0, 0, 0.6]);
    }, 'hcBlock', [bx, 0, bz]);
    const LZ = d / 2 - 1.2, posts = [1.4, 4.4];                                        // clothesline posts
    for (const x of posts) item([[x, LZ]], (q) => q.box(0.1, 2.0, 0.1, [x, -0.15, LZ], '#4a3626'), 'hcPost', [x, 0, LZ]);

    const drape = (grp) => {
      grp.updateMatrix();
      const v = new THREE.Vector3();
      const at = (xm, zm) => { v.set(m(xm), 0, m(zm)).applyMatrix4(grp.matrix); return terrainHeight(v.x, v.z); };
      const toM = (h) => h * CELL;                                                     // world height -> metres
      const lift = (o, fn) => {
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + fn(pos.getX(i) * CELL, pos.getZ(i) * CELL));
        pos.needsUpdate = true;
        o.geometry.computeBoundingSphere();
      };
      // The cabin: level, its sill on the highest ground under it and the porch.
      let floor = -Infinity;
      for (let x = -CW / 2; x <= CW / 2 + 0.01; x += CW / 6) for (let z = cz - CD / 2; z <= PZ + 0.01; z += (PZ - cz + CD / 2) / 6) floor = Math.max(floor, at(x, z));
      cab.position.y = floor;
      const under = (x, z) => toM(at(x, z) - floor);                                    // ground below the sill, metres (<= 0)
      const legs = parts();
      const pier = (x, z) => {
        const gy = under(x, z);
        legs.box(0.5, 0.3, 0.5, [x, gy - 0.12, z], '#5a5854');                         // stone footing
        if (gy < -0.1) legs.box(0.22, -gy, 0.22, [x, gy + 0.1, z], '#3a2c1e');           // timber post up to the sill
        return gy;
      };
      const xs = [-CW / 2 + 0.2, -CW / 6, CW / 6, CW / 2 - 0.2];
      for (const z of [cz - CD / 2 + 0.2, cz, fz - 0.2, PZ - 0.2]) {
        const ys = xs.map((x) => pier(x, z));
        for (let i = 0; i + 1 < xs.length; i++) {                                        // cross-bracing where it stands tall
          if (Math.min(-ys[i], -ys[i + 1]) < 1.0) continue;
          const [a, b2] = (i % 2) ? [i + 1, i] : [i, i + 1];
          legs.beam([xs[a], -0.05, z], [xs[b2], ys[b2] + 0.25, z], 0.06, '#33271a');
        }
      }
      for (const x of [-CW / 2 + 0.2, CW / 2 - 0.2]) {                                   // and along the sides
        const zs = [cz - CD / 2 + 0.2, cz, fz - 0.2, PZ - 0.2], ys = zs.map((z) => under(x, z));
        for (let i = 0; i + 1 < zs.length; i++) if (Math.min(-ys[i], -ys[i + 1]) >= 1.0) legs.beam([x, -0.05, zs[i]], [x, ys[i + 1] + 0.25, zs[i + 1]], 0.06, '#33271a');
      }
      // Steps down from the porch, by the door, when it stands above the ground in front.
      const SX = -0.9, drop = 0.25 - under(SX, PZ + 0.4);
      const n = drop > 0.3 ? Math.round(drop / 0.2) : drop > 0.12 ? 1 : 0, riser = drop / Math.max(n, 1);
      for (let i = 1; i <= n; i++) {
        const z = PZ + (i - 0.5) * 0.3, top = 0.25 - i * riser, gy = Math.min(under(SX - 0.6, z), under(SX + 0.6, z), top - 0.05);
        legs.box(1.2, top - gy + 0.1, 0.3, [SX, gy - 0.1, z], i % 2 ? '#4e3c2a' : '#46362a');
      }
      if (n > 2) for (const sx of [SX - 0.62, SX + 0.62]) legs.beam([sx, 1.15, PZ], [sx, 1.15 - drop, PZ + n * 0.3], 0.03, '#3e2e20');   // handrails
      cab.add(legs.mesh(solidDraped));
      // The yard pieces, each on the ground at its feet (sunk a little, never floating).
      for (const [o, pts] of yard) { const base = Math.min(...pts.map(([x, z]) => at(x, z))) - m(0.03); lift(o, () => base); }
      // The clothesline between the two posts' tops, and the washing on it.
      const [h1, h2] = posts.map((x) => toM(at(x, LZ)) - 0.18), line = parts();
      const yAt = (x) => h1 + 1.95 + (h2 - h1 - 0.05) * (x - posts[0]) / (posts[1] - posts[0]);
      line.beam([posts[0], yAt(posts[0]), LZ], [posts[1], yAt(posts[1]), LZ], 0.01, '#c8c0a8');
      if (piecesHere(['hcWash'])) g.add(partOr('hcWash', null, [2.3, yAt(2.6), LZ]));
      else {
        line.box(0.6, 0.8, 0.02, [2.3, yAt(2.3) - 0.82, LZ], '#8a8a80', [0, 0, 0.05]);
        line.box(0.5, 0.95, 0.02, [3.4, yAt(3.4) - 0.97, LZ], '#6a3a3a', [0, 0, -0.08]);
      }
      g.add(line.mesh(solidDraped));
      // Stepping stones from the foot of the steps, lying on the slope.
      const flat = parts();
      for (let k = 0; k < 4; k++) flat.cyl(0.32, 0.32, 0.05, [SX + (k % 2) * 0.3, 0, PZ + n * 0.3 + 0.5 + k * 0.85], '#6a6860', [0, 0, 0], 8);
      const stones = flat.mesh(solidDraped);
      g.add(stones);
      lift(stones, at);
    };
    return { g, ticks, drape };
  };

  B.rectory = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#2e2f2a');
    const bw = w * 0.62, bd = d * 0.55;
    p.box(bw, 5, bd, [0, 0.3, -d * 0.08], '#8a8476');
    p.gable(bw + 0.6, bd + 0.6, 3.2, [0, 5.3, -d * 0.08], '#2a2624');
    for (const x of [-bw * 0.3, bw * 0.3]) for (const y of [1.2, 3.4]) {
      p.box(1.2, 1.3, 0.06, [x, y, -d * 0.08 + bd / 2 + 0.03], '#151515');
      p.box(1.4, 0.16, 0.1, [x, y + 0.4, -d * 0.08 + bd / 2 + 0.08], '#8a7a5a', [0, 0, 0.3]);
      p.box(1.4, 0.16, 0.1, [x, y + 0.8, -d * 0.08 + bd / 2 + 0.08], '#8a7a5a', [0, 0, -0.25]);
    }
    p.box(1.8, 6, 1.8, [bw * 0.38, 0, -d * 0.08 - bd * 0.1], '#7a7468', [0, 0, -0.08]);   // crooked steeple
    p.cone(1.5, 4, [bw * 0.38 + 0.5, 6.1, -d * 0.08 - bd * 0.1], '#2a2624', [0, 0, -0.12], 4);
    g.add(p.mesh());
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(m(0.03), m(0.03), m(3.5), 5).translate(0, -m(1.75), 0), solid);
    rope.position.set(m(bw * 0.38 - 0.4), m(5.6), m(-d * 0.08 - bd * 0.1 + 0.95));
    g.add(rope);
    ticks.push((t) => { rope.rotation.z = 0.08 * Math.sin(t * 0.9); });
    return { g, ticks };
  };

  B.burnedHouse = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#1e1b18');
    const bw = w * 0.55, bd = d * 0.5, bx = -w * 0.12;
    p.box(bw, 0.6, bd, [bx, 0, -d * 0.1], '#3a3530');                     // foundation
    for (const [x, z, h] of [[-1, -1, 3.2], [1, -1, 1.8], [-1, 1, 2.4], [1, 1, 0.9], [0, -1, 2.6]]) p.box(0.25, h, 0.25, [bx + x * bw * 0.45, 0.6, -d * 0.1 + z * bd * 0.45], '#111010');
    p.beam([bx - bw * 0.45, 3.6, -d * 0.1 - bd * 0.45], [bx + bw * 0.1, 1.2, -d * 0.1], 0.12, '#141210');
    p.box(1.4, 8, 1.2, [bx + bw * 0.35, 0, -d * 0.1 - bd * 0.3], '#6a3a2a'); // chimney
    // Swing set beside it.
    const sx = w * 0.32, sz = d * 0.15;
    p.beam([sx - 1.6, 0, sz - 0.8], [sx - 1.6, 2.6, sz], 0.06, '#6a6a68'); p.beam([sx - 1.6, 0, sz + 0.8], [sx - 1.6, 2.6, sz], 0.06, '#6a6a68');
    p.beam([sx + 1.6, 0, sz - 0.8], [sx + 1.6, 2.6, sz], 0.06, '#6a6a68'); p.beam([sx + 1.6, 0, sz + 0.8], [sx + 1.6, 2.6, sz], 0.06, '#6a6a68');
    p.box(3.4, 0.08, 0.08, [sx, 2.6, sz], '#6a6a68');
    g.add(p.mesh());
    const swing = new THREE.Group();
    const sp = parts(); sp.beam([-0.3, 0, 0], [-0.3, -1.9, 0], 0.015, '#3a3a38'); sp.beam([0.3, 0, 0], [0.3, -1.9, 0], 0.015, '#3a3a38'); sp.box(0.7, 0.06, 0.3, [0, -1.95, 0], '#2a2a28');
    swing.add(sp.mesh()); swing.position.set(m(sx - 0.6), m(2.6), m(sz)); g.add(swing);
    ticks.push((t) => { swing.rotation.x = 0.25 * Math.sin(t * 1.4); });
    return { g, ticks };
  };

  // Overturned school bus (designer, 2026-12-10): lying on its side across a road. Its middle cell is the road
  // (drawn as street, joined to the streets beside it: core/state.js wreckRoads), its nose and tail hang off onto
  // the verge, over flattened scrub and dirt it churned up. Nothing under it is levelled: the bus and the ground
  // dressing are fitted to the terrain on the CPU when placed (`drape`), so it lies on the slope like a wreck.
  // Built along x (the footprint's long side), roof toward +z, undercarriage toward -z, its left side up.
  B.schoolBus = (w) => {
    const bus = parts(), ground = parts(), g = new THREE.Group(), ticks = [];
    const rnd = rng(911);
    const L = 12.4, Y = 2.45, H = 2.9;          // length, width (now its height off the ground), height (along z)
    const SEG = 24;                             // body segments along its length, so it can follow the ground
    const segBox = (len, h, dep, [x, y, z], hex, n = SEG) => bus.add(new THREE.BoxGeometry(m(len), m(h), m(dep), n, 1, 1)
      .translate(m(x), m(y + h / 2), m(z)), hex);
    const yellow = '#d9a01c', black = '#161616', glass = '#3a4448';
    segBox(L, Y, H, [0, 0, 0], yellow);                                              // the body
    segBox(L + 0.1, 0.14, H + 0.1, [0, 0.55, 0], black);                            // black rub rails, wrapping it
    segBox(L + 0.1, 0.14, H + 0.1, [0, 1.85, 0], black);
    segBox(L - 0.6, 0.06, 0.32, [-0.2, Y, -0.2], black);                            // the side (facing up): a rail,
    for (let k = 0; k < 10; k++) {                                                 // a row of windows (two smashed)
      const x = -L / 2 + 1.4 + k * 1.05;
      bus.box(0.86, 0.05, 0.86, [x, Y, 0.72], k === 3 || k === 7 ? '#0c0e10' : glass);
    }
    bus.box(0.7, 0.05, 1.6, [L / 2 - 0.6, Y, 0.35], glass);                          // the door at the front
    // The nose: a conventional school bus hood, grille, bumpers; an emergency door at the back.
    segBox(2.0, 2.15, 1.75, [L / 2 + 1.0, 0.15, -0.55], yellow, 4);
    bus.box(0.08, 1.6, 1.3, [L / 2 + 2.02, 0.4, -0.6], '#2a2a28');                    // grille
    for (const y of [0.3, 1.75]) bus.box(0.1, 0.35, 0.25, [L / 2 + 2.04, y, -0.95], '#e8e0c0');   // headlamps
    bus.box(0.25, 2.5, 0.35, [L / 2 + 2.1, 0, -1.25], black);                       // front bumper
    bus.box(0.25, Y + 0.1, 0.35, [-L / 2 - 0.12, 0, -1.25], black);                 // rear bumper
    bus.box(0.06, 1.5, 2.1, [-L / 2 - 0.03, 0.45, 0.1], '#c08a14');                 // emergency door
    bus.box(0.07, 0.5, 0.7, [-L / 2 - 0.04, 0.95, 0.6], glass);
    // The undercarriage (toward -z): axles, and a wheel at each end of them. On its side the axles stand upright,
    // so the wheels lie flat, one pair against the ground, the other up in the air with its hub showing.
    const WZ = -H / 2 - 0.15;                     // wheel centres, just below the floor
    for (const x of [L / 2 - 1.3, -L / 2 + 3.3]) {
      bus.cyl(0.08, 0.08, Y - 0.2, [x, 0.1, WZ], '#2a2a2a', [0, 0, 0], 6);
      for (const y of [0.04, Y - 0.38]) bus.cyl(0.52, 0.52, 0.34, [x, y, WZ], '#121212', [0, 0, 0], 14);
      bus.cyl(0.26, 0.26, 0.05, [x, Y - 0.04, WZ], '#8a8a84', [0, 0, 0], 10);    // the upper wheel's hub
    }
    bus.box(L - 3, 0.4, 0.2, [-0.6, 1.0, -H / 2 - 0.1], '#262626');                 // the frame rail
    g.add(partOr('busWreck', () => bus.mesh(solidDraped)));

    // The ground: churned dirt and flattened scrub under the nose and tail (the verge cells), gouges where it
    // slid, scrub still standing round the edges, glass across the road.
    const flat = (len, dep, [x, z], hex, lift = 0.03, rot = 0) => ground.add(new THREE.PlaneGeometry(m(len), m(dep), 6, 6)
      .rotateX(-Math.PI / 2).rotateY(rot).translate(m(x), m(lift), m(z)), hex);
    const crushed = (x, z, r, hex) => ground.add(new THREE.IcosahedronGeometry(m(r), 1).scale(1.3, 0.28, 1).rotateY(rnd() * 6).translate(m(x), m(r * 0.12), m(z)), hex);
    const shrub = (x, z, r, lean = 0) => ground.add(new THREE.IcosahedronGeometry(m(r), 1).scale(1, 0.8, 1).rotateZ(lean).translate(m(x), m(r * 0.6), m(z)), rnd() < 0.5 ? '#284034' : '#2e4a36');
    const half = w / 2;                          // the footprint reaches +-half along x; the road is the middle third
    for (const sgn of [1, -1]) {
      const end = sgn * (L / 2 + (sgn > 0 ? 2.1 : 0.2));   // the nose (+x) and the tail (-x)
      flat(5.6, 5.4, [sgn * (L / 2 + 0.1), 0.1], '#4a3a27', 0.03, rnd() * 0.2);       // churned earth (the verge only)
      flat(2.4, 3.4, [end + sgn * 1.0, -0.2], '#3e301f', 0.05, 0.15 * sgn);           // ploughed up past the end
      for (let k = 0; k < 2; k++) ground.ball(0.8 + rnd() * 0.3, [end + sgn * (0.7 + k * 0.6), 0.05, -1.3 + k * 2.2], '#4f3d28', [1.3, 0.38, 1]);   // dirt heaped by the end
      for (let k = 0; k < 7; k++) crushed(sgn * (L / 2 - 2.6 + rnd() * 4), -2.2 + rnd() * 4.4, 0.6 + rnd() * 0.4, rnd() < 0.5 ? '#2c3a28' : '#3b3a24');  // scrub flattened under it
      for (let k = 0; k < 4; k++) {                                                    // snapped branches
        const x = sgn * (L / 2 - 1.5 + rnd() * 3), z = -2.6 + rnd() * 5.2, a = rnd() * 6;
        ground.beam([x, 0.08, z], [x + Math.cos(a) * 1.1, 0.12, z + Math.sin(a) * 1.1], 0.035, '#4a3826');
      }
      for (let k = 0; k < 5; k++) {                                                    // scrub still standing round it
        const x = sgn * (L / 2 + 2.6 + rnd() * (half - L / 2 - 3.2));
        shrub(x, -2.6 + rnd() * 5.2, 0.55 + rnd() * 0.35, sgn * (0.15 + rnd() * 0.25));
      }
      for (const z of [-2.9, 2.9]) shrub(sgn * (L / 2 - 1 + rnd() * 2), z + (rnd() - 0.5) * 0.4, 0.5 + rnd() * 0.3, (z > 0 ? 1 : -1) * 0.3);   // pushed aside
    }
    // Where it slid along the road before it went over: two gouges in the asphalt, and glass.
    // Pale scrapes (dark gouges didn't show on dark asphalt at night), on the undercarriage side (-z) only: it
    // was coming from there, so it slid on across the road the way it was going, away from them (designer).
    for (const [x, len, wd] of [[-1.3, 3.0, 0.16], [-1.0, 2.4, 0.08], [1.1, 3.2, 0.18], [1.45, 2.2, 0.08]]) {
      flat(wd, len, [x, -(1.45 + len / 2 - 0.2)], '#7a7c78', 0.045, -0.05);
      flat(wd * 2.2, len * 0.9, [x + 0.02, -(1.45 + len / 2 - 0.25)], '#232527', 0.04, -0.05);   // the dark rut round it
    }
    for (let k = 0; k < 26; k++) ground.box(0.12, 0.02, 0.09, [-3 + rnd() * 6, 0.02, -2.6 + rnd() * 5.6], rnd() < 0.5 ? '#9ab0b8' : '#c8d4d8', [0, rnd() * 6, 0]);
    g.add(partOr('busGround', () => ground.mesh(solidDraped)));

    // Its hazard light, still blinking, at the top front corner.
    const hz = new THREE.Mesh(new THREE.SphereGeometry(m(0.18), 8, 6), glowDraped);
    const hzLocal = [L / 2 - 0.1, Y + 0.05, 1.3];
    const hh = halo('#ff9a20', 2.5, 0.7);
    g.add(hz, hh);
    ticks.push((t) => { const on = Math.sin(t * 5.5) > 0; hz.visible = hh.visible = on; });

    // Fitting it to the ground, once the group stands on the board (placeFixed): the bus is one rigid wreck,
    // pitched and rolled to the best-fitting plane of the ground under it, then raised just enough that it
    // sinks no more than a hand's depth into the scrub (so where the road dips it bridges across, and where the
    // verge drops away its end hangs). The dirt, scrub and glass follow the ground exactly: nothing is levelled.
    const drape = (grp) => {
      grp.updateMatrix();
      const v = new THREE.Vector3();
      const at = (xm, zm) => { v.set(m(xm), 0, m(zm)).applyMatrix4(grp.matrix); return terrainHeight(v.x, v.z); };
      const pts = [];
      for (let x = -L / 2; x <= L / 2 + 0.01; x += 0.5) for (const z of [-1.4, 0, 1.4]) pts.push([x, z, at(x, z)]);
      const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, mh = pts.reduce((a, p) => a + p[2], 0) / n;
      let sxx = 0, sxh = 0, szz = 0, szh = 0;
      for (const [x, z, h] of pts) { sxx += (x - mx) ** 2; sxh += (x - mx) * (h - mh); szz += z * z; szh += z * h; }
      const pitch = sxh / sxx, roll = szh / szz;   // world height per metre
      const plane = (xm, zm) => mh + pitch * (xm - mx) + roll * zm;
      const sink = m(0.15);
      const rise = Math.max(...pts.map(([x, z, h]) => h - plane(x, z))) - sink;
      const busAt = (xm, zm) => plane(xm, zm) + rise;
      const lift = (o, fn) => {
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + fn(pos.getX(i) * CELL, pos.getZ(i) * CELL));
        pos.needsUpdate = true;
        o.geometry.computeBoundingSphere();
      };
      const [busMesh, groundMesh] = g.children;
      lift(busMesh, busAt);
      lift(groundMesh, (xm, zm) => at(xm, zm));
      const [hx, hy, hzz] = hzLocal;
      hz.position.set(m(hx), m(hy) + busAt(hx, hzz), m(hzz));
      hh.position.copy(hz.position);
    };
    return { g, ticks, drape };
  };

  // Wrecked car in a ditch (designer, 2026-12-10: works like the school bus). Its cell is road, running across
  // its facing (core/state.js wreckRoads; still blocked). The car skidded along the road, swerved over the curb
  // on its front side and ploughed nose down into the scrub and dirt of the next cell: door open, headlights
  // still on. Nothing is levelled: the car (rigid) and the ground dressing are fitted to the terrain (`drape`).
  // Local frame: front (its facing) toward +z, the road along x.
  B.wreckedCar = (w) => {
    const car = parts(), ground = parts(), g = new THREE.Group(), ticks = [];
    const rnd = rng(523);
    const half = w / 2 / 0.92;                    // the cell edge (the footprint is 92% of the cell)
    const red = '#6a2a24', dark = '#1c2328';
    // The car, built along +x (nose at +x), then turned and set down where it came to rest.
    car.box(4.4, 0.8, 1.8, [0, 0.3, 0], red);
    car.box(2.4, 0.65, 1.7, [-0.3, 1.1, 0], red);
    car.box(2.3, 0.5, 1.82, [-0.3, 1.15, 0], dark);                            // windows (side)
    car.box(0.06, 0.5, 1.5, [0.92, 1.12, 0], '#0c0e10', [0, 0, 0.5]);          // the windscreen, smashed
    car.box(1.3, 0.12, 1.86, [1.6, 1.02, 0], red, [0, 0, -0.32]);              // the bonnet, buckled up
    car.box(0.25, 0.5, 1.9, [2.2, 0.15, 0], '#2a2a28', [0, 0, 0.35]);          // crumpled bumper
    for (const [x, z] of [[1.4, 0.92], [1.4, -0.92], [-1.4, 0.92], [-1.4, -0.92]]) car.cyl(0.36, 0.36, 0.26, [x, 0.36, z - 0.13], '#141414', [Math.PI / 2, 0, 0], 10);
    car.box(1.1, 0.9, 0.06, [0, 0, 0], red);                                   // placeholder for the door (moved below)
    const A = 0.62, CX = 0.1, CZ = half - 0.6;    // its heading (toward the front) and where its middle lies
    const dir = [Math.cos(A), Math.sin(A)];
    const mesh = partOr('carWreck', () => car.mesh(solidDraped)), premade = piecesHere(['carWreck']);
    // The door hangs open on the road side: rebuild that last box as a door swung out.
    const pos = mesh.geometry.attributes.position;
    const doorStart = pos.count - 24;              // a BoxGeometry has 24 vertices
    const door = new THREE.Matrix4().makeTranslation(m(-0.55), 0, 0)        // hinge at its front edge
      .premultiply(new THREE.Matrix4().makeRotationY(-1.0))                   // swung out and back
      .premultiply(new THREE.Matrix4().makeTranslation(m(0.75), m(0.3), m(-0.93)));
    const v = new THREE.Vector3();
    if (!premade) for (let i = doorStart; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(door); pos.setXYZ(i, v.x, v.y, v.z); }
    mesh.geometry.rotateY(-A).translate(m(CX), 0, m(CZ));
    mesh.name = 'wreckedCarBody';                  // (a cutscene puts its detailed car here: render/heroProps.js)
    mesh.userData.carFrame = { yaw: -A, x: m(CX), z: m(CZ) };
    g.add(mesh);

    // The ground: tyre marks on the road where it skidded, the curb it jumped, the verge it ploughed up.
    const flat = (len, dep, [x, z], hex, lift = 0.03, rot = 0) => ground.add(new THREE.PlaneGeometry(m(len), m(dep), 6, 6)
      .rotateX(-Math.PI / 2).rotateY(rot).translate(m(x), m(lift), m(z)), hex);
    const crushed = (x, z, r, hex) => ground.add(new THREE.IcosahedronGeometry(m(r), 1).scale(1.3, 0.28, 1).rotateY(rnd() * 6).translate(m(x), m(r * 0.12), m(z)), hex);
    const shrub = (x, z, r, lean = 0) => ground.add(new THREE.IcosahedronGeometry(m(r), 1).scale(1, 0.8, 1).rotateZ(lean).translate(m(x), m(r * 0.6), m(z)), rnd() < 0.5 ? '#284034' : '#2e4a36');
    // Skid marks: two curving pairs from the back of the cell to the rear wheels.
    for (const side of [-0.8, 0.8]) {
      let x = -half, z = 0.2 + side * 0.9;
      for (let k = 0; k < 6; k++) {
        const t = (k + 1) / 6;
        const nx = -half + (CX - 1.4 * dir[0] + half) * t, nz = 0.2 + (CZ - 1.4 * dir[1] - 0.2) * t * t + side * 0.9;
        const len = Math.hypot(nx - x, nz - z);
        flat(len + 0.1, 0.24, [(x + nx) / 2, (z + nz) / 2], '#141516', 0.025, -Math.atan2(nz - z, nx - x));
        x = nx; z = nz;
      }
    }
    // The verge it went into (the next cell): ploughed dirt, flattened scrub, snapped branches, heaped earth.
    const nose = [CX + 2.2 * dir[0], CZ + 2.2 * dir[1]];
    flat(4.2, 3.4, [nose[0] - 0.6, half + 1.4], '#4a3a27', 0.03, -0.25);
    flat(2.6, 1.6, [nose[0] - 0.2, half + 0.2], '#3e301f', 0.05, -0.4);              // torn up over the curb
    for (let k = 0; k < 3; k++) ground.ball(0.7 + rnd() * 0.3, [nose[0] + 0.5 + rnd() * 0.6, 0.02, nose[1] + 0.2 + k * 0.5 - 0.5], '#4f3d28', [1.3, 0.4, 1]);
    for (let k = 0; k < 6; k++) crushed(nose[0] - 2.4 + rnd() * 3, half + 0.4 + rnd() * 2.4, 0.5 + rnd() * 0.35, rnd() < 0.5 ? '#2c3a28' : '#3b3a24');
    for (let k = 0; k < 4; k++) {
      const x = nose[0] - 2 + rnd() * 3, z = half + 0.4 + rnd() * 2.2, a = rnd() * 6;
      ground.beam([x, 0.08, z], [x + Math.cos(a) * 0.9, 0.12, z + Math.sin(a) * 0.9], 0.03, '#4a3826');
    }
    for (let k = 0; k < 4; k++) shrub(nose[0] + 1.4 + rnd() * 1.2, half + 0.6 + rnd() * 2.4, 0.5 + rnd() * 0.3, 0.2 + rnd() * 0.2);   // still standing, beyond
    for (let k = 0; k < 3; k++) shrub(nose[0] - 3.2 - rnd() * 1.2, half + 0.8 + rnd() * 2, 0.45 + rnd() * 0.3, -0.25);             // pushed aside
    // A road marker post it flattened at the curb, and glass on the road.
    ground.box(0.12, 0.12, 1.2, [nose[0] - 1.6, 0.06, half - 0.2], '#d8d4c8', [0, 0.5, 0]);
    ground.box(0.13, 0.05, 0.16, [nose[0] - 1.6 + 0.35, 0.13, half - 0.55], '#ff6a3a', [0, 0.5, 0]);
    for (let k = 0; k < 18; k++) ground.box(0.1, 0.02, 0.08, [CX - 1 + rnd() * 3.4, 0.02, CZ - 1.6 + rnd() * 3.4], rnd() < 0.5 ? '#9ab0b8' : '#c8d4d8', [0, rnd() * 6, 0]);
    g.add(partOr('carGround', () => ground.mesh(solidDraped)));

    // Headlights still on: a faint cone from each lamp, into the scrub.
    const beamMat = new THREE.MeshBasicMaterial({ color: '#ffe0a0', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    terrainify(beamMat, { none: true });
    flickerize(beamMat);
    const lampMat = new THREE.MeshBasicMaterial({ color: '#fff0c0', fog: false });
    terrainify(lampMat, { none: true });
    flickerize(lampMat);
    const lights = [];
    for (const s of [-0.6, 0.6]) {
      const lx = CX + 2.25 * dir[0] - s * dir[1], lz = CZ + 2.25 * dir[1] + s * dir[0];
      const b = new THREE.Mesh(new THREE.ConeGeometry(m(0.9), m(4.5), 10, 1, true).rotateZ(Math.PI / 2).translate(m(2.25), 0, 0), beamMat);
      b.raycast = () => {};
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(m(0.12), 6, 4), lampMat);
      g.add(b, lamp);
      lights.push([lx, lz, b, lamp]);
    }

    // Fitting it to the ground (placeFixed): the car is rigid, pitched and rolled to the best-fitting plane of
    // the ground under it, its nose dug a little deeper into the dirt; the dressing follows the ground exactly.
    const drape = (grp) => {
      grp.updateMatrix();
      const w3 = new THREE.Vector3();
      const at = (xm, zm) => { w3.set(m(xm), 0, m(zm)).applyMatrix4(grp.matrix); return terrainHeight(w3.x, w3.z); };
      const pts = [];
      for (let u = -2.2; u <= 2.21; u += 0.55) for (const s of [-0.9, 0, 0.9]) {
        const x = CX + u * dir[0] - s * dir[1], z = CZ + u * dir[1] + s * dir[0];
        pts.push([u, s, at(x, z)]);
      }
      const n = pts.length, mh = pts.reduce((a, p) => a + p[2], 0) / n;
      let suu = 0, suh = 0, sss = 0, ssh = 0;
      for (const [u, s, h] of pts) { suu += u * u; suh += u * (h - mh); sss += s * s; ssh += s * (h - mh); }
      const pitch = suh / suu, roll = ssh / sss;
      const dip = m(0.09);                            // nose down into the ditch (per metre forward)
      const plane = (u, s) => mh + pitch * u + roll * s - dip * u;
      const rise = Math.max(...pts.filter((p) => p[0] <= 0).map(([u, s, h]) => h - plane(u, s))) - m(0.12);
      const carAt = (x, z) => { const dx = x - CX, dz = z - CZ; return plane(dx * dir[0] + dz * dir[1], -dx * dir[1] + dz * dir[0]) + rise; };
      const lift = (o, fn) => {
        const p2 = o.geometry.attributes.position;
        for (let i = 0; i < p2.count; i++) p2.setY(i, p2.getY(i) + fn(p2.getX(i) / m(1), p2.getZ(i) / m(1)));
        p2.needsUpdate = true;
        o.geometry.computeBoundingSphere();
      };
      const [carMesh, groundMesh] = g.children;
      lift(carMesh, carAt);
      lift(groundMesh, at);
      for (const [lx, lz, b, lamp] of lights) {
        const y = m(0.6) + carAt(lx, lz);
        lamp.position.set(m(lx), y, m(lz));
        b.position.copy(lamp.position);
        b.rotation.set(0, -A, -0.06 + Math.atan((pitch - dip) / m(1)));
      }
    };
    return { g, ticks, drape };
  };

  B.playground = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#4a3f30');
    p.box(3, 0.3, 3, [w * 0.25, 0, -d * 0.25], '#c8b080');                 // sandbox
    p.beam([-w * 0.3, 0, d * 0.25], [-w * 0.3 + 3, 2.2, d * 0.25], 0.25, '#a0a4a8');  // slide
    p.box(0.8, 2.4, 0.8, [-w * 0.3 + 3.3, 0, d * 0.25], '#c04030');
    const sx = w * 0.25, sz = d * 0.25;
    for (const ex of [-1.6, 1.6]) { p.beam([sx + ex, 0, sz - 0.8], [sx + ex, 2.6, sz], 0.06, '#6a7a8a'); p.beam([sx + ex, 0, sz + 0.8], [sx + ex, 2.6, sz], 0.06, '#6a7a8a'); }
    p.box(3.4, 0.08, 0.08, [sx, 2.6, sz], '#6a7a8a');
    g.add(p.mesh());
    const mg = new THREE.Group();
    const mp = parts(); mp.cyl(1.6, 1.6, 0.15, [0, 0.4, 0], '#3a6aa0', [0, 0, 0], 16);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; mp.beam([Math.cos(a) * 1.4, 0.55, Math.sin(a) * 1.4], [Math.cos(a) * 0.2, 1.4, Math.sin(a) * 0.2], 0.04, '#d0c040'); }
    mg.add(mp.mesh()); mg.position.set(m(-w * 0.2), 0, m(-d * 0.2)); g.add(mg);
    const swing = new THREE.Group();
    const sp = parts(); sp.beam([-0.3, 0, 0], [-0.3, -1.9, 0], 0.015, '#3a3a38'); sp.beam([0.3, 0, 0], [0.3, -1.9, 0], 0.015, '#3a3a38'); sp.box(0.7, 0.06, 0.3, [0, -1.95, 0], '#2a2a28');
    swing.add(sp.mesh()); swing.position.set(m(sx + 0.7), m(2.6), m(sz)); g.add(swing);
    ticks.push((t) => { mg.rotation.y = t * 0.35; swing.rotation.x = 0.3 * Math.sin(t * 1.25); });
    return { g, ticks };
  };

  B.radioTower = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.box(3, 0.5, 3, [0, 0, 0], '#6a6a66');
    const H = 40, r0 = 1.2, r1 = 0.3;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; p.beam([Math.cos(a) * r0, 0.5, Math.sin(a) * r0], [Math.cos(a) * r1, H, Math.sin(a) * r1], 0.07, k % 2 ? '#c04030' : '#d8d8d0'); }
    for (let y = 2; y < H; y += 2.5) {
      const r = r0 - (r0 - r1) * (y / H);
      for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2, b = ((k + 1) / 3) * Math.PI * 2; p.beam([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y + 2.5, Math.sin(b) * r], 0.025, '#9a9a94'); }
    }
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2 + 0.5; p.beam([Math.cos(a) * 3.2, 0, Math.sin(a) * 3.2], [0, H * 0.6, 0], 0.02, '#5a5a58'); }  // guy wires
    g.add(p.mesh());
    const light = new THREE.Mesh(new THREE.SphereGeometry(m(0.35), 8, 6), glow('#ff2020', false));
    light.position.y = m(H + 0.3);
    const lh = halo('#ff2020', 6, 0.8); lh.position.copy(light.position);
    g.add(light, lh);
    ticks.push((t) => { const beat = Math.floor(t / 1.5); const skip = (beat * 7) % 11 === 0; const on = !skip && (t % 1.5) < 0.5; light.visible = lh.visible = on; });
    return { g, ticks };
  };

  // A headless angel: robed, wings up, on a cracked plinth, rotting under moss and ivy. Its head lies face-down in
  // the grass in front; the left wing has snapped off near the root (the piece lies by the plinth), the raised arm
  // ends at the elbow. One candle someone left gutters at its feet.
  B.headlessAngel = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [], r = rng(13);
    const STONE = '#8a8c82', DARK = '#64675e', PALE = '#b2b0a4', ROT = '#3a3a30';
    const MOSS = ['#3e5a2a', '#4f6b30', '#2f4a24', '#5a7434'];
    const moss = (s, [x, y, z], flat = 0.45) => p.ball(s, [x, y, z], MOSS[Math.floor(r() * MOSS.length)], [1.2, flat, 1.1]);
    const drip = (x, y, z, len) => p.cone(0.035, len, [x, y, z], MOSS[2], [Math.PI, 0, 0], 5);   // hanging moss
    // Moss mat and weeds round the base.
    for (let k = 0; k < 14; k++) { const a = r() * Math.PI * 2, rr = 1.3 + r() * 1.3; moss(0.35 + r() * 0.3, [Math.cos(a) * rr, 0, Math.sin(a) * rr], 0.25); }
    for (let k = 0; k < 10; k++) { const a = r() * Math.PI * 2, rr = 1.4 + r() * 1.6; p.cone(0.06, 0.5 + r() * 0.5, [Math.cos(a) * rr, 0, Math.sin(a) * rr], '#4a4a32', [(r() - 0.5) * 0.5, 0, (r() - 0.5) * 0.5], 4); }
    // Plinth: a step, the die, a cap; the cap's front-right corner has broken away.
    p.box(2.4, 0.35, 2.4, [0, 0, 0], DARK);
    p.box(1.8, 1.3, 1.8, [0, 0.35, 0], STONE);
    p.box(1.5, 0.2, 2.0, [-0.25, 1.65, 0], '#7a7c72');
    p.box(0.5, 0.2, 1.4, [0.75, 1.65, -0.3], '#7a7c72');
    p.box(0.42, 0.12, 0.5, [0.75, 1.65, 0.75], PALE);                         // the raw break
    p.box(0.5, 0.35, 0.6, [1.55, 0, 1.25], '#7a7c72', [0.3, 0.6, 0.25]);    // the corner, fallen
    // Rot streaks down the die, cracks, and an inscription plate gone green.
    for (const [x, h] of [[-0.6, 0.9], [-0.15, 1.2], [0.45, 0.7], [0.7, 1.05]]) p.box(0.09, h, 0.04, [x, 1.65 - h, 0.93], ROT);
    for (const [z, h] of [[-0.5, 1.1], [0.3, 0.8]]) { p.box(0.04, h, 0.09, [0.93, 1.65 - h, z], ROT); p.box(0.04, h * 0.8, 0.09, [-0.93, 1.65 - h * 0.8, -z], ROT); }
    p.beam([0.2, 1.6, 0.92], [0.05, 1.0, 0.92], 0.025, '#2a2a24');
    p.beam([0.05, 1.0, 0.92], [0.3, 0.45, 0.92], 0.025, '#2a2a24');
    p.box(0.9, 0.45, 0.05, [0, 0.75, 0.92], '#5a6450');
    // Ivy up the die: a vine with leaf clumps.
    const vine = [[-0.92, 0.3, 0.6], [-0.95, 0.8, 0.3], [-0.92, 1.3, 0.55], [-0.6, 1.75, 0.8], [-0.2, 2.2, 0.35]];
    for (let k = 1; k < vine.length; k++) p.beam(vine[k - 1], vine[k], 0.03, '#3a3a22');
    for (const [x, y, z] of vine) for (let j = 0; j < 3; j++) p.ball(0.11, [x + (r() - 0.5) * 0.25, y + (r() - 0.5) * 0.25, z + (r() - 0.5) * 0.25], '#2e4a22', [1, 0.5, 1]);
    // Moss heaped on the step and the cap.
    for (const [x, z, s] of [[-1.0, 1.0, 0.3], [1.0, -1.0, 0.35], [-1.05, -0.6, 0.28], [0.9, 0.9, 0.22], [-0.7, 0.85, 0.3], [0.6, -0.8, 0.3], [-0.85, -0.85, 0.35], [0.85, 0.2, 0.25]]) moss(s, [x, x > 0.6 && z > 0.6 ? 0.3 : (Math.abs(x) > 0.95 || Math.abs(z) > 0.95 ? 0.3 : 1.82), z]);
    // The angel: robe, folds, torso, shoulders, the broken neck.
    const y0 = 1.85;
    p.cyl(0.36, 0.62, 1.55, [0, y0, 0], STONE, [0, 0, 0], 10);
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + 0.2; p.beam([Math.cos(a) * 0.58, y0 + 0.05, Math.sin(a) * 0.58], [Math.cos(a) * 0.35, y0 + 1.5, Math.sin(a) * 0.35], 0.055, k % 3 ? DARK : '#7e8076'); }
    p.cyl(0.32, 0.36, 0.75, [0, y0 + 1.5, 0], STONE, [0, 0, 0], 10);
    p.box(0.7, 0.22, 0.42, [0, y0 + 2.05, 0], STONE);
    for (const sx of [-0.33, 0.33]) p.ball(0.16, [sx, y0 + 2.18, 0], STONE);
    p.cyl(0.11, 0.13, 0.14, [0, y0 + 2.25, 0], STONE, [0, 0, 0], 7);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.cone(0.05, 0.08 + r() * 0.1, [Math.cos(a) * 0.08, y0 + 2.38, Math.sin(a) * 0.08], PALE, [(r() - 0.5) * 0.6, 0, (r() - 0.5) * 0.6], 4); }
    p.box(0.16, 0.03, 0.16, [0, y0 + 2.38, 0], PALE);                         // the snapped neck, raw stone
    p.box(0.06, 1.3, 0.03, [0.03, y0 + 1.05, 0.33], ROT);                    // a dark weep down the chest
    // Arms: the right across the breast, the left raised once, now gone at the elbow.
    p.beam([0.38, y0 + 2.1, 0.02], [0.4, y0 + 1.6, 0.2], 0.09, STONE);
    p.beam([0.4, y0 + 1.6, 0.2], [-0.05, y0 + 1.8, 0.36], 0.08, STONE);
    p.ball(0.09, [-0.08, y0 + 1.8, 0.37], STONE);
    p.beam([-0.38, y0 + 2.1, 0], [-0.62, y0 + 2.55, 0.12], 0.09, STONE);
    p.cyl(0.09, 0.09, 0.03, [-0.63, y0 + 2.56, 0.12], PALE, [0, 0, 0.5], 6);
    // Wings: flat feathered blades from the shoulder blades, swept back. The left is snapped short.
    // Each blade carries a darker inner layer of feathers, standing a little proud of both faces.
    const wing = (pts, side) => {
      const blade = (q, depth, hex) => {
        const sh = new THREE.Shape(q.map(([x, y]) => new THREE.Vector2(m(x * side), m(y))));
        const geo = new THREE.ExtrudeGeometry(sh, { depth: m(depth), bevelEnabled: false }).translate(0, 0, -m(depth / 2));
        p.add(geo.rotateY(side * 0.55).translate(m(0.14 * side), m(y0 + 1.75), m(-0.3)), hex);
      };
      blade(pts, 0.12, STONE);
      blade(pts.map(([x, y]) => [x * 0.72, 0.3 + (y - 0.3) * 0.72]), 0.17, DARK);
    };
    wing([[0, 0.4], [0.5, 0.95], [1.0, 1.2], [1.35, 1.05], [1.42, 0.5], [1.28, -0.1], [1.1, -0.75], [0.98, -0.4], [0.84, -1.25], [0.68, -0.6], [0.52, -1.45], [0.38, -0.55], [0.22, -1.05], [0.06, -0.2]], 1);
    wing([[0, 0.4], [0.5, 0.95], [0.92, 1.16], [1.02, 0.82], [0.9, 0.6], [1.05, 0.32], [0.88, 0.05], [0.95, -0.35], [0.8, -0.75], [0.68, -0.6], [0.52, -1.45], [0.38, -0.55], [0.22, -1.05], [0.06, -0.2]], -1);
    for (const side of [1, -1]) for (let k = 0; k < (side > 0 ? 4 : 3); k++) {
      const t = k / 4, x = 0.14 * side + side * (0.3 + t * 0.9) * Math.cos(0.55), z = -0.3 - (0.3 + t * 0.9) * Math.sin(0.55);
      moss(0.12 + r() * 0.06, [x, y0 + 2.75 + Math.sin(t * Math.PI) * 0.35 - 0.05, z], 0.5);
      drip(x, y0 + 2.7 + Math.sin(t * Math.PI) * 0.3 - 0.35, z + 0.07, 0.3 + r() * 0.3);
    }
    // Moss on the shoulders, the neck, the folds of the hem; strands off the arms.
    for (const [x, y, z, s] of [[0.33, 2.33, 0, 0.13], [-0.33, 2.33, 0.02, 0.15], [0, 2.4, 0, 0.1], [0.4, 0.05, 0.4, 0.22], [-0.5, 0.05, 0.25, 0.2], [0.1, 0.05, -0.55, 0.22], [-0.25, 1.3, 0.38, 0.1], [0.3, 0.9, 0.42, 0.11]]) moss(s, [x, y0 + y, z], 0.55);
    drip(0.4, y0 + 1.55, 0.22, 0.35); drip(-0.62, y0 + 2.5, 0.12, 0.45); drip(-0.3, y0 + 2.2, 0.05, 0.3);
    // On the ground: the head face-down and mossed, the wing piece, rubble.
    p.ball(0.19, [0.85, 0.15, 1.75], STONE, [1, 0.95, 1.1]);
    p.ball(0.2, [0.86, 0.26, 1.72], '#7a7c72', [1, 0.45, 1]);                 // hair, cut in waves
    p.cyl(0.08, 0.09, 0.1, [0.85, 0.12, 1.53], PALE, [Math.PI / 2 - 0.2, 0, 0], 6);
    moss(0.14, [0.8, 0.3, 1.75], 0.5); moss(0.2, [1.0, 0, 1.85], 0.35);
    const piece = new THREE.Shape([[0, 0], [0.5, -0.1], [0.9, 0.2], [1.0, 0.7], [0.7, 1.2], [0.45, 0.6], [0.3, 1.0], [0.1, 0.5]].map(([x, y]) => new THREE.Vector2(m(x), m(y))));
    p.add(new THREE.ExtrudeGeometry(piece, { depth: m(0.1), bevelEnabled: false }).rotateX(-Math.PI / 2 + 0.12).rotateY(2.2).translate(m(-1.65), m(0.06), m(0.9)), STONE);
    moss(0.15, [-1.75, 0.08, 0.6], 0.4);
    for (let k = 0; k < 7; k++) { const a = r() * Math.PI * 2, rr = 1.4 + r() * 0.9, s = 0.08 + r() * 0.12; p.box(s * 1.4, s, s, [Math.cos(a) * rr, 0, Math.sin(a) * rr], k % 2 ? STONE : DARK, [r(), r() * 3, r()]); }
    g.add(p.mesh());
    // A candle stub at the foot of the plinth, guttering.
    const cp = parts();
    cp.cyl(0.05, 0.05, 0.14, [-0.5, 0.35, 1.05], '#d8d0b8');
    g.add(cp.mesh());
    const flame = halo('#ffb040', 0.55, 0.85);
    flame.position.set(m(-0.5), m(0.56), m(1.05));
    g.add(flame);
    ticks.push((t) => { const f = Math.sin(t * 7) * Math.sin(t * 2.3 + 1); flame.scale.setScalar(m(f < -0.85 ? 0.12 : 0.4 + 0.12 * Math.sin(t * 11))); });
    return { g, ticks };
  };

  B.memorial = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.box(0.1, 1.4, 0.1, [0, 0, -0.4], '#5a4632');                         // post
    p.box(0.6, 0.75, 0.05, [0, 1.0, -0.33], '#e8e4d8');                    // photo
    p.box(0.45, 0.5, 0.06, [0, 1.1, -0.3], '#6a6460');
    p.box(0.08, 0.5, 0.04, [0.15, 1.35, -0.22], '#e0d040', [0, 0, 0.6]);    // ribbon
    p.ball(0.25, [0.6, 0.25, 0.2], '#8a5a3a', [1, 1.1, 0.9]);               // teddy bear
    p.ball(0.16, [0.6, 0.6, 0.22], '#8a5a3a');
    p.box(1.6, 0.12, 0.4, [0, 0, 0.2], '#3a2a1a');
    for (let k = 0; k < 6; k++) p.cyl(0.05, 0.05, 0.18, [-0.6 + k * 0.24, 0, 0.3 + (k % 2) * 0.15], '#e8e0c8');
    g.add(p.mesh());
    const flames = [];
    for (let k = 0; k < 6; k++) { const f = halo('#ffb040', 0.6, 0.9); f.position.set(m(-0.6 + k * 0.24), m(0.25), m(0.3 + (k % 2) * 0.15)); g.add(f); flames.push(f); }
    ticks.push((t) => flames.forEach((f, k) => f.scale.setScalar(m(0.45 + 0.15 * Math.sin(t * 9 + k * 2)))));
    return { g, ticks };
  };

  B.farm = (w, d) => {
    const p = parts(), g = new THREE.Group();
    lot(p, w, d, '#3a3a26');
    // Barn (sagging roof), farmhouse, rusted tractor.
    p.box(9, 6, 11, [-w * 0.2, 0, -d * 0.15], '#7a2a20');
    p.gable(9.6, 11.6, 4, [-w * 0.2, 6, -d * 0.15], '#3a3430');
    p.box(3.6, 4.4, 0.1, [-w * 0.2, 0, -d * 0.15 + 5.55], '#5a1c16');
    p.box(8, 3.4, 6, [w * 0.22, 0, d * 0.12], '#bcb4a0');
    p.roof(8.6, 6.6, 2.4, [w * 0.22, 3.4, d * 0.12], '#2a2826');
    p.box(8, 0.2, 2, [w * 0.22, 2.6, d * 0.12 + 4], '#5a5048');            // porch roof
    for (const x of [-3.6, 3.6]) p.box(0.15, 2.6, 0.15, [w * 0.22 + x, 0, d * 0.12 + 4.8], '#8a8070');
    p.box(2.6, 1.4, 1.6, [w * 0.1, 0.5, -d * 0.32], '#6a3a1c');           // tractor
    p.cyl(0.9, 0.9, 0.5, [w * 0.1 - 1, 0.9, -d * 0.32 + 0.9], '#1a1a1a', [Math.PI / 2, 0, 0], 10);
    p.cyl(0.9, 0.9, 0.5, [w * 0.1 - 1, 0.9, -d * 0.32 - 0.9 - 0.5], '#1a1a1a', [Math.PI / 2, 0, 0], 10);
    g.add(p.mesh());
    const porch = new THREE.Mesh(new THREE.SphereGeometry(m(0.15), 8, 6), glow('#ffd080'));
    porch.position.set(m(w * 0.22 + 1.2), m(2.4), m(d * 0.12 + 3.2));
    const ph = halo('#ffc060', 3.5, 0.7); ph.position.copy(porch.position);
    g.add(porch, ph, lightPanel(1.2, 1, [w * 0.22 - 2, 1.8, d * 0.12 + 3.09], '#ffcf80'));
    return { g, ticks: [] };
  };

  B.waterTower = (w, d) => {
    const p = parts(), g = new THREE.Group();
    const H = 14, r = 4;
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; p.beam([Math.cos(a) * r * 1.1, 0, Math.sin(a) * r * 1.1], [Math.cos(a) * r * 0.8, H, Math.sin(a) * r * 0.8], 0.25, '#6a6c68'); }
    for (const y of [4, 9]) for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4, b = a + Math.PI / 2; const rr = r * (1.1 - 0.3 * y / H); p.beam([Math.cos(a) * rr, y, Math.sin(a) * rr], [Math.cos(b) * rr, y, Math.sin(b) * rr], 0.08, '#5a5c58'); }
    p.cyl(r, r, 6, [0, H, 0], '#8a9a98', [0, 0, 0], 18);
    p.cone(r * 1.05, 2.2, [0, H + 6, 0], '#5a6a68', [0, 0, 0], 18);
    p.box(0.1, H + 6, 0.1, [r + 0.2, 0, 0], '#3a3a38');                      // ladder
    g.add(p.mesh());
    const name = plane(signTex('HAWTHORN BEND', { fg: '#1a2a2a', font: '900 58px Georgia, serif', w: 512, h: 128 }), 5.8, 1.45, { lit: false });
    name.position.set(0, m(H + 3.4), m(r + 0.12));
    const scrawl = plane(signTex('SHE SEES YOU', { fg: '#8a0a0a', font: 'italic 700 46px Georgia, serif', w: 512, h: 96 }), 4, 0.8, { lit: false });
    scrawl.position.set(m(1.2), m(H + 5.3), m(r - 0.1));
    scrawl.rotation.set(0, 0.25, 0.08);
    g.add(name, scrawl);
    return { g, ticks: [] };
  };

  // --- The Oregon coast (Cape Lament, 2026-12-14). Front (+z) faces the road or trail. -------------------------
  // A light beam: a long, faint cone (additive, no depth write) from the lamp out along +x.
  const beamMat = (() => {
    // Brightest at the lamp, fading to nothing at its far end (the cone's v runs 1 at the apex to 0 at its mouth).
    const fade = canvasTex(4, 128, (x) => {
      const gr = x.createLinearGradient(0, 0, 0, 128);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(160,160,160,1)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      x.fillStyle = gr; x.fillRect(0, 0, 4, 128);
    });
    const mat = new THREE.MeshBasicMaterial({ color: '#fff0c8', map: fade, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.FrontSide, fog: false });
    terrainify(mat, { instance: true });
    flickerize(mat);
    return mat;
  })();
  const beam = (len, r) => {
    const o = new THREE.Mesh(new THREE.ConeGeometry(m(r), m(len), 16, 1, true).translate(0, -m(len) / 2, 0).rotateZ(Math.PI / 2), beamMat);
    o.raycast = () => {};
    o.renderOrder = 3;
    return o;
  };

  // Lighthouse: a white conical tower on a basalt point, the gallery and its rail, the lantern room burning, a red
  // cap; the keeper's cottage dark beside it, a picket fence. Two beams sweep slowly round through the fog.
  B.lighthouse = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [], r = rng(53);
    p.box(w * 0.94, 0.3, d * 0.94, [0, 0, 0], '#3e403c');                                   // rock shelf
    for (let k = 0; k < 9; k++) { const a = k * 0.7 + r(); p.ball(1.3 + r() * 0.8, [Math.cos(a) * w * 0.4, 0.3, Math.sin(a) * d * 0.4 - 1], k % 2 ? '#323434' : '#3a3c3a', [1.2, 0.6, 1]); }
    const tx = -w * 0.14, tz = -d * 0.12, H = 15;
    p.cyl(2.9, 3.1, 1.2, [tx, 0.2, tz], '#9a9890', [0, 0, 0], 12);                          // stone base
    p.cyl(1.55, 2.35, H, [tx, 1.4, tz], '#e8e6dc', [0, 0, 0], 14);                           // the tower
    p.cyl(1.62, 1.68, 0.5, [tx, 1.4 + H * 0.55, tz], '#2a2a2c', [0, 0, 0], 14);              // a black band
    p.cyl(2.3, 2.3, 0.3, [tx, 1.4 + H, tz], '#2a2a2c', [0, 0, 0], 14);                       // gallery deck
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; p.box(0.06, 1.0, 0.06, [tx + Math.cos(a) * 2.2, 1.7 + H, tz + Math.sin(a) * 2.2], '#2a2a2c'); }
    p.add(new THREE.TorusGeometry(m(2.22), m(0.05), 4, 28).rotateX(Math.PI / 2).translate(m(tx), m(2.7 + H), m(tz)), '#2a2a2c');   // rail
    p.cyl(1.25, 1.25, 0.4, [tx, 1.7 + H, tz], '#2a2a2c', [0, 0, 0], 12);                     // lantern sill
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.box(0.08, 1.9, 0.08, [tx + Math.cos(a) * 1.2, 2.1 + H, tz + Math.sin(a) * 1.2], '#2a2a2c'); }
    p.cone(1.55, 1.3, [tx, 4.0 + H, tz], '#7a2420', [0, 0, 0], 12);                          // red cap
    p.ball(0.3, [tx, 5.4 + H, tz], '#2a2a2c');
    p.box(0.9, 2.0, 0.12, [tx, 1.4, tz + 2.3], '#3a2a22');                                   // door
    // The keeper's cottage, dark: white clapboard, red roof, a porch.
    const cx = w * 0.24, cz = d * 0.16;
    p.box(4.6, 3.0, 3.8, [cx, 0.3, cz], '#d8d6cc');
    p.gable(5.0, 4.3, 1.8, [cx, 3.3, cz], '#6a2420');
    p.box(1.0, 0.8, 0.12, [cx - 1.2, 1.6, cz + 1.96], '#14181c');
    p.box(1.0, 0.8, 0.12, [cx + 1.2, 1.6, cz + 1.96], '#14181c');
    p.box(0.8, 1.9, 0.12, [cx, 0.3, cz + 1.96], '#3a2a22');
    p.cyl(0.25, 0.25, 1.2, [cx + 1.6, 3.6, cz - 0.8], '#6a5a4a');                             // chimney
    for (let k = 0; k < 16; k++) p.box(0.08, 1.0, 0.08, [-w * 0.44 + k * (w * 0.88) / 15, 0.3, d * 0.44], '#cfcdc4');   // picket fence
    p.box(w * 0.88, 0.08, 0.06, [0, 1.0, d * 0.44], '#cfcdc4');
    g.add(p.mesh());
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(m(1.05), m(1.05), m(1.6), 12), glow('#ffe9a8'));
    lamp.position.set(m(tx), m(2.9 + H), m(tz));
    const lh = halo('#ffe0a0', 16, 0.55);
    lh.position.copy(lamp.position);
    const spin = new THREE.Group();
    spin.position.copy(lamp.position);
    const b1 = beam(42, 4.5), b2 = beam(42, 4.5);
    b2.rotation.y = Math.PI;
    b1.rotation.z = b2.rotation.z = -0.06;   // tipped a little down, to sweep the ground
    spin.add(b1, b2);
    g.add(lamp, lh, spin);
    ticks.push((t) => { spin.rotation.y = t * 0.5; lh.material.opacity = 0.4 + 0.25 * Math.abs(Math.sin(t * 0.5)); });
    return { g, ticks };
  };

  // The shut-down cannery: corrugated sheds on pilings out over the water (behind, -z), the retort tanks, a
  // conveyor up from the dock, stacked fish totes, a smokestack, the company's name fading on the front, and
  // one light still on in the office.
  B.cannery = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    lot(p, w, d, '#33362f');
    const bw = w * 0.62, bd = d * 0.62, bx = -w * 0.1, bz = -d * 0.12;
    for (let k = 0; k < 12; k++) p.box(bw / 12, 6.5, bd, [bx - bw / 2 + (k + 0.5) * bw / 12, 0, bz], k % 2 ? '#7a6a5a' : '#6a5e52');   // corrugated, rust-streaked
    p.gable(bw + 0.6, bd + 0.8, 2.4, [bx, 6.5, bz], '#5a3a28');
    p.box(4.0, 4.2, 0.2, [bx - bw * 0.2, 0, bz + bd / 2 + 0.05], '#3a3632');                 // roll-up door, shut
    for (let k = 0; k < 8; k++) p.box(3.9, 0.05, 0.05, [bx - bw * 0.2, 0.4 + k * 0.5, bz + bd / 2 + 0.17], '#2a2622');
    // The pier behind, over the bay: deck and pilings going down into the water.
    p.box(w * 0.9, 0.35, 5.0, [0, -0.2, -d / 2 - 2.0], '#5a4a38');
    for (let k = 0; k < 7; k++) for (const z of [-d / 2 - 0.2, -d / 2 - 2.2, -d / 2 - 4.2]) p.cyl(0.22, 0.24, 6.5, [-w * 0.42 + k * w * 0.14, -6.5, z], '#3a3026', [0, 0, 0], 6);
    for (let k = 0; k < 3; k++) p.cyl(1.2, 1.2, 4.6, [w * 0.33, 1.3, -d * 0.3 + k * 2.6], k === 1 ? '#6a4a34' : '#7a5a3e', [0, 0, Math.PI / 2], 12);   // retort tanks
    p.box(1.0, 0.3, 10, [-w * 0.42, 2.2, -d * 0.2], '#4a4440', [-0.35, 0, 0]);              // conveyor up from the pier
    p.cyl(0.6, 0.75, 13, [bx + bw * 0.35, 0, bz - bd * 0.25], '#4a3e34');                   // smokestack
    // The office, a lean-to on the front corner.
    const ox = w * 0.3, oz = d * 0.2;
    p.box(4.2, 3.0, 3.2, [ox, 0, oz], '#8a8070');
    p.box(4.6, 0.25, 3.6, [ox, 3.0, oz], '#3a3632', [0.08, 0, 0]);
    p.box(0.9, 2.0, 0.1, [ox + 1.2, 0, oz + 1.62], '#3a2a22');
    // Fish totes, stacked: faded blue and white.
    for (let k = 0; k < 7; k++) p.box(1.2, 0.7, 1.0, [-w * 0.1 + (k % 4) * 1.3, Math.floor(k / 4) * 0.72, d * 0.36], k % 3 ? '#3a6a9a' : '#d8d8d0');
    p.box(2.4, 1.2, 1.4, [-w * 0.38, 0, d * 0.3], '#a08a3a');                               // an old forklift
    p.box(0.1, 2.4, 0.1, [-w * 0.38 + 1.0, 1.2, d * 0.3 + 0.4], '#2a2a2a');
    g.add(p.mesh());
    const sign = plane(canvasTex(1024, 160, (x) => {
      x.fillStyle = 'rgba(0,0,0,0)'; x.fillRect(0, 0, 1024, 160);
      x.fillStyle = 'rgba(232,222,196,0.78)'; x.font = '800 92px Georgia, serif'; x.textAlign = 'center';
      x.fillText('PACIFIC PRIDE PACKING CO.', 512, 112);
      x.globalCompositeOperation = 'destination-out';   // peeled and weathered
      for (let k = 0; k < 220; k++) { x.fillRect((k * 397) % 1024, (k * 151) % 160, 8 + (k % 5) * 6, 3 + (k % 3) * 3); }
    }), bw * 0.9, 1.5, { lit: false });
    sign.position.set(m(bx), m(5.2), m(bz + bd / 2 + 0.1));
    const office = lightPanel(1.5, 1.0, [ox - 0.7, 1.5, oz + 1.62], '#ffd890');
    const oh = halo('#ffc070', 4, 0.3);
    oh.position.set(m(ox - 0.7), m(1.5), m(oz + 2.4));
    g.add(sign, office, oh);
    ticks.push((t) => { office.visible = !(Math.sin(t * 1.3) > 0.985); });
    return { g, ticks };
  };

  // A trawler driven up the beach in a storm and left: listing on the sand, rust running from her scuppers, the
  // trawl gantry still up, nets hanging, her name on the bow. Someone has left the wheelhouse light on.
  B.trawler = (w, d) => {
    const sand = parts(), p = parts(), g = new THREE.Group(), ticks = [];
    sand.box(w * 0.94, 0.08, d * 0.9, [0, 0, 0], '#7a6e58');                                // churned sand
    g.add(sand.mesh());
    const L = w * 0.78, B2 = 2.2;
    const hull = new THREE.Shape([[-L / 2, -B2], [L * 0.22, -B2], [L / 2, 0], [L * 0.22, B2], [-L / 2, B2]].map(([x, z]) => new THREE.Vector2(m(x), m(z))));
    const ext = (h, y, hex) => p.add(new THREE.ExtrudeGeometry(hull, { depth: m(h), bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, m(y + h), 0), hex);
    ext(1.6, -0.6, '#7a2a22');                                                                // red bottom, half buried
    ext(1.7, 1.0, '#d8d4c8');                                                                 // white topsides
    ext(0.25, 2.7, '#4a4640');                                                                // rail cap
    p.box(L * 0.3, 2.6, 3.2, [-L * 0.18, 2.9, 0], '#e0dcd0');                                // wheelhouse
    p.box(L * 0.32, 0.25, 3.5, [-L * 0.18, 5.5, 0], '#3a3a36');
    p.box(0.12, 6, 0.12, [L * 0.12, 2.9, 0], '#5a5650');                                     // mast
    p.beam([-L / 2 + 0.6, 2.9, -1.8], [-L / 2 + 0.6, 7.5, 0], 0.1, '#8a4a2a');                // the trawl gantry
    p.beam([-L / 2 + 0.6, 2.9, 1.8], [-L / 2 + 0.6, 7.5, 0], 0.1, '#8a4a2a');
    p.beam([L * 0.12, 8.5, 0], [L * 0.35, 3.2, 0], 0.05, '#5a5650');                         // stay
    for (let k = 0; k < 5; k++) p.box(0.25, 1.4, 0.06, [-L * 0.3 + k * L * 0.15, 1.2, B2 * (1 - 0.06 * Math.abs(k - 1))], '#8a4a2a');   // rust streaks
    p.cyl(1.0, 1.0, 1.6, [-L / 2 + 1.0, 3.1, 0], '#3a4a3a', [Math.PI / 2, 0, 0], 10);          // net drum
    const hullGroup = new THREE.Group();
    hullGroup.add(p.mesh());
    const net = parts(); net.box(3.4, 2.4, 0.02, [-L / 2 + 0.8, 0.5, 2.0], '#6a7a6a'); hullGroup.add(net.mesh(sheet));
    const name = plane(signTex('MARIANNE', { fg: '#1a1a1a', font: '800 84px Georgia, serif' }), 2.6, 0.6, { lit: false });
    name.position.set(m(L * 0.28), m(2.0), m(B2 * 0.62 + 0.06));
    name.rotation.y = -0.47;
    const port = name.clone(); port.position.z = -port.position.z; port.rotation.y = Math.PI + 0.47;
    const win = lightPanel(L * 0.2, 0.9, [-L * 0.18, 4.4, 1.62], '#ffd27a');
    const wh = halo('#ffc070', 5, 0.35);
    wh.position.set(m(-L * 0.18), m(4.4), m(2.6));
    hullGroup.add(name, port, win, wh);
    hullGroup.rotation.x = 0.2;                                                               // listing to port
    hullGroup.rotation.y = 0.12;
    g.add(hullGroup);
    ticks.push((t) => { win.visible = !(Math.sin(t * 0.7) > 0.97 && Math.sin(t * 23) > 0); });
    return { g, ticks };
  };

  // A tsunami warning siren: a horn cluster on a tall pole, a red beacon that blinks, the control box at its
  // foot, and the blue sign: TSUNAMI HAZARD ZONE, the wave, IN CASE OF EARTHQUAKE GO TO HIGH GROUND.
  B.tsunamiSiren = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.box(w * 0.6, 0.12, d * 0.6, [0, 0, 0], '#5a5c5a');
    p.cyl(0.18, 0.24, 11, [0, 0, -0.6], '#6a6a64', [0, 0, 0], 8);
    p.box(1.0, 1.0, 1.0, [0, 11, -0.6], '#8a8a84');
    for (let k = 0; k < 4; k++) {   // the horns, flaring outward
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      p.add(new THREE.CylinderGeometry(m(0.6), m(0.12), m(1.5), 10, 1, true).rotateZ(-Math.PI / 2).translate(m(1.25), 0, 0).rotateY(-a).translate(0, m(11.5), m(-0.6)), '#9a9a94');
    }
    p.box(0.9, 1.3, 0.5, [0.6, 0.6, -0.6], '#4a5a4a');                                        // control box
    for (const x of [-1.6, -0.4]) p.box(0.1, 2.6, 0.1, [x, 0, 1.2], '#6a6a64');
    g.add(p.mesh());
    const sign = plane(canvasTex(512, 400, (x) => {
      x.fillStyle = '#1e4a9a'; x.fillRect(0, 0, 512, 400);
      x.strokeStyle = '#f0f0ea'; x.lineWidth = 10; x.strokeRect(10, 10, 492, 380);
      x.fillStyle = '#f0f0ea'; x.textAlign = 'center'; x.font = '800 54px system-ui'; x.fillText('TSUNAMI', 256, 78); x.fillText('HAZARD ZONE', 256, 138);
      x.lineWidth = 12; x.beginPath(); x.moveTo(110, 300); x.bezierCurveTo(150, 170, 260, 150, 300, 220); x.bezierCurveTo(250, 210, 240, 260, 280, 300); x.stroke();
      x.font = '700 26px system-ui'; x.fillText('IN CASE OF EARTHQUAKE,', 256, 340); x.fillText('GO TO HIGH GROUND', 256, 372);
    }), 1.6, 1.25, { lit: false });
    sign.position.set(m(-1.0), m(2.0), m(1.27));
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(m(0.22), 8, 6), glow('#ff2a1a'));
    beacon.position.set(0, m(12.3), m(-0.6));
    const bh = halo('#ff3020', 4, 0.6);
    bh.position.copy(beacon.position);
    g.add(sign, beacon, bh);
    ticks.push((t) => { const on = (t % 2.2) < 0.25; beacon.visible = bh.visible = on; });
    return { g, ticks };
  };

  // A bait and tackle shack: a weathered shingle hut with a shed roof, LIVE BAIT in a buzzing window sign, ICE on
  // the chest freezer outside, crab pots stacked, a bare bulb over the door.
  B.baitShop = (w, d) => {
    const p = parts(), g = new THREE.Group(), ticks = [];
    p.box(w * 0.9, 0.12, d * 0.9, [0, 0, 0], '#4a4a44');
    const bz = -d * 0.12;
    p.box(4.4, 3.0, 3.4, [0, 0, bz], '#6a5e4c');
    p.box(4.8, 0.2, 4.0, [0, 3.0, bz + 0.1], '#3a3a36', [0.12, 0, 0]);
    p.box(0.9, 2.0, 0.1, [-1.2, 0, bz + 1.72], '#3a2e24');
    p.box(1.6, 1.0, 0.8, [1.6, 0, bz + 2.4], '#e8e8e0');                                     // ice chest
    for (let k = 0; k < 5; k++) p.box(0.9, 0.5, 0.9, [-2.4 + (k % 2) * 0.1, Math.floor(k / 2) * 0.52 + 0.06, bz + 2.2 + (k % 2) * 0.95], '#8a8a80');   // crab pots
    p.box(0.08, 3.5, 0.08, [2.4, 0, bz + 2.9], '#4a3a2a');                                     // a gaff leaning
    g.add(p.mesh());
    const neon = plane(signTex('LIVE BAIT', { fg: '#ff6a3a', glowCol: '#ff6a3a', font: '800 84px system-ui' }), 1.9, 0.5, { flick: true });
    neon.position.set(m(0.7), m(1.8), m(bz + 1.8));
    const ice = plane(signTex('ICE', { fg: '#2a6ac8', bg: '#e8e8e0', font: '900 90px system-ui', w: 256, h: 128 }), 0.9, 0.45, { lit: false });
    ice.position.set(m(1.6), m(0.55), m(bz + 2.82));
    const top = plane(signTex('BAIT · TACKLE · ICE', { fg: '#f0e8d0', bg: '#2a3a4a', font: '800 56px system-ui', w: 768, h: 112 }), 3.8, 0.55, { lit: false });
    top.position.set(0, m(3.5), m(bz + 1.95));
    g.add(neon, ice, top);
    ember(g, ticks, [-1.2, 2.5, bz + 1.95], '#ffe0a0', 2.2, 0.08, 5);
    ticks.push((t) => { neon.material.opacity = Math.sin(t * 17) > 0.9 && Math.sin(t * 0.8) > 0.3 ? 0.35 : 1; });
    return { g, ticks };
  };

  // --- 'fill' landmarks: one cell (7 m), knowing its neighbours ---------------------------
  // ctx: { n, e, s, w (same-landmark neighbours), first (first cell of its area), face (0..3), rnd }
  const F = {};
  const fence = (p, ctx, hex = '#8a8e90', h = 2.2) => {
    const H = CELL / 2 - 0.2;
    const sides = [[!ctx.n, [0, -H], 0], [!ctx.s, [0, H], 0], [!ctx.w, [-H, 0], Math.PI / 2], [!ctx.e, [H, 0], Math.PI / 2]];
    for (const [on, [x, z], ry] of sides) {
      if (!on) continue;
      p.box(CELL, 0.06, 0.06, [x, h, z], hex, [0, ry, 0]);
      for (let k = -3; k <= 3; k++) p.box(0.08, h, 0.08, ry ? [x, 0, z + k] : [x + k, 0, z], hex);
      p.box(CELL, h * 0.95, 0.02, [x, 0.05, z], '#6a7072', [0, ry, 0]);
    }
  };

  F.motel = (ctx) => {
    const p = parts(), g = new THREE.Group();
    p.box(CELL, 3.4, 4.5, [0, 0, -1.2], '#a89a80');
    p.box(CELL, 0.25, 6.4, [0, 3.4, -0.6], '#5a4a3a');                    // roof / overhang
    p.box(CELL, 0.12, 1.8, [0, 0, 1.9], '#5a5856');                        // walkway
    for (const x of [-3.3, 3.3]) p.box(0.12, 3.4, 0.12, [x, 0, 2.5], '#6a6050');
    p.box(1.1, 2.2, 0.12, [-1.6, 0, 1.1], ['#3a5a6a', '#6a3a3a', '#4a5a3a'][ctx.k % 3]);
    p.box(2.2, 1.3, 0.12, [1.2, 1.1, 1.1], '#141a1e');
    g.add(p.mesh());
    const num = plane(signTex(String(100 + ctx.k + 1), { fg: '#e8d8a0', font: '700 90px system-ui', w: 256, h: 128 }), 0.5, 0.25, { lit: false });
    num.position.set(m(-1.6), m(2.4), m(1.14));
    g.add(num);
    if (ctx.rnd() < 0.25) g.add(lightPanel(2.0, 1.1, [1.2, 1.75, 1.24], '#ffcf80'));
    if (ctx.first) {
      const pole = parts(); pole.box(0.25, 6, 0.25, [2.6, 0, 3.0], '#4a4a48'); g.add(pole.mesh());
      const sign = plane(signTex('MOTEL', { fg: '#ff5040', glowCol: '#ff5040', font: '900 90px Georgia, serif' }), 3.2, 1, { flick: true });
      sign.position.set(m(2.6), m(6.4), m(3.15));
      const vac = plane(signTex('VAC NCY', { fg: '#60ff80', glowCol: '#60ff80', font: '800 70px system-ui' }), 2.4, 0.6, { flick: true });
      vac.position.set(m(2.6), m(5.5), m(3.15));
      g.add(sign, vac);
    }
    return { g, ticks: [] };
  };

  F.trailerPark = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    const col = ['#d8d4c4', '#c8d0b8', '#d8c8a8', '#b8c4c8'][Math.floor(r() * 4)];
    p.box(5.8, 2.8, 2.6, [0, 0.4, -0.6], col);
    p.box(5.92, 0.35, 2.72, [0, 1.6, -0.6], ['#8a3a2a', '#2a5a8a', '#5a6a2a'][Math.floor(r() * 3)]);
    p.box(5.5, 0.4, 2.3, [0, 0, -0.6], '#3a3a38');                       // skirt, tucked under
    p.box(1.2, 0.5, 0.8, [1.6, 0, 1.2], '#7a7468');                       // steps
    p.box(0.5, 0.5, 0.5, [-2, 0, 2.0], '#3a6a8a'); p.box(0.56, 0.06, 0.56, [-2, 0.5, 2.0], '#3a6a8a'); // lawn chair
    p.cyl(0.05, 0.05, 0.6, [2.6, 0, 2.6], '#5a5a58');                     // dog stake
    p.beam([2.6, 0.5, 2.6], [1.0, 0.05, 2.9], 0.015, '#8a8a88');           // chain, no dog
    g.add(p.mesh());
    if (r() < 0.4) g.add(lightPanel(0.9, 0.6, [-1.2, 1.8, 0.79], '#ffd590'));
    return { g, ticks: [] };
  };

  F.junkyard = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    fence(p, ctx);
    for (let k = 0; k < 3; k++) {
      const x = (r() - 0.5) * 3, z = (r() - 0.5) * 3, c = ['#6a3a2a', '#4a5a6a', '#7a6a3a', '#5a5a58'][Math.floor(r() * 4)];
      p.box(3.6, 1.2, 1.7, [x, k * 1.2, z], c, [0, r() * 3, (r() - 0.5) * 0.15]);
    }
    for (let k = 0; k < 4; k++) p.cyl(0.5, 0.5, 0.3, [(r() - 0.5) * 5, k * 0.3, (r() - 0.5) * 5], '#141414', [0, 0, 0], 10);
    if (ctx.first) {
      p.box(0.5, 9, 0.5, [-2, 0, -2], '#c89a20');
      p.beam([-2, 9, -2], [2.5, 6.5, 1], 0.2, '#c89a20');
      p.beam([2.5, 6.5, 1], [2.5, 3.5, 1], 0.03, '#3a3a38');
      p.cyl(0.8, 0.8, 0.2, [2.5, 3.3, 1], '#4a4a48', [0, 0, 0], 12);
    }
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  F.clearCut = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    for (let k = 0; k < 6; k++) { const s = 0.4 + r() * 0.4; p.cyl(s, s * 1.15, 0.5 + r() * 0.4, [(r() - 0.5) * 5.5, 0, (r() - 0.5) * 5.5], '#7a5a3a', [0, 0, 0], 7); }
    for (let k = 0; k < 2; k++) { const x = (r() - 0.5) * 4, z = (r() - 0.5) * 4; for (let j = 0; j < 6; j++) p.beam([x + (r() - 0.5) * 2, 0.1, z + (r() - 0.5) * 2], [x + (r() - 0.5) * 2, 0.6 + r() * 0.5, z + (r() - 0.5) * 2], 0.06, '#5a4630'); }
    // Now and then a broken snag: a short, thick trunk snapped off, splinters on top
    // (not a tall bare pole: those read as glitches across a whole clear-cut).
    if (r() < 0.15) {
      const x = (r() - 0.5) * 3, z = (r() - 0.5) * 3, h = 2 + r() * 1.5;
      p.cyl(0.38, 0.5, h, [x, 0, z], '#5e4a36', [0, 0, 0], 7);
      for (let j = 0; j < 3; j++) { const a = r() * 6.28; p.cone(0.14, 0.5 + r() * 0.6, [x + Math.cos(a) * 0.2, h - 0.05, z + Math.sin(a) * 0.2], '#8a7458', [(r() - 0.5) * 0.4, 0, (r() - 0.5) * 0.4], 4); }
    }
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  F.logDeck = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    const along = ctx.e || ctx.w ? 0 : Math.PI / 2;
    for (let row = 0; row < 3; row++) for (let k = 0; k < 6 - row; k++) {
      const off = -2.6 + k * 1.0 + row * 0.5;
      const pos = along ? [off, 0.5 + row * 0.86, 0] : [0, 0.5 + row * 0.86, off];
      p.cyl(0.5, 0.5, CELL * 0.95, [pos[0] + (along ? 0 : -CELL * 0.475), pos[1], pos[2] + (along ? -CELL * 0.475 : 0)], k % 2 ? '#7a5634' : '#6a4a2c', along ? [Math.PI / 2, 0, 0] : [0, 0, -Math.PI / 2], 8);
    }
    p.box(0.1, 0.1, CELL * 0.9, [0, 2.9, 0], '#3a3a38', [0, along ? 0 : Math.PI / 2, 0]);  // chain over the stack
    if (r() < 0.3) p.cyl(0.5, 0.5, 6, [-2.5, 0.5, 2.5], '#7a5634', [0, r() * 3, Math.PI / 2], 8);
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  F.quarantine = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    fence(p, ctx, '#9a9e9e', 2.4);
    g.add(p.mesh());
    const tent = parts();
    tent.box(3.4, 0.12, 3.4, [0, 0, 0], '#d8dcd8');
    tent.cone(2.6, 3, [0, 0, 0], '#e0e4e0', [0, r() * 3, 0], 4);
    g.add(tent.mesh(sheet));
    if (ctx.first) {
      const sign = plane(signTex('⚠ BIOHAZARD · KEEP OUT', { fg: '#101010', bg: '#f0c820', font: '800 40px system-ui', w: 512, h: 96 }), 2.4, 0.45, { lit: false });
      sign.position.set(0, m(1.5), m(CELL / 2 - 0.1));
      g.add(sign);
    }
    if (r() < 0.5) g.add(lightPanel(0.8, 0.8, [0, 1.2, 0.2], '#e8f0d0'));
    return { g, ticks: [] };
  };

  // (On the water, a fill: one stack a space.) A basalt sea stack: a black column of rock rising out of the surf, ledges white with the gulls, a cap of
  // salal and grass and one dead spruce leaning out of it.
  F.seaStack = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    let y = -2.5, rad = 3.1;
    for (let k = 0; k < 7; k++) {
      p.ball(rad, [(r() - 0.5) * 0.8, y + rad * 0.5, (r() - 0.5) * 0.8], k % 2 ? '#2e3030' : '#383a38', [1, 0.75, 0.95]);
      if (k > 1 && k % 2) p.ball(rad * 0.45, [(r() - 0.5) * 1.2, y + rad * 0.95, rad * 0.5], '#9a9a92', [1.4, 0.12, 0.7]);   // the gulls' white on a ledge
      y += rad * 0.95; rad *= 0.86;
    }
    p.ball(rad + 0.6, [0, y + 0.1, 0], '#3a4a2e', [1.1, 0.4, 1.1]);
    p.beam([0.2, y, 0.1], [1.6, y + 5.5, 0.4], 0.16, '#8a8478');                             // the dead spruce
    for (const [a, l, hh] of [[0.4, 1.4, 2.5], [2.8, 1.1, 3.4], [4.6, 0.9, 4.2]]) p.beam([0.2 + 1.4 * hh / 5.5, y + hh, 0.1], [0.2 + 1.4 * hh / 5.5 + Math.cos(a) * l, y + hh + 0.4, Math.sin(a) * l], 0.05, '#6e685c');
    g.add(p.mesh());
    return { g, ticks: [] };
  };

  F.dock = (ctx) => {
    const p = parts(), g = new THREE.Group(), r = ctx.rnd;
    const top = 0.9;
    p.box(CELL, 0.25, CELL * 0.6, [0, top, 0], '#6a5a44', [0, ctx.e || ctx.w ? 0 : Math.PI / 2, 0]);   // planks
    for (const [x, z] of [[-3, -1.8], [3, -1.8], [-3, 1.8], [3, 1.8], [0, -1.8], [0, 1.8]]) p.cyl(0.18, 0.2, top + 3, [ctx.e || ctx.w ? x : z, -3, ctx.e || ctx.w ? z : x], '#4a3a2a', [0, 0, 0], 6);
    for (let k = 0; k < 2; k++) p.box(0.8, 0.6, 0.8, [(r() - 0.5) * 4, top + 0.25, (r() - 0.5) * 2], '#7a7a70');   // crab pots
    if (ctx.first) {
      p.box(5, 3.5, 4.5, [0, top + 0.25, -1], '#5a5444');                    // boathouse
      p.gable(5.4, 5, 1.6, [0, top + 3.75, -1], '#2a2a28');
      p.box(3.4, 0.6, 1.2, [2.6, -0.2, 2.6], '#6a5a44', [0.35, 0.4, 0.2]);   // sunk skiff
    }
    g.add(p.mesh());
    const net = parts(); net.box(2.6, 1.6, 0.02, [-2, top + 1.2, 1.9], '#8a9a90'); g.add(net.mesh(sheet));
    return { g, ticks: [] };
  };

  // The same, put together from the pieces of tools/blender/make_set_fills.py (FP: sub -> as F), once those are here.
  const FILL_PIECES = {
    motel: ['flMotelA', 'flMotelB', 'flMotelC', 'flMotelSign'], trailerPark: ['flTrailerA', 'flTrailerB', 'flTrailerC'],
    junkyard: ['flHulksA', 'flHulksB', 'flHulksC', 'flJunkFence', 'flCrane'], clearCut: ['flCutA', 'flCutB', 'flCutC'],
    logDeck: ['flLogsA', 'flLogsB'], quarantine: ['flTentA', 'flTentB', 'flQFence', 'flQSign'],
    seaStack: ['flStackA', 'flStackB'], dock: ['flDock', 'flPots', 'flBoathouse'],
  };
  const fillReady = (sub) => !!FILL_PIECES[sub] && piecesHere(FILL_PIECES[sub]);
  const quarter = (ctx) => Math.floor(ctx.rnd() * 4) * Math.PI / 2;
  // One run of fence along each side with no neighbour, facing out.
  const fenced = (ctx, kind, at = CELL / 2 - 0.2) => [[ctx.s, 0, at, 0], [ctx.n, 0, -at, Math.PI], [ctx.e, at, 0, Math.PI / 2], [ctx.w, -at, 0, -Math.PI / 2]]
    .filter(([joined]) => !joined).map(([, x, z, ry]) => [kind, x, 0, z, ry]);
  const FP = {
    motel(ctx) {
      const g = new THREE.Group();
      const list = [[`flMotel${'ABACA'[(ctx.at.x + 2 * ctx.at.y) % 5]}`]];   // (never two alike side by side but the A's)
      if (ctx.first) list.push(['flMotelSign', 2.6, 0, 3.0]);
      g.add(assembled(list));
      const num = plane(signTex(String(100 + ctx.k + 1), { fg: '#e8d8a0', font: '700 90px system-ui', w: 256, h: 128 }), 0.5, 0.25, { lit: false });
      num.position.set(m(-1.6), m(2.48), m(1.17));
      g.add(num);
      if (ctx.first) {
        const sign = plane(signTex('MOTEL', { fg: '#ff5040', glowCol: '#ff5040', font: '900 90px Georgia, serif' }), 3.2, 1, { flick: true });
        sign.position.set(m(2.6), m(6.92), m(3.15));
        const vac = plane(signTex('VAC NCY', { fg: '#60ff80', glowCol: '#60ff80', font: '800 70px system-ui' }), 2.4, 0.6, { flick: true });
        vac.position.set(m(2.6), m(5.78), m(3.13));
        g.add(sign, vac);
      }
      return { g, ticks: [] };
    },
    trailerPark(ctx) {
      const g = new THREE.Group();
      g.add(assembled([[`flTrailer${'ABC'[(ctx.at.x + ctx.at.y) % 3]}`]]));
      return { g, ticks: [] };
    },
    junkyard(ctx) {
      const g = new THREE.Group();
      // (the first has the crane: only the low heap leaves it room)
      const list = [ctx.first ? ['flHulksC', 0, 0, 0, Math.PI / 2] : [`flHulks${'ABC'[Math.floor(ctx.rnd() * 3)]}`, 0, 0, 0, quarter(ctx)], ...fenced(ctx, 'flJunkFence')];
      if (ctx.first) list.push(['flCrane']);
      g.add(assembled(list));
      return { g, ticks: [] };
    },
    clearCut(ctx) {
      const g = new THREE.Group(), look = ctx.rnd();
      g.add(assembled([[look < 0.15 ? 'flCutB' : look < 0.6 ? 'flCutA' : 'flCutC', 0, 0, 0, quarter(ctx)]]));
      return { g, ticks: [] };
    },
    logDeck(ctx) {
      const g = new THREE.Group();
      g.add(assembled([[ctx.rnd() < 0.35 ? 'flLogsB' : 'flLogsA', 0, 0, 0, ctx.e || ctx.w ? 0 : Math.PI / 2]]));
      return { g, ticks: [] };
    },
    quarantine(ctx) {
      const g = new THREE.Group();
      const list = [[ctx.rnd() < 0.5 ? 'flTentB' : 'flTentA', 0, 0, 0, ctx.s ? quarter(ctx) : 0], ...fenced(ctx, 'flQFence')];
      if (ctx.first) list.push(ctx.s ? ['flQSign', 0, 0, -(CELL / 2 - 0.2), Math.PI] : ['flQSign', 0, 0, CELL / 2 - 0.2]);
      g.add(assembled(list));
      return { g, ticks: [] };
    },
    seaStack(ctx) {
      const g = new THREE.Group();
      g.add(assembled([[ctx.rnd() < 0.5 ? 'flStackB' : 'flStackA', 0, 0, 0, quarter(ctx)]]));
      return { g, ticks: [] };
    },
    dock(ctx) {
      const g = new THREE.Group(), along = ctx.e || ctx.w ? 0 : Math.PI / 2;
      const list = [['flDock', 0, 0, 0, along]];
      if (ctx.first) list.push(['flBoathouse', 0, 1.15, 0]);
      else if (ctx.rnd() < 0.7) list.push(['flPots', 0, 1.15, 0, along]);
      g.add(assembled(list));
      return { g, ticks: [] };
    },
  };

  // --- placing them -----------------------------------------------------------------------
  let items = new Map(); // key -> { group, ticks }
  // The Home Base's stations (render/factoryProps.js), drawn by their level (ctx.levels: sub -> { level, damaged }).
  // (Every lamp, glow and lit sign of the Home Base marked `glow`: a cutscene indoors turns them off, play/homeBoard.js
  // stage.powerDown.)
  const glowing = (o) => { o.userData.glow = true; return o; };
  Object.assign(B, factoryBuilders({
    parts, signTex, rng, assembled, ready: () => piecesHere(BASE_PIECES),
    lightPanel: (...a) => glowing(lightPanel(...a)),
    halo: (...a) => glowing(halo(...a)),
    plane: (tex, w, h, o = {}) => (o.lit === false ? plane(tex, w, h, o) : glowing(plane(tex, w, h, o))),
  }));

  const footprints = Object.entries({ ...LANDMARK_SUBS }).filter(([, d]) => Array.isArray(d.footprint));
  const fills = [...Object.entries(LANDMARK_SUBS).filter(([, d]) => d.footprint === 'fill').map(([s]) => s), 'dock', 'seaStack'];

  // The ground under and beside a block (its cells and their neighbours: road levels move with the road), as a key.
  function groundSig(grid, blk) {
    const out = [];
    for (let y = blk.y - 1; y <= blk.y + blk.h; y++) for (let x = blk.x - 1; x <= blk.x + blk.w; x++) {
      if (grid.inBounds(x, y)) out.push(cellLevel(x, y).toFixed(3));
    }
    return out.join(',');
  }
  // Older boards (no stored facing): face the side with the most road along it
  // (long sides only for oblongs), south on a tie.
  function autoFace(grid, x, y, w, h) {
    const sides = [0, 1, 2, 3].filter((f) => w === h || (w > h ? f % 2 === 0 : f % 2 === 1));
    let face = sides.includes(2) ? 2 : sides[0], best = -1;
    for (const f of sides) {
      const n = grid.roadsAlong(x, y, w, h, f);
      if (n > best || (n === best && f === 2)) { best = n; face = f; }
    }
    return face;
  }
  // One premade building on its w x h block (NW cell x, y), front to `face`.
  function placeFixed(sub, x, y, w, h, face, flip, baseY, ctx) {
    const front = face % 2 ? h : w, depth = face % 2 ? w : h;
    const built = !ONLY_PIECES.has(sub) && ready(sub) ? fromModel(sub, flip) : B[sub](front * CELL * 0.92, depth * CELL * 0.92, ctx.levels?.[sub]);
    const c = ctx.cellToWorld(x, y);
    built.g.position.set(c.x + (w - 1) / 2, baseY, c.z + (h - 1) / 2);
    built.g.rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][face];
    if (flip) {
      built.g.scale.x = -1; // mirror the layout left to right...
      built.g.traverse((o) => { if (o.userData.text) o.scale.x *= -1; }); // ...but keep signs readable
    }
    built.drape?.(built.g);   // fitted to the ground where it lies (the wrecks)
    return built;
  }

  // --- the placement preview: a building you are still turning, not yet laid -------------
  // p: { sub, x, y, w, h, face, flip, valid, hide (anchor of a building picked up) } or null.
  let preview = null, previewItem = null, lastGrid = null, lastCtx = null;
  const outlineMats = {
    ok: new THREE.MeshBasicMaterial({ color: '#7fe08a', transparent: true, opacity: 0.95, depthTest: false, fog: false }),
    bad: new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.95, depthTest: false, fog: false }),
  };
  for (const mat of Object.values(outlineMats)) terrainify(mat, { none: true });
  function previewOutline(p, ctx) {
    const g = new THREE.Group();
    const mat = p.valid ? outlineMats.ok : outlineMats.bad;
    const c = ctx.cellToWorld(p.x, p.y);
    const x0 = c.x - 0.5, z0 = c.z - 0.5, y = ctx.baseY(p.anchor) + 0.03, t = 0.05;
    const bar = (w, d, x, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), mat); o.position.set(x, y, z); o.renderOrder = 999; g.add(o); };
    bar(p.w, t, x0 + p.w / 2, z0); bar(p.w, t, x0 + p.w / 2, z0 + p.h);
    bar(t, p.h, x0, z0 + p.h / 2); bar(t, p.h, x0 + p.w, z0 + p.h / 2);
    // An arrow just outside the front edge.
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 3).rotateX(Math.PI / 2), mat);
    arrow.renderOrder = 999;
    const [dx, dz] = [[0, -1], [1, 0], [0, 1], [-1, 0]][p.face];
    arrow.position.set(x0 + p.w / 2 + dx * (p.w / 2 + 0.3), y, z0 + p.h / 2 + dz * (p.h / 2 + 0.3));
    arrow.rotation.y = Math.atan2(dx, dz);
    g.add(arrow);
    g.traverse((o) => { o.raycast = () => {}; });
    return g;
  }
  function showPreview() {
    if (previewItem) { root.remove(previewItem.group); previewItem = null; }
    if (!preview || !lastCtx) return;
    if (!ready(preview.sub)) askFor(preview.sub);
    const group = new THREE.Group();
    let ticks = [];
    if (B[preview.sub]) {
      try {
        const built = placeFixed(preview.sub, preview.x, preview.y, preview.w, preview.h, preview.face, preview.flip, lastCtx.baseY(preview.anchor), lastCtx);
        built.g.traverse((o) => { o.raycast = () => {}; });
        group.add(built.g);
        ticks = built.ticks ?? [];
      } catch (e) { console.error('landmark preview', e); }
    }
    group.add(previewOutline(preview, lastCtx));
    root.add(group);
    previewItem = { group, ticks };
  }
  function setPreview(p) {
    const hideChanged = (preview?.hide ?? -1) !== (p?.hide ?? -1);
    preview = p;
    if (hideChanged && lastGrid) update(lastGrid, lastCtx); // show/hide the building being moved
    showPreview();
  }

  // A building's Blender model, fetched the first time a board has one; the code-built one stands there meanwhile.
  let gone = false;
  const asked = new Set();
  function askFor(sub) {
    if (asked.has(sub)) return;
    asked.add(sub);
    const model = ONLY_PIECES.has(sub) || FILL_PIECES[sub] ? Promise.resolve(true) : wantBuilding(sub);
    if (!model || typeof document === 'undefined') return;
    Promise.all([model, piecesFor(FILL_PIECES[sub] ?? NEEDS[sub] ?? [])]).then(([ok]) => {
      if (!ok || gone || !lastGrid) return;
      update(lastGrid, lastCtx);
      showPreview();
      onModel();
    });
  }

  // ctx: { visible, cellToWorld, baseY(i), deckY }
  function update(grid, ctx) {
    lastGrid = grid; lastCtx = ctx;
    const want = new Map();
    if (ctx.visible) {
      for (const [sub] of footprints) {
        if (!B[sub]) continue;
        for (const blk of grid.landmarkBlocks(sub)) {
          if (preview?.hide === blk.anchor && preview.sub === sub) continue; // picked up: shown as the preview
          const face = sub === 'wreckedCar' ? wreckedCarFace(grid, blk.x, blk.y, blk.face) : blk.face ?? autoFace(grid, blk.x, blk.y, blk.w, blk.h);
          const look = ctx.levels?.[sub];
          const modelled = ready(sub);
          if (!modelled) askFor(sub);
          // A landmark fitted to the ground is rebuilt when the ground under it (or round it) changes.
          const ground = FOLLOW_GROUND.has(sub) ? `:${terrainId()}:${groundSig(grid, blk)}` : '';
          want.set(`${sub}:${blk.anchor}${ground}:${blk.w}x${blk.h}:${face}:${+blk.flip}${modelled ? ':M' : ''}${look ? `:L${look.level}${look.damaged ? 'd' : ''}` : ''}`, () => placeFixed(sub, blk.x, blk.y, blk.w, blk.h, face, blk.flip, ctx.baseY(blk.anchor), ctx));
        }
      }
      // Fill landmarks, cell by cell.
      const regionFirst = new Map();
      grid.cells.forEach((c, i) => {
        if (!fills.includes(c.sub)) return;
        const { x, y } = grid.coords(i);
        const same = (dx, dy) => grid.inBounds(x + dx, y + dy) && grid.cells[grid.index(x + dx, y + dy)].sub === c.sub;
        const nb = { n: same(0, -1), e: same(1, 0), s: same(0, 1), w: same(-1, 0) };
        // First cell of its connected area (lowest index) carries the signs.
        if (!regionFirst.has(i)) {
          const seen = [i], set = new Set([i]);
          for (let q = 0; q < seen.length; q++) {
            const p = grid.coords(seen[q]);
            for (const [dx, dy] of FACES) {
              const nx = p.x + dx, ny = p.y + dy;
              if (!grid.inBounds(nx, ny)) continue;
              const j = grid.index(nx, ny);
              if (!set.has(j) && grid.cells[j].sub === c.sub) { set.add(j); seen.push(j); }
            }
          }
          const first = Math.min(...seen);
          for (const j of seen) regionFirst.set(j, first);
        }
        // Face the road, or away from the rest of the area.
        let face = 2;
        for (const f of [2, 0, 1, 3]) { const [dx, dy] = FACES[f]; if (grid.inBounds(x + dx, y + dy) && ROAD(grid.cells[grid.index(x + dx, y + dy)])) { face = f; break; } }
        if (face === 2 && nb.s && c.sub === 'motel') face = !nb.n ? 0 : 2;
        const made = fillReady(c.sub);
        if (!made && FILL_PIECES[c.sub]) askFor(c.sub);
        const key = `${c.sub}:${i}:${face}:${+nb.n}${+nb.e}${+nb.s}${+nb.w}:${regionFirst.get(i) === i ? 1 : 0}${made ? ':M' : ''}`;
        want.set(key, () => {
          const built = (made ? FP : F)[c.sub]({ ...nb, first: regionFirst.get(i) === i, face, k: i, at: grid.coords(i), rnd: rng(i + 17) });
          const p = ctx.cellToWorld(x, y);
          built.g.position.set(p.x, c.sub === 'dock' || c.sub === 'seaStack' ? ctx.deckY : ctx.baseY(i), p.z);
          // Fences and stacks use the grid's sides; buildings turn to their face.
          if (!['junkyard', 'quarantine', 'logDeck', 'clearCut', 'dock', 'seaStack'].includes(c.sub)) built.g.rotation.y = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][face];
          return built;
        });
      });
    }
    for (const [key, it] of items) if (!want.has(key)) { root.remove(it.group); items.delete(key); }
    for (const [key, make] of want) {
      if (items.has(key)) continue;
      let built;
      try { built = make(); } catch (e) { console.error('landmark', key, e); continue; }
      built.g.traverse((o) => { o.raycast = () => {}; });
      root.add(built.g);
      const ticks = built.ticks ?? [];
      items.set(key, { group: built.g, ticks, casters: ticks.length ? casterParts(built.g) : [], sig: null });
    }
  }

  // Animated buildings: the parts that hold something casting a shadow (a
  // swing, a merry-go-round). When one of them moves the shadow map needs a
  // redraw (src/app/loop.js); flickering signs and glowing bits don't count.
  function casterParts(g) {
    const out = [];
    g.traverse((o) => {
      if (o === g) return;
      let casts = false;
      o.traverse((c) => { if (c.isMesh && c.castShadow) casts = true; });
      if (casts) out.push(o);
    });
    return out;
  }
  const signature = (parts) => parts.reduce((s, o, k) => s + (k + 1) * (o.position.x + o.position.y * 3 + o.position.z * 5
    + o.rotation.x * 7 + o.rotation.y * 11 + o.rotation.z * 13 + o.scale.x * 17 + (o.visible ? 19 : 0)), 0);
  // Where shadow-casting parts moved since the last call: [{ x, z }].
  function movedCasters() {
    const out = [];
    for (const [, it] of items) {
      if (!it.casters.length) continue;
      const sig = signature(it.casters);
      if (it.sig !== null && sig !== it.sig) out.push({ x: it.group.position.x, z: it.group.position.z });
      it.sig = sig;
    }
    return out;
  }

  function tick(t) {
    for (const [, it] of items) for (const f of it.ticks) f(t);
    if (previewItem) {
      for (const f of previewItem.ticks) f(t);
      const k = 0.6 + 0.4 * Math.sin(t * 5);
      outlineMats.ok.opacity = outlineMats.bad.opacity = k;
    }
  }
  function clear() { gone = true; parent.remove(root); }
  return { update, tick, clear, setPreview, movedCasters, setVisible: (v) => { root.visible = v; } };
}

export const LANDMARK_GROUND = Object.fromEntries(Object.entries(LANDMARK_SUBS).map(([s, d]) => [s, d.ground]));
void AREAS;
