// The play demo's panels: evidence and cards, Casebook and Field Guide,
// injuries and the monster's intent, Alchemy and the inventory.

import { callName } from './names.js';
import { tapMode, reserved } from './tapMove.js';
import { readText, runRange, specOf, canStash } from '../game/rescue.js';
import { cellLabel } from '../core/state.js';
import { OBOLS, monsterDef, obolCounts, OBOL_TYPES, INVENTORY_TABS } from './play.js';
import { evidenceLabel, ATTACK_TYPES, LAIRS, OBSERVATIONS } from '../game/cards/evidence.js';
import { INJURY_TRACKS } from '../game/cards/injuries.js';
import { RECIPE_BY_ID, RECIPES, blocked as craftBlocked, ANY, payFits, payFor, recipeFor, recipeKnown, ownRecipes } from '../game/obolcraft.js';
import { brewTargets, freeDice, hurtTracks, OIL_KINDS } from '../game/brews.js';
import { MONSTER_BY_ID, DAMAGE_KINDS, starsText, starLabel } from '../game/cards/monsters.js';
import { matchesEvidence, foundOf } from '../game/mystery.js';
import { TIERS, TIER_INFO, splitAttacks } from '../game/attackTiers.js';
import { grid, ui } from '../app/config.js';
import { $ } from '../app/dom.js';
import { toast } from '../app/files.js';
import { skillChips, skillText, wireWorking, matHTML, skillGradesHTML, skillStats, statIcon } from './cardText.js';
import { quirksOf, QUIRK_BY_ID } from '../game/cards/quirks.js';
import { CHARACTER_BY_ID, STATS, GRADE_COLOURS, powerLevel } from '../game/cards/characters.js';
import { luckLeft, statsOn, characterData, characterOf } from '../game/stats.js';
import { holdNum } from './formula.js';
import { requirementWords } from '../game/cards/requirements.js';
import { defenseTotal, dieHTML, endCellPick, play, startCellPick, cellPicking, screenOf } from './playView.js';
import { __set_camTween, camera, cellToWorld, controls } from '../render/scene.js';
import { EQUIPMENT_BY_ID, rarityOf } from '../game/cards/equipment.js';
import { EVENT_CATEGORIES } from '../game/cards/events.js';
import { picksSpace } from '../game/lights.js';
import { withQuality, targetsFor, actionRoll, abilityReady, killObjective, discardOptions, abilityAt, curseOptions, reqFor, RELOAD_REQ, QUICK_RELOAD, FINISH_AFTER, roundsUntilFinish } from '../game/equipmentPlay.js';
import { checkRequirement } from '../game/cards/requirements.js';
import { eventCard } from '../game/decks.js';
import { choicesFor } from '../game/eventPlay.js';
import { sacrificeSeat, SCOUTING_STORY, canSkipToMidnight } from '../game/rules.js';
import { scriptOf, mapSites, knownMonster } from '../game/objectives/scripts.js';
import { progressLines, describeItem } from '../game/objectives/verbs.js';
import { skillStatus, COSOR_CARD } from '../game/skills.js';
import { crateAt } from '../game/carePackage.js';
import { MONSTER_TEXT } from '../game/cards/monsterText.js';
import { renderMonsterTracker } from './monsterTracker.js';
import { onlineNote } from './bots.js';
import { showSheet, hideSheet, sheetOpen, dragToClose } from './sheets.js';
import { initFeed } from './feed.js';
import { initToc } from './tocPanel.js';
import { initSynergies } from './synergyPanel.js';
import { SYNERGY_BY_ID, synergyText } from '../game/cards/synergies.js';

// Module state: assigned by init() below, in the same order as before the split.
const NO_PICK = { monster: null, element: null, mode: 'white', dice: [], tracks: [] };   // a brew's other choices (brews.js)
export let OBOL_GLYPHS, DMG_SVG, ATTACK_GLYPH, cardQueue, caseUI, craftUI;
export let inv, teamUI;

// Run once at startup (called from src/main.js, in order).
export function init() {
  // --- Investigating and Obols ------------------------------------------------------
  OBOL_GLYPHS = {
    attack: '<path d="M7 4.5 10.5 19.5M11.5 4 14 18.5M16 5 17.5 15.5"/>',
    event: '<path d="M4 9.5c3-3 6 2.5 9 0s5-1.5 7 0M4 14.5c3-3 6 2.5 9 0s5-1.5 7 0"/>',
    equipment: '<circle cx="8" cy="12" r="3.6"/><path d="M11.6 12H20M17 12v3.2M19.6 12v2.2"/>',
    evidence: '<path d="M3 12c4-6.5 14-6.5 18 0-4 6.5-14 6.5-18 0z"/><circle cx="12" cy="12" r="2.6"/>',
  };
  initToc();   // the TOC's button, sheet and Sanctify (tocPanel.js)
  initSynergies();   // the ✦ Synergies button and sheet (synergyPanel.js)
  $('#askYes').addEventListener('click', () => play.answerInvestigate(true));
  $('#askNo').addEventListener('click', () => play.answerInvestigate(false));
  $('#obolReveal').addEventListener('click', () => { $('#obolReveal').hidden = true; });

  // --- The mystery: choosing evidence, cards turning over, Casebook, Field Guide -------
  // Damage-type icons, as on the monster cards: claws (Physical, red), a brain
  // (Mental, blue), a skull (Spiritual, green).
  DMG_SVG = {
    P: '<path d="M6 3.5 9.5 20M11.5 3 13.5 19.5M17 4.5 17.5 17"/>',
    M: '<path d="M9 5a3.2 3.2 0 0 0-5 3 3 3 0 0 0 0 5 3.2 3.2 0 0 0 5 4.5V5zM15 5a3.2 3.2 0 0 1 5 3 3 3 0 0 1 0 5 3.2 3.2 0 0 1-5 4.5V5z"/><path d="M9 9.5H7M15 9.5h2M9 14H6.5M15 14h2.5"/>',
    S: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4.3 3 5.3V19h8v-3.7c1.7-1 3-2.7 3-5.3a7 7 0 0 0-7-7z"/><circle cx="9.2" cy="10.5" r="1.6"/><circle cx="14.8" cy="10.5" r="1.6"/><path d="M10.5 19v2M13.5 19v2"/>',
  };
  ATTACK_GLYPH = { P: dmgIcon('P'), M: dmgIcon('M'), S: dmgIcon('S') };
  // Cards queue up: a new one waits until the one showing is dismissed (or
  // times out), so nothing is missed when several things happen at once.
  cardQueue = [];
  $('#cardPop').addEventListener('click', hideCard);
  caseUI = { tab: 'case', showAll: false, seen: 0 };
  $('#caseClose').addEventListener('click', closeCasebook);
  document.querySelectorAll('[data-ctab]').forEach((b) => b.addEventListener('click', () => { caseUI.tab = b.dataset.ctab; renderCasebook(); }));
  $('#intentBanner').addEventListener('click', toggleIntent);

  // --- Alchemy: trade Obols for effects ---------------------------------------------------
  // A black slot takes any colour. Choose a recipe, check (or change) which
  // Obols pay for it, then Craft. Only on your own turn, before moving.
  craftUI = { recipe: null, pay: [], target: null, ...NO_PICK };

  // --- Inventory -----------------------------------------------------------------------
  // Each player's own inventory, in tabs. Opens on the current player (the bag
  // button on the play bar, or I), or on whoever you tap in the scoreboard.
  inv = { player: 0, tab: 'skills', view: 'ready' };
  try { inv.view = localStorage.getItem('minty-pickle.skillsView') === 'items' ? 'items' : 'ready'; } catch { /* ignore */ }
  $('#invClose').addEventListener('click', closeInventory);

  // --- The dock: Team, Skills, Case, More (sheets.js keeps one open at a time). ---------
  // A dock button opens its sheet, or closes it if it's the one open.
  const openers = { teamSheet: () => openTeam(), inventory: () => openInventory(), casebook: () => openCasebook(), moreSheet: () => { const st = play.session.state; if ($('#playSight') && st) $('#playSight').checked = st.markerSight !== false; showSheet('moreSheet'); } };
  const closers = { teamSheet: () => hideSheet('teamSheet'), inventory: closeInventory, casebook: closeCasebook, moreSheet: () => hideSheet('moreSheet'), crateSheet: () => hideSheet('crateSheet') };
  $('#crateBtn').addEventListener('click', () => (sheetOpen('crateSheet') ? hideSheet('crateSheet') : openCrate()));
  document.querySelectorAll('.dock-btn[data-sheet]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.sheet;
    if (sheetOpen(id)) closers[id](); else openers[id]();
  }));
  for (const id of Object.keys(closers)) {
    $(`#${id}`).querySelector('[data-close]')?.addEventListener('click', closers[id]);
    dragToClose(id, closers[id]);
  }
  // Sheets and the things above the dock sit on its measured height.
  // Phones held sideways get the dock as a strip down the right edge (CSS:
  // .dock-rail), so the board keeps its height.
  const rail = matchMedia('(orientation: landscape) and (max-height: 540px)');
  const measure = () => {
    const d = $('#playHud'), root = document.documentElement.style;
    if (!d.offsetHeight) return;
    root.setProperty('--dock-h', rail.matches ? '0px' : `${d.offsetHeight}px`);
    root.setProperty('--dock-w', rail.matches ? `${d.offsetWidth}px` : '0px');
  };
  new ResizeObserver(measure).observe($('#playHud'));
  // The message feed sits above the dice tray when it's up.
  const lift = new ResizeObserver(() => {
    const t = $('#playTray');
    const up = [t, $('#goBar')].find((el) => el && !el.hidden && el.offsetHeight);   // (or Tap to go's bar in its place)
    document.documentElement.style.setProperty('--tray-h', up ? `${up.offsetHeight + 8}px` : '0px');
  });
  lift.observe($('#playTray'));
  lift.observe($('#goBar'));
  initFeed();
  rail.addEventListener('change', measure);
  // Team: tap someone to see their injuries in full (and their skills).
  teamUI = { player: null };
  $('#playBoard').addEventListener('click', (e) => {
    const row = e.target instanceof Element && e.target.closest('[data-inv]');
    if (!row) return;
    teamUI.player = Number(row.dataset.inv);
    // Their name: the camera over their shoulder, following them (app/pointer.js).
    if (e.target.closest('.chip')) {
      const ev = new CustomEvent('focus-player', { detail: { seat: teamUI.player }, cancelable: true });
      window.dispatchEvent(ev);
      if (ev.defaultPrevented) { hideSheet('teamSheet'); return; }
    }
    renderTeam();
  });
}

// The four Attack tiers' Obols (attackTiers.js): all red Attack Obols, dull to blazing.
const TIER_GLYPHS = {
  sluggish: '<path d="M11 6.5 12.5 17.5"/>',
  normal: '<path d="M7 4.5 10.5 19.5M11.5 4 14 18.5M16 5 17.5 15.5"/>',
  savage: '<path d="M6 4.5 9.5 19.5M11 4 13.5 18.5M15.5 5 17 15.5M3.5 9l3 1M20.5 9.5l-3 .8"/>',
  devastating: '<path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5M5.3 5.3l3.5 3.5M15.2 15.2l3.5 3.5M18.7 5.3l-3.5 3.5M8.8 15.2l-3.5 3.5"/><circle cx="12" cy="12" r="2.4"/>',
};
export function tierObolHTML(tier, big = false) {
  const t = TIER_GLYPHS[tier] ? tier : 'normal';
  return `<span class="obol obol-attack tier-${t}${big ? ' big' : ''}" title="${esc(TIER_INFO[t].label)}: ${esc(TIER_INFO[t].text)}" aria-hidden="true"><svg viewBox="0 0 24 24">${TIER_GLYPHS[t]}</svg></span>`;
}
// The Casebook's "Attacks seen": every tier that has struck so far (they narrow the suspects).
function attacksSeenHTML(my) {
  const seen = my.tiersSeen ?? [];
  const counts = my.tierCounts ?? {};   // how many of each came out of the bag (they narrow too: MONSTER_DESIGN.md §4)
  return `<div class="case-tiers"><span class="cs-kind">Attacks seen</span>` +
    (seen.length ? TIERS.filter((t) => seen.includes(t)).map((t) => `<span class="ct-tier">${tierObolHTML(t)}${esc(TIER_INFO[t].short)}${counts[t] > 1 ? ` ×${counts[t]}` : ''}</span>`).join('')
      : '<span class="ct-none">None yet: how hard it strikes tells its strength.</span>') + '</div>' +
    // The in-game help for the tiers.
    `<details class="case-help"><summary>What the Attacks mean</summary><ul>${TIERS.map((t) => `<li>${tierObolHTML(t)} <b>${esc(TIER_INFO[t].label)}</b>: ${esc(TIER_INFO[t].text)}</li>`).join('')}` +
    `<li>A weak monster strikes Sluggish; only a strong one strikes Savage, and only the deadliest Devastating. Every tier seen rules out the monsters that can't strike that way, and so does a count: a monster's bag holds only so many of each (the Field Guide lists them), so a fourth Normal Attack rules out a monster with three. Whatever rises must die before the night is won.</li></ul></details>`;
}

