// Home Base numbers (docs/HOME_BASE_SPEC.md, docs/FIELD_GEAR_SPEC.md): every price, ladder and odds in one place, to
// tune with the harnesses (tools/playtest.mjs HOME_BASE=1, tools/homeEconomy.mjs, tools/incursion.mjs). "Decided" marks
// the designer's numbers; the rest are Claude's first drafts ("Proposed" in the specs), calibrated 2026-12-09 against
// the purse a win brings home (docs/HOME_BASE.md has the table: games to afford each thing).

// --- stations (spec §3) -------------------------------------------------------------------------------------------
// stat: the stat staffed characters bring (guard: the better of Fighting and Marksmanship). max: the top level; slots =
// level for the staffed stations. start: the level a new base has (decided: the Dormitory and the Armory start at 1).
export const STATIONS = {
  shop:       { name: 'Mechanic Shop',  stat: 'engineering',  max: 4, start: 0, staffed: true,  plot: [0, 0] },
  sanctuary:  { name: 'Sanctuary',      stat: 'faith',        max: 4, start: 0, staffed: true,  plot: [1, 0] },
  apothecary: { name: 'Apothecary',     stat: 'alchemy',      max: 4, start: 0, staffed: true,  plot: [2, 0] },
  library:    { name: 'Library',        stat: 'arcane',       max: 4, start: 0, staffed: true,  plot: [0, 1] },
  armory:     { name: 'Armory',         stat: null,           max: 4, start: 1, staffed: false, plot: [1, 1] },
  pawn:       { name: 'Pawn Shop',      stat: null,           max: 1, start: 1, staffed: false, plot: [2, 1] },
  guard:      { name: 'Guard Post',     stat: 'guard',        max: 4, start: 0, staffed: true,  plot: [0, 2] },
  situation:  { name: 'Situation Room', stat: 'sleuthing',    max: 4, start: 0, staffed: true,  plot: [1, 2] },
  dispatch:   { name: 'Dispatch',       stat: 'speed',        max: 4, start: 0, staffed: true,  plot: [2, 2] },
  yard:       { name: 'Training Yard',  stat: null,           max: 4, start: 0, staffed: false, plot: [0, 3] },
  altar:      { name: 'The Altar (??)', stat: null,           max: 1, start: 1, staffed: false, plot: [1, 3] },
  dorm:       { name: 'Dormitory',      stat: null,           max: 4, start: 1, staffed: false, plot: [0, 4], wide: true },
};
export const STATION_IDS = Object.keys(STATIONS);

// Renovating a derelict (level 0) station: a paltry price, ready after the next settled game (decided).
export const RENOVATE_COST = 3;
// Upgrading to level 2, 3, 4 (Obols), and the grade the best staffed character must have in the station's stat
// (decided: "some need a minimum grade"). The Dormitory and the Armory have no staff: no grade gate. The Training
// Yard is renovated to 1 and upgraded like the others (its gate: none).
export const UPGRADE_COST = {
  shop:       [0, 0, 30, 90, 200],
  sanctuary:  [0, 0, 20, 50, 120],
  apothecary: [0, 0, 20, 50, 120],
  library:    [0, 0, 20, 50, 120],
  guard:      [0, 0, 15, 40, 100],
  situation:  [0, 0, 15, 40, 100],
  dispatch:   [0, 0, 15, 40, 100],
  yard:       [0, 0, 30, 90, 200],
  dorm:       [0, 0, 40, 110, 250],
  armory:     [0, 0, 20, 50, 120],
};
export const UPGRADE_GRADE = [null, null, 'C', 'B', 'A'];

// Grades as numbers for averaging (E0 ... SS6), round half up (spec §3).
export const GRADE_NUM = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6 };

// --- Dormitory (spec §4, decided ladder shape) --------------------------------------------------------------------
export const DORM_ROSTER = [0, 10, 20, 30, 40];
// Natural healing for Resting characters: tiers healed in every track, every `every` games (4: a full heal).
export const DORM_HEAL = [null, { tiers: 1, every: 2 }, { tiers: 1, every: 1 }, { tiers: 2, every: 1 }, { tiers: 3, every: 1 }];

// --- Mechanic Shop (spec §3.1, decided) ---------------------------------------------------------------------------
// TOC seats the staffed Engineering average allows (and never more than engineers staffed); bought for Obols, kept.
export const SEATS_FOR_AVERAGE = { E: 0, D: 0, C: 0, B: 1, A: 2, S: 3, SS: 4 };
export const SEAT_COST = [0, 20, 50, 100, 200];   // the 1st, 2nd, 3rd, 4th seat
// Loadout quality by the staffed Engineering average (mirrors the TOC's ladder): how many of n cards get +1 / +2.
export const LOADOUT_QUALITY = { B: 'half+1', A: 'all+1', S: 'half+1half+2', SS: 'all+2' };

// --- Apothecary and Sanctuary (spec §3.2, §3.3) ---------------------------------------------------------------------
// Healing one injury tier for Obols (Apothecary: Physical and Mental; Sanctuary: Spiritual), by station level. Level
// 1-2: it takes effect at the next settled game; 3-4: at once.
export const TREAT_COST = [0, 4, 3, 2, 2];
export const TREAT_INSTANT_LEVEL = 3;
// The Player Mat recipes the Apothecary unlocks (obolcraft.js RECIPES; the heals are the basics, always there).
// level: the Apothecary's level; grade: its staffed Alchemy average.
export const RECIPE_UNLOCK = { equipment: { level: 1, grade: null }, resurrect: { level: 3, grade: 'B' } };
export const BASIC_RECIPES = ['heal-P', 'heal-M', 'heal-S'];
// Curing a quirk: days staffed (by level) and Obols, escalating with the quirks the character has ever had.
export const CURE_DAYS = [0, 4, 3, 2, 1];
export const cureCost = (ever) => 6 * 2 ** Math.max(0, ever - 1);   // 6, 12, 24, 48...
// Lifting a curse from a carried card (field gear §3).
export const LIFT_CURSE_COST = 8;

