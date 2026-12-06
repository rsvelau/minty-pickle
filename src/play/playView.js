// The play demo on the board: HUD, dice tray, clock, direction choices,
// and the Investigate prompt.

import { renderTocUi } from './tocPanel.js';
import * as THREE from 'three';
import { PLAYER } from '../app/edition.js';
import { createPlay, obolCounts, OBOL_TYPES, OBOLS, monsterDef, defaultConfig, formatClock } from './play.js';
import { terrainify, terrainHeight } from '../render/terrain.js';
import { cellLabel } from '../core/state.js';
import { defenseLeft, defenseValue } from '../game/combat.js';
import { WATER_Y, grid, ui } from '../app/config.js';
import { toast } from '../app/files.js';
import { $ } from '../app/dom.js';
import { openCrate, renderCrate, craftUI, dmgIcon, hitText, injuryPips, markCaseNew, obolHTML, renderAsk, renderSacrifice, renderCasebook, renderIntent, renderInventory, renderTeam, renderSkillBadge, openStrike, renderScouting, renderRevealSheet, showCard, showObol, renderEventChoice, equipmentFound, evidenceFound, crafted, eventShown } from './panels.js';
import { objectiveLive } from '../game/objectives/scripts.js';
import { memorialsLive, memorialCells } from '../game/objectives/verbs.js';
import { feedUpdate, feedReset } from './feed.js';
import { luckLeft } from '../game/stats.js';
import { initBots, botUpdate, botsReset, botActing, othersActing } from './bots.js';
import { initBotWatch, watchUpdate, watchReset } from './botWatch.js';
import { describeItem, itemIcon } from '../game/objectives/verbs.js';
import { sightOn, hidesUntilSeen } from '../game/sight.js';
import { RANGE, cellRange } from '../game/cards/injuries.js';
import { __set_markerHidden, __set_markerExtras, __set_markerUsed, markers, refreshMarkers, refreshPropsAndWalls, visibleTop } from '../render/board.js';
import { camera, cellToWorld, controls, scene, wake } from '../render/scene.js';
import { crateAt, turnsLeftInNight } from '../game/carePackage.js';
import { sheetOpen } from './sheets.js';
import { lightLevels } from '../render/tileLook.js';
import { onGameUpdate } from '../app/gameShell.js';
import { EVENT_BY_ID } from '../game/cards/events.js';
import { setPowerOut } from '../render/tileLook.js';

// Module state: assigned by init() below, in the same order as before the split.
export let PIPS, choiceButtons, projTmp, gameConfig, play;

