// The Shambler (designer, 2026-12-02): an Anomaly that takes no actions. It rises at its Lair at midnight and
// chases the nearest investigator (monsterTurn.js chaseTurn); reaching one, or being walked into, Envelops them.
//
//   Enveloped   inside a Shambler (pl.enveloped = its id; monster.inside = [seats]): no damage, carried where it
//               goes, can't move, and Encumbered: one die a turn (combat.js turnLimits). Nothing else can target them.
//   Encumbered  the one-die limit, as at Death's Door but not injured. A status other monsters can use too
//               (pl.encumbered, or implied by being Enveloped).
//   Split       each Shambler keeps its own weakness path: hit by 3 different elements (any hit that counts as a
//               weakness hit, elemental doors included), it releases everyone inside, then splits in two (8 at
//               most). Both are stunned for a turn, then move again from their base speed.
//   Burst       12 turns after midnight (14 with 4 investigators) every Shambler bursts into shimmering, shadowy gas: the investigators win.
//               If every investigator still in the game is Enveloped, the night wins.
//   Growth      every 5 turns it grows a little (monster.grown: how it looks only).
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { armMonster } from './equipmentPlay.js';
import { anyDoor } from './doors.js';
import { edgeKey } from '../core/state.js';

export const isShambler = (monster) => MONSTER_BY_ID[monster?.kind]?.actsBy === 'chase';
// Its numbers; with 4 investigators the card's `fourPlayers.chase` over them (faster, and longer until it bursts).
export function chaseRules(state, monster) {
  const card = MONSTER_BY_ID[monster.kind];
  return (state.config?.players ?? state.players.length) >= 4 ? { ...card.chase, ...card.fourPlayers?.chase } : card.chase;
}
export const shamblers = (state) => (state.monsters ?? []).filter(isShambler);

// Encumbered: one die a turn (Enveloped implies it).
export const encumbered = (pl) => !!pl?.encumbered || pl?.enveloped !== undefined && pl?.enveloped !== null;

// A free investigator on `cell` is Enveloped by `monster`.
export function envelop(state, monster, pl, ctx, events) {
  if (pl.enveloped || pl.dead || pl.dying || pl.escaped) return false;
  pl.enveloped = monster.id;
  pl.pos = monster.pos;
  (monster.inside ??= []).push(pl.seat);
  ctx.log(state, `The Shambler Envelops ${pl.name}: no harm done, but they are trapped inside it, Encumbered (one die a turn), until it is split open.`);
  events.push({ type: 'enveloped', seat: pl.seat, id: monster.id, cell: monster.pos });
  return true;
}

// Where someone let out of a Shambler lands: a free space next to it they could step to, outdoors or by a door
// first (so they aren't trapped in a corner), no other Shambler on it, each on their own space where there's room.
function releaseCells(state, board, from, n) {
  const g = board.grid;
  const { x, y } = g.coords(from);
  const taken = new Set(shamblers(state).map((m) => m.pos));
  const opts = [];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!g.inBounds(x + dx, y + dy) || !g.canStep(x, y, dx, dy)) continue;
    const j = g.index(x + dx, y + dy);
    const c = g.cells[j];
    if (!c.walkable || taken.has(j)) continue;
    const { x: jx, y: jy } = g.coords(j);
    const door = [edgeKey('v', jx, jy), edgeKey('v', jx + 1, jy), edgeKey('h', jx, jy), edgeKey('h', jx, jy + 1)].some((k) => anyDoor(g.edgeAt(k)));
    opts.push({ j, score: (c.area !== 'indoor' ? 2 : 0) + (door ? 1 : 0) });
  }
  opts.sort((a, b) => b.score - a.score || a.j - b.j);
  return Array.from({ length: n }, (_, k) => (opts.length ? opts[Math.min(k, opts.length - 1)].j : from));
}

// Let everyone out of a Shambler, onto the spaces beside it. Returns them.
export function releaseAll(state, board, monster, ctx, events) {
  const out = (monster.inside ?? []).map((s) => state.players[s]).filter(Boolean);
  monster.inside = [];
  const cells = releaseCells(state, board, monster.pos, out.length);
  out.forEach((pl, k) => {
    pl.enveloped = null;
    const to = cells[k];
    events.push({ type: 'step', seat: pl.seat, from: pl.pos, to, pulled: true });
    pl.pos = to;
    events.push({ type: 'released', seat: pl.seat, id: monster.id, cell: to });
  });
  if (out.length) ctx.log(state, `The Shambler lets ${out.map((p) => p.name).join(' and ')} go: ${out.length === 1 ? 'they stumble' : 'they stumble'} out beside it.`);
  return out;
}

