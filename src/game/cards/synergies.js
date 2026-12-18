// Synergies (designer, 2026-12-04 rules; the 56 pitched 2026-12-18 in docs/SYNERGIES.md, built on the pitch's
// defaults). A character dealt two stats both at A or better rolls a 20% chance of a synergy for that pair, once per
// pair, ever. A pair has two synergies, each in a different place (field, TOC, Home Base); a roll that lands gets one
// of the two at random. Its potency (A, S, SS) is set by the lower of the two stats, and an S or SS pair can still
// roll a lower one (POTENCY_ODDS). At most SYNERGY_MAX a character (like quirks).
//
// A character's synergies: c.synergies = [{ id, grade }] (absent: none); c.synergyRolls = ['fighting+arcane', ...]
// the pairs already rolled (a pair rolls once, the first time it qualifies: dealt as a survivor, or raised to A at
// the Training Yard; designer default, question 3: no farming).
//
// Where each works:
//   field  only while the character is out hunting (src/game/synergies.js fieldSyn)
//   toc    only while they sit in the van (tocSyn: the same synergy on two members doesn't stack, the higher counts;
//          uses are the team's, like Ping's)
//   home   only while they hold `post` at Home Base (home/base.js homeSyn)
// Power (question 5): a field synergy is worth 2 / 3 / 4 Power points (A / S / SS), a TOC or Home Base one 1 / 2 / 3.
//
// Pure: the caller passes the random source (a 0..1 generator), as quirks.js does.

export const SYNERGY_CHANCE = 0.2;
export const SYNERGY_MAX = 3;
// The stat order (cards/characters.js STATS; kept here so this file needs no import from it).
export const SYNERGY_STATS = ['fighting', 'marksmanship', 'arcane', 'alchemy', 'engineering', 'sleuthing', 'speed', 'faith'];
const RANK = { E: 0, D: 1, C: 2, B: 3, A: 4, S: 5, SS: 6 };
export const POTENCIES = ['A', 'S', 'SS'];
// The potency rolled for a pair whose lower stat is A, S or SS (designer: "an S or SS pair can still roll a lower
// potency"; several at full potency very unlikely). Assumed numbers, recorded here.
export const POTENCY_ODDS = {
  A: [{ g: 'A', p: 1 }],
  S: [{ g: 'S', p: 0.7 }, { g: 'A', p: 0.3 }],
  SS: [{ g: 'SS', p: 0.5 }, { g: 'S', p: 0.3 }, { g: 'A', p: 0.2 }],
};
export const SYNERGY_POWER = { field: { A: 2, S: 3, SS: 4 }, toc: { A: 1, S: 2, SS: 3 }, home: { A: 1, S: 2, SS: 3 } };