export function obolHTML(type, big = false) {
  return `<span class="obol obol-${type}${big ? ' big' : ''}" aria-hidden="true"><svg viewBox="0 0 24 24">${OBOL_GLYPHS[type]}</svg></span>`;
}
// "Investigate?" while the runner stands on an Investigation space.
export function renderAsk() {
  const s = play.state;
  const show = ui.tool === 'play' && s.phase === 'asking' && !!s.ask;
  $('#askCard').hidden = !show;
  if (!show) return;
  const cur = s.players[s.cur];
  const { x, y } = grid.coords(s.ask.i);
  const curious = !!s.ask.curious;
  if (s.ask.relight) {
    // Shadow People: relight the candle at a Missing-person memorial for an Obol.
    const n = cur.inventory?.obolcraft?.length ?? 0;
    $('#askTitle').textContent = 'Relight your candle?';
    $('#askSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b> passes the memorial at ${cellLabel(x, y)} · costs 1 Obol (you have ${n})`;
    $('#askDefense').hidden = true;
    return;
  }
  if (s.ask.escape) {
    // Barghest: starting the turn on the way out, now open (rules.js roll).
    $('#askTitle').textContent = 'Escape now?';
    $('#askSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b> stands at ${cellLabel(x, y)}, and the way out is open · leave town, or stay this turn`;
    $('#askDefense').hidden = true;
    return;
  }
  if (s.ask.ritual) {
    // Lesser Rakshasa: spend a 4+ to disrupt the ritual here.
    $('#askTitle').textContent = 'Disrupt the ritual?';
    $('#askSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b> at ${cellLabel(x, y)} · spend a 4+ to give the Rakshasa another weakness`;
    $('#askDefense').hidden = true;
    return;
  }
  if (s.ask.anchor) {
    // Poltergeist: spend a 6 to destroy the spiritual anchor here.
    $('#askTitle').textContent = 'Destroy the anchor?';
    $('#askSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b> at ${cellLabel(x, y)} · spend a 6 to break the Poltergeist's hold here`;
    $('#askDefense').hidden = true;
    return;
  }
  $('#askTitle').textContent = curious ? 'Keep investigating?' : 'Investigate?';
  const low = curious ? Math.min(...s.defSlots.map((n) => s.pool[n].v)) : 0;
  $('#askSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b> at ${cellLabel(x, y)} · ` +
    (curious ? `Curious: another Obol here for your Defense ${low}` : '') +
    (curious ? '' : `${s.bag.length ? `draw an Obol (${s.bag.length} in the bag)` : 'the Obol bag is empty'}`);
  if (curious) { $('#askDefense').hidden = true; return; }
  // Last chance to brace before drawing: unused rolled dice and white dice
  // in reserve can go into Defense (an Attack Obol strikes at once).
  const free = s.pool.map((d, n) => ({ d, n })).filter(({ d, n }) => !d.spent && !s.slots.includes(n) && !s.defSlots.includes(n));
  const show2 = free.length || s.white > 0 || s.defSlots.length;
  $('#askDefense').hidden = !show2;
  if (!show2) return;
  $('#askPool').innerHTML = free.map(({ d }) => dieHTML(d)).join('') +
    Array.from({ length: s.white }, () => '<button class="tdie white reserve" title="Roll a white die from reserve">roll</button>').join('');
  [...$('#askPool').querySelectorAll('.tdie:not(.reserve)')].forEach((b, k) => { b.onclick = () => play.toggleSlot(free[k].n, 'defense'); });
  [...$('#askPool').querySelectorAll('.reserve')].forEach((b) => { b.onclick = () => play.rollWhite(); });
  const defs = s.defSlots.map((n) => dieHTML(s.pool[n], 'in-def'));
  for (let k = s.defSlots.length; k < s.maxDefense; k++) defs.push('<span class="tdie slot def"></span>');
  $('#askDef').innerHTML = defs.join('');
  [...$('#askDef').querySelectorAll('.in-def')].forEach((b, k) => { b.onclick = () => play.toggleSlot(s.defSlots[k], 'defense'); });
  defenseTotal($('#askDefTotal'), cur);
  $('#askDefHint').textContent = s.defSlots.length >= s.maxDefense ? 'Defense slots full' :
    tapMode() ? 'An attack would land at once: tap a die to guard with it' : 'Last chance: brace before you investigate (tap a die to slot it into Defense)';
}
// The Obol just drawn, shown for a moment (tap to dismiss).
export let obolTimer = 0;
export function showObol({ player, type, left }) {
  const el = $('#obolReveal');
  $('#obolCoin').innerHTML = type ? obolHTML(type, true) : '';
  // Just what it is (Attack, Equipment, Event, Evidence); the coin above says an Obol of that colour was earned.
  $('#obolTitle').textContent = type ? OBOLS[type].label : 'Nothing found';
  $('#obolSub').innerHTML = type
    ? `<b style="color:${player.colour}">${player.name}</b> +1 ${obolHTML(type)} · ${left} left in the bag`
    : `<b style="color:${player.colour}">${player.name}</b>: the Obol bag is empty`;
  el.hidden = false;
  clearTimeout(obolTimer);
  obolTimer = setTimeout(() => { el.hidden = true; }, 2600);
}
export const dmgIcon = (t) => `<span class="dmg-icon dmg-${t}" aria-hidden="true"><svg viewBox="0 0 24 24">${DMG_SVG[t] ?? ''}</svg></span>`;
export const kindType = (kind) => ({ physical: 'P', mental: 'M', spiritual: 'S' })[kind];
export const OBS_GLYPH = '👁', LAIR_GLYPH = '⚰';
export const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const placeLabel = (cell) => { const { x, y } = grid.coords(cell); return cellLabel(x, y); };

// Evidence Obol: the remaining face-down cards, to tap.
export function renderRevealSheet() {
  const s = play.state;
  const deck = s.mystery?.deck ?? [];
  const show = ui.tool === 'play' && s.phase === 'revealing' && !play.acting();   // (not over an Event's scene)
  $('#revealSheet').hidden = !show;
  if (!show) return;
  const cur = s.players[s.cur];
  const left = deck.filter((c) => !c).length;
  const at = s.mystery?.pendingReveal?.cell;
  $('#revealTitle').textContent = at !== undefined && grid.cells[at]?.marker === 'research' ? 'Research: reveal a piece of evidence' : 'Evidence found';
  $('#revealSub').innerHTML = `<b style="color:${cur.colour}">${cur.name}</b>: choose 1 of ${left} face-down cards to turn over`;
  const host = $('#revealCards');
  const key = deck.map((c) => (c ? 1 : 0)).join('');
  if (host.dataset.key === key) return;
  host.dataset.key = key;
  let n = 0;
  host.innerHTML = deck.map((c, i) => (c ? ''
    : `<button type="button" class="card-back" data-card="${i}" aria-label="Face-down evidence card ${++n}">?</button>`)).join('');
  host.querySelectorAll('[data-card]').forEach((b) => b.addEventListener('click', () => play.revealCard(Number(b.dataset.card))));
}

// A card turning over, big and centred (tap to dismiss).
export let cardTimer = 0;
export function showCard(c) {
  // (Not under the Scouting screen, which opens a Cleanup's night: once the scouting is done.)
  if (!$('#cardPop').hidden || play.session?.state?.phase === 'scouting') { cardQueue.push(c); return; }
  showCardNow(c);
}
export function showCardNow(c) {
  const card = $('#cardPopCard');
  card.className = 'paper-card paper';
  let html = '';
  let stay = false;
  if (c.kind === 'observation' || c.kind === 'lair') {
    const lair = c.kind === 'lair';
    if (lair) card.classList.add('lair');
    html = `<div class="pc-kind">${lair ? 'Evidence · the Lair' : 'Evidence · Observation'}</div>` +
      `<div class="pc-glyph">${lair ? LAIR_GLYPH : OBS_GLYPH}</div>` +
      `<div class="pc-title">${esc(evidenceLabel(c.kind, c.code))}</div><div class="pc-sub">${esc(c.sub)}</div>`;
  } else if (c.kind === 'attack') {
    card.classList.add('attack');
    card.style.setProperty('--atk', ATTACK_TYPES[c.code].colour);
    html = `<div class="pc-kind">${c.first ? 'Attacked! The Attack card' : 'Attacked again'}</div>` +
      `<div class="pc-glyph">${ATTACK_GLYPH[c.code]}</div>` +
      `<div class="pc-title">${ATTACK_TYPES[c.code].label}</div><div class="pc-sub">${esc(c.sub)}</div>`;
  } else if (c.kind === 'hurt') {
    const e = c.e;
    card.classList.add('hurt');
    card.style.setProperty('--atk', ATTACK_TYPES[e.attack].colour);
    html = `<div class="pc-kind">${esc(e.source)}</div><div class="pc-glyph">${ATTACK_GLYPH[e.attack]}</div>` +
      `<div class="pc-title">${e.outcome === 'blocked' ? 'Blocked!' : e.outcome === 'killed' ? `${esc(e.player?.name ?? '')} is dead` : e.outcome === 'dying' ? `${esc(e.player?.name ?? '')} falls`
        : e.outcome === 'healed' ? 'Healed instead' : e.outcome === 'reflected' ? 'Reflected!' : e.outcome === 'redirected' ? 'Turned aside'
          : esc(INJURY_TRACKS[e.attack].tiers[e.tier - 1].name)}</div>` +
      `<div class="pc-sub">${esc(hitText(e))}</div>`;
  } else if (c.kind === 'npc') {
    const e = c.e;
    const saved = e.outcome === 'saved';
    const wounded = e.outcome === 'wounded';
    card.classList.add('hurt');
    card.style.setProperty('--atk', saved ? '#3fae5a' : '#7a1a10');
    html = `<div class="pc-kind">The swarm falls on a townsperson</div><div class="pc-glyph">${saved ? '🛡' : '☠'}</div>` +
      `<div class="pc-title">${esc(e.npc?.name ?? 'A victim')} ${saved ? 'is saved' : wounded ? 'is wounded' : 'dies'}</div>` +
      `<div class="pc-sub">${saved ? `${esc(e.defenderPlayer?.name ?? '')}'s defense ${e.defense} holds against ${e.amount}.`
        : `${e.amount} damage${e.defenderPlayer ? ` against ${esc(e.defenderPlayer.name)}'s defense ${e.defense}` : ', and no one was close enough to defend them'}. ${wounded ? 'They survive this once: one more hit will kill them.' : 'Every player suffers its rage.'}`}</div>`;
  } else if (c.kind === 'sacrifice' && c.e.reacted) {
    const e = c.e;
    card.classList.add('hurt');
    card.style.setProperty('--atk', '#3fae5a');
    html = `<div class="pc-kind">${esc(e.player?.name ?? '')} discards ${esc(EQUIPMENT_BY_ID[e.item]?.name ?? '')}</div><div class="pc-glyph">✦</div>` +
      `<div class="pc-title">Undone</div><div class="pc-sub">${esc(e.text)}.</div>`;
  } else if (c.kind === 'sacrifice') {
    const e = c.e;
    card.classList.add('hurt');
    card.style.setProperty('--atk', e.saved ? '#3fae5a' : '#7a1a10');
    html = `<div class="pc-kind">The Sacrificial Fetish</div><div class="pc-glyph">${e.saved ? '✦' : '☠'}</div>` +
      `<div class="pc-title">${esc(e.player?.name ?? '')} ${e.saved ? 'rises again' : 'is dead'}</div>` +
      `<div class="pc-sub">${e.saved ? `${esc(e.carrierPlayer?.name ?? '')} paid an Obol and the Fetish crumbled. Every injury is gone.` : 'The Fetish was kept.'}</div>`;
  } else if (c.kind === 'exhaust') {
    const e = c.e;
    html = `<div class="pc-kind">Exhausted</div><div class="pc-glyph">🎲</div>` +
      `<div class="pc-title">${esc(e.player?.name ?? '')} loses ${e.dice.length === 1 ? 'a die' : `${e.dice.length} dice`}</div>` +
      `<div class="pc-sub">${e.dice.map((d) => `${d.kind} ${d.v}`).join(', ')}: gone for the rest of the game` +
      `${e.dice.some((d) => d.kind === 'black') ? '. One fewer black die from now on.' : '.'}</div>`;
  } else if (c.kind === 'craft') {
    const e = c.e;
    html = `<div class="pc-kind">Alchemy</div><div class="pc-glyph obol-row" style="justify-content:center">${e.spent.map((t) => obolHTML(t)).join('')}</div>` +
      `<div class="pc-title">${esc(RECIPE_BY_ID[e.recipe]?.name ?? RECIPE_BY_ID[e.recipe]?.text ?? '')}</div><div class="pc-sub">${esc(e.text)}.</div>`;
  } else if (c.kind === 'equipment') {
    const card = EQUIPMENT_BY_ID[c.e.id];
    html = `<div class="pc-kind">${esc(c.e.player?.name ?? '')} found equipment</div><div class="pc-title">${esc(card?.name ?? '')}</div>` +
      (card ? abilitiesHTML(card) : '');
    stay = true;
  } else if (c.kind === 'event') {
    const card = eventCard(c.e.id);
    const mindset = card?.category === 'mindset';
    html = `<div class="pc-kind">${mindset ? `${esc(c.e.player?.name ?? '')}'s new Mindset` : `Event · ${esc(EVENT_CATEGORIES[card?.category]?.label ?? '')}`}</div><div class="pc-title">${esc(card?.name ?? '')}</div>` +
      `<div class="pc-sub">${esc(play.midnight() && card?.afterMidnight ? card.afterMidnight : card?.text ?? '')}</div>` +
      `<div class="pc-note">${play.midnight() && card?.afterMidnight ? 'After midnight: the clock has stopped, so this is the card’s midnight version. ' : ''}${mindset ? 'Yours until another Mindset replaces it. Its effect is played at the table for now.' : 'Event effects are played at the table for now.'}</div>`;
    stay = true;
  } else if (c.kind === 'equipUse') {
    html = `<div class="pc-kind">${esc(c.e.player?.name ?? '')} uses ${esc(EQUIPMENT_BY_ID[c.e.item]?.name ?? '')}</div><div class="pc-title">${esc(c.e.ability)}</div>` +
      `<div class="pc-sub">${esc(c.e.text.replace(/^[^:]*: [^.(]*(\([^)]*\))?( on [^.]*)?\. /, ''))}</div>`;
  } else if (c.kind === 'escaped') {
    const e = c.e;
    html = `<div class="pc-kind">Escaped</div><div class="pc-glyph">🚐</div><div class="pc-title">${esc(e.player?.name ?? '')} is out</div>` +
      `<div class="pc-sub">${e.first ? 'The team has won. Play on until everyone has escaped or fallen.' : 'Safe across the river.'}</div>`;
  } else if (c.kind === 'won') {
    const st = play.session.state;
    const escaped = st?.players.filter((p) => p.escaped) ?? [];
    html = escaped.length
      ? `<div class="pc-kind">Dawn, at last</div><div class="pc-glyph">☀</div><div class="pc-title">They got away</div><div class="pc-sub">${esc(escaped.map((p) => p.name).join(', '))} escaped. The investigators win.</div>`
      : '<div class="pc-kind">Dawn, at last</div><div class="pc-glyph">☀</div><div class="pc-title">The objective is achieved</div><div class="pc-sub">The investigators survive the night.</div>';
    stay = true;
  } else if (c.kind === 'over' && play.session.state?.lostInNight) {
    html = '<div class="pc-kind">The night wins</div><div class="pc-glyph">☾</div><div class="pc-title">Lost in the night</div>' +
      '<div class="pc-sub">24 turns after midnight the monster still stands. Dawn never comes: everyone loses. Restart to try again.</div>';
    stay = true;
  } else if (c.kind === 'over') {
    html = '<div class="pc-kind">The night wins</div><div class="pc-glyph">☠</div><div class="pc-title">Everyone is dead</div>' +
      '<div class="pc-sub">Restart to try again.</div>';
    stay = true;
  } else if (c.kind === 'named') {
    const name = MONSTER_BY_ID[c.monster]?.name ?? '';
    html = c.correct
      ? `<div class="pc-kind">Initiative!</div><div class="pc-glyph">☠</div><div class="pc-title">The ${esc(name)}</div>` +
        `<div class="pc-sub">The signs fit. Where it will rise is marked on the map. ${play.session?.state?.mystery?.identified ? 'All the evidence is in: its objectives are marked, and at the start of a turn you can skip to midnight.' : 'Its objectives appear with all the evidence, or at midnight.'}</div>`
      : `<div class="pc-kind">Named: the ${esc(name)}</div><div class="pc-glyph">✗</div><div class="pc-title">The signs don't fit</div>` +
        `<div class="pc-sub">No Initiative this time. Keep gathering evidence: you'll know at midnight.</div>`;
    stay = true;
  } else if (c.kind === 'monster') {
    const m = MONSTER_BY_ID[c.monster];
    card.classList.add('monster');
    html = `<div class="pc-kind" style="text-align:center">${c.identified ? 'All the evidence is in · its objectives are marked' : 'Midnight · it\'s here'}</div><div class="pc-title">The ${esc(m.name)}</div>` +
      `<div class="pc-stars" title="Difficulty ${starLabel(m.stars ?? 1)}">${starsText(m.stars ?? 1)}</div>` +
      (c.correct ? '<div class="pc-sub" style="text-align:center">You named it right</div>' : '') +
      guideDetails(m, currentFound(), true, { reveal: true });
    stay = true;
  }
  card.innerHTML = html;
  $('#cardPop').hidden = false;
  clearTimeout(cardTimer);
  if (!stay) cardTimer = setTimeout(hideCard, cardQueue.length ? 2600 : 4200);
  const casebook = c.kind === 'observation' || c.kind === 'lair' || (c.kind === 'attack' && c.first);
  $('#cardPopHint').textContent = (casebook && !stay ? 'Tap to continue · added to the Casebook' : 'Tap to continue') +
    (cardQueue.length ? ` · ${cardQueue.length} more` : '');
}
// A small card or chip flies from a space on the board into a dock button, which pulses.
export function flyTo(cell, btnId, html, cls = '') {
  const btn = $(`#${btnId}`);
  const to = btn?.getBoundingClientRect();
  const from = cell === null || cell === undefined ? null : screenOf(cell);
  const pulse = () => { if (!btn) return; btn.classList.remove('got'); void btn.offsetWidth; btn.classList.add('got'); };
  if (!from || from.behind || !to) { pulse(); return; }
  const el = document.createElement('div');
  el.className = `found-fly ${cls}`;
  el.innerHTML = html;
  el.style.left = `${from.x}px`; el.style.top = `${from.y - 36}px`;
  document.body.append(el);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.classList.add('go');
    el.style.left = `${to.left + to.width / 2}px`; el.style.top = `${to.top + to.height / 2}px`;
  }));
  setTimeout(() => { el.remove(); pulse(); }, 750);
}
// A slim toast above the dock (tap: onTap). The latest one replaces the last.
let noticeTimer = 0;
export function notice(html, onTap = null, ms = 4200) {
  let t = $('#foundToast');
  if (!t) {
    t = document.createElement('button');
    t.id = 'foundToast'; t.type = 'button'; t.className = 'found-toast';
    document.body.append(t);
  }
  t.innerHTML = html;
  t.onclick = () => { t.hidden = true; onTap?.(); };
  t.hidden = false;
  t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { t.hidden = true; }, ms);
}
const chipOf = (pl) => `<span class="ft-chip" style="background:${pl?.colour ?? '#888'}">${esc(callName(play.state, pl))}</span>`;

// Equipment found: a small card flies from the finder's pawn into the Skills
// button, which pulses; a slim toast names it (tap it to look). No card to dismiss.
export function equipmentFound(e) {
  window.dispatchEvent(new CustomEvent('ui-sfx', { detail: { name: 'found' } }));
  const card = EQUIPMENT_BY_ID[e.id];
  const pl = e.player;
  // Two cards from one search: one line for both.
  const now = performance.now(), l = equipmentFound.last;
  const names = l && l.seat === pl?.seat && now - l.at < 900 ? [...l.names, card?.name ?? ''] : [card?.name ?? ''];
  equipmentFound.last = { seat: pl?.seat, at: now, names };
  const say = names.map((n) => `<b>${esc(n)}</b>`).join(' and ');
  document.querySelectorAll('.found-fly.equip').forEach((el) => { if (names.length > 1) el.remove(); });
  flyTo(pl?.pos, 'hudInv', names.map((n) => `<b>${esc(n)}</b>`).join('<br>'), 'equip');
  notice(`${chipOf(pl)} found ${say} <small>tap to look</small>`, () => openInventory(pl?.seat ?? play.state.cur, 'skills'));
}
// Evidence found (or the Lair at midnight, or the Attack card): it flies into the Case button.
export function evidenceFound(e) {
  const pl = e.player;
  const label = evidenceLabel(e.kind, e.code);
  const glyph = e.kind === 'attack' ? dmgIcon(e.code) : e.kind === 'lair' ? LAIR_GLYPH : OBS_GLYPH;
  flyTo(e.cell ?? pl?.pos, 'hudCase', `${glyph} <b>${esc(label)}</b>`, 'evidence');
  notice(`${e.midnight ? '<b>Midnight</b>: the Lair is' : `${chipOf(pl)} found evidence:`} <b>${glyph} ${esc(label)}</b> <small>tap for the Casebook</small>`, () => openCasebook('case'));
}
// Alchemy: a toast (the board shows ✦ over whoever it was for).
export function crafted(e) {
  const r = RECIPE_BY_ID[e.recipe];
  notice(`${chipOf(e.player)} crafted ${e.spent.map((t) => obolHTML(t)).join('')} <b>${esc(r?.name ?? r?.text ?? '')}</b>`);
  if (/Equipment card/i.test(r?.text ?? '')) flyTo(e.player?.pos, 'hudInv', '<b>✦ Equipment</b>');
}

// Events: a banner at the top that fades by itself (tap to read it all, tap
// again to put it away). An Event with a choice shows only its choice card.
let bannerTimer = 0;
export function eventShown(e) {
  const st = play.session.state;
  if (st?.phase === 'eventing' && st.pendingEvent?.id === e.id) return;   // the choice card says it all
  const card = eventCard(e.id);
  if (!card) return;
  const mindset = card.category === 'mindset';
  const text = play.midnight() && card.afterMidnight ? card.afterMidnight : card.text;
  let b = $('#eventBanner');
  if (!b) {
    b = document.createElement('button');
    b.id = 'eventBanner'; b.type = 'button'; b.className = 'event-banner';
    document.body.append(b);
  }
  b.innerHTML = `<span class="eb-kind">${chipOf(e.player)} ${mindset ? 'new Mindset' : (card.category === 'event' ? 'Event' : `Event · ${esc(EVENT_CATEGORIES[card.category]?.label ?? '')}`)}</span>` +
    `<b class="eb-title">${esc(card.name)}</b><span class="eb-text">${esc(text)}</span>` +
    `<small class="eb-more">${mindset ? 'Yours until another Mindset replaces it. ' : ''}tap to read</small>`;
  b.classList.remove('open', 'show'); void b.offsetWidth; b.classList.add('show');
  b.hidden = false;
  const hideLater = (ms) => { clearTimeout(bannerTimer); bannerTimer = setTimeout(() => { b.hidden = true; }, ms); };
  b.onclick = () => {
    if (b.classList.toggle('open')) { clearTimeout(bannerTimer); b.querySelector('.eb-more').textContent = 'tap to close'; }
    else b.hidden = true;
  };
  hideLater(6500);
}
export function hideCard() {
  $('#cardPop').hidden = true;
  clearTimeout(cardTimer);
  if (cardQueue.length) setTimeout(() => showCardNow(cardQueue.shift()), 120);
  else { renderEventChoice(); renderSacrifice(); } // a pending choice comes up once its card is read
}

// What's been found, in the shape matchesEvidence wants.
export function currentFound() {
  const my = play.state.mystery;
  return foundOf(my);
}
export function markCaseNew() { $('#caseBadge').hidden = !$('#casebook').hidden ? true : false; }
export function openCasebook(tab) {
  if (tab) caseUI.tab = tab;
  $('#caseBadge').hidden = true;
  renderCasebook();
  showSheet('casebook');
}
export function closeCasebook() { hideSheet('casebook'); }

export function renderCasebook() {
  document.querySelectorAll('[data-ctab]').forEach((b) => b.classList.toggle('on', b.dataset.ctab === caseUI.tab));
  $('#caseTitle').textContent = caseUI.tab === 'case' ? 'Casebook' : 'Field Guide';
  const body = $('#caseBody');
  const my = play.state.mystery;
  if (!my) {
    body.innerHTML = '<p class="case-note">No mystery in this game. Choose <b>Mystery</b> under Game settings → Monster.</p>';
    return;
  }
  const scroll = body.scrollTop;
  body.innerHTML = caseUI.tab === 'case' ? casebookHTML(my) : fieldGuideHTML(my);
  body.scrollTop = scroll;
  body.querySelectorAll('[data-goto]').forEach((el) => el.addEventListener('click', () => {
    closeCasebook();
    const i = Number(el.dataset.goto);
    const { x, y } = grid.coords(i);
    const p = cellToWorld(x, y);
    const offset = camera.position.clone().sub(controls.target);
    __set_camTween({ t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos: p.clone().add(offset), toTarget: p });
  }));
  body.querySelector('#openGuide')?.addEventListener('click', () => { caseUI.tab = 'guide'; renderCasebook(); });
  body.querySelector('#objDone')?.addEventListener('click', (ev) => {
    if (!ev.currentTarget.dataset.confirm) { ev.currentTarget.dataset.confirm = '1'; ev.currentTarget.textContent = 'Tap again to confirm'; return; }
    play.session.dispatch({ type: 'objective', seat: play.state.cur });
    renderCasebook();
  });
  body.querySelector('#skipMidnight')?.addEventListener('click', (ev) => {
    if (!ev.currentTarget.dataset.confirm) { ev.currentTarget.dataset.confirm = '1'; ev.currentTarget.textContent = 'Tap again: skip to midnight'; return; }
    const r = play.session.dispatch({ type: 'midnight', seat: play.session.state.cur });
    if (!r.ok) toast(r.error ?? 'Not right now.');
    else closeCasebook();
  });
  body.querySelector('#guideAll')?.addEventListener('change', (e) => { caseUI.showAll = e.target.checked; renderCasebook(); });
  // Naming: tap, then tap again to confirm (the team gets one try). Not a
  // browser confirm(): sandboxed pages (the published one) block it, and it
  // answers "no" without showing anything.
  body.querySelectorAll('[data-name]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    const id = b.dataset.name;
    if (!b.dataset.confirm) {
      b.dataset.confirm = '1';
      b.innerHTML = `Tap again: name the ${esc(MONSTER_BY_ID[id].name)}<small>One try before midnight. Right, and you earn Initiative.</small>`;
      return;
    }
    const r = play.session.dispatch({ type: 'name', monster: id, seat: play.session.state.cur });
    if (r.ok) closeCasebook();
    else toast(r.error === 'already named' ? 'The team has already named it.' : r.error ?? 'It can’t be named right now.');
  }));
}

