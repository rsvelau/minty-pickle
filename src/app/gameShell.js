// The game shell: title screen, New Game, Continue / Load / Save, the in-game
// menu, autosave, and the editor's "My maps".
//
// Three modes (ui.mode, and a class on <body>):
//   'title'  the title screen over the dimmed board
//   'editor' the map planner, exactly as before (its board autosaves on its own)
//   'game'   a game on a chosen map: the play view with the editor tools hidden
// A game's map is loaded into the same board the editor uses, so the editor's
// own board is set aside first and put back when you return to the editor;
// a game never overwrites it.
import { showTitleView, leaveTitleView, playIntro } from './intro.js';
import { monsterAvailability, objectiveProblems } from '../game/objectives/scripts.js';
import { MONSTER_CARDS, MONSTER_POOLS } from '../game/cards/monsters.js';
import { RULES_VERSION, SEATS, clockMinutes, formatClock, migrateState } from '../game/rules.js';
import { readMap, writeMap, normalizeMeta, newId } from '../core/mapFormat.js';
import { makeSave, readSave } from '../core/saveFormat.js';
import { checkMap } from '../core/mapCheck.js';
import builtinHawthorn from '../maps/hawthorn-bend.json';
import hawthornLayouts from '../maps/hawthorn-bend.layouts.json';
import { mapWithLayout } from '../core/markerLayout.js';
import { CHARACTER_BY_ID, powerLevel, bestStats } from '../game/cards/characters.js';
import { getRoster } from '../play/rosterStore.js';
import { grid, storage, ui } from './config.js';
import { $ } from './dom.js';
import { toast } from './files.js';
import { applyTerrain } from './panelControls.js';
import { setTool } from './pointer.js';
import { setOrbitMode } from '../editor/toolbar.js';
import { updateUndoButtons } from './shell.js';
import { gameConfig, play, renderPlay, saveConfig } from '../play/playView.js';
import { openSettings } from '../play/gameSettings.js';
import { cardViewerHTML, wireCardViewer } from '../play/cardViewer.js';
import { characterViewerHTML, wireCharacterViewer } from '../play/characterViewer.js';
import { hideSheet, hideSheets } from '../play/sheets.js';

export const BUILTIN_MAPS = [builtinHawthorn];
// The roster on this device: loaded and registered at once, so seats can be dressed as anyone on it.
getRoster();
// Random marker layouts per built-in map (map id -> seeds; tools/markerSeeds.mjs).
const LAYOUTS = { [hawthornLayouts.map]: hawthornLayouts.seeds };
const SLOTS = ['slot1', 'slot2', 'slot3'];
const AUTOSAVE = 'autosave';

// What the board currently holds, and the game in progress.
let boardHolds = 'editor';   // 'editor' | 'game' | 'test' (the stress test)
let game = null;             // { map: <map file>, name } while a game is loaded
let autosaveTimer = 0;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
};

// --- modes ------------------------------------------------------------------------
// In a game, one finger orbits the camera (nothing to paint there); the
// editor gets back whatever it had.
let editorOrbit = false;
function setMode(mode) {
  if (mode === 'game' && ui.mode !== 'game') { editorOrbit = ui.orbitMode; setOrbitMode(true); }
  if (mode === 'editor' && ui.mode !== 'editor') setOrbitMode(editorOrbit);
  ui.mode = mode;
  for (const m of ['title', 'editor', 'game']) document.body.classList.toggle(`mode-${m}`, mode === m);
  $('#gameMenuBtn').hidden = mode !== 'game';
  $('#panelTitle').textContent = mode === 'game' ? (game?.name ?? 'Midnight Shift') : 'Grid Planner';
  $('#expand').textContent = mode === 'game' ? 'Investigators ☰' : 'Grid Planner ☰';
  // In a game the view controls live in the dock's More sheet; the editor
  // keeps them in its view menu, top right.
  const list = $('#viewList');
  if (mode === 'game') { $('#moreView').append(list); list.hidden = false; } else if (list.parentElement !== $('#viewMenu')) {
    $('#viewMenu').append(list); list.hidden = true; $('#viewToggle').setAttribute('aria-expanded', 'false');
  }
  if (mode !== 'game') { hideSheets(); $('#scoutScreen').hidden = true; }
}

// Put the editor's board back on the board (after a game used it).
function restoreEditorBoard() {
  if (boardHolds === 'editor') return;
  let data = null;
  try { const saved = storage.plannerBoard.get(); if (saved) data = readMap(saved).data; } catch { /* corrupt: start empty */ }
  if (data) { applyTerrain(data.terrain ?? 'flat'); grid.load(data); }
  grid.clearHistory();
  updateUndoButtons();
  boardHolds = 'editor';
}

