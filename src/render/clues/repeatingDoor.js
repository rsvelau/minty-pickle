// LH A Doorway That Repeats (redesigned 2026-12-31). The door stands open on the same room again, and whoever looks in is in there, their
// back turned, looking in at the next. It is no picture: the room is drawn again from as far behind the camera as the rooms are apart,
// once for each room deep, so what is in there is whatever is out here, doing what it does.
// Beat: the last room of them goes dark a moment, and comes back.
//
// How it got there: nothing was brought; a way out of this room that comes back to it. The floor is worn from here to the door by
// somebody who kept trying. No glow, no colours: it is the ordinary room, only each one a little darker and further gone.
// A locked door stays shut (the rules): a panel of it is split out, and the same is seen through the hole.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const WIDE = 1.176, HIGH = 2.058, HALF_T = 0.105, RAILS = [0.617, 1.441], KNOB = [1.06, 0.995];
export const APART = 4.2, ROOMS = 3;      // metres from one doorway to the next; how many are drawn (past them it is dark)
// A panel split out of a locked one, along its grain: metres from its middle.
const HOLE = { x: 0.06, y: 1.1, w: 0.4, h: 0.56 }, SPLIT = [[-0.13, -0.17], [-0.115, -0.25], [-0.085, -0.19], [-0.06, -0.275], [-0.03, -0.2], [0.0, -0.23], [0.035, -0.15], [0.06, -0.26], [0.1, -0.17], [0.125, -0.2], [0.15, -0.06], [0.14, 0.05], [0.16, 0.14], [0.13, 0.13], [0.115, 0.24], [0.085, 0.15], [0.055, 0.2], [0.03, 0.275], [0.0, 0.18], [-0.035, 0.22], [-0.055, 0.13], [-0.09, 0.2], [-0.12, 0.1], [-0.15, 0.06], [-0.14, -0.05]];
const OPEN = { x: 0, y: HIGH / 2 + 0.04, w: 1.22, h: HIGH + 0.08 };

// What the rooms are drawn into, the nearest first: shared, since each is used as soon as it's drawn.
let into = null, owner = null, busy = false;
const targets = () => (into ??= Array.from({ length: ROOMS }, (_, i) => new THREE.WebGLRenderTarget(i ? 256 : 512, i ? 448 : 896, { type: THREE.HalfFloatType, samples: i ? 0 : 2 })));
const eye = new THREE.PerspectiveCamera(), frame = new THREE.Matrix4(), inv = new THREE.Matrix4(), at = new THREE.Vector3(), pos = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), tint = new THREE.Color();

// Where the camera of the `n`th room stands (n from 1), in the doorway's frame, and its view: exactly the doorway of the room it
// looks into, which is also as near as it sees. `at`: the real camera there; `win`: {x, y, w, h, z} of the opening.
export function roomView(n, at, win, out = {}) {
  const near = at.z - win.z + (n - 1) * APART;
  return Object.assign(out, { x: at.x, y: at.y, z: at.z + n * APART, near, left: win.x - win.w / 2 - at.x, right: win.x + win.w / 2 - at.x, top: win.y + win.h / 2 - at.y, bottom: win.y - win.h / 2 - at.y });
}

