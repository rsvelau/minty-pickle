// The Home Base screen (docs/HOME_BASE_SPEC.md §9.6): the factory's station plots as a map, each station's panel
// (staffing, upgrades, what it does), the roster's assignments, the Armory's field gear (docs/FIELD_GEAR_SPEC.md), and
// the after-action pick of a won hunt's pile. Everything here calls the pure rules in game/home/*.js; the caller
// saves the profile after each change (`after`).
import { RECIPE_BY_ID, recipeName } from '../game/cards/recipes.js';
import { treatCost, cureTerms, curseTerms, homeGrade } from '../game/home/synergies.js';
import { SYNERGIES } from '../game/cards/synergies.js';
import { STATIONS, STATION_IDS, UPGRADE_GRADE, TRAIN, DORM_ROSTER, DORM_HEAL, SEAT_COST, TREAT_COST, CURE_DAYS, INCURSION, DISPATCH,
  RECIPE_UNLOCK, cureCost } from '../game/home/costs.js';
import { upgradeCheck, upgradeStation, repairStation, assign, assignmentOf, staffedAverage, staffedBest, slotsOf, working, seatCap, buySeat,
  unlockedRecipes, taughtRecipes, treat, startCure, quirksEver, trainCheck, startTraining, rosterMax, loadoutQualities } from '../game/home/base.js';
import { capacity, armoryCount, overCapacity, stackKey, cardName, clearance, equippable, equip, unequip, autoEquip, salvage, salvageValue,
  fuse, fuseCheck, tradeUp, repair, repairCost, sell, sellPrice, scrapToObols, liftCurse, libraryGrade, picksLeft, chooseCarried, pickPile, peekPile,
  rescuePile } from '../game/home/gear.js';
import { incursionChance, fortifications } from '../game/home/incursion.js';
import { syncHome } from '../game/profile.js';
import { STATS, GRADES, GRADE_COLOURS, powerLevel } from '../game/cards/characters.js';
import { EQUIPMENT_BY_ID, rarityOf } from '../game/cards/equipment.js';
import { QUIRK_BY_ID } from '../game/cards/quirks.js';
import { INJURY_TRACKS } from '../game/cards/injuries.js';
import { ATTACK_TYPES } from '../game/cards/evidence.js';
import { seeded } from '../game/home/base.js';
import { withQuality } from '../game/equipmentPlay.js';
import { matHTML, statIcon, skillChips, skillText, skillStats, skillGradesHTML } from './cardText.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const grade = (g) => (g ? `<span class="chv-grade mini" style="--g:${GRADE_COLOURS[g] ?? '#777'}">${esc(g)}</span>` : '<span class="hb-dim">none</span>');
const TRACK = { P: 'Physical', M: 'Mental', S: 'Spiritual' };
const statLabel = (id) => (id === 'guard' ? 'Fighting / Marksmanship' : STATS.find((s) => s.id === id)?.label ?? '');
const view = { tab: 'base', station: 'dorm', open: new Set() };   // open: the stat panels unfolded (kept across redraws)

// --- reviewing stats at Home Base (designer, 2026-12-13): a character's grades, their full mat, a card's skills ------
// A roster character as a hunter would play them (stats.js characterOf: their own card, their quirks), for the
// card helpers that read { state, pl }.
const asHolder = (c) => (c ? { state: { characters: { [c.id]: c } }, pl: { character: c.id, name: c.name, quirks: (c.quirks ?? []).map((q) => q.id) } } : null);
// Every stat as icon + grade, in one line.
const gradeStrip = (c, only = null) => `<span class="hb-grades">${STATS.filter((st) => !only || only.includes(st.id)).map((st) =>
  `<span class="hb-g" title="${esc(st.label)} ${esc(c.stats[st.id] ?? 'B')}" style="--g:${GRADE_COLOURS[c.stats[st.id] ?? 'B'] ?? '#777'}">${statIcon(st.id, { title: false })}<b>${esc(c.stats[st.id] ?? 'B')}</b></span>`).join('')}</span>`;
// The stats a card's skills read (its badges, minimum grades, spells).
const cardStats = (card) => [...new Set((card?.abilities ?? []).flatMap(skillStats))];
const statWords = (c, ids) => ids.map((id) => `${STATS.find((x) => x.id === id)?.label ?? id} ${c.stats[id] ?? 'B'}`).join(', ');
// A card's skills: printed (with its +1/+2), or at a character's grades when `c` is given (their final numbers, and
// their grade in each stat it reads beside the skill's name).
function skillsHTML(card, quality = 0, c = null) {
  if (!card) return '';
  const h = asHolder(c);
  return `<ul class="eq-abilities hb-skills">${card.abilities.map((printed) => {
    const a = withQuality(printed, { quality });
    const grades = h ? `<span class="sk-grades">${skillGradesHTML(a, h)}</span>` : '';
    return `<li class="sk-row"><span class="sk-body"><span class="sk-title"><b>${esc(a.name)}</b>${grades}</span>${skillChips(a)}<span class="sk-text">${skillText(a, h)}</span></span></li>`;
  }).join('')}</ul>`;
}
// A fold-out panel; its open state survives the redraw after each action.
const fold = (key, label, body) => `<details class="hb-fold" data-fold="${esc(key)}"${view.open.has(key) ? ' open' : ''}><summary>${label}</summary><div class="hb-fold-body">${body}</div></details>`;
const rnd = () => seeded((Date.now() ^ (Math.random() * 2 ** 31)) >>> 0);

