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
import { CURSE, CURSED } from '../play/cursedSights.js';
import { OPPORTUNITIES } from '../play/opportunitySights.js';
import { OFFERS } from '../play/offers.js';
import { TOWN } from '../play/townSights.js';
import { GLOBALS } from '../play/globalSights.js';
import { SURVIVORS, lookOf } from '../play/survivorSights.js';
import { PLACES } from '../play/placeSights.js';
import { buildingDoors, nearestIndoor } from '../game/eventPlay.js';
import { HAZARDS } from '../play/hazardSights.js';
import { EVENT_BY_ID } from '../game/cards/events.js';
import { ATTACK_SIGHTS } from '../play/attackSights.js';
import { ATTACK_TYPES, LAIRS, OBSERVATIONS as DEALT, SPARE_OBSERVATIONS } from '../game/cards/evidence.js';
import { PLACES as CLUE_PLACES } from '../game/cluePlaces.js';
import { pondFor } from '../game/pond.js';
import { FINDS, LAIR_FINDS, findSights } from '../play/findSights.js';
import { INJURY_TRACKS } from '../game/cards/injuries.js';
import { raiderPool } from '../game/minions.js';
import { sightsOf, MINDSET_CLIPS, placesOf, sightFor } from '../play/eventSights.js';
import { MINDSET_BY_ID } from '../game/cards/events.js';
import { showTitleView, leaveTitleView, playIntro } from './intro.js';
import { playCutscene, cutsceneNow, cutsceneRunning, liftCutsceneBlack } from './cutscene.js';
import { CUTSCENES, CUTSCENE_LIST, RESCUE, HOMECOMING, rescueVars } from '../play/cutscenes.js';
import { skillReel } from '../play/skillReel.js';
import { snapDread } from './loop.js';
import { applyAction } from '../game/rules.js';
import { setCamera, scene as worldScene } from '../render/scene.js';
import { monsterAvailability, objectiveProblems } from '../game/objectives/scripts.js';
import { MONSTER_CARDS, MONSTER_POOLS, SKULL, starLabel } from '../game/cards/monsters.js';
import { RULES_VERSION, SEATS, clockMinutes, formatClock, migrateState } from '../game/rules.js';
import { readMap, writeMap, normalizeMeta, newId, gridFromMap } from '../core/mapFormat.js';
import { createBoard } from '../game/board.js';
import { verifyReplay } from '../game/replay.js';
import { makeSave, readSave } from '../core/saveFormat.js';
import { checkMap } from '../core/mapCheck.js';
import builtinHawthorn from '../maps/hawthorn-bend.json';
import hawthornLayouts from '../maps/hawthorn-bend.layouts.json';
import builtinTutorial from '../maps/hawthorn-bend-tutorial.json';
import builtinElderwood from '../maps/elderwood-manor.json';
import elderwoodLayouts from '../maps/elderwood-manor.layouts.json';
import builtinCapeLament from '../maps/cape-lament.json';
import capeLamentLayouts from '../maps/cape-lament.layouts.json';
import { mapWithLayout } from '../core/markerLayout.js';
import { CHARACTER_BY_ID, GRADE_COLOURS, STATS, powerLevel, bestStats } from '../game/cards/characters.js';
import { LOOKS, generateSurvivor } from '../game/cards/survivors.js';
import { getRoster } from '../play/rosterStore.js';
import { currentProfile, saveProfile, listProfiles, switchProfile, createProfile, renameProfile, deleteProfile, saveId } from '../play/profileStore.js';
import { newGameId, beginGame, abandonGame, finishGame, takeSurvivor, decideFallen, refreshSeats, closePile, closeReport } from '../game/profile.js';
import { tocGradesOf } from '../game/toc.js';
import { findInRoster, rosterFull, rosterCap, available, unavailableWhy, injured, revivalCost, DEMORALIZED_GAMES } from '../game/roster.js';
import { homeBusyWhy, unlockedRecipes } from '../game/home/base.js';
import { loadoutFor, autoEquip, cardName, overCapacity } from '../game/home/gear.js';
import { wireHomeBase, pileHTML, wirePile, reportHTML, homeSheetHTML } from '../play/homeBase.js';
import { syncMap } from '../play/minimap.js';
import * as homeBoard from '../play/homeBoard.js';
import { factoryMap } from '../game/home/factory.js';
import { startRaid, endRaid } from '../game/profile.js';
import { incursionChance } from '../game/home/incursion.js';
import { rosterMax } from '../game/home/base.js';
import { operationPicks } from '../game/home/costs.js';
import { matHTML } from '../play/cardText.js';
import { showCharacter } from '../render/characterPreview.js';
import { PLAYER, DEV } from './edition.js';
import { initOnline, showOnline, disconnect as leaveOnline, leaveGame as leaveOnlineOnPurpose, onlineOffered } from './online.js';
import { grid, storage, ui } from './config.js';
import { $ } from './dom.js';
import { toast } from './files.js';
import { applyTerrain } from './panelControls.js';
import { setTool } from './pointer.js';
import { setOrbitMode } from '../editor/toolbar.js';
import { updateUndoButtons } from './shell.js';
import { gameConfig, play, renderPlay, saveConfig, screenOf, setTrayMin, MOVE_LABELS } from '../play/playView.js';
import { reachNow, tapMode } from '../play/tapMove.js';
import { openSettings } from '../play/gameSettings.js';
import { cardViewerHTML, wireCardViewer } from '../play/cardViewer.js';
import { characterViewerHTML, wireCharacterViewer } from '../play/characterViewer.js';
import { hideSheet, hideSheets } from '../play/sheets.js';
import { reviveTerms, huntSynergies } from '../game/home/synergies.js';
import { TUTORIAL_READY, offersTutorial, setTutorial } from '../game/tutorial.js';
import { resetTutorialCoach } from '../play/tutorial.js';
import { tutorialNext, tutorialActions } from '../game/tutorialCoach.js';
import { SERIES, OPERATION_BY_ID, seriesOps, nightStars, rewardFor, completions, unlockedOps, soloStarsUnlocked } from '../game/cards/operations.js';
import { observeGame, markSeen } from '../game/collection.js';

const OBSERVATIONS = { ...DEALT, ...SPARE_OBSERVATIONS };      // (the cutscene list shows the spare one too)
import { MAX_HUNTERS, startOperation, beginNight, finishNight,
  callOffOperation, abandonOperation, defaultLineup, lineupProblem, standing, missionName, isOperationGame } from '../game/operation.js';

export const BUILTIN_MAPS = [builtinHawthorn, builtinElderwood, builtinCapeLament];
// The editor also opens the tutorial's map (docs/TUTORIAL.md §2; tools/tutorialMap.mjs): never offered in New game.
const EDITOR_MAPS = [...BUILTIN_MAPS, builtinTutorial];
// Dev edition: window.__replayCheck() replays the game on the board from its record (game/replay.js) on a fresh copy
// of its map, and says whether it comes out the same.
if (DEV && typeof window !== 'undefined') {
  window.__replayCheck = () => {
    const st = play.saveState();
    if (!st || !game) return 'no game';
    if (!st.replay) return 'this game has no replay record (started before replays)';
    const v = verifyReplay(createBoard(gridFromMap(game.map).grid), st);
    return v.ok ? `ok: ${st.replay.actions.length} actions replay to the same state` : v.error;
  };
  // (For checking the board from a test page: the live game's state.)
  window.__gameState = () => play?.session?.state ?? null;
  window.__play = () => play;
  window.__tap = { reachNow, screenOf };   // Tap to go: what is in reach, and where a space is on screen
  // (The tutorial: the coach's next step, to fast-forward a test walk.)
  window.__cutscene = (id, opts) => playCutscene(CUTSCENES[id], { vars: id === 'rescue' ? rescueVars(play.session.state, grid) : {}, ...opts });   // a cutscene on the board as it stands
  window.__cutsceneNow = cutsceneNow;
  window.__reviewCutscenes = (ids) => reviewCutscenes(ids);   // Extras → Cutscenes, by CUTSCENE_LIST index
  window.__reviewSkills = (who, clips, opts) => reviewSkills(who, clips, opts);   // Extras → Cutscenes → Skill clips
  window.__reviewFinds = (code, only) => reviewFinds(code, only);   // `only`: [sight id, short, seat, space]
  window.__reviewAttacks = (type, only) => reviewAttacks(type, only);   // `only`: [sight id, tier, outcome, seat, short]
  window.__reviewMindset = (id, only) => reviewMindset(id, only);
  window.__shell = () => play.shell;      // (the raised walls and ceiling of a filmed scene: render/sceneShell.js)
  window.__world = () => worldScene;   // (the three.js scene, for probing what is drawn where)
  window.__tutorialStep = () => { const a = tutorialNext(play.session.state, play.board); return a ? tutorialActions(a).map((x) => play.session.dispatch(x)).at(-1) : null; };
}
// The profile on this device (the last one played) and its roster: loaded and registered at once, so seats can be
// dressed as anyone on it.
currentProfile();
// Dev edition: every look as a character too (New game → Characters), outside the campaign (never settled).
const DEV_LOOKS = DEV ? LOOKS.map((t, k) => {
  const c = generateSurvivor(1000 + k, 3, { template: t.id });
  return { ...c, id: `dev-${t.id}`, dev: true };
}) : [];
for (const c of DEV_LOOKS) CHARACTER_BY_ID[c.id] = c;
// Random marker layouts per built-in map (map id -> seeds; tools/markerSeeds.mjs).
const LAYOUTS = { [hawthornLayouts.map]: hawthornLayouts.seeds, [elderwoodLayouts.map]: elderwoodLayouts.seeds, [capeLamentLayouts.map]: capeLamentLayouts.seeds };
const playableCache = new Map();
function builtinPlayable(m) {
  if (!playableCache.has(m)) playableCache.set(m, !!LAYOUTS[m.meta.id]?.length && checkMap(gridFromMap(m).grid).ok);
  return playableCache.get(m);
}
// Save slots are the profile's own (play/profileStore.js saveId): "<profile>.autosave", "<profile>.slot1"...
const SLOTS = ['slot1', 'slot2', 'slot3'];
const autoId = () => saveId('autosave');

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
// In a game, one finger moves the camera (nothing to paint there); the
// editor gets back whatever it had.
let editorOrbit = false;
function setMode(mode) {
  const orbits = (x) => x === 'game' || x === 'home';   // one finger moves the camera on the board (nothing to paint there)
  if (orbits(mode) && !orbits(ui.mode)) { editorOrbit = ui.orbitMode; setOrbitMode(true); }
  if (mode === 'editor' && ui.mode !== 'editor') setOrbitMode(editorOrbit);
  if (mode !== 'home' && ui.mode === 'home') leaveHome();   // (before ui.mode changes: it checks the old mode)
  ui.mode = mode;
  for (const m of ['title', 'editor', 'game', 'home']) document.body.classList.toggle(`mode-${m}`, mode === m);
  $('#gameMenuBtn').hidden = mode !== 'game';
  $('#panelTitle').textContent = mode === 'game' ? (game?.name ?? 'Midnight Shift') : 'Grid Planner';
  $('#expand').textContent = mode === 'game' ? 'Investigators ☰' : 'Grid Planner ☰';
  // In a game the view controls live in the dock's More sheet; the editor
  // keeps them in its view menu, top right.
  const list = $('#viewList');
  if (mode === 'game') { $('#moreView').append(list); list.hidden = false; } else if (list.parentElement !== $('#viewMenu')) {
    $('#viewMenu').append(list); list.hidden = true; $('#viewToggle').setAttribute('aria-expanded', 'false');
  }
  if (mode !== 'game') {
    hideSheets(); $('#scoutScreen').hidden = true;
    document.body.classList.remove('combat-cam', 'deaths-door', 'mtrack');   // (the last night's looks)
  }
  syncMap();   // (the map and its button belong to a night)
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
  // The title left the camera far out past the forest, where the night fog hides the board (only the markers
  // showed). A board of a new size reframes itself; the same size didn't, so frame the whole board here.
  setCamera(window.innerWidth < window.innerHeight ? 'top' : 'angled', true);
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
  if (game?.online) leaveOnlineGame();
  if (ui.mode === 'game') autosaveNow();
  setMode('title');
  if (ui.tool === 'play' || ui.tool === 'home') setTool('cells');
  showTitleView();   // the town under a full moon (intro.js)
  const prof = currentProfile();
  // A finished game still waiting on its rewards and the fallen: that comes first.
  if (prof.pending) { showAftermath(); return; }
  const mine = storage.saves.list().filter((s) => s.id.startsWith(`${prof.id}.`));
  const auto = mine.find((s) => s.id === autoId());
  // Missions leave from the van at Home Base (designer, 2026-12-20): only a new profile, offered the tutorial, starts
  // a night from here. An Operation between nights picks up at its briefing.
  // "Single player" by name (2026-12-27): beside Play online, a bare "Home Base" read as if solo play was gone.
  const fresh = offersTutorial(prof);
  const op = prof.operation && !prof.operation.night ? prof.operation : null;
  const first = auto ? 'continue' : op ? 'operation' : fresh ? 'new' : 'home';
  const pri = (k) => (k === first ? 'class="primary" data-focus' : '');
  openScreen(`
    <div class="title-block">
      <h1 class="title-name">Midnight Shift</h1>
      <button class="title-profile" data-act="profile" title="Profiles">${esc(prof.name)} · ${prof.roster.characters.length} investigator${prof.roster.characters.length === 1 ? '' : 's'} · ${prof.obols} Obol${prof.obols === 1 ? '' : 's'}${DEV ? ' · dev' : ''} <span>Change ›</span></button>
    </div>
    <div class="screen-menu">
      ${auto ? `<button ${pri('continue')} data-act="continue">Continue<small>${esc(auto.name)}</small></button>` : ''}
      ${op ? `<button ${pri('operation')} data-act="operation">Continue the Operation<small>Night ${op.at + 1} of ${op.missions.length}: ${esc(missionName(op.missions[op.at]))}</small></button>` : ''}
      ${fresh ? `<button ${pri('new')} data-act="new">Single player<small>A new campaign, starting with the tutorial</small></button>
      <button data-act="home">Home Base<small>Skip ahead: missions leave from the van</small></button>`
    : `<button ${pri('home')} data-act="home">Single player<small>Your campaign: Home Base, day ${prof.home.day} · ${prof.scrap ?? 0} Scrap</small></button>
      ${first === 'home' ? '<button data-act="tutorial">Tutorial<small>A first night, step by step</small></button>' : ''}`}
      ${onlineOffered() ? '<button data-act="online">Play online<small>With friends, by game code</small></button>' : ''}
      ${PLAYER ? '' : `<button data-act="load" ${mine.length ? '' : 'disabled'}>Load game</button>`}
      <button data-act="settings">Game settings</button>
      <button data-act="extras">Extras<small>${PLAYER ? 'Characters · Card viewer · Tutorial' : 'Characters · Card viewer · Tutorial · Map editor'}</small></button>
    </div>`, (el) => {
    el.querySelector('[data-act="profile"]').addEventListener('click', showProfiles);
    el.querySelector('[data-act="continue"]')?.addEventListener('click', () => loadSlot(autoId()));
    el.querySelector('[data-act="new"]')?.addEventListener('click', () => (offersTutorial(currentProfile()) ? showTutorialOffer() : showHomeBase()));
    el.querySelector('[data-act="operation"]')?.addEventListener('click', showBriefing);
    el.querySelector('[data-act="home"]').addEventListener('click', () => showHomeBase());
    el.querySelector('[data-act="tutorial"]')?.addEventListener('click', () => startTutorial({ practice: true }));
    el.querySelector('[data-act="online"]')?.addEventListener('click', () => showOnline());
    el.querySelector('[data-act="load"]')?.addEventListener('click', () => showLoad(showTitle));
    el.querySelector('[data-act="settings"]').addEventListener('click', openSettings);
    el.querySelector('[data-act="extras"]').addEventListener('click', showExtras);
  });
}

