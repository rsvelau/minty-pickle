// Field gear (docs/FIELD_GEAR_SPEC.md; designer, 2026-12-09): Equipment the team finds comes home after a won hunt
// as a pile; you pick some of them, most blind (a pack of trading cards), and the collection lives in the Armory. Duplicates are
// worked off with Fuse (Mechanic Shop), Trade-up (Pawn Shop), Salvage into Scrap, and the Collection book.
//
// An Armory card is a stack: { cardId, quality: 0|1|2, state: 'known'|'unidentified'|'cursed'|'broken'|'repairing',
//   count, cursed?: true (an Unidentified card hiding a curse), curse?: quirk id (a Cursed card's quirk) }.
// Stacks merge on (cardId, quality, state, cursed, curse): stackKey(). Equipped pieces are checked out of the Armory
// (home.equipped: { <character id>: card }) and still count toward its capacity.
//
// Pure functions over the profile (game/profile.js): profile.home (base.js), profile.scrap. `r`: a 0..1 generator.
import { EQUIPMENT_CARDS, EQUIPMENT_BY_ID } from '../cards/equipment.js';
import { GRADES } from '../cards/characters.js';
import { liveQuirks, quirkCandidates } from '../cards/quirks.js';
import { working, staffedAverage, atLeast, loadoutQualities, slotsOf } from './base.js';
import { ARMORY_CAPACITY, CLEARANCE, SALVAGE, FUSE_SCRAP, FUSE_GRADE, TRADE_UP, RARITY_LADDER, CURSE_ODDS, SCRAP_TO_OBOL,
  SELL_PRICE, PICKS, AVG_STEPS, DISPATCH_PICKS, BOOK_EVERY, BOOK_LEGENDARY, BOOK_TIER, LIFT_CURSE_COST } from './costs.js';
import { benchMore, benchClearance, gunsmithRepairs, gunsmithFree, gunsmithFuse, curseTerms } from './synergies.js';
// A Marksmanship weapon (the Gunsmith's work): a card with a Marksmanship skill.
const isGun = (cardId) => (EQUIPMENT_BY_ID[cardId]?.abilities ?? []).some((a) => a.stat?.id === 'marksmanship');

const rarity = (cardId) => EQUIPMENT_BY_ID[cardId]?.rarity ?? 'common';
export const cardName = (c) => `${EQUIPMENT_BY_ID[c.cardId]?.name ?? c.cardId}${c.quality ? ` +${c.quality}` : ''}`;
export const stackKey = (s) => [s.cardId, s.quality | 0, s.state, s.cursed ? 'x' : '', s.curse ?? ''].join('|');
const bare = (s) => ({ cardId: s.cardId, quality: s.quality | 0, state: s.state, ...(s.cursed ? { cursed: true } : {}), ...(s.curse ? { curse: s.curse } : {}) });
export const findStack = (home, key) => home.armory.find((s) => stackKey(s) === key) ?? null;

// --- the Armory ------------------------------------------------------------------------------------------------------
export const capacity = (home) => ARMORY_CAPACITY[Math.max(1, home.stations.armory.level)] ?? ARMORY_CAPACITY[1];
export const armoryCount = (home) => home.armory.reduce((n, s) => n + s.count, 0) + Object.keys(home.equipped ?? {}).length;
export const overCapacity = (home) => Math.max(0, armoryCount(home) - capacity(home));
export function addCard(home, card) {
  const s = findStack(home, stackKey(card));
  if (s) s.count++; else home.armory.push({ ...bare(card), count: 1 });
}
// Take one copy out (returns the card, or null).
export function takeCard(home, key) {
  const s = findStack(home, key);
  if (!s) return null;
  if (--s.count <= 0) home.armory = home.armory.filter((x) => x !== s);
  return bare(s);
}

