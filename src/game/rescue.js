// Survivors in the night (designer, 2026-12-04): the Survivor Event cards are people on the map.
//
// The flow: an Event card turns up a survivor too scared, insane or injured to move. Paying the card's up-front
// cost (Live) gives its benefit at once and the survivor follows the player who paid. Not paying (Die) leaves them
// to die: a Die on the team's tally at once, and they stay where they were found, where from midnight a monster
// can go for them (monsterTurn.js: they are prey for its pursuit, and it kills any it reaches).
//   - A survivor in tow follows their escort (on the escort's space). Teammates on the same space can hand them
//     over (action { type: 'passSurvivor', survivor, to }).
//   - The van is the only safe place by default: the moment a survivor is within runRange walking spaces (the TOC's Speed: 3 with none) of the
//     van's front space and can see it, they break away and run there. A Live on the tally.
//   - Any hit that gets through the escort's defense (an injury, Death's Door or death) kills everyone they have in
//     tow: a Die. So does the escort's death. (A blocked hit doesn't.) An escort who escapes takes them along: a Live.
//   - A survivor brought to safety joins the roster as a new investigator, but only if the team wins (profile.js:
//     a loss earns no one), as they were dealt when met (meetSurvivor). The finder's Sleuthing (B and up) reads them.
// Kept in the state:
//   rescues   [{ id, card, name, model, template, character, known, readBy, status, seat, cell }]
//             character: the full investigator (hidden from players: mystery.js publicState); known: what was read
//             status: 'met' (the card's choice is open) | 'following' (in tow; seat = the escort) | 'left' (left to die, at cell) | 'safe' | 'dead'
//             (twists: count, stretcher, guardUsed, raved, healed, walked...; 'sheltered' the Shopkeeper in his Safe House,
//             'wandering' the Sleepwalker on his own way to the van, 'gone' the Inmate run off: neither Live nor Die)
//   survivors { live, die }: the tally the other cards read (Police Patrol, Grateful Townsfolk...)
//   safePoints [{ cell, name }]: second vans (the Police Cruiser); safeHouses [{ anchor, name, fallen, shop }]
//   guardianAngel: charges of the Guardian Angel card
//
// Second round (designer, 2026-12-04: "implement your survivor cards", docs/SURVIVOR_CARDS.md):
//   Safe places: the van; a Police Cruiser (a second van); a Safe House (Barricaded Shopkeeper or its own card: a
//   building, lost once a door of it is breached); the church (Church Sanctuary, Global); every lit building
//   (Emergency Shelter, Global); a building boarded up after midnight (Wooden Boards, that round); a Hiding Spot (one
//   survivor stashed in it). Searchlight (Global): the van's run is 10, not 5. An escort with Speed A+: 7 (+2).
//   Into a safe building means inside it; to the van or a cruiser, the 5-space run in sight of it.
//   A hit through the escort's defense spares a survivor (in this order): Shepherd (unless it puts them at Death's
//   Door), the Wounded Deputy on a 4-6, a Stretcher, a Riot Shield's Cover this round, the Guardian Angel, a
//   Protective teammate within Close (or the escort) with defense left, who spends it all.
import { generateSurvivor } from './cards/survivors.js';
import { QUIRK_BY_ID } from './cards/quirks.js';
import { canSee } from './sight.js';
import { STATS, gradeValue } from './cards/characters.js';
import { cellRange, RANGE } from './cards/injuries.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { gradeIn } from './stats.js';
import { atDeathsDoor, defenseValue, applyDamage } from './combat.js';
import { typeAt } from '../core/buildings.js';
import { buildingCells, buildingDoors, nearestIndoor } from './eventPlay.js';
import { hidingSpotAt } from './travel.js';
import { survivorRun } from './toc.js';
import { isLurker, reveal } from './aswang.js';
import { synergiesOf, SYNERGY_BY_ID } from './cards/synergies.js';

export const SAFE_RUN = 3;        // walking spaces from the van's front within which a survivor breaks away and runs
                                  // (with no TOC: the TOC's Speed lengthens it, toc.js; 5 before 2026-12-06)
export const SEARCHLIGHT_BONUS = 5;  // more under the Searchlight (Global), the van's run only
export const SEARCHLIGHT_RUN = SAFE_RUN + SEARCHLIGHT_BONUS;   // (with no TOC)
export const SPEEDY_RUN = 2;      // more for an escort with Speed A or better
export const MEGAPHONE_RANGE = 6;
export const SIGNAL_RANGE = 10;
export const SLEEPWALK = 3;       // the Sleepwalker's steps a round
const atLeast = (g, min) => gradeValue(g ?? 'B') >= gradeValue(min);

