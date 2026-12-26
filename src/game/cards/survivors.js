// Survivors: the civilians a team saves become new investigators (designer, 2026-12-01).
//
// TEMPLATES are looks, not people: forty roster models from Blender (public/models/manifest.json,
// tools/blender/make_roster.py), each with its sex, its name style and, for law enforcement and the military,
// the stats its role leans to. generateSurvivor(seed, stars) deals a new person on one of them: a random name in
// the template's style and random grades, slow to climb (designer, 2026-12-07). The hunt's stars set a rank (★ D,
// ★★ C, ★★★ B, ★★★★ A, ★★★★★ S, ☠ SS); the best stat reaches 1, 2 or 3 ranks above it only now and then, rarer the
// harder the hunt (PEAK_ODDS: ★ B 45%, A 5%; ★★★★ S 10%, SS 0.5%; ☠ always one SS, never all); no other stat goes
// past the best one; and the Power varies round a level a little under the rank (POWER_RANGE). Grades are dealt one
// point at a time to random stats (E 0 … SS 6), twice as likely to land on the template's leaning stats (a
// civilian's leaning is random). The same seed always deals the same survivor.
//
// ARCHETYPES (designer, 2026-12-22) are forty more looks, five for each stat: goths for Arcane,
// a site crew for Engineering, runners for Speed, doctors for Alchemy, reporters for Sleuthing, the devout for Faith,
// brawlers for Fighting, hunters and sport shooters for Marksmanship (the police and the military lean to it too, in
// their own looks). Once a civilian's stats are dealt, one whose best stat has an archetype wears one of its looks
// ARCHETYPE_ODDS of the time. It's only the look (and a title: Dr., Father...): the stats are dealt as they always were.
import { STATS, GRADES, powerLevel } from './characters.js';
import { dealSurvivorQuirks, quirkPower, RESCUED_QUIRK_ODDS } from './quirks.js';
import { rollRecipes, RECIPE_SALT } from './recipes.js';
import { rollSynergies, SURVIVOR_SYNERGY_SALT } from './synergies.js';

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

// The forty templates. `title`: the rank or title their name carries ('Dr.' sometimes for a civilian);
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
  T('keller', 'f', 'civilian'), T('whitmore', 'm', 'civilian'), T('ruiz', 'f', 'civilian'), T('bishop', 'm', 'civilian'),
  T('larson', 'm', 'civilian'), T('foster', 'f', 'civilian'), T('yamada', 'f', 'civilian'), T('shapiro', 'm', 'civilian'),
  T('dupree', 'f', 'civilian'), T('mckay', 'm', 'civilian'),
];