// --- identification (field gear §3; decided: stronger cards locked behind stronger Arcane staffing) -------------------
// A card's clearance: a grade by rarity, +1 grade per quality step (Common +1: E). null: none needed.
export function clearance(cardId, quality = 0) {
  const base = CLEARANCE[rarity(cardId)];
  const k = (base ? GRADES.indexOf(base) : -1) + (quality | 0);
  return k < 0 ? null : GRADES[Math.min(GRADES.length - 1, k)];
}
export const libraryGrade = (home, roster) => staffedAverage(home, roster, 'library');
const clears = (home, roster, card, ease = 0) => {
  const need = clearance(card.cardId, card.quality);
  if (need === null) return true;
  const k = GRADES.indexOf(need) - ease;   // (Enchanter's Bench: a grade or two lower)
  return k < 0 || atLeast(libraryGrade(home, roster), GRADES[k]);
};
// At once, when it arrives (a Cursed card never is: it always comes Unidentified).
export const canIdentify = (home, roster, card) => !card.cursed && clears(home, roster, card);
// A card arrives (picked, traded up, brought by a Dispatch runner): known at once if the Library clears it, else
// Unidentified (a Cursed one always is). Logged in the Collection book when known. Returns the lines to report.
export function receive(profile, card) {
  const home = profile.home;
  // A Broken card (the Gremlin's, gremlin.js) goes to the Armory Broken, for the Mechanic Shop.
  if (card.broken) { addCard(home, { cardId: card.cardId, quality: card.quality | 0, state: 'broken' }); return []; }
  const known = canIdentify(home, profile.roster, card);
  addCard(home, { cardId: card.cardId, quality: card.quality | 0, state: known ? 'known' : 'unidentified', ...(card.cursed ? { cursed: true } : {}) });
  return known ? logBook(profile, card.cardId) : [];
}

