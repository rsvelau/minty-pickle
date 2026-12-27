// (state.reactions also queues Close Call prompts, { luck: true }: closeCall.js.)
// Weakness discards played at the moment it happens (the ∞ entries on a
// monster's weakness track marked `react`): the Banshee's Swoop damage
// (Silver), the Strigoi's Exhaust (Holy), a Shadow People attack (Fire).
//
// The hit is played as usual, then, if it did something to the player and
// they carry an item of that element, the game waits for them to answer (the
// 'react' action in rules.js): discard it and the hit is undone (injuries,
// a death, exhausted dice, the defense it wore off), or keep the item.
// A hit that would kill leaves the player down ('dying') until they answer.
import { EQUIPMENT_BY_ID } from './cards/equipment.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { closeCallAnswer } from './closeCall.js';

const ELEMENTS = Object.fromEntries(Object.entries(DAMAGE_KINDS).map(([k, v]) => [v.label.toLowerCase(), k]));

// The monster's `react` entry for `what` ('exhaust', 'attack' or an ability
// name): { kind, text }, or null.
export function reactionFor(monster, what) {
  const card = MONSTER_BY_ID[monster?.kind];
  const w = card?.weaknessTrack.find((t) => t.hits === null && t.react === what);
  const kind = w && ELEMENTS[/Discard (\w+)/i.exec(w.text)?.[1]?.toLowerCase()];
  return kind ? { kind, text: w.text } : null;
}
// Indices of the player's Equipment with a skill of that element.
// (Sentimental, quirk: their keepsake card is never offered.)
export const itemsOfKind = (pl, kind) => pl.inventory.equipment.map((it, i) => (!(it.keepsake && pl.quirks?.includes('sentimental')) && EQUIPMENT_BY_ID[it.id]?.abilities.some((a) => a.kind === kind) ? i : -1)).filter((i) => i >= 0);

// What a hit can change on its player (and the defense teammates lent).
const FIELDS = ['injuries', 'defenseUsed', 'dead', 'dying', 'tossed', 'lostBlack', 'defense', 'lastMove', 'carry', 'pinned'];
const pick = (pl) => structuredClone(Object.fromEntries(FIELDS.map((f) => [f, pl[f]])));
const same = (a, b) => JSON.stringify({ ...a, defenseUsed: 0 }) === JSON.stringify({ ...b, defenseUsed: 0 });

// Before the hit.
export function watch(state, pl) {
  return { seat: pl.seat, before: pick(pl), lent: state.players.map((p) => p.defenseUsed ?? 0) };
}
// After the hit: offer the discard if it did something and they can pay.
// Returns true if the game now waits for an answer.
export function offer(state, monster, what, snap, ctx) {
  const r = reactionFor(monster, what);
  const pl = state.players[snap.seat];
  if (!r || !itemsOfKind(pl, r.kind).length || same(snap.before, pick(pl))) return false;
  // Killed: down instead, until they answer (a Sacrifice comes after, if they keep the item).
  let fell = false;
  if (pl.dead) { pl.dead = false; pl.dying = true; fell = true; }
  const lent = state.players.map((p, k) => (k === pl.seat ? 0 : (p.defenseUsed ?? 0) - snap.lent[k]));
  (state.reactions ??= []).push({ seat: pl.seat, monster: monster.id, kind: r.kind, text: r.text, what, before: snap.before, lent, fell });
  ctx.log(state, `${pl.name} could discard ${DAMAGE_KINDS[r.kind].label} to undo that (${r.text}).`);
  return true;
}

// A whole attack disrupted (the Poltergeist's Salt: react 'disrupt'): after
// one of its actions, everyone it hit (`snaps`, from watch() before each hit).
// If it hurt anyone, each of those it hit who carries the element is asked in
// turn (seat order); one discard undoes the action for all of them.
export function offerGroup(state, monster, snaps, ctx) {
  const r = reactionFor(monster, 'disrupt');
  if (!r || !snaps.length) return false;
  // (Hit twice by one action: the state before the first hit.)
  const firsts = snaps.filter((s, k) => snaps.findIndex((t) => t.seat === s.seat) === k);
  if (firsts.every((s) => same(s.before, pick(state.players[s.seat])))) return false;
  const holders = firsts.map((s) => state.players[s.seat]).filter((p) => itemsOfKind(p, r.kind).length);
  if (!holders.length) return false;
  const fell = [];
  for (const s of firsts) { const p = state.players[s.seat]; if (p.dead) { p.dead = false; p.dying = true; fell.push(p.seat); } }
  const hit = new Set(firsts.map((s) => s.seat));
  const lent = state.players.map((p, k) => (hit.has(k) ? 0 : (p.defenseUsed ?? 0) - firsts[0].lent[k]));
  (state.reactions ??= []).push({ seat: holders[0].seat, monster: monster.id, kind: r.kind, text: r.text, what: 'disrupt',
    group: firsts.map((s) => ({ seat: s.seat, before: s.before })), lent, fell, next: holders.slice(1).map((p) => p.seat) });
  ctx.log(state, `${holders.map((p) => p.name).join(' or ')} could discard ${DAMAGE_KINDS[r.kind].label} to disrupt that attack (${r.text}).`);
  return true;
}

