// The tutorial's coach on screen (docs/TUTORIAL.md §4; designer, 2026-12-18: "fairly compact, collapsible, and not
// jarring"). A small card in the top-left corner: the beat's lesson, a "Now:" line for the next step on the planned
// route (game/tutorialCoach.js tutorialNext, read from the public state), and a soft glow on the button that does it.
// Folded, it is a pill with the "Now:" line alone. It never acts for the player, with one exception: the
// Substation's breaker, which has no button of its own, is thrown from the card.
import { $ } from '../app/dom.js';
import { play } from './playView.js';
import { tutorialNext, nextStop } from '../game/tutorialCoach.js';
import { isMidnight } from '../game/rules.js';
import { breakerLive } from '../game/tutorialNight.js';
import { EQUIPMENT_BY_ID } from '../game/cards/equipment.js';
import { LESSONS, ACTION_HINT } from './tutorialText.js';

const ui = { folded: false, peek: false, lesson: null, seen: new Set(), lastKey: '', point: null, onExit: null };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Which lesson the night is on.
function lessonKey(st, board) {
  if (st.tutorial?.end) return 'end';
  if (st.phase === 'scouting') return 'scouting';
  if (!st.turn) return 'van';
  if (isMidnight(st)) {
    const wolf = st.monsters.find((m) => m.hp > 0);
    if (wolf?.intents?.[0]?.name === 'Lick Wounds') return 'lick';
    return 'fight';
  }
  const stop = nextStop(st, board);
  if (!stop) return st.mystery?.guess ? 'midnight' : 'name';
  if (stop.marker === 'whiteDice') return 'move';
  if (stop.marker === 'investigation') return { evidence: stop.card === 'TS' ? 'lair' : stop.card === 'GL' ? 'window' : 'investigate', attack: 'defense', event: 'event' }[stop.obol] ?? 'investigate';
  return { blackDice: 'blackDice', objective: 'power', key: 'key', research: 'research', equipment: 'equipment' }[stop.marker] ?? 'move';
}

// The "Now:" line and the element it points at.
function hintFor(a, st, board) {
  if (!a) return { text: '', target: null };
  // A card shown big (the monster at midnight, an Event, evidence): read it first.
  if (open('#cardPop')) return { text: 'Read the card, then tap it to go on.', target: '#cardPop' };
  const extra = {};
  let target = null;
  switch (a.type) {
    case 'scout': target = document.querySelector('#scoutScreen .scout-card[data-k="0"].picked') || /Bat/.test(document.querySelector('#scoutTake')?.textContent ?? '') ? '#scoutTake' : '#scoutScreen .scout-card[data-k="0"]'; break;
    case 'roll': target = '#hudRoll'; break;
    case 'slot': {
      const on = document.querySelector('#trayTarget .on')?.dataset.to ?? 'move';
      target = on === (a.to === 'defense' ? 'defense' : 'move') ? `#trayPool .tdie:nth-child(${a.die + 1})` : `#trayTarget [data-to="${a.to === 'defense' ? 'defense' : 'move'}"]`;
      // The tray folded away: open it first (its pill, or its Dice button while a direction is being picked).
      if (open('#trayPill')) target = '#trayPill';
      else if (document.querySelector('#playTray.compact') && open('#trayDice')) target = '#trayDice';
      break;
    }
    case 'move': target = '#trayMove'; break;
    case 'end': target = open('#endConfirm') ? '#endYes' : open('#playTray') ? '#trayEnd' : '#hudRoll'; break;
    case 'choose': {
      const o = st.options.find((x) => x.i === a.cell);
      extra.dir = o?.name;
      target = o ? `#playChoices button[aria-label="Move ${o.name}"]` : null;
      break;
    }
    case 'investigate': target = '#askYes'; break;
    case 'reveal': target = `#revealCards [data-card="${a.card}"]`; break;
    case 'name': case 'midnight': {
      const tab = open('#casebook') ? document.querySelector('#caseTabs .on')?.dataset.ctab : null;
      const want = a.type === 'name' ? 'guide' : 'case';
      target = !tab ? '#hudCase' : tab !== want ? `#caseTabs [data-ctab="${want}"]` : a.type === 'name' ? `[data-name="${a.monster}"]` : '#skipMidnight';
      break;
    }
    case 'use': {
      const item = st.players[st.cur]?.inventory.equipment[a.item];
      const card = EQUIPMENT_BY_ID[item?.id];
      extra.label = card ? `${card.name}, ${card.abilities[a.ability]?.name}` : null;
      // The use sheet opens with the dice and target already picked: then its Use button.
      target = !open('#inventory') ? '#hudInv' : document.querySelector('#inventory .use-go') ? '#inventory .use-go' : `#inventory [data-use="${a.item}:${a.ability}"]`;
      break;
    }
    case 'rollWhite': target = open('#trayPill') ? '#trayPill' : document.querySelector('#playTray.compact') && open('#trayDice') ? '#trayDice' : '#trayReserve .tdie'; break;
    case 'luck': {
      extra.v = st.pool[a.die]?.v;
      const picked = document.querySelector(`#trayLuck [data-ln="${a.die}"].on`);
      target = picked ? `#trayLuck [data-dir="${a.dir < 0 ? -1 : 1}"]` : open('#trayLuck') ? `#trayLuck [data-ln="${a.die}"]` : '#trayLuckToggle';
      break;
    }
    case 'objective': target = '#tutCoach .tut-act'; break;
    default: break;
  }
  const say = ACTION_HINT[a.type];
  return { text: say ? say({ ...a, ...extra }) : '', target };
}

