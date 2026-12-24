// The Hazards (docs/EVENT_SCENES.md): what each does to whoever finds it, by place, and what it leaves on the board. Pure.
// The town falling apart, never a creature's doing: each has a plain cause to be seen (designer, 2026-12-24).
export const HAZARD_PROPS = 'hazard-props';
export const HAZARD_PARTS = new Set(['rimroad', 'rimground', 'rimboards', 'cone', 'plank', 'pipe', 'basin', 'drain', 'bulb', 'worklight', 'neon',
  'thicket', 'window', 'fence', 'urn', 'bonfire', 'bowl']);

const both = (n) => ({ full: `React_${n}`, short: `React_${n}_Short` });
// `says`: the line under the scene. `rule`: on the label. `reach`: metres from its middle that count as on it.
// `near`: metres from the finder's feet to its middle; `room`: how far round it wants clear. `enter`: walking into it later.
export const HAZARDS = {
  sinkhole: {
    clips: both('Sinkhole'), enter: 'Enter_Sinkhole', reach: 1.35, near: 1.65, room: 0.8,
    says: 'The ground is gone. Slow going here',
    rule: '5 movement to enter this space',
  },
  'flooded-out': {
    clips: both('Flood'), enter: 'Enter_Flood', reach: 0.8, near: 1.4, room: 0.55,
    says: 'Flooded. Every step takes two',
    rule: 'Movement costs double within 1 space',
  },
  'flickering-lights': {
    clips: both('Lights'), reach: 0.9, near: 0.68, room: 0.35,
    says: "The light won't hold. Harder to guard",
    rule: 'Physical attacks within 4 ignore your lowest defense die',
  },
  'overgrown-brambles': {
    clips: both('Brambles'), enter: 'Enter_Brambles', reach: 1.3, near: 1.5, room: 0.8,
    says: 'Thorns. They stop whoever walks in',
    rule: 'Entering ends your movement. Fire or blades cut them down',
  },
  'consecrated-ash': {
    clips: both('Ash'), reach: 1, near: 0.85, room: 0.6,
    says: 'Blessed ash. No ghost crosses it easily',
    rule: 'Eases a Spiritual injury. Stuns a ghostly monster once',
  },
};
// `made`: which of its kinds is left on the board; `stand`: what goes in with it (the sinkhole's); `wall`: it belongs against one.
const sight = (id, at, made, what, more = {}) => ({ id, at, made, what, words: {}, ...more });
export const HAZARD_SIGHTS = {
  sinkhole: [
    sight('road', ['street'], 'road', 'The road drops, and a cone slides in', { stand: 'cone' }),
    sight('ground', ['outdoor'], 'ground', 'The ground drops, and a cone slides in', { stand: 'cone' }),
    sight('boards', ['indoor'], 'boards', 'Rotten floorboards give way', { stand: 'plank' }),
  ],
  'flooded-out': [
    sight('pipe', ['indoor'], 'pipe', 'A burst pipe', { wall: 0.3 }),
    sight('drain', ['outdoor'], 'drain', 'A storm drain, blocked and welling up'),
    sight('basin', ['hotel', 'hospital'], 'basin', 'A sink left running', { wall: 0.3 }),
  ],
  'flickering-lights': [
    sight('bulb', ['indoor'], 'bulb', 'A bare bulb on its cord'),
    sight('worklight', ['outdoor'], 'worklight', 'A work light, sunk to one side'),
    sight('neon', ['bar', 'cafe'], 'neon', 'A buzzing neon sign'),
  ],
  'overgrown-brambles': [
    sight('window', ['indoor'], 'window', 'Dead blackberry, in through a broken window', { wall: 1.65 }),
    sight('fence', ['outdoor'], 'fence', 'Dead blackberry, over a fence'),
  ],
  'consecrated-ash': [
    sight('urn', ['indoor'], 'urn', 'A spilled urn'),
    sight('bonfire', ['outdoor'], 'bonfire', 'A cold bonfire: BLESSED BY FR. DOYLE'),
    sight('bowl', ['church'], 'bowl', 'The Ash Wednesday bowl'),
  ],
};
// The spaces one covers: its own, or (a flood) every one it slows. `range(a, b)`: cells apart, as the rules count.
export const hazardCells = (h, count, range, walkable) => (h.id !== 'flooded-out' ? [h.cell]
  : Array.from({ length: count }, (_, i) => i).filter((i) => i === h.cell || (walkable(i) && range(h.cell, i) <= (h.r ?? 1))));
// How a bad lamp burns at `t` seconds (0-1): on for a while, then stuttering, then nearly out.
const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export function flicker(t) {
  const mood = Math.sin(t * 0.9) + Math.sin(t * 0.37 + 1);
  if (mood > 0.5) return hash(Math.floor(t * 11)) > 0.93 ? 0.4 : 1;
  if (mood > -0.9) return hash(Math.floor(t * 13)) > 0.45 ? 0.85 : 0.12;
  return hash(Math.floor(t * 9)) > 0.86 ? 0.55 : 0.05;
}