// The answer. `item`: which of their items of that element (default the first).
// Returns { discarded } or an error string.
export function answer(state, yes, item, { log, killPlayer }) {
  const r = state.reactions.shift();
  if (r.luck) return closeCallAnswer(state, r, yes, { log, killPlayer });   // Close Call (closeCall.js): a Luck pip
  const pl = state.players[r.seat];
  const mcard = MONSTER_BY_ID[state.monsters.find((m) => m.id === r.monster)?.kind];
  // (Two attacks can wait at once: the first answer may have spent the only item. Then it is a no.)
  if (yes && !itemsOfKind(pl, r.kind).length) yes = false;
  if (r.group) return answerGroup(state, r, pl, mcard, yes, item, { log, killPlayer });
  if (!yes) {
    if (r.fell && pl.dying && !(state.sacrifice ?? []).some((s) => s.seat === pl.seat)) {
      delete pl.dying;
      killPlayer(state, pl, { log, text: `${pl.name} keeps the item` });
    }
    return { discarded: null };
  }
  const options = itemsOfKind(pl, r.kind);
  const at = options.includes(item) ? item : options[0];
  const [gone] = pl.inventory.equipment.splice(at, 1);
  Object.assign(pl, structuredClone(r.before));
  for (const f of FIELDS) if (r.before[f] === undefined) delete pl[f];
  state.players.forEach((p, k) => { if (r.lent[k]) p.defenseUsed = Math.max(0, (p.defenseUsed ?? 0) - r.lent[k]); });
  if (state.sacrifice) state.sacrifice = state.sacrifice.filter((s) => s.seat !== pl.seat);
  log(state, `${pl.name} discards the ${EQUIPMENT_BY_ID[gone.id].name} against the ${mcard?.name ?? 'monster'}: ${r.text.replace(/^Discard \w+ (?:& |to )?/i, '')}. It is undone.`);
  return { discarded: gone.id };
}

// A disrupted attack: undo it for everyone it hit; declined, the next of them
// holding the element is asked, and after the last, the fallen die.
function answerGroup(state, r, pl, mcard, yes, item, { log, killPlayer }) {
  if (!yes) {
    if (r.next.length) { state.reactions.unshift({ ...r, seat: r.next[0], next: r.next.slice(1) }); return { discarded: null }; }
    for (const seat of r.fell) {
      const p = state.players[seat];
      if (p.dying && !(state.sacrifice ?? []).some((s) => s.seat === seat)) { delete p.dying; killPlayer(state, p, { log, text: 'no one disrupted the attack' }); }
    }
    return { discarded: null };
  }
  const options = itemsOfKind(pl, r.kind);
  const at = options.includes(item) ? item : options[0];
  const [gone] = pl.inventory.equipment.splice(at, 1);
  for (const g of r.group) {
    const p = state.players[g.seat];
    Object.assign(p, structuredClone(g.before));
    for (const f of FIELDS) if (g.before[f] === undefined) delete p[f];
  }
  state.players.forEach((p, k) => { if (r.lent[k]) p.defenseUsed = Math.max(0, (p.defenseUsed ?? 0) - r.lent[k]); });
  const seats = new Set(r.group.map((g) => g.seat));
  if (state.sacrifice) state.sacrifice = state.sacrifice.filter((s) => !seats.has(s.seat));
  const names = r.group.map((g) => state.players[g.seat].name);
  log(state, `${pl.name} discards the ${EQUIPMENT_BY_ID[gone.id].name} against the ${mcard?.name ?? 'monster'}: the attack is disrupted, undone for ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]}.`);
  return { discarded: gone.id };
}
