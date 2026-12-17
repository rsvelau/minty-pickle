// The Gremlin (designer, 2026-12-15): a ★ Physical sprite of RAF airfield folklore (the Second World War). A plain
// Kill, and a raider: nothing it does needs a site. The question it asks: what do you do when the monster goes for
// your gear instead of your health?
//
// What the folklore gives (docs/MONSTER_DESIGN.md §1.13), and the rule each item became:
//   1. Small, spiteful sprites that crawl into machines: they cut     -> Sabotage: a blow that gets through jams one of
//      wires, loosen bolts, jam guns.                                     your items (your best weapon first).
//   2. They're drawn to whatever is most complicated.                 -> Tinkerer: it hunts whoever carries the most
//                                                                        working Equipment.
//   3. They make off with parts: the tools go missing, the spanner    -> Spare Parts: it snatches an item and bolts;
//      turns up where no one left it.                                     a blow through its toughness makes it drop it.
//   4. It vanishes into the engine and pops out somewhere else.       -> Out of Your Kit: it lands beside its prey (it
//                                                                        was in their gear all along). Named Into the
//                                                                        Works until 2026-12-16 (designer: no machines).
//   5. Only a good mechanic keeps them at bay.                        -> Fix: a free die of your Engineering need.
//   6. Cut wires, bolts in a neat row, the feeling of being watched.  -> Sabotaged Machinery (new), Feeling of Being
//                                                                        Watched, Signs of Distress.
//
// The designer's answers (2026-12-15):
//   1. Spare Parts replaces On the Wing (Claude's option A).
//   2. "The equipment that it breaks remains broken when you choose your reward for the armory at the end of the
//      match. To compensate, the monster also drops a few extra broken pieces of equipment a step up in rarity."
//      Claude's defaults, taken ("go with the defaults"):
//        a. any item it jammed comes home Broken, even if it was fixed in the field (the field fix is a patch job);
//        b. an item still in its hands at the end is gone for the hunt; a loadout piece comes home Broken (the
//           existing rule for a piece not in hand);
//        c. "the end of the round" is the end of the hunt, on a win (the pile only exists after a win);
//        d. 3 extra cards, all Broken, one rarity step above what the hunt's stars usually deal (★-★★ Uncommon,
//           ★★★-★★★★ Rare, ★★★★★ and up Legendary);
//        e. they join the pile you pick from.
//   3. A repair needs a die of your Engineering need ("should be influenced by engineering").
//   4. Physical.
//
// The rules:
//   Sabotage        a Gremlin blow that gets through Defense (not blocked) jams one of the victim's working items: the
//                   strongest weapon (rarest first), else the rarest item. A jammed item can't be used (its skills are
//                   refused; it still counts as carried). A blocked blow still jams on a die of `blockedJam` (6).
//   (2026-12-15, the designer: "make all of your changes to sabotage, Spare Parts, and bolting distance": two items,
//   the 6 through a block, and an 8-space bolt, tested at 4, 6 and 8.)
//   Fix             on your turn, spend a free rolled die of at least your Engineering need (FIX_NEED: B 4+, one less a
//                   grade above, one more below, never above 6) on your own jammed item or a teammate's beside you.
//   Tinkerer        it hunts whoever carries the most working Equipment (ties: all of them, the nearest first).
//   Spare Parts     after its Pursue, it snatches `take` (2) items from the investigator it reached (jammed ones first)
//                   and bolts up to `bolt` (8) spaces away from everyone, carrying them. A blow that gets through its toughness makes
//                   it drop everything it carries on its space; anyone stepping there picks it up.
//   Out of Your Kit it lands beside its prey (anywhere on the board, no walking) and attacks.
//   Killed          it drops what it carries; once no saboteur is left (the Gremlin Swarm: the last of three), every
//                   jammed item comes unjammed.
//   Homecoming      what it jammed comes home Broken; on a win it leaves `spoils` (3) Broken cards a rarity up.
//
// The numbers sit on the card (`sabotage`), so CARD='{"gremlin":{"sabotage":{"bolt":4}}}' tries others.
//
// Evidence, realigned 2026-12-17 (cards/evidence.js; the table above keeps the clues as first designed):
//   Physical; Machinery Gone Wrong, A Burn That Didn't Spread, Eyeshine That Isn't Animal; Unsettling Room.
import { MONSTER_BY_ID, MONSTER_CARDS } from './cards/monsters.js';
import { EQUIPMENT_BY_ID, EQUIPMENT_CARDS } from './cards/equipment.js';
import { RANGE, cellRange } from './cards/injuries.js';
import { gradeIn } from './stats.js';

