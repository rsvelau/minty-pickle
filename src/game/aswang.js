// The Aswang (designer, 2026-12-15): a ★★★ Physical shapeshifter of Philippine folklore. A plain Kill. The question
// it asks: the monster is in the crowd you're trying to save. Which one is it?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. By day a quiet neighbour; by night a beast. It hides among the     -> The Strangers: at midnight it is one of
//      villagers.                                                            three people asking for help.
//   2. Look into its eyes: your reflection is upside down.               -> Look them in the eye (a Sleuthing die).
//   3. It preys on the sick and the weak.                                 -> Feeding: hidden, it eats the Stranger
//                                                                            nearest it; revealed, it hunts the most
//                                                                            injured.
//   4. It slips back among the people when pressed.                       -> Back into the Crowd (its 6).
//   5. Salt, holy water (and garlic) keep it off.                         -> Weak to salt and holy.
//   (The tik-tik bird's call, softer the nearer it is: saved for a tougher version, designer 2026-12-15.)
//
// The designer's answers (2026-12-15):
//   1. "Why wouldn't players simply take their time to identify all the survivors?" -> feeding with clues: each round
//      it stays hidden it eats the real Stranger nearest itself and grows (+4 health, +1 toughness), and the meal
//      tells the team where it was.
//   2. "Won't this create a huge influx of new survivors?" -> no reward: a Stranger brought to safety is a Live on the
//      tally and never joins the roster (no character is dealt).
//   3. Keep Back into the Crowd. 4. Save the tik-tik call for later.
//
// The rules:
//   The Strangers      at midnight no monster appears: `strangers` (3) Strangers wait in different buildings, one of
//                      them the Aswang (state.mystery.aswang: secret). They are survivors (rescue.js) with no
//                      character: status 'stranger' while they wait.
//   Look them in the   beside a Stranger (yours in tow too), spend a free die of your Sleuthing need (B 4+). A real
//   eye                one is checked and follows you (to the van: a Live). The Aswang is revealed and strikes you
//                      (`unmask`: 2 dice).
//   Take them along    beside a waiting Stranger, unchecked: they follow you (free). If it's the Aswang, at the end of
//                      the round it turns on you from behind (`ambush`: 2 dice + 2), or as soon as it reaches safety.
//   Feeding            each round it stays hidden (after the monsters' turns), it eats the real Stranger nearest
//                      itself (as the crow flies; ties: the earlier one): a Die; +4 health, +1 toughness. The meal is
//                      written down (state.strangerMeals, public) with where everyone stood. With no real Stranger
//                      left it reveals itself where it stands.
//   Revealed           it hunts the most injured (its prey: the sick). Every other Stranger is then known to be real.
//   Back into the      its 6: it slips into the nearest building and becomes a Stranger again, among `fresh` (2) new
//   Crowd              Strangers; the old meals no longer tell anything. Once a night (`slips`); after that its 6 is
//                      a blow (Pursue (6) and Attack (die + 2)), the rest of the card's text.
//
// The numbers sit on the card (`crowd`), so CARD='{"aswang":{"crowd":{"strangers":4}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { generateSurvivor } from './cards/survivors.js';
import { gradeIn } from './stats.js';
import { applyDamage } from './combat.js';
import { tallySurvivor } from './rescue.js';
import { declareIntent } from './monsterTurn.js';

export const CROWD_DEFAULTS = { strangers: 3, fresh: 2, slips: 1, feed: { hp: 4, tough: 1 }, unmask: { dice: 2 }, ambush: { dice: 2, fixed: 2 } };
export const crowdOf = (kind) => (MONSTER_BY_ID[kind]?.crowd ? { ...CROWD_DEFAULTS, ...MONSTER_BY_ID[kind].crowd } : null);
export const hides = (monster) => !!crowdOf(monster?.kind);

export const LOOK_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const lookNeed = (state, pl) => LOOK_NEED[gradeIn(state, pl, 'sleuthing')] ?? 4;

// The Strangers still in play (waiting, or in tow), in the order they were met.
export const strangers = (state) => (state.rescues ?? []).filter((r) => r.stranger && (r.status === 'stranger' || r.status === 'following'));
// The hidden Aswang (secret: state.mystery) and the Stranger it is.
const lurk = (state) => state.mystery?.aswang ?? null;
export const lurking = (state) => !!lurk(state);
export const isLurker = (state, r) => !!r && lurk(state)?.stranger === r.id;

