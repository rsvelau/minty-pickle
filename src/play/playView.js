// The play demo on the board: HUD, dice tray, clock, direction choices,
// and the Investigate prompt.

import { callName } from './names.js';
import { ankouStatus } from '../game/ankou.js';
import { renderTocUi } from './tocPanel.js';
import { renderSynergyUi } from './synergyPanel.js';
import * as THREE from 'three';
import { PLAYER } from '../app/edition.js';
import { createPlay, obolCounts, OBOL_TYPES, OBOLS, monsterDef, defaultConfig, formatClock } from './play.js';
import { cellLevel, terrainify, terrainHeight } from '../render/terrain.js';
import { cellLabel } from '../core/state.js';
import { TIER_INFO } from '../game/attackTiers.js';
import { defenseCalc, defenseLeftCalc, fearOf } from '../game/combat.js';
import { litAt } from '../game/light.js';
import { playerHas } from '../game/cards/quirks.js';
import { holdNum, setHoldNum, initFormulaView } from './formula.js';
import { FLOOR_H, WALL_T, WATER_Y, grid, ui } from '../app/config.js';
import { toast } from '../app/files.js';
import { $ } from '../app/dom.js';
import { openCrate, renderCrate, craftUI, dmgIcon, hitText, injuryPips, obolHTML, renderAsk, renderSacrifice, renderIntent, renderInventory, renderTeam, renderSkillBadge, openStrike, renderScouting, renderRevealSheet, showCard, showObol, renderEventChoice, equipmentFound, evidenceFound, crafted, eventShown } from './panels.js';
import { markCaseNew, renderCasebook } from './casebook.js';
import { objectiveLive } from '../game/objectives/scripts.js';
import { memorialsLive, memorialCells } from '../game/objectives/verbs.js';
import { feedUpdate, feedReset } from './feed.js';
import { renderMonsterTracker } from './monsterTracker.js';
import { luckLeft } from '../game/stats.js';
import { initBots, botUpdate, botsReset, botActing, othersActing, onlineNote } from './bots.js';
import { initOrders } from './orders.js';
import { initBotWatch, watchUpdate, watchReset, nameChip } from './botWatch.js';
import { describeItem, itemIcon } from '../game/objectives/verbs.js';
import { sightOn, hidesUntilSeen } from '../game/sight.js';
import { RANGE, cellRange } from '../game/cards/injuries.js';
import { clearProps, __set_markerHidden, __set_markerExtras, __set_markerUsed, doorShown, markers, refreshMarkers, refreshPropsAndWalls, stepsFoot, stepsLift, visibleTop, wallLooks, wallShown } from '../render/board.js';
import { camera, cellToWorld, controls, scene, wake, buildingSeeds, buildingStyle, setShoulderLens, renderer, unitBoxGeo, wallMat } from '../render/scene.js';
import { createSceneShell } from '../render/sceneShell.js';
import { BUILDING_TYPES, typeAt } from '../core/buildings.js';
import { syncPonds } from '../game/pond.js';
import { crateAt, turnsLeftInNight } from '../game/carePackage.js';
import { sheetOpen } from './sheets.js';
import { lightLevels } from '../render/tileLook.js';
import { onGameUpdate } from '../app/gameShell.js';
import { EVENT_BY_ID } from '../game/cards/events.js';
import { setGoingOut, setLampsOut, setPowerOut } from '../render/tileLook.js';
import { initMap, syncMap } from './minimap.js';
import { kappaStatus } from '../game/kappa.js';
import { faces, facingSide, facingName } from '../game/facing.js';
import { breathes } from '../game/jiangshi.js';
import { renderTutorialCoach } from './tutorial.js';
import { ghulStatus } from '../game/ghul.js';
import { golemStatus } from '../game/golem.js';
import { kuchisakeStatus } from '../game/kuchisake.js';
import { lloronaStatus } from '../game/llorona.js';
import { gloamStatus } from '../game/gloam.js';
import { hidebehindStatus } from '../game/hidebehind.js';
import { twinStatus } from '../game/twinShades.js';
import { snufferStatus } from '../game/snuffer.js';
import { umbraStatus } from '../game/umbra.js';
import { kageStatus } from '../game/kage.js';
import { borrowedStatus } from '../game/borrowed.js';
import { longDarkStatus } from '../game/longDark.js';
import { gremlinStatus } from '../game/gremlin.js';
import { coachStatus } from '../game/deathCoach.js';
import { aswangStatus } from '../game/aswang.js';
import { pishtacoStatus } from '../game/pishtaco.js';
import { sluaghStatus } from '../game/sluagh.js';
import { yakshaStatus } from '../game/yaksha.js';
import { ahoolStatus } from '../game/ahool.js';
import { kelpieStatus } from '../game/kelpie.js';
import { erlkingStatus } from '../game/erlking.js';
import { nachStatus, isNach } from '../game/nachzehrer.js';
import { hagStatus } from '../game/hag.js';
import { legsStatus } from '../game/manananggal.js';
import { tapMode, tapUpdate, tapStatus, reserved } from './tapMove.js';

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
  // Taller walls and a ceiling, for as long as a scene is filmed (render/sceneShell.js).
  const raised = createSceneShell({ scene, wallMat, unitBox: unitBoxGeo, grid, toWorld: cellToWorld, cellLevel, floor: FLOOR_H, wallT: WALL_T, walls: () => wallLooks });
  const stand = (on) => { if (!!ui.filming !== on) { ui.filming = on; if (ui.lowWalls) refreshPropsAndWalls(); } };
  const shell = { ...raised, enter: (cell) => { stand(true); raised.enter(cell); }, leave: () => { raised.leave(); stand(false); } };
  play = createPlay({
    shell,
    config: gameConfig, renderer, 
    // A companion's turn, filmed (film.js): 'plan', wide; 'search', the close lens, no markers in the shot, the dark a
    // little less black; null: over.
    onGoingOut: setGoingOut,
    onFilm: (kind, shoulder, lit) => {
      const close = kind === 'search';
      setShoulderLens(close || (!kind && shoulder));
      ui.hideMarkers = close;
      markers.setVisible(ui.showMarkers && !close);
      renderer.toneMappingExposure = !kind ? 1 : !close ? 1.3 : typeof lit === 'number' ? lit : lit ? 1.15 : 2;
    },
    // Obols, Exhaust, crafting, victims: words and numbers on the board (combatFx.js), toasts for the rest.
    onObol: () => {},
    // A monster appears: say so (the camera goes to look at it).
    onMonster: ({ kind, cell, minion, raised, tier }) => {
      const { x, y } = grid.coords(cell);
      // One of the Long Dark's family (longDark.js).
      if (raised) { toast(`A ${monsterDef(kind)?.label ?? 'monster'} comes out of the dark at ${cellLabel(x, y)}.`); return; }
      // A summoned minion (a Savage or Devastating Attack: game/minions.js).
      if (minion) { toast(`${TIER_INFO[tier]?.label ?? 'An attack'}! A ${monsterDef(kind)?.label ?? 'monster'} rises at ${cellLabel(x, y)}. It must die before the night is won.`); return; }
      toast(`The ${monsterDef(kind)?.label ?? 'monster'} has appeared at ${cellLabel(x, y)}.`);
    },
    // Evidence flies into the Case button; the unseen attack is a blob on the pawn (and, the first time, its card flies to the Case).
    onEvidence: (e) => { evidenceFound(e); markCaseNew(); },
    onAttacked: (e) => { if (e.first) { evidenceFound({ ...e, kind: 'attack', code: e.attack }); markCaseNew(); } else if (e.newTier) markCaseNew(); },
    onNamed: (e) => showCard({ kind: 'named', monster: e.monster, correct: e.correct, identified: e.identified }),
    // Damage and skills show on the board (combatFx.js: blobs, lunges, tracers); the feed has the words.
    onDamage: () => {},
    // Into or out of the light: no banner (designer, 2026-12-11: the light badge bottom left is enough).
    onLight: () => {},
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
    // The Shoulder camera follows someone into a building: its name fades in and out (designer, 2026-12-13).
    onEnterBuilding: ({ cell }) => showPlaceTitle(buildingName(cell)),
    // Equipment found flies into the Skills button; an Event is a banner (or, with a choice, just its choice card).
    onCard: (e) => (e.deck === 'events' ? eventShown(e) : equipmentFound(e)),
    onEquip: () => {},
    onSceneSays: sceneSays,
    onSacrifice: (e) => showCard({ kind: 'sacrifice', e }),
    onEscaped: (e) => showCard({ kind: 'escaped', e }),
    onMonsterRevealed: (e) => showCard({ kind: 'monster', monster: e.monster, correct: e.correct, identified: e.identified }),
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
    grid, scene, camera, controls, cellToWorld, terrainify, cellLabel, doorShown, wallShown, clearProps,
    cellTop: (i) => Math.max(visibleTop(i), WATER_Y) + 0.01,
    stepsLift, stepsFoot,
    onChange: () => { wake(); renderPlay(); onGameUpdate(); syncPowerOut(); botUpdate(); tapUpdate(); watchUpdate(play.session?.state); },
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
  initOrders();
  initMap(play);
  initFormulaView(() => renderPlay());   // hold a number to see its formula (formula.js)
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
  if (play.board) syncPonds(play.board, play.session.state);   // (and its deep water: pond.js)
  play.board?.syncLamps(play.session.state);   // a night loaded, or online: the lamps the Snuffer has put out (snuffer.js)
  renderTutorialCoach();   // the tutorial's coach (tutorial.js): hidden in any other game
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
  const light = lightInfo(play.session?.state, cur);
  const chip = (cur ? `<span class="who-chip" style="background:${cur.colour}">${callName(s, cur)}${cur.bot ? ' 🤖' : ''}</span> ` : '') + (light?.badge ?? '');
  $('#playStatus').innerHTML = chip + ({
    nostart: 'No Start space yet. Paint one (Spaces → Outdoor → Start space).',
    idle: `On <b>${here}</b>. Roll to move.`,
    rolling: 'Rolling…',
    slotting: `Slot dice into up to <b>${s.maxSlots}</b> movement slots, then Move.`,
    asking: `${s.ask?.escape ? 'The way out is open. Escape now?' : s.ask?.relight ? 'A memorial. Relight your candle?' : s.ask?.ritual ? 'A ritual. Disrupt it?' : s.ask?.anchor ? 'An anchor. Destroy it?' : 'Investigation spot. Investigate?'} <b>${s.steps}</b> move${s.steps === 1 ? '' : 's'} left.`,
    revealing: 'Evidence! Choose a face-down card to turn over.',
    eventing: 'An event: make your choice.',
    over: play.session?.state?.won ? 'The investigators win: dawn, at last.' : play.session?.state?.lostInNight ? 'Lost in the night: dawn never came.' : 'Everyone is dead. The night wins.',
    moving: s.fast ? `Fast-forward ⏩ <b>${s.steps}</b> left` : `Running… <b>${s.steps}</b> left (hold ⏩ to fast-forward)`,
    choosing: `${s.stopReason ? `Stopped at <b>${s.stopReason}</b>. ` : ''}Choose a direction: <b>${s.steps}</b> move${s.steps === 1 ? '' : 's'} left (${s.options.map((o) => o.name).join(', ')}). You can also roll and slot dice, use equipment or Alchemy.`,
    done: `On <b>${here}</b>. Roll again.`,
  }[s.phase] ?? '') + (light?.line ?? '');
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
      `<span>${c ? cellLabel(c.x, c.y) : '–'}${!p.dead && p.pos >= 0 && play.board ? ` <span class="light-dot" title="${litAt(play.session.state, play.board, p.pos) ? 'In light' : 'In the dark'}">${litAt(play.session.state, play.board, p.pos) ? '☀' : '☾'}</span>` : ''}</span><span>White dice ${p.white}</span>` +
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
      `${!p.dead && p.darkHeld !== undefined ? ' <b style="color:#c0b0e0" title="No moving until they stand in light or a teammate is beside them.">Held in the dark</b>' : ''}${!p.dead && p.pinned ? ' <b style="color:#ff9a5a">Pinned</b>' : ''}</span>` +
      `<span class="obol-row">${OBOL_TYPES.map((t) => `<span class="obol-count${counts[t] ? '' : ' zero'}" title="${OBOLS[t].label} Obols">${obolHTML(t)}${counts[t]}</span>`).join('')}</span></div>`;
  }).join('');
  $('#playBoard').innerHTML += s.monsters.map((mo) => {
    const c = grid.coords(mo.pos);
    return `<div class="pl monster-row"><span class="chip" style="background:#6a0a12">!</span>` +
      `<span>${monsterDef(mo.kind)?.label ?? mo.kind}</span><span>${cellLabel(c.x, c.y)}</span>` +
      // Skinwalker: Curseblood Rituals so far (the 3rd sets off a Global Attack).
      `${mo.rituals ? `<span style="color:#c58aff">Ritual ${mo.rituals}/3</span>` : ''}` +
      // The Preta: its Hunger (added to every attack; an offering from beside it resets it).
      `${mo.hunger ? `<span style="color:#c8e8a0" title="Added to every attack it makes. Discard any Equipment from beside it to reset it.">Hunger ${mo.hunger}</span>` : ''}` +
      // The Kappa: the Dish to mirror with a bow, or spilled (kappa.js).
      `${faces(mo) ? `<span style="color:#e8d0a0" title="${facingSide(mo) === 'behind' ? 'She strikes only what is in front of her. The nail goes in from behind her (any of the three spaces at her back).' : 'It strikes only what is in front of it. The talisman goes on from the space directly in front of it.'}">Facing ${facingName(mo)}${breathes(mo) ? ' · finds only those who move' : ''}</span>` : ''}` +
      `${ghulStatus(s, mo) ? `<span style="color:#c8a0e8" title="Strike it only once: each round only the first blow that gets through wounds it.">${ghulStatus(s, mo)}</span>` : ''}` +
      `${golemStatus(s, mo) ? `<span style="color:#d0c0a0" title="Beside it, spend a free die of your Arcane need to rub out a letter on its brow: −2 toughness. The third drops it on you. It hunts whoever last struck at it.">${golemStatus(s, mo)}</span>` : ''}` +
      `${lloronaStatus(s, mo) ? `<span style="color:#a8d8f0" title="The Cry: at the end of her turn, whoever is farthest from her. Into the River: swept away, the ground behind Flooded Out.">${lloronaStatus(s, mo)}</span>` : ''}` +
      `${gloamStatus(s, mo) ? `<span style="color:#c0b0e0" title="Its reach: 1 longer each turn it finds no one to strike (up to 5), back to 2 when it strikes. No toughness in the light. Held: no moving until they stand in light or a teammate is beside them.">${gloamStatus(s, mo)}</span>` : ''}` +
      `${twinStatus(play.session.state, mo) ? `<span style="color:#c0b0e0" title="No toughness in the light. As the round ends, a hurt twin in the dark heals 3, unless both were lit this round. Destroy one, and the other brings it back at half health 2 rounds later, unless you destroy it first.">${twinStatus(play.session.state, mo)}</span>` : ''}` +
      `${snufferStatus(play.session.state, mo) ? `<span style="color:#d8c8a0" title="As its turn starts it puts out one light within 4 spaces: one in someone’s hand first, then one set down, then a street lamp, for the night. Never the Votive Candle. The Substation’s breaker brings the lamps back, once.">${snufferStatus(play.session.state, mo)}</span>` : ''}` +
      `${umbraStatus(play.session.state, mo) ? `<span style="color:#c0b0e0" title="Each kind of light works on it once a night, for one round: no toughness. After that, that light only takes away what the dark gives it (toughness 5, not 7). The town’s own lights count as one.">${umbraStatus(play.session.state, mo)}</span>` : ''}` +
      `${longDarkStatus(play.session.state, mo) ? `<span style="color:#c0b0e0" title="A quarter of town goes dark every round, and one of its family comes out of it (three at once at most). While any of them is left nothing can hurt it. Killed in the light, one is gone for good; in the dark, it re-forms, once. The Substation’s breaker brings back a dark quarter, by lot, once each.">${longDarkStatus(play.session.state, mo)}</span>` : ''}` +
      `${kageStatus(s, mo) ? `<span style="color:#e0d0c0" title="In the wall nothing can hurt her. One of your own lights on any space inside her building, or two of you inside as a round ends, forces her out beside it, toughness 1, until her next turn.">${kageStatus(s, mo)}</span>` : ''}` +
      `${borrowedStatus(s, mo) ? `<span style="color:#b8c0e8" title="Light does nothing for whoever lost their shadow, and it strikes their nearest teammate with their best attack that reaches (8 at most). Hurt it while it stands in the light to win the shadow back.">${borrowedStatus(s, mo)}</span>` : ''}` +
      `${hidebehindStatus(s, mo) ? `<span style="color:#d8b48a" title="It hunts only its mark, whoever is most alone. Hidden: toughness 6. In the open (a lit space, with investigators on two opposite sides of it, both within 2): toughness 1.">${hidebehindStatus(s, mo)}</span>` : ''}` +
      `${hagStatus(s) ? `<span style="color:#d8b8e8" title="The Weight: at the end of her turn she settles on someone on an unlit space (the most Weight first): −2 Movement and −1 Defense each, up to 3; at 3, Smothered (a Spiritual die each of her turns, Defense no help). Start a turn in the light to shake 1 off. The Hag Stone (Curio Shop), hung inside a building, keeps her out until she claws it to pieces (3 of her turns beside it).">${hagStatus(s)}</span>` : ''}` +
      `${erlkingStatus(s, mo) ? `<span style="color:#c8d8ff" title="The Child: carry them home to the Start (from 3 rounds after he rises). His Whisper through the carrier's Defense, a Daughter walked through with the Child, or the Child alone beside him: +1 Enchantment. At 3 the Child is Lured and walks to him; beside him, Taken. Calm (Skills): beside the Child, not carrying them, a free 4+: −1. A blow through his toughness: −1, once a round. Each Child taken: +1 toughness; the third ends the night.">${erlkingStatus(s, mo)}</span>` : ''}` +
      `${isNach(mo) && nachStatus(s) ? `<span style="color:#d8c8a0" title="Its Kin, drawn by lot. While it sees the Kin within 6 spaces (walls, doors and investigators block its gaze) its Chewing the Shroud roll is Shroud +1: +1 toughness each, and from 2 the Kin has −1 die until dawn. Stand in the line, or get the Kin out of sight. The Bell tolls over the row it swung over. The coin: beside it, an Obol and a free die of your Faith need (B 4+): Shroud to 0, no more chewing tonight.">${nachStatus(s)}</span>` : ''}` +
      `${kelpieStatus(s, mo) ? `<span style="color:#9fe8d0" title="Stuck Fast to its hide: it drags them up to 5 spaces a turn for the water, and under. Once under, the teammates have 2 turns between them to pull them free, then they drown. Any free die of 4+ pulls them loose: theirs, or a teammate's from beside them.">${kelpieStatus(s, mo)}</span>` : ''}` +
      `${ahoolStatus(s) ? `<span style="color:#e0b070" title="The Ahool circles, then dives. Aloft nothing reaches it. Its Quarry is whoever outdoors is farthest from a teammate; it cries at anyone beside them. After a dive it is Down beside the Quarry until its next turn: strike then. A teammate beside the Clutched investigator frees them with a blow through its toughness (or a fire or iron hit); not from range. Fire while it is Down grounds it. With everyone indoors it slams onto a roof: Long range only.">${ahoolStatus(s)}</span>` : ''}` +
      `${yakshaStatus(s) ? `<span style="color:#9aff6a" title="The grove (🌿): 2 movement a space; it spreads 2 a turn toward the nearest investigator (up to 20). Cut the roots (Skills: a die of your Fighting need; not the shrine, its Lair): grove cut off from the shrine withers, 1 damage to it a space, and never regrows. Fire blows at it burn the grove around it, salt withers it for good.">${yakshaStatus(s)}</span>` : ''}` +
      `${sluaghStatus(s) ? `<span style="color:#9fd8ff" title="The host: each blow that drops someone to Death's Door takes a soul (one more die a turn, up to 3); a holy or iron weakness hit frees one. Shut the west side of a building (Skills, any die): no soul can be taken there, Soul Pull and the Westward Sweep can't reach inside, and The Flock beats at the shutters until they give way (12).">${sluaghStatus(s)}</span>` : ''}` +
      `${pishtacoStatus(s) ? `<span style="color:#e8c890" title="Render: a blow through your Defense takes a black die and leaves a jar of tallow at its Lair. Each jar heals it until empty (then the die is gone). Burn them at its Lair (Skills): everyone gets their dice back.">${pishtacoStatus(s)}</span>` : ''}` +
      `${coachStatus(s) ? `<span style="color:#b8e0a0" title="The Death Coach: wear it to 0 (killing its Driver sends the Driver's health into it), then pull its linchpin from beside it (Skills, a die of your Fighting need).">${coachStatus(s)}</span>` : ''}` +
      `${gremlinStatus(s) ? `<span style="color:#c8d890" title="Sabotage: a jammed item can’t be used until fixed (a die of your Engineering need, Skills). A blow through its toughness makes it drop what it snatched.">${gremlinStatus(s)}</span>` : ''}` +
      `${kuchisakeStatus(s, mo) ? `<span style="color:#e8a0b0" title="Her Interest: she hunts them, each blow +1 harder than the last. Wrath: +1 on every blow. Choose your answer on your turn (Skills).">${kuchisakeStatus(s, mo)}</span>` : ''}` +
      `${legsStatus(mo) ? `<span style="color:#e8c080" title="Her legs stand at her Lair: strike them with salt or fire, 3 blows, and she can never rejoin them.">${legsStatus(mo)}</span>` : ''}` +
      `${kappaStatus(mo) ? `<span style="color:#8ad0e8" title="Beside it, spend free dice that mirror its Dish exactly to bow: it spills the water (no toughness, half damage) until it refills it.">${kappaStatus(mo)}</span>` : ''}` +
      // The Mare: who it rides.
      `${mo.riding !== undefined && mo.riding !== null && s.players[mo.riding] ? `<span style="color:#9ec3ff">Riding ${s.players[mo.riding].name}</span>` : ''}` +
      // The Ankou: who he has come for, the linchpins pulled, shying horses.
      `${ankouStatus(s, mo) ? `<span style="color:#e8dcb0" title="His cart comes for this investigator. Beside the cart, a 6 pulls a linchpin (one a round).">${ankouStatus(s, mo)}</span>` : ''}</div>`;
  }).join('');
  // The Aswang, hidden among the Strangers (aswang.js): who waits, who has been checked (✓), how many it has taken.
  if (aswangStatus(s)) $('#playBoard').innerHTML += `<div class="pl monster-row"><span class="chip" style="background:#6a0a12">?</span><span style="color:#d0a8a0" title="One of them is the Aswang. Beside one, look them in the eye (Skills, a die of your Sleuthing need). Each round it stays hidden it eats the Stranger nearest itself.">${aswangStatus(s)}</span></div>`;
  $('#playLog').innerHTML = s.log.map((l) => `<li>${l}</li>`).join('');
  renderTray();
  renderClock();
  renderMonsterTracker();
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
  if (!play.traveling()) feedUpdate(play.session.state);   // (a companion still on their way: told when they get there)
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
  const tap = tapStatus();   // Tap to go: End turn, not Move (tapMove.js)
  if (tap) [hud.dataset.act, hud.textContent] = tap.act;
  hud.disabled = hud.dataset.act === 'roll' && roll.disabled;
  const wasFf = hud.classList.contains('ff');
  hud.classList.remove('ff');
  hud.removeAttribute('aria-label');
  // The name in the dock, with its injuries and whether the monster is about to strike it (designer, 2026-12-23): whoever's
  // turn it is, but while a companion plays it stays yours.
  const dockChip = (k) => { const p = ss?.players?.[k]; return p ? `${nameChip(ss, p, k, p.bot ? ' 🤖' : '', 'who-chip')} ${lightInfo(ss, p)?.badge ?? ''}` : chip; };
  const mine = (ss?.players ?? []).flatMap((p, k) => (p.bot ? [] : [k]));
  // Someone is walking, or the companions are playing: hold it to hurry them (designer, 2026-12-26). It stays for all of the
  // companions' turns, walking or not, so it can be pressed at any moment and one press lasts the whole round.
  const ffNow = ui.tool === 'play' && s.phase !== 'over' && (play.walking() || botActing() || (ffHold.on && (othersActing() || s.phase === 'rolling')));
  const showFf = () => {
    if (!ffNow) { if (wasFf) ffHold.left = performance.now(); return; }
    hud.dataset.act = 'ff';
    hud.disabled = false;
    hud.classList.add('ff');
    hud.innerHTML = FF_ICON;
    hud.setAttribute('aria-label', 'Hold to fast-forward');
  };
  showFf();
  // A bot is playing (play/bots.js): say who, and the controls wait (body.bot-turn).
  // Online, the line names the player being waited for, a lost connection, and holds the vote to skip (app/online.js).
  const online = onlineNote();
  if (botActing() || othersActing() || (online && !online.mine)) {
    const who = ss?.players?.[ss.reactions?.[0]?.seat ?? ss.cur];
    $('#hudStatus').innerHTML = online && !online.mine ? `${dockChip(online.seat)}${online.html}` : botActing() ? `${dockChip(mine.length === 1 ? mine[0] : s.cur)}🤖 <b>${callName(ss, who) || 'A bot'}</b> is playing…` : `${dockChip(s.cur)}⏳ <b>${callName(ss, who) || 'Someone'}</b> is deciding…`;
    hud.textContent = 'Waiting…';   // (not the last player's Move or End turn)
    hud.disabled = true;
    showFf();
    renderChoices();
    renderCrateBtn();
    $('#stayBtn').hidden = true;
    return;
  }
  $('#hudStatus').innerHTML = dockChip(s.cur) + (online?.html ?? '') + (tap ? tap.text : {
    nostart: 'Paint a Start space first.',
    driving: `🛻 Driving the truck · <b>${ss?.drive?.steps ?? 0}</b> spaces of road left · tap an arrow, or Park`,
    idle: hidingNow ? `Hiding at <b>${here}</b>: out of reach. Roll to come out, or 🫥 Stay hidden.` : `On <b>${here}</b>${s.pos >= 0 ? ` · light ${Math.round(lightLevels[s.pos] * 100)}%` : ''}. Roll.` +
      (ffNow && play.anyRunning() ? (s.fast ? ' · ⏩' : ' · <span class="muted">hold ⏩ to fast-forward</span>') : ''),
    rolling: 'Rolling…',
    slotting: s.pool.some((d) => d.spent) ? 'Slot more, adjust defense, or end turn' : `Slot dice · move <b>${play.slotTotal()}</b>`,
    moving: s.fast ? `Fast-forward ⏩ <b>${s.steps}</b> left` : `Running… <b>${s.steps}</b> left · hold ⏩`,
    choosing: `${s.stopReason ? `<b>${s.stopReason}</b> · ` : ''}Tap an arrow · <b>${s.steps}</b> left${play.slotTotal() ? ` +${play.slotTotal()}` : ''}`,
    asking: s.ask?.escape ? 'The way out is open: escape now?' : `${s.ask?.relight ? 'Relight?' : s.ask?.ritual ? 'Disrupt the ritual?' : s.ask?.anchor ? 'Destroy the anchor?' : 'Investigate?'} · <b>${s.steps}</b> left`,
    scouting: 'Scouting: choose a card',
    revealing: 'Evidence! Choose a card',
    eventing: 'An event: make your choice',
    over: ss?.won ? '☀ The investigators win' : ss?.lostInNight ? '☾ Lost in the night' : '☠ Everyone is dead',
    done: `On <b>${here}</b>. Roll again.`,
  }[s.phase] ?? '') + (light && s.phase !== 'over' ? light.line : '');
  renderChoices();
  renderCrateBtn();
  $('#stayBtn').hidden = !(ui.tool === 'play' && hidingNow);
}
// The Shoulder camera's turn pad (designer, 2026-12-13): from low behind the investigator the arrows over the cells
// sit too close together to tap, so every way they can go is a big button on a cross above the dock instead:
// Ahead, Left, Right, Back, as seen from the camera (re-sorted as the camera turns).
const padMode = () => !!ui.shoulderCam && ui.mode === 'game' && !play?.topOn?.() && !play?.topWanted?.();   // (from above, taps on the board: tapMove.js)
export function renderChoices() {
  const host = $('#playChoices');
  const s = play.state;
  const pad = padMode();
  // (Tap to go: the lit spaces are the choice; only a way through, a Hidden Passage or a Mirror, keeps its arrow.)
  const lit = !pad && s.phase === 'choosing' && tapMode();
  const opts = ui.tool === 'play' && ['choosing', 'driving'].includes(s.phase) ? (lit ? s.options.filter((o) => o.travel) : s.options) : [];
  const key = opts.map((o) => o.i).join(',') + (pad ? '|pad' : '');
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  host.replaceChildren();
  const padUp = pad && opts.length > 0;
  host.classList.toggle('pad', padUp);
  setPadUp(padUp);
  choiceButtons = opts.map((o) => {
    const b = document.createElement('button');
    b.className = 'choice-btn';
    b.setAttribute('aria-label', `Move ${o.name}`);
    b.innerHTML = pad ? '<span>↑</span><small></small>' : '<span>↑</span>';
    // A pad button that has just appeared or moved ignores taps for a moment (designer, 2026-12-13): a tap meant for
    // the old pad doesn't land on whatever took its place.
    if (pad) b._armedAt = performance.now() + PAD_ARM_MS;
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      if (b._armedAt && performance.now() < b._armedAt) return;
      play.choose(o.i);
    });
    host.appendChild(b);
    return { b, o };
  });
  positionChoices();
}
// While the pad is up (designer, 2026-12-13: the cross was covered by the tray and the round summary) the dice tray
// folds to its Dice pill (lifted over the pad, style.css) and the round summary closes; both come back after.
// Opened again (the pill) or pinned (the summary), the pad moves up over them instead.
let padUp = false, padFolded = false;
function setPadUp(on) {
  if (on === padUp) return;
  padUp = on;
  document.body.classList.toggle('turn-pad', on);
  if (!on) document.documentElement.style.setProperty('--pad-lift', '0px');
  if (on) {
    if (!trayMin) { padFolded = true; setTrayMin(true); }
    const rs = $('#roundSummary');
    if (rs && !rs.hidden && !rs.classList.contains('pinned')) rs.hidden = true;
  } else if (padFolded) { padFolded = false; setTrayMin(false); }
}
// Slots left to right: Left, Ahead, Back, Right (as seen from the camera). Each has its own fixed place in the row
// (designer, 2026-12-13: a button never slides into another's spot because a way opened or closed, or the camera
// turned), so a tap lands on the way meant: an empty slot is left empty, not closed up.
const PAD_SLOTS = [['Ahead', 1], ['Right', 3], ['Back', 2], ['Left', 0]];   // by quadrant: name, place in the row
// A button keeps its slot as the camera turns until its way is this far past the quadrant's edge (no flicker at 45°).
const PAD_STICK = Math.PI / 4 + Math.PI / 9;
const PAD_ARM_MS = 250;
const padFwd = new THREE.Vector3();
const quadDist = (rel, n) => Math.abs(((rel - n * Math.PI / 2 + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
function positionPad() {
  camera.getWorldDirection(padFwd);
  padFwd.y = 0;
  if (padFwd.lengthSq() < 1e-6) padFwd.set(0, 0, -1);
  padFwd.normalize();
  // One row just over the dock, or over the tray / a pinned round summary when they're up.
  let top = window.innerHeight;
  for (const id of ['playHud', 'playTray', 'goBar', 'roundSummary']) {
    const el = document.getElementById(id);
    const r = el && !el.hidden && el.getBoundingClientRect(); if (r && r.height > 0) top = Math.min(top, r.top);   // (fixed: no offsetParent)
  }
  const w = 60, h = 52, gap = 8;
  const taken = new Map();   // quadrant -> button
  const placed = choiceButtons.map(({ b, o }) => ({ b, rel: Math.atan2(o.dx * -padFwd.z + o.dy * padFwd.x, o.dx * padFwd.x + o.dy * padFwd.z) }));
  // Buttons already on the pad keep their slot while their way is still about there.
  for (const pl of placed) {
    const prev = pl.b._padSlot;
    if (prev != null && !taken.has(prev) && quadDist(pl.rel, prev) < PAD_STICK) { pl.slot = prev; taken.set(prev, pl); }
  }
  // The rest each to its nearest free quadrant (two in one: the second takes the next nearest).
  for (const pl of placed.filter((p) => p.slot == null).sort((p, q) => Math.abs(p.rel) - Math.abs(q.rel))) {
    const order = [0, 1, 2, 3].map((n) => ({ n, d: quadDist(pl.rel, n) })).sort((p, q) => p.d - q.d);
    pl.slot = order.find(({ n }) => !taken.has(n))?.n ?? 0;
    taken.set(pl.slot, pl);
  }
  const x0 = window.innerWidth / 2 - (3 * (w + gap)) / 2;   // four fixed places, centred
  placed.forEach(({ b, rel, slot }) => {
    if (b._padSlot != null && b._padSlot !== slot) b._armedAt = performance.now() + PAD_ARM_MS;
    b._padSlot = slot;
    b.style.left = `${x0 + PAD_SLOTS[slot][1] * (w + gap)}px`;
    b.style.top = `${top - gap - h}px`;
    b.style.visibility = 'visible';
    b.firstChild.style.transform = `rotate(${rel}rad)`;   // the arrow still points the true way, from the camera
    const label = b.querySelector('small');
    if (label && label.textContent !== PAD_SLOTS[slot][0]) label.textContent = PAD_SLOTS[slot][0];
  });
  // The message feed rides above the pad (designer, 2026-12-13: it covered the movement buttons).
  document.documentElement.style.setProperty('--pad-lift', `${Math.round(window.innerHeight - (top - gap - h) + 8)}px`);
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
  if ($('#playChoices').classList.contains('pad')) { positionPad(); return; }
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
export const PLAYER_KEYS = new Set(['stance', 'players', 'bots', 'movement', 'monsterStars', 'opLength', 'seatCharacters', 'tocCharacters',
  'botSpeed', 'botAsks', 'botReceipts', 'botFly', 'teamStrip', 'roundSummary', 'botTrails', 'monsterRoute']);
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
        } else if (k === 'movement' && saved[k] === 'quick' && (saved.configVersion ?? 1) < 4) {
          // Quick was only the default then: Tap to go is now (2026-12-22).
        } else if (k === 'turnsToMidnight' && saved[k] === 12 && (saved.configVersion ?? 1) < 5) {
          // 12 was only the default then: 9 is now (2026-12-23).
        } else if (typeof saved[k] === typeof cfg[k]) cfg[k] = saved[k];
      }
    }
  } catch { /* defaults */ }
  return cfg;
}
export function saveConfig() {
  try { localStorage.setItem(CONFIG_KEY, JSON.stringify({ ...gameConfig, configVersion: 5 })); } catch { /* ignore */ }
}

