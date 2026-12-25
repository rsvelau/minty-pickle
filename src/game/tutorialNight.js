// The tutorial's night (docs/TUTORIAL.md §3-4): Mikey alone on Hawthorn Bend (Closed Roads), every die scripted
// (script.js), the town dark until he throws the Substation's breaker, a Malformed Werewolf to find and kill, and a
// second one that ends the night (designer, 2026-12-18: "a second malformed werewolf comes out and sucker punches
// him if the first one dies"; reaching Death's Door any earlier ends it too, answer 3). The night never wins and
// Mikey never dies: it ends with state.tutorial.end = { reason: 'ambush' | 'early' } and a `tutorialEnd` event,
// and the view plays the rescue (§5).
//
// setup.tutorial: true (with the setup tutorialSetup builds) turns it on. The rules call in at four places:
// newGame (setupTutorialNight), the Objective action on the Substation (throwBreaker), the win (the first wolf's
// death: held, the ambush is due) and killPlayer (never killed: tutorialDowned); rules.js applyAction then runs
// tutorialAfter for what needs the board.
import { MONSTER_BY_ID, MONSTER_POOLS } from './cards/monsters.js';
import { CHARACTER_BY_ID } from './cards/characters.js';
import { cellLabel } from '../core/state.js';
import { siteOf } from '../core/sites.js';

export const TUTORIAL_MONSTER = 'malformed-werewolf';
export const TUTORIAL_MAP_ID = 'builtin-hawthorn-bend-tutorial';
export const TUTORIAL_CHARACTER = 'mikey';
export const TUTORIAL_SITE = 'substation';
// Where the second wolf waits (the Bar, behind the Glass Broken Outward window) and the street it leaps out onto.
export const AMBUSH = { from: 'K15', leap: 'K14' };
// The lit street Mikey waits on for midnight (beat 14-15): under the D14 lamp, at the corner (a fork: Quick movement
// stops there too), four steps from the Boutique.
export const FIGHT_SPOT = 'D14';

// The route, beat by beat (§4); tools/tutorialMap.mjs places these markers and checks each card fits its space.
// `card`: the evidence the space turns; `obol`: the Obol an Investigation there draws.
export const ROUTE = [
  { at: 'D16', marker: 'whiteDice', beat: 3, note: 'first roll from the van' },
  { at: 'D12', marker: 'blackDice', beat: 4 },
  { at: 'B11', marker: 'investigation', beat: 5, obol: 'evidence', card: 'PA', note: 'cemetery path: Pawprints Too Large' },
  { at: 'D8', marker: 'objective', site: 'substation', beat: 6, note: 'before the Substation\'s breaker box, by the overturned bus: Throw the Breaker' },
  { at: 'E10', marker: 'investigation', beat: 8, obol: 'attack', note: 'in the D10 lamp\'s light once the power is on: an Attack Obol' },
  { at: 'I10', marker: 'key', beat: 9, note: 'outside the Market: opens its front door' },
  { at: 'G9', marker: 'research', beat: 10, card: 'CM', note: 'inside the Market\'s locked front door: Claw Marks in a Locked Room' },
  { at: 'J8', marker: 'equipment', beat: 11, note: 'the Silver Letter Opener' },
  { at: 'K10', marker: 'investigation', beat: 12, obol: 'event', note: 'an Event Obol' },
  { at: 'K15', marker: 'investigation', beat: 12, obol: 'evidence', card: 'GL', note: 'the Bar, by its window: Glass Broken Outward (the second wolf hides here)' },
  { at: 'G13', marker: 'investigation', beat: 14, obol: 'evidence', card: 'TS', note: 'the Boutique: the Transformation Site (the Lair)' },
];

// The cards, top of each deck first. Scouting offers two (beat 2): the Bat to fight with, the Medical Kit to patch
// up; the one left goes to the bottom, so the Equipment marker (beat 11) gives the Silver Letter Opener.
export const SCOUTING = ['baseball-bat', 'medical-kit'];
export const EQUIPMENT_TOP = [...SCOUTING, 'silver-letter-opener'];
// What the first Equipment recipe makes (Alchemy, 4 Obols), whatever the deck holds (designer, 2026-12-25: a Bat shattered in
// the fight could leave him next to nothing to fight with): a Common that never breaks, swings on any 3 or more, and is
// silver, the wolf's weakness.
export const CRAFTED = 'silver-tipped-cane';
export const EVENT_TOP = ['distant-gunshots'];   // beat 12: simple, and kind (attacks negated for the turn)