// --- Home Base: the factory on the 3D board (play/homeBoard.js; docs/HOME_BASE_SPEC.md) ---------------------------
// The team comes back here after every hunt (designer, 2026-12-09). Tap a station for its services (a sheet over the
// board); the bar on top has the roster, the Armory, the log, the next hunt and the title. A raid waiting at the base
// is fought here on the board.
let homeSheet = null;   // what the sheet shows: { station } | { tab } | null
function showHomeBase({ report = null, fight = false } = {}) {
  if (game?.online) leaveOnlineGame();   // (straight from an online night's after-action)
  closeScreen();
  endReturn(false);
  leaveTitleView();
  if (ui.mode === 'game') autosaveNow();
  const prof = currentProfile();
  if (prof.pending) { showAftermath(); return; }
  loadGameBoard(factoryMap(prof.home));
  game = null;
  setMode('home');
  setTool('home');
  homeSheet = null;
  const raid = fight ? startRaid(prof) : null;
  homeBoard.show(prof, { onStation: openStation, raid, onRaidOver: raidOver });
  drawHomeHud();
  homeBoard.frameHome(true);   // (under the bar)
  if (report?.lines?.length) openHomeReport(report);
}
function leaveHome() {
  homeBoard.hide();
  $('#homeHud')?.remove();
  $('#homeSheet')?.remove();
  homeSheet = null;
}
function drawHomeHud() {
  const prof = currentProfile();
  const h = prof.home;
  let el = $('#homeHud');
  if (!el) {
    el = document.createElement('div');
    el.id = 'homeHud';
    el.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-home]');
      if (!b) return;
      const what = b.dataset.home;
      if (what === 'title') showTitle();
      else if (what === 'hunt') showMissions();
      else if (what === 'defend') showHomeBase({ fight: true });
      else if (what === 'resume') loadSlot(autoId());
      else openSheet({ tab: what });
    });
    document.body.appendChild(el);
  }
  const fighting = homeBoard.shown() && homeBoard.inRaid();
  el.hidden = fighting;
  el.innerHTML = `<div class="hh-top"><b>Home Base</b><span>Day ${h.day} · <b>${prof.obols}</b> Obols · <b>${prof.scrap ?? 0}</b> Scrap · Roster ${prof.roster.characters.length}/${rosterMax(h)}${h.day >= 3 ? ` · Raid chance ${Math.round(100 * incursionChance(prof))}%` : ''}</span></div>
    ${h.raid ? '<button class="hh-raid" data-home="defend">⚠ Raiders at the gates! Defend the base ›</button>' : ''}
    ${prof.active && storage.saves.list().some((x) => x.id === autoId()) ? '<button class="hh-raid hh-resume" data-home="resume">Carry on the hunt under way ›</button>' : ''}
    <div class="hh-btns"><button data-home="roster">Roster</button><button data-home="armory">Armory</button><button data-home="log">Log</button>
      <button class="primary" data-home="hunt">${prof.operation ? 'The Operation ›' : 'Missions ›'}</button><button class="ghost" data-home="title">Title</button></div>
    <p class="hh-hint">${away(prof)}Tap a station to use it.</p>`;
}
// Who's not at the base: the team of a hunt still under way (saved), and the badly hurt. (They aren't drawn on the
// board; without this the factory just looks empty.)
function away(prof) {
  const name = (id) => esc(prof.roster.characters.find((c) => c.id === id)?.name ?? id);
  const op = prof.operation;
  const out = op ? op.squad.filter((id) => prof.roster.characters.some((c) => c.id === id)) : [...(prof.active?.characters ?? []), ...(prof.active?.toc ?? [])];
  const home = prof.roster.characters.length - out.length;
  if (!out.length) return '';
  return `<b>${op ? `Out on an Operation (night ${op.at + 1} of ${op.missions.length})` : 'Out on a hunt'}:</b> ${out.map(name).join(', ')} (back when it's finished). ${home ? '' : 'The factory is empty. '}`;
}
function openStation(sid) {
  if (sid === 'van') { showMissions(); return; }
  openSheet({ station: sid });
}
function openSheet(what) {
  homeSheet = what;
  const prof = currentProfile();
  let el = $('#homeSheet');
  if (!el) { el = document.createElement('div'); el.id = 'homeSheet'; document.body.appendChild(el); }
  el.className = what.station ? 'hs-station' : 'hs-tab';
  el.innerHTML = homeSheetHTML(prof, what);
  wireHomeBase(el, prof, {
    after: () => { saveProfile(); homeBoard.refresh(prof); drawHomeHud(); openSheet(homeSheet); },
    back: closeSheet, toast,
  });
}
function closeSheet() { $('#homeSheet')?.remove(); homeSheet = null; }
function openHomeReport(rep) {
  let el = $('#homeSheet');
  if (!el) { el = document.createElement('div'); el.id = 'homeSheet'; document.body.appendChild(el); }
  el.className = 'hs-tab';
  el.innerHTML = `<button class="hb-sheet-close" data-back aria-label="Close">✕</button>${reportHTML(rep)}
    ${currentProfile().home.raid ? '<div class="screen-menu end-menu"><button class="primary" data-home-defend>Defend the base</button></div>' : ''}`;
  el.querySelector('[data-back]').addEventListener('click', closeSheet);
  el.querySelector('[data-home-defend]')?.addEventListener('click', () => showHomeBase({ fight: true }));
}
// The raid fought: settle it, then the fallen (if any) and the base's report.
function raidOver(raid) {
  const prof = currentProfile();
  markSeen(prof, 'monsters', (raid?.units ?? []).filter((u) => u.side === 'raid').map((u) => u.id));   // raiders met (game/collection.js)
  const rep = endRaid(prof, raid);
  saveProfile();
  if (prof.pending) { showAftermath(); return; }
  showHomeBase({ report: rep ? { lines: rep.lines, incursion: rep } : null });
}

// --- Extras: Characters, the Card viewer and the Map editor ------------------------------------------
function showExtras() {
  openScreen(`
    ${back()}
    <h2 class="screen-title">Extras</h2>
    <div class="screen-menu">
      <button class="primary" data-act="characters" data-focus>Characters<small>Every investigator to collect</small></button>
      <button data-act="cards">Card viewer<small>Every card in the game</small></button>
      ${TUTORIAL_READY || !PLAYER ? `<button data-act="tutorial">Tutorial<small>A first night, step by step${TUTORIAL_READY ? '' : ' (in progress)'}</small></button>` : ''}
      ${PLAYER ? '' : '<button data-act="cutscenes">Cutscenes<small>Watch every cutscene in the game</small></button>'}
      ${PLAYER ? '' : '<button data-act="editor">Map editor<small>Build and edit maps</small></button>'}
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showTitle);
    el.querySelector('[data-act="characters"]').addEventListener('click', showCharacterViewer);
    el.querySelector('[data-act="cards"]').addEventListener('click', showCardViewer);
    el.querySelector('[data-act="editor"]')?.addEventListener('click', enterEditor);
    el.querySelector('[data-act="cutscenes"]')?.addEventListener('click', showCutsceneList);
    el.querySelector('[data-act="tutorial"]')?.addEventListener('click', () => startTutorial({ practice: true }));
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

// --- Extras → Cutscenes (dev edition): every scene, on the board it plays on, to review in the game -------------
const openScenes = new Set();     // (the categories left open: the list comes back after each scene)
function showCutsceneList() {
  const event = (ids, note, name = (id) => EVENT_BY_ID[id].name) => ids.map((id) => `<button data-mindset="${id}">${name(id)}<small>${note(id)}</small></button>`);
  const found = () => 'Everywhere it can be found, each ending in turn, then the short version';
  const groups = [
    ['Story cutscenes', [...(CUTSCENE_LIST.length > 1 ? ['<button class="primary" data-all>Play all<small>In story order</small></button>'] : []),
      ...CUTSCENE_LIST.map((c, k) => `<button data-scene="${k}">${c.title}<small>${c.where}</small></button>`)], CUTSCENE_LIST.length],
    ['Mindsets', event(Object.keys(MINDSET_CLIPS), () => 'Every sight that causes it, in full, then the short version', (id) => MINDSET_BY_ID[id].name)],
    ['Cursed Objects', [...event(Object.keys(CURSED), found), ...event([CURSE.id], () => 'Whoever draws the Haunted Portrait a second time', () => 'The portrait’s curse')]],
    ['Attack Obols', Object.entries(ATTACK_TYPES).map(([k, a]) => `<button data-attack="${k}">${a.label}<small>Every way it strikes, then held off, feeble, and what a Savage and a Devastating one raise</small></button>`)],
    ['Hazards', event(Object.keys(HAZARDS), () => 'Everywhere it can turn up, then the short version')],
    ['Opportunities', event(Object.keys(OPPORTUNITIES), found)],
    ['Evidence', Object.keys({ ...FINDS, ...LAIR_FINDS }).map((code) => `<button data-find="${code}">${esc((OBSERVATIONS[code] ?? LAIRS[code]).label)}<small>As it's found, then the short version</small></button>`)],
    ['Events', event([...Object.keys(TOWN).filter((id) => !GLOBALS[id]), 'hidden-passage'].sort((a, b) => EVENT_BY_ID[a].name.localeCompare(EVENT_BY_ID[b].name)), () => 'Each place and each way it can go, then the short version')],
    ['Globals', event(Object.keys(GLOBALS), () => 'What it does to the town, then the short version')],
    ['Survivors', event(Object.keys(SURVIVORS), () => 'Everywhere they can be found, helped; the short version; then left')],
    ['Places', event(Object.keys(PLACES), found)],
    ['Skill clips', ['mikey', 'monica'].map((id, k) => `<button data-skills="${id}">${['Mikey', 'Monica'][k]}<small>${k ? 'The same on a shorter figure' : 'Every skill and action clip, with its prop'}</small></button>`)],
  ];
  openScreen(`
    ${back()}
    <h2 class="screen-title">Cutscenes</h2>
    <p class="screen-note">Each plays on its own board, set up as it would be in the game. Skip (or Esc) ends one.</p>
    <div class="scene-groups">
      ${groups.map(([name, list, n = list.length]) => `<details data-group="${name}" ${openScenes.has(name) ? 'open' : ''}><summary>${name}<small>${n}</small></summary><div class="screen-menu">${list.join('')}</div></details>`).join('')}
    </div>`, (el) => {
    el.querySelectorAll('[data-group]').forEach((d) => d.addEventListener('toggle', () => openScenes[d.open ? 'add' : 'delete'](d.dataset.group)));
    el.querySelectorAll('[data-mindset]').forEach((b) => b.addEventListener('click', () => reviewMindset(b.dataset.mindset)));
    el.querySelectorAll('[data-find]').forEach((b) => b.addEventListener('click', () => reviewFinds(b.dataset.find)));
    el.querySelectorAll('[data-attack]').forEach((b) => b.addEventListener('click', () => reviewAttacks(b.dataset.attack)));
    el.querySelectorAll('[data-skills]').forEach((b) => b.addEventListener('click', () => reviewSkills(b.dataset.skills)));
    el.querySelector('[data-back]').addEventListener('click', showExtras);
    el.querySelector('[data-all]')?.addEventListener('click', () => reviewCutscenes(CUTSCENE_LIST.map((c, k) => k)));
    el.querySelectorAll('[data-scene]').forEach((b) => b.addEventListener('click', () => reviewCutscenes([+b.dataset.scene])));
  });
}
// Set up the board a scene plays on (CUTSCENE_LIST's `stage`) as a game that is only looked at: never saved, no
// coach, no game-end screens. Returns the scene's vars.
function stageForReview(entry) {
  if (entry.stage === 'tutorial-end') {
    loadGameBoard(builtinTutorial);
    game = { map: readMapFile(builtinTutorial), name: 'Cutscene review', review: true };
    play.startTutorial();
    // The night, played through by the coach to its end (the rules alone: nothing drawn on the way).
    const st = play.session.snapshot();
    for (let n = 0; n < 1000 && !st.tutorial?.end; n++) {
      const a = tutorialNext(st, play.board);
      if (!a || !tutorialActions(a).every((x) => applyAction(st, play.board, x).ok)) break;
    }
    play.loadState(st);
    return rescueVars(play.session.state, grid);
  }
  if (entry.stage === 'home') { game = null; showHomeBase(); $('#homeHud')?.remove(); return {}; }
  return {};
}
// Every skill clip on one investigator (play/skillReel.js), on the tutorial's last board.
async function reviewSkills(who = 'mikey', clips, opts) {
  closeScreen();
  setMode('game');
  setTool('play');
  const vars = stageForReview(CUTSCENE_LIST[0]);
  renderPlay();
  snapDread();
  await playCutscene(skillReel(who, clips, opts), { holdBlack: true, vars, stage: play.stage });
  game = null;
  showTitle();
  showCutsceneList();
  liftCutsceneBlack(0.6);
}

