// The cutscenes, as data (the format: app/cutsceneSteps.js; the player: app/cutscene.js).
// Lines are keys into play/cutsceneText.js.
import { cellLabel } from '../core/state.js';
import { FIGHT_SPOT, AMBUSH } from '../game/tutorialNight.js';

// The tutorial's rescue (docs/TUTORIAL.md §5), on the tutorial map, as the night ends: Mikey is down ($fall) with a
// wolf over him. The van comes up Row 14 from the east, straight through the road closure at M14 (barricades and
// cones fly), and stops at K14 short of the wrecked car. Dylan jumps out and fires; the wolf runs (designer, 2026-12-18: it runs, a hook
// for later): out of the light and out of frame in a moment. Monica lights the street, Susan drags Mikey to the van. Fade to black.
export const RESCUE = {
  id: 'rescue',
  cast: {
    // (Facing west: lying down, his head is to the east, toward the van he's dragged to.)
    mikey: { investigator: 'mikey', at: '$fall', face: { at: '$fall', dx: -1 } },
    wolf: { monster: 'malformed-werewolf', at: { at: '$fall', dx: 0.42, dz: 0.08 }, face: '@mikey' },
    corpse: { monster: 'malformed-werewolf', at: { at: '$fall', dx: -0.55, dz: -0.05 }, face: { at: '$fall', dx: -1 }, down: true, hidden: true },
    van: { prop: 'van', at: { at: 'P14', dx: 0.4, dz: 0.12 }, face: 'O14', hidden: true },
    // The Bar's window the second wolf bursts through (props/glass-burst.glb, a 1.2 x 1.5 m pane drawn twice the
    // size to fill the shop window), just outside the board's lit window on K15's street side; shown as it breaks.
    glass: { model: 'glass-burst', at: { at: AMBUSH.from, dz: -0.505, dy: 0.29 }, face: AMBUSH.leap, scale: 2, hidden: true },
    dylan: { investigator: 'dylan', at: 'K14', hidden: true },
    monica: { investigator: 'monica', at: 'K14', hidden: true, holds: { L: 'flashlight' }, beam: true },
    susan: { investigator: 'susan', at: 'K14', hidden: true },
  },
  steps: [
    // --- The ambush (the night ended on the second wolf: vars.ambush; designer, 2026-12-19) ------------------------
    // Mikey stands over the first wolf's body. Glass bursts out of the Bar's window behind him (AMBUSH.from, the
    // Glass Broken Outward window); the second wolf lands in the street, runs him down from behind and hits him as
    // he turns. He falls (Death). An earlier fall (vars.ambush false) opens on him already down.
    { if: '!ambush', die: 'mikey', instant: true },
    { if: 'ambush', place: 'mikey', at: '$fall', face: { at: '$fall', dx: -1 } },
    { if: 'ambush', place: 'wolf', at: { at: AMBUSH.from, dz: -0.42 }, face: { at: AMBUSH.leap, dz: 0.3 } },
    { if: 'ambush', hide: 'wolf' },
    { if: 'ambush', show: 'corpse' },
    { if: 'ambush', cam: { look: '@mikey', yaw: 100, pitch: 16, dist: 1.1 } },
    { if: 'ambush', fade: 'in', over: 1.0 },
    { if: 'ambush', wait: 0.9 },
    { if: 'ambush', cam: { from: { at: AMBUSH.leap, dx: -0.4, dz: 0.25, dy: 0.06 }, look: { at: AMBUSH.from, dz: -0.5, dy: 0.15 } } },
    { if: 'ambush', wait: 0.6 },
    { if: 'ambush', together: [
      { flash: '#dfe8ff', over: 0.15 },
      { sfx: 'smash' },
      { sfx: 'monster-roar', delay: 0.2 },
      { show: 'wolf' },
      { show: 'glass' },
      { shatter: 'glass', drop: 1.0, speed: 3, wait: false },
      { anim: 'wolf', clip: 'Leap', wait: false },
      { move: 'wolf', path: [{ at: AMBUSH.leap, dz: 0.05 }], lift: 1.0, leap: 0.3, speed: 9 },
      { cam: { from: { at: AMBUSH.leap, dx: -0.4, dz: 0.25, dy: 0.06 }, look: '@wolf' }, over: 0.5 },
    ] },
    // Then his face, from over the first wolf's body, the second coming up the street behind him (designer, 2026-12-26:
    // the camera on his front, the monster in clear view as it strikes, and under 2 s from the cut to the blow): it is
    // placed close, not run the length of the street, and comes in on the side of the frame he isn't covering.
    { if: 'ambush', place: 'wolf', at: { at: '$fall', dx: 1.85, dz: 0.12 }, face: '@mikey' },
    { if: 'ambush', cam: { from: { at: '$fall', dx: -0.55, dz: 0.14, dy: 0.04 }, look: { at: '$fall', dz: 0.058, dy: 0.1 } } },
    { if: 'ambush', light: 'ambush', at: { at: '$fall', dx: -0.1, dz: 0.35 }, colour: '#ffd9a0', power: 2.5, reach: 2 },   // (the street is too dark to see it by)
    { if: 'ambush', move: 'wolf', path: [{ at: '$fall', dx: 0.3, dz: 0.09 }], run: true, speed: 10 },
    { if: 'ambush', together: [
      { face: 'mikey', to: '@wolf', over: 0.35 },
      { anim: 'mikey', clip: 'Startle_Turn', wait: false },
      { anim: 'wolf', clip: 'Attack_Close', delay: 0.1 },
      { sfx: 'monster-attack', delay: 0.12 },
      { flash: '#a01010', over: 0.25, delay: 0.36 },
      { sfx: 'hurt', delay: 0.25 },
      { sfx: 'injury', delay: 0.25 },
      { die: 'mikey', delay: 0.3 },
    ] },
    { if: 'ambush', light: 'ambush', power: 0, over: 0.6, wait: false },
    { if: 'ambush', wait: 0.6 },
    // --- Mikey on the road, the wolf standing over him ---------------------------------------------------------------
    { cam: { look: '@mikey', yaw: 75, pitch: 24, dist: 1.0 }, over: 0.6 },
    { if: '!ambush', fade: 'in', over: 1.2 },
    { cam: { look: '@mikey', yaw: 105, pitch: 34, dist: 1.4 }, over: 3, wait: false },
    { say: 'rescue.1', who: 'Narrator' },
    // The van: low by the road closure, it smashes straight through the barricades at us.
    { show: 'van' },
    { cam: { from: { at: 'L14', dz: -0.4, dy: 0.1 }, look: 'N14' } },
    // (Off camera: he fell facing the wolf; turned so his head is toward the van for the drag.)
    { if: 'ambush', place: 'mikey', at: '@mikey', face: { at: '@mikey', dx: -1 } },
    { sfx: 'truck' },
    { together: [
      { move: 'van', path: [{ at: 'O14', dz: 0.08 }, { at: 'N14', dz: 0.06 }, { at: 'M14', dz: 0.05 }, { at: 'L14', dz: 0.05 }, { at: 'K14', dz: 0.05 }], speed: 9 },
      { knock: 'M14', from: '@van', radius: 0.5, delay: 2.3 },
      { sfx: 'door-bash', delay: 2.3 },
      { sfx: 'timber', delay: 2.32 },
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
    // His line, the shot and the wolf's escape in one held shot over Dylan's shoulder, the wolf in the van's lights
    // (designer, 2026-12-19: no cut). It flinches and scurries off the street sideways, out of the light and out of
    // frame (into the hedges south of the road, or down D from the fight spot), and keeps going, unseen.
    { together: [
      { face: 'dylan', to: '@wolf', over: 0.2 },
      { grip: 'dylan', R: 'revolver' },
      { anim: 'dylan', clip: 'Aim_Pistol' },
      { cam: { from: { at: '$fall', dx: 2.0, dz: 0.2, dy: 0.17 }, look: { at: '$fall', dx: 0.5, dz: 0.0, dy: 0.1 } }, over: 0.8 },
    ] },
    { say: 'rescue.2', who: 'Dylan' },
    { anim: 'dylan', clip: 'Shoot_Pistol', wait: false },
    { wait: 0.3 },
    { flash: '#fff6dc', over: 0.2 },
    { sfx: 'shot' },
    { anim: 'wolf', clip: 'Hit', wait: false },
    { anim: 'dylan', clip: 'Aim_Pistol' },               // back on aim as it runs
    { wait: 0.4 },
    { move: 'wolf', path: [{ at: '@wolf', dx: -0.15, dz: 0.45 }, { at: '@wolf', dx: -0.35, dz: 1.2 }], run: true, speed: 9, wait: false },
    { wait: 1.0 },
    { hide: 'wolf' },
    // Monica and Susan out of the van and to Mikey, Monica's light on him.
    { place: 'monica', at: { at: '@van', dz: -0.2 } },
    { place: 'susan', at: { at: '@van', dx: 0.1, dz: -0.25 } },
    { together: [
      { show: 'monica' },
      { show: 'susan' },
      { move: 'monica', path: [{ at: '@van', dx: -0.55, dz: -0.24 }, { at: '@mikey', dx: 0.05, dz: -0.2 }], run: true },
      { move: 'susan', path: [{ at: '@van', dx: -0.55, dz: -0.3 }, { at: '@mikey', dx: -0.1, dz: 0.17 }], run: true, delay: 0.3 },
      { light: 'torch', at: { at: '@mikey', dx: 0.5 }, colour: '#ffe7b0', power: 1.5, reach: 3, over: 2.5, delay: 1.5 },
      { cam: { look: '@mikey', yaw: 265, pitch: 26, dist: 1.4 }, over: 2.5 },
      { grip: 'dylan', R: null, delay: 1.5 },
    ] },
    // Monica's light comes up over him; Susan kneels at his side.
    { together: [
      { face: 'susan', to: '@mikey' },
      { face: 'monica', to: '@mikey' },
      { anim: 'monica', clip: 'Flashlight_Raise', wait: false, delay: 0.2 },
      { light: 'beam:monica', power: 5, over: 0.4, delay: 0.3 },
      { anim: 'susan', clip: 'Kneel_Check', delay: 0.3 },
    ] },
    // Each line on its speaker: from the street's other side, high enough to keep Mikey in the frame.
    { cam: { from: { at: '@mikey', dx: -0.3, dz: -0.42, dy: 0.34 }, look: { at: '@mikey', dx: -0.08, dz: 0.1 } }, over: 1 },
    { say: 'rescue.3', who: 'Susan' },
    { cam: { from: { at: '@mikey', dx: -0.3, dz: 0.42, dy: 0.34 }, look: { at: '@mikey', dx: -0.02, dz: -0.1 } }, over: 1 },
    { say: 'rescue.4', who: 'Monica' },
    // Susan gets up, takes him under the arms and starts dragging him toward the van; the night goes black on the way.
    { anim: 'susan', clip: 'Kneel_Rise' },
    { move: 'susan', path: [{ at: '@mikey', dx: 0.17 }], speed: 1.0 },
    { face: 'susan', to: '@mikey', over: 0.3 },
    { together: [
      { drag: 'mikey', by: ['susan'], path: [{ at: '@mikey', dx: 0.6 }], speed: 1.1, wait: false },
      { move: 'monica', path: [{ at: '@mikey', dx: 0.9, dz: -0.15 }], speed: 1.1, delay: 0.6, wait: false },
      { cam: { look: '@mikey', yaw: 95, pitch: 30, dist: 1.6 }, over: 3, wait: false },
      { fade: 'out', over: 1.6, delay: 1.4 },
    ] },
  ],
};

// Where the rescue happens: Mikey's cell when he fell on the street between the fight spot and the van's stop
// (D14 to I14), else the fight spot; for the ambush E14 at the nearest, so the camera has street in front of him. (Earlier falls, elsewhere, are staged at the fight spot: the scene opens on a
// fade, after the board has shown where he fell.)
export function rescueVars(state, grid) {
  const ambush = state?.tutorial?.end?.reason === 'ambush';
  const pos = state?.players?.[0]?.pos ?? -1;
  if (pos >= 0 && grid) {
    const { x, y } = grid.coords(pos);
    const c = grid.cells[pos];
    if (y === 13 && x >= 3 && x <= 8 && c?.area === 'outdoor' && c?.walkable) return { fall: cellLabel(ambush ? Math.max(x, 4) : x, y), ambush };
  }
  return { fall: ambush ? 'E14' : FIGHT_SPOT, ambush };
}

// Home again (designer, 2026-12-19), on Home Base's factory board (play/homeBoard.js stage: people 1.7x), straight
// after the rescue's fade to black. The van pulls up at the south gate (H21) as it does after every hunt; Monica hits
// the gate's button and the roller shutter goes up; Dylan and Susan drag Mikey in through the yard and the
// Dormitory's south door (between F17 and F18). Cut: Mikey laid up on a cot in the Dormitory, the time lapse: the
// others go about their days round him (the home's own life, sped up), the light rising to day and falling to night
// three times. Cut: Mikey stumbles out of the Dormitory's door, and on to the ??? room (the Altar), where he stops in
// front of the altar; then Home Base is the players' again.
// The gate (factory.js): the south wall between H18 (in) and H19 (out). The cot: a clear spot on the Dormitory's pad
// ('#cot', render/factoryProps.js B.hbDorm). No lines yet (the designer writes them).
// Indoors (designer, 2026-12-20): under the factory's high roof (a set piece: render/heroProps.js factoryShell), the
// sky's light turned down and the home's own lamps off. At the gate only the van's headlights (in through the open
// shutter) and Monica's flashlight light the way; in the Dormitory, a single lantern by the cot. The time lapse is
// twice as fast as it was (9 s for three days), Mikey's Lie_Rest played once through it (36 s at 4x: three rests).
export const HOMECOMING = {
  id: 'homecoming',
  indoor: 0.3,
  cast: {
    roof: { prop: 'factoryShell', at: 'H10', level: 0 },
    lantern: { prop: 'lantern', at: { at: '#cot', dx: 0.05, dz: 0.24 }, hidden: true },
    van: { prop: 'van', at: 'H21', face: 'H19', shadows: true },
    shutter: { prop: 'shutter', at: { at: 'H18', dz: 0.5 }, face: 'H19' },
    cot: { prop: 'cot', at: '#cot', face: { at: '#cot', dx: 1 }, hidden: true },
    // (Facing south: lying down, his head is to the north, toward the gate he's dragged in at.)
    mikey: { investigator: 'mikey', at: { at: 'H20', dx: 0.05, dz: 0.12 }, face: 'H21' },
    // The ??? room's altar, close up (props/altar-hero.glb), in place of the board's for the whole scene.
    altar: { model: 'altar-hero', at: '#altar', face: '#altarFront', replaces: 'altar' },
    dylan: { investigator: 'dylan', at: { at: 'H20', dx: -0.3 } },
    susan: { investigator: 'susan', at: { at: 'H20', dx: 0.3 } },
    monica: { investigator: 'monica', at: { at: 'H20', dx: 0.35, dz: -0.3 }, holds: { L: 'flashlight' }, beam: 'ahead' },
  },
  steps: [
    // --- The gate -----------------------------------------------------------------------------------------------------
    { die: 'mikey', instant: true },
    // Where the drag will take them: their hands at his armpits (1.21 m x 1.7 from his hips, a shoulder each).
    { place: 'dylan', at: { at: 'H20', dx: -0.013, dz: -0.174 }, face: '@mikey' },
    { place: 'susan', at: { at: 'H20', dx: 0.113, dz: -0.174 }, face: '@mikey' },
    { cam: { from: { at: 'J21', dz: 0.3, dy: 0.6 }, look: { at: 'H19', dz: 0.45, dy: 0.12 } } },
    { light: 'beam:monica', power: 9, over: 0 },
    { fade: 'in', over: 1.2 },
    { move: 'monica', path: [{ at: 'H19', dx: 0.42, dz: 0.28 }], speed: 2.2 },
    { face: 'monica', to: { at: 'H19', dx: 0.6, dz: -0.2 } },
    { together: [
      { anim: 'monica', clip: 'Press_Button' },
      { sfx: 'use', delay: 0.3 },
      { act: 'shutter', do: 'door', from: 0, to: 1, over: 3.2, delay: 0.5 },
      { sfx: 'reload', delay: 0.6 },
      { cam: { from: { at: 'H21', dx: 0.7, dz: -0.05, dy: 0.35 }, look: { at: 'H18', dy: 0.3 } }, over: 3.6, ease: 'inOut' },
    ] },
    // --- In through the yard to the Dormitory (Monica leads; Dylan and Susan drag him) ---------------------------------
    // Monica leads; they drag him in through the gate, along the corridor and in at the Dormitory's door.
    { cam: { from: { at: 'D18', dz: 0.15, dy: 0.32 }, look: { at: 'H18', dz: 0.2, dy: 0.12 } } },
    { together: [
      { move: 'monica', path: [{ at: 'H18', dx: 0.2 }, { at: 'G18', dz: -0.2 }, { at: 'E18', dx: 0.35, dz: -0.2 }], speed: 2.0 },
      { drag: 'mikey', by: ['dylan', 'susan'], path: [{ at: 'H19', dz: 0.1 }, { at: 'H18', dz: 0.1 }, { at: 'G18', dz: 0.05 }, { at: 'F18', dz: 0.1 }, { at: 'F17', dz: 0.2 }], speed: 1.4, delay: 0.4 },
      { cam: { from: { at: 'D18', dz: 0.15, dy: 0.32 }, look: { at: 'G18', dz: 0.1, dy: 0.1 } }, over: 7.5, delay: 2 },
      { cam: { from: { at: 'G18', dx: 0.35, dz: 0.35, dy: 0.3 }, look: { at: 'F17', dz: 0.3, dy: 0.1 } }, over: 0, delay: 10.5 },
    ] },
    { fade: 'out', over: 1.0 },
    // --- Laid up: the time lapse ---------------------------------------------------------------------------------------
    { hide: 'dylan' },
    { hide: 'susan' },
    { hide: 'monica' },
    { show: 'cot' },
    { show: 'lantern' },
    { rise: 'mikey' },
    { place: 'mikey', at: { at: '#cot', dx: 0.19, dy: 0.15 }, face: { at: '#cot', dx: 1 } },
    { die: 'mikey', instant: true },
    { anim: 'mikey', clip: 'Lie_Rest', speed: 4 },
    { live: true, speed: 28, without: ['mikey'] },
    { cam: { from: { at: '#cot', dx: 3.4, dz: 2.7, dy: 1.2 }, look: { at: '#cot', dx: 0.6, dz: 0.3 } } },
    { fade: 'in', over: 1.0 },
    { days: 3, over: 9 },
    { live: false },
    { fade: 'out', over: 0.8 },
    // --- On his feet: out of the Dormitory's door ----------------------------------------------------------------------
    { hide: 'cot' },
    { rise: 'mikey' },
    { place: 'mikey', at: { at: 'F17', dz: -0.05 }, face: 'F18' },
    { cam: { from: { at: 'G18', dx: 0.45, dz: 0.4, dy: 0.4 }, look: { at: 'F17', dz: 0.55, dy: 0.1 } } },
    { fade: 'in', over: 0.8 },
    { move: 'mikey', path: [{ at: 'F18', dz: -0.1 }, { at: 'F18', dx: 0.1, dz: 0.3 }], speed: 1.0, stagger: true, gait: 'Stumble_Walk' },
    { face: 'mikey', to: 'J18', over: 0.6 },
    { wait: 0.5 },
    // --- Drawn to the ??? room (designer, 2026-12-19): in at its east door (I14/J14), up to the altar; he stops. ------
    { fade: 'out', over: 0.6 },
    { hide: 'mikey' },
    { place: 'mikey', at: { at: 'J14', dx: 0.25 }, face: 'I14' },
    { light: 'altar', at: { at: '#altar', dz: 0.15 }, colour: '#9a60ff', power: 0, reach: 3 },
    { light: 'altar', power: 2.5, over: 0 },
    { cam: { from: { at: 'G13', dx: 0.1, dz: 0.3, dy: 0.42 }, look: { at: 'I14', dy: 0.12 } } },
    { show: 'mikey' },
    { fade: 'in', over: 0.6 },
    { together: [
      { move: 'mikey', path: [{ at: 'I14' }, { at: 'H14', dx: 0.1, dz: -0.1 }, { at: '#altar', dz: 0.42 }], speed: 1.4, stagger: true, gait: 'Stumble_Walk' },
      { cam: { from: { at: 'G13', dx: 0.1, dz: 0.3, dy: 0.42 }, look: { at: 'H14', dy: 0.12 } }, over: 5 },
      { cam: { from: { at: '#altar', dx: 0.35, dz: 0.95, dy: 0.42 }, look: { at: '#altar', dy: 0.12 } }, over: 0, delay: 8.5 },
    ] },
    { face: 'mikey', to: '#altar', over: 0.8 },
    { wait: 2.5 },
  ],
};

export const CUTSCENES = { rescue: RESCUE, homecoming: HOMECOMING };

// Every cutscene in the game, in story order, for Extras → Cutscenes (dev edition): its title, where it happens, and
// the board it plays on (`stage`: how the shell sets that board up for a review; 'tutorial-end' is the tutorial map
// with the night played through by the coach to its end).
export const CUTSCENE_LIST = [
  { id: 'rescue', title: 'The ambush and the rescue', where: 'Tutorial · the night ends on the second wolf', stage: 'tutorial-end' },
  { id: 'rescue', title: 'The rescue, after an early fall', where: 'Tutorial · Mikey reaches Death\'s Door first', stage: 'tutorial-end', vars: { ambush: false } },
  { id: 'homecoming', title: 'Home again', where: 'Tutorial · after the rescue, at Home Base', stage: 'home' },
];
