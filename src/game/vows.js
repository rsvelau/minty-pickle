// The White Lady's Vows (designer, 2026-12-28; pitched after no number told a D team from a C team in her nights). With
// the gown, the ring and the finger bone at the Church, the team makes three vows, one a round at most:
//   Give a die   each investigator inside the Church may give one free rolled die a round, on their turn. It counts its
//                value + their Faith modifier (never less than 1), and only if they are still inside as the round ends.
//   The vow      the round's dice reach the target (by how many investigators are still in the night): a vow is made.
//   Broken       dice given but short: they are spent, she comes to the Church, and Regret strikes everyone inside. Vows
//                already made stand (designer: losing one could drag the night out).
//   The doors    from then on the Church's doors stand open: her Infatuation can't shut them (2026-12-28: shut out, a team
//                waited ten rounds for a 6, whatever its grade).
//   No dice      nothing happens: the ceremony waits.
// A die given can't go to Defense, and Wrath takes the least injured inside: more of us make the vow easier, in her reach.
//
// The numbers sit on the card (`vows`), so CARD='{"white-lady":{"vows":{...}}}' tries others in a playtest.
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { knownMonster, mapSites } from './objectives/scripts.js';
import { buildingOf } from '../core/mapCheck.js';
import { modIn } from './stats.js';

const inNight = (state) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped);
export const vowRules = (state) => MONSTER_BY_ID[knownMonster(state)]?.vows ?? null;
// The ceremony, once everything is at the Church, until the last vow is made.
export const vowsLive = (state) => !!(vowRules(state) && state.objective?.ceremony && !state.objectiveDone);
// What this round's dice must reach.
export function vowTarget(state) {
  const t = vowRules(state).target;
  return t[Math.max(1, Math.min(t.length, inNight(state).length)) - 1];
}
export function inVowChurch(board, cell) {
  const g = board.grid;
  if (g.cells[cell]?.area !== 'indoor') return false;
  const b = buildingOf(g, cell);
  return (mapSites(g).church ?? []).some((c) => buildingOf(g, c) === b);
}
export const vowWorth = (state, pl, v) => Math.max(1, v + modIn(state, pl, 'faith'));
// The dice given this round that still count (their givers alive, and inside).
export const vowGiven = (state, board) => (state.objective?.ceremony?.given ?? []).filter((x) => inNight(state).includes(state.players[x.seat]) && inVowChurch(board, state.players[x.seat].pos));
export const vowSum = (state, board) => vowGiven(state, board).reduce((a, x) => a + x.v, 0);

// Why `pl` can't give a die now, or null.
export function vowError(state, board, pl) {
  if (!vowsLive(state)) return 'no ceremony to give a die to';
  if (!pl || pl.dead || !inVowChurch(board, pl.pos)) return 'be inside the Church';
  if ((state.objective.ceremony.given ?? []).some((x) => x.seat === pl.seat)) return 'you have given a die to this vow';
  return null;
}
// Give a die of value `v` (the rules have spent it).
export function giveVow(state, board, pl, v, ctx, events) {
  const c = state.objective.ceremony;
  const worth = vowWorth(state, pl, v), mod = worth - v;
  (c.given ??= []).push({ seat: pl.seat, v: worth });
  const sum = vowSum(state, board), need = vowTarget(state);
  ctx.log(state, `${pl.name} gives a ${v} to the vow${mod ? ` (${mod > 0 ? '+' : '−'}${Math.abs(mod)} Faith: ${worth})` : ''}: ${sum} of ${need}.`);
  events.push({ type: 'objStep', seat: pl.seat, cell: pl.pos, text: `The vow: ${sum} of ${need}` });
}
// The round ends: 'made' (that vow stands), 'broken', or null (no one gave a die that counts, or no ceremony).
export function settleVow(state, board, ctx, events) {
  const c = state.objective.ceremony;
  const any = (c.given ?? []).length > 0;
  const given = vowGiven(state, board), sum = vowSum(state, board), need = vowTarget(state), all = vowRules(state).count;
  c.given = [];
  if (!any) { ctx.log(state, `No one gives a die: the ceremony waits (${c.held} of ${all} vows made).`); return null; }
  const pl = given.length ? state.players[given[0].seat] : null;
  const at = pl ? { seat: pl.seat, cell: pl.pos } : {};
  if (sum >= need) {
    c.held++;
    ctx.log(state, `The vow is made, ${sum} against ${need}: ${c.held} of ${all}.`);
    events.push({ type: 'objStep', ...at, text: `Vow ${c.held} of ${all} made` });
    return 'made';
  }
  ctx.log(state, `The vow is broken: ${sum} of ${need}. The White Lady's Regret answers.`);
  if (pl) events.push({ type: 'objStep', ...at, text: `The vow is broken: ${sum} of ${need}` });
  return 'broken';
}
// The Casebook's lines.
export function vowLines(state) {
  const c = state.objective.ceremony, r = vowRules(state);
  const given = c.given ?? [];
  const who = given.map((x) => `${state.players[x.seat].name} ${x.v}`).join(', ');
  return [`Vows made: ${c.held} of ${r.count}`, `This round's vow: ${given.reduce((a, x) => a + x.v, 0)} of ${vowTarget(state)}${who ? ` (${who})` : ''}`];
}