// What each station does, in a line (and its benefit now).
function doesText(prof, sid) {
  const h = prof.home, r = prof.roster, avg = staffedAverage(h, r, sid);
  switch (sid) {
    case 'shop': return `TOC seats (up to ${seatCap(h, r)} now, ${h.tocSeats} fitted) · loadout +1/+2 (${loadoutQualities(h, r, 4).join(' ')}) · Fuse · repairs`;
    case 'sanctuary': return 'Heals Spiritual injuries, cures quirks, lifts curses';
    case 'apothecary': return `Heals Physical and Mental injuries · recipes in the hunt: ${unlockedRecipes(h, r).length - 3 ? unlockedRecipes(h, r).slice(3).map(recipeName).join(', ') : 'the heals only'}`;
    case 'library': return `Identifies field gear up to ${libraryGrade(h, r) ?? 'Common'} clearance`;
    case 'armory': return `Field gear: ${armoryCount(h)} of ${capacity(h)}`;
    case 'pawn': return 'Sell gear, trade five up, change Scrap to Obols';
    case 'guard': return `Defends the base · the Incursion chance ${avg ? `−${Math.round(100 * (INCURSION.guardCut[avg] ?? 0))}%` : 'unchanged'}`;
    case 'situation': return `Warns of raids (${Math.round(100 * incursionChance(prof))}% after the next hunt) · peeks at the pile`;
    case 'dispatch': return working(h, sid) ? `Runs of ${DISPATCH[h.stations.dispatch.level].days} games: Obols, Scrap, now and then a card` : 'Scavenging runs';
    case 'yard': return `Raise a stat a rank (${h.training.length} of ${working(h, sid) ? h.stations.yard.level : 0} training)`;
    case 'altar': return 'Something slumbers here. It brings back the fallen (the after-action report).';
    case 'dorm': return `Roster ${prof.roster.characters.length} / ${rosterMax(h)} · the Resting heal ${DORM_HEAL[h.stations.dorm.level].tiers === 3 ? 'fully' : `${DORM_HEAL[h.stations.dorm.level].tiers} tier${DORM_HEAL[h.stations.dorm.level].tiers > 1 ? 's' : ''}`} every ${DORM_HEAL[h.stations.dorm.level].every === 1 ? 'game' : `${DORM_HEAL[h.stations.dorm.level].every} games`}`;
    default: return '';
  }
}
const brewsKnown = (c) => (c.recipes ?? []).filter((id) => RECIPE_BY_ID[id]?.brew);
const levelText = (st) => (st.damaged ? 'Damaged' : st.renovating ? 'Renovating' : st.level === 0 ? 'Derelict' : `Level ${st.level}`);

// --- the screen -------------------------------------------------------------------------------------------------------
export function homeBaseHTML(prof) {
  syncHome(prof);
  const h = prof.home;
  const over = overCapacity(h);
  const tabs = [['base', 'Stations'], ['roster', 'Roster'], ['armory', `Armory ${armoryCount(h)}/${capacity(h)}`], ['log', 'Log']];
  return `<button class="screen-back" data-back>‹ Back</button>
    <h2 class="screen-title">Home Base</h2>
    <p class="screen-note hb-purse">Day ${h.day} · <b>${prof.obols}</b> Obols · <b>${prof.scrap ?? 0}</b> Scrap · Roster ${prof.roster.characters.length}/${rosterMax(h)} · TOC seats ${h.tocSeats}${h.day >= INCURSION.grace ? ` · Raid chance ${Math.round(100 * incursionChance(prof))}%` : ''}</p>
    ${over ? `<p class="screen-note warn">The Armory is over capacity by ${over}: salvage, sell or upgrade it before the next hunt.</p>` : ''}
    <div class="seg hb-tabs">${tabs.map(([id, label]) => `<button data-tab="${id}" class="${view.tab === id ? 'on' : ''}">${esc(label)}</button>`).join('')}</div>
    <div class="hb-body">${view.tab === 'base' ? baseHTML(prof) : view.tab === 'roster' ? rosterHTML(prof) : view.tab === 'armory' ? armoryHTML(prof) : logHTML(prof)}</div>`;
}

// The factory board's sheet (play/homeBoard.js): one station's panel (what: { station }), or a tab (what: { tab:
// 'roster' | 'armory' | 'log' }), with a close button. Wired by wireHomeBase like the screen.
export function homeSheetHTML(prof, what) {
  syncHome(prof);
  const h = prof.home;
  const title = what.station ? '' : { roster: 'Roster', armory: `Armory · ${armoryCount(h)}/${capacity(h)}`, log: 'Log' }[what.tab] ?? '';
  const over = overCapacity(h);
  return `<button class="hb-sheet-close" data-back aria-label="Close">✕</button>
    ${title ? `<h3 class="screen-sub">${esc(title)}</h3>` : ''}
    ${over && what.tab === 'armory' ? `<p class="screen-note warn">Over capacity by ${over}: salvage, sell or upgrade before the next hunt.</p>` : ''}
    ${what.station ? stationHTML(prof, what.station) : what.tab === 'roster' ? rosterHTML(prof) : what.tab === 'armory' ? armoryHTML(prof) : logHTML(prof)}`;
}
export const stationLevelText = (st) => levelText(st);

