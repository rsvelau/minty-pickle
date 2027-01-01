// The board: built from the grid (tiles, water, bridges, walls, doors,
// windows, props, landmarks, markers) and refreshed when cells change.

import * as THREE from 'three';
import { createWaterSurface } from './water.js';
import { createMarkers } from './markers.js';
import { wallEndCode, wallEnds } from './wallEnds.js';
import { doorFlights, flightBoxes, flightLift } from './doorSteps.js';
import { terrainify, cellLevel, terrainSmoothAt, updateOverrides, terrainHeight, isFlat } from './terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createProps } from './props.js';
import { createBridges } from './bridge.js';
import { createStreets, STREET_LIFT } from './street.js';
import { createClocktowers } from './clocktower.js';
import { createLandmarks } from './landmarks.js';
import { createBuildingDress } from './buildingDress.js';
import { createClutterSigns } from './clutterSigns.js';
import { BUILDING_TYPES, buildingTypes, frontDoor, roomIds, roomTypes, typeAt } from '../core/buildings.js';
import { anyDoor } from '../game/doors.js';
import { flickerize } from './dread.js';
import { DOOR_AJAR, doorInward, doorLeafPose } from './doorPose.js';
import { LEAF_T } from './doorSize.js';
import { KNOB, doorLeafGeometry, doorLook, knobsGeometry, looksChanged, setLook, setPlate, trimOf } from './doorSkin.js';
import { colLabel, parseEdgeKey, isLandmark, FOLLOW_GROUND } from '../core/state.js';
import { m } from '../core/scale.js';
import { BASE, BED_H, DECK_T, DECK_TOP, DOOR_H, DOOR_W, FLOOR_H, PALETTE, RAIL_H, SUB_LOOK, TILE, WALL_FULL, HOME_WALL, WALL_LOW, WALL_T, WATER_Y, grid, hoverIndex, rand32, ui } from '../app/config.js';
import { play } from '../play/playView.js';
import { BUILDING_STYLES, INTERIOR_STYLES, TYPE_EXTERIORS, TYPE_INTERIORS, board, bridgeDepthMat, buildingSeeds, buildingStyle, cellToWorld, deckMat, doorMat, knobMat, frameMat, glassDarkMat, glassLitMat, groundHole, innerGroundMat, interiorStyle, outerGroundMat, outerHole, poolGeo, poolMat, railMat, scene, slabMat, tileGeoBase, tileMat, unitBoxGeo, wallMat, resetShadowWindow, markShadows, wake } from './scene.js';
import { buildRain, buildSurroundings, firGeo, firMat, refreshCoast } from './surroundings.js';
import { lampsOn, lightLevels, makeLabel, mixHex, refreshAll, tmpColor, tmpMatrix, tmpPos, tmpQuat, tmpScale } from './tileLook.js';

// Module state: assigned by init() below, in the same order as before the split.
export let foundationMat, deckVisible, water, heights, targetHeights, jitter;
export let boardGroup, labelGroup, markers, keyHighlight;

export function __set_markerUsed(v) { markerUsed = v; return v; }
export function __set_markerHidden(v) { markerHidden = v; return v; }

// Run once at startup (called from src/main.js, in order).
export function init() {
  foundationMat = new THREE.MeshLambertMaterial({ color: '#615b51' });
  for (const mat of [wallMat, doorMat, knobMat, frameMat, glassDarkMat, glassLitMat, foundationMat]) terrainify(mat, { none: true }); // street surfaces: lanes, lines, sidewalks (src/street.js)
  deckVisible = new Uint8Array(0);
  water = createWaterSurface();
  scene.add(water.mesh);
  heights = new Float32Array(0);
  targetHeights = new Float32Array(0);
  jitter = new Float32Array(0); // stable per-cell colour variation
  boardGroup = new THREE.Group();
  scene.add(boardGroup);
  labelGroup = new THREE.Group();
  scene.add(labelGroup);

  // Gameplay markers float over their cells in every view.
  markers = createMarkers(scene);

  // Hovering a key marker outlines every door it would unlock.
  keyHighlight = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.85, depthTest: false }),
    256,
  );
  keyHighlight.renderOrder = 13;
  terrainify(keyHighlight.material, { none: true });
  keyHighlight.raycast = () => {};
  keyHighlight.count = 0;
  scene.add(keyHighlight);
}

// Walls, doors, windows and foundations are placed at their final height on
// the CPU (see edgeBase) and stand perfectly upright: the terrain doesn't
// bend them.

// ---------------------------------------------------------------------------
// Board (rebuilt whenever the dimensions change)
// ---------------------------------------------------------------------------

export let N = 0;
export let clocktowers;
export let landmarks;
export let tiles, pools, glowAttr, slab, ground, decks, deckGlow, rails;
// What the board itself draws to help the player (the coloured marks under the doors, the markers' badges, the start space's box, the letters and numbers along
// its edges): none of it is in the town, so no scene shows it (designer, 2027-01-01). play.js hides its own the same way (`aids`).
let aidsOn = true;
export function showAids(on) {
  doorMarks.visible = on;
  props.showAids(on);
  if (on === aidsOn) return;
  aidsOn = on;
  markers.setVisible(on && ui.showMarkers && !ui.hideMarkers);
  labelGroup.visible = on && !ui.hideMarkers && ui.labels;
}
export let walls, doorLeaves, doorKnobs, frames, doorMarks, glassDark, glassLit, foundations;
// Each door's leaf as drawn (edge key → { swing, leafH }, null where no leaf hangs: boarded, breached), the wall
// height, and the floor an edge's pieces stand on (cells, final: walls are placed on the CPU, not by the terrain
// shader): what a clue dressing a real door or wall follows (render/discoveries.js).
// (The editor's Low walls stand up again while a scene is filmed.)
const lowWalls = () => ui.lowWalls && !ui.filming;
export const doorShown = new Map();
// Each edge as drawn (where, how high its wall stands, the finish of its two faces) and each indoor cell's finish: what a scene's
// taller walls carry on from (render/sceneShell.js). `rev`: how often it has been drawn.
export const wallLooks = { edges: [], cells: new Map(), rev: 0 };
// Takes a door's leaf out of its frame, or hangs it back: hang(on). `own`: [mesh, from, to), the boxes it is made of.
function hanger(own) {
  let kept = null;
  const mx = new THREE.Matrix4();
  return (on) => {
    if (on === !kept) return;
    if (!on) { kept = own.map(([mesh, a, b]) => mesh.instanceMatrix.array.slice(a * 16, b * 16)); mx.makeScale(0, 0, 0); }
    own.forEach(([mesh, a, b], k) => { if (on) mesh.instanceMatrix.array.set(kept[k], a * 16); else for (let i = a; i < b; i++) mesh.setMatrixAt(i, mx); mesh.instanceMatrix.needsUpdate = true; });
    if (on) kept = null;
  };
}
export const wallShown = { h: 0, windows: new Map(), look: (i) => wallLooks.cells.get(i), floor: (o, x, y) => FLOOR_H + edgeBase(o, x, y).base };