// Every sight of a Mindset, one after another, each where it can turn up on Hawthorn Bend (a tap goes on to the next), by
// a man, a woman and a police officer in turn, then the short version. A game that is only looked at, as stageForReview's.
async function reviewMindset(id, only = null) {
  closeScreen();
  loadGameBoard(builtinHawthorn);
  game = { map: readMapFile(builtinHawthorn), name: 'Event review', review: true };
  setMode('game');
  play.setStartMode('standard');
  setTool('play');
  leaveTitleView();
  const night = play.session.snapshot();
  const cursed = OFFERS[id];
  // A Cursed Object chooses for itself: each ending in turn, then left alone.
  const answers = cursed?.review ?? TOWN[id]?.review ?? (id === CURSE.id ? [{}] : null);
  const one = async (sight, short, seat, auto) => {
    const fits = grid.cells.map((c, i) => (c.walkable && c.sub !== 'start' && sightFor(id, grid, i) === sight && placesOf(grid, i).includes(sight.at[0]) ? i : -1)).filter((i) => i >= 0), off = (i) => Math.hypot(grid.coords(i).x - grid.cols * 0.4, grid.coords(i).y - grid.rows * 0.6);
    const cell = GLOBALS[id] ? fits.sort((p, q) => off(p) - off(q))[0] : fits[0];
    const st = structuredClone(night);
    st.players.forEach((p, k) => { p.bot = null; if (REVIEW_CAST[k]) p.character = REVIEW_CAST[k]; p.mindset = k === seat && MINDSET_CLIPS[id] ? id : null; if (k === seat) p.pos = cell; });
    st.characters['review-officer'] = { ...Object.values(st.characters)[0], id: 'review-officer', name: 'Rostova', short: 'Rostova', model: 'rostova' };
    Object.assign(st, { cur: seat, phase: 'idle', scouting: null });
    if (HAZARDS[id]) st.hazards = [{ id, cell, by: 'found', seat, waitFor: seat, used: false, unseen: true }];
    if (id === 'hiding-spot') st.travel = { passages: [], mirrors: [], truck: null, hiding: [{ cell, used: false, seat }] };
    if (id === 'wooden-boards' && auto?.late) st.doorBan = { cell, round: st.round };
    if (id === 'decrepit-truck') st.travel = { passages: [], mirrors: [], hiding: [], truck: { cell: roadNear(cell), owner: seat, aboard: [], heading: 0 } };
    if (SURVIVORS[id]) st.rescues = [{ id: `review-${cell}-${short}-${auto?.choice}`, card: id, name: EVENT_BY_ID[id].name, model: lookOf(id), status: 'met', seat: null, cell }];
    if (TOWN[id] || id === 'hidden-passage') auto = townReview(id, st, cell, seat, auto);
    play.loadState(st);
    renderPlay();
    snapDread();
    await new Promise((done) => setTimeout(done, 900));
    await new Promise((done) => { if (!play.eventScene({ id, seat, cell }, { sight: sight.id, short, onEnd: done, patience: 20, auto: TOWN[id] ? undefined : auto, out: TOWN[id] ? auto : undefined })) done(); if (GLOBALS[id]) play.session.state.global = { id, since: 1 }; });
    await new Promise((done) => setTimeout(done, 1500));     // (how they stand after it)
  };
  const all = sightsOf(id), list = all.filter((s) => !only || s.id === only);
  const nth = (s) => window.__reviewEnding < 0 ? cursed.reviewLeave : answers?.[(window.__reviewEnding ?? all.indexOf(s)) % answers.length];
  for (const s of list) if (game?.review) await one(s, !!window.__reviewShort, all.indexOf(s) % 3, nth(s));
  if (game?.review) await one(list[0], true, 0, nth(list[0]));
  if (game?.review && window.__reviewEnding === undefined) for (const [k, a] of (answers ?? []).entries()) if (k >= list.length && game?.review) await one(list[0], false, k % 3, a);
  if (game?.review && id === 'decrepit-truck') await reviewTruck(night);
  if (game?.review && cursed?.reviewLeave) await one(list[0], false, 0, cursed.reviewLeave);
  if (!game?.review) return;                                 // (left for the title meanwhile)
  game = null;
  showTitle();
  showCutsceneList();
}
// How a clue is found (play/findSights.js), somewhere it can be on Hawthorn Bend: each way, a man, a woman and an officer; then quickly.
async function reviewFinds(code, only = null) {
  closeScreen();
  loadGameBoard(builtinHawthorn);
  game = { map: readMapFile(builtinHawthorn), name: 'Evidence review', review: true };
  setMode('game');
  play.setStartMode('standard');
  setTool('play');
  leaveTitleView();
  const lair = !OBSERVATIONS[code], card = lair ? LAIRS[code] : OBSERVATIONS[code], kind = lair ? 'lair' : 'observation';
  const night = play.session.snapshot(), wait = (ms) => new Promise((done) => setTimeout(done, ms)), place = CLUE_PLACES[card.place], off = (i) => Math.hypot(grid.coords(i).x - grid.cols * 0.4, grid.coords(i).y - grid.rows * 0.6);
  const fits = grid.cells.map((c, i) => i).filter((i) => grid.cells[i].walkable && grid.cells[i].sub !== 'start' && place(grid, i)).sort((a, b) => off(a) - off(b));
  const show = async (sight, short, seat, cell = null) => {
    const mine = fits.filter((i) => !sight.area || grid.cells[i].area === sight.area);
    cell ??= mine[(seat * 5) % mine.length];
    const st = structuredClone(night);
    st.players.forEach((q, k) => { q.bot = null; if (REVIEW_CAST[k]) q.character = REVIEW_CAST[k]; q.mindset = null; if (k === seat) q.pos = cell; });
    st.characters['review-officer'] = { ...Object.values(st.characters)[0], id: 'review-officer', name: 'Rostova', short: 'Rostova', model: 'rostova' };
    Object.assign(st, { cur: seat, phase: 'idle', scouting: null });
    play.loadState(st);
    renderPlay();
    snapDread();
    await wait(900);
    const size = card.pond, pond = size ? pondFor(st, play.board, { kind, code }, cell, size) : null;     // (deep water lies near them, not under them)
    await new Promise((done) => { if (!play.findScene({ kind, code, seat, cell, shown: pond?.shore ?? cell, pond }, () => {}, { sight: sight.id, short, onEnd: done, patience: 20 })) done(); });
    await wait(1500);
  };
  const all = findSights(code);
  if (only) await show(all.find((s) => s.id === only[0]), !!only[1], only[2] ?? 0, only[3]);
  else { for (const k of [0, 1, 2]) if (game?.review) await show(all[k % all.length], false, k); if (game?.review) await show(all[0], true, 0); }
  if (!game?.review) return;                                 // (left for the title meanwhile)
  game = null;
  showTitle();
  showCutsceneList();
}
// Every way an Attack Obol of this type strikes, each where it can happen on Hawthorn Bend; then the other ways it can go.
async function reviewAttacks(type, only = null) {
  closeScreen();
  loadGameBoard(builtinHawthorn);
  game = { map: readMapFile(builtinHawthorn), name: 'Attack review', review: true };
  setMode('game');
  play.setStartMode('standard');
  setTool('play');
  leaveTitleView();
  const night = play.session.snapshot(), all = ATTACK_SIGHTS.filter((s) => s.type === type), wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const show = async (sight, tier, outcome, seat, short = false) => {
    // (Its own building first, and where there's room round it.)
    const fits = grid.cells.map((c, i) => (c.walkable && c.sub !== 'start' && placesOf(grid, i).includes(sight.at[0]) ? i : -1)).filter((i) => i >= 0), p = (i) => grid.coords(i);
    const cell = fits.sort((a, b) => Math.hypot(p(a).x - grid.cols * 0.4, p(a).y - grid.rows * 0.6) - Math.hypot(p(b).x - grid.cols * 0.4, p(b).y - grid.rows * 0.6))[0];
    if (cell === undefined) return;
    const st = structuredClone(night);
    st.players.forEach((q, k) => { q.bot = null; if (REVIEW_CAST[k]) q.character = REVIEW_CAST[k]; q.mindset = null; if (k === seat) q.pos = cell; });
    st.characters['review-officer'] = { ...Object.values(st.characters)[0], id: 'review-officer', name: 'Rostova', short: 'Rostova', model: 'rostova' };
    Object.assign(st, { cur: seat, phase: 'idle', scouting: null });
    const pool = raiderPool(tier), kind = (pool.find((x) => x.evidence.attack === type) ?? pool[0])?.id;
    if (kind) st.monsters = [{ id: 'review-raider', kind, pos: cell, hp: null, maxHp: 0, minion: true }];
    play.loadState(st);
    renderPlay();
    snapDread();
    const e = { seat, cell, attack: type, attackTier: tier, outcome, tierName: INJURY_TRACKS[type].tiers[0].name };
    const done = new Promise((r) => { if (!play.reviewAttack(e, { sight: sight.id, short, onEnd: r, raider: kind ? { id: 'review-raider', cell } : null })) r(); });
    await done;
    await wait(1300);
  };
  if (only) await show(all.find((s) => s.id === only[0]), ...only.slice(1));
  else for (const [k, s] of all.entries()) if (game?.review) await show(s, 'normal', 'injured', k % 3);
  if (!only) for (const [k, how] of [['normal', 'blocked'], ['sluggish', 'none'], ['savage', 'injured'], ['devastating', 'injured'], ['normal', 'dying']].entries()) if (game?.review) await show(all[(k * 2) % all.length], ...how, k % 3);
  if (!game?.review) return;                                 // (left for the title meanwhile)
  game = null;
  showTitle();
  showCutsceneList();
}
// The board as a plain Event would leave it, for its scene. Returns what the rules would say came of it.
function townReview(id, st, cell, seat, out = {}) {
  const near = (fits) => { const p = grid.coords(cell); return grid.cells.map((c, i) => [i !== cell && c.walkable && fits(c) ? Math.hypot(grid.coords(i).x - p.x, grid.coords(i).y - p.y) : Infinity, i]).sort((a, b) => a[0] - b[0])[0][1]; };
  const board = { grid }, home = nearestIndoor(board, cell), doors = buildingDoors(board, home);
  if (id === 'police-cruiser') st.safePoints = [{ cell: roadNear(cell), name: 'the police cruiser' }];
  if (id === 'safe-house') st.safeHouses = [{ anchor: home, fallen: false, cells: [], doors }];
  if (id === 'nailed-shut') st.doors = { ...st.doors, ...Object.fromEntries(doors.map((k) => [k, 'blocked'])) };
  if (id === 'lockdown') st.lockdown = { seat, turn: st.turn };
  if (id === 'hidden-passage') { const to = near((c) => c.area !== grid.cells[cell].area); st.travel = { passages: [{ a: cell, b: to }], mirrors: [], hiding: [], truck: null }; return { ...out, to }; }
  return out.saved ? { ...out, saved: out.saved.map((r) => ({ ...r, cell: near((c) => c.area === 'outdoor') })) } : out;
}
const isRoad = (c) => c.walkable && c.sub === 'street';
const roadNear = (cell) => { const p = grid.coords(cell); return grid.cells.map((c, i) => [isRoad(c) ? Math.hypot(grid.coords(i).x - p.x, grid.coords(i).y - p.y) : Infinity, i]).sort((a, b) => a[0] - b[0])[0][1]; };
// Getting in, the engine, a drive down the road, and what's left of it.
async function reviewTruck(night) {
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  // The longest straight stretch of road.
  let road = [];
  grid.cells.forEach((c, i) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { const run = [], p = grid.coords(i); for (let k = 0; grid.inBounds(p.x + dx * k, p.y + dy * k) && isRoad(grid.cells[grid.index(p.x + dx * k, p.y + dy * k)]); k++) run.push(grid.index(p.x + dx * k, p.y + dy * k)); if (run.length > road.length) road = run; } });
  const st = structuredClone(night), n = st.players.length;
  st.players.forEach((p, k) => { p.bot = null; p.mindset = null; if (REVIEW_CAST[k] && k < 2) p.character = REVIEW_CAST[k]; });
  Object.assign(st, { cur: n - 1, phase: 'idle', scouting: null, travel: { passages: [], mirrors: [], hiding: [], truck: { cell: road[1], owner: n - 1, aboard: [], heading: 0 } } });
  st.players[n - 1].pos = road[1];
  play.loadState(st); renderPlay(); snapDread();
  await wait(1200);
  if (!game?.review) return;
  play.driveReview(n - 1, road.slice(2, 8));
  while (game?.review && play.driveReview.busy) await wait(200);
  await wait(2500);
}
const REVIEW_CAST = ['mikey', 'monica', 'review-officer'];

async function reviewCutscenes(ids) {
  closeScreen();
  setMode('game');
  setTool('play');
  for (const k of ids) {
    const entry = CUTSCENE_LIST[k];
    const vars = { ...stageForReview(entry), ...entry.vars };
    renderPlay();
    snapDread();
    await playCutscene(CUTSCENES[entry.id], { holdBlack: true, vars, stage: entry.stage === 'home' ? homeBoard.stage : play.stage });   // (Skip ends this one; the next one plays)
    if (entry.stage === 'home') { leaveHome(); setMode('game'); setTool('play'); }
  }
  game = null;
  showTitle();
  showCutsceneList();
  liftCutsceneBlack(0.6);
}

