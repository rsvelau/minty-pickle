// Where a door's leaf hangs. Shared by the board (src/render/board.js), which draws the leaf, and the clues that
// dress a real door (src/render/clues.js), so a clue on a door follows its leaf.
import { DOOR_W } from '../app/config.js';

// An open door stands ajar, about 23 degrees (designer, 2026-12-17: "Open doors should be open by a small amount").
export const DOOR_AJAR = 0.4;

// The leaf of the door on edge (o, x, y), swung `swing` radians (positive: into the east/south cell), in board
// units (one cell = 1, the board centred on the origin). The hinge is on the west/north jamb; (dx, dz) runs along
// the leaf from the hinge, and `angle` turns a box whose x axis lies along the leaf.
export function doorLeafPose(o, x, y, cols, rows, swing = 0) {
  const vertical = o === 'v';
  const cx = vertical ? x - cols / 2 : x - cols / 2 + 0.5;
  const cz = vertical ? y - rows / 2 + 0.5 : y - rows / 2;
  const hx = vertical ? cx : cx - DOOR_W / 2;
  const hz = vertical ? cz - DOOR_W / 2 : cz;
  const angle = vertical ? -Math.PI / 2 + swing : -swing;
  return { cx, cz, hx, hz, angle, dx: Math.cos(angle), dz: -Math.sin(angle), vertical };
}

// Which way an open door stands ajar: into the building, like a house door (+1: the east/south cell; -1: the
// west/north one). Between two rooms, or two outdoor cells, into the east/south cell.
export function doorInward(grid, o, x, y) {
  const [a, b] = grid.edgeCells(o, x, y);
  const area = (c) => (grid.inBounds(c.x, c.y) ? grid.cells[grid.index(c.x, c.y)].area : null);
  return area(b) !== 'indoor' && area(a) === 'indoor' ? -1 : 1;
}
