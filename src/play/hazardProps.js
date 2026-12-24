// The Hazards as they lie on the board (docs/EVENT_SCENES.md): one object each, there all night. Its scene opens it.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { pitGeometry, pitMaterial } from '../render/pit.js';
import { HAZARD_PROPS } from './hazardSights.js';

export function createHazardProps({ characters, terrainify }) {
  const pits = new Map();
  let disc = null;
  const MAKE = {
    // A hole with its broken edge. open(k): 0 not there yet, 1 all of it.
    sinkhole(kind) {
      const rim = characters.propPart(HAZARD_PROPS, `rim${kind}`);
      if (!rim) return null;
      disc ??= pitGeometry();
      if (!pits.has(kind)) pits.set(kind, pitMaterial(kind, terrainify));
      const o = new THREE.Group(), pit = new THREE.Mesh(disc, pits.get(kind));
      rim.scale.setScalar(1);
      rim.traverse((n) => { if (n.isMesh) { n.material.polygonOffset = true; n.material.polygonOffsetFactor = n.material.polygonOffsetUnits = -3; } });   // (over the pit)
      pit.position.y = 0.012;
      pit.renderOrder = 14;                                   // (over the rings, lights and lit-up spaces painted on the ground)
      o.add(rim, pit);
      return { o, open: (k) => { o.visible = k > 0.01; const s = Math.max(0.01, k); rim.scale.set(s, Math.min(1, k * k), s); pit.scale.set(s, 1, s); } };
    },
  };
  // `at`: where its middle is; `size`: 1, or less where there isn't the room. null until its model is here.
  function make(id, kind, at, size = 1) {
    const h = MAKE[id]?.(kind);
    if (!h) return null;
    h.o.traverse((n) => { n.frustumCulled = false; n.raycast = () => {}; });      // (the terrain lifts it in the shader)
    const root = new THREE.Group();
    root.add(h.o);
    root.position.copy(at); root.scale.setScalar(m(1) * size);
    return { root, open: h.open, at, size };
  }
  return { make, real: (id) => id in MAKE };
}