// Put a map on the board for a game (the editor's board is safe in storage).
function loadGameBoard(mapFile) {
  const { data } = readMap(mapFile);
  if (boardHolds === 'editor') storage.plannerBoard.set(grid.toJSON()); // flush the editor's latest
  boardHolds = 'game'; // before loading: from here on the editor's autosave stays off
  applyTerrain(data.terrain ?? 'flat');
  grid.load(data);
  grid.clearHistory();
  updateUndoButtons();
}

// The stress test borrows the board the same way a game does: the editor's
// board is flushed to storage first and autosave stays off until it's back.
export function borrowBoard(data) {
  if (boardHolds === 'editor') storage.plannerBoard.set(grid.toJSON());
  boardHolds = 'test';
  applyTerrain(data.terrain ?? 'flat');
  grid.load(data);
  grid.clearHistory();
  updateUndoButtons();
}
export const returnBoard = () => restoreEditorBoard();

// Is the editor's own board the one on screen (so the editor may autosave it)?
export const editorBoardShown = () => boardHolds === 'editor';

export function enterEditor() {
  closeScreen();
  leaveTitleView();
  restoreEditorBoard();
  game = null;
  setMode('editor');
  setTool('cells');
}

// --- screens (one overlay, re-rendered per screen) ----------------------------------
function openScreen(html, wire) {
  const el = $('#screen');
  el.innerHTML = `<div class="screen-card">${html}</div>`;
  el.hidden = false;
  wire?.(el);
  el.querySelector('[data-focus]')?.focus();
}
export function closeScreen() { $('#screen').hidden = true; $('#screen').innerHTML = ''; }
const back = (fn) => `<button class="screen-back" data-back>‹ Back</button>${fn ? '' : ''}`;

export function showTitle() {
  endReturn(false);
  if (ui.mode === 'game') autosaveNow();
  setMode('title');
  if (ui.tool === 'play') setTool('cells');
  showTitleView();   // the town under a full moon (intro.js)
  const auto = storage.saves.list().find((s) => s.id === AUTOSAVE);
  const anySave = storage.saves.list().length > 0;
  openScreen(`
    <div class="title-block">
      <h1 class="title-name">Midnight Shift</h1>
    </div>
    <div class="screen-menu">
      ${auto ? `<button class="primary" data-act="continue" data-focus>Continue<small>${esc(auto.name)}</small></button>` : ''}
      <button ${auto ? '' : 'class="primary" data-focus'} data-act="new">New game</button>
      <button data-act="load" ${anySave ? '' : 'disabled'}>Load game</button>
      <button data-act="settings">Game settings</button>
      <button data-act="extras">Extras<small>Characters · Card viewer · Map editor</small></button>
    </div>`, (el) => {
    el.querySelector('[data-act="continue"]')?.addEventListener('click', () => loadSlot(AUTOSAVE));
    el.querySelector('[data-act="new"]').addEventListener('click', showNewGame);
    el.querySelector('[data-act="load"]').addEventListener('click', () => showLoad(showTitle));
    el.querySelector('[data-act="settings"]').addEventListener('click', openSettings);
    el.querySelector('[data-act="extras"]').addEventListener('click', showExtras);
  });
}

