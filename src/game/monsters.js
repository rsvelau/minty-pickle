// Monsters: the framework for adding them.
//
// A monster is plain data in game state:
//   { id, kind, pos, prev, revealed }
// and a definition in MONSTERS (below) giving its rules:
//   label, note        shown in Game settings
//   speed              cells it may move per monster turn
//   spawn(ctx)         -> cell index where it appears at midnight
//   act(ctx, monster)  -> a plan: { path: [cells...], attack: seat | null, say?: text }
//                         path = the cells it walks through, in order (each
//                         must be one legal step from the last; the rules
//                         check and stop at the first bad one). attack = the
//                         seat of a player in its cell or next to it.
//   onAttack(ctx, monster, player)  optional: what an attack does (wounds,
//                         dropped items...). Without it an attack is logged
//                         and animated only.
//   look               which 3D model the view uses (see play.js monsterLooks)
//
// Monsters act once at the end of every turn (after the last player moves)
// from midnight on. Everything is decided here, in the rules, using the
// game's seeded random numbers (ctx.random), so a server can run monsters
// for everyone. The view only animates the events:
//   { type: 'monsterSpawn', id, kind, cell }
//   { type: 'monsterStep',  id, from, to }
//   { type: 'monsterAttack', id, seat, cell }
//
// Helpers for writing AI are exported below: distances and paths over the
// board's movement rules, the nearest player, light levels.
import { crowdOf, hide, hiddenTurn } from './aswang.js';
import { plantGrove } from './yaksha.js';
import { riseAhool } from './ahool.js';
import { standLegs } from './manananggal.js';
import { isIllusion, regenerate } from './rakshasa.js';
import { cellLabel } from '../core/state.js';
import { MONSTER_BY_ID } from './cards/monsters.js';
import { declareIntent, executeIntent, setupVictims, fourPlayers, riseOnRoof } from './monsterTurn.js';
import { marks, cartRises } from './ankou.js';
import { outdoorsBy } from './barghestPack.js';
import { isErlking, placeChild } from './erlking.js';
import { isNach, markKin } from './nachzehrer.js';
import { alive } from './combat.js';
import { armMonster } from './equipmentPlay.js';
import { twinsRoundEnd } from './twinShades.js';
import { nightFalls, longDarkOf } from './longDark.js';
import { isUmbra } from './umbra.js';
import { riseInWall, kageCheck } from './kage.js';
import { isCoach, driven, theDriver, freeBeside } from './deathCoach.js';

// --- AI helpers ---------------------------------------------------------------

// Breadth-first distances from a cell over legal steps (walls, windows and
// locked doors block; monsters don't carry keys). Returns { dist, path(i) }.
export function reach(board, from) {
  const { x, y } = board.grid.coords(from);
  return board.grid.moveField(x, y, { keys: false });
}

// The nearest player by walking distance: { player, dist, path } or null.
export function nearestPlayer(ctx, from) {
  const field = reach(ctx.board, from);
  let best = null;
  for (const pl of ctx.state.players.filter((p) => !p.dead)) {
    const d = field.dist[pl.pos];
    if (d < 0) continue;
    if (!best || d < best.dist || (d === best.dist && ctx.random() < 0.5)) best = { player: pl, dist: d, path: field.path(pl.pos) };
  }
  return best;
}

// Players in a cell or orthogonally next to it (and reachable in one step).
export function playersInReach(ctx, cell) {
  const field = reach(ctx.board, cell);
  return ctx.state.players.filter((pl) => !pl.dead && (pl.pos === cell || field.dist[pl.pos] === 1));
}

export const lightAt = (ctx, cell) => ctx.board.light[cell] ?? 0;

// A walkable cell as far as possible (by walking) from every player.
export function farthestFromPlayers(ctx) {
  const n = ctx.board.grid.cells.length;
  const minDist = new Int32Array(n).fill(1 << 30);
  for (const pl of ctx.state.players) {
    const f = reach(ctx.board, pl.pos);
    for (let i = 0; i < n; i++) if (f.dist[i] >= 0) minDist[i] = Math.min(minDist[i], f.dist[i]);
  }
  let best = -1, bestD = -1;
  for (let i = 0; i < n; i++) {
    if (minDist[i] === 1 << 30) continue;
    if (minDist[i] > bestD || (minDist[i] === bestD && ctx.random() < 0.3)) { best = i; bestD = minDist[i]; }
  }
  return best;
}

// --- monster definitions --------------------------------------------------------