// --- the pile and the pick (field gear §2, decided) ------------------------------------------------------------------------
// The won hunt's pile, from the game's found record (rules.js state.home.found), shuffled from the game's seed. A small
// share of Uncommon-and-up cards come home Cursed: +1 quality for free (to +2 at most), always Unidentified.
// `carried` ([{ id, quality }]): what the team still held at the end. Each marks one card of the pile (the same quality
// first): `carried`, and never Cursed, since they've had it in their hands all night.
export function dealPile(found, r, carried = []) {
  const list = (found ?? []).filter((f) => EQUIPMENT_BY_ID[f.id]), held = new Set();
  for (const c of carried ?? []) {
    const free = list.map((_, k) => k).filter((k) => !held.has(k) && !list[k].broken && list[k].id === c.id);
    const k = free.find((n) => (list[n].quality | 0) === (c.quality | 0)) ?? free[0];
    if (k !== undefined) held.add(k);
  }
  const cards = list.map((f, k) => {
    const q = Math.max(0, Math.min(2, f.quality | 0));
    // Broken (the Gremlin's work, gremlin.js): it comes home Broken, never Cursed.
    if (f.broken) return { cardId: f.id, quality: q, broken: true };
    const cursed = rarity(f.id) !== 'common' && r() < CURSE_ODDS && !held.has(k);
    if (held.has(k)) return { cardId: f.id, quality: q, carried: true };
    return { cardId: f.id, quality: cursed ? Math.min(2, q + 1) : q, ...(cursed ? { cursed: true } : {}) };
  });
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards;
}
// The pick's terms from the base: picks (`base`, costs.js, +Dispatch at S/SS), peeks (the Situation Room's steps), a rescue (Library A+).
export function pickTerms(home, roster, base = PICKS) {
  return {
    picks: base + (DISPATCH_PICKS[staffedAverage(home, roster, 'dispatch')] ?? 0),
    peeks: AVG_STEPS[staffedAverage(home, roster, 'situation')] ?? 0,
    rescue: atLeast(libraryGrade(home, roster), 'A'),
  };
}
// What a team still holds, for dealPile's `carried` (not the Armory's pieces: they come home by themselves).
export const carriedOf = (items) => (items ?? []).filter((it) => it && !it.loadout && !it.sabotaged).map((it) => ({ id: it.id, quality: it.quality | 0 }));
// (`open`: how many cards the team carried may still be chosen by name; designer, 2026-12-28. They count as picks; the
// rest are blind.) `terms`: { picks, open } of an Operation (costs.js operationPicks); a single hunt has 2 and 1.
// The pending pick: { cards, picks, peeks, rescue, taken: [k], peeked: [k], done }. No more cards than picks: you keep them all.
export function newPick(profile, found, r, carried = [], terms = {}) {
  const cards = dealPile(found, r, carried);
  const t = pickTerms(profile.home, profile.roster, terms.picks);
  const pick = { cards, ...t, open: Math.min(terms.open ?? 1, cards.filter((c) => c.carried).length), taken: [], peeked: [], done: false };
  if (cards.length <= t.picks) { pick.lines = cards.flatMap((c, k) => (c.carried ? bringHome(profile, pick, k) : takeFromPile(profile, pick, k))); pick.done = true; pick.open = 0; pick.rescue = false; }
  return pick;
}
// A carried card comes home identified: they know it.
function bringHome(profile, pick, k) {
  const card = pick.cards[k];
  pick.taken.push(k);
  addCard(profile.home, { cardId: card.cardId, quality: card.quality | 0, state: 'known' });
  return logBook(profile, card.cardId);
}
const takeFromPile = (profile, pick, k) => { pick.taken.push(k); return receive(profile, pick.cards[k]); };
export const picksLeft = (pick) => (pick.done ? 0 : pick.picks - pick.taken.length);
export function peekPile(pick, k) {
  if (pick.done || !pick.cards[k] || pick.taken.includes(k) || pick.peeked.includes(k)) return { ok: false, error: 'can\'t peek at that' };
  if (pick.peeked.length >= pick.peeks) return { ok: false, error: 'no peeks left' };
  pick.peeked.push(k);
  return { ok: true, card: pick.cards[k] };
}
// Take face-down card k. Once the picks are used, every other card flips and is gone (a rescue may follow).
export function pickPile(profile, pick, k) {
  if (pick.done || pick.open || !pick.cards[k] || pick.taken.includes(k)) return { ok: false, error: pick.open ? 'choose a carried card first' : 'can\'t take that' };
  const lines = takeFromPile(profile, pick, k);
  if (picksLeft(pick) <= 0) pick.done = true;
  return { ok: true, card: pick.cards[k], lines };
}
// Choose carried card k by name (the first picks; `open`). Or no more of them (k null): the rest blind.
export function chooseCarried(profile, pick, k) {
  if (pick.done || !pick.open) return { ok: false, error: 'no open pick left' };
  if (k === null) { pick.open = 0; return { ok: true }; }
  if (!pick.cards[k]?.carried || pick.taken.includes(k)) return { ok: false, error: 'the team didn\'t carry that' };
  const lines = bringHome(profile, pick, k);
  pick.open -= 1;
  if (picksLeft(pick) <= 0) pick.done = true;
  return { ok: true, card: pick.cards[k], lines };
}
// The Library's rescue: one revealed card, once, after the picks (A and up).
export function rescuePile(profile, pick, k) {
  if (!pick.done || !pick.rescue || !pick.cards[k] || pick.taken.includes(k)) return { ok: false, error: 'can\'t rescue that' };
  pick.rescue = false;
  pick.rescued = k;
  return { ok: true, card: pick.cards[k], lines: takeFromPile(profile, pick, k) };
}

// --- the day tick: identification and repairs ----------------------------------------------------------------------------
export function gearDay(profile, r) {
  const home = profile.home, lines = [];
  // The Library: one card per staffed slot, the ones its staffed Arcane average clears.
  if (working(home, 'library') && home.stations.library.staff.length) {
    let n = slotsOf(home, 'library') + benchMore(profile);   // Enchanter's Bench (home/synergies.js)
    const ease = benchClearance(profile);
    for (const s of [...home.armory]) {
      while (n > 0 && s.state === 'unidentified' && s.count > 0 && clears(home, profile.roster, s, ease)) {
        n--;
        const c = takeCard(home, stackKey(s));
        if (c.cursed) {
          const q = quirkCandidates({ quirks: [] }, liveQuirks('survivor'));
          const curse = q[Math.min(q.length - 1, Math.floor(r() * q.length))]?.id ?? null;
          addCard(home, { cardId: c.cardId, quality: c.quality, state: 'cursed', ...(curse ? { curse } : {}) });
          lines.push(`The Library identifies a ${cardName(c)}: Cursed!`);
        } else {
          addCard(home, { cardId: c.cardId, quality: c.quality, state: 'known' });
          lines.push(`The Library identifies a ${cardName(c)}.`);
        }
        lines.push(...logBook(profile, c.cardId));
      }
    }
  }
  // The Mechanic Shop: repairs, one per level.
  if (working(home, 'shop')) {
    let n = home.stations.shop.level + gunsmithRepairs(profile);   // Gunsmith (home/synergies.js)
    for (const s of [...home.armory]) {
      while (n > 0 && s.state === 'repairing' && s.count > 0) {
        n--;
        const c = takeCard(home, stackKey(s));
        addCard(home, { cardId: c.cardId, quality: c.quality, state: 'known' });
        lines.push(`The Mechanic Shop repairs a ${cardName(c)}.`);
      }
    }
  }
  return lines;
}