// What each Survivor card's survivor does while they're on the map (the cards are in cards/events.js).
// `looks`: they always look like their card (designer, 2026-12-24): the first of these templates nobody on the team wears;
// `title`: what they're called, whatever that template's rank; `mates`: who is with each of `looks` (a pair).
export const SURVIVOR_SPEC = {
  'injured-survivor': { looks: ['omalley', 'maya'] },
  'huddled-survivors': { looks: ['shapiro', 'jmorales'] },
  'insane-survivor': { looks: ['zimmerman', 'ivanova'] },
  'trapped-survivor': { looks: ['kowalski', 'carter'] },
  'night-shift-mechanic': { looks: ['brooks', 'santos'] },
  'shaken-nurse': { looks: ['dupree', 'linda'], title: 'Nurse' },
  'lost-child': { noInvestigate: true },          // won't let go of your hand: you can't investigate
  'wounded-deputy': { tough: 4, looks: ['hawkins', 'castellano'], title: 'Deputy' },     // a hit kills him only on a 1-3
  'drunk-groundskeeper': { slow: 1, looks: ['larson', 'kruger'] },             // stumbles: your movement is 1 less a turn
  'priest-at-the-altar': { prays: 1, looks: ['doyle', 'thorne'], title: 'Father' },            // your Spiritual hits are rolled −1
  'ranting-prophet': { raves: true, looks: ['mckay', 'novak'] },             // at midnight the monster's first move heads for his escort
  'elderly-couple': { count: 2, looks: ['pappas', 'fitch'], mates: ['foster', 'bmorales'] },                 // two survivors
  'barricaded-shopkeeper': { stays: true, looks: ['takahashi', 'yoon'] },       // stays in his Safe House: a Live at the end if it stands
  'doctor-on-call': { medic: true, looks: ['whitlock', 'patel'], title: 'Dr.' },              // once, heals her escort 1 tier at the start of their turn
  'possessed-neighbour': { possessed: true, looks: ['whitmore', 'bishop'] },     // at midnight, tails: it takes him over (attacks his escort, is lost)
  'frightened-twins': { count: 2 },
  'sleepwalker': { wanders: SLEEPWALK, looks: ['bmiller', 'mckay'] },          // walks to the van on his own; any hit within 1 of him kills him
  'escaped-inmate': { guard: true, runs: true, looks: ['brannigan', 'voss'] },  // cancels one monster attack on his escort; may run off in the dark
};
export const specOf = (r) => SURVIVOR_SPEC[r?.card] ?? {};
const count = (r) => specOf(r).count ?? 1;

// The tally (counted when a survivor's fate is settled, not when the card is drawn). `n`: two for a pair.
export function tallySurvivor(state, outcome, ctx, events, n = 1) {
  state.survivors ??= { live: 0, die: 0 };
  state.survivors[outcome] += n;
  events?.push({ type: 'survivor', outcome, tally: { ...state.survivors } });
  ctx?.log?.(state, `(Survivors: ${state.survivors.live} lived, ${state.survivors.die} died.)`);
}
// A Die undone (Volunteer Firefighters, the Megaphone, a Police Patrol, the Rescue Helicopter): the one counted when
// they were left behind comes off the tally.
function undoDie(state, r) {
  state.survivors ??= { live: 0, die: 0 };
  state.survivors.die = Math.max(0, state.survivors.die - count(r));
}

