// The cutscenes, as data (the format: app/cutsceneSteps.js; the player: app/cutscene.js).
// Lines are keys into play/cutsceneText.js.
import { cellLabel } from '../core/state.js';
import { FIGHT_SPOT } from '../game/tutorialNight.js';

// The tutorial's rescue (docs/TUTORIAL.md §5), on the tutorial map, as the night ends: Mikey is down ($fall) with a
// wolf over him. The van comes up Row 14 from the east, straight through the road closure at M14 (barricades and
// cones fly), and stops at K14 short of the wrecked car. Dylan jumps out and fires; the wolf runs (designer, 2026-12-18: it runs, a hook
// for later): out of frame in a moment, north up D. Monica lights the street, Susan drags Mikey to the van. Fade to black.
export const RESCUE = {
  id: 'rescue',
  cast: {
    mikey: { investigator: 'mikey', at: '$fall', face: { at: '$fall', dx: 1 }, down: true },
    wolf: { monster: 'malformed-werewolf', at: { at: '$fall', dx: 0.42, dz: 0.08 }, face: '@mikey' },
    van: { prop: 'van', at: { at: 'P14', dx: 0.4, dz: 0.12 }, face: 'O14', hidden: true },
    dylan: { investigator: 'dylan', at: 'K14', hidden: true },
    monica: { investigator: 'monica', at: 'K14', hidden: true },
    susan: { investigator: 'susan', at: 'K14', hidden: true },
  },
  steps: [
    // Mikey on the road, the wolf standing over him.
    { cam: { look: '@mikey', yaw: 75, pitch: 24, dist: 1.0 } },
    { fade: 'in', over: 1.2 },
    { cam: { look: '@mikey', yaw: 105, pitch: 34, dist: 1.4 }, over: 3, wait: false },
    { say: 'rescue.1' },
    // The van: low by the road closure, it smashes straight through the barricades at us.
    { show: 'van' },
    { cam: { from: { at: 'L14', dz: -0.4, dy: 0.1 }, look: 'N14' } },
    { sfx: 'truck' },
    { together: [
      { move: 'van', path: [{ at: 'O14', dz: 0.08 }, { at: 'N14', dz: 0.06 }, { at: 'M14', dz: 0.05 }, { at: 'L14', dz: 0.05 }, { at: 'K14', dz: 0.05 }], speed: 9 },
      { knock: 'M14', from: '@van', radius: 0.5, delay: 2.3 },
      { sfx: 'door-bash', delay: 2.3 },
      { cam: { from: { at: 'L14', dz: -0.4, dy: 0.1 }, look: '@van' }, over: 0.9, delay: 1.7 },
    ] },
    { together: [
      { face: 'wolf', to: '@van', over: 0.4 },
      { cam: { from: { at: 'L14', dx: 0.3, dz: -0.35, dy: 0.25 }, look: '@van' }, over: 1.2 },
    ] },
    // The door slides back; Dylan jumps down and runs at the wolf.
    { act: 'van', do: 'door', over: 0.7 },
    { place: 'dylan', at: { at: '@van', dz: -0.2 }, face: 'J14' },
    { show: 'dylan' },
    { together: [
      { move: 'dylan', path: [{ at: '@van', dx: -0.55, dz: -0.24 }, { at: '$fall', dx: 1.5, dz: -0.05 }], run: true },
      { cam: { look: '@dylan', yaw: 80, pitch: 18, dist: 1.4 }, over: 1.2 },
    ] },
    // His line: a low shot from the wolf's side of him, the van's lights behind him.
    { together: [
      { face: 'dylan', to: '@wolf', over: 0.2 },
      { cam: { look: '@dylan', yaw: 280, pitch: 10, dist: 0.75 }, over: 0.8 },
    ] },
    { say: 'rescue.2', who: 'Dylan' },
    { anim: 'dylan', clip: 'Shoot_Pistol', wait: false },
    { wait: 0.3 },
    { flash: '#fff6dc', over: 0.2 },
    { sfx: 'shot' },
    // Hit: a cut in close on the wolf, from the street's north edge just west of it. It flinches and bolts west, past
    // the camera and out of frame, and the scene moves on (designer, 2026-12-18: a quick exit, not a chase across
    // town). It keeps running, unseen, north up D.
    { cam: { from: { at: '@wolf', dx: -0.15, dz: -0.42, dy: 0.12 }, look: '@wolf' } },
    { anim: 'wolf', clip: 'Hit' },
    { move: 'wolf', path: [{ at: '@wolf', dx: -0.5 }, FIGHT_SPOT, 'D13', 'D11', 'D8'], run: true, speed: 9, wait: false },
    { wait: 0.9 },
    { hide: 'wolf' },
    // Monica and Susan out of the van and to Mikey, Monica's light on him.
    { place: 'monica', at: { at: '@van', dz: -0.2 } },
    { place: 'susan', at: { at: '@van', dx: 0.1, dz: -0.25 } },
    { together: [
      { show: 'monica' },
      { show: 'susan' },
      { move: 'monica', path: [{ at: '@van', dx: -0.55, dz: -0.24 }, { at: '@mikey', dx: 0.05, dz: -0.2 }], run: true },
      { move: 'susan', path: [{ at: '@van', dx: -0.55, dz: -0.3 }, { at: '@mikey', dx: -0.1, dz: 0.17 }], run: true, delay: 0.3 },
      { light: 'torch', at: { at: '@mikey', dx: 0.5 }, colour: '#ffe7b0', power: 4, reach: 3, over: 2.5, delay: 1.5 },
      { cam: { look: '@mikey', yaw: 265, pitch: 26, dist: 1.4 }, over: 2.5 },
    ] },
    { together: [{ face: 'susan', to: '@mikey' }, { face: 'monica', to: '@mikey' }] },
    // Each line on its speaker: from the street's other side, high enough to keep Mikey in the frame.
    { cam: { from: { at: '@mikey', dx: -0.3, dz: -0.42, dy: 0.34 }, look: { at: '@mikey', dx: -0.08, dz: 0.1 } }, over: 1 },
    { say: 'rescue.3', who: 'Susan' },
    { cam: { from: { at: '@mikey', dx: -0.3, dz: 0.42, dy: 0.34 }, look: { at: '@mikey', dx: -0.02, dz: -0.1 } }, over: 1 },
    { say: 'rescue.4', who: 'Monica' },
    // Susan starts dragging him toward the van; the night goes black on the way.
    { together: [
      { move: 'susan', path: [{ at: '@mikey', dx: 0.75, dz: 0.12 }], speed: 1.1, wait: false },
      { move: 'mikey', path: [{ at: '@mikey', dx: 0.5 }], speed: 1.1, wait: false },
      { move: 'monica', path: [{ at: '@mikey', dx: 0.9, dz: -0.15 }], speed: 1.1, delay: 0.6, wait: false },
      { cam: { look: '@mikey', yaw: 95, pitch: 30, dist: 1.6 }, over: 3, wait: false },
      { fade: 'out', over: 1.6, delay: 1.4 },
    ] },
  ],
};

// Where the rescue happens: Mikey's cell when he fell on the street between the fight spot and the van's stop
// (D14 to I14), else the fight spot. (Earlier falls, elsewhere, are staged at the fight spot: the scene opens on a
// fade, after the board has shown where he fell.)
export function rescueVars(state, grid) {
  const pos = state?.players?.[0]?.pos ?? -1;
  if (pos >= 0 && grid) {
    const { x, y } = grid.coords(pos);
    const c = grid.cells[pos];
    if (y === 13 && x >= 3 && x <= 8 && c?.area === 'outdoor' && c?.walkable) return { fall: cellLabel(x, y) };
  }
  return { fall: FIGHT_SPOT };
}

export const CUTSCENES = { rescue: RESCUE };

// Every cutscene in the game, in story order, for Extras → Cutscenes (dev edition): its title, where it happens, and
// the board it plays on (`stage`: how the shell sets that board up for a review; 'tutorial-end' is the tutorial map
// with the night played through by the coach to its end).
export const CUTSCENE_LIST = [
  { id: 'rescue', title: 'The rescue', where: 'Tutorial · the night ends', stage: 'tutorial-end' },
];
