// The Tactical Operations Center (docs/TOC.md; designer, 2026-12-05 / 06): up to 3 roster characters who sit in the
// starting van for the whole game. They never hunt and can't be hurt; their stats help the hunters.
//
//   state.toc = { members: [character ids], grades: { stat: grade | null } } | null
//
// The members' characters are the game's own copies in state.characters (as the hunters' are). `grades` is the best
// grade any member has in each stat, worked out once at the start (a member at Death's Door counts a grade lower in
// every stat), and public: every player sees what the TOC gives. A stat does nothing below B.
//
// Always on (this file's ladders, read where the rule lives):
//   Fighting      flat Defense for every hunter, any damage type (combat.js defenseCalc; designer, 2026-12-08)
//   Speed         cards offered at Scouting and in Care Packages; survivors' run to the van (rescue.js)
//   Marksmanship  projectile reloads and range (equipmentPlay.js)
//   Alchemy       recipe costs and the Equipment recipe's quality (obolcraft.js tocCost)
//   Engineering   quality (+1 / +2) of the Scouting and Care Package cards (equipmentPlay.js abilityGrade)
// Active (used by the players): Sleuthing's Ping, Faith's Sanctify and Pillar of Light, Arcane's Black Dice markers
// and Care Package pick.
import { GRADES, STATS, powerLevel } from './cards/characters.js';
import { DEATHS_DOOR } from './cards/injuries.js';

export const TOC_MAX = 4;   // (designer, 2026-12-08: the Mechanic Shop fits up to 4 seats; docs/HOME_BASE_SPEC.md §3.1)
const at = (g) => GRADES.indexOf(g ?? 'E');
const B = at('B');
// A TOC grade that counts (B and up), else null.
const counts = (g) => (g && at(g) >= B ? g : null);

// The best grade per stat of these characters ({ stats, injuries? }); Death's Door: a grade lower in every stat.
export function tocGradesOf(members) {
  const out = {};
  for (const st of STATS) {
    let best = -1;
    for (const c of members) {
      if (!c?.stats) continue;
      const door = Object.values(c.injuries ?? {}).some((t) => t >= DEATHS_DOOR);
      best = Math.max(best, at(c.stats[st.id] ?? 'E') - (door ? 1 : 0));
    }
    out[st.id] = best >= B ? GRADES[best] : null;
  }
  return out;
}

// Set up state.toc at the start of a game. setup.toc: [character id | { character, injuries }]; charOf(id): the
// character. setup.tocGrades ({ stat: grade }): a stand-in TOC for tests and the playtest tools (no members).
export function setupToc(state, setup, charOf) {
  const entries = (Array.isArray(setup.toc) ? setup.toc : []).slice(0, TOC_MAX)
    .map((e) => (typeof e === 'string' ? { character: e } : e))
    .filter((e) => e?.character && charOf(e.character) && !state.players.some((p) => p.character === e.character));
  const members = [];
  for (const e of entries) {
    if (members.some((m) => m.character === e.character)) continue;
    const c = charOf(e.character);
    state.characters[e.character] ??= JSON.parse(JSON.stringify(c));
    members.push({ character: e.character, injuries: e.injuries ? { ...e.injuries } : null });
  }
  const fixed = setup.tocGrades && typeof setup.tocGrades === 'object' ? setup.tocGrades : null;
  if (!members.length && !fixed) { state.toc = null; return; }
  const grades = fixed
    ? Object.fromEntries(STATS.map((st) => [st.id, counts(fixed[st.id] ?? fixed.all)]))
    : tocGradesOf(members.map((m) => ({ ...state.characters[m.character], injuries: m.injuries })));
  state.toc = { members: members.map((m) => m.character), injuries: Object.fromEntries(members.map((m) => [m.character, m.injuries])), grades };
}

// The TOC's grade in a stat (B and up), or null.
export const tocGrade = (state, stat) => (state?.config?.stats === false ? null : counts(state?.toc?.grades?.[stat]));
// A ladder's value for the TOC's grade in `stat`: ladder = { none, B, A, S, SS }.
export const tocLadder = (state, stat, ladder) => ladder[tocGrade(state, stat) ?? 'none'] ?? ladder.none;

