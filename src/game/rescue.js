// Survivors in the night (designer, 2026-12-04): the Survivor Event cards are people on the map.
//
// The flow: an Event card turns up a survivor too scared, insane or injured to move. Paying the card's up-front
// cost (Live) gives its benefit at once and the survivor follows the player who paid. Not paying (Die) leaves them
// to die: a Die on the team's tally at once, and they stay where they were found, where from midnight a monster
// can go for them (monsterTurn.js: they are prey for its pursuit, and it kills any it reaches).
//   - A survivor in tow follows their escort (on the escort's space). Teammates on the same space can hand them
//     over (action { type: 'passSurvivor', survivor, to }).
//   - The van is the only safe place by default: the moment a survivor is within SAFE_RUN walking spaces of the
//     van's front space and can see it, they break away and run there. A Live on the tally.
//   - Any hit that gets through the escort's defense (an injury, Death's Door or death) kills everyone they have in
//     tow: a Die. So does the escort's death. (A blocked hit doesn't.) An escort who escapes takes them along: a Live.
//   - A survivor brought to safety joins the roster as a new investigator, but only if the team wins (profile.js:
//     a loss earns no one), as they were dealt when met (meetSurvivor). The finder's Sleuthing (B and up) reads them.
// Kept in the state:
//   rescues   [{ id, card, name, model, template, character, known, readBy, status, seat, cell }]
//             character: the full investigator (hidden from players: mystery.js publicState); known: what was read
//             status: 'met' (the card's choice is open) | 'following' (in tow; seat = the escort) | 'left' (left to die, at cell) | 'safe' | 'dead'
//   survivors { live, die }: the tally the other cards read (Police Patrol, Grateful Townsfolk...)
import { generateSurvivor } from './cards/survivors.js';
import { canSee } from './sight.js';
import { STATS, bestStats } from './cards/characters.js';

export const SAFE_RUN = 5;   // walking spaces from the van's front within which a survivor breaks away and runs

// The tally (counted when a survivor's fate is settled, not when the card is drawn).
export function tallySurvivor(state, outcome, ctx, events) {
  state.survivors ??= { live: 0, die: 0 };
  state.survivors[outcome]++;
  events?.push({ type: 'survivor', outcome, tally: { ...state.survivors } });
  ctx?.log?.(state, `(Survivors: ${state.survivors.live} lived, ${state.survivors.die} died.)`);
}