// The town's buildings: one indoor cell list each.
function buildings(board) {
  const seen = new Set(), out = [];
  board.grid.cells.forEach((c, i) => {
    if (c.area !== 'indoor' || c.walkable === false || seen.has(i)) return;
    const cells = [], q = [i];
    seen.add(i);
    for (let n = 0; n < q.length; n++) {
      cells.push(q[n]);
      const { x, y } = board.grid.coords(q[n]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!board.grid.inBounds(x + dx, y + dy)) continue;
        const j = board.grid.index(x + dx, y + dy);
        if (!seen.has(j) && board.grid.cells[j].area === 'indoor' && board.grid.cells[j].walkable !== false) { seen.add(j); q.push(j); }
      }
    }
    out.push(cells);
  });
  return out;
}
// `n` cells in different buildings, none with anyone (or any Stranger) inside, `near` first if given (Back into the
// Crowd: the building nearest it). Spread out: each next one the farthest from those chosen. rnd: (n) => 0..n-1.
function placeCells(state, board, n, rnd, near = -1) {
  const people = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...strangers(state).map((r) => r.cell)]);
  const all = buildings(board);
  const open = all.filter((cells) => !cells.some((c) => people.has(c)));
  const free = all.map((cells) => cells.filter((c) => !people.has(c))).filter((cells) => cells.length);
  const pool = open.length >= n ? open : free;
  const out = [];
  if (near >= 0 && pool.length) {
    const k = pool.reduce((b, cells, j) => (Math.min(...cells.map((c) => cellRange(board.grid, near, c))) < Math.min(...pool[b].map((c) => cellRange(board.grid, near, c))) ? j : b), 0);
    const cells = pool.splice(k, 1)[0];
    out.push(cells.reduce((b, c) => (cellRange(board.grid, near, c) < cellRange(board.grid, near, b) ? c : b)));
  }
  while (out.length < n && pool.length) {
    let k = rnd(pool.length);
    if (out.length) {
      const far = (cells) => Math.min(...out.map((o) => cellRange(board.grid, o, cells[0])));
      k = pool.reduce((b, cells, j) => (far(cells) > far(pool[b]) ? j : b), k);
    }
    const cells = pool.splice(k, 1)[0];
    out.push(cells[rnd(cells.length)]);
  }
  return out;
}
function makeStranger(state, cell, rnd) {
  const c = generateSurvivor(1 + rnd(2 ** 30), 1);
  state.rescues ??= [];
  state.strangerCount = (state.strangerCount ?? 0) + 1;
  const r = { id: `st${state.strangerCount}`, card: 'stranger', stranger: true, name: c.name, short: c.short, model: c.model,
    template: c.template, character: null, status: 'stranger', seat: null, cell };
  state.rescues.push(r);
  return r;
}

// Hide it among `n` new Strangers (plus itself): at midnight, and on Back into the Crowd (near: where it slips in).
export function hide(state, board, monster, n, rnd, ctx, events, near = -1) {
  const cells = placeCells(state, board, n + 1, rnd, near);
  if (!cells.length) return false;
  const k = near >= 0 ? 0 : rnd(cells.length);   // which of them it is (its own building first, if it slipped in)
  const made = cells.map((cell) => makeStranger(state, cell, rnd));
  // (Their ids in a shuffled order, so the numbering tells nothing.)
  const ids = made.map((r) => r.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = rnd(i + 1); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  made.forEach((r, i) => { r.id = ids[i]; });
  state.mystery.aswang = { monster, stranger: made[k].id, since: state.round };
  state.strangerMeals = [];
  monster.intents = null; monster.danger = [];
  ctx.log(state, `${made.length === 1 ? 'A Stranger waits' : `${made.length} Strangers wait`} in the town, begging for help (${made.map((r) => r.name).join(', ')}). One of them is the ${MONSTER_BY_ID[monster.kind].name}.`);
  events.push({ type: 'rescues' });
  return true;
}

const free = (state, board, cell) => {
  const g = board.grid;
  const taken = new Set([...state.players.filter((p) => !p.dead).map((p) => p.pos), ...state.monsters.map((m) => m.pos)]);
  if (!taken.has(cell)) return cell;
  const { x, y } = g.coords(cell);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
    if (!g.inBounds(x + dx, y + dy)) continue;
    const c = g.index(x + dx, y + dy);
    if (g.cells[c].walkable !== false && !taken.has(c)) return c;
  }
  return cell;
};
const rollDice = (ctx, spec) => Array.from({ length: spec.dice ?? 0 }, () => 1 + ctx.randInt(ctx.state, 6)).reduce((a, b) => a + b, 0) + (spec.fixed ?? 0);

