// The Incursion fought on the factory board (game/home/factory.js; designer, 2026-12-09: "fight here during
// incursions"). Pure and deterministic: the same seed and the same commands give the same fight, so a raid can be
// replayed, tested, and played by bots (tools/incursion.mjs, runIncursion in incursion.js).
//
// The rules (first draft; every number is in RAID below):
// - Raiders come from outside the north, west and east gates. Each goes for the Armory: it breaks a gate (the gates
//   share the perimeter's health), crosses the floor, breaks the Armory's door, grabs the best item, and runs for the
//   nearest open way out. A defender in its way, or next to it, gets mauled.
// - Defenders: everyone at home, where they stand (staff at their stations, the Watch at the gates, the rest by the
//   Dormitory). Each round a defender moves up to their Speed and then does one thing: hit a raider next to them
//   (through a gate too), or arm themselves at the Armory's door (the unarmed: their own piece, else one from the
//   Armory). The Watch and the Guard Post start armed.
// - A hit: 2d6 + Fighting or Marksmanship + the weapon - the raider's toughness, off its health. A raider's blow:
//   its dice; 4 + dice or more wounds a defender (one Physical tier); at Death's Door they fall unconscious.
// - The end: every raider dead or gone (won, or partial when some got away), or every defender down (lost; the rest
//   loot freely). After RAID.maxRounds the raiders still inside run with what they hold.
//
// Nothing in the profile changes until settleRaid (injuries, stolen items, loot, the fallen).
import { MONSTER_CARDS } from '../cards/monsters.js';
import { EQUIPMENT_BY_ID } from '../cards/equipment.js';
import { GRADE_MOD } from '../cards/characters.js';
import { DEATHS_DOOR } from '../cards/injuries.js';
import { INCURSION, STATIONS, STATION_IDS, RARITY_LADDER } from './costs.js';
import { working } from './base.js';
import { stackKey, takeCard, cardName, equippable, gearScore } from './gear.js';
import { SHADE_DARK } from '../shade.js';
import { GATES, RAID_GATES, ARMORY_FRONT, walkableAt, isInside, gateBetween, posts, stepOpen, cornerOpen, factoryLight } from './factory.js';

export const RAID = { maxRounds: 40, raiderMoves: 3, attackChance: 0.5, deathChance: 0.1 };
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const key = (x, y) => `${x},${y}`;

