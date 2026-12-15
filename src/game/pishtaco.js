// The Pishtaco (designer, 2026-12-15): a ★★★ Physical bogeyman of Andean folklore. A plain Kill. The question it asks:
// it grows stronger from you; do you fight it, or go and destroy what it took?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. A tall, pale stranger in a long coat stalks travellers on         -> Cleaver (its blows).
//      lonely roads at night.
//   2. He puts them to sleep with a powder.                              -> Sleeping Powder: no Defense on your next
//                                                                           turn.
//   3. He renders their fat (untu), to grease machines and church bells. -> Render: a blow through your Defense takes
//                                                                           a black die; a jar of tallow at its Lair.
//   4. The fat is what he lives on.                                      -> Tallow: the jars heal it.
//   (Drawn as a gaunt butcher in a long coat, apron and cleaver; in some tellings he is a white foreigner, a legend
//   tied to colonial history: the figure leaves nationality out.)
//
// The designer's answers (2026-12-15):
//   1. The tallow burns at its Lair.
//   2. At most 2 dice drained per investigator, never below 1; black dice only.
//   3. Healing, but each jar holds a limited amount of health; empty, the jar is gone, and the stolen die with it.
//   4. Nothing more (no carried jars, no firebombs).
//
// The rules:
//   Render           a Pishtaco blow that gets through Defense (not blocked) drains the victim: 1 black die fewer for
//                    the rest of the night (pl.drained; turnLimits, combat.js), at most `cap` (2), never below 1 die.
//                    A jar of tallow ({ seat, left: `jar` (6) }) goes to its Lair.
//   Tallow           at the end of each of its turns, while it is hurt, each jar (oldest first) heals it up to `heal`
//                    (2) from what the jar holds. An emptied jar is gone, and its die is lost for the night.
//   Burn the tallow  on or beside its Lair, on your turn, spend a free die of your Alchemy need (B 4+), or any free die
//                    if you carry fire Equipment: every jar burns, and each one's investigator gets their die back.
//                    Each jar burnt scalds it: `scald` (2) damage, through toughness (designer, 2026-12-15, after
//                    burning first proved worth only about 3 points to the bots).
//   Sleeping Powder  its 6: the one it strikes can't slot Defense on their next turn.
//
// The numbers sit on the card (`render`), so CARD='{"pishtaco":{"render":{"jar":8}}}' tries others.
import { MONSTER_BY_ID } from './cards/monsters.js';
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

export const RENDER_DEFAULTS = { cap: 2, jar: 6, heal: 2, scald: 2, powder: 'Sleeping Powder' };
export const renderOf = (kind) => (MONSTER_BY_ID[kind]?.render ? { ...RENDER_DEFAULTS, ...MONSTER_BY_ID[kind].render } : null);
export const renders = (monster) => !!renderOf(monster?.kind);
export const pishtacoIn = (state) => (state.monsters ?? []).find(renders) ?? null;

export const BURN_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const burnNeed = (state, pl) => BURN_NEED[gradeIn(state, pl, 'alchemy')] ?? 4;
const hasFire = (pl) => (pl.inventory?.equipment ?? []).some((it) => !it.jammed && EQUIPMENT_BY_ID[it.id]?.abilities.some((a) => a.kind === 'fire'));

// Render: drain one black die (if the cap allows; the floor: turnLimits keeps at least 1). Returns the line, or null.
export function drain(state, monster, pl) {
  const r = renderOf(monster.kind);
  if (!r || (pl.drained ?? 0) >= r.cap || pl.dead) return null;
  pl.drained = (pl.drained ?? 0) + 1;
  (state.tallow ??= []).push({ seat: pl.seat, left: r.jar });
  return `The ${MONSTER_BY_ID[monster.kind].name} renders ${pl.name}: 1 black die fewer for the night (${pl.drained}/${r.cap}). A jar of tallow waits at its Lair (${state.tallow.length} now).`;
}
// The jars feed it (end of its turn): up to `heal` each, oldest first, only what it's missing. Returns [lines].
export function feedOnTallow(state, monster) {
  const r = renderOf(monster.kind);
  if (!r || !state.tallow?.length || monster.hp === null || monster.hp === undefined) return { healed: 0, lines: [] };
  let missing = monster.maxHp - monster.hp, healed = 0;
  const lines = [];
  for (const j of [...state.tallow]) {
    if (missing <= 0) break;
    const take = Math.min(r.heal, j.left, missing);
    j.left -= take; missing -= take; healed += take;
    if (j.left <= 0) {
      state.tallow = state.tallow.filter((x) => x !== j);
      const pl = state.players[j.seat];
      lines.push(`A jar of ${pl?.name ?? 'someone'}'s tallow is used up: that die is gone for the night.`);
    }
  }
  monster.hp += healed;
  return { healed, lines };
}
// Burn the tallow: who can, from where.
export function lairOf(state) { return state.mystery?.spawnCell ?? -1; }
export function burnError(state, board, pl, v) {
  if (!state.tallow?.length) return 'no tallow to burn';
  const lair = lairOf(state);
  if (lair < 0 || cellRange(board.grid, pl.pos, lair) > RANGE.close) return 'stand on or beside its Lair';
  const need = hasFire(pl) ? 1 : burnNeed(state, pl);
  if (v < need) return `burning the tallow takes a ${need}+ (Alchemy)`;
  return null;
}
export const canBurnHere = (state, board, pl) => !!state.tallow?.length && lairOf(state) >= 0 && cellRange(board.grid, pl.pos, lairOf(state)) <= RANGE.close;
export const burnNeedFor = (state, pl) => (hasFire(pl) ? 1 : burnNeed(state, pl));
export function burn(state, pl) {
  const jars = state.tallow ?? [];
  state.tallow = [];
  const back = new Map();
  for (const j of jars) { const o = state.players[j.seat]; if (!o) continue; o.drained = Math.max(0, (o.drained ?? 0) - 1); back.set(o.name, (back.get(o.name) ?? 0) + 1); }
  return `${pl.name} sets the tallow alight: ${jars.length} jar${jars.length === 1 ? '' : 's'} burn${jars.length === 1 ? 's' : ''}. ${[...back].map(([n, k]) => `${n} gets ${k === 1 ? 'a die' : `${k} dice`} back`).join(', ')}.`;
}

// The status line (play view).
export function pishtacoStatus(state) {
  if (!pishtacoIn(state)) return null;
  const jars = state.tallow ?? [];
  const drained = state.players.filter((p) => p.drained).map((p) => `${p.name} −${p.drained}`);
  const parts = [];
  if (jars.length) parts.push(`Tallow at its Lair: ${jars.length} jar${jars.length === 1 ? '' : 's'} (${jars.reduce((a, j) => a + j.left, 0)} health)`);
  if (drained.length) parts.push(`Rendered: ${drained.join(', ')}`);
  return parts.length ? parts.join(' · ') : null;
}