// The archetypes: `suits`, the stat a survivor must be best at to be given the look. `names`: a look whose dress says
// more than the usual names could follow has its own.
const A = (suits, id, sex, title = null, names = null) => ({ ...T(id, sex, 'civilian', title, null), suits, ...(names ? { names } : {}) });
export const ARCHETYPES = [
  A('arcane', 'vesper', 'f'), A('arcane', 'crowe', 'f'), A('arcane', 'aldana', 'f'), A('arcane', 'graves', 'm'), A('arcane', 'sable', 'm'),
  A('engineering', 'kruger', 'm'), A('engineering', 'delacroix', 'f'), A('engineering', 'odell', 'm'), A('engineering', 'santos', 'm'), A('engineering', 'nguyen', 'f'),
  A('speed', 'rourke', 'm'), A('speed', 'okoro', 'f'), A('speed', 'pell', 'f'), A('speed', 'vukic', 'm'), A('speed', 'tran', 'f'),
  A('alchemy', 'whitlock', 'f', 'Dr.'), A('alchemy', 'banerjee', 'm', 'Dr.'), A('alchemy', 'adeyemi', 'm', 'Dr.'), A('alchemy', 'lund', 'f', 'Dr.'), A('alchemy', 'koenig', 'm', 'Dr.'),
  A('sleuthing', 'malone', 'm'), A('sleuthing', 'hart', 'f'), A('sleuthing', 'fitch', 'm'), A('sleuthing', 'baptiste', 'f'), A('sleuthing', 'yoon', 'm'),
  A('faith', 'doyle', 'm', 'Father', [['Michael', 'Patrick', 'Thomas', 'Anselmo', 'Francis', 'Stephen'], ['Doyle', 'Keane', 'Moretti', 'Kaminski', 'Reyes', 'Brennan']]),
  A('faith', 'agnes', 'f', 'Sister', [['Agnes', 'Bernadette', 'Mary', 'Catherine', 'Lucia', 'Josephine'], ['Keane', 'Doyle', 'Esposito', 'Novak', 'Delgado', 'Quinn']]),
  A('faith', 'rosen', 'm', 'Rabbi', [['Eli', 'Samuel', 'Aaron', 'Isaac', 'Jacob', 'Mordechai'], ['Rosen', 'Abrams', 'Feldman', 'Levin', 'Katz', 'Mandel']]),
  A('faith', 'rahman', 'm', 'Imam', [['Yusuf', 'Ibrahim', 'Omar', 'Khalid', 'Hassan', 'Idris'], ['Rahman', 'Siddiqui', 'Yilmaz', 'Farouk', 'Aziz', 'Karim']]),
  A('faith', 'tenzin', 'f', 'Venerable', [['Tenzin', 'Pema', 'Dechen', 'Sonam', 'Yangchen', 'Lhamo'], ['Dolma', 'Choden', 'Wangmo', 'Tsering', 'Norbu', 'Lhundup']]),
  A('marksmanship', 'hutchins', 'm'), A('marksmanship', 'calloway', 'm'), A('marksmanship', 'marsh', 'f'), A('marksmanship', 'solberg', 'f'), A('marksmanship', 'reyes', 'm'),
  A('fighting', 'brannigan', 'm'), A('fighting', 'hollander', 'm'), A('fighting', 'voss', 'm'), A('fighting', 'tate', 'f'), A('fighting', 'kahale', 'm'),
];
// The chance that a civilian whose best stat has an archetype wears one of its looks.
export const ARCHETYPE_ODDS = 0.5;
// Every look a survivor can wear.
export const LOOKS = [...TEMPLATES, ...ARCHETYPES];
export const TEMPLATE_BY_ID = Object.fromEntries(LOOKS.map((t) => [t.id, t]));

// The archetype look (or null) for a survivor dealt on template `t` with `stats`: `taken`, looks to leave out.
export function archetypeFor(t, stats, r, { taken = null, odds = ARCHETYPE_ODDS } = {}) {
  if (t.style === 'law' || t.suits || r() >= odds) return null;   // (a rank stays in uniform)
  const top = Math.max(...STATS.map((s) => GRADES.indexOf(stats[s.id])));
  const best = STATS.filter((s) => GRADES.indexOf(stats[s.id]) === top).map((s) => s.id);
  const suited = best.map((id) => ARCHETYPES.filter((a) => a.suits === id && a.sex === t.sex && !taken?.has(a.id))).filter((l) => l.length);
  return suited.length ? pick(r, pick(r, suited)) : null;
}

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
  if (t.names) return `${t.title} ${pick(r, t.names[0])} ${pick(r, t.names[1])}`;
  const title = t.style === 'law' ? t.title : t.title === 'Dr.' || r() < 0.06 ? 'Dr.' : null;
  return `${title ? `${title} ` : ''}${first} ${last}`;
}

