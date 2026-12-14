// The monster tracker (designer, 2026-12-13): a compact strip at the very top of the screen from midnight on, for the
// hunted monster (game/minions.js huntedMonster). From midnight it is the one place for the night's fight (designer,
// 2026-12-14): the clock sits beside the monster, and the monster's actions (the intent banner's line) run under
// both; the separate clock and actions banner hide while it is up.
//   - its name, health (a bar and "7/12") and toughness right now (equipmentPlay.js toughnessOf: what gets through
//     this turn; the printed value beside it when something has lowered it);
//   - the objective to defeat it, in very small type, folded away until Goal is tapped (the fold is remembered);
//   - what it rolled this round (panels.js intentLine), tap for the card text (panels.js toggleIntent);
//   - its weakness track as a thin progress line of dots: one dot per weakness hit, a circle where an effect
//     triggers (filled once it has); the purple ∞ circle for an effect that can happen any number of times. The
//     weakness elements are tiny symbols at the line's left. Tapping a circle pops up a small window with its effect.
// The Shambler has no counted track but a path of different elements (shambler.js): one circle per element needed,
// the elements already used shown in them. The Lesser Rakshasa's weaknesses stay "?" until the Library reveals them
// (rakshasa.js weaknessesOf; everything here is from the public state: nothing is private, but secrets stay secret).
import { $ } from '../app/dom.js';
import { play, clockHTML } from './playView.js';
import { monsterText, intentLine, toggleIntent, intentOpen } from './panels.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from '../game/cards/monsters.js';
import { MONSTER_TEXT } from '../game/cards/monsterText.js';
import { toughnessOf } from '../game/equipmentPlay.js';
import { huntedMonster } from '../game/minions.js';
import { weaknessesOf } from '../game/rakshasa.js';
import { isShambler, shamblers } from '../game/shambler.js';

const KEY = 'minty-pickle.mtrackGoal';
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const el = (k) => DAMAGE_KINDS[k] ?? { label: k, icon: '?' };

let wired = false;
let lastKey = '';
let popFor = null;   // the index of the circle whose effect is showing

// The marks on a track: [{ hits, text, done, inf }], and the hits so far.
export function trackOf(state, mo) {
  const c = MONSTER_BY_ID[mo.kind];
  const tx = MONSTER_TEXT[c.id] ?? {};
  if (isShambler(mo)) {
    const n = c.chase?.splitAt ?? 3;
    const used = mo.elementsHit ?? [];
    const marks = Array.from({ length: n }, (_, k) => ({
      hits: k + 1, done: k < used.length, used: used[k] ?? null,
      text: k + 1 < n ? `A hit with a weakness element it hasn't been hit with yet (${k + 1} of ${n} different).` : 'The third different element: it releases everyone inside and splits in two.',
    }));
    return { marks, hits: used.length, max: n };
  }
  const marks = (c.weaknessTrack ?? []).map((w, k) => ({
    hits: w.hits, inf: w.hits === null, done: w.hits !== null && (mo.trackDone ?? []).includes(k), text: tx.track?.[k] ?? w.text,
  }));
  const max = Math.max(0, ...marks.filter((m) => !m.inf).map((m) => m.hits));
  return { marks, hits: mo.weakHits ?? 0, max };
}