// Game clock: "11:20 PM · Turn 2/9"; from midnight on, just the time.
export const MOVE_LABELS = { tap: 'Tap to go', quick: 'Quick', tactical: 'Tactical' };
export function renderMoveMode() {
  const b = $('#moveModeBtn');
  b.hidden = ui.tool !== 'play' || play.state.phase === 'nostart';
  if (b.hidden) return;
  const mode = play.state.movement;
  b.classList.toggle('tactical', mode === 'tactical');
  b.textContent = `${MOVE_LABELS[mode]} ⇄`;
  b.setAttribute('aria-label', `Movement: ${MOVE_LABELS[mode]}. Tap to switch.`);
  document.querySelectorAll('[data-movemode]').forEach((m) => m.classList.toggle('on', m.dataset.movemode === mode));
}
export function renderClock() {
  renderMoveMode();
  const el = $('#gameClock');
  syncMap();
  el.hidden = ui.tool !== 'play' || play.state.phase === 'nostart';
  if (el.hidden) return;
  el.classList.toggle('midnight', play.midnight());
  el.innerHTML = clockHTML();
}
// The clock's text (also in the midnight tracker, monsterTracker.js: `short` drops the words that fit no phone).
export function clockHTML({ short = false } = {}) {
  const r = play.state.round + (play.session.state?.clockShift ?? 0); // cards can move the clock
  const t = formatClock(play.clockMinutes());
  const turns = play.state.cfg.turnsToMidnight;
  // The clock stops at midnight; after it, the fight happens outside time.
  const glob = play.session.state?.global ? EVENT_BY_ID[play.session.state.global.id] : null;
  const left = turnsLeftInNight(play.session.state ?? {});
  if (short) return `<span class="mt-time">${t}</span>${left !== null ? `<span class="night-left${left <= 5 ? ' late' : ''}" title="Turns until dawn">${left} to dawn</span>` : ''}` +
    (glob ? `<span class="glob" title="${glob.text.replace(/"/g, '&quot;')}">${glob.name}</span>` : '');
  return (r <= turns
    ? `${t}<span class="sep">·</span><span class="turn-word">Turn </span>${r}/${turns}`
    : `${t}<span class="sep">·</span>Midnight${turnsLeftInNight(play.session.state ?? {}) !== null ? `<span class="sep">·</span><span class="night-left${turnsLeftInNight(play.session.state) <= 5 ? ' late' : ''}">${turnsLeftInNight(play.session.state)} turns to dawn</span>` : ''}`)
    + (glob ? `<span class="sep">·</span><span class="glob" title="${glob.text.replace(/"/g, '&quot;')}">${glob.name}</span>` : '');
}

