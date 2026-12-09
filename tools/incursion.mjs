// The Incursion harness (docs/HOME_BASE_SPEC.md §7): does each raiding party lose to the defenders it is picked for?
//   node tools/incursion.mjs [games=200] [grades=D,C,B,A,S] [defenders=2,4,6]
// Defenders: that many characters at home, every stat at the grade; half of them on the Watch (armed with an Uncommon),
// the rest Resting (they run to the Armory, which holds a few Commons). Base: every station at level 1.
// Prints, per grade and defender count, the party's usual make-up and the outcomes (won / partial / lost), by the
// last monster's stars 1 to 5.
import { newProfile } from '../src/game/profile.js';
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { addToRoster } from '../src/game/roster.js';
import { assign, seeded } from '../src/game/home/base.js';
import { addCard, equip, stackKey } from '../src/game/home/gear.js';
import { runIncursion, raidingParty } from '../src/game/home/incursion.js';
import { STATION_IDS } from '../src/game/home/costs.js';

const GAMES = Number(process.argv[2] ?? 200);
const GRADES = (process.argv[3] ?? 'D,C,B,A,S').split(',');
const COUNTS = (process.argv[4] ?? '2,4,6').split(',').map(Number);
const all = (g) => ({ fighting: g, marksmanship: g, arcane: g, alchemy: g, engineering: g, sleuthing: g, speed: g, faith: g });

function base(grade, n, seed) {
  const p = newProfile('I');
  p.obols = 100;
  p.home.stations.dorm.level = 2;
  for (const id of STATION_IDS) p.home.stations[id].level = Math.max(1, p.home.stations[id].level);
  for (let k = 0; p.roster.characters.length < n; k++) addToRoster(p.roster, generateSurvivor(seed * 13 + k, 1));
  p.roster.characters = p.roster.characters.slice(0, n);
  for (const c of p.roster.characters) { c.stats = all(grade); delete c.quirks; }
  for (let k = 0; k < 4; k++) addCard(p.home, { cardId: 'baseball-bat', quality: 0, state: 'known' });
  p.roster.characters.forEach((c, k) => {
    if (k % 2) return;
    assign(p, c.id, 'watch');
    addCard(p.home, { cardId: 'pipe-wrench', quality: 0, state: 'known' });
    equip(p, c.id, stackKey({ cardId: 'pipe-wrench', quality: 0, state: 'known' }));
  });
  return p;
}

console.log('| Grade | Defenders | Stars | Party (usual) | Won | Partial | Lost | Avg rounds |');
console.log('|---|---|---|---|---|---|---|---|');
for (const g of GRADES) for (const n of COUNTS) for (let stars = 1; stars <= 5; stars++) {
  const tally = { won: 0, partial: 0, lost: 0 };
  let rounds = 0;
  const parties = {};
  for (let s = 1; s <= GAMES; s++) {
    const p = base(g, n, s);
    const r = seeded(s * 7919 + stars);
    const party = raidingParty(p, stars, r);
    parties[party.length] = (parties[party.length] ?? 0) + 1;
    const rep = runIncursion(p, { stars, r, raiders: party });
    tally[rep.outcome]++;
    rounds += rep.rounds;
  }
  const usual = Object.entries(parties).sort((a, b) => b[1] - a[1])[0][0];
  const pc = (x) => `${Math.round((100 * x) / GAMES)}%`;
  console.log(`| ${g} | ${n} | ${stars} | ${usual} raiders | ${pc(tally.won)} | ${pc(tally.partial)} | ${pc(tally.lost)} | ${(rounds / GAMES).toFixed(1)} |`);
}