export const MONSTERS = {
  // A test monster to exercise the framework: it appears as far from the
  // players as it can, stalks the nearest one through the dark, won't step
  // into a well-lit cell, and lunges at anyone it reaches.
  stalker: {
    label: 'Test stalker',
    note: 'Framework test: hunts the nearest player through the dark and lunges when it reaches them.',
    speed: 3,
    look: 'shade',
    spawn: (ctx) => farthestFromPlayers(ctx),
    act(ctx, monster) {
      const target = nearestPlayer(ctx, monster.pos);
      if (!target) return { path: [], attack: null };
      const path = [];
      // path(target) starts at the monster's own cell.
      for (const cell of target.path.slice(1, 1 + this.speed)) {
        if (cell === target.player.pos) break;          // stop next to them
        if (lightAt(ctx, cell) >= 0.5) break;           // afraid of the light
        path.push(cell);
      }
      const end = path.length ? path[path.length - 1] : monster.pos;
      const victims = playersInReach(ctx, end);
      return { path, attack: victims.length ? victims[Math.floor(ctx.random() * victims.length)].seat : null };
    },
  },
};

// The rules for a monster kind: a MONSTERS entry, or (for the card monsters,
// until their own abilities are written) the stalker's hunting behaviour under
// the card's name, appearing at the mystery's spawn cell.
export function monsterDef(kind) {
  if (MONSTERS[kind]) return MONSTERS[kind];
  const card = MONSTER_BY_ID[kind];
  if (!card) return null;
  return { ...MONSTERS.stalker, label: card.name, note: card.note, look: 'shade',
    spawn: (ctx) => (ctx.state.mystery?.spawnCell >= 0 ? ctx.state.mystery.spawnCell : farthestFromPlayers(ctx)) };
}

// --- called by the rules -----------------------------------------------------------

function context(state, board, random, log) {
  return { state, board, random: () => random(state), randInt: (s, n) => Math.floor(random(s) * n), log };
}
const label = (board, i) => { const { x, y } = board.grid.coords(i); return cellLabel(x, y); };

// Bring in the configured monster at midnight (once).
export function spawnMonsters(state, board, events, random, log) {
  const kind = state.config.monster === 'mystery' ? state.mystery?.monster : state.config.monster;
  const def = monsterDef(kind);
  if (!def || state.monsters.some((m) => !m.minion)) return;   // (summoned minions, minions.js, don't count)
  const ctx = context(state, board, random);
  const cell = def.spawn(ctx);
  if (cell < 0) return;
  const monster = { id: `m${1 + Math.max(0, ...state.monsters.map((m) => Number(String(m.id).replace(/\D/g, '')) || 0))}`, kind, pos: cell, prev: -1, revealed: true };
  armMonster(monster); // health, toughness, weakness track (equipmentPlay.js)
  // With 4 investigators some monsters have more health (cards/monsters.js fourPlayers).
  const big = fourPlayers(state, MONSTER_BY_ID[kind]);
  if (big.hp && monster.hp !== null) monster.hp = monster.maxHp = big.hp;
  // The Adze played solo: the cocoon has no toughness at all.
  if (kind === 'adze' && (state.config.players ?? state.players.length) === 1) monster.tough = 0;
  // The Banshee rises onto the rooftop over her Lair (monsterTurn.js riseOnRoof).
  const roof = riseOnRoof(state, board, monster);
  if (marks(kind)) monster.pos = cartRises(board, cell);   // the Ankou's cart sets out from the street by its Lair
  else if (MONSTER_BY_ID[kind]?.outdoorsOnly) monster.pos = outdoorsBy(board, cell);   // the Barghests: out of doors, by the Lair
  riseInWall(state, board, monster);   // Kage-onna: in the wall of the building nearest her Lair (kage.js)
  standLegs(monster, cell);   // the Manananggal's legs stay standing at her Lair (manananggal.js)
  // The Aswang (aswang.js): no monster appears; it is one of the Strangers waiting in the town.
  const crowd = crowdOf(kind);
  if (crowd) {
    const cx = context(state, board, random, log);
    if (hide(state, board, monster, crowd.strangers - 1, (n) => cx.randInt(state, n), cx, events)) return;
  }
  state.monsters.unshift(monster);   // first: the hunted monster (minions risen before midnight come after it)
  plantGrove(state, board, monster);   // the Corrupted Yaksha: its grove at its Lair (yaksha.js)
  riseAhool(monster);   // the Ahool: aloft, circling first (ahool.js)
  log(state, roof ? `Something rises onto the rooftop at ${label(board, monster.pos)}.` : `Something stirs at ${label(board, monster.pos)}.`);
  events.push({ type: 'monsterSpawn', id: monster.id, kind: monster.kind, cell: monster.pos });
  if (isNach(monster)) { const cx = context(state, board, random, log); markKin(state, monster, (n) => cx.randInt(state, n), log); }   // the Nachzehrer: its Kin, by lot (nachzehrer.js)
  if (isErlking(monster)) placeChild(state, board, monster, context(state, board, random, log), events);   // the Erlking: the Child appears (erlking.js)
  // Card monsters declare their first action straight away.
  if (MONSTER_BY_ID[kind]?.actsBy === 'swarm') {
    setupVictims(state, board, monster, context(state, board, random, log), events);
    monster.gathering = true;              // a round's warning: its swarms set out next turn
  }
  if (MONSTER_BY_ID[kind]) declareIntent(state, board, monster, context(state, board, random, log), events);
  spawnPack(state, board, monster, events, random, log);
  // The Long Dark: the first quarter goes dark as it rises, and one of its family is there with it (longDark.js).
  if (longDarkOf(kind)?.atRise) for (const m of nightFalls(state, board, context(state, board, random, log), events)) declareIntent(state, board, m, context(state, board, random, () => {}), events);
}