// --- Library (spec §3.4; field gear §3) -----------------------------------------------------------------------------
// Identification: one card per staffed slot per settled game, if the staffed Arcane average meets its clearance.
// Clearance by rarity (null: none needed), +1 grade per quality step.
export const CLEARANCE = { common: null, uncommon: 'D', rare: 'C', epic: 'B', legendary: 'B' };

// --- Dispatch (spec §3.5) -------------------------------------------------------------------------------------------
// A runner is out for `days` settled games, then comes back with Obols (base + their Speed), some Scrap, maybe a field
// card, and a chance of a Physical injury tier. Then goes out again.
export const DISPATCH = [null,
  { days: 3, obols: 2, scrap: 1, item: 0.15, injury: 0.20 },
  { days: 3, obols: 3, scrap: 2, item: 0.20, injury: 0.15 },
  { days: 2, obols: 3, scrap: 2, item: 0.25, injury: 0.10 },
  { days: 2, obols: 4, scrap: 3, item: 0.30, injury: 0.05 }];

// --- Training Yard (spec §6, decided shape) -------------------------------------------------------------------------
export const TRAIN = { D: { days: 1, obols: 2 }, C: { days: 2, obols: 4 }, B: { days: 3, obols: 10 }, A: { days: 5, obols: 25 }, S: { days: 8, obols: 60 }, SS: { days: 15, obols: 200 } };
export const TRAIN_MAX = 4;

// --- Field gear (docs/FIELD_GEAR_SPEC.md) ---------------------------------------------------------------------------
// How many of the found cards come home (designer, 2026-12-28: fewer for a single night, more for an Operation, growing with
// its length): two a night, and one more for finishing the Operation. (It was 3 for either.) One of them for every night
// won may be a card the team still carried, by name.
export const PICKS = 2;
export const PICKS_COMPLETE = 1;
export const operationPicks = (won, complete) => ({ picks: PICKS * Math.max(1, won) + (complete ? PICKS_COMPLETE : 0), open: Math.max(1, won) });
export const ARMORY_CAPACITY = [0, 12, 20, 32, 48];
export const SALVAGE = { common: 1, uncommon: 2, rare: 4, epic: 6, legendary: 10 };   // +1 per quality step
export const FUSE_SCRAP = [2, 6];   // x the Salvage value: +0 → +1, +1 → +2
export const FUSE_GRADE = ['B', 'A'];
export const TRADE_UP = 5;
export const RARITY_LADDER = ['common', 'uncommon', 'rare', 'legendary'];
export const CURSE_ODDS = 0.08;
export const SCRAP_TO_OBOL = 1;
// The Pawn Shop's price for a Known card, by rarity, x (1 + quality).
export const SELL_PRICE = { common: 1, uncommon: 2, rare: 4, epic: 6, legendary: 8 };
// Pick bonuses by a station's staffed average: B/A/S/SS = 1/2/3/4 steps (field gear §2).
export const AVG_STEPS = { B: 1, A: 2, S: 3, SS: 4 };
export const DISPATCH_PICKS = { S: 1, SS: 2 };
// Collection book milestones: every 10 distinct cards, every Legendary, a full rarity tier.
export const BOOK_EVERY = { at: 10, obols: 10, scrap: 5 };
export const BOOK_LEGENDARY = { obols: 15, scrap: 10 };
export const BOOK_TIER = { common: { obols: 30, scrap: 15 }, uncommon: { obols: 20, scrap: 10 }, rare: { obols: 25, scrap: 15 }, legendary: { obols: 40, scrap: 25 } };

// --- Incursion (spec §7) ----------------------------------------------------------------------------------------------
export const INCURSION = {
  grace: 3,           // no Incursion in the first missions
  base: 0.10,         // the chance after a mission
  perStar: 0.02,      // + per star of the last monster
  perMission: 0.03,   // + per mission since the last Incursion
  guardCut: { B: 0.02, A: 0.03, S: 0.04, SS: 0.05 },        // the Guard Post's staffed average
  situationCut: { B: 0.01, A: 0.02, S: 0.03, SS: 0.04 },    // the Situation Room's
  min: 0.04, max: 0.6,
  pity: 8,            // this many missions without one: it comes
  stealCap: 3,        // a partial defence: at most this many items stolen
  obolShare: 0.25,    // a loss: this share of the purse taken
  lootObols: [4, 8],  // a win: Obols, by raider count (min, max)
  repair: 10,         // Obols to repair a damaged station
  holdRounds: [1.5, 0.5],   // the raiders' health budget: the defenders' damage a round x (a + b x stars)
};
// Raiders (decided: plain "Kill" monsters, no objectives or gimmicks): the ones tagged on their cards (`raider: true`).
// Fortifications (decided: they have health; upgrades build them): the perimeter's health per base level total.
export const FORT = { base: 6, perLevel: 2, door: 4, doorPerArmory: 2 };