function baseHTML(prof) {
  const h = prof.home;
  // The factory: a 3 x 5 grid of plots (the Dormitory two wide; two spare derelict plots), catwalks between them.
  const cells = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) {
    const sid = STATION_IDS.find((id) => STATIONS[id].plot[0] === x && STATIONS[id].plot[1] === y);
    if (!sid) { if (!(y === 4 && x === 1)) cells.push(`<div class="hb-plot spare"><small>Spare plot</small></div>`); continue; }
    const st = h.stations[sid];
    const staff = st.staff.length;
    cells.push(`<button class="hb-plot lvl${st.level}${st.damaged ? ' damaged' : ''}${view.station === sid ? ' on' : ''}${STATIONS[sid].wide ? ' wide' : ''}" data-station="${sid}">
      <b>${esc(STATIONS[sid].name)}</b><small>${levelText(st)}${STATIONS[sid].staffed && working(h, sid) ? ` · ${staff}/${slotsOf(h, sid)}` : ''}</small></button>`);
  }
  const f = fortifications(h);
  return `<div class="hb-map">${cells.join('')}</div>
    <p class="screen-note">The old factory: every upgrade cleans a station up and fortifies the perimeter (health ${f.perimeter}; the Armory's door ${f.door}).</p>
    ${stationHTML(prof, view.station)}`;
}

function stationHTML(prof, sid) {
  const h = prof.home, r = prof.roster, st = h.stations[sid], card = STATIONS[sid];
  const chk = upgradeCheck(prof, sid);
  const up = st.level >= card.max ? '' : st.renovating ? '<p class="screen-note">Being renovated: ready after the next hunt.</p>'
    : `<button class="${chk.ok ? 'primary' : ''}" data-up="${sid}" ${chk.ok ? '' : 'disabled'}>${st.level === 0 ? `Renovate · ${chk.cost} Obols` : `Upgrade to ${st.level + 1} · ${chk.cost} Obols${UPGRADE_GRADE[st.level + 1] && card.stat ? ` · needs ${UPGRADE_GRADE[st.level + 1]}` : ''}`}</button>
       ${chk.ok ? '' : `<small class="hb-why">${esc(chk.error ?? '')}</small>`}`;
  // Home Base synergies (home/synergies.js) working at this post now.
  const synHere = SYNERGIES.filter((x) => x.place === 'home' && (x.post === sid || (sid === 'guard' && x.post === 'guard')) && homeGrade(prof, x.id))
    .map((x) => `${x.name} ${homeGrade(prof, x.id)}`);
  const synNote = synHere.length ? `<p class="screen-note">✦ Synergies at work here: ${esc(synHere.join(', '))}</p>` : '';
  const staffing = card.staffed && working(h, sid) ? `<h3 class="screen-sub">Staff ${st.staff.length}/${slotsOf(h, sid)} · ${statLabel(card.stat)} average ${grade(staffedAverage(h, r, sid))} · best ${grade(staffedBest(h, r, sid))}</h3>
    <div class="slot-list">${st.staff.map((id) => { const c = r.characters.find((x) => x.id === id); return `<div class="slot"><div class="slot-info"><b>${esc(c?.name)}</b><small>${statLabel(card.stat)} ${esc(card.stat === 'guard' ? `${c?.stats.fighting}/${c?.stats.marksmanship}` : c?.stats[card.stat])}${sid === 'dispatch' ? ` · back in ${h.runs[id] ?? '?'} game(s)` : ''}</small></div><button class="ghost" data-unstaff="${id}">Leave</button></div>`; }).join('')}</div>
    ${st.staff.length < slotsOf(h, sid) ? `<select class="screen-select" data-staff="${sid}"><option value="">Staff someone…</option>${r.characters.filter((c) => !c.down && !['mission', 'toc', 'training'].includes(assignmentOf(prof, c.id)) && !st.staff.includes(c.id))
      .map((c) => `<option value="${c.id}">${esc(c.name)} · ${statLabel(card.stat)} ${esc(card.stat === 'guard' ? (['fighting', 'marksmanship'].map((s) => c.stats[s]).join('/')) : c.stats[card.stat])} ${sid === 'apothecary' && brewsKnown(c).length ? ` · knows ${esc(brewsKnown(c).map(recipeName).join(', '))}` : ''} (${esc(assignLabel(prof, c.id))})</option>`).join('')}</select>` : ''}` : '';
  return `<section class="hb-station"><h3 class="screen-sub">${esc(card.name)} · ${levelText(st)}</h3>
    <p class="screen-note">${esc(doesText(prof, sid))}</p>
    ${st.damaged ? `<button class="primary" data-fix="${sid}">Repair · ${INCURSION.repair} Obols</button>` : ''}
    ${up}${synNote}${staffing}${actionsHTML(prof, sid)}</section>`;
}

const assignLabel = (prof, id) => {
  const a = assignmentOf(prof, id);
  return a?.startsWith('station:') ? STATIONS[a.slice(8)].name : { rest: 'Resting', watch: 'On the Watch', training: 'Training', mission: 'On the hunt', toc: 'In the TOC', down: 'Fallen' }[a] ?? a;
};
const charOptions = (prof, filter = () => true) => prof.roster.characters.filter((c) => !c.down && filter(c)).map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');