// --- The tutorial (docs/TUTORIAL.md; game/tutorial.js) ---------------------------------------------
// A new profile's first New game asks first (existing profiles find it in Extras). Skip: straight to normal play.
function showTutorialOffer() {
  openScreen(`
    ${back()}
    <h2 class="screen-title">First night on the job?</h2>
    <p class="screen-note">Mikey walks a closed-off corner of Hawthorn Bend alone, one step at a time: the markers, the
    evidence, the light, and a fight. About 15 minutes. You can play it later from Extras.</p>
    <div class="screen-menu">
      <button class="primary" data-act="play" data-focus>Play the tutorial</button>
      <button data-act="skip">Skip<small>Straight to Home Base and your first job</small></button>
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showTitle);
    el.querySelector('[data-act="play"]').addEventListener('click', () => startTutorial({ practice: false }));
    el.querySelector('[data-act="skip"]').addEventListener('click', () => {
      setTutorial(currentProfile(), 'skipped');
      saveProfile();
      showHomeBase();
      toast('Home Base. Missions leave from the van.');
    });
  });
}
// The tutorial night (docs/TUTORIAL.md): the Closed Roads map, Mikey alone, the coach on screen (play/tutorial.js).
// practice: a replay from Extras (the profile's flag is left as it is). Never autosaved, never a campaign game: the
// game under way (if any) keeps its autosave. The night ends on the rescue and the homecoming (§5-6).
function startTutorial({ practice }) {
  loadGameBoard(builtinTutorial);
  game = { map: readMapFile(builtinTutorial), name: 'Tutorial', tutorial: { practice: !!practice } };
  closeScreen();
  setMode('game');
  resetTutorialCoach({ onExit: () => leaveTutorial() });
  play.startTutorial();
  setTool('play');
  renderPlay();
  playIntro();
}
// Leave the tutorial (the coach's Leave, or after its end): a first-run profile counts it as skipped, unless it was
// finished; then the title.
function leaveTutorial({ finished = false } = {}) {
  const prof = currentProfile();
  if (!game?.tutorial?.practice && prof.tutorial === 'pending') { setTutorial(prof, finished ? 'done' : 'skipped'); saveProfile(); }
  game = null;
  showTitle();
}
// The night has gone black (game/tutorialNight.js tutorialEnd): the board has shown Mikey fall; the rescue plays
// (play/cutscenes.js RESCUE), ending on black, and the next screen comes up behind the black.
async function playRescue() {
  if (!game?.tutorial) return;
  const how = await playCutscene(RESCUE, { holdBlack: true, vars: rescueVars(play.session.state, grid) });
  if (!game?.tutorial) { liftCutsceneBlack(0); return; }
  if (how === 'error') console.warn('The rescue could not play: straight to Home Base.');
  playHomecoming();
}
// Home again (docs/TUTORIAL.md §6; play/cutscenes.js HOMECOMING): behind the rescue's black, Home Base comes up and the
// homecoming plays on it: the gate, the Dormitory, the time lapse, Mikey on his feet. A first run finishes the
// tutorial there (designer, 2026-12-19: the players have him back: Home Base as normal). A practice run (Extras) only
// watches it, and goes back to the title.
async function playHomecoming() {
  const practice = !!game?.tutorial?.practice;
  const prof = currentProfile();
  if (!practice && prof.tutorial === 'pending') { setTutorial(prof, 'done'); saveProfile(); }
  game = null;
  showHomeBase();
  await playCutscene(HOMECOMING, { holdBlack: practice, stage: homeBoard.stage });
  if (practice) { leaveHome(); showTitle(); liftCutsceneBlack(0.6); }
}

// --- New game ---------------------------------------------------------------------------
// Maps to choose from: built-in, your maps, and the editor's current board.
function mapChoices() {
  // A built-in map is offered once it is Ready to play and has random marker layouts (Elderwood Manor, 2026-12-11,
  // came in without its markers: it opens in the editor until they are placed).
  const out = BUILTIN_MAPS.filter(builtinPlayable).map((m) => ({ key: `builtin:${m.meta.id}`, name: m.meta.name, note: 'Built-in', get: () => m, layouts: LAYOUTS[m.meta.id] }));
  if (PLAYER) return out;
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

// Difficulty choices: the stars that have monsters.
const STAR_CHOICES = [[0, 'Any'], ...[1, 2, 3, 4, 5, SKULL].filter((n) => MONSTER_CARDS.some((c) => c.stars === n)).map((n) => [n, starLabel(n)])];
const nameList = (ids) => ids.map((id) => CHARACTER_BY_ID[id]?.short ?? CHARACTER_BY_ID[id]?.name ?? id).join(', ');
const TRACK_NAMES = { P: 'Physical', M: 'Mental', S: 'Spiritual' };
const injuryText = (c) => Object.entries(c?.injuries ?? {}).filter(([, v]) => v > 0).map(([t, v]) => `${TRACK_NAMES[t]} ${v}`).join(', ');

let newGameChoice = null;
function showNewGame() {
  const prof = currentProfile();
  // Solo Investigations only of the stars the Operations ladder has opened (cards/operations.js soloStarsUnlocked).
  const solo = soloStarsUnlocked(prof);
  if (!solo) { toast('Finish First Shift, the first Operation, to open Investigations.'); showMissions(); return; }
  const starChoices = STAR_CHOICES.filter(([n]) => n <= solo);
  const maps = mapChoices();
  if (!maps.some((m) => m.key === newGameChoice)) newGameChoice = maps[0].key;
  const monsterOptions = [
    ...Object.entries(MONSTER_POOLS).map(([id, p]) => `<option value="pool:${id}">Random: ${esc(p.label)}</option>`),
    '<option disabled>──────────</option>',
    ...MONSTER_CARDS.filter((c) => !c.summonOnly).map((c) => `<option value="pick:${c.id}">${esc(c.name)}</option>`),
  ].join('');
  const picked = MONSTER_CARDS.some((c) => c.id === gameConfig.monsterPick);
  const current = picked ? `pick:${gameConfig.monsterPick}` : `pool:${MONSTER_POOLS[gameConfig.monsterPool] ? gameConfig.monsterPool : 'all'}`;
  openScreen(`
    ${back()}
    <h2 class="screen-title">Investigation</h2>
    <p class="screen-note">One night: find out what the monster is, then survive it or put it down. Home again in the morning.</p>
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
    <h3 class="screen-sub">How many investigators?</h3>
    <div class="seg" id="ngPlayers">${[1, 2, 3, 4].map((n) => `<button data-n="${n}" class="${gameConfig.players === n ? 'on' : ''}">${n}</button>`).join('')}</div>
    <h3 class="screen-sub">Who goes?</h3>
    <div class="ng-chars" id="ngChars"></div>
    <p class="screen-note" id="ngLead"></p>
    <p class="screen-note" id="ngCharsNote"></p>
    <h3 class="screen-sub">Loadout <small>from the Armory</small></h3>
    <div id="ngLoadout"></div>
    <h3 class="screen-sub">Tactical Operations Center</h3>
    <div class="ng-chars" id="ngToc"></div>
    <p class="screen-note" id="ngTocNote"></p>
    <h3 class="screen-sub">Difficulty</h3>
    <div class="seg" id="ngStars">${starChoices.map(([n, label]) => `<button data-stars="${n}">${label}</button>`).join('')}</div>
    <p class="screen-note" id="ngStarsNote"></p>
    ${PLAYER ? '' : `<h3 class="screen-sub">Monster</h3>
    <select id="ngMonster" class="screen-select">${monsterOptions}</select>`}
    <h3 class="screen-sub">Movement</h3>
    <div class="seg" id="ngMove">
      ${Object.entries(MOVE_LABELS).map(([id, label]) => `<button data-move="${id}" class="${gameConfig.movement === id ? 'on' : ''}">${label}</button>`).join('')}
    </div>
    <p class="screen-note" id="ngMoveNote"></p>
    ${PLAYER ? '' : `<h3 class="screen-sub">Start</h3>
    <div class="seg" id="ngStart">
      <button data-start="standard" class="on">11 PM</button>
      <button data-start="midnight">Midnight</button>
    </div>`}
    ${prof.active ? `<p class="screen-note warn ng-abandon">A game is under way. Starting a new one abandons it: ${esc(nameList(prof.active.characters))} ${prof.active.characters.length === 1 ? 'is' : 'are'} Demoralized for ${DEMORALIZED_GAMES} games.</p>` : ''}
    <button class="primary screen-go" id="ngGo">${prof.active ? 'Abandon it and start the night' : 'Start the night'}</button>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showMissions);
    if (!PLAYER) el.querySelector('#ngMonster').value = current;
    let stars = Math.min(gameConfig.monsterStars | 0, solo);
    const drawStars = () => {
      el.querySelectorAll('#ngStars button').forEach((b) => b.classList.toggle('on', Number(b.dataset.stars) === stars));
      el.querySelector('#ngStarsNote').textContent = stars
        ? `A ${starLabel(stars)} monster. A win brings home Obols; new investigators come from the survivors you get to the van, and from Operations.`
        : `Any monster you've opened (up to ${starLabel(solo)}). A win brings home Obols; new investigators come from the survivors you get to the van, and from Operations.`;
    };
    el.querySelectorAll('#ngStars button').forEach((b) => b.addEventListener('click', () => { stars = Number(b.dataset.stars); drawStars(); }));
    drawStars();
    let players = gameConfig.players ?? 1;
    // Who sits where (cards/characters.js): picking someone already seated swaps the two.
    // (From the roster: anyone retired or fallen since last time gives up their seat.)
    // Only those who can play: not Demoralized, not fallen, not in the game under way (it's abandoned on Start).
    const ROSTER = getRoster().characters;
    const busy = new Set(prof.active?.characters ?? []);
    const why = (c) => unavailableWhy(c) ?? homeBusyWhy(prof, c.id) ?? (busy.has(c.id) ? 'in the game under way' : null);
    const canPlay = (id) => { const c = ROSTER.find((x) => x.id === id) ?? DEV_LOOKS.find((x) => x.id === id); return !!c && !why(c); };
    const free = ROSTER.filter((c) => !why(c));
    // Seats: last time's picks where they can still play, else the first who can (the starters, on a new profile).
    const seatIds = (Array.isArray(gameConfig.seatCharacters) ? gameConfig.seatCharacters : []).slice(0, 4).map((id) => (canPlay(id) ? id : undefined));
    for (let k = 0; k < 4; k++) if (seatIds[k] === undefined || seatIds.indexOf(seatIds[k]) !== k) seatIds[k] = free.find((x) => !seatIds.includes(x.id))?.id ?? null;
    const optionFor = (x, k) => {
      const w = why(x);
      return `<option value="${x.id}"${x.id === seatIds[k] ? ' selected' : ''}${w ? ' disabled' : ''}>${esc(x.name)} · ${powerLevel(x).rating}${injured(x) ? ' · hurt' : ''}${w ? ` (${esc(w)})` : ''}</option>`;
    };
    const drawChars = () => {
      const host = el.querySelector('#ngChars');
      host.innerHTML = Array.from({ length: players }, (_, k) => {
        const c = CHARACTER_BY_ID[seatIds[k]];
        const p = c ? powerLevel(c) : null;
        return `<label class="ng-char"><span class="ng-seat" style="background:${SEATS[k].colour}">${k ? `P${k + 1}` : 'You'}</span>` +
          `<select data-seat="${k}" class="screen-select">${seatIds[k] ? '' : '<option value="" selected disabled>No one left to play</option>'}${ROSTER.map((x) => optionFor(x, k)).join('')}` +
          `${DEV_LOOKS.length ? `<optgroup label="Dev: every look (outside the campaign)">${DEV_LOOKS.map((x) => optionFor(x, k)).join('')}</optgroup>` : ''}</select>` +
          `${p ? `<small>Luck ${p.luck} · ${esc(bestStats(c).map((s) => s.label).join(' & '))}${injured(c) ? ` · <b class="ng-hurt">Hurt: ${esc(injuryText(c))}</b>` : ''}</small>` : ''}</label>`;
      }).join('');
      const short = seatIds.slice(0, players).some((id) => !id);
      el.querySelector('#ngCharsNote').textContent = short ? `Not enough investigators can play (${free.length}): Demoralized ones are back after ${DEMORALIZED_GAMES} games, and resting heals.` : '';
      const go = el.querySelector('#ngGo');
      if (go) go.disabled = !chosen || short;
      el.querySelector('#ngLead').textContent = leadNote(seatIds.slice(0, players).filter(Boolean));
      drawLoadout();
      host.querySelectorAll('select').forEach((sel) => sel.addEventListener('change', () => {
        const k = Number(sel.dataset.seat), other = seatIds.indexOf(sel.value);
        if (other >= 0 && other !== k) seatIds[other] = seatIds[k];
        seatIds[k] = sel.value;
        drawChars();
      }));
      drawToc();
    };
    // The loadout (docs/FIELD_GEAR_SPEC.md §5): each hunter's equipped Armory piece goes with them (the Mechanic Shop's
    // +1/+2 on top for the hunt). Equipping is done at Home Base; Auto-equip gives the best left to those with none.
    const drawLoadout = () => {
      const host = el.querySelector('#ngLoadout');
      const ids = seatIds.slice(0, players).filter((id) => id && findInRoster(prof.roster, id));
      const gear = loadoutFor(prof, ids);
      const over = overCapacity(prof.home);
      host.innerHTML = `<p class="screen-note">${ids.map((id) => { const g = gear.find((x) => x.character === id); return `${esc(CHARACTER_BY_ID[id]?.name ?? id)}: ${g ? esc(cardName({ cardId: g.id, quality: g.quality })) : 'nothing'}`; }).join(' · ') || 'No one picked.'}</p>
        ${over ? `<p class="screen-note warn">The Armory is ${over} over capacity: sort it out at Home Base first.</p>` : ''}
        ${prof.home.armory.length ? '<button class="ghost" id="ngAutoEquip">Auto-equip the hunters with nothing</button>' : ''}`;
      host.querySelector('#ngAutoEquip')?.addEventListener('click', () => { autoEquip(prof, ids); saveProfile(); drawLoadout(); });
      const go = el.querySelector('#ngGo');
      if (go && over) go.disabled = true;
    };
    // The TOC (game/toc.js): up to its seats (the roster's rank opens them), from the roster, never a hunter;
    // hurt is fine (they don't heal while seated), Demoralized and fallen can't.
    const seats = refreshSeats(prof);
    const tocIds = (Array.isArray(gameConfig.tocCharacters) ? gameConfig.tocCharacters : []).slice(0, seats);
    const drawToc = () => {
      const host = el.querySelector('#ngToc');
      const hunting = new Set(seatIds.slice(0, players));
      for (let k = 0; k < seats; k++) if (!tocIds[k] || hunting.has(tocIds[k]) || !free.some((c) => c.id === tocIds[k]) || tocIds.indexOf(tocIds[k]) !== k) tocIds[k] = null;
      host.innerHTML = Array.from({ length: seats }, (_, k) => {
        const opts = ROSTER.map((x) => {
          const w = why(x) ?? (hunting.has(x.id) ? 'hunting' : null);
          return `<option value="${x.id}"${x.id === tocIds[k] ? ' selected' : ''}${w ? ' disabled' : ''}>${esc(x.name)} · ${powerLevel(x).rating}${injured(x) ? ' · hurt' : ''}${w ? ` (${esc(w)})` : ''}</option>`;
        }).join('');
        const c = CHARACTER_BY_ID[tocIds[k]];
        return `<label class="ng-char"><span class="ng-seat ng-toc">T${k + 1}</span>` +
          `<select data-toc="${k}" class="screen-select"><option value=""${tocIds[k] ? '' : ' selected'}>Empty seat</option>${opts}</select>` +
          `${c ? `<small>${esc(bestStats(c).map((st) => `${st.label} ${c.stats[st.id]}`).join(' & '))}${injured(c) ? ` · <b class="ng-hurt">Hurt: ${esc(injuryText(c))} (no healing while seated)</b>` : ''}</small>` : ''}</label>`;
      }).join('');
      const members = tocIds.filter(Boolean).map((id) => CHARACTER_BY_ID[id]).filter(Boolean);
      const grades = tocGradesOf(members);
      const gives = STATS.filter((st) => grades[st.id]).map((st) => `${st.icon} ${st.label} ${grades[st.id]}`);
      el.querySelector('#ngTocNote').textContent = !seats
        ? 'No TOC yet: fit seats in the van at Home Base\'s Mechanic Shop.'
        : `They sit in the van all night and help the hunters with their best stats (B and up count). ${gives.length ? `Now: ${gives.join(', ')}.` : 'No stat at B or better yet.'}`;
      host.querySelectorAll('select').forEach((sel) => sel.addEventListener('change', () => {
        const k = Number(sel.dataset.toc), other = tocIds.indexOf(sel.value);
        if (other >= 0 && other !== k) tocIds[other] = null;
        tocIds[k] = sel.value || null;
        drawToc();
      }));
    };
    let chosen = null;
    let startMode = 'standard';
    let movement = gameConfig.movement in MOVE_LABELS ? gameConfig.movement : 'tap';
    const moveNote = () => { el.querySelector('#ngMoveNote').textContent = movement === 'tap' ? 'The dice roll and slot themselves. Tap any lit space to walk there.' : movement === 'tactical' ? 'Choose a direction at every step.' : 'Run on by yourself to the next fork or marker.'; };
    moveNote();
    el.querySelectorAll('#ngMove button').forEach((b) => b.addEventListener('click', () => {
      movement = b.dataset.move;
      el.querySelectorAll('#ngMove button').forEach((x) => x.classList.toggle('on', x === b));
      moveNote();
    }));
    // The player edition's missions always deal the markers at random; the map's own (hand-placed) layout is kept
    // in the map file for the story mode to come (docs/CAMPAIGN.md).
    let layout = PLAYER || gameConfig.markerLayout === 'random' ? 'random' : 'default';
    const drawLayout = () => {
      el.querySelectorAll('#ngMarkers button').forEach((x) => x.classList.toggle('on', x.dataset.layout === layout));
      el.querySelector('#ngMarkersNote').textContent = layout === 'random'
        ? 'Every marker dealt somewhere new (objectives and keys stay in their building).'
        : 'The markers where the map puts them.';
    };
    el.querySelectorAll('#ngMarkers button').forEach((b) => b.addEventListener('click', () => { layout = b.dataset.layout; drawLayout(); }));
    drawLayout();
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
        el.querySelector('#ngMarkersBox').hidden = PLAYER || !pick.layouts?.length;
        // Monsters this map can't host (their objectives need sites it lacks): greyed out.
        const { disabled } = monsterAvailability(probe);
        const off = new Set(disabled.map((d) => d.id));
        el.querySelectorAll('#ngMonster option[value^="pick:"]').forEach((o) => {
          const id = o.value.slice(5);
          o.disabled = off.has(id);
          o.textContent = `${MONSTER_CARDS.find((c) => c.id === id)?.name ?? id}${off.has(id) ? ' (not on this map)' : ''}`;
        });
        if (el.querySelector('#ngMonster')?.selectedOptions[0]?.disabled) el.querySelector('#ngMonster').value = 'pool:all';
        html = !problems.length ? '<p class="ok">✓ Ready to play.</p>'
          : `<p class="${ok ? 'warn' : 'bad'}">${ok ? '✓ Playable, but:' : '✕ Not playable yet:'}</p><ul>${problems.map((p) => `<li class="${p.level}">${esc(p.text)}</li>`).join('')}</ul>`
            + (ok ? '' : '<p class="hint">Fix it in the Map editor (its "Ready to play?" button lists the same things).</p>');
      } catch (err) {
        html = `<p class="bad">✕ ${esc(err.message)}</p>`;
      }
      el.querySelector('#ngCheck').innerHTML = html;
      el.querySelector('#ngGo').disabled = !chosen || seatIds.slice(0, players).some((id) => !id);
    };
    el.querySelectorAll('input[name="map"]').forEach((r) => r.addEventListener('change', recheck));
    el.querySelectorAll('#ngPlayers button').forEach((b) => b.addEventListener('click', () => {
      players = Number(b.dataset.n);
      el.querySelectorAll('#ngPlayers button').forEach((x) => x.classList.toggle('on', x === b));
      drawChars();
    }));
    el.querySelectorAll('#ngStart button').forEach((b) => b.addEventListener('click', () => {
      startMode = b.dataset.start;
      el.querySelectorAll('#ngStart button').forEach((x) => x.classList.toggle('on', x === b));
    }));
    el.querySelector('#ngGo').addEventListener('click', () => {
      if (!chosen || seatIds.slice(0, players).some((id) => !id)) return;
      const [kind, id] = PLAYER ? ['pool', 'all'] : el.querySelector('#ngMonster').value.split(':');
      const layouts = chosen.layouts?.length ? chosen.layouts : null;
      gameConfig.seatCharacters = seatIds.slice(0, 4);
      gameConfig.tocCharacters = tocIds.filter((id) => id && !seatIds.slice(0, players).includes(id));
      gameConfig.monsterStars = stars;
      // "Any": one of the opened stars (a ☠ only when chosen, as before).
      if (!stars) gameConfig.monsterStars = 1 + Math.floor(Math.random() * Math.min(solo, 5));
      startGame({ map: chosen.file, name: chosen.name, layouts, markerLayout: layouts ? layout : null, players, bots: players - 1, startMode, movement, monster: { kind, id } });
      if (!stars) { gameConfig.monsterStars = 0; saveConfig(); }   // (the game has its stars; "Any" stays the choice)
    });
    drawChars();
    recheck();
  });
}

