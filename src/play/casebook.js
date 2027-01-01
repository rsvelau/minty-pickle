// The Casebook and Field Guide: one book over the whole screen, laid out so that nothing needs scrolling.
// Every page has the same frame: the tabs, the page, and at the foot the two buttons that matter (Name the monster,
// Skip to midnight), always in sight, saying why when they can't be used yet.
// Text marked `.cl` is cut to the lines that fit (fitPage) and opens in full with a tap (`data-more`: its title).

import { MONSTER_BY_ID, DAMAGE_KINDS } from '../game/cards/monsters.js';
import { MONSTER_TEXT } from '../game/cards/monsterText.js';
import { evidenceLabel, ATTACK_TYPES, LAIRS, OBSERVATIONS } from '../game/cards/evidence.js';
import { EQUIPMENT_BY_ID } from '../game/cards/equipment.js';
import { matchesEvidence, foundOf } from '../game/mystery.js';
import { TIERS, TIER_INFO, splitAttacks } from '../game/attackTiers.js';
import { killObjective, FINISH_AFTER, roundsUntilFinish } from '../game/equipmentPlay.js';
import { eventCard } from '../game/decks.js';
import { canSkipToMidnight } from '../game/rules.js';
import { scriptOf, mapSites, knownMonster } from '../game/objectives/scripts.js';
import { progressLines } from '../game/objectives/verbs.js';
import { grid } from '../app/config.js';
import { $ } from '../app/dom.js';
import { toast } from '../app/files.js';
import { __set_camTween, camera, cellToWorld, controls } from '../render/scene.js';
import { play } from './playView.js';
import { othersActing } from './bots.js';
import { showSheet, hideSheet } from './sheets.js';
import { dmgIcon, esc, kindType, monsterText, placeLabel, tierObolHTML } from './panels.js';

// tab: 'case' | 'guide'; id: the monster page open in the guide (null: the list); page: of the list;
// sure: the button tapped once and waiting for its second tap ('name:<id>', 'skip', 'done').
const caseUI = { tab: 'case', id: null, page: 0, showAll: false, sure: null, drawn: '' };
const MAX_LINES = 9;
const ROW = 42;   // a name in the list, in pixels (style.css .cb-idx)

export function initCasebook() {
  $('#caseClose').addEventListener('click', closeCasebook);
  $('#casebook').addEventListener('click', onTap);
  window.addEventListener('resize', () => { if (!$('#casebook').hidden) { caseUI.drawn = ''; renderCasebook(); } });
}
export function markCaseNew() { $('#caseBadge').hidden = !$('#casebook').hidden; }
export function openCasebook(tab) {
  if (tab) caseUI.tab = tab;
  $('#caseBadge').hidden = true;
  caseUI.drawn = ''; caseUI.sure = null;
  showSheet('casebook');   // (first: the page is fitted to its size on the screen)
  renderCasebook();
}
export function closeCasebook() { caseUI.sure = null; $('#casePop').hidden = true; hideSheet('casebook'); }

const suspects = (my) => {
  const found = foundOf(my);
  const pool = my.pool.map((id) => MONSTER_BY_ID[id]).sort((a, b) => a.name.localeCompare(b.name));
  return { found, pool, fits: pool.filter((c) => matchesEvidence(c, found)) };
};

export function renderCasebook() {
  const my = play.state.mystery;
  const body = $('#caseBody'), foot = $('#caseFoot');
  if (my && !my.pool.includes(caseUI.id)) caseUI.id = null;
  const onMonster = caseUI.tab === 'guide' && caseUI.id;
  document.querySelectorAll('[data-ctab]').forEach((b) => {
    b.classList.toggle('on', b.dataset.ctab === caseUI.tab);
    b.setAttribute('aria-selected', String(b.dataset.ctab === caseUI.tab));
    if (b.dataset.ctab === 'guide') b.textContent = onMonster ? '↩ Field Guide' : 'Field Guide';
  });
  if (!my) {
    foot.hidden = true;
    body.innerHTML = '<p>No mystery in this game. Choose <b>Mystery</b> under Game settings → Monster.</p>';
    caseUI.drawn = '';
    return;
  }
  foot.hidden = false;
  const s = suspects(my);
  const footer = footHTML(my, s);
  const page = caseUI.tab === 'case' ? casePage(my, s) : onMonster ? monsterPage(MONSTER_BY_ID[caseUI.id], s) : listPage(s, body);
  // Drawn on every update of the game: only when something changed, so a tap is never lost to a redraw.
  if (footer + page === caseUI.drawn) return;
  caseUI.drawn = footer + page;
  foot.innerHTML = footer;
  body.innerHTML = page;
  fitPage(body);
}