// Dice tray: tap rolled dice into movement slots, then Move.
export function dieHTML(d, extra = '') {
  // Marks: an X over a die expended on a skill (or a strike / forcing a door: spent but not in a Movement slot,
  // so it can't be spent again), and a small clover in the corner of a die bent by Luck (or set by Lucky).
  const expended = extra.split(' ').includes('expended');
  const marks = (expended ? '<span class="die-x" aria-hidden="true"></span>' : '') +
    (d.luck ? '<span class="die-clover" aria-hidden="true">🍀</span>' : '');
  const label = `${d.kind} ${d.v}${d.luck ? ', bent by Luck' : ''}${expended ? `, used${d.usedFor ? ` for ${d.usedFor}` : ''}` : ''}`;
  const title = expended ? ` title="Used${d.usedFor ? ` for ${d.usedFor}` : ''}: can't be spent again"` : '';
  // A die past 6 has no pips: its number instead.
  if (!PIPS[d.v]) return `<button class="tdie ${d.kind} big ${extra}" aria-label="${label}"${title}><b>${d.v}</b>${marks}</button>`;
  return `<button class="tdie ${d.kind} ${extra}" aria-label="${label}"${title}>` +
    Array.from({ length: 9 }, (_, n) => `<i class="${PIPS[d.v].includes(n) ? 'on' : ''}"></i>`).join('') + marks + '</button>';
}
// The dock's button as Fast-forward: `on` while it is held (gameSettings.js).
// `left`: when it last changed back (a press meant for it that lands just after does nothing).
export const ffHold = { on: false, left: -1e9 };
const FF_ICON = '<svg viewBox="0 0 26 16" width="30" height="18" aria-hidden="true"><path fill="currentColor" d="M1 1l11 7-11 7zM13 1l11 7-11 7z"/></svg>';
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
  // (Tap to go: the dice slot themselves, so the tray stays away behind the bar's dice.)
  if (s.phase === 'rolling') trayMin = tapMode();
  // Picking a space on the board: out of the way (the spaces are round the player).
  $('#trayPill').hidden = !show || !trayMin || !!cellPick || tapMode();
  $('#playTray').hidden = !show || trayMin || !!cellPick;
  if (!['slotting', 'choosing'].includes(s.phase)) $('#endConfirm').hidden = true;
  if (!show) return;
  const rolling = s.phase === 'rolling';
  // While rolling, every die tumbles.
  $('#trayPool').innerHTML = s.pool.map((d, n) =>
    dieHTML(rolling ? { ...d, v: 1 + ((s.rollFace + n * 2) % 6) } : d, s.slots.includes(n) || s.defSlots.includes(n) ? 'used' : d.spent && !rolling ? 'expended' : '')).join('');
  [...$('#trayPool').querySelectorAll('button.tdie')].forEach((b, n) => { b.onclick = () => {
    if (trayTarget === 'move' && n === reserved()) toast('🛡 That die was guarding you. Tap it again to take it back.');
    play.toggleSlot(n, trayTarget);
  }; });
  // Luck (stats.js): a few times a game, tap a die, then ▲ or ▼ to nudge it by 1.
  const full = play.session.state;
  const left = full && !rolling ? luckLeft(full, full.players[full.cur]) : 0;
  const luckDice = left ? s.pool.map((d, n) => ({ d, n })).filter(({ d }) => !d.spent) : [];
  if (!luckDice.some(({ n }) => n === luckPick)) luckPick = -1;
  $('#trayLuckRow').hidden = !luckDice.length;
  // Folded behind a clover (designer, 2026-12-13): press it to show the dice to bend; press again to fold.
  if (!luckDice.length) luckOpen = false;
  $('#trayLuck').hidden = !luckOpen;
  $('#trayLuckToggle').classList.toggle('on', luckOpen);
  $('#trayLuckToggle').setAttribute('aria-expanded', String(luckOpen));
  $('#trayLuckToggle').title = `Luck: ${left} left this game. ${luckOpen ? 'Hide' : 'Nudge a die up or down by 1'}`;
  $('#trayLuckToggle').onclick = () => { luckOpen = !luckOpen; luckPick = -1; renderTray(); };
  $('#trayLuckLeft').textContent = left ? `${left}` : '';
  const pv = luckPick >= 0 ? s.pool[luckPick].v : 0;
  $('#trayLuck').innerHTML = luckDice.map(({ d, n }) => `<button type="button" class="lucky-die${n === luckPick ? ' on' : ''}" data-ln="${n}" aria-label="Luck on the ${d.v}">${d.v}</button>`).join('') +
    (luckPick >= 0 ? `<span class="lucky-to">→</span>` +
      `<button type="button" class="lucky-v" data-die="${luckPick}" data-dir="-1" ${pv <= 1 ? 'disabled' : ''} aria-label="Down to ${pv - 1}">▼ ${pv - 1}</button>` +
      `<button type="button" class="lucky-v" data-die="${luckPick}" data-dir="1" ${pv >= 6 ? 'disabled' : ''} aria-label="Up to ${pv + 1}">▲ ${pv + 1}</button>` : '');
  $('#trayLuck').querySelectorAll('[data-ln]').forEach((b) => { b.onclick = () => { luckPick = Number(b.dataset.ln) === luckPick ? -1 : Number(b.dataset.ln); renderTray(); }; });
  $('#trayLuck').querySelectorAll('[data-dir]').forEach((b) => { b.onclick = () => { luckPick = -1; luckOpen = false; play.luck(Number(b.dataset.die), Number(b.dataset.dir)); }; });
  // Lucky: pick a die, then its new value.
  const luckyDice = s.lucky && !rolling ? s.pool.map((d, n) => ({ d, n })).filter(({ d }) => !d.spent) : [];
  if (!luckyDice.some(({ n }) => n === luckyPick)) luckyPick = -1;
  $('#trayLuckyRow').hidden = !luckyDice.length;
  $('#trayLucky').innerHTML = luckyDice.map(({ d, n }) => `<button type="button" class="lucky-die${n === luckyPick ? ' on' : ''}" data-n="${n}">${d.v}</button>`).join('') +
    (luckyPick >= 0 ? `<span class="lucky-to">→</span>${[1, 2, 3, 4, 5, 6].map((v) => `<button type="button" class="lucky-v" data-v="${v}">${v}</button>`).join('')}` : '');
  $('#trayLucky').querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { luckyPick = Number(b.dataset.n) === luckyPick ? -1 : Number(b.dataset.n); renderTray(); }; });
  $('#trayLucky').querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => { play.setDie(luckyPick, Number(b.dataset.v)); luckyPick = -1; }; });
  document.querySelectorAll('#trayTarget [data-to]').forEach((b) => b.classList.toggle('on', b.dataset.to === trayTarget));
  // Defense slots: one for everyone, more with the team's black dice (combat.js defenseSlotCalc); a die locked by
  // investigating shows a 🔒 (rules.js lockDefense). The slot count is holdable (its formula).
  const defs = [];
  const locked = s.defLocked ?? [];
  for (let k = 0; k < s.maxDefense; k++) {
    const n = s.defSlots[k];
    if (n !== undefined) defs.push(dieHTML(s.pool[n], `in-def${locked.includes(n) ? ' locked' : ''}`));
    else defs.push('<span class="tdie slot def"></span>');
  }
  if (!s.maxDefense) defs.push('<span class="tdie slot def" title="No Defense slots (Reckless)" style="opacity:.35">—</span>');
  $('#trayDefense').innerHTML = defs.join('');
  [...$('#trayDefense').querySelectorAll('.in-def')].forEach((b, k) => { b.onclick = () => play.toggleSlot(s.defSlots[k], 'defense'); });
  defenseTotal($('#trayDefTotal'), s.players[s.cur]);
  // Movement slots (no light slot since 2026-12-08: light adds steps instead).
  const slots = [];
  for (let k = 0; k < Math.max(s.maxSlots, s.slots.length); k++) {
    const n = s.slots[k];
    if (n !== undefined) slots.push(dieHTML(s.pool[n], s.pool[n].spent ? 'in-slot spent' : 'in-slot'));
    else slots.push('<span class="tdie slot"></span>');
  }
  $('#traySlots').innerHTML = slots.join('');
  // Unrolled white dice in this player's reserve: tap one to roll it for this turn.
  $('#trayReserveRow').hidden = !s.white;
  $('#trayReserve').innerHTML = Array.from({ length: s.white }, () =>
    `<button class="tdie white reserve" ${rolling ? 'disabled' : ''} title="Roll this white die (usable this turn only)">roll</button>`).join('');
  [...$('#trayReserve').children].forEach((b) => { b.onclick = () => play.rollWhite(); });
  [...$('#traySlots').querySelectorAll('.in-slot')].forEach((b, k) => { b.onclick = () => play.toggleSlot(s.slots[k], 'move'); });
  const moved = s.pool.some((d) => d.spent);
  if (rolling) $('#trayTotal').textContent = '…';
  else setHoldNum($('#trayTotal'), 'move', play.slotTotal(), play.slotCalc());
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
  $('#trayEnd').disabled = rolling || play.walking();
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
let luckOpen = false;  // Luck: the clover pressed, the dice to bend showing
// The Defense total: what stands now (the pool as it would count for a hit landing where they stand: dice, card
// bonuses, light, the TOC's Fighting; combat.js defenseCalc), "3/6" once attacks have worn it down. Beside it, the
// pool against each damage type (your Fighting, Faith or Arcane, and typed bonuses), each holdable for its formula.
const TYPES = [['P', 'Physical'], ['M', 'Mental'], ['S', 'Spiritual']];
export function defenseTotal(el, pl) {
  if (!pl) { el.textContent = '0'; return; }
  const state = play.session?.state, board = play.board;
  const ctx = state ? { state, board } : {};
  const any = defenseLeftCalc(pl, null, ctx);
  const used = pl.defenseUsed ?? 0;
  const full = defenseCalc(pl, null, ctx).value;
  const typed = TYPES.map(([t, name]) => {
    const c = defenseLeftCalc(pl, t, ctx);
    return `<small class="def-typed def-${t}">${t} ${holdNum(`def-${pl.seat}-${t}`, c.value, c)}</small>`;
  }).join('');
  el.innerHTML = `${holdNum(`def-${pl.seat}`, used > 0 ? `${any.value}/${full}` : any.value, any)}${typed}`;
  el.title = `${used > 0 ? `${any.value} left (attacks wore ${used} off). ` : ''}Defense: ${any.text}. Hold a number to see its formula; P, M, S: against each damage type.`;
}
// Light, for the turn bar (designer, 2026-12-08): a ☀ LIT / ☾ DARK badge and what light is doing for them right now.
export function lightInfo(state, pl) {
  if (!state || !pl || pl.dead || state.phase === 'over' || !play.board) return null;
  const lit = litAt(state, play.board, pl.pos);
  const cfg = state.config ?? {};
  const badge = `<span class="light-badge ${lit ? 'lit' : 'dark'}" title="${lit ? 'Standing in light' : 'Standing in the dark'}">${lit ? '☀ LIT' : '☾ DARK'}</span>`;
  let text;
  if (lit) {
    const used = state.cur === pl.seat && state.litMoveDone && state.phase !== 'idle';   // (before the roll it still says what the last turn did)
    const mv = used ? 'Move bonus used this turn' : `+${cfg.litMoveBonus ?? 2} Move (once a turn)`;
    text = `Lit: +${cfg.litDefenseBonus ?? 2} Defense${tapMode() ? '' : ' (with a die slotted)'} · ${tapMode() && used ? '+2 Move used' : mv}`;
  } else {
    const fear = fearOf(state, play.board, pl, false);
    const bits = [];
    if (fear.paranoid) bits.push('Paranoid: Defense dice −1 each');
    if (fear.terrified) bits.push(`${fear.terrified.name} is Terrified: Defense dice −1 each`);
    if (playerHas(pl, 'night-eyes')) bits.push('Night Eyes: Defense dice +1 each');
    text = `Dark: ${bits.length ? bits.join(' · ') : 'no light bonus'}`;
  }
  return { lit, badge, line: `<span class="light-line ${lit ? 'lit' : 'dark'}">${text}</span>` };
}
// Minimized to the Dice pill (for a clear view of the board).
let trayMin = false;
export function setTrayMin(on) { trayMin = !!on; renderTray(); if (tapMode()) tapUpdate(); }
export const trayMinimized = () => trayMin;
// The tray opened at a stop (and where): it folds again once the pawn moves.
let trayOpen = false, trayOpenAt = -1;
export function toggleTrayOpen() {
  trayOpen = !trayOpen;
  trayOpenAt = play.state.pos;
  renderTray();
}

