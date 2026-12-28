// Bots at the table: the seats you don't play are played by the expert bot
// (src/game/bot.js), quickly: a whole turn takes a few seconds.
//
// Whoever must act right now (a weakness discard's player, a Sacrificial
// Fetish's carrier, or whoever's turn it is) is checked after every update; if
// that seat is a bot's (players[seat].bot, set when the game was made: New
// game → "Who goes?": all but the first), the bot picks its next action and plays it after a short
// pause. Filmed (film.js): the roll shows its plan; what follows is done at once, unseen, until something worth a look (a
// search, a skill, the end of its walk), and then the camera cuts there. A banner at the top shows the bot's turn:
// the dice it rolled and what it did (the game's own log lines for it). While
// a bot plays, the play controls are locked (body.bot-turn) but the sheets
// stay open for a look.
import { callName } from './names.js';
import { makeBot } from '../game/bot.js';
import { sacrificeSeat } from '../game/rules.js';
import { botAction, botWillAct, takeHaul, showHaul } from './botWatch.js';
import { gameConfig, buildingName } from './playView.js';
import { monsterDef } from './play.js';
import { sceneOf, BIG, SEARCH_HOLD, SKILL_HOLD } from './film.js';
import { grid } from '../app/config.js';
import { AREAS } from '../core/state.js';
import { MONSTER_BY_ID } from '../game/cards/monsters.js';
import { siteNameAt } from '../core/sites.js';
import { cellRange } from '../game/cards/injuries.js';
// Bot speed (Game settings → Following the bots): pauses ×, and whether every step is walked (and waited for).
const SPEED = { fast: { k: 1, wait: false }, normal: { k: 1.8, wait: false }, watch: { k: 2.2, wait: true } };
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

// Naming the monster is the investigation's answer, so a companion who thinks they know asks first (designer,
// 2026-12-28): the panel says only that they have an idea; its name comes when you want to hear it, and the team names it
// when you say so. Told to wait, the companions leave the naming to you for the rest of the night.
let idea = null;          // { game, turn, seat, monster, heard }: the question on screen
const gameKey = (s) => `${s.gameId}:${s.replay?.setup?.seed}`;
let leaveIt = null;       // the game whose naming is left to the player
const asksName = (s) => gameConfig?.botAsks !== false && !localSeats && !s.tutorial && s.players.some((p) => !p.bot && !p.dead);
const ideaStands = (s) => !!idea && !!s && gameKey(s) === idea.game && s.turn === idea.turn && s.cur === idea.seat && asksName(s)
  && (idea.chalk ? s.pendingEvent?.id === CHALK : !s.mystery?.guess && !s.mystery?.revealed);
function drawIdea() {
  const el = document.getElementById('nameAsk');
  if (!el) return;
  const s = play.session?.state;
  el.hidden = !idea;
  if (!idea) return;
  el.querySelector('#nameKind').textContent = idea.chalk ? 'Chalk-Scrawled Narrative' : 'Naming the monster';
  if (idea.chalk) {
    const no = el.querySelector('#nameNo'), yes = el.querySelector('#nameYes');
    el.querySelector('#nameTitle').textContent = `${callName(s, s.players[idea.seat])} has found writing in chalk`;
    el.querySelector('#nameText').textContent = 'Reading it reveals every piece of evidence, but the night skips straight to the last turn before midnight.';
    no.textContent = 'Leave it'; yes.textContent = 'Read it';
    const answer = (choice) => () => {
      const { seat, chalk } = idea, st = play.session.state, stands = ideaStands(st);
      idea = null; drawIdea();
      if (stands) perform(st, seat, { ...chalk, choice });
      botUpdate();
    };
    no.onclick = answer('skip'); yes.onclick = answer('use');
    return;
  }
  const who = callName(s, s.players[idea.seat]), name = MONSTER_BY_ID[idea.monster]?.name ?? '';
  el.querySelector('#nameTitle').textContent = idea.heard ? `${who} says it’s the ${name}` : `${who} thinks they know what it is`;
  el.querySelector('#nameText').textContent = idea.heard ? 'The team gets one try before midnight. Right, and you earn Initiative: where it will rise is marked.'
    : 'Hear them out, or work it out yourself: you can name it in the Case before midnight.';
  const no = el.querySelector('#nameNo'), yes = el.querySelector('#nameYes');
  no.textContent = idea.heard ? 'Don’t name it' : 'I’ll work it out';
  yes.textContent = idea.heard ? `Name the ${name}` : 'Hear them out';
  no.onclick = () => { leaveIt = idea.game; idea = null; drawIdea(); botUpdate(); };
  yes.onclick = () => {
    if (!idea.heard) { idea.heard = true; drawIdea(); return; }
    const { seat, monster } = idea, st = play.session.state;
    if (!ideaStands(st)) { idea = null; drawIdea(); botUpdate(); return; }
    idea = null; drawIdea();
    perform(st, seat, { type: 'name', monster, seat });
    botUpdate();
  };
}
// Chalk-Scrawled Narrative before midnight: all the evidence, for the rest of the evening. The team's choice, so yours.
const CHALK = 'chalk-scrawled-narrative';
const asksChalk = (s, a) => a.type === 'event' && s.pendingEvent?.id === CHALK && !s.monsters.length && asksName(s) && !s.mystery?.revealed;
function askChalk(s, seat, a) {
  idea = { game: gameKey(s), turn: s.turn, seat, chalk: a };
  step.pending = null;
  drawIdea();
  return true;
}
// The bot's next action wants the player's word first: ask, and wait (true).
function askFirst(s, seat, a) {
  if (asksChalk(s, a)) return askChalk(s, seat, a);
  if (a.type !== 'name' || !asksName(s)) return false;
  idea = { game: gameKey(s), turn: s.turn, seat, monster: a.monster, heard: false };
  step.pending = null;
  drawIdea();
  return true;
}