// Run once at startup (called from src/main.js, in order).
export function init() {
  // --- Play demo -------------------------------------------------------------------
  PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  $('#playDie').innerHTML = '<i></i>'.repeat(9);
  $('#hudDie').innerHTML = '<i></i>'.repeat(9);

  // Round tap targets over each option, pointing the way you'd go.
  choiceButtons = [];
  projTmp = new THREE.Vector3();
  gameConfig = loadConfig();

  // (For checking the board's notices from a test page: window.__ui.)
  if (typeof window !== 'undefined') window.__ui = { eventShown, evidenceFound, equipmentFound, crafted, openCrate };
  play = createPlay({
    config: gameConfig,
    // Obols, Exhaust, crafting, victims: words and numbers on the board (combatFx.js), toasts for the rest.
    onObol: () => {},
    // A monster appears: say so (the camera goes to look at it).
    onMonster: ({ kind, cell }) => {
      const { x, y } = grid.coords(cell);
      toast(`The ${monsterDef(kind)?.label ?? 'monster'} has appeared at ${cellLabel(x, y)}.`);
    },
    // Evidence flies into the Case button; the unseen attack is a blob on the pawn (and, the first time, its card flies to the Case).
    onEvidence: (e) => { evidenceFound(e); markCaseNew(); },
    onAttacked: (e) => { if (e.first) { evidenceFound({ ...e, kind: 'attack', code: e.attack }); markCaseNew(); } },
    onNamed: (e) => showCard({ kind: 'named', monster: e.monster, correct: e.correct }),
    // Damage and skills show on the board (combatFx.js: blobs, lunges, tracers); the feed has the words.
    onDamage: () => {},
    onIntent: () => renderIntent(),
    // The end of the game: the window asking about another round (gameShell.js showGameEnd).
    onGameOver: () => window.dispatchEvent(new Event('game-end')),
    onNpc: () => {},
    onExhaust: () => {},
    onCraft: (e) => { craftUI.recipe = null; crafted(e); },
    onReset: () => { feedReset(); botsReset(); watchReset(); },
    // A Care Package falls: every camera turns to look at the purple portal.
    onCarePackage: (e) => {
      const { x, y } = grid.coords(e.cell);
      toast(`A Care Package falls at ${cellLabel(x, y)}: ${e.items} pieces of Equipment inside.`);
    },
    // The current player reaches a crate: open it.
    onCrateHere: (e) => { if (e.seat === play.session.state?.cur) openCrate(); },
    onNightWarning: (e) => toast(`The night is closing in: ${e.left} turns left.`),
    // Equipment found flies into the Skills button; an Event is a banner (or, with a choice, just its choice card).
    onCard: (e) => (e.deck === 'events' ? eventShown(e) : equipmentFound(e)),
    onEquip: () => {},
    onSacrifice: (e) => showCard({ kind: 'sacrifice', e }),
    onEscaped: (e) => showCard({ kind: 'escaped', e }),
    onMonsterRevealed: (e) => showCard({ kind: 'monster', monster: e.monster, correct: e.correct }),
    // A monster strikes: a brief, soft flash at the screen edges, in the colour
    // of its damage type (red, blue or green).
    onAttack: (e = {}) => {
      const el = $('#attackFlash');
      const rgb = { P: '170, 16, 20', M: '30, 80, 190', S: '20, 140, 50' }[e.attack] ?? '150, 10, 20';
      el.style.setProperty('--flash', `rgba(${rgb}, 0.55)`);
      el.classList.remove('on');
      void el.offsetWidth; // restart the fade
      el.classList.add('on');
    },
    grid, scene, camera, controls, cellToWorld, terrainify, cellLabel,
    cellTop: (i) => Math.max(visibleTop(i), WATER_Y) + 0.01,
    onChange: () => { wake(); renderPlay(); onGameUpdate(); syncPowerOut(); botUpdate(); watchUpdate(play.session?.state); },
    onUsed: () => { refreshMarkers(); refreshPropsAndWalls(); },
    // Markers just come into sight (src/game/sight.js): each hops (render/markers.js).
    onSighted: (cells) => { for (const c of cells) markers.hop(c); },
    onCollect: (i, type, text) => {
      const { x, y } = grid.coords(i);
      const p = cellToWorld(x, y);
      const fy = Math.max(visibleTop(i), WATER_Y) + terrainHeight(p.x, p.z, { bridge: grid.cells[i].bridge });
      markers.burst(type, p.x, fy, p.z, text);
    },
  });
  initBots(play);
  initBotWatch(play);
  __set_markerUsed((i) => ui.tool === 'play' && play.state.shownUsed.has(i));
  // Objectives appear once the monster is known (midnight, or named early), and only its own sites.
  // A Care Package replaces the Investigation marker it fell on.
  __set_markerHidden((i) => ui.tool === 'play' && ((grid.cells[i].marker === 'objective' && !objectiveLive(play.session.state ?? {}, grid, i)) || (grid.cells[i].marker === 'investigation' && !!crateAt(play.session.state ?? {}, i))
    // Markers in sight (src/game/sight.js): unknown until someone has (visibly) seen them.
    || (play.session.state && sightOn(play.session.state) && hidesUntilSeen(grid.cells[i].marker) && !play.state.shownSeen.has(i))));
  // Shadow People: the Missing-person memorials become optional objectives
  // (a pale blue flag): candles can be relit there.
  __set_markerExtras(() => (ui.tool === 'play' && play.session?.state && memorialsLive(play.session.state) ? memorialCells(play.board).map((i) => ({ i, type: 'shrine' })) : []));
  $('#playRoll').addEventListener('click', () => play.roll());
  document.querySelectorAll('#trayTarget [data-to]').forEach((b) => b.addEventListener('click', () => { trayTarget = b.dataset.to; renderTray(); }));
}

