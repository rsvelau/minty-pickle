import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { easeWrist, wristsOf, WRIST } from '../src/render/wrists.js';

// A forearm, a hand and its socket, as every investigator's rig has them (the hand straight along the forearm at rest).
function arm(side) {
  const model = new THREE.Group(), forearm = new THREE.Bone(), hand = new THREE.Bone(), socket = new THREE.Bone(), s = side === 'L' ? 1 : -1;
  forearm.name = `forearm_${side}`; hand.name = `hand_${side}`; socket.name = `socket_hand_${side}`;
  socket.quaternion.set(0, 0.5 * s, -Math.SQRT1_2 * s, 0.5).normalize(); socket.position.y = 0.045;
  model.add(forearm); forearm.add(hand); hand.add(socket);
  forearm.quaternion.setFromEuler(new THREE.Euler(0.4, 0.2, -1.1));
  return { model, wrist: wristsOf(model)[0] };
}
const DEG = 180 / Math.PI, Y = new THREE.Vector3(0, 1, 0), world = (o) => { o.updateWorldMatrix(true, false); return o.getWorldQuaternion(new THREE.Quaternion()); };

test('a wrist goes no further than a wrist can, and what the hand holds points where the clip had it', () => {
  for (const side of ['L', 'R']) for (let k = 0; k < 400; k++) {
    const { wrist: w } = arm(side), n = (a) => Math.sin(k * a) ;
    w.hand.quaternion.set(n(1.7), n(2.9), n(4.3), n(0.6) + 0.2).normalize();
    const held = world(w.socket);
    easeWrist(w, () => {});
    assert.ok(world(w.socket).angleTo(held) < 1e-4, 'the socket has not turned');
    const d = Y.clone().applyQuaternion(w.hand.quaternion);
    assert.ok(Math.acos(Math.min(1, d.y)) * DEG <= Math.hypot(WRIST.back, WRIST.little) + 0.01, 'bent no further than it goes');
  }
});

test('a flashlight held out ahead no longer turns the hand across the arm; an easy hand is left alone', () => {
  const { wrist: w } = arm('L');
  // Ninety degrees over towards the little finger: what every flashlight clip has.
  w.hand.quaternion.setFromAxisAngle(new THREE.Vector3().crossVectors(Y, w.thumb).normalize(), -Math.PI / 2);
  easeWrist(w, () => {});
  assert.ok(Math.acos(Y.clone().applyQuaternion(w.hand.quaternion).y) * DEG <= WRIST.little + 0.01);
  const easy = arm('R').wrist;
  easy.hand.quaternion.setFromAxisAngle(new THREE.Vector3().crossVectors(Y, easy.palm).normalize(), 0.3);
  const was = world(easy.hand);
  easeWrist(easy, () => {});
  assert.ok(world(easy.hand).angleTo(was) < 1e-4);
});

test('the caller is given both bones to put back', () => {
  const { wrist: w } = arm('R'), saved = [];
  easeWrist(w, (b) => saved.push(b.name));
  assert.deepEqual(saved.sort(), ['forearm_R', 'hand_R']);
});
