// Replays (roadmap phase 1, 2026-12-02): every game is its setup plus the actions asked for, in order, and plays
// out the same every time from them.
//
// newGame (rules.js) starts state.replay = { rulesVersion, setup, actions: [] }: the setup as given, with its seed
// and the players' characters pinned; applyAction appends { a: action, ok } for every action of a known type (a
// refused one too, so the replay does exactly what the game did). Saves carry it; publicState never does.
//
// What it is for: a game server that can rebuild a room after a crash, bug reports that bring the whole game,
// stepping through a game action by action, and catching anything in the rules that isn't deterministic.
import { newGame, applyAction, RULES_VERSION } from './rules.js';

// The record of a game (a copy), or null (a game from before replays: no record).
export const replayOf = (state) => (state?.replay ? JSON.parse(JSON.stringify(state.replay)) : null);

// Play a record back on `board` (the game's own map, with its marker layout). `upTo`: stop after that many
// actions (step through a game). Returns { state, ok, at, error }: ok false = the replay went another way than the
// game did (at: the action's index) or the record is from other rules.
export function replay(board, record, { upTo = Infinity } = {}) {
  if (!record?.setup || !Array.isArray(record.actions)) return { state: null, ok: false, at: -1, error: 'no replay record' };
  if (record.rulesVersion !== RULES_VERSION) return { state: null, ok: false, at: -1, error: `recorded under rules ${record.rulesVersion}, these are ${RULES_VERSION}` };
  const { state } = newGame(board, record.setup);
  const n = Math.min(upTo, record.actions.length);
  for (let k = 0; k < n; k++) {
    const { a, ok } = record.actions[k];
    let r;
    try { r = applyAction(state, board, JSON.parse(JSON.stringify(a))); } catch (err) { return { state, ok: false, at: k, error: `action ${k} (${a.type}) threw: ${err.message}` }; }
    if (!!r.ok !== ok) return { state, ok: false, at: k, error: `action ${k} (${a.type}) was ${ok ? 'taken' : 'refused'} in the game, ${r.ok ? 'taken' : 'refused'} in the replay${r.error ? `: ${r.error}` : ''}` };
  }
  return { state, ok: true, at: n, error: null };
}

// Does `state` come out of its own record? Replays it and compares the whole state. Returns { ok, error, path }:
// path, the first place the two differ ("players.2.pos").
export function verifyReplay(board, state) {
  const r = replay(board, state?.replay);
  if (!r.ok) return { ok: false, error: r.error, path: null };
  const path = firstDifference(strip(state), strip(r.state));
  return path === null ? { ok: true, error: null, path: null } : { ok: false, error: `the replay differs at ${path}`, path };
}
// Fields outside the rules: a tool's notes on the state (playtest logs), and the board's own caches.
const strip = (s) => { const { fullLog: _f, ...rest } = s; return JSON.parse(JSON.stringify(rest)); };
function firstDifference(a, b, path = '') {
  if (a === b) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return path || '(root)';
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    const d = firstDifference(a[k], b[k], path ? `${path}.${k}` : k);
    if (d !== null) return d;
  }
  return null;
}
