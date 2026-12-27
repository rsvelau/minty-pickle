// Play online (docs/ONLINE.md): the screens around an online game. Create a room or join one with its code, the
// lobby (seats from your own roster, the host's settings, Start), and in the game a line saying whose decision it is,
// with the vote to skip a player who has been idle a minute. The game itself is drawn by the play view from the
// server's updates (play.js goOnline); its end is settled on this profile (game/profile.js finishOnlineGame).
//
// The server's address: VITE_SERVER_URL at build time; the dev edition can also type one in (default: the local
// server, npm run server). The player edition without an address doesn't offer online play.
import { connectOnline } from '../net/remoteSession.js';
import { setReportContext } from './errorReport.js';
import { sacrificeSeat, SEATS } from '../game/rules.js';
import { powerLevel, bestStats, STATS } from '../game/cards/characters.js';
import { SYNERGY_BY_ID } from '../game/cards/synergies.js';
import { tocGradesOf } from '../game/toc.js';
import { cardName } from '../game/home/gear.js';
import { MONSTER_CARDS, SKULL, starLabel } from '../game/cards/monsters.js';
import { available, unavailableWhy, injured } from '../game/roster.js';
import { finishOnlineGame, leaveOnlineGame, onlineHome, refreshSeats } from '../game/profile.js';
import { currentProfile, saveProfile } from '../play/profileStore.js';
import { storage } from './config.js';
import { setLocalSeats, setOnlineNote, setOnlineHost, showRemoteBot, botPause } from '../play/bots.js';
import { toast } from './files.js';
import { DEV, PLAYER } from './edition.js';

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
setReportContext(() => (conn?.code ? { code: conn.code } : {}));
const BUILT_URL = env.VITE_SERVER_URL || '';
export const LOCAL_URL = 'ws://localhost:8787/play';
// Where the game server is (null: online play isn't offered).
export function serverUrl() {
  // ('/play': the site's own server, wherever it is: server/worker.js.)
  if (BUILT_URL.startsWith('/')) return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${BUILT_URL}`;
  if (BUILT_URL) return BUILT_URL;
  return DEV ? storage.prefs.get('serverUrl', LOCAL_URL) : null;
}
export const onlineOffered = () => !!serverUrl() || DEV;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STAR_CHOICES = [[0, 'Any'], ...[1, 2, 3, 4, 5, SKULL].filter((n) => MONSTER_CARDS.some((c) => c.stars === n)).map((n) => [n, starLabel(n)])];

// The shell's side (app/gameShell.js passes these in: initOnline).
let shell = null;
export function initOnline(api) { shell = api; }

let conn = null;          // the connection (net/remoteSession.js)
let inGame = false;       // the game has started and is on the board
let lastRoom = null;
let actorSince = 0;       // when the decision now waiting began (this device's clock: the server has the real one)
let lastActorKey = '';
let noteTimer = 0;

export const onlineActive = () => !!conn;
export const onlineInGame = () => inGame;

// --- connecting ---------------------------------------------------------------------------------
function connect(join, name) {
  disconnect();
  const url = serverUrl();
  let opened = false;
  conn = connectOnline({
    url, name, join, playback: true,
    onRoom: (room) => {
      opened = true;
      lastRoom = room;
      if (room.phase !== 'over') rememberGame(room.code);
      if (!inGame && room.phase === 'lobby') showLobby();
      drawNote();
    },
    onUpdate: (state, events, by) => {
      if (!inGame) {
        inGame = true;
        conn.show(state);
        shell.enterOnlineGame(conn, lastRoom);
        // The controls are this player's only on their own seats (not while a bot plays one for them).
        setLocalSeats((seat) => { const s = lastRoom?.seats?.[seat]; return !!s && s.owner === conn?.you && !s.bot && !lastRoom?.skipping?.includes(seat); });
        setOnlineHost(() => lastRoom?.host === conn?.you);
        shell.play.remoteUpdate(state, events);
        drawNote();
        return;
      }
      playback.push({ state, events, by });
      drain();
    },
    onEnd: (results) => {
      rememberGame(null);
      const pend = finishOnlineGame(currentProfile(), results, conn?.you);
      if (pend) saveProfile();
    },
    onError: (error, fatal) => {
      toast(error);
      if (!fatal && opened) { if (!inGame && lastRoom?.phase === 'lobby') showLobby(true); return; }   // (a pick the server refused: back to what stands)
      if (fatal) rememberGame(null);   // that game is gone, or not for us
      if (inGame) return;              // (onClose follows: the board stays up to look at)
      disconnect();
      showOnline();
    },
    onDrop: () => { drawNote(); toast('Lost the connection: trying again…'); },
    onBack: () => { drawNote(); toast('Back in the game.'); },
    onClose: (why) => {
      if (!conn) return;
      toast(why === 'replaced' ? 'You opened this game somewhere else, so it stopped here.'
        : inGame ? 'Lost the connection to the game. Play online → Join with the same code to try again.' : 'Can\'t reach the game server.');
      const code = conn.code;
      conn = null;
      drawNote();
      if (!inGame) showOnline(code);
    },
  });
}
// The game this player is in, kept on the device: after a reload (a phone closes tabs it isn't showing), Play online
// offers the way back. Forgotten when the game ends, or when they leave it.
const REMEMBER_MS = 60 * 60_000;
const rememberGame = (code) => storage.prefs.set('onlineGame', code ? { code, at: Date.now() } : null);
function rememberedGame() {
  const g = storage.prefs.get('onlineGame', null);
  return g?.code && Date.now() - g.at < REMEMBER_MS ? g.code : '';
}
// --- playback: a bot's moves at this player's Bot speed -------------------------------------------------
// The server paces its bots (server/room.js BOT_PACE, like Fast); this device plays each bot update out and lets it
// sit as long as Game settings → Bot speed says (and on Watch, until the board has finished moving) before the next.
// Other players' moves are shown as they come. Far behind (a long backlog), it hurries to catch up.
const playback = [];
let holdUntil = 0, drainTimer = 0;
const CATCH_UP = 12;   // updates waiting: past this, bot pauses shrink
function drain() {
  clearTimeout(drainTimer); drainTimer = 0;
  while (playback.length && conn) {
    const wait = holdUntil - performance.now();
    const watching = holdUntil && botPause('').wait && shell.play.busy() && playback.length < CATCH_UP;
    if (wait > 0 || watching) { drainTimer = setTimeout(drain, Math.max(60, Math.min(wait, 250))); return; }
    const { state, events, by } = playback.shift();
    const prevLogN = conn.state?.logN ?? 0;
    conn.show(state);
    shell.play.remoteUpdate(state, events);
    if (by?.bot) {
      showRemoteBot(by.seat, { type: by.type }, prevLogN);
      const p = botPause(by.type);
      holdUntil = performance.now() + p.ms * (playback.length >= CATCH_UP ? 0.25 : 1);
    } else holdUntil = 0;
    drawNote();
  }
}

// Leaving a game under way on purpose (the menu): our investigators in it are Demoralized now, as the rules say for
// a player who drops (a bot plays them on).
export function leaveGame() {
  const st = shell?.play.session.state;
  if (conn && inGame && st && st.phase !== 'over') {
    const ids = (lastRoom?.seats ?? []).filter((s) => s?.owner === conn.you && !s.bot).map((s) => s.character.id);
    leaveOnlineGame(currentProfile(), ids);
    saveProfile();
  }
  disconnect();
}
// Leave the room (the seat is played by a bot if a game is on: the server's rules).
export function disconnect() {
  const c = conn;
  if (c) rememberGame(null);
  conn = null;
  inGame = false;
  lastRoom = null;
  playback.length = 0; holdUntil = 0; clearTimeout(drainTimer); drainTimer = 0;
  c?.close();
  setLocalSeats(null);
  setOnlineHost(null);
  drawNote();
}

// --- Play online: create or join ------------------------------------------------------------------
export function showOnline(code = '') {
  const prof = currentProfile();
  const name = storage.prefs.get('onlineName', prof.name);
  const back = code || rememberedGame();
  shell.openScreen(`
    <button class="screen-back" data-back>‹ Back</button>
    <h2 class="screen-title">Play online</h2>
    <p class="screen-note">Play with friends: one of you creates a game and shares its code; the others join with it. Everyone brings investigators from their own roster.</p>
    <h3 class="screen-sub">Your name</h3>
    <input type="text" id="onName" class="screen-input" maxlength="40" value="${esc(name)}" autocomplete="nickname" />
    <div class="screen-menu on-menu">
      ${back ? `<button class="primary" id="onBack" data-focus>Back to game ${esc(back)}<small>You were in this game: your seat is kept for you</small></button>` : ''}
      <button class="primary" id="onCreate"${back ? '' : ' data-focus'}>Create a game<small>You're the host: you pick the settings and start</small></button>
    </div>
    <h3 class="screen-sub">Join a game</h3>
    <div class="save-map">
      <input type="text" id="onCode" class="screen-input on-code-input" maxlength="5" placeholder="CODE" value="${esc(code)}" autocapitalize="characters" autocomplete="off" spellcheck="false" />
      <button class="primary" id="onJoin">Join</button>
    </div>
    ${DEV ? `<h3 class="screen-sub">Server (dev)</h3>
    <input type="text" id="onUrl" class="screen-input" value="${esc(serverUrl())}" spellcheck="false" />
    <p class="screen-note">The local server: <code>npm run server</code> (${esc(LOCAL_URL)}).</p>` : ''}`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', () => { disconnect(); shell.showTitle(); });
    const who = () => {
      const n = el.querySelector('#onName').value.trim() || prof.name;
      storage.prefs.set('onlineName', n);
      if (DEV) storage.prefs.set('serverUrl', el.querySelector('#onUrl').value.trim() || LOCAL_URL);
      return n;
    };
    el.querySelector('#onBack')?.addEventListener('click', () => connect({ code: back }, who()));
    el.querySelector('#onCreate').addEventListener('click', () => connect({ create: true }, who()));
    const join = () => {
      const c = el.querySelector('#onCode').value.trim().toUpperCase();
      if (c.length !== 5) { toast('A game code has 5 letters.'); el.querySelector('#onCode').focus(); return; }
      connect({ code: c }, who());
    };
    el.querySelector('#onJoin').addEventListener('click', join);
    el.querySelector('#onCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    el.querySelector('#onCode').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
  });
}

// --- the lobby -----------------------------------------------------------------------------------
// Investigators this player can bring: available (not Demoralized, not fallen) and not seated already.
function myChoices(room, keep = null) {
  const seated = new Set(mySeated(room));
  return currentProfile().roster.characters.filter((c) => !cannotCome(c) && (!seated.has(c.id) || c.id === keep));
}
const mySeated = (room, except = -1) => (room.seats ?? []).filter((s) => s?.owner === conn.you && s.seat !== except).map((s) => s.character.id);
const myVan = (room) => (room.host === conn.you ? (room.toc ?? []).map((c) => c.id) : []);
// Why this investigator can't come (null: they can).
const cannotCome = (c) => (!available(c) ? unavailableWhy(c) : currentProfile().home?.assign?.[c.id] === 'training' ? 'in the Training Yard' : null);
// What our Home Base sends with these investigators.
const homeWith = (ids, van) => onlineHome(currentProfile(), ids, van.filter((id) => !ids.includes(id)));
const charOption = (c, picked) => `<option value="${esc(c.id)}"${c.id === picked ? ' selected' : ''}>${esc(c.name)} · ${powerLevel(c).rating}${injured(c) ? ' · hurt' : ''}</option>`;
const characterData = (id) => {
  const c = currentProfile().roster.characters.find((x) => x.id === id);
  return c ? JSON.parse(JSON.stringify(c)) : null;
};

function showLobby(fresh = false) {
  const room = lastRoom;
  if (!room || !conn) return;
  const isHost = room.host === conn.you;
  const nameOf = (pid) => room.clients.find((c) => c.pid === pid)?.name ?? pid;
  const n = room.settings.players;
  const seats = Array.from({ length: n }, (_, k) => room.seats[k]);
  const ready = seats.every(Boolean);
  const unavailable = currentProfile().roster.characters.filter(cannotCome);
  const helps = Object.entries(room.synergies ?? {}).filter(([id]) => SYNERGY_BY_ID[id]).map(([id, g]) => `${SYNERGY_BY_ID[id].name} ${g}`);
  drawLobby(`
    <button class="screen-back" data-back>‹ Leave</button>
    <h2 class="screen-title">Online game</h2>
    <div class="on-code"><span>Game code</span><b id="onCodeBig">${esc(room.code)}</b><button class="ghost" id="onCopy">Copy</button></div>
    <p class="screen-note">Share the code: friends choose Play online → Join.</p>
    <h3 class="screen-sub">Players</h3>
    <ul class="on-players">${room.clients.map((c) => `<li class="${c.connected ? '' : 'away'}"><i></i>${esc(c.name)}${c.pid === room.host ? ' <small>host</small>' : ''}${c.pid === conn.you ? ' <small>you</small>' : ''}</li>`).join('')}</ul>
    <h3 class="screen-sub">Investigators</h3>
    ${isHost ? `<div class="seg" id="onPlayers">${[1, 2, 3, 4].map((k) => `<button data-n="${k}" class="${k === n ? 'on' : ''}">${k}</button>`).join('')}</div>` : ''}
    <div class="on-seats">${seats.map((s, k) => seatHTML(room, s, k, isHost, nameOf)).join('')}</div>
    ${unavailable.length ? `<p class="screen-note">Not offered: ${unavailable.map((c) => `${esc(c.short ?? c.name)} (${esc(cannotCome(c))})`).join(', ')}.</p>` : ''}
    ${tocHTML(room, isHost, nameOf)}
    ${helps.length ? `<h3 class="screen-sub">From Home Base</h3><p class="screen-note">For the whole team: ${esc(helps.join(' · '))}.</p>` : ''}
    <h3 class="screen-sub">Difficulty</h3>
    ${isHost ? `<div class="seg" id="onStars">${STAR_CHOICES.map(([k, label]) => `<button data-stars="${k}" class="${k === room.settings.stars ? 'on' : ''}">${label}</button>`).join('')}</div>`
      : `<p class="screen-note">${room.settings.stars ? `A ${starLabel(room.settings.stars)} monster` : 'Any monster'} (the host chooses).</p>`}
    ${isHost ? `<button class="primary screen-go" id="onStart" ${ready ? '' : 'disabled'}>${ready ? 'Start the night' : 'Fill every seat to start'}</button>`
      : `<p class="screen-note on-wait">${ready ? `Waiting for ${esc(nameOf(room.host))} to start.` : 'Waiting for every seat to be filled.'}</p>`}`, fresh);
}
// The lobby changes whenever anyone does anything: only what changed is redrawn, so a list someone has open stays open,
// and the page stays where it was scrolled to. The taps are heard on the card itself, which stays.
function drawLobby(html, fresh = false) {
  const card = document.querySelector('#screen:not([hidden]) > .screen-card.on-lobby');
  if (card && !fresh) {
    const next = document.createElement('div');
    next.innerHTML = html;
    patchChildren(card, next);
    return;
  }
  shell.openScreen(html, (el) => {
    const c = el.querySelector('.screen-card');
    c.classList.add('on-lobby');
    c.addEventListener('click', lobbyTap);
    c.addEventListener('change', lobbyPick);
  });
}
const sameTag = (a, b) => a.nodeType === 1 && b.nodeType === 1 && a.tagName === b.tagName && a.tagName !== 'SELECT' && a.cloneNode(false).isEqualNode(b.cloneNode(false));
function patchChildren(old, next) {
  if (old.childNodes.length !== next.childNodes.length) { old.replaceChildren(...next.childNodes); return; }
  [...old.childNodes].forEach((a, k) => {
    const b = next.childNodes[k];
    if (a.isEqualNode(b)) return;
    if (sameTag(a, b)) patchChildren(a, b); else a.replaceWith(b.cloneNode(true));
  });
}
async function lobbyTap(e) {
  const b = e.target.closest('button');
  if (!b || !conn) return;
  if ('back' in b.dataset) { disconnect(); showOnline(); } else if (b.id === 'onCopy') {
    const { code } = lastRoom;
    try { await navigator.clipboard.writeText(code); toast('Code copied.'); } catch { toast(`The code is ${code}.`); }
  } else if (b.dataset.n) conn.settings({ players: Number(b.dataset.n) });
  else if (b.dataset.stars) conn.settings({ stars: Number(b.dataset.stars) });
  else if (b.dataset.leave) { const k = Number(b.dataset.leave); conn.leaveSeat(k, homeWith(mySeated(lastRoom, k), myVan(lastRoom))); } else if (b.id === 'onStart') conn.start();
}
function lobbyPick(e) {
  const sel = e.target;
  if (!conn) return;
  if (sel.dataset.take) {
    if (!sel.value) return;
    const c = characterData(sel.value);
    const k = Number(sel.dataset.take);
    if (c) (sel.dataset.bot ? conn.botSeat : conn.takeSeat)(k, c, homeWith([...mySeated(lastRoom, k), c.id], myVan(lastRoom)));
  } else if (sel.dataset.van) {
    const van = myVan(lastRoom);
    van[Number(sel.dataset.van)] = sel.value;
    const ids = [...new Set(van.filter(Boolean))];
    conn.toc(ids.map(characterData).filter(Boolean), homeWith(mySeated(lastRoom), ids));
  }
}
// The van (docs/TOC.md): the host fills it from their own roster, as many seats as their Mechanic Shop has fitted.
function tocHTML(room, isHost, nameOf) {
  const van = room.toc ?? [];
  const open = isHost ? refreshSeats(currentProfile()) : 0;
  if (!open && !van.length) return '';
  const grades = tocGradesOf(van);
  const gives = STATS.filter((st) => grades[st.id]).map((st) => `${st.icon} ${st.label} ${grades[st.id]}`);
  const taken = new Set([...mySeated(room), ...van.map((c) => c.id)]);
  // The filled seats, then one empty one: they fill in order.
  const rows = Array.from({ length: Math.min(open, van.length + 1) }, (_, k) => {
    const who = van[k]?.id;
    const opts = currentProfile().roster.characters.filter((c) => !cannotCome(c) && (c.id === who || !taken.has(c.id)));
    return `<div class="on-seat"><span class="ng-seat ng-toc">T${k + 1}</span><div class="on-seat-body"><select class="screen-select" data-van="${k}" aria-label="Van seat ${k + 1}">` +
      `<option value="">${who ? 'Empty this seat' : 'Empty seat…'}</option>${opts.map((c) => charOption(c, who)).join('')}</select></div></div>`;
  }).join('');
  return `<h3 class="screen-sub">In the van</h3>
    ${isHost ? `<div class="on-seats">${rows}</div>` : `<p class="screen-note">${esc(van.map((c) => c.name).join(', '))}, from ${esc(nameOf(room.host))}'s roster.</p>`}
    <p class="screen-note">They help every hunter with their best stats (B and up). ${gives.length ? `Now: ${esc(gives.join(', '))}.` : 'No stat at B or better yet.'}</p>`;
}
function seatHTML(room, s, k, isHost, nameOf) {
  const tag = `<span class="ng-seat" style="background:${SEATS[k].colour}">P${k + 1}</span>`;
  const pick = (bot, picked = '') => `<select class="screen-select" data-take="${k}"${bot ? ' data-bot="1"' : ''}>` +
    `<option value="">${bot ? 'Bot plays one of yours…' : picked ? 'Change…' : 'Take this seat with…'}</option>${myChoices(room, picked).map((c) => charOption(c, picked)).join('')}</select>`;
  if (!s) {
    return `<div class="on-seat">${tag}<div class="on-seat-body"><span class="on-empty">Empty</span>${pick(false)}${isHost ? pick(true) : ''}</div></div>`;
  }
  const mine = s.owner === conn.you;
  const who = s.bot ? `Bot · ${esc(nameOf(s.owner))}'s` : esc(nameOf(s.owner));
  const best = bestStats(s.character).map((x) => x.label).join(' & ');
  const gear = s.gear ? `<small>Carrying: ${esc(cardName({ cardId: s.gear.id, quality: s.gear.quality }))}</small>` : '';
  return `<div class="on-seat${mine ? ' mine' : ''}">${tag}<div class="on-seat-body"><b>${esc(s.character.name)}</b>` +
    `<small>${who} · ${powerLevel(s.character).rating} · ${esc(best)}</small>${gear}` +
    `${mine && !s.bot ? pick(false, s.character.id) : ''}${mine || (isHost && s.bot) ? `<button class="ghost" data-leave="${k}">${s.bot ? 'Remove bot' : 'Leave seat'}</button>` : ''}</div></div>`;
}

