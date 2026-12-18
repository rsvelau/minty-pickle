// The cutscenes, as data (the format: app/cutsceneSteps.js; the player: app/cutscene.js).
// Lines are keys into play/cutsceneText.js.

// The tutorial's rescue: a first blocking for the designer to look over, on the tutorial map (Hawthorn Bend
// with the roads closed). Not wired to the tutorial's end yet; play it from the dev console with
// __cutscene('rescue'). The second wolf has just floored Mikey at the fight spot (D14).
export const RESCUE = {
  id: 'rescue',
  cast: {
    mikey: { investigator: 'mikey', at: 'D14', face: 'E14', down: true },
    wolf: { monster: 'malformed-werewolf', at: { at: 'E14', dx: -0.3 }, face: 'D14' },
    dylan: { investigator: 'dylan', at: 'L14', face: 'K14', hidden: true },
    monica: { investigator: 'monica', at: 'L14', face: 'K14', hidden: true },
    susan: { investigator: 'susan', at: 'L14', face: 'K14', hidden: true },
  },
  steps: [
    { cam: { look: '@mikey', yaw: 200, pitch: 22, dist: 0.9 } },
    { fade: 'in', over: 1.2 },
    { cam: { look: '@mikey', yaw: 160, pitch: 34, dist: 1.4 }, over: 3, wait: false },
    { say: 'rescue.1' },
    // Headlights round the barricade.
    { light: 'van', at: { at: 'L14', dy: 0.1 }, colour: '#fff2c8', power: 0, reach: 5, over: 0 },
    { together: [
      { light: 'van', at: { at: 'I14' }, power: 6, over: 1.4 },
      { face: 'wolf', to: 'I14', over: 0.5 },
      { cam: { look: 'G14', yaw: 270, pitch: 28, dist: 4 }, over: 1.4 },
    ] },
    { show: 'dylan' },
    { move: 'dylan', path: ['H14'], run: true },
    { face: 'dylan', to: '@wolf', over: 0.2 },
    { say: 'rescue.2', who: 'Dylan' },
    { anim: 'dylan', clip: 'Shoot_Pistol', wait: false },
    { wait: 0.3 },
    { flash: '#fff6dc', over: 0.2 },
    { sfx: 'shot' },
    { anim: 'wolf', clip: 'Hit' },
    // It runs (designer: the second wolf runs, a hook for later).
    { together: [
      { move: 'wolf', path: ['D13', 'D11', 'D8'], run: true, speed: 7 },
      { cam: { look: '@wolf', yaw: 150, pitch: 18, dist: 1.6 }, over: 0.8 },
    ] },
    { hide: 'wolf' },
    { together: [
      { show: 'monica' },
      { show: 'susan' },
      { move: 'monica', path: ['G14', 'E14'], run: true },
      { move: 'susan', path: ['E14', { at: 'D14', dx: 0.3, dz: 0.2 }], run: true },
      { light: 'torch', at: 'E14', colour: '#ffe7b0', power: 4, reach: 3, over: 2.5 },
      { cam: { look: '@mikey', yaw: 250, pitch: 26, dist: 1.4 }, over: 2.5 },
    ] },
    { face: 'susan', to: '@mikey' },
    { say: 'rescue.3', who: 'Susan' },
    { say: 'rescue.4', who: 'Monica' },
    { fade: 'out', over: 1.5 },
  ],
};

export const CUTSCENES = { rescue: RESCUE };
