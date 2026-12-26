// Alchemy: trade Obols for effects (recipes from the Player Mat).
//
// Obol colours share the damage-type theme: Attack = red (Physical), Event =
// blue (Mental), Equipment = green (Spiritual), plus yellow Evidence. A black
// slot in a recipe takes an Obol of any colour.
//
// Crafting is an action on your own turn (before or after rolling):
//   { type: 'craft', recipe, pay: [indices into your Alchemy], target? }
// (the brews' other choices: brews.js)
// `pay` must fill the recipe exactly; autoPay() suggests a payment that keeps
// your rarer colours.
import { INJURY_TRACKS } from './cards/injuries.js';
import { drawEquipment, renoteFound } from './decks.js';
import { gainQuirk, playerHas } from './cards/quirks.js';
import { hoarderAllows } from './quirkRules.js';
import { tocGrade } from './toc.js';
import { stackCraft } from './tutorialNight.js';
import { brewed, transmuted } from './synergies.js';
import { brew, brewBlocked } from './brews.js';
import { gradeIn, characterData } from './stats.js';
import { ANY, RECIPES, RECIPE_BY_ID } from './cards/recipes.js';
import { GRADES } from './cards/characters.js';

export { ANY, RECIPES, RECIPE_BY_ID };
const R = 'attack', BL = 'event', G = 'equipment', Y = 'evidence';
// The TOC's Alchemy grade, B and up (designer, 2026-12-05). Coloured recipes step down a grade at a time: the last
// Obol, if coloured, becomes a black (any colour); if black, it goes. Never below 1 Obol. The Equipment recipe has
// its own ladder, with Engineering-style quality (+1 / +2) on the card drawn at A and up.
const heal = (c) => ({ B: [c, c, ANY], A: [c, c], S: [c, ANY], SS: [c] });
export const TOC_COSTS = {
  'heal-P': heal(R), 'heal-M': heal(BL), 'heal-S': heal(G),
  resurrect: { B: [Y, R, BL, G, Y], A: [Y, R, BL, G, ANY], S: [Y, R, BL, G], SS: [Y, R, BL, ANY] },
  equipment: { B: [ANY, ANY, ANY], A: [ANY, ANY, ANY], S: [ANY, ANY], SS: [ANY, ANY] },
};
export const TOC_QUALITY = { equipment: { A: 1, S: 1, SS: 2 } };
// A recipe at the TOC's Alchemy grade (no TOC, or below B: the baseline): { cost, quality }.
// The brews step down a grade at a time by the rule above.
const STEPS = { B: 1, A: 2, S: 3, SS: 4 };
function stepDown(cost, n) {
  const out = [...cost];
  for (; n > 0; n--) { if (out.at(-1) !== ANY) out[out.length - 1] = ANY; else if (out.length > 1) out.pop(); }
  return out;
}
export function tocCost(recipe, grade) {
  if (recipe.brew) return { cost: stepDown(recipe.cost, STEPS[grade] ?? 0), quality: 0 };
  return { cost: TOC_COSTS[recipe.id]?.[grade] ?? recipe.cost, quality: TOC_QUALITY[recipe.id]?.[grade] ?? 0 };
}

// Does `pay` (Obol indices) fill the recipe's cost exactly?
export function payFits(recipe, obols, pay) {
  if (new Set(pay).size !== pay.length || pay.length !== recipe.cost.length) return false;
  const types = pay.map((i) => obols[i]?.type);
  if (types.some((t) => !t)) return false;
  const need = recipe.cost.filter((c) => c !== ANY);
  const left = [...types];
  for (const t of need) {
    const k = left.indexOf(t);
    if (k < 0) return false;
    left.splice(k, 1);
  }
  return true; // the rest fill the black (any-colour) slots
}

// A suggested payment: the named colours first, then the black slots from
// whatever you have most of. Returns indices, or null if you can't afford it.
export function autoPay(recipe, obols) {
  const free = obols.map((o, i) => ({ type: o.type, i }));
  const pay = [];
  for (const c of recipe.cost.filter((x) => x !== ANY)) {
    const k = free.findIndex((o) => o.type === c);
    if (k < 0) return null;
    pay.push(free.splice(k, 1)[0].i);
  }
  for (let n = recipe.cost.filter((x) => x === ANY).length; n > 0; n--) {
    if (!free.length) return null;
    const counts = {};
    for (const o of free) counts[o.type] = (counts[o.type] ?? 0) + 1;
    const most = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
    const k = free.findIndex((o) => o.type === most);
    pay.push(free.splice(k, 1)[0].i);
  }
  return pay;
}