// Revealed: out of the crowd and onto the board, where its Stranger stood (beside them, if taken). `strike`: the one it
// turns on (2 dice unmasked, 2 dice + 2 from behind). Every other Stranger is then known to be real.
export function reveal(state, board, ctx, events, { strike = null, how = 'unmask', why = '' } = {}) {
  const a = lurk(state);
  if (!a) return null;
  const r = (state.rescues ?? []).find((x) => x.id === a.stranger);
  const monster = a.monster;
  const name = MONSTER_BY_ID[monster.kind].name;
  delete state.mystery.aswang;
  const at = r ? r.cell : monster.pos;
  if (r) { r.status = 'gone'; events.push({ type: 'rescues', gone: r.id }); }
  for (const x of strangers(state)) x.checked = true;
  monster.pos = free(state, board, at);
  monster.prev = -1;
  state.monsters.unshift(monster);
  ctx.log(state, `${r ? `${r.name} ` : ''}${why || 'turns'}: it was the ${name} all along!`);
  events.push({ type: 'monsterSpawn', id: monster.id, kind: monster.kind, cell: monster.pos });
  if (strike && !strike.dead) {
    const spec = crowdOf(monster.kind)[how];
    applyDamage(state, board, strike, 'P', rollDice(ctx, spec), { log: ctx.log, source: `The ${name}${how === 'ambush' ? ', from behind' : ''}`, monster: true }, events);
  }
  if (state.phase !== 'over') declareIntent(state, board, monster, ctx, events);
  return monster;
}

// Its turn while hidden (monsters.js, after the others): it turns on whoever leads it, or it feeds.
export function hiddenTurn(state, board, ctx, events) {
  const a = lurk(state);
  if (!a || a.monster.hidAgain === state.round) return;
  const me = (state.rescues ?? []).find((x) => x.id === a.stranger);
  if (!me) { reveal(state, board, ctx, events); return; }
  if (me.status === 'following') {
    reveal(state, board, ctx, events, { strike: state.players[me.seat], how: 'ambush', why: `turns on ${state.players[me.seat]?.name}` });
    return;
  }
  const real = strangers(state).filter((r) => r.id !== me.id);
  if (!real.length) { reveal(state, board, ctx, events, { why: 'is the last one left' }); return; }
  const meal = nearestTo(board, me.cell, real);
  const cells = Object.fromEntries(strangers(state).map((r) => [r.id, r.cell]));
  meal.status = 'dead';
  events.push({ type: 'rescues', dead: meal.id });
  tallySurvivor(state, 'die', ctx, events);
  (state.strangerMeals ??= []).push({ round: state.round, eaten: meal.id, cells });
  const f = crowdOf(a.monster.kind).feed;
  a.monster.hp += f.hp; a.monster.maxHp += f.hp;
  a.monster.tough = (a.monster.tough ?? 0) + f.tough;
  a.monster.fed = (a.monster.fed ?? 0) + 1;
  ctx.log(state, `In the dark, ${meal.name} is taken: something was close to them. (Each Stranger it eats, it grows: +${f.hp} health, +${f.tough} toughness.)`);
  if (!strangers(state).some((r) => r.id !== me.id)) reveal(state, board, ctx, events, { why: 'is the last one left' });
}
// The Stranger nearest `cell` (as the crow flies; ties: the one met first).
function nearestTo(board, cell, list) {
  return list.reduce((b, r) => (cellRange(board.grid, cell, r.cell) < cellRange(board.grid, cell, b.cell) ? r : b), list[0]);
}

