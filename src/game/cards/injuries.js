// Injuries, from the Player Mat (Monsters_and_Injuries spreadsheet).
// Sprained, Paranoid and Terrified reworked (designer, 2026-12-08: docs/MOVEMENT_DEFENSE_SPEC.md §4, §7): Physical is a
// movement track (Sprained −2 steps once a turn, no die lost); Mental is fear, and fear only bites in the dark (the
// defender's cell when the hit lands).
//
// Three tracks: Physical, Mental, Spiritual. Each has three tiers; tiers are
// additive (tier 2 keeps tier 1's effect), and a player can carry tiers on
// several tracks at once. Tier 3 on any track is Death's Door: only one die
// per turn, and any unblocked damage kills.
export const INJURY_TRACKS = {
  P: {
    label: 'Physical',
    tiers: [
      { name: 'Sprained', text: 'Moves 2 less each turn', colour: '#f0c030' },
      { name: 'Hobbled', text: 'Lose use of one movement slot', colour: '#f07a20' },
      { name: 'Death’s Door', text: 'Can only roll one die per turn. Any unblocked damage will kill you', colour: '#d0202a' },
    ],
  },
  M: {
    label: 'Mental',
    tiers: [
      { name: 'Paranoid', text: 'In the dark, your Defense dice count 1 less each (at least 1)', colour: '#f0c030' },
      { name: 'Terrified', text: 'In the dark, teammates within Mid range: their Defense dice count 1 less each (at least 1)', colour: '#f07a20' },
      { name: 'Death’s Door', text: 'Can only roll one die per turn. Any unblocked damage will kill you', colour: '#d0202a' },
    ],
  },
  S: {
    label: 'Spiritual',
    tiers: [
      { name: 'Doomed', text: 'Defense dice showing 6 count as 1', colour: '#f0c030' },
      { name: 'Hexed', text: 'Slotting a die of 4 or less into an item breaks it', colour: '#f07a20' },
      { name: 'Death’s Door', text: 'Can only roll one die per turn. Any unblocked damage will kill you', colour: '#d0202a' },
    ],
  },
};
export const DEATHS_DOOR = 3;
// Range bands, counted in cells including diagonals (the larger of the
// column and row differences): Close = adjacent (1), Mid = up to 2 cells,
// Long = 3 or more.
export const RANGE = { close: 1, mid: 2 };
export const cellRange = (grid, a, b) => {
  const p = grid.coords(a), q = grid.coords(b);
  return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
};
export const rangeBand = (d) => (d <= RANGE.close ? 'close' : d <= RANGE.mid ? 'mid' : 'long');