// Where an edge piece stands. On the edge of an indoor floor it stands on
// that (level) floor; elsewhere on the average ground of the two cells.
// `drop` is how far below that the ground falls anywhere along the edge, so
// walls can reach down to it with no gap.
let flights = [];
// How far the steps at a door lift a figure standing at (x, z) with its feet at `y` over the ground level there.
export const stepsLift = (x, z, y) => (flights.length ? flightLift(flights, x, z, y + terrainHeight(x, z)) : 0);
// The foot of the steps at the door whose middle is at (x, z), or null.
export const stepsFoot = (x, z) => {
  const f = flights.find((s) => Math.abs(s.x - x) + Math.abs(s.z - z) < 0.01);
  return f ? { x: f.x + f.dx * (f.run + 0.06), z: f.z + f.dz * (f.run + 0.06) } : null;
};
export function edgeBase(o, x, y) {
  const sides = grid.edgeCells(o, x, y).filter((c) => grid.inBounds(c.x, c.y)).map((c) => ({
    level: cellLevel(c.x, c.y),
    indoor: grid.cells[grid.index(c.x, c.y)].area === 'indoor',
  }));
  if (!sides.length) return { base: 0, drop: 0 };
  const indoor = sides.filter((s) => s.indoor);
  const base = indoor.length
    ? Math.max(...indoor.map((s) => s.level))
    : sides.reduce((a, s) => a + s.level, 0) / sides.length;
  const ends = o === 'v' ? [[x, y], [x, y + 1]] : [[x, y], [x + 1, y]];
  const lows = [
    ...sides.map((s) => s.level),
    ...ends.map(([gx, gy]) => terrainSmoothAt(gx - grid.cols / 2, gy - grid.rows / 2)),
  ];
  return { base, drop: Math.max(0, base - Math.min(...lows)) };
}
export let props = null; // walkable/blocked variants of every surface (src/props.js)
export let bridges = null; // steel truss bridge structures (src/bridge.js)
export let streets = null;
let dress = null; // typed buildings' signs and awnings (src/render/buildingDress.js)
let clutterSigns = null; // hanging signs in cluttered buildings (src/render/clutterSigns.js)

export function disposeChildren(group) {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry && ![tileGeoBase, poolGeo, firGeo, unitBoxGeo].includes(o.geometry)) o.geometry.dispose();
      if (o.material && o.userData.ownMaterial) {
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
  }
}

export function buildBoard() {
  const { cols, rows } = grid;
  N = cols * rows;
  board.w = cols * TILE;
  board.d = rows * TILE;
  board.radius = 0.5 * Math.hypot(board.w, board.d);

  disposeChildren(boardGroup);
  disposeChildren(labelGroup);

  // Dark slab under the tile columns; the gaps between tiles read as grid lines.
  slab = new THREE.Mesh(new THREE.BoxGeometry(board.w + 0.4, 0.3, board.d + 0.4), slabMat);
  slab.position.y = -BASE - 0.15;
  slab.receiveShadow = true;
  boardGroup.add(slab);

  // Forest floor level with the town. Near the board it is finely divided so
  // it follows the elevation; further out a coarse ring runs into the fog.
  // Both are hidden over what they surround (sunken water shows through).
  const hw = board.w / 2 + 0.2, hd = board.d / 2 + 0.2;
  groundHole.value.set(hw, hd);
  const innerW = board.w + 64, innerD = board.d + 64;
  outerHole.value.set(innerW / 2 - 0.5, innerD / 2 - 0.5);
  ground = new THREE.Mesh(
    new THREE.PlaneGeometry(innerW, innerD, Math.ceil(innerW * 2), Math.ceil(innerD * 2)).rotateX(-Math.PI / 2),
    innerGroundMat,
  );
  ground.receiveShadow = true;
  boardGroup.add(ground);
  const outerSize = 2 * (board.radius + 260);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(outerSize, outerSize, 140, 140).rotateX(-Math.PI / 2), outerGroundMat);
  outer.position.y = -0.04;
  outer.receiveShadow = true;
  boardGroup.add(outer);

  // Water surface + its per-cell textures.
  water.resize(cols, rows);
  water.mesh.position.y = WATER_Y;

  // Bridge decks: one per cell (hidden unless that cell is a bridge).
  const deckGeo = new THREE.BoxGeometry(TILE, DECK_T, TILE).translate(0, -DECK_T / 2, 0);
  deckGlow = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  deckGeo.setAttribute('aGlow', deckGlow);
  decks = new THREE.InstancedMesh(deckGeo, deckMat, N);
  decks.castShadow = true;
  decks.customDepthMaterial = bridgeDepthMat;
  decks.receiveShadow = true;
  deckVisible = new Uint8Array(N);
  boardGroup.add(decks);

  // Railings along bridge edges that face open water (up to 4 per cell).
  // Pipe railing: top and mid rails on posts.
  const railGeo = mergeGeometries([
    new THREE.BoxGeometry(TILE, 0.025, 0.025).translate(0, RAIL_H, 0),
    new THREE.BoxGeometry(TILE, 0.02, 0.02).translate(0, RAIL_H * 0.5, 0),
    ...[-0.375, -0.125, 0.125, 0.375].map((x) => new THREE.BoxGeometry(0.02, RAIL_H, 0.02).translate(x, RAIL_H / 2, 0)),
  ]);
  rails = new THREE.InstancedMesh(railGeo, railMat, N * 4);
  rails.userData.ownMaterial = true;
  rails.castShadow = true;
  rails.customDepthMaterial = bridgeDepthMat;
  rails.raycast = () => {};
  rails.count = 0;
  boardGroup.add(rails);

  // Cell props: each surface's walkable / blocked look.
  props?.clear();
  props = createProps(boardGroup, { firGeo, firMat, onModel: () => { markShadows(); wake(); } });
  bridges?.clear();
  bridges = createBridges(boardGroup);
  streets?.clear();
  streets = createStreets(boardGroup);
  clocktowers?.clear();
  clocktowers = createClocktowers(boardGroup, () => { markShadows(); wake(); });
  landmarks?.clear();
  landmarks = createLandmarks(boardGroup, { terrainify, flickerize, onModel: () => { markShadows(); wake(); } });
  dress?.clear();
  dress = createBuildingDress(boardGroup);
  clutterSigns?.clear();
  clutterSigns = createClutterSigns(boardGroup);

  // Walls and doors on cell edges (a door = two short wall pieces, an
  // optional lintel, and an open door leaf).
  const maxEdges = 2 * N + cols + rows;
  // Walls get their own box geometry with a per-instance texture index.
  const wallGeo = unitBoxGeo.clone();
  const wallN = maxEdges * 3;
  wallGeo.setAttribute('aWallTex', new THREE.InstancedBufferAttribute(new Float32Array(wallN), 1));
  wallGeo.setAttribute('aPosTex', new THREE.InstancedBufferAttribute(new Float32Array(wallN), 1));
  wallGeo.setAttribute('aNegColor', new THREE.InstancedBufferAttribute(new Float32Array(wallN * 3), 3));
  wallGeo.setAttribute('aPosColor', new THREE.InstancedBufferAttribute(new Float32Array(wallN * 3), 3));
  wallGeo.setAttribute('aEndColor', new THREE.InstancedBufferAttribute(new Float32Array(wallN * 3), 3));
  wallGeo.setAttribute('aEnd', new THREE.InstancedBufferAttribute(new Float32Array(wallN * 2), 2));
  walls = new THREE.InstancedMesh(wallGeo, wallMat, wallN);
  doorLeaves?.geometry.dispose(); doorKnobs?.geometry.dispose();
  doorLeaves = new THREE.InstancedMesh(doorLeafGeometry(unitBoxGeo, maxEdges * 4), doorMat, maxEdges * 4);      // (a leaf, and the three sides of its frame)
  doorKnobs = new THREE.InstancedMesh(knobsGeometry(maxEdges), knobMat, maxEdges);
  frames = new THREE.InstancedMesh(unitBoxGeo, frameMat, maxEdges * 9);
  doorMarks = new THREE.InstancedMesh(unitBoxGeo, frameMat, maxEdges * 4);      // (on their own: a scene hides them, showAids)
  foundations = new THREE.InstancedMesh(unitBoxGeo, foundationMat, maxEdges);
  glassDark = new THREE.InstancedMesh(unitBoxGeo, glassDarkMat, maxEdges);
  glassLit = new THREE.InstancedMesh(unitBoxGeo, glassLitMat, maxEdges);
  glassDark.renderOrder = glassLit.renderOrder = 3;
  for (const mesh of [walls, doorLeaves, doorKnobs, frames, doorMarks, glassDark, glassLit, foundations]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    mesh.count = 0;
    boardGroup.add(mesh);
  }

  // Tiles: one instanced mesh, per-instance colour + per-instance "glow" (lit).
  const tileGeo = tileGeoBase.clone();
  glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  tileGeo.setAttribute('aGlow', glowAttr);
  tiles = new THREE.InstancedMesh(tileGeo, tileMat, N);
  tiles.castShadow = true;
  tiles.receiveShadow = true;
  tiles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  boardGroup.add(tiles);

  pools = new THREE.InstancedMesh(poolGeo, poolMat, N);
  pools.raycast = () => {};
  pools.renderOrder = 2;
  boardGroup.add(pools);

  heights = new Float32Array(N);
  targetHeights = new Float32Array(N);
  jitter = new Float32Array(N);
  const rnd = rand32(1337);
  for (let i = 0; i < N; i++) jitter[i] = (rnd() - 0.5) * 0.12;

  // Coordinate labels (A.. across, 1.. down) on all four sides.
  for (let x = 0; x < cols; x++) {
    for (const zEdge of [-1, rows]) {
      const l = makeLabel(colLabel(x));
      l.position.copy(cellToWorld(x, zEdge)).setY(0.02);
      labelGroup.add(l);
    }
  }
  for (let y = 0; y < rows; y++) {
    for (const xEdge of [-1, cols]) {
      const l = makeLabel(String(y + 1));
      l.position.copy(cellToWorld(xEdge, y)).setY(0.02);
      labelGroup.add(l);
    }
  }

  // Moon shadows: at most the board plus the nearest ring of trees, and
  // usually just the part around the view (see fitShadows in scene.js).
  resetShadowWindow(board.radius + 14);

  buildSurroundings();
  buildRain();
  refreshAll(true);
  tiles.computeBoundingBox();
}

