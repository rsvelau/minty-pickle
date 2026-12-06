// The Lesser Rakshasa (designer, 2026-12-03): a Corporeal Demon of illusions.
//
//   Hidden weaknesses  two elements, random each game (state.secretWeak: chosen when the night begins), unknown and
//                      unused until an investigator reaches the Objective in the Library: then everyone learns them.
//                      Until then a hit of those elements is an ordinary hit.
//   Rituals            at midnight (or with all the evidence), Objective markers in the Pharmacy and the Market: disrupt
//                      one with a 4+ and it gains another weakness, a random element it didn't have, known at once.
//   Regeneration       at the end of its turn it heals up to 4 of the damage it took that round from anything it isn't
//                      weak to (state.secretWeak unrevealed: everything). Weakness damage stays.
//   Impenetrable Fog   from the roll until it acts: Mid and Long range attacks can't reach it.
//   Deceptive Strike   from the roll: it looks like one of the investigators (at random) and can't be targeted by
//                      attacks (only what can target a teammate could). Broken once it has moved, or as soon as no
//                      investigator can see it within 3 spaces.
//   Illusory Allies    two clones at random places, and it swaps places with one of them. They look like it, act as it
//                      does (no damage), and vanish when hit. A 6 again: any vanished clone comes back and it reshuffles
//                      with them. Both gone: it is stunned for a turn. Which ones are clones is secret (state.illusions).
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { armMonster } from './equipmentPlay.js';

export const ELEMENTS = Object.keys(DAMAGE_KINDS);
const isRak = (kind) => !!MONSTER_BY_ID[kind]?.hiddenWeakness;
export const isRakshasa = (monster) => isRak(monster?.kind);
const label = (k) => DAMAGE_KINDS[k]?.label ?? k;

// --- weaknesses ------------------------------------------------------------------------------------------------------
// A monster's weaknesses now: its card's, or (the Rakshasa) those the team has uncovered.
export function weaknessesOf(state, monster) {
  const card = MONSTER_BY_ID[monster?.kind];
  if (!card) return [];
  if (!card.hiddenWeakness) return card.weakness;
  const sw = state?.secretWeak;
  return [...(sw?.revealed ? sw.kinds ?? [] : []), ...(state?.extraWeak ?? [])];
}
export const isWeakTo = (state, monster, kind) => !!kind && weaknessesOf(state, monster).includes(kind);

// The night begins (mystery.js setupMystery) with the Rakshasa as the monster: its two secret weaknesses.
export function setupSecretWeak(state, randInt) {
  const pool = [...ELEMENTS];
  const kinds = [];
  for (let k = 0; k < 2; k++) kinds.push(pool.splice(randInt(state, pool.length), 1)[0]);
  state.secretWeak = { kinds, revealed: false };
  state.extraWeak = [];
}

// Reached the Library: everyone learns them.
export function revealWeaknesses(state, pl, ctx, events, cell = -1) {
  const sw = state.secretWeak;
  if (!sw || sw.revealed) return false;
  sw.revealed = true;
  const text = `${pl.name} finds it in the Library's books: the Rakshasa is weak to ${sw.kinds.map(label).join(' and ')}.`;
  ctx.log(state, text);
  events.push({ type: 'objStep', seat: pl.seat, cell, text: `Weak to ${sw.kinds.map(label).join(' and ')}` });
  events.push({ type: 'weaknessFound', kinds: [...sw.kinds] });
  return true;
}

// A ritual disrupted (a 4+ on its marker): one more weakness, a random element it didn't have (not one of the two the
// Library tells of), known at once.
export function disruptRitual(state, pl, cell, ctx, events) {
  const ob = (state.objective ??= { delivered: {} });
  ob.rituals ??= [];
  if (ob.rituals.includes(cell)) return false;
  ob.rituals.push(cell);
  const taken = new Set([...(state.secretWeak?.kinds ?? []), ...(state.extraWeak ?? [])]);
  const left = ELEMENTS.filter((k) => !taken.has(k));
  const k = left.length ? left[ctx.randInt(state, left.length)] : null;
  if (k) (state.extraWeak ??= []).push(k);
  const text = k ? `${pl.name} disrupts the ritual: the Rakshasa is now weak to ${label(k)} too.` : `${pl.name} disrupts the ritual.`;
  ctx.log(state, text);
  events.push({ type: 'objStep', seat: pl.seat, cell, text: k ? `Now weak to ${label(k)}` : 'Ritual disrupted' });
  if (k) events.push({ type: 'weaknessFound', kinds: [k] });
  return true;
}

// --- regeneration ----------------------------------------------------------------------------------------------------
// Damage that got through: from something it isn't weak to, it counts toward this turn's regeneration.
export function noteDamage(state, monster, through, kind) {
  const card = MONSTER_BY_ID[monster.kind];
  if (!card?.regenUnweak || !(through > 0) || isWeakTo(state, monster, kind)) return;
  monster.regenPool = (monster.regenPool ?? 0) + through;
}
// End of its turn: it heals what it can of that.
export function regenerate(state, monster, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const pool = monster.regenPool ?? 0;
  monster.regenPool = 0;
  if (!card?.regenUnweak || !pool || monster.hp === null || monster.hp <= 0) return 0;
  const n = Math.min(card.regenUnweak, pool, monster.maxHp - monster.hp);
  if (n <= 0) return 0;
  monster.hp += n;
  ctx.log(state, `The ${card.name} regenerates ${n} (${monster.hp}/${monster.maxHp}): only its weaknesses leave wounds that stay.`);
  events.push({ type: 'monsterHeal', id: monster.id, amount: n, hp: monster.hp });
  return n;
}