// --- Meeting a survivor: who they are, and what the finder's Sleuthing reads (designer, 2026-12-04) ----------------
// A survivor is dealt in full the moment the card is drawn (status 'met' while the choice is open): a name, a look and
// grades. Their stars are rolled then, NOT the hunt's: the hunt's stars would tell the team how hard the hidden monster
// is. SURVIVOR_STARS: the odds of each (1★ D+, 2★ C+, 3★ B+: cards/survivors.js).
export const SURVIVOR_STARS = [[1, 50], [2, 35], [3, 15]];
// What the finder's Sleuthing reads of them, kept for the whole team (nothing is private), fixed at that first meeting:
//   B   their overall rating (no details)
//   A   + their two best stats, with grades
//   S   + every stat's grade
//   SS  + their quirks and synergies (cards/synergies.js: by name and potency)
// Below B: nothing but their name.
export const SURVIVOR_READ = { B: 1, A: 2, S: 3, SS: 4 };
const STAT_IDS = STATS.map((st) => st.id);
function rollStars(state, ctx) {
  let r = ctx.randInt(state, SURVIVOR_STARS.reduce((t, [, w]) => t + w, 0));
  for (const [stars, w] of SURVIVOR_STARS) if ((r -= w) < 0) return stars;
  return 1;
}
// What a reading of `depth` shows of character `c`.
export function readSurvivor(c, depth) {
  if (!depth) return null;
  const out = { rating: c.rating };
  if (depth >= 2) out.best = [...STATS].sort((a, b) => gradeValue(c.stats[b.id]) - gradeValue(c.stats[a.id])).slice(0, 2).map((st) => ({ id: st.id, grade: c.stats[st.id] }));
  if (depth >= 3) out.stats = Object.fromEntries(STAT_IDS.map((id) => [id, c.stats[id]]));
  // Quirks by name (a character's quirks are { id, from } entries: cards/quirks.js).
  if (depth >= 4) { out.quirks = (c.quirks ?? []).map((q) => QUIRK_BY_ID[q.id ?? q]?.name ?? q.id ?? q); out.synergies = synergiesOf(c).map((x) => `${SYNERGY_BY_ID[x.id].name} ${x.grade}`); }
  return out;
}
// The reading in words (the log, the choice card, the Skills sheet).
export function readText(r) {
  const k = r.known;
  if (!k) return 'Your Sleuthing (below B) reads nothing more about them.';
  const label = (id) => STATS.find((st) => st.id === id)?.label ?? id;
  const parts = [`overall ${k.rating}`];
  if (k.stats) parts.push(STAT_IDS.map((id) => `${label(id)} ${k.stats[id]}`).join(', '));
  else if (k.best) parts.push(`best at ${k.best.map((b) => `${label(b.id)} ${b.grade}`).join(' and ')}`);
  if (k.quirks) parts.push(`quirks: ${k.quirks.length ? k.quirks.join(', ') : 'none'}`, `synergies: ${k.synergies.length ? k.synergies.join(', ') : 'none'}`);
  return parts.join('; ');
}
// The card is drawn: deal the survivor (status 'met'), read them with the finder's Sleuthing. A pair (the Elderly
// Couple, the Frightened Twins) is one entry that counts twice; the roster gets the one dealt.
export function meetSurvivor(state, pl, card, cell, ctx, events, grade) {
  const seed = ctx.randInt(state, 2 ** 30) + 1;
  const looks = SURVIVOR_SPEC[card]?.looks, title = SURVIVOR_SPEC[card]?.title;
  const worn = new Set([...state.players.map((p) => state.characters?.[p.character]?.model), ...(state.rescues ?? []).map((r) => r.model)]);
  const c = generateSurvivor(seed, rollStars(state, ctx), { rescued: true, template: looks ? looks.find((l) => !worn.has(l)) ?? looks[0] : null });   // a tiny bit worse than the hunt's survivor
  if (title) c.name = `${title} ${c.short}`;
  state.rescues ??= [];
  const r = { id: `sv${state.rescues.length + 1}`, card, name: c.name, short: c.short, model: c.model, template: c.template,
    character: { ...c, survivor: { ...c.survivor, rescued: card } }, status: 'met', seat: null, cell };
  if (count(r) > 1) r.count = count(r);
  r.known = readSurvivor(c, SURVIVOR_READ[grade] ?? 0);
  if (r.known) r.readBy = pl.name;
  state.rescues.push(r);
  ctx.log(state, `${pl.name} finds ${r.name}${r.count ? ` (and ${r.count - 1} more with them)` : ''}.${r.known ? ` ${pl.name}'s Sleuthing reads them: ${readText(r)}.` : ''}`);
  events?.push({ type: 'rescues' });
  return r;
}
const met = (state) => (state.rescues ?? []).findLast((x) => x.status === 'met');

// Live: the cost is paid; they follow `pl` (the Sleepwalker walks on his own; the Shopkeeper stays: shelter()).
export function rescue(state, board, pl, card, cell, ctx, events, unlocked) {
  const r = met(state);
  if (!r) return null;
  if (specOf(r).wanders) {
    Object.assign(r, { status: 'wandering', seat: pl.seat, walked: state.round });
    ctx.log(state, `${r.name} sets off for the van in his sleep, ${SLEEPWALK} spaces a round. Any hit within a space of him will kill him.`);
  } else {
    Object.assign(r, { status: 'following', seat: pl.seat, cell: pl.pos });
    ctx.log(state, `${r.name} gets up and follows ${pl.name}. Get them to safety: a hit that gets through ${pl.name}'s defense kills them.`);
  }
  events.push({ type: 'rescues' });
  syncRescues(state, board, ctx, events, unlocked);
  return r;
}
// Die: left where they were found. A Die at once.
export function abandon(state, card, cell, ctx, events) {
  const r = met(state);
  if (!r) return null;
  r.status = 'left';
  ctx.log(state, `${r.name} ${r.count ? 'are' : 'is'} left behind.`);
  tallySurvivor(state, 'die', ctx, events, count(r));
  events.push({ type: 'rescues' });
  return r;
}

export const inTow = (state, pl) => (state.rescues ?? []).filter((r) => r.status === 'following' && r.seat === pl.seat);
export const leftBehind = (state) => (state.rescues ?? []).filter((r) => r.status === 'left');
const towHas = (state, pl, key) => inTow(state, pl).find((r) => specOf(r)[key]);

// --- safe places ---------------------------------------------------------------------------------------------
// The van's run for survivors with this escort: the TOC's Speed (toc.js: 3 with no TOC, B 4 ... SS 7); the
// Searchlight +5 (the van's only); an escort with Speed A or better +2. (A police cruiser: the same run as the van.)
export function runRange(state, esc, van = true) {
  const base = survivorRun(state) + (van && state.global?.id === 'searchlight' ? SEARCHLIGHT_BONUS : 0);
  return base + (esc && atLeast(gradeIn(state, esc, 'speed'), 'A') ? SPEEDY_RUN : 0);
}
const lit = (state, board, i) => (board.light?.[i] ?? 0) >= (state.config?.litThreshold ?? 0.5);
const indoor = (board, i) => board.grid.cells[i]?.area === 'indoor';
// The church's cells (the Church Sanctuary): a Church building or floor; with none on the map, the building nearest the van.
const churchCache = new WeakMap();
export function churchCells(board) {
  if (churchCache.has(board.grid)) return churchCache.get(board.grid);
  const g = board.grid;
  let cells = g.cells.map((c, i) => (c.area === 'indoor' && (c.sub === 'church' || typeAt(g, i) === 'church') ? i : -1)).filter((i) => i >= 0);
  if (!cells.length) { const van = board.startCell(); cells = van >= 0 ? buildingCells(board, nearestIndoor(board, van)) : []; }
  const set = new Set(cells);
  churchCache.set(g, set);
  return set;
}
// A Safe House stands until a door of it is breached.
export function houseStands(state, h) {
  if (h.fallen) return false;
  if ((h.doors ?? []).some((k) => state.doors?.[k] === 'breached')) h.fallen = true;
  return !h.fallen;
}
// Where a survivor at `cell` (with escort `esc`) is safe now: the place's name, or null.
export function safeAt(state, board, cell, esc, unlocked) {
  if (cell < 0 || cell === undefined) return null;
  for (const h of state.safeHouses ?? []) if (houseStands(state, h) && h.cells.includes(cell)) return h.name;
  if (state.global?.id === 'church-sanctuary' && churchCells(board).has(cell)) return 'the church';
  if (state.global?.id === 'emergency-shelter' && indoor(board, cell) && lit(state, board, cell)) return 'a lit shelter';
  const ban = state.doorBan;   // Wooden Boards, after midnight: the boarded-up building, this round
  if (ban && ban.round === state.round && indoor(board, cell) && indoor(board, ban.cell) && buildingCells(board, nearestIndoor(board, ban.cell)).includes(cell)) return 'the boarded-up building';
  const van = board.startCell();
  const anchors = [...(van >= 0 ? [{ cell: van, name: 'the van', range: runRange(state, esc, true) }] : []),
    ...(state.safePoints ?? []).map((p) => ({ cell: p.cell, name: p.name, range: runRange(state, esc, false) }))];
  if (!anchors.length) return null;
  const hit = anchors.find((a) => a.cell === cell);
  if (hit) return hit.name;
  const g = board.grid;
  const { x, y } = g.coords(cell);
  const dist = g.moveField(x, y, { keys: false, maxSteps: Math.max(...anchors.map((a) => a.range)) }).dist;
  const a = anchors.find((p) => dist[p.cell] >= 0 && dist[p.cell] <= p.range && canSee(g, cell, p.cell, unlocked));
  return a ? a.name : null;
}

// Cells to take a survivor to (the bots' goals): the van, any Police Cruiser, a standing Safe House, the church while
// it's a sanctuary.
export function safeGoals(state, board) {
  const van = board.startCell();
  const out = [...(van >= 0 ? [van] : []), ...(state.safePoints ?? []).map((p) => p.cell)];
  for (const h of state.safeHouses ?? []) if (houseStands(state, h)) out.push(h.anchor);
  if (state.global?.id === 'church-sanctuary') { const c = churchCells(board); if (c.size) out.push(c.values().next().value); }
  return out;
}

// Where survivors stand now: those in tow on their escort's space, and any within reach of safety run there. Called
// whenever the game moves on (rules.js advance). Also: the Sleepwalker's walk, a Safe House falling, the midnight twists.
export function syncRescues(state, board, ctx, events, unlocked) {
  const midnight = !!state.midnightDone;
  for (const r of state.rescues ?? []) {
    if (r.status === 'sheltered') {
      const h = (state.safeHouses ?? []).find((x) => x.shop === r.id);
      if (h && !houseStands(state, h)) die(state, r, `The monster breaks into ${r.name}'s shop`, ctx, events);
      continue;
    }
    if (r.status === 'wandering') { sleepwalk(state, board, r, ctx, events, unlocked); continue; }
    if (r.status !== 'following') continue;
    const esc = state.players[r.seat];
    // The Aswang, led along unchecked (aswang.js): it never dies with its escort, nor runs for the van: it turns.
    if (isLurker(state, r)) {
      if (!esc || esc.dead) { reveal(state, board, ctx, events, { why: 'steps out of the dark' }); continue; }
      r.cell = esc.pos;
      if (board && safeAt(state, board, r.cell, esc, unlocked)) reveal(state, board, ctx, events, { strike: esc, how: 'ambush', why: `turns on ${esc.name} at the threshold` });
      continue;
    }
    if (!esc || esc.dead) { die(state, r, `${r.name} ${r.count ? 'are' : 'is'} lost with ${esc?.name ?? 'their escort'}`, ctx, events); continue; }
    r.cell = esc.pos;
    if (esc.escaped) { reachSafety(state, r, `${r.name} get${r.count ? '' : 's'} away with ${esc.name}`, ctx, events); continue; }
    if (midnight && specOf(r).raves && !r.raved) {
      r.raved = true;
      for (const m of state.monsters ?? []) m.lure = { cell: esc.pos };
      ctx.log(state, `Midnight: ${r.name} raves at the dark, and something hears him. The monster's first move heads for ${esc.name}.`);
    }
    if (midnight && specOf(r).possessed && !r.raved && ctx.randInt) {
      r.raved = true;
      const heads = ctx.randInt(state, 2) === 0;
      events.push({ type: 'coin', heads });
      if (heads) ctx.log(state, `Midnight: ${r.name} shudders, but the thing inside stays quiet (heads).`);
      else {
        ctx.log(state, `Midnight: the thing inside ${r.name} takes him over (tails). He turns on ${esc.name} and runs off into the dark.`);
        r.status = 'dead';
        events.push({ type: 'rescues', dead: r.id });
        tallySurvivor(state, 'die', ctx, events, count(r));
        applyDamage(state, board, esc, 'S', 1 + ctx.randInt(state, 6), { log: ctx.log, source: `${r.name}, possessed` }, events);
        continue;
      }
    }
    const where = safeAt(state, board, r.cell, esc, unlocked);
    if (where) reachSafety(state, r, `${r.name} ${where === 'the van' || where === 'the police cruiser' ? `see${r.count ? '' : 's'} ${where} and run${r.count ? '' : 's'} for it` : `reach${r.count ? '' : 'es'} ${where}`}`, ctx, events);
  }
}
// The Sleepwalker: SLEEPWALK spaces toward the van each round, on his own.
function sleepwalk(state, board, r, ctx, events, unlocked) {
  const esc = state.players[r.seat];
  const where = safeAt(state, board, r.cell, null, unlocked);
  if (where) { reachSafety(state, r, `${r.name} wanders into ${where}`, ctx, events); return; }
  if (r.walked === state.round) return;
  r.walked = state.round;
  const van = board.startCell();
  if (van < 0) return;
  const g = board.grid;
  const { x, y } = g.coords(r.cell);
  const path = g.moveField(x, y, { keys: false }).path(van);
  if (!path || path.length < 2) return;
  r.cell = path[Math.min(SLEEPWALK, path.length - 1)];
  ctx.log(state, `${r.name} sleepwalks on toward the van${esc ? ` (${esc.name} found him)` : ''}.`);
  events.push({ type: 'rescues' });
  const now = safeAt(state, board, r.cell, null, unlocked);
  if (now) reachSafety(state, r, `${r.name} wanders into ${now}`, ctx, events);
}
function reachSafety(state, r, text, ctx, events) {
  r.status = 'safe';
  ctx.log(state, `${text}: safe.`);
  events.push({ type: 'rescues', safe: r.id });
  tallySurvivor(state, 'live', ctx, events, count(r));
}
function die(state, r, text, ctx, events) {
  r.status = 'dead';
  ctx.log(state, `${text}.`);
  events.push({ type: 'rescues', dead: r.id });
  tallySurvivor(state, 'die', ctx, events, count(r));
}
// One left behind is brought to safety after all: their Die becomes a Live.
export function saveLeft(state, r, text, ctx, events) {
  undoDie(state, r);
  reachSafety(state, r, text, ctx, events);
}
// One left behind is collected and follows `pl` (the Megaphone): their Die is undone; they count again when settled.
function collectLeft(state, board, r, pl, ctx, events) {
  undoDie(state, r);
  Object.assign(r, { status: 'following', seat: pl.seat, cell: pl.pos });
  ctx.log(state, `${r.name} hear${r.count ? '' : 's'} the call and come${r.count ? '' : 's'} to ${pl.name}.`);
  events.push({ type: 'rescues' });
}

// --- hits ----------------------------------------------------------------------------------------------------
// Before a hit on `pl` (combat.js applyDamage): the Escaped Inmate cancels one monster attack on his escort; the
// Priest's prayers take 1 off a Spiritual hit. Returns the amount, or null if the attack is cancelled.
export function beforeHit(state, pl, type, amount, opts) {
  if (opts?.monster) {
    const r = inTow(state, pl).find((x) => specOf(x).guard && !x.guardUsed);
    if (r) { r.guardUsed = true; opts.log?.(state, `${r.name} throws himself at the monster: its attack on ${pl.name} is cancelled.`); return null; }
  }
  if (type === 'S' && towHas(state, pl, 'prays')) amount = Math.max(0, amount - 1);
  return amount;
}
// A hit got through `pl`'s defense (combat.js applyDamage): everyone they have in tow dies, unless something spares
// them; and a Sleepwalker within a space of any hit dies.
export function afterHit(state, board, pl, out, ctx, events) {
  if (!['injured', 'dying', 'killed'].includes(out)) return;
  for (const r of (state.rescues ?? []).filter((x) => x.status === 'wandering')) {
    if (board && cellRange(board.grid, r.cell, pl.pos) <= 1) die(state, r, `${r.name} wakes in the middle of the attack on ${pl.name} and doesn't survive it`, ctx, events);
  }
  for (const r of inTow(state, pl)) {
    if (isLurker(state, r)) { if (board) reveal(state, board, ctx, events, { why: 'shrugs off the blow' }); continue; }   // the Aswang (aswang.js)
    if (out === 'injured') {
      const why = spare(state, board, pl, r, ctx);
      if (why) { ctx.log(state, `${r.name} live${r.count ? '' : 's'} through the attack on ${pl.name}: ${why}.`); continue; }
    }
    die(state, r, `${r.name} ${r.count ? "don't" : "doesn't"} survive the attack on ${pl.name}`, ctx, events);
  }
}
export const escortHurt = (state, pl, ctx, events) => afterHit(state, null, pl, 'injured', ctx, events);
// What saves survivor `r` from the hit on their escort `pl`, if anything (and spends it).
function spare(state, board, pl, r, ctx) {
  if (pl.mindset === 'shepherd' && !atDeathsDoor(pl)) return `${pl.name} shields them (Shepherd)`;
  if (specOf(r).tough) {
    const v = 1 + (ctx.randInt ? ctx.randInt(state, 6) : 0);
    if (v >= specOf(r).tough) return `he takes it and stays on his feet (rolled ${v})`;
    ctx.log(state, `${r.name} rolls ${v}.`);
  }
  if (r.stretcher) { r.stretcher = false; return 'strapped to the stretcher, they ride it out (the straps come loose)'; }
  if (pl.coverRound === state.round) { delete pl.coverRound; return 'the Riot Shield covers them'; }
  if ((state.guardianAngel ?? 0) > 0) { state.guardianAngel--; return 'a Guardian Angel watches over them'; }
  const guard = board && state.players.find((o) => !o.dead && o.mindset === 'protective' && cellRange(board.grid, o.pos, pl.pos) <= RANGE.close
    && defenseValue(o, null, { state, board }) - (o.defenseUsed ?? 0) > 0);
  if (guard) { guard.defenseUsed = defenseValue(guard, null, { state, board }); return `${guard.name} throws themselves over them and spends the rest of their defense (Protective)`; }
  return null;
}

// --- turns -----------------------------------------------------------------------------------------------------
// The movement a turn's first move loses to survivors in tow: the Drunk Groundskeeper 1, a stretcher 2.
export function towSlow(state, pl) {
  return inTow(state, pl).reduce((n, r) => n + (specOf(r).slow ?? 0) + (r.stretcher ? 2 : 0), 0);
}
// The Lost Child won't let go: no investigating.
export const cantInvestigate = (state, pl) => !!towHas(state, pl, 'noInvestigate');
// The start of `pl`'s turn: the Doctor heals her escort, once.
export function startTurnRescues(state, pl, ctx) {
  const r = inTow(state, pl).find((x) => specOf(x).medic && !x.healed);
  if (!r) return;
  const worst = ['P', 'M', 'S'].filter((t) => (pl.injuries?.[t] ?? 0) > 0).sort((a, b) => pl.injuries[b] - pl.injuries[a])[0];
  if (!worst) return;
  r.healed = true;
  pl.injuries[worst]--;
  ctx.log(state, `${r.name} patches ${pl.name} up: one tier of injury healed.`);
}
// The end of `pl`'s turn: the Escaped Inmate, in the dark, may run (a coin: tails, he's gone; neither Live nor Die).
export function endTurnRescues(state, board, pl, ctx, events) {
  for (const r of inTow(state, pl)) {
    if (!specOf(r).runs || lit(state, board, pl.pos)) continue;
    const heads = ctx.randInt(state, 2) === 0;
    events.push({ type: 'coin', heads });
    if (heads) continue;
    r.status = 'gone';
    ctx.log(state, `In the dark, ${r.name} slips away from ${pl.name} and is gone (tails).`);
    events.push({ type: 'rescues', dead: r.id });
  }
}

// --- actions -----------------------------------------------------------------------------------------------------
// Hand a survivor to a teammate on the same space (the current player's action).
export function passSurvivor(state, pl, id, to) {
  const r = (state.rescues ?? []).find((x) => x.id === id && x.status === 'following' && x.seat === pl.seat);
  if (!r) return 'no such survivor with you';
  const mate = state.players[to];
  if (!mate || mate === pl || mate.dead || mate.escaped) return 'hand them to a teammate';
  if (mate.pos !== pl.pos) return `${mate.name} has to be on your space`;
  r.seat = mate.seat;
  return null;
}
// Hiding Spot (adapted): leave one survivor in tow hidden in it, safe (a Live); the spot is used up.
export function stashSurvivor(state, board, pl, id, ctx, events) {
  const r = inTow(state, pl).find((x) => x.id === id) ?? inTow(state, pl)[0];
  if (!r) return 'no survivor with you';
  const spot = hidingSpotAt(state, pl.pos);
  if (!spot) return 'no hiding spot here';
  spot.used = true; spot.by = r.id;
  reachSafety(state, r, `${pl.name} hides ${r.name} in the hiding spot`, ctx, events);
  return null;
}
export const canStash = (state, pl) => !!hidingSpotAt(state, pl.pos) && inTow(state, pl).length > 0;

// --- cards and skills that help ---------------------------------------------------------------------------------
// The Barricaded Shopkeeper, or the Safe House card: the building nearest `cell` becomes a Safe House.
export function makeSafeHouse(state, board, cell, ctx, events, shop = null) {
  const anchor = nearestIndoor(board, cell);
  if (anchor < 0) { ctx.log(state, 'There is no building to make safe.'); return null; }
  const h = { anchor, name: 'the Safe House', fallen: false, cells: buildingCells(board, anchor), doors: buildingDoors(board, anchor), ...(shop ? { shop } : {}) };
  (state.safeHouses ??= []).push(h);
  ctx.log(state, `A Safe House at ${ctx.label ? ctx.label(board, anchor) : anchor}: survivors brought inside are safe, until a monster breaks a door of it in.`);
  events.push({ type: 'rescues', house: anchor });
  return h;
}
// The Shopkeeper stays in his shop (status 'sheltered'): a Live at the end if it still stands (settleRescues).
export function shelter(state, board, cell, ctx, events) {
  const r = met(state);
  if (!r) return null;
  r.status = 'sheltered';
  r.cell = nearestIndoor(board, cell);
  makeSafeHouse(state, board, cell, ctx, events, r.id);
  events.push({ type: 'rescues' });
  return r;
}
// The night is over: those still sheltered in a standing Safe House count as a Live.
export function settleRescues(state, ctx, events) {
  for (const r of state.rescues ?? []) {
    if (r.status !== 'sheltered') continue;
    const h = (state.safeHouses ?? []).find((x) => x.shop === r.id);
    if (h && houseStands(state, h)) reachSafety(state, r, `The night is over and ${r.name}'s shop still stands`, ctx, events);
  }
}
// A Police Cruiser parks on the road nearest `pl`: a second van.
export function parkCruiser(state, board, pl, ctx, events) {
  const g = board.grid;
  let best = -1, bd = Infinity;
  g.cells.forEach((c, i) => {
    if (!c || c.walkable === false || !(c.sub === 'street' || c.bridge)) return;
    const d = cellRange(g, pl.pos, i);
    if (d < bd) { bd = d; best = i; }
  });
  if (best < 0) { ctx.log(state, 'A police cruiser would pull up, but there is no road.'); return; }
  (state.safePoints ??= []).push({ cell: best, name: 'the police cruiser' });
  ctx.log(state, `A police cruiser pulls up at ${ctx.label ? ctx.label(board, best) : best}: survivors who get within ${runRange(state, null, false)} spaces in sight of it run for it, as to the van.`);
  events.push({ type: 'rescues', cruiser: best });
}
// The Rescue Helicopter (after midnight): every survivor in tow and every one left behind within 3 of `pl`.
export function airlift(state, board, pl, ctx, events) {
  let n = 0;
  for (const r of state.rescues ?? []) {
    if (r.status === 'following' && cellRange(board.grid, r.cell, pl.pos) <= 3) { reachSafety(state, r, `The helicopter lifts ${r.name} out`, ctx, events); n++; }
    else if (r.status === 'left' && cellRange(board.grid, r.cell, pl.pos) <= 3) { saveLeft(state, r, `The helicopter lifts ${r.name} out`, ctx, events); n++; }
  }
  if (!n) ctx.log(state, 'The helicopter circles, but there is no one near to lift out.');
  return n;
}
export const leftNear = (state, board, cell, range) => leftBehind(state).filter((r) => cellRange(board.grid, r.cell, cell) <= range);
// Flare Gun (Signal): a survivor in tow within SIGNAL_RANGE walking spaces of the van runs for it.
export function signalBlocked(state, board, pl) {
  if (!inTow(state, pl).length) return 'no survivor with you';
  const van = board.startCell();
  const g = board.grid;
  const { x, y } = g.coords(pl.pos);
  const d = van >= 0 ? g.moveField(x, y, { keys: false, maxSteps: SIGNAL_RANGE }).dist[van] : -1;
  return d >= 0 && d <= SIGNAL_RANGE ? null : `the van is more than ${SIGNAL_RANGE} spaces away`;
}
export function signal(state, board, pl, ctx, events) {
  const r = inTow(state, pl)[0];
  if (!r || signalBlocked(state, board, pl)) return 'no one runs';
  reachSafety(state, r, `${r.name} sees the flare over the van and runs for it`, ctx, events);
  return `${r.name} runs for the van`;
}
// The Megaphone (Call): every survivor left behind within MEGAPHONE_RANGE comes and follows you (their Die undone).
export function call(state, board, pl, range, ctx, events) {
  const near = leftNear(state, board, pl.pos, range);
  for (const r of near) collectLeft(state, board, r, pl, ctx, events);
  return near.length ? `${near.map((r) => r.name).join(', ')} come${near.length === 1 && !near[0].count ? 's' : ''} to you` : `no one left behind within ${range} hears it`;
}
// The Stretcher (Strap In): a survivor in tow strapped on (the next hit spares them; your movement is 2 less).
export function strapIn(state, pl) {
  const r = inTow(state, pl).find((x) => !x.stretcher);
  if (!r) return null;
  r.stretcher = true;
  return r;
}

// --- monsters (monsterTurn.js) --------------------------------------------------------------------------------
// Prey for a monster's pursuit besides the investigators: the survivors left to die (not those on Consecrated Ash, for
// an Incorporeal monster).
const ashSaves = (state, board, monster, r) => !!monster && !!board && (MONSTER_BY_ID[monster.kind]?.traits ?? []).some((t) => t === 'Incorporeal' || t === 'Semi-Corporeal')
  && (state.hazards ?? []).some((h) => h.id === 'consecrated-ash' && cellRange(board.grid, h.cell, r.cell) <= 1);
export const baitFor = (state, board = null, monster = null) => leftBehind(state).filter((r) => !ashSaves(state, board, monster, r)).map((r) => ({ pos: r.cell, name: r.name, survivor: r.id }));
// A monster within 1 space of a survivor left behind kills them (they were already counted as a Die).
export function monsterFeeds(state, board, monster, name, ctx, events, range) {
  for (const r of leftBehind(state)) {
    if (range(board.grid, monster.pos, r.cell) > 1 || ashSaves(state, board, monster, r)) continue;
    r.status = 'dead';
    ctx.log(state, `The ${name} finds ${r.name}, left behind in the night. No one is coming for them now.`);
    events.push({ type: 'rescues', dead: r.id });
  }
}

// --- after the game (profile.js) ------------------------------------------------------------------------------
// The investigators a won game's rescues bring to the roster: exactly as they were met.
export function rescuedCharacters(state, stars) {
  if (!state?.won) return [];
  void stars;   // (their grades were dealt when they were met: SURVIVOR_STARS)
  return (state.rescues ?? []).filter((r) => r.status === 'safe' && r.character).map((r) => structuredClone(r.character));
}
