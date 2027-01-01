// The mystery: which monster is out there, and the evidence that gives it away.
//
// At the start of a game one monster is drawn (seeded) from the chosen pool and
// kept secret. Its four Evidence cards (3 Observations + 1 Lair) are shuffled
// face down; its Attack card is separate.
//   - Evidence Obol: the investigator chooses one of the face-down cards; it
//     flips for everyone, and the cell they stand on changes to show it.
//   - Attack Obol: the monster strikes the investigator for one die of
//     damage; the first time, its Attack card (Physical / Mental / Spiritual)
//     flips for everyone. Each Attack Obol has a tier (attackTiers.js) set by
//     the monster's stars; the tiers seen narrow the suspects (m.tiersSeen).
//   - Before midnight the team may name the monster once (Field Guide). A
//     correct name earns Initiative: the spawn cell is marked and the
//     objective markers show early.
//   - At midnight the monster is revealed and appears at its spawn cell.
//
// Everything secret lives in state.mystery; publicState() strips it, so a
// multiplayer host can send each phone only what the players know.
import { scriptedDie } from './script.js';
import { setupSecretWeak } from './rakshasa.js';
import { monsterAvailability } from './objectives/scripts.js';
import { MONSTER_BY_ID, MONSTER_POOLS, SKULL } from './cards/monsters.js';
import { OBSERVATIONS, ATTACK_TYPES, evidenceLabel } from './cards/evidence.js';
import { applyDamage } from './combat.js';
import { evidenceSkill } from './stats.js';
import { tiersFit, buildAttackBag, nextTier, tierDamage, TIER_INFO } from './attackTiers.js';
import { cardFits, shownCell } from './cluePlaces.js';
import { pondFor, syncPonds } from './pond.js';
import { evidenceTurned } from './synergies.js';

// What the team has found, as matchesEvidence reads it (works on the secret mystery and on publicState's copy).
export const foundOf = (m) => ({
  attack: m?.attack?.code ?? null, cards: (m?.found ?? []).filter((f) => f.kind !== 'attack'),
  ruledOut: m?.ruledOut ?? [], tiers: m?.tiersSeen ?? [],
  tierCounts: m?.tierCounts ?? null, attackTotal: m?.attackTotal ?? 7,
});
// The suspects the evidence still fits.
export const fitting = (m) => (m?.pool ?? []).filter((id) => MONSTER_BY_ID[id] && matchesEvidence(MONSTER_BY_ID[id], foundOf(m)));

// Monsters consistent with the evidence found so far.
// found: { attack, cards, ruledOut?, tiers? } (ruledOut: monster ids struck off by Sleuthing, stats.js; tiers: the
// Attack tiers seen, attackTiers.js: a monster fits only if its stars' bag holds every one).
export function matchesEvidence(card, found) {
  if (found.ruledOut?.includes(card.id)) return false;
  const ev = card.evidence;
  if (found.attack && found.attack !== ev.attack) return false;
  if (found.tiers?.length && !tiersFit(card.stars, found.tiers, found.tierCounts, found.attackTotal)) return false;
  for (const f of found.cards) {
    if (f.kind === 'lair' ? f.code !== ev.lair : !ev.observations.includes(f.code)) return false;
  }
  return true;
}

// Investigation spots nobody has used yet (on walkable cells).
function openSpots(state, board) {
  const out = [];
  board.grid.cells.forEach((c, i) => {
    if (c.marker === 'investigation' && c.walkable && !state.used?.includes(i)) out.push(i);
  });
  return out;
}
// Where the Lair would rise if nobody finds it first. Its card is dealt to an open spot that fits the Lair's place
// (cluePlaces.js; designer, 2026-12-17), keeping `current` while it still does; if no open spot fits, to the space
// that fits nearest a random open spot (where its picture would be). Without a Lair card (old saves), any open spot.
function lairSpot(state, board, randInt, current, lair) {
  const spots = openSpots(state, board);
  if (!spots.length) return null;
  if (!lair) return spots.includes(current) ? current : spots[randInt(state, spots.length)];
  const grid = board.grid;
  const fit = spots.filter((i) => cardFits(grid, lair, i));
  if (fit.length) return fit.includes(current) ? current : fit[randInt(state, fit.length)];
  if (current >= 0 && cardFits(grid, lair, current) && !state.used?.includes(current)) return current;
  return shownCell(grid, lair, spots[randInt(state, spots.length)]);
}
// The spaces clues already show on (the picture of a new one avoids sharing one when it can).
const shownCells = (m) => (m.found ?? []).map((f) => f.shown ?? f.cell);