// --- tricks: Fog and Deceptive Strike ---------------------------------------------------------------------------------
// After its roll (monsterTurn.js declareIntent): what its declared actions cover it with until it acts.
export function declareTricks(state, monster, intents, ctx, events) {
  const card = MONSTER_BY_ID[monster.kind];
  const ab = (i) => card.abilities[i.ability] ?? {};
  monster.fog = intents.some((i) => ab(i).fog);
  const deceive = intents.some((i) => ab(i).disguise);
  const pick = state.players.filter((p) => !p.dead && !p.escaped);
  monster.disguise = deceive && pick.length ? pick[ctx.randInt(state, pick.length)].seat : null;
  if (monster.fog) ctx.log(state, `An Impenetrable Fog rolls around the ${card.name}: Mid and Long range attacks can't reach it until it acts.`);
  if (monster.disguise !== null) ctx.log(state, `The ${card.name} wears ${state.players[monster.disguise].name}'s face: it can't be targeted until it moves, or until no one can see it within 3 spaces.`);
}
// May attack `a` (an Equipment ability) target this monster right now?
export function trickBlocks(monster, a) {
  if (monster.disguise !== null && monster.disguise !== undefined) return 'disguised';
  if (monster.fog && (a.range === 'mid' || a.range === 'long')) return 'fog';
  return null;
}
export function dropDisguise(state, monster, ctx, why) {
  if (monster.disguise === null || monster.disguise === undefined) return false;
  monster.disguise = null;
  ctx.log(state, `The ${MONSTER_BY_ID[monster.kind].name}'s disguise falls away${why ? `: ${why}` : ''}.`);
  return true;
}

// --- Illusory Allies ---------------------------------------------------------------------------------------------------
export const isIllusion = (state, monster) => (state.illusions ?? []).includes(monster?.id);
export const realMonsters = (state) => (state.monsters ?? []).filter((m) => !isIllusion(state, m));

// Two clones at random places (any that vanished come back), and the real one swaps places with one of them.
export function summonIllusions(state, board, monster, ctx, events, { swap = true } = {}) {
  const card = MONSTER_BY_ID[monster.kind];
  const g = board.grid;
  const taken = new Set([...state.monsters.map((m) => m.pos), ...state.players.map((p) => p.pos)]);
  const open = [];
  g.cells.forEach((c, i) => { if (c.walkable && !taken.has(i)) open.push(i); });
  const spot = () => open.splice(ctx.randInt(state, open.length), 1)[0];
  state.illusions ??= [];
  let clones = state.monsters.filter((m) => isIllusion(state, m) && m.of === monster.id);
  const n = 1 + Math.max(0, ...state.monsters.map((m) => Number(String(m.id).replace(/\D/g, '')) || 0));
  for (let k = clones.length; k < 2 && open.length; k++) {
    const c = { id: `m${n + k}`, kind: monster.kind, pos: spot(), prev: -1, revealed: true, of: monster.id };
    armMonster(c);
    c.hp = c.maxHp = 1; c.tough = 0;   // (players see the real one's numbers: mystery.js publicState)
    state.monsters.push(c);
    state.illusions.push(c.id);
    events.push({ type: 'monsterSpawn', id: c.id, kind: c.kind, cell: c.pos });
  }
  clones = state.monsters.filter((m) => isIllusion(state, m) && m.of === monster.id);
  // Reshuffle: it trades places with one of them.
  if (clones.length && swap) {
    const other = clones[ctx.randInt(state, clones.length)];
    const was = monster.pos;
    monster.pos = other.pos; other.pos = was;
    events.push({ type: 'monsterTeleport', id: monster.id, from: was, to: monster.pos });
    events.push({ type: 'monsterTeleport', id: other.id, from: monster.pos, to: was });
  }
  monster.illusionsLost = 0;
  ctx.log(state, `Illusory Allies: three ${card.name}s now prowl the town. Only one of them is real.`);
}

// Something hit a clone: it vanishes. Both of its clones gone: the real one is stunned for a turn.
export function dispelIllusion(state, monster, ctx, events) {
  if (!isIllusion(state, monster)) return false;
  const card = MONSTER_BY_ID[monster.kind];
  state.monsters = state.monsters.filter((m) => m !== monster);
  state.illusions = state.illusions.filter((id) => id !== monster.id);
  ctx.log(state, `The ${card.name} shimmers and vanishes: it was an illusion.`);
  events.push({ type: 'monsterDefeated', id: monster.id, kind: monster.kind, illusion: true });
  const real = state.monsters.find((m) => m.id === monster.of);
  if (real && !state.monsters.some((m) => isIllusion(state, m) && m.of === real.id)) {
    real.stunned = true;
    ctx.log(state, `With both its illusions broken, the ${card.name} reels: it is stunned for a turn.`);
    events.push({ type: 'objStep', seat: state.cur, cell: real.pos, text: `The ${card.name} is stunned` });
  }
  return true;
}
// The real one is gone: its clones go with it.
export function clearIllusions(state, monster) {
  const ids = new Set(state.monsters.filter((m) => m.of === monster.id && isIllusion(state, m)).map((m) => m.id));
  state.monsters = state.monsters.filter((m) => !ids.has(m.id));
  state.illusions = (state.illusions ?? []).filter((id) => !ids.has(id));
  return [...ids];
}
