// Sound: every sound the game makes, by name, and the night around it.
//
// sfx('dice-roll') plays a named sound. Each name plays, in this order of preference:
//   1. its files, listed in public/sounds/manifest.json (one take picked at random, never the same twice
//      running, its pitch nudged a little): the sounds made by tools/sounds/, or real recordings;
//   2. otherwise, or until its files have loaded, its simple placeholder below (oscillators and noise).
// So a recording replaces a made sound by adding a file and changing its line in the manifest; no code changes.
//
// Ambience (the night): layers that loop for as long as the game or the title is up: wind gusting
// through the trees (src/app/ambienceSynth.js), a low drone and far
// thunder after it. The title has only the wind. Rain has no placeholder: it plays once a recording is
// listed (amb-rain). setAmbience({ on, dread }) moves
// between them (dread: 0 before midnight, 1 after: src/app/loop.js). Each layer can also be a looping
// recording (manifest names amb-wind, amb-rain, amb-drone).
//
// Buses: ui (buttons, dice, cards), sfx (the board: steps, blows, monsters), ambience, all into master.
// Settings (More → Sound): volume, sound on/off, night ambience on/off; kept in localStorage.
// Phones only allow sound after a tap: nothing is created until the first tap or key.
//
// Docs: docs/SOUND.md (every name, when it plays, and how to make and add the real files).
import { pinkNoise } from './ambienceSynth.js';

const SETTINGS_KEY = 'minty-pickle.sound';
export const soundSettings = { volume: 0.8, muted: false, ambience: true };
try { Object.assign(soundSettings, JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')); } catch { /* defaults */ }
export function saveSoundSettings(patch = {}) {
  Object.assign(soundSettings, patch);
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(soundSettings)); } catch { /* fine */ }
  applyVolumes();
}

