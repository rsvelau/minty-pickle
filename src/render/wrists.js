// The investigators' wrists (designer, 2026-12-31: their hands were always bent). A hand has no finger joints, and what it holds lies at
// right angles to the fingers; so a clip that points a flashlight ahead turns the whole hand 90 degrees across the forearm. No wrist goes
// that way. After the clips have posed them, a hand is brought back to what a wrist can do; what it turns about the arm's length is shared
// with the forearm, as in an arm; and what it holds goes on pointing where the clip had it (the socket is turned back by as much).
import * as THREE from 'three';

const RAD = Math.PI / 180;
// As far as it goes, in degrees: towards the thumb, the little finger, the palm, the back of the hand (a palm put flat to a wall).
export const WRIST = { thumb: 14, little: 24, palm: 45, back: 76, turn: 90 };
const SHARE = 0.6;               // of the turn, the forearm's part
const FREE = 0.55;               // below this much of its reach a bend is left as it is; above, it's eased in
const Y = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), axis = new THREE.Vector3(), thumbNow = new THREE.Vector3(), palmNow = new THREE.Vector3();
const swing = new THREE.Quaternion(), twist = new THREE.Quaternion(), was = new THREE.Quaternion(), arm = new THREE.Quaternion(), all = new THREE.Quaternion();

// `x` radians, no further than `most` degrees either way.
function ease(x, most) {
  const k = Math.abs(x) / (most * RAD);
  return k <= FREE ? x : Math.sign(x) * most * RAD * (FREE + (1 - FREE) * Math.tanh((k - FREE) / (1 - FREE)));
}

// The two hands of a model, or [] when it hasn't got them (`rest`: what the socket is turned by in the hand).
export function wristsOf(model) {
  return ['L', 'R'].flatMap((s) => {
    const hand = model.getObjectByName(`hand_${s}`), forearm = model.getObjectByName(`forearm_${s}`), socket = model.getObjectByName(`socket_hand_${s}`);
    if (!hand || !forearm || !socket || hand.parent !== forearm) return [];
    const rest = socket.quaternion.clone(), thumb = new THREE.Vector3(0, 1, 0).applyQuaternion(rest), palm = s === 'L' ? Y.clone().cross(thumb) : thumb.clone().cross(Y);
    return [{ hand, forearm, socket, rest, thumb, palm }];
  });
}

// Ease one hand. `save(bone)` is called before a bone the clips own is turned, so the caller can put it back before the next frame.
export function easeWrist({ hand, forearm, socket, rest, thumb, palm }, save) {
  save(hand); save(forearm);
  was.copy(hand.quaternion);
  dir.copy(Y).applyQuaternion(was);
  swing.setFromUnitVectors(Y, dir);
  twist.copy(swing).invert().multiply(was);
  // How far it is bent, and which way (the thumb is where the arm's own turn has it); each way as far as it goes.
  const bend = Math.acos(THREE.MathUtils.clamp(dir.y, -1, 1)), t = dir.dot(thumbNow.copy(thumb).applyQuaternion(twist)), p = dir.dot(palmNow.copy(palm).applyQuaternion(twist)), across = Math.hypot(t, p);
  if (across > 1e-5) {
    const a = ease(bend * t / across, t > 0 ? WRIST.thumb : WRIST.little), b = ease(bend * p / across, p > 0 ? WRIST.palm : WRIST.back), left = Math.hypot(a, b);
    dir.copy(thumbNow).multiplyScalar(a).addScaledVector(palmNow, b);
    if (left > 1e-5) swing.setFromAxisAngle(axis.crossVectors(Y, dir).normalize(), left);
  }
  // The turn about its own length: past what an arm can do it comes back round, so it never jumps from one side to the other.
  let turn = 2 * Math.atan2(twist.y, twist.w);
  if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
  const most = WRIST.turn * RAD, size = Math.abs(turn);
  if (size > most) turn = Math.sign(turn) * most * (Math.PI - size) / (Math.PI - most);
  arm.setFromAxisAngle(Y, turn * SHARE);
  forearm.quaternion.multiply(arm);
  // (In the forearm as it was: the same bend, and all of the turn.)
  all.copy(swing).multiply(twist.setFromAxisAngle(Y, turn));
  hand.quaternion.copy(arm).invert().multiply(all);
  socket.quaternion.copy(all).invert().multiply(was).multiply(rest);
}