// Power Outage (Global) darkens the board while it's in effect in the game.
export function syncPowerOut() {
  setLampsOut((ui.tool === 'play' && play?.session.state?.lampsOut) || []);   // the Snuffer's
  setPowerOut(ui.tool === 'play' && !!play?.session.state && play.powerGone());     // (a scene puts the lamps out block by block first)
}

// --- Picking a space on the board (Distract) ------------------------------------------
// The board lights the spaces that can be chosen; a tap on one calls onPick.
export let cellPick = null; // { cells: Set, onPick(cell) }
// (quiet: don't light them, the whole town may do; always: while a bot plays too, for an order.)
export function startCellPick({ cells, label, onPick, onCancel = null, quiet = false, always = false }) {
  cellPick = { cells: new Set(cells), onPick, always };
  document.body.classList.toggle('pick-always', always);
  if (!quiet) play.showPick(cells);
  $('#pickText').textContent = label;
  $('#pickBar').hidden = false;
  $('#pickCancel').onclick = () => { endCellPick(); onCancel?.(); };
  renderTray();
}
export const cellPicking = () => !!cellPick;
export function endCellPick() {
  cellPick = null;
  document.body.classList.remove('pick-always');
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
  renderSynergyUi();   // synergies (synergyPanel.js)
}

// A building's name: its type (the Hotel), else the look of the building.
export function buildingName(cell) {
  const t = BUILDING_TYPES[typeAt(grid, cell)];
  if (t) return t.label;
  try { return buildingStyle(buildingSeeds()[cell]).name; } catch { return 'Building'; }
}
// A place's name across the screen: fades in, stays a second, fades out (style.css .place-title).
export function showPlaceTitle(text) {
  if (!text) return;
  let el = document.getElementById('placeTitle');
  if (!el) { el = document.createElement('div'); el.id = 'placeTitle'; el.className = 'place-title'; el.setAttribute('aria-live', 'polite'); document.body.appendChild(el); }
  el.textContent = text;
  el.classList.remove('show');
  void el.offsetWidth;   // restart the fade
  el.classList.add('show');
}

// What came of using a Cursed Object: a line under its scene, for a few seconds.
let saysTimer = 0;
function sceneSays(text, good) {
  let el = document.getElementById('sceneSays');
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'sceneSays' });
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = text;
  el.classList.toggle('good', good);
  el.classList.remove('on');
  void el.offsetWidth;   // restart the fade
  el.classList.add('on');
  clearTimeout(saysTimer);
  saysTimer = setTimeout(() => el.classList.remove('on'), 3200);
}
