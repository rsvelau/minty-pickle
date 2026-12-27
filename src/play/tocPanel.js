// The TOC in play (game/toc.js, game/tocSkills.js): the 🛰 TOC button and sheet (who is in the van, what it gives,
// Ping / Sanctify / Pillar of Light), "Sanctify, then yes" on the Investigate prompt, and choosing where a Care
// Package lands (Arcane A and up).
import { STATS } from '../game/cards/characters.js';
import { pingSpec, pingWait, faithUses, faithLeft, sanctifyTargets, pillarTargets, crateSpots, arcaneSpec } from '../game/tocSkills.js';
import { TOC_SPEED_CARDS, TOC_SURVIVOR_RUN, TOC_FIGHT_DEFENSE, TOC_MARKS, tocLadder } from '../game/toc.js';
import { $ } from '../app/dom.js';
import { toast } from '../app/files.js';
import { ui } from '../app/config.js';
import { play, startCellPick, endCellPick, cellPicking } from './playView.js';
import { othersActing, mayPing } from './bots.js';
import { showSheet, hideSheet, sheetOpen } from './sheets.js';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const USE_PHASES = ['idle', 'slotting', 'choosing', 'asking'];
const say = (r) => { if (!r?.ok) toast(r?.error ? `${r.error[0].toUpperCase()}${r.error.slice(1)}.` : 'Not now.'); return r; };

export function initToc() {
  $('#tocBtn').addEventListener('click', () => (sheetOpen('tocSheet') ? hideSheet('tocSheet') : openToc()));
  $('#tocSheet [data-close]')?.addEventListener('click', () => hideSheet('tocSheet'));
  $('#askSanctify').addEventListener('click', () => {
    const st = play.session.state;
    const r = say(play.session.dispatch({ type: 'sanctify', cell: st.ask?.i, seat: st.cur }));
    if (r?.ok) play.answerInvestigate(true);
  });
}
export function openToc() { renderToc(); showSheet('tocSheet'); }

// What the TOC gives, in words, for its grades.
function givesLines(st) {
  const g = st.toc?.grades ?? {};
  const out = [];
  if (g.fighting) out.push(`✊ Fighting ${g.fighting}: +${tocLadder(st, 'fighting', TOC_FIGHT_DEFENSE)} Defense for every hunter, any damage, lit or dark`);
  if (g.marksmanship) { const m = tocLadder(st, 'marksmanship', TOC_MARKS); out.push(`◎ Marksmanship ${g.marksmanship}: projectile reloads a pip easier${m.quick < 6 ? ', quick on a 5 or 6' : ''}${m.range ? `, range +${m.range}` : ''}`); }
  if (g.speed) out.push(`➶ Speed ${g.speed}: ${tocLadder(st, 'speed', TOC_SPEED_CARDS)} more card(s) to choose from; survivors run from ${tocLadder(st, 'speed', TOC_SURVIVOR_RUN)}`);
  if (g.alchemy) out.push(`⚗ Alchemy ${g.alchemy}: cheaper recipes`);
  if (g.engineering) out.push(`⚙ Engineering ${g.engineering}: +1/+2 cards at Scouting and in Care Packages`);
  if (g.arcane) { const a = arcaneSpec(st); out.push(`✶ Arcane ${g.arcane}: ${a.known === Infinity ? 'every' : a.known} Black Dice marker${a.known === 1 ? '' : 's'} known${a.pick ? '; you choose where Care Packages land' : ''}${a.midnight ? '; one more at midnight' : ''}`); }
  return out;
}