function actionsHTML(prof, sid) {
  const h = prof.home, r = prof.roster;
  if (sid === 'shop') {
    const n = h.tocSeats + 1;
    const can = n <= 4 && n <= seatCap(h, r) && SEAT_COST[n] <= prof.obols;
    return `<h3 class="screen-sub">The van</h3><button data-seat ${can ? '' : 'disabled'}>${n > 4 ? 'All 4 seats fitted' : `Fit TOC seat ${n} · ${SEAT_COST[n]} Obols`}</button>
      <p class="screen-note">Seats: one per engineer staffed, as many as their average allows (B 1, A 2, S 3, SS 4). Fitted seats stay.</p>`;
  }
  if (sid === 'apothecary' || sid === 'sanctuary') {
    const tracks = sid === 'sanctuary' ? ['S'] : ['P', 'M'];
    const hurt = r.characters.filter((c) => !c.down && tracks.some((t) => c.injuries?.[t] > 0));
    const ok = working(h, sid) && h.stations[sid].staff.length;
    const cures = sid === 'sanctuary' ? r.characters.filter((c) => (c.quirks ?? []).some((q) => q.from !== 'curse')) : [];
    return `${ok ? '' : '<p class="screen-note">Working and staffed, it treats injuries for Obols.</p>'}
      ${ok && hurt.length ? `<h3 class="screen-sub">Treat · ${treatCost(prof, sid === 'sanctuary' ? 'S' : 'P', TREAT_COST[h.stations[sid].level])} Obols a tier${h.stations[sid].level >= 3 ? ', at once' : ', after the next hunt'}</h3><div class="slot-list">${hurt.map((c) => `<div class="slot"><div class="slot-info"><b>${esc(c.name)}</b></div>${tracks.filter((t) => c.injuries?.[t] > 0).map((t) => `<button class="ghost" data-treat="${c.id}:${t}">${TRACK[t]} ${c.injuries[t]}</button>`).join('')}</div>`).join('')}</div>` : ''}
      ${sid === 'apothecary' ? `<p class="screen-note">Recipes it unlocks for the hunts: the Equipment card (level ${RECIPE_UNLOCK.equipment.level}), Resurrect (level ${RECIPE_UNLOCK.resurrect.level}, Alchemy ${RECIPE_UNLOCK.resurrect.grade} average).</p>
        <p class="screen-note">${taughtRecipes(h, r).length ? `Taught by the staff: ${taughtRecipes(h, r).map((t) => `<b>${esc(recipeName(t.id))}</b> (Alchemy ${RECIPE_BY_ID[t.id].grade}; ${esc(t.by.join(', '))})`).join(' · ')}. Every hunter whose Alchemy is up to it can use them.` : 'Staff here teach the recipes they know to every hunter whose Alchemy is up to it.'}</p>` : ''}
      ${ok && cures.length ? `<h3 class="screen-sub">Cure a quirk · ${cureTerms(prof, CURE_DAYS[h.stations[sid].level], 0).days} games</h3><div class="slot-list">${cures.map((c) => `<div class="slot"><div class="slot-info"><b>${esc(c.name)}</b><small>${cureTerms(prof, 1, cureCost(quirksEver(c))).cost} Obols (more for each quirk they have had)</small></div>${(c.quirks ?? []).filter((q) => q.from !== 'curse').map((q) => `<button class="ghost" data-cure="${c.id}:${q.id}" ${h.cures.some((x) => x.id === c.id && x.quirk === q.id) ? 'disabled' : ''}>${esc(QUIRK_BY_ID[q.id]?.name ?? q.id)}</button>`).join('')}</div>`).join('')}</div>` : ''}
      ${sid === 'sanctuary' && ok ? h.armory.filter((s) => s.state === 'cursed').map((s) => `<button data-lift="${esc(stackKey(s))}">Lift the curse on the ${esc(cardName(s))} · ${curseTerms(prof, 8).cost} Obols</button>`).join('') : ''}`;
  }
  if (sid === 'library') {
    const waiting = h.armory.filter((s) => s.state === 'unidentified');
    return `<p class="screen-note">${waiting.length ? `Unidentified: ${waiting.map((s) => `${esc(cardName(s))} ×${s.count} (needs ${clearance(s.cardId, s.quality) ?? 'none'})`).join(', ')}. One a staffed slot each game.` : 'Nothing waiting to be identified.'}</p>
      <p class="screen-note">Clearance: Uncommon D · Rare C · Legendary B, and a grade more for each +1.</p>`;
  }
  if (sid === 'yard') {
    if (!working(h, 'yard')) return '';
    const list = h.training.map((t) => { const c = r.characters.find((x) => x.id === t.id); return `<div class="slot"><div class="slot-info"><b>${esc(c?.name)}</b><small>${statLabel(t.stat)} → ${t.to} · ${t.daysLeft} game(s) left</small></div></div>`; }).join('');
    return `${list ? `<div class="slot-list">${list}</div>` : ''}<h3 class="screen-sub">Train</h3>
      <select class="screen-select" id="hbTrainWho"><option value="">Who…</option>${charOptions(prof, (c) => !['mission', 'toc', 'training'].includes(assignmentOf(prof, c.id)))}</select>
      <select class="screen-select" id="hbTrainStat">${STATS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
      <button data-train>Start training</button><small class="hb-why" id="hbTrainNote"></small><div id="hbTrainGrades"></div>
      <p class="screen-note">Up to 4 stats, a rank each, ever. Days / Obols: ${Object.entries(TRAIN).map(([g, t]) => `${g} ${t.days}/${t.obols}`).join(' · ')}.</p>`;
  }
  if (sid === 'pawn') {
    return `<h3 class="screen-sub">Scrap</h3><button data-scrap ${(prof.scrap ?? 0) ? '' : 'disabled'}>Change 10 Scrap to Obols</button>
      <p class="screen-note">Sell and Trade-up from the Armory tab (five +0 cards of one rarity for one of the next).</p>`;
  }
  if (sid === 'dorm') return `<p class="screen-note">Levels: roster ${DORM_ROSTER.slice(1).join(' / ')}; only Resting characters heal on their own.</p>`;
  return '';
}

