// What an investigator holds while using each Equipment skill (docs/SKILL_ANIMATIONS.md D4, D5).
//
// The props are low-poly shapes by family (a knife, a bat, a medical kit...), all in one model,
// props/hand-kit.glb: one node per family, named as below, each with its origin where the palm closes on it and
// its working end (barrel, blade, beam) along the socket's Y. Each card maps to a family, the hand it's held in
// and, optionally, a tint (the family's colours times it), so the Weathered Machete and the Cavalry Sabre share
// a blade in different colours. A family the kit doesn't have yet shows nothing (the empty hand of before).
//
// HAND_PROP_OF[card id] = family, or [family, hand ('R' | 'L'), tint]; R and no tint when not given.
//
// The legendaries and the cards with a shape of their own (Phase 5) are in a second model,
// props/signature-props.glb (tools/blender/make_signature_props.py), named 'sig:<part>' here.

export const KIT = 'hand-kit';
export const SIGNATURE = 'signature-props';
// The parts of public/models/props/signature-props.glb.
export const SIGNATURE_PARTS = new Set(['sword', 'cursebreaker', 'knocker', 'ninth_nail', 'lance', 'necro_grimoire',
  'pyre_torch', 'spear_gun', 'censer', 'sabre', 'flamethrower', 'chainsaw', 'harpoon_gun', 'bow', 'poppet']);
// The families built so far into public/models/props/hand-kit.glb (tools/blender/make_hand_kit.py).
export const KIT_FAMILIES = new Set(['revolver', 'flashlight', 'bat', 'knife', 'medkit',
  'club', 'blade', 'axe', 'sledge', 'long_gun', 'crossbow', 'spear', 'pistol', 'bottle', 'brick', 'jar', 'chain', 'can',
  'extinguisher', 'sprayer', 'cutters', 'slingshot', 'torch',
  'crucifix', 'book', 'beads', 'bell', 'bowl', 'lantern', 'candle', 'bag', 'shaker', 'relic', 'cards', 'charm', 'mirror',
  'watch', 'wand', 'staff', 'aspergillum', 'megaphone', 'boombox', 'shield', 'hand_of_glory', 'shovel', 'skillet']);
// Clips that hold the item in a set hand whatever the card says: the book open in the left hand while the right is
// raised (Read_Aloud); the spike held to the door in the left while the right hammers (Hammer_Nail).
export const CLIP_HAND = { Read_Aloud: 'L', Hammer_Nail: 'L' };