export function renderPlay() {
  if (ui.tool !== 'play') return;
  const s = play.state;
  // (A new game, a restart or a load: the end screen's "back to results" pill goes.)
  if (s.phase !== 'over') document.getElementById('endReturn')?.remove();
  // One-die face for the legacy die widgets: only while rolling, or for a
  // total a single die can show (moves can add up to 7+ with several dice).
  const f0 = s.phase === 'rolling' ? s.rollFace : s.roll;
  const face = PIPS[f0] ? f0 : 0;
  [...$('#playDie').children].forEach((el, n) => el.classList.toggle('on', !!face && PIPS[face].includes(n)));
  const roll = $('#playRoll');
  roll.disabled = !['idle', 'done'].includes(s.phase);
  const here = s.pos >= 0 ? (() => { const c = grid.coords(s.pos); return cellLabel(c.x, c.y); })() : '';
  const cur = s.players[s.cur];
  const chip = cur ? `<span class="who-chip" style="background:${cur.colour}">${cur.name}${cur.bot ? ' 🤖' : ''}</span> ` : '';
  $('#playStatus').innerHTML = chip + ({
    nostart: 'No Start space yet. Paint one (Spaces → Outdoor → Start space).',
    idle: `On <b>${here}</b>. Roll to move.`,
    rolling: 'Rolling…',
    slotting: `Slot dice into up to <b>${s.maxSlots}</b> movement slots${s.lit ? ' (in light: extra slot open)' : ''}, then Move.`,
    asking: `${s.ask?.relight ? 'A memorial. Relight your candle?' : s.ask?.ritual ? 'A ritual. Disrupt it?' : s.ask?.anchor ? 'An anchor. Destroy it?' : 'Investigation spot. Investigate?'} <b>${s.steps}</b> move${s.steps === 1 ? '' : 's'} left.`,
    revealing: 'Evidence! Choose a face-down card to turn over.',
    eventing: 'An event: make your choice.',
    over: play.session?.state?.won ? 'The investigators win: dawn, at last.' : play.session?.state?.lostInNight ? 'Lost in the night: dawn never came.' : 'Everyone is dead. The night wins.',
    moving: s.fast ? `Fast-forward ⏩ <b>${s.steps}</b> left` : `Running… <b>${s.steps}</b> left (press and hold the board to fast-forward)`,
    choosing: `${s.stopReason ? `Stopped at <b>${s.stopReason}</b>. ` : ''}Choose a direction: <b>${s.steps}</b> move${s.steps === 1 ? '' : 's'} left (${s.options.map((o) => o.name).join(', ')}). You can also roll and slot dice, use equipment or Alchemy.`,
    done: `On <b>${here}</b>. Roll again.`,
  }[s.phase] ?? '');
  // The pawn's light: whatever lights its cell (at the start, the van's headlights).
  const inHeadlights = s.pos >= 0 && grid.cells.some((c, j) => c.sub === 'start' && grid.startFront(j) === s.pos);
  const lightHere = s.pos >= 0 ? `Light <b>${Math.round(lightLevels[s.pos] * 100)}%</b>${inHeadlights ? ' (van headlights)' : ''} · ` : '';
  $('#playStats').innerHTML = `${lightHere}Turn <b>${s.turn}</b> · Black dice <b>${s.blackCount}</b> (everyone)` +
    ` · Obol bag <b>${s.bag.length}</b>` +
    (s.keys ? ` · Keys found <b>${s.keys.toString(2).split('').filter((b) => b === '1').length}</b>` : '');
  // Scoreboard: each player's cell and dice.
  $('#playBoard').innerHTML = s.players.map((p, k) => {
    const c = p.pos >= 0 ? grid.coords(p.pos) : null;
    const counts = obolCounts(p);
    const inDanger = s.monsters.some((mo) => mo.danger?.includes(k));
    const dangerType = s.monsters.flatMap((mo) => mo.dangerTypes?.[k] ?? [])[0];
    return `<div class="pl${k === s.cur ? ' cur' : ''}${p.dead ? ' dead' : ''}${inDanger && !p.dead ? ` danger${dangerType ? ` danger-${dangerType}` : ''}` : ''}" data-inv="${k}" title="${p.name}'s injuries and skills"><span class="chip" style="background:${p.colour}" title="Camera on ${p.name}">${p.name}${p.bot ? ' 🤖' : ''}${(p.carry ?? []).map((c) => `<i class="carry-ico${c.lit === false ? ' out' : ''}" title="${describeItem(c)}">${itemIcon(c.item)}</i>`).join('')}</span>` +
      `<span>${c ? cellLabel(c.x, c.y) : '–'}</span><span>White dice ${p.white}</span>` +
      `<span class="inj-row">${injuryPips(p)}${p.dead ? ' <b>Dead</b>' : inDanger ? ` <b class="${dangerType ? `dmg-${dangerType}` : ''}" style="${dangerType ? '' : 'color:#ff6a50'}">${dangerType ? dmgIcon(dangerType) : ''}In danger</b>` : ''}` +
      // Through the monster's next turn (Viper Hood, Ice Axe).
      `${!p.dead && p.enveloped ? ' <b style="color:#b98cff" title="Inside the Shambler: Encumbered, one die a turn, can\'t move. Three different elements split it open.">Enveloped</b>' : ''}` +
      `${!p.dead && p.camoRound === s.round ? ' <b style="color:#7fe08a">Camouflaged</b>' : ''}${!p.dead && p.bracedRound === s.round ? ' <b style="color:#9ec3ff">Braced</b>' : ''}` +
      `${!p.dead && p.spiritWard?.round === s.round ? ` <b style="color:#7fe0b4">${{ heal: 'Veiled', reflect: 'Penance', backlash: 'Backlash' }[p.spiritWard.kind]}</b>` : ''}` +
      // Rally (through the monster's turn), Toss (until injured), Drink (this turn); fallen, waiting on a Sacrifice.
      `${!p.dead && p.bonusDefense?.some((b) => b.round === s.round) ? ' <b style="color:#8fb6ff">Rallied</b>' : ''}${!p.dead && p.tossed ? ' <b style="color:#d9c27a">Steadied</b>' : ''}` +
      `${!p.dead && p.drinking ? ' <b style="color:#e08a5a">Stimulated</b>' : ''}${p.dying ? ' <b style="color:#ff6a50">Fallen</b>' : ''}` +
      // Objectives: what they carry, cleansed, escaped.
      `${(p.carry ?? []).map((c) => ` <b style="color:${c.lit === false ? '#8a8f98' : '#f3d27a'}">${describeItem(c)}</b>`).join('')}` +
      `${!p.dead && p.status?.cleanse ? ' <b style="color:#9fe6ff">Cleansed</b>' : ''}${p.escaped ? ' <b style="color:#7fe08a">Escaped</b>' : ''}` +
      `${!p.dead && p.pinned ? ' <b style="color:#ff9a5a">Pinned</b>' : ''}</span>` +
      `<span class="obol-row">${OBOL_TYPES.map((t) => `<span class="obol-count${counts[t] ? '' : ' zero'}" title="${OBOLS[t].label} Obols">${obolHTML(t)}${counts[t]}</span>`).join('')}</span></div>`;
  }).join('');
  $('#playBoard').innerHTML += s.monsters.map((mo) => {
    const c = grid.coords(mo.pos);
    return `<div class="pl monster-row"><span class="chip" style="background:#6a0a12">!</span>` +
      `<span>${monsterDef(mo.kind)?.label ?? mo.kind}</span><span>${cellLabel(c.x, c.y)}</span>` +
      // Skinwalker: Curseblood Rituals so far (the 3rd sets off a Global Attack).
      `${mo.rituals ? `<span style="color:#c58aff">Ritual ${mo.rituals}/3</span>` : ''}</div>`;
  }).join('');
  $('#playLog').innerHTML = s.log.map((l) => `<li>${l}</li>`).join('');
  renderTray();
  renderClock();
  renderAsk();
  renderSacrifice();
  renderEventChoice();
  renderIntent();
  renderRevealSheet();
  if (!$('#casebook').hidden) renderCasebook();
  if (!$('#inventory').hidden) renderInventory();
  if (!$('#teamSheet').hidden) renderTeam();
  renderSkillBadge();
  renderScouting();
  feedUpdate(play.session.state);
  // Floating bar.
  [...$('#hudDie').children].forEach((el, n) => el.classList.toggle('on', !!face && PIPS[face].includes(n)));
  // The dock's big button does what comes next: Roll, then Move (the dice
  // slotted), then End turn; the tray keeps its own buttons too.
  const hud = $('#hudRoll'), tm = $('#trayMove'), te = $('#trayEnd');
  const ss = play.session?.state;
  const hidingNow = s.phase === 'idle' && !!ss?.players?.[ss.cur]?.hiding;
  const next = s.phase === 'driving' ? ['park', 'Park the truck']
    : hidingNow ? ['roll', 'Come out & roll']
    : !roll.disabled ? ['roll', 'Roll']
    : !tm.hidden && !tm.disabled ? ['move', tm.textContent]
      : ['slotting', 'choosing'].includes(s.phase) && !te.hidden && !te.disabled ? ['end', 'End turn'] : ['roll', 'Roll'];
  hud.dataset.act = next[0];
  hud.textContent = next[1];
  hud.disabled = next[0] === 'roll' && roll.disabled;
  // A bot is playing (play/bots.js): say who, and the controls wait (body.bot-turn).
  if (botActing() || othersActing()) {
    const who = ss?.players?.[ss.reactions?.[0]?.seat ?? ss.cur];
    $('#hudStatus').innerHTML = botActing() ? `${chip}🤖 <b>${who?.name ?? 'A bot'}</b> is playing…` : `${chip}⏳ <b>${who?.name ?? 'Someone'}</b> is deciding…`;
    renderChoices();
    renderCrateBtn();
    $('#stayBtn').hidden = true;
    return;
  }
  $('#hudStatus').innerHTML = chip + ({
    nostart: 'Paint a Start space first.',
    driving: `🛻 Driving the truck · <b>${ss?.drive?.steps ?? 0}</b> spaces of road left · tap an arrow, or Park`,
    idle: hidingNow ? `Hiding at <b>${here}</b>: out of reach. Roll to come out, or 🫥 Stay hidden.` : `On <b>${here}</b>${s.pos >= 0 ? ` · light ${Math.round(lightLevels[s.pos] * 100)}%` : ''}. Roll.` +
      (play.anyRunning() ? (s.fast ? ' · ⏩' : ' · <span class="muted">hold board to fast-forward</span>') : ''),
    rolling: 'Rolling…',
    slotting: s.pool.some((d) => d.spent) ? 'Slot more, adjust defense, or end turn' : `Slot dice · move <b>${play.slotTotal()}</b>`,
    moving: s.fast ? `Fast-forward ⏩ <b>${s.steps}</b> left` : `Running… <b>${s.steps}</b> left · hold to fast-forward`,
    choosing: `${s.stopReason ? `<b>${s.stopReason}</b> · ` : ''}Tap an arrow · <b>${s.steps}</b> left${play.slotTotal() ? ` +${play.slotTotal()}` : ''}`,
    asking: `${s.ask?.relight ? 'Relight?' : s.ask?.ritual ? 'Disrupt the ritual?' : s.ask?.anchor ? 'Destroy the anchor?' : 'Investigate?'} · <b>${s.steps}</b> left`,
    scouting: 'Scouting: choose a card',
    revealing: 'Evidence! Choose a card',
    eventing: 'An event: make your choice',
    over: ss?.won ? '☀ The investigators win' : ss?.lostInNight ? '☾ Lost in the night' : '☠ Everyone is dead',
    done: `On <b>${here}</b>. Roll again.`,
  }[s.phase] ?? '');
  renderChoices();
  renderCrateBtn();
  $('#stayBtn').hidden = !(ui.tool === 'play' && hidingNow);
}
export function renderChoices() {
  const host = $('#playChoices');
  const s = play.state;
  const opts = ui.tool === 'play' && ['choosing', 'driving'].includes(s.phase) ? s.options : [];
  const key = opts.map((o) => o.i).join(',');
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren();
  choiceButtons = opts.map((o) => {
    const b = document.createElement('button');
    b.className = 'choice-btn';
    b.setAttribute('aria-label', `Move ${o.name}`);
    b.innerHTML = '<span>↑</span>';
    b.addEventListener('click', (e) => { e.stopPropagation(); play.choose(o.i); });
    host.appendChild(b);
    return { b, o };
  });
  positionChoices();
}
export function screenOf(i) {
  const { x, y } = grid.coords(i);
  const p = cellToWorld(x, y);
  const c = grid.cells[i];
  projTmp.set(p.x, Math.max(visibleTop(i), WATER_Y) + terrainHeight(p.x, p.z, { bridge: c.bridge }) + 0.05, p.z).project(camera);
  return { x: (projTmp.x + 1) / 2 * window.innerWidth, y: (1 - projTmp.y) / 2 * window.innerHeight, behind: projTmp.z > 1 };
}
export function positionChoices() {
  if (!choiceButtons.length) return;
  const from = screenOf(play.state.pos);
  for (const { b, o } of choiceButtons) {
    const to = screenOf(o.i);
    // Sit on the option cell, but at least 72 px out from the pawn so the
    // buttons never overlap when zoomed out.
    const dx = to.x - from.x, dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    const r = Math.max(len, 72);
    b.style.left = `${from.x + (dx / len) * r}px`;
    b.style.top = `${from.y + (dy / len) * r}px`;
    b.style.visibility = to.behind ? 'hidden' : 'visible';
    const ang = Math.atan2(dx, -dy);
    b.firstChild.style.transform = `rotate(${ang}rad)`;
  }
}
// Game settings (the adjustable mechanics), saved on this device.
export const CONFIG_KEY = 'minty-pickle.gameConfig';
// The player edition (app/edition.js) plays the default rules: only these choices are kept (the New game screen's
// and the display switches); everything else is the default, whatever was saved.
export const PLAYER_KEYS = new Set(['players', 'bots', 'movement', 'monsterStars', 'seatCharacters', 'tocCharacters',
  'botSpeed', 'botReceipts', 'botFly', 'teamStrip', 'roundSummary', 'botTrails', 'monsterRoute']);