// Cut the long texts to as many lines as the page has room for, then give what's left over to the ones still cut.
function fitPage(body) {
  const over = () => body.scrollHeight > body.clientHeight;
  let n = MAX_LINES;
  body.style.setProperty('--n', n);
  while (n > 1 && over()) body.style.setProperty('--n', --n);
  const cut = (e) => e.scrollHeight > e.clientHeight + 1;
  for (let k = n + 1; k <= MAX_LINES; k++) {
    for (const e of body.querySelectorAll('.cl')) {
      if (!cut(e)) continue;
      const was = e.style.getPropertyValue('--n');
      e.style.setProperty('--n', k);
      if (over()) { if (was) e.style.setProperty('--n', was); else e.style.removeProperty('--n'); }
    }
  }
}

// --- Taps --------------------------------------------------------------------------------
function pop(title, html, cell = null) {
  $('#casePop').innerHTML = `<div class="cb-card"><h4>${title}</h4><div>${html}</div>` +
    (cell === null ? '' : `<button type="button" class="ink" data-goto="${cell}">Show it on the board</button>`) + '</div>';
  $('#casePop').hidden = false;
}
function showCell(i) {
  closeCasebook();
  const { x, y } = grid.coords(i);
  const p = cellToWorld(x, y);
  const offset = camera.position.clone().sub(controls.target);
  __set_camTween({ t: 0, fromPos: camera.position.clone(), fromTarget: controls.target.clone(), toPos: p.clone().add(offset), toTarget: p });
}
function onTap(ev) {
  const b = ev.target.closest('button');
  if (!$('#casePop').hidden) {
    if (b?.dataset.goto) showCell(Number(b.dataset.goto)); else $('#casePop').hidden = true;
    return;
  }
  if (!b || b.id === 'caseClose') return;
  const d = b.dataset;
  // The buttons that can't be taken back: tap, then tap again. Not a browser confirm(): sandboxed pages (the
  // published one) block it, and it answers "no" without showing anything.
  const key = d.name ? `name:${d.name}` : b.id === 'skipMidnight' ? 'skip' : b.id === 'objDone' ? 'done' : null;
  if (key) {
    if (b.getAttribute('aria-disabled') === 'true') return;
    if (caseUI.sure !== key) caseUI.sure = key;
    else { caseUI.sure = null; act(key, d.name); if ($('#casebook').hidden) return; }
    renderCasebook();
    return;
  }
  caseUI.sure = null;
  if (d.ctab) { caseUI.tab = d.ctab; caseUI.id = null; }
  else if (d.monster) { caseUI.tab = 'guide'; caseUI.id = d.monster; }
  else if (d.all !== undefined) { caseUI.showAll = !caseUI.showAll; caseUI.page = 0; }
  else if (d.page) caseUI.page = Number(d.page);
  else if (d.evidence) evidencePop(d.evidence);
  else if (d.tiers !== undefined) pop('What the Attacks mean', tiersHelp());
  else if (d.more) pop(esc(d.more), (b.querySelector('.cl') ?? b).innerHTML);
  renderCasebook();
}
function act(key, monster) {
  const seat = play.session.state.cur;
  if (key === 'done') { play.session.dispatch({ type: 'objective', seat }); return; }
  const r = play.session.dispatch(key === 'skip' ? { type: 'midnight', seat } : { type: 'name', monster, seat });
  if (r.ok) closeCasebook();
  else toast(r.error === 'already named' ? 'The team has already named it.' : r.error ?? 'Not right now.');
}