let ctx = null;                 // the AudioContext, made on the first tap
let master = null;
const buses = {};               // ui, sfx, ambience
let noise = null;               // 2 s of white noise, shared
const recordings = new Map();   // name -> { files, gain } from the manifest
const decoded = new Map();      // file -> Promise of its AudioBuffer (null: it didn't load)
const ready = new Map();        // file -> AudioBuffer, once it's here
let pack = null;                // file -> base64: every sound in one file (the published editions: tools/mksite.py)
const lastTake = new Map();     // name -> the file it played last
const lastPlayed = new Map();   // name -> ctx time (cooldowns)
let listener = { x: 0, z: 0 };  // what the camera looks at (sounds far from it are quieter)
const base = () => (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';

// --- the sounds ----------------------------------------------------------------------------
// bus, gain (0..1, before the bus and master), cooldown (s: the same sound won't stack closer than this),
// synth (the placeholder: (t, out, opts) => void, t the start time, out the node to play into).
const S = {};
export const SOUNDS = S;
const def = (name, bus, synth, { gain = 1, cooldown = 0.04 } = {}) => { S[name] = { bus, synth, gain, cooldown }; };

// Building blocks for placeholders.
function env(node, t, { a = 0.005, peak = 1, d = 0.2, hold = 0 } = {}) {
  node.gain.setValueAtTime(0.0001, t);
  node.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  node.gain.setValueAtTime(Math.max(0.0002, peak), t + a + hold);
  node.gain.exponentialRampToValueAtTime(0.0001, t + a + hold + d);
  return t + a + hold + d;
}
function tone(t, out, { f = 440, f2 = null, type = 'sine', a, d = 0.2, hold, peak = 0.5, detune = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
  const end = env(g, t, { a, d, hold, peak });
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, end);
  o.connect(g).connect(out); o.start(t); o.stop(end + 0.05);
}
function hiss(t, out, { type = 'bandpass', f = 1000, f2 = null, q = 1, a, d = 0.2, hold, peak = 0.5 }) {
  const s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; s.loop = true;
  flt.type = type; flt.frequency.setValueAtTime(f, t); flt.Q.value = q;
  const end = env(g, t, { a, d, hold, peak });
  if (f2) flt.frequency.exponentialRampToValueAtTime(f2, end);
  s.connect(flt).connect(g).connect(out);
  s.start(t, Math.random() * 1.5); s.stop(end + 0.05);
}
const rnd = (a, b) => a + Math.random() * (b - a);

// UI
def('ui-tap', 'ui', (t, o) => hiss(t, o, { f: 3200, q: 4, d: 0.03, peak: 0.25 }), { gain: 0.7 });
def('skill-launch', 'ui', (t, o) => { hiss(t, o, { f: 600, f2: 3000, q: 1.5, a: 0.04, d: 0.18, peak: 0.35 }); tone(t, o, { f: 520, f2: 880, type: 'triangle', d: 0.16, peak: 0.12 }); });
def('dice-roll', 'ui', (t, o) => { for (let k = 0; k < 7; k++) hiss(t + k * rnd(0.04, 0.07), o, { f: rnd(1800, 3200), q: 6, d: 0.035, peak: rnd(0.2, 0.4) }); }, { cooldown: 0.3 });
def('dice-slot', 'ui', (t, o) => { hiss(t, o, { f: 2400, q: 5, d: 0.04, peak: 0.35 }); tone(t, o, { f: 190, type: 'sine', d: 0.06, peak: 0.25 }); });
def('card', 'ui', (t, o) => hiss(t, o, { f: 1500, f2: 4500, q: 0.8, a: 0.02, d: 0.14, peak: 0.25 }), { cooldown: 0.15 });
def('coin', 'ui', (t, o) => { tone(t, o, { f: 1568, type: 'triangle', d: 0.25, peak: 0.18 }); tone(t + 0.06, o, { f: 2093, type: 'triangle', d: 0.35, peak: 0.15 }); }, { cooldown: 0.1 });
def('found', 'ui', (t, o) => { for (const [k, f] of [523, 659, 784].entries()) tone(t + k * 0.07, o, { f, type: 'triangle', d: 0.4, peak: 0.14 }); }, { cooldown: 0.3 });
def('evidence', 'ui', (t, o) => { tone(t, o, { f: 392, type: 'sine', d: 1.4, peak: 0.16 }); tone(t, o, { f: 415, type: 'sine', d: 1.4, peak: 0.1 }); tone(t + 0.12, o, { f: 1175, type: 'sine', d: 1.0, peak: 0.06 }); }, { cooldown: 0.5 });
def('craft', 'ui', (t, o) => { tone(t, o, { f: 660, f2: 990, type: 'triangle', d: 0.3, peak: 0.15 }); hiss(t, o, { f: 5000, q: 2, d: 0.3, peak: 0.08 }); });
def('heal', 'ui', (t, o) => { tone(t, o, { f: 523, type: 'sine', a: 0.05, d: 0.6, peak: 0.14 }); tone(t + 0.1, o, { f: 784, type: 'sine', a: 0.05, d: 0.7, peak: 0.1 }); });

// Investigators
def('splash', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 1400, f2: 350, q: 1, a: 0.02, d: 0.28, peak: 0.45 }); hiss(t + 0.06, o, { f: 2600, f2: 1200, q: 1.5, d: 0.3, peak: 0.15 }); }, { cooldown: 0.1 });
def('spark', 'sfx', (t, o) => { for (const k of [0, 0.05, 0.13]) hiss(t + k, o, { f: 5200, q: 4, a: 0.002, d: 0.03, peak: 0.35 }); tone(t, o, { f: 120, type: 'sawtooth', d: 0.2, peak: 0.05 }); }, { cooldown: 0.1 });
def('rustle', 'sfx', (t, o) => { for (const k of [0, 0.07, 0.16]) hiss(t + k, o, { f: rnd(2600, 4200), q: 1.5, a: 0.01, d: 0.07, peak: 0.28 }); }, { cooldown: 0.1 });
def('walkie', 'sfx', (t, o) => { for (const [k, d] of [[0, 0.05], [0.09, 0.32], [0.5, 0.22]]) hiss(t + k, o, { f: rnd(1700, 2300), q: 2.5, a: 0.005, d, peak: 0.16 }); tone(t + 0.8, o, { f: 1250, type: 'square', d: 0.06, peak: 0.03 }); }, { cooldown: 0.4 });
def('smash', 'sfx', (t, o) => { hiss(t, o, { f: 5200, f2: 2600, q: 1.2, a: 0.002, d: 0.22, peak: 0.6 }); for (const k of [0.05, 0.11, 0.2, 0.31]) tone(t + k, o, { f: rnd(2400, 5200), type: 'triangle', d: 0.07, peak: 0.12 }); }, { cooldown: 0.2 });
def('timber', 'sfx', (t, o) => { hiss(t, o, { f: 900, f2: 300, q: 2, a: 0.01, d: 0.12, peak: 0.4 }); for (const k of [0.05, 0.2, 0.32]) { tone(t + k, o, { f: 80, f2: 45, type: 'sine', d: 0.2, peak: 0.6 }); hiss(t + k, o, { type: 'lowpass', f: 700, d: 0.16, peak: 0.45 }); } }, { cooldown: 0.2 });
def('thunderclap', 'sfx', (t, o) => { hiss(t, o, { f: 3000, f2: 700, q: 0.7, a: 0.002, d: 0.3, peak: 0.8 }); hiss(t + 0.1, o, { type: 'lowpass', f: 260, f2: 60, q: 0.7, a: 0.05, d: 3, peak: 0.9 }); });
def('gale', 'sfx', (t, o) => hiss(t, o, { f: 350, f2: 900, q: 1.2, a: 1.1, hold: 0.6, d: 1.6, peak: 0.6 }));
def('breaker', 'sfx', (t, o) => { hiss(t, o, { f: 1400, f2: 400, q: 2, a: 0.001, d: 0.08, peak: 0.6 }); tone(t, o, { f: 100, f2: 55, type: 'sawtooth', d: 0.35, peak: 0.2 }); });
def('hide', 'sfx', (t, o) => { hiss(t, o, { f: 1800, f2: 700, q: 1.2, a: 0.05, d: 0.22, peak: 0.25 }); tone(t + 0.2, o, { f: 95, f2: 60, type: 'sine', d: 0.12, peak: 0.4 }); hiss(t + 0.2, o, { type: 'lowpass', f: 500, d: 0.08, peak: 0.35 }); }, { cooldown: 0.2 });
def('footstep', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: rnd(280, 420), q: 0.7, d: 0.07, peak: 0.45 }); hiss(t, o, { f: 2500, q: 2, d: 0.03, peak: 0.06 }); }, { gain: 0.55, cooldown: 0.08 });
def('swing', 'sfx', (t, o) => hiss(t, o, { f: 400, f2: 1800, q: 2, a: 0.06, d: 0.12, peak: 0.4 }));
def('stab', 'sfx', (t, o) => hiss(t, o, { f: 2500, f2: 900, q: 3, a: 0.02, d: 0.08, peak: 0.4 }));
def('shot', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 3000, f2: 300, q: 0.7, a: 0.002, d: 0.25, peak: 0.9 }); tone(t, o, { f: 120, f2: 50, type: 'sine', d: 0.18, peak: 0.6 }); });
def('throw', 'sfx', (t, o) => hiss(t, o, { f: 800, f2: 300, q: 1.5, a: 0.08, d: 0.2, peak: 0.3 }));
def('cast', 'sfx', (t, o) => { for (const [k, f] of [330, 415, 494].entries()) tone(t, o, { f, type: 'sine', a: 0.08, hold: 0.1, d: 0.6, peak: 0.08, detune: k * 7 }); hiss(t, o, { f: 6000, q: 3, a: 0.1, d: 0.6, peak: 0.05 }); });
def('use', 'sfx', (t, o) => { hiss(t, o, { f: 1200, q: 2, d: 0.08, peak: 0.2 }); tone(t + 0.05, o, { f: 440, type: 'triangle', d: 0.2, peak: 0.08 }); });
def('reload', 'sfx', (t, o) => { hiss(t, o, { f: 3000, q: 8, d: 0.03, peak: 0.4 }); hiss(t + 0.12, o, { f: 1800, q: 8, d: 0.05, peak: 0.45 }); });
// Blows landing
def('hit', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 900, q: 1, d: 0.12, peak: 0.6 }); tone(t, o, { f: 140, f2: 70, d: 0.12, peak: 0.4 }); });
def('hit-weak', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 900, q: 1, d: 0.12, peak: 0.5 }); for (const [k, f] of [1319, 1760].entries()) tone(t + 0.03 * k, o, { f, type: 'triangle', d: 0.5, peak: 0.1 }); });
def('blocked', 'sfx', (t, o) => { for (const f of [820, 1230, 1690]) tone(t, o, { f, type: 'square', d: 0.18, peak: 0.04 }); hiss(t, o, { f: 3000, q: 3, d: 0.06, peak: 0.2 }); });
def('hurt', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 600, q: 1, d: 0.15, peak: 0.6 }); tone(t, o, { f: 110, f2: 60, d: 0.2, peak: 0.5 }); });
def('injury', 'sfx', (t, o) => { tone(t, o, { f: 233, type: 'sawtooth', d: 0.7, peak: 0.08 }); tone(t, o, { f: 247, type: 'sawtooth', d: 0.7, peak: 0.08 }); }, { cooldown: 0.3 });
def('death', 'sfx', (t, o) => { tone(t, o, { f: 220, f2: 55, type: 'sawtooth', a: 0.02, d: 1.6, peak: 0.12 }); hiss(t, o, { type: 'lowpass', f: 500, f2: 80, d: 1.4, peak: 0.3 }); }, { cooldown: 0.5 });
// Monsters
def('monster-step', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 160, q: 1, d: 0.16, peak: 0.7 }); tone(t, o, { f: 55, f2: 40, d: 0.18, peak: 0.4 }); }, { gain: 0.7, cooldown: 0.1 });
def('monster-attack', 'sfx', (t, o) => { tone(t, o, { f: 90, f2: 70, type: 'sawtooth', a: 0.05, hold: 0.15, d: 0.3, peak: 0.25 }); hiss(t, o, { type: 'lowpass', f: 700, f2: 300, q: 2, a: 0.05, hold: 0.1, d: 0.3, peak: 0.35 }); }, { cooldown: 0.2 });
def('monster-roar', 'sfx', (t, o) => { for (const f of [70, 105, 141]) tone(t, o, { f, f2: f * 0.8, type: 'sawtooth', a: 0.15, hold: 0.4, d: 0.8, peak: 0.08 }); hiss(t, o, { f: 500, f2: 250, q: 1, a: 0.15, hold: 0.4, d: 0.8, peak: 0.25 }); }, { cooldown: 1 });
def('monster-howl', 'sfx', (t, o) => { tone(t, o, { f: 300, f2: 620, type: 'sine', a: 0.3, hold: 0.6, d: 1.2, peak: 0.14 }); tone(t, o, { f: 303, f2: 615, type: 'triangle', a: 0.3, hold: 0.6, d: 1.2, peak: 0.06 }); }, { cooldown: 1 });
def('monster-appears', 'sfx', (t, o) => { tone(t, o, { f: 48, f2: 36, type: 'sine', a: 0.02, d: 3, peak: 0.6 }); hiss(t, o, { type: 'lowpass', f: 300, f2: 60, a: 0.05, d: 2.5, peak: 0.5 }); tone(t + 0.3, o, { f: 155, type: 'sawtooth', a: 0.4, d: 2.2, peak: 0.05 }); tone(t + 0.3, o, { f: 165, type: 'sawtooth', a: 0.4, d: 2.2, peak: 0.05 }); }, { cooldown: 2 });
def('monster-defeated', 'sfx', (t, o) => { tone(t, o, { f: 220, f2: 40, type: 'sawtooth', a: 0.05, d: 2.4, peak: 0.12 }); hiss(t, o, { f: 1500, f2: 100, q: 1, a: 0.05, d: 2.2, peak: 0.3 }); }, { cooldown: 2 });
def('swarm', 'sfx', (t, o) => { for (const f of [180, 187, 360]) tone(t, o, { f, type: 'sawtooth', a: 0.15, hold: 0.5, d: 0.4, peak: 0.03 }); }, { cooldown: 0.8 });
// The world
def('door-bash', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 400, q: 1, d: 0.25, peak: 0.8 }); tone(t, o, { f: 80, f2: 50, d: 0.3, peak: 0.4 }); hiss(t + 0.05, o, { f: 2000, q: 3, d: 0.12, peak: 0.12 }); }, { cooldown: 0.3 });
def('trap', 'sfx', (t, o) => { hiss(t, o, { f: 3500, q: 6, d: 0.04, peak: 0.6 }); for (const f of [600, 950]) tone(t, o, { f, type: 'square', d: 0.25, peak: 0.04 }); });
def('crate-drop', 'sfx', (t, o) => { hiss(t, o, { f: 600, f2: 200, q: 1, a: 0.5, d: 0.3, peak: 0.25 }); hiss(t + 0.8, o, { type: 'lowpass', f: 300, q: 1, d: 0.3, peak: 0.8 }); tone(t + 0.8, o, { f: 70, f2: 45, d: 0.3, peak: 0.4 }); }, { cooldown: 1 });
def('truck', 'sfx', (t, o) => { tone(t, o, { f: 55, type: 'sawtooth', a: 0.3, hold: 0.8, d: 0.6, peak: 0.08 }); hiss(t, o, { type: 'lowpass', f: 250, a: 0.3, hold: 0.8, d: 0.6, peak: 0.3 }); }, { cooldown: 1.5 });
// An old engine that won't catch; nails; a dry hinge; a pencil.
def('truck-cough', 'sfx', (t, o) => { for (let k = 0; k < 5; k++) { tone(t + k * 0.09, o, { f: 48 + (k % 2) * 9, type: 'sawtooth', a: 0.01, d: 0.08, peak: 0.09 }); hiss(t + k * 0.09, o, { type: 'lowpass', f: 420, d: 0.07, peak: 0.3 }); } });
def('hammer', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 1400, q: 1, d: 0.07, peak: 0.6 }); tone(t, o, { f: 190, f2: 120, d: 0.09, peak: 0.35 }); tone(t, o, { f: 2100, type: 'triangle', d: 0.06, peak: 0.08 }); });
def('door-creak', 'sfx', (t, o) => { tone(t, o, { f: 310, f2: 420, type: 'sawtooth', a: 0.05, hold: 0.06, d: 0.16, peak: 0.03 }); hiss(t, o, { f: 1300, f2: 1900, q: 7, a: 0.05, d: 0.25, peak: 0.16 }); });
def('scribble', 'sfx', (t, o) => { for (let k = 0; k < 3; k++) hiss(t + k * 0.07, o, { f: 3400 + k * 300, q: 2, a: 0.01, d: 0.05, peak: 0.12 }); });
// The town's night (the plain Events): a siren going by, a rotor overhead, a bell on a wall, bolts, a door that won't, far-off shots,
// somebody far off, voices, a voice on a tape, a heart.
def('siren', 'sfx', (t, o) => { for (let k = 0; k < 2; k++) { tone(t + k * 0.8, o, { f: 480, f2: 860, type: 'triangle', a: 0.08, hold: 0.24, d: 0.12, peak: 0.07 }); tone(t + 0.4 + k * 0.8, o, { f: 860, f2: 480, type: 'triangle', a: 0.04, hold: 0.24, d: 0.14, peak: 0.07 }); } hiss(t, o, { type: 'lowpass', f: 300, a: 0.5, hold: 0.8, d: 0.8, peak: 0.25 }); }, { cooldown: 1.5 });
def('rotor', 'sfx', (t, o) => { for (let k = 0; k < 34; k++) hiss(t + k * 0.09, o, { type: 'lowpass', f: 210, q: 1.5, a: 0.01, d: 0.06, peak: 0.5 * Math.min(1, k / 6, (34 - k) / 8) + 0.01 }); }, { cooldown: 2 });
def('alarm', 'sfx', (t, o) => { for (let k = 0; k < 6; k++) for (const f of [1480, 2210]) tone(t + k * 0.06, o, { f, type: 'square', a: 0.002, d: 0.05, peak: 0.018 }); }, { cooldown: 0.3 });
def('bolt', 'sfx', (t, o) => { hiss(t, o, { f: 900, f2: 1700, q: 3, a: 0.01, d: 0.07, peak: 0.25 }); hiss(t + 0.07, o, { type: 'lowpass', f: 700, d: 0.1, peak: 0.6 }); tone(t + 0.07, o, { f: 150, f2: 80, d: 0.14, peak: 0.35 }); }, { cooldown: 0.05 });
def('blocked-door', 'sfx', (t, o) => { for (const k of [0, 0.09]) { hiss(t + k, o, { type: 'lowpass', f: 520, d: 0.07, peak: 0.45 }); tone(t + k, o, { f: 105, d: 0.07, peak: 0.25 }); } });
def('far-shot', 'sfx', (t, o) => { hiss(t, o, { type: 'lowpass', f: 700, f2: 120, a: 0.004, d: 0.5, peak: 0.4 }); hiss(t + 0.16, o, { type: 'lowpass', f: 300, f2: 90, a: 0.05, d: 0.9, peak: 0.16 }); }, { cooldown: 0.1 });
def('scream', 'sfx', (t, o) => { for (const [f, p] of [[720, 0.035], [1090, 0.02], [728, 0.03]]) tone(t, o, { f, f2: f * 1.35, type: 'triangle', a: 0.12, hold: 0.5, d: 1.1, peak: p }); hiss(t, o, { f: 1700, f2: 900, q: 5, a: 0.15, hold: 0.4, d: 1.2, peak: 0.09 }); }, { cooldown: 1.5 });
def('voices', 'sfx', (t, o) => { for (const [k, f] of [[0, 190], [0.22, 230], [0.55, 165], [0.72, 205]]) hiss(t + k, o, { f: f * 3, q: 6, a: 0.03, d: 0.15, peak: 0.3 }); }, { cooldown: 1 });
def('machine-voice', 'sfx', (t, o) => { for (const [k, f] of [[0, 640], [0.17, 760], [0.3, 590], [0.55, 700], [0.68, 520]]) hiss(t + k, o, { f, q: 9, a: 0.02, d: 0.12, peak: 0.34 }); hiss(t, o, { f: 4200, q: 1, a: 0.02, hold: 0.7, d: 0.1, peak: 0.03 }); }, { cooldown: 0.5 });
def('heartbeat', 'sfx', (t, o) => { for (const [k, p] of [[0, 0.6], [0.15, 0.4]]) tone(t + k, o, { f: 62, f2: 40, type: 'sine', a: 0.01, d: 0.13, peak: p }); }, { cooldown: 0.2 });
def('midnight-bell', 'sfx', (t, o) => {
  // Three tolls of a big bell: inharmonic partials, long decay.
  for (let k = 0; k < 3; k++) for (const [r, p] of [[1, 0.2], [2.4, 0.09], [2.98, 0.07], [4.2, 0.04], [0.5, 0.12]]) {
    tone(t + k * 1.6, o, { f: 196 * r, type: 'sine', a: 0.005, d: 3.2, peak: p });
  }
}, { cooldown: 5 });
// A stopped clock (docs/EVIDENCE_ART.md, CK): its works straining at a second and slipping back; and one stroke of its bell, flat.
def('clock-strain', 'sfx', (t, o) => { hiss(t, o, { f: 3100, q: 5, a: 0.001, d: 0.03, peak: 0.5 }); for (const k of [0.1, 0.15, 0.2, 0.25, 0.3]) hiss(t + k, o, { f: 1900, q: 8, a: 0.004, d: 0.03, peak: 0.12 }); hiss(t + 0.36, o, { f: 1500, q: 4, a: 0.001, d: 0.05, peak: 0.6 }); }, { cooldown: 0.3 });
def('clock-strike', 'sfx', (t, o) => { hiss(t, o, { f: 900, q: 3, a: 0.001, d: 0.06, peak: 0.5 }); for (const [r, p, d] of [[1, 0.34, 2.6], [2.03, 0.14, 1.6], [2.74, 0.12, 1.2], [5.1, 0.05, 0.5], [0.51, 0.16, 2.2]]) tone(t, o, { f: 262 * r, f2: 258 * r, type: 'sine', a: 0.004, d, peak: p }); }, { cooldown: 1 });
def('lamp-light', 'sfx', (t, o) => { hiss(t, o, { f: 4200, q: 0.9, a: 0.02, d: 0.2, peak: 0.25 }); hiss(t + 0.25, o, { f: 800, q: 0.8, a: 0.05, d: 0.3, peak: 0.3 }); });
def('lamp-drop', 'sfx', (t, o) => { for (const [k, g] of [[0, 0.45], [0.36, 0.22], [0.6, 0.1]]) { hiss(t + k, o, { f: 700, q: 4, a: 0.001, d: 0.16, peak: g }); hiss(t + k, o, { f: 3100, q: 6, a: 0.001, d: 0.12, peak: g * 0.5 }); } });
def('lamp-dip', 'sfx', (t, o) => { for (let k = 0; k < 7; k++) hiss(t + k * 0.06, o, { f: 420, q: 1.2, a: 0.012, d: 0.07, peak: 0.25 }); hiss(t + 0.45, o, { f: 900, q: 0.8, a: 0.03, d: 0.25, peak: 0.3 }); });
def('sheets-shut', 'sfx', (t, o) => { for (const k of [0, 0.08, 0.15, 0.24, 0.36, 0.5]) hiss(t + k, o, { f: rnd(500, 1500), q: 3, a: 0.002, d: 0.06, peak: 0.3 }); });
def('sheets-tear', 'sfx', (t, o) => hiss(t, o, { f: 3200, q: 0.8, a: 0.1, d: 0.25, peak: 0.3 }));
def('flies-on', 'sfx', (t, o) => { for (const f of [131, 142, 156]) tone(t, o, { f, type: 'sawtooth', a: 0.4, hold: 2.2, d: 0.6, peak: 0.02 }); });
def('flies-rise', 'sfx', (t, o) => { for (const f of [178, 191, 214, 366]) tone(t, o, { f, type: 'sawtooth', a: 0.05, hold: 1.1, d: 1.8, peak: 0.04 }); });
def('soil-press', 'sfx', (t, o) => { hiss(t, o, { f: 900, f2: 400, q: 1, a: 0.01, d: 0.2, peak: 0.4 }); });
def('blood-drip', 'sfx', (t, o) => { hiss(t, o, { f: 1800, q: 2, a: 0.001, d: 0.03, peak: 0.25 }); tone(t + 0.012, o, { f: 420, f2: 900, type: 'sine', a: 0.004, d: 0.07, peak: 0.4 }); });
def('engine-idle', 'sfx', (t, o) => { tone(t, o, { f: 46, type: 'sawtooth', a: 0.3, hold: 5, d: 0.6, peak: 0.07 }); hiss(t, o, { type: 'lowpass', f: 300, a: 0.3, hold: 5, d: 0.6, peak: 0.2 }); });
def('engine-stop', 'sfx', (t, o) => { tone(t, o, { f: 50, f2: 24, type: 'sawtooth', a: 0.01, d: 0.3, peak: 0.1 }); });
def('engine-catch', 'sfx', (t, o) => { tone(t, o, { f: 130, f2: 48, type: 'sawtooth', a: 0.04, d: 2, peak: 0.12 }); hiss(t, o, { type: 'lowpass', f: 700, a: 0.03, d: 1.6, peak: 0.45 }); });
def('ember-breath', 'sfx', (t, o) => { hiss(t, o, { type: 'bandpass', f: 380, a: 0.5, d: 1.1, peak: 0.4 }); });
def('bone-tick', 'sfx', (t, o) => { for (const [k, p] of [[0, 0.3], [0.08, 0.15], [0.2, 0.08]]) tone(t + k, o, { f: rnd(900, 1200), f2: 700, type: 'triangle', a: 0.001, d: 0.05, peak: p }); });
def('rag-curl', 'sfx', (t, o) => { for (const k of [0, 0.25, 0.42, 0.54, 0.62]) hiss(t + k, o, { f: rnd(600, 1400), q: 3, a: 0.01, d: 0.07, peak: 0.2 }); });
def('roof-groan', 'sfx', (t, o) => { tone(t, o, { f: 62, f2: 54, type: 'sawtooth', a: 0.4, d: 1.3, peak: 0.12 }); hiss(t + 0.2, o, { f: 500, q: 0.8, a: 0.6, d: 1.2, peak: 0.08 }); });
def('roots-creep', 'sfx', (t, o) => { for (const k of [0.1, 0.35, 0.6, 0.9]) hiss(t + k, o, { f: rnd(300, 900), q: 3, a: 0.04, d: 0.16, peak: 0.2 }); });
def('light-on', 'sfx', (t, o) => { for (const k of [0, 0.045]) hiss(t + k, o, { f: 3200, q: 3, a: 0.001, d: 0.02, peak: 0.4 }); });
def('soil-gives', 'sfx', (t, o) => { hiss(t, o, { f: 1700, f2: 500, q: 1, a: 0.002, d: 0.09, peak: 0.8 }); hiss(t + 0.1, o, { f: 1500, f2: 600, q: 0.8, a: 0.05, d: 1.2, peak: 0.4 }); });
def('mirror-turn', 'sfx', (t, o) => { for (const k of [0, 0.2, 0.42, 0.7]) hiss(t + k, o, { f: 480, f2: 620, q: 6, a: 0.02, d: 0.1, peak: 0.25 }); });
def('wardrobe-down', 'sfx', (t, o) => { tone(t, o, { f: 70, f2: 34, a: 0.002, d: 0.5, peak: 1 }); for (const k of [0, 0.09, 0.3, 0.52]) hiss(t + k, o, { f: 700 - k * 500, q: 0.8, a: 0.002, d: 0.16, peak: 0.6 - k * 0.7 }); });
def('frost-spread', 'sfx', (t, o) => { for (let k = 0; k < 14; k++) hiss(t + k * 0.09 + (k % 3) * 0.02, o, { f: 5200 + (k * 977) % 3800, q: 5, a: 0.001, d: 0.05, peak: 0.12 + 0.08 * (k % 2) }); });
def('mirror-knock', 'sfx', (t, o) => { for (const [k, p] of [[0, 0.7], [0.2, 0.32], [0.33, 0.14]]) hiss(t + k, o, { f: 260, f2: 120, q: 2, a: 0.003, d: 0.1, peak: p }); });
def('husk-dent', 'sfx', (t, o) => { for (let k = 0; k < 5; k++) hiss(t + k * 0.03, o, { f: 3600, q: 1.2, a: 0.002, d: 0.03, peak: 0.22 }); });
def('husk-fold', 'sfx', (t, o) => { for (let k = 0; k < 12; k++) hiss(t + k * 0.13, o, { f: 2600 + 300 * (k % 4), q: 1, a: 0.004, d: 0.09, peak: 0.26 - 0.015 * k }); hiss(t, o, { f: 600, q: 0.8, a: 0.4, d: 1.4, peak: 0.2 }); }, { cooldown: 0.5 });
def('night-warning', 'sfx', (t, o) => { tone(t, o, { f: 147, type: 'sine', a: 0.4, hold: 0.5, d: 1.5, peak: 0.12 }); tone(t, o, { f: 156, type: 'sine', a: 0.4, hold: 0.5, d: 1.5, peak: 0.1 }); }, { cooldown: 3 });
def('win', 'ui', (t, o) => { for (const [k, f] of [523, 659, 784, 1047].entries()) tone(t + k * 0.16, o, { f, type: 'triangle', d: 1.2, peak: 0.13 }); }, { cooldown: 3 });
def('lose', 'ui', (t, o) => { for (const [k, f] of [392, 349, 311, 262].entries()) tone(t + k * 0.3, o, { f, type: 'sawtooth', d: 1.2, peak: 0.05 }); }, { cooldown: 3 });
// The Attack Obols' scenes (src/play/attackActs.js): rough stand-ins, a kind for several.
const ATK = {
  cloth: (t, o) => hiss(t, o, { f: 2400, q: 1.2, a: 0.01, d: 0.14, peak: 0.25 }),
  blow: (t, o) => { hiss(t, o, { type: 'lowpass', f: 700, q: 1, d: 0.13, peak: 0.6 }); tone(t, o, { f: 95, f2: 55, d: 0.16, peak: 0.45 }); },
  clang: (t, o) => { for (const f of [410, 655, 1130]) tone(t, o, { f, type: 'square', d: 0.4, peak: 0.04 }); hiss(t, o, { type: 'lowpass', f: 900, d: 0.15, peak: 0.5 }); },
  rub: (t, o) => hiss(t, o, { f: 260, f2: 520, q: 3, a: 0.1, hold: 0.1, d: 0.12, peak: 0.5 }),
  drag: (t, o) => hiss(t, o, { f: 1300, q: 0.8, a: 0.08, hold: 0.8, d: 0.4, peak: 0.25 }),
  air: (t, o) => hiss(t, o, { f: 500, f2: 1300, q: 1.6, a: 0.1, d: 0.2, peak: 0.3 }),
  breath: (t, o) => hiss(t, o, { f: 1800, q: 2, a: 0.12, d: 0.3, peak: 0.18 }),
  wind: (t, o) => hiss(t, o, { f: 380, f2: 800, q: 4, a: 0.4, hold: 0.4, d: 0.6, peak: 0.5 }),
  hum: (t, o) => { for (const f of [185, 197]) tone(t, o, { f, a: 0.15, hold: 0.7, d: 0.6, peak: 0.12 }); },
  low: (t, o) => { tone(t, o, { f: 48, f2: 34, a: 0.01, d: 1, peak: 0.6 }); hiss(t, o, { type: 'lowpass', f: 200, a: 0.02, d: 0.8, peak: 0.5 }); },
};
for (const [kind, names] of Object.entries({
  cloth: 'atk-tug atk-leaves atk-knuckles',
  blow: 'atk-yank atk-land-floor atk-land-ground atk-ram-wood atk-ram-metal atk-chair atk-guard',
  air: 'atk-fling atk-release',
  rub: 'atk-budge-wood atk-budge-metal atk-slide-wood atk-slide-metal',
  clang: 'atk-bins',
  drag: 'atk-drag-floor atk-drag-leaves',
  breath: 'atk-gasp atk-ear atk-mumble atk-shiver',
  hum: 'atk-inside atk-clamp atk-sway atk-spin atk-press atk-mark',
  wind: 'atk-draught atk-through atk-lift atk-part',
  low: 'atk-weigh atk-boom atk-ground atk-ground-big',
})) for (const name of names.split(' ')) def(name, 'sfx', ATK[kind]);