function startGame({ map, name, layouts = null, markerLayout = null, players, bots = 0, startMode, movement = 'tap', monster }) {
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
  play.setStartMode(PLAYER ? 'standard' : startMode, beginCampaignGame()); // a fresh game on this map with these settings
  setTool('play');
  renderPlay();
  playIntro();   // down from the moon to the town, then to the player (intro.js)
  autosaveNow();
  // No pop-up: the board, the clock and the play bar say a game has begun.
}
// --- the van: missions leave from Home Base (designer, 2026-12-20) ------------------------------------------------
// An Investigation (one night: the New game screen) or an Operation (game/operation.js; docs/OPERATIONS.md). While an
// Operation is under way the van is out with its squad: the van opens its briefing.
function showMissions() {
  const prof = currentProfile();
  if (prof.home.raid) { toast('Raiders are at the gates: defend the base first.'); return; }
  if (prof.operation) { showBriefing(); return; }
  const solo = soloStarsUnlocked(prof);
  openScreen(`
    ${back()}
    <h2 class="screen-title">The van</h2>
    <p class="screen-note">Where to tonight?</p>
    ${prof.active ? `<p class="screen-note warn">A hunt is under way (${esc(nameList(prof.active.characters))}). Starting another abandons it.</p>` : ''}
    <div class="screen-menu">
      ${prof.active && storage.saves.list().some((x) => x.id === autoId()) ? '<button class="primary" data-act="resume" data-focus>Carry on the hunt under way</button>' : ''}
      <button ${prof.active || !solo ? '' : 'class="primary" data-focus'} data-act="single" ${solo ? '' : 'disabled'}>Investigation<small>${solo ? `One night: find out what the monster is, then survive it or put it down. Open so far: up to ${esc(starLabel(solo))}.` : 'Opens when First Shift, the first Operation, is done.'}</small></button>
      <button ${prof.active || solo ? '' : 'class="primary" data-focus'} data-act="operation">Operations<small>Designed runs of nights back to back: Investigations, and Cleanups against a monster already known, from midnight. No Home Base in between: items and injuries carry on. Each one done opens the next.</small></button>
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', () => (ui.mode === 'home' ? closeScreen() : showHomeBase()));
    el.querySelector('[data-act="resume"]')?.addEventListener('click', () => loadSlot(autoId()));
    el.querySelector('[data-act="single"]').addEventListener('click', showNewGame);
    el.querySelector('[data-act="operation"]').addEventListener('click', showOperations);
  });
}

const monsterName = (id) => MONSTER_CARDS.find((c) => c.id === id)?.name ?? id;
const nightTitle = (m) => {
  const stars = m.stars || (m.monster ? MONSTER_CARDS.find((c) => c.id === m.monster)?.stars : 0);
  return `${missionName(m)}${m.monster ? `: the ${monsterName(m.monster)}` : ''}${stars ? ` ${starLabel(stars)}` : ''}`;
};
const mapName = (key) => BUILTIN_MAPS.find((m) => m.meta.id === key)?.meta.name ?? key;
function nightsHTML(missions, at = -1) {
  return `<ol class="op-nights">${missions.map((m, k) => {
    const mark = m.outcome === 'won' ? '✓' : m.outcome === 'lost' ? '✕' : k === at ? '▸' : '';
    return `<li class="${m.outcome ?? ''}${k === at ? ' now' : ''}"><b>${mark}</b> ${esc(nightTitle(m))}<small>${m.kind === 'cleanup' ? 'From midnight, the monster known' : 'Find it out first'}${m.map ? ` · ${esc(mapName(m.map))}` : ''}${m.fought && m.kind !== 'cleanup' ? ` · it was the ${esc(m.fought)}` : ''}</small></li>`;
  }).join('')}</ol>`;
}

// The Operations ladder (cards/operations.js; designer, 2026-12-20): every Operation of every series, its nights shown
// in full, what its first completion saves, and what is still locked.
const nightLine = (n) => `${n.kind === 'cleanup' ? `Cleanup: the ${esc(monsterName(n.monster))}` : 'Investigation'} <span class="op-stars">${esc(starLabel(nightStars(n)))}</span><small>${n.kind === 'cleanup' ? 'From midnight, the monster known' : 'Find it out first'} · ${esc(mapName(n.map))}</small>`;
// The gear a finished Operation brings home (costs.js; designer, 2026-12-28: more the longer it is).
const gearLine = (o) => { const t = operationPicks(o.nights.length, true); return ` · keep ${t.picks} of the cards you find, ${t.open} of them your choice of what you still carry`; };
function rewardLine(def) {
  const w = rewardFor(def);
  return w.higher ? `First completion: a survivor a grade up, <b>${w.rating}</b> (Power ${w.power[0]}-${w.power[1]})`
    : `First completion: a <b>${w.rating}</b> survivor a little above the mark (Power ${w.power[0]}-${w.power[1]})`;
}
function showOperations() {
  const prof = currentProfile();
  const open = new Set(unlockedOps(prof));
  const solo = soloStarsUnlocked(prof);
  openScreen(`
    ${back()}
    <h2 class="screen-title">Operations</h2>
    <p class="screen-note">Several nights back to back with one squad. They keep what they hold from night to night, and their
    wounds: no one heals until they're home. Lose a night and the Operation fails. Finishing an Operation opens the next;
    finishing a series opens the next series and harder Investigations.</p>
    <p class="screen-note">Investigations open so far: ${solo ? esc(Array.from({ length: Math.min(solo, 6) }, (_, k) => starLabel(k + 1)).join(' · ')) : '<b>none yet</b> (finish First Shift)'}.</p>
    ${DEV && !prof.ops?.all ? '<button class="ghost" id="opAll">Dev: unlock every Operation and star</button>' : ''}
    ${SERIES.map((se) => {
      const ops = seriesOps(se.id);
      const any = ops.some((o) => open.has(o.id));
      return `<section class="op-series${any ? '' : ' locked'}"><h3 class="screen-sub">${esc(se.name)} <small>tuned for ${se.id === 'starter' ? 'the four starters' : `${se.rank} teams`} · finishing it opens ${esc(starLabel(se.unlocksStars))} Investigations</small></h3>
        ${any ? ops.map((o) => {
          const n = completions(prof, o.id), ok = open.has(o.id);
          return `<button class="op-card${ok ? '' : ' locked'}${n ? ' done' : ''}" data-op="${o.id}" ${ok ? '' : 'disabled'}>
            <span class="op-head"><b>${esc(o.name)}</b><span>${o.nights.length} nights${n ? ` · ✓ done${n > 1 ? ` ×${n}` : ''}` : ok ? '' : ' · 🔒 finish the one before'}</span></span>
            ${ok ? `${o.blurb ? `<small class="op-blurb">${esc(o.blurb)}</small>` : ''}<ol class="op-nights">${o.nights.map((x) => `<li>${nightLine(x)}</li>`).join('')}</ol>
            <small class="op-reward">${n ? 'Its survivor has been saved.' : rewardLine(o)}${gearLine(o)}</small>` : ''}</button>`;
        }).join('') : '<p class="screen-note">🔒 Finish the series before to open it.</p>'}</section>`;
    }).join('')}`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showMissions);
    el.querySelector('#opAll')?.addEventListener('click', () => { const p = currentProfile(); p.ops = { ...(p.ops ?? {}), all: true }; saveProfile(); showOperations(); });
    el.querySelectorAll('[data-op]').forEach((b) => b.addEventListener('click', () => showOperationSetup(b.dataset.op)));
  });
}

// You play one investigator and direct the others (designer, 2026-12-23): always the first of those who go. The rest are
// bots under your orders (play/orders.js), and any of them can be taken over during the night.
const leadNote = (ids) => {
  const n = ids.map((id) => CHARACTER_BY_ID[id]?.short ?? CHARACTER_BY_ID[id]?.name ?? id);
  if (!n.length) return '';
  return n.length === 1 ? `You play ${n[0]}, alone.` : `You play ${n[0]} and direct ${n.slice(1).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Give them orders, or play one of them yourself, with 📣 Orders during the night.`;
};
const leadTag = (mine, id) => (mine ? '<span class="op-lead">You</span>' : `<button type="button" class="op-lead-btn" data-lead="${id}">Play as</button>`);

// An Operation picked: who goes (up to 4 + the TOC's seats), the first of them yours.
function showOperationSetup(opId) {
  const prof = currentProfile();
  const def = OPERATION_BY_ID[opId];
  const ROSTER = getRoster().characters;
  const why = (c) => unavailableWhy(c) ?? homeBusyWhy(prof, c.id) ?? (prof.active?.characters?.includes(c.id) ? 'in the game under way' : null);
  const seats = refreshSeats(prof);
  const cap = MAX_HUNTERS + seats;
  const picked = new Set([...(gameConfig.seatCharacters ?? []).slice(0, gameConfig.players ?? 4), ...(gameConfig.tocCharacters ?? [])]
    .filter((id) => { const c = ROSTER.find((x) => x.id === id); return c && !why(c); }).slice(0, cap));
  if (!picked.size) for (const c of ROSTER) if (!why(c) && picked.size < Math.min(4, cap)) picked.add(c.id);
  const gear = (id) => { const g = prof.home.equipped?.[id]; return g ? cardName(g) : null; };
  openScreen(`
    ${back()}
    <h2 class="screen-title">${esc(def.name)}</h2>
    ${def.blurb ? `<p class="screen-note">${esc(def.blurb)}</p>` : ''}
    <ol class="op-nights">${def.nights.map((x) => `<li>${nightLine(x)}</li>`).join('')}</ol>
    <p class="screen-note op-reward">${completions(prof, def.id) ? 'Done before: no survivor this time, the Obols and the pile as ever' : rewardLine(def)}${gearLine(def)}.</p>
    <h3 class="screen-sub">The squad <small id="opCount"></small></h3>
    <p class="screen-note">${seats ? `Up to ${MAX_HUNTERS} go out each night and ${seats} sit in the van's TOC: you pick who does which before every night.` : `Up to ${MAX_HUNTERS}, every night. (Fit TOC seats at the Mechanic Shop and you can bring more, and pick who goes out each night.)`}
      Each takes their Armory piece for the whole Operation.</p>
    <div class="op-squad" id="opSquad"></div>
    <p class="screen-note" id="opLead"></p>
    ${prof.active ? `<p class="screen-note warn">A hunt is under way. Rolling out abandons it: ${esc(nameList(prof.active.characters))} ${prof.active.characters.length === 1 ? 'is' : 'are'} Demoralized for ${DEMORALIZED_GAMES} games.</p>` : ''}
    <button class="primary screen-go" id="opGo">Roll out</button>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showOperations);
    const draw = () => {
      const lead = [...picked][0];   // (in the order picked: the first is yours)
      el.querySelector('#opLead').textContent = leadNote([...picked].slice(0, MAX_HUNTERS));
      el.querySelector('#opSquad').innerHTML = ROSTER.map((c) => {
        const w = why(c), on = picked.has(c.id);
        return `<label class="op-pick${w ? ' off' : ''}"><input type="checkbox" data-pick="${c.id}" ${on ? 'checked' : ''} ${w || (!on && picked.size >= cap) ? 'disabled' : ''} />
          <span><b>${esc(c.name)}</b> · ${powerLevel(c).rating}<small>${w ? esc(w) : `${esc(bestStats(c).map((st) => st.label).join(' & '))}${gear(c.id) ? ` · ${esc(gear(c.id))}` : ''}${injured(c) ? ` · <b class="ng-hurt">Hurt: ${esc(injuryText(c))}</b>` : ''}`}</small></span>${on ? leadTag(c.id === lead, c.id) : ''}</label>`;
      }).join('');
      el.querySelector('#opCount').textContent = `${picked.size} of ${cap}`;
      el.querySelector('#opGo').disabled = !picked.size || overCapacity(prof.home) > 0;
      el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('change', () => { if (b.checked) picked.add(b.dataset.pick); else picked.delete(b.dataset.pick); draw(); }));
      el.querySelectorAll('[data-lead]').forEach((b) => b.addEventListener('click', () => { const rest = [...picked].filter((id) => id !== b.dataset.lead); picked.clear(); for (const id of [b.dataset.lead, ...rest]) picked.add(id); draw(); }));
    };
    el.querySelector('#opGo').addEventListener('click', () => {
      if (!picked.size) return;
      if (currentProfile().active) abandonActive();
      const squad = [...picked];
      const op = startOperation(currentProfile(), { opId, squad });
      if (op.error) { toast(op.error); return; }
      saveProfile();
      showBriefing();
    });
    draw();
  });
}

