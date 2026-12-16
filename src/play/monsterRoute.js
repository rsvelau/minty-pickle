// The monster's declared turn, drawn on the board (designer, 2026-12-03; like the Adze's flight lines,
// swarmGuide.js). A game setting ("Monster's route", gameConfig.monsterRoute) turns it on and off.
//
//   route     from where it stands, a line along the spaces each declared action walks, in order: the first
//             action brightest. Where an action ends: a ring with the action's number. A teleport: a dotted line
//             and a ring where it lands.
//   strikes   where it will try to do damage: a pulsing ring on each investigator it would hit, in the attack's
//             colour (Physical red, Mental blue, Spiritual green), a line from where it strikes from (solid for a
//             melee blow, dotted for a ranged or area one), and a label: the action's number and name, and
//             "melee" (a melee blow sets off a trap on that space), "ranged" or "area".
//
// It reads the declared actions (monsterTurn.js previewRoute: the same prediction as the danger list), so it
// shows what happens if nobody changes anything first. Drawn over the scenery. play.js calls sync() after every
// update and tick() every frame.
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { previewRoute } from '../game/monsterTurn.js';
import { ATTACK_TYPES } from '../game/cards/evidence.js';

const ROUTE_COLOURS = ['#ffe08a', '#ffbf5a', '#ff9a3a', '#ff7a2a', '#ff5a2a'];
const LIFT = 0.055;
const LABEL = 0.16;   // a label 600 canvas pixels wide: this share of the view's height
const HOW = { melee: '🗡', area: '◎', ranged: '🎯' };

