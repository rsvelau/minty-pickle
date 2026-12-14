// Camera control bindings (mouse buttons and touch gestures).

import * as THREE from 'three';
import { ui } from './config.js';
import { controls, renderer } from '../render/scene.js';

// ---------------------------------------------------------------------------
// Camera bindings
// ---------------------------------------------------------------------------

// Designer, 2026-12-09: in every mode, two fingers turn the camera round a point (and pinch zooms); one finger moves it
// (pans across the board) wherever one finger isn't painting (the game, the Home Base, the editor in Orbit mode or with
// Space held). The mouse matches: left-drag pans there, right-drag turns, middle-drag pans, the wheel zooms.
//
// The Shoulder camera (designer, 2026-12-14) swaps them: one finger (or left-drag) turns the camera round the point it's
// anchored on, to look around; two fingers move it across the map (and pinch zooms); right-drag moves it too.
let shoulder = false;
export function setShoulderBindings(on) {
  if (shoulder === !!on) return;
  shoulder = !!on;
  applyControlBindings();
}
export function applyControlBindings() {
  if (shoulder) {
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    if (renderer) renderer.domElement.style.cursor = 'grab';
    return;
  }
  const freeHand = ui.orbitMode || ui.spaceHeld;
  controls.mouseButtons = {
    LEFT: freeHand ? THREE.MOUSE.PAN : null,
    MIDDLE: THREE.MOUSE.PAN,
    RIGHT: THREE.MOUSE.ROTATE,
  };
  controls.touches = {
    ONE: freeHand ? THREE.TOUCH.PAN : null,
    TWO: THREE.TOUCH.DOLLY_ROTATE, // pinch zooms, two-finger drag turns the camera round the point between them
  };
  if (renderer) renderer.domElement.style.cursor = freeHand ? 'grab' : 'crosshair';
}