// All the evidence is in before midnight: the team can skip ahead to it.
function skipHTML(my) {
  const st = play.session.state;
  if (!my.identified || st.midnightDone) return '';
  const bot = !!st.players[st.cur]?.bot;
  const why = bot ? 'on your own turn' : canSkipToMidnight(st);
  return `<div class="case-skip"><p class="case-note">You know what hunts you. Waiting for midnight gains nothing more: skip ahead, and it rises now.</p>` +
    `<button type="button" class="ink" id="skipMidnight"${why ? ' disabled' : ''}>🕛 Skip to midnight</button>` +
    (why ? `<small class="sk-why">${esc(why[0].toUpperCase() + why.slice(1))}</small>` : '') + '</div>';
}

export function casebookHTML(my) {
  const slot = (kind, f, label, wide = false) => (f
    ? `<button type="button" class="case-slot filled${wide ? ' wide' : ''}${kind === 'attack' ? ` attack-${f.code}` : ''}" data-goto="${f.shown ?? f.cell}" title="Show where it is">` +
      `<span class="cs-kind">${label}</span><span class="cs-name${kind === 'attack' ? ` dmg-${f.code}` : ''}">${kind === 'attack' ? `${dmgIcon(f.code)} ` : ''}${esc(evidenceLabel(kind, f.code))}</span>` +
      (kind === 'observation' && OBSERVATIONS[f.code]?.text ? `<span class="cs-text">${esc(OBSERVATIONS[f.code].text)}</span>` : '') +
      `<span class="cs-where">${esc(f.seat === null ? 'Revealed at midnight' : play.state.players[f.seat]?.name ?? '')} · ${f.shown >= 0 && f.shown !== f.cell
        ? `found at ${placeLabel(f.cell)}, the trail leads to ${placeLabel(f.shown)}` : placeLabel(f.cell)} · ${esc(f.time)}</span></button>`
    : `<div class="case-slot empty${wide ? ' wide' : ''}"><span class="cs-kind">${label}</span><span class="cs-name">?</span>` +
      `<span class="cs-where">${kind === 'attack' ? 'Revealed when it attacks someone' : 'Turn over an Evidence card'}</span></div>`);
  const obs = my.found.filter((f) => f.kind === 'observation');
  const lair = my.found.find((f) => f.kind === 'lair');
  const pool = my.pool.map((id) => MONSTER_BY_ID[id]);
  const fits = pool.filter((c) => matchesEvidence(c, currentFound()));
  const guess = my.guess ? MONSTER_BY_ID[my.guess.id]?.name : null;
  const status = my.revealed
    ? `It's the <b>${esc(MONSTER_BY_ID[my.monster]?.name ?? '')}</b>.${guess ? ` You named the ${esc(guess)}${my.guess.correct ? ', and you were right.' : '.'}` : ''}`
    : guess
      ? (my.guess.correct ? `You named the <b>${esc(guess)}</b>. <b>Initiative:</b> its spawn point is marked ☠.` : `You named the <b>${esc(guess)}</b>, but the signs didn't fit.`)
      : 'Name the monster from the Field Guide before midnight to earn <b>Initiative</b> (one try).';
  return `<div class="case-slots">` +
    slot('attack', my.attack, 'Attack', true) +
    [0, 1, 2].map((k) => slot('observation', obs[k], `Observation ${k + 1}`)).join('') +
    slot('lair', lair, 'Lair') +
    `</div>` +
    attacksSeenHTML(my) +
    `<p class="case-note">${fits.length === 1 ? 'Only <b>one</b> monster fits' : `<b>${fits.length}</b> of ${pool.length} monsters fit`} the evidence so far.</p>` +
    `<p class="case-note">${status}</p>` +
    skipHTML(my) +
    objectiveHTML(my) +
    mapEffectsHTML() +
    `<div class="case-actions"><button type="button" class="ink" id="openGuide">Open the Field Guide</button></div>`;
}

// A monster card as players read it (Field Guide, and the card when it is
// revealed): health, toughness and action dice up top; traits, weak to,
// immune to; its constant rules; each ability with the die faces that call it
// and its damage type; the weakness track as steps; the objective; and (in the
// Field Guide) its evidence, lit where it matches. Wording and icons come from
// cards/monsterText.js. `reveal`: its difficulty stars show too.
const MI = {
  move: '<span class="mi mi-move" title="Moves (spaces)">👣</span>',
  heal: '<span class="mi mi-heal" title="Heals">✚</span>',
  exhaust: '<span class="mi mi-ex" title="Exhausted: gone for the rest of the game">⛓ exhaust</span>',
  area: '<span class="mi mi-area" title="Everyone within reach">◎</span>',
  round: '<span class="mi mi-round" title="One round">⌛ 1 round</span>',
};
export function monsterText(text) {
  const sites = [];
  // Sites first, as placeholders without digits (so numbers bolding skips them).
  let t = esc(text).replace(/\{(\d+)\}/g, (_, n) => { sites.push(n); return `\u0001${String.fromCharCode(97 + sites.length - 1)}\u0002`; });
  t = t.replace(/(−?\+?\d+)/g, '<b class="mn">$1</b>');
  t = t.replace(/\{(move|heal|exhaust|area|round)\}/g, (_, k) => MI[k]);
  t = t.replace(/\{([PMS])\}/g, (_, k) => dmgIcon(k));
  t = t.replace(/🎲/g, '<span class="mi mi-die" title="One die">🎲</span>');
  return t.replace(/\u0001([a-z])\u0002/g, (_, c) => { const n = sites[c.charCodeAt(0) - 97]; return `<span class="mi-site" title="Site {${n}} on the map">${n}</span>`; });
}
export function guideDetails(c, found, open, { reveal = false } = {}) {
  const tx = MONSTER_TEXT[c.id] ?? {};
  const hitObs = new Set(found.cards.filter((f) => f.kind === 'observation').map((f) => f.code));
  const hitLair = found.cards.find((f) => f.kind === 'lair')?.code;
  const chip = (text, cls, title = '') => `<span class="ge-chip ${cls}"${title ? ` title="${esc(title)}"` : ''}>${text}</span>`;
  const ev = c.evidence;
  const evChips = [
    chip(`${dmgIcon(ev.attack)} ${esc(ATTACK_TYPES[ev.attack].label)} attack`, `atk-${ev.attack}${found.attack === ev.attack ? ' hit' : ''}`),
    ...ev.observations.map((o) => chip(esc(OBSERVATIONS[o].label), hitObs.has(o) ? 'hit' : '')),
    chip(`⚰ ${esc(LAIRS[ev.lair].label)}`, `lair${hitLair === ev.lair ? ' hit' : ''}`),
    // The Attack tiers its strength can bring (attackTiers.js): how a family's members are told apart.
    // With how many of each its bag holds at this game's Attack total: a count past it rules the monster out.
    chip(`Attacks: ${(() => { const bag = splitAttacks(c.stars, found.attackTotal ?? 7); return TIERS.filter((t) => bag[t] > 0).map((t) => `${esc(TIER_INFO[t].short)} ${bag[t]}`).join(' · '); })()}`,
      `tiers${(found.tiers ?? []).length ? ' hit' : ''}`),
  ].join('');
  const stat = (v) => (v === null || v === undefined ? '∞' : v);
  // One chip for all it's weak to, one for all it's immune to.
  const kinds = (list, cls, word) => (list.length ? chip(`${word} ${list.map((k) => `${DAMAGE_KINDS[k].icon} ${esc(DAMAGE_KINDS[k].label)}`).join(' · ')}`, cls) : '');
  const roll = (r) => (r === 'Persistent' ? 'Always' : String(r).replace('-', '–'));
  const abil = c.abilities.map((a) => {
    const t = kindType(a.kind);
    if (tx.abilityRows) return `<div class="mc-ab mc-ab-row k-${t ?? 'none'}"><span class="mc-roll">${roll(a.roll)}</span>` +
      `<b class="mc-ab-name">${t ? dmgIcon(t) : ''} ${monsterText(tx.says?.[a.name] ?? a.name)}</b></div>`;
    return `<div class="mc-ab k-${t ?? 'none'}"><span class="mc-roll${a.roll === 'Persistent' ? ' always' : ''}" title="${a.roll === 'Persistent' ? 'Always in effect' : `Its action die rolls ${roll(a.roll)}`}">${roll(a.roll)}</span>` +
      `<div class="mc-ab-body"><b class="mc-ab-name">${t ? dmgIcon(t) : '<span class="mc-none">◇</span>'} ${esc(a.name)}</b>` +
      `<span class="mc-ab-text">${monsterText(tx.says?.[a.name] ?? a.text)}</span></div></div>`;
  }).join('');
  const weak = c.weakness.map((k) => `${DAMAGE_KINDS[k].icon} ${esc(DAMAGE_KINDS[k].label)}`).join(' or ');
  const trackText = (w, k) => tx.track?.[k] ?? w.text;
  const short = c.weaknessTrack.length && c.weaknessTrack.every((w, k) => trackText(w, k).length <= 22);
  const track = short ? `<div class="mc-track mc-track-row"><span class="mc-label">Weakness track · hits with ${weak}</span><ol>${c.weaknessTrack.map((w, k) =>
    `<li><span class="mc-hits">${w.hits === null ? '∞' : w.hits}</span><span>${monsterText(trackText(w, k))}</span></li>`).join('')}</ol></div>`
    : c.weaknessTrack.length ? `<div class="mc-track"><span class="mc-label">Weakness track · hits with ${weak}</span><ol>${c.weaknessTrack.map((w, k) =>
    `<li><span class="mc-hits" title="${w.hits === null ? 'Any time' : `After ${w.hits} hit${w.hits === 1 ? '' : 's'}`}">${w.hits === null ? '∞' : w.hits}</span><span>${monsterText(tx.track?.[k] ?? w.text)}</span></li>`).join('')}</ol></div>` : '';
  // Constant rules: loose lines as a list; { h, items } as labelled blocks; solo rules
  // (on the reveal, only when playing solo; in the guide, folded away).
  const rules = (tx.rules ?? [c.note]).filter(Boolean);
  const li = (r) => `<li>${monsterText(r)}</li>`;
  let rulesHTML = '';
  for (let k = 0; k < rules.length;) {
    if (typeof rules[k] === 'string') {
      const run = [];
      while (k < rules.length && typeof rules[k] === 'string') run.push(rules[k++]);
      rulesHTML += `<ul class="mc-rules">${run.map(li).join('')}</ul>`;
    } else { const b = rules[k++]; rulesHTML += `<div class="mc-block"><span class="mc-label">${esc(b.h)}</span><ul class="mc-rules">${b.items.map(li).join('')}</ul></div>`; }
  }
  if (tx.solo) {
    const solo = (play.state?.config?.players ?? play.state?.players?.length) === 1;
    const list = `<ul class="mc-rules">${tx.solo.map(li).join('')}</ul>`;
    if (!reveal) rulesHTML += `<details class="mc-block mc-solo"><summary class="mc-label">Playing solo</summary>${list}</details>`;
    else if (solo) rulesHTML += `<div class="mc-block mc-solo"><span class="mc-label">Playing solo</span>${list}</div>`;
  }
  return `<div class="ge-body mc">` +
    `<div class="mc-stats">` +
      `<span class="mc-stat" title="Health"><i>♥</i>${stat(c.hp)}<small>health</small></span>` +
      `<span class="mc-stat" title="Toughness: damage up to this much doesn’t get through"><i>⛨</i>${stat(c.toughness)}<small>tough</small></span>` +
      `<span class="mc-stat" title="Action dice it rolls each round"><i>🎲</i>${c.badge}<small>actions</small></span>` +
    `</div>` +
    `<p class="mc-goal"><span class="mc-label">Objective</span>${monsterText(tx.goal ?? c.objective)}</p>` +
    `<div class="ge-chips">${c.traits.map((t) => chip(esc(t), 'trait')).join('')}${kinds(c.weakness, 'weak', 'Weak:')}${kinds(c.immune, 'imm', 'Immune:')}</div>` +
    rulesHTML +
    `<div class="mc-abils${tx.abilityRows ? ' rows' : ''}">${abil}${tx.abilityNote ? `<p class="mc-ab-note">${monsterText(tx.abilityNote)}</p>` : ''}</div>` +
    track +
    (reveal ? '' : `<div class="mc-ev"><span class="mc-label">Evidence</span><div class="ge-chips">${evChips}</div></div>`) +
    `</div>`;
}

