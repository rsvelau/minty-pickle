// Game settings (players, monster, Obols...) and the play controls'
// buttons and keys.

import { tapMode, tapUpdate, tapEndTurn, setOff } from './tapMove.js';
import { MOVEMENTS } from '../game/rules.js';
import { PLAYER } from '../app/edition.js';
import { refreshMarkers } from '../render/board.js';
import { MONSTERS, OBOL_TYPES, OBOLS, formatClock, defaultConfig } from './play.js';
import { MONSTER_POOLS, MONSTER_CARDS } from '../game/cards/monsters.js';
import { ui } from '../app/config.js';
import { dlg, toast } from '../app/files.js';
import { setEdgeBrush } from '../editor/moveCheck.js';
import { setOrbitMode, setShape, setView } from '../editor/toolbar.js';
import { $, $$ } from '../app/dom.js';
import { obolHTML } from './panels.js';
import { ffHold, gameConfig, play, renderChoices, renderPlay, saveConfig, setTrayMin, toggleTrayOpen } from './playView.js';
import { setCamera } from '../render/scene.js';
import { frameAhead } from '../app/pointer.js';
import { openDecks } from './deckBuilder.js';
import { deckList } from '../game/decks.js';

// Module state: assigned by init() below, in the same order as before the split.
export let SETTINGS;