// A weakness hit of `kind` on a Shambler (equipmentPlay.js weaknessHit): its own path of elements. The third
// different one releases everyone inside and splits it. Returns lines for the log.
export function shamblerHit(state, board, monster, kind, ctx, events) {
  const rules = chaseRules(state, monster);
  monster.elementsHit ??= [];
  if (!kind) return [];
  if (monster.elementsHit.includes(kind)) return [`${DAMAGE_KINDS[kind]?.label ?? kind} again: it needs a different element (${monster.elementsHit.length}/${rules.splitAt})`];
  monster.elementsHit.push(kind);
  const n = monster.elementsHit.length;
  events.push({ type: 'weakness', id: monster.id, text: `${DAMAGE_KINDS[kind]?.label ?? kind} (${n}/${rules.splitAt})`, hits: n });
  if (n < rules.splitAt) return [`${DAMAGE_KINDS[kind]?.label ?? kind}: ${n} of ${rules.splitAt} different elements`];
  split(state, board, monster, ctx, events);
  return [`a third element: it releases everyone inside and splits`];
}

function split(state, board, monster, ctx, events) {
  const rules = chaseRules(state, monster);
  releaseAll(state, board, monster, ctx, events);
  monster.elementsHit = [];
  monster.speed = rules.start;
  monster.stunned = true;
  monster.intents = [];
  monster.danger = [];
  if (shamblers(state).length >= rules.cap) {
    ctx.log(state, `The Shambler shudders but can't divide any further (${rules.cap} of them already). It is stunned for a turn.`);
    return null;
  }
  const n = 1 + Math.max(0, ...state.monsters.map((m) => Number(String(m.id).replace(/\D/g, '')) || 0));
  const copy = { id: `m${n}`, kind: monster.kind, pos: monster.pos, prev: -1, revealed: true };
  armMonster(copy);
  Object.assign(copy, { speed: rules.start, stunned: true, elementsHit: [], inside: [], grown: monster.grown ?? 0, intents: [], danger: [] });
  // The copy oozes onto a space beside it where there is one.
  const [beside] = releaseCells(state, board, monster.pos, 1);
  copy.pos = beside;
  state.monsters.push(copy);
  ctx.log(state, `The Shambler splits in two! Both halves are stunned for a turn, then come on again from ${rules.start} spaces.`);
  events.push({ type: 'monsterSpawn', id: copy.id, kind: copy.kind, cell: copy.pos, split: monster.id });
  return copy;
}

// Has everyone still in the game been Enveloped? Then the night wins.
export function checkAllEnveloped(state, ctx, events) {
  if (state.phase === 'over' || !shamblers(state).length) return false;
  const left = state.players.filter((p) => !p.dead && !p.escaped);
  if (!left.length || !left.every((p) => p.enveloped)) return false;
  state.phase = 'over';
  state.ended = true;
  state.allEnveloped = true;
  ctx.log(state, 'Every investigator has been Enveloped. The Shambler drifts on into the dark with all of them inside. The night wins.');
  events.push({ type: 'gameOver', allEnveloped: true });
  return true;
}

// A new turn after midnight (carePackage.js nightTurn): `n` turns since midnight. Every 5, the Shamblers grow;
// after the 20th, they burst and the investigators win. Returns true if the game ended.
export function shamblerNight(state, board, n, ctx, events) {
  const list = shamblers(state);
  if (!list.length || n === null) return false;
  const rules = chaseRules(state, list[0]);
  const grown = Math.floor(n / rules.growEvery);
  for (const m of list) if ((m.grown ?? 0) !== grown) {
    m.grown = grown;
    if (n < rules.burstAfter) { ctx.log(state, `The Shambler${list.length > 1 ? 's swell' : ' swells'}, bigger than before.`); events.push({ type: 'monsterGrow', id: m.id, grown }); }
  }
  if (n < rules.burstAfter) return false;
  for (const m of list) releaseAll(state, board, m, ctx, events);
  for (const m of list) events.push({ type: 'monsterDefeated', id: m.id, kind: m.kind, burst: true });
  state.monsters = state.monsters.filter((m) => !isShambler(m));
  state.won = true;
  state.ended = true;
  state.phase = 'over';
  ctx.log(state, `${rules.burstAfter} turns after midnight the Shambler${list.length > 1 ? 's burst' : ' bursts'} into a shimmering, shadowy gas and ${list.length > 1 ? 'are' : 'is'} gone. The investigators survive the night and win.`);
  events.push({ type: 'won' });
  return true;
}
