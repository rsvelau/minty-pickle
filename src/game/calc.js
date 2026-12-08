// The formula view (docs/MOVEMENT_DEFENSE_SPEC.md §2; designer, 2026-12-08): every number the game computes by
// combining sources carries its own explanation, built by the rules while they compute it, so the display can
// never disagree with the result.
//
//   calc('Move').base('Dice 4 + 3', 7).mul('Drink', 2).add('Speed D', -1).floor('one per die', 2).done()
//   → { label, value: 13, terms: [{ label, op, amount, after }], text: '7 (Dice 4 + 3) ×2 (Drink) −1 (Speed D) = 13' }
//
// op: 'base' | 'add' | 'mul' | 'set' | 'floor' | 'cap'. A term that changes nothing (add 0, a floor or a cap that
// doesn't bite) is left out, unless `always` is passed.
const fmt = (n) => (n < 0 ? `−${-n}` : `+${n}`);

export function calc(label = '') {
  const terms = [];
  let value = 0;
  const push = (t) => { terms.push({ ...t, after: value }); };
  const b = {
    base(l, v) { value = v; push({ label: l, op: 'base', amount: v }); return b; },
    add(l, n, always = false) { if (!n && !always) return b; value += n; push({ label: l, op: 'add', amount: n }); return b; },
    mul(l, k) { if (k === 1) return b; value *= k; push({ label: l, op: 'mul', amount: k }); return b; },
    set(l, v) { if (v === value) return b; value = v; push({ label: l, op: 'set', amount: v }); return b; },
    floor(l, min) { if (value >= min) return b; value = min; push({ label: l, op: 'floor', amount: min }); return b; },
    cap(l, max) { if (value <= max) return b; value = max; push({ label: l, op: 'cap', amount: max }); return b; },
    get value() { return value; },
    done() { return { label, value, terms, text: calcText(terms, value) }; },
  };
  return b;
}

// "7 (Dice 4 + 3) ×2 (Drink) −1 (Speed D) = 13"
export function termText(t) {
  switch (t.op) {
    case 'base': return `${t.amount}${t.label ? ` (${t.label})` : ''}`;
    case 'add': return `${fmt(t.amount)} (${t.label})`;
    case 'mul': return `×${t.amount} (${t.label})`;
    case 'set': return `→ ${t.amount} (${t.label})`;
    case 'floor': return `at least ${t.amount} (${t.label})`;
    case 'cap': return `at most ${t.amount} (${t.label})`;
    default: return '';
  }
}
export function calcText(terms, value) {
  if (!terms.length) return `${value}`;
  if (terms.length === 1 && terms[0].op === 'base') return termText(terms[0]);
  return `${terms.map(termText).join(' ')} = ${value}`;
}
// One term a line, each with the running total: for formulas too long for one line.
export const calcLines = (c) => (c?.terms ?? []).map((t) => `${termText(t)}${t.op === 'base' ? '' : ` → ${t.after}`}`);
