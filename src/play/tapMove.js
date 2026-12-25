// Tap to go (designer, 2026-12-22): one investigator's turn in as few taps as it has decisions. The dice roll and slot
// themselves by the stance (Run, Balanced, Guarded: game/autoDice.js), every space in reach is lit on the board, and a
// tap walks there (rules.js 'walk'). The Investigate? prompt, Skills and End turn are as they were. The dice tray is
// still there behind the 🎲 button, for slotting by hand; dice slotted by hand are left alone.
//
// This is the screen only: everything it does goes through the session as ordinary actions. The tutorial teaches it
// (its coach plans with the same dice and stance: game/tutorialCoach.js).
import { $ } from '../app/dom.js';
import { ui } from '../app/config.js';
import { play, gameConfig, saveConfig, renderPlay, dieHTML, setTrayMin, trayMinimized, defenseTotal } from './playView.js';
import { botActing, othersActing } from './bots.js';
import { canSkipToMidnight, isMidnight } from '../game/rules.js';
import { reachable } from '../game/route.js';
import { STANCES, planDice, walkBudget, diceFor, moveActions, braceActions, restanceActions, reservedDie } from '../game/autoDice.js';
import { MONSTER_BY_ID } from '../game/cards/monsters.js';

// Behind the shoulder, and not looking down from above: the arrows steer, not taps on the board.
export const lowCam = () => !!ui.shoulderCam && !(play?.topWanted?.() || play?.topOn?.());
const AUTO_ROLL = 450;   // ms into the turn before the dice go (time to see whose turn it is)
const st = () => play?.session?.state ?? null;
const send = (a) => play.session.dispatch({ ...a, seat: st().cur }).ok;

// Tap to go is on, for this game.
export const tapMode = () => ui.tool === 'play' && !!st() && play.state.movement === 'tap';
// ... and it's a person's turn on this device.
const mine = () => tapMode() && !botActing() && !othersActing();
export const stance = () => (STANCES[gameConfig.stance] ? gameConfig.stance : 'balanced');

// The die Guarded keeps back for Defense (game/autoDice.js), or -1: skills leave it alone, and spending it warns first.
export const reserved = () => (mine() && stance() === 'guarded' && ['slotting', 'choosing', 'asking'].includes(st().phase) ? reservedDie(st(), play.board) : -1);

// What they can reach now: { plan, budget, field } (field: route.js reachable), or null when they can't walk.
let cache = { key: '', reach: null };
export function reachNow() {
  const s = st();
  if (!mine() || !['slotting', 'choosing'].includes(s.phase) || play.state.phase === 'rolling') return null;
  const key = [s.gameId, s.logN, s.turn, s.phase, s.steps, s.players[s.cur].pos, stance(), s.slots.join('.'), s.defSlots.join('.'), s.pool.map((d) => `${d.v}${d.spent ? 'x' : ''}`).join('.')].join('|');
  if (cache.key !== key) {
    const plan = planDice(s, stance(), play.board);
    const budget = walkBudget(s, play.board, plan.move);
    cache = { key, reach: { plan, budget, field: budget > 0 ? reachable(s, play.board, budget) : new Map() } };
  }
  return cache.reach;
}

// A tap on the board: walk there. True if the tap was used.
export function tapGo(cell) {
  const s = st(), r = reachNow();
  if (!r) return false;
  if (play.acting()) return true;   // (what they just turned up is about to happen: not out of it)
  const through = play.state.options.find((o) => o.travel && o.i === cell);   // a Hidden Passage's other end
  if (through) return play.choose(cell);
  const there = r.field.get(cell);
  if (!there || there.cost === 0) return false;
  // Shadow People: stepping into light is a blow at once, so guard before setting off (else the dice stay in hand).
  if (s.monsters.some((m) => MONSTER_BY_ID[m.kind]?.onEnterLit)) for (const n of r.plan.defense) if (!s.defSlots.includes(n)) send({ type: 'slot', die: n, to: 'defense' });
  const need = s.phase === 'choosing' && there.cost <= s.steps ? [] : diceFor(s, play.board, r.plan.move, there.cost);
  for (const a of moveActions(s, need)) send(a);
  return send({ type: 'walk', cell });
}
// From low behind the shoulder a far space can't be tapped: the turn pad's arrows take over, once the move has begun.
export function setOff() {
  const r = reachNow();
  if (!r) return;
  for (const a of moveActions(st(), r.plan.move)) send(a);
  play.confirmMove();
}
// End the turn: whatever is still in hand guards them.
export function tapEndTurn() {
  if (!mine()) return;
  for (const a of braceActions(st())) send(a);
  play.endTurn();
}
// Another stance, at any stop: the dice still free are dealt again, and the lit spaces grow or shrink to match.
let dealing = false;
export function setStance(id) {
  gameConfig.stance = id;
  saveConfig();
  dealing = true;   // (one change on the board, however many dice change hands)
  try { if (reachNow()) for (const a of restanceActions(st(), id, play.board)) send(a); } finally { dealing = false; }
  renderPlay();
  tapUpdate();   // (the lit spaces, the view and the bar)
}

// --- each update --------------------------------------------------------------------------------------------------
let rollTimer = 0, bracedAt = '';
const popup = () => ['#cardPop', '#scoutScreen', '#casebook', '#inventory', '#teamSheet', '#crateSheet', '#revealSheet', '#eventCard', '#settings']
  .some((sel) => { const el = document.querySelector(sel); return el && !el.hidden; });
