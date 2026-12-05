// Survivors: the civilians a team saves become new investigators (designer, 2026-12-01).
//
// TEMPLATES are looks, not people: the thirty roster models from Blender (public/models/manifest.json,
// tools/blender/make_roster.py), each with its sex, its name style and, for law enforcement and the military,
// the stats its role leans to. generateSurvivor(seed, stars) deals a new person on one of them: a random name in
// the template's style and random grades whose Power Level lands on the rating the fight earned:
//
//   ★ D+ (8–10 points)  ★★ C+ (14–17)  ★★★ B+ (21–24)  ★★★★ A+ (28–31), now and then S+ (35–38)  ★★★★★ SS (39–42)
//
// A ★ survivor is a step above the starters (D, 7–8 points) without being far ahead of them: the aim is a team
// that can take on ★★ monsters. "+": the rating with variance upwards only, never reaching the next rating (a
// rating is the Power score ÷ 7, rounded: cards/characters.js powerLevel). Grades are dealt one point at a time to random
// stats (E 0 … SS 6), twice as likely to land on the template's leaning stats (a civilian's leaning is
// random). The same seed always deals the same survivor.
import { STATS, GRADES, powerLevel } from './characters.js';
import { dealSurvivorQuirks, quirkPower, RESCUED_QUIRK_ODDS } from './quirks.js';

// A small seeded generator (mulberry32).
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];

// The thirty templates. `title`: the rank or title their name carries ('Dr.' sometimes for a civilian);
// `lean`: stats their role favours (none: a random pair per survivor).
const T = (id, sex, style, title = null, lean = null) => ({ id, model: id, sex, style, title, lean });
export const TEMPLATES = [
  // Law enforcement and the military (tactical movement): the rank is part of the name.
  T('vance', 'm', 'law', 'Detective', ['sleuthing', 'marksmanship']),
  T('rostova', 'f', 'law', 'Officer', ['marksmanship', 'speed']),
  T('miller', 'm', 'law', 'Sergeant Major', ['fighting', 'marksmanship']),
  T('chen', 'm', 'law', 'Special Agent', ['sleuthing', 'marksmanship']),
  T('tjenkins', 'f', 'law', 'Corporal', ['marksmanship', 'fighting']),
  T('hawkins', 'm', 'law', 'Deputy', ['marksmanship', 'engineering']),
  T('oconnor', 'm', 'law', 'SWAT Operator', ['fighting', 'marksmanship']),
  T('jpark', 'f', 'law', 'Lieutenant', ['marksmanship', 'sleuthing']),
  T('castellano', 'm', 'law', 'State Trooper', ['speed', 'marksmanship']),
  T('washington', 'm', 'law', 'Military Police Specialist', ['fighting', 'engineering']),
  // Civilians.
  T('linda', 'f', 'civilian'), T('kowalski', 'm', 'civilian'), T('thorne', 'm', 'civilian', 'Dr.'),
  T('bmorales', 'f', 'civilian'), T('takahashi', 'm', 'civilian'), T('sterling', 'f', 'civilian'),
  T('brooks', 'm', 'civilian'), T('omalley', 'f', 'civilian'), T('pappas', 'm', 'civilian'),
  T('wright', 'f', 'civilian'), T('zimmerman', 'm', 'civilian'), T('maya', 'f', 'civilian'),
  T('carter', 'm', 'civilian'), T('beaumont', 'f', 'civilian'), T('jmorales', 'm', 'civilian'),
  T('ivanova', 'f', 'civilian'), T('bmiller', 'm', 'civilian'), T('jross', 'f', 'civilian'),
  T('patel', 'f', 'civilian'), T('novak', 'm', 'civilian'),
];
export const TEMPLATE_BY_ID = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