export function fieldGuideHTML(my) {
  const found = currentFound();
  const pool = my.pool.map((id) => MONSTER_BY_ID[id]).sort((a, b) => a.name.localeCompare(b.name));
  const fits = pool.filter((c) => matchesEvidence(c, found));
  const out = pool.filter((c) => !fits.includes(c));
  const canName = !my.guess && !my.revealed && play.state.phase !== 'nostart';
  const nFound = found.cards.length + (found.attack ? 1 : 0);
  const entry = (c, ruledOut) => {
    const hits = (found.attack && c.evidence.attack === found.attack ? 1 : 0)
      + found.cards.filter((f) => (f.kind === 'lair' ? f.code === c.evidence.lair : c.evidence.observations.includes(f.code))).length;
    return `<details class="guide-entry${ruledOut ? ' out' : ''}"${fits.length <= 2 && !ruledOut ? ' open' : ''}>` +
      `<summary><span class="ge-name">${esc(c.name)}</span><span class="ge-traits">${esc(c.traits.join(', '))}</span>` +
      `<span class="ge-fit">${ruledOut ? 'ruled out' : nFound ? `fits ${hits}/${nFound}` : ''}</span></summary>` +
      guideDetails(c, found) +
      (!ruledOut && canName ? `<div class="case-actions"><button type="button" class="ink" data-name="${c.id}">Name the ${esc(c.name)}</button></div>` : '') +
      `</details>`;
  };
  return `<div class="guide-top"><span>${nFound ? `${fits.length} of ${pool.length} fit the evidence` : `${pool.length} monsters could be out there`}</span>` +
    `<label><input type="checkbox" id="guideAll"${caseUI.showAll ? ' checked' : ''} />Show ruled out</label></div>` +
    fits.map((c) => entry(c, false)).join('') +
    (out.length ? (caseUI.showAll ? `<p class="ge-out-head">Ruled out</p>${out.map((c) => entry(c, true)).join('')}`
      : `<p class="ge-out-head">${out.length} ruled out (tick “Show ruled out” to see them)</p>`) : '');
}