const SHADE = {
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vAt; uniform sampler2D uRoom; uniform float uLight, uDeep, uHole;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float fbm(vec2 p) { return .5 * n(p) + .27 * n(p * 2.1 + 7.) + .15 * n(p * 4.3 + 3.) + .08 * n(p * 9.1); }
void main() {
  vec2 m = vAt * vec2(1.22, 2.08); float rag = fbm(vAt * 7.);
  vec3 c = uDeep > float(${ROOMS}) + .5 ? vec3(0.) : texture2D(uRoom, vAt).rgb;
  float grey = dot(c, vec3(.3, .59, .11)), worn = min(1., (uDeep - 1.) * .4 + .14);
  c = mix(c, vec3(grey) * vec3(.86, 1., .93), worn);                                  // the colour going out of it
  float edge = min(min(m.x, 1.22 - m.x), 2.08 - m.y);
  c *= 1. - (.25 + .5 * worn) * smoothstep(.34, .0, edge + .5 * (rag - .5)) * (1. - uHole);     // and the damp coming in from its frame
  gl_FragColor = vec4(max(vec3(0.), c * uLight), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

function opening(win, hole) {
  const uniforms = { uRoom: { value: null }, uLight: { value: 0 }, uDeep: { value: 1 }, uHole: { value: hole ? 1 : 0 } };
  const geo = hole ? new THREE.ShapeGeometry(new THREE.Shape(SPLIT.map(([x, y]) => new THREE.Vector2(x, y)))) : new THREE.PlaneGeometry(win.w, win.h);
  if (hole) { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / win.w + 0.5, p.getY(i) / win.h + 0.5); }
  const o = new THREE.Mesh(geo.translate(win.x, win.y, win.z), new THREE.ShaderMaterial({ ...SHADE, uniforms }));
  const lights = [1, 1, 1]; let last = '', still = 0, since = 99;
  o.raycast = () => {}; o.userData.lights = lights; o.userData.rooms = o.userData.most = 2;
  const nth = (n) => { const uniforms = o.material.uniforms; uniforms.uDeep.value = n; uniforms.uRoom.value = n <= o.userData.rooms ? targets()[n - 1].texture : null; uniforms.uLight.value = n <= o.userData.rooms ? lights[n - 1] * 1.12 : 0; };
  o.onBeforeRender = (renderer, scene, camera) => {
    if (busy) return;
    o.userData.rooms = o.userData.most - (renderer.shadowMap.enabled ? 0 : 1);      // (a room fewer on a slow device)
    o.matrixWorld.decompose(pos, turn, size); const unit = size.x, tall = size.y / size.x; frame.compose(pos, turn, one.setScalar(unit)); inv.copy(frame).invert();      // (in metres, whatever the board's unit)
    at.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv);
    const flat = { ...win, y: win.y * tall, h: win.h * tall }, rooms = o.userData.rooms;
    if (at.z - win.z < 0.06) return;      // (from behind it there is nothing to see)
    // (Each room is most of the town drawn again: on the board, only every other frame, and a still view only now and then.)
    const key = at.toArray().map((x) => x.toFixed(3)).join(); still = key === last ? still + 1 : 0; last = key; since = owner === o ? since + 1 : 99; owner = o;
    if (since < (o.userData.live ? 1 : still ? 10 : 2)) { nth(1); return; }
    since = 0; const was = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate, clear = renderer.getClearAlpha(), fresh = renderer.autoClear; renderer.getClearColor(tint);
    busy = true; renderer.shadowMap.autoUpdate = false; renderer.autoClear = true;
    try {
      for (let n = rooms; n >= 1; n--) {
        nth(n + 1);
        const v = roomView(n, at, flat); eye.layers.mask = camera.layers.mask; eye.matrixAutoUpdate = false;
        eye.matrix.makeRotationFromQuaternion(turn).setPosition(pos.set(v.x, v.y, v.z).applyMatrix4(frame)); eye.matrixWorldNeedsUpdate = true; eye.near = v.near * unit; eye.far = (v.near + 24) * unit;
        eye.projectionMatrix.makePerspective(v.left * unit, v.right * unit, v.top * unit, v.bottom * unit, eye.near, eye.far); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
        renderer.setRenderTarget(targets()[n - 1]); renderer.render(scene, eye);
      }
    } finally { busy = false; renderer.shadowMap.autoUpdate = auto; renderer.autoClear = fresh; renderer.setClearColor(tint, clear); renderer.setRenderTarget(was); }
    nth(1); o.material.uniformsNeedUpdate = true;
  };
  return o;
}

export const repeatingDoor = {
  on: 'door',
  clears: () => [[0, 0.6, 0.8], [0, 1.5, 0.8], [0.4, 2.4, 0.7], [-0.6, 0.9, 0.6], [0, 3.2, 0.6]],
  paint(g, r) {      // worn from the room to the door, by going there again and again
    for (let i = 0; i < 70; i++) { const y = 20 + 190 * (i / 70), x = 128 + 9 * Math.sin(y * 0.03) + (r() - 0.5) * (18 + y * 0.12), a = 0.075 * (1 - y / 260); const q = g.createRadialGradient(x, y, 0, x, y, 13); q.addColorStop(0, `rgba(${i % 3 ? '150,132,104' : '12,9,7'},${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - 13, y - 13, 26, 26); }
    for (let i = 0; i < 26; i++) { const y = 24 + r() * 120, x = 128 + (r() - 0.5) * 34; g.strokeStyle = `rgba(14,10,8,${0.12 + 0.2 * r()})`; g.lineWidth = 0.6 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 7, y + 5 + r() * 10); g.stroke(); }
  },
  prop(k, P, c) {
    const locked = c.edge === 'lockedDoor'; c.ownLeaf = true;
    const swung = k.group(c.wall), wood = new THREE.MeshLambertMaterial({ color: '#8a5a34', emissive: '#2e1a0c' }), dark = new THREE.MeshLambertMaterial({ color: '#2e2118', emissive: '#0c0705' }), brass = new THREE.MeshLambertMaterial({ color: '#d8a838', emissive: '#4a3408' });
    swung.position.x = -0.6;
    const box = (m, x, y, z, w, h, d) => { const o = k.add(swung, new THREE.BoxGeometry(w, h, d), m, x, y, z); o.castShadow = o.receiveShadow = true; return o; };
    const slab = box(wood, WIDE / 2, HIGH / 2, 0, WIDE, HIGH, HALF_T * 2);
    k.add(swung, mergeGeometries(RAILS.map((y) => new THREE.BoxGeometry(WIDE * 0.9, 0.07, HALF_T * 2 + 0.044).translate(WIDE / 2, y, 0))), dark);
    if (!locked) box(brass, KNOB[0], KNOB[1], 0, 0.09, 0.09, 0.385);
    const win = locked ? { ...HOLE, z: HALF_T + 0.004 } : { ...OPEN, z: -0.13 };
    const door = opening(win, locked); c.wall.add(door);
    if (locked) {      // the wood torn round it: pale splinters, long up and down, and darker where it broke deepest
      const torn = (col, out, z, k1) => { const pts = SPLIT.flatMap(([x, y], i) => { const [nx, ny] = SPLIT[(i + 1) % SPLIT.length], q = out * (0.5 + 0.9 * Math.abs(Math.sin(i * k1 + 1))); return [[x + Math.sign(x) * 0.012 * out, y + Math.sign(y) * 0.035 * q], [(x + nx) / 2 + Math.sign(x) * 0.02 * out, (y + ny) / 2 + Math.sign(y) * 0.12 * q]]; }).map(([x, y]) => new THREE.Vector2(x, y)); k.add(c.wall, new THREE.ShapeGeometry(new THREE.Shape(pts)), new THREE.MeshLambertMaterial({ color: col, emissive: new THREE.Color(col).multiplyScalar(0.12), side: THREE.DoubleSide }), HOLE.x, HOLE.y, HALF_T + z).castShadow = false; };
      torn('#a98a5e', 1.0, 0.0015, 2.7); torn('#5a4128', 0.45, 0.003, 4.1);
    }
    // (For whoever finds it, metres from the middle of the doorway: x across it, y up, z into the room.)
    const show = c.show = { beat: null, frame: 'wall', hand: locked ? [0.4, 1.0] : [0.46, 1.0], out: 0, open: 0, lights: [1, 1, 1], torch: 0, shake: 0, zoom: 0, close: null, locked, KNOB, WIDE, swing: 1.8,
      beyond: locked ? { at: [HOLE.x, HOLE.y, 0.1], from: [HOLE.x - 0.05, HOLE.y + 0.06, 0.8] } : { at: [0.08, 1.06, 0], from: [-0.28, 1.5, 3.25] } };
    let shut = null;
    return (t) => {
      const own = show.beat === null;
      if (!own) shut = t;
      // Shut on it, it doesn't stay shut.
      const back = shut === null ? 1 : Math.min(1, Math.max(0, (t - shut - 1.2) / 5)), ease = back * back * (3 - 2 * back);
      swung.rotation.y = -(locked ? 0 : own ? show.swing * ease : show.open); swung.visible = c.leaf?.visible !== false;
      door.visible = swung.visible && (locked || -swung.rotation.y > 0.01);
      const w = t % 13, L = door.userData.lights; if (own) { L[0] = 1; L[1] = w > 9 && w < 10.6 ? 0.04 : 1; L[2] = 1; } else show.lights.forEach((q, i) => { L[i] = q; });
      door.userData.live = !own; door.userData.most = own ? 2 : ROOMS;
      slab.material.emissive.set('#2e1a0c').multiplyScalar(1 + 2.2 * (own ? 0 : show.torch));
    };
  },
};
