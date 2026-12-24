// The Globals (docs/EVENT_SCENES.md): the pure part. "The town acts": the camera goes up over it (`cut`), the change comes
// over the town (render/townMood.js, which keeps it there while the card lasts), and back to whoever drew it (`back`).
const as = (n) => ({ full: `React_${n}`, short: `React_${n}_Short` });
// `inside`: how they take it under a roof, where that isn't the same.
const global = (clip, says, good, inside = null) => ({ act: 'global', visit: 'town', clips: as(clip), inside: inside && as(inside), says: () => says, good: () => good, review: [{}] });
export const GLOBALS = {
  'bright-moon': global('Moon', 'A Bright Moon: Mental and Physical damage −1, unless it’s a Beast', true),
  'strong-winds': global('Winds', 'Strong Winds: a coin at the start of each turn outside', false, 'Rattle'),
  'lightning-storm': global('Storm', 'A Lightning Storm: don’t end a turn outside', false),
  'power-outage': global('Outage', 'A Power Outage: every light in town is out', false),
  'town-in-panic': global('Panic', 'The town panics: hits land harder while more have Died than Lived', false),
  'church-sanctuary': global('Church', 'The church is a sanctuary: survivors inside it are safe', true),
  'emergency-shelter': global('Shelter', 'Every lit building is a shelter for survivors', true),
  searchlight: global('Searchlight', 'A searchlight from the van: survivors run for it from 10 spaces', true),
};
export const GLOBAL_SIGHTS = Object.fromEntries(Object.keys(GLOBALS).map((id) => [id, [{ id: 'open', at: ['outdoor'], what: 'The whole town, from out in it', words: {} }, { id: 'roof', at: ['indoor'], what: 'The whole town, from under a roof', words: {} }]]));