// Water mask, river flow, bridge decks and railings depend on neighbours, so
// they are refreshed for the whole board after any change (cheap: <= 3600 cells).
export function refreshWaterAndBridges() {
  updateOverrides(grid);
  water.update(grid, grid.riverFlow());
  refreshCoast();   // a coastline edge opens onto the sea (render/openSea.js)
  water.mesh.visible = ui.view === 'all' || ui.view === 'area';
  water.setFlat(ui.view === 'area');

  const showDecks = ui.view !== 'light';
  let r = 0;
  const railAt = (pos, rotY) => {
    tmpMatrix.compose(pos, tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rotY), tmpScale.set(1, 1, 1));
    rails.setMatrixAt(r++, tmpMatrix);
  };
  const openWater = (x, y) => grid.isWater(x, y) && !grid.cells[grid.index(x, y)].bridge;
  for (let i = 0; i < N; i++) {
    const c = grid.cells[i];
    const { x, y } = grid.coords(i);
    const on = showDecks && c.bridge;
    deckVisible[i] = on ? 1 : 0;
    if (on) {
      tmpPos.copy(cellToWorld(x, y)).setY(DECK_TOP);
      tmpMatrix.compose(tmpPos, tmpQuat.identity(), tmpScale.set(1, 1, 1));
      decks.setMatrixAt(i, tmpMatrix);
      const look = deckLook(c, i);
      decks.setColorAt(i, tmpColor.set(look.color));
      deckGlow.array[i] = look.glow;
      if (ui.view === 'all') {
        const p = cellToWorld(x, y).setY(DECK_TOP);
        const e = 0.5 * TILE - 0.15; // just inside the truss
        if (openWater(x, y - 1)) railAt(p.clone().add(tmpScale.set(0, 0, -e)), 0);
        if (openWater(x, y + 1)) railAt(p.clone().add(tmpScale.set(0, 0, e)), 0);
        if (openWater(x - 1, y)) railAt(p.clone().add(tmpScale.set(-e, 0, 0)), Math.PI / 2);
        if (openWater(x + 1, y)) railAt(p.clone().add(tmpScale.set(e, 0, 0)), Math.PI / 2);
      }
    } else {
      // Parked far below and tiny rather than zero-scaled, so raycasts stay sane.
      tmpMatrix.compose(tmpPos.set(0, -1000, 0), tmpQuat.identity(), tmpScale.set(1e-4, 1e-4, 1e-4));
      decks.setMatrixAt(i, tmpMatrix);
      decks.setColorAt(i, tmpColor.set(0x000000));
    }
  }
  rails.count = r;
  rails.instanceMatrix.needsUpdate = true;
  decks.instanceMatrix.needsUpdate = true;
  decks.instanceColor.needsUpdate = true;
  deckGlow.needsUpdate = true;
  decks.computeBoundingSphere();
  bridges.update(grid, { visible: ui.view === 'all', deckTop: DECK_TOP, bedY: BED_H });
  streets.update(grid, { visible: ui.view === 'all', cellToWorld, surfaceY: SUB_LOOK.street.h + STREET_LIFT, lightLevels, lampsOn });
  refreshPropsAndWalls();
  refreshMarkers();
  for (const mat of bridges.materials) terrainify(mat, { bridge: true });
  scene.traverse((o) => { for (const mat of [].concat(o.material ?? [])) terrainify(mat); });
}
// Markers the play demo has collected or used (set once the demo exists).
export let markerUsed = () => false;
export let markerHidden = () => false; // objectives stay hidden in play until midnight
// Markers the game adds on top of the map's own (play only): [{ i, type }].
export let markerExtras = () => [];
export function __set_markerExtras(v) { markerExtras = v; return v; }
export function refreshMarkers() {
  const list = [];
  for (const { i, type } of markerExtras()) {
    const { x, y } = grid.coords(i);
    const p = cellToWorld(x, y);
    list.push({ type, x: p.x, y: Math.max(visibleTop(i), WATER_Y) + terrainHeight(p.x, p.z, {}), z: p.z, dim: false, faded: false, key: i });
  }
  grid.cells.forEach((c, i) => {
    if (!c.marker || markerHidden(i)) return;
    const { x, y } = grid.coords(i);
    const p = cellToWorld(x, y);
    list.push({ type: c.marker, x: p.x, y: Math.max(visibleTop(i), WATER_Y) + terrainHeight(p.x, p.z, { bridge: c.bridge }), z: p.z, dim: !c.walkable, faded: markerUsed(i), key: i });
  });
  markers.update(list);
  markers.setVisible(ui.showMarkers && !ui.hideMarkers && aidsOn);   // hidden on the title and during the game-start camera move
  refreshKeyHighlight();
}
export function refreshKeyHighlight() {
  let n = 0;
  if (hoverIndex >= 0 && hoverIndex < N && grid.cells[hoverIndex].marker === 'key' && ui.showMarkers) {
    const h = (lowWalls() ? WALL_LOW : WALL_FULL) + 0.05;
    for (const k of grid.keyDoors(hoverIndex).slice(0, 256)) {
      const { o, x, y } = parseEdgeKey(k);
      const vertical = o === 'v';
      const cx = vertical ? x - grid.cols / 2 : x - grid.cols / 2 + 0.5;
      const cz = vertical ? y - grid.rows / 2 + 0.5 : y - grid.rows / 2;
      tmpMatrix.compose(tmpPos.set(cx, FLOOR_H + edgeBase(o, x, y).base, cz), tmpQuat.identity(),
        vertical ? tmpScale.set(0.2, h, 0.6) : tmpScale.set(0.6, h, 0.2));
      keyHighlight.setMatrixAt(n++, tmpMatrix);
    }
  }
  keyHighlight.count = n;
  keyHighlight.instanceMatrix.needsUpdate = true;
}

