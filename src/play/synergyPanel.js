// Synergies in play (game/synergies.js): the ✦ Synergies button and sheet: every synergy the hunt has (the hunters',
// the TOC's, what Home Base sent) in words, and the active ones the player whose turn it is can use now.
import { SYNERGY_BY_ID, synergyText } from '../game/cards/synergies.js';
import { synergyActions, teamSynergies } from '../game/synergies.js';
import { $ } from '../app/dom.js';
import { toast } from '../app/files.js';
import { ui } from '../app/config.js';
import { play, startCellPick, endCellPick } from './playView.js';
import { showSheet, hideSheet, sheetOpen } from './sheets.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const USE_PHASES = ['idle', 'slotting', 'choosing'];
const PLACE = { field: '⚔ Field', toc: '🛰 TOC', home: '🏠 Home Base' };
const say = (r) => { if (!r?.ok) toast(r?.error ? `${r.error[0].toUpperCase()}${r.error.slice(1)}.` : 'Not now.'); return r; };

export function initSynergies() {
  $('#synBtn').addEventListener('click', () => (sheetOpen('synSheet') ? hideSheet('synSheet') : openSynergies()));
  $('#synSheet [data-close]')?.addEventListener('click', () => hideSheet('synSheet'));
}
export function openSynergies() { renderSynergies(); showSheet('synSheet'); }

function usable() {
  const st = play.session.state;
  const pl = st.players[st.cur];
  if (!pl || pl.bot || pl.dead || !USE_PHASES.includes(st.phase)) return [];
  return synergyActions(st, play.board, pl);
}

export function renderSynergies() {
  const st = play.session.state;
  const body = $('#synBody');
  const all = teamSynergies(st);
  const acts = usable();
  if (!all.length) { body.innerHTML = '<p class="inv-empty">No synergies in this hunt.</p>'; return; }
  const actHtml = acts.map((a, k) => {
    const pick = a.targets.some((t) => t.anyCell) || (a.targets.length > 1 && a.targets.every((t) => t.cell !== undefined));
    const buttons = pick ? `<button type="button" data-syn="${k}" data-pick="1">Choose a space…</button>`
      : a.targets.map((t, j) => `<button type="button" data-syn="${k}" data-t="${j}">${esc(t.name ?? 'use')}</button>`).join(' ');
    return `<div class="recipe ready"><p><b>${esc(a.name)}</b> (${a.grade})${a.left === Infinity ? '' : ` · ${a.left} left tonight`}</p><div>${buttons}</div></div>`;
  }).join('');
  const listHtml = ['field', 'toc', 'home'].map((place) => {
    const xs = all.filter((x) => x.place === place);
    return xs.length ? `<h4>${PLACE[place]}</h4><ul class="toc-gives">${xs.map((x) => `<li><b>${esc(SYNERGY_BY_ID[x.id].name)}</b> ${x.grade} · ${esc(x.who)}: ${esc(synergyText(x))}</li>`).join('')}</ul>` : '';
  }).join('');
  body.innerHTML = (acts.length ? `<div class="craft-list">${actHtml}</div>` : '<p class="inv-empty" style="padding:6px 2px">None to use right now (active ones are free actions on your own turn).</p>') + listHtml;
  body.querySelectorAll('[data-syn]').forEach((b) => {
    b.onclick = () => {
      const a = acts[+b.dataset.syn];
      if (b.dataset.pick) return pickCell(a);
      const t = a.targets[+b.dataset.t];
      say(play.session.dispatch({ type: 'synergy', id: a.id, target: t, seat: play.session.state.cur }));
      if (sheetOpen('synSheet')) renderSynergies();
    };
  });
}

function pickCell(a) {
  const any = a.targets.some((t) => t.anyCell);
  hideSheet('synSheet');
  startCellPick({
    cells: any ? play.board.grid.cells.map((_, i) => i) : a.targets.map((t) => t.cell),
    label: `${a.name}: tap a space`,
    onPick: (cell) => {
      endCellPick();
      const t = any ? { cell } : a.targets.find((x) => x.cell === cell);
      say(play.session.dispatch({ type: 'synergy', id: a.id, target: t, seat: play.session.state.cur }));
    },
    onCancel: () => openSynergies(),
  });
}

// Every render: the button (with a mark when one can be used now) and the open sheet.
export function renderSynergyUi() {
  const st = play.session?.state;
  const on = ui.tool === 'play' && !!st && st.phase !== 'over' && teamSynergies(st).length > 0;
  $('#synBtn').hidden = !on;
  if (on) { const ready = usable().length > 0; $('#synBtn').classList.toggle('ready', ready); $('#synBtn').innerHTML = `✦<span class="cb-word"> Synergies${ready ? ' · ready' : ''}</span>`; }
  if (sheetOpen('synSheet')) renderSynergies();
}
