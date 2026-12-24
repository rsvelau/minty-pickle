// The Cursed Objects' scenes (docs/EVENT_SCENES.md): the pure part, no three.js.
//
// The rule (designer, 2026-12-24): a Cursed Object is ordinary until it's used; the impossible happens only while someone
// is using it. (Evidence is already wrong when it's found.) So each scene is in parts: `find`, then `hold` for as long as the
// player takes to choose, then one of its `endings`, or `leave`, the same for every object.
//
// The card says what the object is; the place says where it was left. The stands serve every object.
export const CURSED_PROPS = 'cursed-props';
export const CURSED_PARTS = new Set(['sidetable', 'yardtable', 'cabinet', 'donations', 'lostdesk', 'hourglass', 'obol',
  'spiritboard', 'boxlid', 'planchette', 'telly', 'tape', 'portrait', 'dustsheet', 'blackboard', 'tallmirror']);

const STANDS = [
  { id: 'hall', at: ['indoor'], where: 'on a hall table', stand: 'sidetable', words: {} },
  { id: 'yard', at: ['street', 'ground', 'outdoor'], where: 'left over from a yard sale', stand: 'yardtable', words: { sign: 'FREE\nPLEASE TAKE' } },
  { id: 'curio', at: ['curio', 'market', 'boutique'], where: 'marked down three times', stand: 'cabinet', card: 'tent', art: 'marked', words: {} },
  { id: 'donations', at: ['church', 'funeral'], where: 'among the church donations', stand: 'donations', words: { sign: 'DONATIONS' } },
  { id: 'lost', at: ['hotel', 'bar'], where: 'in lost property, never claimed', stand: 'lostdesk', words: { sign: 'LOST\nPROPERTY' } },
];
// What stands by itself has a tag in place of a table: the same places.
const TAGS = { hall: ['', 'in a back room'], yard: ['FREE', null], curio: ['', null], donations: ['DONATED', null], lost: ['NEVER\nCLAIMED', null] };
const both = (n) => ({ full: n, short: `${n}_Short` });