// Streets are lifted STREET_LIFT above their tile (street.js); visibleTop
// includes it, so pawns, decals and markers sit on the asphalt.
const onStreet = (c, i) => ui.view === 'all' && (c.sub === 'street' || c.sub === 'start' || grid.wreckRoads().has(i));

// Props on cells (main view only) and walls/doors on edges (every view).
export function refreshPropsAndWalls() {
  clocktowers.update({
    visible: ui.view === 'all',
    anchors: grid.clocktowers().map((i) => {
      const { x, y } = grid.coords(i);
      const p = cellToWorld(x, y);
      return { x: p.x + TILE / 2, y: targetHeights[i], z: p.z + TILE / 2 };
    }),
  });
  landmarks.update(grid, {
    visible: ui.view === 'all',
    levels: ui.homeLevels ?? null,   // the Home Base's station levels (play/homeBoard.js)
    cellToWorld,
    // A wrecked car's cell is road (core/state.js wreckRoads): it stands on the asphalt, so its skid marks show.
    baseY: (i) => targetHeights[i] + (onStreet(grid.cells[i], i) ? STREET_LIFT : 0),
    deckY: WATER_Y,
  });
  props.update(grid, {
    visible: ui.view === 'all',
    cellToWorld,
    lampsOn,   // lit lamps: path lanterns burn, a mansion's gaslights show
    // Props stand on whatever the cell's surface is: deck, water or floor.
    baseY: (i) => {
      const c = grid.cells[i];
      if (c.bridge) return DECK_TOP;
      if (c.area === 'water') return WATER_Y;
      return targetHeights[i] + (onStreet(c, i) ? STREET_LIFT : 0);   // the van and anything else on the asphalt
    },
  });

  clutterSigns.update(grid, { visible: ui.view === 'all' && !lowWalls(), baseY: (i) => targetHeights[i] });

  // Walls and doors.
  // The Home Base factory's walls stand tall (designer, 2026-12-09): a factory, not a house. ui.homeWalls(o, x, y):
  // the outer walls' height or the inner ones' (lower, so they don't hide the aisles).
  const H0 = lowWalls() ? WALL_LOW : WALL_FULL;
  let H = H0;
  let nw = 0, nd = 0, nk = 0;
  // Each edge takes the style of the building it belongs to (the indoor cell
  // on either side); edges with no building beside them use their own hash.
  const seeds = buildingSeeds();
  // A typed building (src/core/buildings.js) always wears its type's finishes.
  const types = buildingTypes(grid);
  const outside = (s) => {
    const t = BUILDING_TYPES[types.get(s)];
    const st = buildingStyle(s);
    const f = t && [...BUILDING_STYLES, ...TYPE_EXTERIORS].find((b) => b.name === t.exterior);
    return f ? { ...st, colour: f.colour, tex: f.tex } : st;
  };
  // Inside faces follow the room's type: a wing (a room typed on its own) wears its own interior.
  const inside = (s, i) => {
    const t = BUILDING_TYPES[typeAt(grid, i)];
    return (t && [...INTERIOR_STYLES, ...TYPE_INTERIORS].find((b) => b.name === t.interior)) || interiorStyle(s);
  };
  const wa = walls.geometry.attributes;
  // The two faces of the current edge, and its building's style (windows).
  let style = BUILDING_STYLES[0];
  let faceNeg = style, facePos = style, faceEnd = style;
  const seedOf = (c) => (grid.inBounds(c.x, c.y) ? seeds[grid.index(c.x, c.y)] : -1);
  // A face looking into a building shows that building's interior; a face
  // looking outdoors shows the exterior of the building it belongs to.
  const edgeFaces = (o, x, y) => {
    const [ca, cb] = grid.edgeCells(o, x, y);
    const sa = seedOf(ca), sb = seedOf(cb);
    const own = sa >= 0 ? sa : sb >= 0 ? sb : 100000 + (o === 'v' ? 1 : 2) * 7919 + x * 131 + y;
    style = outside(own);
    faceNeg = sa >= 0 ? inside(sa, grid.index(ca.x, ca.y)) : sb >= 0 ? outside(sb) : style;
    facePos = sb >= 0 ? inside(sb, grid.index(cb.x, cb.y)) : sa >= 0 ? outside(sa) : style;
    faceEnd = sa >= 0 && sb < 0 ? facePos : faceNeg;   // an end shows at an outside corner: the outdoor look
  };
  // A door's look: the building's front door, where only one side of it is indoors; else the doors of the room it opens into.
  const lookOfDoor = (o, x, y) => {
    const [ca, cb] = grid.edgeCells(o, x, y), sa = seedOf(ca), sb = seedOf(cb), at = sb >= 0 ? cb : ca, s = sb >= 0 ? sb : sa;
    if (s < 0) return doorLook(null, x + y, true, x * 31 + y);
    const front = sa < 0 || sb < 0;
    return doorLook(front ? types.get(s) : typeAt(grid, grid.index(at.x, at.y)), s, front, x * 31 + y * 17 + (o === 'v' ? 7 : 0));
  };
  let EY = 0, DROP = 0; // current edge: floor level, and how far the ground falls below it
  let ENDS = [0, 0];    // current edge: how far its wall runs past the corner at each end (wallEnds)
  const piece = (cx, cz, along, len, base, height, vertical, { under = false, over = false } = {}) => {
    // A piece that reaches an end of the edge stops where the corner says.
    // Everywhere else it runs a hair into the next one, and the ends that meet a wall aren't drawn (wallEndCode); a piece
    // between two others (a lintel) stands as little proud of them, over their ends.
    const lap = m(0.008), first = along - len / 2 < -TILE / 2 + 1e-6, last = along + len / 2 > TILE / 2 - 1e-6, between = !first && !last;
    const lo = first ? -TILE / 2 - (ENDS[0] > 0 ? ENDS[0] : ENDS[0] + lap) : along - len / 2 - (between ? lap : 0);
    const hi = last ? TILE / 2 + (ENDS[1] > 0 ? ENDS[1] : ENDS[1] + lap) : along + len / 2 + (between ? lap : 0);
    const thick = WALL_T + (between ? m(0.004) : 0);
    along = (lo + hi) / 2; len = hi - lo;
    // `along` is the offset along the edge from its centre. Pieces standing
    // on the floor reach down to the lowest ground under the edge.
    const px = vertical ? cx : cx + along;
    const pz = vertical ? cz + along : cz;
    const extra = base <= FLOOR_H + 1e-6 ? DROP : 0;
    tmpMatrix.compose(
      tmpPos.set(px, base + EY - extra, pz),
      tmpQuat.identity(),
      vertical ? tmpScale.set(thick, height + extra, len) : tmpScale.set(len, height + extra, thick),
    );
    walls.setMatrixAt(nw, tmpMatrix);
    tmpColor.set(faceNeg.colour).toArray(wa.aNegColor.array, nw * 3);
    tmpColor.set(facePos.colour).toArray(wa.aPosColor.array, nw * 3);
    tmpColor.set(faceEnd.colour).toArray(wa.aEndColor.array, nw * 3);
    wa.aEnd.array[nw * 2] = faceEnd.tex; wa.aEnd.array[nw * 2 + 1] = wallEndCode(vertical, first && ENDS[0] <= 0, last && ENDS[1] <= 0, under, between, over);
    wa.aWallTex.array[nw] = faceNeg.tex;
    wa.aPosTex.array[nw++] = facePos.tex;
  };
  let nf = 0, nm = 0, ngd = 0, ngl = 0;
  // A box along the edge into any instanced mesh (`colour` for frames).
  const strip = (mesh, n, cx, cz, along, len, y0, y1, thick, vertical, colour) => {
    const px = vertical ? cx : cx + along;
    const pz = vertical ? cz + along : cz;
    tmpMatrix.compose(
      tmpPos.set(px, y0 + EY, pz), tmpQuat.identity(),
      vertical ? tmpScale.set(thick, y1 - y0, len) : tmpScale.set(len, y1 - y0, thick),
    );
    mesh.setMatrixAt(n, tmpMatrix);
    if (colour) mesh.setColorAt(n, tmpColor.set(colour));
  };
  // Boards nailed across an opening, as a box in the wall plane rotated by
  // `tilt` (radians, about the wall's normal).
  const board = (cx, cz, along, yMid, len, h, thick, vertical, tilt, colour) => {
    const q = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, vertical ? Math.PI / 2 : 0)
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), tilt));
    tmpMatrix.compose(
      tmpPos.set(vertical ? cx : cx + along, yMid + EY - h / 2 * 0, vertical ? cz + along : cz),
      q, tmpScale.set(len, h, thick),
    );
    // unitBoxGeo has its base at y = 0: shift so the board is centred.
    tmpMatrix.multiply(new THREE.Matrix4().makeTranslation(0, -0.5, 0));
    frames.setMatrixAt(nf, tmpMatrix);
    frames.setColorAt(nf++, tmpColor.set(colour));
  };
  // The wall round a door: a piece either side as high as the door, and one across the whole space above them (so no join
  // runs up the wall from the door's corners), the top of the opening lined with a board.
  const aroundDoor = (cx, cz, side, vertical) => {
    const h = Math.min(H, DOOR_H);
    for (const s of [-1, 1]) piece(cx, cz, s * (DOOR_W / 2 + side / 2), side + WALL_T, FLOOR_H, H > DOOR_H ? h + m(0.008) : h, vertical, { over: H > DOOR_H });   // (up into the piece above, so no light shows along the join)
    if (H <= DOOR_H) return;
    piece(cx, cz, 0, TILE, FLOOR_H + DOOR_H, H - DOOR_H, vertical, { under: true });
    strip(frames, nf++, cx, cz, 0, DOOR_W, FLOOR_H + DOOR_H - m(0.01), FLOOR_H + DOOR_H + m(0.02), WALL_T * 0.98, vertical, '#2e2118');
  };
  const PLY = '#a08660', PLANK = '#6e5638';
  // Doors: what they are made of is the building's (render/doorSkin.js); the mark under the door, green open, red locked.
  const DOOR_OPEN_MARK = '#4fc46a', DOOR_LOCKED_MARK = '#d0382c';
  // Elemental doors (a door blocked with Iron or Silver Equipment...): its planks in the element's colour, with a
  // band across, so the team can tell which doors bite back at a monster weak to them.
  const ELEMENT_TINT = { silver: '#dfe6ef', iron: '#7b8692', fire: '#e2622a', salt: '#f1ece0', holy: '#f3d36b', crystal: '#9b5cff' }   // Magic: violet;
  // A door a monster has been bashing (`frac` 0..1 of its health gone): pale
  // splintered gashes across it, more the worse it is, and splinters on the floor either
  // side. Placed from the edge key so they don't jump between redraws.
  const damage = (k, cx, cz, vertical, open, y0, y1, frac, deep = WALL_T * 1.6) => {
    let seed = [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) || 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const room = frames.instanceMatrix.count - nf;
    const cracks = Math.min(room, Math.ceil(frac * 3));
    for (let c = 0; c < cracks; c++) {
      // Short enough, and near enough the middle, to stay on the door.
      const along = (rnd() - 0.5) * open * 0.3;
      const mid = FLOOR_H + y0 + (y1 - y0) * (0.3 + rnd() * 0.45);
      board(cx, cz, along, mid, open * (0.3 + rnd() * 0.2), m(0.045), deep, vertical, (rnd() - 0.5) * 2, '#c9a476'); // raw, pale wood where it split
    }
    const chips = Math.min(frames.instanceMatrix.count - nf, Math.ceil(frac * 6));
    for (let c = 0; c < chips; c++) {
      const side = c % 2 ? 1 : -1, out = m(0.25) + rnd() * m(0.5), along = (rnd() - 0.5) * open * 0.9;
      tmpMatrix.compose(
        tmpPos.set(cx + (vertical ? side * out : along), FLOOR_H + EY + 0.004, cz + (vertical ? along : side * out)),
        tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rnd() * Math.PI),
        tmpScale.set(m(0.12 + rnd() * 0.25), m(0.03), m(0.05 + rnd() * 0.05)),
      );
      frames.setMatrixAt(nf, tmpMatrix);
      frames.setColorAt(nf++, tmpColor.set(rnd() < 0.5 ? '#7a5a3a' : '#5e4630'));
    }
  };
  const bashed = ui.tool === 'play' && typeof play !== 'undefined' ? play.doorDamage() : new Map();
  // In the play demo, doors whose key has been collected are drawn unlocked.
  const unlockedNow = ui.tool === 'play' && typeof play !== 'undefined' ? play.unlockedEdges() : new Set();
  // ...and doors the game nailed, chained or breached (src/game/doors.js).
  const doorLooks = ui.tool === 'play' && typeof play !== 'undefined' ? play.doorLooks() : new Map();
  const doorElements = ui.tool === 'play' && typeof play !== 'undefined' && play.doorElements ? play.doorElements() : new Map();
  doorShown.clear();
  wallLooks.edges.length = 0; wallLooks.cells.clear(); wallLooks.rev++;
  seeds.forEach((s, i) => { if (s >= 0) wallLooks.cells.set(i, inside(s, i)); });
  wallShown.h = H0;
  wallShown.windows.clear();
  const wallH = (o, x, y) => (!lowWalls() && ui.homeWalls ? ui.homeWalls(o, x, y, HOME_WALL) : H0);
  const allEdges = [...grid.allEdges()];
  const ends = wallEnds(allEdges.map(([k]) => {
    const { o, x, y } = parseEdgeKey(k);
    return { k, o, x, y, top: edgeBase(o, x, y).base + wallH(o, x, y) };
  }), WALL_T);
  for (const [k, type1] of allEdges) {
    const look = anyDoor(type1) ? doorLooks.get(k) : null;
    // Blocked: boarded over with planks, like a condemned door.
    // Lockdown: drawn as a locked door; a Key that broke it: every door drawn plain.
    const type0 = look === 'blocked' ? 'boardedDoor' : look === 'breached' ? 'breachedDoor' : look === 'locked' ? 'lockedDoor' : look === 'open' && (type1 === 'lockedDoor' || type1.startsWith('oneWayDoor')) ? 'door' : type1;
    const unlockedDoor = unlockedNow.has(k) && (type0 === 'lockedDoor' || type0.startsWith('oneWayDoor'));
    const type = unlockedDoor ? 'door' : type0;
    const { o, x, y } = parseEdgeKey(k);
    const vertical = o === 'v';
    const cx = vertical ? x - grid.cols / 2 : x - grid.cols / 2 + 0.5;
    const cz = vertical ? y - grid.rows / 2 + 0.5 : y - grid.rows / 2;
    ({ base: EY, drop: DROP } = edgeBase(o, x, y));
    edgeFaces(o, x, y);
    H = wallH(o, x, y);
    ENDS = ends.get(k);
    wallLooks.edges.push({ k, o, x, y, type, vertical, cx, cz, top: FLOOR_H + EY + H, ends: ENDS, neg: faceNeg, pos: facePos, end: faceEnd, frame: style.frame });
    if (type === 'wall') {
      piece(cx, cz, 0, TILE + WALL_T, FLOOR_H, H, vertical);
      continue;
    }
    if (type === 'window') {
      // Storefront: masonry piers at the ends, a painted wooden bulkhead
      // under a big glass pane, mullions/transom by variant, a header above.
      // One window design and frame colour per building.
      const variant = style.windowVariant;
      wallShown.windows.set(k, variant);
      const colour = style.frame;
      const pier = m(0.35);
      const sill = lowWalls() ? m(0.3) : m(0.6);
      const head = m(2.8);
      const top = Math.min(head, H);
      const inner = TILE - 2 * pier;
      piece(cx, cz, -(TILE / 2 - pier / 2), pier + WALL_T, FLOOR_H, H, vertical);
      piece(cx, cz, TILE / 2 - pier / 2, pier + WALL_T, FLOOR_H, H, vertical);
      if (H > head) piece(cx, cz, 0, inner, FLOOR_H + head, H, vertical);
      strip(frames, nf++, cx, cz, 0, inner, FLOOR_H, FLOOR_H + sill, WALL_T, vertical, colour); // bulkhead
      // Glass: lit if light reaches either side of the window.
      const [ca, cb] = grid.edgeCells(o, x, y);
      const lvl = (c) => (grid.inBounds(c.x, c.y) ? lightLevels[grid.index(c.x, c.y)] : 0);
      const lit = Math.max(lvl(ca), lvl(cb)) > 0.2;
      strip(lit ? glassLit : glassDark, lit ? ngl++ : ngd++, cx, cz, 0, inner, FLOOR_H + sill, FLOOR_H + top, WALL_T * 0.35, vertical);
      // Frame: sill and head rails, mullions, transom.
      const rail = m(0.12), bar = m(0.1);
      strip(frames, nf++, cx, cz, 0, inner, FLOOR_H + sill, FLOOR_H + sill + rail, WALL_T * 0.9, vertical, colour);
      if (H > head) strip(frames, nf++, cx, cz, 0, inner, FLOOR_H + head - rail, FLOOR_H + head, WALL_T * 0.9, vertical, colour);
      const transom = m(2.15);
      const panes = [2, 3, 1, 4][variant];
      const hasTransom = variant === 0 || variant === 2;
      const mullionTop = hasTransom ? Math.min(transom, top) : top;
      for (let i = 1; i < panes; i++) {
        strip(frames, nf++, cx, cz, -inner / 2 + (inner * i) / panes, bar, FLOOR_H + sill, FLOOR_H + mullionTop, WALL_T * 0.8, vertical, colour);
      }
      if (hasTransom && top > transom) {
        strip(frames, nf++, cx, cz, 0, inner, FLOOR_H + transom, FLOOR_H + transom + bar, WALL_T * 0.8, vertical, colour);
        // Small transom lights above a single big pane.
        if (variant === 2) {
          for (let i = 1; i < 3; i++) strip(frames, nf++, cx, cz, -inner / 2 + (inner * i) / 3, bar, FLOOR_H + transom, FLOOR_H + top, WALL_T * 0.8, vertical, colour);
        }
      }
      continue;
    }
    if (type === 'boardedWindow' || type === 'boardedDoor') {
      // Condemned: the opening is sheeted with weathered plywood and nailed
      // across with planks.
      const door = type === 'boardedDoor';
      const open = door ? DOOR_W : TILE - 2 * m(0.35);
      const side = (TILE - open) / 2;
      const y0 = door ? 0 : (lowWalls() ? m(0.3) : m(0.6));
      const y1 = Math.min(door ? DOOR_H : m(2.8), H);
      if (door) aroundDoor(cx, cz, side, vertical);
      else {
        piece(cx, cz, -(open / 2 + side / 2), side + WALL_T, FLOOR_H, H, vertical);
        piece(cx, cz, open / 2 + side / 2, side + WALL_T, FLOOR_H, H, vertical);
        piece(cx, cz, 0, open, FLOOR_H, y0, vertical);
        if (H > y1) piece(cx, cz, 0, open, FLOOR_H + y1, H - y1, vertical);
      }
      strip(frames, nf++, cx, cz, 0, open, FLOOR_H + y0, FLOOR_H + y1, WALL_T * 0.9, vertical, PLY);
      const hgt = y1 - y0, mid = FLOOR_H + (y0 + y1) / 2;
      const diag = Math.hypot(open, hgt) * 0.86;
      const ang = Math.atan2(hgt, open);
      // An elemental door: the planks (and a band) in the element's colour; two elements share them.
      const kinds = door ? (doorElements.get(k) ?? []).filter((e) => ELEMENT_TINT[e]) : [];
      const tintA = kinds.length ? ELEMENT_TINT[kinds[0]] : PLANK;
      const tintB = kinds.length ? ELEMENT_TINT[kinds.at(-1)] : PLANK;
      board(cx, cz, 0, mid, diag, m(0.16), WALL_T * 1.25, vertical, ang, tintA);
      board(cx, cz, 0, mid, diag, m(0.16), WALL_T * 1.25, vertical, -ang, tintB);
      board(cx, cz, 0, FLOOR_H + y0 + hgt * 0.78, open * 0.96, m(0.16), WALL_T * 1.3, vertical, 0.04, tintA);
      if (kinds.length && frames.instanceMatrix.count > nf) board(cx, cz, 0, FLOOR_H + y0 + hgt * 0.42, open * 1.02, m(0.1), WALL_T * 1.6, vertical, 0, tintB);
      if (door && bashed.has(k)) damage(k, cx, cz, vertical, open, y0, y1, bashed.get(k));
      continue;
    }
    // The Home Base factory's doors (designer, 2026-12-09: "wider, so they read as factory doors"): a wide opening
    // with its roll-up shutter rolled up under the lintel, steel jambs striped yellow and black at the foot.
    const fd = type === 'door' && ui.homeDoor ? ui.homeDoor(o, x, y) : null;
    if (fd) {
      const W = Math.min(fd.w, TILE - 2 * m(0.6)), DH = Math.min(fd.h, H - m(0.3));
      const sideW = (TILE - W) / 2;
      piece(cx, cz, -(W / 2 + sideW / 2), sideW + WALL_T, FLOOR_H, H, vertical);
      piece(cx, cz, W / 2 + sideW / 2, sideW + WALL_T, FLOOR_H, H, vertical);
      piece(cx, cz, 0, W, FLOOR_H + DH, H - DH, vertical);
      const roomF = frames.instanceMatrix.count - nf;
      if (roomF >= 7) {
        strip(frames, nf++, cx, cz, 0, W, FLOOR_H + DH - m(0.55), FLOOR_H + DH, WALL_T * 5, vertical, '#4a4e52');   // the rolled shutter
        strip(frames, nf++, cx, cz, 0, W * 0.98, FLOOR_H + DH - m(0.7), FLOOR_H + DH - m(0.55), WALL_T * 2.2, vertical, '#c8a020');   // its bottom rail
        for (const sgn of [-1, 1]) {
          const along = sgn * (W / 2 + m(0.12));
          strip(frames, nf++, cx, cz, along, m(0.25), FLOOR_H, FLOOR_H + DH, WALL_T * 3, vertical, '#5a5e62');   // steel jamb
          strip(frames, nf++, cx, cz, along, m(0.27), FLOOR_H, FLOOR_H + m(1.0), WALL_T * 3.2, vertical, '#d8b020');   // hazard paint
        }
        strip(frames, nf++, cx, cz, 0, W, FLOOR_H, FLOOR_H + m(0.03), m(0.5), vertical, '#c8a020');   // the threshold line
      }
      continue;
    }
    // Door: wall either side of a centred opening.
    const side = (TILE - DOOR_W) / 2, look2 = lookOfDoor(o, x, y);
    aroundDoor(cx, cz, side, vertical);
    if (type === 'breachedDoor') {
      // Breached: an empty doorway, the smashed leaf flat on the floor inside
      // and a splintered stub left on the hinge side.
      const leafH = Math.min(DOOR_H, H) * 0.98;
      // Tipped over (the box stands on its base: a quarter turn about x lays
      // it along +z), then turned to fall into the east/south cell, a bit askew.
      const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      // It falls inward: into the building (the east/south cell if that's
      // the indoor one, else the west/north one).
      const far = grid.inBounds(x, y) ? grid.cells[grid.index(x, y)] : null;
      const sign = far?.area === 'indoor' ? 1 : -1;
      const yaw = (vertical ? Math.PI / 2 : 0) + (sign < 0 ? Math.PI : 0) + 0.22;
      tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiply(flat);
      tmpMatrix.compose(
        tmpPos.set(cx + (vertical ? 0.08 * sign : 0), FLOOR_H + EY + m(LEAF_T) / 2 + 0.004, cz + (vertical ? 0 : 0.08 * sign)),
        tmpQuat,
        tmpScale.set(DOOR_W * 0.92, leafH, m(LEAF_T)),
      );
      setLook(doorLeaves.geometry, nd, look2);
      doorLeaves.setMatrixAt(nd++, tmpMatrix);
      const along = -DOOR_W / 2 + 0.03;
      tmpMatrix.compose(
        tmpPos.set(cx + (vertical ? 0 : along), FLOOR_H + EY + leafH * 0.3, cz + (vertical ? along : 0)),
        tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, vertical ? Math.PI / 2 : 0),
        tmpScale.set(0.07, leafH * 0.6, m(LEAF_T)),
      );
      frames.setMatrixAt(nf, tmpMatrix);
      frames.setColorAt(nf++, tmpColor.set('#5a4030'));
      continue;
    }
    // The door, like the doors the clues hang on (src/render/clues.js): a dark wooden casing around the opening, a
    // panelled leaf hinged on the west/north jamb, two rails across it and a brass knob (designer, 2026-12-17).
    // Open doors stand ajar, into the building (src/render/doorPose.js); locked doors are shut; one-way doors stand
    // ajar toward the side they open to. Which it is reads from a small mark on the ground under the door: green
    // open, red locked (no longer the whole leaf coloured), and the one-way door's green arrow.
    const oneWay = type.startsWith('oneWayDoor');
    const sign = type.endsWith('-') ? -1 : 1;
    // A one-way door a monster is bashing (from its closed side) is drawn shut.
    const underAttack = bashed.has(k) && (type === 'lockedDoor' || oneWay);
    const swing = type === 'door' ? DOOR_AJAR * doorInward(grid, o, x, y) : oneWay && !underAttack ? DOOR_AJAR * sign : 0;
    const leafH = Math.min(DOOR_H, H) * 0.98;
    const pose = doorLeafPose(o, x, y, grid.cols, grid.rows, swing);
    const own = [[doorLeaves, nd, nd + 1], [doorKnobs, nk, nk]];     // (the leaf's own boxes, for a clue that hangs another in its place)
    doorShown.set(k, { swing, leafH, look: look2, hang: hanger(own) });
    // The marks that tell the player which door is which: on the floor, in colour. Nobody in the town sees them.
    const aid = (px, py, pz, sx, sy, sz, rot, colour) => {
      if (nm >= doorMarks.instanceMatrix.count) return;
      tmpMatrix.compose(tmpPos.set(px, py + EY, pz), tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rot), tmpScale.set(sx, sy, sz));
      doorMarks.setMatrixAt(nm, tmpMatrix);
      doorMarks.setColorAt(nm++, tmpColor.set(colour));
    };
    const edgeRot = vertical ? Math.PI / 2 : 0; // a box's x axis along the edge
    tmpMatrix.compose(
      tmpPos.set(pose.hx + pose.dx * DOOR_W / 2, FLOOR_H + EY, pose.hz + pose.dz * DOOR_W / 2),
      tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pose.angle),
      tmpScale.set(DOOR_W * 0.98, leafH, m(LEAF_T)),
    );
    setLook(doorLeaves.geometry, nd, look2);
    doorLeaves.setMatrixAt(nd++, tmpMatrix);
    if (leafH > m(1.1)) {      // its knob, on both faces
      tmpMatrix.compose(tmpPos.set(pose.hx + pose.dx * m(KNOB.u), FLOOR_H + EY + m(KNOB.v), pose.hz + pose.dz * m(KNOB.u)), tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, pose.angle), tmpScale.setScalar(m(1)));
      doorKnobs.setMatrixAt(nk, tmpMatrix); doorKnobs.setColorAt(nk, tmpColor.set(look2.knob)); setPlate(doorKnobs.geometry, nk++, look2);
    }
    own[1][2] = nk;
    // The casing: two jambs and a head, standing a little proud of the wall on both faces.
    const top = Math.min(DOOR_H, H);
    const post = m(0.12), trim = trimOf(look2);
    const cased = (px, py, pz, sx, sy, sz) => { tmpMatrix.compose(tmpPos.set(px, py + EY, pz), tmpQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, edgeRot), tmpScale.set(sx, sy, sz)); setLook(doorLeaves.geometry, nd, trim); doorLeaves.setMatrixAt(nd++, tmpMatrix); };
    for (const s of [-1, 1]) {
      const along = s * (DOOR_W / 2 + post / 2);
      cased(cx + (vertical ? 0 : along), FLOOR_H, cz + (vertical ? along : 0), post, H > DOOR_H ? DOOR_H + post : top, WALL_T * 1.5);   // (up through the head, so the join doesn't show)
    }
    if (H > DOOR_H) cased(cx, FLOOR_H + DOOR_H, cz, DOOR_W + 2 * post, post, WALL_T * 1.5);
    // The floor on each side of the doorway (0: the west/north cell, 1: the east/south one), relative to EY: the
    // floor inside, or the ground outside where that stands higher (a front door's pavement, a street).
    const sideFloor = grid.edgeCells(o, x, y).map((c) => {
      if (!grid.inBounds(c.x, c.y)) return FLOOR_H;
      const i = grid.index(c.x, c.y);
      const cell = grid.cells[i];
      if (cell.area === 'indoor') return FLOOR_H;
      return Math.max(FLOOR_H, cellLevel(c.x, c.y) - EY + targetHeights[i] + (onStreet(cell, i) ? STREET_LIFT : 0));
    });
    if (oneWay) {
      // Green arrow on the floor through the doorway, pointing the way you can go: each half on its own side's floor.
      const nx = vertical ? sign : 0, nz = vertical ? 0 : sign;
      const phi = Math.atan2(-nz, nx);
      const len = 0.26;
      for (const s of [-1, 1]) aid(cx + nx * s * len / 4, sideFloor[(s * sign) > 0 ? 1 : 0], cz + nz * s * len / 4, len / 2, 0.007, 0.036, phi, DOOR_OPEN_MARK);
      const tipX = cx + nx * len / 2, tipZ = cz + nz * len / 2;
      for (const off of [0.75 * Math.PI, -0.75 * Math.PI]) {
        const a2 = phi + off;
        const arm = 0.1;
        aid(tipX + Math.cos(a2) * arm / 2, sideFloor[sign > 0 ? 1 : 0], tipZ - Math.sin(a2) * arm / 2, arm, 0.007, 0.036, a2, DOOR_OPEN_MARK);
      }
    } else {
      // The mark under the door: a short bar across the doorway, under the leaf, one half on each side's floor.
      const colour = type === 'lockedDoor' ? DOOR_LOCKED_MARK : DOOR_OPEN_MARK;
      for (const s of [0, 1]) {
        const off = (s ? 1 : -1) * 0.0325;
        aid(cx + (vertical ? off : 0), sideFloor[s], cz + (vertical ? 0 : off), DOOR_W * 0.8, 0.004, 0.065, edgeRot, colour);
      }
    }
    // Only a shut door shows it (an open or ajar one is never bashed).
    if (underAttack) damage(k, cx, cz, vertical, DOOR_W, 0, Math.min(DOOR_H, H), bashed.get(k), m(LEAF_T + 0.048));
  }
  // Levelled buildings on slopes: stone foundation where the ground outside
  // is lower, retaining wall where it is higher (the building is dug in).
  let nfd = 0;
  if (!isFlat()) {
    for (let i = 0; i < N; i++) {
      const kind = (c) => (c.area === 'indoor' ? 'indoor' : c.area === 'outdoor' && isLandmark(c.sub) && !FOLLOW_GROUND.has(c.sub) ? `tower:${c.sub}` : null);
      const k0 = kind(grid.cells[i]);
      if (!k0) continue;
      const { x, y } = grid.coords(i);
      const level = cellLevel(x, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (grid.inBounds(nx, ny) && kind(grid.cells[grid.index(nx, ny)]) === k0) continue;
        const out = cellLevel(nx, ny);
        const diff = out - level;
        if (Math.abs(diff) < 0.004) continue;
        const vertical = dx !== 0;
        const c = cellToWorld(x, y);
        const ex = c.x + dx * 0.5, ez = c.z + dy * 0.5;
        const y0 = level + Math.min(diff, 0) - 0.03, y1 = level + Math.max(diff, 0) + FLOOR_H;
        tmpMatrix.compose(tmpPos.set(ex, y0, ez), tmpQuat.identity(),
          // A little thicker than walls, so where both meet the stone wraps the
          // wall's base instead of flickering in the same plane.
          vertical ? tmpScale.set(WALL_T * 1.5, y1 - y0, TILE + WALL_T * 1.5) : tmpScale.set(TILE + WALL_T * 1.5, y1 - y0, WALL_T * 1.5));
        foundations.setMatrixAt(nfd++, tmpMatrix);
      }
    }
  }
  // Steps down from doors high over the ground outside, in the same stone.
  flights = ui.view === 'all' && !isFlat() ? doorFlights(grid, FLOOR_H, (i) => targetHeights[i]) : [];
  for (const f of flights) for (const b of flightBoxes(f)) {
    if (nfd >= foundations.instanceMatrix.count) break;
    tmpMatrix.compose(tmpPos.set(b.x, b.y0, b.z), tmpQuat.identity(), tmpScale.set(b.w, b.y1 - b.y0, b.d));
    foundations.setMatrixAt(nfd++, tmpMatrix);
  }
  foundations.count = nfd;
  foundations.instanceMatrix.needsUpdate = true;
  foundations.computeBoundingSphere();
  walls.count = nw;
  for (const k of ['aWallTex', 'aPosTex', 'aNegColor', 'aPosColor', 'aEndColor', 'aEnd']) wa[k].needsUpdate = true;
  doorLeaves.count = nd;
  doorKnobs.count = nk;
  frames.count = nf;
  doorMarks.count = nm;
  glassDark.count = ngd;
  glassLit.count = ngl;
  looksChanged(doorLeaves.geometry); doorKnobs.geometry.attributes.aPlate.needsUpdate = true;
  for (const mesh of [walls, doorLeaves, doorKnobs, frames, doorMarks, glassDark, glassLit]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }

  // Typed buildings: a sign (and a shop's awning) over the front door.
  const signs = [];
  // A building's sign goes over a door of its own (not a wing's) floor; a typed wing with its own door to outside
  // gets its own sign there.
  const byBuilding = new Map(), byWing = new Map();
  const rooms = roomIds(grid), wings = roomTypes(grid);
  seeds.forEach((b, i) => {
    if (b < 0) return;
    const w = wings.get(rooms[i]);
    if (w !== undefined) { if (w) (byWing.get(rooms[i]) ?? byWing.set(rooms[i], []).get(rooms[i])).push(i); }
    else if (types.has(b)) (byBuilding.get(b) ?? byBuilding.set(b, []).get(b)).push(i);
  });
  const sign = (type, cells) => {
    const door = frontDoor(grid, cells);
    if (!door) return;
    const { o, x, y } = parseEdgeKey(door.edge);
    const cx = o === 'v' ? x - grid.cols / 2 : x - grid.cols / 2 + 0.5;
    const cz = o === 'v' ? y - grid.rows / 2 + 0.5 : y - grid.rows / 2;
    signs.push({ type, cx, cz, y: edgeBase(o, x, y).base + FLOOR_H, out: door.out, off: WALL_T / 2 + 0.006 });
  };
  for (const [b, cells] of byBuilding) sign(types.get(b), cells);
  for (const [r, cells] of byWing) sign(wings.get(r), cells);
  dress.update(signs, { visible: ui.view === 'all' && !lowWalls() });
}