// A test hook (config.pack, 2026-12-06: the "Pack of Barghests" hypothesis): `pack` more of the same monster, each on
// the nearest road space to the first that is at least 2 spaces from the others.
// A card's own pack (the Barghest packs: card.pack = { kind, count }) comes the same way.
function spawnPack(state, board, first, events, random, log) {
  const card = MONSTER_BY_ID[first.kind];
  const n = card?.pack?.count ?? (state.config.pack | 0);
  const kind = card?.pack?.kind ?? first.kind;
  if (n <= 0 || !card) return;
  const g = board.grid;
  const d = (a, b) => { const p = g.coords(a), q = g.coords(b); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y); };
  const taken = [first.pos];
  const roads = g.cells.map((c, i) => (c.sub === 'street' && c.walkable !== false ? i : -1)).filter((i) => i >= 0)
    .sort((a, b) => d(a, first.pos) - d(b, first.pos) || a - b);
  for (let k = 0; k < n; k++) {
    const cell = roads.find((i) => taken.every((t) => d(i, t) >= 2));
    if (cell === undefined) return;
    taken.push(cell);
    const m = { id: `m${1 + Math.max(0, ...state.monsters.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0))}`, kind, pos: cell, prev: -1, revealed: true, packOf: first.id };
    armMonster(m);
    const big = fourPlayers(state, MONSTER_BY_ID[kind]);   // (with 4 investigators, as the first)
    if (big.hp && m.hp !== null) m.hp = m.maxHp = big.hp;
    if (!card.pack) for (const name of state.config.packDisabled ?? []) m.disabled[name] = 'perm';   // (a test: abilities only the first has)
    state.monsters.push(m);
    log(state, `Another stirs at ${label(board, cell)}.`);
    events.push({ type: 'monsterSpawn', id: m.id, kind: m.kind, cell });
    declareIntent(state, board, m, context(state, board, random, log), events);
  }
}

// The Death Coach after its turn (deathCoach.js): a Driven Coach carries its Driver along; a Driver killed re-forms.
function coachAfter(state, board, coach, ctx, events) {
  const was = coach.drivenNow;
  coach.drivenNow = false;
  if (!state.monsters.includes(coach)) return;
  const d = theDriver(state);
  if (was && d && d.pos >= 0) {
    const cell = freeBeside(state, board, coach.pos, d.pos);
    if (cell >= 0 && cell !== d.pos) { d.pos = cell; events.push({ type: 'monsterTeleport', id: d.id, to: cell }); }
  }
  if (coach.driverAway && !d && alive(state).length) {
    const cell = freeBeside(state, board, coach.pos);
    if (cell < 0) return;
    coach.driverAway = false;
    const kind = MONSTER_BY_ID[coach.kind].pack?.kind;
    if (!kind) return;
    const m = { id: `m${1 + Math.max(0, ...state.monsters.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0))}`, kind, pos: cell, prev: -1, revealed: true, packOf: coach.id };
    armMonster(m);
    state.monsters.push(m);
    ctx.log(state, `Out of the carriage's dark a new ${MONSTER_BY_ID[kind].name} climbs down at ${label(board, cell)}.`);
    events.push({ type: 'monsterSpawn', id: m.id, kind, cell });
    declareIntent(state, board, m, ctx, events);
  }
}