// take: items Spare Parts snatches; bolt: spaces it bolts; blockedJam: a blocked blow still jams on a die of this or
// higher (0: never); spoils: Broken cards a won hunt leaves (designer, 2026-12-15: "make all of your changes").
export const SABOTAGE_DEFAULTS = { snatch: 'Spare Parts', take: 2, bolt: 8, blockedJam: 6, spoils: 3 };
export const sabotageOf = (kind) => (MONSTER_BY_ID[kind]?.sabotage ? { ...SABOTAGE_DEFAULTS, ...MONSTER_BY_ID[kind].sabotage } : null);
export const sabotages = (monster) => !!sabotageOf(monster?.kind);
export const gremlinIn = (state) => (state.monsters ?? []).find(sabotages) ?? null;

export const FIX_NEED = { E: 6, D: 6, C: 5, B: 4, A: 3, S: 2, SS: 2 };
export const fixNeed = (state, pl) => FIX_NEED[gradeIn(state, pl, 'engineering')] ?? 4;

const RANK = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
const isWeaponId = (id) => !!EQUIPMENT_BY_ID[id]?.abilities.some((a) => a.fx?.dmg !== undefined);
// How much an item is worth to it: weapons first, then rarity, then quality.
const worth = (it) => (isWeaponId(it.id) ? 10 : 0) + (RANK[EQUIPMENT_BY_ID[it.id]?.rarity] ?? 0) * 2 + (it.quality | 0) * 0.5;
export const working = (pl) => (pl.inventory?.equipment ?? []).filter((it) => !it.jammed && EQUIPMENT_BY_ID[it.id]);

// The item a blow would jam (an index into the inventory), or -1.
export function jamPick(pl) {
  let best = -1, bw = -1;
  (pl.inventory?.equipment ?? []).forEach((it, i) => {
    if (it.jammed || !EQUIPMENT_BY_ID[it.id]) return;
    const w = worth(it);
    if (w > bw) { bw = w; best = i; }
  });
  return best;
}
// What it jammed or took comes home Broken (designer, 2026-12-15): the found record, or (a loadout piece) a mark that
// profile.js heldLoadout reads.
function spoil(state, it) {
  it.sabotaged = true;
  if (state?.home && it.found !== undefined && state.home.found[it.found]) state.home.found[it.found].broken = true;
}
// Sabotage: jam one of their items. Returns the log line, or null (nothing to jam).
export function jam(state, monster, pl) {
  const k = jamPick(pl);
  if (k < 0) return null;
  const it = pl.inventory.equipment[k];
  it.jammed = true;
  spoil(state, it);
  return `The ${MONSTER_BY_ID[monster.kind].name} gets into ${pl.name}'s ${it.label ?? EQUIPMENT_BY_ID[it.id].name}: jammed (fix it with a die of Engineering).`;
}

// Who it hunts: whoever carries the most working Equipment.
export function tinkererPrey(pool) {
  if (!pool.length) return pool;
  const most = Math.max(...pool.map((pl) => working(pl).length));
  return pool.filter((pl) => working(pl).length === most);
}

// Fix: the jammed items `pl` could fix now, [{ seat, item }] (their own, and a teammate's beside them).
export function fixable(state, board, pl) {
  const out = [];
  for (const o of state.players) {
    if (o.dead || (o !== pl && cellRange(board.grid, pl.pos, o.pos) > RANGE.close)) continue;
    (o.inventory?.equipment ?? []).forEach((it, i) => { if (it.jammed) out.push({ seat: o.seat, item: i }); });
  }
  return out;
}
export function fixError(state, board, pl, seat, item, v) {
  const o = state.players[seat];
  const it = o?.inventory?.equipment?.[item];
  if (!it?.jammed) return 'that isn’t jammed';
  if (!fixable(state, board, pl).some((f) => f.seat === seat && f.item === item)) return 'stand beside them to fix it';
  const need = fixNeed(state, pl);
  if (v < need) return `fixing it takes a ${need}+ (Engineering)`;
  return null;
}
export function fix(state, pl, seat, item) {
  const o = state.players[seat];
  const it = o.inventory.equipment[item];
  delete it.jammed;
  const name = it.label ?? EQUIPMENT_BY_ID[it.id]?.name;
  return o === pl ? `${pl.name} fixes their ${name}: it works again (a patch job: it comes home Broken).`
    : `${pl.name} fixes ${o.name}'s ${name}: it works again (a patch job: it comes home Broken).`;
}