export function loadConfig() {
  const cfg = defaultConfig();
  try {
    const saved = JSON.parse(localStorage.getItem(CONFIG_KEY) ?? 'null');
    if (saved && typeof saved === 'object') {
      for (const k of Object.keys(cfg)) {
        if (PLAYER && !PLAYER_KEYS.has(k)) continue;
        if (k === 'obols') {
          for (const t of OBOL_TYPES) if (Number.isFinite(saved.obols?.[t])) cfg.obols[t] = saved.obols[t];
        } else if (k === 'monster' && (saved.configVersion ?? 1) < 3) {
          // Saved before the monster setting mattered: use today's default.
        } else if (typeof saved[k] === typeof cfg[k]) cfg[k] = saved[k];
      }
    }
  } catch { /* defaults */ }
  return cfg;
}
export function saveConfig() {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify({ ...gameConfig, configVersion: 3 })); } catch { /* ignore */ }
}

// Game clock: "11:05 PM · Turn 2/12"; from midnight on, just the time.
export function renderMoveMode() {
  const b = $('#moveModeBtn');
  b.hidden = ui.tool !== 'play' || play.state.phase === 'nostart';
  if (b.hidden) return;
  const tactical = play.state.movement === 'tactical';
  b.classList.toggle('tactical', tactical);
  b.textContent = tactical ? 'Tactical ⇄' : 'Quick ⇄';
  b.setAttribute('aria-label', `Movement: ${tactical ? 'Tactical' : 'Quick'}. Tap to switch to ${tactical ? 'Quick' : 'Tactical'}.`);
  document.querySelectorAll('[data-movemode]').forEach((m) => m.classList.toggle('on', m.dataset.movemode === play.state.movement || (m.dataset.movemode === 'quick' && !tactical)));
}
export function renderClock() {
  renderMoveMode();
  const el = $('#gameClock');
  el.hidden = ui.tool !== 'play' || play.state.phase === 'nostart';
  if (el.hidden) return;
  const r = play.state.round + (play.session.state?.clockShift ?? 0); // cards can move the clock
  const t = formatClock(play.clockMinutes());
  el.classList.toggle('midnight', play.midnight());
  const turns = play.state.cfg.turnsToMidnight;
  // The clock stops at midnight; after it, the fight happens outside time.
  const glob = play.session.state?.global ? EVENT_BY_ID[play.session.state.global.id] : null;
  el.innerHTML = (r <= turns
    ? `${t}<span class="sep">·</span><span class="turn-word">Turn </span>${r}/${turns}`
    : `${t}<span class="sep">·</span>Midnight${turnsLeftInNight(play.session.state ?? {}) !== null ? `<span class="sep">·</span><span class="night-left${turnsLeftInNight(play.session.state) <= 5 ? ' late' : ''}">${turnsLeftInNight(play.session.state)} turns to dawn</span>` : ''}`)
    + (glob ? `<span class="sep">·</span><span class="glob" title="${glob.text.replace(/"/g, '&quot;')}">${glob.name}</span>` : '');
}