const open = (sel) => { const el = document.querySelector(sel); return !!el && !el.hidden; };

function pointAt(sel) {
  const el = sel ? document.querySelector(sel) : null;
  if (ui.point === el) return;
  ui.point?.classList.remove('tut-point');
  ui.point = el && el.getClientRects().length ? el : null;   // (shown: a fixed element has no offsetParent)
  ui.point?.classList.add('tut-point');
}

// Draw the card from the game as it stands (playView's renderPlay calls this every update).
export function renderTutorialCoach() {
  const host = $('#tutCoach');
  if (!host) return;
  const st = play?.session?.state;
  if (!st?.tutorial) { if (!host.hidden) { host.hidden = true; pointAt(null); } return; }
  const board = play.board;
  const key = lessonKey(st, board);
  const lesson = LESSONS[key] ?? { title: '', text: '' };
  // A new lesson unfolds the card once (the player folded it for the last one, not for this one).
  if (key !== ui.lesson) { if (!ui.seen.has(key)) ui.folded = false; ui.seen.add(key); ui.lesson = key; ui.peek = false; }
  // On a phone, with the dice tray up, the card would cover it: it shows as the pill until tapped open.
  const squeeze = window.matchMedia?.('(max-width: 520px)').matches && open('#playTray');
  if (!squeeze) ui.peek = false;
  const folded = ui.folded || (squeeze && !ui.peek);
  const mine = !st.players[st.cur]?.bot;
  const a = mine ? tutorialNext(st, board) : null;
  const { text, target } = hintFor(a, st, board);
  const breaker = breakerLive(st, board.grid, st.players[st.cur]?.pos) && ['idle', 'slotting', 'choosing'].includes(st.phase);
  const drawKey = [key, folded, text, breaker].join('|');
  host.hidden = false;
  if (drawKey !== ui.lastKey) {
    ui.lastKey = drawKey;
    const fresh = !host.classList.contains(`tut-at-${key}`);
    host.className = `tut-coach${folded ? ' folded' : ''} tut-at-${key}`;
    host.innerHTML = folded
      ? `<button type="button" class="tut-pill" aria-expanded="false" title="Show the coach"><span class="tut-mark" aria-hidden="true">?</span>${esc(text || lesson.title)}</button>`
      : `<div class="tut-head"><span class="tut-mark" aria-hidden="true">?</span><b>${esc(lesson.title)}</b>` +
        `<button type="button" class="tut-fold" aria-expanded="true" title="Fold the coach">–</button></div>` +
        (lesson.text ? `<p class="tut-text">${esc(lesson.text)}</p>` : '') +
        (text ? `<p class="tut-now"><span>Now</span>${esc(text)}</p>` : '') +
        (breaker ? '<button type="button" class="tut-act">⚡ Throw the breaker</button>' : '') +
        '<button type="button" class="tut-exit">Leave the tutorial</button>';
    if (fresh) { host.classList.add('tut-in'); requestAnimationFrame(() => host.classList.remove('tut-in')); }
    host.querySelector('.tut-pill')?.addEventListener('click', () => { ui.folded = false; ui.peek = true; renderTutorialCoach(); });
    host.querySelector('.tut-fold')?.addEventListener('click', () => { ui.folded = true; ui.peek = false; renderTutorialCoach(); });
    host.querySelector('.tut-act')?.addEventListener('click', () => play.session.dispatch({ type: 'objective', seat: st.cur }));
    const exit = host.querySelector('.tut-exit');
    exit?.addEventListener('click', () => {
      if (!exit.dataset.confirm) { exit.dataset.confirm = '1'; exit.textContent = 'Tap again to leave'; return; }
      ui.onExit?.();
    });
  }
  // The glow, a beat after the screen settles (the tray and sheets redraw on the same update).
  host.dataset.target = target ?? '';   // (what the glow is on: for checking from a test page)
  requestAnimationFrame(() => pointAt(st.phase === 'over' ? null : target));
}

// Taps that change the screen but not the game (a sheet opened, a tab, the tray's target) move the glow too.
let listening = false;
function listen() {
  if (listening) return;
  listening = true;
  document.addEventListener('click', () => setTimeout(renderTutorialCoach, 80), true);
  // ...and sheets that close after an animation: a slow look, only while a tutorial is on screen.
  setInterval(() => { if (!$('#tutCoach')?.hidden) renderTutorialCoach(); }, 600);
}
// A new tutorial night: the card starts open, every lesson fresh. `onExit`: Leave the tutorial.
export function resetTutorialCoach({ onExit = null } = {}) {
  listen();
  ui.folded = false; ui.lesson = null; ui.seen.clear(); ui.lastKey = ''; ui.onExit = onExit;
  pointAt(null);
}