// The dice (script.js), tuned by tests/tutorial.test.js's walk of the route. Black dice: two a turn, three after the
// Black Dice marker; 2s and 3s are what the Silver Letter Opener's Pierce wants. The wolf: Terrifying Howl, then
// Vicious Pursuit, then Lick Wounds, then Pursuit; its damage dice low enough for a slotted die to block.
export const DICE = {
  black: [4, 3, 3, 5, 4, 2, 5, 3, 3, 4, 5, 2, 3, 5, 4, 4, 5, 3, 3, 4, 5],
  blackFight: [2, 6, 3, 4, 5, 4, 2, 4, 3, 3, 6, 2],
  white: [5, 4, 6],
  monsterAction: [4, 2, 6, 1, 2],
  monsterDie: [2, 3, 2, 2, 1],
  attackObol: [5],   // a real blow (Normal), and the most the slotted dice block in every stance
  loop: { black: [4, 3, 5], blackFight: [3, 5, 2], white: [4], monsterAction: [2, 3, 1], monsterDie: [1], attackObol: [2] },
};

// The New game setup for the tutorial (play it with newGame(board, tutorialSetup(board.grid))). The night's pool for
// the Field Guide is the ★ monsters (§3), so the evidence comes down to the werewolves.
export function tutorialSetup(grid, { seed = 20261218 } = {}) {
  const at = (label) => cellAt(grid, label);
  const obols = {}, evidence = {};
  for (const r of ROUTE) {
    if (r.obol) obols[at(r.at)] = r.obol;
    if (r.card) evidence[at(r.at)] = r.card;
  }
  return {
    tutorial: true,
    seed,
    scout: true,
    characters: [TUTORIAL_CHARACTER],
    names: [CHARACTER_BY_ID[TUTORIAL_CHARACTER]?.name ?? 'Mikey'],
    config: {
      turnsToMidnight: 12, searchDie: 0, equipmentFind: 1,   // (its script was written for these)
      players: 1, bots: 0, monster: 'mystery', monsterPick: TUTORIAL_MONSTER, monsterStars: 1,
      markerLayout: 'default', scouting: true, movement: 'tap', tocCharacters: [], seatCharacters: [TUTORIAL_CHARACTER],
    },
    script: { ...structuredClone(DICE), obols, evidence },
  };
}

// A cell's index from its label ('K15'), or -1.
export function cellAt(grid, label) {
  const m = /^([A-Z]+)(\d+)$/.exec(String(label));
  if (!m) return -1;
  let x = 0;
  for (const ch of m[1]) x = x * 26 + (ch.charCodeAt(0) - 64);
  const i = grid.index(x - 1, Number(m[2]) - 1);
  return cellLabel(x - 1, Number(m[2]) - 1) === label && i >= 0 && i < grid.cells.length ? i : -1;
}

export const isTutorial = (state) => !!state?.tutorial;
const substationAt = (grid, i) => siteOf(grid.cells[i], grid, i) === TUTORIAL_SITE;
// The breaker can be thrown (the Substation's Objective marker works) while the town is dark.
export const breakerLive = (state, grid, cell) => isTutorial(state) && substationAt(grid, cell) && state.global?.id === 'power-outage';

// newGame, once the monster is chosen and the decks dealt: the dark, the stacked decks, the Attack tier, the pool.
export function setupTutorialNight(state, setup, { log }) {
  if (!setup?.tutorial) return;
  state.tutorial = { ambush: false, end: null };
  state.script = structuredClone(setup.script ?? DICE);
  state.global = { id: 'power-outage', since: 1 };
  stack(state.decks?.equipment, EQUIPMENT_TOP);
  stack(state.decks?.events, EVENT_TOP);
  const m = state.mystery;
  if (m) {
    // One Attack Obol on the route: Normal, the strongest a ★ monster has (designer, 2026-12-25: it shows the whole
    // attack scene). Unblocked it is one injury tier, so it can never bring him to Death's Door by itself.
    if (m.attackBag?.length) m.attackBag[m.attackBag.length - 1] = 'normal';
    const pool = (MONSTER_POOLS.all.ids ?? []).filter((id) => MONSTER_BY_ID[id]?.stars === 1);
    m.pool = pool.includes(TUTORIAL_MONSTER) ? pool : [...pool, TUTORIAL_MONSTER];
  }
  log(state, 'The power is out across town: the streetlamps are dead and every window is black.');
}
// The first Equipment recipe of the night: its card comes to the top of the deck, to be drawn (obolcraft.js craft).
export function stackCraft(state) {
  if (!isTutorial(state) || state.tutorial.crafted) return;
  state.tutorial.crafted = true;
  stack(state.decks?.equipment, [CRAFTED]);
}
// Put `ids` on top of a deck (the top is the end), first id on the very top.
function stack(deck, ids) {
  if (!Array.isArray(deck)) return;
  for (const id of [...ids].reverse()) {
    const k = deck.indexOf(id);
    if (k >= 0) deck.splice(k, 1);
    deck.push(id);
  }
}