// The night, now and then (the ambience below plays it): thunder far off.
def('thunder', 'ambience', (t, o) => hiss(t, o, { type: 'lowpass', f: 180, f2: 60, q: 0.7, a: 0.6, hold: 0.4, d: 3.5, peak: 0.5 }), { cooldown: 5 });

// --- playing ---------------------------------------------------------------------------------
// opts: { at: {x, z} (world position: quieter when far from what the camera looks at), gain, rate, pan (-1 left to 1 right) }
// Returns { stop(seconds) }, to fade it out before its end; nothing if it didn't play.
export function sfx(name, opts = {}) {
  const s = S[name];
  if (!ctx || !s || soundSettings.muted || ctx.state !== 'running') return;
  const t = ctx.currentTime;
  if (t - (lastPlayed.get(name) ?? -9) < s.cooldown) return;
  lastPlayed.set(name, t);
  let gain = s.gain * (opts.gain ?? 1);
  if (opts.at) {
    const d = Math.hypot(opts.at.x - listener.x, opts.at.z - listener.z);   // cells
    gain *= Math.max(0.15, 1 - d / 14);
  }
  const out = ctx.createGain();
  out.gain.value = gain;
  if (opts.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = opts.pan; out.connect(p).connect(buses[s.bus]); } else out.connect(buses[s.bus]);
  let src = null;
  const playing = { stop(fade = 0.08) { const now = ctx.currentTime; out.gain.setTargetAtTime(0, now, fade / 3); src?.stop(now + fade * 2); } };
  const rec = recordings.get(name);
  // Only takes already loaded: a sound that waited for its file would come after its moment.
  const takes = rec?.files.filter((f) => ready.has(f)) ?? [];
  if (takes.length) {
    const fresh = takes.length > 1 ? takes.filter((f) => f !== lastTake.get(name)) : takes;
    const file = fresh[Math.floor(Math.random() * fresh.length)];
    lastTake.set(name, file);
    out.gain.value = gain * rec.gain;
    src = ctx.createBufferSource();
    src.buffer = ready.get(file);
    src.playbackRate.value = (opts.rate ?? 1) * (rec.vary ? rnd(1 - rec.vary, 1 + rec.vary) : 1);
    src.connect(out); src.start();
    src.onended = () => out.disconnect();
    return playing;
  }
  s.synth(t, out, opts);
  setTimeout(() => out.disconnect(), 6000);
  return playing;
}
// The camera's focus (src/app/loop.js), for distance.
export function setListener(x, z) { listener = { x, z }; }