// The turn begins by itself, unless there is a choice to make before the dice: coming out of hiding, or skipping ahead
// to midnight (which only works before the roll).
const waitsForYou = (s) => !!s.players[s.cur]?.hiding || canSkipToMidnight(s) === null;
function autoRoll() {
  rollTimer = 0;
  const s = st();
  if (!s || !mine() || s.phase !== 'idle' || waitsForYou(s)) return;
  if (popup() || play.filming() || play.acting() || document.body.classList.contains('intro') || document.body.classList.contains('cutscene-on')) { rollTimer = setTimeout(autoRoll, 300); return; }
  play.roll();
}
export function tapUpdate() {
  const s = st();
  if (!s || dealing) return;
  if (mine() && s.phase === 'idle' && !waitsForYou(s)) rollTimer ||= setTimeout(autoRoll, AUTO_ROLL);
  // About to investigate: an attack would land at once, so guard first (not when running). The prompt can take it back.
  const a = s.ask;
  if (mine() && s.phase === 'asking' && a && !a.curious && !a.relight && !a.ritual && !a.anchor && stance() !== 'run') {
    const key = `${s.gameId}:${s.turn}:${a.i}`;
    if (bracedAt !== key) { bracedAt = key; setTimeout(() => { if (st()?.phase === 'asking') for (const x of braceActions(st())) send(x); }, 0); }
  }
  const r = reachNow();
  // Straight after the roll, and again wherever they stop with steps left (designer, 2026-12-23): the camera rises to
  // look down on all of it (play.js: overhead).
  const above = r && r.budget > 0 && [...r.field.values()].some((v) => v.cost > 0);
  play.overhead(above ? [...r.field.keys()] : null, { moved: s.phase === 'choosing' || s.pool.some((d) => d.spent && !d.usedFor), ready: () => !popup() });
  const shoulder = lowCam();
  play.showReach(r && !shoulder ? [...r.field].filter(([, v]) => v.cost > 0).map(([i, v]) => [i, v.cost]) : null);
  drawBar(s, r);
}

// --- the bar over the dock: the dice as rolled, the stance, how far, how well guarded ------------------------------
function drawBar(s, r) {
  const el = $('#goBar');
  const skip = mine() && s.phase === 'idle' && canSkipToMidnight(s) === null;
  const show = mine() && (skip || ((!!r || play.state.phase === 'rolling') && trayMinimized()));
  el.hidden = !show;
  if (!show) return;
  if (skip) {
    el.innerHTML = '<span class="go-say">You know what hunts you.</span><button type="button" class="go-skip" data-skip>🕛 Skip to midnight</button>';
    el.querySelector('[data-skip]').onclick = () => send({ type: 'midnight' });
    return;
  }
  const rolling = play.state.phase === 'rolling';
  const role = (n) => (r?.plan.move.includes(n) ? ' go' : r?.plan.defense.includes(n) ? ' guard' : '');
  const dice = s.pool.map((d, n) => (d.spent ? '' : dieHTML(rolling ? { ...d, v: 1 + ((play.state.rollFace + n * 2) % 6) } : d, `mini${rolling ? '' : role(n)}`))).join('');
  const coming = r ? r.plan.defense.filter((n) => !s.defSlots.includes(n)).reduce((t, n) => t + s.pool[n].v, 0) : 0;
  const white = s.players[s.cur].white;
  el.innerHTML = `<div role="button" tabindex="0" class="go-dice" data-tray title="Dice by hand" aria-label="Dice by hand">${dice || "🎲"}</div>` +
    (white && !rolling && !s.deathsDoor && !s.encumbered ? `<button type="button" class="go-white" data-white title="Roll a white die from your reserve (this turn only)">+1 <small>of ${white}</small></button>` : '') +
    `<div class="go-stance" role="group" aria-label="Stance">${Object.entries(STANCES).map(([id, x]) =>
      `<button type="button" data-stance="${id}" class="${id === stance() ? 'on' : ''}" title="${x.note}" aria-pressed="${id === stance()}">${x.label}</button>`).join('')}</div>` +
    `<span class="go-def" title="Defense now${coming ? `, and ${coming} more from the dashed ${r.plan.defense.length > 1 ? 'dice' : 'die'} when you investigate or end the turn` : ''}">🛡<b></b>${coming ? `<i>+${coming}</i>` : ''}</span>`;
  el.querySelector('[data-tray]').onclick = () => setTrayMin(false);
  const w = el.querySelector('[data-white]'); if (w) w.onclick = () => play.rollWhite();
  el.querySelectorAll('[data-stance]').forEach((b) => { b.onclick = () => setStance(b.dataset.stance); });
  defenseTotal(el.querySelector('.go-def b'), s.players[s.cur]);
}
// The dock's status line and big button for this moment, or null to leave them.
export function tapStatus() {
  const s = st(), r = reachNow();
  if (!r) return null;
  const moved = s.pool.some((d) => d.spent && !d.usedFor);
  const why = s.phase === 'choosing' && s.stopReason ? `<b>${s.stopReason}</b> · ` : '';
  const say = s.noMove ? 'You can’t move this turn' : r.budget > 0 ? `${lowCam() ? (s.phase === 'choosing' ? 'Tap an arrow to step' : 'Set off, then steer with the arrows') : 'Tap a lit space'} · <b>${r.budget}</b> ${moved ? 'left' : 'steps'}`
    : isMidnight(s) ? 'Use a skill, or end the turn' : 'Nothing left to walk · end the turn';
  const act = lowCam() && s.phase === 'slotting' && r.budget > 0 ? ['setoff', `Move ${r.budget}`] : ['tapend', moved || s.phase === 'choosing' ? 'End turn' : 'Stay put'];
  return { text: why + say, act };
}
