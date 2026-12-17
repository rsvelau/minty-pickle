// The Preta (designer, 2026-12-14): the hungry ghost of Buddhist and Hindu folklore (Sanskrit preta, Japanese gaki,
// Chinese egui), a spirit of the restless dead with a vast belly and a needle-thin throat, never fed. In the
// seventh month the living leave food and burn paper offerings to keep such ghosts quiet. The third ★★ monster
// built against docs/MONSTER_DESIGN.md, and the first Spiritual one there. A standalone monster, a plain Kill. The
// question it asks: what are you willing to give up?
//
// The designer's answers (2026-12-14):
//   1. Fire only (the offerings are burned).
//   2. Feeding costs one Equipment card.
//   3. Incorporeal: it drifts through walls and doors; salt still stops it.
//   4. Feeding only resets its Hunger (it still attacks).
//   Named the Preta (the designer asked for an older, more exotic name than "Hungry Ghost").
//
// The rules:
//   Hunger   a count on the monster (monster.hunger). It goes up by 1 each round as it rolls its dice (from 1 at
//            midnight), and every attack it makes deals that much more (monsterTurn.js roll). Its weakness track's 6th
//            Fire hit stops the growth (monster.hungerStopped).
//   Feeding  an investigator beside it (Close range) on their turn may discard any Equipment card as an offering: its
//            Hunger drops to 0. It's the card's purple ∞ entry ({ feed: true }: equipmentPlay.js discardOptions), so
//            the Equipment panel offers it like the Banshee's "Discard Silver".
//   Devour   the existing Consume verb: everyone beside it, and it heals what gets through.
//
// The Hungry Host (designer, 2026-12-16/17): ★★★★, the preta family's second rung, three bloated ghosts joined by one
// throat. The Preta's rules, three bodies (monsters.js spawnPack) and one Hunger (card `sharedHunger`):
//   One Hunger  it grows by 1 a round (on the first living body's roll, not three times), every body attacks at it,
//               and one offering to any body resets it for all three. Fire's 6th hit on any one body stops the growth.
//   The designer's answers (2026-12-17): 1. Gorging (Death's Door adds Hunger feeding can't clear): wait, not built.
//   2. Devour heals only the body that devours. 3. A body's death takes nothing off the Hunger; every one must die.
//
// No DOM, no three.js.
import { MONSTER_BY_ID } from './cards/monsters.js';

export const hungers = (monster) => !!MONSTER_BY_ID[monster?.kind]?.hungers;
export const hungerOf = (monster) => (hungers(monster) ? monster.hunger ?? 0 : 0);
// The bodies that share its Hunger: the Hungry Host's three (its kind, summoned minions apart); else itself alone.
export function hostOf(state, monster) {
  if (!MONSTER_BY_ID[monster?.kind]?.sharedHunger) return [monster];
  const host = (state?.monsters ?? []).filter((m) => m.kind === monster.kind && !m.minion === !monster.minion);
  return host.includes(monster) ? host : [monster, ...host];
}

// A new round, as it rolls: one hungrier (unless its track has stopped that). The Hungry Host grows once a round, on
// its first living body's roll; the others take up the shared count.
export function growHunger(state, monster, ctx) {
  if (!hungers(monster)) return;
  const host = hostOf(state, monster);
  if (host.length > 1) {
    const shared = Math.max(...host.map((m) => m.hunger ?? 0));
    if (host[0] !== monster || host.some((m) => m.hungerStopped)) { monster.hunger = shared; return; }
    for (const m of host) m.hunger = shared + 1;
    ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name}'s Hunger grows to ${monster.hunger}: all its attacks deal ${monster.hunger} more.`);
    return;
  }
  if (monster.hungerStopped) return;
  monster.hunger = (monster.hunger ?? 0) + 1;
  ctx?.log?.(state, `The ${MONSTER_BY_ID[monster.kind].name}'s Hunger grows to ${monster.hunger}: its attacks deal ${monster.hunger} more.`);
}

// Fed an offering: Hunger back to 0 (the Hungry Host: for every body). Returns a line for the log.
export function feed(state, monster, pl, itemName) {
  const was = monster.hunger ?? 0;
  const host = hostOf(state, monster);
  for (const m of host) m.hunger = 0;
  return `${pl.name} lays the ${itemName} before the ${MONSTER_BY_ID[monster.kind].name} as an offering. It falls on it: its Hunger drops from ${was} to 0${host.length > 1 ? ', in every mouth' : ''}.`;
}
