// The Cursed Objects' scenes (docs/EVENT_SCENES.md): the pure part, no three.js.
//
// The rule (designer, 2026-12-24): a Cursed Object is ordinary until it's used; the impossible happens only while someone
// is using it. (Evidence is already wrong when it's found.) So each scene is in parts: `find`, then `hold` for as long as the
// player takes to choose, then one of its `endings`, or `leave`, the same for every object.
//
// The card says what the object is; the place says where it was left. The stands serve every object.
export const CURSED_PROPS = 'cursed-props';
export const CURSED_PARTS = new Set(['sidetable', 'yardtable', 'cabinet', 'donations', 'lostdesk', 'hourglass', 'obol']);

const STANDS = [
  { id: 'hall', at: ['indoor'], where: 'on a hall table', stand: 'sidetable', words: {} },
  { id: 'yard', at: ['street', 'ground', 'outdoor'], where: 'left over from a yard sale', stand: 'yardtable', words: { sign: 'FREE\nPLEASE TAKE' } },
  { id: 'curio', at: ['curio', 'market', 'boutique'], where: 'marked down three times', stand: 'cabinet', card: 'tent', art: 'marked', words: {} },
  { id: 'donations', at: ['church', 'funeral'], where: 'among the church donations', stand: 'donations', words: { sign: 'DONATIONS' } },
  { id: 'lost', at: ['hotel', 'bar'], where: 'in lost property, never claimed', stand: 'lostdesk', words: { sign: 'LOST\nPROPERTY' } },
];
const both = (n) => ({ full: n, short: `${n}_Short` });

export const CURSED = {
  'enigmatic-hourglass': {
    name: 'hourglass', thing: 'hourglass',
    clips: { find: both('Find_Hourglass'), hold: 'Hold_Hourglass', heads: both('Use_Hourglass_Heads'), tails: both('Use_Hourglass_Tails') },
    endings: ['heads', 'tails'],
    ending: (a) => (a.heads ? 'heads' : 'tails'),
    // What came of it, in a few words under the scene (`a`: the rules' eventAnswer).
    says: (a) => (a.heads ? (a.late ? 'Heads: its next action is cancelled' : a.moved ? 'Heads: the clock turns back' : 'Heads: the clock is already at its start')
      : a.lost ? `Tails: an ${a.lost[0].toUpperCase()}${a.lost.slice(1)} Obol, gone to sand` : 'Tails: no Obol to lose'),
  },
};
export const LEAVE = { full: 'Leave_Object', short: 'Leave_Object' };
export const CURSED_SIGHTS = Object.fromEntries(Object.entries(CURSED).map(([id, c]) => [id,
  STANDS.map((s) => ({ ...s, thing: c.thing, what: `The ${c.name}, ${s.where}` }))]));

// The clip for a part of an object's scene: 'find', 'leave' or one of its endings.
export const cursedClip = (id, part, short) => (part === 'leave' ? LEAVE : CURSED[id].clips[part])[short ? 'short' : 'full'];
export const cursedPart = (id, answer) => (answer.choice === 'skip' ? 'leave' : CURSED[id].ending(answer));
