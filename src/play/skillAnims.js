// Which animation clip an investigator plays for each Equipment skill and board action: docs/SKILL_ANIMATIONS.md
// (§4 the skills, §5 the actions). The model falls back on its own when it lacks a clip (characters.js
// CLIP_FALLBACK: Swing_2H -> Melee_Swing -> Attack_Close...), so a figure without the skill-clip library still
// moves as it did.
//
// CLIP_OF lists every skill of every card by "card id:skill name" (a test holds it to the cards). A card added
// later and missing from it is read off the card as before: firearms by the gun, thrown things thrown, blades
// stab, everything else swung; support skills cast; self skills used.

const CLIP_LISTS = {
  Swing_1H: ['witch-hunters-sword:Smite', 'heavy-silver-crucifix:Smite', 'weathered-machete:Chop',
    'salt-lick:Bludgeon', 'makeshift-torch:Bludgeon', 'crowbar:Bludgeon', 'marlin-spike:Bludgeon',
    'deaths-door-knocker:Bludgeon', 'deaths-door-knocker:Knock Knock', 'cast-iron-skillet:Clang', 'nail-board:Swing',
    'pipe-wrench:Bludgeon', 'swinging-censer:Bludgeon', 'swinging-censer:Incense', 'silver-tipped-cane:Bludgeon',
    'cavalry-sabre:Slash', 'pyre-keepers-torch:Bludgeon'],
  Present: ['witch-hunters-sword:Bless', 'heavy-silver-crucifix:Seal', 'cursebreaker-dagger:Seal',
    'cursebreaker-dagger:Break the Curse', 'powerful-flashlight:Blind', 'powerful-flashlight:Spotlight', 'ornamental-crucifix:Attach',
    'bronze-skull-lantern:Spiritual Backlash', 'blessed-scapular:Wrathful Penance', 'crystal-talisman:Barrier',
    'crystal-talisman:Bind', 'deaths-door-knocker:Open House', 'silver-hand-mirror:Reflection', 'witchs-athame:Bind',
    'saints-relic:Relic', 'silvered-pocket-watch:Stop the Clock'],
  Cast_Bolt: ['witch-hunters-sword:Pyre', 'pillar-of-salt:Petrify', 'hex-bag:Hex', 'tarot-deck:The Tower',
    'grimoire:Eldritch Bolt', 'spell-jar:Uncork', 'wand-of-rowan:Rowan Bolt', 'necromancers-grimoire:Eldritch Bolt'],
  Shoot_Long: ['rock-salt-shotgun:Salt Shot', 'dragons-breath-shotgun:Incendiary Shot',
    'dragons-breath-shotgun:Breach', 'hunting-rifle:Sniper Shots', 'hunting-rifle:Center Shots',
    'eccentric-crossbow:Piercing Tip', 'eccentric-crossbow:Flighted Bolt', 'silver-bullets:Silver Round'],
  Butt_Strike: ['rock-salt-shotgun:Bludgeon', 'dragons-breath-shotgun:Stock Strike'],
  Stab_1H: ['cursebreaker-dagger:Pierce', 'cut-spike:Pierce', 'kitchen-knife:Pierce', 'marlin-spike:Pierce',
    'road-flare:Sear', 'ninth-nail:Pierce', 'ninth-nail:Fix', 'silver-letter-opener:Pierce', 'witchs-athame:Pierce',
    'quartz-shard:Pierce'],
  Hammer_Nail: ['cut-spike:Nail Shut'],
  Shoot_Pistol: ['compact-revolver:Controlled Shots', 'flare-gun:Direct Impact', 'nail-gun:Tack',
    'rebar-spear-gun:Shoot', 'rebar-spear-gun:Pin It'],
  Shoot_Hip: ['compact-revolver:Hip Fire'],
  Chop_Overhead: ['firemans-axe:Chop', 'firemans-axe:Breach', 'railroad-hammer:Bludgeon', 'ice-axe:Chop',
    'splitting-maul:Heave', 'splitting-maul:Breach', 'sledgehammer:Smash', 'sledgehammer:Breach'],
  Shoot_Sky: ['flare-gun:Illuminate', 'flare-gun:Signal'],
  Pour_Circle: ['salt-lick:Salt Circle', 'glowing-salt-lamp:Salt Circle', 'road-salt-sack:Salt Circle',
    'pyre-keepers-torch:Firewall', 'pyre-keepers-torch:Inferno', 'summoning-circle:Draw the Circle'],
  Thrust_2H: ['improvised-spear:Pierce', 'saint-michaels-lance:Thrust', 'saint-michaels-lance:Cast Down',
    'saint-michaels-lance:Smite the Serpent'],
  Throw: ['improvised-spear:Javelin', 'molotov-cocktail:Immolate', 'brick:Hurl', 'mason-jar-salt:Hurl',
    'holy-water-flask:Splash', 'road-flare:Mark the Way'],
  // A lantern hangs from its bail: swung underhand (Lob) and raised straight up (Raise_Lantern), so it never swings
  // into the arm (tools/prop_clip_check.mjs).
  Lob: ['kerosene-lantern:Smash Lantern'],
  Raise_Lantern: ['bronze-skull-lantern:Ominous Illumination', 'glowing-salt-lamp:Salt Glow'],
  Hold_Up: ['compact-boombox:Rally', 'makeshift-torch:Hold It Back', 'blessed-candle:Keep the Flame',
    'hand-of-glory:Light the Fingers'],
  Choke: ['iron-chain:Choke', 'heavy-silver-chain:Choke', 'silver-wire-garrotte:Strangle'],
  Wrap_Lock: ['iron-chain:Lock', 'heavy-silver-chain:Lock'],
  Swing_2H: ['baseball-bat:Bludgeon', 'baseball-bat:Shatter', 'log-peavey:Gaffe', 'salt-crusted-shovel:Bludgeon',
    'rune-staff:Bludgeon', 'gravediggers-shovel:Bludgeon'],
  Pry: ['crowbar:Breach'],
  Ring_Bell: ['singing-bowl:Pacifying Song', 'singing-bowl:Ethereal Tap', 'silver-sleigh-bell:Toll'],
  Pray: ['ornamental-crucifix:Invoke', 'blessed-scapular:Protective Faith', 'mala-beads:Fervent Prayer',
    'purity-seal:Sacrificial Seal', 'bone-rosary:Decade', 'ninth-nail:Stigmata',
    'silver-sleigh-bell:Protective Faith', 'blessed-candle:Vigil'],
  Bandage: ['medical-kit:Dress Wound', 'stretcher:Strap In'],
  Set_Low: ['kerosene-lantern:Set It Down', 'compact-boombox:Distract', 'tripwire-alarm:Rig the Tripwire', 'spring-snare:Rig the Snare',
    'thermite-charge:Burn Through', 'thermite-charge:Breach', 'coil-of-razor-wire:String Wire',
    'rusty-bear-trap:Set Trap', 'deadfall-trap:Rig Deadfall', 'bonfire:Light Bonfire'],
  Shout: ['megaphone:Call'],
  Veil_Up: ['mourning-veil:Weeping Barrier', 'viper-hood:Camouflage'],
  Drink: ['calming-tonic:Sip', 'calming-tonic:Overdose', 'questionable-stimulant:Drink'],
  Brace: ['ice-axe:Brace', 'silver-tipped-cane:Brace', 'riot-shield:Cover', 'riot-shield:Hunker Down'],
  Sacrifice: ['sacrificial-fetish:Sacrifice'],
  Fidget: ['good-luck-charm:Lucky', 'worry-stone:Rub', 'worry-stone:Toss', 'tarot-deck:The Star'],
  Saw_Rip: ['chainsaw:Rip'],
  Harpoon_Reel: ['harpoon-gun:Reel In'],
  Spray: ['fire-extinguisher:Spray', 'welding-torch:Torch', 'welding-torch:Weld Shut', 'brine-soaker:Brine Jet',
    'hairspray-lighter:Flame Burst', 'bug-sprayer-flamethrower:Gout', 'bear-spray:Mace'],
  Clamp: ['jumper-cables:Jolt', 'bolt-cutters:Snip', 'bolt-cutters:Cut the Lock', 'bolt-cutters:Live Wire'],
  Crank: ['pipe-wrench:Crank the Hydrant'],
  Tug: ['spring-snare:Release'],
  Poppet_Pin: ['pin-cushion-poppet:Stick a Pin'],
  Sprinkle: ['aspergillum:Sprinkle', 'silver-dust:Scatter', 'salt-shaker:Pinch of Salt'],
  Parry: ['cavalry-sabre:Riposte'],
  Sling: ['salt-slingshot:Sling'],
  Read_Aloud: ['grimoire:Barrier', 'necromancers-grimoire:Bind', 'necromancers-grimoire:Word of Unmaking'],
  Draw_Bow: ['hunting-bow:Draw'],
  Lunge_Step: ['fencing-shoes:Close Gap'],
};
const CLIP_OF = new Map(Object.entries(CLIP_LISTS).flatMap(([clip, keys]) => keys.map((k) => [k, clip])));

