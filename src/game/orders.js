// Orders for the companions (designer, 2026-12-22): you play one investigator in detail and tell the bots what to do.
//   search { cell }   search round this space until there is nothing left to find there
//   with   { seat }   stay within a couple of spaces of them (search only what is right there)
//   guard  { seat }   stay near them: fight what comes close, or stand between it and them
//   go     { cell }   walk to that space and wait there
//   attack { }        go for the nearest monster and fight it
//   away   { }        get out of every monster's way, and keep out of it
//   bring  { seat, item | obol }   walk to them and hand over that card (an id) or that Obol (a type)
// An order is kept on the investigator (pl.order) until it is done, can't be done, or is taken back; without one they use
// their own judgement. Staying alive still comes first (bot.js: goals). What became of the last one: pl.orderNote.
// Giving one is free, at any moment, whoever's turn it is. 'control' hands a seat to a player, or back to its bot.
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { isKeepsake } from './quirkRules.js';
import { playerHas } from './cards/quirks.js';
import { cellRange } from './cards/injuries.js';
import { cellLabel } from '../core/state.js';

export const SEARCH_R = 4;         // 'search': how far round the space (as the crow flies; 6 took one of them the whole evening)
export const BRING_ROUNDS = 8;     // 'bring': not there by then, it isn't going to happen
export const ORDER_KINDS = ['search', 'with', 'guard', 'bring', 'go', 'attack', 'away'];

const out = (p) => !p || p.dead || p.escaped || p.dying;
export const inSearch = (grid, order, cell) => cellRange(grid, order.cell, cell) <= SEARCH_R;
// The thing to bring, in their hands: { item } or { obol } (an index), or null.
export function broughtThing(pl, order) {
  if (order.item !== undefined) { const k = pl.inventory.equipment.findIndex((e) => e.id === order.item && !isKeepsake(pl, e)); return k < 0 ? null : { item: k }; }
  const k = playerHas(pl, 'hoarder') ? -1 : pl.inventory.obolcraft.findIndex((o) => o.type === order.obol);
  return k < 0 ? null : { obol: k };
}
export function endOrder(pl, note = '') {
  delete pl.order;
  if (note) pl.orderNote = String(note).slice(0, 80); else delete pl.orderNote;
}
// { type: 'order', to, order: { kind, ... } | null, note? }: an error, or null.
export function giveOrder(state, board, action, { log }) {
  const pl = state.players[action.to];
  if (out(pl)) return 'they can’t take orders';
  const o = action.order;
  if (!o) { endOrder(pl, action.note); if (action.note) log(state, `${pl.name}: ${pl.orderNote}.`); return null; }
  if (!pl.bot) return 'only companions take orders';
  if (!ORDER_KINDS.includes(o.kind)) return 'unknown order';
  const order = { kind: o.kind, round: state.round };
  if (o.kind === 'attack' || o.kind === 'away') {
    if (!state.monsters?.some((m) => m.pos >= 0)) return 'no monster out there yet';
  } else if (o.kind === 'search' || o.kind === 'go') {
    if (!board.grid.cells[o.cell]?.walkable) return 'nobody can stand there';
    order.cell = o.cell;
  } else {
    if (o.seat === pl.seat || out(state.players[o.seat])) return 'choose who to go to';
    order.seat = o.seat;
  }
  if (o.kind === 'bring') {
    if (o.item !== undefined) order.item = String(o.item); else order.obol = String(o.obol);
    if (!broughtThing(pl, order)) return `${pl.name} can’t bring that`;
  }
  endOrder(pl);
  pl.order = order;
  log(state, `${pl.name}: ${orderText(state, order, board.grid)}.`);
  return null;
}
// { type: 'control', of, bot }: a seat changes hands. At least one stays a player's.
export function setControl(state, action, { log }) {
  const pl = state.players[action.of];
  if (!pl) return 'no such investigator';
  if (!!action.bot === !!pl.bot) return 'nothing to change';
  if (action.bot && !state.players.some((p) => p !== pl && !p.bot && !p.dead && !p.escaped)) return 'someone has to stay yours';
  pl.bot = !!action.bot;
  endOrder(pl);
  log(state, pl.bot ? `${pl.name} is on their own again.` : `You take over ${pl.name}.`);
  return null;
}
const thing = (o) => (o.item !== undefined ? EQUIPMENT_BY_ID[o.item]?.name ?? 'that card' : `an ${o.obol[0].toUpperCase()}${o.obol.slice(1)} Obol`);
export function orderText(state, o, grid) {
  const who = state.players[o.seat]?.name;
  if (o.kind === 'search') { const { x, y } = grid.coords(o.cell); return `search around ${cellLabel(x, y)}`; }
  if (o.kind === 'go') { const { x, y } = grid.coords(o.cell); return `go to ${cellLabel(x, y)} and wait`; }
  if (o.kind === 'attack') return 'attack the monster';
  if (o.kind === 'away') return 'get away from the monster';
  return o.kind === 'with' ? `stay with ${who}` : o.kind === 'guard' ? `guard ${who}` : `bring ${thing(o)} to ${who}`;
}