// Run once at startup (called from src/main.js, in order).
export function init() {
  // --- Game settings -------------------------------------------------------------------
  SETTINGS = [
    { section: 'Players' },
    { key: 'players', label: 'Characters', note: 'Play solo with 1, or take turns with up to 4', min: 1, max: 4,
      fmt: (v) => (v === 1 ? '1 · solo' : `${v}`) },
    { section: 'Dice & movement' },
    { key: 'startBlack', label: 'Starting black dice', note: 'Everyone; renew each turn', min: 1, max: 6 },
    { key: 'moveSlots', label: 'Movement slots', min: 1, max: 4 },
    { key: 'movement', label: 'Movement', note: 'Tap to go: tap a lit space and walk there. Quick: run on to the next fork or marker. Tactical: choose every step',
      choice: [['tap', 'Tap to go'], ['quick', 'Quick'], ['tactical', 'Tactical']] },
    { key: 'litThreshold', label: 'Light that counts as lit', min: 0.1, max: 1, step: 0.1, fmt: (v) => `${Math.round(v * 100)}%` },
    { key: 'litMoveBonus', label: 'Light: extra steps', note: 'Once a turn, committing Movement dice on a lit space', min: 0, max: 4 },
    { key: 'litDefenseBonus', label: 'Light: extra Defense', note: 'A hit landing on a lit space, with a Defense die slotted', min: 0, max: 4 },
    { section: 'Clock' },
    { key: 'turnMinutes', label: 'Minutes per turn', min: 1, max: 15, fmt: (v) => `${v} min` },
    { key: 'turnsToMidnight', label: 'Turns until midnight', note: 'start', min: 1, max: 24 },
    { section: 'Searching' },
    { key: 'searchDie', label: 'White dice per search', note: 'Each Investigation, besides its Obol', min: 0, max: 3 },
    { key: 'equipmentFind', label: 'Cards per Equipment find', note: 'When an Investigation draws an Equipment Obol', min: 1, max: 3 },
    { section: 'Start' },
    { key: 'stats', label: 'Character stats', note: 'Each investigator’s grades change their skills’ numbers (B: as printed). Off: everyone plays as grade B', bool: true },
    { key: 'luck', label: 'Luck', note: 'A few times a game, nudge a rolled die up or down by 1 (by the character’s Power rating: E 0 … SS 6)', bool: true },
    { key: 'scouting', label: 'Scouting', note: 'Before the first turn, each investigator takes one of the Equipment cards left at the edge of town (players + 1)', bool: true },
    { section: 'Markers' },
    { key: 'stopAtMarkers', label: 'Stop on every marker', note: 'Choose a way on at each marker', bool: true },
    { key: 'askInvestigate', label: 'Ask before investigating', note: '"Investigate?" on Investigation spaces', bool: true },
    { section: 'Following the bots' },
    { key: 'botSpeed', live: true, label: 'Bot speed', note: 'Fast and Normal cut long walks short, like a film; Watch walks every step. Tap the board to skip a shot',
      choice: [['fast', 'Fast'], ['normal', 'Normal'], ['watch', 'Watch']] },
    { key: 'botAsks', live: true, label: 'Companions ask you', note: 'Before they name the monster, give up a card to a weakness, spend the Sacrificial Fetish, or need Luck to live', bool: true },
    { key: 'botReceipts', live: true, label: 'Turn receipts', note: 'A card for each bot turn (dice, route, what it gained); tap one to look', bool: true },
    { key: 'botFly', live: true, label: 'Gains fly to the team', note: 'Obols, cards and evidence fly from the pawn to its chip', bool: true },
    { key: 'teamStrip', live: true, label: 'Team strip', note: 'Everyone’s Obols, cards and injuries always on screen', bool: true },
    { key: 'roundSummary', live: true, label: 'Round summary', note: 'When your turn comes: what the others did since your last', bool: true },
    { key: 'botTrails', live: true, label: 'Bot trails', note: 'A fading line of where each bot just walked', bool: true },
    { key: 'monsterRoute', live: true, label: 'Monster’s route', note: 'On the board: where the monster’s declared actions take it, in order, and where it will strike (a melee blow sets off a trap on that space)', bool: true },
    { section: 'Monster' },
    { key: 'monster', label: 'Monster', note: 'Mystery: a secret monster you uncover through evidence',
      choice: [['mystery', 'Mystery'], ...Object.entries(MONSTERS).map(([id, d]) => [id, d.label]), ['none', 'None']] },
    { key: 'monsterPool', label: 'Monster pool', note: 'Which monsters the mystery can be', when: () => gameConfig.monster === 'mystery',
      select: Object.entries(MONSTER_POOLS).map(([id, p]) => [id, `${p.label} (${p.ids.length})`]) },
    { key: 'monsterPick', label: 'Specific monster', note: 'For testing: always fight this one', when: () => gameConfig.monster === 'mystery',
      select: [['random', 'Random from the pool'], ...[...MONSTER_CARDS].filter((c) => !c.summonOnly).sort((a, b) => a.name.localeCompare(b.name)).map((c) => [c.id, c.name])] },
    { section: 'Cards' },
    { key: 'playDeck', label: 'Play deck', note: 'Each game deals its Equipment deck from the cards below: 35% non-elemental, the rest spread over the six elements, leaning a little to the monster’s weaknesses; rarer cards turn up more for stronger teams',
      choice: [[50, '50 cards'], [0, 'Every card']] },
    { key: 'eventDeck', label: 'Event deck', note: 'Each game deals its Event deck from the cards below: 10% Globals, 10% Mindsets, 80% the rest (fewer while the pool is short)',
      choice: [[40, '40 cards'], [0, 'Every card']] },
    { cards: true, label: 'Cards in the game', note: 'Choose the Equipment, Events, Mindsets and Monsters new games use' },
    { section: 'Obol bag' },
    ...OBOL_TYPES.map((t) => ({ obol: t, label: `${OBOLS[t].label} Obols`, note: OBOLS[t].note, min: 0, max: 20 })),
  ];
  // The player edition (app/edition.js): the rules are the defaults; only the display switches are offered.
  if (PLAYER) {
    SETTINGS = SETTINGS.filter((f) => f.live || (f.section === 'Following the bots'));
    $('#setCopy').hidden = true;
  }
  $('#openSettings').addEventListener('click', openSettings);
  $('#setDone').addEventListener('click', closeSettings);
  $('#settings').addEventListener('click', (e) => { if (e.target === $('#settings')) closeSettings(); });
  // Copy the settings as text (to paste somewhere: a message, a note).
  $('#setCopy').addEventListener('click', async () => {
    const text = JSON.stringify({ midnightShiftSettings: gameConfig }, null, 1);
    try { await navigator.clipboard.writeText(text); toast('Settings copied: paste them anywhere.'); } catch { window.prompt('Copy your settings:', JSON.stringify({ midnightShiftSettings: gameConfig })); }
  });
  $('#setDefaults').addEventListener('click', () => {
    const d = defaultConfig();
    Object.assign(gameConfig, d);
    gameConfig.obols = d.obols;
    settingsDirty = true;
    saveConfig();
    renderSettings();
  });
  $('#trayMove').addEventListener('click', () => play.confirmMove());
  $('#trayEnd').addEventListener('click', requestEndTurn);
  $('#trayDice').addEventListener('click', toggleTrayOpen);
  $('#moveModeBtn').addEventListener('click', () => {
    play.state.movement = MOVEMENTS[(MOVEMENTS.indexOf(play.state.movement) + 1) % MOVEMENTS.length];
    saveConfig(); // the default for the next game too
    renderPlay(); // the button itself shows the mode: no pop-up
  });
  // The same switch in the dock's More sheet.
  document.querySelectorAll('[data-movemode]').forEach((m) => m.addEventListener('click', () => {
    play.state.movement = m.dataset.movemode;
    saveConfig();
    renderPlay();
  }));
  // The camera: Board (above and behind) or Shoulder (close behind, looking at the horizon); remembered.
  $$('[data-shoulder]').forEach((b) => b.addEventListener('click', () => setShoulderCam(b.dataset.shoulder === '1')));
  setShoulderCam(loadShoulder(), true);
  $('#trayMin').addEventListener('click', () => setTrayMin(true));
  $('#trayPill').addEventListener('click', () => setTrayMin(false));
  $('#endNo').addEventListener('click', () => { $('#endConfirm').hidden = true; });
  $('#endYes').addEventListener('click', () => { $('#endConfirm').hidden = true; play.endTurn(); });
  $('#stayBtn').addEventListener('click', () => play.session.dispatch({ type: 'stay', seat: play.session.state.cur }));
  // Held as Fast-forward: from the press until the finger lifts, wherever it is by then. The click that ends such a press
  // does nothing, so letting go as they arrive never ends the turn.
  const hud = $('#hudRoll');
  const FF_GUARD = 400;   // ms
  let ffPress = false, ffId = null;
  const ffSet = (on) => { if (ffHold.on === on) return; ffHold.on = on; play.setFast(on); renderPlay(); };
  hud.addEventListener('pointerdown', (e) => {
    ffPress = hud.dataset.act === 'ff' && e.button === 0;
    if (ffPress) { ffId = e.pointerId; ffSet(true); }
  });
  // (Another finger may tap the board meanwhile: only this one's lift counts.)
  for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, (e) => { if (e.pointerId === ffId) { ffId = null; ffSet(false); } }, true);
  window.addEventListener('blur', () => ffSet(false));
  hud.addEventListener('contextmenu', (e) => { if (ffPress) e.preventDefault(); });   // (a long press on a phone)
  hud.addEventListener('keydown', (e) => { if ([' ', 'Enter'].includes(e.key) && (hud.dataset.act === 'ff' || ffHold.on)) { e.preventDefault(); ffPress = true; ffSet(true); } });
  hud.addEventListener('keyup', (e) => { if (ffHold.on && ffId === null) { e.preventDefault(); ffPress = false; ffSet(false); } });
  hud.addEventListener('click', (e) => {
    const act = e.currentTarget.dataset.act;
    if (ffPress || act === 'ff' || performance.now() - ffHold.left < FF_GUARD) { ffPress = false; return; }
    if (act === 'setoff') setOff(); else if (act === 'tapend') tapEndTurn();
    else if (act === 'move') play.confirmMove(); else if (act === 'end') requestEndTurn();
    else if (act === 'park') play.session.dispatch({ type: 'park', seat: play.session.state.cur });
    else play.roll();
  });
  $('#playStreets').addEventListener('change', (e) => { play.state.followStreets = e.target.checked; });
  // Hidden markers (src/game/sight.js): a testing switch, saved with the game.
  $('#playSight').addEventListener('change', (e) => {
    const st = play.session.state;
    if (st) play.session.dispatch({ type: 'setting', key: 'markerSight', value: e.target.checked, seat: st.cur });
    // (Turning it back on: show what had already been seen.)
    for (const c of play.session.state?.seenMarkers ?? []) play.state.shownSeen.add(c);
    refreshMarkers();
  });
  $('#playReset').addEventListener('click', () => play.reset());
  syncPlayerButtons();
  document.querySelectorAll('[data-players]').forEach((b) => b.addEventListener('click', () => {
    play.setPlayers(Number(b.dataset.players));
    saveConfig();
    syncPlayerButtons();
  }));
  $('#playFollow').addEventListener('change', (e) => { play.state.follow = e.target.checked; });
  // Arrow keys choose a direction at a fork (before the camera can pan).
  window.addEventListener('keydown', (e) => {
    if (ui.tool !== 'play' || !dlg.root.hidden) return;
    if (e.key.startsWith('Arrow') && play.chooseByKey(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  $$('[data-edge]').forEach((b) => b.addEventListener('click', () => setEdgeBrush(b.dataset.edge)));
  $$('[data-shape]').forEach((b) => b.addEventListener('click', () => setShape(b.dataset.shape)));
  $$('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  $$('[data-cam]').forEach((b) => b.addEventListener('click', () => setCamera(b.dataset.cam)));
  $('#camMode').addEventListener('click', () => setOrbitMode(!ui.orbitMode));
}

export let settingsDirty = false;
export function renderSettings() {
  const body = $('#settingsBody');
  body.replaceChildren();
  const startNote = () => `Night starts at ${formatClock(24 * 60 - gameConfig.turnMinutes * gameConfig.turnsToMidnight)}`;
  for (const f of SETTINGS) {
    if (f.section) {
      const h = document.createElement('div');
      h.className = 'set-section';
      h.textContent = f.section;
      body.appendChild(h);
      continue;
    }
    const row = document.createElement('div');
    row.className = 'set-row';
    if (f.cards) {
      const n = ['equipment', 'events', 'mindsets'].map((d) => deckList(gameConfig, d).length);
      row.innerHTML = `<label>${f.label}<small>${n[0]} Equipment · ${n[1]} Events · ${n[2]} Mindsets</small></label><button type="button" class="set-cards">Choose…</button>`;
      row.querySelector('button').onclick = openDecks;
      body.appendChild(row);
      continue;
    }
    const id = `set-${f.key ?? f.obol}`;
    const note = f.note === 'start' ? startNote() : f.note;
    row.innerHTML = `${f.obol ? obolHTML(f.obol) : ''}<label for="${id}">${f.label}${note ? `<small>${note}</small>` : ''}</label>`;
    const get = () => (f.obol ? gameConfig.obols[f.obol] : gameConfig[f.key]);
    const set = (v) => {
      if (f.obol) gameConfig.obols[f.obol] = v; else gameConfig[f.key] = v;
      // Display settings (Following the bots) take effect at once; rules settings restart the game.
      if (f.live) window.dispatchEvent(new Event('watch-settings')); else settingsDirty = true;
      saveConfig();
      renderSettings();
    };
    if (f.when && !f.when()) continue;
    if (f.select) {
      row.classList.add('stack');
      const sel = document.createElement('select');
      sel.id = id;
      sel.className = 'set-select';
      for (const [value, text] of f.select) sel.add(new Option(text, value, false, get() === value));
      sel.addEventListener('change', () => set(sel.value));
      row.appendChild(sel);
    } else if (f.choice) {
      row.classList.add('stack');
      const wrap = document.createElement('div');
      wrap.className = 'seg set-choice';
      for (const [value, text] of f.choice) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = text;
        b.classList.toggle('on', get() === value);
        b.addEventListener('click', () => set(value));
        wrap.appendChild(b);
      }
      row.appendChild(wrap);
    } else if (f.bool) {
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = id;
      cb.checked = get();
      cb.addEventListener('change', () => set(cb.checked));
      row.appendChild(cb);
    } else {
      const step = f.step ?? 1;
      const wrap = document.createElement('div');
      wrap.className = 'stepper';
      const v = get();
      wrap.innerHTML = `<button type="button" aria-label="Less">−</button><output id="${id}">${f.fmt ? f.fmt(v) : v}</output><button type="button" aria-label="More">+</button>`;
      const [less, more] = wrap.querySelectorAll('button');
      const nudge = (d) => set(Math.round(Math.min(f.max, Math.max(f.min, get() + d * step)) * 100) / 100);
      less.disabled = v <= f.min;
      more.disabled = v >= f.max;
      less.addEventListener('click', () => nudge(-1));
      more.addEventListener('click', () => nudge(1));
      row.appendChild(wrap);
    }
    body.appendChild(row);
  }
  const total = OBOL_TYPES.reduce((a, t) => a + gameConfig.obols[t], 0);
  const tot = document.createElement('div');
  tot.className = 'set-total';
  tot.textContent = `${total} Obols in the bag`;
  body.appendChild(tot);
}
export function markSettingsDirty() { settingsDirty = true; }
export function openSettings() {
  settingsDirty = false;
  renderSettings();
  $('#settings').hidden = false;
}
export function closeSettings() {
  $('#settings').hidden = true;
  syncPlayerButtons();
  if (settingsDirty && ui.tool === 'play') {
    play.reset({ gameId: play.session.state?.gameId ?? null });   // the same campaign game, started again
    toast('Game restarted with the new settings.');
  } else if (settingsDirty) {
    play.invalidate(); // the next Play / Midnight demo starts fresh with them
  }
  settingsDirty = false;
}
// Ending the turn with rolled dice unused asks first.
export function requestEndTurn() {
  if (play.walking()) return;
  if (tapMode()) { tapEndTurn(); return; }   // (dice in hand guard them; the steps left show on the board)
  const n = play.unusedCount();
  const left = play.state.phase === 'choosing' ? play.state.steps : 0;
  if (!n && !left) { play.endTurn(); return; }
  $('#endSub').textContent = [
    left ? `You have ${left} move${left === 1 ? '' : 's'} left; stopping here gives ${left === 1 ? 'it' : 'them'} up.` : '',
    n ? `You have ${n} rolled ${n === 1 ? 'die' : 'dice'} not slotted into Movement or Defense. Unused dice are lost.` : '',
  ].filter(Boolean).join(' ');
  $('#endConfirm').hidden = false;
}
// The panel's player buttons and Game settings share one setting.
export function syncPlayerButtons() {
  document.querySelectorAll('[data-players]').forEach((o) => o.classList.toggle('on', Number(o.dataset.players) === gameConfig.players));
}

// The Shoulder camera (designer, 2026-12-13): zoomed in over the shoulder of whoever is up, looking out to the
// horizon (the follow itself is in play.js). Off: back to the usual view behind and above them.
const SHOULDER_KEY = 'minty-pickle.shoulderCam';
function loadShoulder() { try { return localStorage.getItem(SHOULDER_KEY) === '1'; } catch { return false; } }
export function setShoulderCam(on, quiet = false) {
  ui.shoulderCam = !!on;
  play.state.shoulder = ui.shoulderCam;
  try { localStorage.setItem(SHOULDER_KEY, ui.shoulderCam ? '1' : '0'); } catch { /* ignore */ }
  $$('[data-shoulder]').forEach((b) => b.classList.toggle('on', (b.dataset.shoulder === '1') === ui.shoulderCam));
  if (!quiet && !ui.shoulderCam && ui.tool === 'play') frameAhead();
  renderChoices();   // the turn pad (Shoulder) or the arrows over the cells (Board)
  if (!quiet && ui.mode === 'game') { renderPlay(); if (tapMode()) tapUpdate(); }   // the hint, the big button and the lit spaces differ too
}