// --- Extras: Characters, the Card viewer and the Map editor ------------------------------------------
function showExtras() {
  openScreen(`
    ${back()}
    <h2 class="screen-title">Extras</h2>
    <div class="screen-menu">
      <button class="primary" data-act="characters" data-focus>Characters<small>Every investigator to collect</small></button>
      <button data-act="cards">Card viewer<small>Every card in the game</small></button>
      <button data-act="editor">Map editor<small>Build and edit maps</small></button>
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showTitle);
    el.querySelector('[data-act="characters"]').addEventListener('click', showCharacterViewer);
    el.querySelector('[data-act="cards"]').addEventListener('click', showCardViewer);
    el.querySelector('[data-act="editor"]').addEventListener('click', enterEditor);
  });
}
function showCharacterViewer() {
  openScreen(characterViewerHTML(), (el) => {
    el.querySelector('.screen-card').classList.add('chv-card');
    el.querySelector('[data-back]').addEventListener('click', showExtras);
    wireCharacterViewer(el);
  });
}
function showCardViewer() {
  openScreen(cardViewerHTML(), (el) => {
    el.querySelector('.screen-card').classList.add('cv-card');
    el.querySelector('[data-back]').addEventListener('click', showExtras);
    wireCardViewer(el);
  });
}

// --- New game ---------------------------------------------------------------------------
// Maps to choose from: built-in, your maps, and the editor's current board.
function mapChoices() {
  const out = BUILTIN_MAPS.map((m) => ({ key: `builtin:${m.meta.id}`, name: m.meta.name, note: 'Built-in', get: () => m, layouts: LAYOUTS[m.meta.id] }));
  for (const e of storage.maps.list()) out.push({ key: `mine:${e.id}`, name: e.name, note: `My map · ${when(e.updated)}`, get: () => storage.maps.get(e.id) });
  out.push({
    key: 'editor', name: 'The editor\'s board', note: 'Whatever is in the map editor now',
    get: () => {
      if (boardHolds === 'editor') return writeMap(grid, { name: 'Editor board' });
      const saved = storage.plannerBoard.get();
      return saved ? { ...JSON.parse(saved), meta: normalizeMeta({ name: 'Editor board' }) } : null;
    },
  });
  return out;
}

let newGameChoice = null;
function showNewGame() {
  const maps = mapChoices();
  if (!maps.some((m) => m.key === newGameChoice)) newGameChoice = maps[0].key;
  const monsterOptions = [
    ...Object.entries(MONSTER_POOLS).map(([id, p]) => `<option value="pool:${id}">Random: ${esc(p.label)}</option>`),
    '<option disabled>──────────</option>',
    ...MONSTER_CARDS.map((c) => `<option value="pick:${c.id}">${esc(c.name)}</option>`),
  ].join('');
  const picked = MONSTER_CARDS.some((c) => c.id === gameConfig.monsterPick);
  const current = picked ? `pick:${gameConfig.monsterPick}` : `pool:${MONSTER_POOLS[gameConfig.monsterPool] ? gameConfig.monsterPool : 'all'}`;
  openScreen(`
    ${back()}
    <h2 class="screen-title">New game</h2>
    <h3 class="screen-sub">Map</h3>
    <div class="map-list">${maps.map((m) => `
      <label class="map-pick"><input type="radio" name="map" value="${esc(m.key)}" ${m.key === newGameChoice ? 'checked' : ''} />
        <span><b>${esc(m.name)}</b><small>${esc(m.note)}</small></span></label>`).join('')}
    </div>
    <div class="map-check" id="ngCheck"></div>
    <div id="ngMarkersBox" hidden>
      <h3 class="screen-sub">Markers</h3>
      <div class="seg" id="ngMarkers">
        <button data-layout="default">Default</button>
        <button data-layout="random">Random</button>
      </div>
      <p class="screen-note" id="ngMarkersNote"></p>
    </div>
    <h3 class="screen-sub">Investigators</h3>
    <div class="seg" id="ngPlayers">${[1, 2, 3, 4].map((n) => `<button data-n="${n}" class="${gameConfig.players === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <h3 class="screen-sub">You play</h3>
    <div class="seg" id="ngHumans"></div>
    <p class="screen-note" id="ngBotNote"></p>
    <h3 class="screen-sub">Characters</h3>
    <div class="ng-chars" id="ngChars"></div>
    <h3 class="screen-sub">Monster</h3>
    <select id="ngMonster" class="screen-select">${monsterOptions}</select>
    <h3 class="screen-sub">Movement</h3>
    <div class="seg" id="ngMove">
      <button data-move="quick" class="${gameConfig.movement === 'tactical' ? '' : 'on'}">Quick</button>
      <button data-move="tactical" class="${gameConfig.movement === 'tactical' ? 'on' : ''}">Tactical</button>
    </div>
    <p class="screen-note" id="ngMoveNote"></p>
    <h3 class="screen-sub">Start</h3>
    <div class="seg" id="ngStart">
      <button data-start="standard" class="on">11 PM</button>
      <button data-start="midnight">Midnight</button>
    </div>
    <button class="primary screen-go" id="ngGo">Start the night</button>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showTitle);
    el.querySelector('#ngMonster').value = current;
    let players = gameConfig.players ?? 1;
    // How many of the investigators you play; expert bots play the rest (the last seats).
    let humans = Math.max(1, players - (gameConfig.bots ?? 0));
    // Who sits where (cards/characters.js): picking someone already seated swaps the two.
    // (From the roster: anyone retired or fallen since last time gives up their seat.)
    const ROSTER = getRoster().characters;
    const onRoster = (id) => ROSTER.some((c) => c.id === id);
    const seatIds = (Array.isArray(gameConfig.seatCharacters) ? gameConfig.seatCharacters : []).slice(0, 4).map((id) => (onRoster(id) ? id : undefined));
    for (let k = 0; k < 4; k++) if (seatIds[k] === undefined) seatIds[k] = ROSTER.find((x) => !seatIds.includes(x.id))?.id ?? ROSTER[0]?.id ?? null;
    const drawChars = () => {
      const host = el.querySelector('#ngChars');
      host.innerHTML = Array.from({ length: players }, (_, k) => {
        const c = CHARACTER_BY_ID[seatIds[k]];
        const p = c ? powerLevel(c) : null;
        return `<label class="ng-char"><span class="ng-seat" style="background:${SEATS[k].colour}">P${k + 1}</span>` +
          `<select data-seat="${k}" class="screen-select">${ROSTER.map((x) => `<option value="${x.id}"${x.id === seatIds[k] ? ' selected' : ''}>${esc(x.name)} · Power ${powerLevel(x).rating}</option>`).join('')}</select>` +
          `${p ? `<small>Luck ${p.luck} · ${esc(bestStats(c).map((s) => s.label).join(' & '))}</small>` : ''}</label>`;
      }).join('');
      host.querySelectorAll('select').forEach((sel) => sel.addEventListener('change', () => {
        const k = Number(sel.dataset.seat), other = seatIds.indexOf(sel.value);
        if (other >= 0 && other !== k) seatIds[other] = seatIds[k];
        seatIds[k] = sel.value;
        drawChars();
      }));
    };
    const drawHumans = () => {
      humans = Math.min(Math.max(1, humans), players);
      el.querySelector('#ngHumans').innerHTML = Array.from({ length: players }, (_, k) => k + 1)
        .map((n) => `<button data-h="${n}" class="${n === humans ? 'on' : ''}">${n === players && players > 1 ? `All ${n}` : n}</button>`).join('');
      el.querySelectorAll('#ngHumans button').forEach((b) => b.addEventListener('click', () => { humans = Number(b.dataset.h); drawHumans(); }));
      const bots = players - humans;
      el.querySelector('#ngBotNote').textContent = bots ? `🤖 ${bots === 1 ? 'A bot plays' : `Bots play`} the last ${bots === 1 ? 'seat' : `${bots} seats`} (P${humans + 1}${bots > 1 ? `–P${players}` : ''}), as a team that knows the rules inside out.` : players === 1 ? 'Just you.' : 'You play every investigator (pass the device round).';
    };
    let startMode = 'standard';
    let movement = gameConfig.movement === 'tactical' ? 'tactical' : 'quick';
    const moveNote = () => { el.querySelector('#ngMoveNote').textContent = movement === 'tactical' ? 'Choose a direction at every step.' : 'Run on by yourself to the next fork or marker.'; };
    moveNote();
    el.querySelectorAll('#ngMove button').forEach((b) => b.addEventListener('click', () => {
      movement = b.dataset.move;
      el.querySelectorAll('#ngMove button').forEach((x) => x.classList.toggle('on', x === b));
      moveNote();
    }));
    let layout = gameConfig.markerLayout === 'random' ? 'random' : 'default';
    const drawLayout = () => {
      el.querySelectorAll('#ngMarkers button').forEach((x) => x.classList.toggle('on', x.dataset.layout === layout));
      el.querySelector('#ngMarkersNote').textContent = layout === 'random'
        ? 'Every marker dealt somewhere new (objectives and keys stay in their building).'
        : 'The markers where the map puts them.';
    };
    el.querySelectorAll('#ngMarkers button').forEach((b) => b.addEventListener('click', () => { layout = b.dataset.layout; drawLayout(); }));
    drawLayout();
    let chosen = null;
    const recheck = () => {
      newGameChoice = el.querySelector('input[name="map"]:checked')?.value;
      const pick = maps.find((m) => m.key === newGameChoice);
      chosen = null;
      let html;
      try {
        const file = pick?.get();
        if (!file) throw new Error('That map is empty.');
        const { data } = readMap(file);
        const probe = new grid.constructor(data.cols, data.rows);
        probe.load(data);
        const { ok, problems: base } = checkMap(probe);
        const problems = [...base, ...objectiveProblems(probe)];
        chosen = ok ? { file, name: pick.name, layouts: pick.layouts } : null;
        el.querySelector('#ngMarkersBox').hidden = !pick.layouts?.length;
        // Monsters this map can't host (their objectives need sites it lacks): greyed out.
        const { disabled } = monsterAvailability(probe);
        const off = new Set(disabled.map((d) => d.id));
        el.querySelectorAll('#ngMonster option[value^="pick:"]').forEach((o) => {
          const id = o.value.slice(5);
          o.disabled = off.has(id);
          o.textContent = `${MONSTER_CARDS.find((c) => c.id === id)?.name ?? id}${off.has(id) ? ' (not on this map)' : ''}`;
        });
        if (el.querySelector('#ngMonster').selectedOptions[0]?.disabled) el.querySelector('#ngMonster').value = 'pool:all';
        html = !problems.length ? '<p class="ok">✓ Ready to play.</p>'
          : `<p class="${ok ? 'warn' : 'bad'}">${ok ? '✓ Playable, but:' : '✕ Not playable yet:'}</p><ul>${problems.map((p) => `<li class="${p.level}">${esc(p.text)}</li>`).join('')}</ul>`
            + (ok ? '' : '<p class="hint">Fix it in the Map editor (its "Ready to play?" button lists the same things).</p>');
      } catch (err) {
        html = `<p class="bad">✕ ${esc(err.message)}</p>`;
      }
      el.querySelector('#ngCheck').innerHTML = html;
      el.querySelector('#ngGo').disabled = !chosen;
    };
    el.querySelectorAll('input[name="map"]').forEach((r) => r.addEventListener('change', recheck));
    el.querySelectorAll('#ngPlayers button').forEach((b) => b.addEventListener('click', () => {
      players = Number(b.dataset.n);
      el.querySelectorAll('#ngPlayers button').forEach((x) => x.classList.toggle('on', x === b));
      drawHumans();
      drawChars();
    }));
    el.querySelectorAll('#ngStart button').forEach((b) => b.addEventListener('click', () => {
      startMode = b.dataset.start;
      el.querySelectorAll('#ngStart button').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelector('#ngGo').addEventListener('click', () => {
      if (!chosen) return;
      const [kind, id] = el.querySelector('#ngMonster').value.split(':');
      const layouts = chosen.layouts?.length ? chosen.layouts : null;
      gameConfig.seatCharacters = seatIds.slice(0, 4);
      startGame({ map: chosen.file, name: chosen.name, layouts, markerLayout: layouts ? layout : null, players, bots: players - humans, startMode, movement, monster: { kind, id } });
    });
    drawHumans();
    drawChars();
    recheck();
  });
}

function startGame({ map, name, layouts = null, markerLayout = null, players, bots = 0, startMode, movement = 'quick', monster }) {
  // The choices also become the defaults for the play demo and next time.
  gameConfig.players = players;
  gameConfig.bots = Math.max(0, Math.min(players - 1, bots));
  gameConfig.movement = movement;
  gameConfig.monster = 'mystery'; // the real game: a secret monster found out through evidence
  if (monster.kind === 'pick') gameConfig.monsterPick = monster.id;
  else { gameConfig.monsterPick = 'random'; gameConfig.monsterPool = monster.id; }
  if (markerLayout) gameConfig.markerLayout = markerLayout;
  saveConfig();
  // Random markers: one of the map's layout seeds dealt onto the map file, which is then the game's map
  // (so a save keeps the layout).
  if (markerLayout === 'random' && layouts?.length) {
    const seed = layouts[Math.floor(Math.random() * layouts.length)];
    const dealt = mapWithLayout(readMapFile(map), seed);
    if (dealt) { map = dealt; name = `${name} · layout ${layouts.indexOf(seed) + 1}`; }
  }
  loadGameBoard(map);
  game = { map: readMapFile(map), name };
  closeScreen();
  setMode('game');
  play.setStartMode(startMode); // a fresh game on this map with these settings
  setTool('play');
  renderPlay();
  playIntro();   // down from the moon to the town, then to the player (intro.js)
  autosaveNow();
  // No pop-up: the board, the clock and the play bar say a game has begun.
}
// A map file object, always with its details.
const readMapFile = (file) => (typeof file === 'string' ? JSON.parse(file) : file);

// --- saving and loading ----------------------------------------------------------------
function currentSave(name) {
  const state = play.saveState();
  if (!state || !game) return null;
  return makeSave({ map: game.map, state, name: name ?? saveName(state) });
}
function menuNote() {
  const s = play.saveState();
  if (!s) return '';
  return `${formatClock(clockMinutes(s))} · round ${s.round} · ${s.players.length} investigator${s.players.length === 1 ? '' : 's'}`;
}
function saveName(state) {
  const time = formatClock(clockMinutes(state));
  return `${game?.name ?? 'Game'} · ${time} · ${state.players.length} investigator${state.players.length === 1 ? '' : 's'}`;
}

// Called whenever the game updates: autosave at the start of each turn.
export function onGameUpdate() {
  if (ui.mode !== 'game') return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => { if (play.state.phase === 'idle') autosaveNow(); }, 600);
}
function autosaveNow() {
  if (ui.mode !== 'game' || !game) return;
  const save = currentSave();
  if (save) storage.saves.put(save, AUTOSAVE);
}

function loadSlot(id) {
  let loaded;
  try {
    const raw = storage.saves.get(id);
    if (!raw) throw new Error('That save is empty.');
    loaded = readSave(raw, { rulesVersion: RULES_VERSION, migrate: migrateState });
  } catch (err) {
    toast(`Couldn't load: ${err.message}`);
    return;
  }
  const mapFile = writeMapFromData(loaded.map);
  loadGameBoard(mapFile);
  game = { map: mapFile, name: loaded.map.meta?.name ?? 'Saved map' };
  closeScreen();
  setMode('game');
  play.loadState(loaded.state);
  setTool('play');
  renderPlay();
  playIntro();
}
// The map from a save, as a map file again (data + details).
function writeMapFromData({ data, meta }) {
  const probe = new grid.constructor(data.cols, data.rows);
  probe.load(data);
  return writeMap(probe, meta ?? { name: 'Saved map' });
}

function slotRows(withEmpty) {
  const list = storage.saves.list();
  const byId = Object.fromEntries(list.map((s) => [s.id, s]));
  const ids = [AUTOSAVE, ...SLOTS];
  return ids.filter((id) => withEmpty || byId[id]).map((id) => ({
    id, label: id === AUTOSAVE ? 'Autosave' : `Slot ${id.slice(4)}`, entry: byId[id] ?? null,
  }));
}

function showLoad(onBack) {
  const rows = slotRows(false);
  openScreen(`
    ${back()}
    <h2 class="screen-title">Load game</h2>
    ${rows.length ? `<div class="slot-list">${rows.map((r) => `
      <div class="slot">
        <div class="slot-info"><b>${esc(r.label)}</b><small>${esc(r.entry.name)}</small><small>${esc(when(r.entry.savedAt ?? r.entry.updated))}</small></div>
        <button class="primary" data-load="${r.id}">Load</button>
        ${r.id === AUTOSAVE ? '' : `<button class="ghost" data-del="${r.id}" aria-label="Delete ${esc(r.label)}">✕</button>`}
      </div>`).join('')}</div>` : '<p class="screen-note">No saved games yet.</p>'}`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', onBack);
    el.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => loadSlot(b.dataset.load)));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.confirm) { storage.saves.remove(b.dataset.del); showLoad(onBack); return; }
      b.dataset.confirm = '1'; b.textContent = 'Delete?'; b.classList.add('danger');
    }));
  });
}