// Dice tray: tap rolled dice into movement slots, then Move.
export function dieHTML(d, extra = '') {
  // A die past 6 (doubled by Ominous Illumination) has no pips: its number instead.
  if (!PIPS[d.v]) return `<button class="tdie ${d.kind} big ${extra}" aria-label="${d.kind} ${d.v}"><b>${d.v}</b></button>`;
  return `<button class="tdie ${d.kind} ${extra}" aria-label="${d.kind} ${d.v}">` +
    Array.from({ length: 9 }, (_, n) => `<i class="${PIPS[d.v].includes(n) ? 'on' : ''}"></i>`).join('') + '</button>';
}
export function renderTray() {
  const s = play.state;
  // Out of moves ('slotting') or stopped at a fork / every step in Tactical
  // movement ('choosing'): the tray stays up so dice can be rolled and slotted.
  const show = ui.tool === 'play' && ['slotting', 'choosing', 'rolling'].includes(s.phase);
  const choosing = s.phase === 'choosing';
  // Folded at a stop mid-move until Dice opens it; folds again after each step.
  if (!choosing || s.pos !== trayOpenAt) trayOpen = false;
  $('#playTray').classList.toggle('compact', choosing && !trayOpen);
  $('#trayDice').hidden = !choosing;
  $('#trayDice').textContent = trayOpen ? 'Dice ▾' : 'Dice ▴';
  $('#trayDice').setAttribute('aria-expanded', String(trayOpen));
  // Minimized (the – button): only a small Dice pill; a new roll opens it again.
  if (s.phase === 'rolling') trayMin = false;
  // Picking a space on the board: out of the way (the spaces are round the player).
  $('#trayPill').hidden = !show || !trayMin || !!cellPick;
  $('#playTray').hidden = !show || trayMin || !!cellPick;
  if (!['slotting', 'choosing'].includes(s.phase)) $('#endConfirm').hidden = true;
  if (!show) return;
  const rolling = s.phase === 'rolling';
  // While rolling, every die tumbles.
  $('#trayPool').innerHTML = s.pool.map((d, n) =>
    dieHTML(rolling ? { ...d, v: 1 + ((s.rollFace + n * 2) % 6) } : d, s.slots.includes(n) || s.defSlots.includes(n) ? 'used' : '')).join('') +
    // Sprained: a black die sits out, disabled.
    Array.from({ length: rolling ? 0 : s.disabledDice }, () => '<span class="tdie disabled" title="Sprained: one black die is disabled">✕</span>').join('');
  [...$('#trayPool').querySelectorAll('button.tdie')].forEach((b, n) => { b.onclick = () => play.toggleSlot(n, trayTarget); });
  // Luck (stats.js): a few times a game, tap a die, then ▲ or ▼ to nudge it by 1.
  const full = play.session.state;
  const left = full && !rolling ? luckLeft(full, full.players[full.cur]) : 0;
  const luckDice = left ? s.pool.map((d, n) => ({ d, n })).filter(({ d }) => !d.spent) : [];
  if (!luckDice.some(({ n }) => n === luckPick)) luckPick = -1;
  $('#trayLuckRow').hidden = !luckDice.length;
  $('#trayLuckLeft').textContent = left ? `${left}` : '';
  $('#trayLuckLeft').title = `${left} Luck left this game: nudge a die up or down by 1`;
  const pv = luckPick >= 0 ? s.pool[luckPick].v : 0;
  $('#trayLuck').innerHTML = luckDice.map(({ d, n }) => `<button type="button" class="lucky-die${n === luckPick ? ' on' : ''}" data-ln="${n}" aria-label="Luck on the ${d.v}">${d.v}</button>`).join('') +
    (luckPick >= 0 ? `<span class="lucky-to">→</span>` +
      `<button type="button" class="lucky-v" data-dir="-1" ${pv <= 1 ? 'disabled' : ''} aria-label="Down to ${pv - 1}">▼ ${pv - 1}</button>` +
      `<button type="button" class="lucky-v" data-dir="1" ${pv >= 6 ? 'disabled' : ''} aria-label="Up to ${pv + 1}">▲ ${pv + 1}</button>` : '');
  $('#trayLuck').querySelectorAll('[data-ln]').forEach((b) => { b.onclick = () => { luckPick = Number(b.dataset.ln) === luckPick ? -1 : Number(b.dataset.ln); renderTray(); }; });
  $('#trayLuck').querySelectorAll('[data-dir]').forEach((b) => { b.onclick = () => { play.luck(luckPick, Number(b.dataset.dir)); luckPick = -1; }; });
  // Lucky: pick a die, then its new value.
  const luckyDice = s.lucky && !rolling ? s.pool.map((d, n) => ({ d, n })).filter(({ d }) => !d.spent) : [];
  if (!luckyDice.some(({ n }) => n === luckyPick)) luckyPick = -1;
  $('#trayLuckyRow').hidden = !luckyDice.length;
  $('#trayLucky').innerHTML = luckyDice.map(({ d, n }) => `<button type="button" class="lucky-die${n === luckyPick ? ' on' : ''}" data-n="${n}">${d.v}</button>`).join('') +
    (luckyPick >= 0 ? `<span class="lucky-to">→</span>${[1, 2, 3, 4, 5, 6].map((v) => `<button type="button" class="lucky-v" data-v="${v}">${v}</button>`).join('')}` : '');
  $('#trayLucky').querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { luckyPick = Number(b.dataset.n) === luckyPick ? -1 : Number(b.dataset.n); renderTray(); }; });
  $('#trayLucky').querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { play.setDie(luckyPick, Number(b.dataset.v)); luckyPick = -1; }; });
  document.querySelectorAll('#trayTarget [data-to]').forEach((b) => b.classList.toggle('on', b.dataset.to === trayTarget));
  // Defense slots (Defense ⬜ +💡⬜), after injuries.
  const defs = [];
  const dBase = s.cfg.defenseSlots ?? 1;
  for (let k = 0; k < Math.max(s.maxDefense, dBase + 1); k++) {
    const n = s.defSlots[k];
    if (n !== undefined) defs.push(dieHTML(s.pool[n], 'in-def'));
    else if (k < s.maxDefense) defs.push(`<span class="tdie slot def">${k >= dBase ? 'light' : ''}</span>`);
    else defs.push('<span class="tdie slot def" title="Needs light (or lost to an injury)" style="opacity:.35">—</span>');
  }
  $('#trayDefense').innerHTML = defs.join('');
  [...$('#trayDefense').querySelectorAll('.in-def')].forEach((b, k) => { b.onclick = () => play.toggleSlot(s.defSlots[k], 'defense'); });
  defenseTotal($('#trayDefTotal'), s.players[s.cur]);
  const slots = [];
  const base = s.cfg.moveSlots, most = Math.max(base, s.cfg.litSlots);
  for (let k = 0; k < most; k++) {
    const n = s.slots[k];
    if (n !== undefined) slots.push(dieHTML(s.pool[n], s.pool[n].spent ? 'in-slot spent' : 'in-slot'));
    else if (k < s.maxSlots) slots.push(`<span class="tdie slot${k >= base ? ' lit' : ''}">${k >= base ? 'light' : ''}</span>`);
    else slots.push('<span class="tdie slot" title="Extra slots need a lit cell at the start of the turn" style="opacity:.35">dark</span>');
  }
  $('#traySlots').innerHTML = slots.join('');
  // Unrolled white dice in this player's reserve: tap one to roll it for this turn.
  $('#trayReserveRow').hidden = !s.white;
  $('#trayReserve').innerHTML = Array.from({ length: s.white }, () =>
    `<button class="tdie white reserve" ${rolling ? 'disabled' : ''} title="Roll this white die (usable this turn only)">roll</button>`).join('');
  [...$('#trayReserve').children].forEach((b) => { b.onclick = () => play.rollWhite(); });
  [...$('#traySlots').querySelectorAll('.in-slot')].forEach((b, k) => { b.onclick = () => play.toggleSlot(s.slots[k], 'move'); });
  const moved = s.pool.some((d) => d.spent);
  $('#trayTotal').textContent = rolling ? '…' : play.slotTotal();
  $('#trayTotal').title = rolling ? '' : play.slotWhy() || 'Slot dice to move';
  $('#trayMove').disabled = rolling;
  // At a fork the arrows move: dice slotted now join the move.
  $('#trayMove').hidden = !play.slotTotal() || choosing;
  $('#trayMove').textContent = `Move ${play.slotTotal()}`;
  // The Blessed Cosor (Strigoi): Strike when it's in Close range, once a turn.
  const st = play.session.state;
  const me = st?.players[st.cur];
  const canStrike = !!st && !rolling && (me?.carry ?? []).some((c) => c.item === 'cosor' && c.blessed) && st.struck !== st.turn
    && st.monsters.some((m) => m.kind === 'strigoi' && cellRange(grid, me.pos, m.pos) <= RANGE.close);
  $('#trayStrike').hidden = !canStrike;
  $('#trayStrike').onclick = () => openStrike();   // choose the die in the Skills sheet
  $('#trayEnd').disabled = rolling;
  $('#trayEnd').textContent = choosing ? 'Stop here & end turn' : moved || s.defSlots.length ? 'End turn' : 'Stay put & end turn';
  $('#trayHint').textContent = rolling ? 'Rolling…' : s.deathsDoor ? "Death's Door: one die only" : s.encumbered ? 'Encumbered inside the Shambler: one die only'
    : choosing ? (play.slotTotal() ? `+${play.slotTotal()} joins your ${s.steps} move${s.steps === 1 ? '' : 's'}` : trayOpen ? 'Slotted Movement dice join the move' : `${s.steps} move${s.steps === 1 ? '' : 's'} left`)
    : trayTarget === 'defense' ? 'Defense lasts until your next turn'
      : moved ? 'Slot more dice, adjust defense, or end your turn'
      : (s.pool.some((d) => d.kind === 'white') ? 'Rolled white dice are discarded after this turn' : 'Tap dice to slot them');
}
export let trayTarget = 'move';
let luckyPick = -1; // Lucky: the die being set
let luckPick = -1;  // Luck: the die being nudged
// The Defense total: what's left after this turn's attacks ("3/6" once
// something has hit; equipment bonuses, Rushed and Doomed counted).
// The defense number: what stands against any attack (dice, untyped bonuses like Barrier, a lit candle), then
// bonuses that only count against one damage type (Pacifying Song, Invoke, Rally...) as "+6 M" beside it.
const TRACK_SHORT = { P: 'P', M: 'M', S: 'S' };
export function defenseTotal(el, pl) {
  if (!pl) { el.textContent = '0'; return; }
  const typed = {};
  for (const b of pl.bonusDefense ?? []) if (b.type) typed[b.type] = (typed[b.type] ?? 0) + b.v;
  const typedSum = Object.values(typed).reduce((a, v) => a + v, 0);
  const full = defenseValue(pl) - typedSum;                      // against anything
  const used = pl.defenseUsed ?? 0;
  const left = Math.max(0, full - used);
  const extra = Object.entries(typed).map(([t, v]) => `<small class="def-typed def-${t}" title="+${v} against ${{ P: 'Physical', M: 'Mental', S: 'Spiritual' }[t]} only">+${v}${TRACK_SHORT[t]}</small>`).join('');
  el.innerHTML = `${used > 0 ? `${left}/${full}` : full}${extra}`;
  const dice = (pl.defense ?? []).map((d) => d.v);
  const why = [dice.length ? `dice ${dice.join(' + ')}` : 'no dice',
    ...(pl.bonusDefense ?? []).map((b) => `+${b.v}${b.type ? ` ${{ P: 'Physical', M: 'Mental', S: 'Spiritual' }[b.type]} only` : ''}`),
    (pl.carry ?? []).some((c) => c.item === 'candle' && c.lit) ? '+1 lit candle' : null].filter(Boolean).join(', ');
  el.title = `${used > 0 ? `${left} of ${full} left (attacks wore ${used} off). ` : ''}Defense: ${why}`;
}
// Minimized to the Dice pill (for a clear view of the board).
let trayMin = false;
export function setTrayMin(on) { trayMin = !!on; renderTray(); }
// The tray opened at a stop (and where): it folds again once the pawn moves.
let trayOpen = false, trayOpenAt = -1;
export function toggleTrayOpen() {
  trayOpen = !trayOpen;
  trayOpenAt = play.state.pos;
  renderTray();
}