// --- Scrap: Salvage, Fuse, Trade-up, Repair (field gear §4, decided: they work together) -------------------------------
export const salvageValue = (card) => (SALVAGE[rarity(card.cardId)] ?? 1) + (card.quality | 0);
export function salvage(profile, key) {
  const c = takeCard(profile.home, key);
  if (!c) return { ok: false, error: 'not in the Armory' };
  const v = salvageValue(c);
  profile.scrap = (profile.scrap ?? 0) + v;
  return { ok: true, scrap: v };
}
// Copies usable as Fuse fodder: identified and uncursed, Known or Broken.
const fodder = (home, cardId, q) => home.armory.filter((s) => s.cardId === cardId && s.quality === q && (s.state === 'known' || s.state === 'broken'));
export function fuseCheck(profile, cardId, q) {
  const home = profile.home;
  if (q >= 2) return { ok: false, error: '+2 is the cap' };
  const have = fodder(home, cardId, q).reduce((n, s) => n + s.count, 0);
  const full = FUSE_SCRAP[q] * (SALVAGE[rarity(cardId)] ?? 1);
  const cost = gunsmithFuse(profile) && isGun(cardId) ? Math.ceil(full / 2) : full;   // Gunsmith SS
  if (have < 2) return { ok: false, cost, error: 'needs two identified copies at this quality' };
  if (!working(home, 'shop')) return { ok: false, cost, error: 'the Mechanic Shop isn\'t working' };
  if (!atLeast(staffedAverage(home, profile.roster, 'shop'), FUSE_GRADE[q])) return { ok: false, cost, error: `needs the shop's staffed Engineering average at ${FUSE_GRADE[q]}` };
  if (cost > (profile.scrap ?? 0)) return { ok: false, cost, error: `takes ${cost} Scrap` };
  return { ok: true, cost };
}
export function fuse(profile, cardId, q) {
  const chk = fuseCheck(profile, cardId, q);
  if (!chk.ok) return chk;
  // Broken copies first (they're worth less whole).
  for (let n = 2; n > 0; n--) {
    const s = fodder(profile.home, cardId, q).sort((a, b) => (a.state === 'broken' ? -1 : 0) - (b.state === 'broken' ? -1 : 0))[0];
    takeCard(profile.home, stackKey(s));
  }
  profile.scrap -= chk.cost;
  const out = { cardId, quality: q + 1, state: 'known' };
  addCard(profile.home, out);
  return { ok: true, card: out };
}
// Trade-up at the Pawn Shop (unstaffed): five +0 cards of one rarity (Known or Broken) for one random card of the
// next rarity, at +0, through identification. `keys`: five stack keys (repeats take more copies).
export function tradeUp(profile, keys, r) {
  const home = profile.home;
  if (!Array.isArray(keys) || keys.length !== TRADE_UP) return { ok: false, error: `takes ${TRADE_UP} cards` };
  const need = {};
  for (const k of keys) need[k] = (need[k] ?? 0) + 1;
  let from = null;
  for (const [k, n] of Object.entries(need)) {
    const s = findStack(home, k);
    if (!s || s.count < n) return { ok: false, error: 'not enough copies' };
    if (s.quality !== 0 || !(s.state === 'known' || s.state === 'broken')) return { ok: false, error: 'only Known or Broken +0 cards trade up' };
    const ra = rarity(s.cardId);
    if (from && ra !== from) return { ok: false, error: 'all five must share a rarity' };
    from = ra;
  }
  const next = RARITY_LADDER[RARITY_LADDER.indexOf(from) + 1];
  if (!next) return { ok: false, error: 'Legendary is the top' };
  const pool = EQUIPMENT_CARDS.filter((c) => (c.rarity ?? 'common') === next);
  for (const k of keys) takeCard(home, k);
  const got = { cardId: pool[Math.min(pool.length - 1, Math.floor(r() * pool.length))].id, quality: 0 };
  const lines = receive(profile, got);
  return { ok: true, card: got, lines };
}
export const repairCost = (card, profile = null) => (profile && gunsmithFree(profile) && isGun(card.cardId) ? 0 : Math.ceil(salvageValue(card) / 2));   // (Gunsmith S: guns free)
export function repair(profile, key) {
  const s = findStack(profile.home, key);
  if (!s || s.state !== 'broken') return { ok: false, error: 'not Broken' };
  if (!working(profile.home, 'shop')) return { ok: false, error: 'the Mechanic Shop isn\'t working' };
  const cost = repairCost(s, profile);   // (Gunsmith S)
  if (cost > (profile.scrap ?? 0)) return { ok: false, error: `takes ${cost} Scrap` };
  profile.scrap -= cost;
  const c = takeCard(profile.home, key);
  addCard(profile.home, { ...c, state: 'repairing' });
  return { ok: true, cost };
}