function showSave(onBack = showPauseMenu) {
  const rows = slotRows(true).filter((r) => r.id !== AUTOSAVE);
  openScreen(`
    ${back()}
    <h2 class="screen-title">Save game</h2>
    <div class="slot-list">${rows.map((r) => `
      <div class="slot">
        <div class="slot-info"><b>${esc(r.label)}</b><small>${r.entry ? esc(r.entry.name) : 'Empty'}</small>${r.entry ? `<small>${esc(when(r.entry.savedAt ?? r.entry.updated))}</small>` : ''}</div>
        <button class="primary" data-save="${r.id}">${r.entry ? 'Overwrite' : 'Save here'}</button>
      </div>`).join('')}</div>
    <p class="screen-note">The game also autosaves at the start of every turn.</p>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', () => onBack());
    el.querySelectorAll('[data-save]').forEach((b) => b.addEventListener('click', () => {
      const save = currentSave();
      if (!save) return;
      if (storage.saves.put(save, b.dataset.save)) { toast(`Saved to ${b.dataset.save.replace('slot', 'slot ')}.`); closeScreen(); } else toast('Saving failed: storage is full or blocked here.');
    }));
  });
}

// The game is over (won, everyone dead, or lost in the night): say how it went
// and ask whether the team plays another round (a fresh night on the same map,
// same investigators and bots, same monster setting) or goes back to the title.
export function showGameEnd() {
  const st = play.session.state;
  if (!st || ui.mode !== 'game') return;
  const escaped = st.players.filter((p) => p.escaped);
  const outcome = st.won
    ? { kind: 'Dawn, at last', glyph: '☀', title: escaped.length ? 'They got away' : 'The investigators win',
      sub: escaped.length ? `${escaped.map((p) => p.name).join(', ')} escaped the night.` : 'The monster is beaten and the night is survived.' }
    : st.lostInNight
      ? { kind: 'The night wins', glyph: '☾', title: 'Lost in the night', sub: '24 turns after midnight the monster still stands. Dawn never comes.' }
      : { kind: 'The night wins', glyph: '☠', title: 'Everyone is dead', sub: 'No one made it to morning.' };
  const dead = st.players.filter((p) => p.dead).length;
  openScreen(`
    <div class="end-block ${st.won ? 'won' : 'lost'}">
      <div class="end-kind">${esc(outcome.kind)}</div>
      <div class="end-glyph">${outcome.glyph}</div>
      <h2 class="screen-title">${esc(outcome.title)}</h2>
      <p class="screen-note">${esc(outcome.sub)} ${st.round} rounds · ${dead ? `${dead} of ${st.players.length} fell` : 'everyone lived'}.</p>
    </div>
    <p class="end-ask">Play another round?</p>
    <div class="screen-menu end-menu">
      <button class="primary" data-act="again" data-focus>Play another round</button>
      <button data-act="look">Look at the board</button>
      <button data-act="quit">Quit to title</button>
    </div>`, (el) => {
    el.querySelector('[data-act="again"]').addEventListener('click', () => { endReturn(false); closeScreen(); play.reset(); renderPlay(); playIntro(); autosaveNow(); });
    el.querySelector('[data-act="look"]').addEventListener('click', () => { closeScreen(); endReturn(true); });
    el.querySelector('[data-act="quit"]').addEventListener('click', () => { endReturn(false); showTitle(); });
  });
  endReturn(false);
}
// Looking over the board after the game: a pill at the top brings the end
// screen back (Play another round, Quit).
function endReturn(on) {
  let b = document.getElementById('endReturn');
  if (!on) { b?.remove(); return; }
  if (!b) {
    b = document.createElement('button');
    b.id = 'endReturn';
    b.addEventListener('click', () => showGameEnd());
    document.body.appendChild(b);
  }
  const st = play.session.state;
  b.innerHTML = `${st?.won ? '☀' : '☾'} Game over <span>· Results &amp; new game ›</span>`;
}

export function showPauseMenu() {
  if (ui.mode !== 'game') return;
  openScreen(`
    <h2 class="screen-title">${esc(game?.name ?? 'Paused')}</h2>
    <p class="screen-note">${esc(menuNote())}</p>
    <div class="screen-menu">
      <button class="primary" data-act="resume" data-focus>Resume</button>
      <button data-act="save">Save game</button>
      <button data-act="load">Load game</button>
      <button data-act="restart">Restart this map</button>
      <button data-act="quit">Quit to title</button>
    </div>`, (el) => {
    el.querySelector('[data-act="resume"]').addEventListener('click', closeScreen);
    el.querySelector('[data-act="save"]').addEventListener('click', () => showSave());
    el.querySelector('[data-act="load"]').addEventListener('click', () => showLoad(showPauseMenu));
    el.querySelector('[data-act="restart"]').addEventListener('click', (ev) => {
      if (!ev.currentTarget.dataset.confirm) { ev.currentTarget.dataset.confirm = '1'; ev.currentTarget.textContent = 'Restart? Tap again'; return; }
      closeScreen(); play.reset(); renderPlay(); autosaveNow();
    });
    el.querySelector('[data-act="quit"]').addEventListener('click', showTitle);
  });
}

// --- My maps (editor) ----------------------------------------------------------------------
// The name the board was opened under: a built-in or a copy is saved as
// "<name> (copy)", so the original is never overwritten.
let boardName = '';
// Put a map file on the editor's board (undoable).
function openOnBoard(file) {
  const { data } = readMap(file);
  applyTerrain(data.terrain ?? 'flat');
  grid.replaceAll(data.cols, data.rows, data.cells, data.edges);
  updateUndoButtons();
}
// A name not taken in My maps: "Name (copy)", "Name (copy 2)"...
function copyName(name, maps) {
  const taken = new Set(maps.map((m) => m.name.toLowerCase()));
  name = name.replace(/ \(copy(?: \d+)?\)$/, '');   // a copy of a copy is "Name (copy 2)"
  let n = `${name} (copy)`;
  for (let k = 2; taken.has(n.toLowerCase()); k++) n = `${name} (copy ${k})`;
  return n;
}
export function showMyMaps() {
  const maps = storage.maps.list();
  openScreen(`
    ${back()}
    <h2 class="screen-title">My maps</h2>
    <div class="save-map">
      <input type="text" id="mmName" class="screen-input" placeholder="Name this map" maxlength="80" value="${esc(boardName)}" />
      <button class="primary" id="mmSave">Save current board</button>
    </div>
    ${maps.length ? `<div class="slot-list">${maps.map((m) => `
      <div class="slot">
        <div class="slot-info"><b>${esc(m.name)}</b><small>${m.cols}×${m.rows} · ${esc(when(m.updated))}</small></div>
        <button data-open="${m.id}">Open</button>
        <button class="ghost" data-copy="${m.id}" title="Save a copy of this map to My maps">Copy</button>
        <button class="ghost" data-del="${m.id}" aria-label="Delete ${esc(m.name)}">✕</button>
      </div>`).join('')}</div>` : '<p class="screen-note">No saved maps yet. Saved maps appear in New game.</p>'}
    <h3 class="screen-sub">Built-in maps</h3>
    <p class="screen-note">Opens a copy on the board: the built-in map itself never changes. Save it here under a new name, or Export JSON to send it in.</p>
    <div class="slot-list">${BUILTIN_MAPS.map((m) => `
      <div class="slot">
        <div class="slot-info"><b>${esc(m.meta.name)}</b><small>${m.cols}×${m.rows} · Built-in</small></div>
        <button data-builtin="${esc(m.meta.id)}">Open a copy</button>
      </div>`).join('')}</div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', closeScreen);
    el.querySelectorAll('[data-builtin]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Replace board?'; return; }
      const m = BUILTIN_MAPS.find((x) => x.meta.id === b.dataset.builtin);
      try {
        openOnBoard(m);
        boardName = copyName(m.meta.name, maps);
        closeScreen();
        toast(`${m.meta.name} opened as a copy: the built-in stays as it is. Undo puts your previous board back.`);
      } catch (err) { toast(`Couldn't open: ${err.message}`); }
    }));
    el.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => {
      const src = storage.maps.get(b.dataset.copy);
      const name = copyName(maps.find((m) => m.id === b.dataset.copy)?.name ?? 'Map', maps);
      const id = newId('map');
      const now = new Date().toISOString();
      const file = { ...src, meta: { ...(src?.meta ?? {}), id, name, created: now, updated: now } };
      if (storage.maps.put(file, id)) { toast(`Saved "${name}".`); showMyMaps(); } else toast('Copying failed: storage is full or blocked here.');
    }));
    el.querySelector('#mmSave').addEventListener('click', () => {
      const name = el.querySelector('#mmName').value.trim() || 'Untitled map';
      boardName = name;
      const existing = maps.find((m) => m.name.toLowerCase() === name.toLowerCase());
      const file = writeMap(grid, { id: existing?.id, name, created: existing ? storage.maps.get(existing.id)?.meta?.created : undefined });
      if (storage.maps.put(file, file.meta.id)) { toast(`Saved "${name}" to My maps.`); showMyMaps(); } else toast('Saving failed: storage is full or blocked here.');
    });
    el.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Replace board?'; return; }
      try {
        openOnBoard(storage.maps.get(b.dataset.open));
        boardName = maps.find((m) => m.id === b.dataset.open)?.name ?? '';
        closeScreen();
        toast('Map opened. Undo puts your previous board back.');
      } catch (err) { toast(`Couldn't open: ${err.message}`); }
    }));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.confirm) { storage.maps.remove(b.dataset.del); showMyMaps(); return; }
      b.dataset.confirm = '1'; b.textContent = 'Delete?'; b.classList.add('danger');
    }));
  });
}