function html(state, mo) {
  const c = MONSTER_BY_ID[mo.kind];
  const tx = MONSTER_TEXT[c.id] ?? {};
  // Health: a bar and the number (∞: none to wear down).
  const hpKnown = mo.hp !== null && mo.hp !== undefined && mo.maxHp;
  const f = hpKnown ? Math.max(0, Math.min(1, mo.hp / mo.maxHp)) : 1;
  const hpCls = f <= 0.25 ? ' low' : f <= 0.5 ? ' mid' : '';
  const hp = `<span class="mt-hp${hpCls}" title="Health"><i>♥</i>${hpKnown ? `<span class="mt-bar"><span style="width:${(f * 100).toFixed(1)}%"></span></span>` : '<span class="mt-gap"></span>'}` +
    `<b>${hpKnown ? `${mo.hp}/${mo.maxHp}` : '∞'}</b></span>`;
  const t = toughnessOf(mo);
  const printed = mo.tough ?? null;
  const tough = `<span class="mt-tough" title="Toughness: damage up to this much doesn’t get through${printed !== null && t !== printed ? ` (printed ${printed})` : ''}"><i>⛨</i><b>${t === Infinity ? '∞' : t}</b>` +
    `${printed !== null && t !== printed ? `<s>${printed}</s>` : ''}</span>`;
  const count = isShambler(mo) && shamblers(state).length > 1 ? ` <small>×${shamblers(state).length}</small>` : '';
  // The weakness track.
  const { marks, hits, max } = trackOf(state, mo);
  const weak = c.hiddenWeakness && !state.secretWeak?.revealed && !(state.extraWeak ?? []).length
    ? '<span class="mt-el unknown" title="Weaknesses unknown: the Library holds the answer">?</span>'
    : weaknessesOf(state, mo).map((k) => `<span class="mt-el" title="Weak to ${esc(el(k).label)}">${el(k).icon}</span>`).join('');
  let track = '';
  if (marks.length) {
    const counted = marks.map((m, k) => ({ ...m, k })).filter((m) => !m.inf);
    const inf = marks.map((m, k) => ({ ...m, k })).filter((m) => m.inf);
    const at = new Map(counted.map((m) => [m.hits, m]));
    const steps = [];
    for (let n = 1; n <= max; n++) {
      const m = at.get(n);
      const reached = n <= hits;
      steps.push(m
        ? `<button type="button" class="mt-mark${m.done || reached ? ' done' : ''}${popFor === m.k ? ' on' : ''}" data-mark="${m.k}" aria-label="After ${n} weakness hit${n === 1 ? '' : 's'}: ${esc(m.text)}">${m.used ? esc(el(m.used).icon) : n}</button>`
        : `<span class="mt-dot${reached ? ' done' : ''}" title="Weakness hit ${n}"></span>`);
    }
    const line = `<span class="mt-line" style="--mt-fill:${max ? Math.min(1, hits / max) : 0}">${steps.join('')}</span>`;
    const infs = inf.map((m) => `<button type="button" class="mt-mark inf${popFor === m.k ? ' on' : ''}" data-mark="${m.k}" aria-label="Any time: ${esc(m.text)}">∞</button>`).join('');
    track = `<span class="mt-els">${weak}</span>${max ? line : '<span class="mt-gap"></span>'}${infs}`;
  } else track = `<span class="mt-els">${weak}</span><span class="mt-gap"></span>`;
  let pop = '';
  if (popFor !== null && marks[popFor]) {
    const m = marks[popFor];
    const when = m.inf ? 'Any time' : isShambler(mo) ? `Element ${m.hits} of ${max}` : `After ${m.hits} weakness hit${m.hits === 1 ? '' : 's'}`;
    const status = m.inf ? '' : m.done || hits >= m.hits ? '<em class="done">Triggered</em>' : `<em>${m.hits - hits} more to go</em>`;
    pop = `<div class="mt-pop" role="dialog"><b>${when}</b>${status}<p>${monsterText(m.text)}</p></div>`;
  }
  let goalOpen = false;
  try { goalOpen = localStorage.getItem(KEY) === 'open'; } catch { /* ignore */ }
  const goalBtn = `<button type="button" class="mt-goal-btn${goalOpen ? ' on' : ''}" data-goal aria-expanded="${goalOpen}">Goal ${goalOpen ? '▴' : '▾'}</button>`;
  const acts = intentLine();
  // Left: the clock (time over turns to dawn). Right: the monster (name, health, toughness; then the weakness line and
  // the objective's fold). Under both: what it rolled, one tappable line.
  return `<div class="mt-clock">${clockHTML({ short: true })}</div>` +
    `<div class="mt-top"><span class="mt-name">${esc(c.name)}${count}</span>${hp}${tough}</div>` +
    `<div class="mt-track">${track}${goalBtn}</div>` +
    (goalOpen ? `<p class="mt-goal">${monsterText(tx.goal ?? c.objective ?? '')}</p>` : '') +
    (acts ? `<div class="mt-acts${intentOpen ? ' open' : ''}" data-acts role="button" tabindex="0" title="${intentOpen ? 'Tap for less' : 'Tap for the card text'}">${acts}</div>` : '') + pop;
}

function wire() {
  wired = true;
  const host = $('#monsterTrack');
  host.addEventListener('click', (e) => {
    if (e.target.closest('[data-goal]')) {
      let open = false;
      try { open = localStorage.getItem(KEY) === 'open'; localStorage.setItem(KEY, open ? 'closed' : 'open'); } catch { /* ignore */ }
      lastKey = ''; renderMonsterTracker(); return;
    }
    if (e.target.closest('[data-acts]')) { toggleIntent(); return; }
    const b = e.target.closest('[data-mark]');
    if (!b) return;
    e.stopPropagation();
    const k = Number(b.dataset.mark);
    popFor = popFor === k ? null : k;
    lastKey = '';
    renderMonsterTracker();
  });
  // A tap anywhere else closes the effect window.
  document.addEventListener('pointerdown', (e) => {
    if (popFor === null || e.target.closest?.('#monsterTrack .mt-mark, #monsterTrack .mt-pop')) return;
    // (Just take the window away: a full redraw here would swallow the tap, say on the objective's fold.)
    popFor = null; lastKey = '';
    const host = $('#monsterTrack');
    host.querySelector('.mt-pop')?.remove();
    host.querySelectorAll('.mt-mark.on').forEach((m) => m.classList.remove('on'));
  }, true);
}
// The strip's height, so the clock and the banners under it make room (style.css --mtrack-h).
function measure() {
  const host = $('#monsterTrack');
  const h = host.hidden ? 0 : Math.ceil(host.getBoundingClientRect().height);
  document.documentElement.style.setProperty('--mtrack-h', `${h ? h + 4 : 0}px`);
}

// Called with every update of the screen (playView.js render).
export function renderMonsterTracker() {
  const host = $('#monsterTrack');
  if (!host) return;
  if (!wired) wire();
  const state = play.session?.state;
  const mo = state && play.midnight() && state.phase !== 'nostart' ? huntedMonster(state) : null;
  const show = !!mo && mo.pos !== undefined && mo.pos >= 0 && !mo.dead;
  document.body.classList.toggle('mtrack', show);
  if (!show) { if (!host.hidden) { host.hidden = true; host.innerHTML = ''; popFor = null; lastKey = ''; measure(); } return; }
  host.hidden = false;
  const out = html(state, mo);
  if (out === lastKey) return;
  lastKey = out;
  host.innerHTML = out;
  measure();
}
