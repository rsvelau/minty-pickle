// The die requirement in square brackets on an Equipment ability.
//
// How each form reads (confirmed by the designer): the slotted dice are ADDED
// TOGETHER and the total must match. The one exception is a list with
// conditions ('2, 5+'): one condition per die.
//   '4+'          total 4 or more
//   '12'          total exactly 12 (Salt Shot 🎲🎲 [12] = double six)
//   '11-'         total 11 or less
//   '1,2'         total is 1 or 2
//   '2-3'         total is 2 or 3
//   '2-'          total is 2 or less
//   '2, 5+'       two dice: one shows 2, the other 5 or more (one condition per die, any order)
//   '4, 6'        (as many values as dice, 2 or more) one die each: a 4 and a 6, any order (spells)
//   'Any'         any value
//   'pair'        Rites (sacred skills, designer 2026-12-03): two dice showing the same face
//   'pair 5+'     a pair whose face is 5 or more (a double 5 or double 6); 'pair 2-': a double 1 or double 2
//   'triple'      three dice showing the same face (also 'triple 4+' …)
//   'counterweight'      Engineering (designer, 2026-12-03): two dice adding up to exactly 7; at Engineering Range +2,
//                        'counterweight 6-8' (equipmentPlay.js reqFor)
//   '2x Target’s' total at least twice the target's die (the monster's current die)
//   null          no dice needed
//
// checkRequirement(req, values, { targetDie }) -> true | false
export function checkRequirement(req, values, { targetDie = null } = {}) {
  if (req === null || req === undefined) return true;
  const r = String(req).trim();
  const total = values.reduce((a, b) => a + b, 0);
  if (/^any$/i.test(r)) return values.length > 0;
  const cw = /^counterweight(?:\s+(\d+)-(\d+))?$/i.exec(r);
  if (cw) return values.length === 2 && total >= Number(cw[1] ?? 7) && total <= Number(cw[2] ?? 7);
  const rite = riteOf(r);
  if (rite) return values.length === rite.n && values.every((v) => v === values[0]) && (!rite.cond || single(rite.cond, values[0]));
  if (/^2x target/i.test(r)) return targetDie !== null && total >= 2 * targetDie;
  // One condition per die ('2, 5+', or a spell's exact faces '4, 6' / '1, 3, 5'
  // when there are as many as the dice): match them in any order.
  if (r.includes(',') && (r.split(',').some((p) => /[+\-]$/.test(p.trim())) || (values.length > 1 && r.split(',').length === values.length))) {
    const conds = r.split(',').map((p) => p.trim());
    if (conds.length !== values.length) return false;
    const fits = (c, v) => single(c, v);
    const permute = (left, used) => (left.length === 0 ? true
      : values.some((v, k) => !used.has(k) && fits(left[0], v) && permute(left.slice(1), new Set([...used, k]))));
    return permute(conds, new Set());
  }
  // A list of allowed totals ('1,2'), or a range ('2-3'): the dice added together.
  if (r.includes(',')) return values.length > 0 && r.split(',').map((p) => Number(p.trim())).includes(total);
  const range = /^(\d+)\s*-\s*(\d+)$/.exec(r);
  if (range) return values.length > 0 && total >= Number(range[1]) && total <= Number(range[2]);
  return single(r, total);
}

// A Rite's requirement: { n: 2 | 3, cond: '5+' | '2-' | '3' | null }, or null if it isn't one.
export function riteOf(req) {
  const m = /^(pair|triple)(?:\s+(\d+\s*[+\-]?))?$/i.exec(String(req ?? '').trim());
  return m ? { n: m[1].toLowerCase() === 'pair' ? 2 : 3, cond: m[2]?.replace(/\s/g, '') ?? null } : null;
}

// One condition against one number: '4+', '11-', '7'.
function single(c, n) {
  const m = /^(\d+)\s*([+\-])?$/.exec(c);
  if (!m) return false;
  const k = Number(m[1]);
  if (m[2] === '+') return n >= k;
  if (m[2] === '-') return n <= k;
  return n === k;
}

// The requirement in words, for the cards (docs/STATS_AND_CARDS_SPEC.md §5b): `dice` is how many dice the
// skill takes. '4+' → '4 or more' (1 die) / 'total 4 or more'; '11-' → 'total 11 or less'; '2-3' → '2 or 3' /
// 'total 2 to 3'; '6' → 'exactly 6' / 'total of exactly 12'; '1,2' → '1 or 2'; '4, 6' → 'a 4 and a 6';
// '2, 5+' → 'a 2 and a 5 or more'; 'Any' → 'any'; '2x Target’s' → 'twice its die'.
export function requirementWords(req, dice = 1) {
  if (req === null || req === undefined) return '';
  const r = String(req).trim();
  const many = dice > 1;
  const total = (w) => (many ? `total ${w}` : w);
  const list = (xs) => (xs.length <= 2 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const one = (c) => {
    const m = /^(\d+)\s*([+\-])?$/.exec(c);
    if (!m) return c;
    return m[2] === '+' ? `${m[1]} or more` : m[2] === '-' ? `${m[1]} or less` : m[1];
  };
  if (/^any$/i.test(r)) return 'any';
  const cw = /^counterweight(?:\s+(\d+)-(\d+))?$/i.exec(r);
  if (cw) return cw[1] ? `a pair adding up to ${cw[1]} to ${cw[2]}` : 'a pair adding up to 7';
  const rite = riteOf(r);
  if (rite) {
    const what = rite.n === 2 ? 'a pair' : 'three of a kind';
    if (!rite.cond) return what;
    const m = /^(\d+)([+\-])?$/.exec(rite.cond);
    return m[2] === '+' ? `${what} of ${m[1]}s or higher` : m[2] === '-' ? `${what} of ${m[1]}s or lower` : `${what} of ${m[1]}s`;
  }
  if (/^2x target/i.test(r)) return total('twice its die');
  const parts = r.split(',').map((p) => p.trim());
  if (r.includes(',') && (parts.some((p) => /[+\-]$/.test(p)) || (many && parts.length === dice))) {
    if (parts.length > 2 && parts.every((p) => p === parts[0])) return `each ${one(parts[0])}`;   // '3+, 3+, 3+'
    return list(parts.map((p) => `a ${one(p)}`));                       // one condition per die
  }
  if (r.includes(',')) return total(parts.join(' or '));                // allowed totals
  const range = /^(\d+)\s*-\s*(\d+)$/.exec(r);
  if (range) return many ? `total ${range[1]} to ${range[2]}` : Number(range[2]) === Number(range[1]) + 1 ? `${range[1]} or ${range[2]}` : `${range[1]} to ${range[2]}`;
  const m = /^(\d+)\s*([+\-])?$/.exec(r);
  if (m && !m[2]) return many ? `total of exactly ${m[1]}` : `exactly ${m[1]}`;
  return total(one(r));
}
