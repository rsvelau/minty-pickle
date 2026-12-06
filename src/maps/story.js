// Story mode (to come, designer 2026-12-02): hand-built maps played with their hand-placed markers, the "Default"
// layout. Each map file holds that layout itself (its marker cells); random layouts (core/markerLayout.js, the
// seeds in <map>.layouts.json) are always dealt onto a copy, so the map file is never changed by a game.
// Normal missions in the player edition always deal a random layout; the dev edition can still pick Default.
import hawthornBend from './hawthorn-bend.json';

// The maps with a hand-placed (story) layout, in the order a story would visit them.
export const STORY_MAPS = [
  { id: hawthornBend.meta.id, name: hawthornBend.meta.name, map: hawthornBend, markers: 'default' },
];
