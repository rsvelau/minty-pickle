// Monster objective scripts: what each fight asks of the investigators, as
// steps over sites (src/core/sites.js). Data only; the verbs are played by
// src/game/objectives/verbs.js (coming next), one handler each, shared.
//
//   needs     the sites a map must have (by id; 'lair' and 'start' are on
//             every map). Missing one, the monster is disabled on that map.
//   anyCount  needs this many Objective markers of any kind (Poltergeist).
//   pending   the card's numbered sites aren't all named yet: no check, and
//             every Objective marker shows, as before.
//   played    the game plays every step and decides the win (verbs.js);
//             otherwise the Casebook's "Objective achieved" is still used.
//   steps     { do, at, fixture?, item?, who?, text } in order. `do` is the
//             verb: collect, deliver, cleanse, escape, defend, destroy,
//             perform. `text` is what the Casebook shows.
// Monsters whose objective is plain Kill have no script.
import { MONSTER_BY_ID } from '../cards/monsters.js';
import { SITES, siteOf, siteLabel } from '../../core/sites.js';
import { breakerLive } from '../tutorialNight.js';

export const OBJECTIVES = {
  barghest: {
    needs: ['church'],
    played: true,
    steps: [
      { do: 'cleanse', at: 'church', fixture: 'holy-water-basin', who: 'each', text: 'Each investigator cleanses at the Church’s Holy Water Basin (the uncleansed can’t cross the river)' },
      { do: 'escape', at: 'start', requires: 'cleanse', opens: 'midnight', text: 'Escape at the Start space (the way out opens 3 rounds after midnight): one escape wins for the team, and play goes on until everyone has escaped or died' },
    ],
  },
  hellhounds: {
    needs: ['church'],
    played: true,
    steps: [
      { do: 'collect', at: 'church', fixture: 'holy-water-basin', item: 'holy-water', text: 'Collect holy water at the Church’s Holy Water Basin' },
      { do: 'deliver', at: 'lair', item: 'holy-water', text: 'Bring it to the Lair: the ritual is disrupted and the pack stops coming back' },
      { do: 'kill', at: 'lair', text: 'Then destroy the pack (until then, a destroyed pack rises again at the Lair)' },
    ],
  },
  'shadow-people': {
    needs: ['church'],
    played: true,
    steps: [
      { do: 'collect', at: 'church', fixture: 'votive-candle-stand', item: 'candle', text: 'Take a lit candle from the Church’s Votive Candle Stand (each investigator can carry one)' },
      { do: 'deliver', at: 'lair', item: 'candle', times: 4, perPlayer: true, text: 'Carry it, still lit, to the Lair: one candle per investigator lights the Dark Room' },
    ],
  },
  poltergeist: {
    anyCount: 4,
    played: true,
    steps: [
      { do: 'destroy', at: 'any', count: 4, text: 'Stop on Objective markers and spend a 6 to destroy the spiritual anchor there: 4 of them' },
      { do: 'destroy', at: 'lair', after: 4, text: 'Then destroy the last anchor at the Lair (another 6): it’s gone' },
    ],
  },
  adze: {
    needs: ['hotel', 'bar', 'hospital'],
    steps: [
      { do: 'defend', at: 'hotel', fixture: 'bed', text: 'Defend the victim at the Hotel' },
      { do: 'defend', at: 'bar', fixture: 'bed', text: 'Defend the victim at the Bar' },
      { do: 'defend', at: 'hospital', fixture: 'bed', text: 'Defend the victim at the Hospital' },
      { do: 'kill', at: 'lair', text: 'Destroy the nest at the Lair' },
    ],
  },
  strigoi: {
    needs: ['outdoor', 'church'],
    played: true,
    steps: [
      { do: 'collect', at: 'lair', item: 'cosor', unique: true, text: 'Find the Cosor (a Romanian knife) at the Lair: the Strigoi’s Drain and Unholy Burn reach whoever holds it, anywhere' },
      { do: 'upgrade', at: 'outdoor', item: 'cosor', set: 'sharp', text: 'Sharpen it at the Outdoor Store {12}' },
      { do: 'upgrade', at: 'church', item: 'cosor', set: 'blessed', requires: 'sharp', completes: true, text: 'Bless it at the Church {9}' },
      { do: 'kill', at: 'lair', text: 'Strike the Strigoi with the Blessed Cosor (Close range, once a turn: one of your rolled dice as damage, ignoring its toughness) until it falls' },
    ],
  },
  // Banshee: the heirloom only steers where she perches; killing her wins.
  banshee: {
    steps: [
      { do: 'collect', at: 'funeral', item: 'heirloom', unique: true, text: 'The heirloom, a signed ring, lies at the Funeral Parlor {11}. She perches on the rooftop nearest whoever is closest to it. Carry it, or set it down, to draw her where you want her' },
      { do: 'deliver', at: 'grave', item: 'heirloom', banish: true, text: 'Side objective: from 3 rounds after she rises, bring the heirloom to the Unmarked Grave in the cemetery and she is defeated at once' },
      { do: 'kill', at: 'lair', text: 'Or kill her: wear her health down to 0' },
    ],
  },
  'white-lady': {
    needs: ['boutique', 'curio', 'funeral', 'church'],
    played: true,
    steps: [
      { do: 'collect', at: 'boutique', item: 'gown', unique: true, text: 'Pick up the Decayed Wedding Gown at the Boutique {3}' },
      { do: 'collect', at: 'curio', item: 'ring', unique: true, text: 'Pick up the Tarnished Wedding Ring at the Curio Shop {7}' },
      { do: 'collect', at: 'funeral', item: 'finger-bone', unique: true, text: 'Pick up the Desiccated Finger Bone at the Funeral Parlor {11}' },
      { do: 'deliver', at: 'church', item: 'gown', completes: false, text: 'Bring the gown to the Church {9}' },
      { do: 'deliver', at: 'church', item: 'ring', completes: false, text: 'Bring the ring to the Church' },
      { do: 'deliver', at: 'church', item: 'finger-bone', completes: false, text: 'Bring the finger bone to the Church' },
      { do: 'hold', at: 'church', after: ['gown', 'ring', 'finger-bone'], text: 'With all three there, make three vows, one a round: from inside the Church, each of you may give a free die, plus your Faith. Reach the target together and her soul is a vow nearer free; fall short and Regret strikes' },
    ],
  },
};

