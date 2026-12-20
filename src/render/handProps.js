// What an investigator holds while using each Equipment skill (docs/SKILL_ANIMATIONS.md D4, D5).
//
// The props are low-poly shapes by family (a knife, a bat, a medical kit...), all in one model,
// props/hand-kit.glb: one node per family, named as below, each with its origin where the palm closes on it and
// its working end (barrel, blade, beam) along the socket's Y. Each card maps to a family, the hand it's held in
// and, optionally, a tint (the family's colours times it), so the Weathered Machete and the Cavalry Sabre share
// a blade in different colours. A family the kit doesn't have yet shows nothing (the empty hand of before).
//
// HAND_PROP_OF[card id] = family, or [family, hand ('R' | 'L'), tint]; R and no tint when not given.

export const KIT = 'hand-kit';
// The families built so far into public/models/props/hand-kit.glb (tools/blender/make_hand_kit.py).
export const KIT_FAMILIES = new Set(['revolver', 'flashlight', 'bat', 'knife', 'medkit',
  'club', 'blade', 'axe', 'sledge', 'long_gun', 'crossbow', 'spear', 'pistol', 'bottle', 'brick', 'jar', 'chain', 'can',
  'extinguisher', 'sprayer', 'cutters', 'slingshot', 'torch',
  'crucifix', 'book', 'beads', 'bell', 'bowl', 'lantern', 'candle', 'bag', 'shaker', 'relic', 'cards', 'charm', 'mirror',
  'watch', 'wand', 'staff', 'aspergillum', 'megaphone', 'boombox', 'shield', 'hand_of_glory']);
// Clips that hold the item in a set hand whatever the card says: the book open in the left hand while the right is
// raised (Read_Aloud); the spike held to the door in the left while the right hammers (Hammer_Nail).
export const CLIP_HAND = { Read_Aloud: 'L', Hammer_Nail: 'L' };