// --- dice ---------------------------------------------------------------------------------------------
function rnd(raid) {
  raid.rs = (raid.rs + 0x6d2b79f5) >>> 0;
  let t = raid.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const d6 = (raid) => 1 + Math.floor(rnd(raid) * 6);

export const weaponBonus = (card) => (card ? RARITY_LADDER.indexOf(EQUIPMENT_BY_ID[card.cardId]?.rarity ?? 'common') + 2 + (card.quality | 0) : -1);
export const attackGrade = (c) => Math.max(GRADE_MOD[c.stats?.fighting] ?? -3, GRADE_MOD[c.stats?.marksmanship] ?? -3);
// Squares a defender moves a round, by Speed: D 2, C/B 3, A/S 4, SS 5.
export const movesOf = (c) => Math.max(2, Math.min(5, 3 + Math.ceil((GRADE_MOD[c.stats?.speed] ?? -1) / 2)));

// --- setting up -----------------------------------------------------------------------------------------
// A new raid. defenders: [{ c, where, ready }] (incursion.js defendersOf + the assignment), party: monster ids,
// fort: { perimeter, door }, home: profile.home (read only: the Armory and the equipped pieces).
// syn (home/synergies.js raidSynergies): { watchHit, allArmed, firstRound, litFirst, toughLess } (Drill Sergeant,
// Watch Commander).
export function newRaid({ defenders, party, fort, home, seed = 1, stars = 1, syn = null }) {
  const raid = { v: 1, seed: seed >>> 0, rs: seed >>> 0, round: 1, phase: 'defend', stars, party: [...party], units: [],
    gates: Object.fromEntries(GATES.map((g) => [g.id, fort.perimeter])), gateMax: fort.perimeter, door: fort.door, doorMax: fort.door,
    reserved: {}, stolen: [], lines: [], over: null,
    lit: home ? factoryLight(home).litKeys() : null, ...(syn && Object.keys(syn).length ? { syn } : {}) };   // the lit squares (the stations' lamps, the ceiling lights)
  const spots = posts(defenders.map(({ c, where }) => ({ id: c.id, where })));
  defenders.forEach(({ c, ready }, k) => {
    const [x, y] = spots.get(c.id) ?? [7, 16];
    const u = { k: raid.units.length, side: 'def', id: c.id, name: c.short ?? c.name, x, y, moves: movesOf(c), atk: attackGrade(c),
      armed: false, weapon: null, grabbed: false, hurt: 0, start: c.injuries?.P ?? 0, out: false, steps: 0, acted: false, ...(ready ? { watch: true } : {}) };
    if (ready || raid.syn?.allArmed) arm(raid, u, home, !ready);   // (Drill Sergeant S: every defender starts armed)
    raid.units.push(u);
    void k;
  });
  // Raiders: split between the three gates, outside them.
  const taken = new Set(raid.units.map((u) => key(u.x, u.y)));
  party.forEach((id, k) => {
    const m = MONSTER_CARDS.find((x) => x.id === id);
    const side = RAID_GATES[(k + Math.floor(rnd(raid) * 3)) % 3];   // (drawn once, not per gate)
    const gate = GATES.find((g) => g.id === side);
    const [x, y] = outsideNear(gate, taken);
    taken.add(key(x, y));
    raid.units.push({ k: raid.units.length, side: 'raid', id, name: m?.name ?? id, x, y, hp: m?.hp ?? 4, maxHp: m?.hp ?? 4,
      tough: m?.toughness ?? 0, ...(m?.shadowBound ? { shadowBound: true } : {}), dice: Math.max(1, m?.badge ?? 1), moves: RAID.raiderMoves, dead: false, gone: false, carrying: null });
  });
  raid.lines.push(`Raiders at the gates: ${raid.units.filter((u) => u.side === 'raid').map((u) => u.name).join(', ')}.`);
  startRound(raid);
  return raid;
}
// A free yard cell outside a gate (its own cell first, then spreading out along the wall).
function outsideNear(gate, taken) {
  const [ox, oy] = gate.out;
  const cands = [];
  for (let r = 0; r <= 4; r++) for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
    if (Math.abs(dx) + Math.abs(dy) !== r) continue;
    const x = ox + dx, y = oy + dy;
    if (walkableAt(x, y) && !isInside(x, y) && !taken.has(key(x, y))) cands.push([x, y]);
  }
  return cands[0] ?? [ox, oy];
}

// --- the Armory (read only until the settlement: reserved counts) -----------------------------------------
function available(raid, home) {
  return home.armory.filter((s) => s.count - (raid.reserved[stackKey(s)] ?? 0) > 0);
}
function reserve(raid, s) {
  const k = stackKey(s);
  raid.reserved[k] = (raid.reserved[k] ?? 0) + 1;
  const { count, ...card } = s;
  void count;
  return { ...card, key: k };
}
const unreserve = (raid, card) => { if (card?.key && raid.reserved[card.key]) raid.reserved[card.key]--; };
// Arm a defender: their own equipped piece, else a random one from the Armory, else they fight with what's to hand.
function arm(raid, u, home, fromArmory = true) {
  u.armed = true;
  const own = home.equipped?.[u.id];
  if (own) { u.weapon = own; return; }
  if (!fromArmory) return;
  const pool = available(raid, home).filter(equippable);
  if (pool.length) { u.weapon = reserve(raid, pool[Math.floor(rnd(raid) * pool.length)]); u.grabbed = true; }
}

