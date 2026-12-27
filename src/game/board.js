import { GridState } from '../core/state.js';

// The board as the rules see it: a GridState plus derived data (light
// levels, key groups) computed on demand and cached until the board changes.
//
// GridState is plain data with no browser or three.js parts, so the same
// adapter works on a server: rebuild the grid from the saved board JSON
// (GridState.parse / fromJSON) and wrap it here.
export function createBoard(grid) {
  let light = null;
  let keyGroups = null;
  let powerOut = false;
  let lampsOut = [];       // lamps the Snuffer has put out (snuffer.js; state.lampsOut)
  const levels = new Map(); // light levels by what's out: it asks what the dark it is about to make will be like
  return {
    grid,
    // Light level per cell (0..1). With the power out (Power Outage), only
    // vehicle headlights shine.
    get light() {
      if (light) return light;
      const key = powerOut ? 'out' : lampsOut.join(',');
      if (!levels.has(key)) {
        if (levels.size >= 12) levels.clear();
        const out = new Set(lampsOut);
        levels.set(key, grid.lightLevels(null, { powerOut: powerOut || (out.size ? (i) => out.has(i) : false) }));
      }
      return (light = levels.get(key));
    },
    // The lamps that are out in this state (always a new list when it changes).
    syncLamps(state) {
      const now = state?.lampsOut ?? [];
      if (now.length === lampsOut.length && now.every((c, k) => c === lampsOut[k])) return;
      lampsOut = [...now]; light = null;
    },
    setPowerOut(on) { if (on !== powerOut) { powerOut = on; light = null; } },
    get powerOut() { return powerOut; },
    keyGroups() { return (keyGroups ??= grid.keyGroups()); },
    // Players start on the cell in front of the van (-1: no Start space).
    startCell() {
      const s = grid.cells.findIndex((c) => c.sub === 'start');
      return s < 0 ? -1 : grid.startFront(s);
    },
    // Call after the board is edited.
    invalidate() { light = null; levels.clear(); keyGroups = null; },
  };
}

// A board from saved board JSON (grid.toJSON()), e.g. on a server.
export function boardFromJSON(json) {
  const grid = new GridState();
  grid.load(grid.parse(typeof json === 'string' ? JSON.parse(json) : json));
  return createBoard(grid);
}