// --- the ladders (docs/TOC.md) ----------------------------------------------------------------------------------
// ✊ Fighting (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §6.4): the van's cover fire. Flat Defense added to
// every hunter's pool, any damage type, lit or dark, with or without a die slotted (Reckless too). It no longer
// gives Defense slots (those grow with the team's black dice: combat.js defenseSlotCalc).
export const TOC_FIGHT_DEFENSE = { none: 0, B: 1, A: 2, S: 3, SS: 4 };
export const tocFightDefense = (state) => tocLadder(state, 'fighting', TOC_FIGHT_DEFENSE);
// ➶ Speed: cards offered over the players' number (Scouting, Care Packages); survivors' run to the van.
export const TOC_SPEED_CARDS = { none: 0, B: 1, A: 2, S: 3, SS: 4 };
export const TOC_SURVIVOR_RUN = { none: 3, B: 4, A: 5, S: 6, SS: 7 };
export const offerCount = (state) => state.players.length + tocLadder(state, 'speed', TOC_SPEED_CARDS);
export const survivorRun = (state) => tocLadder(state, 'speed', TOC_SURVIVOR_RUN);
// ◎ Marksmanship: projectile reloads (pips easier), quick reload from (die face), range (+spaces).
export const TOC_MARKS = {
  none: { ease: 0, quick: 6, range: 0 }, B: { ease: 1, quick: 6, range: 0 }, A: { ease: 1, quick: 6, range: 1 },
  S: { ease: 1, quick: 5, range: 1 }, SS: { ease: 1, quick: 5, range: 2 },
};
export const marksmanship = (state) => tocLadder(state, 'marksmanship', TOC_MARKS);
// ⚙ Engineering: the qualities of `n` cards dealt (Scouting, a Care Package), best first. "Half" rounds up, toward
// the better quality.
export function dealQualities(state, n) {
  const g = tocGrade(state, 'engineering');
  const half = Math.ceil(n / 2);
  return Array.from({ length: n }, (_, k) => {
    if (g === 'B') return k < half ? 1 : 0;
    if (g === 'A') return 1;
    if (g === 'S') return k < half ? 2 : 1;
    if (g === 'SS') return 2;
    return 0;
  });
}
// 🔍 Sleuthing: Ping (radius, rounds between). ✝ Faith: uses a game. ✶ Arcane: see arcane in the active skills.
export const TOC_PING = { none: null, B: { radius: 3, every: 5 }, A: { radius: 3, every: 3 }, S: { radius: 6, every: 3 }, SS: { radius: 6, every: 2 } };
export const TOC_FAITH_USES = { none: 0, B: 1, A: 2, S: 3, SS: 4 };
export const TOC_ARCANE = {
  none: { known: 0, pick: false, midnight: false }, B: { known: 1, pick: false, midnight: false },
  A: { known: 1, pick: true, midnight: false }, S: { known: 2, pick: true, midnight: false }, SS: { known: Infinity, pick: true, midnight: true },
};

// --- the account (game/profile.js) --------------------------------------------------------------------------------
// Roster rank: the top 4 characters by Power, their ratings averaged and rounded as powerLevel() rounds.
export function rosterRank(roster) {
  const top = (roster?.characters ?? []).map((c) => powerLevel(c)).sort((a, b) => b.score - a.score).slice(0, 4);
  if (!top.length) return 'E';
  const avg = top.reduce((s, p) => s + at(p.rating), 0) / top.length;
  return GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.round(avg)))];
}
// Seats (docs/HOME_BASE_SPEC.md §3.1; designer, 2026-12-08): bought at Home Base's Mechanic Shop for Obols
// (home/base.js buySeat), as many as its staffing allows, and kept for good (TOC.md decision 10). The old roster-rank
// gate is gone. A profile without a home (older tools) keeps whatever profile.tocSeats says.
export function tocSeats(profile) {
  return Math.max(0, Math.min(TOC_MAX, profile?.home ? profile.home.tocSeats | 0 : profile?.tocSeats | 0));
}
