// Facing (designer, 2026-12-15): a monster that looks one way. Shared by the Pontianak (her weak spot is behind her)
// and the Jiangshi (its talisman goes on its forehead, in front). The card says which: `facing: 'behind'` or
// `facing: 'front'`, the side its objective is done from.
//
// The rules:
//   It faces the investigator it hunts: as it rolls for the next round (declareIntent), it turns to the one its
//   Pursue would go for, and it keeps facing that way through the investigators' turns. As it strikes, it turns to the
//   one it strikes.
//   It strikes only what is in front of it: a space whose offset from it points the way it faces (the half of the
//   board ahead of it; a space straight beside it, or behind, is out of reach of its blows). Its own space counts as
//   in front (2026-12-15: an investigator standing on it was out of reach of every blow, all night).
//   One of four ways (north, east, south, west): toward the one it hunts along the longer axis; a diagonal keeps the
//   way it already faced, if that's one of the two, else east or west.
//   Directly behind it / in front of it: the one space next to it that way, open to it (no wall between). The seal
//   (below) goes on from directly in front (the Jiangshi), or from behind: any of the three spaces at its back.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';

export const facingSide = (monster) => MONSTER_BY_ID[monster?.kind]?.facing ?? null;
export const faces = (monster) => !!facingSide(monster);

const sign = (n) => (n > 0 ? 1 : n < 0 ? -1 : 0);

// Turn `monster` toward `cell`. Returns its facing [dx, dy].
export function faceToward(board, monster, cell) {
  if (!faces(monster) || cell < 0 || monster.pos < 0 || cell === monster.pos) return monster.facing ?? [1, 0];
  const g = board.grid;
  const p = g.coords(monster.pos), q = g.coords(cell);
  const dx = q.x - p.x, dy = q.y - p.y;
  const was = monster.facing;
  let f;
  if (Math.abs(dx) > Math.abs(dy)) f = [sign(dx), 0];
  else if (Math.abs(dy) > Math.abs(dx)) f = [0, sign(dy)];
  else if (was && ((was[0] && was[0] === sign(dx)) || (was[1] && was[1] === sign(dy)))) f = was;
  else f = [sign(dx), 0];
  monster.facing = f;
  return f;
}

// Is `cell` in front of it (the half of the board it faces)? Its own space counts: whoever stands there is in reach.
export function inFront(board, monster, cell) {
  if (!faces(monster) || cell === monster.pos) return true;
  const f = monster.facing ?? [1, 0];
  const g = board.grid;
  const p = g.coords(monster.pos), q = g.coords(cell);
  return (q.x - p.x) * f[0] + (q.y - p.y) * f[1] > 0;
}

// The space directly in front of it (side 'front') or behind it ('behind'), if it's on the board, walkable and open
// to it (no wall between); else -1.
export function sideCell(board, monster, side) {
  if (!faces(monster) || monster.pos < 0) return -1;
  const f = monster.facing ?? [1, 0];
  const s = side === 'behind' ? -1 : 1;
  const g = board.grid;
  const p = g.coords(monster.pos);
  const x = p.x + s * f[0], y = p.y + s * f[1];
  if (!g.inBounds(x, y)) return -1;
  const c = g.index(x, y);
  if (!g.cells[c].walkable || !g.canStep(p.x, p.y, x - p.x, y - p.y)) return -1;
  return c;
}