// The clip a board action plays on whoever does it (§5), by the rules' event type.
export const ACTION_CLIP = { obol: 'Search_Low', collect: 'Pick_Up', crateTake: 'Pick_Up' };
// Board actions (docs/SKILL_ANIMATIONS.md §5), by the dispatched action's type: the clip the actor plays once their
// pawn is on its space. (Investigating and taking from a crate play by their events above; Equipment by skillClip.)
export const MOVE_CLIP = {
  give: 'Hand_Over', passSurvivor: 'Hand_Over', stashSurvivor: 'Hand_Over', hide: 'Duck', force: 'Shoulder_Barge',
  strike: 'Stab_1H', relight: 'Set_Low', seal: 'Stab_1H', ward: 'Reach_Up', unstick: 'Tug', unpin: 'Tug',
  linchpin: 'Tug', calm: 'Kneel_Check', coin: 'Press_Button', bow: 'Bow', erase: 'Reach_Up', fix: 'Tinker',
  craft: 'Tinker', look: 'Stare', cut: 'Chop_Overhead', shut: 'Push', burn: 'Hold_Up', lead: 'Beckon',
  answer: 'Beckon', scatter: 'Sprinkle', drink: 'Drink', breaker: 'Tug', vow: 'Hold_Up', sacrifice: 'Sacrifice', drop: 'Set_Low', ping: 'Radio',
};
// Active synergies, by id (the 'synergy' event): field ones on the one who used it, the TOC's on the hunter it helps
// (the current player). Overwatch, Blink and the Spirit Box play nothing (a toggle, an effect, a card).
export const SYNERGY_CLIP = {
  'field-tonic': 'Drink', tripwire: 'Set_Low', 'wayside-shrine': 'Set_Low', 'guardian-angel': 'Brace',
  'ward-caster': 'Radio', 'field-fortifier': 'Radio', 'scramble-drill': 'Radio', 'ley-surveyor': 'Radio',
  'sentry-gun': 'Radio', spotter: 'Radio', benediction: 'Radio', 'surveillance-cams': 'Radio',
};
// The clips a dispatched action plays, [{ seat, clip }]: the actor's, and the teammate's for a hand-over.
export function moveClips(action) {
  const clip = MOVE_CLIP[action?.type];
  if (!clip || action.seat === undefined) return [];
  if (action.type === 'sacrifice' && !action.yes) return [];
  const out = [{ seat: action.seat, clip }];
  if ((action.type === 'give' || action.type === 'passSurvivor') && action.to !== undefined && (action.to | 0) !== action.seat) {
    out.push({ seat: action.to | 0, clip: 'Hand_Over' });
  }
  return out;
}