export function deckLook(c, i) {
  if (ui.view === 'area') return { color: PALETTE.areaDeck, glow: 0.15 };
  if (ui.view === 'walk') return { color: c.walkable ? PALETTE.walkOk : PALETTE.walkNo, glow: 0.2 };
  const lvl = lightLevels[i] ?? 0;
  return { color: mixHex(PALETTE.deck.unlit, PALETTE.deck.lit, lvl), glow: 0.18 * lvl };
}

// Top of what you see in a cell: deck, water surface, or tile.
export function visibleTop(i) {
  const c = grid.cells[i];
  if (deckVisible[i]) return DECK_TOP;
  if (c.area === 'water' && water.mesh.visible) return WATER_Y;
  return heights[i] + (onStreet(c, i) ? STREET_LIFT : 0);   // the asphalt, not the tile under it
}

// Triangles the board draws with everything in view (instances counted, the
// forest ring and figures left out): what Ready to play? holds against the
// map budget.
export function boardTriangles() {
  let tris = 0;
  boardGroup.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    for (let p = o.parent; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry;
    const per = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += per * (o.isInstancedMesh ? o.count : 1);
  });
  return Math.round(tris);
}

// Spots where no furniture stands (render/discoveries.js: a clue is there).
export const clearProps = (spots) => props?.keepClear(spots);