// --- Injuries and the monster's declared action -----------------------------------
export function injuryPips(p) {
  const inj = p.injuries ?? { P: 0, M: 0, S: 0 };
  return ['P', 'M', 'S'].map((t) => `<span class="inj" style="--trk:${ATTACK_TYPES[t].colour};--trk-soft:${ATTACK_TYPES[t].soft}" title="${INJURY_TRACKS[t].label}: ${inj[t] ? INJURY_TRACKS[t].tiers[inj[t] - 1].name : 'unhurt'}">` +
    `${dmgIcon(t)}${[1, 2, 3].map((k) => `<i class="${inj[t] >= k ? `on${k}` : ''}"></i>`).join('')}</span>`).join('');
}
export function hitText(e) {
  const who = e.player?.name ?? '';
  const type = ATTACK_TYPES[e.attack].label;
  if (e.outcome === 'blocked') return `${who} blocks ${e.amount} ${type} damage (defense ${e.defense}).`;
  if (e.outcome === 'dying') return `${e.amount} ${type} damage against defense ${e.defense}. ${who} was at Death's Door: the Sacrificial Fetish could save them.`;
  if (e.outcome === 'killed') return `${e.amount} ${type} damage against defense ${e.defense}. ${who} was at Death's Door.`;
  // Spiritual damage tricks (equipment).
  if (e.outcome === 'healed') return `${e.amount} ${type} damage heals ${who} instead (Weeping Barrier).`;
  if (e.outcome === 'reflected') return `${e.amount} ${type} damage thrown back at the monster as Holy damage (Wrathful Penance).`;
  if (e.outcome === 'redirected') return `${e.amount} ${type} damage sent on by ${who}'s Spiritual Backlash.`;
  const tier = INJURY_TRACKS[e.attack].tiers[(e.tier ?? 1) - 1];
  return `${who} takes ${e.amount} ${type} damage against defense ${e.defense}: ${tier?.name}. ${tier?.text}.`;
}
// The monster whose actions are read out: with several about (the Twin Shades, a pack), the one after someone. And
// everyone any of them is after (one of them out of reach doesn't make it safe).
const acting = (s) => { const all = s.monsters.filter((m) => m.intents); return all.find((m) => m.danger?.length) ?? all[0] ?? null; };
const inDanger = (s) => [...new Set(s.monsters.flatMap((m) => (m.intents && m.danger) || []))].map((k) => callName(s, s.players[k])).filter(Boolean);
export function renderIntent() {
  const el = $('#intentBanner');
  const s = play.state;
  const mo = ui.tool === 'play' ? acting(s) : null;
  el.hidden = !mo;
  if (!mo) return;
  const name = monsterDef(mo.kind)?.label ?? 'The monster';
  const danger = inDanger(s);
  // Compact: just the action names; tap to expand into the card text.
  const acts = intentOpen
    ? mo.intents.map((i, n) => `<span class="act ${kindType(i.kind) ? `dmg-${kindType(i.kind)}` : ''}">${mo.intents.length > 1 ? `${n + 1}. ` : ''}🎲${i.roll} ${kindType(i.kind) ? dmgIcon(kindType(i.kind)) : ''}<b>${esc(i.name)}</b>` +
      `${i.ability >= 0 ? ` · ${esc(i.text)}` : ''}</span>`).join('')
    : ` <span class="acts">${mo.intents.map((i) => `<span class="${kindType(i.kind) ? `dmg-${kindType(i.kind)}` : ''}">🎲${i.roll} ${kindType(i.kind) ? dmgIcon(kindType(i.kind)) : ''}<b>${esc(i.name)}</b></span>`).join(' → ')}</span>`;
  if (!mo.intents.length) {
    // No action dice: say what it does all the time instead.
    const card = MONSTER_BY_ID[mo.kind];
    const constant = (card?.abilities ?? []).filter((a) => a.roll === 'Persistent').map((a) => `<b>${esc(a.name)}</b>: ${esc(a.text)}`).join('<br>');
    el.innerHTML = `<b>${esc(name)}</b> takes no actions; it is always at work.<br>${constant || (MONSTER_TEXT[mo.kind]?.rules ?? []).map(monsterText).join('<br>')}`;
    return;
  }
  // The Adze: who its swarms are after, and whether anyone stands guard.
  const victims = (s.npcs ?? []).map((v) => {
    const { x, y } = grid.coords(v.cell);
    const guarded = s.players.some((p) => !p.dead && (() => { const c = grid.coords(p.pos); return Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= 1; })());
    return `${v.alive ? '' : '☠ '}${esc(v.name)} (${cellLabel(x, y)}${v.alive ? (guarded ? ', guarded' : ', <span class="danger">unguarded</span>') : ''})`;
  });
  const victimLine = victims.length ? `<br><span class="muted">Victims:</span> ${victims.join(' · ')}` : '';
  el.innerHTML = `<b>${esc(name)}</b> rolled ${mo.intents.length === 1 ? '1 die' : `${mo.intents.length} dice`}:${acts}${victimLine}<br>` +
    (danger.length ? `<span class="danger">⚠ In danger: ${danger.join(', ')}</span>` : '<span class="muted">No one in reach, for now</span>') +
    ` <span class="muted">· acts at the end of the round · tap for ${intentOpen ? 'less' : 'details'}</span>`;
}
export let intentOpen = false;
// Tap the monster's actions (the banner, or the midnight tracker's actions line): open them into the card text
// and swing the camera to the monster; tap again for less.
export function toggleIntent() {
  const mo = acting(play.state);
  if (!mo) return;
  intentOpen = !intentOpen;
  renderIntent();
  renderMonsterTracker();
  if (!intentOpen) return;
  const { x, y } = grid.coords(mo.pos);
  const p = cellToWorld(x, y);
  const offset = camera.position.clone().sub(controls.target);
  __set_camTween({ t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos: p.clone().add(offset), toTarget: p });
}
// The monster's actions for the midnight tracker (monsterTracker.js): one compact line, or (open) a line per
// action with its card text; who is in danger. '' when no monster has rolled.
export function intentLine() {
  const s = play.state;
  const mo = ui.tool === 'play' ? acting(s) : null;
  if (!mo) return '';
  const danger = inDanger(s);
  let dz = danger.length ? `<span class="danger">⚠ ${esc(danger.join(', '))}</span>` : '<span class="muted">no one in reach</span>';
  if (!mo.intents.length) {
    const card = MONSTER_BY_ID[mo.kind];
    const constant = (card?.abilities ?? []).filter((a) => a.roll === 'Persistent').map((a) => `<b>${esc(a.name)}</b>${intentOpen ? `: ${esc(a.text)}` : ''}`).join(intentOpen ? '<br>' : ' · ');
    if (!constant) return intentOpen ? (MONSTER_TEXT[mo.kind]?.rules ?? []).map((r) => `<span class="act">${monsterText(r)}</span>`).join('') : '<span class="muted">No actions: it comes for the nearest investigator</span>';   // (the Shambler)
    return `<span class="muted">No actions, always at work:</span> ${constant}`;
  }
  const one = (i) => `<span class="${kindType(i.kind) ? `dmg-${kindType(i.kind)}` : ''}">🎲${i.roll} ${kindType(i.kind) ? dmgIcon(kindType(i.kind)) : ''}<b>${esc(i.name)}</b></span>`;
  // The Adze: who its swarms are after, and whether anyone stands guard.
  const victims = (s.npcs ?? []).map((v) => {
    const { x, y } = grid.coords(v.cell);
    const guarded = s.players.some((p) => !p.dead && (() => { const c = grid.coords(p.pos); return Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= 1; })());
    return `${v.alive ? '' : '☠ '}${esc(v.name)}${v.alive ? (guarded ? '' : ' <span class="danger">unguarded</span>') : ''}`;
  });
  // (Who's in danger first: on a phone the end of the line is cut off.)
  if (!intentOpen) return `${danger.length ? `${dz} · ` : ''}${mo.intents.map(one).join(' → ')}${danger.length ? '' : ` · ${dz}`}${victims.length ? ` · ${victims.join(', ')}` : ''}`;
  if (victims.length) dz += ` · <span class="muted">Victims:</span> ${victims.join(' · ')}`;
  return mo.intents.map((i, n) => `<span class="act">${mo.intents.length > 1 ? `${n + 1}. ` : ''}${one(i)}${i.ability >= 0 ? ` · ${esc(i.text)}` : ''}</span>`).join('') +
    `<span class="act">${dz} <span class="muted">· acts at the end of the round</span></span>`;
}
export const anyCoin = () => '<span class="obol obol-any" aria-label="any colour"><span>any</span></span>';
export function obolcraftHTML(pl) {
  const s = play.state;
  const obols = pl.inventory.obolcraft;
  const counts = obolCounts(pl);
  const mine = s.players[s.cur] === pl;
  const canAct = mine && ['idle', 'slotting', 'choosing', 'asking'].includes(s.phase); // before rolling or at any stop
  const summary = `<div class="inv-summary">${OBOL_TYPES.map((t) =>
    `<span class="obol-count${counts[t] ? '' : ' zero'}">${obolHTML(t)}${OBOLS[t].label} ${counts[t]}</span>`).join('')}</div>`;
  // Recipes you can craft now come first; the rest say what's missing. (Those they don't know and the
  // Apothecary's staff don't teach, or above their own Alchemy, aren't listed.)
  const whyOf = (r) => craftBlocked(play.session.state ?? s, pl, r, play.board); // the game state itself: it holds the decks
  const recipes = RECIPES.filter((r) => recipeKnown(play.session.state, r, pl)).sort((x, y) => (whyOf(x) ? 1 : 0) - (whyOf(y) ? 1 : 0)).map((r) => {
    const why = whyOf(r);
    // Which named colours are short, to dim them.
    const have = { ...counts };
    const rr = recipeFor(pl, r, play.session.state ?? s);   // (the TOC's Alchemy discount; Numb)
    const cost = rr.cost.map((c) => {
      if (c === ANY) return anyCoin();
      const ok = (have[c] ?? 0) > 0;
      if (ok) have[c]--;
      return obolHTML(c).replace('class="obol ', `class="obol ${ok ? '' : 'short '}`);
    }).join('');
    const open = craftUI.recipe === r.id;
    return `<div class="recipe${why ? '' : ' ready'}"><div class="cost">${cost}</div>` +
      `<button type="button" data-recipe="${r.id}" ${why || !canAct ? 'disabled' : ''}>${open ? 'Cancel' : 'Craft'}</button>` +
      `<p>${r.name ? `<b>${esc(r.name)}</b>${r.grade ? ` <span class="rc-grade">⚗ ${r.grade}${ownRecipes(play.session.state, pl)?.includes(r.id) === false ? ' · from the Apothecary' : ''}</span>` : ''} ` : ''}${esc(r.text)}${rr.quality ? ` (+${rr.quality}: the TOC’s Alchemy)` : ''}</p>${why ? `<small>${esc(why)}</small>` : ''}</div>` + (open ? paySheetHTML(pl, r) : '');
  }).join('');
  const note = !mine ? `<p class="inv-empty" style="padding:8px 2px">Only ${esc(pl.name)} can craft with these, on their turn.</p>`
    : !canAct ? '<p class="inv-empty" style="padding:8px 2px">Craft on your turn, before or between moves.</p>' : '';
  const list = obols.length ? '' : `<p class="inv-empty" style="padding:8px 2px">${INVENTORY_TABS.obolcraft.empty}</p>`;
  return summary + list + `<div class="craft-head">Recipes · ⚫ = any colour</div>${note}<div class="craft-list">${recipes}</div>`;
}
export function paySheetHTML(pl, printed) {
  const r = recipeFor(pl, printed, play.session.state ?? play.state);   // (as the rules price it: the TOC's Alchemy; quirks: Numb pays a heal one Obol more)
  const obols = pl.inventory.obolcraft;
  const fits = payFits(r, obols, craftUI.pay);
  const dead = play.state.players.filter((p) => p.dead);
  return `<div class="pay-sheet"><span class="lbl">Pay with (tap to swap which Obols fill the any-colour slots):</span>` +
    `<div class="row">${obols.map((o, i) => `<button type="button" class="obol obol-${o.type}${craftUI.pay.includes(i) ? ' picked' : ''}" data-pay="${i}" aria-label="${OBOLS[o.type].label} Obol">` +
      `<svg viewBox="0 0 24 24">${OBOL_GLYPHS[o.type]}</svg></button>`).join('')}</div>` +
    (r.resurrect ? `<span class="lbl">Bring back:</span><div class="row pay-target">${dead.map((p) =>
      `<button type="button" data-target="${p.seat}" class="${craftUI.target === p.seat ? 'on' : ''}"><span class="chip" style="background:${p.colour};display:inline-block;width:10px;height:10px;border-radius:50%"></span> ${esc(p.name)}</button>`).join('')}</div>` : '') +
    (r.brew ? brewPickHTML(pl, r) : '') +
    `<div class="pay-actions"><button type="button" class="on" data-confirm ${fits && (!r.resurrect || craftUI.target !== null) && (!r.brew || brewReady(pl, r)) ? '' : 'disabled'}>` +
    `${fits ? `Spend ${r.cost.length} Obols` : `Pick ${r.cost.length} that fit`}</button></div></div>`;
}
// A brew's choices: who or what it is for, then what else it asks (the oil's element, the dice to roll again, the two
// tracks to heal).
function brewPickHTML(pl, r) {
  const st = play.session.state;
  const btn = (attr, on, label) => `<button type="button" ${attr} class="${on ? 'on' : ''}" aria-pressed="${!!on}">${label}</button>`;
  const row = (label, html) => `<span class="lbl">${label}</span><div class="row pay-target">${html}</div>`;
  const targets = brewTargets(st, play.board, pl, r.id);
  let out = targets ? row(targets[0]?.monster !== undefined ? 'At:' : 'For:', targets.map((t) => (t.monster !== undefined
    ? btn(`data-monster="${esc(t.monster)}"`, craftUI.monster === t.monster, esc(t.name))
    : btn(`data-target="${t.seat}"`, craftUI.target === t.seat, `<span class="chip" style="background:${st.players[t.seat].colour};display:inline-block;width:10px;height:10px;border-radius:50%"></span> ${esc(t.name)}`))).join('')) : '';
  if (r.id === 'weapon-oil') out += row('Counts as:', OIL_KINDS.map((k) => btn(`data-element="${k}"`, craftUI.element === k, `${DAMAGE_KINDS[k].icon} ${DAMAGE_KINDS[k].label}`)).join(''));
  if (r.id === 'second-wind' && craftUI.target === pl.seat && freeDice(st).length) {
    out += row('Take:', btn('data-mode="white"', craftUI.mode === 'white', 'A white die') + btn('data-mode="reroll"', craftUI.mode === 'reroll', 'Roll dice again'));
    if (craftUI.mode === 'reroll') out += row('Which dice:', freeDice(st).map((n) => btn(`data-die="${n}"`, craftUI.dice.includes(n), `🎲 ${st.pool[n].v}`)).join(''));
  }
  const hurt = r.id === 'field-surgery' && craftUI.target !== null ? hurtTracks(st.players[craftUI.target]) : [];
  if (hurt.length > 2) out += row('Heal two:', hurt.map((t) => btn(`data-track="${t}"`, craftUI.tracks.includes(t), `${dmgIcon(t)} ${INJURY_TRACKS[t].label}`)).join(''));
  return out;
}
function brewReady(pl, r) {
  const st = play.session.state, targets = brewTargets(st, play.board, pl, r.id);
  if (targets && !targets.some((t) => (t.monster !== undefined ? t.monster === craftUI.monster : t.seat === craftUI.target))) return false;
  if (r.id === 'weapon-oil') return !!craftUI.element;
  if (r.id === 'second-wind' && craftUI.target === pl.seat && craftUI.mode === 'reroll') return craftUI.dice.length > 0;
  if (r.id === 'field-surgery') return hurtTracks(st.players[craftUI.target]).length === 2 || craftUI.tracks.length === 2;
  return true;
}
// What a brew sends with its Obols.
const brewPay = (r) => ({
  ...(craftUI.monster !== null ? { monster: craftUI.monster } : {}),
  ...(r.id === 'weapon-oil' ? { element: craftUI.element } : {}),
  ...(r.id === 'second-wind' ? { mode: craftUI.mode, dice: [...craftUI.dice] } : {}),
  ...(r.id === 'field-surgery' && craftUI.tracks.length === 2 ? { tracks: [...craftUI.tracks] } : {}),
});
export function wireObolcraft(body, pl) {
  body.querySelectorAll('[data-recipe]').forEach((b) => b.addEventListener('click', () => {
    const r = RECIPE_BY_ID[b.dataset.recipe];
    if (craftUI.recipe === r.id) { craftUI.recipe = null; renderInventory(); return; }
    craftUI.recipe = r.id;
    craftUI.pay = payFor(pl, r, play.session.state) ?? [];
    const dead = play.state.players.filter((p) => p.dead);
    Object.assign(craftUI, NO_PICK, { dice: [], tracks: [] });
    craftUI.target = dead.length === 1 ? dead[0].seat : null;
    if (r.brew) {
      const t = brewTargets(play.session.state, play.board, pl, r.id) ?? [];
      const first = t.find((x) => x.seat === pl.seat) ?? t[0];
      craftUI.target = first?.seat ?? null;
      craftUI.monster = first?.monster ?? null;
    }
    renderInventory();
  }));
  body.querySelectorAll('[data-pay]').forEach((b) => b.addEventListener('click', () => {
    const i = Number(b.dataset.pay);
    const r = recipeFor(pl, RECIPE_BY_ID[craftUI.recipe], play.session.state);
    const at = craftUI.pay.indexOf(i);
    if (at >= 0) craftUI.pay.splice(at, 1);
    else {
      if (craftUI.pay.length >= r.cost.length) craftUI.pay.pop(); // swap out the last pick
      craftUI.pay.push(i);
    }
    renderInventory();
  }));
  body.querySelectorAll('[data-target]').forEach((b) => b.addEventListener('click', () => { craftUI.target = Number(b.dataset.target); craftUI.mode = 'white'; craftUI.dice = []; craftUI.tracks = []; renderInventory(); }));
  const choose = (attr, f) => body.querySelectorAll(`[data-${attr}]`).forEach((b) => b.addEventListener('click', () => { f(b.dataset[attr]); renderInventory(); }));
  const flip = (list, x, most) => { const k = list.indexOf(x); if (k >= 0) list.splice(k, 1); else { if (list.length >= most) list.shift(); list.push(x); } };
  choose('monster', (v) => { craftUI.monster = play.session.state.monsters.find((m) => String(m.id) === v)?.id ?? null; });
  choose('element', (v) => { craftUI.element = v; });
  choose('mode', (v) => { craftUI.mode = v; craftUI.dice = v === 'reroll' ? freeDice(play.session.state) : []; });
  choose('die', (v) => flip(craftUI.dice, Number(v), 99));
  choose('track', (v) => flip(craftUI.tracks, v, 2));
  body.querySelector('[data-confirm]')?.addEventListener('click', () => {
    const r = play.session.dispatch({ type: 'craft', recipe: craftUI.recipe, pay: [...craftUI.pay], target: craftUI.target ?? undefined, ...(RECIPE_BY_ID[craftUI.recipe].brew ? brewPay(RECIPE_BY_ID[craftUI.recipe]) : {}), seat: play.state.cur });
    if (!r.ok) toast(r.error ? `${r.error[0].toUpperCase()}${r.error.slice(1)}.` : 'That can’t be crafted now.');
  });
}
// Hand over: on your turn, one Equipment card or one Obol a turn to a teammate on your space
// (rules.js 'give'). `kind`: 'equipment' (the Skills tab) or 'obol' (the Alchemy tab).
function handOverHTML(pl, kind) {
  const s = play.session.state;
  if (pl.seat !== s.cur || !['idle', 'slotting', 'choosing', 'asking'].includes(s.phase)) return '';
  const mates = s.players.filter((p) => p !== pl && !p.dead && !p.escaped && p.pos === pl.pos);
  const list = kind === 'equipment' ? pl.inventory.equipment : pl.inventory.obolcraft;
  if (!mates.length || !list.length) return '';
  const used = s.handedOver === `${s.round}:${s.cur}`;
  const rows = list.map((x, i) => {
    const name = kind === 'equipment' ? esc(EQUIPMENT_BY_ID[x.id]?.name ?? x.label ?? 'Item') : `${obolHTML(x.type)} ${esc(OBOLS[x.type]?.label ?? x.type)}`;
    return `<div class="ho-row"><span>${name}</span>${mates.map((m) =>
      `<button type="button" data-give='${JSON.stringify({ [kind === 'equipment' ? 'item' : 'obol']: i, to: m.seat })}' ${used ? 'disabled' : ''}>` +
      `→ <span class="chip" style="background:${m.colour}"></span>${esc(m.name)}</button>`).join('')}</div>`;
  }).join('');
  return `<details class="hand-over"${used ? '' : ' open'}><summary>Hand over${used ? ' (done this turn)' : ` to ${mates.map((m) => esc(m.name)).join(' or ')}`}</summary>` +
    `<p class="ho-note">Once a turn, free: one ${kind === 'equipment' ? 'card' : 'Obol'} to a teammate on your space.</p>${rows}</details>`;
}
// Survivors in tow (game/rescue.js): who follows this investigator, and handing them to a teammate on the space.
function towHTML(pl) {
  const s = play.session.state;
  const tow = (s.rescues ?? []).filter((r) => r.status === 'following' && r.seat === pl.seat);
  if (!tow.length) return '';
  const can = pl.seat === s.cur && ['idle', 'slotting', 'choosing', 'asking'].includes(s.phase);
  const mates = can ? s.players.filter((p) => p !== pl && !p.dead && !p.escaped && p.pos === pl.pos) : [];
  const stash = can && canStash(s, pl);
  return `<details class="hand-over" open><summary>Survivors with ${esc(pl.name)}</summary>` +
    `<p class="ho-note">Get them within ${runRange(s, pl)} spaces of the van (or a police cruiser), in sight of it, and they run for it; or inside a Safe House. A hit that gets through ${esc(pl.name)}’s defense kills them.</p>` +
    tow.map((r) => `<div class="ho-row"><span>${esc(r.name)}${r.count ? ` (${r.count})` : ''}${twistText(r) ? `<small class="ho-note"> · ${esc(twistText(r))}</small>` : ''}${r.known ? `<small class="ho-note"> · ${esc(readText(r))}</small>` : ''}</span>${mates.map((m) =>
      `<button type="button" data-pass='${JSON.stringify({ survivor: r.id, to: m.seat })}'>→ <span class="chip" style="background:${m.colour}"></span>${esc(m.name)}</button>`).join('')}` +
      `${stash ? `<button type="button" data-stash="${esc(r.id)}">Hide here</button>` : ''}</div>`).join('') +
    `</details>`;
}
// What a survivor does while in tow (rescue.js SURVIVOR_SPEC), in a few words.
function twistText(r) {
  const sp = specOf(r);
  const out = [];
  if (sp.noInvestigate) out.push('holds your hand: no investigating');
  if (sp.tough && !r.guardUsed) out.push('a hit kills him only on 1-3');
  if (sp.slow) out.push('stumbles: −1 movement');
  if (sp.prays) out.push('prays: Spiritual hits −1');
  if (sp.raves && !r.raved) out.push('raves at midnight');
  if (sp.medic && !r.healed) out.push('will heal you once');
  if (sp.possessed && !r.raved) out.push('possessed: a coin at midnight');
  if (sp.guard && !r.guardUsed) out.push('will stop one monster attack');
  if (sp.runs) out.push('may run off in the dark');
  if (r.stretcher) out.push('on the stretcher: −2 movement, spared one hit');
  return out.join('; ');
}
function wireHandOver(body) {
  body.querySelectorAll('[data-pass]').forEach((b) => { b.onclick = () => {
    const r = play.session.dispatch({ type: 'passSurvivor', ...JSON.parse(b.dataset.pass), seat: play.session.state.cur });
    if (!r.ok) b.textContent = r.error; else renderInventory();
  }; });
  body.querySelectorAll('[data-stash]').forEach((b) => { b.onclick = () => {
    const r = play.session.dispatch({ type: 'stashSurvivor', survivor: b.dataset.stash, seat: play.session.state.cur });
    if (!r.ok) b.textContent = r.error; else renderInventory();
  }; });
  body.querySelectorAll('[data-give]').forEach((b) => { b.onclick = () => {
    const r = play.session.dispatch({ type: 'give', ...JSON.parse(b.dataset.give), seat: play.session.state.cur });
    if (!r.ok) b.textContent = r.error; else renderInventory();
  }; });
}
// The Skills sheet: a player's Equipment skills and their Alchemy, in tabs.
const SKILL_TABS = { skills: 'Skills', obolcraft: 'Alchemy' };
export function renderInventory() {
  const s = play.state;
  const pl = s.players[inv.player] ?? s.players[0];
  if (!pl) return;
  const ms = pl.mindset ? eventCard(pl.mindset) : null;
  $('#invTitle').textContent = `${s.players.length > 1 ? `${pl.name}’s skills` : 'Skills'}${ms ? ` · ${ms.name}` : ''}`;
  $('#invTitle').title = ms ? `Mindset: ${ms.text}` : '';
  const host = $('#invPlayers');
  host.hidden = s.players.length < 2;
  host.innerHTML = s.players.map((p, k) =>
    `<button type="button" role="tab" data-k="${k}" class="${k === inv.player ? 'on' : ''}" aria-selected="${k === inv.player}">` +
    `<span class="chip" style="background:${p.colour}"></span>${p.name}</button>`).join('');
  host.querySelectorAll('button').forEach((b) => { b.onclick = () => { inv.player = Number(b.dataset.k); useUI.item = null; renderInventory(); }; });
  if (!SKILL_TABS[inv.tab]) inv.tab = 'skills';
  const ready = skillsOf(pl).filter((e) => e.status === 'now' && !e.guard && e.item !== 'answer').length;
  const tabs = $('#invTabs');
  tabs.innerHTML = Object.entries(SKILL_TABS).map(([id, label]) =>
    `<button type="button" role="tab" data-tab="${id}" class="${id === inv.tab ? 'on' : ''}" aria-selected="${id === inv.tab}">` +
    `${label}<span class="n${id === 'skills' && ready ? ' go' : ''}">${id === 'skills' ? (ready ? `${ready} ready` : pl.inventory.equipment.length) : pl.inventory.obolcraft.length}</span></button>`).join('');
  tabs.querySelectorAll('button').forEach((b) => { b.onclick = () => { inv.tab = b.dataset.tab; useUI.item = null; renderInventory(); }; });
  renderInventoryTab(s, pl, $('#invBody'));
}
function renderInventoryTab(s, pl, body) {
  const items = pl.inventory.equipment;
  if (inv.tab === 'obolcraft') {
    body.innerHTML = obolcraftHTML(pl) + handOverHTML(pl, 'obol');
    wireObolcraft(body, pl);
    wireHandOver(body);
    return;
  }
  const mine = inv.player === s.cur && ['idle', 'slotting', 'choosing', 'asking'].includes(s.phase); // before rolling or at any stop
  const matTop = playerMat(pl);
  if (useUI.item === 'cosor' && mine) { renderStrikeSheet(body, pl); return; }
  if (useUI.item !== null && mine && items[useUI.item]) { renderUseSheet(body, pl, items); return; }
  useUI.item = null;
  const cosor = (pl.carry ?? []).some((c) => c.item === 'cosor' && c.blessed);
  if (!items.length && !cosor && !skillsOf(pl).length) {   // (empty hands can still pull a teammate free)
    body.innerHTML = matTop + `<p class="inv-empty">${INVENTORY_TABS.equipment.empty}</p>`;
    return;
  }
  const viewSeg = `<div class="seg skill-view" role="group" aria-label="Order">` +
    `<button type="button" data-view="ready" class="${inv.view === 'ready' ? 'on' : ''}">Ready first</button>` +
    `<button type="button" data-view="items" class="${inv.view === 'items' ? 'on' : ''}">By item</button></div>`;
  // (Weakness discards in both views: they used to show only in By item.)
  if (inv.view === 'ready') body.innerHTML = matTop + viewSeg + (mine ? discardHTML(pl) : '') + readySkillsHTML(pl) + towHTML(pl) + handOverHTML(pl, 'equipment');
  else {
    const status = statusByKey(pl);
    body.innerHTML = matTop + viewSeg + `<div class="eq-list">${items.map((e, i) => {
      const card = EQUIPMENT_BY_ID[e.id];
      return `<div class="eq-card rar"${rarStyle(card)}><b>${esc(e.label ?? card?.name ?? 'Item')}</b>${card ? abilitiesHTML(card, mine ? { item: e, i, status } : null, holderOf(pl), e.quality ?? 0) : ''}` +
        `${e.from ? `<small class="eq-from">From ${esc(e.from)}</small>` : ''}</div>`;
    }).join('')}${cosor ? `<div class="eq-card"><b>Blessed Cosor</b>${abilitiesHTML(COSOR_CARD, mine ? { item: { spent: [] }, i: 'cosor', status } : null)}<small class="eq-from">The Strigoi’s bane: sharpened and blessed</small></div>` : ''}</div>` + (mine ? discardHTML(pl) : '') + (mine ? '' : `<p class="inv-empty" style="padding:8px 4px">${inv.player === s.cur ? 'Equipment can be used during your turn: roll first if a skill needs dice.' : 'Only usable on this investigator’s own turn.'}</p>`) + towHTML(pl) + handOverHTML(pl, 'equipment');
  }
  wireHandOver(body);
  body.querySelectorAll('[data-view]').forEach((b) => { b.onclick = () => {
    inv.view = b.dataset.view;
    try { localStorage.setItem('minty-pickle.skillsView', inv.view); } catch { /* ignore */ }
    renderInventory();
  }; });
  body.querySelectorAll('[data-discard]').forEach((b) => { b.onclick = () => {
    if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Tap again to discard'; return; }
    const o = JSON.parse(b.dataset.discard);
    const r = play.session.dispatch({ type: 'discard', ...o, seat: s.cur });
    if (r.ok) closeInventory(); else { b.textContent = r.error; }
  }; });
  // Use: open the use sheet with the dice and target that work already picked.
  body.querySelectorAll('[data-use]').forEach((b) => { b.onclick = () => {
    const [i0, k0] = b.dataset.use.split(':');
    const st = statusByKey(pl).get(b.dataset.use);
    if (i0 !== 'cosor' && !/^\d+$/.test(i0)) {
      // Not an Equipment card's skill but one of the place or the monster (skills.js: forcing a door, pulling a teammate free
      // of the Kelpie, relighting a candle): its die is already chosen, nothing to pick. Any new one works here by itself.
      if (st?.guard && !b.dataset.anyway) { b.dataset.anyway = '1'; b.textContent = 'Use anyway'; toast(GUARD_NOTE); return; }
      launch(b, () => {
        const r = st?.action ? play.session.dispatch(st.action) : { ok: false, error: 'not right now' };
        if (r.ok) closeInventory();
        return r;
      }, (r) => { b.textContent = r.error; });
      return;
    }
    if (i0 === 'cosor') {
      Object.assign(useUI, { item: 'cosor', ability: 0, dice: st?.action ? [st.action.die] : [], target: null, error: '' });
      renderInventory();
      return;
    }
    const i = Number(i0), k = Number(k0);
    Object.assign(useUI, { item: i, ability: k, dice: [...(st?.action?.dice ?? [])], target: st?.action?.target ?? null, curse: null, error: '' });
    renderInventory();
  }; });
}
// Each skill's status, leaving alone the die Guarded keeps back (tapMove.js reserved).
const skillsOf = (pl) => { const st = play.session.state; return skillStatus(st, play.board, st.players[pl.seat], { reserve: pl.seat === st.cur ? reserved() : -1 }); };
const GUARD_NOTE = '🛡 This die is guarding you.';
// Each skill's status (src/game/skills.js), by "item:ability".
function statusByKey(pl) {
  return new Map(skillsOf(pl).map((e) => [`${e.item}:${e.ability}`, e]));
}
// Ready first: Use now, Almost, Not now, Automatic.
const GROUPS = [
  ['now', 'Use now'],
  ['almost', 'Almost'],
  ['not', 'Not now'],
  ['auto', 'Automatic'],
];
function readySkillsHTML(pl) {
  const st = play.session.state;
  const list = skillsOf(pl);
  return GROUPS.map(([g, label]) => {
    const rows = list.filter((e) => e.status === g);
    if (!rows.length) return '';
    return `<div class="sk-group sk-${g}"><b class="sk-head">${label}<span>${rows.length}</span></b><ul class="eq-abilities sk-list">${rows.map((e) => {
      const a = e.a ?? e.card.abilities[e.ability];
      const dice = e.action?.dice?.length ? ` · ${e.action.dice.map((n) => st.pool[n].v).join(' + ')}` : '';
      return abilityRow(a, `<small class="sk-from">${esc(e.card.name)}${g === 'now' ? dice : ''}</small>`,
        g === 'now' ? `<button type="button" class="eq-use go" data-use="${e.item}:${e.ability}">Use</button>` : '',
        e.guard ? '🛡 Needs the die that is guarding you' : e.why, holderOf(pl));
    }).join('')}</ul></div>`;
  }).join('') || `<p class="inv-empty">${INVENTORY_TABS.equipment.empty}</p>`;
}
export function openInventory(k = play.state.cur, tab = null) {
  if (k !== inv.player) useUI.item = null;
  inv.player = k;
  if (tab) inv.tab = tab;
  renderInventory();
  showSheet('inventory');
}
// The dock's Skills badge: how many skills the current player can use right now.
export function renderSkillBadge() {
  const st = play.session.state;
  const pl = st?.players?.[st.cur];
  const n = pl && play.state.phase !== 'nostart' ? skillsOf(pl).filter((e) => e.status === 'now' && !e.guard && e.item !== 'answer').length : 0;
  const b = $('#skillBadge');
  b.hidden = !n;
  b.textContent = n ? String(n) : '';
  $('#hudInv').setAttribute('aria-label', n ? `Skills: ${n} ready to use` : 'Skills');
}
export function closeInventory() { useUI.item = null; hideSheet('inventory'); }