function bufferFor(file) {
  if (!decoded.has(file)) {
    const bytes = pack?.[file] ? Promise.resolve(Uint8Array.from(atob(pack[file]), (c) => c.charCodeAt(0)).buffer)
      : fetch(`${base().replace(/\/?$/, '/')}${file}`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))));
    decoded.set(file, bytes
      .then((b) => ctx.decodeAudioData(b))
      .then((buf) => { ready.set(file, buf); return buf; })
      .catch((e) => { console.warn(`Sound ${file} didn't load; using the placeholder.`, e); return null; }));
  }
  return decoded.get(file);
}

// public/sounds/manifest.json: { "dice-roll": ["sounds/dice-roll-1.ogg", "sounds/dice-roll-2.ogg"],
// "amb-rain": { "files": ["sounds/rain.ogg"], "gain": 0.8 }, ... }. Each entry: a file, a list of
// variants, or { files, gain (default 1), vary (pitch spread, default 0.04; 0 for music and ambience) }.
export function readSoundManifest(m = {}) {
  const out = new Map();
  for (const [name, e] of Object.entries(m)) {
    if (name.startsWith('_')) continue;   // notes
    const files = typeof e === 'string' ? [e] : Array.isArray(e) ? e : e?.files ?? [];
    if (!files.length) continue;
    const obj = e && typeof e === 'object' && !Array.isArray(e) ? e : {};
    out.set(name, { files, gain: Number(obj.gain ?? 1), vary: Number(obj.vary ?? (name.startsWith('amb-') ? 0 : 0.04)) });
  }
  return out;
}
async function loadManifest() {
  try {
    const r = await fetch(`${base().replace(/\/?$/, '/')}sounds/manifest.json`);
    if (!r.ok) return;
    const m = await r.json();
    if (m._pack) pack = await fetch(`${base().replace(/\/?$/, '/')}${m._pack}`).then((x) => (x.ok ? x.json() : null)).catch(() => null);
    for (const [k, v] of readSoundManifest(m)) recordings.set(k, v);
    ambience.useRecordings();
    // Fetch them all, a few at a time, the first take of every sound before the second of any.
    const files = [...recordings.values()].flatMap((v) => v.files.map((f, k) => [k, f])).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    const next = async () => { while (files.length) await bufferFor(files.shift()); };
    for (let k = 0; k < 6; k++) next().then(() => { if (!files.length) pack = null; });   // (decoded: let the text go)
  } catch { /* no manifest: placeholders only */ }
}