// Names in the roster's style: a mix of backgrounds, now and then a double-barrelled surname or a "Dr.".
export const FIRST_NAMES = {
  m: ['Marcus', 'Arthur', 'David', 'Carl', 'Liam', 'Ray', 'Andre', 'Bob', 'Aris', 'Ken', 'Darnell', 'George', 'Tyler', 'DeShawn',
    'Javier', 'Brandon', 'Trevor', 'Victor', 'Owen', 'Hector', 'Malik', 'Dennis', 'Raymond', 'Wesley', 'Kenji', 'Nikolai', 'Samuel',
    'Rafael', 'Curtis', 'Elliot', 'Frank', 'Isaac', 'Jerome', 'Luis', 'Mitchell', 'Neil', 'Omar', 'Paul', 'Quentin', 'Russell', 'Terrence', 'Wade'],
  f: ['Elena', 'Tanya', 'Sarah', 'Linda', 'Brenda', 'Diane', 'Patricia', 'Cynthia', 'Maya', 'Chloe', 'Natasha', 'Aaliyah', 'Samira',
    'Rosa', 'Megan', 'Joyce', 'Keisha', 'Yuki', 'Ingrid', 'Teresa', 'Gloria', 'Renee', 'Priya', 'Valerie', 'Monique', 'Lucia', 'Heather',
    'Denise', 'Fatima', 'Hannah', 'Irene', 'Jasmine', 'Karen', 'Lorraine', 'Nadia', 'Olivia', 'Paula', 'Rachel', 'Tamara', 'Wendy'],
};
export const SURNAMES = ['Vance', 'Rostova', 'Miller', 'Chen', 'Jenkins', 'Hawkins', "O'Connor", 'Park', 'Castellano', 'Washington',
  'Henderson', 'Kowalski', 'Thorne', 'Morales', 'Takahashi', 'Sterling', 'Brooks', "O'Malley", 'Pappas', 'Wright', 'Zimmerman', 'Lin',
  'Carter', 'Beaumont', 'Ivanova', 'Ross', 'Patel', 'Novak', 'Delgado', 'Fischer', 'Okafor', 'Reyes', 'Sullivan', 'Nakamura', 'Grant',
  'Petrov', 'Bianchi', 'Whitaker', 'Romero', 'Lindqvist', 'Abernathy', 'Kim', 'Dubois', 'Mendez', 'Harlow', 'Novotny', 'Quinn', 'Sato',
  'Brennan', 'Achebe', 'Moreau', 'Kaminski', 'Holloway', 'Varga', 'Esposito', 'Fairbanks', 'Gutierrez', 'Yilmaz', 'Duval', 'McAllister'];

// A name for template `t` from `r`: "<rank> First Last", "First Last", sometimes "First Last-Other", now and
// then "Dr. First Last" for a civilian.
export function survivorName(t, r) {
  const first = pick(r, FIRST_NAMES[t.sex] ?? FIRST_NAMES.m);
  let last = pick(r, SURNAMES);
  if (r() < 0.1) { let other = pick(r, SURNAMES); if (other === last) other = pick(r, SURNAMES); if (other !== last) last = `${last}-${other}`; }
  const title = t.style === 'law' ? t.title : t.title === 'Dr.' || r() < 0.06 ? 'Dr.' : null;
  return `${title ? `${title} ` : ''}${first} ${last}`;
}

// Stars → rating. The rating's index g (cards/characters.js GRADES: E 0 … SS 6), and the score range a survivor
// of that rating is dealt from (the rating with upward variance only).
export const STAR_RATING = { 1: 'D', 2: 'C', 3: 'B', 4: 'A', 5: 'SS' };
// A ★★★★ hunt: mostly A+, rarely S+ (designer, 2026-12-01).
export const RARE_S_CHANCE = 0.15;
// The rating a survivor of `stars` is dealt at (r: the survivor's generator).
export function starRating(stars, r = Math.random) {
  const n = Math.max(1, Math.min(5, stars | 0));
  return n === 4 && r() < RARE_S_CHANCE ? 'S' : STAR_RATING[n];
}
// The Power score a rating's survivors are dealt from: from the rating's middle up to its top (D: above the
// starters' 7–8, so 9–11).
export function scoreRange(rating) {
  const g = GRADES.indexOf(rating);
  const max = STATS.length * (GRADES.length - 1);                       // 48: SS in everything
  if (g >= GRADES.length - 1) return [max - 3, max];
  if (g === 1) return [9, 11];                                          // D: a step above the starters (7–8)
  return [STATS.length * g, Math.min(max, STATS.length * g + 3)];
}

