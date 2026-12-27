// Orders for the companions, on screen (rules: game/orders.js; designer, 2026-12-22: play one investigator in detail and
// tell the others what to do). The team strip's names open this small sheet, at any moment, their turn or yours: who
// (one of them, or everyone), then what. "Search here" asks for a space: tap the board. Their order shows on the strip.
// Not in the tutorial (no companions there) nor online (server/room.js refuses orders).
import { callName } from './names.js';
import { $ } from '../app/dom.js';
import { grid, ui } from '../app/config.js';
import { play, startCellPick, endCellPick, cellPicking } from './playView.js';
import { onlineGame, botUpdate } from './bots.js';
import { tapGo, reachNow } from './tapMove.js';
import { EQUIPMENT_BY_ID } from '../game/cards/equipment.js';
import { OBOLS } from './play.js';
import { obolHTML } from './panels.js';
import { toast } from '../app/files.js';
import { cellLabel } from '../core/state.js';
import { isKeepsake } from '../game/quirkRules.js';
import { playerHas } from '../game/cards/quirks.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const st = () => play?.session?.state ?? null;
const up = (p) => !!p && !p.dead && !p.escaped && !p.dying;
const crew = (s) => s.players.filter((p) => p.bot && up(p));
export const ordersOn = (s = st()) => !!s && !s.tutorial && s.phase !== 'over' && s.phase !== 'nostart' && s.phase !== 'scouting' && !onlineGame() && s.players.length > 1 && ((s.config.bots | 0) > 0 || s.players.some((p) => p.bot));
// Who the companions follow: the player's investigator whose turn it is, or had the turn last.
let leadSeat = -1;
function lead(s) {
  if (up(s.players[s.cur]) && !s.players[s.cur].bot) leadSeat = s.cur;
  if (!up(s.players[leadSeat]) || s.players[leadSeat].bot) leadSeat = s.players.find((p) => !p.bot && up(p))?.seat ?? -1;
  return s.players[leadSeat] ?? null;
}
export const ORDER_ICONS = { search: '🔎', with: '👣', guard: '🛡', bring: '🎒' };
// On the strip: what they were told, in a word or two ('' without an order).
export function orderChip(s, p) {
  const o = p.order;
  if (!o || !up(p)) return '';
  let word = s.players[o.seat]?.name ?? '';
  if (o.kind === 'search') { const { x, y } = grid.coords(o.cell); word = cellLabel(x, y); }
  if (o.kind === 'bring') word = o.item !== undefined ? EQUIPMENT_BY_ID[o.item]?.name ?? '' : OBOLS[o.obol]?.label ?? '';
  return `<span class="ts-order" title="${esc({ search: 'Searching around', with: 'Staying with', guard: 'Guarding', bring: 'Bringing' }[o.kind])} ${esc(word)}">${ORDER_ICONS[o.kind]} ${esc(word)}</span>`;
}

let who = 'all', bringing = false, open = false;
const send = (a) => { const r = play.session.dispatch({ ...a, seat: undefined }); if (!r.ok) toast(r.error); return r.ok; };
const chosen = (s) => (who === 'all' ? crew(s) : [s.players[who]].filter(up));
function give(order) {
  const s = st();
  let ok = 0;
  for (const p of chosen(s)) if (send({ type: 'order', to: p.seat, order })) ok++;
  if (ok) closeOrders();
}
// A companion's space, when it's one you can walk to right now, or -1: their sheet offers "Move here" (designer,
// 2026-12-26: always while it's in reach, however the sheet was opened).
const walkCell = (p) => (p?.bot && up(p) && (reachNow()?.field.get(p.pos)?.cost ?? 0) > 0 ? p.pos : -1);
export function openOrders(seat = null) {
  const s = st();
  if (!ordersOn(s) || cellPicking()) return;
  who = seat !== null && up(s.players[seat]) ? seat : crew(s).length === 1 ? crew(s)[0].seat : 'all';
  bringing = false; open = true;
  renderOrders();
}
// A companion tapped on the board, from above: their orders. True if there was one there.
export function tapCompanion(cell) {
  const s = st(), p = ordersOn(s) && play.topOn() ? s.players.find((x) => x.bot && up(x) && x.pos === cell) : null;
  if (!p) return false;
  openOrders(p.seat);
  return true;
}
export function closeOrders() { open = false; renderOrders(); }
export const ordersOpen = () => open;

function pickSearch() {
  const s = st(), seats = chosen(s).map((p) => p.seat);
  const name = seats.length === 1 ? s.players[seats[0]].name : 'everyone';
  closeOrders();
  const cells = grid.cells.map((c, i) => (c.walkable ? i : -1)).filter((i) => i >= 0);
  play.overheadAll(true);   // (from above: the whole board)
  startCellPick({ cells, label: `Where should ${name} search?`, quiet: true, always: true, onCancel: () => play.overheadAll(false), onPick: (cell) => {
    endCellPick(); play.overheadAll(false);
    for (const to of seats) send({ type: 'order', to, order: { kind: 'search', cell } });
  } });
}