const LONG_GUNS = new Set(['harpoon-gun', 'rock-salt-shotgun', 'dragons-breath-shotgun', 'hunting-rifle', 'eccentric-crossbow']);
const PISTOLS = new Set(['compact-revolver', 'flare-gun', 'nail-gun', 'rebar-spear-gun']);
const STABS = new Set(['Pierce', 'Attach', 'Sear']);
const THROWN = new Set(['Immolate', 'Javelin', 'Hurl']);

// Every clip a skill can play.
export const SKILL_CLIPS = [...new Set([...Object.keys(CLIP_LISTS), 'Melee_Swing', 'Melee_Stab', 'Shoot_Pistol',
  'Shoot_Long', 'Reload', 'Throw', 'Cast', 'Use'])];
// Clips that pose the left hand (both hands on the item, or the left arm hanging free while the right holds the
// item high): the flashlight is put away while they play (docs/SKILL_ANIMATIONS.md D5).
export const TWO_HANDED = new Set(['Swing_2H', 'Chop_Overhead', 'Butt_Strike', 'Thrust_2H', 'Choke', 'Clamp', 'Spray',
  'Saw_Rip', 'Shoot_Long', 'Harpoon_Reel', 'Draw_Bow', 'Sling', 'Poppet_Pin', 'Read_Aloud', 'Pray', 'Bandage',
  'Brace', 'Veil_Up', 'Set_Low', 'Hammer_Nail', 'Wrap_Lock', 'Pry', 'Crank', 'Tug', 'Sacrifice', 'Reload',
  'Shoot_Pistol', 'Search_Low', 'Pick_Up', 'Present', 'Hold_Up', 'Duck', 'Shoulder_Barge', 'Reach_Up', 'Bow',
  'Tinker', 'Push', 'Parry', 'Shoot_Hip', 'Lunge_Step', 'Raise_Lantern']);

