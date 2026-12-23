// Bots at the table: the seats you don't play are played by the expert bot
// (src/game/bot.js), quickly: a whole turn takes a few seconds.
//
// Whoever must act right now (a weakness discard's player, a Sacrificial
// Fetish's carrier, or whoever's turn it is) is checked after every update; if
// that seat is a bot's (players[seat].bot, set when the game was made: New
// game → "Who goes?": all but the first), the bot picks its next action and plays it after a short
// pause. Dice are slotted and forks taken at once; then it waits for what it did to be seen
// (film.js: a long walk is cut short, a search has its own shot) before it does the next thing. A banner at the top shows the bot's turn:
// the dice it rolled and what it did (the game's own log lines for it). While
// a bot plays, the play controls are locked (body.bot-turn) but the sheets
// stay open for a look.
import { makeBot } from '../game/bot.js';
import { sacrificeSeat } from '../game/rules.js';
import { botAction, botWillAct } from './botWatch.js';
import { gameConfig } from './playView.js';
import { walksOn } from './film.js';
// Bot speed (Game settings → Following the bots): pauses ×, and whether every step is walked (and waited for).
const SPEED = { fast: { k: 1, wait: false }, normal: { k: 1.8, wait: false }, watch: { k: 2.2, wait: true } };
// Filmed turns: ms after each kind of action (the rest: at once), then a breath once it has all been seen.
const FILMED = { roll: 500, use: 450, craft: 450, reveal: 450, name: 500, event: 450 };
const BREATH = 300;
const LOOK = 800;         // ms on the Obol, before the card it brings
const SHOW_MAX = 12000;   // ms: never wait longer than this for the board
const speed = () => SPEED[gameConfig?.botSpeed] ?? SPEED.fast;

const PAUSE = 400;        // ms between a bot's actions
const AFTER_ROLL = 1300;  // ms after a roll (to see the dice)
const AFTER_MOVE = 700;   // ms after it sets off (to see where to)
// A typical turn (roll, slot, move, a fork or two, end) takes about 4 to 6 s.
const CARD_WAIT = 700;    // ms to leave a card that popped up on screen
const BANNER_LINGER = 3200; // ms the banner stays after the bot's turn

let play = null, board = null, bot = null, timer = 0, fails = 0, lastAction = '';
let banner = null;        // { seat, dice: [], lines: [], hideAt }

export function initBots(p) { play = p; }

// The seat that must act now, or -1.
function actingSeat(s) {
  if (!s || s.phase === 'over' || s.phase === 'nostart') return -1;
  return sacrificeSeat(s);   // a discard's player, a Fetish's carrier, or whoever's turn it is
}
// The big moments a companion leaves to you (designer, 2026-12-22): giving up a card to the monster's weakness, the
// Sacrificial Fetish, and Luck when the hit would kill. (Settings → Following the bots; nobody left to ask: they decide.)
export function asksYou(s) {
  if (gameConfig?.botAsks === false || localSeats || !s?.players.some((p) => !p.bot && !p.dead)) return false;
  const r = s.reactions?.[0];
  if (r) return !!s.players[r.seat]?.bot && (!r.luck || !!r.fell);
  const seat = actingSeat(s);
  return (s.sacrifice?.length ?? 0) > 0 && !!s.players[s.sacrifice[0].seat]?.dying && !!s.players[seat]?.bot;
}
export const botActing = () => {
  const s = play?.session?.state;
  const seat = actingSeat(s);
  if (asksYou(s)) return false;
  return seat >= 0 && !!s.players[seat]?.bot;
};

// Online (app/online.js): which seats this device plays (fn(seat) → true); null: every seat (a local game).
let localSeats = null;
export const onlineGame = () => !!localSeats;
export function setLocalSeats(fn) { localSeats = fn; botUpdate(); }
// Someone else must act (online: another player's seat, or the server's bot): the controls wait, as for a bot.
export const othersActing = () => {
  const s = play?.session?.state;
  const seat = actingSeat(s);
  return !!localSeats && seat >= 0 && !localSeats(seat);
};