// --- The foot: Name the monster and Skip to midnight ------------------------------------------------
function footHTML(my, { fits }) {
  const st = play.session.state;
  const btn = (attrs, title, small, off, sure) =>
    `<button type="button" ${attrs} class="${off ? 'off' : sure ? 'sure' : 'go'}"${off ? ' aria-disabled="true"' : ''}><b>${title}</b><small>${small}</small></button>`;
  const known = MONSTER_BY_ID[knownMonster(st)];
  if (my.revealed || st.midnightDone) {
    const sc = known && scriptOf(known.id);
    const byHand = known && !killObjective(known) && !st.objectiveDone && !st.won && !sc?.played;   // (played at the table)
    return (known ? btn(`data-monster="${known.id}"`, `Read the ${esc(known.name)}`, 'Its card in the Field Guide') : '') +
      (byHand ? btn('id="objDone"', caseUI.sure === 'done' ? 'Tap again to confirm' : 'Objective achieved', 'Mark it for the team', false, caseUI.sure === 'done') : '');
  }
  let name;
  if (my.guess) name = btn('', my.guess.correct ? '✓ Named' : '✗ Wrong name', esc(MONSTER_BY_ID[my.guess.id]?.name ?? ''), true);
  else {
    // The suspect being read, or the only one left.
    const c = (caseUI.tab === 'guide' && fits.find((x) => x.id === caseUI.id)) || (fits.length === 1 ? fits[0] : null);
    const sure = c && caseUI.sure === `name:${c.id}`;
    name = !c ? btn('', 'Name the monster', caseUI.id && caseUI.tab === 'guide' ? 'This one is ruled out' : 'Open a suspect first', true)
      : play.state.phase === 'nostart' ? btn('', 'Name the monster', 'The game hasn’t started', true)
        : btn(`data-name="${c.id}"`, sure ? `Tap again: ${esc(c.name)}` : `Name the ${esc(c.name)}`, sure ? 'You can’t change it' : 'One try, for Initiative', false, sure);
  }
  const nFound = my.found.filter((f) => f.kind !== 'attack').length + (my.attack ? 1 : 0);
  const why = !my.identified ? (nFound < 5 ? `${nFound} of 5 evidence found` : my.guess ? 'The evidence doesn’t settle it' : 'Name the right suspect first')
    : st.players[st.cur]?.bot || othersActing() ? 'On your own turn'
      : canSkipToMidnight(st) ? 'At the start of a turn, before rolling' : null;
  const sure = caseUI.sure === 'skip' && !why;
  return name + btn('id="skipMidnight"', sure ? 'Tap again to skip' : 'Skip to midnight', why ?? 'It rises now', !!why, sure);
}

// --- The Casebook -----------------------------------------------------------------------------
const evidenceOf = (my) => {
  const obs = my.found.filter((f) => f.kind === 'observation');
  return { attack: my.attack, lair: my.found.find((f) => f.kind === 'lair'), o0: obs[0], o1: obs[1], o2: obs[2] };
};
const kindOf = (slot) => (slot[0] === 'o' ? 'observation' : slot);
const trailed = (f) => f.shown >= 0 && f.shown !== f.cell;
function evidencePop(slot) {
  const f = evidenceOf(play.state.mystery)[slot], kind = kindOf(slot);
  if (!f) { pop('Not found yet', kind === 'attack' ? 'Revealed when it attacks someone.' : 'Turn over an Evidence card: investigate, and draw an Evidence Obol.'); return; }
  const text = kind === 'observation' ? OBSERVATIONS[f.code]?.text : '';
  const who = f.seat === null ? 'Revealed at midnight' : play.state.players[f.seat]?.name ?? '';
  pop(esc(evidenceLabel(kind, f.code)), (text ? `<p>${esc(text)}</p>` : '') +
    `<p class="cb-soft">${esc(who)} · ${trailed(f) ? `found at ${placeLabel(f.cell)}, the trail leads to ${placeLabel(f.shown)}` : placeLabel(f.cell)} · ${esc(f.time)}</p>`, f.shown ?? f.cell);
}
const tiersHelp = () => `<ul class="cb-tiers">${TIERS.map((t) => `<li>${tierObolHTML(t)} <b>${esc(TIER_INFO[t].label)}</b>: ${esc(TIER_INFO[t].text)}</li>`).join('')}</ul>` +
  '<p>How hard it strikes tells its strength. A monster’s bag holds only so many Attacks of each kind (the Field Guide lists them), so every one seen can rule monsters out.</p>';
const bagText = (c, found) => { const bag = splitAttacks(c.stars, found.attackTotal ?? 7); return TIERS.filter((t) => bag[t] > 0).map((t) => `${bag[t]} ${esc(TIER_INFO[t].short)}`).join(', '); };