// Before every night of an Operation: the nights so far, the squad as it stands (wounds, what they hold), and, with
// TOC seats, who goes out and who sits in the van tonight (designer, 2026-12-20).
let briefing = null;   // { op, at, jobs: { id: 'hunt' | 'toc' | 'bench' } }: tonight's split while it's being picked
function showBriefing() {
  const prof = currentProfile();
  const op = prof.operation;
  if (!op) { showHomeBase(); return; }
  if (op.night) {   // a night under way: carry on with it
    if (storage.saves.list().some((x) => x.id === autoId())) { loadSlot(autoId()); return; }
  }
  const m = op.missions[op.at];
  if (briefing?.op !== op.id || briefing.at !== op.at) {
    const d = defaultLineup(op);
    briefing = { op: op.id, at: op.at, jobs: Object.fromEntries(standing(op).map((id) => [id, d.hunters.includes(id) ? 'hunt' : d.toc.includes(id) ? 'toc' : 'bench'])) };
  }
  const jobs = briefing.jobs;
  const lineup = () => ({ hunters: op.squad.filter((id) => jobs[id] === 'hunt'), toc: op.squad.filter((id) => jobs[id] === 'toc') });
  const choose = op.seats > 0;
  const who = (id) => findInRoster(prof.roster, id);
  const held = (id) => {
    const c = op.carry[id] ?? {};
    const items = (c.equipment ?? []).map((it) => esc(it.label ?? cardName({ cardId: it.id, quality: it.quality })));
    const ob = c.obolcraft?.length ?? 0;
    return [...items, ...(ob ? [`${ob} Obol${ob === 1 ? '' : 's'}`] : [])].join(', ') || 'empty-handed';
  };
  const hurt = (id) => { const t = injuryText({ injuries: op.carry[id]?.injuries }); return t ? ` · <b class="ng-hurt">Hurt: ${esc(t)}</b>` : ''; };
  openScreen(`
    ${back()}
    <h2 class="screen-title">${esc(OPERATION_BY_ID[op.opId]?.name ?? 'Operation')} · Night ${op.at + 1} of ${op.missions.length}</h2>
    <p class="screen-note">Tonight: <b>${esc(nightTitle(m))}</b>${m.kind === 'cleanup' ? '. It\'s already midnight when they arrive, and the monster is out.' : '. Gather the evidence, then face it.'} ${esc(mapName(m.map))}.</p>
    ${nightsHTML(op.missions, op.at)}
    <h3 class="screen-sub">The squad</h3>
    <p class="screen-note">${leadNote(lineup().hunters)}</p>
    ${choose ? `<p class="screen-note">Who goes out tonight (1 to ${MAX_HUNTERS}), who sits in the TOC (${op.seats} seat${op.seats === 1 ? '' : 's'}), and who stays in the back of the van.</p>` : ''}
    <div class="slot-list op-brief">${op.squad.map((id) => {
      const c = who(id);
      const dead = op.dead.includes(id);
      return `<div class="slot${dead ? ' op-dead' : ''}"><div class="slot-info"><b>${esc(c?.name ?? id)}</b>
        <small>${dead ? 'Fallen: they come home at the end of the Operation' : `${c ? powerLevel(c).rating : ''}${hurt(id)}`}</small>
        ${dead ? '' : `<small>Holding: ${held(id)}</small>`}</div>
        ${!dead && jobs[id] === 'hunt' ? leadTag(id === lineup().hunters[0], id) : ''}
        ${dead ? '' : choose ? `<div class="seg op-job">${[['hunt', 'Out'], ['toc', 'TOC'], ['bench', 'Van']].map(([k, l]) => `<button data-job="${k}" data-id="${id}" class="${jobs[id] === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : '<span class="op-out">Out tonight</span>'}</div>`;
    }).join('')}</div>
    <p class="screen-note warn" id="opProblem"></p>
    <div class="screen-menu end-menu">
      <button class="primary" id="opNight" data-focus>Roll out ›</button>
      <button data-act="calloff">Call it off<small>Everyone home to the base, with what they hold${op.at ? ' and what the nights won' : ''}</small></button>
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', () => (ui.mode === 'home' ? closeScreen() : showTitle()));
    const check = () => {
      const why = lineupProblem(op, lineup());
      el.querySelector('#opProblem').textContent = why ? `${why[0].toUpperCase()}${why.slice(1)}.` : '';
      el.querySelector('#opNight').disabled = !!why;
    };
    el.querySelectorAll('[data-job]').forEach((b) => b.addEventListener('click', () => { jobs[b.dataset.id] = b.dataset.job; showBriefing(); }));
    el.querySelectorAll('[data-lead]').forEach((b) => b.addEventListener('click', () => { op.squad = [b.dataset.lead, ...op.squad.filter((id) => id !== b.dataset.lead)]; saveProfile(); showBriefing(); }));
    el.querySelector('#opNight').addEventListener('click', () => startNight(lineup()));
    el.querySelector('[data-act="calloff"]').addEventListener('click', (ev) => {
      const b = ev.currentTarget;
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.innerHTML = 'Call it off? Tap again'; b.classList.add('danger'); return; }
      const rec = callOffOperation(currentProfile());
      saveProfile();
      briefing = null;
      if (!rec) return;
      if (currentProfile().pending) showAftermath();
      else showHomeBase({ report: { lines: rec.home?.lines ?? [] } });
    });
    check();
  });
}

// Tonight's game (game/operation.js beginNight): the night's map with a random marker layout, the squad's hunters in
// the seats, the TOC, what they carry, and a Cleanup's monster at midnight.
function startNight(lineup) {
  const prof = currentProfile();
  const op = prof.operation;
  if (!op) return;
  const m = op.missions[op.at];
  const base = BUILTIN_MAPS.find((x) => x.meta.id === m.map && builtinPlayable(x)) ?? BUILTIN_MAPS.find(builtinPlayable);
  const gameId = newGameId();
  const n = beginNight(prof, lineup, { gameId });
  if (n.error) { toast(n.error); return; }
  saveProfile();
  briefing = null;
  const players = n.characters.length;
  gameConfig.players = players;
  gameConfig.bots = players - 1;
  gameConfig.seatCharacters = [...n.characters];
  gameConfig.tocCharacters = n.toc.map((t) => t.character);
  saveConfig();
  // A random marker layout; a Cleanup's has to have its monster's sites (a layout moves them: about a third of Hawthorn
  // Bend's lack the Jiangshi's), else the map's own layout.
  let map = base;
  const seeds = [...(LAYOUTS[base.meta.id] ?? [])];
  for (let k = 0; k < 40 && seeds.length; k++) {
    const dealt = mapWithLayout(readMapFile(base), seeds.splice(Math.floor(Math.random() * seeds.length), 1)[0]);
    if (dealt && (!m.monster || monsterAvailability(gridFromMap(dealt).grid).available.includes(m.monster))) { map = dealt; break; }
  }
  loadGameBoard(map);
  game = { map: readMapFile(map), name: `${OPERATION_BY_ID[op.opId]?.name ?? 'Operation'} · Night ${op.at + 1} of ${op.missions.length} · ${nightTitle(m)}` };
  closeScreen();
  setMode('game');
  play.setStartMode(n.startMode, { gameId, injuries: n.injuries, toc: n.toc, carry: n.carry, config: n.config,
    home: { gear: [], synergies: huntSynergies(prof) }, recipes: unlockedRecipes(prof.home, prof.roster) });
  setTool('play');
  renderPlay();
  playIntro();
  autosaveNow();
}

// The Operation's end, at the top of its after-action.
const OP_OUTCOME = {
  complete: ['Operation complete', 'Every night won. The squad comes home with all they hold, and a bonus for seeing it through.'],
  'called-off': ['Operation called off', 'The squad comes home early, with what they hold and what the nights won.'],
  failed: ['Operation failed', 'A night was lost. What they held is lost; the nights won keep their Obols and survivors.'],
  abandoned: ['Operation abandoned', 'Given up in the middle of a night: those out are Demoralized, and what they held is lost.'],
};
function operationEndHTML(rec) {
  const o = rec?.operation;
  if (!o) return '';
  const [title, sub] = OP_OUTCOME[o.outcome] ?? OP_OUTCOME.failed;
  return `<section class="rw-block op-end"><h3 class="screen-sub">${esc(title)}</h3><p class="screen-note">${esc(sub)} ${o.won} of ${o.nights.length} night${o.nights.length === 1 ? '' : 's'} won.</p>
    ${nightsHTML(o.nights)}</section>`;
}