// The recipe as this player pays it: at the TOC's Alchemy (toc.js; `quality`: the Equipment recipe's card), then
// quirks: Numb pays one Obol more (any colour) for a heal, after the discount.
export function recipeFor(pl, recipe, state = null) {
  if (!recipe) return recipe;
  const g = state ? tocGrade(state, 'alchemy') : null;
  const r = g ? { ...recipe, ...tocCost(recipe, g) } : recipe;
  const t = transmuted(state, pl, r);   // Transmuter (synergies.js): coloured slots paid with any colour
  if ((t.heal || t.heals) && playerHas(pl, 'numb')) return { ...t, cost: [...t.cost, ANY] };
  return t;
}
// A payment this player may make (autoPay, then, for a Hoarder, one that keeps a coin of every colour they hold),
// or null.
export function payFor(pl, recipe, state = null) {
  const r = recipeFor(pl, recipe, state);
  const obols = pl.inventory.obolcraft;
  const first = autoPay(r, obols);
  if (!first || hoarderAllows(pl, first)) return first;
  const n = r.cost.length;
  const pick = (from, chosen) => {
    if (chosen.length === n) return payFits(r, obols, chosen) && hoarderAllows(pl, chosen) ? chosen : null;
    for (let i = from; i <= obols.length - (n - chosen.length); i++) { const got = pick(i + 1, [...chosen, i]); if (got) return got; }
    return null;
  };
  return pick(0, []);
}

// Can this investigator (`pl`) use the recipe in this hunt? The Alchemy tab lists only those (designer, 2026-12-26).
//   A brew: they know it (their character's `recipes`: cards/recipes.js), or the Apothecary's staff teach it
//   (config.recipes: home/base.js unlockedRecipes), and their own Alchemy is up to it. None in the tutorial.
//   Equipment, Resurrect: the Apothecary's level, or they know it (the starters: Equipment). The heals: everyone.
// (A game or character from before recipes were dealt: everything their Alchemy is up to.)
export const ownRecipes = (state, pl) => (state?.tutorial ? [] : characterData(state, pl?.character)?.recipes);
export function recipeKnown(state, recipe, pl = null) {
  const list = state?.config?.recipes, own = ownRecipes(state, pl);
  const taught = Array.isArray(list) && list.includes(recipe.id);
  if (!recipe.brew) return !Array.isArray(list) || taught || !!own?.includes(recipe.id);
  return !state?.tutorial && atGrade(state, recipe, pl) && (!own || own.includes(recipe.id) || taught);
}
const atGrade = (state, recipe, pl) => GRADES.indexOf(gradeIn(state, pl, 'alchemy')) >= GRADES.indexOf(recipe.grade);

// Why the recipe can't be used right now (null if it can).
export function blocked(state, pl, recipe, board = null) {
  if (recipe.brew) {
    if (!recipeKnown(state, recipe, pl)) return state?.tutorial ? 'Not in the tutorial' : atGrade(state, recipe, pl) ? 'They don’t know this recipe' : `Needs Alchemy ${recipe.grade}`;
    const no = brewBlocked(state, board, pl, recipe);
    if (no) return no;
  }
  if (recipe.heal === 'S' && playerHas(pl, 'grave-chill')) return 'Grave Chill: Spiritual injuries can’t be healed';
  if (recipe.heal && !(pl.injuries?.[recipe.heal] > 0)) return `No ${INJURY_TRACKS[recipe.heal].label} injury to heal`;
  if (recipe.resurrect && !state.players.some((p) => p.dead)) return 'No one has died';
  if (recipe.draw && !state.decks?.equipment?.length) return 'The Equipment deck is empty';
  // Home Base: the Apothecary decides which recipes exist in this hunt (config.recipes; absent: all of them).
  if (!recipe.brew && !recipeKnown(state, recipe, pl)) return 'Not unlocked at the Apothecary';
  if (!payFor(pl, recipe, state)) return playerHas(pl, 'hoarder') && autoPay(recipeFor(pl, recipe, state), pl.inventory.obolcraft) ? 'Hoarder: it would spend the last of a colour' : 'Not enough Obols';
  return null;
}