export function setupMystery(state, board, { random, randInt, farthestCell }) {
  // The pool, minus monsters taken out in Settings → Cards in the game (if any are left).
  // Monsters whose objectives need sites this map lacks are disabled here.
  const { available } = monsterAvailability(board.grid);
  const all = (MONSTER_POOLS[state.config.monsterPool] ?? MONSTER_POOLS.all).ids.filter((id) => MONSTER_BY_ID[id]);
  const base = all.filter((id) => available.includes(id)).length ? all.filter((id) => available.includes(id)) : available;
  const kept = base.filter((id) => state.config.deckCounts?.[`monsters:${id}`] !== 0);
  const pool = kept.length ? kept : base;
  // A specific monster (Game settings, for testing), else a random one from the pool.
  const pick = MONSTER_BY_ID[state.config.monsterPick] && !MONSTER_BY_ID[state.config.monsterPick].summonOnly && available.includes(state.config.monsterPick) ? state.config.monsterPick : null;
  // Difficulty (config.monsterStars, 1–5; 0 any): the secret monster is one of the pool's of those stars; the
  // suspects are still the whole pool.
  const rated = pool.filter((id) => MONSTER_BY_ID[id]?.stars === state.config.monsterStars);
  // "Any" never draws a ☠ monster (cards/monsters.js SKULL): those are only met when chosen.
  const tame = pool.filter((id) => (MONSTER_BY_ID[id]?.stars ?? 1) < SKULL);
  const from = state.config.monsterStars && rated.length ? rated : tame.length ? tame : pool;
  const id = pick ?? from[randInt(state, from.length)];
  if (pick && !pool.includes(pick)) pool.push(pick);
  const card = MONSTER_BY_ID[id];
  const lair = { kind: 'lair', code: card.evidence.lair };
  const deck = [...card.evidence.observations.map((code) => ({ kind: 'observation', code })), lair];
  for (let i = deck.length - 1; i > 0; i--) { const j = randInt(state, i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  state.mystery = {
    monster: id,          // secret until midnight
    pool,                 // the monsters it could be (the Field Guide's list)
    deck,                 // face-down evidence, in a fixed (shuffled) order
    flipped: [],          // indices of deck cards turned over
    found: [],            // [{ kind, code, cell, shown, seat, time }] in order found (shown: where its picture is)
    attack: null,         // { code, cell, seat, time } once the Attack card shows
    // Where it will rise: the Lair's picture once found; until then, where the Lair would be at midnight.
    spawnCell: lairSpot(state, board, randInt, -1, lair) ?? farthestCell(),
    guess: null,          // { id, seat, correct }
    initiative: false,
    revealed: false,      // midnight has come: the monster is known
    pendingReveal: null,  // { cell } while an investigator chooses a card
    tiersSeen: [],        // Attack tiers resolved so far (attackTiers.js), in the order first seen
    tierCounts: {},       // how many of each tier have come out of the bag (not Events' attacks): they narrow too
    // The tiers of the Attack Obols in the bag (secret, attackTiers.js): by the monster's stars.
    attackBag: buildAttackBag(state, card.stars, (state.bag ?? []).filter((t) => t === 'attack').length),
  };
  state.mystery.attackTotal = state.mystery.attackBag.length;   // public: Game settings' number of Attack Obols
  // Lesser Rakshasa: its two secret weaknesses, chosen now (rakshasa.js).
  if (MONSTER_BY_ID[id]?.hiddenWeakness) setupSecretWeak(state, randInt);
  void random;
}

// What everyone may see (secrets hidden until they're found).
export function publicState(state) {
  // Not the replay record (game/replay.js): its seed would give the game away, and it is the bulk of the state.
  const { replay: _replay, ...rest } = state;
  const s = structuredClone(rest);
  s.rng = 0; // the dice generator would let a phone predict draws
  delete s.script;   // the tutorial's dice (script.js): what's coming
  const m = s.mystery;
  if (m) {
    if (!m.revealed && !m.identified) m.monster = null;
    m.deck = m.deck.map((c, i) => (m.flipped.includes(i) ? c : null));
    if (!m.initiative && !m.revealed && !m.identified && !m.lairSeen) m.spawnCell = -1;   // (Luminol: synergies.js)
    delete m.attackBag;   // the tiers still in the bag would give the difficulty away
    delete m.aswang;      // which Stranger is the Aswang (aswang.js): the whole puzzle
  }
  // Lesser Rakshasa (rakshasa.js): its weaknesses stay secret until the Library; which ones are clones stays secret
  // (a clone shows the real one's health and toughness).
  if (s.secretWeak && !s.secretWeak.revealed) s.secretWeak = { revealed: false };
  if (s.illusions?.length) {
    for (const c of s.monsters) {
      if (!s.illusions.includes(c.id)) continue;
      const real = s.monsters.find((x) => x.id === c.of);
      if (real) Object.assign(c, { hp: real.hp, maxHp: real.maxHp, tough: real.tough });
      delete c.of;
    }
  }
  delete s.illusions;
  // Survivors (rescue.js): only what the finder's Sleuthing read of them, not the whole character.
  for (const r of s.rescues ?? []) delete r.character;
  // The play deck's make-up leans to the monster's weaknesses (decks.js dealPlayDeck): only its size is public.
  if (s.decks?.equipment) s.decks.equipment = s.decks.equipment.map(() => null);
  for (const mo of s.monsters ?? []) { delete mo.regenPool; delete mo.illusionsLost; }
  return s;
}

const label = (board, i, cellLabel) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };

// The investigator drew an Evidence Obol: ask them to choose a card.
export function evidenceObol(state, board, cell, ctx) {
  const m = state.mystery;
  if (!m) return false;
  if (m.flipped.length >= m.deck.length) {
    ctx.log(state, 'Every piece of evidence has already been found.');
    return false;
  }
  // Sleuthing (stats.js): at E the card is turned at random (rules.js advance does it). A second Evidence
  // Obol while one is pending: one more card to turn.
  if (m.pendingReveal) { m.pendingReveal.more = (m.pendingReveal.more ?? 0) + 1; return true; }
  m.pendingReveal = { cell, seat: state.cur };
  if (evidenceSkill(state, state.players[state.cur]).random) m.pendingReveal.random = true;
  return true;
}

// Do the players see where it will rise (publicState)?
const marked = (m) => !m.revealed && !!(m.initiative || m.identified || m.lairSeen);
// The marked space was searched and the Lair wasn't there (an Obol of another kind): it is somewhere else, and the mark
// moves there at once, not at midnight. Called as each turn ends (rules.js).
export function keepMark(state, board, ctx) {
  const m = state.mystery;
  if (!m || !marked(m) || m.pendingReveal || !m.found || m.found.some((f) => f.kind === 'lair') || !state.used?.includes(m.spawnCell)) return;
  const spot = lairSpot(state, board, ctx.randInt, m.spawnCell, m.deck.find((c) => c?.kind === 'lair'));
  if (spot === null || spot === m.spawnCell) return;
  m.spawnCell = spot;
  ctx.log(state, `The Lair isn't where the team marked it: the trail leads on to ${label(board, spot, ctx.cellLabel)}. The mark moves.`);
}

// Turn over face-down card `index` for the current player.
// Fit first (cluePlaces.js): if card `index` doesn't belong at the spot but another face-down card does, they
// change places first (the face-down order is secret, so nobody can tell). If none fits, the picture appears at the
// nearest space that does (`shown`), and the Lair rises there.
export function revealEvidence(state, board, index, ctx, events) {
  const m = state.mystery;
  const cell = m.pendingReveal.cell;
  const grid = board.grid;
  // The tutorial's evidence (script.js): the card scripted for this space, whichever was chosen.
  const want = state.script?.evidence?.[cell];
  const j0 = want ? m.deck.findIndex((c, n) => c.code === want && !m.flipped.includes(n)) : -1;
  if (j0 >= 0 && j0 !== index) [m.deck[index], m.deck[j0]] = [m.deck[j0], m.deck[index]];
  if (grid && !cardFits(grid, m.deck[index], cell)) {
    const fit = m.deck.map((_, n) => n).filter((n) => n !== index && !m.flipped.includes(n) && cardFits(grid, m.deck[n], cell));
    if (fit.length) {
      const j = fit[fit.length > 1 ? ctx.randInt(state, fit.length) : 0];
      [m.deck[index], m.deck[j]] = [m.deck[j], m.deck[index]];
    }
  }
  // The mark (Initiative, Luminol) is true: searching the marked space turns the Lair over, and no other search does
  // while another card is left to turn.
  const lairN = m.deck.findIndex((c) => c?.kind === 'lair');
  if (!want && marked(m) && lairN >= 0 && !m.flipped.includes(lairN)) {
    const other = cell === m.spawnCell ? lairN
      : index === lairN ? m.deck.findIndex((c, n) => n !== lairN && !m.flipped.includes(n)) : -1;
    if (other >= 0 && other !== index) [m.deck[index], m.deck[other]] = [m.deck[other], m.deck[index]];
  }
  const card = m.deck[index];
  // Deep water covers the spaces it is on (pond.js): never the one they stand on.
  const size = card.kind === 'observation' ? OBSERVATIONS[card.code]?.pond : 0;
  const pond = grid && size ? pondFor(state, board, card, cell, size) : null;
  const shown = pond ? pond.shore : grid ? shownCell(grid, card, cell, shownCells(m)) : cell;
  m.flipped.push(index);
  const more = m.pendingReveal.more ?? 0;
  m.pendingReveal = more > 0 && m.flipped.length < m.deck.length ? { ...m.pendingReveal, more: more - 1 } : null;
  const pl = state.players[state.cur];
  const entry = { kind: card.kind, code: card.code, cell, shown, seat: pl.seat, time: ctx.time(), ...(pond ? { pond: { cells: pond.cells, from: pond.from } } : {}) };
  m.found.push(entry);
  if (pond) syncPonds(board, state);
  if (card.kind === 'lair') m.spawnCell = shown; // it will rise here
  // Roots Grown Overnight (designer, 2027-01-01: "treated in game just like the overgrown brambles event regarding movement
  // penalties"): the same Hazard, `roots` for what it is called and how it looks (eventPlay.js).
  const roots = !!(card.kind === 'observation' && OBSERVATIONS[card.code]?.brambles);
  if (roots) (state.hazards ??= []).push({ id: 'overgrown-brambles', roots: true, cell: shown, by: 'found', seat: pl.seat, waitFor: pl.pos === shown ? pl.seat : null, used: false });
  ctx.log(state, `${pl.name} found evidence at ${label(board, cell, ctx.cellLabel)}: ${evidenceLabel(card.kind, card.code)}` +
    `${card.kind === 'lair' ? ' (the Lair)' : ''}${shown !== cell ? `; the trail leads to ${label(board, shown, ctx.cellLabel)}` : ''}.`);
  if (pond) ctx.log(state, `Deep water covers ${pond.cells.length > 1 ? `${pond.cells.length} spaces` : 'the space'} there: nobody can cross it.`);
  if (roots) ctx.log(state, 'The roots cover the space: entering it ends your movement. Fire and bladed weapons can cut them down.');
  events.push({ type: 'evidence', seat: pl.seat, cell, shown, kind: card.kind, code: card.code, index, ...(pond ? { pond: entry.pond } : {}) });
  ruleOut(state, pl, ctx, events);
  identify(state, ctx, events);
  evidenceTurned(state, ctx, board);   // Luminol (synergies.js)
}

// Strike `n` suspects off the Casebook for the whole team (the Ranting Prophet's visions): monsters the evidence so
// far still fits, never the real one. Returns the ids.
// Suspects that could still be ruled out (not the real one): the Spirit Box's and the like's.
export const ruleOutLeft = (state) => {
  const m = state.mystery;
  if (!m || m.revealed || m.identified) return 0;
  const n = fitting(m).filter((id) => id !== m.monster).length;
  return m.monster ? n : Math.max(0, n - 1);   // (publicState hides the real one: a bot's view counts it among them)
};
export function ruleOutSuspects(state, n, ctx, events, who = 'Someone') {
  const m = state.mystery;
  if (!m || m.revealed || m.identified) return [];
  m.ruledOut ??= [];
  const open = fitting(m).filter((id) => id !== m.monster);
  const out = [];
  while (out.length < n && open.length) out.push(open.splice(ctx.randInt(state, open.length), 1)[0]);
  if (!out.length) return out;
  m.ruledOut.push(...out);
  ctx.log(state, `${who} rules out the ${out.map((id) => MONSTER_BY_ID[id].name).join(' and the ')}.`);
  events.push({ type: 'ruledOut', ids: out });
  identify(state, ctx, events);
  return out;
}

// Sleuthing S / SS (stats.js): turning a card also strikes 1 / 2 more suspects off the Casebook, for the
// whole team: monsters the evidence so far still fits, never the real one.
function ruleOut(state, pl, ctx, events) {
  const m = state.mystery;
  const n = evidenceSkill(state, pl).ruleOut;
  if (!n || m.revealed || m.identified) return;
  m.ruledOut ??= [];
  const open = fitting(m).filter((id) => id !== m.monster);
  const out = [];
  while (out.length < n && open.length) out.push(open.splice(ctx.randInt(state, open.length), 1)[0]);
  if (!out.length) return;
  m.ruledOut.push(...out);
  ctx.log(state, `${pl.name}'s Sleuthing rules out the ${out.map((id) => MONSTER_BY_ID[id].name).join(' and the ')}.`);
  events.push({ type: 'ruledOut', seat: pl.seat, ids: out });
}

// All five pieces of evidence (the three Observations, the Lair and the
// Attack card) identify the monster before midnight, once they leave only one
// suspect: its objectives appear and work can start on them
// (objectives/scripts.js knownMonster). A family (cards/monsters.js `family`)
// shares all five: then the Attack tiers seen, the Sleuthing rule-outs or
// midnight tell its members apart, or the team names the right one (nameMonster: before the last evidence or after it).
function identify(state, ctx, events) {
  const m = state.mystery;
  if (!m || m.revealed || m.identified || !m.deck || (m.flipped?.length ?? 0) < m.deck.length || !m.attack) return;
  const fits = fitting(m);
  if (!m.guess?.correct && (fits.length !== 1 || fits[0] !== m.monster)) {
    if (!m.familyNoted && fits.length > 1) {
      m.familyNoted = true;
      ctx.log(state, `All the evidence is in, but it fits ${fits.length} monsters: ${fits.map((id) => `the ${MONSTER_BY_ID[id].name}`).join(', ')}. How hard, and how often, it strikes may tell them apart.`);
    }
    return;
  }
  m.identified = true;
  ctx.log(state, `All the evidence is in: it's the ${MONSTER_BY_ID[m.monster].name}. Its objectives are marked.`);
  events.push({ type: 'identified', monster: m.monster });
}

// The monster strikes an investigator (Attack Obol): one die of damage of
// its Attack type (less for a Sluggish Attack), and the Attack card flips the
// first time. Returns the tier (attackTiers.js): a Savage or Devastating one
// then raises a raider (minions.js, called by rules.js), or null.
export function attackObol(state, board, cell, ctx, events, { tier: fixed = null } = {}) {
  const m = state.mystery;
  if (!m) return null;
  const card = MONSTER_BY_ID[m.monster];
  const type = card.evidence.attack;
  const pl = state.players[state.cur];
  const tier = fixed ?? nextTier(state);   // an Event's attack is a plain Normal one, not an Obol from the bag
  const name = TIER_INFO[tier].label;
  // Town in Panic (Global): while more survivors have Died than Lived, Attack Obols hit 1 harder (every tier).
  const panic = state.global?.id === 'town-in-panic' && (state.survivors?.die ?? 0) > (state.survivors?.live ?? 0) ? 1 : 0;
  const amount = tierDamage(tier, scriptedDie(state, 'attackObol', () => 1 + ctx.randInt(state, 6))) + panic;
  const first = !m.attack;
  if (first) {
    m.attack = { code: type, cell, seat: pl.seat, time: ctx.time() };
    m.found.push({ kind: 'attack', code: type, cell, seat: pl.seat, time: ctx.time(), tier });
  }
  m.tiersSeen ??= [];
  const newTier = !m.tiersSeen.includes(tier);
  if (newTier) m.tiersSeen.push(tier);
  // Count the bag's draws (an Event's attack isn't one): a count past what a star's bag holds rules that star out.
  let newCount = false;
  if (!fixed && m.tierCounts) {
    m.tierCounts[tier] = (m.tierCounts[tier] ?? 0) + 1;
    newCount = true;
  }
  ctx.log(state, first
    ? `${name}! Something attacks ${pl.name} at ${label(board, cell, ctx.cellLabel)}. The Attack card is revealed: ${ATTACK_TYPES[type].label}.`
    : `${name}! Something attacks ${pl.name} at ${label(board, cell, ctx.cellLabel)}.`);
  // One die of damage against their slotted defense (a Sluggish Attack can come to nothing).
  let outcome = 'none';
  if (amount > 0) outcome = applyDamage(state, board, pl, type, amount, { log: ctx.log, source: 'Something unseen' }, events);
  else ctx.log(state, `The blow is feeble: ${pl.name} shrugs it off.`);
  events.push({ type: 'attacked', seat: pl.seat, cell, attack: type, attackTier: tier, amount, first, newTier, outcome, defense: amount > 0 ? events.at(-1)?.defense ?? 0 : 0 });
  if (first || newTier || newCount) identify(state, ctx, events);
  return tier;
}

// The team names the monster (once, before midnight).
export function nameMonster(state, id, ctx, events) {
  const m = state.mystery;
  if (!m || m.revealed) return 'too late';
  if (m.guess) return 'already named';
  if (!m.pool.includes(id)) return 'not in the field guide';
  const pl = state.players[state.cur];
  const correct = id === m.monster;
  m.guess = { id, seat: pl.seat, correct };
  m.initiative = correct;
  const name = MONSTER_BY_ID[id].name;
  ctx.log(state, correct
    ? `${pl.name} names it: the ${name}. Correct. Initiative! Its spawn point is marked (its objectives appear with all the evidence, or at midnight).`
    : `${pl.name} names it: the ${name}. The signs don't fit. No Initiative this time.`);
  events.push({ type: 'named', seat: pl.seat, monster: id, correct, spawnCell: correct ? m.spawnCell : -1 });
  if (correct) identify(state, ctx, events);   // the last doubt between a family's members: its objectives, and Skip to midnight
  return null;
}

// Midnight: the monster is revealed.
export function revealMonster(state, board, ctx, events) {
  const m = state.mystery;
  if (!m || m.revealed) return;
  // The Lair: where it was found; if still hidden, an undiscovered
  // investigation spot becomes the Lair (its card turns over there).
  const lair = m.found.find((f) => f.kind === 'lair');
  if (lair) m.spawnCell = lair.shown ?? lair.cell;
  else {
    const index = m.deck.findIndex((c) => c?.kind === 'lair');
    const spot = lairSpot(state, board, ctx.randInt, m.spawnCell, index >= 0 ? m.deck[index] : null);
    if (spot !== null && index >= 0) {
      m.spawnCell = spot;
      m.flipped.push(index);
      if (board.grid.cells[spot]?.marker === 'investigation') state.used.push(spot);
      const code = m.deck[index].code;
      m.found.push({ kind: 'lair', code, cell: spot, shown: spot, seat: null, time: ctx.time() });
      ctx.log(state, `The Lair reveals itself at ${label(board, spot, ctx.cellLabel)}: ${evidenceLabel('lair', code)}.`);
      events.push({ type: 'evidence', seat: null, cell: spot, kind: 'lair', code, index, midnight: true });
    }
  }
  m.revealed = true;
  const card = MONSTER_BY_ID[m.monster];
  if (!card) return;   // a dry run on the players' view (the monster is hidden there): nothing to say
  ctx.log(state, `It's the ${card.name}.`);
  events.push({ type: 'monsterRevealed', monster: m.monster, correct: !!m.guess?.correct });
}