// After every update: if a bot must act, schedule its next action.
export function botUpdate() {
  document.body.classList.toggle('bot-turn', botActing() || othersActing());
  if (!botActing()) {
    clearTimeout(timer); timer = 0;
    if (banner && !banner.hideAt) { banner.hideAt = performance.now() + BANNER_LINGER; setTimeout(drawBanner, BANNER_LINGER + 50); }
    return;
  }
  if (timer) return;
  if (banner && !localSeats) drawBanner();   // (they've arrived: what they did there)
  const wait = filmed() ? (FILMED[lastAction] ?? 0) * speed().k : (lastAction === 'roll' ? AFTER_ROLL : lastAction === 'move' || lastAction === 'choose' ? AFTER_MOVE : PAUSE) * speed().k;
  timer = setTimeout(step, wait);
}

function step() {
  timer = 0;
  if (!botActing()) return;
  // Only the opening camera move holds it up (and, briefly, a card that just popped up).
  const cardUp = !document.getElementById('cardPop')?.hidden;
  if (document.body.classList.contains('intro') || (speed().wait && play.busy())) { timer = setTimeout(step, 250); return; }
  if (filmed()) {
    if (!step.looking && !step.onward && play.showing()) {
      step.showSince ??= performance.now();
      if (performance.now() - step.showSince < SHOW_MAX) { timer = setTimeout(step, 60); return; }
      play.skipShow();   // (something never finished: on with the night)
    }
    if (step.showSince) { step.showSince = null; timer = setTimeout(step, BREATH * speed().k); return; }
  }
  if (cardUp) {
    step.cardSince ??= performance.now();
    if (performance.now() - step.cardSince < CARD_WAIT) { timer = setTimeout(step, 120); return; }
  }
  step.cardSince = null;
  const s = play.session.state;
  if (play.board !== board) { board = play.board; bot = null; }
  bot ??= makeBot(board, { expert: true, controls: (seat) => !!play.session.state.players[seat]?.bot });
  const seat = actingSeat(s);
  let a = null;
  try { a = bot.act(s); } catch (e) { console.error(e); }
  if (!a) a = { type: 'end', seat: s.cur };
  if (step.onward && !['move', 'choose'].includes(a.type)) { timer = setTimeout(step, 60); return; }   // (once they're there)
  // A search: the shot first, a beat in the dark, then they look.
  const search = filmed() && a.type === 'investigate' && a.yes;
  const spot = `${s.turn}:${seat}:${s.players[seat].pos}`;
  const found = step.looking && ['reveal', 'event'].includes(a.type);   // (what they turned up asks something: the same shot)
  if (!search && !found && step.looking) { step.looking = false; play.filmFound(); }   // (new orders: something else after all)
  if (search && step.spot !== spot) {
    step.spot = spot;
    const beat = play.filmSearch(seat);
    if (beat) { step.looking = true; timer = setTimeout(step, beat); return; }
  }
  const logN = s.logN ?? 0;
  botWillAct(seat, s);
  lastAction = a.type;   // (the dispatch itself sets the next pause: botUpdate)
  let r = play.session.dispatch(a);
  if (!r.ok) {
    // It thought that would work: try again, then pass rather than stall; if
    // even that won't go, roll; and if nothing goes, wait a while before retrying.
    if (++fails > 3) {
      r = play.session.dispatch({ type: 'end', seat: s.cur });
      if (!r.ok) r = play.session.dispatch({ type: 'roll', seat: s.cur });
      if (!r.ok) { fails = 0; timer = setTimeout(step, 2500); return; }
      fails = 0;
    }
  } else fails = 0;
  if (search || found) {
    step.looking = ['revealing', 'eventing'].includes(play.session.state.phase);
    play.filmFound();
    if (step.looking) { clearTimeout(timer); timer = setTimeout(step, LOOK * speed().k); }
  }
  if (r.ok) { record(seat, a, logN); botAction(seat, a, play.session.state, r.events); }
  // Only more walking: the next fork at once, in the same shot.
  if (r.ok && filmed() && walksOn(a, play.session.state.phase, r.events)) { clearTimeout(timer); timer = 0; step.onward = true; step(); step.onward = false; return; }
  botUpdate();
}
// Is a companion's turn filmed (film.js)? Not when every step is to be watched, in the tutorial, or online.
const filmed = () => !speed().wait && !localSeats && !play.session.state?.tutorial;