// Spare Parts: snatch `take` (2) items, jammed ones first, then the ones it would jam. Returns the line, or null.
export function snatch(state, monster, pl) {
  const inv = pl.inventory?.equipment ?? [];
  const took = [];
  for (let n = 0; n < (sabotageOf(monster.kind)?.take ?? 1); n++) {
    let k = inv.findIndex((it) => it.jammed);
    if (k < 0) k = jamPick(pl);
    if (k < 0) break;
    const [it] = inv.splice(k, 1);
    spoil(state, it);
    delete it.jammed;
    (monster.loot ??= []).push({ ...it, from: pl.seat });
    took.push(it.label ?? EQUIPMENT_BY_ID[it.id]?.name);
  }
  if (!took.length) return null;
  return `The ${MONSTER_BY_ID[monster.kind].name} snatches ${pl.name}'s ${took.join(' and ')} and bolts!`;
}
// A blow through its toughness, or its death: it drops everything it carries on its space. Returns the clause
// ("the Gremlin drops the …", no full stop), or null.
export function dropLoot(state, monster, why = 'drops') {
  const loot = monster.loot ?? [];
  if (!loot.length) return null;
  monster.loot = [];
  state.gear = [...(state.gear ?? []), ...loot.map((it) => ({ cell: monster.pos, item: it }))];
  return `the ${MONSTER_BY_ID[monster.kind].name} ${why} ${loot.map((it) => `the ${it.label ?? EQUIPMENT_BY_ID[it.id]?.name}`).join(', ')}`;
}
// Killed: everything comes unjammed (designer's spec), and it drops what it took.
// The Gremlin Swarm (2026-12-16): one swarm, so the jams hold until the last saboteur on the board is gone (it has
// already left state.monsters when this runs).
export function gremlinDies(state, monster) {
  const lines = [];
  const d = dropLoot(state, monster, 'falls, and drops');
  if (d) lines.push(`${d[0].toUpperCase()}${d.slice(1)}.`);
  if ((state.monsters ?? []).some((m) => m !== monster && sabotages(m))) return lines;
  let n = 0;
  for (const pl of state.players) for (const it of pl.inventory?.equipment ?? []) if (it.jammed) { delete it.jammed; n++; }
  if (n) lines.push(`With the ${MONSTER_BY_ID[monster.kind].name} gone, ${n === 1 ? 'the jammed item works' : `all ${n} jammed items work`} again.`);
  return lines;
}
// Stepping onto (or starting on) a space with dropped gear: pick it all up. Returns the lines.
export function pickUpGear(state, pl, cell) {
  const here = (state.gear ?? []).filter((g) => g.cell === cell);
  if (!here.length || pl.dead) return [];
  state.gear = state.gear.filter((g) => g.cell !== cell);
  return here.map(({ item }) => {
    const { from: _f, ...it } = item;
    pl.inventory.equipment.push(it);
    return `${pl.name} picks up the ${it.label ?? EQUIPMENT_BY_ID[it.id]?.name}.`;
  });
}

// --- at home (profile.js) ---------------------------------------------------------------------------------------------
// The rarity one step above what a hunt of these stars usually deals: ★-★★ Uncommon, ★★★-★★★★ Rare, then Legendary.
export const spoilsRarity = (stars) => (stars >= 5 ? 'legendary' : stars >= 3 ? 'rare' : 'uncommon');
// The spoils a won hunt against it leaves: `spoils` distinct Broken cards of that rarity, as found entries
// ({ id, quality: 0, broken: true }) for the pile. `r`: a 0..1 generator. [] for any other monster.
// `monster`: its id or its name (profile.js finishGame is given the name).
export function spoilsFor(monster, r) {
  const card = MONSTER_BY_ID[monster] ?? MONSTER_CARDS.find((c) => c.name === monster);
  const s = card && sabotageOf(card.id);
  if (!s?.spoils) return [];
  const want = spoilsRarity(card.stars ?? 1);
  const pool = EQUIPMENT_CARDS.filter((c) => c.rarity === want && !c.unique && !c.keepsake).map((c) => c.id);
  const out = [];
  while (out.length < s.spoils && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
  return out.map((id) => ({ id, quality: 0, broken: true }));
}

// The status line (play view): what's jammed, and what it carries.
export function gremlinStatus(state) {
  const m = gremlinIn(state);
  if (!m) return null;
  const jammed = state.players.flatMap((pl) => (pl.inventory?.equipment ?? []).filter((it) => it.jammed).map((it) => `${pl.name}'s ${it.label ?? EQUIPMENT_BY_ID[it.id]?.name}`));
  const loot = (state.monsters ?? []).filter(sabotages).flatMap((g) => g.loot ?? []).map((it) => it.label ?? EQUIPMENT_BY_ID[it.id]?.name);   // (a Swarm: all of theirs)
  const parts = [];
  if (jammed.length) parts.push(`Jammed: ${jammed.join(', ')}`);
  if (loot.length) parts.push(`It carries: ${loot.join(', ')}`);
  return parts.length ? parts.join(' · ') : null;
}