export function createMonsterRoute({ group, centreOf, board, getState, isShown, enabled, close = () => false }) {
  const root = new THREE.Group();
  root.name = 'monsterRoute';
  group.add(root);
  const mats = new Map();
  const mat = (colour, opacity) => {
    const k = `${colour}|${opacity}`;
    if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, depthTest: false, fog: false }));
    return mats.get(k);
  };
  const noRay = (o) => { o.raycast = () => {}; o.renderOrder = 7; return o; };
  const dotGeo = new THREE.CircleGeometry(0.07, 12).rotateX(-Math.PI / 2);
  const segGeo = new THREE.BoxGeometry(1, 0.02, 0.08);
  const endGeo = new THREE.RingGeometry(0.17, 0.24, 28).rotateX(-Math.PI / 2);
  const hitGeo = new THREE.RingGeometry(0.3, 0.38, 32).rotateX(-Math.PI / 2);
  const at = (i) => { const p = centreOf(i); return new THREE.Vector3(p.x, p.y + LIFT, p.z); };
  // The Shoulder camera (designer, 2026-12-14): drawn much slimmer, the rings smaller and the labels about half size
  // (the board view is unchanged). k is set from close() at each build.
  let k = { line: 1, ring: 1, label: 1 };
  const CLOSE = { line: 0.35, ring: 0.55, label: 0.5 };

  // A label on the board, the same size on screen however far away: lines of [text, colour] (widest sets the width).
  const labels = [];
  function label(lines, border, pos, lift = m(1.6), size = 1) {
    const font = '700 44px system-ui, -apple-system, "Segoe UI", sans-serif';
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = font;
    const w = Math.ceil(Math.max(...lines.map(([t]) => probe.measureText(t).width)) + 60);
    const h = 30 + lines.length * 56;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const x = canvas.getContext('2d');
    x.fillStyle = 'rgba(12, 14, 20, 0.88)';
    x.strokeStyle = border; x.lineWidth = 7;
    x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 24); x.fill(); x.stroke();
    x.font = font; x.textAlign = 'left'; x.textBaseline = 'middle';
    lines.forEach(([t, c], k) => { x.fillStyle = c; x.fillText(t, 30, 15 + 28 + k * 56); });
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false, sizeAttenuation: false }));
    sp.raycast = () => {};
    sp.renderOrder = 26;
    sp.center.set(0.5, 0);
    const px = (LABEL / 600) * size * k.label;   // screen size per canvas pixel
    sp.scale.set(w * px, h * px, 1);
    sp.position.copy(pos).add(new THREE.Vector3(0, lift, 0));
    labels.push(sp);
    return sp;
  }
  // A number in a small disc (where an action ends).
  const numberTag = (n, colour, pos) => label([[`${n}`, colour]], colour, pos, m(0.5), 0.8);
  function segment(a, b, colour, opacity, parent) {
    const s = noRay(new THREE.Mesh(segGeo, mat(colour, opacity)));
    s.position.copy(a).lerp(b, 0.5);
    s.scale.set(a.distanceTo(b), 1, k.line);
    s.lookAt(b.x, s.position.y, b.z); s.rotateY(Math.PI / 2);
    parent.add(s);
  }
  function dotted(a, b, colour, opacity, parent) {
    const n2 = Math.max(2, Math.round(a.distanceTo(b) / (0.22 * Math.max(0.5, k.line))));
    for (let j = 1; j < n2; j++) { const d = noRay(new THREE.Mesh(dotGeo, mat(colour, opacity))); d.position.copy(a).lerp(b, j / n2); d.scale.setScalar(k.line); parent.add(d); }
  }

  let drawn = new THREE.Group(); root.add(drawn);
  let sig = '';
  const pulsing = [];
  function clear() {
    root.remove(drawn);
    for (const s of labels) { s.material.map.dispose(); s.material.dispose(); }
    labels.length = 0;
    pulsing.length = 0;
    drawn = new THREE.Group();
    root.add(drawn);
  }
  function build(plans) {
    clear();
    k = close() ? CLOSE : { line: 1, ring: 1, label: 1 };
    const hits = new Map();   // cell -> the strikes there
    for (const { monster, route } of plans) {
      let n = 0;
      for (const act of route) {
        n++;
        const colour = ROUTE_COLOURS[Math.min(n - 1, ROUTE_COLOURS.length - 1)];
        let prev = act.from;
        let moved = false;
        for (const st of act.steps) {
          if (typeof st === 'object' && st.teleport !== undefined) {
            dotted(at(prev), at(st.teleport), colour, 0.9, drawn);
            prev = st.teleport; moved = true;
            continue;
          }
          segment(at(prev), at(st), colour, 0.85, drawn);
          prev = st; moved = true;
        }
        if (moved) {
          const end = noRay(new THREE.Mesh(endGeo, mat(colour, 0.95)));
          end.position.copy(at(act.to));
          end.scale.setScalar(k.ring);
          drawn.add(end);
          drawn.add(numberTag(n, colour, at(act.to)));
        }
        // A strafe along a whole row (the Sluagh's Westward Sweep): a band from the west edge to the east.
        if (act.row !== undefined) {
          const t = ATTACK_TYPES[act.type] ?? ATTACK_TYPES.P;
          const g = board.grid;
          const west = at(g.index(0, act.row)), east = at(g.index(g.cols - 1, act.row));
          segment(west.clone().add(new THREE.Vector3(-0.5, 0, 0)), east, t.colour, 0.45, drawn);
          dotted(west, east, t.colour, 0.9, drawn);
          drawn.add(label([[`${n} ◎ ${act.name}: row ${act.row + 1}`, t.soft]], t.colour, west, m(1.3), 0.9));   // (Westward Sweep; the Nachzehrer's Bell)
        }
        for (const hit of act.strikes) {
          const t = ATTACK_TYPES[act.type] ?? ATTACK_TYPES.P;
          if (hit.cell !== act.to) (hit.melee ? segment : dotted)(at(act.to), at(hit.cell), t.colour, 0.9, drawn);
          const how = hit.melee ? 'melee' : hit.area ? 'area' : 'ranged';
          (hits.get(hit.cell) ?? hits.set(hit.cell, []).get(hit.cell)).push({ n, name: act.name, how, t });
        }
      }
      // Above the monster: its actions in order, and what each does ("2 Vicious Pursuit 🗡 Susan").
      const lines = route.map((act, k) => {
        const t = ATTACK_TYPES[act.type] ?? ATTACK_TYPES.P;
        const who = act.strikes.map((h) => `${HOW[h.melee ? 'melee' : h.area ? 'area' : 'ranged']} ${getState().players[h.seat]?.name ?? ''}`).join(' ');
        return [`${k + 1}  ${act.name}${who ? `  ${who}` : act.steps.length ? '  (moves)' : ''}`, act.strikes.length ? t.soft : '#d8d2c4'];
      });
      drawn.add(label(lines, '#ffbf5a', at(monster.pos), m(2.6), 0.9));
    }
    // One ring and one label for each space it strikes: every action that strikes there ("⚔ 2, 3: Vicious Pursuit").
    for (const [cell, list] of hits) {
      const t = list[0].t;
      const ring = noRay(new THREE.Mesh(hitGeo, mat(t.colour, 0.95)));
      ring.position.copy(at(cell));
      ring.userData.k = k.ring;
      drawn.add(ring);
      pulsing.push(ring);
      // The actions that strike here, by number, each with how (🗡 melee: sets off a trap here; ◎ area; 🎯 ranged).
      drawn.add(label([[list.map((h) => `${h.n}${HOW[h.how]}`).join(' '), t.soft]], t.colour, at(cell), m(1.3), 0.9));
    }
  }

  function sync() {
    const state = getState();
    const on = enabled() && state && state.phase !== 'over';
    const plans = on ? (state.monsters ?? []).filter((mo) => isShown(mo.id)).map((monster) => ({ monster, route: previewRoute(state, board, monster) })).filter((p) => p.route.length) : [];
    const next = (close() ? 'close|' : '') + JSON.stringify(plans.map(({ monster, route }) => [monster.id, route.map((a) => [a.name, a.type, a.from, a.steps, a.to, a.strikes, a.row])]));
    if (next === sig) return;
    sig = next;
    build(plans);
  }
  function tick(t) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 5);
    for (const r of pulsing) r.scale.setScalar((0.92 + 0.16 * pulse) * (r.userData.k ?? 1));
    if (close() !== (k === CLOSE)) sync();   // the camera changed: draw it again at the other size
  }
  return { sync, tick };
}