// Lesser Rakshasa (game/rakshasa.js): the Library tells its two secret weaknesses; each ritual disrupted adds one.
// The Barghest packs (2026-12-06): the Barghest's objective.
OBJECTIVES['barghest-pack'] = OBJECTIVES.barghest;
OBJECTIVES['alpha-pack'] = OBJECTIVES.barghest;
OBJECTIVES['lesser-rakshasa'] = {
  needs: ['library', 'pharmacy', 'market'],
  steps: [
    { do: 'research', at: 'library', text: 'Reach the Objective in the Library: its books tell the Rakshasa’s two weaknesses, for everyone' },
    { do: 'disrupt', at: 'pharmacy', text: 'Optional: disrupt the ritual in the Pharmacy with a 4+: it gains another weakness' },
    { do: 'disrupt', at: 'market', text: 'Optional: disrupt the ritual in the Market with a 4+: it gains another weakness' },
    { do: 'kill', at: 'lair', text: 'Kill it: only its weaknesses leave wounds it can’t regenerate' },
  ],
};

// The Ankou (ankou.js): the linchpins are pulled from beside the cart (the 'unpin' action), not at a site; the
// script only tells the Casebook (and marks the objective as played by the game).
OBJECTIVES.ankou = {
  played: true,
  steps: [
    { do: 'unpin', at: 'cart', text: 'Beside the cart, spend a rolled 6 to pull a linchpin, one a round: 4 of them, and the wheel comes off. Whoever pulls one takes Death’s touch and is the one he comes for next' },
  ],
};

// The Duppy (duppy.js): a plain Kill; the handfuls it must count are fetched from the Market and the Boutique.
OBJECTIVES.duppy = {
  needs: ['market', 'boutique'],
  steps: [
    { do: 'collect', at: 'market', item: 'beans', text: 'Take a handful of dry beans at the Market (one at a time; come back for more)' },
    { do: 'collect', at: 'boutique', item: 'beads', text: 'Take a handful of beads at the Boutique (one at a time; come back for more)' },
    { do: 'kill', at: 'lair', text: 'Scatter them on your space (Skills) where it will come: on or beside a handful, it stops to count, and the rest of its turn is lost. Kill it: wear its health down to 0' },
  ],
};