function casePage(my, { found, fits, pool }) {
  const ev = evidenceOf(my), counts = my.tierCounts ?? {};
  const tile = (slot, label, wide) => {
    const f = ev[slot], kind = kindOf(slot);
    return `<button type="button" class="cb-ev${wide ? ' wide' : ''}${f ? '' : ' none'}" data-evidence="${slot}"><span class="cb-lab">${label}</span>` +
      `<b${kind === 'attack' && f ? ` class="dmg-${f.code}"` : ''}>${f ? `${kind === 'attack' ? `${dmgIcon(f.code)} ` : ''}${esc(evidenceLabel(kind, f.code))}` : 'Not found'}</b>` +
      (f ? `<i>${f.seat === null ? 'At midnight' : placeLabel(f.shown >= 0 ? f.shown : f.cell)}</i>` : '') + '</button>';
  };
  const st = play.session.state;
  const known = MONSTER_BY_ID[knownMonster(st)];
  const cap = innerHeight < 600 && innerHeight > innerWidth ? 2 : 4;
  const row = (c) => `<button type="button" data-monster="${c.id}"><b>${esc(c.name)}</b><small>${bagText(c, found)}</small></button>`;
  const wrong = my.guess && !my.guess.correct ? `<p>You named the <b>${esc(MONSTER_BY_ID[my.guess.id]?.name ?? '')}</b>, but it was wrong.</p>` : '';
  const right = known
    ? `<h4>It’s the ${esc(known.name)}</h4>${wrong || (my.guess && !my.revealed ? '<p><b>Initiative:</b> its spawn point is marked ☠.</p>' : '')}${objectiveHTML(known)}`
    : `<h4>${fits.length === 1 ? 'One suspect left' : `${fits.length} of ${pool.length} suspects left`}</h4>${wrong}<div class="cb-sus">` +
      (fits.length <= cap ? fits.map(row).join('') : `${(fits.length > 12 ? [] : fits.slice(0, cap - 1)).map(row).join('')}<button type="button" data-ctab="guide"><b>All ${fits.length} suspects</b><small>Field Guide</small></button>`) + '</div>';
  return `<div class="cb-cols"><div class="cb-col"><div class="cb-board">${tile('attack', 'Attack', true)}${tile('lair', 'Lair', true)}` +
    `${[0, 1, 2].map((k) => tile(`o${k}`, `Observation ${k + 1}`)).join('')}</div>` +
    `<button type="button" class="cb-tally" data-tiers title="What the Attacks mean">${TIERS.map((t) =>
      `<span><b>${counts[t] ?? ((my.tiersSeen ?? []).includes(t) ? 1 : 0)}</b>${tierObolHTML(t)} ${esc(TIER_INFO[t].short)}</span>`).join('')}</button>` +
    `</div><div class="cb-col">${right}${mapEffectsHTML()}</div></div>`;
}

// The monster's objective, once it is known (revealed at midnight, identified by all the evidence, or named right early).
function objectiveHTML(card) {
  const st = play.session.state;
  const kill = killObjective(card), done = st.objectiveDone, sc = scriptOf(card.id);
  const left = roundsUntilFinish(st);
  const more = (title, html, cls = '') => `<button type="button" class="cb-line${cls}" data-more="${title}"><span class="cl">${html}</span></button>`;
  const status = kill ? 'Destroy it to win.'
    : done ? `Achieved.${st.monsters.length ? ' Now destroy it one more time.' : ''}`
      : st.objectivePending ? `<b>Done</b>: it takes hold ${left === null ? `${FINISH_AFTER} rounds after the monster rises` : `in ${left} round${left === 1 ? '' : 's'}`}. Hold out till then.`
        : sc?.played ? '' : 'Play it at the table, then mark it below. Until then, destroying it only sends it back to its Lair.';
  // The steps (src/game/objectives/scripts.js), with where each site is on this map.
  const sites = mapSites(grid);
  const where = (at) => (at === 'lair' || at === 'start' || at === 'any' ? '' : (sites[at] ?? []).map(placeLabel).join(', '));
  return more('Objective', `${monsterText((MONSTER_TEXT[card.id]?.goal ?? card.objective).replace(/\.$/, ''))}. ${status}`, ' cb-goal') +
    (sc ? `<div class="cb-list">${sc.steps.map((s, k) => more(`Step ${k + 1}`, `<b>${k + 1}.</b> ${monsterText(s.text)}${where(s.at) ? ` <span class="cb-soft">${where(s.at)}</span>` : ''}`)).join('')}</div>` : '') +
    // What the game is tracking (objectives/verbs.js).
    (sc?.played ? more('Progress', progressLines(st).map(esc).join(' · '), ' cb-now') : '');
}