// --- the board ---------------------------------------------------------------------------------------------
// Light (designer, 2026-12-09: "light and dark bonuses inside"), as in a hunt (game/light.js: lit is where you stand
// right now): a defender in the light gets +2 Defense against a raider's blow and +1 square a round (moving off a lit
// square); a raider in the dark is hard to hit, −1 from each blow against it. null: a raid saved before light.
export const RAID_LIGHT = { defense: 2, moves: 1, darkCover: 1 };
const litSets = new WeakMap();   // (a cache beside the raid: the raid itself stays plain JSON for the save)
export function litAt(raid, x, y) {
  if (!raid.lit) return null;
  if (!litSets.has(raid)) litSets.set(raid, new Set(raid.lit));
  return litSets.get(raid).has(key(x, y));
}
// The Shade's Shadow-bound (game/shade.js), on the factory floor too: no toughness on a lit square, SHADE_DARK more on
// a dark one (and the dark's cover on top, as for every raider). A raid saved before light: as printed.
const shadowBound = (u) => u.shadowBound ?? !!MONSTER_CARDS.find((c) => c.id === u.id)?.shadowBound;
export function raiderToughness(raid, t) {
  const lit = litAt(raid, t.x, t.y);
  if (!shadowBound(t) || lit === null) return t.tough;
  return lit ? 0 : t.tough + SHADE_DARK;
}
const active = (u) => (u.side === 'def' ? !u.out : !u.dead && !u.gone);
export const unitAt = (raid, x, y) => raid.units.find((u) => active(u) && u.x === x && u.y === y) ?? null;
const gateOpen = (raid, g) => raid.gates[g.id] <= 0;
// Can a unit step from a to b? (Walls between inside and out; a gate lets defenders through always, raiders once
// broken.)
function canStep(raid, u, a, b) {
  if (!walkableAt(b[0], b[1]) || !stepOpen(a, b)) return false;
  if (isInside(a[0], a[1]) !== isInside(b[0], b[1])) {
    const g = gateBetween(a, b);
    if (!g) return false;
    if (u.side === 'raid' && !gateOpen(raid, g)) return false;
  }
  return true;
}
// Next to each other: any of the eight squares around, on the same side of the wall; across the wall only at a gate
// (the one outside its gate, the other on or beside the gate's inside square: the gate is wide enough to swing through).
export function adjacent(a, b) {
  if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) !== 1) return false;
  const ai = isInside(a.x, a.y), bi = isInside(b.x, b.y);
  if (ai === bi) return cornerOpen([a.x, a.y], [b.x, b.y]);   // (not through the stations' inner walls)
  const [o, i] = ai ? [b, a] : [a, b];
  return GATES.some((g) => g.out[0] === o.x && g.out[1] === o.y && Math.max(Math.abs(g.in[0] - i.x), Math.abs(g.in[1] - i.y)) <= 1);
}
// Shortest paths from u (Dijkstra; small board). Occupied cells can't be entered. `through` lets a raider plan
// through shut gates (each costing `gateCost`). Returns Map key -> { d, prev, x, y, gate? }.
function paths(raid, u, { through = false, gateCost = 4, occupiedCost = null, inside = false } = {}) {
  const out = new Map([[key(u.x, u.y), { d: 0, prev: null, x: u.x, y: u.y }]]);
  const open = [[0, u.x, u.y]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = open.shift();
    if (out.get(key(x, y)).d < d) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (!walkableAt(nx, ny) || !stepOpen([x, y], [nx, ny])) continue;
      let cost = 1, gate = null;
      if (inside && !isInside(nx, ny)) continue;
      if (isInside(x, y) !== isInside(nx, ny)) {
        gate = gateBetween([x, y], [nx, ny]);
        if (!gate) continue;
        if (u.side === 'raid' && !gateOpen(raid, gate)) { if (!through) continue; cost += gateCost; }
      }
      const occ = unitAt(raid, nx, ny);
      if (occ && occ !== u) { if (occupiedCost === null) continue; cost += occupiedCost; }
      const nd = d + cost, k = key(nx, ny);
      if (!out.has(k) || out.get(k).d > nd) { out.set(k, { d: nd, prev: key(x, y), x: nx, y: ny, gate }); open.push([nd, nx, ny]); }
    }
  }
  return out;
}
const pathTo = (tree, k) => { const p = []; for (let n = tree.get(k); n && n.prev; n = tree.get(n.prev)) p.unshift([n.x, n.y]); return p; };