// --- the Pawn Shop (spec §3.7) ------------------------------------------------------------------------------------------------
export const sellPrice = (card) => Math.max(1, Math.floor((SELL_PRICE[rarity(card.cardId)] ?? 1) * (1 + (card.quality | 0)) / (card.state === 'broken' ? 2 : 1)));
export function sell(profile, key) {
  const s = findStack(profile.home, key);
  if (!s) return { ok: false, error: 'not in the Armory' };
  if (s.state === 'unidentified' || s.state === 'repairing') return { ok: false, error: 'can\'t sell that yet' };
  const price = sellPrice(s);
  takeCard(profile.home, key);
  profile.obols += price;
  return { ok: true, obols: price };
}
export function scrapToObols(profile, n) {
  n = Math.max(0, Math.min(profile.scrap ?? 0, n | 0));
  profile.scrap -= n;
  profile.obols += n * SCRAP_TO_OBOL;
  return { ok: n > 0, obols: n * SCRAP_TO_OBOL };
}
// The Sanctuary lifts a curse (the card stays at its quality).
export function liftCurse(profile, key) {
  const home = profile.home;
  if (!working(home, 'sanctuary') || !home.stations.sanctuary.staff.length) return { ok: false, error: 'the Sanctuary needs to be working and staffed' };
  const { cost, rise } = curseTerms(profile, LIFT_CURSE_COST);   // Curse-Breaker (home/synergies.js)
  if (cost > profile.obols) return { ok: false, error: `takes ${cost} Obols` };
  const s = findStack(home, key);
  if (!s || s.state !== 'cursed') return { ok: false, error: 'not Cursed' };
  profile.obols -= cost;
  const c = takeCard(home, key);
  addCard(home, { cardId: c.cardId, quality: Math.min(2, (c.quality | 0) + rise), state: 'known' });
  return { ok: true, cost };
}

// --- the Collection book (field gear §4) --------------------------------------------------------------------------------------
// The first known copy of each card logs it; milestones pay Obols and Scrap. Returns lines.
export function logBook(profile, cardId) {
  const home = profile.home;
  if (home.book[cardId] !== undefined) return [];
  home.book[cardId] = home.day;
  const lines = [`New in the Collection book: ${EQUIPMENT_BY_ID[cardId]?.name ?? cardId}.`];
  const pay = (id, prize, why) => {
    if (home.claimed.includes(id)) return;
    home.claimed.push(id);
    profile.obols += prize.obols; profile.scrap = (profile.scrap ?? 0) + prize.scrap;
    lines.push(`Collection book: ${why}! +${prize.obols} Obols, +${prize.scrap} Scrap.`);
  };
  const n = Object.keys(home.book).length;
  if (n % BOOK_EVERY.at === 0) pay(`every-${n}`, BOOK_EVERY, `${n} different cards`);
  if (rarity(cardId) === 'legendary') pay(`legendary-${cardId}`, BOOK_LEGENDARY, 'a Legendary');
  const tier = rarity(cardId);
  if (BOOK_TIER[tier] && EQUIPMENT_CARDS.filter((c) => (c.rarity ?? 'common') === tier).every((c) => home.book[c.id] !== undefined)) pay(`tier-${tier}`, BOOK_TIER[tier], `every ${tier} card`);
  return lines;
}