// Who it could still be, from the meals (what the team can work out; the bots use it): the unchecked Strangers for
// whom, at every meal they were there for, the one eaten was the nearest of the others.
export function suspects(state, board) {
  const all = strangers(state).filter((r) => !r.checked);
  const order = (state.rescues ?? []).map((r) => r.id);
  return all.filter((c) => (state.strangerMeals ?? []).every((m) => {
    if (m.cells[c.id] === undefined) return true;
    const others = Object.keys(m.cells).filter((id) => id !== c.id).sort((x, y) => order.indexOf(x) - order.indexOf(y))
      .map((id) => ({ id, cell: m.cells[id] }));
    return others.length && nearestTo(board, m.cells[c.id], others).id === m.eaten;
  }));
}

// Look them in the eye: the Strangers `pl` could check now (beside them; one in tow is on their space).
export const lookable = (state, board, pl) => strangers(state).filter((r) => !r.checked && cellRange(board.grid, pl.pos, r.cell) <= RANGE.close);
export function lookError(state, board, pl, id, v) {
  const r = lookable(state, board, pl).find((x) => x.id === id);
  if (!r) return 'stand beside a Stranger no one has checked';
  const need = lookNeed(state, pl);
  if (v < need) return `looking them in the eye takes a ${need}+ (Sleuthing)`;
  return null;
}
export function look(state, board, pl, id, ctx, events) {
  const r = (state.rescues ?? []).find((x) => x.id === id);
  if (isLurker(state, r)) return reveal(state, board, ctx, events, { strike: pl, how: 'unmask', why: `looks back at ${pl.name}, and ${pl.name}'s reflection in its eyes hangs upside down` }) && 'revealed';
  r.checked = true;
  if (r.status === 'stranger') Object.assign(r, { status: 'following', seat: pl.seat, cell: pl.pos });
  ctx.log(state, `${pl.name} looks ${r.name} in the eye: frightened, and human. ${r.seat === pl.seat ? `They follow ${pl.name}.` : ''}`.trim());
  events.push({ type: 'rescues' });
  return 'real';
}
// Take them along, unchecked.
export const leadable = (state, board, pl) => strangers(state).filter((r) => r.status === 'stranger' && cellRange(board.grid, pl.pos, r.cell) <= RANGE.close);
export function lead(state, board, pl, id, ctx, events) {
  const r = leadable(state, board, pl).find((x) => x.id === id);
  if (!r) return 'stand beside a waiting Stranger';
  Object.assign(r, { status: 'following', seat: pl.seat, cell: pl.pos });
  ctx.log(state, `${r.name} follows ${pl.name}${r.checked ? '' : ', unchecked'}.`);
  events.push({ type: 'rescues' });
  return null;
}

// Back into the Crowd (its 6): it slips into the nearest building and is a Stranger again among `fresh` new ones.
export function intoCrowd(state, board, monster, ctx, events) {
  const c = crowdOf(monster.kind);
  if (!c || (monster.slipped ?? 0) >= c.slips) return false;   // (once a night: then its 6 is a blow, below on the card)
  const was = monster.pos;
  state.monsters = state.monsters.filter((m) => m !== monster);
  const rnd = (n) => ctx.randInt(state, n);
  ctx.log(state, `The ${MONSTER_BY_ID[monster.kind].name} slips into the nearest building and is gone: back into the crowd.`);
  if (!hide(state, board, monster, c.fresh, rnd, ctx, events, was)) { state.monsters.unshift(monster); return false; }
  monster.hidAgain = state.round;   // (it doesn't feed the round it slips in)
  monster.slipped = (monster.slipped ?? 0) + 1;
  events.push({ type: 'monsterHide', id: monster.id, from: was });
  return true;
}

// The sick: once revealed, it hunts the most injured (ties: all of them).
const hurt = (pl) => Object.values(pl.injuries ?? {}).reduce((a, b) => a + (b | 0), 0);
export function sickPrey(pool) {
  if (!pool.length) return pool;
  const most = Math.max(...pool.map(hurt));
  return pool.filter((pl) => hurt(pl) === most);
}

// The status line (play view): the Strangers, and the meals so far.
export function aswangStatus(state) {
  if (!strangers(state).length && !(state.strangerMeals ?? []).length) return null;
  const s = strangers(state);
  const parts = [];
  if (lurking(state)) parts.push(`Strangers: ${s.map((r) => `${r.name}${r.checked ? ' ✓' : ''}`).join(', ')}`);
  const eaten = (state.strangerMeals ?? []).length;
  if (lurking(state) && eaten) parts.push(`${eaten} taken (each by the one nearest it)`);
  return parts.length ? parts.join(' · ') : null;
}
