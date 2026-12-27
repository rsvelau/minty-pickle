// The cutscene player: plays a scene (play/cutscenes.js, in the format app/cutsceneSteps.js describes) on the
// board as it stands. The game's own figures are hidden and the scene's cast is built fresh (play.stage), the
// camera is the scene's, the menus fade away behind letterbox bars, and captions sit at the bottom.
//
//   const how = await playCutscene(scene, { holdBlack })   // 'done', 'skipped' or 'error'
//
// Skip (the button, or Esc) ends it at once. Afterwards the camera goes back where it was (unless the scene
// says end: 'stay') and the board's figures and menus come back. A scene that ends faded to black lifts the
// black as the board comes back, unless `holdBlack`: then it stays until liftCutsceneBlack() (the next
// screen loads behind it).
import * as THREE from 'three';
import { driveCamera, setDaylight, setSunPhase, setIndoor } from './loop.js';
import { ui } from './config.js';
import { sfx } from './sound.js';
import { markers, labelGroup, refreshMarkers } from '../render/board.js';
import { __set_camTween, camera, controls, renderer, scene as world, markShadows, setShadowReach, holdShadowsWhole } from '../render/scene.js';
import { terrainHeight } from '../render/terrain.js';
import { play } from '../play/playView.js';
import { cellAt } from '../game/tutorialNight.js';
import { m } from '../core/scale.js';
import { LINES } from '../play/cutsceneText.js';
import { sceneProblems, stepKind, stepOn, readingTime, ease, polyline, orbit } from './cutsceneSteps.js';
import { dressSet } from './cutsceneSet.js';
import { makeHero, initHeroes, disposeHero, heroPieces } from '../render/heroProps.js';
import { METERS_PER_CELL } from '../core/scale.js';
import { SOCKET_SCALE } from '../render/characters.js';

const CHEST = m(1.3);        // '@name' looks at their chest
const WALK = 1.4, RUN = 4.5; // m/s
const MAX_DT = 0.1;          // s: the most one frame moves a scene on (a hitch pauses rather than jumps)
const DRAG_REACH = 1.21;     // m: a rescuer's origin from the dragged one's, hands at his armpits (Drag_Pull + Dragged)
const LENS = 0.13;           // m: the flashlight's lens, up its axis from the grip (props/flashlight.glb)

let running = null;          // { skip, ended, cast, lights }
let black = null;            // the black layer held over after a scene (holdBlack)
export const cutsceneRunning = () => !!running;
export const cutsceneNow = () => running;   // (checking a scene: its cast and lights)

export function skipCutscene() { running?.skip(); }

export function liftCutsceneBlack(over = 0.6) {
  const el = black;
  black = null;
  if (!el) return;
  el.style.transition = `opacity ${over}s ease`;
  el.style.opacity = '0';
  setTimeout(() => el.remove(), over * 1000 + 50);
}

// The overlay: letterbox bars, a caption, the Skip button, the black and flash layers.
function buildOverlay() {
  const root = document.createElement('div');
  root.className = 'cutscene';
  root.innerHTML = `
    <div class="cs-bar cs-top"></div><div class="cs-bar cs-bottom"></div>
    <div class="cs-flash"></div>
    <div class="cs-caption" hidden><div class="cs-who"></div><div class="cs-line"></div><div class="cs-more" aria-hidden="true">Tap to go on ▸</div></div>
    <div class="cs-black"></div>
    <button type="button" class="cs-skip">Skip <span aria-hidden="true">▸▸</span></button>`;
  document.body.append(root);
  return {
    root,
    black: root.querySelector('.cs-black'),
    flash: root.querySelector('.cs-flash'),
    caption: root.querySelector('.cs-caption'),
    who: root.querySelector('.cs-who'),
    line: root.querySelector('.cs-line'),
    skip: root.querySelector('.cs-skip'),
  };
}