// --- in the game: whose decision, and the vote ------------------------------------------------------
const IDLE_SECONDS = 60;
// No box of its own: it covered the monster tracker and the banners (designer, 2026-12-26). The dock's status line shows
// it (playView.js), and the Scouting screen, which covers the dock (panels.js): both through bots.js onlineNote.
let lastNote = '';
function note() {
  const st = shell?.play.session.state;
  if (!conn || !inGame || !st || st.phase === 'over') return null;
  const room = lastRoom;
  const seat = sacrificeSeat(st);
  const s = room?.seats?.[seat];
  const owner = room?.clients.find((c) => c.pid === s?.owner);
  const name = `<b>${esc(owner?.name ?? 'A player')}</b>`;
  const skipped = !!room?.skipping?.includes(seat);
  const wait = (html) => ({ mine: false, seat, html });
  if (conn.dropped) return wait('📡 <b>Reconnecting…</b> your seat is kept');
  if (s?.bot) return wait(`🤖 ${name}'s bot is playing…`);
  if (skipped) return wait(`🤖 ${s?.owner === conn.you ? 'You were' : `${name} was`} skipped: a bot is playing…`);
  if (s?.owner === conn.you) return { mine: true, seat, html: '<b>Your turn</b> · ' };
  if (owner && !owner.connected) return wait(`🤖 ${name} dropped: a bot steps in…`);
  if (Date.now() - actorSince < IDLE_SECONDS * 1000) return wait(`⏳ ${name} is deciding…`);
  if (room?.votes?.includes(conn.you)) return wait(`⏳ ${name} is away · you voted to skip`);
  return wait(`⏳ ${name} is away <button type="button" class="on-vote" data-vote>Vote to skip</button>`);
}
// Keep it fresh: after every update, and each second (the idle minute runs on its own).
function drawNote() {
  const st = shell?.play.session.state;
  const on = !!conn && inGame && !!st && st.phase !== 'over';
  if (on) {
    const key = `${sacrificeSeat(st)}:${st.round}:${st.phase}:${st.cur}`;
    if (key !== lastActorKey) { lastActorKey = key; actorSince = Date.now(); }
    noteTimer ||= setInterval(drawNote, 1000);
  } else { clearInterval(noteTimer); noteTimer = 0; }
  setOnlineNote(on ? note : null);
  const now = note()?.html ?? '';
  if (now !== lastNote) { lastNote = now; shell?.renderPlay(); }
}
document.addEventListener('click', (e) => { if (e.target.closest?.('[data-vote]')) conn?.voteSkip(); });
export { PLAYER };
