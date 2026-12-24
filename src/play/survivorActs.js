// What happens in each survivor's scene (docs/EVENT_SCENES.md): acts as in eventActs.js, for survivorSights.js. The points where
// hands meet are also in tools/blender/make_event_anims_4.py: change both.
import * as THREE from 'three';
import { SURVIVORS, theirClip } from './survivorSights.js';
import { halo, softBall } from './softLight.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (k) => { const u = Math.min(1, Math.max(0, k)); return u * u * (3 - 2 * u); };
const BACK = 0.5;          // from where they'd stand to what's behind them, sat down
const CAR = { wide: 1.0, along: 0.15 };

// The survivor, playing what goes with whatever the investigator is at. Returns { them, tick }.
function other(kit) {
  const s = SURVIVORS[kit.id], them = kit.person(kit.out.model, theirClip(kit.id, 'find', kit.short()));
  them.root.position.set(s.at[0], 0, s.at[1]); them.root.rotation.y = s.turn;
  let stage = kit.stage;
  them.act(theirClip(kit.id, 'find', kit.short()), s.theirs.hold);
  them.ch.update(0.5, {}); them.ch.oneShot.action.time = 0;      // (as they are from the first frame, not getting there)
  return { them, tick() {
    if (kit.stage === stage) return;
    stage = kit.stage;
    if (stage === 'hold') them.act(s.theirs.hold); else them.act(theirClip(kit.id, stage, kit.short()), stage === 'leave' ? null : 'Idle');
  } };
}
// Away from them, from the clip's `turn` on: round to the open side, and off.
function walkOff(kit) {
  let k = 0;
  return (dt) => {
    if (kit.stage !== 'leave' || !kit.done.turn) { kit.once('turn', () => {}); return; }
    k += dt;
    const way = -2.5 * ease(k / 0.75), far = 0.95 * Math.max(0, k - 0.3);
    kit.place(Math.cos(-2.5) * far, 0, way, true, Math.sin(-2.5) * far);
  };
}

export const SURVIVOR_ACTS = {
  deputy(kit) {
    const { root, stand, sight, once, where, sound } = kit, s = SURVIVORS[kit.id], two = other(kit), { them } = two, off = walkOff(kit);
    stand.position.set(s.at[0] - Math.sin(s.turn) * BACK, 0, s.at[1] - Math.cos(s.turn) * BACK);
    stand.rotation.y = s.turn - Math.PI;
    let blue = null;
    if (sight.car) {
      const car = new THREE.Group();
      car.rotation.y = Math.PI / 2; car.position.set(CAR.along, 0, CAR.wide);
      car.add(kit.part('shell'));
      for (const x of [0.84, -0.84]) for (const z of [1.53, -1.61]) { const h = new THREE.Group(); h.position.set(x, 0.35, z); if (x < 0) h.rotation.y = Math.PI; h.add(kit.part('tyre')); car.add(h); }
      blue = halo(kit.glow(softBall(0.7), 0x3050ff), 0.7); blue.position.set(0.36, 1.56, -0.31); car.add(blue);
      stand.add(car);
    } else for (const o of stand.children) o.position.z += sight.deep;
    const radio = kit.part('walkie'), led = kit.shape(new THREE.SphereGeometry(0.006, 6, 5), 0xff3020, { glow: 1 });
    radio.position.set(-0.62, 0.002, -0.42); radio.rotation.y = 0.7; led.position.set(-0.018, 0.04, -0.056); radio.add(led); stand.add(radio);
    const band = kit.part(s.wears.part), arm = them.ch.root.getObjectByName(s.wears.bone), strip = kit.line(0xc9c4b4, 0.028), A = V(), B = V();
    band.position.y = s.wears.along; band.visible = false; arm.add(band);
    const show = (on) => { strip.show(on); };
    show(false);
    let roll = null, gun = null, wrap = 0, t0 = 0;
    // What he hands over is whatever the card dealt (his sidearm, more often something stranger), grip first if it has one.
    const grip = (turn) => { const h = new THREE.Group(), g = kit.answer?.got?.[0], o = g && kit.gear(g.id); if (o) { o.rotation.y = turn; h.add(o); } return h; };
    return (dt, t) => {
      two.tick(); off(dt);
      t0 += dt;
      led.visible = Math.sin(t0 * 5) > 0;
      if (blue) blue.material.opacity = 0.5 * Math.max(0, Math.sin(t0 * 6.5)) * (Math.sin(t0 * 1.7) > -0.3 ? 1 : 0.1);     // (its lamp on its last legs)
      once('see', () => sound('walkie'));
      once('down', () => sound('rustle'));
      if (kit.stage !== 'live') return;
      once('take', () => { const o = kit.part('gauze'); roll = kit.hold(o); });
      once('wrap', () => { sound('rustle'); band.visible = true; show(true); });
      if (kit.done.wrap && !kit.done.tie) wrap = Math.min(1, (t - kit.ev.wrap) / (kit.ev.tie - kit.ev.wrap));
      band.scale.set(1, 0.25 + 0.75 * wrap, 1);
      if (kit.done.wrap && roll) { where(band, A); where(roll, B); strip.set(A, B); }
      once('tie', () => { sound('rustle'); show(false); wrap = 1; if (roll) { root.remove(kit.let(roll)); roll = null; } });
      once('draw', () => { gun = grip(Math.PI); them.ch.socket('socket_hand_R').add(gun); });
      once('give', () => { gun?.removeFromParent(); gun = null; if (!kit.answer?.got?.length) return; sound('use'); gun = kit.hold(grip(0)); });
      once('stow', () => { if (gun?.children.length) { root.remove(kit.let(gun)); gun = null; } });
      once('up', () => sound('rustle'));
    };
  },
};
