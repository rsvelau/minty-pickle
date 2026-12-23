// The props of an event scene, moved with the clip the investigator plays (docs/EVENT_SCENES.md). The words and the
// choice of sight are in eventSights.js, the clips in tools/blender/make_event_anims.py, the camera in play.js.
//
// The clip's events time it: `take` the loose thing goes to the right hand, `toss` it's flung away, `grab` both hands
// have the box, `hit` the box leaves them for the ground, where it spills.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { EVENT_PROPS, STAND_TOP, BOX } from './eventSights.js';

const AHEAD = 0.72;            // metres from the investigator to the middle of the stand
const LAND = [0.92, 0.3];     // where the box comes down (metres: to their left, ahead)
const TAIL = 0.7;              // seconds on the last pose before the scene ends
const G = 9.8;
const FLAT = new Set(['sheet', 'slip', 'shirt']);
// The words on each part: [width, height, centre y, distance from the middle to the face] in metres.
const WORDS = {
  box: [BOX.w * 0.86, BOX.h * 0.6, 0, BOX.d / 2 + 0.002],
  sheet: [0.19, 0.26, 0.115, 0.003], slip: [0.11, 0.15, 0.055, 0.003], shirt: [0.24, 0.24, 0.2, 0.0075],
  stall: [1.08, 0.4, 1.63, null], plinth: [0.6, 0.26, 0.52, null],
};
const INK = { stall: ['#ffd860', '#2a2620'], plinth: ['#35352f', '#8f8f8a'], box: ['#2a1c10', '#d8c8a0'], sheet: ['#a81c1c', '#e6dfcc'],
  slip: ['#1c2a4a', '#e6dfcc'], shirt: ['#f0e8d8', '#20242a'] };