// --- the defenders' turn (the player's, or the bot's) ---------------------------------------------------------
// What defender k can do now: { moves: [{ x, y, path }], attacks: [raider k], arm: bool }.
export function options(raid, k, home) {
  const u = raid.units[k];
  if (!u || u.side !== 'def' || u.out || raid.phase !== 'defend' || u.acted) return { moves: [], attacks: [], arm: false };
  const moves = [];
  if (u.steps > 0) {
    const tree = paths(raid, u);
    for (const [k2, n] of tree) if (n.d > 0 && n.d <= u.steps) moves.push({ x: n.x, y: n.y, path: pathTo(tree, k2) });
  }
  const attacks = raid.units.filter((r) => r.side === 'raid' && active(r) && adjacent(u, r)).map((r) => r.k);
  const atDoor = ARMORY_FRONT.some(([x, y]) => x === u.x && y === u.y);
  return { moves, attacks, arm: !u.armed && atDoor && !!home };
}
// A defender's command: { type: 'move', k, x, y } | { type: 'attack', k, target } | { type: 'arm', k } |
// { type: 'wait', k }. Returns { ok, error?, events }. events: [{ type: 'move', k, path } | { type: 'hit', k, target,
// dmg, killed } | { type: 'miss', k, target } | { type: 'arm', k, card } ...].
export function command(raid, cmd, home) {
  const u = raid.units[cmd.k];
  if (raid.phase !== 'defend' || !u || u.side !== 'def' || u.out || u.acted) return { ok: false, error: 'not their turn', events: [] };
  const events = [];
  if (cmd.type === 'move') {
    const opt = options(raid, cmd.k, home).moves.find((m) => m.x === cmd.x && m.y === cmd.y);
    if (!opt) return { ok: false, error: 'out of reach', events };
    u.steps -= opt.path.length;
    u.x = cmd.x; u.y = cmd.y;
    events.push({ type: 'move', k: u.k, path: opt.path });
  } else if (cmd.type === 'attack') {
    const t = raid.units[cmd.target];
    if (!t || t.side !== 'raid' || !active(t) || !adjacent(u, t)) return { ok: false, error: 'not in reach', events };
    events.push(strike(raid, u, t));
    u.acted = true;
  } else if (cmd.type === 'arm') {
    if (!options(raid, cmd.k, home).arm) return { ok: false, error: 'arm at the Armory door', events };
    arm(raid, u, home);
    events.push({ type: 'arm', k: u.k, card: u.weapon ? cardName(u.weapon) : null });
    raid.lines.push(`${u.name} arms ${u.weapon ? `with the ${cardName(u.weapon)}` : 'with whatever is to hand'}.`);
    u.acted = true;
  } else if (cmd.type === 'wait') {
    u.acted = true;
  } else return { ok: false, error: 'unknown command', events };
  checkOver(raid);
  return { ok: true, events };
}
function strike(raid, u, t) {
  const roll = d6(raid) + d6(raid);
  const dark = litAt(raid, t.x, t.y) === false ? RAID_LIGHT.darkCover : 0;
  const drill = u.watch ? raid.syn?.watchHit ?? 0 : 0;   // Drill Sergeant: the Watch's hits
  const tough = Math.max(0, raiderToughness(raid, t) - (raid.syn?.toughLess ?? 0));   // Watch Commander SS
  const dmg = Math.max(0, roll + u.atk + weaponBonus(u.weapon) + drill - tough - dark);
  if (dmg <= 0) return { type: 'miss', k: u.k, target: t.k };
  t.hp -= dmg;
  const ev = { type: 'hit', k: u.k, target: t.k, dmg, killed: false };
  if (t.hp <= 0) {
    t.dead = true; ev.killed = true;
    const held = t.carrying && !t.carrying.empty;
    raid.lines.push(`${u.name} brings down the ${t.name}${held ? `, and the ${cardName(t.carrying)} is recovered` : ''}.`);
    if (t.carrying) { unreserve(raid, t.carrying); t.carrying = null; }
  }
  return ev;
}
// The defenders still to act this round.
export const waiting = (raid) => raid.units.filter((u) => u.side === 'def' && !u.out && !u.acted);