// --- Meeting a survivor: who they are, and what the finder's Sleuthing reads (designer, 2026-12-04) ----------------
// A survivor is dealt in full the moment the card is drawn (status 'met' while the choice is open): a name, a look and
// grades. Their stars are rolled then, NOT the hunt's: the hunt's stars would tell the team how hard the hidden monster
// is. SURVIVOR_STARS: the odds of each (1★ D+, 2★ C+, 3★ B+: cards/survivors.js).
export const SURVIVOR_STARS = [[1, 50], [2, 35], [3, 15]];
// What the finder's Sleuthing reads of them, kept for the whole team (nothing is private), fixed at that first meeting:
//   B   their overall rating (no details)
//   A   + their two best stats, with grades
//   S   + every stat's grade
//   SS  + their quirks and synergies (not designed into the game yet: shown as none)
// Below B: nothing but their name.
export const SURVIVOR_READ = { B: 1, A: 2, S: 3, SS: 4 };
const STAT_IDS = STATS.map((st) => st.id);
function rollStars(state, ctx) {
  let r = ctx.randInt(state, SURVIVOR_STARS.reduce((t, [, w]) => t + w, 0));
  for (const [stars, w] of SURVIVOR_STARS) if ((r -= w) < 0) return stars;
  return 1;
}
// What a reading of `depth` shows of character `c`.
export function readSurvivor(c, depth) {
  if (!depth) return null;
  const out = { rating: c.rating };
  if (depth >= 2) out.best = bestStats(c).slice(0, 2).map((st) => ({ id: st.id, grade: c.stats[st.id] }));
  if (depth >= 3) out.stats = Object.fromEntries(STAT_IDS.map((id) => [id, c.stats[id]]));
  if (depth >= 4) { out.quirks = c.quirks ?? []; out.synergies = c.synergies ?? []; }
  return out;
}
// The reading in words (the log, the choice card, the Skills sheet).
export function readText(r) {
  const k = r.known;
  if (!k) return 'Your Sleuthing (below B) reads nothing more about them.';
  const label = (id) => STATS.find((st) => st.id === id)?.label ?? id;
  const parts = [`overall ${k.rating}`];
  if (k.stats) parts.push(STAT_IDS.map((id) => `${label(id)} ${k.stats[id]}`).join(', '));
  else if (k.best) parts.push(`best at ${k.best.map((b) => `${label(b.id)} ${b.grade}`).join(' and ')}`);
  if (k.quirks) parts.push(`quirks: ${k.quirks.length ? k.quirks.join(', ') : 'none'}`, `synergies: ${k.synergies.length ? k.synergies.join(', ') : 'none'}`);
  return parts.join('; ');
}
// The card is drawn: deal the survivor (status 'met'), read them with the finder's Sleuthing.
export function meetSurvivor(state, pl, card, cell, ctx, events, grade) {
  const seed = ctx.randInt(state, 2 ** 30) + 1;
  const c = generateSurvivor(seed, rollStars(state, ctx));
  state.rescues ??= [];
  const r = { id: `sv${state.rescues.length + 1}`, card, name: c.name, short: c.short, model: c.model, template: c.template,
    character: { ...c, survivor: { ...c.survivor, rescued: card } }, status: 'met', seat: null, cell };
  r.known = readSurvivor(c, SURVIVOR_READ[grade] ?? 0);
  if (r.known) r.readBy = pl.name;
  state.rescues.push(r);
  ctx.log(state, `${pl.name} finds ${r.name}.${r.known ? ` ${pl.name}'s Sleuthing reads them: ${readText(r)}.` : ''}`);
  events?.push({ type: 'rescues' });
  return r;
}
const met = (state) => (state.rescues ?? []).findLast((x) => x.status === 'met');

// Live: the cost is paid; they follow `pl`.
export function rescue(state, board, pl, card, cell, ctx, events, unlocked) {
  const r = met(state);
  if (!r) return null;
  Object.assign(r, { status: 'following', seat: pl.seat, cell: pl.pos });
  ctx.log(state, `${r.name} gets up and follows ${pl.name}. Get them to the van: a hit that gets through ${pl.name}'s defense kills them.`);
  events.push({ type: 'rescues' });
  syncRescues(state, board, ctx, events, unlocked);
  return r;
}
// Die: left where they were found. A Die at once.
export function abandon(state, card, cell, ctx, events) {
  const r = met(state);
  if (!r) return null;
  r.status = 'left';
  ctx.log(state, `${r.name} is left behind.`);
  tallySurvivor(state, 'die', ctx, events);
  events.push({ type: 'rescues' });
  return r;
}

export const inTow = (state, pl) => (state.rescues ?? []).filter((r) => r.status === 'following' && r.seat === pl.seat);
export const leftBehind = (state) => (state.rescues ?? []).filter((r) => r.status === 'left');

// Where survivors stand now: those in tow on their escort's space; any within reach of the van run to it.
export function syncRescues(state, board, ctx, events, unlocked) {
  const van = board.startCell();
  for (const r of state.rescues ?? []) {
    if (r.status !== 'following') continue;
    const esc = state.players[r.seat];
    if (!esc || esc.dead) { die(state, r, `${r.name} is lost with ${esc?.name ?? 'their escort'}`, ctx, events); continue; }
    r.cell = esc.pos;
    if (esc.escaped) { reachSafety(state, r, `${r.name} gets away with ${esc.name}`, ctx, events); continue; }
    if (van >= 0 && nearVan(board, r.cell, van, unlocked)) reachSafety(state, r, `${r.name} sees the van and runs for it`, ctx, events, van);
  }
}
function nearVan(board, cell, van, unlocked) {
  if (cell === van) return true;
  const g = board.grid;
  const { x, y } = g.coords(cell);
  const d = g.moveField(x, y, { keys: false }).dist[van];
  return d >= 0 && d <= SAFE_RUN && canSee(g, cell, van, unlocked);
}
function reachSafety(state, r, text, ctx, events, van = null) {
  r.status = 'safe';
  if (van !== null) r.cell = van;
  ctx.log(state, `${text}: safe.`);
  events.push({ type: 'rescues', safe: r.id });
  tallySurvivor(state, 'live', ctx, events);
}
function die(state, r, text, ctx, events) {
  r.status = 'dead';
  ctx.log(state, `${text}.`);
  events.push({ type: 'rescues', dead: r.id });
  tallySurvivor(state, 'die', ctx, events);
}

// A hit got through `pl`'s defense (combat.js applyDamage): everyone they have in tow dies.
export function escortHurt(state, pl, ctx, events) {
  for (const r of inTow(state, pl)) die(state, r, `${r.name} doesn't survive the attack on ${pl.name}`, ctx, events);
}

// Hand a survivor to a teammate on the same space (the current player's action).
export function passSurvivor(state, pl, id, to) {
  const r = (state.rescues ?? []).find((x) => x.id === id && x.status === 'following' && x.seat === pl.seat);
  if (!r) return 'no such survivor with you';
  const mate = state.players[to];
  if (!mate || mate === pl || mate.dead || mate.escaped) return 'hand them to a teammate';
  if (mate.pos !== pl.pos) return `${mate.name} has to be on your space`;
  r.seat = mate.seat;
  return null;
}

// --- monsters (monsterTurn.js) --------------------------------------------------------------------------------
// Prey for a monster's pursuit besides the investigators: the survivors left to die.
export const baitFor = (state) => leftBehind(state).map((r) => ({ pos: r.cell, name: r.name, survivor: r.id }));
// A monster within 1 space of a survivor left behind kills them (they were already counted as a Die).
export function monsterFeeds(state, board, monster, name, ctx, events, range) {
  for (const r of leftBehind(state)) {
    if (range(board.grid, monster.pos, r.cell) > 1) continue;
    r.status = 'dead';
    ctx.log(state, `The ${name} finds ${r.name}, left behind at the start of the night. No one is coming for them now.`);
    events.push({ type: 'rescues', dead: r.id });
  }
}

// --- after the game (profile.js) ------------------------------------------------------------------------------
// The investigators a won game's rescues bring to the roster: exactly as they were met.
export function rescuedCharacters(state, stars) {
  if (!state?.won) return [];
  void stars;   // (their grades were dealt when they were met: SURVIVOR_STARS)
  return (state.rescues ?? []).filter((r) => r.status === 'safe' && r.character).map((r) => structuredClone(r.character));
}
