// Alchemy recipes (docs/ALCHEMY.md): the cards, and which of them a character knows. Pure data, no rules: the crafting is
// in obolcraft.js, the brews' effects in brews.js.
import { GRADES } from './characters.js';

export const ANY = 'any';
// Costs (designer, 2026-12-05): high baselines, which the TOC's Alchemy grade discounts (docs/TOC.md; `tocCost`).
// The Resonant die recipe is gone (rules.js still returns a die a save had made resonant); a new yellow recipe will
// replace it.
const R = 'attack', BL = 'event', G = 'equipment', Y = 'evidence';
export const RECIPES = [
  { id: 'heal-P', cost: [R, R, R, ANY], text: 'Reduce Physical injury tier by 1', heal: 'P' },
  { id: 'heal-M', cost: [BL, BL, BL, ANY], text: 'Reduce Mental injury tier by 1', heal: 'M' },
  { id: 'heal-S', cost: [G, G, G, ANY], text: 'Reduce Spiritual injury tier by 1', heal: 'S' },
  { id: 'equipment', cost: [ANY, ANY, ANY, ANY], text: 'Draw an Equipment card', draw: true },
  { id: 'resurrect', cost: [Y, R, BL, G, Y, ANY], text: 'Resurrect a player at your location', resurrect: true },
  // The brews (designer, 2026-12-26; docs/ALCHEMY.md; what they do: brews.js). `grade`: the Alchemy the investigator
  // needs themselves, to learn it or to borrow it from the Apothecary's staff. `nightly`: once a night for the whole team.
  // `heals`: Numb pays one Obol more.
  { id: 'smelling-salts', brew: true, kind: 'support', name: 'Smelling Salts', grade: 'D', cost: [BL, ANY], text: 'You or a teammate beside you: +3 Defense against the next Mental hit' },
  { id: 'quickstep', brew: true, kind: 'support', name: 'Quickstep Tonic', grade: 'D', cost: [G, ANY], text: 'You or a teammate beside you: +3 steps on the next move' },
  { id: 'acid-flask', brew: true, kind: 'combat', name: 'Acid Flask', grade: 'D', cost: [R, R], text: '2 damage to a monster within 3 spaces, through its toughness' },
  { id: 'barkskin', brew: true, kind: 'support', name: 'Barkskin Draught', grade: 'D', cost: [G, G], text: 'You or a teammate beside you: +4 Defense until their next turn' },
  { id: 'lamp-oil', brew: true, kind: 'support', name: 'Lamp Oil', grade: 'D', cost: [Y, ANY], text: 'Your space and those beside it are lit for 2 rounds' },
  { id: 'weapon-oil', brew: true, kind: 'combat', name: 'Weapon Oil', grade: 'C', cost: [R, ANY, ANY], text: 'You or a teammate beside you: the next attack counts as Fire, Holy, Iron or Salt too' },
  { id: 'second-wind', brew: true, kind: 'support', name: 'Second Wind', grade: 'C', cost: [BL, G, ANY], text: 'Roll any of your unspent dice again, or give yourself or a teammate beside you a white die' },
  { id: 'corrosive-vial', brew: true, kind: 'combat', name: 'Corrosive Vial', grade: 'B', cost: [R, R, ANY], text: 'A monster within 3 spaces: toughness −2 this round' },
  { id: 'field-surgery', brew: true, kind: 'recovery', name: 'Field Surgery', grade: 'B', heals: true, cost: [R, BL, G, ANY], text: 'You or a teammate beside you: 1 tier healed on each of two injured tracks' },
  { id: 'clairvoyance', brew: true, kind: 'support', name: 'Draught of Clairvoyance', grade: 'A', nightly: true, cost: [Y, Y, ANY], text: 'Before midnight, once a night: turn over a piece of Evidence' },
  { id: 'quicksilver-snare', brew: true, kind: 'combat', name: 'Quicksilver Snare', grade: 'A', nightly: true, cost: [R, G, Y, ANY], text: 'Once a night: a monster within 3 spaces can’t move on its next turn' },
  { id: 'panacea', brew: true, kind: 'recovery', name: 'Panacea', grade: 'S', nightly: true, heals: true, cost: [R, BL, G, Y, ANY], text: 'Once a night: everyone within a space heals 1 tier on every track' },
];
export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

// --- who knows what (designer, 2026-12-26) ---------------------------------------------------------------------------
// Every character rolls once, when they join the roster, how many brews they know, by their Alchemy; which ones is chance,
// among those their grade is up to. Kept for good on the character: `recipes: [ids]`. A grade gained in training: one
// more (home/base.js). The starters always know how to make an Equipment card too.
// KNOWN_ODDS[grade][n]: the chance (%) of knowing exactly n.
export const KNOWN_ODDS = {
  E: [100],
  D: [25, 50, 25],
  C: [10, 40, 35, 15],
  B: [0, 25, 40, 25, 10],
  A: [0, 0, 0, 50, 35, 15],
  S: [0, 0, 0, 0, 0, 0, 40, 35, 25],
  SS: [0, 0, 0, 0, 0, 0, 0, 0, 0, 40, 30, 20, 10],
};
export const STARTER_RECIPES = ['equipment'];
export const RECIPE_SALT = 0x3c6ef372;   // (a survivor's own generator: the rest of them is dealt as before)
const alchemyOf = (c) => GRADES.indexOf(c?.stats?.alchemy ?? 'E');
// The brews a character could know at their Alchemy.
export const brewsFor = (c) => RECIPES.filter((r) => r.brew && alchemyOf(c) >= GRADES.indexOf(r.grade)).map((r) => r.id);

// Deal a character their recipes (mutates c). `r`: the random source.
export function rollRecipes(c, r) {
  const pool = brewsFor(c), got = [];
  let x = r() * 100, n = 0;
  const odds = KNOWN_ODDS[GRADES[Math.max(0, alchemyOf(c))]];
  while (n < odds.length - 1 && x >= odds[n]) x -= odds[n++];
  while (got.length < n && pool.length) got.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  c.recipes = [...(c.starter ? STARTER_RECIPES : []), ...sorted(got)];
  return c.recipes;
}
// One more they don't know yet, at the Alchemy they have now. Returns its id, or null (they know them all).
export function learnRecipe(c, r) {
  const pool = brewsFor(c).filter((id) => !(c.recipes ?? []).includes(id));
  if (!pool.length) return null;
  const id = pool[Math.floor(r() * pool.length)];
  c.recipes = sorted([...(c.recipes ?? []), id]);
  return id;
}
const sorted = (ids) => RECIPES.map((x) => x.id).filter((id) => ids.includes(id));
export const recipeName = (id) => RECIPE_BY_ID[id]?.name ?? RECIPE_BY_ID[id]?.text ?? id;