// The Roster (designer, 2026-12-13): every character on the same card, nothing trailing off. Top line: name and Power,
// then their state as icons (the three injury tracks, always shown, pips lit by tier, as in the game; Demoralized,
// Trained, Fallen), the assignment at the right. Then the 8 grades in fixed columns, then what they carry (always a
// line, "nothing" when empty), then the fold-outs. The words behind each icon are in its tooltip and in All stats.
const INJ_SVG = {   // (as play/panels.js DMG_SVG: claws, a brain, a skull)
  P: '<path d="M6 3.5 9.5 20M11.5 3 13.5 19.5M17 4.5 17.5 17"/>',
  M: '<path d="M9 5a3.2 3.2 0 0 0-5 3 3 3 0 0 0 0 5 3.2 3.2 0 0 0 5 4.5V5zM15 5a3.2 3.2 0 0 1 5 3 3 3 0 0 1 0 5 3.2 3.2 0 0 1-5 4.5V5z"/><path d="M9 9.5H7M15 9.5h2M9 14H6.5M15 14h2.5"/>',
  S: '<path d="M12 3a7 7 0 0 0-7 7c0 2.6 1.3 4.3 3 5.3V19h8v-3.7c1.7-1 3-2.7 3-5.3a7 7 0 0 0-7-7z"/><circle cx="9.2" cy="10.5" r="1.6"/><circle cx="14.8" cy="10.5" r="1.6"/><path d="M10.5 19v2M13.5 19v2"/>',
};
const injTier = (c, t) => { const n = c.injuries?.[t] ?? 0; return n ? INJURY_TRACKS[t].tiers[Math.min(n, 3) - 1] : null; };
function injuryIcons(c) {
  return `<span class="hb-inj">${['P', 'M', 'S'].map((t) => {
    const n = c.injuries?.[t] ?? 0, tier = injTier(c, t);
    return `<span class="inj${n ? ' hurt' : ''}" style="--trk:${ATTACK_TYPES[t].colour};--trk-soft:${ATTACK_TYPES[t].soft}" title="${esc(`${TRACK[t]}: ${tier ? `${tier.name} (${n} of 3). ${tier.text}` : 'unhurt'}`)}" role="img" aria-label="${esc(`${TRACK[t]} ${tier ? tier.name : 'unhurt'}`)}">` +
      `<span class="dmg-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${INJ_SVG[t]}</svg></span>${[1, 2, 3].map((k) => `<i class="${n >= k ? `on${k}` : ''}"></i>`).join('')}</span>`;
  }).join('')}</span>`;
}
function stateIcons(c) {
  const out = [];
  if (c.down) out.push('<span class="hb-st down" title="Fell in the last hunt: revive or bury">✝</span>');
  if (c.demoralized > 0) out.push(`<span class="hb-st" title="Demoralized: sits out ${c.demoralized} more hunt${c.demoralized === 1 ? '' : 's'}">☁<b>${c.demoralized}</b></span>`);
  if (c.trained) out.push(`<span class="hb-st" title="Trained: ${esc(Object.keys(c.trained).map(statLabel).join(', '))} (${Object.keys(c.trained).length} of 4)">▲<b>${Object.keys(c.trained).length}</b></span>`);
  return out.join('');
}
// In words, for the All stats fold: what each injury does, and the rest of their state.
function conditionHTML(c) {
  const lines = ['P', 'M', 'S'].filter((t) => injTier(c, t)).map((t) => { const tier = injTier(c, t); return `<li style="--trk-soft:${ATTACK_TYPES[t].soft}"><b class="trk">${TRACK[t]} · ${esc(tier.name)}</b> ${esc(tier.text)}</li>`; });
  if (c.demoralized > 0) lines.push(`<li><b>Demoralized</b> sits out ${c.demoralized} more hunt${c.demoralized === 1 ? '' : 's'}</li>`);
  if (c.trained) lines.push(`<li><b>Trained</b> ${esc(Object.keys(c.trained).map(statLabel).join(', '))} (${Object.keys(c.trained).length} of 4 ever)</li>`);
  return `<ul class="hb-cond">${lines.join('') || '<li>Unhurt, in good spirits.</li>'}</ul>`;
}
function rosterHTML(prof) {
  const h = prof.home;
  const opts = (c) => {
    const a = assignmentOf(prof, c.id);
    if (['mission', 'toc', 'down', 'training'].includes(a)) return `<span class="hb-assign hb-assign-fixed">${esc(assignLabel(prof, c.id))}</span>`;
    const choices = [['rest', 'Resting'], ['watch', 'On the Watch'], ...STATION_IDS.filter((sid) => STATIONS[sid].staffed && working(h, sid)).map((sid) => [`station:${sid}`, STATIONS[sid].name])];
    return `<select class="screen-select hb-assign" data-assign="${c.id}" aria-label="${esc(c.name)}’s assignment">${choices.map(([v, l]) => `<option value="${v}"${v === a ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  };
  return `<p class="screen-note">Everyone has one assignment. Only the Resting heal on their own; the Watch stands guard armed (with their equipped piece) if raiders come.</p>
    <p class="screen-note hb-key"><span>${injuryIcons({ injuries: { P: 1, M: 2, S: 3 } })} Physical · Mental · Spiritual injury: a pip a tier, the third is Death’s Door</span><span><span class="hb-st">☁</span> Demoralized</span><span><span class="hb-st">▲</span> Trained</span><span><span class="hb-st down">✝</span> Fallen</span></p>
    <button data-auto>Auto-equip everyone with nothing</button>
    <div class="hb-roster">${prof.roster.characters.map((c) => {
      const it = h.equipped[c.id];
      const card = it ? EQUIPMENT_BY_ID[it.cardId] : null;
      return `<article class="hb-rc${c.down ? ' down' : ''}">
        <div class="hb-rc-head">${grade(powerLevel(c).rating)}<b class="hb-rc-name" title="${esc(c.name)}">${esc(c.name)}</b>
          ${injuryIcons(c)}<span class="hb-rc-state">${stateIcons(c)}</span>${opts(c)}</div>
        ${gradeStrip(c)}
        <div class="hb-rc-gear"><span class="hb-rc-label">Carries</span>${it ? `<b class="hb-rc-item" title="${esc(cardName(it))}">${esc(cardName(it))}${it.state === 'cursed' ? ' <span class="hb-curse" title="Cursed">☠</span>' : ''}</b><button class="ghost hb-rc-btn" data-unequip="${c.id}">Unequip</button>` : '<span class="hb-dim">nothing</span>'}</div>
        ${fold(`char:${c.id}`, 'All stats', conditionHTML(c) + matHTML(c))}
        ${fold(`carry:${c.id}`, it ? `Skills of the ${esc(cardName(it))}` : 'Skills', card ? skillsHTML(card, it.quality | 0, c) : '<p class="screen-note">Nothing equipped: equip a card from the Armory.</p>')}
      </article>`;
    }).join('')}</div>`;
}

// Under a card's skills: who on the roster suits it, by their grades in the stats it reads (best first).
function equipFitFor(prof) {
  return (card, quality) => {
    const ids = cardStats(card);
    if (!ids.length) return '<p class="screen-note">Its skills read no stat: anyone plays it as printed.</p>';
    const list = prof.roster.characters.filter((c) => !c.down).map((c) => ({ c, v: ids.reduce((n, id) => n + GRADES.indexOf(c.stats[id] ?? 'B'), 0) }))
      .sort((a, b) => b.v - a.v);
    return `<p class="use-label hb-fit-label">The roster's grades in what it reads${quality ? ` (+${quality} lifts each a grade in play)` : ''}</p>
      <div class="slot-list hb-fit">${list.map(({ c }) => `<div class="hb-fit-row"><b>${esc(c.name)}</b>${gradeStrip(c, ids)}${prof.home.equipped[c.id] ? `<small>has the ${esc(cardName(prof.home.equipped[c.id]))}</small>` : ''}</div>`).join('')}</div>`;
  };
}
function armoryHTML(prof) {
  const equipFit = equipFitFor(prof);
  const h = prof.home;
  if (!h.armory.length) return '<p class="screen-note">The Armory is empty. Win a hunt and pick from what the team found.</p>';
  const free = (c) => !c.down && !['mission', 'toc'].includes(assignmentOf(prof, c.id));
  // The Equip menu: each name with their grades in the stats this card reads, and what they carry now.
  const who = (card) => { const ids = cardStats(card); return prof.roster.characters.filter(free).map((c) => {
    const now = h.equipped[c.id];
    return `<option value="${c.id}">${esc(c.name)}${ids.length ? ` · ${esc(statWords(c, ids))}` : ''}${now ? ` (has the ${esc(cardName(now))})` : ''}</option>`; }).join(''); };
  const stateText = { known: '', unidentified: 'Unidentified', cursed: 'Cursed', broken: 'Broken', repairing: 'Being repaired' };
  return `<p class="screen-note">Salvage: Scrap · Fuse: two copies + Scrap make one +1 higher (the shop: B for +1, A for +2) · Trade-up: tick five +0 of a rarity.</p>
    <div class="slot-list">${h.armory.map((s) => {
      const key = esc(stackKey(s)), card = EQUIPMENT_BY_ID[s.cardId], ra = rarityOf(card);
      const unid = s.state === 'unidentified';
      const f = fuseCheck(prof, s.cardId, s.quality);
      return `<div class="slot hb-stack" style="--r:${ra.colour}"><div class="slot-info"><b>${unid ? `? ${esc(ra.label)} card` : esc(cardName(s))} ×${s.count}</b>
        <small>${esc(ra.label)}${stateText[s.state] ? ` · ${stateText[s.state]}` : ''}${s.state === 'cursed' && s.curse ? ` (${esc(QUIRK_BY_ID[s.curse]?.name ?? s.curse)})` : ''}${unid ? ` · the Library needs ${clearance(s.cardId, s.quality) ?? 'none'}` : ''}</small></div>
        <div class="hb-acts">
          ${equippable(s) ? `<select class="screen-select" data-equip="${key}"><option value="">Equip…</option>${who(card)}</select>` : ''}
          ${s.state === 'broken' ? `<button class="ghost" data-repair="${key}" title="${repairCost(s, prof)} Scrap">Repair ${repairCost(s, prof)}</button>` : ''}
          ${f.ok ? `<button class="ghost" data-fuse="${key}">Fuse ${f.cost}</button>` : ''}
          ${!unid && s.state !== 'repairing' ? `<button class="ghost" data-sell="${key}">Sell ${sellPrice(s)}</button>` : ''}
          <button class="ghost" data-salvage="${key}">Scrap ${salvageValue(s)}</button>
          ${s.quality === 0 && (s.state === 'known' || s.state === 'broken') ? `<label class="hb-tick"><input type="checkbox" data-trade="${key}"> Trade</label>` : ''}
        </div>
        ${unid ? '' : fold(`card:${stackKey(s)}`, `Skills${cardStats(card).length ? ` · reads ${cardStats(card).map((id) => statIcon(id)).join('')}` : ''}`,
          skillsHTML(card, s.quality | 0) + equipFit(card, s.quality | 0))}</div>`;
    }).join('')}</div>
    <button data-tradeup disabled>Trade up the ticked five</button>`;
}

function logHTML(prof) {
  const rep = prof.home.lastReport;
  return `${rep?.incursion ? `<h3 class="screen-sub">The last raid</h3><ul class="hb-log">${rep.incursion.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}
    <h3 class="screen-sub">The base's log</h3><ul class="hb-log">${[...(prof.home.log ?? [])].reverse().map((l) => `<li><small>Day ${l.day}</small> ${esc(l.text)}</li>`).join('') || '<li>Quiet so far.</li>'}</ul>`;
}

export function wireHomeBase(el, prof, { after, back, toast }) {
  const done = (res, ok) => { if (res && res.ok === false) { toast(res.error); return; } if (ok) toast(ok); after(); };
  el.querySelector('[data-back]')?.addEventListener('click', back);
  el.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { view.tab = b.dataset.tab; after(); }));
  el.querySelectorAll('[data-station]').forEach((b) => b.addEventListener('click', () => { view.station = b.dataset.station; after(); }));
  el.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => done(upgradeStation(prof, b.dataset.up))));
  el.querySelectorAll('[data-fix]').forEach((b) => b.addEventListener('click', () => done(repairStation(prof, b.dataset.fix, INCURSION.repair))));
  el.querySelectorAll('[data-staff]').forEach((s) => s.addEventListener('change', () => s.value && done(assign(prof, s.value, `station:${s.dataset.staff}`))));
  el.querySelectorAll('[data-unstaff]').forEach((b) => b.addEventListener('click', () => done(assign(prof, b.dataset.unstaff, 'rest'))));
  el.querySelector('[data-seat]')?.addEventListener('click', () => done(buySeat(prof), 'A seat is fitted in the van.'));
  el.querySelectorAll('[data-treat]').forEach((b) => b.addEventListener('click', () => { const [id, t] = b.dataset.treat.split(':'); done(treat(prof, id, t)); }));
  el.querySelectorAll('[data-cure]').forEach((b) => b.addEventListener('click', () => { const [id, q] = b.dataset.cure.split(':'); done(startCure(prof, id, q), 'The cure has begun.'); }));
  el.querySelectorAll('[data-lift]').forEach((b) => b.addEventListener('click', () => done(liftCurse(prof, b.dataset.lift), 'The curse is lifted.')));
  const who = el.querySelector('#hbTrainWho'), stat = el.querySelector('#hbTrainStat'), note = el.querySelector('#hbTrainNote');
  const trainNote = () => { if (!who?.value) { if (note) note.textContent = ''; return; } const ch = prof.roster.characters.find((x) => x.id === who.value); const c = trainCheck(prof, who.value, stat.value); note.textContent = `${statLabel(stat.value)} now ${ch?.stats[stat.value] ?? 'B'} · ${c.ok ? `to ${c.to}: ${c.days} game(s), ${c.obols} Obols` : c.error}`; };
  const trainGrades = () => { const g = el.querySelector('#hbTrainGrades'); const ch = prof.roster.characters.find((x) => x.id === who?.value); if (g) g.innerHTML = ch ? gradeStrip(ch) : ''; };
  who?.addEventListener('change', () => { trainNote(); trainGrades(); }); stat?.addEventListener('change', trainNote);
  el.querySelectorAll('details[data-fold]').forEach((d) => d.addEventListener('toggle', () => { if (d.open) view.open.add(d.dataset.fold); else view.open.delete(d.dataset.fold); }));
  el.querySelector('[data-train]')?.addEventListener('click', () => who.value && done(startTraining(prof, who.value, stat.value), 'Off to the Training Yard.'));
  el.querySelector('[data-scrap]')?.addEventListener('click', () => done(scrapToObols(prof, 10)));
  el.querySelectorAll('[data-assign]').forEach((s) => s.addEventListener('change', () => done(assign(prof, s.dataset.assign, s.value))));
  el.querySelectorAll('[data-unequip]').forEach((b) => b.addEventListener('click', () => done(unequip(prof, b.dataset.unequip))));
  el.querySelector('[data-auto]')?.addEventListener('click', () => { autoEquip(prof, prof.roster.characters.filter((c) => !c.down).map((c) => c.id)); after(); });
  el.querySelectorAll('[data-equip]').forEach((s) => s.addEventListener('change', () => s.value && done(equip(prof, s.value, s.dataset.equip))));
  el.querySelectorAll('[data-repair]').forEach((b) => b.addEventListener('click', () => done(repair(prof, b.dataset.repair), 'To the Mechanic Shop: back after the next hunt.')));
  el.querySelectorAll('[data-fuse]').forEach((b) => b.addEventListener('click', () => { const [cardId, q] = b.dataset.fuse.split('|'); done(fuse(prof, cardId, Number(q)), 'Fused.'); }));
  el.querySelectorAll('[data-sell]').forEach((b) => b.addEventListener('click', () => done(sell(prof, b.dataset.sell))));
  el.querySelectorAll('[data-salvage]').forEach((b) => b.addEventListener('click', () => done(salvage(prof, b.dataset.salvage))));
  const ticks = [...el.querySelectorAll('[data-trade]')];
  const tb = el.querySelector('[data-tradeup]');
  ticks.forEach((t) => t.addEventListener('change', () => { if (tb) tb.disabled = ticks.filter((x) => x.checked).length !== 5; }));
  tb?.addEventListener('click', () => {
    const keys = ticks.filter((x) => x.checked).map((x) => x.dataset.trade);
    const res = tradeUp(prof, keys, rnd());
    done(res, res.ok ? `Traded up: ${res.lines?.length ? cardName(res.card) : 'a card for the Library to identify'}.` : null);
  });
}