// The Pontianak and the Jiangshi (facing.js): the item fetched (and written) at the sites, then the seal done from
// beside the monster (the 'seal' action), not at a site; the script tells the Casebook and marks it as played.
// The Night Hag (hag.js): a Kill. The one Hag Stone at the Curio Shop, hung inside a building, keeps her out of it.
OBJECTIVES['night-hag'] = {
  needs: ['curio'],
  steps: [
    { do: 'collect', at: 'curio', item: 'hagstone', unique: true, text: 'Take the Hag Stone at the Curio Shop {7} (there is only one)' },
    { do: 'kill', at: 'lair', text: 'Inside a building, spend any free die to hang the stone over the door: she can\'t come in or touch anyone inside, until she claws it to pieces (3 of her turns beside the building). Shake off her Weight in the light. Kill her: wear her health down to 0' },
  ],
};

// The Hidebehind (hidebehind.js): a plain Kill; the one bottle of Whiskey, which it can't bear, is at the Bar.
OBJECTIVES.hidebehind = {
  needs: ['bar'],
  steps: [
    { do: 'collect', at: 'bar', item: 'whiskey', unique: true, text: 'Take the bottle of Whiskey at the Bar {5} (there is only one): drink it (Skills) and it can’t mark you this round or the next, but your next roll is 1 die fewer' },
    { do: 'kill', at: 'lair', text: 'Catch it on a lit space with investigators on two opposite sides of it, both within 2: its toughness falls from 6 to 1. Kill it: wear its health down to 0' },
  ],
};

// The Erlking (erlking.js): the Child appears at a random Objective marker when he rises; carry them home to the
// Start. The steps are played by erlking.js (placeChild, homeCheck), not the shared verbs.
OBJECTIVES.erlking = {
  anyCount: 2,
  played: true,
  steps: [
    { do: 'find', at: 'child', item: 'child', text: 'Find the Child: when he rises, they wait at an Objective marker far from the Start. Step onto them to take them by the hand' },
    { do: 'escort', at: 'start', item: 'child', text: 'Carry the Child to the Start space and be there with them from 3 rounds after he rises: they are home, and the night is won. Beside the Child, a teammate can calm them (a free 4+: −1 Enchantment); at 3 they are Lured to him' },
  ],
};

// The Kelpie (kelpie.js): a Kill, or Bridle it. The bridle from the Outdoor Store, slipped on from beside it with a 6.
OBJECTIVES.kelpie = {
  needs: ['outdoor'],
  played: true,
  steps: [
    { do: 'collect', at: 'outdoor', item: 'bridle', unique: true, text: 'Take the bridle at the Outdoor Store {12} (there is only one: if its carrier drowns, it sinks with them)' },
    { do: 'seal', at: 'monster', text: 'From beside the Kelpie (or on its space), spend a free 6 to slip the bridle on: it must obey, and the night is won. Or kill it: wear its health down to 0' },
  ],
};

OBJECTIVES.pontianak = {
  needs: ['outdoor'],
  played: true,
  steps: [
    { do: 'collect', at: 'outdoor', item: 'nail', text: 'Take an iron nail at the Outdoor Store {12} (one at a time; there are more)' },
    { do: 'seal', at: 'monster', text: 'From behind her (any of the three spaces at her back) (she faces the one she hunts), spend a free die of 4 or more to drive it into the nape of her neck. It holds from 3 rounds after she rises' },
  ],
};
OBJECTIVES.jiangshi = {
  needs: ['curio', 'church'],
  played: true,
  steps: [
    { do: 'collect', at: 'curio', item: 'paper', text: 'Take yellow paper at the Curio Shop {7} (one at a time; there is more)' },
    { do: 'upgrade', at: 'church', item: 'paper', set: 'written', text: 'Have it written at the Church {9}: a talisman' },
    { do: 'seal', at: 'monster', text: 'From the space directly in front of it (it faces the one it hunts), spend a free die of 5 or more to stick the talisman on its forehead. It holds from 3 rounds after it rises' },
  ],
};

