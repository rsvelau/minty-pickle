// What comes to the town by road, by air or on foot in the plain Events, and what stays on the board after
// (docs/EVENT_SCENES.md): the Police Cruiser and the Rescue Helicopter (tools/blender/make_cruiser.py's parts), two
// volunteers with a stretcher, the Safe House's lamp and sign, a trapdoor. Metres, facing +z.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { CRUISER_PROPS, HELICOPTER_PROPS, TOWN_PROPS } from './townSights.js';
import { EVENT_PROPS } from './eventSights.js';
import { fade, halo, poolOf, softBall } from './softLight.js';
import { LAMP, SIGN } from './townActs.js';

// Off the middle of the road, on its own side (metres); how big a trapdoor is drawn on the board (it has to be seen from above).
export const LANE = 2.0;
const HATCH = 1.5, WHEEL = 0.35, CREW = ['kowalski', 'brannigan'];     // (two of the town's sturdier people)

export function createVisits({ characters, terrainify, sound = () => {} }) {
  const flat = (col, more = {}) => { const x = new THREE.MeshBasicMaterial({ color: col, ...more }); terrainify(x, { bridge: true }); return x; };
  const glow = (geo, col, k = 0) => new THREE.Mesh(geo, flat(col, { transparent: true, opacity: k, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexColors: !!geo.attributes.color }));
  const part = (file, name) => { const o = characters.propPart(file, name); o?.scale.setScalar(1); return o; };
  const still = (root) => { root.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; }); return root; };
  const drop = (root) => root.traverse((o) => { if (o.material?.isMeshBasicMaterial) { o.material.dispose(); o.geometry.dispose(); } });

  // Null until its model is here, as all of these are.
  function car() {
    const shell = part(CRUISER_PROPS, 'shell');
    if (!shell) return null;
    const root = new THREE.Group(), body = new THREE.Group(), wheels = [];
    root.scale.setScalar(m(1)); root.add(body); body.add(shell);
    for (const x of [0.84, -0.84]) for (const z of [1.53, -1.61]) { const w = part(CRUISER_PROPS, 'tyre'), h = new THREE.Group(); h.position.set(x, WHEEL, z); if (x < 0) h.rotation.y = Math.PI; h.add(w); root.add(h); wheels.push({ w, s: Math.sign(x) }); }
    const lens = [0.69, -0.69].map((x) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.13), flat(0xfff0c0)); o.position.set(x, 0.68, 2.536); body.add(o); return o; });
    const beam = glow(fade(new THREE.CylinderGeometry(1.5, 0.5, 6, 18, 6, true).rotateX(Math.PI / 2).translate(0, 0, 3), (x, y, z) => (1 - z / 6) ** 1.5), 0xffe8b0, 0.16);
    beam.position.set(0, 0.7, 2.55); beam.rotation.x = 0.08; beam.scale.y = 0.55; body.add(beam);
    const bar = [[0.36, 0x3050ff], [-0.36, 0xff2820]].map(([x, col]) => { const lit = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.09, 0.17), flat(col)), ring = halo(glow(softBall(0.85), col), 0.85); lit.position.set(x, 1.535, -0.31); ring.position.copy(lit.position); body.add(lit, ring); return { lit, ring }; });
    still(root);
    let t = 0;
    return { root, moving: false,
      roll(d) { for (const { w, s } of wheels) w.rotation.x += (s * d) / WHEEL; },
      // Its lamps turn all night; its headlights only while it drives.
      tick(dt) { t += dt; beam.visible = this.moving; for (const l of lens) l.material.color.setHex(this.moving ? 0xfff0c0 : 0x5a5440); bar.forEach(({ lit, ring }, k) => { const on = Math.max(0, Math.sin(t * 6.5 + k * Math.PI)); lit.visible = on > 0.12; ring.material.opacity = 0.8 * on; }); body.rotation.x = this.brake ?? 0; },
      drop: () => drop(root) };
  }
  // `model`: whoever it lifts out, up the light on a line.
  function helicopter(model) {
    const hull = part(HELICOPTER_PROPS, 'hull');
    if (!hull) return null;
    const root = new THREE.Group(), body = new THREE.Group(), rotor = part(HELICOPTER_PROPS, 'rotor'), tail = part(HELICOPTER_PROPS, 'tailrotor');
    root.scale.setScalar(m(1)); root.add(body); body.add(hull, rotor, tail);
    rotor.position.y = 2.95; tail.position.set(0.12, 2.5, -4.85);
    const disc = glow(new THREE.CircleGeometry(4.1, 32).rotateX(-Math.PI / 2), 0x8a98a8, 0.08); disc.position.y = 3.02; body.add(disc);
    const beam = glow(fade(new THREE.CylinderGeometry(0.16, 1.9, 1, 24, 6, true).translate(0, -0.5, 0), (x, y) => (1 + y * 0.97) ** 1.3), 0xdfe8ff, 0.24), pool = glow(poolOf(2.2), 0xdfe8ff, 0.5);
    beam.position.set(0, 0.6, 1.88); root.add(beam, pool);
    const red = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), flat(0xff3020)); red.position.set(0, 0.55, 0); body.add(red);
    const them = model ? person(model, 'Carried') : null, line = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5).translate(0, -0.5, 0), flat(0x9aa0a8));
    line.visible = false; root.add(line);
    still(root);
    if (them) { them.root.scale.setScalar(1 / m(1)); them.root.visible = false; root.add(them.root); }
    let t = 0;
    return { root,
      // `k`: how far up the line they are, 0 to 1.
      lift(k, up, dt) {
        if (!them) return;
        const y = -up + (up - 0.6) * k * k * (3 - 2 * k);
        them.root.visible = line.visible = k > 0 && k < 1;
        them.root.position.set(0.25, y, 1.88); line.position.set(0.25, 0.9, 1.88); line.scale.y = Math.max(0.1, 0.9 - y - 1.2);
        them.ch.update(dt, {});
      },
      // `up`: metres it is off the ground; `lean`: nose down, going forward.
      set(up, lean) { beam.scale.y = up + 0.5; pool.position.set(0, -up + 0.06, 1.88); body.rotation.x = lean; },
      tick(dt) { t += dt; rotor.rotation.y = t * 26; tail.rotation.x = t * 40; red.visible = Math.sin(t * 7) > 0.2; body.position.y = 0.08 * Math.sin(t * 2.1); },
      drop() { them?.root.removeFromParent(); them?.ch.dispose(); drop(root); } };
  }
  // Someone else, as they are, in cells: { root, ch }.
  function person(model, clip) {
    const ch = characters.make(`inv:${model}`);
    if (!ch) return null;
    const root = new THREE.Group();
    root.add(ch.root);
    if (clip) ch.play(clip);
    return { root, ch };
  }
  const crewReady = (model) => [...CREW, model].every((n) => !n || characters.has(`inv:${n}`));
  // Two volunteers and a stretcher, whoever they've found (`model`) sitting up on it. The middle of it is the origin.
  function crew(model) {
    if (!crewReady(model)) return null;
    const root = new THREE.Group(), kit = new THREE.Group(), litter = part(TOWN_PROPS, 'stretcher'), pair = CREW.map((n, k) => { const p = person(n, 'Carry_Walk'); p.root.position.z = m(k ? -1.2 : 1.2); root.add(p.root); return p; });
    if (!litter) return null;
    kit.scale.setScalar(m(1)); kit.add(litter); litter.rotation.y = Math.PI; root.add(kit);
    for (const { ch } of pair) {
      const hat = part(EVENT_PROPS, 'helmet'), head = ch.aimBones.head;
      if (!hat || !head) continue;
      hat.rotation.y = Math.PI;
      const h = new THREE.Group(); h.add(hat); root.add(h);
      ch.hat = { h, head };
      h.scale.setScalar(m(1.04));
    }
    const rider = model ? person(model, 'Carried') : null, A = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Quaternion(), r = new THREE.Quaternion();
    if (rider) root.add(rider.root);
    still(kit);
    return { root,
      tick(dt, speed) {
        for (const { ch } of pair) { ch.update(dt, { moving: false, speed }); ch.root.updateMatrixWorld(true); }
        if (!pair[0].ch.oneShot && !pair[0].ch.busy()) for (const { ch } of pair) ch.play('Carry_Walk');
        root.updateMatrixWorld(true);
        // It hangs between their hands.
        let y = 0;
        for (const { ch } of pair) for (const s of ['R', 'L']) { ch.socket(`socket_hand_${s}`).getWorldPosition(A); y += root.worldToLocal(A).y / 4; }
        kit.position.y = y;
        if (rider) { rider.root.position.set(0, y, m(-0.42)); rider.ch.update(dt, {}); }
        for (const { ch } of pair) if (ch.hat) { const { h, head } = ch.hat; head.getWorldPosition(A); root.worldToLocal(A); head.getWorldQuaternion(q); root.getWorldQuaternion(r); B.set(0, 1, 0).applyQuaternion(q).applyQuaternion(r.clone().invert()); h.position.copy(A).addScaledVector(B, m(0.13)); h.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B); }
      },
      drop() { for (const { ch } of [...pair, ...(rider ? [rider] : [])]) ch.dispose(); } };
  }
  // The Safe House's lamp and sign, from where whoever hung them stood.
  function welcome(words) {
    const lamp = part(TOWN_PROPS, 'lantern'), sign = part(TOWN_PROPS, 'doorsign');
    if (!lamp || !sign) return null;
    const root = new THREE.Group(), flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), flat(0xffd890)), ring = halo(glow(softBall(0.5), 0xffb850, 0.4), 0.5), pool = glow(poolOf(1.6), 0xffb050, 0.28), board = new THREE.Group();
    root.scale.setScalar(m(1));
    lamp.position.copy(LAMP).x -= 0.32; lamp.rotation.y = Math.PI; flame.position.copy(lamp.position).y -= 0.27; ring.position.copy(flame.position); pool.position.set(lamp.position.x, 0.03, 0.05);
    board.position.copy(SIGN).x += 0.98; board.add(sign); if (words) board.add(words);
    root.add(lamp, board, flame, ring, pool);
    still(root);
    return { root, drop: () => drop(root) };
  }
  // The board's trapdoor: open on its ladder.
  function hatch() {
    const frame = part(TOWN_PROPS, 'trapframe'), lid = part(TOWN_PROPS, 'traplid');
    if (!frame) return null;
    const root = new THREE.Group(), h = new THREE.Group();
    root.scale.setScalar(m(HATCH));
    h.position.set(0, 0.07, 0.45); h.rotation.x = 1.95; h.add(lid);
    // The dark at its foot: without it, it seems to hang over a dark road.
    const foot = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 1.28).rotateX(-Math.PI / 2).translate(0, 0.006, 0), flat(0x000000, { transparent: true, opacity: 0.55, depthWrite: false }));
    root.add(foot, frame, h);
    return still(root);
  }
  return { car, helicopter, crew, crewReady, welcome, hatch, cast: CREW, sound };
}