// `stage`: the board it plays on (play.stage, the hunt's board, by default; play/homeBoard.js stage at Home Base).
export async function playCutscene(def, { holdBlack = false, vars = {}, stage = play.stage } = {}) {
  if (running) { const old = running; old.skip(); await old.ended; }
  const grid = stage.grid;
  const S = stage.scale ?? 1;   // the stage's figure scale (Home Base draws people 1.7x)
  const problems = sceneProblems(def, { cellOk: (l) => cellAt(grid, l) >= 0, vars });
  if (problems.length) { console.warn(`Cutscene ${def?.id ?? '?'} can't play:\n  ${problems.join('\n  ')}`); return 'error'; }

  // --- taking over the screen ----------------------------------------------------------------------
  liftCutsceneBlack(0);
  const ov = buildOverlay();
  ov.black.style.opacity = '1';                 // black while the cast loads
  document.body.classList.add('cutscene-on');
  __set_camTween(null);
  play.holdCamera(true);
  controls.enabled = false;
  const saved = { pos: camera.position.clone(), target: controls.target.clone(), free: ui.freeCamera };
  ui.freeCamera = true;
  ui.hideMarkers = true;
  markers.setVisible(false);
  labelGroup.visible = false;
  stage.hideBoard(true);
  // Indoors: the sky's light turned down and the stage's own lamps dark (cutsceneSteps.js `indoor`).
  if (def.indoor != null) { setIndoor(def.indoor); stage.powerDown?.(true); }
  const group = new THREE.Group();
  world.add(group);

  // --- the clock: everything timed runs off the frames ---------------------------------------------
  let skipped = false, ended = false, ended_ = null;
  let abort;
  const aborted = new Promise((r) => { abort = r; });
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); skip(); } };
  function skip() { if (!skipped && !ended) { skipped = true; abort(); } }
  const tasks = new Set();                      // per-frame jobs: fn(dt) -> true when done
  const job = (fn) => new Promise((resolve) => {
    if (skipped) { resolve(); return; }
    const t = (dt) => { if (fn(dt)) { tasks.delete(t); resolve(); } };
    tasks.add(t);
  });
  const timer = (s) => { let left = s; return job((dt) => (left -= dt) <= 0); };
  const tween = (s, fn) => { let t = 0; if (!(s > 0)) { fn(1); return Promise.resolve(); } return job((dt) => { t += dt; fn(Math.min(1, t / s)); return t >= s; }); };

  // --- the cast --------------------------------------------------------------------------------------
  const cast = {};
  const lights = {};
  const unhide = [];                             // the stage's own pieces a model stands in for (shown again at the end)
  // Skip works from here on, while the cast loads too.
  ov.skip.addEventListener('click', skip);
  window.addEventListener('keydown', onKey, true);   // (the game's own Esc, the pause menu, stands aside: gameShell.js)
  running = { skip, cast, lights, ended: new Promise((r) => { ended_ = r; }) };
  // `at(name)`: where a cast member stands (now, or in the dry run that finds the cameras: below).
  const standing = (name) => cast[name].root.position.clone();
  const ground = (spot, at = standing) => {
    if (spot && typeof spot === 'object' && !Array.isArray(spot)) {
      return ground(spot.at, at).add(new THREE.Vector3(spot.dx ?? 0, spot.dy ?? 0, spot.dz ?? 0));
    }
    if (Array.isArray(spot)) return new THREE.Vector3(...spot);
    if (spot.startsWith('$')) return ground(vars[spot.slice(1)], at);   // given by whoever plays it (vars)
    if (spot.startsWith('@')) return at(spot.slice(1));
    if (spot.startsWith('#')) return stage.spot?.(spot.slice(1))?.clone() ?? new THREE.Vector3();   // a place the stage knows by name
    return stage.point(cellAt(grid, spot));
  };
  // Where the eye sees it: lifted by the terrain (the figures are, in the shader), a figure at its chest.
  const baseOf = (spot) => (typeof spot === 'string' ? (spot.startsWith('$') ? baseOf(vars[spot.slice(1)]) : spot) : spot && !Array.isArray(spot) ? baseOf(spot.at) : null);
  const view = (spot, at = standing) => {
    const p = ground(spot, at);
    const base = baseOf(spot);
    if (typeof base === 'string' && base.startsWith('@')) p.y += cast[base.slice(1)]?.prop ? m(1.2) : CHEST * S;
    p.y += terrainHeight(p.x, p.z, { bridge: true });
    return p;
  };
  const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);
  const turnBy = (a, b) => ((((b - a) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2)) - Math.PI;

  let set = null;
  const riders = [], aims = [];
  const shownNow = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  function rideLights() {
    for (const { l, anchor } of riders) {
      anchor.updateWorldMatrix(true, false);
      l.position.setFromMatrixPosition(anchor.matrixWorld);
      group.worldToLocal(l.position);
      l.intensity = shownNow(anchor) ? l.userData.power : 0;
    }
    for (const { l, a } of aims) {
      const r = a.root, f = new THREE.Vector3(Math.sin(r.rotation.y), 0, Math.cos(r.rotation.y));
      l.target.position.copy(r.position).addScaledVector(f, m(3.5) * S);
      l.target.position.y = r.position.y;
      l.target.updateMatrixWorld();
    }
  }
  // The warm-up (designer, 2026-12-20; docs/CUTSCENES.md): what a scene shows for the first time costs a hitch, its
  // shaders built and its models and textures sent to the graphics card in that frame (35 shaders and 123 models at
  // the rescue's first far cut, then the shadow shaders for the newly shadowed buildings). So, while the screen is
  // still black, the scene is drawn once, under the black, from every camera it will use (and from between
  // each two, for the camera's travels), with everything it will show made visible for the moment: the hidden cast,
  // the props held later, the glass. One shadow pass over the whole board builds every caster's shadow shader.
  async function warmUp(shots) {
    const shown = [], culled = [];
    group.traverse((o) => {
      if (!o.visible) { o.visible = true; shown.push(o); }
      if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; culled.push(o); }   // (the cast, wherever it starts)
    });
    // (Drawn to the page's own canvas, under the black: a render target builds other shaders, without the tone
    // mapping and colour space the screen's use, and the scene built them all again.)
    const eye = camera.clone(), was = renderer.getRenderTarget();
    const views = [];
    shots.forEach((s, k) => {
      if (k > 0) for (const u of [1 / 3, 2 / 3]) views.push({ eye: shots[k - 1].eye.clone().lerp(s.eye, u), look: shots[k - 1].look.clone().lerp(s.look, u) });
      views.push(s);
    });
    views.push({ eye: saved.pos, look: saved.target });   // (and the board's own camera, which the scene ends on)
    const draw = (v) => {
      eye.position.copy(v.eye);
      eye.up.set(0, 1, 0);
      eye.lookAt(v.look);
      eye.updateMatrixWorld();
      renderer.setRenderTarget(null);
      renderer.render(world, eye);
    };
    try {
      if (renderer.shadowMap.enabled) {
        holdShadowsWhole(true);
        renderer.shadowMap.needsUpdate = true;
        draw(views[0] ?? { eye: camera.position, look: controls.target });
      }
      for (const v of views) {
        if (skipped) break;
        draw(v);
        renderer.setRenderTarget(was);
        await new Promise((r) => requestAnimationFrame(r));   // (a frame between: the page stays alive)
      }
    } catch (e) { console.error(e); }
    renderer.setRenderTarget(was);
    holdShadowsWhole(false);
    markShadows();
    for (const o of shown) o.visible = false;
    for (const o of culled) o.frustumCulled = true;
  }
  // The cameras, found by playing the steps through without time: where each looks from and at.
  function dryRun() {
    const pos = Object.fromEntries(Object.entries(cast).map(([n, a]) => [n, a.root.position.clone()]));
    const at = (n) => pos[n].clone();
    const shots = [];
    const walk = (steps) => steps.forEach((st) => {
      if (!stepOn(st, vars)) return;
      const kind = stepKind(st);
      if (kind === 'together') walk(st.together);
      else if (kind === 'move') pos[st.move] = ground(st.path[st.path.length - 1], at);
      else if (kind === 'place') pos[st.place] = ground(st.at, at);
      else if (kind === 'cam') {
        const c = st.cam;
        const look = view(c.look, at);
        const eye = c.from !== undefined ? view(c.from, at) : (({ x, y, z }) => new THREE.Vector3(x, y, z))(orbit(look, c.yaw, c.pitch, c.dist));
        shots.push({ eye, look });
        // (A camera on someone who moves sees along their way too: their stops count as looked at.)
      }
    });
    walk(def.steps);
    return shots;
  }
  try {
    const entries = Object.entries(def.cast ?? {});
    initHeroes(renderer);
    await heroPieces();
    // A prop (the van) is a detailed set piece (render/heroProps.js), turned to face +z like the figures.
    const prop = (kind) => { const hero = makeHero(kind); const root = new THREE.Group(); hero.rotation.y = -Math.PI / 2; root.add(hero); return { root, ch: null, prop: hero }; };
    // A model (a Blender prop: the glass burst, the altar) faces +x in its file: turned to face +z like the figures.
    const model = async (c) => {
      const mdl = await stage.prop?.(c.model).catch?.(() => null) ?? null;
      const root = new THREE.Group(), turn = new THREE.Group();
      turn.rotation.y = -Math.PI / 2;
      if (mdl) turn.add(mdl);
      root.add(turn);
      root.scale.setScalar(c.scale ?? 1);
      if (c.replaces) { stage.hidePiece?.(c.replaces, true); unhide.push(c.replaces); }
      return { root, ch: null, model: mdl ?? turn };
    };
    const built = await Promise.all(entries.map(([, c], k) => (c.prop ? prop(c.prop) : c.model ? model(c) : stage.actor({ ...c, colour: k }))));
    entries.forEach(([name, c], k) => {
      const a = { ...built[k], moving: false, speed: 0, phase: 0, run: 0, fallen: 0, held: {}, gait: null };
      group.add(a.root);
      a.root.position.copy(ground(c.at));
      if (c.level != null) a.root.position.y = c.level;   // (a set piece at its own height: the factory's roof)
      cast[name] = a;
    });
    for (const [name, c] of entries) {
      const a = cast[name];
      if (c.face) a.root.rotation.y = yawTo(a.root.position, ground(c.face));
      a.root.visible = !c.hidden;
      // Already down (the scene opens after the fall): Death played to its end, or the figure tipped over.
      if (c.down) { if (a.ch?.die()) a.ch.update(30); else a.root.rotation.x = -Math.PI / 2; }
    }
    // Hand props (the revolver, the flashlight) on the sockets, each hidden until it's held (`holds`, grip steps).
    const each = (steps, fn) => steps.forEach((st) => { fn(st); if (st.together) each(st.together, fn); });
    const wanted = entries.map(([name, c]) => [name, Object.entries(c.holds ?? {})]);
    each(def.steps, (st) => { if (stepKind(st) === 'grip') for (const h of ['R', 'L']) if (st[h]) wanted.push([st.grip, [[h, st[h]]]]); });
    await Promise.all(wanted.flatMap(([name, list]) => list.map(async ([hand, id]) => {
      const a = cast[name], sock = a?.ch?.socket?.(`socket_hand_${hand}`);
      if (!sock || a.held[`${hand}:${id}`]) return;
      a.held[`${hand}:${id}`] = null;
      const mdl = await stage.prop?.(id).catch?.(() => null);
      if (!mdl) return;
      const holder = new THREE.Group();
      holder.scale.setScalar(SOCKET_SCALE);      // the socket is in metres, the model in cells
      holder.add(mdl);
      holder.visible = false;
      sock.add(holder);
      a.held[`${hand}:${id}`] = holder;
    })));
    for (const [name, c] of entries) for (const [hand, id] of Object.entries(c.holds ?? {})) if (cast[name].held[`${hand}:${id}`]) cast[name].held[`${hand}:${id}`].visible = true;
    // The scene's lights, made now (dark) while the screen is black: a new light makes every material
    // rebuild its shader, a hitch better taken here than mid-scene. A `beam`: a spotlight out of the flashlight's
    // lens (or the left hand's socket), along it.
    for (const [name, c] of entries) {
      if (!c.beam) continue;
      const a = cast[name], at = a.held['L:flashlight'] ?? a.ch?.socket?.('socket_hand_L');
      if (!at) continue;
      const l = new THREE.SpotLight('#fff1d0', 0, m(16), 0.32, 0.55, 1);
      const k = at === a.held['L:flashlight'] ? 1 : SOCKET_SCALE;   // (a holder counts in cells, a socket in metres)
      l.position.set(0, m(LENS) * k, 0);
      l.target.position.set(0, m(4) * k, 0);
      at.add(l, l.target);
      lights[`beam:${name}`] = l;
      // `beam: 'ahead'`: aimed along the way they face, a little down (walking, the hand swings; a light carried to
      // see the way by doesn't), not along the lens.
      if (c.beam === 'ahead') { at.remove(l.target); group.add(l.target); aims.push({ l, a }); }
    }
    each(def.steps, (st) => {
      if (stepKind(st) !== 'light' || lights[st.light]) return;
      const l = new THREE.PointLight(st.colour ?? '#ffd9a0', 0, st.reach ?? 4, 1);
      lights[st.light] = l;
      group.add(l);
    });
    // Lights riding on the cast (the van's headlights, a flashlight's beam) move to the scene's own group, where
    // they're always counted, and follow their spot each frame (rideLights), dark while it's hidden. Under a hidden
    // van they weren't counted, so the van appearing changed how many lights the scene has, and every material
    // and shadow shader on screen was rebuilt in that frame (the rescue's worst hitch, after the warm-up too:
    // the warm-up's shaders, built with the van shown, were thrown away as soon as it was hidden again).
    for (const [name, a] of Object.entries(cast)) {
      const found = [];
      a.root.traverse((o) => { if (o.isLight) found.push(o); });
      for (const l of found) {
        const anchor = new THREE.Object3D();
        anchor.position.copy(l.position);
        l.parent.add(anchor);
        l.parent.remove(l);
        group.add(l);
        l.userData.power = l.intensity;
        if (def.cast[name]?.shadows && l.isSpotLight) {   // (indoors: the van's headlights stop at the walls)
          l.castShadow = true;
          // (2048 over the beam's own reach: at 512 the figures' shadows on the wall were soft blurs)
          l.shadow.mapSize.set(2048, 2048);
          l.shadow.bias = -0.0004;
          l.shadow.camera.near = 0.1;
          l.shadow.camera.far = l.distance || 10;
        }
        riders.push({ l, anchor });
      }
    }
    rideLights();
    // Dress the set: the board's pieces near every camera the scene will use swapped for detailed copies.
    const shots = dryRun();
    set = dressSet(world, group, shots, { hideStartVan: Object.values(def.cast ?? {}).some((c) => c.prop === 'van') });
    await warmUp(shots);
  } catch (e) {
    console.error(e);
    finish('error');
    return 'error';
  }

  // --- the camera --------------------------------------------------------------------------------------
  // Its pose is a function (so it follows someone who moves): eye() and look() each frame.
  let shot = { eye: () => saved.pos.clone(), look: () => saved.target.clone() };
  let blend = null;                              // { from: {eye, look}, k, e }
  const poseOf = (c) => {
    if (c.from !== undefined) return { eye: () => view(c.from), look: () => view(c.look) };
    return { eye: () => { const l = view(c.look); const o = orbit(l, c.yaw, c.pitch, c.dist); return new THREE.Vector3(o.x, o.y, o.z); }, look: () => view(c.look) };
  };
  const placeCamera = () => {
    let eye = shot.eye(), look = shot.look();
    if (blend) {
      const k = ease(blend.ease, blend.k);
      eye = blend.eye.clone().lerp(eye, k);
      look = blend.look.clone().lerp(look, k);
    }
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(look);
    controls.target.copy(look);
  };

  // --- each frame ----------------------------------------------------------------------------------
  // Shadows (designer, 2026-12-20; render/scene.js setShadowReach): the moon's shadow map takes in only the ground
  // within SHADOW_REACH cells of the camera, not most of the board, and is redrawn every frame only while someone in
  // the cast moves or acts; otherwise SHADOW_IDLE_MS apart (breathing, falling glass). Before, it was redrawn whenever
  // a swing anywhere in its 50-70 cell window moved, and a walker's shadow kept up only by that chance.
  const SHADOW_REACH = 12, SHADOW_IDLE_MS = 100;
  setShadowReach(SHADOW_REACH);
  let last = null, lastShadow = 0;
  driveCamera((now) => {
    const dt = last === null ? 0 : Math.min(MAX_DT, (now - last) / 1000) / ((typeof window !== 'undefined' && window.__cutsceneSlow) || 1);   // (__cutsceneSlow: checking a moment frame by frame)
    last = now;
    for (const t of [...tasks]) t(dt);
    for (const a of Object.values(cast)) animate(a, dt);
    rideLights();
    placeCamera();
    const acting = Object.values(cast).some((a) => a.root.visible && (a.moving || a.air || a.ch?.busy?.()));
    if (acting || now - lastShadow > SHADOW_IDLE_MS) { markShadows(); lastShadow = now; }
  });
  // The street as drawn under a figure: a square's top (stage.point) can sit a hand above the road surface the board
  // draws, which a body lying on it shows (designer, 2026-12-18). Found by a ray down through the board (not the cast,
  // not what's hidden), near the square's top only (up a curb, not onto a car roof or an awning); cached on a fine grid.
  // (The asphalt and sidewalks are slabs a hand above the tiles, kept out of picking (render/street.js): a ray never
  // found them, so the figures stood on the tiles, a hand into the road (designer, 2026-12-20). They are marked
  // `userData.ground`, and tested below.)
  const surfaces = new Map(), ray = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0);
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // The board's tiles stand apart by a hairline (render/scene.js INSET): a ray down that gap finds the ground under
  // the tiles, and a figure crossing it dropped into it for a step (designer, 2026-12-20). So the highest of five
  // rays, the point and four around it, `GAP` apart: wider than half the gap, narrower than a step.
  const GAP = 0.06;
  // What a ray may stop on, listed once (and again whenever something is shown or hidden): the board's shown meshes
  // and the shown props, never a skinned figure, nor a glow; each instance of an instanced mesh on its own, and all of
  // it filed by board cell, so a ray tests only what stands in its own cell. Raycasting the whole scene instead tested
  // every figure on the board (posed on the CPU vertex by vertex) and thousands of board pieces, five rays a frame for
  // each walker: the cutscene fell to a few frames a second (designer, 2026-12-20).
  let pieces = null;
  const cells = new Map(), probe = new THREE.Mesh(), mat = new THREE.Matrix4();
  function groundPieces() {
    if (!pieces) {
      pieces = [];
      const add = (o) => {
        if (!o.isMesh || o.isSkinnedMesh || o.material?.blending === THREE.AdditiveBlending || !shown(o)) return;
        // (a mesh the board keeps out of picking is scenery, a fern or a lamp, unless it says it is ground: the street)
        const own = o.isInstancedMesh ? THREE.InstancedMesh.prototype.raycast : THREE.Mesh.prototype.raycast;
        if (o.raycast !== own && !o.userData.ground) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        if (o.isInstancedMesh) {
          for (let i = 0; i < o.count; i++) {
            o.getMatrixAt(i, mat);
            const world = mat.clone().premultiply(o.matrixWorld);
            pieces.push({ o, world, box: o.geometry.boundingBox.clone().applyMatrix4(world) });
          }
        } else pieces.push({ o, world: null, box: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) });
      };
      world.updateMatrixWorld();
      for (const o of world.children) if (o !== group) o.traverse(add);
      for (const c of Object.values(cast)) if (c.prop && c.root.visible) c.root.traverse(add);
    }
    return pieces;
  }
  function piecesIn(cx, cz) {
    const key = `${cx},${cz}`;
    if (!cells.has(key)) {
      cells.set(key, groundPieces().filter(({ box }) => box.max.x >= cx && box.min.x <= cx + 1 && box.max.z >= cz && box.min.z <= cz + 1)
        .sort((a, b) => b.box.max.y - a.box.max.y));   // (highest first: a ray stops looking below what it found)
    }
    return cells.get(key);
  }
  function clearGround() { surfaces.clear(); cells.clear(); pieces = null; }
  const from = new THREE.Vector3(), hits = [];
  function surfaceAt(x, z, top) {
    const key = `${Math.round(x * 40)},${Math.round(z * 40)}`;
    if (!surfaces.has(key)) {
      let best = null;
      for (const [dx, dz] of [[0, 0], [GAP, 0], [-GAP, 0], [0, GAP], [0, -GAP]]) {
        const px = x + dx, pz = z + dz, lo = top - m(1), hi = top + m(0.3);   // (up a curb or a dais step, not onto a bench)
        ray.set(from.set(px, top + 0.5, pz), DOWN);
        ray.far = 1;
        for (const { o, world: w, box } of piecesIn(Math.floor(px), Math.floor(pz))) {
          if (box.max.y < lo || (best !== null && box.max.y <= best)) break;
          if (box.min.y > top + 0.5 || px < box.min.x || px > box.max.x || pz < box.min.z || pz > box.max.z) continue;
          // (a flat sheet, the ground under the tiles, is its height: tens of thousands of triangles, tested one by one)
          if (!w && box.max.y - box.min.y < 1e-6) { if (box.max.y <= hi) best = box.max.y; continue; }
          hits.length = 0;
          if (w) { probe.geometry = o.geometry; probe.material = o.material; probe.matrixWorld.copy(w); probe.raycast(ray, hits); }
          else THREE.Mesh.prototype.raycast.call(o, ray, hits);
          for (const h of hits) {
            if (h.face && h.face.normal.y > 0.5 && h.point.y <= hi && h.point.y >= lo && (best === null || h.point.y > best)) best = h.point.y;
          }
        }
      }
      surfaces.set(key, best ?? top);
    }
    return surfaces.get(key);
  }
  function animate(a, dt) {
    if (a.model) return;                         // a still model (set where the scene puts it)
    if (!a.prop) a.root.position.y = surfaceAt(a.root.position.x, a.root.position.z, a.root.position.y) + (a.air ?? 0);   // (a move sets the path height each frame; `air`: a leap)
    if (a.prop) {
      a.prop.position.y = terrainHeight(a.root.position.x, a.root.position.z);
      if (!a.moving) a.prop.userData.hero?.settle?.(dt);
      return;
    }
    if (a.ch) { a.ch.update(dt, { moving: a.moving, speed: a.speed, gait: a.gait }); return; }
    const u = a.root.userData;
    if (!u?.limbs) return;                       // a code-built monster glides
    u.run += ((a.moving ? 1 : 0) - u.run) * Math.min(1, dt * 8);
    a.phase += dt * (a.speed || WALK) * 1.6 * Math.PI;
    const sw = Math.sin(a.phase) * u.run;
    u.limbs.legL.rotation.x = sw * 0.75;
    u.limbs.legR.rotation.x = -sw * 0.75;
    u.limbs.armL.rotation.x = -sw * 0.7;
    u.limbs.armR.rotation.x = -0.34 + 0.03 * sw;
    u.torso.position.y = Math.abs(Math.cos(a.phase)) * m(0.06) * u.run;
    u.torso.rotation.x = 0.12 * u.run;
  }

  // --- the steps -----------------------------------------------------------------------------------
  const captionWait = (st, text) => {
    if (Number.isFinite(st.for)) return timer(st.for);
    if (def.autoplay) return timer(readingTime(text));
    return new Promise((resolve) => {
      ov.caption.classList.add('waiting');
      const done = () => { ov.root.removeEventListener('click', onClick); window.removeEventListener('keydown', onKey); ov.caption.classList.remove('waiting'); resolve(); };
      const onClick = (e) => { if (!e.target.closest('.cs-skip')) done(); };
      const onKey = (e) => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); done(); } };
      setTimeout(() => { ov.root.addEventListener('click', onClick); window.addEventListener('keydown', onKey); }, 250);   // (not the tap that started it)
      aborted.then(done);
    });
  };
  const steps = {
    async cam(st) {
      const next = poseOf(st.cam);
      placeCamera();                             // (from where the last shot has it, even a cut this same frame)
      blend = st.over > 0 ? { eye: camera.position.clone(), look: controls.target.clone(), k: 0, ease: st.ease ?? 'inOut' } : null;
      shot = next;
      if (!blend) return;
      const b = blend;
      await tween(st.over, (k) => { b.k = k; });
      if (blend === b) blend = null;
    },
    async move(st) {
      const a = cast[st.move];
      const pts = [a.root.position.clone(), ...st.path.map((sp) => ground(sp))];
      const line = polyline(pts);
      a.speed = st.speed ?? (st.run ? RUN : WALK);
      a.gait = st.gait ?? null;                  // (a clip to move with: Stumble_Walk)
      const perSec = m(a.speed) * S;
      let d = 0, t = 0;
      a.moving = true;
      await job((dt) => {
        t += dt;
        d += perSec * dt * (st.stagger ? 0.55 + 0.45 * Math.abs(Math.sin(t * 2.1)) : 1);   // (a stagger lurches: fast, slow)
        a.prop?.userData.hero?.drive?.(perSec * dt * METERS_PER_CELL, a.speed, dt);
        const p = line.at(d);
        a.root.position.set(p.x, p.y, p.z);
        if (st.leap || st.lift) { const k = Math.min(1, d / line.total); a.air = m(st.leap ?? 0) * Math.sin(k * Math.PI) + m(st.lift ?? 0) * (1 - k); }
        if (st.stagger) { const sway = Math.sin(t * 2.1) * m(0.25) * S; a.root.position.x += p.dz * sway; a.root.position.z -= p.dx * sway; }
        if (p.dx || p.dz) a.root.rotation.y += turnBy(a.root.rotation.y, Math.atan2(p.dx, p.dz) + (st.backward ? Math.PI : 0)) * Math.min(1, dt * 10);
        return d >= line.total;
      });
      a.moving = false;
      a.speed = 0;
      a.air = 0;
      a.gait = null;
    },
    async face(st) {
      const a = cast[st.face];
      const from = a.root.rotation.y, by = turnBy(from, yawTo(a.root.position, ground(st.to)));
      await tween(st.over ?? 0.35, (k) => { a.root.rotation.y = from + by * ease('inOut', k); });
    },
    async place(st) {
      const a = cast[st.place];
      clearGround();                             // (what's under them may be a prop just shown: a cot)
      a.root.position.copy(ground(st.at));
      if (st.face) a.root.rotation.y = yawTo(a.root.position, ground(st.face));
    },
    async show(st) { cast[st.show].root.visible = true; clearGround(); },
    async hide(st) { cast[st.hide].root.visible = false; clearGround(); },
    async anim(st) {
      const a = cast[st.anim];
      const loops = a.ch?.loops?.(st.clip);
      const dur = a.ch?.play(st.clip) ?? 0;
      if (dur && loops) {                        // a held loop (an aim, lying in bed): on until the next clip
        if (st.speed > 0 && a.ch.oneShot) a.ch.oneShot.action.timeScale = st.speed;   // (a time lapse)
        return;
      }
      if (dur) { await timer(dur); return; }
      // A code-built figure: a lunge for an attack, a shudder for a hit.
      const body = a.root.userData.body ?? a.root.children[0] ?? a.root;
      const z0 = body.position.z;
      if (/hit/i.test(st.clip)) await tween(0.4, (k) => { body.position.x = Math.sin(k * Math.PI * 6) * m(0.08) * (1 - k); });
      else await tween(0.5, (k) => { body.position.z = z0 + Math.sin(k * Math.PI) * m(0.8); });
      body.position.x = 0;
      body.position.z = z0;
    },
    async die(st) {
      const a = cast[st.die];
      if (st.instant) { if (a.ch?.die()) a.ch.update(30); else a.root.rotation.x = -Math.PI / 2; return; }
      const dur = a.ch?.die() ?? 0;
      if (dur) { await timer(dur); return; }
      await tween(0.8, (k) => { a.root.rotation.x = -ease('in', k) * Math.PI / 2; });
    },
    async rise(st) {                              // up again after Death (or a tip-over)
      const a = cast[st.rise];
      if (a.ch) a.ch.revive(); else a.root.rotation.x = 0;
    },
    // Two (or one) drag a third along the path by the shoulders: they walk backward (Drag_Pull), the one dragged
    // slides head first on his back (Dragged: shoulders up in their hands, heels on the ground; or as Death left
    // him), all three turning together. One rescuer takes him under both arms; two take a shoulder each.
    async drag(st) {
      const a = cast[st.drag], by = (st.by ?? []).map((n) => cast[n]);
      const pts = [a.root.position.clone(), ...st.path.map((sp) => ground(sp))];
      const line = polyline(pts);
      const speed = st.speed ?? 1.1, perSec = m(speed) * S;
      const reach = m(st.reach ?? DRAG_REACH) * S;   // from his origin (his hips) to theirs, their hands at his armpits
      const side = m(by.length > 1 ? 0.26 : 0) * S;
      let d = 0, yaw = null;
      a.ch?.play('Dragged');
      for (const h of by) { h.moving = true; h.speed = speed; h.gait = 'Drag_Pull'; }
      await job((dt) => {
        d += perSec * dt;
        const p = line.at(d);
        if (p.dx || p.dz) {
          const want = Math.atan2(p.dx, p.dz);
          yaw = yaw === null ? want : yaw + turnBy(yaw, want) * Math.min(1, dt * 3);
        }
        if (yaw !== null) {
          a.root.position.set(p.x, p.y, p.z);
          a.root.rotation.y = yaw + Math.PI;        // he faces back the way they came: his head leads
          const fx = Math.sin(yaw), fz = Math.cos(yaw);
          by.forEach((h, k) => {
            const s = by.length === 1 ? 0 : k === 0 ? -1 : 1;
            h.root.position.set(p.x + fx * reach + fz * side * s, p.y, p.z + fz * reach - fx * side * s);
            h.root.rotation.y = yaw + Math.PI;      // facing him, walking backward
          });
        }
        return d >= line.total;
      });
      for (const h of by) { h.moving = false; h.speed = 0; h.gait = null; }
    },
    // A hand prop into a hand (or put away: null).
    async grip(st) {
      const a = cast[st.grip];
      for (const hand of ['R', 'L']) {
        if (!Object.hasOwn(st, hand)) continue;
        for (const [key, holder] of Object.entries(a.held)) if (holder && key.startsWith(`${hand}:`)) holder.visible = false;
        if (st[hand] && a.held[`${hand}:${st[hand]}`]) a.held[`${hand}:${st[hand]}`].visible = true;
      }
    },
    // A model's pieces burst out along its front (+x in the file: the shards of the glass burst), tumble and fall to
    // the ground `drop` metres below its origin; what isn't a shard (the remnant) stays.
    async shatter(st) {
      const a = cast[st.shatter];
      const shards = [];
      a.model.traverse((o) => { if (/^shard_/.test(o.name) && !shards.some((s) => s.o === o.parent)) shards.push({ o }); });
      const speed = st.speed ?? 5, floor = -(st.drop ?? 1.3);
      let seed = 7;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (const s of shards) {
        const p = s.o.position;
        s.v = new THREE.Vector3(speed * (0.6 + 0.6 * rnd()), 0.6 + 2.2 * rnd() + p.y * 1.5, p.z * 1.8 + (rnd() - 0.5) * 1.2);
        s.axis = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
        s.spin = 6 + 14 * rnd();
        s.down = false;
      }
      const q = new THREE.Quaternion(), flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
      let t = 0;
      await job((dt) => {
        t += dt;
        for (const s of shards) {
          if (s.down) continue;
          s.v.y -= 9.8 * dt;
          s.o.position.addScaledVector(s.v, dt);
          s.o.quaternion.premultiply(q.setFromAxisAngle(s.axis, s.spin * dt));
          if (s.o.position.y <= floor + 0.004 && s.v.y < 0) {   // down: lying flat on the ground, turned any way
            s.o.position.y = floor + 0.004;
            s.o.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.spin).multiply(flat);
            s.down = true;
          }
        }
        return shards.every((s) => s.down) || t > 4;
      });
    },
    // The people at home go about their day round the scene (the stage's own figures; a time lapse: `speed`).
    async live(st) { stage.live?.(!!st.live, { speed: st.speed ?? 1, without: st.without ?? [] }); },
    // Days going by: the light grows to broad day and falls back to night `days` times over `over` seconds, the sun
    // swinging across the sky each day.
    async days(st) {
      const n = st.days;
      await tween(st.over ?? n * 6, (k) => {
        const u = k * n, day = u - Math.floor(u);
        const sun = k >= 1 ? 0 : Math.max(0, Math.sin(day * Math.PI)) ** 0.8;
        setDaylight(sun);
        for (const a of Object.values(cast)) a.prop?.userData.daylight?.(sun);   // (the roof's windows)
        setSunPhase(day);
        markShadows();
      });
      setDaylight(null);
    },
    async say(st) {
      const text = st.text ?? LINES[st.say];
      ov.who.textContent = st.who ?? '';
      ov.who.hidden = !st.who;
      ov.line.textContent = text ?? `[${st.say}]`;   // (a line not written yet shows its key)
      ov.line.classList.toggle('cs-placeholder', !text);
      ov.caption.hidden = false;
      ov.caption.classList.remove('cs-in');
      void ov.caption.offsetWidth;
      ov.caption.classList.add('cs-in');
      await captionWait(st, text ?? st.say);
      ov.caption.hidden = true;
    },
    async fade(st) {
      const over = st.over ?? 0.8;
      ov.black.style.background = st.colour ?? '#000';
      ov.black.style.transition = `opacity ${over}s ease`;
      ov.black.style.opacity = st.fade === 'out' ? '1' : '0';
      await timer(over);
    },
    async flash(st) {
      const over = st.over ?? 0.25;
      ov.flash.style.background = typeof st.flash === 'string' ? st.flash : '#fff6dc';
      ov.flash.style.transition = 'none';
      ov.flash.style.opacity = '0.85';
      void ov.flash.offsetWidth;
      ov.flash.style.transition = `opacity ${over}s ease-out`;
      ov.flash.style.opacity = '0';
      await timer(over);
    },
    async light(st) {
      const l = lights[st.light];
      if (st.colour) l.color.set(st.colour);
      if (st.reach) l.distance = st.reach;
      if (st.at !== undefined) { l.position.copy(view(st.at)); l.position.y += st.lift ?? 0.3; }
      const rider = 'power' in l.userData;        // (a light on the cast: rideLights sets it, dark while it's hidden)
      const from = rider ? l.userData.power : l.intensity, to = st.power ?? 3;
      await tween(st.over ?? 0.5, (k) => { const v = from + (to - from) * k; if (rider) l.userData.power = v; else l.intensity = v; });
    },
    async act(st) {
      const fn = cast[st.act].prop?.userData.hero?.[st.do];
      if (!fn) return;
      const from = st.from ?? 0, to = st.to ?? 1;
      await tween(st.over ?? 0.8, (k) => fn(from + (to - from) * ease('inOut', k)));
    },
    // The set pieces round a spot tumble away from `from` (a van clipping a cone).
    async knock(st) {
      const c = ground(st.knock), from = ground(st.from ?? st.knock);
      const hit = (set?.pieces ?? []).filter((p) => Math.hypot(p.at.x - c.x, p.at.z - c.z) < (st.radius ?? 0.3));
      await Promise.all(hit.map((p, k) => {
        const away = new THREE.Vector3(p.at.x - from.x, 0, p.at.z - from.z);
        if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
        away.normalize();
        const axis = new THREE.Vector3(away.z, 0, -away.x);
        const p0 = p.holder.position.clone(), q0 = p.holder.quaternion.clone(), far = (st.distance ?? 0.35) * (0.8 + 0.4 * ((k * 0.37) % 1));
        const spin = new THREE.Quaternion();
        return tween(st.over ?? 0.7, (t) => {
          const e = ease('out', t);
          p.holder.position.copy(p0).addScaledVector(away, far * e);
          p.holder.position.y = p0.y + Math.sin(Math.min(1, t * 1.4) * Math.PI) * m(0.5);
          spin.setFromAxisAngle(axis, Math.PI / 2 * Math.min(1, t * 1.3));
          p.holder.quaternion.copy(q0).premultiply(spin);
        });
      }));
    },
    async sfx(st) { sfx(st.sfx, st.at ? { at: view(st.at) } : {}); },
    async wait(st) { await timer(st.wait); },
    async together(st) { await Promise.all(st.together.map(run)); },
  };
  function run(st) {
    if (skipped || !stepOn(st, vars)) return Promise.resolve();
    const go = () => (skipped ? Promise.resolve() : steps[stepKind(st)](st));
    const p = (st.delay > 0 ? timer(st.delay).then(go) : go()).catch((e) => console.error(e));
    return st.wait === false ? Promise.resolve() : p;
  }

  // --- playing it --------------------------------------------------------------------------------------

  if (skipped) { finish('skipped'); return 'skipped'; }   // (during the loading)
  placeCamera();
  requestAnimationFrame(() => ov.root.classList.add('cs-on'));   // the bars slide in
  // The scene starts black when its first fade is a fade in (camera cuts may come before it); otherwise the
  // black lifts now.
  const firstFade = def.steps.find((st) => stepKind(st) === 'fade');
  if (firstFade?.fade !== 'in') {
    ov.black.style.transition = 'opacity 0.5s ease';
    ov.black.style.opacity = '0';
  }
  await Promise.race([
    (async () => { for (const st of def.steps) { if (skipped) break; await run(st); } })(),
    aborted,
  ]);
  const how = skipped ? 'skipped' : 'done';
  finish(how);
  return how;

  function finish(how) {
    ended = true;
    window.removeEventListener('keydown', onKey, true);
    driveCamera(null);
    setShadowReach(null);
    tasks.clear();
    for (const a of Object.values(cast)) { a.ch?.dispose?.(); if (a.prop) disposeHero(a.prop); }
    for (const name of unhide) stage.hidePiece?.(name, false);
    set?.undo();
    world.remove(group);
    stage.hideBoard(false);
    stage.live?.(false);
    setDaylight(null);
    if (def.indoor != null) { setIndoor(null); stage.powerDown?.(false); }
    if (def.end !== 'stay' || how !== 'done') {
      camera.position.copy(saved.pos);
      controls.target.copy(saved.target);
    }
    camera.up.set(0, 1, 0);
    ui.freeCamera = saved.free;
    controls.enabled = true;
    controls.update();
    play.holdCamera(false);
    ui.hideMarkers = false;
    refreshMarkers();
    markers.setVisible(ui.showMarkers);
    labelGroup.visible = ui.labels;
    document.body.classList.remove('cutscene-on');
    running = null;
    ended_?.();
    // The black: kept for the next screen, lifted with the board behind it, or (not black) just gone.
    const isBlack = Number(ov.black.style.opacity) > 0.5 || skipped;
    if (isBlack) {
      black = ov.black;
      black.style.transition = 'none';
      black.style.opacity = '1';
      black.classList.add('cs-held');
      document.body.append(black);
      if (!holdBlack) requestAnimationFrame(() => liftCutsceneBlack(0.6));
    }
    ov.root.remove();
  }
}