// `good`: the colour of the line under it. `alone`: it stands by itself. `leave`: how it's let be (Leave_Plain when not said).
// `after`: clips that follow the ending's own. `review`: the answers the review shows, in turn.
export const CURSED = {
  'enigmatic-hourglass': {
    name: 'hourglass', thing: 'hourglass', leave: 'Leave_Object',
    clips: { find: both('Find_Hourglass'), hold: 'Hold_Hourglass', heads: both('Use_Hourglass_Heads'), tails: both('Use_Hourglass_Tails') },
    endings: ['heads', 'tails'],
    ending: (a) => (a.heads ? 'heads' : 'tails'),
    // What came of it, in a few words under the scene (`a`: the rules' eventAnswer).
    says: (a) => (a.heads ? (a.late ? 'Heads: its next action is cancelled' : a.moved ? 'Heads: the clock turns back' : 'Heads: the clock is already at its start')
      : a.lost ? `Tails: an ${a.lost[0].toUpperCase()}${a.lost.slice(1)} Obol, gone to sand` : 'Tails: no Obol to lose'),
    good: (a) => !!a.heads,
    review: [{ choice: 'use', heads: true, moved: true }, { choice: 'use', heads: false, lost: 'event' }, { choice: 'skip' }, { choice: 'use', heads: false, lost: null }],
  },
  'spirit-board': {
    name: 'spirit board', thing: 'spiritboard', leave: 'Leave_Board',
    clips: { find: both('Find_Board'), hold: 'Hold_Board', use: both('Use_Board') },
    endings: ['use'], ending: () => 'use',
    says: () => 'It answers, and it takes something for it',
    good: () => false,
    review: [{ choice: 'use' }, { choice: 'use' }, { choice: 'skip' }],
  },
  'ominous-vhs': {
    name: 'tape', thing: 'telly',
    clips: { find: both('Find_Tape'), hold: 'Hold_Tape', use: both('Use_Tape') },
    endings: ['use'], ending: () => 'use',
    after: (a) => (a.attacks ? Array(a.attacks).fill('Jolt_Tape') : ['Quiet_Tape']),
    says: (a) => (!a.exposed ? 'Only static' : `The tape shows ${a.exposed === 1 ? 'a place' : `${a.exposed} places`} in town: ${a.attacks ? `something waits in ${a.attacks === a.exposed ? (a.exposed === 1 ? 'it' : 'every one') : a.attacks === 1 ? 'one' : a.attacks}` : 'nothing waiting'}`),
    good: (a) => !a.attacks,
    review: [{ choice: 'use', exposed: 3, attacks: 1 }, { choice: 'use', exposed: 3, attacks: 0 }, { choice: 'skip' }, { choice: 'use', exposed: 3, attacks: 3 }],
  },
  'tarot-cards': {
    name: 'tarot deck', thing: null,
    clips: { find: both('Find_Cards'), hold: 'Hold_Cards', use: both('Use_Cards') },
    endings: ['use'], ending: () => 'use',
    says: () => 'Three events, then a piece of evidence',
    good: () => true,
    review: [{ choice: 'use' }, { choice: 'use' }, { choice: 'skip' }],
  },
  'haunted-portrait': {
    name: 'portrait', alone: 'portrait',
    clips: { find: both('Find_Portrait'), hold: 'Hold_Portrait', use: both('Use_Portrait') },
    endings: ['use'], ending: () => 'use',
    says: () => 'Every injury gone. The portrait isn’t finished with you',
    good: () => true,
    review: [{ choice: 'use' }, { choice: 'use' }, { choice: 'skip' }],
  },
  'chalk-scrawled-narrative': {
    name: 'blackboard', alone: 'blackboard',
    clips: { find: both('Find_Chalk'), hold: 'Hold_Chalk', use: both('Use_Chalk') },
    endings: ['use'], ending: () => 'use',
    says: (a) => (a.late ? 'Two of its weaknesses, and your next turn lost' : 'All the evidence, and the night is almost gone'),
    good: () => false,
    review: [{ choice: 'use' }, { choice: 'use' }, { choice: 'skip' }],
  },
  // No leaving it: the only choice is where its twin stands.
  'peculiar-mirror': {
    name: 'mirror', alone: 'tallmirror', stays: true,
    clips: { find: both('Find_Mirror'), hold: 'Hold_Mirror', use: both('Use_Mirror') },
    endings: ['use'], ending: () => 'use',
    says: () => 'It goes through, to wherever its twin is',
    good: () => true,
    review: [{ choice: 'place' }],
  },
};
// Whoever draws the Haunted Portrait's card again: no choice, one clip, and they fall (rules: eventPlay.js PORTRAIT_CURSE).
export const CURSE = { id: 'portrait-curse', act: 'curse', clip: 'Portrait_Curse', stand: 'portrait',
  says: (name) => `The Haunted Portrait has come back for ${name || 'them'}` };

const alone = (stand, name) => STANDS.map(({ id, at, where, art }) => ({ id, at, stand, ...(art ? { art } : {}), words: TAGS[id][0] ? { sign: TAGS[id][0] } : {}, what: `The ${name}, ${TAGS[id][1] ?? where}` }));
export const CURSED_SIGHTS = {
  ...Object.fromEntries(Object.entries(CURSED).map(([id, c]) => [id,
    c.alone ? alone(c.alone, c.name) : STANDS.map((s) => ({ ...s, ...(c.thing ? { thing: c.thing } : {}), what: `The ${c.name}, ${s.where}` }))])),
  [CURSE.id]: [{ id: 'there', at: ['indoor', 'outdoor'], stand: CURSE.stand, words: {}, what: 'The portrait, with their own face' }],
};

// The clip for a part of an object's scene: 'find', 'leave' or one of its endings.
export const cursedClip = (id, part, short) => (part === 'leave' ? CURSED[id].leave ?? 'Leave_Plain' : CURSED[id].clips[part][short ? 'short' : 'full']);
export const cursedPart = (id, answer) => (answer.choice === 'skip' ? 'leave' : CURSED[id].ending(answer));
// What plays for an answer, one clip after another.
export const cursedClips = (id, answer, short) => { const part = cursedPart(id, answer); return [cursedClip(id, part, short), ...(part === 'leave' ? [] : CURSED[id].after?.(answer) ?? [])]; };