// Kuchisake-onna (kuchisake.js): a plain Kill; the one bag of bekko-ame, which frees her Interest, is at the Market.
OBJECTIVES['kuchisake-onna'] = {
  needs: ['market'],
  steps: [
    { do: 'collect', at: 'market', item: 'candy', unique: true, text: 'Take the bag of bekko-ame at the Market (there is only one): thrown when she asks, no blow, and she lets you go' },
    { do: 'kill', at: 'lair', text: 'Choose your answer on your turn (Skills): Yes (she stays on you, each blow harder), No (she lets you go: +1 Wrath), “You’re average…” (Faith), or throw the bekko-ame. Kill her: wear her health down to 0' },
  ],
};

// The Manananggal (manananggal.js): a plain Kill; her legs stand at her Lair, and salt or fire blows struck at them
// build up until they are ruined. The script only tells the Casebook.
OBJECTIVES.manananggal = {
  steps: [
    { do: 'kill', at: 'lair', text: 'Her legs stand at her Lair: strike them with salt or fire (any such Equipment blow in reach), 3 blows, and she can never rejoin them (−2 toughness, no more healing). Kill her: wear her health down to 0' },
  ],
};

export const scriptOf = (id) => OBJECTIVES[id] ?? null;

// The sites (cell indices) of a map, by site id; `all` = every Objective marker.
export function mapSites(grid) {
  const out = { all: [] };
  grid.cells.forEach((c, i) => {
    if (c.marker !== 'objective' || !c.walkable) return;
    out.all.push(i);
    const s = siteOf(c, grid, i);
    if (s) (out[s] ??= []).push(i);
  });
  return out;
}

// What the map lacks for a monster's objective: [] when it can be played.
export function missingFor(id, sites) {
  const sc = scriptOf(id);
  if (!sc) return [];
  const miss = (sc.needs ?? []).filter((s) => SITES[s] && !sites[s]?.length).map(siteLabel);
  if (sc.anyCount && sites.all.length < sc.anyCount) miss.push(`${sc.anyCount} Objective markers (has ${sites.all.length})`);
  return miss;
}

// Every monster on this map: { available: [id], disabled: [{ id, name, missing }] }.
export function monsterAvailability(grid, ids = Object.keys(MONSTER_BY_ID)) {
  const sites = mapSites(grid);
  const available = [], disabled = [];
  for (const id of ids) {
    const missing = missingFor(id, sites);
    if (missing.length) disabled.push({ id, name: MONSTER_BY_ID[id]?.name ?? id, missing });
    else available.push(id);
  }
  return { available, disabled };
}

// Map check additions (the editor's "Ready to play?"): one warning naming the
// monsters this map can't host, and why.
export function objectiveProblems(grid) {
  const { disabled } = monsterAvailability(grid);
  if (!disabled.length) return [];
  return [{
    level: 'warning', code: 'monsters-disabled', cells: [],
    text: `Disabled on this map (their objectives need sites it doesn't have): ${disabled.map((d) => `${d.name} (needs ${d.missing.join(', ')})`).join('; ')}. Give Objective markers a site under Markers → Objective.`,
  }];
}

// The monster the players know: revealed at midnight, or identified by all five
// pieces of evidence (mystery.js). Naming it right early earns Initiative (its
// spawn point marked), but its objectives only appear with all the evidence or at midnight.
export function knownMonster(state) {
  const m = state.mystery;
  if (!m || !(m.revealed || m.identified)) return null;
  return m.monster ?? null;
}

// Is the Objective marker in `cell` in play? Once the monster is known: only
// its own sites. Without a mystery (no monster, or one placed by hand): all.
export function objectiveLive(state, grid, cell) {
  if (breakerLive(state, grid, cell)) return true;   // the tutorial's Substation, while the town is dark
  if (!state.mystery) return true;
  const id = knownMonster(state);
  return !!id && objectiveCells(grid, id).includes(cell);
}

// The Objective markers a revealed monster uses (cells): its sites, or every
// marker for 'any' steps and pending scripts; [] for a plain Kill.
export function objectiveCells(grid, id) {
  const sc = scriptOf(id);
  if (!sc) return [];
  const sites = mapSites(grid);
  if (sc.pending || sc.steps.some((st) => st.at === 'any')) return sites.all;
  return [...new Set(sc.steps.flatMap((st) => sites[st.at] ?? []))];
}
