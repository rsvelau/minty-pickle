// How an Equipment skill reads (docs/STATS_AND_CARDS_SPEC.md §5b, §6): its name, a line of chips (range,
// damage kind, dice, requirement in words, limit), then the effect sentence with {N} filled in.
//
// {N} is the skill's badged number. With no holder (Card viewer, Scouting, a Care Package) it's the printed
// number followed by its stat badge(s). In a player's hands (Skills sheet, Use dialog) it's their final number,
// red when lower than printed, green when higher; tap it for the working ("5 printed − 2 (Marksmanship D) = 3").
// Stat badges: one icon per stat in its colour (white strokes), repeated once per badge.
import { STATS, GRADE_MOD, SPEED_MOD, GRADE_COLOURS, powerLevel } from '../game/cards/characters.js';
import { matRules } from '../game/stats.js';
import { DAMAGE_KINDS } from '../game/cards/monsters.js';
import { requirementWords } from '../game/cards/requirements.js';
import { scaledFx, statShift, skillGrade } from '../game/equipmentPlay.js';
import { quirksOf, QUIRK_BY_ID, QUIRK_MAX } from '../game/cards/quirks.js';
import { RECIPE_BY_ID, recipeName } from '../game/cards/recipes.js';
import { synergiesOf, synergyText, SYNERGY_BY_ID, SYNERGY_MAX } from '../game/cards/synergies.js';