// What's on the map: survivors, the Global Event, hazards, doors.
function mapEffectsHTML() {
  const st = play.session.state;
  const bits = [];
  const sv = st.survivors ?? { live: 0, die: 0 };
  if (sv.live || sv.die) bits.push(`Survivors: <b>${sv.live}</b> lived, <b>${sv.die}</b> died.`);
  if (st.global) bits.push(`Global: <b>${esc(eventCard(st.global.id)?.name ?? '')}</b>.`);
  const hz = (st.hazards ?? []).filter((h) => !h.used);
  if (hz.length) bits.push(`On the map: ${hz.map((h) => `${esc(h.roots ? 'Roots Grown Overnight' : eventCard(h.id)?.name ?? EQUIPMENT_BY_ID[h.id]?.name ?? { flood: 'Floodwater', 'live-wire': 'Live Wire' }[h.id] ?? h.id)} at ${placeLabel(h.cell)}${h.by === 'player' ? ' (trap)' : ''}`).join(', ')}.`);
  const blocked = Object.values(st.doors ?? {}).filter((v) => v === 'blocked').length;
  if (blocked) bits.push(`${blocked} door${blocked === 1 ? '' : 's'} blocked.`);
  if (st.lockdown) bits.push('<b>Lockdown</b>: every door is locked. Touch a Key space to open them all for good.');
  if (st.allDoorsOpen) bits.push('Every door is unlocked for good.');
  return bits.length ? `<button type="button" class="cb-line cb-map" data-more="In the town"><span class="cl">${bits.join(' ')}</span></button>` : '';
}

// --- The Field Guide ----------------------------------------------------------------------------
function listPage({ fits, pool }, body) {
  const list = caseUI.showAll ? pool : fits;
  const cs = getComputedStyle(body);
  const w = body.clientWidth, h = body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const cols = w > 600 ? 3 : 2;
  const per = cols * Math.max(2, Math.floor((h - 48) / ROW));
  const pages = Math.max(1, Math.ceil(list.length / per));
  caseUI.page = Math.min(caseUI.page, pages - 1);
  const p = caseUI.page, turn = (to, sign, label) => `<button type="button" data-page="${(to + pages) % pages}" aria-label="${label}">${sign}</button>`;
  return `<div class="cb-bar"><span>${caseUI.showAll ? `All ${pool.length} monsters` : `${fits.length} of ${pool.length} fit the evidence`}</span>` +
    (fits.length < pool.length ? `<button type="button" data-all>${caseUI.showAll ? 'Suspects only' : 'Show all'}</button>` : '') +
    (pages > 1 ? `<span class="cb-turn">${turn(p - 1, '‹', 'Previous page')}${p + 1} of ${pages}${turn(p + 1, '›', 'Next page')}</span>` : '') + '</div>' +
    `<div class="cb-idx" style="--cols:${cols}">${list.slice(p * per, (p + 1) * per).map((c) =>
      `<button type="button" data-monster="${c.id}"${fits.includes(c) ? '' : ' class="out"'}>${esc(c.name)}</button>`).join('')}</div>`;
}