const S = (id, name, pair, place, a, s, ss, extra = {}) => ({ id, name, pair, place, text: { A: a, S: s, SS: ss }, ...extra });
// `post` (home): the assignment it works on (home/base.js: a station id, or 'altar' for the altar's keeper).
// `flag`: how well it fits the game as built (docs/SYNERGIES.md "Built"): absent = as pitched.
export const SYNERGIES = [
  // 1. Fighting + Marksmanship: the gunfighter
  S('overwatch', 'Overwatch', ['fighting', 'marksmanship'], 'field',
    'Twice a night after midnight, hold a shot on your turn: a loaded projectile skill and dice from your pool that meet its requirement. Before your next turn, the first time the monster comes into sight within Mid where it reaches, it fires: its own damage and element. Aim to kill, or for the legs (half damage, the monster loses 2 steps). The weapon is empty after.', 'Three times a night, at any distance it reaches; a leg shot −3 steps.', 'Four times a night; a leg shot stops it where it stands.'),
  S('drill-sergeant', 'Drill Sergeant', ['fighting', 'marksmanship'], 'home',
    'The Watch\'s and the Guard Post\'s hits on raiders +1.', 'And every defender starts a raid armed.', '+2, and the Incursion chance −2%.', { post: 'guard' }),
  // 2. Fighting + Arcane: the spellblade
  S('runed-blade', 'Runed Blade', ['fighting', 'arcane'], 'field',
    'Your melee hits +1; once a night one also counts as Magic.', 'Magic twice a night.', 'Three times, and that hit adds your Arcane modifier as one more badge.'),
  S('ward-caster', 'Ward Caster', ['fighting', 'arcane'], 'toc',
    'Once a night, ward a hunter: +2 Defense against the next hit before their next turn.', 'Twice a night.', 'Three times, +3.'),
  // 3. Fighting + Alchemy: the combat medic
  S('field-tonic', 'Field Tonic', ['fighting', 'alchemy'], 'field',
    'Once a night, free: pay any 2 Obols to heal one Physical tier on yourself or a teammate on your space.', 'And it costs 1 Obol.', 'Twice a night, Physical or Mental.'),
  S('liniment', 'Liniment', ['fighting', 'alchemy'], 'home',
    '1 character in the Training Yard heals as if Resting.', '2 characters.', 'Every trainee and everyone on the Watch.', { post: 'apothecary' }),
  // 4. Fighting + Engineering: the barricader
  S('barricader', 'Barricader', ['fighting', 'engineering'], 'field',
    'Doors you Nail Shut or Lock get +4 health.', '+8.', '+8, and once a night the monster that breaks one of your doors loses its next turn.'),
  S('field-fortifier', 'Field Fortifier', ['fighting', 'engineering'], 'toc',
    'Once a night, a hunter may Nail Shut a door beside them with no card.', 'Twice a night.', 'Three times, the door +4 health.'),
  // 5. Fighting + Sleuthing: the tactician
  S('combat-analyst', 'Combat Analyst', ['fighting', 'sleuthing'], 'toc',
    'Once the monster has hit at hunters 3 times this night, every hunter gets +1 Defense against its Close Physical attacks.', 'After 2.', 'After 2, +2.'),
  S('watch-commander', 'Watch Commander', ['fighting', 'sleuthing'], 'home',
    'In a raid, the raiders lose their first round at the gates.', 'And the defenders fight as if in the light for the first two rounds.', 'And raiders\' toughness −1 in the raid.', { post: 'situation' }),
  // 6. Fighting + Speed: the skirmisher
  S('hit-and-run', 'Hit and Run', ['fighting', 'speed'], 'field',
    'After a melee hit, move 1 step for free.', '2 steps.', '3 steps, after a hit or a miss.'),
  S('scramble-drill', 'Scramble Drill', ['fighting', 'speed'], 'toc',
    'The first round after midnight, every hunter moves +2 steps.', '+3.', '+4, and once a night the team may call one more scramble (+2 to every hunter that round).'),
  // 7. Fighting + Faith: the last stand
  S('last-stand', 'Last Stand', ['fighting', 'faith'], 'field',
    'At Death\'s Door you keep 2 Black dice (not one).', 'And your melee hits +2 at Death\'s Door.', 'And you keep all your dice there.'),
  S('chaplain', 'Chaplain', ['fighting', 'faith'], 'home',
    '1 Demoralized character a game counts down 1 more.', '2 characters.', 'Every Demoralized character.', { post: 'sanctuary' }),
  // 8. Marksmanship + Arcane: the hexslinger
  S('spell-gunner', 'Spell Gunner', ['marksmanship', 'arcane'], 'field',
    'Your spells reach as projectiles do: the TOC\'s Marksmanship range applies to them, and Close spells reach 2.', 'And your spells +1 damage.', '+1 more reach on each.'),
  S('ley-surveyor', 'Ley Surveyor', ['marksmanship', 'arcane'], 'toc',
    '1 more Black Dice marker known at the start.', 'And once a night a hunter attunes a known marker from the space beside it.', 'Twice a night, and 2 more known.'),
  // 9. Marksmanship + Alchemy: the grenadier
  S('grenadier', 'Grenadier', ['marksmanship', 'alchemy'], 'field',
    'Your thrown skills reach +1.', '+1, and their damage +1.', 'And once a night a thrown item isn\'t spent.'),
  S('handloader', 'Handloader', ['marksmanship', 'alchemy'], 'home',
    'The next hunt\'s team starts with 1 Reload made for it: the first shot that empties a weapon is reloaded for its holder\'s next turn.', '2 Reloads.', '6 Reloads.', { post: 'apothecary' }),
  // 10. Marksmanship + Engineering: the gunsmith
  S('sentry-gun', 'Sentry Gun', ['marksmanship', 'engineering'], 'toc',
    'Once a night after midnight, a hunter sets a sentry on their space: at the end of each round it shoots the monster in sight within 3, 3d6 (toughness applies), for 3 rounds; a monster stepping onto it or attacking there smashes it.', '5 rounds.', 'Twice a night.'),
  S('gunsmith', 'Gunsmith', ['marksmanship', 'engineering'], 'home',
    'One more repair a game.', 'Marksmanship weapons repair free.', 'And fusing them costs half the Scrap.', { post: 'shop' }),
  // 11. Marksmanship + Sleuthing: the sniper
  S('called-shot', 'Called Shot', ['marksmanship', 'sleuthing'], 'field',
    'Once a night, a projectile hit counts as one of the monster\'s weaknesses (one your hit didn\'t already have).', 'And that hit ignores 1 toughness.', 'Twice a night.'),
  S('spotter', 'Spotter', ['marksmanship', 'sleuthing'], 'toc',
    'Twice a night, the TOC spots for a hunter: their projectile shots reach 2 farther and hit +1 that turn.', '4 times.', '6 times.'),
  // 12. Marksmanship + Speed: the run-and-gunner
  S('run-and-gun', 'Run and Gun', ['marksmanship', 'speed'], 'field',
    'Your projectile Reloads are a pip easier on a turn you\'ve moved.', 'And after 3+ steps this turn, two pips.', 'And a quick reload on a 5 or 6.'),
  S('poacher', 'Poacher', ['marksmanship', 'speed'], 'home',
    'A run that brings home a card brings it at +1.', 'Runs always bring a card.', 'The card is +2.', { post: 'dispatch' }),
  // 13. Marksmanship + Faith: the witch hunter
  S('benediction', 'Benediction of Arms', ['marksmanship', 'faith'], 'toc',
    'Once a night, bless a hunter\'s shots for their next 2 turns: they count as Holy.', 'Twice a night.', 'Three times, and blessed shots +1 damage.'),
  S('silver-caster', 'Silver Caster', ['marksmanship', 'faith'], 'home',
    'The next hunt\'s team starts with 2 silver rounds: a shot at a monster weak to Silver counts as Silver.', '3 rounds.', '6 rounds.', { post: 'shop' }),
  // 14. Arcane + Alchemy: the transmuter
  S('transmuter', 'Transmuter', ['arcane', 'alchemy'], 'field',
    'When you craft, 1 coloured Obol of the recipe may be any colour.', '2 of them.', 'All of them.'),
  S('curse-breaker', 'Curse-Breaker', ['arcane', 'alchemy'], 'home',
    'Curses lifted at half the cost.', 'Free.', 'Free, and the freed card rises one quality.', { post: 'library' }),
  // 15. Arcane + Engineering: the techno-occultist
  S('spirit-box', 'Spirit Box', ['arcane', 'engineering'], 'toc',
    'Once a night, after the first Evidence card is turned, rule out 1 suspect the evidence still fits.', 'Twice a night.', 'Three times.'),
  S('enchanters-bench', 'Enchanter\'s Bench', ['arcane', 'engineering'], 'home',
    'One more identification a game.', 'Two more, and the clearance a grade lower.', 'Three more, and the clearance two grades lower.', { post: 'shop' }),
  // 16. Arcane + Sleuthing: the occult detective
  S('second-sight', 'Second Sight', ['arcane', 'sleuthing'], 'field',
    'Hidden markers within 2 of you are known, walls no bar.', 'Within 3.', 'Within 4.'),
  S('profiler', 'Profiler', ['arcane', 'sleuthing'], 'toc',
    'The Casebook starts with 1 suspect ruled out.', 'And 1 more once the first Evidence card is turned.', '2 at the start, and 1 more after the first card.'),
  // 17. Arcane + Speed: the blinker
  S('blink', 'Blink', ['arcane', 'speed'], 'field',
    'Once a night, appear on an open space within 2, walls no bar (not while held).', 'Twice a night.', 'Three times, within 3.'),
  S('courier-of-secrets', 'Courier of Secrets', ['arcane', 'speed'], 'home',
    'A run\'s Dossier marks a safe house: 1 Investigation space starts known and Sanctified (an Attack Obol drawn there won\'t strike).', '2 spaces.', '3 spaces.', { post: 'dispatch' }),
  // 18. Arcane + Faith: the exorcist
  S('litany', 'Litany', ['arcane', 'faith'], 'toc',
    'Hunters standing lit: +1 Defense against Mental and Spiritual hits.', '+1 lit or dark.', '+2 lit, +1 dark.'),
  S('exorcist', 'Exorcist', ['arcane', 'faith'], 'home',
    'Quirk cures take 1 game less (at least 1).', 'And cost a third less.', 'And take 2 games less.', { post: 'sanctuary' }),
  // 19. Alchemy + Engineering: the industrial chemist
  S('supply-drop', 'Supply Drop', ['alchemy', 'engineering'], 'toc',
    'The first Care Package holds 3 Obols from the bag, for the first to take from it.', 'Every package 2.', 'Every package 3.'),
  S('distillery', 'Distillery', ['alchemy', 'engineering'], 'home',
    'Injury heals at the Apothecary cost 1 Obol less (at least 1).', '2 less.', 'And one heal a game is free.', { post: 'apothecary' }),
  // 20. Alchemy + Sleuthing: the forensic chemist
  S('blood-sample', 'Blood Sample', ['alchemy', 'sleuthing'], 'field',
    'After you\'ve hit the monster 2 times, your hits on it +1.', 'After 4, +2.', '+1 after 1 hit, +2 after 3.'),
  S('luminol', 'Luminol', ['alchemy', 'sleuthing'], 'toc',
    'Once 3 Evidence cards are turned, the trail glows to the Lair: the team knows where it will rise, and it rises into an ambush (it loses its first turn).', 'After 2.', 'After 1.'),
  // 21. Alchemy + Speed: the runner's brew
  S('adrenal-brew', 'Adrenal Brew', ['alchemy', 'speed'], 'field',
    'Once a night, crafting anything gives your move +2 steps.', 'Twice a night.', 'Three times, +3 steps.'),
  S('supply-runner', 'Supply Runner', ['alchemy', 'speed'], 'home',
    'While out on a run: 1 hunter starts each hunt with an Obol from the bag.', '2 hunters.', 'Every hunter.', { post: 'dispatch' }),
  // 22. Alchemy + Faith: the chrismist
  S('blessed-salt', 'Blessed Salt', ['alchemy', 'faith'], 'toc',
    'Salt Circles hunters lay last 1 monster turn longer.', 'And once a night a monster that ends its turn beside one takes a Holy hit (if weak to Holy).', '+2 monster turns.'),
  S('hospice', 'Hospice', ['alchemy', 'faith'], 'home',
    'Resting characters heal 1 more tier every 2 games.', 'Every game.', 'And one Resting character a game heals fully.', { post: 'sanctuary' }),
  // 23. Engineering + Sleuthing: the trapper
  S('tripwire', 'Tripwire', ['engineering', 'sleuthing'], 'field',
    'Once a night, set a tripwire on your space: the monster entering it loses 2 steps.', 'Twice a night.', 'Three times, and once a night it stops there.'),
  S('surveillance-cams', 'Surveillance Cams', ['engineering', 'sleuthing'], 'toc',
    'Once a night, the TOC patches into a camera on any space: hidden markers within 3 of it are known.', 'Twice a night.', 'Three times.'),
  // 24. Engineering + Speed: the wheelman
  S('express-delivery', 'Express Delivery', ['engineering', 'speed'], 'toc',
    'Care Packages land 2 turns earlier.', '3 turns earlier, and one more card in each.', 'And one more crate at midnight.'),
  S('pit-crew', 'Pit Crew', ['engineering', 'speed'], 'home',
    'Renovations work at once.', 'And station upgrades 10% cheaper.', '20% cheaper.', { post: 'shop' }),
  // 25. Engineering + Faith: the shrine-builder
  S('wayside-shrine', 'Wayside Shrine', ['engineering', 'faith'], 'field',
    'Once a night, build a shrine on your space: it stays lit; a monster attack on its space puts it out.', 'It lights the spaces round it too.', 'Two shrines.'),
  S('altar-keeper', 'Altar Keeper', ['engineering', 'faith'], 'home',
    'Revivals cost a quarter less.', 'And the revived come back no worse than tier 1.', 'Half the cost.', { post: 'altar' }),
  // 26. Sleuthing + Speed: the scout
  S('scout-ahead', 'Scout Ahead', ['sleuthing', 'speed'], 'field',
    'Your first move of the night +4 steps.', '+6.', '+8.'),
  S('radio-relay', 'Radio Relay', ['sleuthing', 'speed'], 'toc',
    'Ping recharges 1 round faster (every 2 at the fastest).', 'And the Ping\'s user gets +2 steps that turn.', '2 rounds faster.'),
  // 27. Sleuthing + Faith: the discerner
  S('discernment', 'Discernment', ['sleuthing', 'faith'], 'toc',
    'Each Sanctify also reveals hidden markers within 2.', 'Within 3, and 1 more Sanctify a night.', '2 more Sanctify a night.'),
  S('omen-reader', 'Omen Reader', ['sleuthing', 'faith'], 'home',
    'Incursion chance −3%.', '−5%, and the raiding party is one raider smaller.', '−8%.', { post: 'situation' }),
  // 28. Speed + Faith: the guardian angel
  S('guardian-angel', 'Guardian Angel', ['speed', 'faith'], 'field',
    'Once a night on your turn, go to an injured teammate within 3 spaces (your movement ends): their next hit before your next turn lands on your Defense instead.', 'Twice a night, within 4.', 'Three times, within 5.'),
  S('pilgrimage', 'Pilgrimage', ['speed', 'faith'], 'home',
    'While out on a run: 2 hunters have +1 Luck each hunt.', 'Every hunter.', 'Every hunter, and one of them +2.', { post: 'dispatch' }),
];
export const SYNERGY_BY_ID = Object.fromEntries(SYNERGIES.map((s) => [s.id, s]));
export const pairKey = (a, b) => [a, b].sort((x, y) => SYNERGY_STATS.indexOf(x) - SYNERGY_STATS.indexOf(y)).join('+');
export const SYNERGIES_BY_PAIR = SYNERGIES.reduce((m, s) => { (m[pairKey(...s.pair)] ??= []).push(s); return m; }, {});