export const HAND_PROP_OF = {
  // Firearms
  'compact-revolver': 'revolver', 'flare-gun': 'pistol', 'nail-gun': 'pistol', 'rebar-spear-gun': 'sig:spear_gun',
  'rock-salt-shotgun': 'long_gun', 'dragons-breath-shotgun': ['long_gun', 'R', '#d89a7a'], 'hunting-rifle': 'long_gun',
  'silver-bullets': 'long_gun', 'brine-soaker': ['sprayer', 'R', '#7aa8e0'], 'harpoon-gun': 'sig:harpoon_gun',
  'eccentric-crossbow': 'crossbow', 'hunting-bow': ['sig:bow', 'L'], 'salt-slingshot': ['slingshot', 'L'],
  // Blades and points
  'cursebreaker-dagger': 'sig:cursebreaker', 'cut-spike': ['knife', 'R', '#8a8a8a'], 'kitchen-knife': 'knife',
  'marlin-spike': ['knife', 'R', '#9a9a9a'], 'ninth-nail': 'sig:ninth_nail',
  'silver-letter-opener': ['knife', 'R', '#e2e6ee'], 'witchs-athame': ['knife', 'R', '#6a5a7a'],
  'quartz-shard': ['knife', 'R', '#d8e8ff'], 'road-flare': ['torch', 'R', '#ff6050'],
  'weathered-machete': 'blade', 'cavalry-sabre': 'sig:sabre', 'witch-hunters-sword': 'sig:sword',
  'improvised-spear': 'spear', 'saint-michaels-lance': 'sig:lance',
  // Clubs, hafts
  'baseball-bat': 'bat', 'salt-crusted-shovel': ['shovel', 'R', '#e0e0d8'], 'gravediggers-shovel': 'shovel',
  'rune-staff': 'staff', 'log-peavey': 'staff', 'silver-tipped-cane': ['staff', 'R', '#3a2a20'],
  'firemans-axe': 'axe', 'ice-axe': ['axe', 'R', '#9ab0c8'], 'splitting-maul': 'sledge', 'sledgehammer': 'sledge',
  'railroad-hammer': 'sledge', 'crowbar': 'club', 'pipe-wrench': ['club', 'R', '#b04030'], 'nail-board': ['club', 'R', '#a08060'],
  'deaths-door-knocker': 'sig:knocker', 'cast-iron-skillet': 'skillet', 'salt-lick': ['brick', 'R', '#f0f0f0'],
  'chainsaw': 'sig:chainsaw', 'heavy-silver-crucifix': ['crucifix', 'R', '#e8ecf0'],
  // Chains, wire, tools
  'iron-chain': 'chain', 'heavy-silver-chain': ['chain', 'R', '#e8ecf0'], 'silver-wire-garrotte': ['chain', 'R', '#f0f0f0'],
  'bolt-cutters': 'cutters', 'jumper-cables': 'cutters', 'welding-torch': 'sprayer', 'fire-extinguisher': 'extinguisher',
  'bug-sprayer-flamethrower': 'sig:flamethrower', 'hairspray-lighter': 'can', 'bear-spray': ['can', 'R', '#e0a020'],
  'thermite-charge': 'can', 'megaphone': 'megaphone', 'compact-boombox': 'boombox', 'riot-shield': ['shield', 'L'],
  'stretcher': ['medkit', 'L'], 'medical-kit': ['medkit', 'L'],
  // Lights
  'powerful-flashlight': 'flashlight', 'makeshift-torch': 'torch', 'pyre-keepers-torch': 'sig:pyre_torch',
  'kerosene-lantern': 'lantern', 'bronze-skull-lantern': ['lantern', 'R', '#b08040'], 'glowing-salt-lamp': ['lantern', 'R', '#ffb0a0'],
  'blessed-candle': 'candle', 'hand-of-glory': 'hand_of_glory',
  // Holy things, charms, books
  'ornamental-crucifix': 'crucifix', 'saints-relic': 'relic', 'silver-hand-mirror': 'mirror', 'silvered-pocket-watch': 'watch',
  'crystal-talisman': ['charm', 'R', '#c0e0ff'], 'good-luck-charm': 'charm', 'worry-stone': 'charm', 'purity-seal': 'charm',
  'blessed-scapular': 'beads', 'mala-beads': 'beads', 'bone-rosary': ['beads', 'R', '#f0e8d0'],
  'silver-sleigh-bell': 'bell', 'singing-bowl': 'bowl', 'aspergillum': 'aspergillum', 'swinging-censer': 'sig:censer',
  'grimoire': 'book', 'necromancers-grimoire': 'sig:necro_grimoire', 'tarot-deck': 'cards', 'wand-of-rowan': 'wand',
  'pin-cushion-poppet': ['sig:poppet', 'L'], 'hex-bag': 'bag', 'silver-dust': ['bag', 'R', '#d0d0e0'], 'road-salt-sack': 'bag',
  'spell-jar': 'jar', 'mason-jar-salt': 'jar', 'holy-water-flask': 'bottle', 'calming-tonic': 'bottle',
  'questionable-stimulant': ['bottle', 'R', '#80c040'], 'molotov-cocktail': ['bottle', 'R', '#c08040'], 'brick': 'brick',
  'salt-shaker': 'shaker', 'pillar-of-salt': ['relic', 'R', '#f4f4f4'], 'sacrificial-fetish': ['sig:poppet', 'R', '#8a6a5a'],
  // Set on the ground or worn: nothing in the hand
  'tripwire-alarm': null, 'spring-snare': null, 'rusty-bear-trap': null, 'deadfall-trap': null, 'coil-of-razor-wire': null,
  'bonfire': null, 'summoning-circle': null, 'mourning-veil': null, 'viper-hood': null, 'fencing-shoes': null,
};

// { family, hand, tint, model } for a card, or null: `model` the prop file it's a part of (KIT or SIGNATURE),
// `family` the part's name in it.
export function handPropOf(cardId) {
  const e = HAND_PROP_OF[cardId];
  if (!e) return null;
  const [name, hand = 'R', tint = null] = Array.isArray(e) ? e : [e];
  const sig = name.startsWith('sig:');
  return { family: sig ? name.slice(4) : name, hand, tint, model: sig ? SIGNATURE : KIT };
}
// Whether the card's prop has been built (a part of its model exists).
export function propBuilt(p) {
  return !!p && (p.model === SIGNATURE ? SIGNATURE_PARTS : KIT_FAMILIES).has(p.family);
}
// The cutscene prop id for a part: 'kit:<family>' or 'sig:<part>'.
export function propRef(p) {
  return p ? `${p.model === SIGNATURE ? 'sig' : 'kit'}:${p.family}` : null;
}
// The prop for `cardId` while `clip` plays: handPropOf, in CLIP_HAND's hand where the clip sets one.
export function heldPropOf(cardId, clip) {
  const p = handPropOf(cardId);
  return p && CLIP_HAND[clip] ? { ...p, hand: CLIP_HAND[clip] } : p;
}

// How big a hand prop is drawn `t` seconds into a clip `dur` long (0 to 1): it grows into the hand as the arm leaves
// its rest pose and shrinks away as it comes back, so it never pokes through the body on the way (in the rest pose a
// shield sits inside the chest, a long haft runs into the leg: tools/prop_clip_check.mjs).
export const GROW = [0.04, 0.16];
export function propGrow(t, dur) {
  const [a, b] = GROW;
  const ramp = (x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const k = Math.min(ramp(t), ramp(dur - t));
  return k * k * (3 - 2 * k);
}
