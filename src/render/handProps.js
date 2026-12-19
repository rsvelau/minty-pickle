// Things the investigators hold (docs/BLENDER_ASSETS.md P1-D): the Blender revolver and flashlight, parented
// straight to the hand sockets every investigator rig has (docs/CHARACTER_RIGS.md, "Attachment points"), no extra
// turn: the model's +Z (glTF +Y) runs down the socket's Y, out of the barrel and the lens.
//
//   flashlight  socket_hand_L, always (the board's code-built beam starts at its lens: play/play.js)
//   revolver    socket_hand_R, only while a pistol clip plays (a pistol skill; the rescue's Aim_Pistol)
//
// giveHandProps(getProp, ch, ids) fetches the models through `getProp(id)` (a stage's prop(), or the board's
// characters: want('prop:<id>') then prop(id)) and hangs them on the Character. A model that isn't there is skipped:
// the hand stays empty, as before.
import * as THREE from 'three';

export const HAND_PROPS = {
  flashlight: { socket: 'socket_hand_L', when: null },
  revolver: { socket: 'socket_hand_R', when: /^(Aim_Pistol|Shoot_Pistol)$/ },
};

// Resolves { id: the model hung on the hand } for those that loaded.
export async function giveHandProps(getProp, ch, ids = Object.keys(HAND_PROPS)) {
  const out = {};
  if (!ch?.attach) return out;
  await Promise.all(ids.map(async (id) => {
    const spec = HAND_PROPS[id];
    if (!spec) return;
    const obj = await Promise.resolve(getProp(id)).catch(() => null);
    if (!obj) return;
    obj.scale.setScalar(1);                 // (the socket is inside the figure's metres already)
    obj.traverse((o) => { if (o.isMesh) o.castShadow = false; });   // too small to cast
    obj.name = `hand:${id}`;
    if (ch.attach(spec.socket, obj, { when: spec.when })) out[id] = obj;
  }));
  return out;
}

// How far along its +Y (three's axis down the barrel or out of the lens) a held model reaches, in metres: where the
// flashlight's lens is, for the code-built beam.
export function reachAlong(obj) {
  const box = new THREE.Box3();
  obj.updateMatrixWorld(true);
  const inv = obj.matrixWorld.clone().invert();
  obj.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    o.geometry.computeBoundingBox?.();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv);
    box.union(b);
  });
  return box.isEmpty() ? 0 : box.max.y;
}
