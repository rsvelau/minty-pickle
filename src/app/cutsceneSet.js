// Dressing the set for a cutscene (app/cutscene.js): the board's vehicles and street pieces near the scene's
// cameras, and in front of them, are hidden and a detailed copy of each (render/heroProps.js) stands in its place
// until the scene ends. The board draws these as instances (props.js, street.js) or as part of a landmark
// (landmarks.js, the wrecked car); their meshes are found by name. Home Base's ??? room altar (factoryProps.js
// `hbAltarStone`) gets the Blender close-up (props/altar-hero.glb), passed in loaded as `models['altar-hero']`, its
// glyphs pulsing (tick).
import * as THREE from 'three';
import { terrainHeight } from '../render/terrain.js';
import { makeHero, disposeHero } from '../render/heroProps.js';

// Board meshes (by name) whose near instances get a detailed copy, and the kind of copy.
const INSTANCED = { barricade: 'barricade', cone: 'cone', lampPost: 'lampPost', stopSign: 'stopSign' };
// The start space's van, in its parts (props.js): hidden when the scene brings its own van.
const START_VAN = ['van', 'vanLights', 'vanHazard', 'vanBeam', 'vanCone'];
const NEAR = 3.4;          // cells from a camera: near enough to swap (if in front of it)
const FIELD = 0.5;         // cos of the angle off the camera's line of sight still counted as in front (~60°)
const AT_LOOK = 1.2;       // cells from what a camera looks at: always swapped

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

// shots: [{ eye, look }] (world, Vector3), every camera the scene will use. `group`: where the copies go.
// Returns { pieces: [{ kind, holder, at }], tick(dt), undo() }.
export function dressSet(world, group, shots, { hideStartVan = false, models = {} } = {}) {
  const pieces = [];
  const undo = [];
  const near = (p) => shots.some(({ eye, look }) => {
    if (p.distanceTo(look) < AT_LOOK) return true;
    const d = p.clone().sub(eye), dist = d.length();
    if (dist > NEAR || dist < 1e-6) return dist < 1e-6;
    return d.normalize().dot(look.clone().sub(eye).normalize()) > FIELD;
  });
  const meshes = [];
  world.traverse((o) => { if (o !== group && (o.isInstancedMesh || o.name === 'wreckedCarBody' || o.name === 'hbAltarStone')) meshes.push(o); });
  const ticks = [];
  const byName = (name) => meshes.filter((o) => o.isInstancedMesh && o.name.split('@')[0] === name);
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3();
  // Hide instance i of mesh, to be put back afterwards.
  const hide = (mesh, i) => {
    const was = new THREE.Matrix4();
    mesh.getMatrixAt(i, was);
    mesh.setMatrixAt(i, ZERO);
    mesh.instanceMatrix.needsUpdate = true;
    undo.push(() => { mesh.setMatrixAt(i, was); mesh.instanceMatrix.needsUpdate = true; });
  };
  const worldOf = (mesh, i) => {
    mesh.updateWorldMatrix(true, false);
    mesh.getMatrixAt(i, m4);
    m4.premultiply(mesh.matrixWorld);
    m4.decompose(pos, quat, scl);
    return { at: pos.clone(), quat: quat.clone(), scale: scl.clone() };
  };

  // The lit globes, to tell a lit lamp from a dark one (and hide its board globe with it).
  const globes = [...byName('globeOn').map((mm) => [mm, true]), ...byName('globeOff').map((mm) => [mm, false])];
  for (const [name, kind] of Object.entries(INSTANCED)) {
    for (const mesh of byName(name)) {
      for (let i = 0; i < mesh.count; i++) {
        const w = worldOf(mesh, i);
        if (w.scale.lengthSq() < 1e-8) continue;
        const ground = w.at.clone().setY(w.at.y + terrainHeight(w.at.x, w.at.z));
        if (!near(ground)) continue;
        let lit = false;
        if (kind === 'lampPost') {
          for (const [gm, on] of globes) {
            for (let j = 0; j < gm.count; j++) {
              const g = worldOf(gm, j);
              if (g.scale.lengthSq() > 1e-8 && Math.hypot(g.at.x - w.at.x, g.at.z - w.at.z) < 0.02) { hide(gm, j); lit ||= on; }
            }
          }
        }
        hide(mesh, i);
        const hero = makeHero(kind, { lit });
        const holder = new THREE.Group();
        holder.position.copy(ground);
        holder.quaternion.copy(w.quat);
        holder.scale.copy(w.scale);
        holder.add(hero);
        group.add(holder);
        pieces.push({ kind, holder, at: ground });
      }
    }
  }
  // The wrecked car: its body is one mesh of the landmark; the copy goes beside it, in the same frame.
  for (const body of meshes.filter((o) => o.name === 'wreckedCarBody')) {
    const f = body.userData.carFrame;
    if (!f || !body.parent || !body.visible) continue;
    body.updateWorldMatrix(true, false);
    const centre = body.parent.localToWorld(new THREE.Vector3(f.x, 0, f.z));
    centre.y += terrainHeight(centre.x, centre.z);
    if (!near(centre)) continue;
    body.visible = false;
    undo.push(() => { body.visible = true; });
    const holder = new THREE.Group();
    holder.position.set(f.x, terrainHeight(centre.x, centre.z), f.z);
    holder.rotation.y = f.yaw;
    holder.add(makeHero('wreckedCar'));
    body.parent.add(holder);
    undo.push(() => body.parent?.remove(holder));
    pieces.push({ kind: 'wreckedCar', holder, at: centre });
  }
  // The altar: the stones and their glyph panel hidden, the close-up in their frame (its front, +X, to the bay's
  // front). The glyphs (its `glyph_glow`, drawn as glow) get their own material, breathing and flickering.
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  for (const stone of meshes.filter((o) => o.name === 'hbAltarStone')) {
    const f = stone.userData.altarFrame, hero = models['altar-hero'];
    if (!f || !hero || !stone.parent || !shown(stone)) continue;
    const centre = stone.parent.localToWorld(new THREE.Vector3(f.x, f.y, f.z));
    if (!near(centre)) continue;
    stone.visible = false;
    undo.push(() => { stone.visible = true; });
    const holder = new THREE.Group();
    holder.position.set(f.x, f.y, f.z);
    holder.rotation.y = f.yaw;
    holder.add(hero);
    stone.parent.add(holder);
    undo.push(() => holder.parent?.remove(holder));
    const glow = [];
    hero.traverse((o) => {
      if (!o.isMesh || !o.material?.isMeshBasicMaterial) return;
      o.material = o.material.clone();
      glow.push({ mat: o.material, base: o.material.color.clone() });
    });
    let t = 0;
    if (glow.length) ticks.push((dt) => {
      t += dt;
      const k = 0.72 + 0.22 * Math.sin(t * 1.7) + 0.06 * Math.sin(t * 13.1) * Math.sin(t * 3.3);
      for (const g of glow) g.mat.color.copy(g.base).multiplyScalar(k);
    });
    undo.push(() => glow.forEach((g) => g.mat.dispose()));
    pieces.push({ kind: 'altar', holder, at: centre });
  }
  if (hideStartVan) for (const name of START_VAN) for (const mesh of byName(name)) for (let i = 0; i < mesh.count; i++) hide(mesh, i);

  return {
    pieces,
    tick(dt) { for (const f of ticks) f(dt); },
    undo() {
      for (const u of undo.reverse()) u();
      for (const p of pieces) { p.holder.parent?.remove(p.holder); if (p.kind !== 'altar') disposeHero(p.holder); }   // (the altar's model shares its loaded template)
    },
  };
}