// `terrainify`: the board's own (materials lifted with the ground). `group`: what the figures stand in.
export function createEventStage({ group, characters, terrainify, sound = () => {} }) {
  const mats = new Map();
  function wordsMat(text, kind) {
    const key = `${kind}|${text}`;
    if (mats.has(key)) return mats.get(key);
    const [w, h] = WORDS[kind], [ink, paper] = INK[kind];
    const c = document.createElement('canvas');
    c.width = 512; c.height = Math.round((512 * h) / w);
    const g = c.getContext('2d');
    g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height);
    if (kind === 'sheet' || kind === 'slip') {      // typed lines under the stamp
      g.fillStyle = '#a49c88';
      for (let y = 40; y < c.height - 30; y += 34) g.fillRect(36, y, c.width * (0.55 + 0.3 * Math.abs(Math.sin(y))), 7);
    }
    const lines = text.split('\n'), room = c.height * 0.84;
    let size = room / lines.length;
    g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    size *= Math.min(1, (c.width * 0.88) / widest);
    g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`;
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, k) => g.fillText(l, c.width / 2, c.height / 2 + (k - (lines.length - 1) / 2) * size));
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
    const mat = new THREE.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    terrainify(mat, { bridge: true });
    mats.set(key, mat);
    return mat;
  }
  // A part of the props with its words on both faces, in metres.
  function part(name, text) {
    const inner = characters.propPart(EVENT_PROPS, name);
    if (!inner) return null;
    const o = new THREE.Group();
    inner.scale.setScalar(1);
    o.add(inner);
    const kind = WORDS[name] ? name : ['shirts', 'cashbox'].includes(name) ? 'box' : null;
    if (text && kind) {
      const [w, h, y, off] = WORDS[kind], geo = new THREE.PlaneGeometry(w, h);
      // (z of each face: the stall's board and the stone aren't centred on their node)
      const faces = kind === 'stall' ? [[0.252, -1], [0.288, 1]] : kind === 'plinth' ? [[-0.232, -1], [0.232, 1]] : [[-off, -1], [off, 1]];
      for (const [z, way] of faces) {
        const p = new THREE.Mesh(geo, wordsMat(text, kind));
        p.position.set(0, y, z);
        p.rotation.y = way < 0 ? Math.PI : 0;
        if (kind === 'plinth') p.rotation.x = way < 0 ? 0.055 : -0.055;
        p.raycast = () => {};
        p.frustumCulled = false;                                   // (the terrain lifts it in the shader: culled where it isn't)
        o.add(p);
      }
    }
    return o;
  }

  // Set the scene in front of someone at `at` facing `yaw`. `ch` plays `clip`. Returns the scene, or null.
  function start({ ch, at, yaw, sight, clip }) {
    const stand = part(sight.stand, sight.words.sign), box = part(sight.box, sight.words.box);
    if (!stand || !box || !ch.has(clip)) { stand?.removeFromParent(); return null; }
    const root = new THREE.Group();
    root.position.copy(at); root.rotation.y = yaw; root.scale.setScalar(m(1));
    root.add(stand, box);
    stand.position.set(0, 0, AHEAD);
    const rest = new THREE.Vector3(0, STAND_TOP + BOX.h / 2, AHEAD - 0.08);
    box.position.copy(rest);
    group.add(root);

    const ev = ch.events[clip] ?? {}, hand = ch.socket('socket_hand_R'), left = ch.socket('socket_hand_L');
    const words = () => part(sight.loose, sight.words.loose);
    const flying = [];           // { o, p, v, spin, floor, t }
    let loose = null, done = {}, t = 0, over = false, grabbed = null, seed = 7;
    const rnd = (a, b) => { seed = (seed * 16807) % 2147483647; return a + ((seed % 10007) / 10007) * (b - a); };
    const inRoot = (bone, out) => { bone.getWorldPosition(out); return root.worldToLocal(out); };
    const A = new THREE.Vector3(), B = new THREE.Vector3();
    const once = (name, fn) => { if (!done[name] && ev[name] !== undefined && t >= ev[name]) { done[name] = true; fn(); } };
    const fling = (o, p, v, floor, spin, slow = 1) => { root.add(o); o.position.copy(p); flying.push({ o, v, floor, spin, slow, down: false }); };

    function spill(p) {
      sound('door-bash');
      const n = sight.loose === 'beer' ? 5 : sight.loose === 'shirt' ? 6 : 11;
      for (let k = 0; k < n; k++) {
        const o = words();
        const a = rnd(0, Math.PI * 2), r = rnd(0.4, 1.5);
        o.rotation.set(rnd(-2, 2), rnd(-3, 3), rnd(-2, 2));
        fling(o, new THREE.Vector3(p.x, 0.2, p.z), new THREE.Vector3(Math.cos(a) * r, rnd(1.4, 2.8), Math.sin(a) * r),
          sight.loose === 'beer' ? 0.032 : 0.006 + k * 0.0022, new THREE.Vector3(rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)), FLAT.has(sight.loose) ? 0.45 : 1);
      }
    }
    function tick(dt) {
      if (over) return;
      const os = ch.oneShot?.name === clip ? ch.oneShot : null;
      t = os ? Math.max(t, os.action.time) : t + dt;
      root.updateMatrixWorld(true);
      ch.root.updateMatrixWorld(true);
      once('take', () => {
        sound('card');
        loose = words();
        const h = new THREE.Group();
        h.add(loose);
        if (FLAT.has(sight.loose)) loose.rotation.y = -Math.PI / 4;     // its face to theirs
        hand.add(h);
        loose.userData.holder = h;
      });
      once('toss', () => {
        if (!loose) return;
        sound('throw');
        const h = loose.userData.holder;
        inRoot(h, A);
        h.removeFromParent();
        loose.rotation.set(0.4, 0.3, 1);
        fling(loose, A, new THREE.Vector3(-1.7, 1.0, 0.7), sight.loose === 'beer' ? 0.032 : 0.008, new THREE.Vector3(3, 5, 4), FLAT.has(sight.loose) ? 0.5 : 1);
        loose = null;
      });
      once('grab', () => { grabbed = t; });
      if (grabbed !== null && !done.hit) {
        inRoot(hand, A); inRoot(left, B);
        const mid = A.add(B).multiplyScalar(0.5), k = Math.min(1, (t - grabbed) / 0.14);
        box.position.lerpVectors(rest, mid, k);
        box.rotation.x = -k * Math.max(0, Math.min(0.7, (mid.y - 1.2) * 0.8));     // tips back over the head
      }
      once('hit', () => {
        sound('swing');
        const p = box.position, T = 0.26, floor = BOX.h / 2;       // (thrown, not dropped: there in a quarter of a second)
        box.userData.v = new THREE.Vector3((LAND[0] - p.x) / T, (floor - p.y) / T + (G * T) / 2, (LAND[1] - p.z) / T);
        box.userData.air = 0;
      });
      if (box.userData.v) {
        const v = box.userData.v;
        box.userData.air += dt;
        v.y -= G * dt;
        box.position.addScaledVector(v, dt);
        box.rotation.x += dt * 5; box.rotation.z -= dt * 2;
        if (box.position.y <= BOX.h / 2) {
          box.userData.v = null;
          box.position.y = BOX.d / 2;                              // on its side, open towards them
          box.rotation.set(Math.PI / 2, 0, 0.5);
          spill(box.position);
        }
      }
      for (const f of flying) {
        if (f.down) continue;
        f.v.y -= G * f.slow * dt;
        f.v.x *= 1 - 0.9 * dt; f.v.z *= 1 - 0.9 * dt;
        f.o.position.addScaledVector(f.v, dt);
        f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt;
        if (f.o.position.y <= f.floor) {
          f.down = true;
          f.o.position.y = f.floor;
          f.o.rotation.set(-Math.PI / 2, 0, f.o.rotation.y);       // flat on the ground, words up
        }
      }
      if (t >= ch.actions[clip].getClip().duration - 0.02) tail += dt;
      if (tail >= TAIL) stop();
    }
    let tail = 0;
    function stop() {
      if (over) return;
      over = true;
      loose?.userData.holder.removeFromParent();
      root.removeFromParent();
    }
    ch.play(clip);
    return { tick, stop, root, get over() { return over; }, get t() { return t; }, sight };
  }
  return { start, part };
}