// The defenders' bot: plays every defender who hasn't acted. Returns events.
export function autoDefend(raid, home) {
  const events = [];
  for (const u of waiting(raid)) {
    if (raid.over) break;
    events.push(...botDefender(raid, u, home));
  }
  return events;
}
function botDefender(raid, u, home) {
  const events = [];
  const doIt = (cmd) => { const r = command(raid, cmd, home); events.push(...r.events); return r.ok; };
  const foes = raid.units.filter((r) => r.side === 'raid' && active(r));
  // Unarmed, and something to arm with: to the Armory's door.
  const canArm = !u.armed && (home.equipped?.[u.id] || available(raid, home).some(equippable));
  const near = foes.find((r) => adjacent(u, r));
  if (canArm && !near) {
    if (options(raid, u.k, home).arm) { doIt({ type: 'arm', k: u.k }); return events; }
    const tree = paths(raid, u);
    const goal = ARMORY_FRONT.map(([x, y]) => tree.get(key(x, y))).filter(Boolean).sort((a, b) => a.d - b.d)[0];
    if (goal) {
      const path = pathTo(tree, key(goal.x, goal.y));
      const step = path[Math.min(u.steps, path.length) - 1];
      if (step) doIt({ type: 'move', k: u.k, x: step[0], y: step[1] });
      if (options(raid, u.k, home).arm) { doIt({ type: 'arm', k: u.k }); return events; }
    }
  }
  // Hit the most urgent raider: a carrier, then one at the Armory, then one inside, then the nearest. The bots hold
  // the walls (they only go out after a thief).
  const prio = (r) => (r.carrying ? 0 : ARMORY_FRONT.some(([x, y]) => x === r.x && y === r.y) ? 1 : isInside(r.x, r.y) ? 2 : 3);
  const tree = paths(raid, u, { inside: isInside(u.x, u.y) && !foes.some((r) => r.carrying) });
  const reach = (r) => {
    let best = null;
    for (const [dx, dy] of DIRS) {
      const n = tree.get(key(r.x + dx, r.y + dy));
      // (a lit square beside it beats a dark one a step or so nearer: +2 Defense there)
      const score = (q) => q.d - (litAt(raid, q.x, q.y) ? 1.5 : 0);
      if (n && adjacent({ x: n.x, y: n.y }, r) && (!best || score(n) < score(best))) best = n;
    }
    return best;
  };
  const ranked = foes.map((r) => ({ r, n: reach(r) })).filter((x) => x.n)
    .sort((a, b) => (prio(a.r) - prio(b.r)) || (a.n.d - b.n.d) || (a.r.hp - b.r.hp));
  const target = near && prio(near) <= (ranked[0] ? prio(ranked[0].r) : 9) ? { r: near, n: { d: 0, x: u.x, y: u.y } } : ranked[0];
  if (target && target.n.d > 0) {
    const path = pathTo(tree, key(target.n.x, target.n.y));
    const step = path[Math.min(u.steps, path.length) - 1];
    if (step) doIt({ type: 'move', k: u.k, x: step[0], y: step[1] });
  }
  else if (!target && !near) {
    // Nothing in reach: guard the Armory's door (the next square free next to it).
    const spot = [...tree.values()].filter((n) => n.d > 0 && ARMORY_FRONT.some(([x, y]) => Math.abs(x - n.x) + Math.abs(y - n.y) <= 1))
      .sort((a, b) => (a.d - (litAt(raid, a.x, a.y) ? 3 : 0)) - (b.d - (litAt(raid, b.x, b.y) ? 3 : 0)))[0];   // (in the light if there is any)
    const here = ARMORY_FRONT.some(([x, y]) => Math.abs(x - u.x) + Math.abs(y - u.y) <= 1);
    if (spot && !here) {
      const path = pathTo(tree, key(spot.x, spot.y));
      const step = path[Math.min(u.steps, path.length) - 1];
      if (step) doIt({ type: 'move', k: u.k, x: step[0], y: step[1] });
    }
  }
  // (among equals, the one easiest to hurt where it stands now: a Shade caught in the light)
  const hit = raid.units.filter((r) => r.side === 'raid' && active(r) && adjacent(u, r))
    .sort((a, b) => prio(a) - prio(b) || raiderToughness(raid, a) - raiderToughness(raid, b) || a.hp - b.hp)[0];
  if (hit) doIt({ type: 'attack', k: u.k, target: hit.k });
  else if (!u.acted && !raid.over) doIt({ type: 'wait', k: u.k });
  return events;
}

