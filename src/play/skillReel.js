// The dev edition's skill-clip review (docs/SKILL_ANIMATIONS.md §6, Phase 0): a cutscene, made on the spot, in which
// one investigator plays each clip in turn with the prop of a card that uses it, named in a caption, under a close
// camera. It plays on the tutorial's last board (Extras → Cutscenes → Skill clips), at the spot `$fall`.
import { SKILL_CLIPS, ACTION_CLIP, MOVE_CLIP, SYNERGY_CLIP, exampleCard } from './skillAnims.js';
import { handPropOf, heldPropOf, propBuilt, propRef } from '../render/handProps.js';
import { EQUIPMENT_BY_ID } from '../game/cards/equipment.js';

// Every clip to review: the skills' and the board actions'.
export const REVIEW_CLIPS = [...new Set([...SKILL_CLIPS, ...Object.values(ACTION_CLIP), ...Object.values(MOVE_CLIP),
  ...Object.values(SYNERGY_CLIP)])];

// The scene: `who` (a character id) plays `clips` ('Clip' or 'Clip@card-id'), seen from `yaw` (degrees; 240: three-quarters from the front),
// `pitch` (degrees) and `dist` (cells).
export function skillReel(who = 'mikey', clips = REVIEW_CLIPS, { yaw = 240, pitch = 8, dist = 0.42 } = {}) {
  const steps = [
    { cam: { look: '@who', yaw, pitch, dist }, over: 0 },
    { light: 'key', at: { at: '@who', dx: -0.25, dy: 0.25, dz: 0.2 }, colour: '#fff4e0', power: 3, reach: 2.5, over: 0 },
    { fade: 'in', over: 0.4 },
  ];
  for (const entry of clips) {
    // 'Clip' (a card that uses it, with a built prop) or 'Clip@card-id' (that card's prop).
    const [clip, named] = entry.split('@');
    const card = named ?? exampleCard(clip, (id) => propBuilt(handPropOf(id)));
    const p = heldPropOf(card, clip);
    const name = card ? EQUIPMENT_BY_ID[card]?.name ?? card : 'a board action';
    steps.push(
      { grip: 'who', R: p?.hand === 'R' ? propRef(p) : null, L: p?.hand === 'L' ? propRef(p) : null },
      { together: [
        { say: `skill.${clip}`, text: `${clip}  ·  ${name}`, who: 'Clip', for: 2.4 },
        { anim: 'who', clip, delay: 0.3 },
      ] },
      { grip: 'who', R: null, L: null },
      { wait: 0.2 },
    );
  }
  steps.push({ fade: 'out', over: 0.4 });
  return {
    id: `skills-${who}`,
    cast: { who: { investigator: who, at: { at: '$fall', dx: 1.2 }, face: { at: '$fall', dx: 0.2 } } },
    steps,
    end: 'restore',
  };
}
