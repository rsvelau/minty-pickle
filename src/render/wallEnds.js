// Where walls stop at the corners they share. Every corner (a grid point where wall edges meet) is filled by one
// wall only: walls that overlapped there drew two finishes in the same plane, which flickered wherever two different
// buildings met. Pure (no three.js), so tests/wallEnds.test.js can check it.
//
// edges: [{ k, o: 'h' | 'v', x, y, top }] (state.js edge keys; `top`: the height of the wall's top).
// Returns k -> [start, end]: how far the wall runs past the corner at each end (negative: stops short of it).
export function wallEnds(edges, thick) {
  const half = thick / 2, corners = new Map(), out = new Map();
  const at = (x, y, e, end) => {
    const c = `${x},${y}`;
    if (!corners.has(c)) corners.set(c, []);
    corners.get(c).push({ e, end });
  };
  for (const e of edges) {
    out.set(e.k, [0, 0]);
    at(e.x, e.y, e, 0);
    if (e.o === 'v') at(e.x, e.y + 1, e, 1); else at(e.x + 1, e.y, e, 1);
  }
  for (const met of corners.values()) {
    // The tallest walls there fill the corner; lower ones stop at its side.
    const max = Math.max(...met.map(({ e }) => e.top));
    const tall = met.filter(({ e }) => e.top > max - 1e-4);
    const h = tall.filter(({ e }) => e.o === 'h'), v = tall.filter(({ e }) => e.o === 'v');
    // A wall running straight through fills it, one half each; else one wall runs to its far side.
    const owners = h.length === 2 ? h : v.length === 2 ? v : h.length ? h : v;
    for (const w of met) out.get(w.e.k)[w.end] = !owners.includes(w) ? -half : owners.length === 2 ? 0 : half;
  }
  return out;
}

// What the wall shader needs to know of a piece (render/scene.js): 1 it runs north-south; and the faces that butt against
// another piece, so are not drawn: 2 its low end, 4 its high end, 8 its underside. 16: a lintel, between two other pieces. 32: its top, under another piece, isn't drawn.
export const wallEndCode = (vertical, lo, hi, under = false, lintel = false, over = false) => (vertical ? 1 : 0) + (lo ? 2 : 0) + (hi ? 4 : 0) + (under ? 8 : 0) + (lintel ? 16 : 0) + (over ? 32 : 0);