// --- the raiders' turn -----------------------------------------------------------------------------------------
// Ends the defenders' turn: every raider acts, then a new round. Returns events.
export function endTurn(raid, home) {
  if (raid.phase !== 'defend' || raid.over) return [];
  raid.phase = 'raid';
  const events = [];
  // Watch Commander: the raiders lose their first round at the gates.
  const held = raid.round === 1 && raid.syn?.firstRound;
  if (held) raid.lines.push('Watch Commander: the raiders hesitate at the gates for a round.');
  for (const r of raid.units) {
    if (raid.over || held) break;
    if (r.side === 'raid' && active(r)) events.push(...raiderTurn(raid, r, home));
    checkOver(raid);
  }
  if (!raid.over) {
    raid.round++;
    if (raid.round > RAID.maxRounds) finish(raid, 'time');
    else startRound(raid);
  }
  return events;
}
function startRound(raid) {
  raid.phase = 'defend';
  for (const u of raid.units) if (u.side === 'def') { u.steps = u.out ? 0 : u.moves + (litAt(raid, u.x, u.y) ? RAID_LIGHT.moves : 0); u.acted = u.out; }
}
function raiderTurn(raid, r, home) {
  const events = [];
  const defsNext = () => raid.units.filter((d) => d.side === 'def' && active(d) && adjacent(r, d));
  // Carrying: run for the nearest way out.
  if (r.carrying) {
    if (!isInside(r.x, r.y)) { escape(raid, r); events.push({ type: 'escape', k: r.k }); return events; }
    const tree = paths(raid, r);
    const exit = [...tree.values()].filter((n) => !isInside(n.x, n.y)).sort((a, b) => a.d - b.d)[0];
    if (exit) {
      const path = pathTo(tree, key(exit.x, exit.y)).slice(0, r.moves);
      if (path.length) { [r.x, r.y] = path[path.length - 1]; events.push({ type: 'move', k: r.k, path }); }
      if (!isInside(r.x, r.y)) { escape(raid, r); events.push({ type: 'escape', k: r.k }); }
      return events;
    }
    // Hemmed in: fight its way out.
    const d = defsNext()[0];
    if (d) events.push(maul(raid, r, d));
    return events;
  }
  // A defender next to it: sometimes it turns on them.
  const close = defsNext();
  if (close.length && rnd(raid) < RAID.attackChance) { events.push(maul(raid, r, close[Math.floor(rnd(raid) * close.length)])); return events; }
  // To the Armory's door (planning through shut gates and round the defenders in the way).
  const atDoor = () => ARMORY_FRONT.some(([x, y]) => x === r.x && y === r.y);
  if (!atDoor()) {
    const tree = paths(raid, r, { through: true, occupiedCost: 3 });
    const goal = ARMORY_FRONT.map(([x, y]) => tree.get(key(x, y))).filter(Boolean).sort((a, b) => a.d - b.d)[0]
      ?? [...tree.values()].sort((a, b) => dist(a, ARMORY_FRONT[1]) - dist(b, ARMORY_FRONT[1]))[0];
    const path = goal ? pathTo(tree, key(goal.x, goal.y)) : [];
    const walked = [];
    let blocked = null;
    for (const step of path) {
      if (walked.length >= r.moves) break;
      const from = walked.length ? walked[walked.length - 1] : [r.x, r.y];
      const occ = unitAt(raid, step[0], step[1]);
      if (occ) { blocked = occ; break; }
      if (!canStep(raid, r, from, step)) { blocked = gateBetween(from, step); break; }
      walked.push(step);
    }
    if (walked.length) { [r.x, r.y] = walked[walked.length - 1]; events.push({ type: 'move', k: r.k, path: walked }); }
    if (blocked && blocked.side === 'def') { events.push(maul(raid, r, blocked)); return events; }
    if (blocked && blocked.in) {
      // A shut gate: batter it.
      const blow = roll(raid, r.dice);
      raid.gates[blocked.id] = Math.max(0, raid.gates[blocked.id] - blow);
      events.push({ type: 'bash', k: r.k, gate: blocked.id, blow, broken: raid.gates[blocked.id] <= 0 });
      if (raid.gates[blocked.id] <= 0) raid.lines.push(`The ${r.name} breaks through the ${blocked.id} gate.`);
      return events;
    }
    if (!atDoor()) { const d = defsNext()[0]; if (d) events.push(maul(raid, r, d)); return events; }
  }
  // At the door: break it, or (broken) grab the best piece and turn to run.
  if (raid.door > 0) {
    const blow = roll(raid, r.dice);
    raid.door = Math.max(0, raid.door - blow);
    events.push({ type: 'bash', k: r.k, gate: 'armory', blow, broken: raid.door <= 0 });
    if (raid.door <= 0) raid.lines.push(`The ${r.name} smashes into the Armory.`);
    return events;
  }
  const best = available(raid, home).sort((a, b) => gearScore(b) - gearScore(a))[0];
  if (best) { r.carrying = reserve(raid, best); raid.lines.push(`The ${r.name} grabs the ${cardName(r.carrying)} and runs.`); events.push({ type: 'grab', k: r.k, card: cardName(r.carrying) }); }
  else { r.carrying = { empty: true }; events.push({ type: 'grab', k: r.k, card: null }); }
  return events;
}
const dist = (n, [x, y]) => Math.abs(n.x - x) + Math.abs(n.y - y);
const roll = (raid, n) => Array.from({ length: n }, () => d6(raid)).reduce((a, b) => a + b, 0);
function maul(raid, r, d) {
  const blow = roll(raid, r.dice);
  const lit = litAt(raid, d.x, d.y) || (raid.round <= 2 && raid.syn?.litFirst);   // (Watch Commander S: as if lit, rounds 1-2)
  if (blow < 4 + r.dice + (lit ? RAID_LIGHT.defense : 0)) return { type: 'miss', k: r.k, target: d.k };
  d.hurt++;
  const ev = { type: 'hit', k: r.k, target: d.k, dmg: 1, killed: false };
  if (d.start + d.hurt >= DEATHS_DOOR) { d.out = true; ev.killed = true; raid.lines.push(`${d.name} is knocked unconscious by the ${r.name}.`); }
  return ev;
}
function escape(raid, r) {
  r.gone = true;
  if (r.carrying && !r.carrying.empty) { raid.stolen.push(r.carrying); raid.lines.push(`The ${r.name} escapes with the ${cardName(r.carrying)}.`); }
  else raid.lines.push(`The ${r.name} escapes empty-handed.`);
}

