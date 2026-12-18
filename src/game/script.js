// Scripted dice (the tutorial, docs/TUTORIAL.md §3): every die the night needs, set in advance by its role.
// state.script = { <role>: [values...], loop: { <role>: [values...] }, used: { <role>: n } }
// A role's queue is used first, value by value; once it runs dry its loop (if any) repeats, so a player who wanders
// off the path still gets kind dice; with neither, the generator rolls as in any game. The script travels with the
// setup (a replay makes the same night) and is never sent to players (mystery.js publicState).
//   black, blackFight   Mikey's black dice, before and after midnight
//   white               his white dice
//   monsterAction       the monster's action dice (its intents)
//   monsterDie          every other die the monster rolls (its damage)
//   attackObol          an Attack Obol's damage die
export function scripted(state, role) {
  const s = state?.script;
  if (!s) return null;
  const q = s[role];
  if (Array.isArray(q) && q.length) return q.shift();
  const loop = s.loop?.[role];
  if (Array.isArray(loop) && loop.length) {
    s.used ??= {};
    const n = s.used[role] ?? 0;
    s.used[role] = n + 1;
    return loop[n % loop.length];
  }
  return null;
}
// A die: the script's, else `roll()`.
export const scriptedDie = (state, role, roll) => scripted(state, role) ?? roll();