// The Objective action at the Substation: the breaker comes down, the power comes back (beat 6).
export function throwBreaker(state, board, pl, { log }, events) {
  if (!breakerLive(state, board.grid, pl.pos)) return 'nothing to do here';
  state.global = null;
  board.setPowerOut?.(false);
  state.tutorial.power = true;
  const { x, y } = board.grid.coords(pl.pos);
  log(state, `${pl.name} throws the main breaker at the Substation (${cellLabel(x, y)}). The streetlamps flicker back on, block by block.`);
  events.push({ type: 'powerOn', seat: pl.seat, cell: pl.pos });
  return null;
}

// Mikey would die: he goes down at Death's Door instead, and the night ends (answer 3).
export function tutorialDowned(state, pl, { log, text }) {
  pl.injuries.P = Math.max(pl.injuries.P | 0, 3);
  state.tutorial.downed = true;
  log(state, `${text}, and falls at Death's Door.`);
  return 'downed';
}

// After every action (rules.js applyAction, which has the board): the ambush once the first wolf is down, or the
// early end once Mikey is at Death's Door.
export function tutorialAfter(state, board, events, { log, armMonster }) {
  const t = state.tutorial;
  if (!t || t.end) return;
  const pl = state.players[0];
  if (t.ambushDue && !t.ambush) ambush(state, board, pl, events, { log, armMonster });
  else if (t.downed || pl.dead || Object.values(pl.injuries ?? {}).some((v) => v >= 3)) endNight(state, 'early', pl, events, { log });
}

function ambush(state, board, pl, events, { log, armMonster }) {
  const t = state.tutorial;
  t.ambush = true;
  const grid = board.grid;
  const from = cellAt(grid, AMBUSH.from);
  const leap = cellAt(grid, AMBUSH.leap);
  const n = 1 + Math.max(0, ...state.monsters.map((m) => Number(String(m.id).replace(/\D/g, '')) || 0));
  const wolf = { id: `m${n}`, kind: TUTORIAL_MONSTER, pos: from, prev: -1, revealed: true, ambusher: true };
  armMonster(wolf);
  state.monsters.push(wolf);
  log(state, `Glass explodes outward from the Bar: a second ${MONSTER_BY_ID[TUTORIAL_MONSTER].name}. Two sets of pawprints.`);
  events.push({ type: 'monsterSpawn', id: wolf.id, kind: wolf.kind, cell: from, ambush: true });
  // Out through the window, then along the street to Mikey's side.
  const path = [leap];
  if (leap !== pl.pos) {
    const a = grid.coords(leap), b = grid.coords(pl.pos);
    const route = grid.route(a.x, a.y, b.x, b.y, { keys: false }) ?? [];
    for (const i of route.slice(route[0] === leap ? 1 : 0, -1)) path.push(i);
  }
  for (const to of path) {
    if (to === wolf.pos) continue;
    events.push({ type: 'monsterStep', id: wolf.id, from: wolf.pos, to, ...(to === leap ? { leap: true } : {}) });
    wolf.prev = wolf.pos;
    wolf.pos = to;
  }
  // The sucker punch: from behind, no defense, straight to Death's Door.
  pl.injuries.P = 3;
  log(state, `It hits ${pl.name} from behind before he can turn: Physical, unblockable. ${pl.name} falls at Death's Door.`);
  events.push({ type: 'monsterAttack', id: wolf.id, seat: pl.seat, cell: pl.pos, attack: 'P', ambush: true });
  events.push({ type: 'damage', seat: pl.seat, cell: pl.pos, attack: 'P', amount: 99, defense: 0, source: `The ${MONSTER_BY_ID[TUTORIAL_MONSTER].name}`, outcome: 'injured', tier: 3 });
  endNight(state, 'ambush', pl, events, { log });
}

function endNight(state, reason, pl, events, { log }) {
  const t = state.tutorial;
  t.end = { reason, round: state.round };
  if (pl.dead) { pl.dead = false; pl.injuries.P = Math.max(pl.injuries.P | 0, 3); }   // never dead (a safety net)
  state.ended = true;
  state.phase = 'over';
  log(state, reason === 'ambush' ? 'The night goes black.' : `${pl.name} is down. The night goes black.`);
  events.push({ type: 'tutorialEnd', reason });
}
