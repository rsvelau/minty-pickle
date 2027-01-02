// Play demo: the 3D view and controls for a game. The game itself (turns,
// dice, movement rules, markers, Obols, the clock, monsters) lives in
// src/game/ as plain data and pure functions; this file only shows it.
//
// - It talks to a session (src/game/session.js): actions go in with
//   session.dispatch, and every change comes back as (state, events). Today
//   the session is local (everyone on one device); a multiplayer session
//   plugs in the same way.
// - Events are animated: players jog cell to cell (~2.7 m/s; hold the board
//   to fast-forward; so does the dock's button), markers burst when the runner actually reaches them,
//   doors visibly unlock when the key is reached, dice tumble, monsters
//   stalk and lunge.
// - Players are small stylised 90s figures (to scale) that each stand in
//   their own quarter of a cell, with a name tag (it fades when zoomed in).
import { SET_OFF, ARRIVE, PLAN_LOOK, MIN_SHOT, SEARCH_BEAT, WALK_OFF, HAUL_EACH, HAUL_MAX, ON_THE_WAY, BIG, stepsToCut, filmSides, needsCut } from './film.js';
import { itemIcon } from '../game/objectives/verbs.js';
import { sealOf, sealItem, objectiveCells } from '../game/facing.js';
import * as THREE from 'three';
import { m, METERS_PER_CELL } from '../core/scale.js';
import { dreadUniforms, flickerAt } from '../render/dread.js';
import { terrainHeight } from '../render/terrain.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { unlockedFn,
  DIRS, startMinutes as rulesStartMinutes, clockMinutes as rulesClockMinutes, isMidnight, defaultConfig, sacrificeSeat, OBOLS, movePreview, MOVEMENTS,
} from '../game/rules.js';
import { createBoard } from '../game/board.js';
import { edgeKey, parseEdgeKey, wreckedCarFace, FACINGS } from '../core/state.js';
import { buildingIds, typeAt } from '../core/buildings.js';
import { clutterPath, clutterSpot } from '../core/clutter.js';
import { createLocalSession } from '../game/session.js';
import { holes } from '../render/brokenGlass.js';
import { createDiscoveries, PAINT } from '../render/discoveries.js';
import { createMonsterModels } from '../render/monsterModels.js';
import { createCharacters, SOCKET_SCALE, CLIP_FALLBACK, strideTimeScale } from '../render/characters.js';
import { CHARACTER_BY_ID } from '../game/cards/characters.js';
import { tutorialSetup } from '../game/tutorialNight.js';
import { skillClip, abilityClip, ACTION_CLIP, TWO_HANDED, moveClips, SYNERGY_CLIP } from './skillAnims.js';
import { handPropOf, heldPropOf, propGrow, KIT, SIGNATURE } from '../render/handProps.js';
import { CURSE, CURSED_PROPS } from './cursedSights.js';
import { OFFERS, offerClip, offerClips, offerPart } from './offers.js';
import { BOARDING, OPPORTUNITY_PROPS } from './opportunitySights.js';
import { SURVIVORS, SURVIVOR_PROPS, SURVIVOR_STANDS, lookOf, mateOf } from './survivorSights.js';
import { GLOBALS } from './globalSights.js';
import { createTownMood } from '../render/townMood.js';
import { churchCells } from '../game/rescue.js';
import { TOWN, TOWN_PROPS, CRUISER_PROPS, HELICOPTER_PROPS, townClip } from './townSights.js';
import { createVisits, LANE } from './townVisits.js';
import { createTruck, TRUCK_PROPS, TRUCK_SIDE, TRUCK_TOP } from './truck.js';
import { monsterDoorBanned } from '../game/eventPlay.js';
import { createHideouts } from './hideouts.js';
import { EVENT_PROPS, MINDSET_CLIPS, SHOTS, mindsetIdle, clipFor, sightFor, sightById, firstTime } from './eventSights.js';
import { ATTACK, attackClips, attackLine, attackSight, attackSightFor, falls } from './attackSights.js';
import { HAZARDS, HAZARD_PROPS, hazardCells } from './hazardSights.js';
import { createHazardProps } from './hazardProps.js';
import { createEventStage } from './eventStage.js';
import { FIND, PACE, findClip, findFor, findSight, leadOf, paceOf, stopsFor } from './findSights.js';
import { sfx } from '../app/sound.js';
import { MONSTER_BY_ID } from '../game/cards/monsters.js';
import { TIER_INFO } from '../game/attackTiers.js';
import { EQUIPMENT_BY_ID } from '../game/cards/equipment.js';
import { evidenceVisual, ATTACK_TYPES } from '../game/cards/evidence.js';

export {
  DEFAULT_CONFIG, defaultConfig, OBOLS, OBOL_TYPES, obolCounts, INVENTORY_TABS, formatClock, MIDNIGHT,
} from '../game/rules.js';
import { MONSTERS, monsterDef } from '../game/monsters.js';
import { DOOR_HP, SWARM_HP } from '../game/monsterTurn.js';
import { createSwarmGuide } from './swarmGuide.js';
import { createMonsterRoute } from './monsterRoute.js';
import { createCombatFx } from './combatFx.js';
import { INJURY_TRACKS } from '../game/cards/injuries.js';
import { atDeathsDoor } from '../game/combat.js';
import { litAt } from '../game/light.js';
import { lightCells } from '../game/lights.js';
import { RECIPE_BY_ID } from '../game/obolcraft.js';
import { piecesLoaded } from '../render/pieceModels.js';
import { cellRange } from '../game/cards/injuries.js';
import { DOOR_H, FLOOR_H, WALL_T } from '../app/config.js';
import { makeHole, makeMirror } from '../render/travelProps.js';
export { MONSTERS, monsterDef };

// The four players' looks: jacket colour (also the name tag), hair, extras.
export const PLAYERS = [
  { name: 'P1', colour: '#18b7a6', accent: '#f2e9d0', hair: '#2a1a10', cap: false, pack: 'schoolbag', torch: '#1c1c1e' },
  { name: 'P2', colour: '#e0407e', accent: '#2b2b6e', hair: '#d9b25a', cap: false, pack: 'neon', torch: '#e8c22a' },
  { name: 'P3', colour: '#f0b52a', accent: '#5a2a8a', hair: '#1a1410', cap: true, pack: 'daypack', torch: '#b8252a' },
  { name: 'P4', colour: '#7a54e8', accent: '#2fd0c0', hair: '#7a3a1c', cap: false, pack: 'hiker', torch: '#5a5f66' },
];
// Where each player stands inside a cell (cell units from its centre).
const SLOTS = [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]];
// In a wrecked car's cell (play.js wreckFrame): behind the car, and round its tail (in the car's frame, front +z).
const WRECK_SLOTS = [[-0.2, -0.13], [0.2, -0.13], [-0.2, -0.33], [0.2, -0.33]];
// Waypoints round it, by the neighbour stepped to or from: front (the verge it's in) and front-left round its
// tail, front-right past its nose (checked against its footprint for every standing spot and monster path).
const WRECK_VIA = { front: [-0.44, 0.24], frontLeft: [-0.42, 0.1], frontRight: [0.46, 0.16] };

// Players jog: ~2.7 m/s, so one 7 m cell takes about 2.6 s. Holding the
// screen fast-forwards to FAST_STEP per cell. Monsters stalk a bit slower.
const JOG_SPEED = 3.2;                        // metres per second (a jog, a little brisk)
const STEP_TIME = (TILE_M) => TILE_M / JOG_SPEED;
const CATCH_UP = 0.5;                         // seconds to close whatever gap is left when the next turn's dice roll
const FAST_STEP = 0.32;                       // seconds per cell when fast-forwarding
const MONSTER_STEP = 1.4;                     // seconds per cell for a stalking monster
const STRIDES_PER_M = 0.78;                   // running cadence: leg cycles per metre
const ROLL_TIME = 0.7;    // die tumble before it lands
const LUNGE_TIME = 0.7;   // a monster's attack lunge

// A blow, in a line under its scene, and whether it came to nothing: [text, good].
export function hurtLine(e, tierName, name) {
  const who = name || 'They';
  if (e.outcome === 'injured') return [`Hurt: ${tierName}`, false];
  if (e.outcome === 'dying') return [`${who} falls. The Fetish could save them`, false];
  if (['killed', 'dead'].includes(e.outcome)) return [`${who} can’t take any more`, false];
  return [{ healed: `It heals ${who} instead`, reflected: `${who} throws it back`, redirected: `${who} sends it on` }[e.outcome] ?? `${who} takes no harm`, true];
}

