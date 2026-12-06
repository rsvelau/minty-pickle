// The Prime Werewolf (designer, 2026-12-06): a ☠ (1 Skull) monster, the Werewolf pushed to extremes.
//
//   Rallying Call   Summon (Malformed Werewolf, 3): a wolf joins the fight at the Investigation marker nearest the Prime
//                   where no summoned wolf already stands; at most 3 summoned wolves at a time (designer). When it
//                   can't (the cap, no free marker, or silenced by its weakness track) it howls instead.
//   Alpha’s Hide    at the end of its turn it heals, unless silver hit it this round.
//   The Pack        each other wolf within 3 spaces adds +1 to the damage of the Prime's attacks.
//   Winning         every monster on the map must die, the summoned wolves too (designer; equipmentPlay.js
//                   checkDefeat already ends the night only when none is left).
// The wolf it summons is named in Rallying Call's text (a Malformed Werewolf, chosen by experiment, 2026-12-06);
// CARD='{"prime-werewolf":{"summons":"Werewolf"}}' tries another in a playtest.
import { MONSTER_CARDS, MONSTER_BY_ID } from './cards/monsters.js';
import { armMonster } from './equipmentPlay.js';
import { cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';

export const PACK_RADIUS = 3;

const kindByName = (name) => MONSTER_CARDS.find((c) => c.name.toLowerCase() === String(name).trim().toLowerCase())?.id ?? null;
const isWolf = (m) => /werewolf/.test(m.kind);
export const summonedBy = (state, monster) => (state.monsters ?? []).filter((m) => m.summonedBy === monster.id);

// The Investigation marker nearest the Prime with no summoned wolf on it (ties: the lowest index).
export function summonCell(state, board, monster) {
  const g = board.grid;
  const taken = new Set((state.monsters ?? []).filter((m) => m.summonedBy !== undefined).map((m) => m.pos));
  let best = -1, bestD = Infinity;
  g.cells.forEach((c, i) => {
    if (c.marker !== 'investigation' || taken.has(i)) return;
    const d = cellRange(g, monster.pos, i);
    if (d < bestD) { best = i; bestD = d; }
  });
  return best;
}

// Why it can't summon now (null: it can).
export function cantSummon(state, board, monster, op) {
  if (monster.callSilenced) return 'silenced';
  if (summonedBy(state, monster).length >= op.cap) return 'cap';
  if (summonCell(state, board, monster) < 0) return 'no marker';
  return null;
}

// Rallying Call. `declare` gives the new wolf its first action (monsterTurn.js declareIntent).
export function summonWolf(state, board, monster, card, op, ctx, events, declare) {
  if (cantSummon(state, board, monster, op)) return null;
  const kind = kindByName(card.summons ?? op.name) ?? 'malformed-werewolf';
  const cell = summonCell(state, board, monster);
  const n = 1 + Math.max(0, ...state.monsters.map((m) => Number(String(m.id).replace(/\D/g, '')) || 0));
  const wolf = { id: `m${n}`, kind, pos: cell, prev: -1, revealed: true, summonedBy: monster.id };
  armMonster(wolf);
  state.monsters.push(wolf);
  const { x, y } = board.grid.coords(cell);
  ctx.log(state, `The ${card.name}'s Rallying Call: a ${MONSTER_BY_ID[kind].name} answers at ${cellLabel(x, y)} (${summonedBy(state, monster).length} of ${op.cap}).`);
  events.push({ type: 'monsterSpawn', id: wolf.id, kind, cell, summoned: monster.id });
  declare(state, board, wolf, ctx, events);
  return wolf;
}

// The Pack: +1 damage for each other wolf within 3 spaces.
export function packBonus(state, board, monster) {
  if (!MONSTER_BY_ID[monster.kind]?.packHunter) return 0;
  return (state.monsters ?? []).filter((m) => m !== monster && isWolf(m) && cellRange(board.grid, monster.pos, m.pos) <= PACK_RADIUS).length;
}

// Alpha’s Hide: the heal at the end of its turn, unless silver hit it this round (0: none).
export function hideHeal(state, monster, card) {
  const hide = card.abilities.find((a) => a.name === 'Alpha’s Hide');
  if (!hide || monster.disabled?.[hide.name]) return 0;
  if (monster.silverRound === state.round) return 0;
  return Number(/Heal \((\d+)\)/.exec(hide.text)?.[1] ?? 0);
}