// --- Team: everyone at a glance (playView renders the scoreboard and log into
// the sheet), and one player's injuries in full.
export function openTeam() {
  teamUI.player = play.state.cur;
  renderTeam();
  showSheet('teamSheet');
}
export function renderTeam() {
  const s = play.state;
  const k = teamUI.player ?? s.cur;
  const pl = s.players[k];
  document.querySelectorAll('#playBoard [data-inv]').forEach((r) => r.classList.toggle('picked', Number(r.dataset.inv) === k));
  if (!pl) { $('#teamDetail').innerHTML = ''; return; }
  const inj = pl.injuries ?? { P: 0, M: 0, S: 0 };
  $('#teamDetail').innerHTML = `<div class="team-who"><span class="chip" style="background:${pl.colour}"></span><b>${esc(pl.name)}</b>` +
    `<button type="button" class="team-skills">Skills ›</button></div>` + playerMat(pl, true) +
    `<div class="inj-list">${['P', 'M', 'S'].map((t) => `<div class="inj-track" style="--trk-soft:${ATTACK_TYPES[t].soft}"><b class="trk-head">${dmgIcon(t)} ${INJURY_TRACKS[t].label}</b>` +
      INJURY_TRACKS[t].tiers.map((tier, n) => `<div class="inj-tier${inj[t] > n ? ' has' : ''}"><span class="sw" style="background:${ATTACK_TYPES[t].colour};opacity:${[0.5, 0.75, 1][n]}"></span>` +
        `<span><b style="display:inline">${esc(tier.name)}</b> · ${esc(tier.text)}</span></div>`).join('') + '</div>').join('')}</div>` +
    `<p class="inv-empty" style="padding:8px 4px">${pl.dead ? `${esc(pl.name)} is dead.` : 'Tiers add up; each track is separate. Tier 3 on any track is Death’s Door.'}</p>`;
  $('#teamDetail').querySelector('.team-skills').onclick = () => openInventory(k, 'skills');
  $('#teamDetail').querySelector('.team-who b').onclick = () => {
    const ev = new CustomEvent('focus-player', { detail: { seat: k }, cancelable: true });
    window.dispatchEvent(ev);
    if (ev.defaultPrevented) hideSheet('teamSheet');
  };
  // What they carry; on their own turn, anything can be set down here (Drop).
  const carry = pl.carry ?? [];
  if (carry.length) {
    const mine = k === s.cur && ['idle', 'slotting', 'choosing', 'asking'].includes(s.phase);
    const box = document.createElement('div');
    box.className = 'team-carry';
    box.innerHTML = `<b class="sheet-sub">Carrying</b>` + carry.map((c) => `<div class="team-carry-row"><span>${esc(describeItem(c))}</span>` +
      (mine ? `<button type="button" data-drop="${esc(c.item)}">Set down</button>` : '') + '</div>').join('');
    $('#teamDetail').querySelector('.team-who').after(box);
    box.querySelectorAll('[data-drop]').forEach((b) => { b.onclick = () => {
      const r = play.session.dispatch({ type: 'drop', item: b.dataset.drop, seat: s.cur });
      if (!r.ok) toast(r.error ?? 'That can’t be set down now.');
    }; });
  }
}

// A player's character mat (cardText.js), in a fold.
function playerMat(pl, open = false) {
  const st = play.session.state;
  const full = st?.players?.[pl.seat] ?? pl;
  const ch = characterData(st, full.character);
  if (!ch) return '';
  return `<details class="mat-wrap"${open ? ' open' : ''}><summary>${esc(ch.name)}’s mat</summary>${matHTML(ch, { luckLeft: luckLeft(st, full), statsOff: !statsOn(st) })}</details>`;
}
// A cartridge: loaded (a firearm or crossbow skill: it reloads after firing), or
// empty (fired: the skill is its Reload until reloaded).
export function ammoIcon(full = true) {
  const title = full ? `Reloads: after firing, Reload with a die [${RELOAD_REQ}] (ready next turn; a ${QUICK_RELOAD}: at once)` : 'Empty: reload to fire again';
  return `<span class="ammo ${full ? 'full' : 'spent'}" title="${title}" aria-label="${full ? 'Reloads' : 'Empty'}"><svg viewBox="0 0 10 24" aria-hidden="true">` +
    (full
      ? '<path class="tip" d="M5 1C2.6 3.4 2 6 2 8.5h6C8 6 7.4 3.4 5 1z"/><rect class="case" x="2" y="8.5" width="6" height="12" rx="0.6"/><rect class="rim" x="1.4" y="20.5" width="7.2" height="2.2" rx="0.5"/>'
      : '<rect class="case" x="2" y="8.5" width="6" height="12" rx="0.6"/><rect class="rim" x="1.4" y="20.5" width="7.2" height="2.2" rx="0.5"/><ellipse class="mouth" cx="5" cy="8.6" rx="2.6" ry="0.9"/>') +
    '</svg></span>';
}

// An Equipment card's abilities, as printed: range, damage kind, name, cost
// [requirement], effect, and its limit (1️⃣, 🔗, or a cartridge for Reload).
const RANGE_LABEL = { close: 'Close', mid: 'Mid', long: 'Long', self: 'Self', all: 'All', any: 'Anywhere' };
// The player whose numbers a skill shows (their grades): the live game state and that player.
const holderOf = (pl) => (pl ? { state: play.session.state, pl: play.session.state?.players?.[pl.seat] ?? pl } : null);
// Tap a final number: its working, as a toast.
wireWorking((text) => toast(text));
// With `use` ({ item, i }): a Use button per ability that is ready.
// One printed skill as a row; `extra` (where it's from), a Use button, a reason.
// (cardText.js: chips, the effect sentence, the badged number: printed with its badges, or `holder`'s final one.)
// `chooser` ({ state, pl }): the player choosing a card (Scouting, a Care Package): their grade in each stat
// the skill reads, beside its name.
function abilityRow(a, extra = '', button = '', why = '', holder = null, chooser = null) {
  const grades = chooser ? `<span class="sk-grades">${skillGradesHTML(a, chooser)}</span>` : '';
  const ammo = a.limit === 'empty' ? ` ${ammoIcon(false)}` : '';   // (Reload is a chip)
  const manual = a.fx?.manual ? ' <span class="eq-manual" title="Played at the table for now">✋</span>' : '';
  return `<li class="sk-row"><span class="sk-body"><span class="sk-title"><b>${esc(a.name)}</b>${ammo}${manual}${grades}</span>${skillChips(a)}` +
    `<span class="sk-text">${skillText(a, holder)}</span>${extra}` +
    `${why ? `<small class="sk-why">${esc(why)}</small>` : ''}</span>${button}</li>`;
}
// With `use` ({ item, i, status }): a Use button per skill, lit when it can be
// used now; otherwise the reason it can't, under the skill.
// `holder` ({ state, pl }): show the badged numbers at that player's grades.
export function abilitiesHTML(card, use = null, holder = null, quality = 0, chooser = null) {
  return `<ul class="eq-abilities">${card.abilities.map((printed, k) => {
    // (quality: a +1 / +2 card on offer, shown at the chooser's grades raised by it: equipmentPlay.js skillGrade)
    const a = use ? abilityAt(use.item, k, holder) : withQuality(printed, { quality });   // a fired gun: its Reload; a Blueprint: Build
    // Lunge is always on; Sacrifice comes up by itself when someone would die.
    const auto = a.fx?.passive ? 'Always on' : a.fx?.sacrifice ? 'When needed' : '';
    const st = use?.status?.get(`${use.i}:${k}`);
    const button = !use ? '' : auto ? `<span class="eq-auto">${auto}</span>`
      : `<button type="button" class="eq-use${st?.status === 'now' ? ' go' : ''}" data-use="${use.i}:${k}" ${abilityReady(use.item, k) ? '' : 'disabled title="Used up until refreshed"'}>Use</button>`;
    return abilityRow(a, '', button, use && !auto && st && st.status !== 'now' ? st.why : '', holder, chooser);
  }).join('')}</ul>`;
}

// --- Scouting: the cards left at the edge of town, one each, in seat order. -------------
// The cards are dealt face down and turn over one after another; tap one, then
// Take it. Taken cards stay in the row with the taker's colour.
const scoutUI = { key: null, cards: [], pick: null };
// Equipment shown as a collapsed tile (a row of them stays symmetrical) and, for
// the one selected, in full above them (Scouting, Care Packages).
// The rarity frame (a CSS variable for the .rar class).
export const rarStyle = (card) => (card ? ` style="--rarity:${rarityOf(card).colour}"` : '');
// Equipment quality (the TOC's Engineering): "+1" / "+2" after the name.
const qualityTag = (q) => (q ? ` <span class="q-tag">+${q}</span>` : '');
export function tileHTML(card, quality = 0) {
  // Just its elements (each once); untyped skills and limits aren't shown here.
  const kinds = [...new Set((card?.abilities ?? []).map((a) => a.kind).filter((k) => k && DAMAGE_KINDS[k]))];
  const icons = kinds.map((k) => `<span class="ct-skill" title="${esc(DAMAGE_KINDS[k].label)}">${DAMAGE_KINDS[k].icon}</span>`).join('');
  return `<b class="ct-name">${esc(card?.name ?? '')}${qualityTag(quality)}</b><span class="ct-skills">${icons}</span>`;
}
export function cardDetailHTML(card, extra = '', quality = 0, holder = null) {
  if (!card) return '<p class="cd-empty">Tap a card below to see it here.</p>';
  const note = quality ? `<p class="q-note">+${quality}: every skill on it plays as if its holder's grade in that skill's stat were ${quality === 1 ? 'a grade' : '2 grades'} higher${holder?.pl ? ` (shown for ${esc(holder.pl.name)})` : ''}.</p>` : '';
  return `<b class="cd-name">${esc(card.name)}${qualityTag(quality)}</b>${note}${abilitiesHTML(card, null, quality ? holder : null, quality, holder?.pl ? holder : null)}${extra}`;
}
// --- The team at a glance (Scouting, Care Packages): a fold that pops open over the cards, with every
// investigator's stat grades, quirks, synergies and what they already carry, to pick Equipment to suit them.
// `card`: the Equipment selected, whose stats are picked out in the grid. Stays open or closed between draws.
const teamFold = { open: false };
export function teamFoldHTML(st, card = null) {
  if (!st?.players?.length) return '';
  const used = new Set((card?.abilities ?? []).flatMap((a) => skillStats(a)));
  const head = `<div class="tf-row tf-head"><span></span>${STATS.map((x) => `<span class="tf-cell${used.has(x.id) ? ' used' : ''}">${statIcon(x.id)}</span>`).join('')}</div>`;
  const rows = st.players.map((pl, seat) => {
    const raw = characterData(st, pl.character);
    const ch = characterOf(st, pl);
    const power = raw ? powerLevel(raw) : null;
    const grades = STATS.map((x) => {
      const g = statsOn(st) ? ch?.stats?.[x.id] ?? 'B' : 'B';
      return `<span class="tf-cell${used.has(x.id) ? ' used' : ''}"><b class="tf-g" style="--g:${GRADE_COLOURS[g]}" title="${esc(`${pl.name}’s ${x.label}: ${g}`)}">${g}</b></span>`;
    }).join('');
    const quirks = raw ? quirksOf(raw).map((q) => QUIRK_BY_ID[q.id] ?? { name: q.id, text: '' }) : [];
    const syn = raw?.synergies ?? [];
    const gear = (pl.inventory?.equipment ?? []).map((e) => `${e.label ?? EQUIPMENT_BY_ID[e.id]?.name ?? e.id}${e.quality ? ` +${e.quality}` : ''}`);
    return `<div class="tf-player${seat === st.cur ? ' me' : ''}${pl.dead ? ' dead' : ''}">` +
      `<div class="tf-row"><span class="tf-name"><span class="chip" style="background:${pl.colour}"></span><b>${esc(pl.name)}</b>` +
      `${power ? ` <small class="tf-power" style="--g:${GRADE_COLOURS[power.rating]}" title="Power ${power.rating}">${power.rating}</small>` : ''}</span>${grades}</div>` +
      `<div class="tf-notes">${raw && raw.name !== pl.name ? `<span>${esc(raw.name)}</span>` : ''}` +
      `<span><b>Quirks</b> ${quirks.length ? quirks.map((q) => `<span class="tf-quirk" title="${esc(q.text ?? '')}">${esc(q.name)}</span>`).join(', ') : 'none'}</span>` +
      `<span><b>Synergies</b> ${syn.length ? syn.map((x) => `<span class="tf-quirk" title="${esc(synergyText(x))}">${esc(SYNERGY_BY_ID[x.id]?.name ?? x.id)} ${x.grade}</span>`).join(', ') : 'none'}</span>` +
      `<span><b>Carrying</b> ${gear.length ? esc(gear.join(', ')) : 'nothing yet'}</span></div></div>`;
  }).join('');
  return `<details class="team-fold"${teamFold.open ? ' open' : ''}><summary>👥 Team stats, quirks &amp; synergies</summary>` +
    `<div class="tf-body">${statsOn(st) ? '' : '<p class="tf-off">Character stats are off: everyone plays as grade B.</p>'}${head}${rows}` +
    `${used.size ? '<p class="tf-key">Highlighted: the stats the selected card reads.</p>' : ''}</div></details>`;
}
// Remember whether it's open (the screens redraw).
export function wireTeamFold(root) {
  root.querySelectorAll('details.team-fold').forEach((d) => { d.ontoggle = () => { teamFold.open = d.open; }; });
}