// Stars → the hunt's rank (designer, 2026-12-07; the star rule: ★ is a D fight … ★★★★★ S, ☠ SS). A survivor's best
// stat sits at that rank or above it, rarer the further above and rarer the harder the hunt (PEAK_ODDS), and their
// Power varies round a level a little under the rank (POWER_RANGE): progression is slow, and a lucky find stands out.
export const HUNT_RANK = { 1: 'D', 2: 'C', 3: 'B', 4: 'A', 5: 'S', 6: 'SS' };
// The chance the best stat reaches at least 1, 2, 3 ranks above the hunt's (designer: ★ B 45%, A 5%; ★★★★ S 10%,
// SS 0.5%; the rest follow the pattern, the designer's yes to the proposal). ☠: always SS (the top there is).
export const PEAK_ODDS = { 1: [0.90, 0.45, 0.05], 2: [0.60, 0.20, 0.015], 3: [0.30, 0.05, 0.002], 4: [0.10, 0.005], 5: [0.03], 6: [] };
// Power points (a grade in one stat each, E 0 … SS 6; 8 stats) dealt for each hunt, low to high: the sum of two
// draws, so the middle is likeliest. ★: 8–12 (the starters are 7–8). ☠: one SS at least, never all SS (48).
export const POWER_RANGE = { 1: [8, 12], 2: [12, 19], 3: [18, 26], 4: [24, 32], 5: [30, 38], 6: [36, 44] };
const huntStars = (stars) => Math.max(1, Math.min(6, stars | 0));
// The hunt's rank (for the New game note): the rank a survivor of `stars` sits about.
export const starRating = (stars) => HUNT_RANK[huntStars(stars)];
// The best stat's grade (its index in GRADES) for a hunt of `stars`.
export function peakGrade(stars, r) {
  const n = huntStars(stars);
  const base = GRADES.indexOf(HUNT_RANK[n]);
  const x = r();
  let up = 0;
  PEAK_ODDS[n].forEach((p, k) => { if (x < p) up = k + 1; });
  return Math.min(GRADES.length - 1, base + up);
}
export function powerRoll(stars, r) {
  const [lo, hi] = POWER_RANGE[huntStars(stars)];
  const span = hi - lo;
  return lo + Math.round((r() + r()) / 2 * span);
}

// Grades summing to `score` points (E 0 … SS 6 each), dealt a point at a time; `lean` stats twice as likely; no stat
// above `cap` (a grade index; while every stat is at the cap the points stop). `pts`: deal on top of these.
export function dealGrades(score, lean, r, { cap = GRADES.length - 1, pts = null } = {}) {
  pts = pts ?? Object.fromEntries(STATS.map((s) => [s.id, 0]));
  for (let k = 0; k < score; k++) {
    const open = STATS.filter((s) => pts[s.id] < cap);
    if (!open.length) break;
    const weights = open.map((s) => (lean.includes(s.id) ? 2 : 1));
    let x = r() * weights.reduce((a, b) => a + b, 0);
    let i = 0;
    while (x >= weights[i]) { x -= weights[i]; i++; }
    pts[open[i].id]++;
  }
  return Object.fromEntries(STATS.map((s) => [s.id, GRADES[pts[s.id]]]));
}

