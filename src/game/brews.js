// Brews (designer, 2026-12-26; docs/ALCHEMY.md): the Alchemy recipes that take effect at once, open to an investigator by
// their own Alchemy grade. The recipes (costs, grades, words) are in obolcraft.js RECIPES (`brew: true`); here is what
// each one can be used on, why not, and what it does. "Ally": the brewer or a teammate within a space.
//   { type: 'craft', recipe, pay, target: seat | monster: id, element?, mode?, dice?, tracks? }
import { RANGE, cellRange, INJURY_TRACKS } from './cards/injuries.js';
import { MONSTER_BY_ID, DAMAGE_KINDS } from './cards/monsters.js';
import { playerHas } from './cards/quirks.js';
import { injuries } from './combat.js';
import { brewStrike, toughnessOf } from './equipmentPlay.js';
import { trickBlocks, isIllusion, dispelIllusion } from './rakshasa.js';
import { ahoolReach } from './ahool.js';
import { addSteps } from './synergies.js';

export const THROW = 3;                                          // how far a flask flies, in spaces
export const OIL_KINDS = ['fire', 'holy', 'iron', 'salt'];       // Weapon Oil: what it can count as
export const LAMP_ROUNDS = 2;
const TRACKS = ['P', 'M', 'S'];
const near = (board, a, b) => a === b || (!!board && a.pos >= 0 && b.pos >= 0 && cellRange(board.grid, a.pos, b.pos) <= RANGE.close);
const alliesOf = (state, board, pl) => state.players.filter((p) => !p.dead && !p.dying && !p.escaped && near(board, pl, p));
// The tracks a brew could heal on someone (Grave Chill: never Spiritual).
export const hurtTracks = (p) => TRACKS.filter((t) => (p.injuries?.[t] ?? 0) > 0 && !(t === 'S' && playerHas(p, 'grave-chill')));
// Dice of the current player's still in hand: Second Wind can roll them again.
export const freeDice = (state) => (state.pool ?? []).map((_, n) => n)
  .filter((n) => !state.pool[n].spent && !(state.slots ?? []).includes(n) && !(state.defSlots ?? []).includes(n));

// Who or what a brew can be used on now: [{ seat, name } | { monster, name }]; null: it needs no target.
export function brewTargets(state, board, pl, id) {
  const allies = (ok = () => true) => alliesOf(state, board, pl).filter(ok).map((p) => ({ seat: p.seat, name: p.name }));
  const monsters = (ok) => (!board ? [] : (state.monsters ?? []).filter((m) => MONSTER_BY_ID[m.kind] && m.pos >= 0 && !m.brokenDown
    && cellRange(board.grid, pl.pos, m.pos) <= THROW && !trickBlocks(m, { range: 'mid' }) && ahoolReach(m, { range: 'mid' }) && pl.ridden !== m.id && ok(m))
    .map((m) => ({ monster: m.id, name: MONSTER_BY_ID[m.kind].name })));
  const has = (p, label) => (p.bonusDefense ?? []).some((b) => b.label === label);
  switch (id) {
    case 'smelling-salts': return allies((p) => !has(p, 'Smelling Salts'));
    case 'barkskin': return allies((p) => !has(p, 'Barkskin Draught'));
    case 'weapon-oil': return allies((p) => !p.oil);
    case 'quickstep': case 'second-wind': return allies();
    case 'field-surgery': return allies((p) => hurtTracks(p).length >= 2);
    case 'acid-flask': return monsters((m) => m.hp !== null);
    case 'corrosive-vial': return monsters((m) => !m.mods?.corroded && toughnessOf(m) !== Infinity && toughnessOf(m) > 0);
    case 'quicksilver-snare': return monsters((m) => !((m.immobileRounds ?? 0) > 0));
    default: return null;
  }
}
const NO_TARGET = {
  'smelling-salts': 'Everyone beside you has had some', barkskin: 'Everyone beside you has had some', 'weapon-oil': 'Everyone beside you has oiled their weapon',
  'field-surgery': 'No one beside you is hurt on two tracks', 'acid-flask': `No monster it can harm within ${THROW} spaces`,
  'corrosive-vial': `No monster with toughness to lose within ${THROW} spaces`, 'quicksilver-snare': `No monster to hold within ${THROW} spaces`,
};
// Why a brew can't be made now (its Obols aside), or null.
export function brewBlocked(state, board, pl, r) {
  if (r.nightly && state.brewed?.[r.id]) return 'Once a night: already brewed';
  if (r.id === 'clairvoyance') {
    const m = state.mystery;
    if (!m || m.revealed || state.midnightDone) return 'Only before midnight';
    if (m.flipped.length >= m.deck.length) return 'Every piece of evidence has been found';
  }
  if (r.id === 'panacea' && !alliesOf(state, board, pl).some((p) => hurtTracks(p).length)) return 'No one here is hurt';
  if (r.id === 'lamp-oil' && (state.lamps ?? []).some((l) => l.cell === pl.pos && l.until > state.round)) return 'A lamp already burns here';
  const t = brewTargets(state, board, pl, r.id);
  return t && !t.length ? NO_TARGET[r.id] ?? 'No one to give it to' : null;
}

// Is a cell lit by Lamp Oil (light.js litAt)?
export const lampLights = (state, board, cell) => !!board?.grid && (state?.lamps ?? []).some((l) => state.round <= l.until && cellRange(board.grid, l.cell, cell) <= 1);