// --- start-up: the first tap -------------------------------------------------------------------
function applyVolumes() {
  if (!ctx) return;
  master.gain.setTargetAtTime(soundSettings.muted ? 0 : soundSettings.volume, ctx.currentTime, 0.05);
  buses.ambience.gain.setTargetAtTime(soundSettings.ambience ? 0.9 : 0, ctx.currentTime, 0.3);
}
function start() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  // A gentle limiter so stacked sounds never clip.
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.ratio.value = 6;
  master.connect(comp).connect(ctx.destination);
  for (const [name, g] of [['ui', 0.8], ['sfx', 1], ['ambience', 0.9]]) { buses[name] = ctx.createGain(); buses[name].gain.value = g; buses[name].connect(master); }
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  applyVolumes();
  ambience.build();
  loadManifest();
}
if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, start, { capture: true, passive: true });
  // The UI's own sound hooks (panels.js dispatches these).
  window.addEventListener('ui-sfx', (e) => sfx(e.detail?.name));
  // Coming back to the tab: carry on.
  document.addEventListener('visibilitychange', () => { if (ctx && !document.hidden && ctx.state === 'suspended') ctx.resume(); });
}

// --- ambience ----------------------------------------------------------------------------------
// Layers, each a gain the controller moves: wind (always, stronger at midnight), rain (with the
// downpour), drone and far thunder (after). A layer named in the
// manifest (amb-wind...) loops its recording instead of the placeholder.
const ambience = (() => {
  const layers = {};    // name -> { gain, nodes: [], recorded }
  let state = { on: false, dread: 0, title: false };
  let thunderAt = 0, gustAt = 0, timer = null;
  let wind = null;      // the live wind's nodes (placeholder): { body, whoosh, bodyGain, whooshGain, leavesGain }
  const level = (name) => {
    const { on, dread, title } = state;
    if (!on) return 0;
    // No rain for now (the placeholder didn't sound like rain): it plays only once a recording is added.
    if (name === 'amb-rain' && !layers['amb-rain']?.recorded) return 0;
    if (title) return { 'amb-wind': 0.6 }[name] ?? 0;   // the title: the wind only
    return {
      'amb-wind': 0.45 + 0.3 * dread,
      'amb-rain': 0.3 + 0.45 * dread,
      'amb-drone': 0.5 * dread,
    }[name] ?? 0;
  };
  function layer(name) {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(buses.ambience);
    layers[name] = { gain: g, nodes: [], recorded: false };
    return g;
  }
  // A looping stereo buffer from sample arrays.
  function loopBuffer(chans) {
    const b = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate);
    chans.forEach((d, c) => b.copyToChannel(d, c));
    return b;
  }
  function build() {
    // Wind through the trees: soft (pink) noise, low-passed — the body of the gust — and a breathier
    // band above it, both swelling with each gust; the leaves (a high, quiet rustle) follow the
    // strong gusts. tick() sets each new gust: how strong, how fast it comes and goes.
    const windOut = layer('amb-wind');
    const len = ctx.sampleRate * 4;
    const pink = loopBuffer([pinkNoise(len), pinkNoise(len)]);
    const branch = (type, f, q, gain) => {
      const s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = pink; s.loop = true;
      flt.type = type; flt.frequency.value = f; flt.Q.value = q; g.gain.value = gain;
      s.connect(flt).connect(g).connect(windOut); s.start(0, Math.random() * 4);
      layers['amb-wind'].nodes.push(s);
      return { flt, g };
    };
    const body = branch('lowpass', 420, 0.5, 0.5), whoosh = branch('bandpass', 750, 0.9, 0.12), leaves = branch('bandpass', 3000, 0.7, 0.02);
    wind = { body: body.flt, whoosh: whoosh.flt, bodyGain: body.g, whooshGain: whoosh.g, leavesGain: leaves.g };
    // Rain: no placeholder (silent until public/sounds/manifest.json lists an amb-rain recording).
    layer('amb-rain');
    // Drone: two low sines a few hertz apart, beating.
    const drone = layer('amb-drone');
    for (const f of [55, 58.3, 110.4]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.value = f > 100 ? 0.05 : 0.14;
      o.connect(g).connect(drone); o.start();
      layers['amb-drone'].nodes.push(o);
    }
    timer = setInterval(tick, 250);
    apply();
  }
  // Swap a layer's placeholder for its looping recording, once the manifest is read.
  function useRecordings() {
    for (const name of Object.keys(layers)) {
      const rec = recordings.get(name);
      if (!rec) continue;
      bufferFor(rec.files[0]).then((buf) => {
        if (!buf) return;
        for (const n of layers[name].nodes) { try { n.stop(); } catch { /* stopped */ } }
        const s = ctx.createBufferSource();
        s.buffer = buf; s.loop = true;
        const g = ctx.createGain(); g.gain.value = rec.gain;
        s.connect(g).connect(layers[name].gain); s.start();
        layers[name].nodes = [s];
        layers[name].recorded = true;
        apply();
      });
    }
  }
  function apply() {
    if (!ctx) return;
    for (const name of Object.keys(layers)) layers[name].gain.gain.setTargetAtTime(level(name), ctx.currentTime, 1.5);
  }
  function tick() {
    if (!ctx || ctx.state !== 'running' || !state.on || soundSettings.muted || !soundSettings.ambience) return;
    const t = ctx.currentTime;
    // Wind: a new gust every few seconds — how strong (mostly gentle, now and then a big one) and how
    // fast it swells and dies away.
    if (wind && !layers['amb-wind'].recorded && t > gustAt) {
      const g = Math.random() ** 1.6, tau = rnd(0.9, 2.4);
      wind.bodyGain.gain.setTargetAtTime(0.12 + 0.7 * g, t, tau);
      wind.body.frequency.setTargetAtTime(300 + 500 * g, t, tau);
      wind.whooshGain.gain.setTargetAtTime(0.02 + 0.26 * g, t, tau);
      wind.whoosh.frequency.setTargetAtTime(600 + 500 * g, t, tau);
      wind.leavesGain.gain.setTargetAtTime(0.01 + 0.09 * g * g, t, tau * 0.8);
      gustAt = t + rnd(2.5, 7);
    }
    // Far thunder after midnight, every 20-50 s.
    if (state.dread > 0.5 && t > thunderAt) {
      if (thunderAt) sfx('thunder', { gain: state.dread * rnd(0.6, 1) });
      thunderAt = t + rnd(20, 50);
    }
  }
  return {
    build, useRecordings,
    set(next) {
      const changed = next.on !== state.on || !!next.title !== !!state.title || Math.abs(next.dread - state.dread) > 0.02;
      state = { ...state, ...next };
      if (changed) apply();
    },
    stop() { clearInterval(timer); },
  };
})();
// The game (or the title) says whether the night is up, and how far past midnight (0..1).
export function setAmbience({ on = false, dread = 0, title = false } = {}) { if (ctx) ambience.set({ on, dread, title }); }
export const soundRunning = () => !!ctx && ctx.state === 'running';

// More → Sound: sound on/off, volume, night ambience on/off (index.html #soundOn, #soundVol, #soundAmb).
function wireSettings() {
  const on = document.getElementById('soundOn'), vol = document.getElementById('soundVol'), amb = document.getElementById('soundAmb');
  if (!on || !vol || !amb) return;
  on.checked = !soundSettings.muted;
  vol.value = String(Math.round(soundSettings.volume * 100));
  amb.checked = soundSettings.ambience;
  on.addEventListener('change', () => saveSoundSettings({ muted: !on.checked }));
  vol.addEventListener('input', () => saveSoundSettings({ volume: Number(vol.value) / 100 }));
  vol.addEventListener('change', () => sfx('ui-tap'));
  amb.addEventListener('change', () => saveSoundSettings({ ambience: amb.checked }));
}
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wireSettings); else wireSettings();
}