// Grades summing to `score` points (E 0 … SS 6 each), dealt a point at a time; `lean` stats twice as likely.
export function dealGrades(score, lean, r) {
  const pts = Object.fromEntries(STATS.map((s) => [s.id, 0]));
  for (let k = 0; k < score; k++) {
    const open = STATS.filter((s) => pts[s.id] < GRADES.length - 1);
    if (!open.length) break;
    const weights = open.map((s) => (lean.includes(s.id) ? 2 : 1));
    let x = r() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (x >= weights[i]) { x -= weights[i]; i++; }
    pts[open[i].id]++;
  }
  return Object.fromEntries(STATS.map((s) => [s.id, GRADES[pts[s.id]]]));
}

// A new survivor for a fight of `stars` (1–5), from `seed`. `template`: force one (an id), else any.
// Returns a character (the shape of cards/characters.js CHARACTERS) with where it came from. Their quirks
// (cards/quirks.js: 35% one, 10% two, 5% three) come from a second generator on the same seed, and are dealt
// first: a quirky survivor's grades are dealt that many points higher, so their Power still lands on the hunt's
// rating (the quirks take their power back off). A survivor with no quirks is dealt as before quirks existed.
// `quirkPool`: the quirks to deal from (tests; default the live ones).
// `rescued`: a survivor met in the night (rescue.js), a tiny bit worse than the hunt's own survivor (designer,
// 2026-12-05): more quirks (RESCUED_QUIRK_ODDS) and RESCUED_POWER_LOSS (1 or 2) fewer Power points, drawn from a
// third generator on the seed so the rest of the survivor is dealt as before.
export const RESCUED_POWER_LOSS = [1, 2];
export function generateSurvivor(seed, stars, { template = null, quirkPool, rescued = false } = {}) {
  const r = rng(seed);
  const t = (template && TEMPLATE_BY_ID[template]) || pick(r, TEMPLATES);
  const rating = starRating(stars, r);
  const [lo, hi] = scoreRange(rating);
  const score = lo + Math.floor(r() * (hi - lo + 1));
  const lean = t.lean ?? (() => { const a = pick(r, STATS).id; let b = pick(r, STATS).id; if (b === a) b = pick(r, STATS).id; return [a, b]; })();
  const name = survivorName(t, r);
  const quirky = { quirks: [] };
  dealSurvivorQuirks(quirky, rng((seed ^ 0x51ed270b) >>> 0), { ...(quirkPool ? { pool: quirkPool } : {}), ...(rescued ? { odds: RESCUED_QUIRK_ODDS } : {}) });
  const [l0, l1] = RESCUED_POWER_LOSS;
  const loss = rescued ? l0 + Math.floor(rng((seed ^ 0x2c1b3c6d) >>> 0)() * (l1 - l0 + 1)) : 0;
  const stats = dealGrades(Math.max(0, score - loss) + quirkPower(quirky), lean, r);
  // `short`: the name without the rank or title (name tags on the board).
  const short = name.replace(/^(Dr\.|Detective|Officer|Sergeant Major|Special Agent|Corporal|Deputy|SWAT Operator|Lieutenant|State Trooper|Military Police Specialist) /, '');
  const c = { id: `sv-${(seed >>> 0).toString(36)}`, name, short, model: t.model, template: t.id, stats, survivor: { seed: seed >>> 0, stars: stars | 0, lean, ...(rescued ? { rescuedLoss: loss } : {}) } };
  if (quirky.quirks.length) c.quirks = quirky.quirks;
  c.rating = powerLevel(c).rating;
  return c;
}
