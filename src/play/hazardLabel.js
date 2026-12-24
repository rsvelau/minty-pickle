// A small label over a Hazard on the board when it's tapped: its name and what it does (docs/EVENT_SCENES.md).
import * as THREE from 'three';
import { camera, renderer } from '../render/scene.js';
import { EVENT_BY_ID } from '../game/cards/events.js';
import { HAZARDS } from './hazardSights.js';

const STAY = 4000;   // ms
let el = null, now = null;
const at = new THREE.Vector3();

// Shows it. False if it was already up for that one (the tap is then for something else), and it goes.
export function hazardLabel({ id, cell, at: where }) {
  const key = `${cell}:${id}`;
  if (now?.key === key) { hide(); return false; }
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'hazardLabel' });
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.replaceChildren(Object.assign(document.createElement('b'), { textContent: EVENT_BY_ID[id].name }), Object.assign(document.createElement('span'), { textContent: HAZARDS[id].rule }));
  el.hidden = false;
  const first = !now;
  now = { key, where, until: performance.now() + STAY };
  if (first) follow(); else place();
  return true;
}
function hide() { now = null; if (el) el.hidden = true; }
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
  if (performance.now() > now.until || document.body.matches('.film-cam, .combat-cam, .cutscene-on') || !place()) { hide(); return; }
  requestAnimationFrame(follow);
}