// Apply a craft. Returns an error string, or null on success.
export function craft(state, pl, action, ctx, events) {
  const printed = RECIPE_BY_ID[action.recipe];
  if (!printed) return 'no such recipe';
  const why = blocked(state, pl, printed, ctx.board);
  if (why) return why.toLowerCase();
  const recipe = recipeFor(pl, printed, state);   // (the TOC's Alchemy; Numb: a heal costs one more)
  const obols = pl.inventory.obolcraft;
  const pay = action.pay ?? payFor(pl, printed, state);
  if (!payFits(recipe, obols, pay)) return "those Obols don't fit the recipe";
  if (!hoarderAllows(pl, pay)) return 'hoarder: you can’t spend the last Obol of a colour';
  let target = null;
  if (recipe.resurrect) {
    target = state.players.find((p) => p.dead && (action.target === undefined || p.seat === action.target));
    if (!target) return 'choose who to bring back';
  }
  const plan = recipe.brew ? brew(state, ctx.board, pl, recipe, action, ctx, events) : null;
  if (plan?.error) return plan.error;
  const spent = pay.map((i) => obols[i].type);
  pl.inventory.obolcraft = obols.filter((_, i) => !pay.includes(i));
  let msg = '';
  brewed(state, pl, ctx);   // Adrenal Brew (synergies.js): any craft
  if (plan) {
    if (recipe.nightly) state.brewed = { ...(state.brewed ?? {}), [recipe.id]: true };
    msg = plan.run();
  } else if (recipe.heal) {
    pl.injuries[recipe.heal]--;
    const now = pl.injuries[recipe.heal];
    msg = `${pl.name}'s ${INJURY_TRACKS[recipe.heal].label} injury eases to ${now ? INJURY_TRACKS[recipe.heal].tiers[now - 1].name : 'unhurt'}`;
  } else if (recipe.draw) {
    stackCraft(state);   // the tutorial's is always the same card
    const card = drawEquipment(state, pl, 'Alchemy');
    // The TOC's Alchemy at A and up: the card drawn is +1 or +2 (as Engineering's quality).
    const item = pl.inventory.equipment.at(-1);
    if (recipe.quality && item?.id === card.id) { item.quality = recipe.quality; item.label = `${card.name} +${recipe.quality}`; renoteFound(state, item); }
    msg = `${pl.name} draws an Equipment card: ${card.name}${recipe.quality ? ` +${recipe.quality}` : ''}`;
    events.push({ type: 'card', deck: 'equipment', id: card.id, seat: pl.seat, cell: pl.pos });
  } else if (recipe.resurrect) {
    target.dead = false;
    target.injuries = { P: 0, M: 0, S: 0 };
    target.defense = [];
    target.pos = pl.pos;
    target.prev = -1;
    msg = `${target.name} is brought back from the dead, beside ${pl.name}`;
    // Death leaves its mark (designer, 2026-12-04): a quirk on their character (the game's copy, carried home
    // at the end: profile.js finishGame). Draws from the game's seed only when a quirk can be dealt.
    const c = state.characters?.[target.character];
    const quirk = c && ctx.random ? gainQuirk(c, () => ctx.random(state), { from: 'death', at: state.gameId ?? null }) : null;
    if (quirk) {
      if (state.config?.stats !== false) target.quirks = [...(target.quirks ?? []), quirk.id];
      msg += `, and comes back with a quirk: ${quirk.name}`;
      events.push({ type: 'quirk', seat: target.seat, quirk: quirk.id, text: `${target.name} gains a quirk: ${quirk.name}` });
    }
  }
  ctx.log(state, `Alchemy: ${msg} (spent ${spent.join(', ')}).`);
  events.push({ type: 'crafted', seat: pl.seat, recipe: recipe.id, spent, target: target?.seat ?? null, ...(plan && action.target !== undefined ? { ally: action.target } : {}), text: msg });
  return null;
}