// Online (app/online.js): which seats this device plays (fn(seat) → true); null: every seat (a local game).
let localSeats = null;
export const onlineGame = () => !!localSeats;
// What the online game says about the decision being waited for (app/online.js), for the dock's status line and the
// Scouting screen: { mine, html } (mine: it's this player's, and nothing is in the way), or null.
let noteFn = null;
export const onlineNote = () => noteFn?.() ?? null;
export const setOnlineNote = (fn) => { noteFn = fn; };
// May this player use the TOC's Ping? Online only the host may: the van is theirs (docs/TOC.md; the server enforces it).
let hostFn = null;
export const mayPing = () => !hostFn || !!hostFn();
export const setOnlineHost = (fn) => { hostFn = fn; };
export function setLocalSeats(fn) { localSeats = fn; botUpdate(); }
// Someone else must act (online: another player's seat, or the server's bot): the controls wait, as for a bot.
export const othersActing = () => {
  const s = play?.session?.state;
  const seat = actingSeat(s);
  return !!localSeats && seat >= 0 && !localSeats(seat);
};

// After every update: if a bot must act, schedule its next action.
export function botUpdate() {
  if (idea && !ideaStands(play.session?.state)) { idea = null; drawIdea(); }
  document.body.classList.toggle('bot-turn', botActing() || othersActing());
  if (!botActing()) {
    clearTimeout(timer); timer = 0; step.pending = null;
    if (play.traveling?.() && asksYou(play.session.state)) play.filmArrive(play.session.state.cur, 'skill');   // (a question for you: they get there first)
    if (banner && !banner.hideAt) { banner.hideAt = performance.now() + BANNER_LINGER; setTimeout(drawBanner, BANNER_LINGER + 50); }
    return;
  }
  if (timer || idea) return;   // (idea: it waits for your answer)
  if (banner && !localSeats) drawBanner();   // (they've arrived: what they did there)
  const wait = filmed() ? 0 : (lastAction === 'roll' ? AFTER_ROLL : lastAction === 'move' || lastAction === 'choose' ? AFTER_MOVE : PAUSE) * speed().k;
  timer = setTimeout(step, wait);
}