// A new survivor for a fight of `stars` (1–5), from `seed`. `template`: force one (an id; an archetype is then best at
// its own stat), else any, and maybe an archetype that suits their stats. `taken` (a Set of looks to avoid): with
// `template`, that one is only where they start, and they may still turn out to be an archetype not in it.
// Returns a character (the shape of cards/characters.js CHARACTERS) with where it came from. Their quirks
// (cards/quirks.js: 35% one, 10% two, 5% three) come from a second generator on the same seed, and are dealt
// first: a quirky survivor's grades are dealt that many points higher, so their Power still lands on the hunt's
// rating (the quirks take their power back off). A survivor with no quirks is dealt as before quirks existed.
// `quirkPool`: the quirks to deal from (tests; default the live ones).
// `rescued`: a survivor met in the night (rescue.js), a tiny bit worse than the hunt's own survivor (designer,
// 2026-12-05): more quirks (RESCUED_QUIRK_ODDS) and RESCUED_POWER_LOSS (1 or 2) fewer Power points, drawn from a
// third generator on the seed so the rest of the survivor is dealt as before.
export const RESCUED_POWER_LOSS = [1, 2];
// `power`: deal exactly this many Power points (an Operation's reward: game/operation.js), not a roll for the stars.
export function generateSurvivor(seed, stars, { template = null, quirkPool, rescued = false, synergies = true, power = null, taken = null } = {}) {
  const r = rng(seed);
  let t = (template && TEMPLATE_BY_ID[template]) || pick(r, TEMPLATES);
  const peak = peakGrade(stars, r);
  const lean = t.lean ?? (() => { const a = pick(r, STATS).id; let b = pick(r, STATS).id; if (b === a) b = pick(r, STATS).id; return [a, b]; })();
  let name = survivorName(t, r);
  const quirky = { quirks: [] };
  dealSurvivorQuirks(quirky, rng((seed ^ 0x51ed270b) >>> 0), { ...(quirkPool ? { pool: quirkPool } : {}), ...(rescued ? { odds: RESCUED_QUIRK_ODDS } : {}) });
  const [l0, l1] = RESCUED_POWER_LOSS;
  const loss = rescued ? l0 + Math.floor(rng((seed ^ 0x2c1b3c6d) >>> 0)() * (l1 - l0 + 1)) : 0;
  // The best stat first (a leaning one likelier), at its peak; then the rest of the Power, none above the peak (all
  // at the peak is as far as it goes). ☠ never deals all SS: its Power tops out under it.
  const rolled = powerRoll(stars, r);   // (rolled either way: the rest of the survivor is dealt as without `power`)
  const score = Math.min(STATS.length * peak, Math.max(peak, (power ?? rolled) - loss));
  const pts = Object.fromEntries(STATS.map((s) => [s.id, 0]));
  const weights = STATS.map((s) => (lean.includes(s.id) ? 2 : 1));
  let x = r() * weights.reduce((a, b) => a + b, 0), i = 0;
  while (x >= weights[i]) { x -= weights[i]; i++; }
  if (t.suits) i = STATS.findIndex((s) => s.id === t.suits);
  pts[STATS[i].id] = peak;
  dealGrades(score - peak, lean, r, { cap: peak, pts });
  // Quirks: the grades their power is worth come on top (the survivor's Power still lands where it would have). A
  // rescued survivor's may go a grade past the peak (designer, 2026-12-07: quirks often, which sometimes push their
  // stats higher to make up for them).
  let stats = dealGrades(quirkPower(quirky), lean, r, { cap: peak, pts });
  const left = quirkPower(quirky) - (STATS.reduce((t, st) => t + pts[st.id], 0) - score);
  if (rescued && left > 0 && peak < GRADES.length - 1) {
    // (One stat past the peak at most: the leaning one likeliest.)
    let y = r() * weights.reduce((a2, b2) => a2 + b2, 0), j = 0;
    while (y >= weights[j]) { y -= weights[j]; j++; }
    pts[STATS[j].id] = Math.max(pts[STATS[j].id], peak + 1);
    stats = Object.fromEntries(STATS.map((st) => [st.id, GRADES[pts[st.id]]]));
  }
  // Never all SS (designer, 2026-12-07: not even from a ☠ hunt).
  if (STATS.every((st) => pts[st.id] >= GRADES.length - 1)) { pts[STATS[(i + 1) % STATS.length].id]--; stats = Object.fromEntries(STATS.map((st) => [st.id, GRADES[pts[st.id]]])); }
  // Their stats are settled: maybe an archetype's look, from a fifth generator (the rest is dealt as before).
  if (!template || taken) {
    const r2 = rng((seed ^ 0x7a3d9e15) >>> 0);
    const look = archetypeFor(t, stats, r2, { taken });
    if (look) { t = look; if (look.names) name = survivorName(look, r2); else if (look.title && !name.startsWith('Dr. ')) name = `${look.title} ${name}`; }
  }
  // `short`: the name without the rank or title (name tags on the board).
  const short = name.replace(/^(Dr\.|Detective|Officer|Sergeant Major|Special Agent|Corporal|Deputy|SWAT Operator|Lieutenant|State Trooper|Military Police Specialist|Father|Sister|Rabbi|Imam|Venerable) /, '');
  const c = { id: `sv-${(seed >>> 0).toString(36)}`, name, short, model: t.model, template: t.id, stats, survivor: { seed: seed >>> 0, stars: stars | 0, lean, ...(rescued ? { rescuedLoss: loss } : {}) } };
  if (quirky.quirks.length) c.quirks = quirky.quirks;
  // Synergies (cards/synergies.js): every pair of stats at A or better rolls once, from a fourth generator on the
  // seed (the rest of the survivor is dealt as before). They add to the Power, so a synergy lifts the rating.
  if (synergies) rollSynergies(c, rng((seed ^ SURVIVOR_SYNERGY_SALT) >>> 0));
  // The Alchemy recipes they know, from a generator of their own.
  rollRecipes(c, rng((seed ^ RECIPE_SALT) >>> 0));
  c.rating = powerLevel(c).rating;
  return c;
}
