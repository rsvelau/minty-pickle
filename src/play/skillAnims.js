// Which animation clip an investigator plays for each Equipment skill
// (docs/CHARACTER_RIGS.md, "Investigators only"). The model falls back on its
// own when it lacks the clip (Shoot_Long → Attack_Ranged → Attack_Close...).
//
// Read off the card: firearms by the gun (long guns shouldered, the revolver
// and flare gun one-handed), thrown things thrown, blades and spikes stab,
// everything else swung; support skills cast; self skills used. CLIP_BY_SKILL
// holds the exceptions, by "card id:skill name".

const LONG_GUNS = new Set(['harpoon-gun', 'rock-salt-shotgun', 'dragons-breath-shotgun', 'hunting-rifle', 'eccentric-crossbow']);
const PISTOLS = new Set(['compact-revolver', 'flare-gun', 'nail-gun', 'rebar-spear-gun']);
const STABS = new Set(['Pierce', 'Attach', 'Sear']);
const THROWN = new Set(['Immolate', 'Javelin', 'Hurl']);
const CLIP_BY_SKILL = {
  'powerful-flashlight:Blind': 'Cast',          // shone in its face
  'heavy-silver-crucifix:Seal': 'Cast',
  'cursebreaker-dagger:Seal': 'Cast',
  'cut-spike:Nail Shut': 'Use',
  'iron-chain:Lock': 'Use',
  'heavy-silver-chain:Lock': 'Use',
  'chainsaw:Rip': 'Melee_Swing',
  'splitting-maul:Heave': 'Melee_Swing',
  'bone-rosary:Decade': 'Cast',
  'aspergillum:Sprinkle': 'Cast',
  'ninth-nail:Fix': 'Melee_Stab',
};

export const SKILL_CLIPS = ['Melee_Swing', 'Melee_Stab', 'Shoot_Pistol', 'Shoot_Long', 'Reload', 'Throw', 'Cast', 'Use'];

// The clip for skill `a` of Equipment `card` (or null: nothing to play, as for an always-on skill).
export function skillClip(card, a) {
  if (!card || !a) return null;
  const fx = a.fx ?? {};
  if (fx.passive || fx.sacrifice) return null;
  if (fx.reload) return 'Reload';
  const own = CLIP_BY_SKILL[`${card.id}:${a.name}`];
  if (own) return own;
  if (a.limit === 'reload' || a.limit === 'empty') return LONG_GUNS.has(card.id) ? 'Shoot_Long' : PISTOLS.has(card.id) ? 'Shoot_Pistol' : 'Shoot_Long';
  if (THROWN.has(a.name)) return 'Throw';
  if (a.range === 'self') return 'Use';
  if (fx.dmg !== undefined || fx.door) return STABS.has(a.name) ? 'Melee_Stab' : 'Melee_Swing';
  return 'Cast';   // support at a distance: Bind, Bless, Rally, wards...
}

// A monster's card ability as a clip name ("Death Gaze" → "Death_Gaze").
export const abilityClip = (name) => String(name ?? '').trim().replace(/\s+/g, '_');
