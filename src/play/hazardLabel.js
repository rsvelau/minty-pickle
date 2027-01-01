// A small label over a Hazard on the board, for a finger held on it (or a tap where there's nowhere to go): its name and what it does (docs/EVENT_SCENES.md).
import * as THREE from 'three';
import { camera, renderer } from '../render/scene.js';
import { EVENT_BY_ID } from '../game/cards/events.js';

const STAY = 4000;   // ms
let el = null, now = null;
const at = new THREE.Vector3();

export function hazardLabel({ id, name = EVENT_BY_ID[id].name, rule, at: where }) {
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'hazardLabel' });
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.replaceChildren(Object.assign(document.createElement('b'), { textContent: name }), Object.assign(document.createElement('span'), { textContent: rule }));
  el.hidden = false;
  const first = !now;
  now = { where, until: performance.now() + STAY };
  if (first) follow(); else place();
}
export function hideHazardLabel() { now = null; if (el) el.hidden = true; }
function place() {
  const r = renderer.domElement.getBoundingClientRect();
  at.copy(now.where).project(camera);
  const half = el.offsetWidth / 2 + 8;
  el.style.left = `${Math.max(half, Math.min(innerWidth - half, r.left + ((at.x + 1) / 2) * r.width))}px`;
  el.style.top = `${Math.max(el.offsetHeight + 60, r.top + ((1 - at.y) / 2) * r.height - 14)}px`;
  return at.z < 1;
}
function follow() {
  if (!now) return;
  if (performance.now() > now.until || document.body.matches('.film-cam, .combat-cam, .cutscene-on') || !place()) { hideHazardLabel(); return; }
  requestAnimationFrame(follow);
}