// Run once at startup (called from src/main.js, after everything else).
export function init() {
  $('#gameMenuBtn').addEventListener('click', showPauseMenu);
  // The play view says when a game ends (playView.js onGameOver): a moment to see the board, then the window.
  window.addEventListener('game-end', () => setTimeout(showGameEnd, 1400));
  // The dock's More sheet: settings, and (in a game) save, load, restart, quit.
  $('#moreMenu').innerHTML = `<span class="vm-label">Game</span><div class="more-grid">
    <button type="button" data-more="settings">Game settings</button>
    <button type="button" data-more="save" class="game-only">Save game</button>
    <button type="button" data-more="load" class="game-only">Load game</button>
    <button type="button" data-more="restart" class="game-only">Restart this map</button>
    <button type="button" data-more="quit" class="game-only">Quit to title</button></div>`;
  const more = (k, fn) => $(`[data-more="${k}"]`).addEventListener('click', fn);
  more('settings', () => { hideSheet('moreSheet'); openSettings(); });
  more('save', () => { hideSheet('moreSheet'); showSave(closeScreen); });
  more('load', () => { hideSheet('moreSheet'); showLoad(closeScreen); });
  more('restart', (ev) => {
    const b = ev.currentTarget;
    if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Restart? Tap again'; return; }
    delete b.dataset.confirm; b.textContent = 'Restart this map';
    hideSheet('moreSheet'); play.reset(); renderPlay(); autosaveNow();
  });
  more('quit', () => { hideSheet('moreSheet'); showTitle(); });
  $('#toTitle').addEventListener('click', showTitle);
  $('#myMaps').addEventListener('click', showMyMaps);
  window.addEventListener('keydown', (e) => {
    if (!$('#deckScreen').hidden) { if (e.key === 'Escape') { e.stopImmediatePropagation(); $('#deckScreen').hidden = true; } return; }
    if ($('#screen').hidden) {
      // Escape in a game opens the menu (unless something else wants it).
      const free = ['#dialog', '#settings', '#inventory', '#casebook', '#teamSheet', '#moreSheet', '#cardPop', '#revealSheet', '#endConfirm'].every((s) => $(s).hidden);
      if (e.key === 'Escape' && ui.mode === 'game' && free && play.state.phase !== 'asking') { e.stopImmediatePropagation(); showPauseMenu(); }
      return;
    }
    if (!$('#settings').hidden || !$('#dialog').hidden) return; // a dialog over the screen takes its own keys
    // A screen is open: keys belong to it (typing still works), not the board.
    e.stopImmediatePropagation();
    if (e.key === 'Escape' && ui.mode !== 'title') closeScreen();
  }, true);
  showTitle();
}
