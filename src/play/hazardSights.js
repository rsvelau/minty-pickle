// The Hazards (docs/EVENT_SCENES.md): what each does to whoever finds it, by place, and what it leaves on the board. Pure.
// The town falling apart, never a creature's doing: each has a plain cause to be seen (designer, 2026-12-24).
export const HAZARD_PROPS = 'hazard-props';
export const HAZARD_PARTS = new Set(['rimroad', 'rimground', 'rimboards', 'cone', 'plank']);

const both = (n) => ({ full: `React_${n}`, short: `React_${n}_Short` });
// `says`: the line under the scene. `rule`: on the label, when it's tapped. `reach`: metres from its middle a tap counts.
export const HAZARDS = {
  sinkhole: {
    clips: both('Sinkhole'), reach: 1.35,
    says: 'The ground is gone. Slow going here',
    rule: '5 movement to enter this space',
  },
};
// `made`: which of its kinds is left on the board; `stand`: what goes in with it.
export const HAZARD_SIGHTS = {
  sinkhole: [
    { id: 'road', at: ['street'], made: 'road', stand: 'cone', words: {}, what: 'The road drops, and a cone slides in' },
    { id: 'ground', at: ['outdoor'], made: 'ground', stand: 'cone', words: {}, what: 'The ground drops, and a cone slides in' },
    { id: 'boards', at: ['indoor'], made: 'boards', stand: 'plank', words: {}, what: 'Rotten floorboards give way' },
  ],
};