const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// The stats' badge colours and icons (24 × 24, stroked in white).
export const STAT_STYLE = {
  fighting: { colour: '#b3372b', icon: '<path d="M6 12V8.5a1.6 1.6 0 0 1 3.2 0V11M9.2 10.5V7a1.6 1.6 0 0 1 3.2 0v3.5M12.4 10.5V7.6a1.6 1.6 0 0 1 3.2 0v3.4M15.6 11V9.4a1.6 1.6 0 0 1 3.2 0V14c0 3.9-2.9 6.5-6.6 6.5C8.6 20.5 6 18.2 6 15v-1.5l2-1.3"/>' },
  marksmanship: { colour: '#2f6db5', icon: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.4"/><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4"/>' },
  arcane: { colour: '#6b4fa8', icon: '<path d="M12 3.2l2.1 6.2 6.2 2.1-6.2 2.1L12 19.8l-2.1-6.2-6.2-2.1 6.2-2.1z"/><path d="M18.5 3.5v3M17 5h3"/>' },
  alchemy: { colour: '#3d7f4a', icon: '<path d="M9 3.5h6M10.2 3.5v5.8L5.4 17.6a2 2 0 0 0 1.7 2.9h9.8a2 2 0 0 0 1.7-2.9l-4.8-8.3V3.5"/><path d="M7.6 14.5h8.8"/>' },
  engineering: { colour: '#a85a1a', icon: '<circle cx="12" cy="12" r="3.2"/><path d="M12 3.5v2.6M12 17.9v2.6M3.5 12h2.6M17.9 12h2.6M6 6l1.8 1.8M16.2 16.2L18 18M6 18l1.8-1.8M16.2 7.8L18 6"/>' },
  sleuthing: { colour: '#1d6f75', icon: '<circle cx="10.2" cy="10.2" r="5.6"/><path d="M14.4 14.4l5.6 5.6"/>' },
  faith: { colour: '#c79a1e', icon: '<path d="M12 2.8v18.4M6.4 8.2h11.2"/><path d="M8.6 20.6h6.8"/>' },
  speed: { colour: '#8a6d12', icon: '<path d="M13.5 3L5.5 13.6h5.8L10 21l8.5-11.2h-6z"/>' },
};
const statLabel = (id) => STATS.find((s) => s.id === id)?.label ?? id;

// One stat's icon in its colour; `big` for the mat.
export function statIcon(id, { big = false, title = true } = {}) {
  const st = STAT_STYLE[id];
  if (!st) return '';
  return `<span class="stat-badge${big ? ' big' : ''}" style="--stat:${st.colour}"${title ? ` title="${esc(statLabel(id))}"` : ''} role="img" aria-label="${esc(statLabel(id))}">` +
    `<svg viewBox="0 0 24 24" aria-hidden="true">${st.icon}</svg></span>`;
}
// A badged number's badges: the stat's icon, once per badge.
export const statBadges = (stat) => (stat ? `<span class="stat-badges">${Array.from({ length: stat.n }, () => statIcon(stat.id)).join('')}</span>` : '');

const RANGE_LABEL = { close: 'Close', mid: 'Mid', long: 'Long', self: 'Self', all: 'All', any: 'Anywhere' };
const LIMIT_LABEL = { reload: 'Reload', breaks: 'Breaks', once: 'Once', empty: 'Empty' };
const LIMIT_TITLE = {
  reload: 'Reloads: after firing, reload it with a die before it fires again',
  breaks: 'Breaks: the card is discarded after this skill',
  once: 'Once, until something refreshes it',
  empty: 'Empty: reload to fire again',
};

// The chips under a skill's name: range, damage kind, cost, requirement, limit.
export function skillChips(a) {
  const kind = a.kind ? DAMAGE_KINDS[a.kind] : null;
  const chips = [];
  if (a.range) chips.push(`<span class="sk-chip range">${RANGE_LABEL[a.range] ?? a.range}</span>`);
  chips.push(`<span class="sk-chip kind" title="${kind ? esc(kind.label) : 'Untyped'}">${kind ? `${kind.icon} ${esc(kind.label)}` : '◯ Untyped'}</span>`);
  if (a.obols) chips.push(`<span class="sk-chip cost" title="Costs ${a.obols} Obol${a.obols === 1 ? '' : 's'}, any colour">${a.obols} ◉</span>`);
  else if (a.dice) chips.push(`<span class="sk-chip cost" title="${a.dice} ${a.dice === 1 ? 'die' : 'dice'}">${'🎲'.repeat(a.dice)}</span>`);
  if (a.req && a.dice) chips.push(`<span class="sk-chip req" title="[${esc(a.req)}]">${a.req === 'counterweight' ? 'Counterweight: ' : ''}${esc(requirementWords(a.req, a.dice))}</span>`);
  if (a.reqByGrade) chips.push(`<span class="sk-chip req" title="By ${esc(STATS.find((x) => x.id === a.reqByGrade.stat)?.label ?? a.reqByGrade.stat)}: ${['E', 'D', 'C', 'B', 'A', 'S', 'SS'].map((g) => `${g} [${a.reqByGrade[g] ?? a.req}]`).join(', ')}">By ${esc(STATS.find((x) => x.id === a.reqByGrade.stat)?.label ?? '')}</span>`);
  if (a.spell) chips.push('<span class="sk-chip req spell" title="An offensive spell: below Arcane B a die is rolled as you cast; on 1 (C), 1-2 (D) or 1-3 (E) it fizzles and you take a Physical injury">✶ Spell</span>');
  if (a.blueprint) chips.push(`<span class="sk-chip req blueprint" title="Blueprint: lock one die at a time into a slot it fits, over as many turns as it takes; then use it whenever you like. A new injury shakes the parts loose.">Blueprint ${a.blueprint.map((t) => `[${esc(t)}]`).join('')}</span>`);
  if (a.minGrade) {
    const sts = [a.minGrade.stat].flat().map((id) => STATS.find((x) => x.id === id) ?? { id, label: id, icon: '' });
    const lab = sts.map((st) => st.label).join(' or ');
    chips.push(`<span class="sk-chip req min-grade" title="Needs ${esc(lab)} ${a.minGrade.grade} or better to use">${sts.map((st) => st.icon).join('/')} ${esc(lab)} ${a.minGrade.grade}+</span>`);
  }
  if (a.fragile !== undefined) {
    const f = [a.fragile].flat();
    const words = f.length > 1 ? `${f.slice(0, -1).join(', ')} or ${f.at(-1)}` : `${f[0]}`;
    chips.push(`<span class="sk-chip limit breaks" title="Fragile: if a slotted die shows ${words}, the card breaks">Fragile ${f.join('–')}</span>`);
  }
  if (a.limit && LIMIT_LABEL[a.limit]) chips.push(`<span class="sk-chip limit ${a.limit}" title="${LIMIT_TITLE[a.limit]}">${LIMIT_LABEL[a.limit]}</span>`);
  return `<span class="sk-chips">${chips.join('')}</span>`;
}

// The stats a skill reads: its badge, a minimum grade (one stat or a choice), a requirement set by grade,
// and a spell's Arcane check.
export function skillStats(a) {
  const ids = [a?.stat?.id, ...[a?.minGrade?.stat ?? []].flat(), a?.reqByGrade?.stat, a?.spell ? 'arcane' : null];
  return [...new Set(ids.filter((id) => id && STAT_STYLE[id]))];
}
const GRADE_ORDER = ['E', 'D', 'C', 'B', 'A', 'S', 'SS'];
// The chooser's grade in each stat a skill reads (Scouting, a Care Package), so a card can be picked to suit
// them: "🎯 C", or "C→B" when the card's quality lifts it. `holder`: { state, pl }.
export function skillGradesHTML(a, holder) {
  if (!holder?.state || !holder.pl) return '';
  return skillStats(a).map((id) => {
    const own = skillGrade(holder.state, holder.pl, id).grade;
    const played = skillGrade(holder.state, holder.pl, id, a).grade;
    // Below a Legendary skill's minimum (the best of its stats counts): can't use it yet.
    const need = a.minGrade && [a.minGrade.stat].flat().includes(id) ? a.minGrade.grade : null;
    const best = need ? Math.max(...[a.minGrade.stat].flat().map((x) => GRADE_ORDER.indexOf(skillGrade(holder.state, holder.pl, x, a).grade))) : 0;
    const short = need && best < GRADE_ORDER.indexOf(need);
    const title = `${holder.pl.name}’s ${statLabel(id)}: ${own}${played !== own ? ` (plays as ${played} with this card’s quality)` : ''}${short ? ` · needs ${need} to use` : ''}`;
    return `<span class="sk-grade${short ? ' short' : ''}" style="--g:${GRADE_COLOURS[played] ?? '#888'}" title="${esc(title)}">${statIcon(id, { title: false })}` +
      `<b>${played !== own ? `${own}→${played}` : own}</b></span>`;
  }).join('');
}

// The badged number: { html, value } for the holder ({ state, pl }), or printed when there's none.
export function skillNumber(a, holder = null) {
  const st = a.stat;
  if (!st) return null;
  const printed = a.fx?.[st.on];
  const dieWord = printed === 'sum' ? '🎲 total' : printed === 'high' ? 'higher 🎲' : printed === 'face' ? `🎲${a.fx.faceX > 1 ? `×${a.fx.faceX}` : ''}` : '🎲';
  const isDie = printed === 'die' || printed === 'sum' || printed === 'face' || printed === 'high';
  const dieName = printed === 'sum' ? 'dice total' : printed === 'high' ? 'higher die' : printed === 'face' ? `pair’s face${a.fx.faceX > 1 ? ` × ${a.fx.faceX}` : ''}` : 'die';
  if (!holder?.state || !holder.pl) {
    return { value: isDie ? null : printed, html: `<b class="sk-n">${isDie ? dieWord : printed}</b>${statBadges(st)}` };
  }
  const s = statShift(holder.state, holder.pl, a);
  const fx = scaledFx(a.fx, a, holder.pl, holder.state);
  const sign = (n) => (n < 0 ? `− ${-n}` : `+ ${n}`);
  const who = `${s.label} ${s.grade}${st.n > 1 ? ` × ${st.n}` : ''}`;
  if (isDie) {
    const shown = s.shift ? `${dieWord}${s.shift < 0 ? '−' : '+'}${Math.abs(s.shift)}` : dieWord;
    const working = s.shift ? `your ${dieName} ${sign(s.shift)} (${who}), at least 1` : `your ${dieName} (${who}: as printed)`;
    return { value: null, html: `<button type="button" class="sk-n tap${s.shift < 0 ? ' lower' : s.shift > 0 ? ' higher' : ''}" data-working="${esc(working)}">${shown}</button>${statBadges(st)}` };
  }
  const final = fx[st.on];
  const working = s.shift ? `${printed} printed ${sign(s.shift)} (${who}) = ${final}${final === 1 && printed + s.shift < 1 ? ' (at least 1)' : ''}` : `${printed} printed (${who}: as printed)`;
  return { value: final, html: `<button type="button" class="sk-n tap${final < printed ? ' lower' : final > printed ? ' higher' : ''}" data-working="${esc(working)}">${final}</button>${statBadges(st)}` };
}

// The effect sentence with {N} (and "{N turn}": the number and the word, pluralised) filled in.
export function skillText(a, holder = null) {
  const text = a.text ?? '';
  if (!/\{N(?: \w+)?\}/.test(text)) return esc(text);
  const n = skillNumber(a, holder);
  const parts = text.split(/(\{N(?: \w+)?\})/);
  return parts.map((p) => {
    const m = /^\{N(?: (\w+))?\}$/.exec(p);
    if (!m) return esc(p);
    const word = m[1] ? ` ${m[1]}${n?.value === 1 ? '' : 's'}` : '';
    return `${n?.html ?? ''}${word}`;
  }).join('');
}

// Tapping a final number shows its working (one listener for the whole page).
let wired = false;
export function wireWorking(show) {
  if (wired || typeof document === 'undefined') return;
  wired = true;
  document.addEventListener('click', (e) => {
    const b = e.target?.closest?.('.sk-n.tap[data-working]');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    show(b.dataset.working);
  }, true);
}

// --- The character mat (§6.4): Team sheet, Skills sheet, character viewer -------------------------------
// Each stat as its icon, name, grade and modifier (large); under Speed, Sleuthing and Engineering the rule it
// sets at that grade. The head: Power rating (score) and Luck a game (`luckLeft`: what's left in this game).
export function matHTML(character, { luckLeft = null, statsOff = false } = {}) {
  if (!character) return '<p class="mat-none">No character: plays as grade B in everything, without Luck.</p>';
  const rules = matRules(character);
  const p = powerLevel(character);
  const sign = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
  const head = `<div class="mat-head"><span class="mat-power" style="--g:${GRADE_COLOURS[p.rating]}">${p.rating}</span>` +
    `<span><b>Power ${p.rating}</b> · ${p.score} points<br><small>Luck ${luckLeft === null ? `${p.luck} a game` : `${luckLeft} of ${p.luck} left`}</small></span></div>`;
  const cells = STATS.map((s) => {
    const g = character.stats[s.id] ?? 'B';
    const m = (s.id === 'speed' ? SPEED_MOD : GRADE_MOD)[g] ?? 0;   // (Speed: its own ladder, 2026-12-08)
    const rule = rules[s.id];
    return `<div class="mat-stat${m < 0 ? ' minus' : m > 0 ? ' plus' : ''}">${statIcon(s.id, { big: true })}` +
      `<span class="mat-name">${esc(s.label)}<small style="--g:${GRADE_COLOURS[g]}">${g}</small></span><b class="mat-mod">${sign(m)}</b>` +
      `${rule ? `<span class="mat-rule">${esc(rule)}</span>` : ''}</div>`;
  }).join('');
  // Quirks (cards/quirks.js): listed under the stats, when they have any.
  const quirks = quirksOf(character).map((q) => QUIRK_BY_ID[q.id] ?? { name: q.id, text: '' });
  const quirkList = quirks.length ? `<div class="mat-quirks"><b>Quirks</b> <small>${quirks.length} of ${QUIRK_MAX}</small><ul>` +
    quirks.map((q) => `<li><b>${esc(q.name)}</b> <small>${(q.power ?? 0) > 0 ? `−${q.power}` : (q.power ?? 0) < 0 ? `+${-q.power}` : '±0'} Power</small>${q.text ? ` · ${esc(q.text)}` : ''}${q.upside ? ` <i>${esc(q.upside)}</i>` : ''}</li>`).join('') + '</ul></div>' : '';
  // Synergies (cards/synergies.js): the pairs that clicked, by potency, and where each works.
  const syns = synergiesOf(character);
  const where = { field: 'field', toc: 'in the TOC', home: 'at Home Base' };
  const synList = syns.length ? `<div class="mat-quirks"><b>Synergies</b> <small>${syns.length} of ${SYNERGY_MAX}</small><ul>` +
    syns.map((x) => { const s = SYNERGY_BY_ID[x.id]; return `<li><b>${esc(s.name)}</b> <small>${x.grade} · ${where[s.place]}${s.post ? ` (${s.post})` : ''}</small> · ${esc(synergyText(x))}</li>`; }).join('') + '</ul></div>' : '';
  // The Alchemy recipes they know (cards/recipes.js).
  const known = character.recipes ?? [];
  const recipeList = known.length ? `<div class="mat-quirks"><b>Recipes</b> <small>${known.length} known</small><ul>` +
    known.map((id) => `<li><b>${esc(recipeName(id))}</b>${RECIPE_BY_ID[id]?.name ? ` · ${esc(RECIPE_BY_ID[id].text)}` : ''}</li>`).join('') + '</ul></div>' : '';
  return `<div class="char-mat">${head}${statsOff ? '<p class="mat-none">Character stats are off: everyone plays as grade B.</p>' : ''}<div class="mat-grid">${cells}</div>${quirkList}${synList}${recipeList}</div>`;
}