// Plan a brew before anything is paid: { error } or { run(): the log line }.
export function brew(state, board, pl, r, action, ctx, events) {
  const options = brewTargets(state, board, pl, r.id);
  let p = null, m = null;
  if (options) {
    const asked = action.target !== undefined || action.monster !== undefined;
    const pick = options.find((o) => (o.seat !== undefined ? o.seat === action.target : o.monster === action.monster))
      ?? (asked ? null : options.find((o) => o.seat === pl.seat) ?? (options.length === 1 ? options[0] : null));
    if (!pick) return { error: 'choose who or what it is for' };
    if (pick.seat !== undefined) p = state.players[pick.seat]; else m = state.monsters.find((x) => x.id === pick.monster);
  }
  const forWho = p && p !== pl ? ` for ${p.name}` : '';
  // A flask that finds one of the Lesser Rakshasa's clones: it vanishes.
  const thrown = (f) => ({ run: () => {
    const name = MONSTER_BY_ID[m.kind].name;
    if (isIllusion(state, m)) { dispelIllusion(state, m, ctx, events); return `${pl.name} throws ${r.name === 'Acid Flask' ? 'an' : 'a'} ${r.name}: the ${name} vanishes, an illusion`; }
    return `${pl.name} throws ${r.name === 'Acid Flask' ? 'an' : 'a'} ${r.name} at the ${name}: ${f()}`;
  } });
  switch (r.id) {
    case 'smelling-salts': return { run: () => {
      (p.bonusDefense ??= []).push({ type: 'M', v: 3, once: true, label: r.name });
      return `${pl.name} brews ${r.name}${forWho}: +3 Defense against the next Mental hit`;
    } };
    case 'barkskin': return { run: () => {
      // (Brewed before their own roll: it lasts through that turn, not just until the dice fall.)
      (p.bonusDefense ??= []).push({ type: null, v: 4, label: r.name, ...(p === pl && state.phase === 'idle' ? { fresh: true } : {}) });
      return `${pl.name} brews a ${r.name}${forWho}: +4 Defense until ${p.name}'s next turn`;
    } };
    case 'quickstep': return { run: () => {
      if (p === pl && state.phase !== 'idle') addSteps(state, 3); else p.synMove = (p.synMove ?? 0) + 3;   // (synergies.js turnStart)
      return `${pl.name} brews a ${r.name}${forWho}: +3 steps on the next move`;
    } };
    case 'lamp-oil': return { run: () => {
      state.lamps = [...(state.lamps ?? []).filter((l) => l.until >= state.round && l.cell !== pl.pos), { cell: pl.pos, until: state.round + LAMP_ROUNDS - 1 }];
      return `${pl.name} sets ${r.name} burning: this space and those beside it are lit for ${LAMP_ROUNDS} rounds`;
    } };
    case 'weapon-oil': {
      if (!OIL_KINDS.includes(action.element)) return { error: 'choose what the oil counts as' };
      return { run: () => { p.oil = action.element; return `${pl.name} brews ${r.name}${forWho}: the next attack counts as ${DAMAGE_KINDS[action.element].label} too`; } };
    }
    case 'second-wind': {
      const mode = p === pl && action.mode === 'reroll' ? 'reroll' : 'white';
      if (mode === 'white') return { run: () => { p.white = (p.white ?? 0) + 1; return `${pl.name} brews a ${r.name}: ${p.name} gains a white die`; } };
      const dice = [...new Set(action.dice ?? [])], free = freeDice(state);
      if (!dice.length || dice.some((n) => !free.includes(n))) return { error: 'choose dice still in hand to roll again' };
      return { run: () => {
        const was = dice.map((n) => state.pool[n].v);
        for (const n of dice) state.pool[n].v = 1 + ctx.randInt(state, 6);
        return `${pl.name} brews a ${r.name}: ${was.join(', ')} rolled again: ${dice.map((n) => state.pool[n].v).join(', ')}`;
      } };
    }
    case 'acid-flask': return thrown(() => brewStrike(state, board, pl, m, 2, ctx, events));
    case 'corrosive-vial': return thrown(() => {
      m.mods = { ...(m.mods ?? {}), toughDown: (m.mods?.toughDown ?? 0) + 2, corroded: true };
      return 'its toughness is 2 lower this round';
    });
    case 'quicksilver-snare': return thrown(() => {
      m.immobileRounds = Math.max(m.immobileRounds ?? 0, 1);
      return 'it can’t move on its next turn';
    });
    case 'field-surgery': {
      const can = hurtTracks(p);
      const tracks = [...new Set(action.tracks ?? can.slice().sort((a, b) => p.injuries[b] - p.injuries[a]).slice(0, 2))];
      if (tracks.length !== 2 || tracks.some((t) => !can.includes(t))) return { error: 'choose two injured tracks' };
      return { run: () => {
        for (const t of tracks) injuries(p)[t]--;
        return `${pl.name} performs ${r.name} on ${p === pl ? 'themselves' : p.name}: ${tracks.map((t) => INJURY_TRACKS[t].label).join(' and ')} ease by a tier`;
      } };
    }
    case 'panacea': return { run: () => {
      const healed = alliesOf(state, board, pl).filter((x) => { const ts = hurtTracks(x); for (const t of ts) injuries(x)[t]--; return ts.length; });
      return `${pl.name} brews a ${r.name}: every injury eases by a tier for ${healed.map((x) => x.name).join(', ')}`;
    } };
    case 'clairvoyance': return { run: () => {
      const down = state.mystery.deck.map((_, n) => n).filter((n) => !state.mystery.flipped.includes(n));
      ctx.flip(down[ctx.randInt(state, down.length)]);
      return `${pl.name} drinks a ${r.name}, and sees a piece of the evidence`;
    } };
    default: return { error: 'no such brew' };
  }
}