// A summoned minion's turn (minions.js): its action and its next roll, told in one line.
function minionTurn(state, board, monster, ctx, events) {
  const said = [];
  const quiet = { ...ctx, log: (_s, text) => { if (text) said.push(String(text)); } };
  const from = events.length;
  executeIntent(state, board, monster, quiet, events);
  if (alive(state).length && state.monsters.includes(monster)) declareIntent(state, board, monster, quiet, events);
  for (let k = from; k < events.length; k++) events[k].minion = true;   // the view: no camera pans for these
  // The action's lines, without the next roll's (the danger marks show that).
  const name = MONSTER_BY_ID[monster.kind].name;
  const acts = said.filter((t, k) => !t.startsWith(`The ${name} rolls`) && t !== said[k - 1]);   // (a repeat said once)
  ctx.log(state, acts.length ? acts.join(' ') : `The ${name} bides its time.`);
}

// Every monster takes its turn.
export function monstersAct(state, board, events, random, log) {
  const ctx = context(state, board, random, log);
  // (A snapshot: a Lesser Rakshasa's clones come and go during its turn.)
  for (const monster of [...state.monsters]) {
    if (!state.monsters.includes(monster)) continue;
    // Summoned minions (minions.js): a short beat, one log line each.
    if (monster.minion && MONSTER_BY_ID[monster.kind]) { minionTurn(state, board, monster, ctx, events); continue; }
    // Card monsters: carry out the declared action, then declare the next.
    if (MONSTER_BY_ID[monster.kind]) {
      const coach = isCoach(monster) && !monster.minion;
      if (coach) monster.drivenNow = driven(state, board, monster);   // Driven (deathCoach.js): the Driver beside it as it acts
      if (isUmbra(monster)) monster.moving = true;   // a light it walks into works through the next round (umbra.js)
      executeIntent(state, board, monster, ctx, events);
      delete monster.moving;
      if (coach) coachAfter(state, board, monster, ctx, events);
      // Lesser Rakshasa: what it took from anything it isn't weak to, it regenerates (up to 8).
      if (!isIllusion(state, monster) && state.monsters.includes(monster)) regenerate(state, monster, ctx, events);
      if (alive(state).length && state.monsters.includes(monster)) declareIntent(state, board, monster, ctx, events);
      continue;
    }
    const def = monsterDef(monster.kind);
    if (!def) continue;
    const plan = def.act(ctx, monster) ?? {};
    // Walk the planned path, checking every step against the board.
    let moved = 0;
    for (const cell of (plan.path ?? []).slice(0, def.speed ?? 1)) {
      const a = board.grid.coords(monster.pos), b = board.grid.coords(cell);
      const dx = b.x - a.x, dy = b.y - a.y;
      if (Math.abs(dx) + Math.abs(dy) !== 1 || !board.grid.canStep(a.x, a.y, dx, dy)) break;
      events.push({ type: 'monsterStep', id: monster.id, from: monster.pos, to: cell });
      monster.prev = monster.pos;
      monster.pos = cell;
      moved++;
    }
    if (moved) log(state, `The ${def.label.toLowerCase()} moves to ${label(board, monster.pos)}.`);
    const victim = state.players.find((pl) => pl.seat === plan.attack);
    if (victim && playersInReach(ctx, monster.pos).includes(victim)) {
      log(state, plan.say ?? `The ${def.label.toLowerCase()} lunges at ${victim.name}!`);
      events.push({ type: 'monsterAttack', id: monster.id, seat: victim.seat, cell: victim.pos });
      def.onAttack?.(ctx, monster, victim);
    }
  }
  // Clones summoned this turn: they take the real one's declared actions.
  for (const m of state.monsters) if (isIllusion(state, m) && !m.intents && alive(state).length) declareIntent(state, board, m, ctx, events);
  // The Aswang, hidden among the Strangers (aswang.js): it turns on whoever leads it, or it feeds.
  if (alive(state).length) hiddenTurn(state, board, ctx, events);
  // The Twin Shades, the round over (twinShades.js): the dark mends them, or the fallen one comes back.
  if (alive(state).length) { const back = twinsRoundEnd(state, board, ctx, events); if (back) declareIntent(state, board, back, ctx, events); }
  // Kage-onna, the round over (kage.js): a light still burning in her house, or two of the team inside it.
  if (alive(state).length) kageCheck(state, board, log, events, { roundEnd: true });
  // The Long Dark, the round over (longDark.js): another quarter goes dark, and what it holds comes out (told in one line each).
  if (alive(state).length) for (const m of nightFalls(state, board, ctx, events)) declareIntent(state, board, m, { ...ctx, log: () => {} }, events);
}