export function renderToc() {
  const st = play.session.state;
  const body = $('#tocBody');
  if (!st?.toc) { body.innerHTML = '<p class="inv-empty">No TOC tonight.</p>'; return; }
  const pl = st.players[st.cur];
  const mine = !pl.bot && !pl.dead && !othersActing() && USE_PHASES.includes(st.phase) && st.phase !== 'over';
  const names = (st.toc.members ?? []).map((id) => st.characters?.[id]?.name ?? id);
  const grades = STATS.filter((s) => st.toc.grades?.[s.id]).map((s) => `${s.icon} ${s.label} <b>${st.toc.grades[s.id]}</b>`);
  const p = pingSpec(st);
  const wait = pingWait(st);
  const sanct = faithUses(st) ? faithLeft(st, 'sanctify') : null;
  const pill = faithUses(st) ? faithLeft(st, 'pillar') : null;
  const skill = (id, label, note, ok) => `<div class="recipe${ok ? ' ready' : ''}"><button type="button" data-toc="${id}" ${ok && mine ? '' : 'disabled'}>${label}</button><p>${note}</p></div>`;
  body.innerHTML = `<p class="screen-note">${names.length ? `In the van: <b>${esc(names.join(', '))}</b>.` : 'A stand-in TOC (testing).'} ${grades.join(' · ') || 'No stat at B or better.'}</p>` +
    `<ul class="toc-gives">${givesLines(st).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` +
    `<div class="craft-list">` +
    (p ? skill('ping', '🔍 Ping', `Reveal every hidden marker within ${p.radius} spaces of any space (a disguise breaks, illusions vanish). ${wait ? `Recharging: ready in ${wait} round${wait === 1 ? '' : 's'}.` : 'Ready.'} Every ${p.every} rounds.${mayPing() ? '' : ' Only the host can Ping: the van is theirs.'}`, !wait && mayPing()) : '') +
    (sanct !== null ? skill('sanctify', '✝ Sanctify', `On a known Investigation space no one has investigated: an Attack Obol drawn there won't strike. ${sanct} left.`, sanct > 0 && sanctifyTargets(st, play.board).length > 0) : '') +
    (pill !== null ? skill('pillar', '✝ Pillar of Light', `${st.midnightDone ? '' : 'After midnight. '}No monster can enter or cross its space for its next 3 turns; it lights the space; a Close Physical blow on someone in it fails and stuns. ${pill} left.`, pill > 0 && st.midnightDone) : '') +
    `</div>${mine ? '' : '<p class="inv-empty" style="padding:6px 2px">Free actions on your own turn.</p>'}`;
  body.querySelectorAll('[data-toc]').forEach((b) => { b.onclick = () => pickFor(b.dataset.toc); });
}

function pickFor(what) {
  const st = play.session.state;
  const cells = what === 'ping' ? st.players.length && play.board.grid.cells.map((_, i) => i)
    : what === 'sanctify' ? sanctifyTargets(st, play.board) : pillarTargets(st, play.board);
  hideSheet('tocSheet');
  startCellPick({
    cells,
    label: what === 'ping' ? 'Tap the space to Ping around' : what === 'sanctify' ? 'Tap an Investigation space to sanctify' : 'Tap the space for the Pillar of Light',
    onPick: (cell) => { endCellPick(); say(play.session.dispatch({ type: what, cell, seat: play.session.state.cur })); },
    onCancel: () => openToc(),
  });
}

// Every render: the button, the open sheet, the Investigate prompt's Sanctify, and a Care Package to place.
export function renderTocUi() {
  const st = play.session?.state;
  const on = ui.tool === 'play' && !!st?.toc && st.phase !== 'over' && (!!pingSpec(st) || faithUses(st) > 0);
  $('#tocBtn').hidden = !on;
  if (on) {
    const w = pingWait(st);
    const ready = !!pingSpec(st) && w === 0;
    $('#tocBtn').classList.toggle('ready', ready);
    $('#tocBtn').innerHTML = `🛰<span class="cb-word"> TOC${ready ? ' · Ping ready' : ''}</span>`;
  }
  if (sheetOpen('tocSheet')) renderToc();
  const ask = st?.phase === 'asking' && st.ask && !st.ask.relight && !st.ask.ritual && !st.ask.anchor && !st.ask.curious;
  $('#askSanctify').hidden = !(ask && faithLeft(st, 'sanctify') > 0 && sanctifyTargets(st, play.board).includes(st.ask.i));
  // The TOC steers a Care Package: the player whose turn it is chooses (a bot chooses for itself).
  const pl = st?.players?.[st.cur];
  if (st?.cratePick && pl && !pl.bot && !othersActing() && !cellPicking()) {
    startCellPick({
      cells: crateSpots(st, play.board),
      label: 'The TOC steers the portal: tap the Investigation marker the Care Package lands on',
      onPick: (cell) => { endCellPick(); say(play.session.dispatch({ type: 'crateSpot', cell, seat: play.session.state.cur })); },
    });
  }
}