// --- the after-action: the pile and the pick (field gear §2), and the base's report ---------------------------------------
export function pileHTML(prof) {
  const pick = prof.pending?.pile;
  if (!pick) return '';
  const left = picksLeft(pick);
  const face = (k) => {
    const c = pick.cards[k];
    const ra = rarityOf(EQUIPMENT_BY_ID[c.cardId]);
    const shown = pick.done || pick.taken.includes(k) || pick.peeked.includes(k);
    const taken = pick.taken.includes(k);
    return `<button class="hb-card${shown ? ' up' : ''}${taken ? ' taken' : ''}${c.quality ? ' foil' : ''}${ra.label === 'Legendary' ? ' legend' : ''}" style="--r:${ra.colour}" data-pick="${k}" ${pick.done && !(pick.rescue && !taken) ? 'disabled' : ''}>
      ${shown ? `<b>${c.cursed ? `? ${esc(ra.label)}` : esc(cardName(c))}</b><small>${esc(ra.label)}${taken ? ' · taken' : pick.done ? ' · gone' : ' · peeked'}</small>` : '<b>?</b>'}</button>`;
  };
  // First, one card the team carried, by name (designer, 2026-12-28): listed by name, so its place in the pile isn't told.
  if (pick.open && !pick.done) {
    const seen = new Set();
    const mine = pick.cards.map((c, k) => ({ c, k })).filter(({ c, k }) => c.carried && !pick.taken.includes(k) && !seen.has(`${c.cardId}:${c.quality}`) && seen.add(`${c.cardId}:${c.quality}`))
      .sort((a, b) => cardName(a.c).localeCompare(cardName(b.c)));
    return `<section class="rw-block"><h3 class="screen-sub">What the team carried</h3>
      <p class="screen-note">Choose ${pick.open}${pick.taken.length ? ' more' : ''} card${pick.open === 1 ? '' : 's'} to keep.${left > pick.open ? ` Then pick ${left - pick.open} blind from the rest of the ${pick.cards.length} the team found.` : ''}</p>
      <div class="hb-pile">${mine.map(({ c, k }) => {
        const ra = rarityOf(EQUIPMENT_BY_ID[c.cardId]);
        return `<button class="hb-card up${c.quality ? ' foil' : ''}${ra.label === 'Legendary' ? ' legend' : ''}" style="--r:${ra.colour}" data-keep="${k}"><b>${esc(cardName(c))}</b><small>${esc(ra.label)}</small></button>`;
      }).join('')}</div>
      <div class="hb-pile-foot"><button data-keep-none>${pick.taken.length ? `Pick the other ${left} blind` : `Pick all ${left} blind instead`}</button></div></section>`;
  }
  return `<section class="rw-block"><h3 class="screen-sub">What the team found · ${pick.cards.length} cards</h3>
    <p class="screen-note">${pick.done ? (pick.rescue ? 'The Library can rescue one of the ones that got away.' : 'The ones you didn\'t take are gone.') : `Pick ${left} blind${pick.peeks - pick.peeked.length > 0 ? ` (peek at ${pick.peeks - pick.peeked.length} first: hold Shift or use Peek)` : ''}.`}</p>
    <div class="hb-pile">${pick.cards.map((_, k) => face(k)).join('')}</div>
    ${pick.done ? '<div class="hb-pile-foot"><button class="primary" data-pile-done>Continue ›</button></div>'
    : pick.peeks - pick.peeked.length > 0 ? '<div class="hb-pile-foot"><label class="hb-tick"><input type="checkbox" id="hbPeek"> Peek instead of taking</label></div>' : ''}</section>`;
}
export function wirePile(el, prof, { after, toast, close }) {
  const pick = prof.pending?.pile;
  if (!pick) return;
  el.querySelectorAll('[data-keep]').forEach((b) => b.addEventListener('click', () => {
    const res = chooseCarried(prof, pick, Number(b.dataset.keep));
    if (!res.ok) { toast(res.error); return; }
    toast(`${cardName(res.card)} goes to the Armory.`);
    after();
  }));
  el.querySelector('[data-keep-none]')?.addEventListener('click', () => { chooseCarried(prof, pick, null); after(); });
  el.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', (ev) => {
    const k = Number(b.dataset.pick);
    const peek = ev.shiftKey || el.querySelector('#hbPeek')?.checked;
    const res = pick.done ? rescuePile(prof, pick, k) : peek ? peekPile(pick, k) : pickPile(prof, pick, k);
    if (!res.ok) { toast(res.error); return; }
    if (!peek) toast(`${res.card.cursed ? 'Something strange' : cardName(res.card)} goes to the Armory.`);
    after();
  }));
  el.querySelector('[data-pile-done]')?.addEventListener('click', close);
}
export function reportHTML(rep) {
  if (!rep?.lines?.length) return '';
  return `<section class="rw-block"><h3 class="screen-sub">${rep.incursion ? 'Back at the base: raiders!' : 'Back at the base'}</h3>
    <ul class="hb-log">${rep.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></section>`;
}
