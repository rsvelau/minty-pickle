// How thick a door is, in metres (designer, 2026-12-31: doors were 21 cm thick, "ridiculously" so). A real one is about 4.5 cm; this is a
// little more, so that an open one still reads from above. The board's leaf (render/board.js) and every clue on a door
// or with a leaf of its own (render/clues/) take it from here, so that they stay on its face.
export const LEAF_T = 0.07, HALF_T = LEAF_T / 2;
export const RAIL_OUT = 0;          // how far its rails stand off its face: flat (2027-01-01), its panels drawn by render/doorSkin.js
export const KNOB_OUT = 0.1;        // and its knob, from the middle of it