export function renderOrders() {
  const el = $('#orderSheet'), s = st();
  if (!el) return;
  if (open && (!ordersOn(s) || ui.tool !== 'play')) open = false;
  document.body.classList.toggle('orders-open', open);
  el.hidden = !open;
  if (!open) return;
  if (who !== 'all' && !up(s.players[who])) who = 'all';
  const me = lead(s), p = who === 'all' ? null : s.players[who], bots = crew(s);
  const tabs = [...(bots.length > 1 ? [`<button type="button" data-who="all" class="${who === 'all' ? 'on' : ''}">Everyone</button>`] : []),
    ...s.players.filter((x) => up(x) && (x.bot || s.players.filter((y) => !y.bot && up(y)).length > 1)).map((x) => `<button type="button" data-who="${x.seat}" class="${x.seat === who ? 'on' : ''}" style="--c:${x.colour}">${esc(callName(s, x))}</button>`)].join('');
  let body;
  if (p && !p.bot) body = `<p class="or-now">You play ${esc(p.name)}.</p><button type="button" data-bot>🤖 Let them act on their own</button>`;
  else if (bringing && p) {
    const cards = [...new Set(p.inventory.equipment.filter((e) => !isKeepsake(p, e)).map((e) => e.id))];
    const obols = playerHas(p, 'hoarder') ? [] : [...new Set(p.inventory.obolcraft.map((o) => o.type))];
    body = `<p class="or-now">Bring ${esc(me?.name ?? '')}…</p><div class="or-list">${cards.map((id) => `<button type="button" data-item="${esc(id)}">🎒 ${esc(EQUIPMENT_BY_ID[id]?.name ?? id)}</button>`).join('')}` +
      `${obols.map((t) => `<button type="button" data-obol="${esc(t)}">${obolHTML(t)} ${esc(OBOLS[t]?.label ?? t)} Obol</button>`).join('')}</div>` +
      `${cards.length + obols.length ? '' : `<p class="or-now">${esc(p.name)} has nothing to hand over.</p>`}<button type="button" class="ghost" data-back>Back</button>`;
  } else {
    const now = p ? (p.order ? `Now: ${orderChip(s, p)}` : `Now: their own call${p.orderNote ? ` <small>(${esc(p.orderNote)})</small>` : ''}`) : bots.length ? 'Tell all of them at once.' : 'You play everyone now. Pick someone to hand back.';
    const none = who === 'all' && !bots.length;
    const any = chosen(s).some((x) => x.order);
    const my = me?.name ?? 'you';
    body = `<p class="or-now">${now}</p>${walkCell(p) >= 0 ? '<button type="button" class="or-walk" data-walk>🚶 Move here</button>' : ''}<div class="or-grid">` +
      `<button type="button" data-kind="search" ${none ? 'disabled' : ''}><b>🔎 Search here</b><small>Pick a space on the board</small></button>` +
      `<button type="button" data-kind="with" ${me && !none ? '' : 'disabled'}><b>👣 Stay with me</b><small>Beside ${esc(my)}, wherever you go</small></button>` +
      `<button type="button" data-kind="guard" ${me && !none ? '' : 'disabled'}><b>🛡 Guard me</b><small>Fight what comes near ${esc(my)}</small></button>` +
      (p ? `<button type="button" data-kind="bring" ${me ? '' : 'disabled'}><b>🎒 Bring me…</b><small>A card or an Obol of theirs</small></button>` : '') +
      `</div><div class="or-foot"><button type="button" class="ghost" data-free ${any ? '' : 'disabled'}>✋ Your own call</button>${p ? `<button type="button" class="ghost" data-take>🎮 Play ${esc(p.name)} myself</button>` : ''}</div>`;
  }
  const html = `<div class="or-head"><div class="or-tabs" role="tablist">${tabs}</div><button type="button" class="or-close" data-x aria-label="Close">✕</button></div>${body}`;
  if (renderOrders.html === html && el.childElementCount) return;   // (nothing new: leave the buttons under the finger)
  renderOrders.html = html;
  el.innerHTML = html;
  const strip = $('#teamStrip').getBoundingClientRect();   // right under the strip
  el.style.top = `${Math.round(strip.bottom + 6)}px`;
}
export function initOrders() {
  $('#teamStrip')?.addEventListener('click', (e) => {
    const row = e.target.closest('[data-seat], [data-orders]');
    if (!row || !ordersOn()) return;
    const seat = row.dataset.seat === undefined ? null : Number(row.dataset.seat);
    if (open && (seat === null || seat === who)) closeOrders(); else openOrders(seat !== null && !st().players[seat].bot && st().players.filter((p) => !p.bot).length < 2 ? null : seat);
  });
  $('#orderSheet')?.addEventListener('click', (e) => {
    const b = e.target.closest('button'), s = st();
    if (!b || b.disabled || !s) return;
    const d = b.dataset, me = lead(s);
    if (d.x !== undefined) closeOrders();
    else if (d.walk !== undefined) { const cell = walkCell(s.players[who]); closeOrders(); if (cell >= 0) tapGo(cell); }
    else if (d.who) { who = d.who === 'all' ? 'all' : Number(d.who); bringing = false; renderOrders(); }
    else if (d.back !== undefined) { bringing = false; renderOrders(); }
    else if (d.kind === 'search') pickSearch();
    else if (d.kind === 'bring') { bringing = true; renderOrders(); }
    else if (d.kind) give({ kind: d.kind, seat: me.seat });
    else if (d.item) give({ kind: 'bring', seat: me.seat, item: d.item });
    else if (d.obol) give({ kind: 'bring', seat: me.seat, obol: d.obol });
    else if (d.free !== undefined) give(null);
    else if (d.take !== undefined || d.bot !== undefined) { if (send({ type: 'control', of: who, bot: d.bot !== undefined })) { closeOrders(); botUpdate(); } }
  });
  window.addEventListener('keydown', (e) => { if (open && e.key === 'Escape') { e.stopImmediatePropagation(); closeOrders(); } }, true);
}
