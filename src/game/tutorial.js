// The tutorial (docs/TUTORIAL.md; designer, 2026-12-18): a scripted one-investigator night for a new profile.
// Pure: the profile's tutorial flag and when the New game screen offers it.
//
//   profile.tutorial   'pending'  a new profile: New game offers the tutorial first
//                      'done'     finished (the story went on), or a profile from before the tutorial
//                      'skipped'  the player skipped it (straight to normal play: designer, 2026-12-18)
// Existing profiles are never prompted (designer, 2026-12-18): they find it in Extras → Tutorial.

// On (designer, 2026-12-20): a new profile's first New game offers it; Extras → Tutorial in both editions.
export const TUTORIAL_READY = true;
export const TUTORIAL_STATES = ['pending', 'done', 'skipped'];

// A stored flag, checked: anything else (profiles from before the tutorial) reads as done.
export const readTutorial = (v) => (TUTORIAL_STATES.includes(v) ? v : 'done');
// New game asks first: the tutorial is ready and this profile hasn't played or skipped it.
export const offersTutorial = (profile, ready = TUTORIAL_READY) => !!ready && profile?.tutorial === 'pending';
export function setTutorial(profile, state) {
  if (!TUTORIAL_STATES.includes(state)) throw new Error(`tutorial state: ${state}`);
  profile.tutorial = state;
  return profile;
}