// A monster's page, the same for every monster: its numbers, its evidence (lit where it matches), the objective,
// its abilities by die face, its rules, the weakness track. The words come from cards/monsterText.js.
export function monsterPage(c, { found, fits, pool }) {
  const tx = MONSTER_TEXT[c.id] ?? {};
  const round = fits.includes(c) ? fits : pool, at = round.indexOf(c);
  const go = (n) => round[(at + n + round.length) % round.length].id;
  const stat = (v, l, title) => `<span title="${title}"><b>${v ?? '∞'}</b><small>${l}</small></span>`;
  const kinds = (list) => list.map((k) => `<span class="cb-nb">${DAMAGE_KINDS[k].icon} ${esc(DAMAGE_KINDS[k].label)}</span>`).join(', ') || 'nothing';
  const mark = (html, hit) => `<span class="cb-mk${hit ? ' hit' : ''}">${html}</span>`;
  const seen = (kind, code) => found.cards.some((f) => f.kind === kind && f.code === code);
  // Rules: loose lines and headed groups alike, one line each; one that opens with an ability's name joins that ability.
  const rules = (tx.rules ?? [c.note]).filter(Boolean).map((r) => (typeof r === 'string' ? r : `${r.h}: ${r.items.join(' ')}`));
  if (tx.solo && (play.state?.config?.players ?? play.state?.players?.length) === 1) rules.push(`Playing solo: ${tx.solo.join(' ')}`);
  if (tx.abilityNote) rules.push(tx.abilityNote);
  const cap = (s) => s[0].toUpperCase() + s.slice(1);
  const abil = c.abilities.map((a) => {
    const k = tx.abilityRows ? -1 : rules.findIndex((r) => r.startsWith(`${a.name}:`));
    const extra = k < 0 ? '' : ` ${cap(rules.splice(k, 1)[0].slice(a.name.length + 1).trim())}`;
    const always = a.roll === 'Persistent', t = kindType(a.kind);
    const text = tx.abilityRows ? `<b>${monsterText(tx.says?.[a.name] ?? a.name)}</b>` : `<b>${esc(a.name)}.</b> ${monsterText((tx.says?.[a.name] ?? a.text) + extra)}`;
    return `<button type="button" class="cb-ab" data-more="${esc(a.name)}"><span class="cb-die${t ? ` k-${t}` : ''}" title="${always ? 'Always in effect' : 'When its action die rolls this'}">${always ? '●' : esc(a.roll).replace('-', '–')}</span>` +
      `<span class="cl">${text}</span></button>`;
  }).join('');
  const rule = (r) => {
    const m = /^([^:.]{2,26}):\s*(.+)$/s.exec(r);
    return `<button type="button" class="cb-line" data-more="${m ? esc(m[1]) : 'Rule'}"><span class="cl">${m ? `<b>${esc(m[1])}.</b> ${monsterText(cap(m[2]))}` : monsterText(r)}</span></button>`;
  };
  const hits = (w) => (w.hits === null ? 'Any time' : `${w.hits} hit${w.hits === 1 ? '' : 's'}`);
  return `<div class="cb-top"><button type="button" data-monster="${go(-1)}" aria-label="Previous monster">‹</button>` +
      `<div><h4>${esc(c.name)}</h4><span>${esc(c.traits.join(', '))}</span></div>` +
      `<button type="button" data-monster="${go(1)}" aria-label="Next monster">›</button></div>` +
    `<div class="cb-cols"><div class="cb-col">` +
      `<div class="cb-nums">${stat(c.hp, 'health', 'Health')}${stat(c.toughness, 'tough', 'Toughness: damage up to this much doesn’t get through')}${stat(c.badge, 'dice', 'Action dice it rolls each round')}` +
        `<p><b>Weak</b> ${kinds(c.weakness)}<br><b>Immune</b> ${kinds(c.immune)}</p></div>` +
      `<div class="cb-marks">${mark(`${dmgIcon(c.evidence.attack)} ${esc(ATTACK_TYPES[c.evidence.attack].label)}`, found.attack === c.evidence.attack)}` +
        c.evidence.observations.map((o) => mark(esc(OBSERVATIONS[o].label), seen('observation', o))).join('') +
        mark(`⚰ ${esc(LAIRS[c.evidence.lair].label)}`, seen('lair', c.evidence.lair)) + mark(`Attacks: ${bagText(c, found)}`) + '</div>' +
      `<button type="button" class="cb-line cb-goal" data-more="Objective"><span class="cl">${monsterText(tx.goal ?? c.objective)}</span></button>` +
    `</div><div class="cb-col">` +
      `<div class="cb-list">${abil}</div>` +
      (rules.length ? `<div class="cb-list cb-rules">${rules.map(rule).join('')}</div>` : '') +
      (c.weaknessTrack.length ? `<div class="cb-track" title="Hits with what it is weak to">${c.weaknessTrack.map((w, k) =>
        `<button type="button" data-more="Weakness track: ${hits(w)}"><b>${hits(w)}</b><span class="cl">${monsterText(tx.track?.[k] ?? w.text)}</span></button>`).join('')}</div>` : '') +
    '</div></div>';
}