// How many tiles to a row so the rows stay even (5: three over two; 4: two over two).
const perRow = (n) => (n <= 3 ? n : n === 4 ? 2 : 3);

export function renderScouting() {
  const st = play.session.state;
  const sc = st?.scouting;
  const host = $('#scoutScreen');
  if (!sc || st.phase !== 'scouting') {
    if (!host.hidden) { host.classList.add('closing'); setTimeout(() => {
      host.hidden = true; host.classList.remove('closing');
      if (cardQueue.length && $('#cardPop').hidden) showCardNow(cardQueue.shift());   // (what waited for it: the Cleanup's monster)
    }, 380); }
    scoutUI.key = null;
    return;
  }
  // The whole spread (taken ones first, in the order they went), built once.
  const taken = Object.entries(sc.took).map(([seat, id]) => ({ id, seat: Number(seat), q: sc.tookQuality?.[seat] ?? 0 }));
  const all = [...taken, ...sc.offer.map((id, k) => ({ id, seat: null, q: sc.quality?.[k] ?? 0 }))];
  const key = all.map((c) => `${c.id}+${c.q}`).sort().join(',');
  const fresh = scoutUI.key !== key;
  if (fresh) {
    scoutUI.key = key;
    scoutUI.pick = null;
    // The story depends on how deadly tonight's monster is (its stars).
    $('#scoutStory').textContent = sc.story ?? SCOUTING_STORY[sc.stars ?? 1];
    $('#scoutCards').style.setProperty('--per-row', perRow(all.length));
    $('#scoutCards').innerHTML = all.map((c, k) => {
      const card = EQUIPMENT_BY_ID[c.id];
      return `<button type="button" class="scout-card" data-k="${k}" style="--d:${0.25 + k * 0.18}s">` +
        `<span class="sc-face sc-back"><span class="sc-mark">✦</span><span class="sc-word">Equipment</span></span>` +
        `<span class="sc-face sc-front rar"${rarStyle(card)}>${tileHTML(card, c.q)}<span class="sc-taken"></span></span></button>`;
    }).join('');
    scoutUI.cards = all.map((c) => c.id);
    scoutUI.quality = all.map((c) => c.q);
    $('#scoutCards').querySelectorAll('.scout-card').forEach((b) => { b.onclick = () => {
      if (b.classList.contains('taken')) return;
      scoutUI.pick = Number(b.dataset.k);
      renderScouting();
    }; });
    host.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => host.querySelectorAll('.scout-card').forEach((b) => b.classList.add('up'))));
  }
  // Who has what.
  const takenBy = new Map();
  for (const [seat, id] of Object.entries(sc.took)) {
    const q = sc.tookQuality?.[seat] ?? 0;
    const k = scoutUI.cards.findIndex((x, n) => x === id && (scoutUI.quality?.[n] ?? 0) === q && !takenBy.has(n));
    if (k >= 0) takenBy.set(k, st.players[Number(seat)]);
  }
  host.querySelectorAll('.scout-card').forEach((b) => {
    const k = Number(b.dataset.k);
    const who = takenBy.get(k);
    b.classList.toggle('taken', !!who);
    b.classList.toggle('picked', scoutUI.pick === k && !who);
    b.disabled = !!who;
    b.querySelector('.sc-taken').innerHTML = who ? `<span class="who-chip" style="background:${who.colour}">${esc(callName(play.state, who))}</span>` : '';
  });
  if (takenBy.has(scoutUI.pick)) scoutUI.pick = null;
  // The selected card in full, above the row.
  const sel = scoutUI.pick === null ? null : EQUIPMENT_BY_ID[scoutUI.cards[scoutUI.pick]];
  const selQ = scoutUI.pick === null ? 0 : scoutUI.quality?.[scoutUI.pick] ?? 0;
  const detail = $('#scoutDetail');
  detail.innerHTML = cardDetailHTML(sel, '', selQ, { state: st, pl: st.players[st.cur] });
  detail.classList.toggle('rar', !!sel);
  if (sel) detail.style.setProperty('--rarity', rarityOf(sel).colour);
  detail.classList.toggle('empty', !sel);
  $('#scoutTeam').innerHTML = teamFoldHTML(st, sel);
  wireTeamFold($('#scoutTeam'));
  const pl = st.players[st.cur];
  const online = onlineNote();   // (whose pick it is, by the player's name)
  $('#scoutWho').innerHTML = `<span class="who-chip" style="background:${pl.colour}">${esc(pl.name)}</span> ${online?.html ?? ''}` +
    (online && !online.mine ? '' : st.players.length === 1 ? 'choose one to take with you' : `choose one · ${sc.order.length - sc.at} still to choose`);
  const btn = $('#scoutTake');
  const id = scoutUI.pick === null ? null : scoutUI.cards[scoutUI.pick];
  btn.disabled = !id;
  btn.textContent = id ? `Take the ${EQUIPMENT_BY_ID[id]?.name ?? id}${selQ ? ` +${selQ}` : ''}` : 'Choose a card';
  btn.onclick = () => {
    if (!id) return;
    const at = sc.offer.findIndex((x, k) => x === id && (sc.quality?.[k] ?? 0) === selQ);
    const r = play.scout(at >= 0 ? at : sc.offer.indexOf(id));
    if (!r?.ok) toast(r?.error ?? 'That can’t be taken now.');
    scoutUI.pick = null;
  };
}

// --- The Blessed Cosor's Strike: one of your dice, its value as damage. -----------
export function openStrike() {
  const st = play.session.state;
  const e = skillsOf(st.players[st.cur]).find((x) => x.item === 'cosor');
  Object.assign(useUI, { item: 'cosor', ability: 0, dice: e?.action ? [e.action.die] : [], target: null, error: '' });
  openInventory(st.cur, 'skills');
}
function renderStrikeSheet(body, pl) {
  const s = play.state;
  const st = play.session.state;
  const free = s.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !s.defSlots.includes(d.n) && !s.slots.includes(d.n));
  const status = skillsOf(pl).find((x) => x.item === 'cosor');
  const m = st.monsters.find((x) => x.kind === 'strigoi');
  const pick = useUI.dice[0];
  const ok = status?.status === 'now' && free.some((d) => d.n === pick);
  body.innerHTML = `<div class="use-sheet">
    <button type="button" class="screen-back use-back">‹ Skills</button>
    <b class="use-title">Blessed Cosor · Strike</b>
    ${abilitiesHTML(COSOR_CARD)}
    ${m ? `<p class="use-label">The Strigoi: <b>${m.hp}</b> of ${m.maxHp} health left.</p>` : ''}
    <p class="use-label">Strike with one die: its value is the damage.</p>
    <div class="use-dice">${free.map((d) => `<button type="button" class="use-die${d.n === pick ? ' on' : ''}" data-die="${d.n}">${d.v}<small>${d.kind === 'white' ? 'white' : ''}</small>${d.luck ? '<span class="die-clover" aria-hidden="true">🍀</span>' : ''}</button>`).join('') || '<span class="inv-empty">No free dice: roll first, or unslot one.</span>'}</div>
    <p class="use-status ${ok ? 'ok' : ''}">${useUI.error ? esc(useUI.error) : status && status.status !== 'now' ? esc(status.why) : ok ? `✓ ${s.pool[pick].v} damage` : 'Pick a die'}</p>
    ${pick !== undefined && pick === reserved() ? `<p class="use-guard">${GUARD_NOTE}</p>` : ''}
    <button type="button" class="use-go" ${ok ? '' : 'disabled'}>Strike${ok ? ` for ${s.pool[pick].v}` : ''}</button>
  </div>`;
  body.querySelector('.use-back').onclick = () => { useUI.item = null; renderInventory(); };
  body.querySelectorAll('[data-die]').forEach((b) => { b.onclick = () => { useUI.dice = [Number(b.dataset.die)]; useUI.error = ''; renderInventory(); }; });
  body.querySelector('.use-go').onclick = (ev) => launch(ev.currentTarget, () => {
    const r = play.strike(pick);
    if (!r?.ok) { useUI.error = r?.error ? r.error[0].toUpperCase() + r.error.slice(1) + '.' : 'That can’t be done now.'; renderInventory(); return r ?? { ok: false }; }
    useUI.item = null;
    closeInventory();
    return r;
  });
}

// A button that launches a skill: it visibly presses and flashes (and says so
// for the sound effects to come: a 'ui-sfx' event, name 'skill-launch'), then
// the skill goes off a moment later, so the press is seen before the sheet
// closes and the board shows the blow. `run` returns the rules' result.
const LAUNCH_MS = 220;
export function launch(btn, run, onFail) {
  if (btn.classList.contains('launching')) return;
  btn.classList.add('launching');
  window.dispatchEvent(new CustomEvent('ui-sfx', { detail: { name: 'skill-launch' } }));
  setTimeout(() => {
    const r = run();
    btn.classList.remove('launching');
    if (r && r.ok === false) onFail?.(r);
  }, LAUNCH_MS);
}