// --- what the bot did, shown -------------------------------------------------------------
const FACE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
const IMPORTANT = /(found|takes|collected|picked up|picks up|uses|investigated|names|hits|attacks|brings|delivers|strikes|craft|dies|falls|relights|hides|climbs)/i;
const QUIET = /('s turn\.|rolled (black|a white)|braces: defense|^The scouting is done)/;
function record(seat, a, logN) {
  const s = play.session.state;
  const pl = s.players[seat];
  if (!pl) return;
  // One banner per bot turn (its last action, ending the turn, still belongs to it).
  if (!banner || banner.seat !== seat || banner.closed) banner = { seat, dice: [], lines: [], hideAt: 0, closed: false };
  if (a.type === 'roll') banner.dice = (s.pool ?? []).map((d) => ({ v: d.v, kind: d.kind }));
  // The game's own words for what just happened (new log lines, oldest first).
  const fresh = s.log.slice(0, Math.min((s.logN ?? 0) - logN, s.log.length)).reverse().filter((t) => !QUIET.test(t));
  banner.lines.push(...fresh);
  banner.lines = banner.lines.slice(-6);
  // The turn has passed: the next action of this seat starts a new banner.
  if (actingSeat(s) !== seat) banner.closed = true;
  // Where it's headed: the space the rules have it on now (the pawn walks there).
  if (['move', 'choose', 'drive', 'board'].includes(a.type)) play.showBotTarget?.(pl.pos, pl.colour, seat);
  drawBanner();
}
function drawBanner() {
  const el = document.getElementById('botBanner');
  if (!el) return;
  if (!banner || (banner.hideAt && performance.now() >= banner.hideAt)) { el.hidden = true; return; }
  const s = play.session.state;
  const pl = s.players[banner.seat];
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.hidden = false;
  // One small line: who, the dice, and the one thing that matters most from the
  // turn so far (a find, a pickup, an attack, a skill; else where it stopped).
  const name = pl?.name ?? '';
  const key = play.traveling?.() ? '' : [...banner.lines].reverse().find((t) => IMPORTANT.test(t)) ?? banner.lines.at(-1) ?? '';
  const said = key.replace(new RegExp(`^${name}('s)? `), '').replace(/\.$/, '');
  el.innerHTML = `<span class="bb-chip" style="background:${pl?.colour ?? '#888'}">${esc(name)}</span>` +
    (banner.dice.length ? `<span class="bb-dice">${banner.dice.map((d) => `<b class="bb-die ${d.kind}" title="${d.kind} ${d.v}">${FACE[d.v] ?? d.v}</b>`).join('')}</span>` : '') +
    (said ? `<span class="bb-say">${esc(said)}</span>` : '');
}

// Online (app/online.js): a server bot's action, just shown: the banner says what it did, as for a local bot.
// `prevLogN`: the log count before it.
export function showRemoteBot(seat, action, prevLogN) {
  if (!play?.session?.state) return;
  record(seat, action, prevLogN);
  // Showing until the bot's turn has passed; then it lingers a moment, as for a local bot.
  if (banner) banner.hideAt = banner.closed ? performance.now() + BANNER_LINGER : 0;
  if (banner?.closed) setTimeout(drawBanner, BANNER_LINGER + 50);
  drawBanner();
}
// How long to let a bot's action sit before the next one is shown (Game settings → Bot speed), and whether to wait
// for the board to finish moving too.
export function botPause(type) {
  const ms = type === 'roll' ? AFTER_ROLL : type === 'move' || type === 'choose' ? AFTER_MOVE : PAUSE;
  return { ms: ms * speed().k, wait: speed().wait };
}

// A new or loaded game: forget the last one's bot.
export function botsReset() {
  clearTimeout(timer); timer = 0; step.showSince = null; step.looking = false; step.spot = ''; bot = null; fails = 0; lastAction = ''; banner = null;
  drawBanner();
  play?.showBotTarget?.(null);
}