// --- equipping (field gear §5, decided: one piece per character) -------------------------------------------------------------
export const equippable = (s) => s && (s.state === 'known' || s.state === 'cursed');
export function equip(profile, id, key) {
  const home = profile.home;
  if (!profile.roster.characters.some((c) => c.id === id)) return { ok: false, error: 'not on the roster' };
  const s = findStack(home, key);
  if (!equippable(s)) return { ok: false, error: 'only identified, unbroken cards can be equipped' };
  unequip(profile, id);
  home.equipped[id] = takeCard(home, key);
  return { ok: true };
}
export function unequip(profile, id) {
  const it = profile.home.equipped[id];
  if (!it) return { ok: false };
  delete profile.home.equipped[id];
  addCard(profile.home, it);
  return { ok: true };
}
// A simple score (auto-equip, the bots, the shop's +1/+2 order): rarity, then quality; a curse costs a little.
export const gearScore = (c) => (RARITY_LADDER.indexOf(rarity(c.cardId)) + 1) * 3 + (c.quality | 0) * 2 - (c.state === 'cursed' ? 2 : 0);
// Give every listed character with nothing equipped the best piece left.
export function autoEquip(profile, ids) {
  for (const id of ids) {
    if (profile.home.equipped[id]) continue;
    const best = profile.home.armory.filter(equippable).sort((a, b) => gearScore(b) - gearScore(a))[0];
    if (best) equip(profile, id, stackKey(best));
  }
}
// Saved loadout presets: { name: { <id>: cardId } }, re-equipped by card where the Armory still has one.
export function savePreset(profile, name) {
  profile.home.presets = { ...(profile.home.presets ?? {}), [name]: Object.fromEntries(Object.entries(profile.home.equipped).map(([id, c]) => [id, stackKey(c)])) };
}
export function loadPreset(profile, name) {
  const p = profile.home.presets?.[name];
  if (!p) return { ok: false, error: 'no such preset' };
  for (const [id, key] of Object.entries(p)) if (findStack(profile.home, key)) equip(profile, id, key);
  return { ok: true };
}

// The hunt's loadout (setup.home.gear): every hunter's equipped piece, the Mechanic Shop's +1/+2 rolled onto the best
// first (spec §3.1; it doesn't stack with the card's own: the better counts, for this hunt only).
export function loadoutFor(profile, hunters) {
  const items = hunters.filter((id) => profile.home.equipped[id]).map((id) => ({ id, c: profile.home.equipped[id] }))
    .sort((a, b) => gearScore(b.c) - gearScore(a.c));
  const shop = loadoutQualities(profile.home, profile.roster, items.length);
  return items.map(({ id, c }, k) => ({ character: id, id: c.cardId, quality: Math.max(c.quality | 0, shop[k]), key: id, ...(c.curse ? { curse: c.curse } : {}) }));
}
// After a hunt (decided 2026-12-09): a wiped team brings every loadout piece home Broken; a hunter who died, 50%
// (rolled from `r`, the game's seed); a piece that broke in play (not in anyone's hands at the end) comes home Broken;
// otherwise as it left. Called and abandoned hunts: as it left. `game`: { outcome, players: [{ character, dead }],
// held: [loadout keys still in hand], wiped? (online, where `players` are only this profile's) }. Returns lines.
export function settleLoadout(profile, game, r) {
  const lines = [];
  const players = game.players ?? [];
  const wiped = game.wiped ?? (players.length > 0 && players.every((p) => p.dead));
  for (const p of players) {
    const it = profile.home.equipped[p.character];
    if (!it || game.outcome === 'abandoned') continue;
    const broke = wiped || (p.dead && r() < 0.5) || (Array.isArray(game.held) && !game.held.includes(p.character));
    if (broke && it.state !== 'broken') {
      delete profile.home.equipped[p.character];
      addCard(profile.home, { cardId: it.cardId, quality: it.quality, state: 'broken' });
      lines.push(`The ${cardName(it)} comes home Broken.`);
    }
  }
  return lines;
}
