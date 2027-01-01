// Combat on the board, instead of pop-up cards:
//
//   blobs     numbers rising off whoever was hit: a shield with what was
//             blocked (steel grey), then "−N" for what got through (the
//             damage type's colour for investigators, red for a monster; a gold
//             ✦ for a weakness hit). An injury tier's name rises just after it.
//             Support skills float their name in gold over whoever they touched.
//   actions   a short lunge (Close) or a tracer (Mid / Long; orange for Fire)
//             from the investigator to the target; a flinch when they're hit.
//   Death's Door  a red halo under that investigator's pawn (and a red edge on
//             the screen while it's their turn: body.deaths-door).
//
// play.js calls these from its events and every frame; nothing here reads the
// rules, only what it's given.
import * as THREE from 'three';

export const DMG_COLOUR = { P: '#ff5a4a', M: '#5aa0ff', S: '#52d070' };
const BLOCK = '#b9c6d3', GOLD = '#ffd24a', MONSTER = '#ff5a4a', DEAD = '#ff4040';

export function createCombatFx(group, aids = group) {
  const blobs = [];   // { sp, anchor(), age, delay, life, rise }
  const lines = [];   // { obj, age }
  const moves = new Map();   // seat -> { kind: 'lunge' | 'flinch', dir: Vector3, age }
  const halos = new Map();   // seat -> ring

  // --- floating text ----------------------------------------------------------
  // parts: [{ text, colour, shield? }] drawn left to right, centred.
  function sprite(parts, size = 84) {
    const c = document.createElement('canvas');
    const x = c.getContext('2d');
    const font = `800 ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    x.font = font;
    const shieldW = size * 0.78, gap = size * 0.28;
    const widths = parts.map((p) => (p.shield ? shieldW + gap * 0.4 : 0) + x.measureText(p.text).width);
    const W = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1) + 40), H = Math.ceil(size * 1.5);
    c.width = W; c.height = H;
    x.font = font; x.textBaseline = 'middle'; x.lineJoin = 'round';
    let cx = 20;
    parts.forEach((p, k) => {
      if (p.shield) { drawShield(x, cx, H / 2, shieldW, p.colour); cx += shieldW + gap * 0.4; }
      x.lineWidth = size * 0.16; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.strokeText(p.text, cx, H / 2 + 2);
      x.fillStyle = p.colour; x.fillText(p.text, cx, H / 2 + 2);
      cx += widths[k] - (p.shield ? shieldW + gap * 0.4 : 0) + gap;
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false, opacity: 0 }));
    sp.renderOrder = 32; sp.raycast = () => {};
    const h = 0.3 * (size / 84);
    sp.scale.set(h * W / H, h, 1);
    return sp;
  }
  function drawShield(x, left, mid, w, colour) {
    const h = w * 1.1, top = mid - h / 2;
    x.beginPath();
    x.moveTo(left + w / 2, top);
    x.lineTo(left + w, top + h * 0.18);
    x.quadraticCurveTo(left + w, top + h * 0.72, left + w / 2, top + h);
    x.quadraticCurveTo(left, top + h * 0.72, left, top + h * 0.18);
    x.closePath();
    x.lineWidth = w * 0.16; x.strokeStyle = 'rgba(0,0,0,0.85)'; x.stroke();
    x.fillStyle = colour; x.fill();
  }
  function float(anchor, parts, { delay = 0, size = 84, lift = 0.7, life = 1.9 } = {}) {
    const sp = sprite(parts, size);
    sp.visible = false;
    group.add(sp);
    blobs.push({ sp, anchor, age: -delay, lift, life });
  }
  // The split blob: what was blocked, what got through.
  function damageBlob(anchor, { blocked = 0, through = 0, colour, weak = false, delay = 0 }) {
    const parts = [];
    if (blocked > 0) parts.push({ text: String(blocked), colour: BLOCK, shield: true });
    parts.push({ text: `${weak ? '✦' : ''}−${through}`, colour: through > 0 ? colour : '#8d8a84' });
    if (weak) parts[parts.length - 1].colour = through > 0 ? colour : GOLD;
    float(anchor, parts, { delay });
  }

  // --- actions --------------------------------------------------------------------
  function tracer(from, to, colour) {
    const a = from.clone().setY(from.y + 0.55), b = to.clone().setY(to.y + 0.6);
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const obj = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 1, depthTest: false, fog: false }));
    obj.renderOrder = 31; obj.raycast = () => {};
    // A muzzle flash where it starts.
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: colour, transparent: true, depthTest: false, fog: false }));
    flash.position.copy(a); flash.renderOrder = 31; flash.raycast = () => {};
    const g = new THREE.Group(); g.add(obj, flash);
    group.add(g);
    lines.push({ obj: g, age: 0 });
  }
  const dirFrom = (from, to) => { const d = to.clone().sub(from).setY(0); return d.lengthSq() > 1e-6 ? d.normalize() : new THREE.Vector3(0, 0, 1); };

  // An investigator used a skill (the equipUse event; `pos` gives world positions).
  // Returns when the blow lands (seconds), for the blob.
  // noLunge: an animated model played its own attack clip and this is its hit time (no code lunge, no wait).
  function skillUsed(e, { pawn, target, targetAnchor, noLunge = false }) {
    if (!pawn) return;
    if (e.hit && target) {
      const ranged = e.range === 'mid' || e.range === 'long' || e.range === 'any';
      if (ranged) tracer(pawn, target, e.kind === 'fire' ? '#ff8a2a' : '#fff1b0');
      else if (!noLunge) moves.set(e.seat, { kind: 'lunge', dir: dirFrom(pawn, target), age: 0 });
      const delay = noLunge ? 0 : ranged ? 0.12 : 0.18;
      if (e.hit.immune) float(targetAnchor, [{ text: '∞', colour: '#8d8a84' }], { delay });
      else damageBlob(targetAnchor, { blocked: e.hit.blocked, through: e.hit.through, colour: MONSTER, weak: e.weak, delay });
      return;
    }
    // A support skill (or a strike at a swarm): its name rises over whoever it touched.
    if (e.swarm && target) { tracer(pawn, target, e.kind === 'fire' ? '#ff8a2a' : '#fff1b0'); return; }
    if (e.reload) return;   // reloading: the cartridge in the Skills sheet says it
    float(targetAnchor ?? (() => pawn), [{ text: `✦ ${e.ability}`, colour: GOLD }], { size: 60 });
  }
  // An investigator was hit (the damage event).
  function hurt(e, anchor, from) {
    const colour = DMG_COLOUR[e.attack] ?? MONSTER;
    const blocked = Math.min(e.amount ?? 0, e.defense ?? 0);
    const through = Math.max(0, (e.amount ?? 0) - (e.defense ?? 0));
    const at = anchor();
    if (at && through > 0) moves.set(e.seat, { kind: 'flinch', dir: from ? dirFrom(from, at) : new THREE.Vector3(1, 0, 0), age: 0 });
    damageBlob(anchor, { blocked, through: e.outcome === 'blocked' ? 0 : through, colour });
    if (e.outcome === 'injured' && e.tierName) float(anchor, [{ text: e.tierName, colour }], { delay: 0.35, size: 56, lift: 0.42 });
    if (e.outcome === 'dead' || e.outcome === 'killed' || e.outcome === 'dying') float(anchor, [{ text: '☠', colour: DEAD }], { delay: 0.35, size: 70, lift: 0.42 });
  }

  // Each frame: the pawn's offset (lunge, flinch), the Death's Door halo.
  function pawnOffset(seat, pos) {
    const m = moves.get(seat);
    if (!m) return;
    const span = m.kind === 'lunge' ? 0.32 : 0.36;
    const k = Math.min(1, m.age / span);
    const amt = m.kind === 'lunge' ? 0.3 * Math.sin(Math.PI * k) : 0.12 * Math.sin(k * Math.PI * 4) * (1 - k);
    pos.addScaledVector(m.dir, amt);
  }
  const haloMat = new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, opacity: 0.6, depthWrite: false, fog: false });
  function halo(seat, at, on, t) {
    let r = halos.get(seat);
    if (!on) { if (r) r.visible = false; return; }
    if (!r) {
      r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32).rotateX(-Math.PI / 2), haloMat);
      r.renderOrder = 6; r.raycast = () => {};
      aids.add(r); halos.set(seat, r);
    }
    r.visible = true;
    r.position.set(at.x, at.y + 0.02, at.z);
    haloMat.opacity = 0.4 + 0.3 * Math.sin(t * 4);
  }

  function tick(dt) {
    for (const [seat, m] of moves) { m.age += dt; if (m.age > 0.45) moves.delete(seat); }
    for (let k = blobs.length - 1; k >= 0; k--) {
      const b = blobs[k];
      b.age += dt;
      const at = b.anchor?.();
      if (b.age < 0 || !at) { b.sp.visible = false; if (b.age > 3) { group.remove(b.sp); blobs.splice(k, 1); } continue; }
      b.sp.visible = true;
      b.sp.position.set(at.x, at.y + b.lift + b.age * 0.22, at.z);
      b.sp.material.opacity = Math.min(1, b.age / 0.12) * Math.max(0, 1 - Math.max(0, b.age - b.life + 0.6) / 0.6);
      if (b.age > b.life) { group.remove(b.sp); b.sp.material.map.dispose(); b.sp.material.dispose(); blobs.splice(k, 1); }
    }
    for (let k = lines.length - 1; k >= 0; k--) {
      const l = lines[k];
      l.age += dt;
      const o = Math.max(0, 1 - l.age / 0.3);
      l.obj.traverse((c) => { if (c.material) c.material.opacity = o; });
      if (l.age > 0.3) { group.remove(l.obj); l.obj.traverse((c) => { c.geometry?.dispose(); c.material?.dispose(); }); lines.splice(k, 1); }
    }
  }
  const busy = () => blobs.length > 0 || lines.length > 0 || moves.size > 0;
  let frozen = false;   // (for checking: hold every effect where it is)
  const freeze = (on) => { frozen = !!on; };
  // A short word or two rising over someone (an Obol earned, a die exhausted...).
  const label = (anchor, text, colour, opts = {}) => float(anchor, [{ text, colour }], { size: 56, lift: 0.55, ...opts });
  return { skillUsed, hurt, label, blob: damageBlob, pawnOffset, halo, tick: (dt) => { if (!frozen) tick(dt); }, busy, freeze };
}