export const synergiesOf = (c) => (Array.isArray(c?.synergies) ? c.synergies.filter((x) => SYNERGY_BY_ID[x?.id]) : []);
export const synergyGrade = (c, id) => synergiesOf(c).find((x) => x.id === id)?.grade ?? null;
export const synergyPower = (c) => synergiesOf(c).reduce((n, x) => n + (SYNERGY_POWER[SYNERGY_BY_ID[x.id].place]?.[x.grade] ?? 0), 0);
// A synergy's line at its potency: "Overwatch (S): ... ".
export const synergyText = (x) => {
  const s = SYNERGY_BY_ID[x?.id];
  if (!s) return '';
  // Each step of the ladder builds on the one before ("Twice a night."): labelled, so it reads as a ladder.
  const upto = POTENCIES.slice(0, POTENCIES.indexOf(x.grade) + 1);
  return upto.length === 1 ? s.text.A : upto.map((g) => `${g}: ${s.text[g]}`).join(' ');
};

// The pairs this character qualifies for (both stats A or better) and hasn't rolled yet.
export function openPairs(c) {
  const done = new Set(c?.synergyRolls ?? []);
  const out = [];
  for (let i = 0; i < SYNERGY_STATS.length; i++) for (let j = i + 1; j < SYNERGY_STATS.length; j++) {
    const a = SYNERGY_STATS[i], b = SYNERGY_STATS[j];
    const ga = RANK[c?.stats?.[a]] ?? 0, gb = RANK[c?.stats?.[b]] ?? 0;
    if (ga >= RANK.A && gb >= RANK.A && !done.has(`${a}+${b}`)) out.push({ key: `${a}+${b}`, lower: POTENCIES[Math.min(ga, gb) - RANK.A] });
  }
  return out;
}

