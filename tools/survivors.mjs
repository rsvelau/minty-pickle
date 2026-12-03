// Survivors: sample what the generator deals (src/game/cards/survivors.js).
//   node tools/survivors.mjs [how many = 8] [stars = 1..5, comma-separated]
import { generateSurvivor } from '../src/game/cards/survivors.js';
import { STATS, powerLevel } from '../src/game/cards/characters.js';
const n = Number(process.argv[2] ?? 8);
const stars = (process.argv[3] ?? '1,2,3,4,5').split(',').map(Number);
for (const s of stars) {
  console.log(`\n${'★'.repeat(s)}`);
  for (let k = 0; k < n; k++) {
    const c = generateSurvivor(1000 * s + k * 7919, s);
    const p = powerLevel(c);
    console.log(`  ${c.name.padEnd(46)} ${c.template.padEnd(11)} ${STATS.map((st) => c.stats[st.id].padEnd(2)).join(' ')}  ${p.rating} (${p.score}) Luck ${p.luck}`);
  }
}
