// How each clue is found: what whoever turned it up does, and what it does (docs/EVIDENCE_ART.md, "Finding it"; designer,
// 2026-12-30: "every evidence type should have one or more character animations for when they discover it"). Several to a
// clue are taken in turn. A clue with none yet is simply there.
//   clip, lead    what they play, and how many seconds of Walk along the wall come first ([in full, short])
//   gear          an Equipment card whose prop they have in hand (it has to be loaded first)
//   act           findActs.js; shot: eventSights.js SHOTS
//   off           metres from the wall they stop at, nearest first (the first with clear floor to walk in on)
// Nothing here may differ by monster: it knows only the clue and the space (tests/findScenes.test.js).
export const FIND = 'find';

export const FINDS = {
  EY: [{ id: 'eyes', visual: 'eyeshine', clip: 'Find_Eyes', lead: [2.1, 0.8], act: 'findEyes', shot: 'find-window', gear: 'powerful-flashlight', off: [1.25, 1.6, 2, 2.5, 3.1], words: {},
    what: 'They walk past a window gone dark. Something in it watches them; they turn on it, and it draws back' }],
};
export const findSights = (code) => FINDS[code] ?? [];
export const findSight = (id) => Object.values(FINDS).flat().find((s) => s.id === id) ?? null;
export const findFor = (kind, code, seed = 0) => { const all = kind === 'observation' ? findSights(code) : []; return all[Math.abs(seed | 0) % Math.max(1, all.length)] ?? null; };
export const findClip = (sight, short) => (short ? `${sight.clip}_Short` : sight.clip);
// How fast they come along the wall (metres a second), and how far that is.
export const PACE = 1.15;
export const leadOf = (sight, short) => sight.lead[short ? 1 : 0];