// A seeded 0..1 generator (mulberry32) for the rolls: a survivor's come from their seed (survivors.js), a trained
// character's from their id and the day.
export function synergyRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const SURVIVOR_SYNERGY_SALT = 0x6a09e667;
export const hashText = (t) => { let h = 2166136261; for (const ch of String(t)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };

// Roll every open pair (mutates c). Returns the synergies gained. `chance`: tests.
export function rollSynergies(c, r, { chance = SYNERGY_CHANCE } = {}) {
  const gained = [];
  for (const p of openPairs(c)) {
    c.synergyRolls = [...(c.synergyRolls ?? []), p.key];
    const hit = r() < chance;
    const which = r(), pot = r();   // (always drawn: the next pair's roll doesn't depend on this one's)
    if (!hit || synergiesOf(c).length >= SYNERGY_MAX) continue;
    const two = SYNERGIES_BY_PAIR[p.key];
    const s = two[Math.min(two.length - 1, Math.floor(which * two.length))];
    let x = pot, grade = 'A';
    for (const o of POTENCY_ODDS[p.lower]) { if (x < o.p) { grade = o.g; break; } x -= o.p; }
    const got = { id: s.id, grade };
    c.synergies = [...synergiesOf(c), got];
    gained.push(got);
  }
  return gained;
}
