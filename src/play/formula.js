// The formula view (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §2): touch and hold (about half a second) any
// computed number and it turns into the formula that made it; hold again and it's the number again. Enter or Space
// on a focused number does the same. The formula comes from the rules themselves (game/calc.js), so it can never
// disagree with the number.
//
//   holdNum('def', 7, calc)  →  <span class="calc-n" data-calc="def" tabindex="0" ...>7</span>
//
// Which numbers show their formula is remembered by key, so a re-render (the tray redraws all the time) keeps it.
import { calcLines } from '../game/calc.js';

const shown = new Set();
const HOLD_MS = 500;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// `c`: a calc ({ value, text, terms }) or a plain formula string. `shownValue`: what to print as the number
// (defaults to the calc's value). Returns HTML.
export function holdNum(key, shownValue, c, cls = '') {
  const text = typeof c === 'string' ? c : c?.text ?? '';
  const value = shownValue ?? c?.value ?? '';
  if (!text || text === String(value)) return `<span class="${cls}">${esc(value)}</span>`;
  const lines = typeof c === 'string' ? [c] : calcLines(c);
  const on = shown.has(key);
  const body = on ? `<span class="calc-f">${lines.map((l) => `<span>${esc(l)}</span>`).join('')}<b>= ${esc(c?.value ?? value)}</b></span>` : esc(value);
  return `<span class="calc-n${on ? ' on' : ''} ${cls}" data-calc="${esc(key)}" data-value="${esc(value)}" tabindex="0" role="button" ` +
    `aria-pressed="${on}" title="Hold to see how it was worked out: ${esc(text)}">${body}</span>`;
}
// Set an element's content to a holdable number.
export function setHoldNum(el, key, shownValue, c, cls = '') {
  if (el) el.innerHTML = holdNum(key, shownValue, c, cls);
}

let rerender = () => {};
let ready = false;
// Once, at start: the press-and-hold and keyboard handling for every .calc-n on the page. (Called again, it only
// swaps the re-render callback: two sets of listeners would toggle twice.)
export function initFormulaView(onToggle) {
  rerender = onToggle ?? rerender;
  if (ready) return;
  ready = true;
  let timer = null, target = null, swallow = false;
  const toggle = (el) => {
    const key = el.dataset.calc;
    if (shown.has(key)) shown.delete(key); else shown.add(key);
    try { navigator.vibrate?.(15); } catch { /* not on this device */ }
    rerender();
  };
  document.addEventListener('pointerdown', (e) => {
    const el = e.target?.closest?.('.calc-n');
    if (!el) return;
    target = el;
    clearTimeout(timer);
    timer = setTimeout(() => { swallow = true; toggle(target); }, HOLD_MS);
  }, true);
  const cancel = () => { clearTimeout(timer); timer = null; };
  document.addEventListener('pointerup', cancel, true);
  document.addEventListener('pointercancel', cancel, true);
  document.addEventListener('pointermove', (e) => { if (timer && target && !target.contains(e.target)) cancel(); }, true);
  // A long press must not also press what's underneath (a die, a button).
  document.addEventListener('click', (e) => { if (swallow) { swallow = false; e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('contextmenu', (e) => { if (e.target?.closest?.('.calc-n')) e.preventDefault(); }, true);
  // (On the window, capturing, so the game's own Enter / Space shortcuts don't also fire.)
  window.addEventListener('keydown', (e) => {
    const el = e.target?.closest?.('.calc-n');
    if (!el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toggle(el);
  }, true);
}