// Power Outage (Global) darkens the board while it's in effect in the game.
export function syncPowerOut() {
  setPowerOut(ui.tool === 'play' && play.session.state?.global?.id === 'power-outage');
}

// --- Picking a space on the board (Distract) ------------------------------------------
// The board lights the spaces that can be chosen; a tap on one calls onPick.
export let cellPick = null; // { cells: Set, onPick(cell) }
export function startCellPick({ cells, label, onPick, onCancel = null }) {
  cellPick = { cells: new Set(cells), onPick };
  play.showPick(cells);
  $('#pickText').textContent = label;
  $('#pickBar').hidden = false;
  $('#pickCancel').onclick = () => { endCellPick(); onCancel?.(); };
  renderTray();
}
export const cellPicking = () => !!cellPick;
export function endCellPick() {
  cellPick = null;
  play.showPick(null);
  $('#pickBar').hidden = true;
  renderTray();
}

// The 📦 button in the dock: shown while the current player stands on a Care Package.
export function renderCrateBtn() {
  const st = play.session?.state;
  const pl = st?.players?.[st.cur];
  const on = ui.tool === 'play' && !!pl && !pl.dead && !!crateAt(st, pl.pos) && st.phase !== 'over';
  $('#crateBtn').hidden = !on;
  if (sheetOpen('crateSheet')) renderCrate();
  renderTocUi();   // the TOC (tocPanel.js)
}