export const HAND_PROP_OF = {
  // Firearms
  'compact-revolver': 'revolver', 'flare-gun': 'pistol', 'nail-gun': 'pistol', 'rebar-spear-gun': 'pistol',
  'rock-salt-shotgun': 'long_gun', 'dragons-breath-shotgun': ['long_gun', 'R', '#d89a7a'], 'hunting-rifle': 'long_gun',
  'silver-bullets': 'long_gun', 'brine-soaker': ['sprayer', 'R', '#7aa8e0'], 'harpoon-gun': 'harpoon',
  'eccentric-crossbow': 'crossbow', 'hunting-bow': ['bow', 'L'], 'salt-slingshot': ['slingshot', 'L'],
  // Blades and points
  'cursebreaker-dagger': 'knife', 'cut-spike': ['knife', 'R', '#8a8a8a'], 'kitchen-knife': 'knife',
  'marlin-spike': ['knife', 'R', '#9a9a9a'], 'ninth-nail': ['knife', 'R', '#b0a090'],
  'silver-letter-opener': ['knife', 'R', '#e2e6ee'], 'witchs-athame': ['knife', 'R', '#6a5a7a'],
  'quartz-shard': ['knife', 'R', '#d8e8ff'], 'road-flare': ['torch', 'R', '#ff6050'],
  'weathered-machete': 'blade', 'cavalry-sabre': ['blade', 'R', '#d0d4da'], 'witch-hunters-sword': ['blade', 'R', '#e8e0c8'],
  'improvised-spear': 'spear', 'saint-michaels-lance': ['spear', 'R', '#e8d8a0'],
  // Clubs, hafts
  'baseball-bat': 'bat', 'salt-crusted-shovel': ['shovel', 'R', '#e0e0d8'], 'gravediggers-shovel': 'shovel',
  'rune-staff': 'staff', 'log-peavey': 'staff', 'silver-tipped-cane': ['staff', 'R', '#3a2a20'],
  'firemans-axe': 'axe', 'ice-axe': ['axe', 'R', '#9ab0c8'], 'splitting-maul': 'sledge', 'sledgehammer': 'sledge',
  'railroad-hammer': 'sledge', 'crowbar': 'club', 'pipe-wrench': ['club', 'R', '#b04030'], 'nail-board': ['club', 'R', '#a08060'],
  'deaths-door-knocker': ['club', 'R', '#c0a050'], 'cast-iron-skillet': 'skillet', 'salt-lick': ['brick', 'R', '#f0f0f0'],
  'chainsaw': 'chainsaw', 'heavy-silver-crucifix': ['crucifix', 'R', '#e8ecf0'],
  // Chains, wire, tools
  'iron-chain': 'chain', 'heavy-silver-chain': ['chain', 'R', '#e8ecf0'], 'silver-wire-garrotte': ['chain', 'R', '#f0f0f0'],
  'bolt-cutters': 'cutters', 'jumper-cables': 'cutters', 'welding-torch': 'sprayer', 'fire-extinguisher': 'extinguisher',
  'bug-sprayer-flamethrower': ['sprayer', 'R', '#60a040'], 'hairspray-lighter': 'can', 'bear-spray': ['can', 'R', '#e0a020'],
  'thermite-charge': 'can', 'megaphone': 'megaphone', 'compact-boombox': 'boombox', 'riot-shield': ['shield', 'L'],
  'stretcher': ['medkit', 'L'], 'medical-kit': ['medkit', 'L'],
  // Lights
  'powerful-flashlight': 'flashlight', 'makeshift-torch': 'torch', 'pyre-keepers-torch': ['torch', 'R', '#ffd070'],
  'kerosene-lantern': 'lantern', 'bronze-skull-lantern': ['lantern', 'R', '#b08040'], 'glowing-salt-lamp': ['lantern', 'R', '#ffb0a0'],
  'blessed-candle': 'candle', 'hand-of-glory': 'hand_of_glory',
  // Holy things, charms, books
  'ornamental-crucifix': 'crucifix', 'saints-relic': 'relic', 'silver-hand-mirror': 'mirror', 'silvered-pocket-watch': 'watch',
  'crystal-talisman': ['charm', 'R', '#c0e0ff'], 'good-luck-charm': 'charm', 'worry-stone': 'charm', 'purity-seal': 'charm',
  'blessed-scapular': 'beads', 'mala-beads': 'beads', 'bone-rosary': ['beads', 'R', '#f0e8d0'],
  'silver-sleigh-bell': 'bell', 'singing-bowl': 'bowl', 'aspergillum': 'aspergillum', 'swinging-censer': 'censer',
  'grimoire': 'book', 'necromancers-grimoire': ['book', 'R', '#503040'], 'tarot-deck': 'cards', 'wand-of-rowan': 'wand',
  'pin-cushion-poppet': ['poppet', 'L'], 'hex-bag': 'bag', 'silver-dust': ['bag', 'R', '#d0d0e0'], 'road-salt-sack': 'bag',
  'spell-jar': 'jar', 'mason-jar-salt': 'jar', 'holy-water-flask': 'bottle', 'calming-tonic': 'bottle',
  'questionable-stimulant': ['bottle', 'R', '#80c040'], 'molotov-cocktail': ['bottle', 'R', '#c08040'], 'brick': 'brick',
  'salt-shaker': 'shaker', 'pillar-of-salt': ['relic', 'R', '#f4f4f4'], 'sacrificial-fetish': 'poppet',
  // Set on the ground or worn: nothing in the hand
  'tripwire-alarm': null, 'spring-snare': null, 'rusty-bear-trap': null, 'deadfall-trap': null, 'coil-of-razor-wire': null,
  'bonfire': null, 'summoning-circle': null, 'mourning-veil': null, 'viper-hood': null, 'fencing-shoes': null,
};

// { family, hand, tint } for a card, or null.
export function handPropOf(cardId) {
  const e = HAND_PROP_OF[cardId];
  if (!e) return null;
  const [family, hand = 'R', tint = null] = Array.isArray(e) ? e : [e];
  return { family, hand, tint };
}
// The prop for `cardId` while `clip` plays: handPropOf, in CLIP_HAND's hand where the clip sets one.
export function heldPropOf(cardId, clip) {
  const p = handPropOf(cardId);
  return p && CLIP_HAND[clip] ? { ...p, hand: CLIP_HAND[clip] } : p;
}
