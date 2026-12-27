// What an investigator is called where there's little room (the dock, the team's list, a companion's banner): the first
// name, without the rank or title a survivor's full name has ("Military Police Specialist Elliot Novak": Elliot). Two
// with the same first name keep their last names; two of the same name, as they are.
import { CHARACTER_BY_ID } from '../game/cards/characters.js';

const plain = (s, id, name) => s?.characters?.[id]?.short ?? CHARACTER_BY_ID[id]?.short ?? name ?? '';
const first = (n) => n.split(' ')[0];
export function callName(s, p) {
  if (!p) return '';
  const mine = plain(s, p.character, p.name);
  return (s?.players ?? []).some((x) => x !== p && x.seat !== p.seat && first(plain(s, x.character, x.name)) === first(mine)) ? mine : first(mine);
}
