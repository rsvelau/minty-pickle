// Summoned raiders (docs/ATTACK_TIERS_SPEC.md §5-6; designer, 2026-12-10).
//
// A Savage or Devastating Attack Obol (attackTiers.js), after its damage, raises a raider on the investigator's cell:
//   Savage       from the ★1 raiders        (cards/monsters.js `raider: true`, stars 1)
//   Devastating  from the ★3–4 raiders      (stars 3 or 4)
// Which one, within the pool: the secret monster's own family variant if the pool has one (cards/monsters.js
// `family`), else one whose Attack type matches the secret monster's, else any (the game's seeded dice).
//
// They are minions (monster.minion): revealed, they hunt the team at once, even before midnight, and act in the
// monster phase like any monster. They must die: the night isn't won while one lives (equipmentPlay.js win). They
// don't count toward the objective, don't rise or move the hidden monster, and summon nothing themselves (they are
// plain-kill raider cards). Once the real monster is dead, nothing more rises.
//
// A speed bump, not a sideshow: each minion's turn is one log line (monsters.js monstersAct), and the view gives
// them no camera pans or reveal cards (events carry `minion: true`).
// Leak, accepted (designer): a family-matched minion hints at the family (a Goblin: the redcap family). The Casebook
// doesn't use it; the players may.
import { MONSTER_CARDS, MONSTER_BY_ID } from './cards/monsters.js';
import { armMonster } from './equipmentPlay.js';
import { declareIntent } from './monsterTurn.js';
import { cellLabel } from '../core/state.js';

export const isMinion = (m) => !!m?.minion;
export const minionsLeft = (state) => (state.monsters ?? []).filter(isMinion);
// The hunted monster on the board (not a minion), or null: the one the objective and the Events mean.
export const huntedMonster = (state) => (state.monsters ?? []).find((m) => !isMinion(m) && MONSTER_BY_ID[m.kind]) ?? null;

// The pool for a tier: ★1 raiders for Savage, ★3–4 for Devastating.
export function raiderPool(tier) {
  if (tier === 'savage') return MONSTER_CARDS.filter((c) => c.raider && c.stars === 1);
  if (tier === 'devastating') return MONSTER_CARDS.filter((c) => c.raider && (c.stars === 3 || c.stars === 4));
  return [];
}

// Which raider answers (spec §5 Matching). `randInt(n)`: the game's seeded dice (used only for a tie).
export function chooseRaider(tier, secretId, randInt) {
  const pool = raiderPool(tier);
  if (!pool.length) return null;
  const secret = MONSTER_BY_ID[secretId];
  const kin = secret?.family ? pool.filter((c) => c.family === secret.family) : [];
  const typed = pool.filter((c) => c.evidence.attack === secret?.evidence.attack);
  const from = kin.length ? kin : typed.length ? typed : pool;
  return from.length === 1 ? from[0].id : from[randInt(from.length)].id;
}

// Is the real monster already dead (the night only waits on its minions)?
export const bossDown = (state) => !!state.bossDown || !!state.won;

// Where a minion rises: the investigator's own cell, or if that can't hold it the nearest free walkable one.
function riseCell(state, board, cell) {
  const g = board.grid;
  const free = (i) => g.cells[i]?.walkable !== false && !(state.monsters ?? []).some((m) => m.pos === i);
  if (free(cell)) return cell;
  const { x, y } = g.coords(cell);
  const f = g.moveField(x, y, { keys: false });
  let best = -1;
  for (let i = 0; i < g.cells.length; i++) {
    if (f.dist[i] < 0 || !free(i)) continue;
    if (best < 0 || f.dist[i] < f.dist[best]) best = i;
  }
  return best >= 0 ? best : cell;
}

// The Savage / Devastating summon, after the damage. ctx: { state, board, log, randInt, random }. Returns the minion.
export function summonMinion(state, board, tier, cell, ctx, events) {
  if (tier !== 'savage' && tier !== 'devastating') return null;
  const secret = state.mystery?.monster;
  if (!secret || bossDown(state)) return null;
  const kind = chooseRaider(tier, secret, (n) => ctx.randInt(state, n));
  if (!kind) return null;
  const pos = riseCell(state, board, cell);
  const n = 1 + Math.max(0, ...(state.monsters ?? []).map((m) => Number(String(m.id).replace(/\D/g, '')) || 0));
  const m = { id: `s${n}`, kind, pos, prev: -1, revealed: true, minion: true, tier };
  armMonster(m);
  (state.monsters ??= []).push(m);
  const { x, y } = board.grid.coords(pos);
  const pl = state.players[state.cur];
  ctx.log(state, `A ${MONSTER_BY_ID[kind].name} rises ${pos === cell ? `beside ${pl?.name ?? 'them'}` : `at ${cellLabel(x, y)}`}. It must die before the night can be won.`);
  events.push({ type: 'monsterSpawn', id: m.id, kind, cell: pos, minion: true, tier });
  declareIntent(state, board, m, { ...ctx, log: () => {} }, events);   // its first move, quietly (its danger shows)
  return m;
}