export function createPlay({
  grid, scene, camera, controls, renderer = null, cellToWorld, cellTop, stepsLift = () => 0, stepsFoot = () => null, terrainify, cellLabel, onChange, doorShown, wallShown, shell = null, clearProps = () => {},
  onUsed = () => {}, onSighted = () => {}, onReset = () => {}, onCollect = () => {}, onObol = () => {}, onAttack = () => {}, onMonster = () => {},
  onEvidence = () => {}, onAttacked = () => {}, onNamed = () => {}, onMonsterRevealed = () => {},
  onDamage = () => {}, onLight = () => {}, onIntent = () => {}, onGameOver = () => {}, onNpc = () => {}, onExhaust = () => {}, onCraft = () => {}, onCard = () => {}, onEquip = () => {}, onSacrifice = () => {}, onEscaped = () => {},
  onCarePackage = () => {}, onCrateHere = () => {}, onNightWarning = () => {}, onEnterBuilding = () => {}, onGoingOut = () => {}, onFilm = () => {}, onSceneSays = () => {},
  config = defaultConfig(),
}) {
  const cfg = config; // live: Game settings edits this object; used at the next new game
  const board = createBoard(grid);
  // View-only state: animation, camera, what has visibly happened.
  const view = {
    startMode: 'standard',
    followStreets: true,
    follow: true,
    shoulder: false,         // the Shoulder camera: low behind whoever is up, looking out to the horizon
    shoulderYaw: null,       // its heading, eased toward the figure's facing
    shoulderIndoor: null,    // it's looking down on someone inside a building
    shoulderBuilding: -1,    // the building they're in (its name shows when they enter another)
    fast: false,             // fast-forward held
    pan: true,               // camera pans to the current player
    rollT: ROLL_TIME,        // die tumble timer (>= ROLL_TIME: landed)
    rollFace: 1,
    shownUsed: new Set(),    // marker cells a runner has visibly reached
    shownSeen: new Set(),    // hidden markers the team has visibly come in sight of (src/game/sight.js)
    unseenYet: new Set(),    // spaces the rules count as seen, whose runner isn't visibly there yet (the map)
    shownKeys: 0,            // key groups whose doors visibly unlocked
    actors: [],              // per seat: { at, face, vis, queue, anim }
    monsters: new Map(),     // id -> { fig, at, face, vis, queue, anim, lunge }
    watch: null,             // { id, until }: the camera visits a monster (when it appears or moves)
    shownFinds: 0,           // how many evidence finds have visibly happened (runner got there)
  };
  // The game being drawn: this device's own (a local session), or an online one (net/remoteSession.js: the server
  // applies the rules and sends everyone the result; app/online.js hands it over with goOnline).
  const local = createLocalSession({ board, onUpdate: (state, events) => handleEvents(state, events) });
  let remote = null;
  const session = {
    get state() { return remote ? remote.state : local.state; },
    dispatch: (action) => {
      const r = remote ? remote.dispatch(action) : local.dispatch(action);
      if (r?.ok && !r.pending) for (const m of moveClips(action)) moveClip(m.seat, m.clip);   // the board action's clip
      return r;
    },
    start: (setup) => local.start(setup),
    snapshot: () => (remote ? null : local.snapshot()),   // an online game is saved by its server, not here
    load: (saved) => local.load(saved),
    get online() { return !!remote; },
  };
  const g = () => session.state;

  // --- players ---------------------------------------------------------------
  const group = new THREE.Group(); // everything the demo shows
  // Damage blobs, lunges and tracers, Death's Door halos (combatFx.js). Only for show: a slip in
  // one of them is logged, never allowed to stop the game's own handling of an event.
  // What the board draws to help the player, and nobody in the town could see: rings, names, health, routes, trails, the spaces in
  // reach. Anything new of that kind goes in here, not in `group`: no scene shows it (cinematic(), below; docs/EVENT_SCENES.md).
  const aids = new THREE.Group();
  aids.name = 'aids';
  group.add(aids);
  const cfxRaw = createCombatFx(group, aids);
  const guard = (f) => (...args) => { try { return f(...args); } catch (err) { console.error(err); return undefined; } };
  const cfx = Object.fromEntries(Object.entries(cfxRaw).map(([k, f]) => [k, typeof f === 'function' ? guard(f) : f]));
  group.visible = false;
  scene.add(group);
  const figureMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  terrainify(figureMat, { bridge: true });
  // Dim, warm 90s incandescent flashlight: a glowing lens and a faint cone.
  // Each figure gets its own pair so its flashlight can flicker on its own
  // at midnight.
  const LENS_COLOUR = new THREE.Color('#ffe2a8'), BEAM_OPACITY = 0.12;
  function flashlightMats() {
    const lensMat = new THREE.MeshBasicMaterial({ color: LENS_COLOUR.clone() });
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffcf8a', transparent: true, opacity: BEAM_OPACITY, depthWrite: false,
      blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    terrainify(lensMat, { bridge: true });
    terrainify(beamMat, { bridge: true });
    return { lensMat, beamMat };
  }
  // Cone along +z from the lens: ~3 m long, ~1.2 m wide at the far end.
  const beamGeo = new THREE.CylinderGeometry(m(0.6), m(0.04), m(3), 16, 1, true)
    .translate(0, m(1.5), 0).rotateX(Math.PI / 2);

  function makeFigure(p) {
    // Built in metres, base at y = 0, facing +z, ~1.75 m tall. Legs hinge at
    // the hips and arms at the shoulders so the figure can jog.
    const HIP = 0.86, SHOULDER = 1.38;
    const groups = { body: [], legL: [], legR: [], armL: [], armR: [] };
    const add = (part, geo, hex) => {
      geo = geo.index ? geo.toNonIndexed() : geo;
      geo.deleteAttribute('uv');
      const c = new THREE.Color(hex);
      const col = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      groups[part].push(geo);
    };
    // Box at (x, y..y+h, z) in metres, relative to a pivot height.
    const box = (part, w, h, d, x, y, z, hex, pivot = 0) =>
      add(part, new THREE.BoxGeometry(m(w), m(h), m(d)).translate(m(x), m(y + h / 2 - pivot), m(z)), hex);
    const skin = '#d8a27c';
    for (const [part, x] of [['legL', -0.09], ['legR', 0.09]]) {
      box(part, 0.13, 0.1, 0.27, x, 0, 0.03, '#f4f2ec', HIP);  // sneaker
      box(part, 0.14, 0.78, 0.16, x, 0.08, 0, '#4f6f9e', HIP); // stonewashed jeans
    }
    for (const [part, x] of [['armL', -0.28], ['armR', 0.28]]) {
      box(part, 0.11, 0.56, 0.13, x, 0.86, 0, p.colour, SHOULDER); // sleeve
      box(part, 0.09, 0.1, 0.1, x, 0.77, 0, skin, SHOULDER);       // hand
    }
    box('body', 0.44, 0.58, 0.26, 0, 0.84, 0, p.colour);          // windbreaker
    box('body', 0.45, 0.12, 0.27, 0, 1.08, 0, p.accent);          // colour-block stripe
    box('body', 0.46, 0.06, 0.28, 0, 0.84, 0, p.accent);          // hem
    box('body', 0.1, 0.08, 0.1, 0, 1.42, 0, skin);                // neck
    add('body', new THREE.SphereGeometry(m(0.13), 12, 9).scale(1, 1.12, 1).translate(0, m(1.6), 0), skin); // head
    add('body', new THREE.SphereGeometry(m(0.135), 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1.04, 1.1, 1.06)
      .translate(0, m(1.615), m(-0.01)), p.hair);                 // hair
    if (p.cap) {
      add('body', new THREE.CylinderGeometry(m(0.14), m(0.14), m(0.07), 14).translate(0, m(1.72), 0), p.accent);
      box('body', 0.18, 0.02, 0.14, 0, 1.69, -0.17, p.accent);    // backwards brim
    }
    // Backpack (on the back, -z), a different kind for each player.
    const strap = (hex) => { box('body', 0.05, 0.46, 0.03, -0.12, 0.92, 0.135, hex); box('body', 0.05, 0.46, 0.03, 0.12, 0.92, 0.135, hex); };
    if (p.pack === 'schoolbag') {          // classic 90s school pack: navy, front pocket, leather patch
      box('body', 0.36, 0.42, 0.16, 0, 0.92, -0.21, '#2b3a6a');
      add('body', new THREE.CylinderGeometry(m(0.18), m(0.18), m(0.16), 12, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2).rotateY(Math.PI / 2).translate(0, m(1.34), m(-0.21)), '#2b3a6a');
      box('body', 0.28, 0.18, 0.06, 0, 0.95, -0.31, '#2b3a6a');
      box('body', 0.06, 0.06, 0.02, 0, 1.06, -0.345, '#7a4a26');
      strap('#1d2748');
    } else if (p.pack === 'neon') {        // neon colour-block pack
      box('body', 0.34, 0.2, 0.15, 0, 0.92, -0.2, '#2fd0c0');
      box('body', 0.34, 0.22, 0.15, 0, 1.12, -0.2, '#f04fa0');
      box('body', 0.35, 0.04, 0.16, 0, 1.11, -0.2, '#f2e830');
      box('body', 0.26, 0.14, 0.05, 0, 0.96, -0.29, '#2b2b6e');
      strap('#222');
    } else if (p.pack === 'daypack') {     // small canvas daypack with a rolled blanket
      box('body', 0.3, 0.32, 0.13, 0, 0.98, -0.2, '#6f6a3e');
      box('body', 0.31, 0.06, 0.14, 0, 1.24, -0.2, '#4a4528');
      add('body', new THREE.CylinderGeometry(m(0.07), m(0.07), m(0.4), 10).rotateZ(Math.PI / 2)
        .translate(0, m(0.92), m(-0.22)), '#8a3a2a');
      strap('#3a3720');
    } else {                               // tall external-frame hiking pack + bedroll
      box('body', 0.34, 0.6, 0.18, 0, 0.84, -0.22, '#a24a2a');
      box('body', 0.03, 0.78, 0.03, -0.19, 0.78, -0.15, '#9a9ca0');
      box('body', 0.03, 0.78, 0.03, 0.19, 0.78, -0.15, '#9a9ca0');
      add('body', new THREE.CylinderGeometry(m(0.09), m(0.09), m(0.44), 10).rotateZ(Math.PI / 2)
        .translate(0, m(1.52), m(-0.22)), '#2f5a3a');
      strap('#4a2a1a');
    }
    // Flashlight in the right hand, pointing forward.
    add('armR', new THREE.CylinderGeometry(m(0.028), m(0.024), m(0.24), 10).rotateX(Math.PI / 2)
      .translate(m(0.28), m(0.82 - SHOULDER), m(0.12)), p.torch);
    add('armR', new THREE.CylinderGeometry(m(0.04), m(0.03), m(0.05), 10).rotateX(Math.PI / 2)
      .translate(m(0.28), m(0.82 - SHOULDER), m(0.26)), p.torch);
    const root = new THREE.Group();   // placed on the ground, turned to face travel
    const torso = new THREE.Group();  // bobs and leans while running
    root.add(torso);
    const mesh = (geos) => {
      const o = new THREE.Mesh(mergeGeometries(geos), figureMat);
      o.castShadow = true;
      o.raycast = () => {};
      return o;
    };
    torso.add(mesh(groups.body));
    const limbs = {};
    for (const [part, pivot] of [['legL', HIP], ['legR', HIP], ['armL', SHOULDER], ['armR', SHOULDER]]) {
      const g = new THREE.Group();
      g.position.y = m(pivot);
      g.add(mesh(groups[part]));
      (part.startsWith('leg') ? root : torso).add(g);
      limbs[part] = g;
    }
    // The flashlight's lens and dim beam (unlit, warm, faint), on the arm.
    const { lensMat, beamMat } = flashlightMats();
    const lens = new THREE.Mesh(new THREE.CircleGeometry(m(0.035), 12).translate(0, 0, 0), lensMat);
    lens.position.set(m(0.28), m(0.82 - SHOULDER), m(0.29));
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.copy(lens.position);
    beam.rotation.x = 0.62; // the arm is held up; aim the beam a little down at the ground ahead
    beam.renderOrder = 4;
    lens.raycast = beam.raycast = () => {};
    limbs.armR.add(lens, beam);
    root.userData = { torso, limbs, phase: 0, run: 0, lensMat, beamMat };
    return root;
  }

  // Name tag: a rounded label in the player's colour with a pointer.
  // `label`: the character's name when the player has one (Mikey...), else P1. The tag widens to fit;
  // userData.aspect (width over height) keeps it in proportion when it's scaled.
  function makeTag(p, label = p.name) {
    const font = '800 40px system-ui, -apple-system, "Segoe UI", sans-serif';
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    g.font = font;
    const w = Math.max(108, Math.ceil(g.measureText(label).width) + 40);
    c.width = w + 20; c.height = 96;
    const mid = c.width / 2;
    g.fillStyle = p.colour;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.lineWidth = 6;
    g.beginPath();
    g.roundRect(10, 6, w, 62, 18);
    g.moveTo(mid - 12, 66); g.lineTo(mid, 90); g.lineTo(mid + 12, 66);
    g.fill(); g.stroke();
    g.fillStyle = '#fff';
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeText(label, mid, 39);
    g.fillText(label, mid, 39);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
    sprite.center.set(0.5, 0);
    sprite.renderOrder = 25;
    sprite.raycast = () => {};
    sprite.userData.aspect = c.width / c.height;
    return sprite;
  }
  // The tag again, with a new label (a character's name, once their model is in).
  function relabel(f, p, label) {
    const fresh = makeTag(p, label);
    f.tag.material.map.dispose();
    f.tag.material.map = fresh.material.map;
    f.tag.material.needsUpdate = true;
    f.tag.userData.aspect = fresh.userData.aspect;
  }

  // Ring under the player whose turn it is.
  // The Shoulder camera (designer, 2026-12-14): rings under the figures (the turn halo, danger, light) and paths on the
  // ground (bots' trails, where a bot is headed) drawn smaller there.
  const CLOSE_RING = 0.75, CLOSE_PATH = 0.5, CLOSE_LIGHT = 0.55;
  const haloMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false });
  terrainify(haloMat, { bridge: true });
  // Red rings under players a monster's declared action would hit.
  const dangerMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: 0.8, depthWrite: false });
  terrainify(dangerMat, { bridge: true });
  // One per damage type: a ring shows in the colour of what's coming.
  const dangerMats = Object.fromEntries(Object.entries(ATTACK_TYPES).map(([k, t]) => {
    const mat = new THREE.MeshBasicMaterial({ color: t.colour, transparent: true, opacity: 0.8, depthWrite: false });
    terrainify(mat, { bridge: true });
    return [k, mat];
  }));
  const dangerRings = [0, 1, 2, 3].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 28).rotateX(-Math.PI / 2).translate(0, 0.014, 0), dangerMat);
    r.raycast = () => {};
    r.renderOrder = 6;
    r.visible = false;
    return r;
  });
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.14, 28).rotateX(-Math.PI / 2).translate(0, 0.012, 0), haloMat);
  halo.raycast = () => {};
  halo.renderOrder = 6;
  aids.add(halo);
  for (const r of dangerRings) aids.add(r);

  const figures = PLAYERS.map((p) => {
    const fig = makeFigure(p);
    const tag = makeTag(p);
    group.add(fig); aids.add(tag);
    return { fig, tag, badge: null, badgeKey: '', codeFig: fig, dressed: undefined };
  });

  // Animated figures from Blender (src/render/characters.js), where public/models/manifest.json lists
  // one. Until (and unless) they load, everyone keeps the code-built figures above.
  const characters = createCharacters({ terrainify, lazyMonsters: true });   // a monster's model is fetched when it appears
  // Who sits in seat k: the New game picker's choice (config.seatCharacters), else the manifest's seats.
  // (A game under way: the character its player has; a saved game carries its own.)
  const seatChoice = (k) => {
    const pl = g()?.players?.[k];
    if (pl && pl.character !== undefined) return pl.character ?? null;
    return (cfg.seatCharacters?.[k] !== undefined ? cfg.seatCharacters[k] : characters.seatId(k)) ?? null;
  };
  // Who a character id is: the game's own copy first (a save), else the lookup (the roster, the starters).
  const characterCard = (id) => (id ? g()?.characters?.[id] ?? CHARACTER_BY_ID[id] ?? null : null);
  // Dress seat k as character `id`: their model from Blender (cards/characters.js model → models/manifest.json),
  // or the code-built figure when there's none (or it hasn't loaded); their name on the tag.
  function dressSeat(k, id) {
    const f = figures[k];
    if (!f || f.dressed === id) return;
    const card = characterCard(id);
    const ch = card?.model ? characters.make(`inv:${card.model}`) : null;
    if (id && card?.model && !ch && !characters.has(`inv:${card.model}`)) {
      // Not loaded yet (only the manifest's seats load up front): fetch it, then dress the seat.
      characters.want(`inv:${card.model}`).then((ok) => { if (ok && seatChoice(k) === id) dressSeat(k, id); }).catch(() => {});
      return;
    }
    f.dressed = id;
    relabel(f, PLAYERS[k], card?.short ?? card?.name ?? PLAYERS[k].name);   // (a survivor's tag drops the rank)
    let target = f.codeFig;
    if (ch) {
      // The flashlight's lens and beam move to the left-hand socket (Y axis points along the torch).
      const { lensMat, beamMat } = f.codeFig.userData;
      const hand = ch.socket('socket_hand_L');
      if (hand) {
        const holder = new THREE.Group();
        holder.scale.setScalar(SOCKET_SCALE);          // the model is in metres; these are in cells
        // (Its direction is set every frame in world terms, below: pointed down at the ground ahead.)
        const lens = new THREE.Mesh(new THREE.CircleGeometry(m(0.035), 12), lensMat);
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.renderOrder = 4;
        lens.position.z = beam.position.z = m(0.132);      // (at the front of the flashlight)
        lens.raycast = beam.raycast = () => {};
        holder.add(lens, beam);
        // The flashlight itself, once the hand props have loaded: its axis is the kit's Y, the beam's the holder's Z.
        characters.want(`prop:${KIT}`).then(() => {
          const tube = characters.propPart(KIT, 'flashlight');
          if (tube) { tube.rotation.x = Math.PI / 2; holder.add(tube); }
        }).catch(() => {});
        hand.add(holder);
        ch.root.userData.torch = holder;
      }
      Object.assign(ch.root.userData, { lensMat, beamMat, phase: 0, run: 0 });
      target = ch.root;
    }
    if (target === f.fig) return;
    target.visible = f.fig.visible;
    target.position.copy(f.fig.position);
    target.rotation.copy(f.fig.rotation);
    group.remove(f.fig);
    group.add(target);
    f.fig = target;
  }
  characters.load().then(() => {
    figures.forEach((f, k) => dressSeat(k, seatChoice(k)));
    characters.want(`prop:${KIT}`).catch(() => {});   // the hand props (docs/SKILL_ANIMATIONS.md D4)
    characters.want(`prop:${SIGNATURE}`).catch(() => {});   // the legendaries' and one-offs' own (Phase 5)
    for (const p of [EVENT_PROPS, CURSED_PROPS, HAZARD_PROPS, OPPORTUNITY_PROPS, TRUCK_PROPS, TOWN_PROPS, SURVIVOR_PROPS, SURVIVOR_STANDS, CRUISER_PROPS, HELICOPTER_PROPS]) characters.want(`prop:${p}`).then(() => { if (p === TOWN_PROPS) { for (const [k, o] of travelTokens) if (k.startsWith('hole:')) { group.remove(o); travelTokens.delete(k); } } if (p === HAZARD_PROPS) syncHazards(); if (p === OPPORTUNITY_PROPS) syncHideouts(); if (p === TRUCK_PROPS || p === TOWN_PROPS) syncTravel(); }).catch(() => {});   // the event scenes' (docs/EVENT_SCENES.md)
  }).catch((err) => console.error(err));

  // A skill's prop in the hand while its clip plays (docs/SKILL_ANIMATIONS.md D5): attached at the socket as the
  // clip starts, gone when it ends (or at its `release`, for a thrown thing). The flashlight in the left hand is
  // put away for a two-handed clip, a left-hand prop, or the flashlight's own skills. Returns the entry.
  const held = [];
  function holdFor(ch, cardId, clip) {
    const p = heldPropOf(cardId, clip);
    const torch = ch.root.userData.torch;
    const stow = !!torch && (TWO_HANDED.has(clip) || p?.hand === 'L' || p?.family === 'flashlight');
    if (stow) torch.visible = false;
    let holder = null;
    const sock = p && ch.socket(`socket_hand_${p.hand}`);
    const mdl = sock && characters.propPart(p.model, p.family, { tint: p.tint });
    if (mdl) {
      holder = new THREE.Group();
      holder.scale.setScalar(SOCKET_SCALE);          // the socket is in metres, the kit in cells
      holder.add(mdl);
      sock.add(holder);
    }
    const release = Number(ch.events?.[clip]?.release);
    const dur = ch.actions[clip]?.getClip().duration ?? 0;
    if (holder && dur) holder.scale.setScalar(0);   // grown in by tickHeld (propGrow)
    const entry = { ch, holder, clip, dur, torch: stow ? torch : null, t: 0, release: release > 0 ? release : null, done: false };
    held.push(entry);
    return entry;
  }
  function letGo(e) {
    if (e.done) return;
    e.done = true;
    e.holder?.removeFromParent();
    if (e.torch) e.torch.visible = true;
  }
  function tickHeld(dt) {
    for (let k = held.length - 1; k >= 0; k--) {
      const e = held[k];
      e.t += dt;
      if (e.release !== null && e.t >= e.release) e.holder?.removeFromParent();
      if (e.holder && e.dur) {
        const os = e.ch.oneShot;
        const t = os?.name === e.clip ? os.action.time : e.t;
        e.holder.scale.setScalar(SOCKET_SCALE * propGrow(t, e.dur));
      }
      if (e.t > 0.2 && !e.ch.busy()) { letGo(e); held.splice(k, 1); }
    }
  }
  // A board action's clip on the one who did it (ACTION_CLIP, by event), once their pawn is there.
  function actionClip(e) {
    const clip = e.type === 'synergy' ? SYNERGY_CLIP[e.id] : ACTION_CLIP[e.type];
    if (clip) moveClip(e.seat, clip, e.cell);
  }
  // `clip` on seat's figure (no prop), once their pawn reaches `cell` (default: their space now).
  function moveClip(seat, clip, cell = g()?.players?.[seat]?.pos) {
    const ch = figures[seat]?.fig.userData.character;
    if (!ch || ch.busy()) return;
    const go = () => { if (ch.busy()) return; holdFor(ch, null, clip); ch.play(clip); };
    if (cell !== undefined && view.actors[seat]) alsoOnArrival(view.actors[seat], cell, go); else go();
  }

  // The sound of each kind of skill (src/app/sound.js), by the clip it plays (src/play/skillAnims.js).
  const SKILL_SOUND = { Melee_Swing: 'swing', Melee_Stab: 'stab', Shoot_Pistol: 'shot', Shoot_Long: 'shot', Throw: 'throw', Cast: 'cast', Use: 'use', Reload: 'reload' };
  // A newer clip sounds like the basic clip it falls back to (Swing_2H: a swing).
  const soundOf = (clip) => {
    for (let c = clip, k = 0; c && k < 5; c = CLIP_FALLBACK[c], k++) if (SKILL_SOUND[c]) return SKILL_SOUND[c];
    return 'use';
  };

  // An animated figure's torch: it rides in the hand, but points where the figure looks (its facing plus the
  // wandering aim), TORCH_DOWN below level, so the beam lands on the ground a few metres ahead and its far
  // end stays out of sight, whatever pose the animation holds the hand in.
  const TORCH_DOWN = 0.62;   // radians (~35°): a 3 m beam from hand height meets the ground before its end
  const _tq = new THREE.Quaternion(), _tq2 = new THREE.Quaternion(), _te = new THREE.Euler(0, 0, 0, 'YXZ');
  function aimTorch(fig, aim) {
    const torch = fig.userData.torch;
    if (!torch?.parent) return;
    _te.set(TORCH_DOWN - aim.pitch, fig.rotation.y + aim.yaw, 0);   // +x pitches +z (the beam) down
    _tq.setFromEuler(_te);
    torch.parent.updateWorldMatrix(true, false);
    torch.parent.getWorldQuaternion(_tq2);
    torch.quaternion.copy(_tq2.invert().multiply(_tq));
  }

  // Carrying an objective item (the heirloom, the candle, the cosor...): a gold
  // badge with its icon bobs over their name tag, so everyone can see who has it.
  function makeBadge(carry) {
    const icons = carry.slice(0, 3).map((c) => itemIcon(c.item));
    const dim = carry.every((c) => c.lit === false);   // only a candle gone out
    const c = document.createElement('canvas');
    const R = 44, W = 24 + icons.length * 2 * R - (icons.length - 1) * 14, H = 2 * R + 24;
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    icons.forEach((icon, n) => {
      const cx = 12 + R + n * (2 * R - 14), cy = H / 2;
      x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2);
      x.fillStyle = 'rgba(20, 16, 8, 0.92)'; x.fill();
      x.lineWidth = 7; x.strokeStyle = dim ? '#8a8f98' : '#f3d27a'; x.stroke();
      x.font = `${R * 1.15}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = '#f3d27a';
      x.fillText(icon, cx, cy + 3);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }));
    sp.center.set(0.5, 0);
    sp.renderOrder = 26;
    sp.raycast = () => {};
    sp.userData.aspect = W / H;
    return sp;
  }
  function placeBadge(f, carry, tag, size, t, k) {
    const key = carry.map((c) => `${c.item}${c.lit === false ? '-out' : ''}`).join(',');
    if (key !== f.badgeKey) {
      if (f.badge) { aids.remove(f.badge); f.badge.material.map.dispose(); f.badge.material.dispose(); f.badge = null; }
      if (key) { f.badge = makeBadge(carry); aids.add(f.badge); }
      f.badgeKey = key;
    }
    if (!f.badge) return;
    const h = size * 0.85;
    f.badge.visible = tag.visible;
    f.badge.scale.set(h * f.badge.userData.aspect, h, 1);
    f.badge.position.set(tag.position.x, tag.position.y + size * 0.8 + h * 0.08 * Math.sin(t * 2.4 + k), tag.position.z);
    f.badge.material.opacity = Math.max(0.75, tag.material.opacity);
  }

  // Choice arrows (up to 4): a plate on the option cell and an arrow.
  const optMat = new THREE.MeshBasicMaterial({ color: '#58e0a0', transparent: true, opacity: 0.55, depthWrite: false });
  const arrowMat = new THREE.MeshBasicMaterial({ color: '#c8ffe4' });
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.28); arrowShape.lineTo(0.2, 0.02); arrowShape.lineTo(0.08, 0.02); arrowShape.lineTo(0.08, -0.22);
  arrowShape.lineTo(-0.08, -0.22); arrowShape.lineTo(-0.08, 0.02); arrowShape.lineTo(-0.2, 0.02); arrowShape.closePath();
  const optionMeshes = DIRS.map(() => {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), optMat);
    const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape).rotateX(-Math.PI / 2), arrowMat);
    arrow.position.y = 0.01;
    plate.renderOrder = arrow.renderOrder = 7;
    plate.raycast = arrow.raycast = () => {};
    g.add(plate, arrow);
    g.visible = false;
    aids.add(g);
    return { g, arrow };
  });
  for (const mat of [optMat, arrowMat]) terrainify(mat, { bridge: true });

  // --- monsters (looks) ---------------------------------------------------------
  // Each monster definition names a `look`; build its figure here. New
  // monsters add a look (or reuse one). Figures face +z, base at y = 0.
  const monsterMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  terrainify(monsterMat, { bridge: true });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#ff5a3a', fog: false });
  terrainify(eyeMat, { bridge: true });
  const glowTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const eyeGlowMat = new THREE.SpriteMaterial({
    map: glowTex, color: '#ff3a1a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const groundGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex, color: '#8a0a10', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  terrainify(groundGlowMat, { bridge: true });
  const monsterLooks = {
    // A gaunt, stooped shape about 2.4 m tall with long arms and ember eyes.
    shade() {
      const parts = [];
      const add = (geo, hex) => {
        geo = geo.index ? geo.toNonIndexed() : geo;
        geo.deleteAttribute('uv');
        const c = new THREE.Color(hex);
        const col = new Float32Array(geo.attributes.position.count * 3);
        for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        parts.push(geo);
      };
      const cloak = '#16141a', skin = '#3a3438';
      add(new THREE.ConeGeometry(m(0.55), m(1.9), 9, 1, true).translate(0, m(0.95), 0), cloak);      // ragged robe
      add(new THREE.CylinderGeometry(m(0.22), m(0.34), m(0.7), 9).translate(0, m(1.95), m(0.08)), cloak); // stooped chest
      add(new THREE.SphereGeometry(m(0.2), 10, 8).scale(0.9, 1.15, 1).translate(0, m(2.35), m(0.22)), skin); // head, thrust forward
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(m(0.05), m(0.04), m(1.3), 6).rotateX(-0.35).translate(s * m(0.34), m(1.55), m(0.28)), skin); // long arm
        add(new THREE.BoxGeometry(m(0.16), m(0.04), m(0.28)).translate(s * m(0.36), m(0.95), m(0.5)), skin);                     // claw
      }
      const root = new THREE.Group();
      const body = new THREE.Group();
      root.add(body);
      const mesh = new THREE.Mesh(mergeGeometries(parts), monsterMat);
      mesh.castShadow = true;
      mesh.raycast = () => {};
      body.add(mesh);
      for (const s of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(m(0.05), 8, 6), eyeMat);
        eye.position.set(s * m(0.08), m(2.38), m(0.39));
        eye.raycast = () => {};
        body.add(eye);
        // A soft ember halo round each eye, visible from any side and far off.
        const halo = new THREE.Sprite(eyeGlowMat);
        halo.position.copy(eye.position);
        halo.scale.setScalar(m(0.55));
        halo.renderOrder = 8;
        halo.raycast = () => {};
        body.add(halo);
      }
      // A faint blood-red stain of light on the ground where it stands.
      const pool = new THREE.Mesh(new THREE.CircleGeometry(m(2.4), 24).rotateX(-Math.PI / 2), groundGlowMat);
      pool.position.y = m(0.06);
      pool.renderOrder = 3;
      pool.raycast = () => {};
      root.add(pool);
      root.userData = { body };
      return root;
    },
  };

  const MONSTER_LOOK = (kind) => monsterDef(kind)?.look ?? 'shade';
  // Card monsters have their own figures (src/monsterModels.js); anything
  // else uses a look from monsterLooks. Each stands on a faint red glow.
  const models = createMonsterModels(terrainify);
  // An animated model from Blender for this monster (loaded already), or null. Hellhounds come as a
  // pack, one hound per action die; the Shadow People have no body on the board (their models rise
  // only to strike: startGrab).
  function animatedMonster(kind) {
    const card = MONSTER_BY_ID[kind];
    if (card?.body === 'none') return null;
    const ch = kind === 'hellhounds' ? characters.makePack(kind, card?.badge ?? 4) : characters.make(kind);
    if (!ch) return null;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(m(2.4), 24).rotateX(-Math.PI / 2), groundGlowMat);
    pool.position.y = m(0.06);
    pool.renderOrder = 3;
    pool.raycast = () => {};
    ch.root.add(pool);
    // the Shambler swells as the night goes on (mo.grown, below)
    const size = ch.root.scale.x;
    ch.root.userData.setGrown = (n) => ch.root.scale.setScalar(size * (1 + 0.12 * Math.max(0, n)));
    return ch.root;
  }
  function monsterFigure(kind) {
    const card = MONSTER_BY_ID[kind];
    const animated = animatedMonster(kind);
    if (animated) return animated;
    const fig = card ? models.buildMonster(kind, { count: card.badge }) : null;
    if (!fig) return (monsterLooks[MONSTER_LOOK(kind)] ?? monsterLooks.shade)();
    if (card.body === 'none') return fig; // nothing stands on the board
    const pool = new THREE.Mesh(new THREE.CircleGeometry(m(2.4), 24).rotateX(-Math.PI / 2), groundGlowMat);
    pool.position.y = m(0.06);
    pool.renderOrder = 3;
    pool.raycast = () => {};
    fig.add(pool);
    return fig;
  }

  // --- placing figures -----------------------------------------------------------
  // Where player k stands in cell i (its own quarter of the cell).
  // A wrecked car (render/landmarks.js B.wreckedCar) fills the front of its walkable cell: there the
  // investigators stand behind it (WRECK_SLOTS), and a step to or from a cell round its front curves round
  // the car (WRECK_VIA). Cell units, in the car's own frame: front (its facing) +z.
  // Its frame: a cell-local point turned onto the board, and the neighbours round its front.
  function wreckFrame(i) {
    const c = grid.cells[i];
    if (c?.sub !== 'wreckedCar') return null;
    const { x, y } = grid.coords(i);
    const face = wreckedCarFace(grid, x, y, c.facing);
    const th = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][face], cos = Math.cos(th), sin = Math.sin(th);
    const turn = ([lx, lz]) => { const sx = c.flip ? -lx : lx; return [sx * cos + lz * sin, -sx * sin + lz * cos]; };
    // The neighbours round its front, by the cell a local offset (in cells, rounded) lands on.
    const at = (l) => { const [dx, dz] = turn(l).map(Math.round); return grid.inBounds(x + dx, y + dz) ? grid.index(x + dx, y + dz) : -1; };
    return { turn, near: { front: at([0, 1]), frontLeft: at([-1, 1]), frontRight: at([1, 1]) } };
  }
  function standAt(k, i) {
    const { x, y } = grid.coords(i);
    const p = cellToWorld(x, y);
    // In a cluttered building (core/clutter.js, the Market): the free floor nearest their quarter.
    const [dx, dz] = wreckFrame(i)?.turn(WRECK_SLOTS[k]) ?? clutterSpot(grid, i, k) ?? SLOTS[k];
    return new THREE.Vector3(p.x + dx, cellTop(i), p.z + dz);
  }
  // A step into, out of or through a cluttered building walks round its aisles, tills and shelves: the route
  // core/clutter.js finds from p0 (in cell from) to p1 (in to), as a smooth curve; null for a straight line (or
  // when neither cell is cluttered), which walks as before.
  function clutterCurve(from, to, p0, p1) {
    const ox = grid.cols / 2, oz = grid.rows / 2;
    const pts = clutterPath(grid, from, to, [p0.x + ox, p0.z + oz], [p1.x + ox, p1.z + oz]);
    if (!pts || pts.length < 3) return null;
    const n = pts.length - 1;
    return roundedPath(pts.map(([x, z], k) => new THREE.Vector3(x - ox, p0.y + (p1.y - p0.y) * (k / n), z - oz)));
  }
  // Through a door with steps outside (render/doorSteps.js): straight down them to the foot, then off to their spot.
  function stepsCurve(from, to, p0, p1) {
    const door = doorwayOf(from, to), foot = door && stepsFoot(door.x, door.z);
    if (!foot) return null;
    const at = new THREE.Vector3(foot.x, door.y, foot.z), down = Math.hypot(p1.x - foot.x, p1.z - foot.z) < Math.hypot(p0.x - foot.x, p0.z - foot.z);
    return roundedPath(down ? [p0, door, at, p1] : [p0, at, door, p1]);
  }
  function roundedPath(v) {
    const n = v.length - 1;
    // Straight runs with each corner rounded off over a short distance (a spline would swing wide into a shelf).
    const path = new THREE.CurvePath();
    let at = v[0];
    for (let k = 1; k < n; k++) {
      const r = Math.min(0.08, at.distanceTo(v[k]) * 0.45, v[k].distanceTo(v[k + 1]) * 0.45);
      const a = v[k].clone().lerp(at, r / Math.max(1e-6, at.distanceTo(v[k]))), b = v[k].clone().lerp(v[k + 1], r / Math.max(1e-6, v[k].distanceTo(v[k + 1])));
      if (at.distanceTo(a) > 1e-6) path.add(new THREE.LineCurve3(at, a));
      path.add(new THREE.QuadraticBezierCurve3(a, v[k], b));
      at = b;
    }
    path.add(new THREE.LineCurve3(at, v[n]));
    return path;
  }
  // The point a step between a wrecked car's cell and a neighbour round its front passes through, or null.
  function wreckVia(from, to) {
    for (const [car, other] of [[from, to], [to, from]]) {
      const w = wreckFrame(car);
      const side = w && Object.keys(w.near).find((k) => w.near[k] === other);
      if (!side) continue;
      const { x, y } = grid.coords(car), p = cellToWorld(x, y);
      const [dx, dz] = w.turn(WRECK_VIA[side]);
      return new THREE.Vector3(p.x + dx, cellTop(car), p.z + dz);
    }
    return null;
  }
  function centreOf(i) {
    const { x, y } = grid.coords(i);
    const p = cellToWorld(x, y);
    return new THREE.Vector3(p.x, cellTop(i), p.z);
  }
  // A step through a door (or a wall's opening): the middle of the edge between the two cells, where the path
  // must pass; null for open ground or a diagonal step (no single edge).
  function doorwayOf(from, to) {
    const a = grid.coords(from), b = grid.coords(to);
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return null;
    const k = dx ? edgeKey('v', dx > 0 ? a.x + 1 : a.x, a.y) : edgeKey('h', a.x, dy > 0 ? a.y + 1 : a.y);
    if (!grid.edgeAt(k)) return null;
    return centreOf(from).lerp(centreOf(to), 0.5);
  }
  // A smooth curve from p0 to p1 that passes through the doorway d at its midpoint (a quadratic Bézier whose
  // control point is set so the curve meets d at t = 0.5), and its direction at t.
  const _c = new THREE.Vector3();
  const doorControl = (p0, d, p1) => _c.copy(d).multiplyScalar(2).addScaledVector(p0, -0.5).addScaledVector(p1, -0.5);
  function throughDoor(p0, d, p1, t) {
    const c = doorControl(p0, d, p1), u = 1 - t;
    return new THREE.Vector3().addScaledVector(p0, u * u).addScaledVector(c, 2 * u * t).addScaledVector(p1, t * t);
  }
  function throughDoorHeading(p0, d, p1, t) {
    const c = doorControl(p0, d, p1);
    return new THREE.Vector3().subVectors(c, p0).multiplyScalar(2 * (1 - t)).addScaledVector(new THREE.Vector3().subVectors(p1, c), 2 * t);
  }
  const running = (a) => !!(a && (a.anim || a.queue.length));
  const inBoard = (i) => i >= 0 && i < grid.cells.length;
  function placeAll(force = false) {
    const s = g();
    if (!s) return;
    s.players.forEach((pl, k) => {
      const a = (view.actors[k] ??= { at: null, face: 0, vis: pl.pos, queue: [], anim: null });
      if (!inBoard(pl.pos) || (!force && running(a))) return;
      if (force) { a.queue = []; a.anim = null; }
      a.at = standAt(k, pl.pos);
      a.vis = pl.pos;
    });
    view.actors.length = s.players.length;
    syncMonsters(force);
  }
  // A Lesser Rakshasa in disguise (game/rakshasa.js): its own figure hidden, a copy of the investigator it wears
  // (their figure and name tag) standing in its place until the disguise falls.
  function dropDecoy(mv) {
    if (!mv.decoy) return;
    group.remove(mv.decoy.fig); aids.remove(mv.decoy.tag);
    mv.decoy = null;
  }
  function tickDisguises(s) {
    for (const mo of s.monsters ?? []) {
      const mv = view.monsters.get(mo.id);
      if (!mv) continue;
      const seat = mo.disguise;
      if (seat === null || seat === undefined || !s.players[seat] || !mv.at) {
        if (mv.decoy) { dropDecoy(mv); mv.fig.visible = true; }
        continue;
      }
      if (!mv.decoy || mv.decoy.seat !== seat) {
        dropDecoy(mv);
        mv.decoy = { seat, fig: makeFigure(PLAYERS[seat]), tag: makeTag(PLAYERS[seat], s.players[seat].name) };
        group.add(mv.decoy.fig); aids.add(mv.decoy.tag);
      }
      mv.fig.visible = false;
      mv.decoy.fig.position.copy(mv.fig.position);
      mv.decoy.fig.rotation.y = mv.fig.rotation.y;
      const d = camera.position.distanceTo(mv.fig.position);
      const size = view.shoulder && !view.top && view.film?.kind !== 'plan' ? Math.max(0.035, d * 0.02) : Math.max(0.14, d * 0.035);
      mv.decoy.tag.position.set(mv.fig.position.x, mv.fig.position.y + terrainHeight(mv.fig.position.x, mv.fig.position.z, { bridge: true }) + m(2.1), mv.fig.position.z);
      mv.decoy.tag.scale.set(size * 0.75 * (mv.decoy.tag.userData.aspect ?? 4 / 3), size * 0.75, 1);
    }
  }
  // Monster figures follow state.monsters (created / removed as needed).
  const fallen = [];   // defeated monsters' animated models, playing Death before they go
  function syncMonsters(force = false) {
    const s = g();
    const ids = new Set((s?.monsters ?? []).map((mo) => mo.id));
    for (const [id, mv] of view.monsters) {
      if (ids.has(id)) continue;
      // Gone (defeated): an animated model with a Death clip plays it out first, then goes.
      const ch = mv.fig.userData.character;
      if (ch?.has('Death') && !force) { ch.die(); fallen.push({ fig: mv.fig, ch, t: 0 }); } else group.remove(mv.fig);
      if (mv.hp) aids.remove(mv.hp.g);
      for (const o of mv.props ?? []) group.remove(o);
      dropDecoy(mv);
      view.monsters.delete(id);
    }
    for (const mo of s?.monsters ?? []) {
      let mv = view.monsters.get(mo.id);
      if (!mv) {
        mv = { fig: monsterFigure(mo.kind), at: null, face: 0, vis: mo.pos, queue: [], anim: null, lunge: 0, lungeDir: 0, born: mo.pos, props: [] };
        group.add(mv.fig);
        view.monsters.set(mo.id, mv);
        force = true;
        if (!mv.fig.userData.character) adoptModel(mo.id, mo.kind);
        else arrive(mv, mo.kind);
      }
      if (inBoard(mo.pos) && (force || !running(mv))) { mv.at = centreOf(mo.pos); mv.vis = mo.pos; if (force) { mv.queue = []; mv.anim = null; } }
      mv.fig.userData.setGrown?.(mo.grown ?? 0);   // the Shambler swells every 5 turns
    }
  }

  // The monster's Blender model, fetched now that it's on the board: it takes the code-built figure's place.
  function adoptModel(id, kind) {
    // The Shadow People's silhouettes: theirs to strike with, and the Strigoi's shadows reaching from afar.
    if (kind === 'shadow-people' || kind === 'strigoi') characters.want('shadow-people').catch(() => {});
    characters.want(kind).then((ok) => {
      const mv = view.monsters.get(id);
      if (!ok || !mv || mv.fig.userData.character) return;
      const fig = animatedMonster(kind);
      if (!fig) return;
      fig.position.copy(mv.fig.position);
      fig.rotation.copy(mv.fig.rotation);
      fig.visible = mv.fig.visible;
      group.remove(mv.fig);
      group.add(fig);
      mv.fig = fig;
      arrive(mv, kind);
    }).catch((err) => console.error(err));
  }
  // A model's entrance. The Strigoi climbs out of its coffin, which stays where it lay (when the model is in
  // before the Strigoi has moved off).
  function arrive(mv, kind) {
    if (kind !== 'strigoi' || mv.vis !== mv.born || running(mv) || !inBoard(mv.born)) return;
    const ch = mv.fig.userData.character;
    characters.want('prop:coffin').then((ok) => {
      if (!ok || mv.props.length || !view.monsters.size || ![...view.monsters.values()].includes(mv)) return;
      const coffin = characters.prop('coffin');
      if (!coffin) return;
      // Its head end (+X) to the Strigoi's back (−Z), so it lies in it as it rises.
      coffin.position.copy(centreOf(mv.born));
      coffin.rotation.y = mv.face + Math.PI / 2;
      group.add(coffin);
      mv.props.push(coffin);
      if (ch?.has('Coffin_Rise') && mv.vis === mv.born && !running(mv)) ch.play('Coffin_Rise');
    }).catch((err) => console.error(err));
  }

  // --- monster health: a ring at its feet, and the damage rising off it ------------------------
  // The bright arc is the health left (green, then amber, then red as it
  // falls), the dim red arc what it has lost; a monster nothing can wear down
  // (∞ health) has none. A hit floats its damage up from the monster.
  const hpLeftMat = new THREE.MeshBasicMaterial({ color: 0x58e0a0, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const hpLostMat = new THREE.MeshBasicMaterial({ color: 0x6a1010, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  const hpBackMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
  for (const mat of [hpLeftMat, hpLostMat, hpBackMat]) terrainify(mat, { bridge: true });
  const R0 = 0.33, R1 = 0.4;
  const arc = (from, len) => new THREE.RingGeometry(R0, R1, Math.max(3, Math.ceil(48 * len / (Math.PI * 2))), 1, from, len).rotateX(-Math.PI / 2);
  function healthRing(mv, mo) {
    if (mo.hp === null || mo.hp === undefined || !mo.maxHp) { if (mv.hp) { aids.remove(mv.hp.g); mv.hp = null; } return; }
    if (!mv.hp) {
      const g2 = new THREE.Group();
      const back = new THREE.Mesh(new THREE.RingGeometry(R0 - 0.015, R1 + 0.015, 48).rotateX(-Math.PI / 2), hpBackMat);
      g2.add(back);
      for (const o of [back]) { o.raycast = () => {}; o.renderOrder = 4; }
      aids.add(g2);
      mv.hp = { g: g2, shown: null, left: null, lost: null, mat: hpLeftMat.clone() };
      terrainify(mv.hp.mat, { bridge: true });
    }
    const h = mv.hp;
    if (h.shown === mo.hp && h.max === mo.maxHp) return;
    // Damage taken since last shown: float it up.
    if (h.shown !== null && mo.hp < h.shown) {
      // A skill's hit already shows its own blob (blocked / through): only the rest floats here.
      const d = h.shown - mo.hp, skip = Math.min(d, mv.skipPop ?? 0);
      mv.skipPop = (mv.skipPop ?? 0) - skip;
      if (d - skip > 0) damagePop(mv, d - skip);
    }
    h.shown = mo.hp; h.max = mo.maxHp;
    for (const k of ['left', 'lost']) if (h[k]) { h.g.remove(h[k]); h[k].geometry.dispose(); h[k] = null; }
    const f = Math.max(0, Math.min(1, mo.hp / mo.maxHp));
    const full = Math.PI * 2, start = Math.PI / 2;       // from the top, clockwise as seen from above
    h.mat.color.set(f > 0.5 ? 0x58e0a0 : f > 0.25 ? 0xf0c040 : 0xff4a3a);
    if (f > 0) { h.left = new THREE.Mesh(arc(start, full * f), h.mat); h.g.add(h.left); }
    if (f < 1) { h.lost = new THREE.Mesh(arc(start + full * f, full * (1 - f)), hpLostMat); h.g.add(h.lost); }
    for (const o of [h.left, h.lost]) if (o) { o.raycast = () => {}; o.renderOrder = 5; o.position.y = 0.002; }
    // "6/10" in front of the ring.
    if (!h.label) {
      h.canvas = document.createElement('canvas');
      h.canvas.width = 256; h.canvas.height = 96;
      h.tex = new THREE.CanvasTexture(h.canvas);
      h.tex.colorSpace = THREE.SRGBColorSpace;
      h.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: h.tex, transparent: true, depthTest: false, fog: false }));
      h.label.renderOrder = 30; h.label.raycast = () => {};
      h.label.scale.set(0.34, 0.13, 1);
      h.label.position.set(0, 0.06, R1 + 0.08);
      h.g.add(h.label);
    }
    const x = h.canvas.getContext('2d');
    x.clearRect(0, 0, 256, 96);
    x.font = '800 60px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(`${mo.hp}/${mo.maxHp}`, 128, 50);
    x.fillStyle = `#${h.mat.color.getHexString()}`; x.fillText(`${mo.hp}/${mo.maxHp}`, 128, 50);
    h.tex.needsUpdate = true;
  }
  const pops = [];
  function damagePop(mv, amount) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    const x = c.getContext('2d');
    x.font = '800 84px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 12; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(`−${amount}`, 128, 66);
    x.fillStyle = '#ff6a5a'; x.fillText(`−${amount}`, 128, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false }));
    sp.renderOrder = 31; sp.raycast = () => {};
    sp.scale.set(0.6, 0.3, 1);
    group.add(sp);
    pops.push({ sp, mv, age: 0 });
  }
  function tickHealth(s, dt) {
    for (const mo of s.monsters ?? []) {
      const mv = view.monsters.get(mo.id);
      if (!mv) continue;
      healthRing(mv, mo);
      if (mv.hp) { mv.hp.g.visible = !!mv.at && mv.fig.visible; if (mv.at) mv.hp.g.position.set(mv.at.x, mv.fig.position.y + 0.012, mv.at.z); }
    }
    for (let k = pops.length - 1; k >= 0; k--) {
      const p = pops[k];
      p.age += dt;
      const at = p.mv.at ?? p.sp.position;
      p.sp.position.set(at.x, at.y + 0.9 + p.age * 0.45, at.z);
      p.sp.material.opacity = Math.max(0, 1 - Math.max(0, p.age - 0.9) / 0.8);
      if (p.age > 1.7) { group.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); pops.splice(k, 1); }
    }
  }

  // --- swarms in flight (Adze): a cloud where each one is, drifting on --------------------------
  const swarmClouds = new Map();   // swarm id -> cloud
  // Flight lines, victim colours and badges (play/swarmGuide.js).
  const swarmGuide = createSwarmGuide({ group: aids, centreOf, board, getState: () => g(), close: () => !!view.shoulder });
  // The monster's declared route and where it strikes (play/monsterRoute.js; the "Monster's route" setting).
  const monsterRoute = createMonsterRoute({ group: aids, centreOf, board, getState: () => g(),
    isShown: (id) => !!view.monsters.get(id)?.fig.visible, enabled: () => cfg.monsterRoute !== false, close: () => !!view.shoulder });
  if (typeof window !== 'undefined') window.addEventListener('watch-settings', () => monsterRoute.sync());
  const syncAt = new Map();        // where a re-coloured cloud picks up from
  function syncSwarms() {
    const live = new Map((g()?.swarms ?? []).map((sw) => [sw.id, sw]));
    for (const [id, c] of swarmClouds) if (!live.has(id)) { group.remove(c); swarmClouds.delete(id); }
    for (const [id, sw] of live) {
      if (!inBoard(sw.pos)) continue;
      let c = swarmClouds.get(id);
      // In its victim's colour; orange once alight (a new cloud where the old one was).
      const tint = swarmGuide.swarmColour(sw);
      if (c && (!!c.userData.burning !== !!sw.burning || c.userData.tint !== tint)) { group.remove(c); swarmClouds.delete(id); syncAt.set(id, c.position.clone()); c = null; }
      if (!c) {
        c = models.makeSwarm({ burning: !!sw.burning, tint });
        c.userData.burning = !!sw.burning;
        c.userData.tint = tint;
        c.userData.goal = centreOf(sw.pos);
        c.position.copy(syncAt.get(id) ?? c.userData.goal);
        syncAt.delete(id);
        group.add(c); swarmClouds.set(id, c);
      }
      c.userData.goal = centreOf(sw.pos);
      // Singed by Fire but not alight: part of the cloud glows orange.
      c.userData.setSinge?.(sw.burning ? 0 : 1 - (sw.hp ?? sw.maxHp ?? 1) / (sw.maxHp ?? SWARM_HP));
    }
    swarmGuide.sync();
    monsterRoute.sync();
  }
  function tickSwarms(t, dt) {
    swarmGuide.tick(t);
    monsterRoute.tick(t);
    for (const [, c] of swarmClouds) {
      c.position.lerp(c.userData.goal, Math.min(1, dt * 1.5));
      c.userData.tick(t);
    }
  }

  // --- townspeople (the Adze's victims) ------------------------------------------------------
  view.npcs = new Map();
  function syncNpcs(reset = false) {
    if (reset) { for (const [, n] of view.npcs) group.remove(n.fig); view.npcs.clear(); }
    for (const v of g()?.npcs ?? []) {
      let n = view.npcs.get(v.id);
      if (!n) {
        n = { fig: models.makeCivilian(v.name) };
        group.add(n.fig);
        view.npcs.set(v.id, n);
      }
      const p = centreOf(v.cell);
      n.fig.position.set(p.x - 0.18, p.y, p.z + 0.18);
      n.fig.userData.setDead(!v.alive);
    }
  }
  // --- survivors from the Event cards (game/rescue.js): in tow at their escort's heels; left behind where found;
  // gone from the board once safe at the van. Each is drawn as the roster model they were dealt (r.model, the
  // same Blender figure they'll have as an investigator), walking and idling with its own clips; the code-built
  // civilian stands in until the model loads, or when there's none.
  view.rescues = new Map();
  view.found = new Map();      // where a scene has each survivor it's about
  function dressRescue(n, r) {
    const key = r.model ? `inv:${r.model}` : null;
    if (!key || n.ch) return;
    if (!characters.has(key)) {
      characters.want(key).then((ok) => { if (ok && view.rescues.get(r.id) === n) dressRescue(n, r); }).catch(() => {});
      return;
    }
    const ch = characters.make(key);
    if (!ch) return;
    n.ch = ch;
    n.fig.userData.body.visible = false;     // the civilian's body (and the Adze's green aura) give way to the model
    n.fig.add(ch.root);
    n.rest = SURVIVORS[r.card]?.rest ?? null;
    for (const w of SURVIVORS[r.card]?.dress ?? []) wearRescue(n, w);
    dressMate(n, r);
  }
  // The other of two (the Elderly Couple), beside them.
  function dressMate(n, r) {
    const mate = SURVIVORS[r.card]?.mate, key = mate && `inv:${mateOf(r.card, r.model)}`;
    if (!mate || n.mate || view.rescues.get(r.id) !== n) return;
    if (!characters.has(key)) { characters.want(key).then((ok) => { if (ok) dressMate(n, r); }).catch(() => {}); return; }
    n.mate = characters.make(key);
    if (!n.mate) return;
    n.mate.root.position.x = m(0.72);
    n.fig.add(n.mate.root);
  }
  // What they came away with (a bandage).
  function wearRescue(n, w) {
    const o = characters.propPart(SURVIVOR_PROPS, w.part), bone = n.ch.root.getObjectByName(w.bone);
    if (!o || !bone) return false;
    o.scale.setScalar(1); o.position.set(...(w.on ?? [0, w.along, 0])); bone.add(o);
    return true;
  }
  function tickRescues(t, s, dt, stepTime) {
    const list = s.rescues ?? [];
    const gone = (r) => r.status === 'safe' || r.status === 'gone';
    for (const [id, n] of view.rescues) if (!list.some((r) => r.id === id && !gone(r))) { group.remove(n.fig); n.ch?.dispose(); n.mate?.dispose(); view.rescues.delete(id); }
    tickSafePlaces(s, dt);
    const tow = new Map();
    for (const r of list) {
      if (gone(r)) continue;
      let n = view.rescues.get(r.id);
      if (!n) {
        n = { fig: models.makeCivilian(r.short ?? r.name), ch: null };
        group.add(n.fig);
        view.rescues.set(r.id, n);
        const p = r.status === 'following' && view.actors[r.seat]?.at ? view.actors[r.seat].at : centreOf(r.cell);
        n.fig.position.set(p.x, p.y, p.z);
        dressRescue(n, r);
      }
      let goal;
      if (r.status === 'following' && view.actors[r.seat]?.at) {
        const k = tow.get(r.seat) ?? 0; tow.set(r.seat, k + 1);
        const a = view.actors[r.seat].at;
        goal = { x: a.x + 0.22 - 0.16 * k, y: a.y, z: a.z + 0.22 };
      } else { const p = centreOf(r.cell); goal = (['met', 'left'].includes(r.status) && view.found.get(r.id)) || { x: p.x + 0.2, y: p.y, z: p.z - 0.2 }; }
      const found = view.found.get(r.id), lying = ['met', 'left'].includes(r.status);
      n.fig.userData.tag.visible = !cinematic();   // (up close their name would fill an Event's scene)
      n.fig.visible = ![scenes.cur, scenes.wait, ...scenes.more].some((c) => c?.sv === r.id);      // (the scene has its own of them)
      if (found && (lying || !n.fig.visible)) { goal = found; n.fig.position.set(found.x, found.y, found.z); n.fig.rotation.y = found.face; }
      // Walk there at an investigator's pace (a little quicker when far behind), not a snap: the board keeps
      // drawing while anyone is still on their way (busy()).
      const gx = goal.x - n.fig.position.x, gz = goal.z - n.fig.position.z, dist = Math.hypot(gx, gz);
      const step = Math.min(dist, (dt / stepTime) * (dist > 1.2 ? 1.6 : 1));
      const dx = dist > 1e-4 ? (gx / dist) * step : 0, dz = dist > 1e-4 ? (gz / dist) * step : 0;
      n.fig.position.set(n.fig.position.x + dx, goal.y, n.fig.position.z + dz);
      n.moving = dist - step > 0.02;
      const dead = r.status === 'dead';
      n.fig.userData.setDead(dead);
      if (n.ch) {
        // Walk (or run) while catching up with their escort, turned the way they go; idle once there.
        const speed = dt > 0 ? (step / dt) * METERS_PER_CELL : 0;   // m/s
        const moving = !dead && step > 1e-4;
        if (moving) n.fig.rotation.y += (((Math.atan2(dx, dz) - n.fig.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
        if (dead && !n.ch.dead) n.ch.die(); else if (!dead && n.ch.dead) n.ch.revive();
        if (n.rest) n.ch.stand(lying ? n.rest : null);
        const wears = SURVIVORS[r.card]?.wears;
        if (wears && !n.worn && r.status === 'following') n.worn = wearRescue(n, wears);
        n.ch.update(dt, { moving, speed });
        if (n.mate) {
          if (dead && !n.mate.dead) n.mate.die(); else if (!dead && n.mate.dead) n.mate.revive();
          n.mate.stand(lying ? SURVIVORS[r.card].mate.rest : null);
          n.mate.update(dt, { moving, speed });
        }
      } else n.fig.userData.tick(t);
    }
  }
  // Safe places for survivors (rescue.js): a Police Cruiser (blue and white) and a Safe House (a green ring at its door).
  view.safeMarks = new Map();
  const houseMat = new THREE.MeshBasicMaterial({ color: 0x58e0a0, transparent: true, opacity: 0.85 });
  // (A scene that is still to show one of them coming has it for now.)
  const bringing = (id) => [scenes.cur, scenes.wait, ...scenes.more].some((c) => c?.id === id);
  function tickSafePlaces(s, dt) {
    const want = new Map();
    for (const p of s.safePoints ?? []) want.set(`car:${p.cell}`, { cell: p.cell, car: true, last: p === s.safePoints.at(-1) });
    for (const h of s.safeHouses ?? []) if (!h.fallen) want.set(`house:${h.anchor}`, { cell: h.anchor, h, last: h === s.safeHouses.at(-1) });
    for (const [k, o] of view.safeMarks) if (!want.has(k)) { o.root.removeFromParent(); o.drop?.(); view.safeMarks.delete(k); }
    for (const [k, w] of want) {
      let o = view.safeMarks.get(k);
      if (!o) {
        if (w.car) {
          o = visits.car();
          if (!o) continue;                       // (its model isn't here yet)
          const { at, yaw } = roadside(w.cell);
          o.root.position.copy(at); o.root.rotation.y = yaw;
        } else {
          const d = doorPose(doorEdges((e) => w.h.doors.includes(e)), w.cell, 'out');
          o = d && visits.welcome(eventStage.words('doorsign', 'COME IN'));
          if (d && !o) continue;
          if (o) { o.root.position.copy(d.at); o.root.rotation.y = d.face; }
          else { const p = centreOf(w.cell), ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.38, 32).rotateX(-Math.PI / 2).translate(0, 0.016, 0), houseMat); ring.renderOrder = 6; ring.raycast = () => {}; ring.position.copy(p); o = { root: ring }; }   // (no door to hang them by)
        }
        (o.root.isMesh ? aids : group).add(o.root);      // (a plain ring, until there's a door to hang a sign on)
        view.safeMarks.set(k, o);
      }
      o.root.visible = !(w.last && bringing(w.car ? 'police-cruiser' : 'safe-house'));
      o.tick?.(dt);
    }
  }
  // Red rings under victims targeted this round.
  const victimRings = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.22, 28).rotateX(-Math.PI / 2).translate(0, 0.014, 0), dangerMat);
    r.raycast = () => {};
    r.renderOrder = 6;
    r.visible = false;
    aids.add(r);
    return r;
  });
  function tickNpcs(t, s) {
    const targeted = new Set((s.monsters ?? []).flatMap((mo) => (mo.intents ?? []).flatMap((i) => i.ops.filter((o) => o.target !== undefined).map((o) => o.target))));
    const living = (s.npcs ?? []).filter((v) => v.alive);
    let k = 0;
    for (const v of s.npcs ?? []) {
      const n = view.npcs.get(v.id);
      if (!n) continue;
      n.fig.userData.tick(t);
      if (n.fig.userData.tag) n.fig.userData.tag.visible = !cinematic();
      // A dead victim's target falls to the next living one.
      const aimed = v.alive && (targeted.has(v.target) || (living.length && [...targeted].some((tg) => !living.some((x) => x.target === tg)) && v === living[0]));
      if (aimed && k < victimRings.length) { victimRings[k].position.copy(n.fig.position); victimRings[k++].visible = true; }
    }
    for (; k < victimRings.length; k++) victimRings[k].visible = false;
  }

  // --- strikes that aren't a lunge: swarms and shadow grabs ---------------------------------
  const SWARM_STEP = 0.16; // seconds per cell for an Adze swarm
  // Combat close-up (designer, 2026-12-07): before any blow (an Attack Obol, a monster's strike, an investigator's
  // attack once the skill is used) every menu fades away, the camera dives in on the investigator being hit or
  // doing the hitting, and only then does the animation play. When it's over the camera eases back out and the
  // menus come back. Blows in a row (several victims, a second monster) go from one close-up to the next.
  const SHOT_IN = 0.35;       // seconds to dive in
  const SHOT_OUT = 0.45;      // seconds to ease back out
  const SHOT_MIN = 0.9;       // the shortest look at the blow, after it starts
  const SHOT_ZOOM = 0.45;     // the camera's distance at the close-up, of what it was
  const SHOT_PAIR = 4;        // spaces apart at most for both to be in it
  const shot = { cur: null, queue: [], dist0: 0, back0: null, out: null };
  function closeUp(at, then, other = () => null) {
    if (view.film?.kind === 'search' && view.film.seat === g()?.cur) { then(); return; }   // (already filmed close)
    if (view.film) endFilm();
    leaveTop(true);
    const req = { at, then, other, start: 0, fired: 0 };
    if (view.hold || !group.visible || !at()) { then(); return; }   // the game-start move, or nothing to look at
    if (shot.cur) { shot.queue.push(req); return; }
    if (!shot.out) { shot.dist0 = camera.position.distanceTo(controls.target); shot.back0 = camera.position.clone().sub(controls.target); }
    shot.out = null;
    req.start = performance.now() / 1000;
    shot.cur = req;
    document.body.classList.add('combat-cam');
  }
  // Is the blow still playing (lunges, grabs, numbers, clips)? Not a strike waiting for its own close-up (anim.wait): that
  // one is queued behind this shot, so waiting for it would hold both for good (two strikes in a row: the Kelpie's).
  const blowBusy = () => grabs.length > 0 || cfx.busy() || swarmClouds.size > 0
    || [...view.monsters.values()].some((mv) => (!mv.anim?.wait && (mv.anim?.attack !== undefined || mv.anim?.swarm)) || mv.lunge > 0 || mv.fig.userData.character?.busy())
    || figures.some((f) => f.fig.userData.character?.busy());
  // The camera to `back` from what it looks at: some of the way (k), round it rather than through it.
  function swing(back, k) {
    tmp.copy(camera.position).sub(controls.target);
    const len = tmp.length();
    if (len < 1e-6) return;
    const to = back.length();
    tmp.divideScalar(len).lerp(back.clone().divideScalar(to), k).normalize().multiplyScalar(len + (to - len) * k);
    camera.position.copy(controls.target).add(tmp);
  }
  // Where a close-up is taken from: the way the player has the camera, close in, wide enough for the other one too when
  // they're near, and steeper when something (a sign, a roof's edge) stands in front of whoever it's on.
  function aimShot(at, other) {
    const near = Math.max(controls.minDistance * 1.6, shot.dist0 * SHOT_ZOOM), aim = { dx: 0, dz: 0, back: shot.back0.clone().setLength(near) };
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), h = Math.hypot(aim.back.x, aim.back.z) || 1;
    const down = [aim.back.x / h, aim.back.z / h], right = [down[1], -down[0]], pitch0 = Math.atan2(aim.back.y, h);
    let dist = near;
    if (other) {
      const dx = other.x - at.x, dz = other.z - at.z;
      if (Math.hypot(dx, dz) <= SHOT_PAIR) {
        aim.dx = dx / 2; aim.dz = dz / 2;
        const w = Math.abs(dx * right[0] + dz * right[1]) / 2 + 0.9, d = Math.abs(dx * down[0] + dz * down[1]) / 2 + 0.9;
        dist = Math.max(near, Math.min(Math.max(near, shot.dist0), Math.max(w / (tanV * camera.aspect), d / tanV)));
      }
    }
    const lift = terrainHeight(at.x, at.z, { bridge: true }), foot = new THREE.Vector3(at.x, at.y, at.z), from = new THREE.Vector3();
    const place = (pitch) => new THREE.Vector3(down[0] * Math.cos(pitch), Math.sin(pitch), down[1] * Math.cos(pitch)).multiplyScalar(dist);
    // (Everything that could stand between: around the middle of the way there.)
    const pieces = piecesNear(foot.clone().addScaledVector(place(pitch0), 0.5), dist * 0.6, { glass: true });
    let best = -1;
    for (const pitch of [pitch0, 1.05, 1.3, 1.5].filter((p, k) => !k || p > pitch0 + 0.1)) {
      const back = place(pitch);
      from.set(at.x + aim.dx + back.x, controls.target.y + back.y - lift, at.z + aim.dz + back.z);
      const seen = seenFrom(from, foot, pieces);
      if (seen > best) { best = seen; aim.back = back; }
      if (seen >= 4) break;
    }
    return aim;
  }
  // The camera's part (from the per-frame camera code). Returns true while it has the camera.
  // (Timed by the clock, not by frames: the first frame after the board has been idle carries a long step.)
  function tickShot(dt) {
    dt = Math.min(dt, 0.05);
    const now = performance.now() / 1000;
    const c = shot.cur;
    if (c) {
      c.start ||= now;
      const at = c.at();
      if (at) {
        c.aim ??= aimShot(at, c.other());
        tmp.set(at.x + c.aim.dx, 0, at.z + c.aim.dz).sub(controls.target);
        tmp.y = 0;
        tmp.multiplyScalar(Math.min(1, dt * 12));
        controls.target.add(tmp);
        camera.position.add(tmp);
        swing(c.aim.back, Math.min(1, dt * 10));
      }
      if (!c.fired && (now - c.start >= SHOT_IN || !at)) { c.fired = now; try { c.then(); } catch (err) { console.error(err); } }
      if (c.fired && now - c.fired >= SHOT_MIN && !blowBusy()) {
        shot.cur = shot.queue.shift() ?? null;
        if (!shot.cur) { shot.out = { start: now }; document.body.classList.remove('combat-cam'); }
      }
      return true;
    }
    if (shot.out) {
      swing(shot.back0, Math.min(1, dt * 8));
      if (now - shot.out.start >= SHOT_OUT) { swing(shot.back0, 1); shot.out = null; view.pan = true; }   // then back to whoever's turn it is
      return true;
    }
    return false;
  }
  // --- a companion's turn, filmed (film.js) ---------------------------------------------
  // Few shots: the plan, then one cut to each thing that matters. Not when Bot speed is Watch (every step walked), in
  // the tutorial or online. The camera only goes along when it follows the players.
  const cuts = () => cfg.botSpeed !== 'watch' && !remote && !g()?.tutorial;
  const botSeat = (k) => !!g()?.players?.[k]?.bot;
  // A companion is still on their way: what they did there isn't shown yet (playView feed, botWatch, bots' banner).
  const traveling = () => cuts() && view.actors.some((a, k) => botSeat(k) && running(a));
  const show = { seat: -1, kind: null, turn: -1, scenes: 0, go: 0, cut: 0 };   // what's on screen; when they may act, and when it may cut
  const holdShot = (go, cut = go) => { const now = performance.now(); show.go = now + go; show.cut = now + Math.max(go, cut); };
  // Is there still something to see before the next bot acts? (A companion setting off, in the plan, holds nothing up.)
  // (A Cursed Object in someone's hands waits for the choice: a companion makes theirs after a moment.)
  const showing = () => (scenes.cur?.scene.held ? (scenes.cur.heldAt ?? 0) < 0.6 : stillShowing());
  const stillShowing = () => performance.now() < show.go || view.actors.some((a, k) => running(a) && !(a.trip === 'out' && botSeat(k)))
    || acting() || !!shot.cur || !!shot.out || !!view.clueTrail || !!view.watch || (!!view.film && blowBusy())
    || drops.length > 0 || grabs.length > 0 || truckView.moves.length > 0;
  const mayCut = () => performance.now() >= show.cut;
  function dip() {
    let el = document.getElementById('filmDip');
    if (!el) { el = document.createElement('div'); el.id = 'filmDip'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
    if (performance.now() - (dip.at ?? 0) < 350) return;   // (one cut, however many parts it has)
    dip.at = performance.now();
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }
  // The cut: everything passed on the way happens now, and they're a few strides from where they stop.
  function cutWalk(a, k) {
    const all = a.anim ? [a.anim, ...a.queue] : [...a.queue], big = all.findIndex((q) => q.big);
    const skip = stepsToCut(all);
    view.cutting = true;
    for (const st of all.splice(0, skip)) { a.vis = st.to; try { st.fx?.(); } catch (e) { console.error(e); } }
    view.cutting = false;
    a.queue = all;
    a.anim = all.length ? { ...all.shift(), t: 0.45 } : null;
    if (a.anim) { a.at = standAt(k, a.anim.from); const p = grid.coords(a.anim.from), q = grid.coords(a.anim.to); a.face = Math.atan2(q.x - p.x, q.y - p.y); }
    a.trip = 'in';
    return big >= 0;
  }
  // The next turn's dice are down and someone is still walking the last one (designer, 2026-12-25): they dash the rest of
  // the way, all of it in CATCH_UP seconds. Only the steps already waiting: a new walk goes at the usual pace.
  function catchUp() {
    for (const a of view.actors) {
      if (!running(a)) continue;
      const left = a.anim ? [a.anim, ...a.queue] : a.queue;
      for (const st of left) st.dash = left.length / CATCH_UP;   // spaces a second
      a.waits = 0;
    }
  }
  // The rest of a companion's walk, out of sight.
  function settle(only = null) {
    let did = false;
    view.actors.forEach((a, k) => {
      if (!botSeat(k) || !running(a) || (only && !only(a))) return;
      did = true;
      view.cutting = true;
      while (a.anim || a.queue.length) {
        const st = a.anim ?? a.queue.shift();
        a.anim = null; a.vis = st.to;
        try { st.fx?.(); } catch (e) { console.error(e); }
      }
      view.cutting = false;
      a.at = standAt(k, a.vis); a.trip = null;
    });
    return did;
  }
  // What's drawn near `at` (walls, furniture, trees; not the figures), to see past: [mesh, instance matrix or null].
  // All as it is before the ground lifts it, as the pawns are: walls, doors and windows are built already lifted, so they
  // come down again.
  // `glass`: windows count too (a figure behind a lit pane is a pale ghost of itself).
  function piecesNear(at, reach, { glass = false } = {}) {
    const flat = (o, mx) => {
      const mt = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mt.userData?.terrainNone) return mx;
      const at0 = ball.center, down = mx.clone();
      down.elements[13] -= terrainHeight(at0.x, at0.z, { bridge: true });
      return down;
    };
    const out = [], ball = new THREE.Sphere(), one = new THREE.Matrix4();
    const solid = (o) => { const mt = Array.isArray(o.material) ? o.material[0] : o.material; return mt && ((glass && mt.userData?.glass) || !(mt.transparent && mt.opacity < 0.9) && mt.depthWrite !== false); };
    const walk = (o) => {
      if (o === group || !o.visible || o.userData.seeThrough) return;
      if (o.isMesh && o.geometry?.attributes?.position && solid(o)) {
        if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
        const near = (mx) => { ball.copy(o.geometry.boundingSphere).applyMatrix4(mx); return ball.center.distanceTo(at) < ball.radius + reach; };
        if (o.isInstancedMesh) for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, one); one.premultiply(o.matrixWorld); if (near(one)) out.push([o, flat(o, one.clone())]); }
        else if (near(o.matrixWorld)) out.push([o, flat(o, o.matrixWorld)]);
      }
      for (const c of o.children) walk(c);
    };
    walk(scene);
    return out;
  }
  const filmRay = new THREE.Raycaster(), filmProbe = new THREE.Mesh(), filmHits = [];
  // How many of their knees, chest and head the camera at `pos` can see (0-3; the head and chest count double).
  const BODY = [[0.5, 1], [1.15, 2], [1.6, 2]], LOW = [[0.3, 2], [0.75, 2], [1.2, 1]];   // [metres up, worth]
  function seenFrom(pos, foot, pieces, points = BODY) {
    let n = 0;
    for (const [up, worth] of points) {
      const to = tmp.set(foot.x, foot.y + m(up), foot.z).sub(pos), len = to.length();
      filmRay.set(pos, to.normalize()); filmRay.near = 0; filmRay.far = len - 0.04;
      filmHits.length = 0;
      for (const [o, mx] of pieces) {
        filmProbe.geometry = o.geometry; filmProbe.material = o.material; filmProbe.matrixWorld.copy(mx);
        filmProbe.raycast(filmRay, filmHits);
        if (filmHits.length) break;
      }
      if (!filmHits.length) n += worth;
    }
    return n;
  }
  // How much stands where a scene's props would, in front of someone at `foot` facing `yaw` (0: clear floor).
  function clutter(foot, yaw, pieces, big = 1) {
    let n = 0;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    for (const up of [0.3, 0.65, 1.2]) for (const side of [-0.45 * big, 0, 0.45 * big]) {
      filmRay.set(tmp.set(foot.x + fz * m(side), foot.y + m(up), foot.z - fx * m(side)), new THREE.Vector3(fx, 0, fz));
      filmRay.near = 0; filmRay.far = m(1.15 * big);
      filmHits.length = 0;
      for (const [o, mx] of pieces) {
        filmProbe.geometry = o.geometry; filmProbe.material = o.material; filmProbe.matrixWorld.copy(mx);
        filmProbe.raycast(filmRay, filmHits);
        if (filmHits.length) { n++; break; }
      }
    }
    return n;
  }
  // How much stands within these distances of someone at `foot` facing `yaw` (metres ahead, behind, to their left, right).
  // Those pieces' triangles at the two heights hemmed() looks at, and no others, as one piece: for asking it many times over
  // on the same floor (a shop's shelves are tens of thousands of triangles).
  function nearby(pieces, at, reach) {
    const pos = [], p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], a = at.y + m(0.3), b = at.y + m(0.9);
    for (const [o, mx] of pieces) {
      const g = o.geometry, v = g.attributes.position, ix = g.index, n = ix ? ix.count : v.count;
      const e = mx.elements;
      for (let i = 0; i + 2 < n; i += 3) {
        let top = -Infinity, low = Infinity;
        for (let k = 0; k < 3; k++) {
          const j = ix ? ix.getX(i + k) : i + k, y = e[1] * v.getX(j) + e[5] * v.getY(j) + e[9] * v.getZ(j) + e[13];
          if (y > top) top = y;
          if (y < low) low = y;
        }
        if (!((low <= a && top >= a) || (low <= b && top >= b))) continue;
        for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(v, ix ? ix.getX(i + k) : i + k).applyMatrix4(mx);
        if (Math.min(p[0].x, p[1].x, p[2].x) > at.x + reach || Math.max(p[0].x, p[1].x, p[2].x) < at.x - reach || Math.min(p[0].z, p[1].z, p[2].z) > at.z + reach || Math.max(p[0].z, p[1].z, p[2].z) < at.z - reach) continue;
        for (const q of p) pos.push(q.x, q.y, q.z);
      }
    }
    if (!pos.length) return [];
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return [[{ geometry, material: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }) }, new THREE.Matrix4()]];
  }
  function hemmed(foot, yaw, pieces, reach) {
    let n = 0;
    reach.forEach((far, k) => {
      const y = yaw + [0, Math.PI, Math.PI / 2, -Math.PI / 2][k], fx = Math.sin(y), fz = Math.cos(y);
      for (const up of [0.3, 0.9]) for (const side of [-0.35, 0, 0.35]) {
        filmRay.set(tmp.set(foot.x + fz * m(side), foot.y + m(up), foot.z - fx * m(side)), new THREE.Vector3(fx, 0, fz));
        filmRay.near = 0; filmRay.far = m(far);
        filmHits.length = 0;
        for (const [o, mx] of pieces) {
          filmProbe.geometry = o.geometry; filmProbe.material = o.material; filmProbe.matrixWorld.copy(mx);
          filmProbe.raycast(filmRay, filmHits);
          if (filmHits.length) { n++; break; }
        }
      }
    });
    return n;
  }
  const filmable = (a) => cuts() && view.follow && !view.hold && !!a?.at && group.visible;
  const camBack = () => (view.film ?? view.top)?.back ?? camera.position.clone().sub(controls.target);   // how the player had the camera
  // A shot of its own: `kind` 'plan' (wide, everything on the board shown) or 'search' (low and close).
  function startFilm(kind, seat, pos, target, lit, push) {
    const back = camBack();
    leaveTop(false);
    view.film = { kind, seat, start: performance.now(), pos, target, push, back };
    onFilm(kind, view.shoulder, lit);
    document.body.classList.toggle('film-cam', kind === 'search');
    document.body.classList.toggle('film-plan', kind === 'plan');
    dip();
  }
  // The part of the screen the clock, the monster's card and the dock leave free: its height, and its middle below the
  // screen's (both as parts of half the screen's height).
  // `coach`: on a narrow screen, below the tutorial's card too (the spaces to tap must not lie under it).
  function freeScreen({ coach = false } = {}) {
    const H = window.innerHeight, box = (q) => document.querySelector(q)?.getBoundingClientRect();
    const low = Math.min(H, ...['#goBar', '#playHud'].map(box).filter((b) => b?.height && b.top > H / 2).map((b) => b.top));
    const top = Math.max(Math.min(H * 0.3, Math.max(H * 0.09, ...['#botBanner', '#monsterTrack', '#pickBar'].map(box).filter((b) => b?.height && b.top < H / 3).map((b) => b.bottom))), coach && window.innerWidth <= 520 ? Math.min(H * 0.42, (box('#tutCoach')?.bottom ?? 0) + 8) : 0);
    const W = window.innerWidth, dock = box('#playHud'), side = dock?.height > H / 2 && dock.left > W / 2 ? dock.left / W : 1;   // (on its side: the dock at the right)
    return { free: Math.max(0.3, (low - top) / H), mid: (top + low) / H - 1, side };
  }
  // The plan: them, the way they mean to go and where to, as they set off.
  function filmPlan(seat, plan) {
    const a = view.actors[seat], colour = g()?.players[seat]?.colour;
    settle();
    Object.assign(show, { seat, turn: g()?.turn, scenes: 0, kind: null });
    if (!filmable(a)) { holdShot(500); return; }
    const path = (plan?.path ?? []).filter(inBoard);
    const pts = [a.at.clone(), ...path.slice(1).map((c) => centreOf(c))];
    const back = camBack(), yaw = Math.atan2(back.x, back.z), pitch = 0.95;
    const right = [Math.cos(yaw), -Math.sin(yaw)], down = [Math.sin(yaw), Math.cos(yaw)];
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * camera.aspect;
    const { free, mid } = freeScreen();
    // A way too long for the shot (a phone, across town) is shown from their end: they are always in it.
    const FAR = 34, box = [Infinity, -Infinity, Infinity, -Infinity];
    const backOff = (b) => Math.max(((b[1] - b[0]) / 2 + 2.1) / tanH, (((b[3] - b[2]) / 2) * Math.sin(pitch) + 1.6) * 1.15 / (tanV * free));
    for (const p of pts) {
      const u = p.x * right[0] + p.z * right[1], v = p.x * down[0] + p.z * down[1];
      const wider = [Math.min(box[0], u), Math.max(box[1], u), Math.min(box[2], v), Math.max(box[3], v)];
      if (p !== pts[0] && backOff(wider) > FAR) break;
      box.splice(0, 4, ...wider);
    }
    const u = (box[0] + box[1]) / 2, v = (box[2] + box[3]) / 2;
    const dist = THREE.MathUtils.clamp(backOff(box), 6, FAR);
    const at = v - (mid * tanV * dist) / Math.sin(pitch);   // (its middle in the middle of the free part)
    const target = new THREE.Vector3(u * right[0] + at * down[0], 0, u * right[1] + at * down[1]);
    target.y = terrainHeight(target.x, target.z);
    const pos = new THREE.Vector3(down[0] * Math.cos(pitch), Math.sin(pitch), down[1] * Math.cos(pitch)).multiplyScalar(dist).add(target);
    startFilm('plan', seat, pos, target, true, 0.06);
    show.kind = 'plan';
    showTrail(path, colour, 5);
    showBotTarget(path.length > 1 ? plan.cell : null, colour, seat);
    holdShot(PLAN_LOOK, MIN_SHOT);
  }
  // The next scene of their turn ('search', 'skill', 'end'): they get there, in a new shot if it needs one, with `haul`
  // things picked up on the way to be read. Returns true if it cut.
  function filmArrive(seat, kind, haul = 0) {
    const a = view.actors[seat], walked = running(a) || !!a?.walkedOff;
    if (show.turn !== g()?.turn || show.seat !== seat) Object.assign(show, { seat, turn: g()?.turn, scenes: 0, kind: null });
    if (a) a.walkedOff = false;
    if (!needsCut(kind, { walked, shot: show.kind, scenes: show.scenes, haul })) {
      if (kind !== 'end') show.scenes++;
      return false;
    }
    if (running(a)) cutWalk(a, seat);
    showBotTarget(null);
    show.scenes++;
    const read = Math.min(HAUL_MAX, haul * HAUL_EACH), in_ = running(a) ? ARRIVE * 1000 : 0;
    if (!filmable(a)) { holdShot(in_ + read); return false; }
    if (kind === 'search') { filmClose(seat); holdShot(in_ + SEARCH_BEAT + read, MIN_SHOT); } else {
      homeShot(seat);
      holdShot(kind === 'end' ? Math.max(MIN_SHOT, in_ + 900 + read) : in_ + 300 + read, MIN_SHOT);
    }
    return true;
  }
  // The player's own view of the board, over `seat`.
  function homeShot(seat) {
    const a = view.actors[seat], back = camBack(), cell = a.anim?.to ?? a.vis;
    dropFilm();
    const at = standAt(seat, cell);
    controls.target.set(at.x, 0, at.z);
    camera.position.copy(controls.target).add(back);
    show.kind = 'view';
    view.snap = view.shoulder; view.pan = view.shoulder;
    dip();
  }
  // A scene in a room is filmed from under its ceiling (render/sceneShell.js), however low that brings the camera.
  function underRoof(from, roof) { if (roof !== null) from.y = Math.min(from.y, roof - m(0.25) - terrainHeight(from.x, from.z, { bridge: true })); return from; }
  // Low, beside where they'll stand.
  function filmClose(seat) {
    const a = view.actors[seat], cell = a.anim?.to ?? a.vis, at = standAt(seat, cell), c = centreOf(cell);
    const y = at.y + terrainHeight(at.x, at.z, { bridge: true });
    const target = new THREE.Vector3(at.x, y + m(1), at.z), pos = new THREE.Vector3();
    // (Low if they can be seen from there; higher over the furniture; from above when they're boxed in. The board is
    // lifted by its terrain in the shader, so the looking is done without it.)
    const sides = filmSides(grid, cell, a.face ?? 0, unlockedFn(g(), board));
    const roof = shell?.ceilingAt(cell) ?? null;
    if (roof !== null) shell.enter(cell); else shell?.leave();
    const pieces = piecesNear(at, 1.4, { glass: true }), from = new THREE.Vector3();
    let best = 2;
    look: for (const up of [1.7, 3, 4.5]) {
      for (const side of sides) {
        const n = Math.hypot(...side), d = n > 1 ? 1.25 : 1.05;
        from.set(c.x + (side[0] / n) * d, at.y + m(up), c.z + (side[1] / n) * d);
        underRoof(from, roof);
        const seen = seenFrom(from, at, pieces);
        if (seen > best) { best = seen; pos.copy(from); pos.y += y - at.y; }
        if (seen === 5) break look;
      }
    }
    if (best === 2) pos.set(at.x - Math.sin(a.face ?? 0) * 0.5, Math.min(y + 1.5, (roof ?? Infinity) - m(0.25)), at.z - Math.cos(a.face ?? 0) * 0.5);
    if (roof === null && pos.y < y + m(2.6)) shell?.enter(cell);
    startFilm('search', seat, pos, target, litAt(g(), board, cell), 0.22);
    show.kind = 'search';
  }
  // Something was found, or a skill used: hold on it (ms), then they may walk out of the shot before the next cut.
  function filmHold(ms) { holdShot(ms, ms + WALK_OFF); }
  function dropFilm() {
    const f = view.film;
    if (!f) return null;
    view.film = null; shell?.leave();
    onFilm(null, view.shoulder);
    document.body.classList.remove('film-cam', 'film-plan');
    return f;
  }
  // Back to the player's own view, over whoever is up.
  function endFilm() {
    const f = dropFilm();
    if (!f) return;
    const at = view.actors[g()?.cur]?.at ?? f.target;
    controls.target.set(at.x, 0, at.z);
    camera.position.copy(controls.target).add(f.back);
    if (view.clueTrail) view.clueTrail.start = performance.now();   // (its trail waited for the shot)
    show.kind = 'view'; show.seat = g()?.cur ?? -1;
    view.snap = view.shoulder; view.pan = view.shoulder;
    dip();
  }
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
  function tickFilm() {
    const f = view.film, now = performance.now();
    shell?.tick();
    if (now >= f.start + 25000 && !scenes.cur) { endFilm(); return; }   // (never stuck in a shot)
    const k = Math.min(1, (now - f.start) / 4500) * f.push;   // a slow push in
    controls.target.copy(f.target);
    camera.position.copy(f.pos).lerp(f.target, k);
    // It may darken the room, for as long as the shot lasts (its `show.dim`, 0 to 1).
    const dim = scenes.cur?.out?.clue?.show.dim;
    if (dim !== undefined || f.tone) renderer.toneMappingExposure = (f.tone ??= renderer.toneMappingExposure) * (1 - 0.86 * (dim ?? 0));
    // A clue being found may draw the camera in on itself (its `show.zoom`, 0 to 1; `close`: from where, at what).
    const clue = scenes.cur?.out?.clue, near = clue?.show.zoom > 0 && ((camera.aspect < 0.8 && clue.show.closeTall) || clue.show.close);     // (`closeTall`: on a phone held upright, where it must be another)
    controls.maxPolarAngle = Math.PI * (clue?.show.up > 0 ? 0.9 : 0.5);      // (`up`: it looks up, past level)
    if (near) {
      const spot = ([x, y, z]) => { const p = clue.at(x, z); p.y += terrainHeight(p.x, p.z, { bridge: true }) + m(y); return p; };
      controls.target.lerp(spot(near.at), clue.show.zoom); camera.position.lerp(spot(near.from).sub(spot(near.at)).multiplyScalar(Math.min(1.35, Math.max(1, 1.05 / camera.aspect))).add(spot(near.at)), clue.show.zoom);     // (farther off on a phone's narrow screen)
    }
    // Something heavy comes down (its `show.shake`, 0 to 1): the shot jolts, a little.
    const jolt = calm.matches ? 0 : m(0.035) * (clue?.show.shake ?? 0);
    if (jolt > 1e-5) { const y = jolt * Math.sin(now * 0.055), x = jolt * 0.6 * Math.sin(now * 0.041 + 1); camera.position.y += y; camera.position.x += x; controls.target.y += y * 0.6; controls.target.x += x * 0.4; }
  }
  // Something else has the camera: a blow, a monster on the move, a Care Package, a clue's trail (once the find is read).
  const filmOver = () => !scenes.cur && (!!shot.cur || !!shot.out || (performance.now() >= show.go && (!!view.watch || drops.length > 0 || !!view.clueTrail)));
  // A tap while a companion plays: on to the next shot. False when there was nothing to skip.
  function skipShow() {
    if (skipScene()) { show.go = show.cut = 0; return true; }
    const did = settle((a) => a.trip !== 'out') || performance.now() < show.cut;
    show.go = show.cut = 0;
    if (did) onChange();
    return did;
  }

  // --- an event, acted out (docs/EVENT_SCENES.md) -------------------------------------------
  // A Mindset card: what its investigator sees, and what it does to them. It waits for the pawn to be there and for
  // whatever clip is playing, then has the camera to itself; a tap ends it. One at a time.
  const eventStage = createEventStage({ group, characters, terrainify, sound: (name, opts) => sfx(name, opts) });
  const scenes = { wait: null, cur: null, more: [] };     // (`more`: the Tarot Cards bring several at once)
  // What the rules have done already and the scene hasn't come to yet: it shows at the clip's event of that name ('hurt' one
  // blow at a time), or when the scene ends. False when there's no such scene: show it now.
  function later(seat, kind, fn) {
    const c = [scenes.cur, scenes.wait].find((x) => x && x.seat === seat && (x.answered || x.id === CURSE.id || x.id === ATTACK || x.id === FIND || TOWN[x.id]));
    if (!c || view.cutting) return false;
    (c.later ??= []).push({ kind, fn });
    return true;
  }
  const HAPPENS = { rise: 'rise', hurt: 'hurt', reveal: 'reveal', card: 'card', card2: 'card', card3: 'card' };
  function happened(c, name) {
    const kind = HAPPENS[name];
    if (name === 'reveal') sceneSays(c);
    if (name === 'truck') filmTruck(c);
    if (name === 'rise') filmRise(c);
    if (TOWN[c.id] || c.id === 'hidden-passage') townHappens(c, name);
    if (c.later && TOWN[c.id]?.hurt === name) { const hits = c.later.filter((x) => x.kind === 'hurt'); c.later = c.later.filter((x) => x.kind !== 'hurt'); for (const x of hits) x.fn(); }
    if (name === 'see' && c.id === CURSE.id) onSceneSays(CURSE.says(g()?.players[c.seat]?.name), false);
    if (name === 'hurt' && c.id === CURSE.id && !c.later && c.auto) { c.falls = true; c.fell = 0; }     // (the review: no rules behind it)
    if (!kind || !c.later) return;
    const due = c.later.filter((x) => x.kind === kind);
    for (const x of kind === 'reveal' ? due : due.slice(0, 1)) { c.later.splice(c.later.indexOf(x), 1); x.fn(); }
  }
  const flushScene = (c) => { const rest = c?.later ?? []; if (c) c.later = null; for (const x of rest) x.fn(true); };
  // Killed by what's in their scene: on their feet until it gets there.
  const standing = (k) => [scenes.cur, scenes.wait].some((c) => c?.seat === k && c.later?.some((x) => x.kind === 'hurt'));
  // An Attack Obol, acted out (docs/ATTACK_SCENES.md). `strike(true)`: what it did, in the scene; `strike()`: with no scene to
  // have it in. False when somebody is in the middle of another scene.
  let lastHow = null, attacks = 0;
  function attackScene(e, strike, opts = {}) {
    if ([scenes.cur, scenes.wait, ...scenes.more].some((c) => c && c.id !== ATTACK)) return false;
    const sight = opts.sight ? attackSight(opts.sight) : attackSightFor(e.attack, grid, e.cell, (g()?.turn ?? 0) * 31 + e.cell + 7 * attacks++, lastHow);
    if (!sight || view.cutting || !group.visible) return false;
    const w = { seat: e.seat, cell: e.cell, id: ATTACK, sight, short: opts.short ?? (botSeat(e.seat) || undefined), onEnd: opts.onEnd, patience: opts.patience, since: performance.now(),
      out: { type: e.attack, tier: e.attackTier, outcome: e.outcome, inside: grid.cells[e.cell].area === 'indoor', lit: litAt(g(), board, e.cell) } };
    lastHow = sight.how;
    w.later = [{ kind: 'hurt', fn: (end) => { if (!end && scenes.cur && falls(e.outcome)) { scenes.cur.fell = 0; scenes.cur.out.fell = true; } strike(!end); } }];
    if (scenes.wait || scenes.cur) scenes.more.push(w); else scenes.wait = w;
    return true;
  }
  // A clue, as it's found (docs/EVIDENCE_ART.md, "Finding it"). `found`: the Casebook has it, once they've seen what they saw.
  // False when that clue has no scene, or there's nowhere to have it.
  let finds = 0;
  function findScene(e, found, opts = {}) {
    const at = e.shown >= 0 ? e.shown : e.cell, sight = opts.sight ? findSight(opts.sight) : findFor(e.kind, e.code, (g()?.turn ?? 0) * 31 + e.cell + finds++, grid.cells[at].area);
    if (!sight || !(e.seat >= 0) || view.cutting || !group.visible) return false;
    const w = { seat: e.seat, cell: e.cell, id: FIND, sight, short: opts.short ?? (botSeat(e.seat) || undefined), onEnd: opts.onEnd, patience: opts.patience ?? 8, since: performance.now(), out: { at, kind: e.kind, code: e.code, pond: e.pond }, later: [{ kind: 'end', fn: found }] };
    if (sight.gear) characters.want(gearOf(sight)).catch(() => {});
    discoveries.prepare(clueOf(w));
    if (scenes.wait || scenes.cur) scenes.more.push(w); else scenes.wait = w;
    return true;
  }
  const sided = (shot, side) => ({ ...shot, turns: shot.turns.map((y) => y * side) });     // (from the side where it happens: 1 their left, -1 their right)
  const clueOf = (w) => ({ cell: w.out.at, visual: w.sight.visual, kind: w.out.kind, code: w.out.code, pond: w.out.pond, lair: false });
  const gearOf = (sight) => `prop:${handPropOf(sight.gear).model}`;
  // They're put before it on the cut (and back after): as near as there's floor for them, and room to walk in from their left.
  function toFind(w, short) {
    const clue = discoveries.stage(clueOf(w)), a = view.actors[w.seat];
    if (!clue) return false;
    { const roof = shell?.ceilingAt(clueOf(w).cell) ?? (clue.beyond >= 0 ? shell?.ceilingAt(clue.beyond) : null) ?? null, p = clue.at(0, 0); if (roof !== null) clue.show.roof = (roof - p.y - terrainHeight(p.x, p.z, { bridge: true })) / m(1); }      // (how high the ceiling is over it, metres)
    const full = leadOf(w.sight, short), mid = clue.at(0, clue.show.mid ?? 2), pieces = nearby(piecesNear(mid, m(6)), mid, m(6)), up = w.sight.walk === 'up', from = w.sight.walk === 'back' ? 1 : -1;
    // (Up to it they come from behind where they stop; along it, from their left, or `back` along it, from their right.)
    const stops = stopsFor(w.sight, clue.show), side = up ? clue.face : clue.face + from * Math.PI / 2;
    let best = null;
    const there = new Map();
    // (Clear where they stop, and all the way there: looked along from where they set out, for a ray from inside a seat misses it.)
    look: for (const [lead, less] of [[full, 0], [full * 0.55, 0.4], ...(up ? [[full * 0.3, 0.8]] : [])]) for (const s of stops) {
      const { x, z, worse } = s, far = paceOf(w.sight) * lead, [x0, z0] = up ? [x, z + far] : [x + from * far, z];
      if (s.wall !== false && (Math.min(x, x0) < -3 || Math.max(x, x0) > 2.9 || z0 > 6.2)) continue;
      let k = worse + less;
      if (best && k >= best.k) continue;
      if (!there.has(s)) there.set(s, hemmed(clue.at(x, z), clue.face, pieces, w.sight.room ?? [0.45, 0.4, 0.35, 0.35])
        + (w.sight.view ? 2 * hemmed(clue.at(clue.show.hole[0], z), clue.face, pieces, [z - 0.3, 0, 0, 0]) : 0));     // (nothing between them and the hole)
      k += there.get(s);
      if (!best || k < best.k) k += hemmed(clue.at(x0, z0), side, pieces, [far + (up ? 0.1 : 0.35), 0.3, 0, 0]);
      if (!best || k < best.k) best = { k, at: clue.at(x, z), s, lead };
      if (best.k === 0) break look;
    }
    best ??= { at: clue.at(Math.max(-1.5, Math.min(2.6, stops[0].x)), stops[0].z), s: stops[0], lead: full * 0.55 };
    w.out.lead = best.lead;
    w.home = { at: a.at.clone(), face: a.face, vis: a.vis };
    a.at.copy(best.at); a.face = clue.face;
    w.out.clue = clue; clue.stop = best.s; clue.away = best.s.z - 0.1;
    return true;
  }
  const attackOf = (mid) => [scenes.cur, scenes.wait, ...scenes.more].find((c) => c?.out?.riser !== undefined && c.out.riser === mid);
  // What it raises stays out of sight until its scene has come to it; then up out of the ground, and they turn to it.
  function risesIn(e, shown) {
    const c = [...scenes.more, scenes.wait, scenes.cur].find((x) => x?.id === ATTACK && x.out.riser === undefined && x.out.tier === e.tier);
    if (!c) return false;
    c.out.riser = e.id; c.out.rises = true;     // (in `out`: the scene, once it runs, is a copy)
    c.out.riserAt = centreOf(e.cell);
    c.later.push({ kind: 'rise', fn: () => { c.out.risen = performance.now(); shown(); } });
    return true;
  }
  const ROOM = { Thrown: [0.9, 2, 0.5, 0.5], Dragged: [2, 1, 0.5, 0.5], Shoved: [0.5, 0.5, 3, 0.6], rest: [0.8, 0.8, 0.6, 0.6] };     // metres clear: ahead, behind, left, right
  const RISE = { savage: 0.9, devastating: 1.5 };       // seconds
  // How far under the ground it still is (0 to 1), or null: not to be seen.
  function riserDepth(mid) {
    const c = attackOf(mid);
    if (!c) return 0;
    if (c.out.risen === undefined) return null;
    const u = Math.min(1, (performance.now() - c.out.risen) / 1000 / RISE[c.out.tier]);
    return (1 - u) ** 2;
  }
  function filmRise(c) {
    const a = view.actors[c.seat], to = c.out.riserAt;
    if (!a?.at || !to) return;
    const dx = to.x - a.at.x, dz = to.z - a.at.z, far = Math.hypot(dx, dz) / m(1);
    if (far > 0.3) a.face = Math.atan2(dx, dz);
    if (c.filmed) c.filmed = filmScene(c.seat, a.face, { ...SHOTS['attack-rise'], ahead: Math.min(3.5, far / 2), size: SHOTS['attack-rise'].size * Math.max(1, far / 3.2), pair: [0, far] }, c.cell);
  }
  // What it did to them, on top of the blow's own sound (attackActs.js): bone for a body; for a mind or a spirit, what it leaves.
  function woundSound(e) {
    const at = { at: view.actors[e.seat]?.at };
    if (falls(e.outcome)) { sfx('death', at); return; }
    if (e.outcome !== 'injured') return;
    if (e.attack === 'P') { sfx('hurt', at); sfx('injury', at); } else sfx('atk-mark', at);
  }
  // Extras → Cutscenes: one to look at, no rules behind it. `raider`: a monster already on the board that comes up in it.
  function reviewAttack(e, { raider = null, ...opts } = {}) {
    if (!attackScene(e, (acted) => { if (acted !== true) return; const [line, good] = hurtLine(e, e.tierName, g()?.players[e.seat]?.name); onAttack({ attack: e.attack }); onSceneSays(attackLine(e.attackTier, line), good); woundSound(e); if (falls(e.outcome)) scenes.cur.falls = true; }, { patience: 20, ...opts })) return false;
    if (raider) risesIn({ ...raider, tier: e.attackTier }, () => sfx('monster-appears'));
    return true;
  }
  const ACT_WAIT = 4;          // seconds: never waits longer than this for its moment
  // A Cursed Object's scene comes in two: they find it, and hold it while the player chooses; sceneAnswer() has the rest.
  // `opts.auto`: an answer it gives itself (a scene that is only looked at).
  function eventScene(e, opts = {}) {
    const clips = MINDSET_CLIPS[e.id] ?? OFFERS[e.id] ?? HAZARDS[e.id] ?? TOWN[e.id] ?? (e.id === CURSE.id && CURSE), cell = e.cell ?? g()?.players?.[e.seat]?.pos;
    if (!clips || cell === undefined || view.cutting || !group.visible) return false;
    const sight = opts.board ? BOARDING : opts.sight ? sightById(e.id, opts.sight) : sightFor(e.id, grid, cell, (g()?.turn ?? 0) * 31 + cell);
    if (!sight) return false;
    const w = { seat: e.seat, cell, id: e.id, sight, short: opts.short, onEnd: opts.onEnd, auto: opts.auto, hides: opts.hides, board: opts.board, out: opts.out ?? e.out ?? {}, says: TOWN[e.id] ? [TOWN[e.id].says(opts.out ?? e.out ?? {}), TOWN[e.id].good(opts.out ?? e.out ?? {})] : HAZARDS[e.id] ? [HAZARDS[e.id].says, false] : e.id === 'decrepit-truck' && !opts.board ? [OFFERS[e.id].says(), true] : undefined, patience: opts.patience, since: performance.now() };
    if (GLOBALS[e.id]) w.out = { ...w.out, inside: grid.cells[cell].area === 'indoor' };
    if (SURVIVORS[e.id]) { const r = (g()?.rescues ?? []).findLast((x) => x.card === e.id && x.status === 'met'); w.sv = r?.id; w.out = { ...w.out, model: r?.model ?? lookOf(e.id) }; w.out.mate = mateOf(e.id, w.out.model); }
    for (const n of townCast(w)) characters.want(`inv:${n}`).catch(() => {});
    if (scenes.wait || scenes.cur?.answered || (scenes.cur && TOWN[scenes.cur.id])) scenes.more.push(w); else scenes.wait = w;
    return true;
  }
  // Something is being shown as it would look to somebody there (a scene, a blow or a search up close): no player's aid is drawn.
  const cinematic = () => (!!scenes.cur && (!scenes.cur.scene.held || !!scenes.cur.filmed)) || view.film?.kind === 'search' || !!shot.cur;
  const acting = () => !!scenes.wait || scenes.more.length > 0 || (!!scenes.cur && !scenes.cur.scene.held);
  const clipOf = (w, short) => (w.id === FIND ? findClip(w.sight, short) : w.id === ATTACK ? attackClips(w.sight, w.out, short)[0] : w.board ? BOARDING.clips[short ? 'short' : 'full'] : w.id === CURSE.id ? CURSE.clip : OFFERS[w.id] ? offerClip(w.id, 'find', short, w.sight) : TOWN[w.id] ? townClip(w.id, w.out, short) : clipFor(w.id, w.sight, short));
  // What came of it, under the scene: once.
  function sceneSays(c) {
    if (!c.says) return;
    const [text, good] = c.says;
    c.says = null;
    onSceneSays(text, good);
  }
  function sceneAnswer(e) {
    const c = scenes.cur, part = offerPart(e.id, e), says = part === 'leave' ? null : [OFFERS[e.id].says(e), OFFERS[e.id].good(e)];
    if (scenes.wait?.id === e.id) scenes.wait = null;
    if (!c || c.id !== e.id || c.seat !== e.seat) { sceneSays({ seat: e.seat, says }); return; }
    const short = part !== 'leave' && (c.shortAll ?? !firstTime(`${e.id}:${part}`));
    c.says = says; c.answered = true; c.short = short; c.to = e.to;
    // Boarding up: at the nearest of the building's doors, on a cut. (None anywhere near: there's nothing more to see.)
    if (part === 'bar' && !toDoor(c)) { endScene(); return; }
    if (!c.filmed) c.filmed = filmScene(c.seat, view.actors[c.seat].face, SHOTS[part === 'bar' ? 'board-up' : c.id] ?? SHOTS.cursed);     // (the camera had gone to the map: a space to pick)
    c.scene.next(part, offerClips(e.id, e, short, c.sight), e);
    document.body.classList.add('combat-cam');
  }
  // The doors Wooden Boards has shut to the monster this round: [edge key, the space either side].
  function barredDoors() {
    const s = g();
    return !s?.doorBan || s.doorBan.round !== s.round ? [] : doorEdges((k, a, b) => monsterDoorBanned(s, { grid }, a, b));
  }
  function doorEdges(fits) {
    const out = [];
    for (const [k, t] of grid.allEdges()) {
      if (!/door/i.test(t) || t === 'boardedDoor') continue;
      const { o, x, y } = parseEdgeKey(k), ax = o === 'v' ? x - 1 : x, ay = o === 'v' ? y : y - 1;
      if (!grid.inBounds(ax, ay) || !grid.inBounds(x, y)) continue;
      const a = grid.index(ax, ay), b = grid.index(x, y);
      if (fits(k, a, b)) out.push([k, a, b]);
    }
    return out;
  }
  // Standing at the nearest of `doors` to `cell`, facing it: { k, at, face, cell: the space they stand on }, or null.
  // `side`: 'in' or 'out' of the building; true: whichever they're on.
  function doorPose(doors, cell, side) {
    const ids = buildingIds(grid), here = centreOf(cell), home = ids[cell], pick = [];
    for (const [k, i, j] of doors) for (const [inn, out] of [[i, j], [j, i]]) {
      const inside = ids[inn] >= 0, want = side === 'in' ? inside && (home < 0 || ids[inn] === home) : side === 'out' ? !inside : home >= 0 ? ids[inn] === home : !inside;
      if (!want || !grid.cells[inn].walkable) continue;
      const p = centreOf(inn), q = centreOf(out);
      pick.push({ k, p, q, inn, d: p.distanceTo(here) + (inside && ids[out] >= 0 ? 0.5 : 0) });
    }
    if (!pick.length) return null;
    const { k, p, q, inn } = pick.sort((x, y) => x.d - y.d)[0], n = new THREE.Vector3(p.x - q.x, 0, p.z - q.z).normalize();
    return { k, at: new THREE.Vector3((p.x + q.x) / 2, p.y, (p.z + q.z) / 2).addScaledVector(n, WALL_T / 2 + m(0.68)), face: Math.atan2(-n.x, -n.z), cell: inn };
  }
  // Put them inside the nearest of those doors, facing it: true if there is one. (endScene puts them back.)
  function toDoor(c) {
    const a = view.actors[c.seat], d = doorPose(barredDoors().filter(([k]) => !g().doors?.[k]), c.cell, 'in');
    if (!d) return false;
    c.home = { at: a.at.clone(), face: a.face, vis: a.vis };
    a.at.copy(d.at); a.face = d.face;
    figures[c.seat].fig.position.copy(a.at); figures[c.seat].fig.rotation.y = a.face;
    c.scene.move(a.at, a.face);
    c.filmed = false;
    view.barring = d.k;                // (this one shut, not boarded yet: doorLooks)
    onUsed();
    return true;
  }
  // The camera goes to the truck, from whichever side of it is clear.
  function filmTruck(c, o = truckView.obj, wide = 1, up = 0.9, lit = 3) {
    if (!o || !view.follow || view.hold || !c.filmed) return;
    const at = o.root.position, mid = new THREE.Vector3(at.x, at.y + terrainHeight(at.x, at.z, { bridge: true }) + m(up), at.z), foot = new THREE.Vector3(at.x, at.y, at.z), pos = new THREE.Vector3(), from = new THREE.Vector3(), pieces = piecesNear(at, m(9));
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), full = m(Math.max(2.2 / tanV, 3 / (tanV * camera.aspect)) * wide);
    let best = -1;
    for (const near of [1, 0.75]) for (const turn of [0.7, -0.7, 0.4, -0.4, 1.2, -1.2, 2.5, -2.5]) {
      const dist = Math.min(full * near, m(14)), y = o.root.rotation.y + turn;
      from.set(mid.x + Math.sin(y) * dist * 0.94, 0, mid.z + Math.cos(y) * dist * 0.94);
      const lift = terrainHeight(from.x, from.z, { bridge: true });
      from.y = Math.max(mid.y + dist * 0.3 - lift, at.y + m(0.8));
      const seen = seenFrom(from, foot, pieces);
      if (seen > best) { best = seen; pos.copy(from); pos.y += lift; }
    }
    startFilm('search', c.seat, pos, mid, lit, 0.12);
    show.kind = 'search';
  }
  // --- the plain Events: at a door, or with something the camera goes to (townVisits.js) ---
  const visits = createVisits({ characters, terrainify, sound: (n) => sfx(n) });
  // Which of the roster's models a scene needs besides whoever is in it.
  const townCast = (w) => (SURVIVORS[w.id] ? [w.out.model, w.out.mate].filter(Boolean) : TOWN[w.id]?.person && w.out.live ? [w.out.teller ?? 'okoro'] : TOWN[w.id]?.visit === 'stretcher' ? [...visits.cast, w.out.saved?.[0]?.model].filter(Boolean) : TOWN[w.id]?.visit === 'helicopter' ? [w.out.saved?.[0]?.model].filter(Boolean) : []);
  const townReady = (w) => townCast(w).every((n) => characters.has(`inv:${n}`));
  // The doors a scene can play at.
  function townDoors(w) {
    const s = g();
    if (w.id === 'safe-house') { const h = s?.safeHouses?.at(-1); return h ? doorEdges((k) => h.doors.includes(k)) : []; }
    return doorEdges(w.id === 'nailed-shut' ? (k) => s?.doors?.[k] === 'blocked' : () => true);
  }
  const roadCell = (i) => i >= 0 && !!grid.cells[i] && grid.cells[i].walkable !== false && (grid.cells[i].sub === 'street' || !!grid.cells[i].bridge);
  // Where something parks on road space `cell`: on its own side, the longer stretch of road behind it. { at, yaw, from: metres of road behind, on: ahead }
  function roadside(cell) {
    const { x, y } = grid.coords(cell), run = (dx, dy) => { let n = 0; while (n < 5 && grid.inBounds(x + dx * (n + 1), y + dy * (n + 1)) && roadCell(grid.index(x + dx * (n + 1), y + dy * (n + 1)))) n++; return n; };
    const [dx, dy, back] = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([p, q]) => [p, q, run(-p, -q)]).sort((p, q) => q[2] - p[2])[0], at = centreOf(cell);
    at.x -= dy * m(LANE); at.z += dx * m(LANE);
    return { at, yaw: Math.atan2(dx, dy), back, on: run(dx, dy) };
  }
  const nearestRoad = (cell) => { const p = grid.coords(cell); let best = -1, bd = Infinity; grid.cells.forEach((c, i) => { if (!roadCell(i)) return; const q = grid.coords(i), d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; best = i; } }); return best; };
  const cutTo = (pos, mid, lit, push = 0.12) => { startFilm('search', g()?.cur ?? 0, pos, mid, lit, push); show.kind = 'search'; };
  function townHappens(c, name) {
    if (GLOBALS[c.id]) { if (name === 'cut') townChanges(c); else if (name === 'back' && c.filmed) { c.filmed = filmScene(c.seat, view.actors[c.seat].face, SHOTS.global); } return; }
    if (c.id === 'hidden-passage') { if (name === 'cut' && c.to !== undefined && c.filmed) filmTruck(c, { root: { position: centreOf(c.to), rotation: { y: 0 } } }, 0.85, 0.3); return; }
    const kind = TOWN[c.id].visit;
    if (kind === 'mates') { if (/^cut/.test(name)) hearing(c); else if (name === 'back' && c.away) { c.away = false; c.filmed = filmScene(c.seat, view.actors[c.seat].face, SHOTS[c.id]); } return; }
    if (name !== 'cut' || !kind || c.visit) return;
    c.visit = kind === 'car' ? visitCar(c) : kind === 'helicopter' ? visitHelicopter(c) : visitCrew(c);
  }
  // --- the Globals: what they do to the town (render/townMood.js) ---
  const townMood = createTownMood({ group, grid, cellToWorld, size: () => ({ doorTop: DOOR_H, floor: FLOOR_H }), sound: (n, o) => sfx(n, o), lit: (i) => litAt(g(), board, i), church: () => churchCells(board), ids: () => buildingIds(grid), eye: camera, goingOut: onGoingOut });
  // The one to be seen: not until the scene of whoever drew it shows it coming.
  function syncMood() {
    const id = g()?.global?.id ?? null, due = [scenes.cur, scenes.wait, ...scenes.more].some((c) => c && GLOBALS[c.id] && !c.changed);
    if (!due) townMood.set(id);
  }
  function townChanges(c) {
    c.changed = true;
    townMood.set(c.id, c.short ? 1.05 : 2.15);
    if (c.id === 'church-sanctuary') { view.sanctuary = true; onUsed(); }     // (its doors stand open for the scene)
    if (!c.filmed || !view.follow || view.hold) return;
    // Up over the town: as much of it as the screen's shape and the fog let us see.
    const { at, wide, from = null, exposure, low, pitch = low ? 0.36 : 0.62 } = townMood.shot(c.id), tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), back = camBack();
    const dist = Math.min(27, Math.max(4.6, wide / 2 / (tanV * Math.min(1.5, Math.max(0.7, camera.aspect))))), yaw = from ?? Math.atan2(back.x, back.z);
    const mid = at.clone(); mid.y += terrainHeight(at.x, at.z, { bridge: true }) + (low ? 1.6 : 0.2);
    cutTo(new THREE.Vector3(mid.x + Math.sin(low ? 0.25 : yaw) * Math.cos(pitch) * dist, mid.y + Math.sin(pitch) * dist, mid.z + Math.cos(low ? 0.25 : yaw) * Math.cos(pitch) * dist), mid, exposure, 0.08);
  }
  // Each of the others in turn, wherever they are, hears it too.
  function hearing(c) {
    if (!c.filmed) return;
    c.mates ??= g().players.map((p, k) => k).filter((k) => k !== c.seat && !g().players[k].dead && view.actors[k]?.at && !running(view.actors[k]) && figures[k]?.fig.visible && !inside(k) && !aboard(k) && figures[k].fig.userData.character?.has('Hear_Scream'));
    const k = c.mates.shift();
    if (k === undefined) { if (c.away) townHappens(c, 'back'); return; }
    if (!filmScene(k, view.actors[k].face ?? 0, SHOTS.mate)) return;
    c.away = true;
    figures[k].fig.userData.character.play('Hear_Scream');
  }
  // It comes along the road, and pulls up; or doesn't.
  function visitCar(c) {
    const cell = c.id === 'police-cruiser' ? g()?.safePoints?.at(-1)?.cell ?? -1 : nearestRoad(c.cell), o = c.out.came === false && c.id === 'police-cruiser' || cell < 0 ? null : visits.car();
    if (!o) return null;
    const { at, yaw, back, on } = roadside(cell), stops = c.out.came !== false, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), from = -Math.max(0.6, Math.min(back, 3)), to = stops ? 0 : Math.max(0.6, Math.min(on, 3)), T = c.short ? 1.1 : 1.7;
    o.root.rotation.y = yaw; o.moving = true;
    group.add(o.root);
    let t = 0, was = from;
    const tick = (dt) => {
      t += dt;
      const u = Math.min(1, t / (stops ? T : T * 1.3)), d = stops ? from * (1 - u) * (1 - u) : from + (to - from) * u;
      o.root.position.copy(at).addScaledVector(dir, d);
      o.roll((d - was) / m(1)); was = d;
      o.moving = !stops || u < 1;
      o.brake = stops && u > 0.35 && u < 1 ? 0.02 * Math.sin(((u - 0.35) / 0.65) * Math.PI) : 0;
      o.tick(dt);
    };
    tick(0);
    sfx(stops ? 'truck' : 'siren');
    filmTruck(c, { root: { position: at, rotation: { y: yaw } } });
    return { tick, end() { group.remove(o.root); o.drop(); } };
  }
  // Over the roofs: seen from up there with it, its light on the ground.
  function visitHelicopter(c) {
    const up = c.out.saved?.[0]?.model, o = visits.helicopter(up && characters.has(`inv:${up}`) ? up : null);
    if (!o || !c.filmed) return null;
    const UP = 11.5, open = grid.cells[c.cell].area === 'indoor' ? nearestRoad(c.cell) : c.cell, over = centreOf(open >= 0 ? open : c.cell), yaw = (view.actors[c.seat].face ?? 0) + 1.2, dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), stays = c.out.saved?.length > 0 || !!c.out.late;
    o.root.rotation.y = yaw;
    group.add(o.root);
    let t = 0;
    const tick = (dt) => {
      t += dt;
      const d = stays ? -13 * Math.max(0, 1 - t / 1.4) ** 2 : -11 + 6.2 * t;
      o.root.position.copy(over).addScaledVector(dir, m(d - 1.9)); o.root.position.y += m(UP);
      o.set(UP, stays ? 0.14 * Math.max(0, 1 - t / 1.4) : 0.12);
      o.lift(Math.max(0, Math.min(1, (t - 1.3) / 2.2)), UP, dt);
      o.tick(dt);
    };
    tick(0);
    sfx('rotor');
    const g0 = terrainHeight(over.x, over.z, { bridge: true }), mid = over.clone(), tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), dist = m(Math.max(9.4 / tanV, 7 / (tanV * camera.aspect))), pos = new THREE.Vector3();
    mid.y += g0 + m(UP - 4.6);
    pos.set(mid.x + Math.sin(yaw + 1) * dist * 0.9, mid.y + dist * 0.3, mid.z + Math.cos(yaw + 1) * dist * 0.9);
    cutTo(pos, mid, 3);
    return { tick, end() { group.remove(o.root); o.drop(); } };
  }
  // Two of them, and whoever they came for on the stretcher; or an empty one.
  function visitCrew(c) {
    const who = c.out.saved?.[0], by = who ? who.cell : c.cell, road = !who || grid.cells[by].area === 'indoor' ? nearestRoad(by) : by, cell = road >= 0 ? road : by, o = visits.crew(who?.model && characters.has(`inv:${who.model}`) ? who.model : null);
    if (!o || !c.filmed) { o?.drop(); return null; }
    const ways = filmSides(grid, cell, 0, unlockedFn(g(), board)), start = centreOf(cell), pieces = piecesNear(start, m(4));
    const [dx, dy] = ways.map((w) => [w, clutter(start, Math.atan2(w[0], w[1]), pieces)]).sort((p, q) => p[1] - q[1])[0]?.[0] ?? [0, 1], yaw = Math.atan2(dx, dy), dir = new THREE.Vector3(dx, 0, dy), PACE = 1.15;
    o.root.rotation.y = yaw;
    group.add(o.root);
    let t = 0;
    const tick = (dt) => { t += dt; o.root.position.copy(start).addScaledVector(dir, m(-2.7 + PACE * t)); o.tick(dt, PACE); };
    tick(0);
    filmTruck(c, { root: { position: start.clone().addScaledVector(dir, m(-0.3)), rotation: { y: yaw } } }, 0.95, 0.9, 6);
    return { tick, end() { group.remove(o.root); o.drop(); } };
  }
  function startScene(w) {
    scenes.wait = null;
    scenes.struck = w.id === ATTACK;     // (filmScene: a little more light on them in the dark)
    const a = view.actors[w.seat], f = figures[w.seat], ch = f?.fig.userData.character;
    if (!a?.at || !ch || ch.dead || a.vis !== w.cell) { flushScene(w); w.onEnd?.(); return; }
    const short = w.short ?? !firstTime(w.id === FIND ? `${FIND}:${w.sight.id}` : w.id === ATTACK ? `${w.id}:${w.sight.how}` : `${w.id}:${w.sight.id}`);
    // Turned to the open side nearest the way they already face: room for the stand, and for the camera.
    const open = filmSides(grid, w.cell, a.face ?? 0, unlockedFn(g(), board)).map(([dx, dy]) => Math.atan2(dx, dy));
    const off = (y) => Math.abs(((y - (a.face ?? 0) + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (w.id === FIND) {
      if (!toFind(w, short)) { flushScene(w); w.onEnd?.(); return; }
      f.fig.position.copy(a.at);
    } else if (open.length && w.id === ATTACK) {
      // Room to be thrown about in: where they stand if it's clear, or the clearest part of the space. (Back after.) None: they hardly move.
      const pieces = piecesNear(a.at, m(6)), was = a.at.clone(), mid = centreOf(w.cell), need = ROOM[w.sight.how] ?? ROOM.rest;
      const spots = [[0, 0], ...[0, -0.22, 0.22].flatMap((x) => [0, -0.22, 0.22].map((z) => [mid.x + x - was.x, mid.z + z - was.z]))];
      let best = null;
      for (const [dx, dz] of spots) for (const y of open) {
        if (best?.k === 0) break;
        a.at.set(was.x + dx, was.y, was.z + dz);
        const k = hemmed(a.at, y, pieces, need);
        if (!best || k < best.k) best = { k, y, at: a.at.clone() };
      }
      a.at.copy(was);
      w.out.room = best.k === 0 ? 1 : best.k < 4 ? 0.6 : 0.25;
      if (best.at.distanceTo(was) > 1e-3) { w.home = { at: was, face: a.face, vis: a.vis }; a.at.copy(best.at); f.fig.position.copy(a.at); }
      a.face = best.y;
    } else if (open.length) {
      const pieces = piecesNear(a.at, m(w.sight.car ? 3.4 : SURVIVORS[w.id] ? 2 : 1.3)), sv = SURVIVORS[w.id];
      // (Room for the survivor's legs as well.)
      const legs = (y) => { if (!sv) return 0; const [x, z] = sv.at, sin = Math.sin(y), cos = Math.cos(y); return clutter({ x: a.at.x + m(x * cos + z * sin), y: a.at.y, z: a.at.z + m(z * cos - x * sin) }, y + sv.turn, pieces); };
      const full = new Map(open.map((y) => [y, clutter(a.at, y, pieces, w.sight.car ? 2.5 : sv ? 1.5 : 1) + legs(y)]));   // (not into a pew or a counter, if there's a way that isn't)
      a.face = open.sort((p, q) => full.get(p) - full.get(q) || off(p) - off(q))[0];
      // Two people and a booth: another part of the space, if there's clear floor for them both in it. (Back after.)
      if (sv && !w.board && full.get(a.face) > 0) {
        const was = a.at.clone(), mid = centreOf(w.cell);
        let best = null;
        for (const dx of [0, -0.24, 0.24]) for (const dz of [0, -0.24, 0.24]) for (const y of open) {
          if (best?.k === 0) break;
          a.at.set(mid.x + dx, was.y, mid.z + dz);
          const k = clutter(a.at, y, pieces, 1.5) + legs(y);
          if (!best || k < best.k) best = { k, y, at: a.at.clone() };
        }
        a.at.copy(was);
        if (best.k < full.get(a.face)) { w.home = { at: was, face: a.face, vis: a.vis }; a.at.copy(best.at); a.face = best.y; f.fig.position.copy(a.at); }
      }
    }
    // A Hazard is on the space already, unseen: they turn to where it will be, and the scene opens it.
    const hz = thingOf(w);
    if (hz) a.face = Math.atan2(hz.at.x - a.at.x, hz.at.z - a.at.z);
    if (w.board && truckView.obj) {
      const o = truckView.obj.root, y = o.rotation.y, sin = Math.sin(y), cos = Math.cos(y), px = m(TRUCK_SIDE.x), pz = m(TRUCK_SIDE.z);
      a.at.set(o.position.x + cos * px + sin * pz, o.position.y, o.position.z - sin * px + cos * pz);
      a.face = y - Math.PI / 2;
      f.fig.position.copy(a.at);
    }
    // The survivor stays where the scene has them, until they're on their feet and following.
    if (w.sv) { const [x, z] = SURVIVORS[w.id].at, sin = Math.sin(a.face), cos = Math.cos(a.face); view.found.set(w.sv, { x: a.at.x + m(x * cos + z * sin), y: a.at.y, z: a.at.z + m(z * cos - x * sin), face: a.face + SURVIVORS[w.id].turn }); }
    // At a door: they're there on the cut, and back after. (None that will do: only what it did.)
    let at = w.id === FIND ? w.out.at : w.cell;
    if (TOWN[w.id]?.door) {
      const d = doorPose(townDoors(w), w.cell, TOWN[w.id].door);
      if (!d) { flushScene(w); sceneSays(w); w.onEnd?.(); return; }
      w.home = { at: a.at.clone(), face: a.face, vis: a.vis };
      a.at.copy(d.at); a.face = d.face; at = d.cell;
      if (w.id === 'safe-house') { view.barring = d.k; onUsed(); }     // (shut: they try it)
      f.fig.position.copy(a.at);
    }
    const clip = clipOf(w, short);
    // Hiding where someone else found it: they go in from where it opens (on the cut).
    if (w.hides) { a.at.copy(hz.feet); f.fig.position.copy(a.at); f.fig.rotation.y = a.face; }
    const lead = w.id === FIND && w.out.lead ? { clip: 'Walk', secs: w.out.lead, rate: strideTimeScale(paceOf(w.sight), ch.stride, ch.actions.Walk.getClip().duration) } : null;
    const scene = eventStage.start({ id: w.id, ch, lead, at: a.at, yaw: a.face, sight: w.sight, clip, hold: w.hides || w.board ? null : OFFERS[w.id]?.clips.hold, then: w.id === ATTACK ? attackClips(w.sight, w.out, short).slice(1) : w.hides ? [offerClip(w.id, 'use', true)] : [],
      name: g()?.players[w.seat]?.name, likeness: (photo) => likeness(a, ch, photo), far: hz ? Math.hypot(hz.at.x - a.at.x, hz.at.z - a.at.z) / m(1) : undefined, open: w.board ? truckView.obj?.open : hz?.open, level: hz?.level, eye: camera, out: w.out, on: (name) => scenes.cur && happened(scenes.cur, name) });
    if (!scene) { w.out.clue?.end(); if (w.home) Object.assign(a, w.home); flushScene(w); w.onEnd?.(); return; }
    f.fig.rotation.y = a.face;
    const torch = f.fig.userData.torch;
    if (torch) torch.visible = false;
    const back = view.film?.kind === 'search' && botSeat(w.seat);     // (a companion's turn: its own next shot takes over)
    scenes.cur = { ...w, shortAll: w.short, short, scene, ch, torch, filmed: filmScene(w.seat, a.face, w.id === FIND && w.out.clue.show.side ? sided(SHOTS[w.sight.shot], w.out.clue.show.side) : w.sight.view ? { ...SHOTS[w.sight.shot], pair: [w.out.clue.stop.x - w.out.clue.show.hole[0], w.out.clue.stop.z] } : SHOTS[GLOBALS[w.id] ? 'global' : w.sight.shot ?? w.id] ?? (TOWN[w.id] ? SHOTS['police-patrol'] : SHOTS.cursed), at), back };
    document.body.classList.add('combat-cam');   // (the menus stand aside, as for a blow)
  }
  const furnished = { n: 0, wait: 0 };
  function tickScene(dt) {
    // (Furniture that has only now loaded may stand where a Hazard was put: they find their places again.)
    if (piecesLoaded() !== furnished.n) { furnished.n = piecesLoaded(); furnished.wait = 0.5; }
    else if (furnished.wait > 0 && !scenes.cur && (furnished.wait -= dt) <= 0 && (hazardThings.size || (hideouts.size && !outs.size))) {
      for (const h of hazardThings.values()) { group.remove(h.root); h.drop(); }
      hazardThings.clear();
      syncHazards();
      for (const h of hideouts.values()) group.remove(h.root);
      hideouts.clear();
      syncHideouts();
    }
    // (A Hazard nobody has a scene with is simply there.)
    for (const [key, h] of hazardThings) if (![scenes.cur, scenes.wait, ...scenes.more].some((c) => c && `${c.cell}:${c.id}` === key)) { if (!h.shown && !h.hide) { h.shown = true; h.open(1); } } else if (h.shown || h.hide) { h.shown = h.hide = false; h.open(0); }
    if (!scenes.wait && !scenes.cur && scenes.more.length) { scenes.wait = scenes.more.shift(); scenes.wait.since = performance.now(); }
    const w = scenes.wait, c = scenes.cur;
    if (w && !c) {
      // (On their way there, or the opening shot still on: its moment hasn't come. Their dice wait for it: tapMove.js.)
      if (!botSeat(w.seat) && (running(view.actors[w.seat]) || view.hold)) w.since = performance.now();
      const a = view.actors[w.seat], late = performance.now() - w.since > (w.patience ?? ACT_WAIT) * 1000;
      const ch = figures[w.seat]?.fig.userData.character;
      const free = !running(a) && ch && figures[w.seat].dressed === seatChoice(w.seat) && !ch.busy() && !view.hold && !shot.cur && !shot.out && !view.watch && !drops.length
        && !(furnished.wait > 0) && eventStage.ready({ id: w.id, ch, sight: w.sight, clip: clipOf(w, true), out: w.out }) && townReady(w) && (!w.sight.gear || characters.has(gearOf(w.sight))) && !(w.id === FIND && discoveries.painting) && (!(HAZARDS[w.id] || w.id === HIDING) || !!thingOf(w)) && (!w.board || !!truckView.obj);
      if (free) startScene(w); else if (late) { scenes.wait = null; flushScene(w); w.onEnd?.(); }
    }
    if (!c) return;
    if (c.id === 'peculiar-mirror') showLink(c.cell, false);     // (the board's own mirror waits for the scene's to go)
    if (c.id === 'hidden-passage') showLink(c.cell, false, 'hole');
    c.visit?.tick(dt);
    c.scene.tick(dt);
    if (c.scene.held) {
      if (c.heldAt === undefined) { c.heldAt = 0; document.body.classList.remove('combat-cam'); onChange(); }     // (the choice comes up)
      c.heldAt += dt;
      if (c.auto) { if (c.heldAt > 1) { if (c.id === HIDING && c.auto.choice === 'hide') { g().players[c.seat].hiding = { until: Infinity }; g().travel.hiding[0].used = true; } if (c.sv) Object.assign(g().rescues[0], { status: c.auto.choice === 'live' ? 'following' : 'left', seat: c.seat }); sceneAnswer({ id: c.id, seat: c.seat, ...c.auto }); } }
      else if (g()?.pendingEvent?.id !== c.id) { endScene(); return; }                          // (nothing left to choose: another game, a step back)
    }
    if (c.fell !== undefined) c.fell += dt;
    if ((c.scene.over && !(c.fell < 1.9)) || running(view.actors[c.seat]) || (c.ch.dead && c.fell === undefined) || figures[c.seat]?.fig.userData.character !== c.ch) endScene();
  }
  function endScene() {
    const c = scenes.cur;
    if (!c) return;
    scenes.cur = null;
    document.body.classList.remove('combat-cam');
    c.scene.stop();
    c.visit?.end();
    c.out?.clue?.end();
    if (c.id === 'peculiar-mirror') showLink(c.cell, true);
    if (c.id === 'hidden-passage') showLink(c.cell, true, 'hole');
    sceneSays(c);
    if (c.torch) c.torch.visible = true;
    if (view.sanctuary) { view.sanctuary = false; onUsed(); }
    if (c.home) { Object.assign(view.actors[c.seat], c.home); view.barring = null; onUsed(); }     // (their door is boarded: back to where they were)
    if (c.board) { truckView.obj?.open(0); const a = view.actors[c.seat]; if (a?.at && !running(a)) a.at = standAt(c.seat, a.vis); }
    if (inside(c.seat) || aboard(c.seat)) figures[c.seat].fig.visible = false;     // (gone from sight already: not back for a frame)
    const ch = figures[c.seat]?.fig.userData.character;
    if (ch?.oneShot && /^(React|Find|Hold|Use|Leave|Bar|Board|Omen|Blow|Ward|Feeble|Rise)_|^Walk$/.test(ch.oneShot.name)) ch.stopShot();
    if (c.filmed && view.film?.kind === 'search') { if (c.back) dip(); else endFilm(); }
    flushScene(c);
    c.onEnd?.();
    onChange();
  }
  // A tap: the scene is over. False when there was none.
  function skipScene() {
    if (!acting()) return false;
    const w = scenes.wait;
    scenes.wait = null;
    flushScene(w);
    w?.onEnd?.();
    if (scenes.cur && scenes.cur.scene.stage === 'find') scenes.cur.scene.rest(); else endScene();   // (on to the choice)
    return true;
  }
  // Their own head and shoulders as they stand, on a canvas (the Haunted Portrait's curse): only them, in the scene's own
  // light, brought up to where a face reads and flattened to a painter's few tones.
  // `photo`: as a camera with a flash has them ({ turn, tip }: the way their head is, from straight ahead and level), in all its tones.
  function likeness(a, ch, photo = null) {
    const W = 200, H = 264, LAYER = 5, head = ch.aimBones?.head;
    if (!head || !renderer) return null;
    const at = head.getWorldPosition(new THREE.Vector3()), lift = terrainHeight(at.x, at.z, { bridge: true }), half = m(0.3);
    const eye = new THREE.OrthographicCamera(-half * (W / H), half * (W / H), half, -half, m(0.05), m(3));
    const face = a.face + (photo?.turn ?? 0);
    eye.position.set(at.x + Math.sin(face) * m(1.2), at.y + lift + m(0.02) - m(1.2) * Math.sin(photo?.tip ?? 0), at.z + Math.cos(face) * m(1.2));
    eye.lookAt(at.x, at.y + lift + m(0.02), at.z);
    eye.layers.set(LAYER);
    const world = group.parent, put = [], bg = world.background, fog = world.fog, was = renderer.getRenderTarget(), rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.UnsignedByteType });
    world.traverse((o) => { if (o.isLight) put.push(o); });
    ch.root.traverse((o) => put.push(o));
    const flash = [];
    const px = new Uint8Array(W * H * 4), alpha = renderer.getClearAlpha(), tone = renderer.toneMappingExposure;
    try {
      for (const o of put) o.layers.enable(LAYER);
      if (photo) {      // (the lights there are, for one frame: as many as before, or every material would be compiled again)
        let sun = null; for (const l of put) if (l.isLight) { flash.push([l, l.intensity, l.color.clone()]); if (l.isDirectionalLight && !sun) sun = l; else l.intensity *= l.isHemisphereLight || l.isAmbientLight ? 1 : 0; }
        if (sun) { flash.sun = [sun, sun.position.clone(), sun.target.position.clone(), sun.shadow.intensity]; sun.intensity = 2.2; sun.color.set('#ffffff'); sun.shadow.intensity = 0; sun.position.copy(sun.target.position).add(eye.position).sub(at).add(new THREE.Vector3(m(0.5) * Math.cos(face), m(0.45), -m(0.5) * Math.sin(face))); sun.updateMatrixWorld(); }
      }
      world.background = null; world.fog = null;
      renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear();
      renderer.render(world, eye);
      renderer.readRenderTargetPixels(rt, 0, 0, W, H, px);
    } finally {
      for (const o of put) o.layers.disable(LAYER);
      for (const [l, k, c] of flash) { l.intensity = k; l.color.copy(c); }
      if (flash.sun) { const [l, p, q, k] = flash.sun; l.position.copy(p); l.target.position.copy(q); l.shadow.intensity = k; l.updateMatrixWorld(); }
      world.background = bg; world.fog = fog;
      renderer.setRenderTarget(was); renderer.setClearAlpha(alpha); renderer.toneMappingExposure = tone;
      rt.dispose();
    }
    const c = document.createElement('canvas'), q = c.getContext('2d'), img = q.createImageData(W, H), lum = [];
    c.width = W; c.height = H;
    for (let k = 0; k < px.length; k += 4) if (px[k + 3] > 128) lum.push(Math.max(px[k], px[k + 1], px[k + 2]));
    if (lum.length < 400) return null;
    lum.sort((x, y) => x - y);
    const up = 0.62 / Math.max(2 / 255, lum[Math.floor(lum.length * 0.93)] / 255);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const s = ((H - 1 - y) * W + x) * 4, d = (y * W + x) * 4;
      if (photo) { const l = Math.pow(Math.min(1, (0.35 * px[s] + 0.5 * px[s + 1] + 0.15 * px[s + 2]) / 255 * up * 0.85), 1 / 1.7) * 255; img.data[d] = img.data[d + 1] = img.data[d + 2] = l; }
      else for (let k = 0; k < 3; k++) img.data[d + k] = Math.min(255, Math.round(Math.pow(Math.min(1, (px[s + k] / 255) * up), 1 / 2.2) * [16, 15, 13][k]) * 16);
      img.data[d + 3] = px[s + 3];
    }
    q.putImageData(img, 0, 0);
    return c;
  }
  // The scene's shot: near, a little to one side of their face, them and the thing in front of them.
  const BAR_LIGHT = 1.9;       // (dark walnut, low lamps: people were lost in it; designer, 2026-12-24)
  function filmScene(seat, face, { turns, up, size, ahead: far = 0.5, left = 0.16, over = 0, wide = 1.2 * size, pair = null, exposure = 0 } = SHOTS.reckless, on = view.actors[seat].vis) {
    const a = view.actors[seat];
    if (!view.follow || view.hold || !a?.at) return false;
    const y = a.at.y + terrainHeight(a.at.x, a.at.z, { bridge: true });
    const fx = Math.sin(face), fz = Math.cos(face), ahead = m(far), side = m(left);   // (a little to their left, where the box comes down)
    const mid = new THREE.Vector3(a.at.x + fx * ahead + fz * side, y + m(up), a.at.z + fz * ahead - fx * side);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const full = m(Math.max(1.3 * size / tanV, wide / (tanV * camera.aspect)));     // (`wide`: metres either side of the middle that a phone's screen must hold)
    // The camera stays on their side of the walls (glass hides nothing, so seeing them isn't enough).
    const c = centreOf(on), { x: cx, y: cy } = grid.coords(on), ids = buildingIds(grid);
    const ours = (p) => {
      const X = cx + Math.round(p.x - c.x), Y = cy + Math.round(p.z - c.z);
      return grid.inBounds(X, Y) ? ids[grid.index(X, Y)] === ids[on] : ids[on] < 0;
    };
    const roof = shell?.ceilingAt(on) ?? null;
    if (roof !== null) shell.enter(on); else shell?.leave();
    const pieces = piecesNear(a.at, full + 0.3), foot = new THREE.Vector3(a.at.x, a.at.y, a.at.z), [tx, tz] = pair ?? [0, 0.75], thing = new THREE.Vector3(a.at.x + m(fx * tz + fz * tx), a.at.y, a.at.z + m(fz * tz - fx * tx)), from = new THREE.Vector3(), pos = new THREE.Vector3();
    let best = -1;
    look: for (const [pitch, near] of [...(over ? [[over, 1]] : []), [0.16, 1], [0.4, 1], [0.16, 0.78], ...(pair ? [[0.16, 0.6], [0.4, 0.78], [0.4, 0.6], [0.4, 0.5], [0.75, 0.6], [0.75, 0.5]] : []), [0.75, 1], [0.5, 0.78], [1.1, 1], [1.3, 1]]) {
      const dist = full * near;
      for (const turn of turns) {
        const h = Math.cos(pitch) * dist;
        from.set(mid.x + Math.sin(face + turn) * h, 0, mid.z + Math.cos(face + turn) * h);
        // (What stands on the ground is checked where it is before the ground lifts it, so the camera is too: by the ground
        // under it, not under them, or on a slope it looks over a wall that is in the way.)
        const lift = terrainHeight(from.x, from.z, { bridge: true });
        from.y = Math.max(mid.y + Math.sin(pitch) * dist - lift, a.at.y + m(0.4));
        underRoof(from, roof);
        if (!ours(from)) continue;
        let seen = seenFrom(from, foot, pieces) * 2 + seenFrom(from, thing, pieces, LOW);   // (them first, then what they see)
        // (Two of them: neither behind the other.)
        if (pair) {
          const p = Math.atan2(foot.x - from.x, foot.z - from.z), q = Math.atan2(thing.x - from.x, thing.z - from.z);
          if (Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q))) < 0.18) seen -= 5;
        }
        const worth = seen - (pair ? pitch * 4 : 0);     // (from above, neither has a face)
        if (worth > best) { best = worth; pos.copy(from); pos.y += lift; }
        if (seen === 15) break look;
      }
    }
    if (best < 0) { pos.copy(mid).add(tmp.set(-fx * 0.02, full, -fz * 0.02)); if (roof !== null) pos.y = Math.min(pos.y, roof - m(0.25)); }   // (boxed in: from above)
    if (roof === null && pos.y < y + m(2.6)) shell?.enter(on);      // (out of doors, at eye level: what shows through a door or a window has its roof too)
    startFilm('search', seat, pos, mid, exposure || (litAt(g(), board, a.vis) ? 1.6 : 5) * (typeAt(grid, on) === 'bar' ? BAR_LIGHT : 1) * (GLOBALS[scenes.cur?.id] && grid.cells[on].area !== 'indoor' && litAt(g(), board, a.vis) ? 2.8 : 1) * (scenes.struck && !litAt(g(), board, a.vis) ? 1.5 : 1), 0.1);   // (faces and words have to read)
    show.kind = 'search';
    return true;
  }

  // --- your turn from straight above (designer, 2026-12-23) -------------------------------
  // The dice are down and you have steps to take (before the first, and again wherever you stop on the way): the camera rises over you and looks straight down on every space you can
  // reach (play/tapMove.js says which: `cells`). It comes back down as you set off. You may move it meanwhile.
  const TOP_IN = 0.9, TOP_OUT = 0.7;   // seconds
  const TOP_WIDE = 13;     // spaces across the screen at most (designer, 2026-12-25): what lies farther is a drag away
  const TOP_PAUSE = 800;   // ms where you stopped on the way, to see what stopped you, before it rises again
  let topCells = null, topWhole = false, topMoved = false, topReady = () => true, topSince = 0;
  // `moved`: they're part way; `ready()`: false holds the rise back (a card is up).
  function overhead(cells, { moved = false, ready = () => true } = {}) { topCells = cells?.length ? cells : null; topMoved = moved; topReady = ready; }
  function overheadAll(on) { topWhole = !!on; }   // (the whole board, to pick a space for an order)
  const topOn = () => !!view.top && !view.top.leaving;
  const topWanted = () => !!topCells && group.visible && view.follow && !view.hold && !view.film && !view.focus && !view.visit && !view.watch && !view.clueTrail
    && !acting() && !outs.size && !shot.cur && !shot.out && !drops.length && !rolling() && !botSeat(g().cur) && !running(view.actors[g().cur]);
  function topPose(at, back) {
    const h = Math.hypot(back.x, back.z) || 1, down = [back.x / h, back.z / h], right = [down[1], -down[0]];   // (the way up stays the way up)
    let w = 3, d = 3, near = -0.7, far = 0.7, lt = -0.7, rt = 0.7;   // (the reach from where they stand: `near`..`far` along the screen's height, `lt`..`rt` across it)
    const all = topWhole ? [0, grid.cols - 1, grid.cells.length - grid.cols, grid.cells.length - 1] : topCells;
    let mid = topWhole ? { x: 0, z: 0 } : at;
    for (const c of all) {
      const p = centreOf(c), dx = p.x - mid.x, dz = p.z - mid.z;
      const u = dx * right[0] + dz * right[1];
      w = Math.max(w, Math.abs(u) + 0.7); lt = Math.min(lt, u - 0.7); rt = Math.max(rt, u + 0.7);
      const v = dx * down[0] + dz * down[1];
      d = Math.max(d, Math.abs(v) + 0.7); near = Math.min(near, v - 0.7); far = Math.max(far, v + 0.7);
    }
    // Centred in what the dock and the clock leave free.
    const { free, mid: lower, side } = freeScreen({ coach: true });
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let dist = Math.max(w / (tanV * camera.aspect * side), d / (tanV * free));
    if (!topWhole) {
      // (In a wide, low window that can be too close for its height: over toward what they can reach, and only then higher.)
      const cap = TOP_WIDE / (2 * tanV * camera.aspect);
      dist = Math.min(dist, Math.max(cap, Math.min(cap * 1.7, (far - near) / 2 / (tanV * free))));
      // (How far over: only as far as it takes, and never so far that their own space leaves the screen.)
      const shift = (lo, hi, half) => (hi > half ? Math.min(hi - half, Math.max(0, lo + half)) : lo < -half ? Math.max(lo + half, Math.min(0, hi - half)) : 0);
      const by = shift(near, far, tanV * free * dist), across = shift(lt, rt, tanV * camera.aspect * side * dist);
      mid = { x: mid.x + down[0] * by + right[0] * across, z: mid.z + down[1] * by + right[1] * across };
      // The tutorial's light stays on the screen: over toward it, as far as it takes.
      if (beacon.want >= 0) {
        const p = centreOf(beacon.want), dx = p.x - mid.x, dz = p.z - mid.z;
        const past = (v, half) => v - THREE.MathUtils.clamp(v, -half, half);
        const u = past(dx * right[0] + dz * right[1], Math.max(0, tanV * camera.aspect * side * dist - 0.55));
        const v = past(dx * down[0] + dz * down[1], Math.max(0, tanV * free * dist - 0.55));
        mid = { x: mid.x + right[0] * u + down[0] * v, z: mid.z + right[1] * u + down[1] * v };
      }
    }
    const off = lower * tanV * dist;   // how far down the screen its middle is
    const over = (1 - side) * tanV * camera.aspect * dist;   // (and how far left)
    const target = new THREE.Vector3(mid.x - down[0] * off + right[0] * over, 0, mid.z - down[1] * off + right[1] * over);
    controls.maxDistance = Math.max(controls.maxDistance, dist * 1.4);
    return { target, pos: new THREE.Vector3(down[0] * dist * 0.001, dist, down[1] * dist * 0.001).add(target) };
  }
  const topKey = () => (topWhole ? 'all' : `${g().turn}:${topCells.length}:${topCells.at(-1)}:${beacon.want}`);
  function tickTop() {
    const now = performance.now();
    let wanted = topWanted();
    if (!wanted) topSince = 0;
    else if (!topOn()) {   // (up there already, it stays)
      if (!topReady()) topSince = 0; else topSince ||= now;
      wanted = topSince > 0 && (!topMoved || now - topSince >= TOP_PAUSE);
    }
    if (!wanted && !view.top) return false;
    const at = view.actors[g().cur]?.at;
    if (!at) { leaveTop(false); return false; }
    if (wanted && (!view.top || view.top.leaving || view.top.key !== topKey())) {
      const back = camBack();
      if (!view.top) { onFilm('top'); document.body.classList.add('from-above'); }
      view.top = { back, key: topKey(), start: now, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), to: topPose(at, back) };
    }
    const tp = view.top;
    reachMat.opacity = tp.leaving ? 0.75 : 1;   // (small from up here: bright)
    if (!wanted && !tp.leaving) {
      if (view.shoulder || botSeat(g().cur) || !view.follow) { leaveTop(!view.shoulder); return false; }
      Object.assign(tp, { leaving: true, start: now, fromPos: camera.position.clone(), fromTarget: controls.target.clone() });
    }
    const len = tp.leaving ? TOP_OUT : TOP_IN, u = Math.min(1, (now - tp.start) / 1000 / len), k = u * u * (3 - 2 * u);
    if (tp.leaving) {
      tmp.set(at.x, 0, at.z);
      controls.target.lerpVectors(tp.fromTarget, tmp, k);
      camera.position.lerpVectors(tp.fromPos, tmp.add(tp.back), k);
      if (u >= 1) leaveTop(false);
    } else if (!tp.there) {
      controls.target.lerpVectors(tp.fromTarget, tp.to.target, k);
      camera.position.lerpVectors(tp.fromPos, tp.to.pos, k);
      if (u >= 1) tp.there = true;   // (from here the player may move it)
    }
    return true;
  }
  // At once: something else needs the camera where the player had it.
  function leaveTop(put) {
    const tp = view.top;
    if (!tp) return;
    view.top = null;
    onFilm(null, view.shoulder);
    document.body.classList.remove('from-above');
    if (view.shoulder) view.pan = true;
    const at = view.actors[g()?.cur]?.at;
    if (put && at) { controls.target.set(at.x, 0, at.z); camera.position.copy(controls.target).add(tp.back); }
  }
  function runStrike(strike) {
    if (strike.done) return;
    strike.done = true;
    for (const f of strike.fx ?? []) { try { f(); } catch (err) { console.error(err); } }
  }
  const grabs = [];
  // Shadow People rising round the player: three of the Blender silhouettes striking inward when the model
  // is in, else the code-built ones.
  function shadowGrab() {
    const ring = [0, 1, 2].map((k) => characters.make('shadow-people'));
    if (ring.some((ch) => !ch)) return models.makeShadowGrab();
    const fig = new THREE.Group();
    const clips = ['Umbral_Stab', 'Suffocating_Darkness', 'Umbral_Stab'];
    ring.forEach((ch, k) => {
      const a = (k / 3) * Math.PI * 2 + 0.4;
      ch.root.position.set(m(Math.cos(a) * 1.3), 0, m(Math.sin(a) * 1.3));
      ch.root.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));   // facing the player in the middle
      ch.root.scale.setScalar(0.9 + 0.1 * k);
      fig.add(ch.root);
      ch.play(clips[k]);
    });
    fig.userData.grow = (v) => { for (const ch of ring) ch.root.scale.y = Math.max(0.01, v) * ch.root.scale.x; };
    fig.userData.tick = (dt) => { for (const ch of ring) ch.update(dt); };
    return fig;
  }
  function startGrab(seat, strike, type) {
    const a = view.actors[seat];
    const fig = shadowGrab();
    fig.position.copy(a?.at ?? centreOf(g().players[seat].pos));
    fig.userData.grow(0.01);
    group.add(fig);
    grabs.push({ fig, t: 0, strike });
    onAttack({ seat, cell: g().players[seat].pos, attack: type });
  }
  function tickGrabs(dt) {
    for (let k = grabs.length - 1; k >= 0; k--) {
      const gb = grabs[k];
      gb.t += dt;
      gb.fig.userData.tick?.(dt);
      gb.fig.userData.grow(gb.t < 0.5 ? gb.t / 0.5 : gb.t > 1.5 ? Math.max(0, 1 - (gb.t - 1.5) / 0.5) : 1);
      if (gb.t > 0.6) runStrike(gb.strike);
      if (gb.t > 2) { group.remove(gb.fig); grabs.splice(k, 1); }
    }
  }
  // Shadow People: the darkness around each player standing in an unlit cell
  // ripples and reaches unnaturally.
  const darkTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    let seed = 7;
    PAINT.shadow(c.getContext('2d'), () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
    return new THREE.CanvasTexture(c);
  })();
  const darkness = [0, 1, 2, 3].map(() => {
    const mat = new THREE.MeshBasicMaterial({ map: darkTex, transparent: true, depthWrite: false, opacity: 0.7 });
    terrainify(mat, { bridge: true });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat);
    o.position.y = 0.02;
    o.renderOrder = 2;
    o.raycast = () => {};
    o.visible = false;
    group.add(o);
    return o;
  });
  // Light or dark (designer, 2026-12-08: "it must be unmistakable at all times"): a ring at each pawn's feet, warm gold
  // on a lit space, cold blue in the dark (light.js litAt: where they stand right now).
  const lightRings = [0, 1, 2, 3].map(() => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd25a, transparent: true, depthWrite: false, opacity: 0.8 });
    terrainify(mat, { bridge: true });
    const o = new THREE.Mesh(new THREE.RingGeometry(0.33, 0.43, 40).rotateX(-Math.PI / 2), mat);
    o.renderOrder = 3;
    o.raycast = () => {};
    o.visible = false;
    aids.add(o);
    return o;
  });
  function tickLightRings(t, s) {
    lightRings.forEach((o, k) => {
      const pl = s.players[k], a = view.actors[k];
      o.visible = !!pl && !pl.dead && !pl.escaped && !!a?.at && s.phase !== 'over' && scenes.cur?.seat !== k;
      if (!o.visible) return;
      const lit = litAt(s, board, a.vis ?? pl.pos);
      o.material.color.setHex(lit ? 0xffd25a : 0x4f74ff);
      o.material.opacity = lit ? 0.85 : 0.55 + 0.15 * Math.sin(t * 2.2 + k);
      o.position.set(a.at.x, a.at.y + 0.006, a.at.z);
      o.scale.setScalar(view.shoulder ? CLOSE_LIGHT : 1);   // (still unmistakable, not a 3 m hoop round them)
    });
  }
  function tickDarkness(t, s) {
    const on = (s.monsters ?? []).some((mo) => MONSTER_BY_ID[mo.kind]?.body === 'none');
    darkness.forEach((o, k) => {
      const pl = s.players[k], a = view.actors[k];
      o.visible = on && !!pl && !pl.dead && !!a?.at && !litAt(s, board, pl.pos);
      if (!o.visible) return;
      o.position.set(a.at.x, a.at.y + 0.004, a.at.z);
      o.rotation.y = 0.4 * Math.sin(t * 0.7 + k) + t * 0.15;
      const w = 0.75 + 0.12 * Math.sin(t * 1.9 + k * 2) + 0.06 * Math.sin(t * 4.3 + k);
      o.scale.set(w, 1, 0.75 + 0.12 * Math.cos(t * 1.6 + k));
      o.material.opacity = 0.55 + 0.25 * Math.sin(t * 2.6 + k * 1.3);
    });
  }

  // --- evidence on the board ----------------------------------------------------------
  const discoveries = createDiscoveries(group, { cellToWorld, cellTop, terrainify, doorShown, wallShown, onClear: clearProps });
  discoveries.setGrid(grid); shell?.tornAt(discoveries.torn);
  // Hazards and traps from Event cards: a token on the cell.
  const HAZARD_ICONS = {
    sinkhole: '🕳', 'flooded-out': '🌊', 'flickering-lights': '💡', 'overgrown-brambles': '🌿', 'consecrated-ash': '✝',
    'coil-of-razor-wire': '➰', 'rusty-bear-trap': '⚙', 'deadfall-trap': '🪵', bonfire: '🔥', 'summoning-circle': '⛧',
    flood: '🌊', 'live-wire': '⚡', 'tripwire-alarm': '🔔', 'spring-snare': '🪢',
    gear: '🔧',   // gear the Gremlin dropped (gremlin.js): step there to pick it up
    tallow: '🫙',  // the Pishtaco's jars of tallow at its Lair (pishtaco.js): burn them there
    grove: '🌿',   // the Corrupted Yaksha's living grove (yaksha.js): 2 movement; it is at home there
    deadGrove: '🪵',   // its grove, dead (rough ground, 2 movement)
    salted: '🧂',   // salted ground: the grove can't grow there
    daughter: '🌫',   // one of the Erlking's daughters on the road home (erlking.js): carrying the Child through her enchants them
  };
  const hazardTokens = new Map(); // cell:id -> mesh
  const hazardTex = {};
  function hazardTexture(id, trap) {
    const key = `${id}${trap}`;
    if (hazardTex[key]) return hazardTex[key];
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = trap ? '#3a2f22' : '#3a1414';
    x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill();
    x.lineWidth = 8; x.strokeStyle = trap ? '#c8a060' : '#e05040'; x.stroke();
    x.font = '64px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(HAZARD_ICONS[id] ?? '!', 64, 70);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return (hazardTex[key] = t);
  }
  // The Hazards with an object of their own (hazardProps.js), by the same keys: in the middle of the space, which the
  // investigators' own spots and ways across leave free, or where the furniture lets it be.
  const hazardProps = createHazardProps({ characters, terrainify }), hazardThings = new Map();
  // The Hiding Spots (hideouts.js), by space; and whoever is coming out of one: seat -> { t, thing }.
  const HIDING = 'hiding-spot', hideoutProps = createHideouts({ characters }), hideouts = new Map(), outs = new Map();
  const thingOf = (w) => (w.id === HIDING ? hideouts.get(w.cell) : hazardThings.get(`${w.cell}:${w.id}`));
  // In there, and the cover shut: their scene has had them go in.
  const inside = (k) => !!g()?.players[k]?.hiding && hideouts.has(g().players[k].pos) && ![scenes.cur, scenes.wait, ...scenes.more].some((c) => c?.seat === k && c.id === HIDING);
  // In the truck, its door shut.
  const aboard = (k) => !!truckView.obj && !!g()?.travel?.truck?.aboard.includes(k) && ![scenes.cur, scenes.wait, ...scenes.more].some((c) => c?.seat === k && c.board);
  function syncHideouts() {
    const want = new Map((g()?.travel?.hiding ?? []).filter((h) => inBoard(h.cell)).map((h) => [h.cell, h]));
    for (const [c, t] of hideouts) if (!want.has(c) || (want.get(c).seat ?? 0) !== t.seat) { group.remove(t.root); hideouts.delete(c); }
    for (const [c, h] of want) if (!hideouts.has(c)) placeHideout(c, h);
  }
  // Within reach of the finder's feet, its back to the nearest wall if it can be; else wherever the furniture leaves most room.
  function placeHideout(cell, h) {
    const sight = sightFor(HIDING, grid, cell);
    if (!sight) return;
    scene.updateMatrixWorld();
    const seat = h.seat ?? 0, feet = standAt(seat, cell), mid = centreOf(cell), pieces = piecesNear(mid, 0.5), near = m(sight.near);
    const to = Math.atan2(mid.x - feet.x, mid.z - feet.z);
    const ways = [...wallsBy(cell, feet).filter((w) => 0.5 - WALL_T / 2 - w.near > near + m(0.4)).map((w) => Math.atan2(w.nx, w.nz)), ...[0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2].map((d) => to + d)];
    let best = null;
    for (const yaw of ways) {
      const at = new THREE.Vector3(feet.x + Math.sin(yaw) * near, mid.y, feet.z + Math.cos(yaw) * near), n = crowd(at, 0.65, pieces);
      if (!best || n < best.n) best = { at, yaw, n };
      if (!n) break;
    }
    const thing = hideoutProps.make(sight.made, best);
    if (!thing) return;                                     // (its models aren't here yet)
    Object.assign(thing, { cell, seat, feet });
    group.add(thing.root);
    hideouts.set(cell, thing);
  }
  // Out of it again (rules: rolling, or the time is up): they appear as the cover opens, and stand where they went in.
  function comeOut(seat) {
    const thing = hideouts.get(g()?.players[seat]?.pos), ch = figures[seat]?.fig.userData.character, a = view.actors[seat];
    if (!thing || !a?.at || !ch?.has('Out_Hide') || view.cutting) return;
    a.at.copy(thing.feet); a.face = thing.yaw + Math.PI;
    figures[seat].fig.rotation.y = a.face;
    ch.play('Out_Hide');
    outs.set(seat, { t: 0, thing, ch, ev: ch.events.Out_Hide, way: sightFor(HIDING, grid, thing.cell).way });
    sfx('rustle');
  }
  function tickHideouts(dt, t) {
    for (const [seat, o] of outs) {
      const u = Math.min(1, Math.max(0, (o.t - o.ev.out) / (o.ev.stand - o.ev.out))), back = 1 - u * u * (3 - 2 * u), w = o.way;
      const k = Math.max(1, w.findIndex(([x]) => x >= back)), [x0, y0] = w[k - 1], [x1, y1] = w[k];
      o.ch.body.position.set(0, m(y0 + ((y1 - y0) * (back - x0)) / (x1 - x0)), -back * o.thing.at.distanceTo(o.thing.feet));
      o.thing.open(Math.min(1, o.t / o.ev.open));
      o.t += dt;
      if (o.t >= o.ev.stand || running(view.actors[seat]) || figures[seat]?.fig.userData.character !== o.ch || g()?.players[seat]?.pos !== o.thing.cell) { o.ch.body.position.set(0, 0, 0); outs.delete(seat); syncHideouts(); }
    }
    for (const h of hideouts.values()) {
      if (scenes.cur?.id === HIDING && scenes.cur.cell === h.cell) continue;          // (the scene has it)
      if ([...outs.values()].some((o) => o.thing === h)) continue;
      const spot = g()?.travel?.hiding.find((x) => x.cell === h.cell), seat = g()?.players.findIndex((p) => p.hiding && p.pos === h.cell) ?? -1;
      const on = seat >= 0 ? inside(seat) : !!spot?.by;
      h.open(spot?.used && !on && seat < 0 ? 1 : 0, on);     // (used up: left open, and empty)
    }
  }
  // The way to the nearest wall from someone's spot in a space: { nx, nz, on } (`on`: how far from the middle its face is).
  function wallsBy(cell, feet) {
    const { x, y } = grid.coords(cell), mid = centreOf(cell);
    return [['h', x, y, 0, -1], ['h', x, y + 1, 0, 1], ['v', x, y, -1, 0], ['v', x + 1, y, 1, 0]]
      .filter(([o, i, j]) => /^(wall|window|boardedWindow)$/.test(grid.edgeAt(edgeKey(o, i, j)) ?? ''))
      .map(([,, , nx, nz]) => ({ nx, nz, near: (feet.x - mid.x) * nx + (feet.z - mid.z) * nz }))
      .sort((p, q) => q.near - p.near);
  }
  // How many of the points round `at` (metres, scaled by `room`) have something standing on them.
  const ROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]], DOWN = new THREE.Vector3(0, -1, 0);
  function crowd(at, room, pieces) {
    let n = 0;
    for (const [x, z] of ROUND) {
      filmRay.set(new THREE.Vector3(at.x + m(x * room), at.y + m(2.2), at.z + m(z * room)), DOWN);
      filmRay.near = 0; filmRay.far = m(2.08);
      filmHits.length = 0;
      for (const [o, mx] of pieces) { filmProbe.geometry = o.geometry; filmProbe.material = o.material; filmProbe.matrixWorld.copy(mx); filmProbe.raycast(filmRay, filmHits); if (filmHits.length) { n++; break; } }
    }
    return n;
  }
  const wetCells = (h) => hazardCells(h, grid.cells.length, (a, b) => cellRange(grid, a, b), (i) => grid.cells[i].walkable);
  function placeHazard(k, h) {
    const sight = sightFor(h.id, grid, h.cell), def = HAZARDS[h.id];
    if (!sight) return;
    scene.updateMatrixWorld();                              // (a board just loaded hasn't been drawn yet)
    const feet = standAt(h.seat ?? 0, h.cell), mid = centreOf(h.cell), pieces = h.llorona ? [] : piecesNear(mid, 0.5);
    const spots = [];                                                // [x, z, wall]: the first that's clear, else the clearest
    if (sight.wall) for (const w of wallsBy(h.cell, feet)) {
      const out = 0.5 - WALL_T / 2 - m(sight.wall), gap = Math.max(0, out - w.near), side = Math.sqrt(Math.max(m(0.5) ** 2, m(def.near) ** 2 - gap ** 2));
      const D = (0.5 - WALL_T / 2 - w.near) / m(1), straight = D - def.near;             // metres: from them to it
      // Brambles reach well into the room: straight ahead of them, the window as far behind as the wall is.
      if (h.id === 'overgrown-brambles' && straight > sight.wall - 0.4) {
        if (straight < 3) spots.push([feet.x + w.nx * m(def.near), feet.z + w.nz * m(def.near), { ...w, far: straight }]);
        continue;
      }
      if (w.near <= 0) continue;
      const along = w.nx ? feet.z - mid.z : feet.x - mid.x;
      for (const s of [-1, 1, -1.25, -0.85, 1.25, 0.85, -1.5]) {
        const l = along + s * (Math.sign(along) || 1) * side;
        if (Math.abs(l) > 0.44) continue;                                    // (in this space)
        spots.push([mid.x + w.nx * out + (w.nx ? 0 : l), mid.z + w.nz * out + (w.nz ? 0 : l), w]);
      }
    }
    // Between the finder's feet and the middle of the space, or as near that way as the furniture lets it be.
    const to = Math.atan2(mid.x - feet.x, mid.z - feet.z);
    if (h.id !== 'overgrown-brambles' || !spots.length) for (const far of [def.near, def.near + 0.3]) for (const turn of [0, 0.35, -0.35, 0.7, -0.7]) spots.push([feet.x + Math.sin(to + turn) * m(far), feet.z + Math.cos(to + turn) * m(far), null]);
    let best = null;
    for (const [x, z, wall] of spots) {
      const at = new THREE.Vector3(x, mid.y, z), n = crowd(at, wall && !wall.far ? Math.min(def.room, 0.6) : def.room, pieces) + (sight.wall && !wall ? 2 : 0);     // (out from the wall only if there it'd be in the way)
      if (!best || n < best.n) best = { at, n, wall };
      if (!n) break;
    }
    const { at, n, wall } = best, small = n && h.id === 'sinkhole';
    if (small) at.lerp(feet, m(0.2) / at.distanceTo(feet));               // (smaller, so its edge stays as near)
    const yaw = wall ? Math.atan2(wall.nx, wall.nz) : Math.atan2(at.x - feet.x, at.z - feet.z);
    const cells = h.id === 'flooded-out' ? wetCells(h) : null;
    const all = cells && new Set((g()?.hazards ?? []).filter((x) => x.id === h.id && !x.used).flatMap(wetCells));
    const thing = hazardProps.make(h.id, sight.made, { at, yaw, size: small ? 0.8 : 1, wall: wall ? wall.far ?? sight.wall : undefined, bare: !!h.llorona,
      cells: cells?.map(centreOf), wet: cells && ((x, z) => { const X = Math.floor(x + grid.cols / 2), Y = Math.floor(z + grid.rows / 2); return grid.inBounds(X, Y) && all.has(grid.index(X, Y)); }) });
    if (!thing) return;                                     // (its model isn't here yet: the disc till then)
    Object.assign(thing, { seat: h.seat, id: h.id, cell: h.cell, hide: !!h.unseen, cells, r: h.r });
    thing.open(0);
    group.add(thing.root);
    hazardThings.set(k, thing);
  }
  // The Hazard at a point of the ground (cell units), or null: { id, cell, at, rule }: on it, else anywhere in its space (a flood: anywhere wet).
  function hazardAt(gx, gy) {
    const x = gx - grid.cols / 2, z = gy - grid.rows / 2, X = Math.floor(gx), Y = Math.floor(gy), cell = grid.inBounds(X, Y) ? grid.index(X, Y) : -1;
    const all = [...hazardThings.values()].filter((h) => h.shown);
    const h = all.find((t) => Math.hypot(t.at.x - x, t.at.z - z) < m(HAZARDS[t.id].reach) * t.size) ?? all.find((t) => t.cell === cell) ?? all.find((t) => t.cells?.includes(cell));
    // Roots Grown Overnight: the clue is the Hazard (game/mystery.js).
    const grown = !h && rootsAt(cell);
    if (grown) { const at = centreOf(cell); return { id: 'overgrown-brambles', name: 'Roots Grown Overnight', cell, rule: HAZARDS['overgrown-brambles'].rule, at: new THREE.Vector3(at.x, at.y + terrainHeight(at.x, at.z, { bridge: true }), at.z) }; }
    const den = [...hideouts.values()].find((t) => Math.hypot(t.at.x - x, t.at.z - z) < m(0.8));
    if (den) return { id: HIDING, cell: den.cell, rule: g()?.travel?.hiding.find((x) => x.cell === den.cell)?.used && !g().players.some((p) => p.hiding && p.pos === den.cell) ? 'Used up' : OFFERS[HIDING].rule, at: new THREE.Vector3(den.at.x, den.at.y + m(den.top) + terrainHeight(den.at.x, den.at.z, { bridge: true }), den.at.z) };
    if (!h) return null;
    const on = h.cells && cell !== h.cell ? centreOf(cell) : h.at;
    return { id: h.id, cell: h.cell, rule: h.r === 0 ? 'Movement costs double here' : HAZARDS[h.id].rule, at: new THREE.Vector3(on.x, on.y + terrainHeight(on.x, on.z, { bridge: true }), on.z) };
  }
  // Walking into one that's there already (docs/EVENT_SCENES.md): the clip for it, or null. A flood once, not every space of it.
  const rootsAt = (cell) => (g()?.hazards ?? []).some((h) => h.roots && !h.used && h.cell === cell);
  function hazardClip(from, to) {
    if (rootsAt(to)) return HAZARDS['overgrown-brambles'].enter;
    for (const h of hazardThings.values()) {
      const clip = h.shown && HAZARDS[h.id].enter;
      if (clip && (h.cells ? h.cells.includes(to) && ![...hazardThings.values()].some((o) => o.cells?.includes(from)) : h.cell === to)) return clip;
    }
    return null;
  }
  function syncHazards() {
    const want = new Map([...(g()?.hazards ?? []).filter((h) => !h.used && !h.roots), ...(g()?.gear ?? []).map((gr) => ({ id: 'gear', cell: gr.cell, by: 'player' })),
      ...((g()?.tallow ?? []).length && g()?.mystery?.spawnCell >= 0 ? [{ id: 'tallow', cell: g().mystery.spawnCell, by: 'found' }] : []),
      ...(g()?.erlDaughters ?? []).map((cell) => ({ id: 'daughter', cell, by: 'found' })),
      ...(g()?.grove ?? []).map((cell) => ({ id: 'grove', cell, by: 'found' })), ...(g()?.deadGrove ?? []).map((cell) => ({ id: 'deadGrove', cell, by: 'found' })),
      ...(g()?.monsters?.some((m) => m.kind === 'corrupted-yaksha') ? (g()?.salted ?? []) : []).map((cell) => ({ id: 'salted', cell, by: 'found' }))]
      .map((h) => [`${h.cell}:${h.id}`, h]));
    for (const [k, h] of hazardThings) if (!want.has(k) || want.get(k).seat !== h.seat) { group.remove(h.root); h.drop(); hazardThings.delete(k); }
    for (const [k, h] of want) if (h.by === 'found' && HAZARDS[h.id] && !hazardThings.has(k) && inBoard(h.cell)) placeHazard(k, h);
    for (const [k, mesh] of hazardTokens) if (hazardThings.has(k) || !want.has(k)) { aids.remove(mesh); hazardTokens.delete(k); }
    for (const [k, h] of want) {
      if (hazardTokens.has(k) || hazardThings.has(k) || !inBoard(h.cell)) continue;
      const mat = new THREE.MeshBasicMaterial({ map: hazardTexture(h.id, h.by === 'player'), transparent: true, depthWrite: false });
      terrainify(mat, { bridge: true });
      const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32).rotateX(-Math.PI / 2), mat);
      const at = centreOf(h.cell);
      mesh.position.set(at.x + 0.22, at.y + 0.02, at.z + 0.22);
      mesh.renderOrder = 3;
      aids.add(mesh);
      hazardTokens.set(k, mesh);
    }
  }

  // Things dropped on the ground (the Cosor after Unholy Burn): the item lying
  // there in a soft gold glow until someone picks it up.
  const droppedTokens = new Map(); // item:cell -> group
  function syncDropped() {
    const want = new Map((g()?.objective?.dropped ?? []).map((d) => [`${d.item}:${d.cell}${d.lured ? ':lured' : ''}`, d]));
    for (const [k, obj] of droppedTokens) if (!want.has(k)) { group.remove(obj); droppedTokens.delete(k); }
    for (const [k, d] of want) {
      if (droppedTokens.has(k) || !inBoard(d.cell)) continue;
      const obj = new THREE.Group();
      const glowMat = new THREE.MeshBasicMaterial({ color: d.blessed ? 0xffe08a : 0xd8c8a0, transparent: true, opacity: 0.55, depthWrite: false });
      terrainify(glowMat, { bridge: true });
      const glow = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.17, 28).rotateX(-Math.PI / 2), glowMat);
      glow.renderOrder = 3;
      // The item itself, small, lying on the ground.
      const mat = (color) => { const m = new THREE.MeshLambertMaterial({ color }); terrainify(m, { bridge: true }); return m; };
      const lay = (geo, color, x = 0, y = 0.014, z = 0) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.raycast = () => {}; return m; };
      const item = new THREE.Group();
      if (d.item === 'heirloom' || d.item === 'ring') {
        // A gold ring (the Banshee's signet, the White Lady's wedding ring).
        item.add(lay(new THREE.TorusGeometry(0.045, 0.012, 6, 16).rotateX(Math.PI / 2), d.item === 'ring' ? 0xb8a070 : 0xd8b040));
      } else if (d.item === 'candle') {
        item.add(lay(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10), 0xeee6d0, 0, 0.045));
        if (d.lit !== false) item.add(new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb040 })).translateY(0.105));
      } else if (d.item === 'holy-water') {
        item.add(lay(new THREE.CylinderGeometry(0.025, 0.03, 0.07, 10), 0x6fa8e0, 0, 0.035), lay(new THREE.CylinderGeometry(0.01, 0.01, 0.025, 8), 0x5a3a24, 0, 0.082));
      } else if (d.item === 'gown') {
        item.add(lay(new THREE.BoxGeometry(0.15, 0.025, 0.11), 0xd8d2c4, 0, 0.0125));
      } else if (d.item === 'finger-bone') {
        item.add(lay(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6).rotateZ(Math.PI / 2), 0xe0d8c0, 0, 0.01), lay(new THREE.SphereGeometry(0.013, 6, 5), 0xe0d8c0, 0.037, 0.012), lay(new THREE.SphereGeometry(0.013, 6, 5), 0xe0d8c0, -0.037, 0.012));
      } else if (d.item === 'child') {
        // The Erlking's Child (erlking.js): a small figure in a nightshirt; Lured, a cold blue glow.
        item.add(lay(new THREE.CylinderGeometry(0.022, 0.04, 0.11, 10), 0xe8e4dc, 0, 0.055), lay(new THREE.SphereGeometry(0.03, 10, 8), 0xe0b898, 0, 0.14));
        if (d.lured) glowMat.color.set(0x7fb8ff);
      } else if (d.item === 'cosor') {
        item.add(lay(new THREE.BoxGeometry(0.14, 0.008, 0.03), 0xc8ccd0, 0.05, 0.012), lay(new THREE.BoxGeometry(0.07, 0.016, 0.026), 0x5a3a24, -0.055, 0.014));
      } else {
        item.add(lay(new THREE.BoxGeometry(0.08, 0.05, 0.06), 0x8a7a5a, 0, 0.025));   // anything else: a small parcel
      }
      item.rotation.y = 0.6;
      obj.add(glow, item);
      glow.raycast = () => {};
      const at = centreOf(d.cell);
      obj.position.set(at.x - 0.2, at.y + 0.01, at.z - 0.2);
      obj.userData.glow = glowMat; obj.userData.ring = glow;
      group.add(obj);
      droppedTokens.set(k, obj);
    }
  }

  // Holding the monster back, on the board: a ring of salt on each Salt
  // Circle, and the boombox (with its sound) on a Distract space. They go when
  // the effect does (after the monster's turn).
  const wardTokens = new Map(); // kind:cell -> mesh
  const wardTex = {};
  function wardTexture(kind) {
    if (wardTex[kind]) return wardTex[kind];
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    if (kind.startsWith('legs')) {
      // The Manananggal's legs (manananggal.js): a pair of legs standing alone, cut off at the waist; salt and ash
      // crusting them, one band for each blow built up (kind 'legs<n>'), or grey all over once ruined ('legsX').
      const ruined = kind === 'legsX';
      const n = ruined ? 3 : Number(kind.slice(4)) || 0;
      const skin = ruined ? '#8a8478' : '#c89878';
      x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.ellipse(128, 214, 70, 18, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = skin;
      for (const s0 of [-1, 1]) { x.beginPath(); x.moveTo(128 + s0 * 8, 58); x.lineTo(128 + s0 * 44, 60); x.lineTo(128 + s0 * 34, 206); x.lineTo(128 + s0 * 14, 206); x.closePath(); x.fill(); }
      x.fillStyle = '#7a1418'; x.beginPath(); x.ellipse(128, 58, 40, 10, 0, 0, Math.PI * 2); x.fill();   // cut at the waist
      x.fillStyle = 'rgba(240,240,232,0.9)';
      for (let k = 0; k < n; k++) for (let j = 0; j < 140; j++) x.fillRect(78 + r() * 100, 190 - k * 46 - r() * 30, 2 + r() * 2, 2 + r() * 2);
    } else if (kind === 'salt') {
      // Coarse white grains poured in a ring.
      for (let k = 0; k < 2600; k++) {
        const a = r() * Math.PI * 2, rad = 96 + (r() - 0.5) * 22 * (1 + r());
        x.fillStyle = `rgba(${235 + r() * 20},${235 + r() * 20},${230 + r() * 20},${0.55 + r() * 0.45})`;
        x.fillRect(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, 1.5 + r() * 2.5, 1.5 + r() * 2.5);
      }
    } else if (kind.startsWith('glow:')) {
      // The team's lights (lights.js): each lit space a soft patch that runs into the next.
      const rgb = GLOW[kind.slice(5)] ?? GLOW.lantern;
      const glow = x.createRadialGradient(128, 128, 8, 128, 128, 126);
      glow.addColorStop(0, `rgba(${rgb},0.34)`); glow.addColorStop(0.55, `rgba(${rgb},0.24)`); glow.addColorStop(1, `rgba(${rgb},0)`);
      x.fillStyle = glow; x.fillRect(0, 0, 256, 256);
    } else if (kind.startsWith('fire:')) {
      // ... and what burns in the middle of one that was set down or thrown.
      const rgb = GLOW[kind.slice(5)] ?? GLOW.lantern;
      x.fillStyle = '#3a2a1a'; x.beginPath(); x.ellipse(128, 160, 44, 26, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = `rgb(${rgb})`; x.beginPath(); x.ellipse(128, 118, 32, 52, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fffbe8'; x.beginPath(); x.ellipse(128, 128, 14, 26, 0, 0, Math.PI * 2); x.fill();
    } else if (kind === 'lamp') {
      // Lamp Oil (brews.js): a warm pool of light over its space and those beside it, the flame in the middle.
      const glow = x.createRadialGradient(128, 128, 6, 128, 128, 126);
      glow.addColorStop(0, 'rgba(255,226,150,0.75)'); glow.addColorStop(0.25, 'rgba(255,190,90,0.4)'); glow.addColorStop(1, 'rgba(255,160,60,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 256, 256);
      x.fillStyle = '#5a3a1a'; x.beginPath(); x.ellipse(128, 134, 11, 7, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#fff2c0'; x.beginPath(); x.ellipse(128, 124, 5, 9, 0, 0, Math.PI * 2); x.fill();
    } else if (kind === 'beans' || kind === 'beads') {
      // The Duppy's handfuls (duppy.js): dry beans, or beads off a broken string, scattered over the space.
      const cols = kind === 'beans' ? ['#7a4a2a', '#a8703e', '#e8e0c8', '#3a2418'] : ['#c8283c', '#e8c040', '#3a78c8', '#f0f0f0', '#2a9a5a'];
      for (let k = 0; k < 160; k++) {
        const a = r() * Math.PI * 2, rad = r() * 108;
        x.fillStyle = cols[Math.floor(r() * cols.length)];
        x.beginPath();
        if (kind === 'beans') x.ellipse(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, 6, 4, r() * 3, 0, Math.PI * 2);
        else x.arc(128 + Math.cos(a) * rad, 128 + Math.sin(a) * rad, 4, 0, Math.PI * 2);
        x.fill();
      }
    } else if (kind === 'nail' || kind === 'paper' || kind === 'bridle' || kind === 'hagstone') {
      // Where the Pontianak's nail goes in (behind her), the Jiangshi's talisman goes on (in front), the Kelpie's
      // bridle (beside it): facing.js.
      x.strokeStyle = kind === 'nail' ? 'rgba(190,200,215,0.9)' : kind === 'bridle' ? 'rgba(170,120,70,0.9)' : kind === 'hagstone' ? 'rgba(200,170,230,0.9)' : 'rgba(240,200,60,0.9)';
      x.lineWidth = 10;
      x.setLineDash([22, 14]);
      x.beginPath(); x.arc(128, 128, 104, 0, Math.PI * 2); x.stroke();
      x.setLineDash([]);
      x.font = '110px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(kind === 'nail' ? '📌' : kind === 'bridle' ? '🪢' : kind === 'hagstone' ? '🪨' : '📜', 128, 136);
    } else {
      // Sound rings round a little boombox.
      x.strokeStyle = 'rgba(255,214,120,0.8)';
      for (let k = 1; k <= 3; k++) { x.lineWidth = 7 - k * 1.5; x.beginPath(); x.arc(128, 128, 40 + k * 26, -0.9, 0.9); x.stroke(); x.beginPath(); x.arc(128, 128, 40 + k * 26, Math.PI - 0.9, Math.PI + 0.9); x.stroke(); }
      x.fillStyle = '#26282c'; x.fillRect(80, 100, 96, 56);
      x.fillStyle = '#c9a23a'; x.fillRect(80, 94, 96, 8);
      x.fillStyle = '#9a9ea4';
      for (const cx of [104, 152]) { x.beginPath(); x.arc(cx, 128, 18, 0, Math.PI * 2); x.fill(); }
      x.fillStyle = '#26282c';
      for (const cx of [104, 152]) { x.beginPath(); x.arc(cx, 128, 7, 0, Math.PI * 2); x.fill(); }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return (wardTex[kind] = t);
  }
  // The colour of each of the team's lights (game/lights.js).
  const GLOW = {
    beam: '255,244,214', glare: '255,250,235', torch: '255,150,60', lantern: '255,196,100', candle: '255,222,150',
    skull: '150,230,160', salt: '255,160,140', flare: '255,96,72', signal: '255,96,72', road: '255,70,70',
  };
  function syncWards() {
    const s = g();
    const want = new Map();
    for (const c of s?.saltCircles ?? []) if (c.round <= s.round && (c.until ?? c.round) >= s.round) want.set(`salt:${c.cell}`, { kind: 'salt', cell: c.cell });
    for (const l of s?.lamps ?? []) if (s.round <= l.until) want.set(`lamp:${l.cell}`, { kind: 'lamp', cell: l.cell });
    for (const l of s?.lights ?? []) {
      for (const cell of lightCells(s, board, l)) want.set(`glow:${l.kind}:${cell}`, { kind: `glow:${l.kind}`, cell });
      if (l.at >= 0 && s.round <= l.until && l.kind !== 'glare') want.set(`fire:${l.kind}:${l.at}`, { kind: `fire:${l.kind}`, cell: l.at });
    }
    for (const sc of s?.scatters ?? []) want.set(`${sc.item}:${sc.cell}`, { kind: sc.item, cell: sc.cell });   // the Duppy's handfuls
    for (const mo of s?.monsters ?? []) if (mo.legs) { const kind = mo.legs.ruined ? 'legsX' : `legs${mo.legs.built}`; want.set(`${kind}:${mo.legs.cell}`, { kind, cell: mo.legs.cell }); }   // the Manananggal's legs
    for (const mo of s?.monsters ?? []) if (mo.lure?.round === s.round) want.set(`lure:${mo.lure.cell}`, { kind: 'lure', cell: mo.lure.cell });
    // The space the seal is done from, while someone holds it (facing.js: the nail, the talisman).
    for (const mo of s?.monsters ?? []) {
      const seal = sealOf(mo);
      if (!seal || !s.players.some((p) => !p.dead && sealItem(p, mo))) continue;
      for (const at of objectiveCells(board, mo)) want.set(`${seal.item}:${at}`, { kind: seal.item, cell: at });
    }
    if (s?.hagWard) want.set(`hagstone:${s.hagWard.b}`, { kind: 'hagstone', cell: s.hagWard.b });   // the Night Hag's warded building (hag.js)
    for (const [k, mesh] of wardTokens) if (!want.has(k)) { group.remove(mesh); wardTokens.delete(k); }
    for (const [k, w] of want) {
      if (wardTokens.has(k) || !inBoard(w.cell)) continue;
      const mat = new THREE.MeshBasicMaterial({ map: wardTexture(w.kind), transparent: true, depthWrite: false });
      terrainify(mat, { bridge: true });
      const size = w.kind === 'salt' || w.kind === 'beans' || w.kind === 'beads' ? 0.98 : w.kind === 'lamp' ? 3 : w.kind.startsWith('glow:') ? 1.5 : w.kind.startsWith('fire:') ? 0.4 : 0.7;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
      const at = centreOf(w.cell);
      mesh.position.set(at.x, at.y + 0.025, at.z);
      mesh.renderOrder = 3;
      group.add(mesh);
      wardTokens.set(k, mesh);
    }
  }

  // Picking a space on the board (Distract): the spaces that can be chosen,
  // lit amber.
  const pickMat = new THREE.MeshBasicMaterial({ color: '#ffc04a', transparent: true, opacity: 0.32, depthWrite: false });
  terrainify(pickMat, { bridge: true });
  let pickMesh = null;
  function showPick(cells) {
    if (cells && scenes.cur?.scene.held && scenes.cur.filmed) { scenes.cur.filmed = false; if (view.film) endFilm(); }     // (a mirror's twin: the map, please)
    if (pickMesh) { aids.remove(pickMesh); pickMesh.dispose(); pickMesh = null; }
    if (!cells?.length) return;
    pickMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2), pickMat, cells.length);
    const m4 = new THREE.Matrix4();
    cells.forEach((cell, n) => { const at = centreOf(cell); m4.makeTranslation(at.x, at.y + 0.03, at.z); pickMesh.setMatrixAt(n, m4); });
    pickMesh.renderOrder = 4;
    pickMesh.raycast = () => {};
    aids.add(pickMesh);
  }

  // Tap to go (play/tapMove.js): every space in reach, a cold pool of light, dimmer the farther it is.
  // (A soft fill and a clear edge: a plain wash is lost on lamp-lit road.)
  const reachTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(255, 255, 255, 0.34)'; x.beginPath(); x.roundRect(3, 3, 58, 58, 9); x.fill();
    x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke();
    return new THREE.CanvasTexture(c);
  })();
  const reachMat = new THREE.MeshBasicMaterial({ map: reachTex, transparent: true, opacity: 0.75, depthWrite: false });
  terrainify(reachMat, { bridge: true });
  const reachGeo = new THREE.PlaneGeometry(0.88, 0.88).rotateX(-Math.PI / 2);
  let reachMesh = null, reachSig = '', reachWas = null, reachAnim = null;
  const REACH_POP = 0.22, REACH_STEP = 0.05;   // seconds: one space opening or closing, and the wait for each step farther
  function showReach(cells) {   // [[cell, cost]...] or null
    const sig = cells?.length ? cells.map(([i, c]) => `${i}:${c}`).join(',') : '';
    if (sig === reachSig) return;
    reachSig = sig;
    // The same place with other dice (a stance, a white die): the edge of the light runs out, or draws back in.
    const from = `${g()?.turn}:${g()?.cur}:${g()?.players[g().cur]?.pos}`;
    const was = reachWas?.from === from ? reachWas.cells : null;
    reachWas = sig ? { from, cells: new Map(cells) } : null;
    reachAnim = null;
    if (reachMesh) { aids.remove(reachMesh); reachMesh.dispose(); reachMesh = null; }
    if (!sig) return;
    const now = new Set(cells.map(([i]) => i));
    const lost = was ? [...was].filter(([i]) => !now.has(i)) : [];
    const fresh = was ? cells.filter(([i]) => !was.has(i)) : [];
    const shown = [...cells, ...lost];
    reachMesh = new THREE.InstancedMesh(reachGeo, reachMat, shown.length);
    reachMesh.frustumCulled = false;   // (its bounds are taken once, while some spaces are still closed)
    const m4 = new THREE.Matrix4(), near = new THREE.Color('#c8ecff'), far = new THREE.Color('#5fa4d8'), c = new THREE.Color();
    const max = Math.max(...cells.map(([, cost]) => cost));
    shown.forEach(([cell, cost], n) => {
      const at = centreOf(cell);
      reachMesh.setMatrixAt(n, m4.makeTranslation(at.x, at.y + 0.028, at.z));
      reachMesh.setColorAt(n, c.copy(near).lerp(far, max > 1 ? Math.min(1, (cost - 1) / (max - 1)) : 0));
    });
    if (fresh.length || lost.length) {
      const first = Math.min(...fresh.map(([, c]) => c)), last = Math.max(...lost.map(([, c]) => c));
      const order = new Map(shown.map(([i], n) => [i, n]));
      reachAnim = { start: performance.now(), items: [
        ...fresh.map(([i, c]) => ({ n: order.get(i), at: centreOf(i).clone(), wait: (c - first) * REACH_STEP, open: true })),
        ...lost.map(([i, c]) => ({ n: order.get(i), at: centreOf(i).clone(), wait: (last - c) * REACH_STEP, open: false }))] };
      tickReach();
    }
    reachMesh.renderOrder = 4;
    reachMesh.raycast = () => {};
    aids.add(reachMesh);
  }

  function tickReach() {
    if (!reachAnim || !reachMesh) return;
    const t = (performance.now() - reachAnim.start) / 1000, m4 = new THREE.Matrix4();
    let busy = false;
    for (const it of reachAnim.items) {
      const u = Math.max(0, Math.min(1, (t - it.wait) / REACH_POP)), k = u * u * (3 - 2 * u);
      if (u < 1) busy = true;
      const s = Math.max(1e-4, it.open ? k : 1 - k);
      reachMesh.setMatrixAt(it.n, m4.makeScale(s, 1, s).setPosition(it.at.x, it.at.y + 0.028, it.at.z));
    }
    reachMesh.instanceMatrix.needsUpdate = true;
    if (!busy) reachAnim = null;
  }

  // The tutorial's pillar of light (designer, 2026-12-25): it stands on the space the coach sends the player to (play/
  // tutorial.js), warm against the cold spaces in reach, with a ring on the ground (from straight above, the ring is
  // what shows). It is faint through walls, so it is never lost behind a building.
  const beacon = { cell: -1, want: -1, g: null, mats: [] };
  function buildBeacon() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128;
    const x = c.getContext('2d'), up = x.createLinearGradient(0, 128, 0, 0);
    up.addColorStop(0, 'rgba(255,255,255,1)'); up.addColorStop(0.35, 'rgba(255,255,255,0.55)'); up.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = up; x.fillRect(0, 0, 4, 128);
    const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
    const y = c2.getContext('2d'), pool = y.createRadialGradient(64, 64, 8, 64, 64, 62);
    pool.addColorStop(0, 'rgba(255,255,255,0.75)'); pool.addColorStop(0.6, 'rgba(255,255,255,0.3)'); pool.addColorStop(1, 'rgba(255,255,255,0)');
    y.fillStyle = pool; y.fillRect(0, 0, 128, 128);
    y.strokeStyle = '#fff'; y.lineWidth = 7; y.beginPath(); y.arc(64, 64, 46, 0, Math.PI * 2); y.stroke();
    const g3 = new THREE.Group();
    const add = (geo, map, opacity, depthTest) => {
      const mat = new THREE.MeshBasicMaterial({ map, color: '#ff9d2b', transparent: true, opacity, depthWrite: false, depthTest, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const m = new THREE.Mesh(geo, mat);
      m.renderOrder = 8; m.raycast = () => {};
      beacon.mats.push([mat, opacity]);
      g3.add(m);
      return m;
    };
    const shaft = new THREE.CylinderGeometry(0.3, 0.3, 7, 24, 1, true).translate(0, 3.5, 0), core = new THREE.CylinderGeometry(0.13, 0.13, 7, 16, 1, true).translate(0, 3.5, 0);
    const beam = new THREE.CanvasTexture(c);
    add(shaft, beam, 0.42, true); add(core, beam, 0.4, true); add(shaft, beam, 0.14, false);
    beacon.ring = add(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2).translate(0, 0.05, 0), new THREE.CanvasTexture(c2), 1, true);
    aids.add(g3);
    return g3;
  }
  function showBeacon(cell) { beacon.want = Number.isInteger(cell) ? cell : -1; if (beacon.want < 0) { beacon.cell = -1; if (beacon.g) beacon.g.visible = false; } }
  function tickBeacon(t) {
    // (It waits where it is until they have walked there and the dice are down.)
    if (beacon.want !== beacon.cell && !rolling() && !view.actors.some(running)) {
      beacon.g ??= buildBeacon();
      beacon.cell = beacon.want;
      beacon.g.position.copy(centreOf(beacon.cell));
    }
    if (!beacon.g) return;
    beacon.g.visible = beacon.cell >= 0 && !scenes.cur && !view.film;
    if (!beacon.g.visible) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
    for (const [mat, o] of beacon.mats) mat.opacity = o * (0.75 + 0.25 * pulse);
    beacon.ring.scale.setScalar(0.92 + 0.12 * pulse);
  }

  // A bot's destination (play/bots.js): the space it's walking to, outlined in
  // its colour and gently pulsing, until its pawn gets there.
  const botTarget = { obj: null, cell: -1, seat: -1 };
  function showBotTarget(cell, colour = '#ffffff', seat = -1) {
    if (botTarget.obj) { aids.remove(botTarget.obj); botTarget.obj = null; }
    botTarget.cell = cell ?? -1;
    botTarget.seat = seat;
    if (cell === null || cell === undefined || !inBoard(cell)) return;
    const obj = new THREE.Group();
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.28, depthWrite: false }));
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.45, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.9, depthWrite: false }));
    for (const mh of [fill, ring]) { mh.renderOrder = 5; mh.raycast = () => {}; obj.add(mh); }
    const at = centreOf(cell);
    obj.position.set(at.x, at.y + 0.035, at.z);
    aids.add(obj);
    botTarget.obj = obj;
  }
  // A bot's trail (play/botWatch.js): dots along the way it just walked, in its
  // colour, fading out over a few seconds.
  const trails = [];   // { obj, age, life }
  const trailGeo = new THREE.CircleGeometry(0.07, 10).rotateX(-Math.PI / 2);
  function showTrail(cells, colour = '#ffffff', life = 6) {
    const path = (cells ?? []).filter(inBoard);
    if (path.length < 2) return;
    const pts = [];
    for (let k = 0; k < path.length; k++) {
      const a = centreOf(path[k]);
      pts.push(a);
      if (k + 1 < path.length) { const b = centreOf(path[k + 1]); if (a.distanceTo(b) < 1.6) pts.push(a.clone().lerp(b, 0.5)); }
    }
    const mat = new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.85, depthWrite: false });
    const obj = new THREE.InstancedMesh(trailGeo, mat, pts.length);
    const m4 = new THREE.Matrix4();
    const k = view.film ? 1.7 : view.shoulder ? CLOSE_PATH : 1;   // (thin dots up close, bold ones in a companion's plan)
    pts.forEach((p, n) => { m4.makeScale(k, 1, k).setPosition(p.x, p.y + 0.03, p.z); obj.setMatrixAt(n, m4); });
    obj.renderOrder = 5;
    obj.raycast = () => {};
    aids.add(obj);
    trails.push({ obj, age: 0, life });
  }
  function tickTrails(dt) {
    for (const tr of [...trails]) {
      tr.age += dt;
      tr.obj.material.opacity = 0.85 * Math.max(0, 1 - tr.age / tr.life);
      if (tr.age >= tr.life) { aids.remove(tr.obj); tr.obj.material.dispose(); trails.splice(trails.indexOf(tr), 1); }
    }
  }
  function tickBotTarget(t) {
    const o = botTarget.obj;
    if (!o) return;
    const a = view.actors[botTarget.seat];
    if (a && !running(a) && a.vis === botTarget.cell) { showBotTarget(null); return; }   // arrived
    const k = 0.5 + 0.5 * Math.sin(t * 6);
    o.children[0].material.opacity = 0.18 + 0.2 * k;
    o.scale.setScalar((0.92 + 0.1 * k) * (view.shoulder && !view.film ? CLOSE_PATH : 1));
  }

  // Care Packages: a military crate on each (state.crates), and the drop itself:
  // a purple portal opens over the space and the crate falls out of it.
  const crateTokens = new Map();   // cell -> group
  const drops = [];                // { cell, t, portal, crate }
  function makeCrate() {
    const crate = new THREE.Group();
    const mat = (color) => { const m = new THREE.MeshLambertMaterial({ color }); terrainify(m, { bridge: true }); return m; };
    const add = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.raycast = () => {}; crate.add(m); return m; };
    add(new THREE.BoxGeometry(0.42, 0.24, 0.3), 0x4b5320, 0, 0.12, 0);              // olive drab body
    add(new THREE.BoxGeometry(0.44, 0.04, 0.32), 0x3a4019, 0, 0.25, 0);             // lid
    for (const x of [-0.16, 0.16]) add(new THREE.BoxGeometry(0.025, 0.245, 0.305), 0x2e3314, x, 0.12, 0); // straps
    add(new THREE.BoxGeometry(0.16, 0.06, 0.004), 0xe8e4d0, 0, 0.13, 0.152);        // stencil plate
    add(new THREE.BoxGeometry(0.03, 0.03, 0.006), 0xc23030, 0, 0.13, 0.155);        // the red cross on it
    return crate;
  }
  function makePortal() {
    const portal = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xb050ff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const discMat = new THREE.MeshBasicMaterial({ color: 0x5a1a9a, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 10, 40).rotateX(Math.PI / 2), ringMat);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 40).rotateX(Math.PI / 2), discMat);
    for (const m of [ring, disc]) { m.raycast = () => {}; m.renderOrder = 8; portal.add(m); }
    const light = new THREE.PointLight(0xb050ff, 2.5, 3.5);
    portal.add(light);
    portal.userData = { ringMat, discMat, light };
    return portal;
  }
  function syncCrates() {
    const want = new Set((g()?.crates ?? []).map((c) => c.cell));
    for (const [cell, obj] of crateTokens) if (!want.has(cell)) { group.remove(obj); crateTokens.delete(cell); }
    for (const cell of want) {
      if (crateTokens.has(cell) || !inBoard(cell)) continue;
      const crate = makeCrate();
      const at = centreOf(cell);
      crate.position.set(at.x, at.y, at.z);
      crate.rotation.y = 0.35;
      group.add(crate);
      crateTokens.set(cell, crate);
    }
  }
  function startDrop(cell) {
    syncCrates();
    const crate = crateTokens.get(cell);
    if (!crate) return;
    const portal = makePortal();
    const at = centreOf(cell);
    portal.position.set(at.x, at.y + 2.4, at.z);
    portal.scale.setScalar(0.01);
    group.add(portal);
    crate.position.y = at.y + 2.3;
    crate.visible = false;
    drops.push({ cell, t: -1.2, portal, crate, floor: at.y });   // a moment for the cameras to get there first
  }
  function tickDrops(dt) {
    for (const d of [...drops]) {
      d.t += dt;
      const t = Math.max(0, d.t);
      const open = Math.min(1, t / 0.6);                       // 0-0.6s the portal opens
      const close = t > 1.8 ? Math.max(0, 1 - (t - 1.8) / 0.8) : 1;
      d.portal.scale.setScalar(Math.max(0.01, open * close));
      d.portal.rotation.y += dt * 2.5;
      d.portal.userData.light.intensity = 2.5 * open * close;
      if (t > 0.6) {
        d.crate.visible = true;
        const f = Math.min(1, (t - 0.6) / 0.7);                // 0.6-1.3s it falls
        d.crate.position.y = d.floor + 2.3 * (1 - f * f);
        d.crate.rotation.y = 0.35 + (1 - f) * 2;
      }
      if (t > 4.2) { group.remove(d.portal); drops.splice(drops.indexOf(d), 1); if (!drops.length) view.dropReturn = true; }   // and a moment to look at it; then back to whoever's up
    }
  }

  // The travel Events (game/travel.js) on the board: passage holes, mirrors,
  // hiding spots and the truck (which rolls from space to space as it's driven).
  const travelTokens = new Map();     // key -> group
  const trucks = createTruck({ characters, terrainify, sound: (n) => sfx(n) }), truckView = { obj: null, wreck: null, moves: [], t: 0 };
  function showLink(cell, on, kind = 'mirror') { const o = travelTokens.get(`${kind}:${cell}`); if (o) o.visible = on; }
  function syncTravel() {
    const t = g()?.travel;
    const want = new Map();
    for (const l of t?.passages ?? []) for (const c of [l.a, l.b]) want.set(`hole:${c}`, { c, make: () => visits.hatch() ?? makeHole() });
    for (const l of t?.mirrors ?? []) for (const c of [l.a, l.b]) want.set(`mirror:${c}`, { c, make: makeMirror, face: c === l.a ? l.b : l.a });
    syncHideouts();
    for (const [k, obj] of travelTokens) if (!want.has(k)) { group.remove(obj); travelTokens.delete(k); }
    for (const [k, w] of want) {
      if (!inBoard(w.c)) continue;
      let obj = travelTokens.get(k);
      if (!obj) {
        obj = w.make();
        obj.traverse((o) => { for (const mt of [].concat(o.material ?? [])) terrainify(mt, { bridge: true }); });
        const at = centreOf(w.c);
        obj.position.set(at.x, at.y, at.z);
        if (w.face !== undefined) { const p = centreOf(w.face); obj.rotation.y = Math.atan2(p.x - at.x, p.z - at.z); }
        group.add(obj);
        travelTokens.set(k, obj);
      }
    }
    // The truck; and what's left of it.
    const tr = t?.truck, dead = t?.wreck, park = (cell, heading) => {
      const o = trucks.make();
      if (!o) return null;                                   // (its model isn't here yet)
      o.root.position.copy(centreOf(cell)); o.root.rotation.y = heading;
      group.add(o.root);
      return o;
    };
    if (truckView.wreck && !dead) { group.remove(truckView.wreck.root); truckView.wreck = null; }
    if (tr && !truckView.obj) { truckView.obj = park(tr.cell, tr.rolled ? tr.heading : roadHeading(tr.cell)); if (g().phase === 'driving') truckView.obj?.run(); }
    if (!tr && truckView.obj && !truckView.moves.length) {
      if (dead && !truckView.wreck) { truckView.wreck = truckView.obj; truckView.wreck.wreck(dead.hit); sfx('door-bash'); } else group.remove(truckView.obj.root);
      truckView.obj = null;
    }
    if (dead && !truckView.wreck && !truckView.obj) { truckView.wreck = park(dead.cell, dead.heading ?? roadHeading(dead.cell)); truckView.wreck?.wreck(dead.hit); }
  }
  // Which way a parked truck faces: along the road it's on.
  function roadHeading(i) {
    const { x, y } = grid.coords(i);
    const road = (dx, dy) => grid.inBounds(x + dx, y + dy) && (grid.cells[grid.index(x + dx, y + dy)].sub === 'street' || grid.cells[grid.index(x + dx, y + dy)].bridge);
    return road(0, 1) || road(0, -1) ? 0 : Math.PI / 2;
  }
  function tickTruck(dt) {
    truckView.obj?.tick(dt); truckView.wreck?.tick(dt);
    const mv = truckView.moves[0], o = truckView.obj;
    if (!o) { truckView.moves = []; return; }
    if (!mv || o.starting) return;
    truckView.t = Math.min(1, truckView.t + dt / 0.28);
    const a = centreOf(mv.from), b = centreOf(mv.to), was = tmp.copy(o.root.position).clone();
    o.root.position.lerpVectors(a, b, truckView.t);
    o.roll(was.distanceTo(o.root.position) / m(1));
    // The board slides along under it (from above; a shot of its own stays where it is).
    if (view.follow && !view.film && !view.top && !view.shoulder) { const go = o.root.position.clone().sub(was); go.y = 0; controls.target.add(go); camera.position.add(go); }
    o.root.rotation.y += (((mv.heading - o.root.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 14);
    // Whoever is in it goes with it.
    const last = truckView.t >= 1;
    for (const k of mv.seats) { const q = view.actors[k]; if (q?.at) { q.vis = last ? mv.to : q.vis; q.at = last && truckView.moves.length === 1 ? standAt(k, mv.to) : o.root.position.clone(); } }
    if (last) { truckView.moves.shift(); truckView.t = 0; if (!truckView.moves.length && !g()?.travel?.truck) syncTravel(); }
  }

  // Extras → Cutscenes: somebody gets in, drives through `cells`, and it dies. (No rules behind it.)
  function driveReview(seat, cells) {
    const tr = g().travel.truck, pl = g().players[seat];
    driveReview.busy = true;
    tr.aboard.push(seat);
    const drive = () => {
      if (!truckView.obj || g()?.travel?.truck !== tr) { driveReview.busy = false; return; }
      filmTruck({ seat, filmed: true });
      truckView.obj.start();
      let from = tr.cell;
      for (const to of cells) { const a = grid.coords(from), b = grid.coords(to); truckView.moves.push({ from, to, heading: Math.atan2(b.x - a.x, b.y - a.y), seats: [seat] }); from = to; }
      Object.assign(g().travel, { wreck: { cell: from, heading: truckView.moves.at(-1).heading, hit: true }, truck: null });
      pl.pos = from;
      setTimeout(endFilm, 2300);
      const over = setInterval(() => { if (g()?.travel?.wreck && !truckView.wreck) return; clearInterval(over); if (truckView.wreck) filmTruck({ seat, filmed: true }, truckView.wreck); driveReview.busy = false; }, 100);
    };
    if (!eventScene({ id: 'decrepit-truck', seat, cell: tr.cell }, { board: true, short: false, onEnd: () => setTimeout(drive, 400), patience: 20 })) drive();
  }
  function refreshDiscoveries() {
    syncHazards();
    syncDropped();
    syncTravel();
    if (!drops.length) syncCrates();
    syncWards();
    const my = g()?.mystery;
    // Each clue's picture is where it belongs (game/cluePlaces.js: `shown`), with a trail from where it was found.
    const list = (my?.found ?? []).slice(0, view.shownFinds).map((f) => ({
      cell: f.shown ?? f.cell, from: f.cell, pond: f.pond, kind: f.kind, code: f.code, visual: evidenceVisual(f.kind, f.code), lair: f.kind === 'lair',
      cut: (g().hazards ?? []).some((h) => h.roots && h.used && h.cell === (f.shown ?? f.cell)),
    }));
    if (my && my.spawnCell >= 0 && !my.revealed) list.push({ cell: my.spawnCell, visual: 'spawn', lair: false });
    discoveries.update(list);
  }

  // --- events from the rules → animation -------------------------------------------
  // A companion's action that walked and then did something: the something waits until they get there.
  function handleEvents(state, events) {
    let last = null;
    const now = [], later = new Map();
    for (const e of events) {
      if ((e.type === 'step' || e.type === 'quirkMove') && botSeat(e.seat) && cuts()) last = e;
      if (last && !ON_THE_WAY.has(e.type)) (later.get(last) ?? later.set(last, []).get(last)).push(e);
      else now.push(e);
    }
    showEvents(state, now);
    for (const [st, list] of later) {
      const a = view.actors[st.seat];
      alsoOnArrival(a, st.to, () => showEvents(g(), list), list.some((e) => BIG.has(e.type)));
    }
  }
  function attachToArrival(a, cell, fx) {
    // Play `fx` when the runner reaches `cell` (or now, if already there).
    const q = a && [...a.queue].reverse().find((e) => e.to === cell && !e.fx);
    if (q) q.fx = fx;
    else if (a?.anim && a.anim.to === cell && !a.anim.fx) a.anim.fx = fx;
    else fx();
  }
  // Like attachToArrival, but adding to whatever already waits for that arrival.
  function alsoOnArrival(a, cell, fx, big = false) {
    const q = a && [...a.queue].reverse().find((e) => e.to === cell);
    const step = q ?? (a?.anim && a.anim.to === cell ? a.anim : null);
    if (!step) { fx(); return; }
    if (big) step.big = true;   // (a cut walk stops here: film.js)
    const before = step.fx;
    step.fx = () => { before?.(); fx(); };
  }
  function showEvents(state, events) {
    for (const e of events) {
      switch (e.type) {
        case 'loaded':
        case 'start':
          onReset();
          scenes.wait = null; scenes.more = [];     // (the other game's scenes, and what they had still to show, go with it)
          if (scenes.cur) { scenes.cur.later = scenes.cur.says = null; endScene(); }
          // A loaded game shows what had already happened: markers used,
          // doors unlocked, evidence found, monsters where they stood.
          view.shownUsed = new Set(e.type === 'loaded' ? state.used ?? [] : []);
          view.shownSeen = new Set(e.type === 'loaded' ? state.seenMarkers ?? [] : []);
          view.unseenYet = new Set();
          view.shownKeys = e.type === 'loaded' ? state.keys ?? 0 : 0;
          view.rollT = ROLL_TIME;
          view.pan = true;
          for (const [, mv] of view.monsters) { group.remove(mv.fig); if (mv.hp) aids.remove(mv.hp.g); }
          for (const f of fallen.splice(0)) group.remove(f.fig);
          view.monsters.clear();
          view.shownFinds = state.mystery?.found.length ?? 0;
          syncNpcs(true);
          for (const [, n] of view.rescues) { group.remove(n.fig); n.ch?.dispose(); }
          for (const [, m] of view.safeMarks) m.root.removeFromParent();
          view.safeMarks.clear();
          view.rescues.clear(); view.found.clear();
          swarmGuide.reset();   // a new or loaded game: its swarms aren't new arrivals
          view.actors = [];
          placeAll(true);
          if (e.type === 'loaded') { syncMonsters(true); refreshDiscoveries(); }
          onUsed();
          break;
        case 'sighted': {
          // Markers come into sight (sight.js): shown once the one who saw them is visibly there.
          const show = () => { for (const c of e.cells) view.shownSeen.add(c); onUsed(); onSighted(e.cells); };
          if (e.seat === null || e.seat === undefined) show(); else alsoOnArrival(view.actors[e.seat], e.at, show);
          break;
        }
        case 'looked': {
          // Spaces come into sight: the map lightens them once the one who saw them is visibly there.
          const waiting = view.unseenYet;
          for (const c of e.cells) waiting.add(c);
          alsoOnArrival(view.actors[e.seat], e.at, () => { for (const c of e.cells) waiting.delete(c); });
          break;
        }
        case 'rolled':
          view.rollT = 0;
          sfx('dice-roll');
          if (view.rolledTurn !== state.turn) { view.rolledTurn = state.turn; catchUp(); }   // (not a lost die rolled mid-turn)
          break;
        case 'step': {
          const a = view.actors[e.seat];
          if (e.aboard && truckView.obj) break;               // (the truck takes them: tickTruck)
          if (a) a.queue.push({ from: e.from, to: e.to, fx: null, jump: !!e.teleport, trip: e.teleport || e.pulled ? null : hazardClip(e.from, e.to) });
          break;
        }
        // Into or out of the light (rules.js takeStep): a sound (and the onLight hook) as the pawn gets there.
        case 'light':
          alsoOnArrival(view.actors[e.seat], e.cell, () => { if (!view.cutting) sfx(e.lit ? 'heal' : 'footstep'); onLight({ ...e, player: state.players[e.seat] }); });
          break;
        case 'hide':
          // Into a Hiding Spot that was there already: the short of it. (Straight from the card, the card's scene goes on.)
          if (!e.on) comeOut(e.seat);
          syncTravel();
          if (e.on && ![scenes.cur, scenes.wait, ...scenes.more].some((c) => c?.seat === e.seat && c.id === HIDING) && !eventScene({ id: HIDING, seat: e.seat, cell: e.cell }, { short: true, hides: true })) sfx('hide');
          break;
        case 'travel':
          syncTravel();
          break;
        case 'truckBoard':
          syncTravel();
          if (!eventScene({ id: 'decrepit-truck', seat: e.seat, cell: state.players[e.seat].pos }, { board: true, short: !firstTime('decrepit-truck:boarding') })) sfx('door-bash');
          break;
        case 'truck':
          if (e.gone) syncTravel();
          else { syncTravel(); if (e.from !== undefined && truckView.obj) truckView.moves.push({ from: e.from, to: e.cell, heading: e.heading, seats: [...(state.travel?.truck?.aboard ?? state.players.filter((p) => p.pos === e.cell).map((p) => p.seat))] }); }
          break;
        case 'collect':
          actionClip(e);
          attachToArrival(view.actors[e.seat], e.cell, () => {
            view.shownUsed.add(e.cell);
            if (e.keyGroup >= 0) view.shownKeys |= 1 << e.keyGroup;
            if (!view.film && !view.cutting) onCollect(e.cell, e.marker, e.text);   // (not a badge in the middle of the shot)
            onUsed();
          });
          break;
        case 'obol': {
          actionClip(e);
          sfx('coin');
          // A coin's worth of words over the pawn: what kind of Obol (the bag count is in the feed).
          const ob = OBOLS[e.obol];
          cfx.label(() => view.actors[e.seat]?.at ?? null, ob ? `+1 ● ${ob.label}` : 'Nothing found', ob?.colour ?? '#8d8a84');
          onObol({ player: state.players[e.seat], type: e.obol, left: e.left });
          break;
        }
        case 'equipUse': {
          // On the board: the blow (a lunge or a tracer) and its numbers (combatFx.js).
          const actor = view.actors[e.seat];
          const mv = e.monster ? view.monsters.get(e.monster) : null;
          const cloud = e.swarm ? swarmClouds.get(e.swarm) : null;
          const ally = e.ally !== null && e.ally !== undefined ? view.actors[e.ally] : null;
          if (mv && e.hit) mv.skipPop = (mv.skipPop ?? 0) + (e.hit.through ?? 0);
          const target = mv?.at ?? cloud?.position ?? ally?.at ?? null;
          const anchor = mv ? () => mv.at : cloud ? () => cloud.position : ally ? () => ally.at : () => actor?.at;
          // An animated model: turn to the target and play the weapon's clip; the tracer, blob and
          // flinch wait for the clip's hit time (combatFx keeps the code lunge otherwise).
          const ch = figures[e.seat]?.fig.userData.character;
          const card = EQUIPMENT_BY_ID[e.item];
          const clip = ch ? skillClip(card, card?.abilities.find((x) => x.name === e.ability) ?? (e.reload ? { fx: { reload: true } } : null)) : null;
          if (ch && actor && target && actor.at) actor.face = Math.atan2(target.x - actor.at.x, target.z - actor.at.z);
          let played = false;
          const land = () => {
            cfx.skillUsed(e, { pawn: actor?.at ?? centreOf(state.players[e.seat].pos), target, targetAnchor: anchor, noLunge: played });
            sfx(soundOf(clip ?? skillClip(card, card?.abilities.find((x) => x.name === e.ability))), { at: actor?.at });
            if (e.hit) sfx(e.hit.immune ? 'blocked' : e.hit.through > 0 ? (e.weak ? 'hit-weak' : 'hit') : 'blocked', { at: target ?? actor?.at });
            else if (/heal|dress|sip|rub|prayer/i.test(e.ability)) sfx('heal');
            if (mv && e.hit?.through > 0) mv.fig.userData.character?.hit();   // an animated monster flinches
          };
          const blow = () => {
            if (clip) {
              const h = holdFor(ch, e.item, clip);
              played = ch.play(clip, { onHit: land }) > 0;
              if (!played) letGo(h);
            }
            if (!played) land();
          };
          // An attack (on a monster, a swarm, a blocked door): the close-up on the attacker first.
          if (e.hit || mv || cloud || e.blockedDoor) closeUp(() => actor?.at ?? null, blow, () => mv?.at ?? null); else blow();
          onEquip({ ...e, player: state.players[e.seat] });
          break;
        }
        case 'won':
          sfx('win');
          onGameOver({ won: true });
          break;
        case 'hazard':
        case 'trap':
          sfx('trap');
          refreshDiscoveries();
          break;
        case 'doors':
          refreshDiscoveries();
          onUsed(); // redraw the walls: nailed, chained or breached doors
          break;
        case 'doorBash':
          sfx('door-bash');
          onUsed(); // the door shows the damage
          break;
        // What an investigation turns up shows the moment it happens (the rules
        // have already played it), not when the pawn gets there.
        case 'card': {
          const read = () => { sfx('card'); onCard({ ...e, player: g()?.players[e.seat] ?? state.players[e.seat] }); };
          if (!(e.tarot && later(e.seat, 'card', read))) read();      // (as each of the three is turned)
          if (e.deck === 'events' && (MINDSET_CLIPS[e.id] || OFFERS[e.id] || HAZARDS[e.id] || (TOWN[e.id] && !e.out?.ask) || e.id === CURSE.id)) eventScene(e, e.tarot ? { short: true } : {});
          break;
        }
        // An Event's choice is made: the rest of its scene (or just what came of it, if there's none).
        case 'eventAnswer':
          if (OFFERS[e.id]) sceneAnswer(e); else if (TOWN[e.id]) eventScene(e);
          break;
        case 'turn': {
          if (e.truck) truckView.obj?.start();
          if (view.barred) onUsed();            // (doors boarded up for the round that's over)
          settle();
          const begins = () => {
            show.go = 0;
            // A companion's turn opens with their plan (filmPlan): the camera stays put until then. Yours: straight to you.
            if (cuts() && view.follow && botSeat(g().cur)) return;
            if (view.film) endFilm();
            view.pan = true;
            if (cuts() && g().players.some((p) => p.bot)) view.snap = true;
          };
          if (![scenes.cur, scenes.wait].some((c) => c && later(c.seat, 'end', begins))) begins();     // (it can end in the middle of a scene)
          break;
        }
        case 'midnight':
          sfx('midnight-bell');
          onUsed(); // objectives appear
          break;
        case 'evidence': {
          const show = () => {
          sfx('evidence');
          view.shownFinds = Math.max(view.shownFinds, (g()?.mystery?.found.findIndex((f) => f.cell === e.cell && f.code === e.code) ?? -1) + 1);
          refreshDiscoveries();
          // Its picture is somewhere else (game/cluePlaces.js): the camera follows the trail there, then comes back.
          if (e.shown >= 0 && e.shown !== e.cell && !findFor(e.kind, e.code, 0, grid.cells[e.shown].area)) view.clueTrail = { from: e.cell, to: e.shown, start: performance.now() };
          onEvidence({ ...e, player: g()?.players[e.seat] });
          };
          if (!findScene(e, show) && !later(e.seat, 'reveal', show)) show();
          break;
        }
        case 'attacked':
          view.shownFinds = Math.max(view.shownFinds, g()?.mystery?.found.length ?? 0);
          refreshDiscoveries();
          {   // Something unseen strikes (an Attack Obol): the close-up, then the blob, the flinch, the injury's name.
            const inj = g()?.players[e.seat]?.injuries?.[e.attack] ?? 0;
            const tierName = e.outcome === 'injured' ? INJURY_TRACKS[e.attack]?.tiers[Math.max(0, inj - 1)]?.name : null;
            const player = g()?.players[e.seat];
            // Its scene first (attackScene): there it's the edge of the screen, the sound and a line; without one, the close-up.
            const strike = (acted) => { if (acted === true) {
              const [line, good] = hurtLine(e, tierName, player?.name);
              onAttack({ seat: e.seat, cell: e.cell, attack: e.attack });
              onSceneSays(attackLine(e.attackTier, line), good);
              woundSound(e);
              onAttacked({ ...e, player });
            } else closeUp(() => view.actors[e.seat]?.at ?? null, () => {
              onAttack({ seat: e.seat, cell: e.cell, attack: e.attack });
              // Its tier (attackTiers.js), by name, in its colour.
              const ti = TIER_INFO[e.attackTier];
              if (ti) cfx.label(() => view.actors[e.seat]?.at ?? null, `${ti.label}!`, ti.colour, { lift: 0.55 });
              cfx.hurt({ ...e, tierName }, () => view.actors[e.seat]?.at ?? null, null);
              figures[e.seat]?.fig.userData.character?.hit();
              onAttacked({ ...e, player });
            }); };
            if (!attackScene(e, strike) && !later(e.seat, 'end', () => strike())) strike();     // (not in the middle of a scene)
          }
          break;
        // Objectives (objectives/verbs.js): a word over the site as the pawn arrives.
        case 'objStep':
          attachToArrival(view.actors[e.seat], e.cell, () => { syncDropped(); onCollect(e.cell, 'objective', e.text); });
          break;
        case 'escaped':
          attachToArrival(view.actors[e.seat], g()?.players[e.seat]?.pos ?? -1, () => onEscaped({ ...e, player: g()?.players[e.seat] }));
          break;
        case 'identified':
          onMonsterRevealed({ monster: e.monster, identified: true });
          refreshDiscoveries();
          onUsed(); // its objectives appear
          break;
        case 'named':
          onNamed(e);
          refreshDiscoveries();
          onUsed();
          break;
        case 'monsterRevealed':
          onMonsterRevealed(e);
          refreshDiscoveries();
          break;
        case 'monsterDefeated':
          // Its figure goes (an animated model plays Death first: syncMonsters).
          sfx('monster-defeated');
          syncMonsters();
          break;
        case 'monsterSpawn': {
          syncMonsters(true);
          const shown = () => { if (MONSTER_BY_ID[e.kind]?.body !== 'none') sfx('monster-appears'); };
          { const mv = view.monsters.get(e.id); if (mv) mv.silent = ['incorporeal', 'none'].includes(MONSTER_BY_ID[e.kind]?.body); }
          // (A summoned minion, minions.js: no camera trip for it; the toast says it.)
          if (MONSTER_BY_ID[e.kind]?.body !== 'none' && !e.minion) view.watch = { id: e.id, until: performance.now() + 3200 };
          const told = () => { shown(); onMonster({ kind: e.kind, cell: e.cell, appeared: true, minion: !!e.minion, raised: !!e.raised, tier: e.tier ?? null }); };
          if (!(e.minion && !e.raised && MONSTER_BY_ID[e.kind]?.body !== 'none' && risesIn(e, told))) told();
          break;
        }
        case 'monsterStep': {
          syncMonsters();
          const mv = view.monsters.get(e.id);
          if (mv) mv.queue.push({ from: e.from, to: e.to });
          if (!e.minion) view.watch = { id: e.id, until: performance.now() + 1500 };   // (minions move without the camera)
          break;
        }
        case 'monsterAct': {
          // Which card ability the monster is carrying out (for an animated model's clip).
          const mv = view.monsters.get(e.id);
          if (/howl|wail|shriek|keen|scream|torment/i.test(e.ability)) sfx('monster-howl', { at: mv?.at });
          else if (/gaze|roar|wrath|regret/i.test(e.ability)) sfx('monster-roar', { at: mv?.at });
          if (mv) mv.acting = e.ability;
          // A non-attack ability with a clip of its own (Perch, a howl) plays now.
          const mch = mv?.fig.userData.character;
          const own = mch && abilityClip(e.ability);
          if (mch && own && mch.has(own) && !e.attacks) mch.play(own);
          break;
        }
        case 'monsterAttack': {
          if (e.ranged) {
            // The Strigoi reaching the Cosor holder from afar: shadows rise
            // around them where they stand (no lunge across the map).
            const strike = { fx: [] };
            view.lastStrike = strike;
            closeUp(() => view.actors[e.seat]?.at ?? null, () => startGrab(e.seat, strike, e.attack));
            break;
          }
          if (e.grab) {
            // Shadow People: silhouettes rise around the player when they
            // visibly step into the light, reaching for their shadow.
            const strike = { fx: [] };
            view.lastStrike = strike;
            attachToArrival(view.actors[e.seat], e.cell, () => closeUp(() => view.actors[e.seat]?.at ?? null, () => startGrab(e.seat, strike, e.attack)));
            break;
          }
          const mv = view.monsters.get(e.id);
          const strike = { attack: e.seat, cell: e.cell, type: e.attack, fx: [] };
          view.lastStrike = strike;
          if (mv) mv.queue.push(strike);
          if (!e.minion) view.watch = { id: e.id, until: performance.now() + 1500 };
          break;
        }
        case 'crafted':
          sfx('craft');
          if (e.target !== null) placeAll(true); // brought back: stand them up beside their rescuer
          cfx.label(() => view.actors[e.target ?? e.ally ?? e.seat]?.at ?? null, `✦ ${RECIPE_BY_ID[e.recipe]?.name ?? 'Alchemy'}`, '#ffd24a');
          onCraft({ ...e, player: state.players[e.seat], targetPlayer: e.target === null ? null : state.players[e.target] });
          break;
        case 'npcs':
          syncNpcs();
          break;
        case 'npcAttacked': {
          const fx = () => {
            const n = view.npcs.get(e.npc);
            if (n && e.outcome === 'killed') n.fig.userData.setDead(true);
            // Over the victim: the numbers, then what came of it.
            if (n) {
              const at = () => n.fig.position;
              cfx.blob(at, { blocked: Math.min(e.amount ?? 0, e.defense ?? 0), through: e.outcome === 'saved' ? 0 : Math.max(0, (e.amount ?? 0) - (e.defense ?? 0)), colour: '#ff5a4a' });
              const word = { saved: ['🛡 Saved', '#b9c6d3'], wounded: ['Wounded', '#f0b040'], killed: ['☠', '#ff4040'] }[e.outcome];
              if (word) cfx.label(at, word[0], word[1], { delay: 0.35, lift: 0.42 });
            }
            onNpc({ ...e, npc: g()?.npcs?.find((v) => v.id === e.npc), defenderPlayer: e.defender === null ? null : g()?.players[e.defender] });
          };
          if (view.lastStrike && !view.lastStrike.done) view.lastStrike.fx.push(fx); else fx();
          break;
        }
        case 'exhausted': {
          const fx = () => {
            cfx.label(() => view.actors[e.seat]?.at ?? null, `⛓ −${e.dice.length} ${e.dice.length === 1 ? 'die' : 'dice'}`, '#c78aff', { delay: 0.5, lift: 0.3 });
            onExhaust({ ...e, player: g()?.players[e.seat] });
          };
          if (view.lastStrike && !view.lastStrike.done) view.lastStrike.fx.push(fx); else fx();
          break;
        }
        case 'monsterSwarm': {
          sfx('swarm');
          // Adze: a fly swarm leaves the cocoon and flies to its victim.
          const mv = view.monsters.get(e.id);
          const strike = { swarm: e.path, type: e.attack, seat: e.seat, fx: [] };
          view.lastStrike = strike;
          if (mv) mv.queue.push(strike);
          break;
        }
        case 'monsterTeleport': {
          const mv = view.monsters.get(e.id);
          if (mv) mv.queue.push({ from: e.to, to: e.to });
          break;
        }
        case 'damage': {
          if (e.source === 'Something unseen') break; // shown with the Attack Obol
          const fx = (end) => {
            // On the board: the pawn flinches and the numbers rise (blocked / through, the injury's name).
            const tierName = e.outcome === 'injured' ? INJURY_TRACKS[e.attack]?.tiers[(e.tier ?? 1) - 1]?.name : null;
            const from = [...view.monsters.values()][0]?.at ?? null;
            // (In a scene the camera is too near for the numbers: a line says it.)
            if (end !== false) cfx.hurt({ ...e, tierName }, () => view.actors[e.seat]?.at ?? null, from);
            else if (e.source !== 'The Haunted Portrait') { const [line, good] = hurtLine(e, tierName, g()?.players[e.seat]?.name); onSceneSays(line, good); }
            if (end !== false) figures[e.seat]?.fig.userData.character?.hit();   // an animated model's own flinch
            const at = view.actors[e.seat]?.at;
            sfx(['dead', 'killed', 'dying'].includes(e.outcome) ? 'death' : e.outcome === 'blocked' ? 'blocked' : 'hurt', { at });
            if (e.outcome === 'injured') sfx('injury');
            onDamage({ ...e, player: g()?.players[e.seat] });
          };
          if (later(e.seat, 'hurt', (end) => { if (!end && ['dead', 'killed', 'dying'].includes(e.outcome) && scenes.cur) scenes.cur.fell = 0; fx(end ?? false); })) break;
          if (view.lastStrike && !view.lastStrike.done) view.lastStrike.fx.push(fx); else fx();
          break;
        }
        case 'sacrifice':
          onSacrifice({ ...e, player: g()?.players[e.seat], carrierPlayer: g()?.players[e.carrier] });
          break;
        case 'reacted':
          if (e.item) onSacrifice({ ...e, reacted: true, player: g()?.players[e.seat] });
          break;
        case 'monsterIntent':
          onIntent(e);
          break;
        case 'gameOver':
          if (scenes.cur?.answered || [CURSE.id, ATTACK].includes(scenes.cur?.id) || [CURSE.id, ATTACK].includes(scenes.wait?.id)) { later((scenes.cur ?? scenes.wait).seat, 'end', () => { sfx(e.won ? 'win' : 'lose'); onGameOver(e); }); break; }
          sfx(e.won ? 'win' : 'lose');
          onGameOver(e);
          break;
        case 'tutorialEnd':   // the tutorial's night goes black (game/tutorialNight.js): the shell takes it from here
          sfx('lose');
          onGameOver(e);
          break;
        case 'carePackage':
          sfx('crate-drop');
          startDrop(e.cell);
          onUsed();   // the Investigation marker under it goes
          onCarePackage(e);
          break;
        case 'crateHere':
          attachToArrival(view.actors[e.seat], e.cell, () => onCrateHere(e));
          break;
        case 'synergy':
          actionClip(e);
          break;
        case 'crateTake':
          actionClip(e);
          sfx('found');
          syncCrates();
          onUsed();
          break;
        case 'nightWarning':
          sfx('night-warning');
          onNightWarning(e);
          break;
        // Quirks (game/quirkRules.js): Sleepwalker and Jumpy move a figure a space; the rest show a word over them.
        case 'quirkMove': {
          const a = view.actors[e.seat];
          if (a) a.queue.push({ from: e.from, to: e.to, fx: null, jump: e.quirk === 'jumpy' });
          break;
        }
        case 'quirk':
          cfx.label(() => view.actors[e.seat]?.at ?? null, e.text, '#c9a0ff');
          break;
        default:
      }
    }
    // A Lockdown lifting, or a Key breaking it: redraw the doors.
    const lockSig = `${!!g()?.lockdown}|${!!g()?.allDoorsOpen}`;
    if (lockSig !== view.lockSig) { if (view.lockSig !== undefined) onUsed(); view.lockSig = lockSig; }
    refreshDiscoveries();
    syncSwarms();
    applyVisibility();
    showOptions();
    onChange();
  }

  // --- actions (everything goes through the session) ------------------------------
  const act = (action) => {
    const s = g();
    if (!s) return false;
    return session.dispatch({ ...action, seat: s.cur }).ok;
  };
  const rolling = () => view.rollT < ROLL_TIME;
  // Someone is on their way (designer, 2026-12-26): the player whose turn it is, or anyone while a companion plays. The
  // dock's button is Fast-forward meanwhile (playView.js), and the turn can't end, nor the next dice roll, until they're there.
  const walking = () => { const s = g(); return !!s && (botSeat(s.cur) ? view.actors.some(running) : running(view.actors[s.cur])); };
  function roll() { return g()?.phase === 'idle' && !walking() && act({ type: 'roll' }); }
  function toggleSlot(n, to = 'move') { if (!rolling() && act({ type: 'slot', die: n, to })) sfx('dice-slot'); }
  function rollWhite() { if (!rolling()) act({ type: 'rollWhite' }); }
  function confirmMove() { if (!rolling()) act({ type: 'move' }); }
  function endTurn() { if (!rolling() && !walking()) act({ type: 'end' }); }
  function answerInvestigate(yes) { act({ type: 'investigate', yes: !!yes }); }
  // At a fork: that way. Driving the truck (travel.js): one space along the road.
  function choose(i) { return g()?.phase === 'choosing' ? act({ type: 'choose', cell: i }) : g()?.phase === 'driving' && act({ type: 'drive', cell: i }); }
  function craft(recipe, pay, target) { return act({ type: 'craft', recipe, pay, target }); }
  // Equipment: returns { ok, error } so the sheet can say why not.
  function useEquipment(use) {
    const s = g();
    if (!s) return { ok: false, error: 'no game' };
    return session.dispatch({ type: 'use', ...use, seat: s.cur });
  }
  // Sacrifice: the Fetish's carrier answers, whoever's turn it is.
  function sacrifice(yes) {
    const s = g();
    return !!s && session.dispatch({ type: 'sacrifice', yes: !!yes, seat: sacrificeSeat(s) }).ok;
  }
  // A weakness discard offered at the moment: the player who was hit answers.
  function react(yes) {
    const s = g();
    return !!s && session.dispatch({ type: 'react', yes: !!yes, seat: sacrificeSeat(s) }).ok;
  }
  // The Blessed Cosor's strike (Strigoi).
  // Scouting: take one of the cards on offer.
  function scout(card) { const s = g(); return s ? session.dispatch({ type: 'scout', card, seat: s.cur }) : { ok: false }; }
  function strike(die) { const s = g(); return s ? session.dispatch({ type: 'strike', die, seat: s.cur }) : { ok: false }; }
  // Lucky: set a die's value.
  function setDie(n, v) { return act({ type: 'setDie', die: n, v }); }
  function luck(n, dir) { return act({ type: 'luck', die: n, dir }); }
  function revealCard(n) { return act({ type: 'reveal', card: n }); }
  function nameMonster(id) { return act({ type: 'name', monster: id }); }
  // Pips on dice slotted into Movement but not yet moved.
  // What Move would move now: the slotted dice with every bonus (Mindsets, Wind, Drink, Close Gap, Speed):
  // the rules' own sum (rules.js movePreview), so the tray's number is the move.
  const slotTotal = () => { const s = g(); return (s && movePreview(s, board)?.total) || 0; };
  const slotWhy = () => { const s = g(); const p = s && movePreview(s, board); return p ? p.calc.text : ''; };
  const slotCalc = () => { const s = g(); return (s && movePreview(s, board)?.calc) || null; };
  // Rolled dice not used for movement or defense (ending the turn wastes them).
  const unusedCount = () => { const s = g(); return s ? s.pool.filter((d, n) => !d.spent && !s.defSlots.includes(n)).length : 0; };

  // Arrow keys: pick the option closest to the camera-relative direction.
  function chooseByKey(key) {
    const s = g();
    if (s?.phase !== 'choosing') return false;
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    if (fwd.lengthSq() < 1e-6) fwd.set(0, 0, -1);
    fwd.normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = { ArrowUp: fwd, ArrowDown: fwd.clone().negate(), ArrowRight: right, ArrowLeft: right.clone().negate() }[key];
    if (!want) return false;
    let best = null, bestDot = 0.3;
    for (const o of s.options) {
      const d = o.dx * want.x + o.dy * want.z;
      if (d > bestDot) { bestDot = d; best = o; }
    }
    if (best) choose(best.i);
    return true;
  }

  function showOptions() {
    const opts = g()?.phase === 'choosing' ? g().options : [];
    optionMeshes.forEach((mo, n) => {
      const o = opts[n];
      // (Not in the Shoulder view, designer 2026-12-13: there the turn pad above the dock is the way to choose.)
      // (Nor with Tap to go: the lit spaces are the way to choose; a way through keeps its arrow.)
      mo.g.visible = !!o && group.visible && !view.shoulder && (!!o.travel || state.movement !== 'tap');
      if (!o) return;
      const { x, y } = grid.coords(o.i);
      const p = cellToWorld(x, y);
      mo.g.position.set(p.x, cellTop(o.i) + 0.03, p.z);
      mo.arrow.rotation.y = Math.atan2(-o.dx, -o.dy);
    });
  }

  // --- new games ------------------------------------------------------------------------
  // `campaign`: { gameId, injuries: [per seat] } from the profile (app/gameShell.js), else a game outside it.
  function reset(campaign = {}) {
    const pickFor = (k) => (cfg.seatCharacters?.[k] !== undefined ? cfg.seatCharacters[k] : characters.seatId(k)) ?? null;
    session.start({
      // Home Base: the Apothecary's recipes; an Operation's night: its own monster settings (game/operation.js)
      config: campaign.recipes || campaign.config ? { ...cfg, ...(campaign.config ?? {}), ...(campaign.recipes ? { recipes: campaign.recipes } : {}) } : cfg,
      startMode: view.startMode,
      followStreets: view.followStreets,
      seed: (Math.random() * 2 ** 32) >>> 0,
      scout: true,            // Scouting first (if the setting is on)
      names: PLAYERS.map((_, k) => CHARACTER_BY_ID[pickFor(k)]?.name ?? characters.seatName(k)),   // who each seat is: Mikey...
      characters: PLAYERS.map((_, k) => pickFor(k)),   // and their character (the picker's, else the manifest's seats)
      gameId: campaign.gameId ?? null,
      injuries: campaign.injuries ?? null,   // carried in from their last game
      toc: campaign.toc ?? [],               // the TOC (game/toc.js): [{ character, injuries }]
      ...(campaign.home ? { home: campaign.home } : {}),   // Home Base: the loadout (rules.js setupHome)
      ...(campaign.carry ? { carry: campaign.carry } : {}),   // an Operation: what the hunters still hold (rules.js carryInventory)
    });
    figures.forEach((f, k) => dressSeat(k, seatChoice(k)));   // the New game picker may have reseated them
  }
  // Saved games: the full rules state out, and back in.
  function saveState() { return session.snapshot(); }
  function loadState(saved) {
    // Saved before Tap to go: Quick was only the default then.
    if (saved.config && saved.config.stance === undefined && saved.config.movement === 'quick' && !saved.tutorial) saved = { ...saved, config: { ...saved.config, movement: 'tap' } };
    view.startMode = saved.startMode === 'midnight' ? 'midnight' : 'standard';
    view.followStreets = saved.followStreets ?? true;
    stale = false;
    session.load(saved);
    figures.forEach((f, k) => dressSeat(k, seatChoice(k)));   // as the saved game has them
  }
  // Online: draw the server's game. `r`: the remote session (null: back to this device's own game).
  function goOnline(r) { remote = r; stale = !r; }
  // An update from the server: drawn as a local game's are; the seats dressed as its investigators.
  function remoteUpdate(state, events) {
    if (!remote) return;
    handleEvents(state, events);
    if (events.some((e) => e.type === 'start' || e.type === 'loaded')) figures.forEach((f, k) => dressSeat(k, seatChoice(k)));
  }
  // The tutorial (docs/TUTORIAL.md): Mikey alone, the scripted night (game/tutorialNight.js), on the board loaded now
  // (the Closed Roads map).
  function startTutorial() {
    view.startMode = 'standard';
    view.followStreets = true;
    const setup = tutorialSetup(board.grid);
    session.start({ ...setup, config: { ...cfg, ...setup.config } });   // (the script's dice don't hang on the seed)
    dressSeat(0, setup.characters[0]);
  }
  function setStartMode(mode, campaign) {
    view.startMode = mode === 'midnight' ? 'midnight' : 'standard';
    reset(campaign);
  }
  function setPlayers(n) {
    cfg.players = Math.max(1, Math.min(4, n | 0 || 1));
    reset();
  }

  // --- per frame ---------------------------------------------------------------------------
  const tmp = new THREE.Vector3();
  let last = performance.now();
  // Is anything animating (so the renderer should run at full rate)?
  // The game-start camera move (app/intro.js) holds the follow camera off.
  // The camera over `seat` (the Team sheet's names: app/pointer.js focusPlayer).
  // Following the player who is up is just the usual follow.
  function focusOn(seat) {
    const st = g();
    view.focus = st && seat !== st.cur ? { seat, cur: st.cur, turn: st.turn } : null;
    view.pan = view.shoulder; view.dropReturn = false; view.watch = null;   // (the Shoulder camera swings round to them)
    view.visit = null;
  }
  // The map's travelling camera (designer, 2026-12-13: "for now, only between players and the monster(s)"): the
  // camera glides to a monster and stays over it until the player who is up acts (rolls, moves...), the turn moves on,
  // or another figure is picked (focusOn).
  function visitMonster(id) {
    const st = g();
    if (!st || !view.monsters.get(id)?.at) return false;
    view.focus = null; view.watch = null; view.dropReturn = false;
    view.visit = { id, cur: st.cur, turn: st.turn, phase: st.phase };
    view.pan = view.shoulder;
    return true;
  }
  // What the map draws (playView minimap): the figures where they stand on screen now, mid-run included.
  // { players: [{ seat, x, z, face, colour, cur }], monsters: [{ id, kind, x, z }], npcs: [{ id, cell, alive }] }
  function mapFigures() {
    const st = g();
    if (!st) return { players: [], monsters: [], npcs: [] };
    const players = [];
    st.players.forEach((pl, k) => {
      const a = view.actors[k];
      if (!a?.at || !inBoard(pl.pos)) return;
      players.push({ seat: k, x: a.at.x, z: a.at.z, face: a.face ?? restHeading(k), colour: pl.colour, cur: k === st.cur });
    });
    const monsters = [];
    for (const mo of st.monsters ?? []) {
      const mv = view.monsters.get(mo.id);
      if (!mv?.at || !mv.fig.visible || !inBoard(mo.pos)) continue;
      monsters.push({ id: mo.id, kind: mo.kind, x: mv.at.x, z: mv.at.z });
    }
    const npcs = (st.npcs ?? []).filter((v) => inBoard(v.cell)).map((v) => ({ id: v.id, cell: v.cell, alive: v.alive }));
    return { players, monsters, npcs };
  }
  // The Shoulder camera's pose for a figure at `at` facing `yaw` (designer, 2026-12-13, second pass: "the height of a
  // second floor rooftop ... angled down on the player by maybe 30 degrees from horizontal", then "5 more degrees up"): ~7.5 m up, behind
  // them and a touch to their left, looking 25° down straight at their chest, so they stand near the middle of the screen.
  // Designer, 2026-12-14: zoomed out twice as far along the same line (SHOULDER_ZOOM): ~13.8 m up, ~27 m back.
  const SHOULDER_ZOOM = 2, SHOULDER_PITCH = THREE.MathUtils.degToRad(25), SHOULDER_AIM = m(1.2);
  const SHOULDER_UP = SHOULDER_AIM + (m(7.5) - SHOULDER_AIM) * SHOULDER_ZOOM;
  const SHOULDER = { up: SHOULDER_UP, side: -m(0.5), aim: SHOULDER_AIM, back: (SHOULDER_UP - SHOULDER_AIM) / Math.tan(SHOULDER_PITCH) };
  const shoulderT = new THREE.Vector3(), shoulderP = new THREE.Vector3();
  function shoulderPose(at, yaw, target, pos) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);   // forward (+z at yaw 0, as the figures face)
    const rx = -fz, rz = fx;                        // the figure's right
    // The figures are drawn lifted by the terrain under them (render/terrain.js, in the shader): so is the camera.
    const y = at.y + terrainHeight(at.x, at.z, { bridge: true });
    pos.set(at.x - fx * SHOULDER.back + rx * SHOULDER.side, y + SHOULDER.up, at.z - fz * SHOULDER.back + rz * SHOULDER.side);
    target.set(at.x + rx * SHOULDER.side, y + SHOULDER.aim, at.z + rz * SHOULDER.side);
  }
  // The overhead view indoors: looking down, tipped OVERHEAD_TILT from straight down (the top of the screen the
  // way they came in), far enough up that about OVERHEAD_SPAN cells fit across the narrower side of the screen
  // (designer, 2026-12-13: a third closer to the player than the old 4.4 cells).
  const OVERHEAD_TILT = THREE.MathUtils.degToRad(15), OVERHEAD_SPAN = 4.4 * 2 / 3;
  const shoulderBase = new THREE.Vector3();
  function overheadPose(at, yaw, target, pos) {
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = (OVERHEAD_SPAN / 2) / Math.min(tanV, tanV * camera.aspect);
    const y = at.y + terrainHeight(at.x, at.z, { bridge: true });
    target.set(at.x, y, at.z);
    const back = Math.sin(OVERHEAD_TILT) * dist;
    pos.set(at.x - Math.sin(yaw) * back, y + Math.cos(OVERHEAD_TILT) * dist, at.z - Math.cos(yaw) * back);
  }
  // The board cell under a world point (or -1).
  function cellUnder(p) {
    const x = Math.round(p.x + grid.cols / 2 - 0.5), y = Math.round(p.z + grid.rows / 2 - 0.5);
    return x >= 0 && y >= 0 && x < grid.cols && y < grid.rows ? grid.index(x, y) : -1;
  }
  // Which way someone standing still is headed (as the board camera reads it, app/pointer.js aheadPose): the way
  // they last came, or out of the van; as a yaw (0 = +z).
  function restHeading(seat) {
    const pl = g()?.players[seat];
    if (!pl || !inBoard(pl.pos)) return view.actors[seat]?.face ?? 0;
    const c = grid.coords(pl.pos);
    let fx = 0, fy = -1;
    if ((pl.prev ?? -1) >= 0 && inBoard(pl.prev)) { const q = grid.coords(pl.prev); fx = c.x - q.x; fy = c.y - q.y; }
    else {
      const van = grid.cells.findIndex((cell, j) => cell.sub === 'start' && grid.startFront(j) === pl.pos);
      if (van >= 0) [fx, fy] = FACINGS[grid.startFacing(van)];
    }
    return fx || fy ? Math.atan2(fx, fy) : view.actors[seat]?.face ?? 0;
  }
  function holdCamera(on) { view.hold = !!on; if (!on) view.pan = view.shoulder; }
  function busy() {
    return acting() || !!shot.cur || !!shot.out || rolling() || !!view.watch || !!view.clueTrail || !!view.dropReturn || drops.length > 0 || truckView.moves.length > 0 || !!botTarget.obj || trails.length > 0 || grabs.length > 0 || pops.length > 0 || swarmClouds.size > 0 || swarmGuide.busy() || cfx.busy() || view.actors.some(running) || [...view.monsters.values()].some((mv) => running(mv) || mv.lunge > 0)
      || (view.pan && !view.hold && group.visible)
      || fallen.length > 0 || [...view.rescues.values()].some((n) => n.moving || n.ch?.busy()) || figures.some((f) => f.fig.userData.character?.busy()) || [...view.monsters.values()].some((mv) => mv.fig.userData.character?.busy());
  }
  function tick(_dt, t) {
    // Wall-clock timing so rolls and hops take the same time on slow machines.
    const now = performance.now();
    let dt = Math.min(0.5, (now - last) / 1000);
    if (scenes.cur && window.__sceneStep !== undefined) { dt = window.__sceneStep; window.__sceneStep = 0; }   // (a scene photographed step by step)
    last = now;
    if (!group.visible) { townMood.clear(); return; }
    syncMood(); townMood.tick(dt);
    { const on = !cinematic(); aids.visible = on; discoveries.showTrails(on); for (const o of droppedTokens.values()) o.userData.ring.visible = on; }
    tickBeacon(t);
    tickReach();
    const s = g();
    discoveries.tick(t, scenes.wait?.id === FIND);
    halo.material.opacity = 0.55 + 0.3 * Math.sin(t * 3);
    halo.material.color.set(s.players[s.cur]?.colour ?? '#fff');
    for (const mo of optionMeshes) if (mo.g.visible) mo.arrow.position.y = 0.01 + 0.02 * (1 + Math.sin(t * 5));
    if (rolling()) {
      view.rollT += dt;
      const face = 1 + Math.floor((view.rollT * 14) % 6);
      if (face !== view.rollFace || !rolling()) { view.rollFace = face; onChange(); }
    }
    // Every player runs their own queued path (several can run at once).
    const stepTime = view.fast ? FAST_STEP : STEP_TIME(METERS_PER_CELL);
    // `dt`: the time to spend; returns what a dash has left over at the end of a step (several fit in a slow frame).
    const walkOn = (a, k, dt) => {
      // (Yours too once you've ended your turn: the others don't wait for the whole walk.)
      const filmed = cuts() && (botSeat(k) || (k !== s.cur && botSeat(s.cur)));
      if (filmed && a.anim) a.trip ??= 'out';
      if (filmed && !a.anim && shot.cur) return 0;   // (what happened on this space is still playing)
      if (!a.anim && a.waits > performance.now() && !view.fast) return 0;           // (wading in, climbing out)
      if (!a.anim && a.queue.length) { a.anim = { ...a.queue.shift(), t: 0 }; a.trip = filmed ? 'out' : null; }
      // (Yours is cut short once your turn is over; a companion's when bots.js says what comes next: filmArrive.)
      if (filmed && !botSeat(k) && a.trip === 'out' && a.anim && !a.anim.jump && !a.anim.big && a.queue.length && a.anim.t * stepTime >= SET_OFF) cutWalk(a, k);
      const an = a.anim;
      if (!an) return 0;
      const pace = !filmed ? 1 : a.trip === 'in' ? 0.55 * stepTime / ARRIVE : a.queue.length ? 1 : 1.4;
      const rate = Math.max(1 / stepTime * Math.max(1, pace), an.dash ?? 0), spare = an.jump ? dt : dt - (1 - an.t) / rate;
      an.t = an.jump ? 1 : Math.min(1, an.t + dt * rate);   // through a passage or mirror: there at once
      // Steady jog, no stop between cells. Each investigator stands off the cell's centre, so a straight line
      // between their spots would cut through the wall beside a door: through a doorway the path curves
      // through the door's middle instead (doorwayOf).
      an.via ??= an.jump ? false : doorwayOf(an.from, an.to) ?? wreckVia(an.from, an.to);
      const p0 = standAt(k, an.from), p1 = standAt(k, an.to);
      an.curve ??= (!an.jump && (stepsCurve(an.from, an.to, p0, p1) ?? clutterCurve(an.from, an.to, p0, p1))) || false;
      if (an.curve) {
        a.at = an.curve.getPointAt(an.t);
        const d = an.curve.getTangentAt(an.t);
        a.face = Math.atan2(d.x, d.z);
      } else if (an.via) {
        a.at = throughDoor(p0, an.via, p1, an.t);
        const d = throughDoorHeading(p0, an.via, p1, an.t);
        a.face = Math.atan2(d.x, d.z);
      } else {
        a.at = p0.lerp(p1, an.t);
        const da = grid.coords(an.from), db = grid.coords(an.to);
        a.face = Math.atan2(db.x - da.x, db.y - da.y);
      }
      figures[k].fig.userData.phase += (METERS_PER_CELL * dt / stepTime) * STRIDES_PER_M * Math.PI * 2;
      const foot = Math.floor(figures[k].fig.userData.phase / Math.PI);   // a footfall every half stride
      if (foot !== a.foot && !an.jump && !an.dash) { a.foot = foot; sfx('footstep', { at: a.at }); }
      if (an.t >= 1) {
        a.anim = null;
        a.vis = an.to;
        a.at = standAt(k, an.to);
        const ch = an.trip && !an.dash && figures[k].fig.userData.character;
        if (ch && !ch.dead && ch.has(an.trip)) {
          ch.play(an.trip);
          a.waits = performance.now() + ch.actions[an.trip].getClip().duration * 1000;
          sfx({ Enter_Flood: 'splash', Enter_Brambles: 'rustle' }[an.trip] ?? 'footstep', { at: a.at });
        }
        try { an.fx?.(); } catch (e) { console.error(e); } // marker burst when they actually get there
        if (!running(a)) { if (filmed && botSeat(k) && a.trip === 'out') a.walkedOff = true; onChange(); } // arrived: refresh the status
      }
      return an.dash ? Math.max(0, spare) : 0;
    };
    view.actors.forEach((a, k) => { let left = dt; do left = walkOn(a, k, left); while (left > 0 && a.queue[0]?.dash); });
    // Monsters: stalk cell to cell, then lunge.
    const mStep = view.fast ? FAST_STEP : MONSTER_STEP;
    tickGrabs(dt);
    tickDarkness(t, s);
    tickLightRings(t, s);
    hazardProps.tick(dt, camera);
    tickNpcs(t, s);
    tickRescues(t, s, dt, stepTime);
    tickDrops(dt);
    tickTruck(dt);
    tickBotTarget(t);
    tickTrails(dt);
    tickSwarms(t, dt);
    for (const [, mv] of view.monsters) {
      if (!mv.anim && mv.queue.length) {
        const a = mv.anim = Object.assign(mv.queue.shift(), { t: 0 });
        // A strike: the close-up on its victim first (a swarm's: where it lands), then the blow.
        if (a.attack !== undefined || a.swarm) {
          a.wait = true;
          const seat = a.attack ?? a.seat;
          closeUp(() => (seat !== undefined && seat !== null ? view.actors[seat]?.at ?? null : a.swarm ? centreOf(a.swarm.at(-1)) : null), () => { a.wait = false; }, () => (a.swarm ? null : mv.at));
        }
      }
      const an = mv.anim;
      if (an?.wait) {
        // (waiting for the close-up)
      } else if (an?.swarm) {
        // Fly the swarm along its route, strike, then let it scatter.
        if (!an.cloud) { an.cloud = models.makeSwarm(); group.add(an.cloud); }
        const n = an.swarm.length - 1;
        an.t = Math.min(n + 0.6, an.t + dt / SWARM_STEP);
        const k = Math.min(n, an.t), i = Math.floor(k);
        const a = centreOf(an.swarm[i]), b = centreOf(an.swarm[Math.min(n, i + 1)]);
        an.cloud.position.copy(a.lerp(b, k - i));
        an.cloud.userData.tick(t);
        an.cloud.scale.setScalar(an.t > n ? Math.max(0.05, 1 - (an.t - n) / 0.6) : 1);
        if (an.t >= n && !an.done) { onAttack({ attack: an.type }); runStrike(an); }
        if (an.t >= n + 0.6) { group.remove(an.cloud); mv.anim = null; }
      } else if (an?.attack !== undefined) {
        // Lunge toward the victim's cell, then recoil.
        if (an.t === 0) {
          const tc = grid.coords(an.cell), mc = grid.coords(mv.vis);
          if (an.cell !== mv.vis) mv.face = Math.atan2(tc.x - mc.x, tc.y - mc.y);
          onAttack({ seat: an.attack, cell: an.cell, attack: an.type });
          sfx('monster-attack', { at: mv.at });
          // An animated model: the acting ability's clip when it has one (Swoop, Seize...), else Attack_Close.
          const mch = mv.fig.userData.character;
          if (mch) { const own = mv.acting && abilityClip(mv.acting); mch.play(own && mch.has(own) ? own : 'Attack_Close'); }
        }
        an.t = Math.min(1, an.t + dt / LUNGE_TIME);
        mv.lunge = Math.sin(an.t * Math.PI);
        if (an.t >= 1) {
          mv.anim = null; mv.lunge = 0;
          runStrike(an);
        }
      } else if (an) {
        an.t = Math.min(1, an.t + dt / mStep);
        an.via ??= wreckVia(an.from, an.to) ?? false;   // round a wrecked car
        an.curve ??= clutterCurve(an.from, an.to, centreOf(an.from), centreOf(an.to)) || false;   // round the clutter
        if (an.curve) {
          mv.at = an.curve.getPointAt(an.t);
          const d = an.curve.getTangentAt(an.t);
          mv.face = Math.atan2(d.x, d.z);
        } else if (an.via) {
          const p0 = centreOf(an.from), p1 = centreOf(an.to);
          mv.at = throughDoor(p0, an.via, p1, an.t);
          const d = throughDoorHeading(p0, an.via, p1, an.t);
          mv.face = Math.atan2(d.x, d.z);
        } else {
          mv.at = centreOf(an.from).lerp(centreOf(an.to), an.t);
          const da = grid.coords(an.from), db = grid.coords(an.to);
          mv.face = Math.atan2(db.x - da.x, db.y - da.y);
        }
        if (an.t >= 1) {
          mv.anim = null; mv.vis = an.to; mv.at = centreOf(an.to);
          if (!mv.silent) sfx('monster-step', { at: mv.at });
        }
      }
      // Facing (facing.js: the Pontianak, the Jiangshi): standing, it looks the way it faces.
      if (!mv.anim) { const mo = s.monsters?.find((x) => view.monsters.get(x.id) === mv); if (mo?.facing && mv.vis === mo.pos) mv.face = Math.atan2(mo.facing[0], mo.facing[1]); }
      if (!mv.at) continue;
      mv.fig.visible = true;
      mv.fig.position.copy(mv.at);
      mv.fig.position.y += stepsLift(mv.at.x, mv.at.z, mv.at.y);
      // Raised by an Attack Obol whose scene hasn't come to it, or is bringing it up (attackScene).
      const deep = acting() ? riserDepth([...view.monsters.keys()].find((id) => view.monsters.get(id) === mv)) : 0;
      if (deep === null) { mv.fig.visible = false; continue; }
      if (deep) mv.fig.position.y -= deep * m(2.6);
      // On a rooftop (Banshee's Perch): up on the roof.
      { const mo = s.monsters?.find((x) => view.monsters.get(x.id) === mv);
        if (mo?.perched && !running(mv)) mv.fig.position.y += 0.5;
        if (mo?.aloft && !running(mv)) mv.fig.position.y += 1.4;      // the Ahool aloft (ahool.js)
        if (mo?.roofed && !running(mv)) mv.fig.position.y += 0.8; }   // the Ahool on a roof
      mv.fig.rotation.y += (((mv.face - mv.fig.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 6);
      const body = mv.fig.userData.body;
      const ch = mv.fig.userData.character;
      if (ch) {
        // An animated model: its clips do the stoop and sway; the game only carries it into the lunge.
        body.position.z = m(0.9) * mv.lunge;
        const stalking = !!an && an.attack === undefined && !an.swarm && an.from !== an.to;
        ch.update(dt, { moving: stalking, speed: METERS_PER_CELL / mStep });
        continue;
      }
      const idle = mv.fig.userData.tick;
      body.rotation.x = (idle ? 0 : 0.15) + 0.5 * mv.lunge + 0.04 * Math.sin(t * 1.3);   // (stoop), lunge forward
      body.position.z = m(0.9) * mv.lunge;
      if (idle) idle(t, dt);
      else body.position.y = m(0.04) * Math.sin(t * 2.1);                    // a slow, uneasy sway
    }
    tickDisguises(s);
    tickHealth(s, dt);
    for (let k = fallen.length - 1; k >= 0; k--) {
      const f = fallen[k];
      f.t += dt;
      f.ch.update(dt);
      if (f.t > 3) { group.remove(f.fig); fallen.splice(k, 1); }   // a moment lying there, then gone
    }
    cfx.tick(dt);
    // Death's Door on the player whose turn it is: a red edge on the screen.
    const dd = !!s.players[s.cur] && !s.players[s.cur].dead && atDeathsDoor(s.players[s.cur]);
    if (dd !== view.ddEdge) { view.ddEdge = dd; document.body.classList.toggle('deaths-door', dd); }
    // Figures, the turn ring and name tags.
    const danger = new Set((s.monsters ?? []).flatMap((mo) => mo.danger ?? []));
    dangerMat.opacity = 0.55 + 0.4 * Math.sin(t * 6);
    for (const mat of Object.values(dangerMats)) mat.opacity = dangerMat.opacity;
    dangerRings.forEach((r, k) => {
      const a = view.actors[k];
      r.visible = danger.has(k) && !!a?.at && !s.players[k]?.dead;
      if (!r.visible) return;
      r.position.copy(a.at);
      r.scale.setScalar(view.shoulder ? CLOSE_RING : 1);
      // Several threats of different types: the ring cycles through their colours.
      const types = [...new Set((s.monsters ?? []).flatMap((mo) => mo.dangerTypes?.[k] ?? []))];
      r.material = dangerMats[types[Math.floor(t * 1.2) % Math.max(1, types.length)]] ?? dangerMat;
    });
    figures.forEach((f, k) => {
      const { fig, tag } = f;
      const a = view.actors[k];
      const pl = s.players[k];
      const ch = fig.userData.character;
      // An animated model plays Death and stays where they fell; the code-built figure is hidden.
      const stays = !!ch && standing(k), down = ((!!pl?.dead || !!pl?.dying) && !stays) || (scenes.cur?.falls && scenes.cur.seat === k);
      if (ch) { if (down && !ch.dead) ch.die(); else if (!down && ch.dead) ch.revive(); }
      const on = !!a && !!a.at && (!pl?.dead || !!ch?.dead || stays);
      // Enveloped (the Shambler): inside it, out of sight; their name tag rides along with it.
      const riding = aboard(k), hidden = riding || inside(k);       // (in a Hiding Spot, or the truck: only their name, above it)
      fig.visible = on && !pl?.enveloped && !hidden;
      tag.visible = on && !pl?.dead && !scenes.cur;
      if (!on || pl?.dead) {
        cfx.halo(k, null, false); if (f.badge) f.badge.visible = false;
        if (on && ch) { fig.position.copy(a.at); ch.update(dt); fig.userData.beamMat.opacity = 0; fig.userData.lensMat.color.setScalar(0.08); }   // (the Death clip plays out; the torch is out)
        return;
      }
      fig.position.copy(a.at);
      const lift = stepsLift(a.at.x, a.at.z, a.at.y);        // up or down the steps at a door
      fig.position.y += lift;
      cfx.pawnOffset(k, fig.position);                       // a lunge, a flinch
      cfx.halo(k, a.at, atDeathsDoor(s.players[k]), t);       // Death's Door
      // Midnight: the flashlight flickers too, each on its own rhythm.
      const fl = flickerAt(0.13 + 0.21 * k, dreadUniforms.uDreadTime.value, dreadUniforms.uDread.value);
      fig.userData.lensMat.color.copy(LENS_COLOUR).multiplyScalar(fl);
      fig.userData.beamMat.opacity = BEAM_OPACITY * fl;
      // Run pose: blend in while moving, out when stopped.
      const u = fig.userData;
      // The flashlight arm doesn't swing with the stride: it's held up and
      // steady, and deliberately points around, settling on a new spot every
      // few seconds (narrower while running, wider when standing still).
      const aim = (u.aim ??= { yaw: 0, pitch: 0, toYaw: 0, toPitch: 0, next: 0 });
      if (t >= aim.next) {
        const wide = a.anim ? 0.3 : 0.75;
        const r = Math.sin(t * 12.9898 + k * 78.233) * 43758.5453;
        const f = r - Math.floor(r);
        aim.toYaw = (f * 2 - 1) * wide;
        aim.toPitch = a.anim ? 0 : ((f * 7) % 1 - 0.5) * 0.25;
        aim.next = t + 1.8 + 2.5 * ((f * 13) % 1);
      }
      const ease = 1 - Math.exp(-dt * 2.2);   // smooth, unhurried turns
      aim.yaw += (aim.toYaw - aim.yaw) * ease;
      aim.pitch += (aim.toPitch - aim.pitch) * ease;
      if (u.character) {
        // An animated model: Walk / Run at the jog's real speed (its stride keeps the feet planted),
        // with the same wandering aim layered on its flashlight arm and head.
        u.character.stand(mindsetIdle(pl?.mindset));   // (how their Mindset stands)
        u.character.aim(aim.yaw, aim.pitch);
        u.character.update(dt, { moving: !!a.anim && !a.anim.jump, speed: METERS_PER_CELL / stepTime });
        aimTorch(fig, aim);
      } else {
        const target = a.anim ? 1 : 0;
        u.run += (target - u.run) * Math.min(1, dt * 8);
        const sw = Math.sin(u.phase) * u.run;
        u.limbs.legL.rotation.x = sw * 0.75;
        u.limbs.legR.rotation.x = -sw * 0.75;
        u.limbs.armL.rotation.x = -sw * 0.7;
        u.limbs.armR.rotation.set(-0.34 + aim.pitch + 0.03 * sw, aim.yaw, 0);
        u.torso.position.y = Math.abs(Math.cos(u.phase)) * m(0.06) * u.run;
        u.torso.rotation.x = 0.12 * u.run; // lean into the run
      }
      fig.rotation.y += (((a.face - fig.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 10);
      // Tag: stays a readable size on screen, and fades out when zoomed in
      // close (where the figures themselves are easy to see).
      const d = camera.position.distanceTo(a.at);
      const size = view.shoulder && !view.top && view.film?.kind !== 'plan' ? Math.max(0.035, d * 0.02) : Math.max(0.14, d * 0.035);   // the Shoulder camera: small tags (designer, 2026-12-14)
      // Players sharing a cell stack their tags so they don't cover each other.
      const sameCell = a.anim ? 0 : view.actors.filter((q, j) => j < k && q && !q.anim && q.vis === a.vis).length;
      const fade = THREE.MathUtils.smoothstep(d, 2.5, 7);
      // (The figures are lifted by the terrain under them in the shader, onto bridges too: so is the tag.)
      tag.position.set(a.at.x, a.at.y + lift + terrainHeight(a.at.x, a.at.z, { bridge: true }) + m(2.1) + sameCell * size * 0.8 * fade, a.at.z);
      tag.scale.set(size * 0.75 * (tag.userData.aspect ?? 4 / 3), size * 0.75, 1);
      const pulse = k === s.cur ? 0.15 * Math.sin(t * 4) : 0;
      tag.material.opacity = view.shoulder && !view.top && k === (view.focus?.seat ?? s.cur) ? 0 : Math.min(1, ((view.shoulder && !view.top ? 0 : 0.12) + pulse) * THREE.MathUtils.smoothstep(d, 2.5, 4) + 0.88 * fade);   // (gone up close: it would fill the screen; not over the one the Shoulder camera looks past; none up close)
      if (hidden) {
        const h = riding ? { at: truckView.obj.root.position, top: TRUCK_TOP } : hideouts.get(pl.pos);
        tag.position.set(h.at.x, h.at.y + terrainHeight(h.at.x, h.at.z, { bridge: true }) + m(h.top) + size * (0.5 + (riding ? sameCell * 0.8 : 0)), h.at.z);
        tag.material.opacity = 1;
      }
      placeBadge(f, s.players[k]?.carry ?? [], tag, size, t, k);
    });
    const cur = view.actors[s.cur];
    if (cur?.at) halo.position.copy(cur.at);
    halo.scale.setScalar(view.shoulder ? CLOSE_RING : 1);
    halo.visible = !!cur?.at && !scenes.cur;
    // Picked on the Team sheet (focusOn): the camera follows them instead,
    // until the turn moves on (or they leave the board).
    if (view.focus && (view.focus.cur !== s.cur || view.focus.turn !== g()?.turn || !view.actors[view.focus.seat]?.at || !inBoard(s.players[view.focus.seat]?.pos ?? -1))) view.focus = null;
    let focal = view.focus ? view.actors[view.focus.seat] : cur;

    tickHideouts(dt, t);
    tickScene(dt);
    if (view.hold) return;   // the game-start camera move has the camera
    tickHeld(dt);
    if (view.film && filmOver()) endFilm();
    if (view.film) { tickFilm(); return; }   // a companion's turn
    if (tickShot(dt)) return;   // a combat close-up has it
    if (tickTop()) return;      // your turn, from above
    // A Care Package falling: every camera goes to look (as for a monster), then back.
    if (drops.length) {
      const at = centreOf(drops[0].cell);
      tmp.set(at.x, 0, at.z).sub(controls.target);
      tmp.y = 0;
      tmp.multiplyScalar(Math.min(1, dt * 5));
      controls.target.add(tmp);
      camera.position.add(tmp);
      view.pan = true;
      return;
    }
    // A clue's trail (game/cluePlaces.js): along it from where the card turned up to where its picture is, a moment
    // there, then back to whoever's up.
    if (view.clueTrail) {
      const tr = view.clueTrail, age = (performance.now() - tr.start) / 1000;
      if (age > 3.4 || view.shoulder) { view.clueTrail = null; view.pan = true; }
      else {
        const a = centreOf(tr.from), b = centreOf(tr.to), u = Math.min(1, Math.max(0, (age - 0.4) / 1.6));
        const k = u * u * (3 - 2 * u);
        tmp.set(a.x + (b.x - a.x) * k, 0, a.z + (b.z - a.z) * k).sub(controls.target);
        tmp.y = 0;
        tmp.multiplyScalar(Math.min(1, dt * 5));
        controls.target.add(tmp);
        camera.position.add(tmp);
        return;
      }
    }
    // After a Care Package: back to whoever's turn it is (whether or not the camera follows them).
    if (view.dropReturn && focal?.at) {
      tmp.set(focal.at.x, 0, focal.at.z).sub(controls.target);
      tmp.y = 0;
      if (tmp.length() < 0.05) view.dropReturn = false;
      tmp.multiplyScalar(Math.min(1, dt * 3));
      controls.target.add(tmp);
      camera.position.add(tmp);
      return;
    }
    // Camera visits a monster when it appears or moves (and stays while it
    // stalks or lunges), then returns to the current player.
    const wmv = view.watch && view.monsters.get(view.watch.id);
    if (wmv && (running(wmv) || wmv.lunge > 0 || performance.now() < view.watch.until)) {
      if (view.follow && wmv.at) {
        tmp.set(wmv.at.x, 0, wmv.at.z).sub(controls.target);
        tmp.y = 0;
        tmp.multiplyScalar(Math.min(1, dt * 3));
        controls.target.add(tmp);
        camera.position.add(tmp);
      }
      view.pan = true; // come back to the player afterwards
      return;
    }
    view.watch = null;
    // The map's travelling camera, over a monster (visitMonster).
    if (view.visit && (view.visit.cur !== s.cur || view.visit.turn !== g()?.turn || view.visit.phase !== g()?.phase || running(cur) || !view.monsters.get(view.visit.id)?.at)) { view.visit = null; view.pan = true; }
    const vmv = view.visit && view.monsters.get(view.visit.id);
    if (vmv) {
      if (view.shoulder) {
        const here = cellUnder(vmv.at);
        view.shoulderYaw ??= 0;
        if (here >= 0 && grid.cells[here].area === 'indoor') overheadPose(vmv.at, view.shoulderYaw, shoulderT, shoulderP);
        else shoulderPose(vmv.at, view.shoulderYaw, shoulderT, shoulderP);
        const k = Math.min(1, dt * 3);
        controls.target.lerp(shoulderT, k);
        camera.position.lerp(shoulderP, k);
        view.shoulderIndoor = null;   // (re-read on the way back)
      } else {
        tmp.set(vmv.at.x, 0, vmv.at.z).sub(controls.target);
        tmp.y = 0;
        tmp.multiplyScalar(Math.min(1, dt * 3));
        controls.target.add(tmp);
        camera.position.add(tmp);
        view.pan = true;
      }
      return;
    }
    // The Shoulder camera (designer, 2026-12-13): zoomed in behind the investigator's shoulder, looking past them
    // out to the horizon. It swings round behind them as they move and when the turn changes; while they stand
    // still the camera is free to look around (it comes back on their next move).
    if (view.shoulder && focal?.at) {
      // The rules move on before the figures do: stay with whoever is still running (the last player's move
      // playing out) before swinging round to whoever is up.
      const runner = view.focus ? -1 : view.actors.findIndex((a, k) => k !== s.cur && a?.at && running(a));
      const seat = view.focus ? view.focus.seat : runner >= 0 ? runner : s.cur;
      focal = view.actors[seat];
      if (runner >= 0) view.pan = true;   // (then back to whoever is up)
      const face = running(focal) ? focal.face ?? restHeading(seat) : restHeading(seat);
      // Inside a building (designer, 2026-12-13): the street view would sit behind its walls, so the camera rises to
      // look down, slightly tilted, on about 4 x 4 cells round them; the building's name shows as it does.
      const here = cellUnder(focal.at);
      const indoor = here >= 0 && grid.cells[here].area === 'indoor';
      if (indoor !== view.shoulderIndoor) {
        view.shoulderIndoor = indoor;
        view.pan = true;
        const bid = indoor ? buildingIds(grid)[here] : -1;
        if (indoor && bid !== view.shoulderBuilding && !view.hold) onEnterBuilding({ cell: here, seat });
        view.shoulderBuilding = bid;
      }
      view.shoulderYaw ??= face;
      // (Overhead, the view keeps the heading it came in with: it doesn't spin at every turn in a hallway.)
      if (!indoor) {
        const turnK = view.snap ? 1 : Math.min(1, dt * (running(focal) ? 3 : 4));
        view.shoulderYaw += (((face - view.shoulderYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * turnK;
      }
      if (running(focal) || view.pan) {
        const fx = Math.sin(view.shoulderYaw), fz = Math.cos(view.shoulderYaw);
        // Carried along with the figure (a runner never outruns it): only along the way they're headed on the
        // street (the camera keeps over the middle of the cell, not every sidestep), all of it overhead.
        if (view.shoulderAt && view.shoulderSeat === seat) {
          tmp.subVectors(focal.at, view.shoulderAt);
          if (!indoor) { const along = tmp.x * fx + tmp.z * fz; tmp.set(fx * along, tmp.y, fz * along); }
          if (tmp.lengthSq() < 4) { controls.target.add(tmp); camera.position.add(tmp); }   // (not a teleport)
        }
        if (indoor) overheadPose(focal.at, view.shoulderYaw, shoulderT, shoulderP);
        else {
          // On the street: their progress along the way they're headed, measured from the middle of their cell.
          const c = here >= 0 ? centreOf(here) : focal.at;
          const along = (focal.at.x - c.x) * fx + (focal.at.z - c.z) * fz;
          shoulderBase.set(c.x + fx * along, focal.at.y, c.z + fz * along);
          shoulderPose(shoulderBase, view.shoulderYaw, shoulderT, shoulderP);
        }
        const k = view.snap ? 1 : Math.min(1, dt * 3.5);
        if (view.snap) { if (camera.position.distanceTo(shoulderP) > 4) dip(); view.snap = false; }
        controls.target.lerp(shoulderT, k);
        camera.position.lerp(shoulderP, k);
        if (!running(focal) && camera.position.distanceTo(shoulderP) < 0.01 && controls.target.distanceTo(shoulderT) < 0.02
          && (indoor || Math.abs((((face - view.shoulderYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) < 0.01)) view.pan = false;
      }
      (view.shoulderAt ??= new THREE.Vector3()).copy(focal.at);
      view.shoulderSeat = seat;
      return;
    }
    // Following someone picked on the Team sheet: keep them in view as they move.
    if (focal !== cur) {
      if (running(focal) || view.pan) {
        tmp.set(focal.at.x, 0, focal.at.z).sub(controls.target);
        tmp.y = 0;
        if (!running(focal) && tmp.length() < 0.05) view.pan = false;
        tmp.multiplyScalar(Math.min(1, dt * 3));
        controls.target.add(tmp);
        camera.position.add(tmp);
      }
      return;
    }
    // A cut (film.js) rather than a glide across town; whoever is still running is seen in first.
    if (view.snap && cur?.at) {
      const runner = view.actors.find((a, k) => k !== s.cur && a?.at && running(a));
      const at = runner?.at ?? cur.at;
      tmp.set(at.x, 0, at.z).sub(controls.target);
      tmp.y = 0;
      if (runner) tmp.multiplyScalar(Math.min(1, dt * 3));
      else { view.snap = false; if (tmp.length() > 3 && view.follow) dip(); else tmp.set(0, 0, 0); }
      if (view.follow) { controls.target.add(tmp); camera.position.add(tmp); }
      if (runner) return;
    }
    // Camera follows the current player gently (keeps the same viewing
    // angle): while they run, and to pan over when the turn changes.
    if (view.follow && (running(cur) || view.pan) && cur?.at) {
      // While running, drift ahead toward where the runner will next stop for
      // a decision (a fork, a marker, the end of the move): the rules have
      // already taken them there.
      const dest = running(cur) && inBoard(s.players[s.cur]?.pos ?? -1) ? centreOf(s.players[s.cur].pos) : cur.at;
      const lead = running(cur) && !(cuts() && botSeat(s.cur)) ? 0.65 : 0;
      tmp.set(cur.at.x + (dest.x - cur.at.x) * lead, 0, cur.at.z + (dest.z - cur.at.z) * lead).sub(controls.target);
      tmp.y = 0;
      if (!running(cur) && tmp.length() < 0.05) view.pan = false;
      tmp.multiplyScalar(Math.min(1, dt * (running(cur) ? 1.6 : 3)));
      controls.target.add(tmp);
      camera.position.add(tmp);
    } else if (!running(cur)) view.pan = false;
  }

  let active = false;
  let stale = false; // settings changed since this game started: start afresh next time
  function applyVisibility() {
    group.visible = active && !view.staged && inBoard(g()?.players[g().cur]?.pos ?? -1);
    if (!group.visible) holes.clear();   // no clue on show: every window whole (render/brokenGlass.js)
  }

  // The cutscene stage (app/cutscene.js): the game's figures, built fresh for a scene, and the board's own
  // figures hidden while it plays. Investigators are their Blender model (fetched first) or the code-built
  // figure; monsters as the board draws them (an animated model, else the procedural figure).
  const stage = {
    grid,
    async actor({ investigator, monster, colour = 0 }) {
      if (investigator) {
        const card = characterCard(investigator);
        const key = card?.model ? `inv:${card.model}` : null;
        if (key && (characters.has(key) || await characters.want(key).catch(() => false))) {
          const ch = characters.make(key);
          if (ch) return { root: ch.root, ch };
        }
        const p = PLAYERS[colour % PLAYERS.length];
        return { root: makeFigure(p), ch: null };
      }
      const card = MONSTER_BY_ID[monster];
      if (card?.body !== 'none' && characters.templateOf(monster) === undefined) await characters.want(monster).catch(() => false);
      const root = monsterFigure(monster);
      return { root, ch: root.userData.character ?? null };
    },
    // A static model from the manifest's props (a hand prop, the glass burst), in cells; null if there's none.
    async prop(id) {
      if (id.startsWith('kit:') || id.startsWith('sig:')) {   // a hand prop's part (render/handProps.js)
        const model = id.startsWith('sig:') ? SIGNATURE : KIT;
        if (!characters.has(`prop:${model}`)) await characters.want(`prop:${model}`).catch(() => false);
        return characters.propPart(model, id.slice(4));
      }
      if (!characters.has(`prop:${id}`)) await characters.want(`prop:${id}`).catch(() => false);
      return characters.prop(id);
    },
    // Cell i's centre, on its floor.
    point(i) { const { x, y } = grid.coords(i); const p = cellToWorld(x, y); return new THREE.Vector3(p.x, cellTop(i), p.z); },
    hideBoard(on) { view.staged = !!on; applyVisibility(); },
  };
  function setActive(on) {
    active = on;
    const s = g();
    if (on && !remote && (stale || !s || !inBoard(s.players[s.cur]?.pos ?? -1) || s.phase === 'nostart')) { stale = false; reset(); }
    applyVisibility();
    showOptions();
  }

  // The board changed: keep playing if the pawn's cell still exists.
  function boardChanged() {
    board.invalidate();
    const s = g();
    if (!s) return;
    if (!remote && (s.players.some((pl) => pl.pos >= grid.cells.length) || (s.phase === 'nostart' && board.startCell() >= 0))) reset();
    else { placeAll(); showOptions(); }
  }

  // What the rest of the app reads: the game state plus view details.
  const cp = () => g()?.players[g().cur];
  const state = {
    get phase() { return rolling() ? 'rolling' : g()?.phase ?? 'nostart'; },
    get players() { return g()?.players ?? []; },
    get cur() { return g()?.cur ?? 0; },
    get pos() { return cp()?.pos ?? -1; },
    get prev() { return cp()?.prev ?? -1; },
    get white() { return cp()?.white ?? 0; },
    get steps() { return g()?.steps ?? 0; },
    get roll() { return g()?.roll ?? 0; },
    get options() { return ['choosing', 'driving'].includes(g()?.phase) ? g().options : []; },
    get stopReason() { return g()?.stopReason ?? ''; },
    get pool() { return g()?.pool ?? []; },
    get slots() { return g()?.slots ?? []; },
    get maxSlots() { return g()?.maxSlots ?? 0; },
    get defSlots() { return g()?.defSlots ?? []; },
    get maxDefense() { return g()?.maxDefense ?? 0; },
    get deathsDoor() { return !!g()?.deathsDoor; },
    get lit() { return !!g()?.lit; },
    get defLocked() { return g()?.defLocked ?? []; },  // Defense dice locked by investigating (rules.js lockDefense)
    get limitsWhy() { return g()?.limitsWhy ?? null; },   // how this turn's slots and dice were counted (formula view)
    get bag() { return g()?.bag ?? []; },
    get decks() { return g()?.decks ?? null; }, // the card decks (Alchemy's Draw an Equipment card reads them)
    get ask() { return g()?.ask ?? null; },
    get lucky() { return !!g()?.lucky; },              // Lucky: dice values can be chosen
    get sacrifice() { return g()?.sacrifice ?? []; },  // fallen players waiting on a Sacrifice
    get keys() { return g()?.keys ?? 0; },
    get turn() { return g()?.turn ?? 0; },
    get round() { return g()?.round ?? 1; },
    set round(v) { if (g()) g().round = v; },
    get log() { return g()?.log ?? []; },
    get blackCount() { return g()?.blackCount ?? 0; },
    get monsters() { return g()?.monsters ?? []; },
    get mystery() { return g()?.mystery ?? null; },
    get npcs() { return g()?.npcs ?? []; },
    get cfg() { return g()?.config ?? cfg; },
    get count() { return g()?.players.length ?? cfg.players; },
    get startMode() { return view.startMode; },
    get followStreets() { return view.followStreets; },
    set followStreets(v) { view.followStreets = !!v; if (g()) act({ type: 'setting', key: 'followStreets', value: !!v }); },
    // Quick or Tactical movement: switchable mid-game (the rules read it at
    // every step), and kept as the default for new games.
    get movement() { const m = (g()?.config ?? cfg).movement; return MOVEMENTS.includes(m) ? m : 'quick'; },
    set movement(v) {
      const m = MOVEMENTS.includes(v) ? v : 'quick';
      cfg.movement = m;
      if (g()) act({ type: 'setting', key: 'movement', value: m });
    },
    get shoulder() { return view.shoulder; },
    set shoulder(v) { view.shoulder = !!v; view.shoulderYaw = null; view.shoulderIndoor = null; view.shoulderBuilding = -1; view.pan = true; showOptions(); },
    get follow() { return view.follow; },
    set follow(v) { view.follow = !!v; },
    get fast() { return view.fast; },
    get rollFace() { return view.rollFace; },
    get shownUsed() { return view.shownUsed; },
    get shownSeen() { return view.shownSeen; },
    get unseenYet() { return view.unseenYet; },
  };

  return {
    // Game settings changed outside a game: the next game starts fresh with them.
    invalidate: () => { stale = true; },
    fx: cfx,   // combat effects (combatFx.js), for checking them
    closeUp,   // the combat close-up, for checking it
    stage,
    state, session, board, roll, reset, setStartMode, startTutorial, saveState, loadState, goOnline, remoteUpdate, useEquipment, answerInvestigate, choose, chooseByKey, tick, setActive,
    hazardAt, boardChanged, setPlayers, toggleSlot, confirmMove, endTurn, unusedCount, slotTotal, slotWhy, slotCalc, rollWhite, busy, holdCamera, focusOn, visitMonster, mapFigures, showBotTarget, showTrail, traveling, showing, acting, cinematic, shell, eventScene, findScene, reviewAttack, driveReview, skipScene, sceneNow: () => (scenes.cur ? { stage: scenes.cur.scene.stage, t: scenes.cur.scene.t, sight: scenes.cur.sight.id, short: scenes.cur.short } : null), filming: () => !!view.film, planning: () => view.film?.kind === 'plan', filmed: () => cuts(), filmPlan, filmArrive, filmHold, mayCut, skipShow, overhead, overheadAll, topOn, topWanted: () => !!g() && topWanted(), revealCard, nameMonster, craft, sacrifice, setDie, luck, react, strike, scout,
    clockMinutes: () => (g() ? rulesClockMinutes(g()) : rulesStartMinutesFor(cfg)),
    startMinutes: () => (g() ? rulesStartMinutes(g()) : rulesStartMinutesFor(cfg)),
    midnight: () => (g() ? isMidnight(g()) : false),
    setFast: (on) => { view.fast = !!on; },
    // Doors visibly unlocked by keys the runners have reached (edge keys).
    unlockedEdges: () => {
      const out = new Set();
      if (!view.shownKeys) return out;
      board.keyGroups().groups.forEach((kg, gi) => { if (view.shownKeys & (1 << gi)) for (const k of kg.doors) out.add(k); });
      return out;
    },
    showPick, showReach, showBeacon, beaconAt: () => (beacon.g?.visible ? beacon.cell : -1),
    // Doors the game changed: edge key -> 'blocked' | 'breached' | 'open'.
    // Doors the game changed (nailed, breached), and during a Lockdown every
    // other door drawn locked (then, after a Key breaks it, every door open).
    doorLooks: () => {
      const s = g();
      const looks = new Map(Object.entries(s?.doors ?? {}));
      if (s?.lockdown || s?.allDoorsOpen) for (const [k, t] of grid.allEdges()) if (/door/i.test(t) && t !== 'boardedDoor' && !looks.has(k)) looks.set(k, s.lockdown ? 'locked' : 'open');
      // Boarded up for this round (Wooden Boards); the one somebody is still nailing is only shut.
      const barred = barredDoors();
      for (const [k] of barred) if (!looks.has(k)) looks.set(k, k === view.barring ? 'locked' : 'blocked');
      if (view.barring && !looks.has(view.barring)) looks.set(view.barring, 'locked');
      if (view.sanctuary) { const holy = churchCells(board); for (const [k, a, b] of doorEdges(() => true)) if (!looks.has(k) && (holy.has(a) || holy.has(b))) looks.set(k, 'open'); }
      view.barred = barred.length > 0;
      return looks;
    },
    // Doors blocked with elemental Equipment: edge key -> [element kinds] (game/equipmentPlay.js doorElementHit).
    doorElements: () => new Map(Object.entries(g()?.doorElement ?? {})),
    // Doors a monster has been bashing: edge key -> share of health gone (0..1).
    doorDamage: () => {
      const s = g();
      const out = new Map();
      for (const [k, hp] of Object.entries(s?.doorHp ?? {})) {
        const max = s.doorMax?.[k] ?? DOOR_HP;
        if (hp < max) out.set(k, Math.min(1, (max - hp) / max));
      }
      return out;
    },
    // The town under a Global: whether the lamps are off, whether it's never still.
    powerGone: () => townMood.dark, townRestless: () => group.visible && townMood.restless,
    // Is anyone still running into place?
    anyRunning: () => view.actors.some(running),
    walking,
    isOption: (i) => g()?.phase === 'choosing' && g().options.some((o) => o.i === i),
  };
}

const rulesStartMinutesFor = (cfg) => 24 * 60 - cfg.turnMinutes * cfg.turnsToMidnight;