// --- the campaign (game/profile.js) -------------------------------------------------------------
// A new game for the profile: the game under way (if any) is abandoned first; the seats' injuries come with them.
// Returns the setup for play.reset: { gameId, injuries }.
function beginCampaignGame() {
  const prof = currentProfile();
  if (prof.active) abandonActive();
  const ids = (gameConfig.seatCharacters ?? []).slice(0, gameConfig.players);
  const gameId = newGameId();
  // The TOC (game/toc.js): roster characters who can play and aren't hunting, up to the profile's seats.
  const toc = (gameConfig.tocCharacters ?? []).filter((id) => !ids.includes(id) && available(findInRoster(prof.roster, id)))
    .slice(0, refreshSeats(prof));
  beginGame(prof, { id: gameId, characters: ids.filter((id) => findInRoster(prof.roster, id)), toc });
  saveProfile();
  // Home Base (docs/HOME_BASE_SPEC.md): the hunters' loadout, and the recipes the Apothecary has unlocked.
  return { gameId, injuries: ids.map((id) => findInRoster(prof.roster, id)?.injuries ?? null),
    toc: toc.map((id) => ({ character: id, injuries: findInRoster(prof.roster, id)?.injuries ?? null })),
    home: { gear: loadoutFor(prof, ids.filter((id) => findInRoster(prof.roster, id))), synergies: huntSynergies(prof) }, recipes: unlockedRecipes(prof.home, prof.roster) };
}
// The same game again from the start (dev edition's Restart): the same game id, the injuries they came in with.
function restartCampaignGame() {
  const st = play.saveState();
  const ids = st?.players.map((p) => p.character) ?? [];
  return { gameId: st?.gameId ?? null, injuries: ids.map((id) => findInRoster(getRoster(), id)?.injuries ?? null),
    toc: (st?.toc?.members ?? []).map((id) => ({ character: id, injuries: st.toc.injuries?.[id] ?? null })),
    ...(st?.replay?.setup?.home ? { home: st.replay.setup.home } : {}),
    ...(st?.replay?.setup?.carry ? { carry: st.replay.setup.carry } : {}),   // an Operation's night: what they came in holding
    ...(isOperationGame(currentProfile(), st?.gameId) ? { config: { monsterPick: st.config.monsterPick, monsterPool: st.config.monsterPool, monsterStars: st.config.monsterStars } } : {}), ...(st?.config?.recipes ? { recipes: st.config.recipes } : {}) };
}
// Give up the game under way: everyone in it Demoralized (with the injuries they have in it now, where its
// autosave or the board says), its autosave gone. Returns the names, for a toast.
function abandonActive() {
  const prof = currentProfile();
  if (!prof.active) return [];
  let state = play.session.state?.gameId === prof.active.id ? play.saveState() : null;
  if (!state) { try { const raw = storage.saves.get(autoId()); state = raw ? readSave(raw, { rulesVersion: RULES_VERSION, migrate: migrateState }).state : null; } catch { state = null; } }
  const players = state?.gameId === prof.active.id ? state.players.map((p) => ({ character: p.character, injuries: p.injuries, dead: !!p.dead })) : null;
  if (prof.operation?.night === prof.active.id) {
    // A night of an Operation: the whole Operation is given up (game/operation.js abandonOperation).
    const hunters = [...(prof.operation.lineup?.hunters ?? [])];
    abandonOperation(prof, players);
    storage.saves.remove(autoId());
    saveProfile();
    return hunters;
  }
  const out = abandonGame(prof, players);
  storage.saves.remove(autoId());
  saveProfile();
  return out?.characters ?? [];
}
// The last Operation night settled (finishNight's result), for the end screen.
let lastNight = null;
// The game just ended (won or lost): settle it on the profile (game/profile.js finishGame), at once, so closing
// the app now changes nothing. The rewards and the fallen are then shown (showAftermath).
// The collection (game/collection.js): what this game has shown the team, into the profile's. Online and the tutorial
// count too (the tutorial's Malformed Werewolf is met there).
function observe() {
  if (!game || game.review) return;
  const st = play.saveState();
  if (st && observeGame(currentProfile(), st)) saveProfile();
}
function settleEnded() {
  observe();
  if (game?.online) return;   // an online game is settled from the server's results (app/online.js)
  const st = play.saveState();
  if (!st?.gameId) return;
  const card = MONSTER_CARDS.find((c) => c.id === st.mystery?.monster);
  const prof = currentProfile();
  if (prof.operation?.night === st.gameId) {
    // A night of an Operation (game/operation.js): carried on to the next night, or the Operation's end.
    lastNight = finishNight(prof, st, { stars: card?.stars ?? 1, monster: card?.name ?? null });
    if (lastNight) { storage.saves.remove(autoId()); saveProfile(); }
    return;
  }
  lastNight = null;
  if (finishGame(prof, st, { stars: card?.stars ?? 1, monster: card?.name ?? null, fight: true })) {
    storage.saves.remove(autoId());
    saveProfile();
  }
}
// --- online games (app/online.js) -----------------------------------------------------------------
// The server started the game: its map (the built-in, with the marker layout the room dealt) on the board, and the
// play view drawing the server's game.
function enterOnlineGame(conn, room) {
  const map = room?.layout != null ? mapWithLayout(builtinHawthorn, room.layout) ?? builtinHawthorn : builtinHawthorn;
  loadGameBoard(map);
  game = { map: readMapFile(map), name: `Online · ${room?.code ?? ''}`, online: true };
  closeScreen();
  setMode('game');
  document.body.classList.add('online-game');
  play.goOnline(conn);
  setTool('play');
  renderPlay();
  playIntro();
}
// Leave it: the server's bots play our seats (its rules), and the board goes back to this device's own games.
function leaveOnlineGame() {
  leaveOnline();
  play.goOnline(null);
  document.body.classList.remove('online-game');
  if (game?.online) game = null;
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

// Called whenever the game updates: autosave at the start of each turn. At once, before the dice: in Tap to go they
// roll themselves 450 ms in (play/tapMove.js), and companions are as quick.
let savedTurn = '';
export function onGameUpdate() {
  if (ui.mode !== 'game') return;
  clearTimeout(autosaveTimer);
  const s = play.state, turn = `${s.gameId}:${s.turn}`;
  if (s.phase === 'idle' && turn !== savedTurn) { savedTurn = turn; autosaveNow(); return; }
  autosaveTimer = setTimeout(() => { if (play.state.phase === 'idle') autosaveNow(); }, 600);
}
// Leaving the page (closed, reloaded, a phone switching apps): the night is kept as it stands.
window.addEventListener('pagehide', () => autosaveNow());
document.addEventListener('visibilitychange', () => { if (document.hidden) autosaveNow(); });
function autosaveNow() {
  if (ui.mode !== 'game' || !game || game.online || game.tutorial || game.review || play.session.state?.phase === 'over') return;
  observe();
  const save = currentSave();
  if (save) storage.saves.put(save, autoId());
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
  // A saved game of this profile's that isn't settled becomes the game under way (dev edition: Load game).
  const prof = currentProfile();
  const gid = loaded.state.gameId;
  if (gid && !prof.settled.includes(gid) && prof.active?.id !== gid && loaded.state.phase !== 'over') {
    if (prof.active) abandonActive();
    beginGame(prof, { id: gid, characters: loaded.state.players.map((p) => p.character).filter((id) => findInRoster(prof.roster, id)) });
    saveProfile();
  }
  play.loadState(loaded.state);
  setTool('play');
  renderPlay();
  if (tapMode()) setTrayMin(true);   // (a night picked up mid-turn: the slim bar, as after a roll)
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
  const ids = [autoId(), ...SLOTS.map(saveId)];
  return ids.filter((id) => withEmpty || byId[id]).map((id) => ({
    id, label: id === autoId() ? 'Autosave' : `Slot ${id.slice(-1)}`, entry: byId[id] ?? null,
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
        ${r.id === autoId() ? '' : `<button class="ghost" data-del="${r.id}" aria-label="Delete ${esc(r.label)}">✕</button>`}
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
  const rows = slotRows(true).filter((r) => r.id !== autoId());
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
      if (storage.saves.put(save, b.dataset.save)) { toast(`Saved to slot ${b.dataset.save.slice(-1)}.`); closeScreen(); } else toast('Saving failed: storage is full or blocked here.');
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
    : st.allEnveloped
      ? { kind: 'The night wins', glyph: '◉', title: 'Swallowed whole', sub: 'Every investigator is inside the Shambler, and it drifts on into the dark.' }
      : st.lostInNight
      ? { kind: 'The night wins', glyph: '☾', title: 'Lost in the night', sub: '24 turns after midnight the monster still stands. Dawn never comes.' }
      : { kind: 'The night wins', glyph: '☠', title: 'Everyone is dead', sub: 'No one made it to morning.' };
  const dead = st.players.filter((p) => p.dead).length;
  const pending = currentProfile().pending;
  // A night of an Operation that goes on: on to the next night's briefing (no Home Base in between).
  const mine = !game?.online && lastNight?.night?.gameId === st.gameId;
  const opOn = !pending && mine && !lastNight.over ? currentProfile().operation : null;
  const opDone = mine && lastNight.over ? lastNight.record : null;   // the Operation ended with this night
  openScreen(`
    <div class="end-block ${st.won ? 'won' : 'lost'}">
      <div class="end-kind">${esc(outcome.kind)}</div>
      <div class="end-glyph">${outcome.glyph}</div>
      <h2 class="screen-title">${esc(outcome.title)}</h2>
      <p class="screen-note">${esc(outcome.sub)} ${st.round} rounds · ${dead ? `${dead} of ${st.players.length} fell` : 'everyone lived'}.</p>
      ${carriedNote(st)}
    </div>
    ${opDone ? operationEndHTML(opDone) : ''}
    ${pending ? aftermathHTML() : opOn ? `<p class="end-ask">Night ${opOn.at} of ${opOn.missions.length} done. Next: ${esc(nightTitle(opOn.missions[opOn.at]))}.</p>
    <p class="screen-note">No Home Base in between: they keep what they hold, and their wounds.</p>
    <div class="screen-menu end-menu">
      <button class="primary" data-act="next" data-focus>On to the next night ›</button>
      <button data-act="look">Look at the board</button>
      <button data-act="quit">Quit to title<small>The Operation waits</small></button>
    </div>` : `<p class="end-ask">${game?.online ? 'Another night online?' : 'Home in the morning.'}</p>
    <div class="screen-menu end-menu">
      ${game?.online ? '' : '<button class="primary" data-act="base" data-focus>Back to the base ›</button>'}
      ${game?.online ? '<button class="primary" data-focus data-act="again">Play online again</button>' : ''}
      <button data-act="look">Look at the board</button>
      <button data-act="quit">Quit to title</button>
    </div>`}`, (el) => {
    if (pending) { wireAftermath(el, showGameEnd); return; }
    el.querySelector('[data-act="next"]')?.addEventListener('click', () => { endReturn(false); showBriefing(); });
    el.querySelector('[data-act="again"]')?.addEventListener('click', () => { endReturn(false); leaveOnlineGame(); showOnline(); });
    el.querySelector('[data-act="base"]')?.addEventListener('click', () => showHomeBase({ fight: !!currentProfile().home?.raid }));
    el.querySelector('[data-act="look"]').addEventListener('click', () => { closeScreen(); endReturn(true); });
    el.querySelector('[data-act="quit"]').addEventListener('click', () => { endReturn(false); showTitle(); });
  });
  endReturn(false);
}
// Who leaves the night hurt (it stays with them: game/roster.js).
function carriedNote(st) {
  const hurt = st.players.filter((p) => !p.dead && Object.values(p.injuries ?? {}).some((v) => v > 0) && findInRoster(getRoster(), p.character));
  return hurt.length ? `<p class="screen-note end-hurt">Still hurt: ${hurt.map((p) => esc(p.name)).join(', ')}. Injuries stay until they heal: Resting at Home Base, they heal at the Dormitory's rate.</p>` : '';
}

// --- after a game: the survivor, then the fallen (game/profile.js pending) ---------------------------------------
const gradeTag = (g) => `<span class="chv-grade big" style="--g:${GRADE_COLOURS[g] ?? '#777'}">${esc(g)}</span>`;
// What came home to the purse (designer, 2026-12-02).
function purseHTML(prof) {
  const e = prof.pending?.earned;
  const got = e ? e.carried + e.bonus : 0;
  const op = prof.pending?.operation;
  const how = !e ? '' : op ? (got ? `${got} Obol${got === 1 ? '' : 's'} come home: ${e.carried} carried${e.bonus ? `, ${e.bonus} for the nights won${op.extra ? ` (${op.extra} of it for seeing the Operation through)` : ''}` : ''}.` : 'No Obols came home from the Operation.')
    : prof.pending.outcome !== 'won' ? 'A lost night: no Obols come home.'
    : got ? `${got} Obol${got === 1 ? '' : 's'} come home: ${e.carried} carried${e.bonus ? `, ${e.bonus} for a ${starLabel(prof.pending.stars)} hunt` : ''}.` : 'No Obols came home this time.';
  const stole = e?.stolen ? ` The Red Monarch's Goblins got away with ${e.stolen} Obols of the bonus.` : '';
  return `<p class="screen-note rw-purse">${esc(how + stole)} Purse: <b>${prof.obols}</b>.</p>`;
}
function aftermathHTML() {
  const prof = currentProfile();
  const p = prof.pending;
  const roster = prof.roster;
  // The fallen first: laid to rest, they leave a place for the survivor.
  if (p.survivor && !p.fallen.length) {
    const c = p.survivor;
    const full = rosterFull(roster);
    return `${purseHTML(prof)}<section class="rw-block"><h3 class="screen-sub">A survivor joins</h3>
      <p class="screen-note">${c.survivor?.operation ? `For finishing ${esc(OPERATION_BY_ID[c.survivor.operation]?.name ?? 'the Operation')} for the first time: ${esc(c.name)} has heard what you do, and wants in.` : `You saved ${esc(c.name)} from the ${esc(p.monster ?? 'monster')}. They want to fight back.`}</p>
      <div class="rw-surv"><div class="chv-stage rw-stage" id="rwStage"><span class="chv-stage-note" id="rwNote"></span></div>
        <div class="chv-info"><div class="chv-head"><b class="chv-name">${esc(c.name)}</b>${gradeTag(powerLevel(c).rating)}</div>
        <p class="chv-sub">${c.survivor?.operation ? `An Operation's reward · Power ${powerLevel(c).score}` : `${c.survivor?.rescued ? 'Brought to the van' : 'Saved'} from a ${starLabel(c.survivor?.stars || 1)} hunt`} · Best at ${bestStats(c).map((x) => esc(x.label)).join(' & ')}</p>${matHTML(c)}</div></div>
      ${full ? `<p class="screen-note warn">The roster is full (${rosterCap(roster)}: upgrade the Dormitory for more). Retire someone to make room, or let ${esc(c.short ?? c.name)} go.</p>
        <select id="rwRetire" class="screen-select"><option value="">Retire…</option>${roster.characters.filter((x) => !x.down).map((x) => `<option value="${x.id}">${esc(x.name)} · ${powerLevel(x).rating}</option>`).join('')}</select>` : ''}
      <div class="screen-menu end-menu"><button class="primary" data-rw="take" data-focus ${full ? 'disabled' : ''}>${full ? 'Retire them and welcome' : 'Welcome to the team'}</button>
        <button data-rw="decline">Let them go</button></div></section>`;
  }
  if (!p.fallen.length) {
    return `${p.pile && !p.pile.closed ? pileHTML(prof) : ''}${(!p.pile || p.pile.closed) ? `${reportHTML(p.home)}<div class="screen-menu end-menu"><button class="primary" data-rw="home-base" data-focus>${p.home?.raid ? 'Back to the base: defend it ›' : 'Back to the base ›'}</button>${p.online ? '<button data-rw="home-online">Play online again</button>' : ''}${ui.mode === 'game' ? '<button data-rw="home-look">Look at the board</button>' : ''}<button data-rw="home-done">Quit to title</button></div>` : ''}`;
  }
  return `${purseHTML(prof)}<section class="rw-block"><h3 class="screen-sub">The fallen</h3>
    <p class="screen-note">Revive them now from the purse, or they go to the Graveyard for good.</p>
    <div class="slot-list">${p.fallen.map((id) => {
      const c = findInRoster(roster, id);
      const cost = reviveTerms(prof, revivalCost(c)).cost;   // (Altar Keeper)
      return `<div class="slot"><div class="slot-info"><b>${esc(c?.name ?? id)}</b><small>Power ${powerLevel(c).rating}</small><small>Revive: ${cost ? `${cost} Obols` : 'free'}</small></div>
        <button class="primary" data-revive="${id}" ${cost > prof.obols ? 'disabled title="Not enough Obols"' : ''}>Revive</button>
        <button class="ghost" data-rest="${id}">Lay to rest</button></div>`;
    }).join('')}</div>
    <p class="screen-note">Revival costs by rating: D free · C 2 · B 4 · A 8 · S 16 · SS 32. The revived come back hurt (no worse than tier 2), and with a new quirk (3 at most).</p></section>`;
}
function wireAftermath(el, redraw) {
  const prof = currentProfile();
  const p = prof.pending;
  const after = () => { saveProfile(); redraw(); };
  if (p.survivor && !p.fallen.length) {
    const note = el.querySelector('#rwNote');
    showCharacter(el.querySelector('#rwStage'), p.survivor.model ?? null, (x) => { note.textContent = x === 'loading' ? 'Loading…' : x === 'none' ? 'No figure yet' : ''; });
    const sel = el.querySelector('#rwRetire');
    const take = el.querySelector('[data-rw="take"]');
    // (Retiring is for good: tap twice. Another choice asks afresh.)
    const takeText = take.textContent;
    sel?.addEventListener('change', () => { take.disabled = !sel.value; delete take.dataset.confirm; take.textContent = takeText; });
    take.addEventListener('click', () => {
      if (sel?.value && !take.dataset.confirm) {
        take.dataset.confirm = '1';
        const c = findInRoster(prof.roster, sel.value);
        take.textContent = `Retire ${c?.name ?? 'them'} for good? Tap again`;
        return;
      }
      const name = p.survivor.name;
      const r = takeSurvivor(prof, { retireId: sel?.value || null });
      if (!r.ok) { toast(r.error); return; }
      toast(`${name} joins the roster.`);
      after();
    });
    el.querySelector('[data-rw="decline"]').addEventListener('click', (ev) => {
      const b = ev.currentTarget;
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Let them go? Tap again'; return; }
      takeSurvivor(prof, { decline: true });
      after();
    });
    return;
  }
  if (!p.fallen.length) {
    wirePile(el, prof, { after, toast, close: () => { p.pile.closed = true; after(); } });
    el.querySelector('[data-rw="home-done"]')?.addEventListener('click', () => { closePile(prof); closeReport(prof); saveProfile(); endReturn(false); showTitle(); });
    el.querySelector('[data-rw="home-look"]')?.addEventListener('click', () => { closeScreen(); endReturn(true); });
    el.querySelector('[data-rw="home-online"]')?.addEventListener('click', () => {
      closePile(prof); closeReport(prof); saveProfile(); endReturn(false);
      if (game?.online) leaveOnlineGame();
      showOnline();
    });
    el.querySelector('[data-rw="home-base"]')?.addEventListener('click', () => {
      const fight = !!p.home?.raid && !!prof.home.raid;
      closePile(prof); closeReport(prof); saveProfile(); endReturn(false); showHomeBase({ fight });
    });
    return;
  }
  el.querySelectorAll('[data-revive]').forEach((b) => b.addEventListener('click', () => {
    const name = findInRoster(prof.roster, b.dataset.revive)?.name;
    const r = decideFallen(prof, b.dataset.revive, true);
    if (!r.ok) { toast(r.error); return; }
    toast(r.quirk ? `${name} is back on their feet, but not quite the same: ${r.quirk.name}.` : `${name} is back on their feet.`);
    after();
  }));
  el.querySelectorAll('[data-rest]').forEach((b) => b.addEventListener('click', () => {
    if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'To the Graveyard?'; b.classList.add('danger'); return; }
    decideFallen(prof, b.dataset.rest, false);
    after();
  }));
}
// The rewards and the fallen outside a game (the app closed before they were decided): before anything else.
function showAftermath() {
  if (!currentProfile().pending) { showTitle(); return; }
  const p = currentProfile().pending;
  openScreen(`<h2 class="screen-title">Before the next night</h2>${p.operation ? operationEndHTML(p) : ''}${aftermathHTML()}`, (el) => wireAftermath(el, showAftermath));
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
  if (game?.online) { showOnlinePause(); return; }
  openScreen(`
    <h2 class="screen-title">${esc(game?.name ?? 'Paused')}</h2>
    <p class="screen-note">${esc(menuNote())}</p>
    <div class="screen-menu">
      <button class="primary" data-act="resume" data-focus>Resume</button>
      ${PLAYER ? '' : `<button data-act="save">Save game</button>
      <button data-act="load">Load game</button>
      <button data-act="restart">Restart this map</button>`}
      ${currentProfile().active ? `<button data-act="abandon">${currentProfile().operation?.night ? 'Abandon the Operation' : 'Abandon game'}<small>Everyone out tonight Demoralized for ${DEMORALIZED_GAMES} games${currentProfile().operation?.night ? '; what they hold is lost' : ''}</small></button>` : ''}
      <button data-act="quit">Quit to title<small>The game waits: Continue</small></button>
    </div>`, (el) => {
    el.querySelector('[data-act="resume"]').addEventListener('click', closeScreen);
    el.querySelector('[data-act="save"]')?.addEventListener('click', () => showSave());
    el.querySelector('[data-act="load"]')?.addEventListener('click', () => showLoad(showPauseMenu));
    el.querySelector('[data-act="restart"]')?.addEventListener('click', (ev) => {
      if (!ev.currentTarget.dataset.confirm) { ev.currentTarget.dataset.confirm = '1'; ev.currentTarget.textContent = 'Restart? Tap again'; return; }
      closeScreen(); play.reset(restartCampaignGame()); renderPlay(); autosaveNow();
    });
    el.querySelector('[data-act="abandon"]')?.addEventListener('click', (ev) => {
      if (!ev.currentTarget.dataset.confirm) { ev.currentTarget.dataset.confirm = '1'; ev.currentTarget.innerHTML = 'Abandon? Tap again'; ev.currentTarget.classList.add('danger'); return; }
      abandonFromGame();
    });
    el.querySelector('[data-act="quit"]').addEventListener('click', showTitle);
  });
}

// An online game's menu: no saves or restarts (the server keeps the game); leaving hands your seats to a bot.
function showOnlinePause() {
  openScreen(`
    <h2 class="screen-title">${esc(game?.name ?? 'Online game')}</h2>
    <p class="screen-note">${esc(menuNote())}</p>
    <div class="screen-menu">
      <button class="primary" data-act="resume" data-focus>Resume</button>
      <button data-act="leave">Leave the game<small>A bot plays your investigators; they'll be Demoralized for ${DEMORALIZED_GAMES} games</small></button>
    </div>
    <p class="screen-note">Dropped by accident? Rejoin with the same code: your seat is kept for you.</p>`, (el) => {
    el.querySelector('[data-act="resume"]').addEventListener('click', closeScreen);
    el.querySelector('[data-act="leave"]').addEventListener('click', (ev) => {
      const b = ev.currentTarget;
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.innerHTML = 'Leave? Tap again'; b.classList.add('danger'); return; }
      leaveOnlineOnPurpose();
      showTitle();
    });
  });
}

// Abandon the game on the board, and back to the title.
function abandonFromGame() {
  const wasOp = !!currentProfile().operation?.night;
  const names = nameList(abandonActive());
  game = null;   // nothing to autosave
  showTitle();
  if (currentProfile().pending) showAftermath();   // an abandoned Operation: its after-action (survivors saved, the fallen)
  if (names) toast(`${wasOp ? 'Operation' : 'Game'} abandoned. ${names}: Demoralized for ${DEMORALIZED_GAMES} games.`);
}

// --- Profiles: one campaign each, on this device ------------------------------------------------------------
function showProfiles() {
  const cur = currentProfile();
  const list = listProfiles();
  openScreen(`
    ${back()}
    <h2 class="screen-title">Profiles</h2>
    <p class="screen-note">Each profile is its own campaign: its own roster (starting from the first four), Graveyard and saved game.</p>
    <div class="slot-list">${list.map((p) => `
      <div class="slot ${p.id === cur.id ? 'on' : ''}">
        <div class="slot-info"><b>${esc(p.name)}${p.id === cur.id ? ' · playing' : ''}</b><small>${p.roster} investigator${p.roster === 1 ? '' : 's'} · ${p.games} game${p.games === 1 ? '' : 's'} · ${p.wins} won</small><small>${esc(when(p.updated))}</small></div>
        ${p.id === cur.id ? '' : `<button class="primary" data-use="${p.id}">Play</button>`}
        <button class="ghost" data-ren="${p.id}">Rename</button>
        <button class="ghost" data-del="${p.id}" aria-label="Delete ${esc(p.name)}">✕</button>
      </div>`).join('')}</div>
    <h3 class="screen-sub">New profile</h3>
    <div class="save-map">
      <input type="text" id="pfName" class="screen-input" placeholder="Name" maxlength="40" />
      <button class="primary" id="pfNew">Create and play</button>
    </div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', showTitle);
    el.querySelectorAll('[data-use]').forEach((b) => b.addEventListener('click', () => { switchProfile(b.dataset.use); showTitle(); }));
    el.querySelectorAll('[data-ren]').forEach((b) => b.addEventListener('click', () => {
      const old = list.find((p) => p.id === b.dataset.ren)?.name ?? '';
      const name = window.prompt('Rename profile', old);
      if (name && name.trim()) { renameProfile(b.dataset.ren, name); showProfiles(); }
    }));
    el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Delete it all?'; b.classList.add('danger'); return; }
      deleteProfile(b.dataset.del);
      showProfiles();
    }));
    const make = () => {
      const name = el.querySelector('#pfName').value.trim();
      if (!name) { el.querySelector('#pfName').focus(); return; }
      createProfile(name);
      toast(`${name}: a new campaign, with the first four.`);
      showTitle();
    };
    el.querySelector('#pfNew').addEventListener('click', make);
    el.querySelector('#pfName').addEventListener('keydown', (e) => { if (e.key === 'Enter') make(); });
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
    <div class="slot-list">${EDITOR_MAPS.map((m) => `
      <div class="slot">
        <div class="slot-info"><b>${esc(m.meta.name)}</b><small>${m.cols}×${m.rows} · Built-in</small></div>
        <button data-builtin="${esc(m.meta.id)}">Open a copy</button>
      </div>`).join('')}</div>`, (el) => {
    el.querySelector('[data-back]').addEventListener('click', closeScreen);
    el.querySelectorAll('[data-builtin]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Replace board?'; return; }
      const m = EDITOR_MAPS.find((x) => x.meta.id === b.dataset.builtin);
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
  initOnline({ openScreen, closeScreen, showTitle, play, renderPlay, enterOnlineGame });
  // The play view says when a game ends (playView.js onGameOver): a moment to see the board, then the window.
  // (After the tutorial's ambush the rescue starts at once: the ambush plays in the cutscene itself.)
  window.addEventListener('game-end', () => { if (game?.review) return; if (game?.tutorial) { observe(); setTimeout(playRescue, play.session.state?.tutorial?.end?.reason === 'ambush' ? 300 : 2200); return; } settleEnded(); setTimeout(showGameEnd, 1400); });
  document.body.classList.add(`edition-${PLAYER ? 'player' : 'dev'}`);
  // The dock's More sheet: settings, and (in a game) save, load, restart, quit.
  $('#moreMenu').innerHTML = `<span class="vm-label">Game</span><div class="more-grid">
    <button type="button" data-more="settings">Game settings</button>
    ${PLAYER ? '' : `<button type="button" data-more="save" class="game-only offline-only">Save game</button>
    <button type="button" data-more="load" class="game-only offline-only">Load game</button>
    <button type="button" data-more="restart" class="game-only offline-only">Restart this map</button>`}
    <button type="button" data-more="abandon" class="game-only offline-only">Abandon game</button>
    <button type="button" data-more="quit" class="game-only">Quit to title</button></div>`;
  const more = (k, fn) => $(`[data-more="${k}"]`)?.addEventListener('click', fn);
  more('settings', () => { hideSheet('moreSheet'); openSettings(); });
  more('save', () => { hideSheet('moreSheet'); showSave(closeScreen); });
  more('load', () => { hideSheet('moreSheet'); showLoad(closeScreen); });
  more('restart', (ev) => {
    const b = ev.currentTarget;
    if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Restart? Tap again'; return; }
    delete b.dataset.confirm; b.textContent = 'Restart this map';
    hideSheet('moreSheet'); play.reset(restartCampaignGame()); renderPlay(); autosaveNow();
  });
  more('abandon', (ev) => {
    const b = ev.currentTarget;
    if (!currentProfile().active) { hideSheet('moreSheet'); toast('No campaign game under way.'); return; }
    if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = `Abandon? Demoralized ${DEMORALIZED_GAMES} games`; return; }
    delete b.dataset.confirm; b.textContent = 'Abandon game';
    hideSheet('moreSheet'); abandonFromGame();
  });
  more('quit', () => { hideSheet('moreSheet'); showTitle(); });
  $('#toTitle').addEventListener('click', showTitle);
  $('#myMaps').addEventListener('click', showMyMaps);
  window.addEventListener('keydown', (e) => {
    if (cutsceneRunning()) return;   // a cutscene takes its own keys (Esc skips it)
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