// The clip for skill `a` of Equipment `card` (or null: nothing to play, as for an always-on skill).
export function skillClip(card, a) {
  if (!card || !a) return null;
  const fx = a.fx ?? {};
  if (fx.passive || fx.sacrifice) return null;
  if (fx.reload) return 'Reload';
  const own = CLIP_OF.get(`${card.id}:${a.name}`);
  if (own) return own;
  if (a.limit === 'reload' || a.limit === 'empty') return LONG_GUNS.has(card.id) ? 'Shoot_Long' : PISTOLS.has(card.id) ? 'Shoot_Pistol' : 'Shoot_Long';
  if (THROWN.has(a.name)) return 'Throw';
  if (a.range === 'self') return 'Use';
  if (fx.dmg !== undefined || fx.door) return STABS.has(a.name) ? 'Melee_Stab' : 'Melee_Swing';
  return 'Cast';   // support at a distance: Bind, Bless, Rally, wards...
}

// Is "card id:skill name" in the table? (tests)
export const listedSkill = (key) => CLIP_OF.has(key);

// A monster's card ability as a clip name ("Death Gaze" → "Death_Gaze").
export const abilityClip = (name) => String(name ?? '').trim().replace(/\s+/g, '_');

// A card that plays `clip` (the first listed), to show its prop with it in a review; null for none.
// A card that plays `clip`: the first listed whose prop passes `ok` (the review reel: one already modelled), else the
// first listed.
export function exampleCard(clip, ok = () => true) {
  const ids = clip === 'Reload' ? ['rock-salt-shotgun', 'compact-revolver']   // any firearm's reload (not a listed skill)
    : (CLIP_LISTS[clip] ?? []).map((k) => k.split(':')[0]);
  return ids.find(ok) ?? ids[0] ?? null;
}