// --- Using equipment: choose dice (and a target), then Use. -----------------------------
export const useUI = { item: null, ability: 0, dice: [], target: null, error: '' };
function renderUseSheet(body, pl, items) {
  const s = play.state;
  const item = items[useUI.item];
  const card = EQUIPMENT_BY_ID[item.id];
  const a = abilityAt(item, useUI.ability, { state: play.session.state, pl });   // a fired gun: its Reload; a Blueprint: Build
  const req = reqFor(play.session.state, pl, a);
  const fx = a.fx ?? {};
  const free = s.pool.map((d, n) => ({ ...d, n })).filter((d) => !d.spent && !s.defSlots.includes(d.n) && !s.slots.includes(d.n));
  const targets = targetsFor(play.session.state, play.board, pl, a);
  const values = useUI.dice.map((n) => s.pool[n]?.v ?? 0);
  const mon = fx.target === 'monster' ? play.session.state.monsters.find((m) => m.id === (useUI.target?.monster ?? targets[0]?.monster)) : null;
  const reqOk = useUI.dice.length === a.dice && checkRequirement(req, values, { targetDie: mon ? actionRoll(mon) : null });
  const targeted = fx.target === 'monster' || fx.target === 'ally' || fx.target === 'either' || !!fx.door;
  // A target's id and what the rules expect for it.
  const tid = (t) => t.monster ?? t.swarm ?? (t.bramble !== undefined ? `b${t.bramble}` : undefined) ?? t.seat ?? t.edge;
  const tpay = (t) => (t.monster ? { monster: t.monster } : t.swarm ? { swarm: t.swarm } : t.bramble !== undefined ? { bramble: t.bramble } : t.edge ? { edge: t.edge } : { seat: t.seat });
  const kept = reserved(), breaks = useUI.dice.includes(kept);
  const dieChip = (d, on, attr) => `<button type="button" class="use-die${on ? ' on' : ''}${d.n === kept ? ' guard' : ''}"${d.n === kept ? ' title="Guarding you"' : ''} ${attr}="${d.n}">${d.v}<small>${d.kind === 'white' ? 'white' : ''}</small>${d.luck ? '<span class="die-clover" aria-hidden="true">🍀</span>' : ''}</button>`;
  body.innerHTML = `<div class="use-sheet">
    <button type="button" class="screen-back use-back">‹ Skills</button>
    <b class="use-title">${esc(card.name)} · ${esc(a.name)}</b>
    ${abilitiesHTML({ abilities: [a] }, null, holderOf(pl))}
    ${a.dice ? `<p class="use-label">Slot ${a.dice === 1 ? 'one die' : `${a.dice} dice`}${req ? ` · ${esc(requirementWords(req, a.dice))}${mon && /2x/.test(a.req) ? ` (at least ${2 * actionRoll(mon)})` : ''}` : ''}</p>
      <div class="use-dice">${free.map((d) => dieChip(d, useUI.dice.includes(d.n), 'data-die')).join('') || '<span class="inv-empty">No free dice: roll first, or unslot one.</span>'}</div>` : ''}
    ${breaks ? `<p class="use-guard">${GUARD_NOTE}</p>` : ''}
    ${a.obols ? `<p class="use-label">Costs ${a.obols} Obol${a.obols === 1 ? '' : 's'} (any colour): you have ${pl.inventory.obolcraft.length}.</p>` : ''}
    ${targeted ? `<p class="use-label">${fx.door ? 'Door' : 'Target'}</p>
      <div class="use-targets">${targets.map((t) => `<button type="button" class="${(useUI.target ? tid(t) === (useUI.target.monster ?? useUI.target.swarm ?? (useUI.target.bramble !== undefined ? `b${useUI.target.bramble}` : undefined) ?? useUI.target.seat ?? useUI.target.edge) : t === targets[0]) ? 'on' : ''}" data-target='${JSON.stringify(tpay(t))}'>${esc(t.name)}</button>`).join('') || `<span class="inv-empty">${fx.door ? (fx.door === 'breach' ? 'No door next to you to breach.' : 'No door next to you to shut.') : fx.target === 'monster' ? `No monster in ${RANGE_LABEL[a.range]} range.` : 'No one in range.'}</span>`}</div>` : ''}
    ${fx.breakCurse && mon ? `<p class="use-label">Break which ability?</p>
      <div class="use-targets">${curseOptions(mon, MONSTER_BY_ID[mon.kind]).map((n, j) => `<button type="button" class="${(useUI.curse ?? curseOptions(mon, MONSTER_BY_ID[mon.kind])[0]) === n ? 'on' : ''}" data-curse="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : ''}
    ${fx.manual ? '<p class="use-label">✋ Paid for and logged here; resolve its effect at the table.</p>' : ''}
    <p class="use-status ${reqOk ? 'ok' : ''}">${useUI.error ? esc(useUI.error) : a.dice ? (reqOk ? '✓ Ready' : useUI.dice.length === a.dice ? '✕ These dice don’t meet the requirement' : '') : ''}</p>
    <button type="button" class="use-go" ${(a.dice && !reqOk) || (targeted && !targets.length) ? 'disabled' : ''}>${breaks ? 'Use anyway' : `Use ${esc(a.name)}`}</button>
  </div>`;
  body.querySelector('.use-back').onclick = () => { useUI.item = null; renderInventory(); };
  body.querySelectorAll('[data-die]').forEach((b) => { b.onclick = () => {
    const n = Number(b.dataset.die);
    useUI.dice = useUI.dice.includes(n) ? useUI.dice.filter((x) => x !== n) : [...useUI.dice, n].slice(-a.dice);
    useUI.error = ''; renderInventory();
  }; });
  body.querySelectorAll('[data-target]').forEach((b) => { b.onclick = () => { useUI.target = JSON.parse(b.dataset.target); useUI.curse = null; renderInventory(); }; });
  body.querySelectorAll('[data-curse]').forEach((b) => { b.onclick = () => { useUI.curse = b.dataset.curse; renderInventory(); }; });
  body.querySelector('.use-go').onclick = () => {
    if (fx.lure || fx.trap || fx.flood || fx.wire || picksSpace(fx)) {
      // Distract / a trap / a light (lights.js): choose the space on the board.
      const pay = { item: useUI.item, ability: useUI.ability, dice: [...useUI.dice] };
      closeInventory();
      startCellPick({
        cells: targets.map((t) => t.cell),
        label: picksSpace(fx) ? { beam: 'Tap a lit space to aim the beam that way', throw: 'Tap a lit space to throw the flare to', sky: 'Tap a lit space to fire the flare over' }[fx.light.place]
          : fx.trap ? `Tap your space to set the ${card.name}` : fx.flood ? 'Tap a lit street space to flood' : fx.wire ? 'Tap a lit space for the live wire' : 'Tap a lit space for the boombox',
        onPick: (cell) => {
          endCellPick();
          useUI.item = null;   // (first: the card may break, and the panel redraws)
          const r = play.useEquipment({ ...pay, target: { cell } });
          if (!r.ok) toast(r.error ? r.error[0].toUpperCase() + r.error.slice(1) + '.' : 'That can’t be used now.');
        },
      });
      return;
    }
    const go = body.querySelector('.use-go');
    const pay = { item: useUI.item, ability: useUI.ability, dice: [...useUI.dice], target: useUI.target ?? (targets[0] ? tpay(targets[0]) : null),
      ...(fx.breakCurse ? { curse: useUI.curse ?? (mon ? curseOptions(mon, MONSTER_BY_ID[mon.kind])[0] : null) } : {}) };
    launch(go, () => {
      // Off the sheet first: a skill that breaks its card redraws the panel while it plays, with the card already gone.
      const was = useUI.item;
      useUI.item = null;
      const r = play.useEquipment(pay);
      if (!r.ok) { useUI.item = was; useUI.error = r.error ? r.error[0].toUpperCase() + r.error.slice(1) + '.' : 'That can’t be used now.'; renderInventory(); return r; }
      closeInventory();
      return r;
    });
  };
}

// The monster's objective (from midnight): what wins the game.
function objectiveHTML(my) {
  const st = play.session.state;
  // Known: revealed at midnight, identified by all the evidence, or named right early.
  const card = MONSTER_BY_ID[st ? knownMonster(st) : null];
  if (!card) return '';
  void my;
  const kill = killObjective(card);
  const done = st?.objectiveDone;
  // The steps (src/game/objectives/scripts.js), with where each site is on this map.
  const sc = scriptOf(card.id);
  const sites = mapSites(grid);
  const where = (at) => (at === 'lair' || at === 'start' || at === 'any' ? '' : (sites[at] ?? []).map(placeLabel).join(', '));
  const steps = sc ? `<ol class="obj-steps">${sc.steps.map((stp) => `<li>${esc(stp.text)}${where(stp.at) ? ` <span class="obj-where">${where(stp.at)}</span>` : ''}</li>`).join('')}</ol>` : '';
  return `<p class="case-note"><b>Objective:</b> ${esc(card.objective.replace(/\.$/, ''))}. ` +
    (kill ? 'Destroy it to win.'
      : done ? `Achieved.${st.monsters.length ? ' Now destroy it one more time.' : ''}`
      : st?.objectivePending ? (roundsUntilFinish(st) === null ? `<b>Done</b>: it takes hold ${FINISH_AFTER} rounds after the monster rises. Hold out till then.` : `<b>Done</b>: it takes hold in ${roundsUntilFinish(st)} round${roundsUntilFinish(st) === 1 ? '' : 's'}. Hold out till then.`)
        : sc?.played ? 'The game tracks it: reach the sites below.' : 'Achieve it to win (play it at the table, then mark it here). Until then, destroying it only sends it back to its Lair.') + '</p>' +
    steps +
    // What the game is tracking (objectives/verbs.js).
    (sc?.played ? `<ul class="obj-progress">${progressLines(st).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : '') +
    // Played by the game: no hand marking.
    (!kill && !done && !st?.won && !sc?.played ? '<div class="case-actions"><button type="button" class="ink" id="objDone">Objective achieved</button></div>' : '');
}

// "Discard [element]" weakness effects the current monster offers (and the Preta's offering: any card, from beside it).
function discardHTML(pl) {
  const opts = discardOptions(play.session.state, pl, play.board);
  if (!opts.length) return '';
  return `<div class="eq-discards"><p class="use-label">The monster’s weakness lets you discard:</p>${opts.map((o) =>
    `<button type="button" class="eq-discard" data-discard='${JSON.stringify({ item: o.item, track: o.track, monster: o.monster })}'>` +
    `${esc(EQUIPMENT_BY_ID[pl.inventory.equipment[o.item].id].name)} → ${esc(o.text)}</button>`).join('')}</div>`;
}

// Sleuthing SS: " (Police Patrol)" after an Event or Equipment Obol whose card is known.
function peekName(op, n) {
  const t = op.drawn[n], id = op.peek?.[t];
  if (!op.peek || !(t in op.peek)) return '';
  const name = !id ? 'deck empty' : t === 'event' ? eventCard(id)?.name : EQUIPMENT_BY_ID[id]?.name;
  return ` (${esc(name ?? id)})`;
}
// --- Events that need a choice (the drawing character chooses alone) ---------------------
export function renderEventChoice() {
  const st = play.session.state;
  // Sleuthing A and up: several Obols drawn, keep the best (the same card as an Event's choice).
  const op = st?.obolPick;
  if (op && ui.tool === 'play' && st.phase === 'obolPicking') {
    const show = $('#cardPop').hidden;
    $('#eventChoice').hidden = !show;
    if (!show) return;
    const pl = st.players[op.seat];
    // Keep up to op.keep. Keeping all but one: tap the one to put back; or keep just one (SS: 2 of 3, or only the best).
    const putBack = op.keep > 1 && op.keep === op.drawn.length - 1;
    $('#evKind').textContent = `Investigate · ${pl.name}'s Sleuthing`;
    $('#evTitle').textContent = op.keep > 1 ? `Keep up to ${op.keep} of ${op.drawn.length} Obols` : `Keep 1 of ${op.drawn.length} Obols`;
    $('#evText').textContent = putBack ? 'Tap the one to put back in the bag, or keep only one.' : 'Tap the one to keep; the others go back in the bag.';
    // Sleuthing SS: the cards an Event or Equipment Obol would bring.
    const pk = op.peek;
    if (pk) {
      const line = (what, name, text) => `<br><b>${what}:</b> ${name ? `${esc(name)}${text ? ` · <i>${esc(text)}</i>` : ''}` : 'the deck is empty'}`;
      const ev = 'event' in pk ? eventCard(pk.event) : null, eq = 'equipment' in pk ? EQUIPMENT_BY_ID[pk.equipment] : null;
      $('#evText').innerHTML = esc($('#evText').textContent) +
        ('event' in pk ? line('The Event would be', ev?.name ?? pk.event, ev && (play.midnight() && ev.afterMidnight ? `After midnight: ${ev.afterMidnight}` : ev.text)) : '') +
        ('equipment' in pk ? line('The Equipment would be', eq?.name ?? pk.equipment, eq && st.config.equipmentFind > 1 ? 'and one more, unseen' : '') : '');
    }
    const host = $('#evActions');
    const btn = (n, mode) => `<button type="button" data-obol="${n}" data-mode="${mode}">${obolHTML(op.drawn[n])} ${mode === 'back' ? 'Put back' : putBack ? 'Keep only' : 'Keep'} ${esc(OBOLS[op.drawn[n]]?.label ?? op.drawn[n])}${peekName(op, n)}</button>`;
    host.innerHTML = op.drawn.map((_, n) => btn(n, putBack ? 'back' : 'keep')).join('') + (putBack ? op.drawn.map((_, n) => btn(n, 'keep')).join('') : '');
    host.querySelectorAll('[data-obol]').forEach((b) => { b.onclick = () => {
      const n = Number(b.dataset.obol);
      const keep = b.dataset.mode === 'back' ? op.drawn.map((_, k) => k).filter((k) => k !== n) : [n];
      play.session.dispatch({ type: 'keepObols', keep, seat: st.cur });
    }; });
    return;
  }
  const pe = st?.pendingEvent;
  // Wait for the drawn card to be read (its card pops up first).
  const show = ui.tool === 'play' && play.state.phase === 'eventing' && !!pe && $('#cardPop').hidden && !cellPicking() && !play.acting();
  $('#eventChoice').hidden = !show;
  if (!show) return;
  const card = eventCard(pe.id);
  const pl = st.players[pe.seat];
  $('#evKind').textContent = `${EVENT_CATEGORIES[card.category]?.label ?? 'Event'} · ${pl.name} chooses`;
  $('#evTitle').textContent = card.name;
  $('#evText').textContent = play.midnight() && card.afterMidnight ? `After midnight: ${card.afterMidnight}` : card.text;
  // A survivor: who they are, and what the finder's Sleuthing read of them (game/rescue.js).
  const sv = (st.rescues ?? []).findLast((r) => r.status === 'met');
  $('#evText').style.whiteSpace = 'pre-line';
  if (sv) $('#evText').textContent += `\n\n${sv.name}: ${sv.known ? readText(sv) : 'you can’t tell much about them (Sleuthing B reads more).'}`;
  const opts = choicesFor(pe.id, st, pl) ?? [];
  const host = $('#evActions');
  host.innerHTML = opts.map((o) => `<button type="button" data-ev="${o.value}" ${o.ok ? '' : 'disabled title="You can’t pay for this"'}>${esc(o.label)}</button>`).join('');
  host.querySelectorAll('[data-ev]').forEach((b) => { b.onclick = () => {
    const o = opts.find((x) => x.value === b.dataset.ev);
    // Hidden Passage, Peculiar Mirror: tap the space for the far end.
    if (o?.pick) {
      $('#eventChoice').hidden = true;
      startCellPick({
        cells: o.pick,
        label: pe.id === 'hidden-passage' ? 'Tap an Investigation space for the passage’s other end' : 'Tap an Investigation space for the twin mirror',
        onPick: (cell) => { endCellPick(); play.session.dispatch({ type: 'event', choice: o.value, cell, seat: st.cur }); },
        onCancel: () => renderEventChoice(),
      });
      return;
    }
    play.session.dispatch({ type: 'event', choice: b.dataset.ev, seat: st.cur });
  }; });
}

// Someone has fallen and the Sacrificial Fetish could save them: its carrier
// decides (the game waits).
export function renderSacrifice() {
  const st = play.session.state;
  // A weakness discard comes first (reactions.js).
  const r = st?.reactions?.[0];
  // Close Call (closeCall.js; designer, 2026-12-08): a hit 1 short of being blocked; a Luck pip blocks it.
  if (r?.luck && ui.tool === 'play') {
    const show = $('#cardPop').hidden;
    $('#sacrificeAsk').hidden = !show;
    if (!show) return;
    const pl = st.players[r.seat];
    const track = { P: 'Physical', M: 'Mental', S: 'Spiritual' }[r.type] ?? '';
    $('#sacKind').textContent = 'Close Call · Luck';
    $('#sacTitle').textContent = `Short by 1: spend a Luck pip to block it? (${luckLeft(st, pl)} left)`;
    $('#sacText').innerHTML = `<b style="color:${pl.colour}">${esc(pl.name)}</b>: ${esc(r.source)} hit for <b>${r.amount}</b> ${track}; ` +
      `the Defense held <b>${r.block}</b>. ${r.fell ? `It would kill ${pl.bot ? esc(pl.name) : 'you'}.` : `It would injure ${pl.bot ? esc(pl.name) : 'you'}.`}<br>` +
      `<small>Defense: ${holdNum('closecall', r.block, r.pool ?? `${r.block}`)} · with Luck: ${r.block} + 1 = ${r.block + 1}</small>`;
    $('#sacNo').textContent = 'Take the hit';
    $('#sacYes').textContent = 'Spend Luck';
    $('#sacNo').onclick = () => play.react(false);
    $('#sacYes').onclick = () => play.react(true);
    return;
  }
  if (r && ui.tool === 'play') {
    const show = $('#cardPop').hidden;
    $('#sacrificeAsk').hidden = !show;
    if (!show) return;
    const pl = st.players[r.seat];
    const mon = MONSTER_BY_ID[st.monsters.find((m) => m.id === r.monster)?.kind];
    const items = pl.inventory.equipment.filter((it) => EQUIPMENT_BY_ID[it.id]?.abilities.some((a) => a.kind === r.kind));
    $('#sacKind').textContent = `${mon?.name ?? 'The monster'}'s weakness`;
    $('#sacTitle').textContent = r.text;
    $('#sacText').innerHTML = `<b style="color:${pl.colour}">${esc(pl.name)}</b>: discard your ${esc(EQUIPMENT_BY_ID[items[0]?.id]?.name ?? DAMAGE_KINDS[r.kind].label)} to ${r.what === 'exhaust' ? 'undo the Exhaust' : r.what === 'disrupt' ? `disrupt the attack${r.group?.length > 1 ? `, undoing it for ${r.group.map((g) => esc(st.players[g.seat].name)).join(', ')}` : ''}` : 'undo that hit'}?`;
    $('#sacNo').textContent = 'Keep it';
    $('#sacYes').textContent = 'Discard it';
    $('#sacNo').onclick = () => play.react(false);
    $('#sacYes').onclick = () => play.react(true);
    return;
  }
  $('#sacKind').textContent = 'Sacrificial Fetish';
  $('#sacNo').textContent = 'Let them die';
  $('#sacYes').textContent = 'Spend it';
  const first = st?.sacrifice?.[0];
  const pl = first && st.players[first.seat];
  const carrier = pl && st.players[sacrificeSeat(st)];
  const show = ui.tool === 'play' && !!pl?.dying && !!carrier && $('#cardPop').hidden;
  $('#sacrificeAsk').hidden = !show;
  if (!show) return;
  $('#sacTitle').textContent = `${pl.name} has fallen`;
  $('#sacText').innerHTML = `<b style="color:${carrier.colour}">${esc(carrier.name)}</b>: spend the Sacrificial Fetish and 1 Obol to bring ${carrier === pl ? 'yourself' : esc(pl.name)} back, every injury healed? The Fetish crumbles.`;
  $('#sacNo').onclick = () => play.sacrifice(false);
  $('#sacYes').onclick = () => play.sacrifice(true);
}

// Events on the map and the survivors tally.
function mapEffectsHTML() {
  const st = play.session.state;
  if (!st) return '';
  const bits = [];
  const sv = st.survivors ?? { live: 0, die: 0 };
  if (sv.live || sv.die) bits.push(`Survivors: <b>${sv.live}</b> lived, <b>${sv.die}</b> died.`);
  if (st.global) bits.push(`Global: <b>${esc(eventCard(st.global.id)?.name ?? '')}</b>.`);
  const hz = (st.hazards ?? []).filter((h) => !h.used);
  if (hz.length) bits.push(`On the map: ${hz.map((h) => `${esc(eventCard(h.id)?.name ?? EQUIPMENT_BY_ID[h.id]?.name ?? { flood: 'Floodwater', 'live-wire': 'Live Wire' }[h.id] ?? h.id)} at ${placeLabel(h.cell)}${h.by === 'player' ? ' (trap)' : ''}`).join(', ')}.`);
  const blocked = Object.values(st.doors ?? {}).filter((v) => v === 'blocked').length;
  if (blocked) bits.push(`${blocked} door${blocked === 1 ? '' : 's'} blocked.`);
  if (st.lockdown) bits.push('<b>Lockdown</b>: every door is locked. Touch a Key space to open them all for good.');
  if (st.allDoorsOpen) bits.push('Every door is unlocked for good.');
  return bits.length ? `<p class="case-note">${bits.join(' ')}</p>` : '';
}

// --- Care Package: the crate under the current player (game/carePackage.js). ---
const crateUI = { pick: 0 };
export function openCrate() { crateUI.pick = 0; renderCrate(); showSheet('crateSheet'); }
export function renderCrate() {
  const st = play.session.state;
  const pl = st?.players?.[st.cur];
  const crate = pl && crateAt(st, pl.pos);
  const body = $('#crateBody');
  if (!crate) { body.innerHTML = '<p class="inv-empty">No Care Package here. Stand on one to open it.</p>'; return; }
  const mine = ['idle', 'slotting', 'choosing', 'asking'].includes(st.phase);
  // The selected one in full on top (with Take), the rest as tiles below.
  if (!(crateUI.pick >= 0 && crateUI.pick < crate.items.length)) crateUI.pick = 0;
  const sel = EQUIPMENT_BY_ID[crate.items[crateUI.pick]];
  const q = (k) => crate.quality?.[k] ?? 0;
  body.innerHTML = teamFoldHTML(st, sel) + `<div class="card-detail crate-detail${sel ? ' rar' : ''}"${rarStyle(sel)}>${cardDetailHTML(sel, `<div class="case-actions"><button type="button" class="ink" data-take="${crateUI.pick}" ${mine ? '' : 'disabled'}>Take the ${esc(sel?.name ?? '')}${q(crateUI.pick) ? ` +${q(crateUI.pick)}` : ''}</button></div>`, q(crateUI.pick), { state: st, pl })}</div>` +
    `<div class="card-tiles" style="--per-row:${perRow(crate.items.length)}">${crate.items.map((id, k) =>
      `<button type="button" class="card-tile rar${k === crateUI.pick ? ' picked' : ''}" data-pick="${k}"${rarStyle(EQUIPMENT_BY_ID[id])}>${tileHTML(EQUIPMENT_BY_ID[id], q(k))}</button>`).join('')}</div>`;
  wireTeamFold(body);
  body.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { crateUI.pick = Number(b.dataset.pick); renderCrate(); }; });
  body.querySelectorAll('[data-take]').forEach((b) => { b.onclick = () => {
    const r = play.session.dispatch({ type: 'crate', item: Number(b.dataset.take), seat: st.cur });
    if (!r.ok) { b.textContent = r.error; return; }
    crateUI.pick = 0;
    if (crateAt(play.session.state, pl.pos)) renderCrate(); else hideSheet('crateSheet');
  }; });
}