// The spaces its objective is done from. In front (the Jiangshi's forehead): the one space directly in front. Behind
// (the Pontianak's nape): any of the three spaces at her back, open to her (2026-12-15: built as only the space
// directly behind, a Pontianak with her back to a wall was safe all night; all-SS teams lost a third of their nights).
export function objectiveCells(board, monster) {
  if (monster?.pos >= 0 && MONSTER_BY_ID[monster.kind]?.seal?.from === 'beside') return besideCells(board, monster);
  if (!faces(monster) || monster.pos < 0) return [];
  if (facingSide(monster) !== 'behind') { const c = sideCell(board, monster, 'front'); return c >= 0 ? [c] : []; }
  const f = monster.facing ?? [1, 0];
  const g = board.grid;
  const p = g.coords(monster.pos);
  const bx = -f[0], by = -f[1];   // straight back
  const out = [];
  for (const k of [-1, 0, 1]) {
    const dx = bx + (bx ? 0 : k), dy = by + (by ? 0 : k);
    const x = p.x + dx, y = p.y + dy;
    if (!g.inBounds(x, y) || !g.cells[g.index(x, y)].walkable) continue;
    // Open to her: one orthogonal step, or a diagonal by either way round without a wall.
    const ok = !dx || !dy ? g.canStep(p.x, p.y, dx, dy)
      : (g.canStep(p.x, p.y, dx, 0) && g.canStep(p.x + dx, p.y, 0, dy)) || (g.canStep(p.x, p.y, 0, dy) && g.canStep(p.x, p.y + dy, dx, 0));
    if (ok) out.push(g.index(x, y));
  }
  return out;
}
// The Kelpie's bridle (kelpie.js; seal.from 'beside'): its own space and every walkable space beside it, open to it.
function besideCells(board, monster) {
  const g = board.grid;
  const p = g.coords(monster.pos);
  const out = [monster.pos];
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = p.x + dx, y = p.y + dy;
    if (!g.inBounds(x, y) || !g.cells[g.index(x, y)].walkable) continue;
    const ok = !dx || !dy ? g.canStep(p.x, p.y, dx, dy)
      : (g.canStep(p.x, p.y, dx, 0) && g.canStep(p.x + dx, p.y, 0, dy)) || (g.canStep(p.x, p.y, 0, dy) && g.canStep(p.x, p.y + dy, dx, 0));
    if (ok) out.push(g.index(x, y));
  }
  return out;
}
export const objectiveCell = (board, monster) => objectiveCells(board, monster)[0] ?? -1;

// For the log and the monster row: "facing east".
const NAMES = { '1,0': 'east', '-1,0': 'west', '0,1': 'south', '0,-1': 'north' };
export const facingName = (monster) => NAMES[(monster?.facing ?? [1, 0]).join(',')] ?? 'east';

// --- The seal: the objective done from that space --------------------------------------------------------------
// The card's `seal`: { item, mark?, min, verb }. The Pontianak: an iron nail, driven in from behind her (any of the
// three spaces at her back) with a free die of 4+. The Jiangshi: the yellow paper, written at the Church (mark 'written'), stuck on from directly in
// front of it with a free die of 5+ (min: 5 on its card; 2026-12-15: with a 4+ it played as a ★, all-D 78%). Either, done, is the objective (no health to wear down). It holds only from
// FINISH_AFTER rounds after it rises (equipmentPlay.js finishOpen), as the Banshee's grave.
export const SEAL_MIN = 4;
export const sealOf = (monster) => {
  const s = MONSTER_BY_ID[monster?.kind]?.seal;
  return s ? { min: SEAL_MIN, ...s } : null;
};
// What `pl` carries that seals `monster` (the nail; the written paper), or null.
export function sealItem(pl, monster) {
  const s = sealOf(monster);
  if (!s) return null;
  return (pl.carry ?? []).find((c) => c.item === s.item && (!s.mark || c[s.mark])) ?? null;
}
// The facing monster on the board that `pl` holds the seal for, or null.
export const sealTarget = (state, pl) => (state.monsters ?? []).find((m) => m.pos >= 0 && sealItem(pl, m)) ?? null;
// Why `pl` can't seal it from where they stand (no die checked), or '' if they can.
export function sealWhere(board, pl, monster) {
  const at = objectiveCells(board, monster);
  const name = MONSTER_BY_ID[monster.kind].name;
  if (sealOf(monster)?.from === 'beside') {
    // Stuck Fast to its hide (kelpie.js), your hands aren't free to slip the bridle on.
    if (pl.stuck === monster.id) return `you are stuck fast to the ${name}: pull free first`;
    return at.includes(pl.pos) ? '' : `stand beside the ${name}`;
  }
  const side = facingSide(monster) === 'behind' ? 'behind' : 'directly in front of';
  if (!at.length) return `no open space ${side} the ${name} (it faces ${facingName(monster)})`;
  if (!at.includes(pl.pos)) return `stand ${side} the ${name} (it faces ${facingName(monster)})`;
  return '';
}
// `pl` seals it: the item is used up. A line for the log.
export function sealIt(state, monster, pl) {
  const s = sealOf(monster);
  const k = (pl.carry ?? []).indexOf(sealItem(pl, monster));
  if (k >= 0) pl.carry.splice(k, 1);
  monster.sealed = true;
  return `${pl.name} ${s.verb}`;
}