// --- the end -------------------------------------------------------------------------------------------------
function checkOver(raid) {
  if (raid.over) return;
  const foes = raid.units.filter((u) => u.side === 'raid');
  const defs = raid.units.filter((u) => u.side === 'def');
  if (foes.every((f) => !active(f))) finish(raid, foes.every((f) => f.dead) ? 'won' : 'partial');
  else if (!defs.some(active)) finish(raid, 'lost');
}
function finish(raid, how) {
  const foes = raid.units.filter((u) => u.side === 'raid' && active(u));
  if (how === 'time') {
    // Out of time: those inside run with what they hold.
    for (const f of foes) { if (f.carrying && !f.carrying.empty) raid.stolen.push(f.carrying); f.gone = true; }
    raid.lines.push('Dawn comes up grey; the last raiders slink away.');
    how = 'partial';
  }
  raid.over = how;
  raid.phase = 'over';
}
// Run the whole raid with bots on both sides (the default for headless play).
export function autoRaid(raid, home) {
  while (!raid.over) { autoDefend(raid, home); if (!raid.over) endTurn(raid, home); }
  return raid;
}

// Settle a finished raid into the profile (characters: the defenders' roster entries by id). Returns the report:
// { raiders, outcome, rounds, stolen, obolsLost, loot, damaged, unconscious, died, lines }.
export function settleRaid(profile, raid, characters) {
  const home = profile.home;
  const lines = [...raid.lines];
  const defs = raid.units.filter((u) => u.side === 'def');
  const foes = raid.units.filter((u) => u.side === 'raid');
  let outcome = raid.over ?? 'partial';
  // Every defender down: the rest of the raiders loot freely.
  const stolenCards = raid.stolen.map(({ key: k, ...card }) => ({ k, card }));
  if (outcome === 'lost') {
    for (const f of foes) {
      if (!active(f)) continue;
      if (f.carrying && !f.carrying.empty) { stolenCards.push({ k: f.carrying.key, card: (({ key: _k, ...c }) => c)(f.carrying) }); continue; }
      const best = available(raid, home).sort((a, b) => gearScore(b) - gearScore(a))[0];
      if (best) { const c = reserve(raid, best); stolenCards.push({ k: c.key, card: (({ key: _k, ...x }) => x)(c) }); }
    }
  }
  if (outcome === 'partial') stolenCards.splice(INCURSION.stealCap);
  const stolen = [];
  for (const { k } of stolenCards) { const c = takeCard(home, k); if (c) stolen.push(c); }
  // Injuries.
  for (const u of defs) {
    const c = characters.find((x) => x.id === u.id);
    if (!c || !u.hurt) continue;
    c.injuries = { P: 0, M: 0, S: 0, ...(c.injuries ?? {}) };
    c.injuries.P = Math.min(DEATHS_DOOR, c.injuries.P + u.hurt);
  }
  const killed = foes.filter((f) => f.dead).length;
  const report = { raiders: [...raid.party], outcome, rounds: raid.round, stolen, obolsLost: 0, loot: { obols: 0, scrap: 0 }, damaged: null,
    unconscious: defs.filter((u) => u.out).map((u) => u.id), died: [], lines, board: true };
  const r = () => rnd(raid);
  if (outcome === 'won') {
    const [lo, hi] = INCURSION.lootObols;
    report.loot = { obols: Math.min(hi, lo + raid.party.length), scrap: killed * 2 };
    profile.obols += report.loot.obols; profile.scrap = (profile.scrap ?? 0) + report.loot.scrap;
    lines.push(`The base holds! Loot from the raiders: ${report.loot.obols} Obols and ${report.loot.scrap} Scrap.`);
  } else if (outcome === 'partial') {
    lines.push(`The raiders are driven off${stolen.length ? `, but they got away with ${stolen.map(cardName).join(', ')}` : ''}.`);
  } else {
    report.obolsLost = Math.floor(profile.obols * INCURSION.obolShare);
    profile.obols -= report.obolsLost;
    const targets = STATION_IDS.filter((id) => STATIONS[id].staffed && working(home, id));
    if (targets.length) { report.damaged = targets[Math.floor(r() * targets.length)]; home.stations[report.damaged].damaged = true; }
    lines.push(`The base falls. ${stolen.length ? `Stolen: ${stolen.map(cardName).join(', ')}. ` : ''}${report.obolsLost ? `${report.obolsLost} Obols taken. ` : ''}${report.damaged ? `The ${STATIONS[report.damaged].name} is damaged (offline until repaired).` : ''}`.trim());
    for (const u of defs) {
      const c = characters.find((x) => x.id === u.id);
      if (c && r() < RAID.deathChance) { c.down = { game: null, monster: 'Incursion', at: new Date().toISOString() }; report.died.push(c.id); lines.push(`${c.name} doesn't wake up.`); }
    }
  }
  // The unconscious wake after it, carrying their injuries (at Death's Door, eased to just short of it).
  for (const u of defs) {
    const c = characters.find((x) => x.id === u.id);
    if (c && u.out && !c.down && c.injuries?.P >= DEATHS_DOOR) c.injuries.P = DEATHS_DOOR - 1;
  }
  home.sinceIncursion = 0;
  home.incursions = (home.incursions ?? 0) + 1;
  return report;
}
