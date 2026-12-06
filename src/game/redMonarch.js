// The Red Monarch (designer, 2026-12-06): the king of the redcaps, the Redcap's expert level.
//
//   Blood-Soaked Crown  a redcap dies if its cap dries. At the end of its turn: if it drew blood this turn (someone
//                       was hurt or killed by it), it heals 2; if not, the crown dries and it loses 3.
//   Muster the Court    Summon (Goblin, 2): Goblins at the nearest Investigation marker with no summoned monster on it
//                       (primeWerewolf.js summonWolf); when none can come, the court jeers (an Area Attack).
//   The court's flight  (designer) once the Monarch falls the win is secured; its Goblins at once flee for the edge of
//                       the map, where they Retreat: two turns later they are gone. Each Goblin that escapes steals
//                       5 Obols from the bonus loot (profile.js finishGame). The night ends when none is left.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { cellLabel } from '../core/state.js';

export const CROWN_HEAL = 2;
export const CROWN_DRY = 3;
export const FLEE_SPEED = 6;
export const RETREAT_TURNS = 2;
export const STOLEN_PER_GOBLIN = 5;

// How hurt the team is (injury tiers and the dead): to tell whether a turn drew blood.
export const hurtScore = (state) => state.players.reduce((n, pl) => n + (pl.dead ? 100 : 0)
  + Object.values(pl.injuries ?? {}).reduce((t, v) => t + (v | 0), 0), 0);

// At the start of its turn (monsterTurn.js executeIntent).
export function crownMark(state, monster) {
  if (MONSTER_BY_ID[monster.kind]?.bloodCrown) monster.crownMark = hurtScore(state);
}

// At the end of its turn: heal, or dry. `strike` takes health off ignoring toughness (equipmentPlay.js strikeMonster).
export function crownTurnEnd(state, board, monster, card, ctx, events, { heal, strike }) {
  if (!card.bloodCrown || monster.crownMark === undefined) return;
  const drew = hurtScore(state) > monster.crownMark;
  delete monster.crownMark;
  if (monster.disabled?.['Blood-Soaked Crown']) return;
  if (drew) {
    ctx.log(state, `The ${card.name}'s crown drinks the blood it drew.`);
    heal(CROWN_HEAL);
  } else {
    ctx.log(state, `The ${card.name} drew no blood: its crown dries, and it withers.`);
    strike(CROWN_DRY);
  }
}

// The Monarch has fallen: the win is secured, and its court runs for the edge of the map.
export function courtFlees(state, monster, ctx) {
  const court = (state.monsters ?? []).filter((m) => m.summonedBy === monster.id && !m.fleeing);
  if (!MONSTER_BY_ID[monster.kind]?.bloodCrown) return 0;
  state.secured = true;
  for (const g of court) { g.fleeing = true; g.intents = []; g.danger = []; }
  if (court.length) ctx.log(state, `The win is secured. The ${court.length === 1 ? 'Goblin flees' : `${court.length} Goblins flee`} for the edge of town: each one that gets away steals ${STOLEN_PER_GOBLIN} Obols from the bonus loot.`);
  return court.length;
}

// The edge of the map: walkable spaces on its border.
export function edgeCells(board) {
  const g = board.grid;
  const out = [];
  g.cells.forEach((c, i) => {
    const { x, y } = g.coords(i);
    if (c.walkable !== false && (x === 0 || y === 0 || x === g.cols - 1 || y === g.rows - 1)) out.push(i);
  });
  return out;
}

// The shortest walk to the edge (`canWalk(from, to)`: monsterTurn.js), or null.
function pathToEdge(board, from, canWalk) {
  const g = board.grid;
  const edge = new Set(edgeCells(board));
  if (edge.has(from)) return [from];
  const prev = new Map([[from, -1]]);
  const queue = [from];
  while (queue.length) {
    const c = queue.shift();
    const { x, y } = g.coords(c);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!g.inBounds(x + dx, y + dy)) continue;
      const n = g.index(x + dx, y + dy);
      if (prev.has(n) || !canWalk(c, n)) continue;
      prev.set(n, c);
      if (edge.has(n)) {
        const path = [n];
        for (let p = c; p !== -1; p = prev.get(p)) path.unshift(p);
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

// A fleeing Goblin's turn: run for the edge; there, Retreat, and two turns later it is gone.
// Returns true when it got away (it is off the board).
export function fleeTurn(state, board, monster, card, ctx, events, canWalk) {
  const { x, y } = board.grid.coords(monster.pos);
  if (monster.retreatLeft !== undefined) {
    monster.retreatLeft--;
    if (monster.retreatLeft > 0) { ctx.log(state, `The ${card.name} at ${cellLabel(x, y)} is slipping away (${monster.retreatLeft} more turn).`); return false; }
    state.monsters = state.monsters.filter((m) => m !== monster);
    state.goblinsEscaped = (state.goblinsEscaped ?? 0) + 1;
    ctx.log(state, `The ${card.name} gets away with ${STOLEN_PER_GOBLIN} Obols of the bonus loot.`);
    events.push({ type: 'monsterDefeated', id: monster.id, kind: monster.kind, escaped: true });
    return true;
  }
  const path = pathToEdge(board, monster.pos, canWalk) ?? [monster.pos];
  for (const to of path.slice(1, 1 + FLEE_SPEED)) {
    events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to });
    monster.prev = monster.pos;
    monster.pos = to;
  }
  const at = board.grid.coords(monster.pos);
  if (path.length <= 1 + FLEE_SPEED) {
    monster.retreatLeft = RETREAT_TURNS;
    ctx.log(state, `The ${card.name} reaches the edge of town at ${cellLabel(at.x, at.y)} and Retreats: in ${RETREAT_TURNS} turns it is gone.`);
  } else ctx.log(state, `The ${card.name} flees to ${cellLabel(at.x, at.y)}.`);
  return false;
}

// The Obols the court stole from the bonus loot.
export const stolenObols = (state) => (state?.goblinsEscaped ?? 0) * STOLEN_PER_GOBLIN;