function step() {
  timer = 0;
  if (!botActing() || idea) return;
  // Only the opening camera move holds it up (and, briefly, a card that just popped up).
  const cardUp = !document.getElementById('cardPop')?.hidden;
  if (document.body.classList.contains('intro') || (speed().wait && play.busy())) { timer = setTimeout(step, 250); return; }
  if (cardUp) {
    step.cardSince ??= performance.now();
    if (performance.now() - step.cardSince < CARD_WAIT) { timer = setTimeout(step, 120); return; }
  }
  step.cardSince = null;
  if (filmed()) { filmStep(); return; }
  const s = play.session.state;
  const a = think(s);
  if (askFirst(s, actingSeat(s), a)) return;
  perform(s, actingSeat(s), a);
  botUpdate();
}
function theBot() {
  if (play.board !== board) { board = play.board; bot = null; }
  return bot ??= makeBot(board, { expert: true, controls: (seat) => !!play.session.state.players[seat]?.bot });
}
// Is there anything for this companion to search round that space (orders.js)?
export function searchable(seat, cell) {
  try { return theBot().canSearch(play.session.state, seat, cell); } catch (e) { console.error(e); return true; }
}
function think(s) {
  theBot();
  try {
    let a = bot.act(s);
    // (Left to you: the bot offers each name once, so the next answer is its turn.)
    for (let k = 0; k < 3 && a?.type === 'name' && leaveIt === gameKey(s) && asksName(s); k++) a = bot.act(s);
    if (a?.type === 'name' && leaveIt === gameKey(s) && asksName(s)) a = { type: 'roll', seat: s.cur };
    return a ?? { type: 'end', seat: s.cur };
  } catch (e) { console.error(e); return { type: 'end', seat: s.cur }; }
}
// The bot's action, played. Returns the result (ok: false when nothing would go).
function perform(s, seat, a) {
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
      if (!r.ok) { fails = 0; timer = setTimeout(step, 2500); return r; }
      fails = 0;
    }
  } else fails = 0;
  if (r.ok) { record(seat, a, logN); botAction(seat, a, play.session.state, r.events); }
  return r;
}
// A filmed turn, one action at a time (film.js: sceneOf). What it means to do next is kept (step.pending) while the
// camera gets there, unless something changes meanwhile (a new order).
const soon = (ms = 60) => { clearTimeout(timer); timer = setTimeout(step, ms); };
function filmStep() {
  const s = play.session.state, seat = actingSeat(s), now = performance.now();
  const key = `${s.gameId}:${s.turn}:${s.phase}:${s.logN}:${seat}`;
  const stuck = step.since && now - step.since > SHOW_MAX;   // (something never finished: on with the night)
  if (stuck) { play.skipShow(); step.since = 0; }
  else if (play.showing()) { step.since ||= now; soon(); return; }
  if (step.pending?.key !== key) step.pending = { key, a: think(s), there: false };
  const { a, there } = step.pending, scene = sceneOf(a);
  if (askFirst(s, seat, a)) return;
  if (scene && !there && !play.mayCut()) { step.since ||= now; soon(); return; }   // (no shot is cut short)
  step.since = 0;
  if (!there && ['search', 'skill', 'end'].includes(scene)) {
    step.pending.there = true;
    const haul = takeHaul(seat, s);
    if (play.filmArrive(seat, scene, haul.length)) showHaul(seat, haul, s);
    drawBanner();
    soon(0); return;
  }
  step.pending = null;
  const r = perform(s, seat, a), after = play.session.state;
  if (!r.ok) { if (!timer) soon(); return; }
  if (scene === 'plan') {
    let plan = null;
    try { plan = bot.plan(after); } catch (e) { console.error(e); }
    if (banner) banner.plan = planText(after, seat, plan);
    showHaul(seat, []);
    play.filmPlan(seat, plan);
    drawBanner();
  } else if (scene === 'search' || scene === 'found') {
    play.filmHold((['revealing', 'eventing'].includes(after.phase) ? LOOK : SEARCH_HOLD) * speed().k);
    takeHaul(seat, after); showHaul(seat, []);   // (the find has its own words)
  } else if (scene === 'skill') play.filmHold(SKILL_HOLD * speed().k);
  // Struck on the way: there, now.
  else if (!scene && r.events?.some((e) => BIG.has(e.type))) { const haul = takeHaul(seat, after); if (play.filmArrive(seat, 'skill', 0)) showHaul(seat, haul, after); }
  clearTimeout(timer); timer = 0;
  botUpdate();
}
// The plan in a few words, for the banner.
export function planText(s, seat, plan) {
  if (!plan) return 'stays where they are';
  const me = s.players[seat], c = plan.cell, cell = grid.cells[c];
  if (plan.order === 'away') return 'keeps out of its reach';
  if (plan.monster) return `goes after the ${monsterDef(plan.monster)?.label ?? 'monster'}`;
  if (c === me.pos) return 'stays here';
  const mate = s.players.find((p) => p !== me && !p.dead && p.pos === c);
  if (mate) return `goes to ${mate.name}`;
  if (['with', 'guard'].includes(plan.order)) return `stays with ${s.players[me.order?.seat]?.name ?? 'you'}`;
  const inside = cell?.area === 'indoor' ? buildingName(c) : null, fresh = !(s.used ?? []).includes(c);
  const what = !fresh ? '' : { investigation: 'to search', research: 'to research', equipment: 'for equipment', key: 'for a key', whiteDice: 'for a die', blackDice: 'for a die' }[cell?.marker] ?? '';
  if (inside) return `heads for the ${inside.replace(/^the /i, '')}${what ? `, ${what}` : ''}`;
  if (what) return `goes ${what}`;
  const near = s.monsters.filter((m) => m.pos >= 0).sort((a, b) => cellRange(grid, a.pos, me.pos) - cellRange(grid, b.pos, me.pos))[0];
  const site = siteNameAt(cell, grid, c)?.replace(/ \(.*/, '').replace(/^the /i, '');
  if (site) return `heads for the ${site}`;
  if (near) return `${cellRange(grid, near.pos, c) < cellRange(grid, near.pos, me.pos) ? 'closes in on' : 'keeps clear of'} the ${monsterDef(near.kind)?.label ?? 'monster'}`;
  const sub = AREAS[cell?.area]?.subs?.[cell?.sub]?.label;
  return sub && cell.sub !== 'ground' ? `heads for the ${sub.toLowerCase()}` : 'moves on';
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
  if (!filmed() && ['move', 'choose', 'drive', 'board'].includes(a.type)) play.showBotTarget?.(pl.pos, pl.colour, seat);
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
  const fresh = banner.lines.length > 0 && !play.traveling?.() && !play.planning?.();
  const key = !fresh ? '' : [...banner.lines].reverse().find((t) => IMPORTANT.test(t)) ?? banner.lines.at(-1) ?? '';
  const said = key.replace(new RegExp(`^${name}('s)? `), '').replace(/\.$/, '') || (banner.plan ?? '');
  el.innerHTML = `<span class="bb-chip" style="background:${pl?.colour ?? '#888'}">${esc(callName(s, pl))}</span>` +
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
  clearTimeout(timer); timer = 0; step.since = 0; step.pending = null; bot = null; fails = 0; lastAction = ''; banner = null;
  drawBanner();
  play?.showBotTarget?.(null);
}
