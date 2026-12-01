// The night's placeholder ambience, made from numbers (src/app/sound.js plays it; no files).
//
// Pure functions that fill sample arrays, so they can be tested (tests/sound.test.js) and listened to
// off-line (tools/ambiencePreview.mjs writes them to .wav):
//   pinkNoise(): soft noise, its energy falling with pitch (−3 dB an octave) like wind and distant water,
//     not the bright hiss of white noise;
//   rainLoop(): rain on asphalt: hundreds of small taps a second (each a tiny ringing burst at its own
//     pitch and loudness, most of them faint, a few close and clear) over a quiet, dark wash. The taps
//     wrap round the end, so the loop has no seam.
// The wind is shaped live in sound.js (gusts that rise and fall at random, and leaves rustling with
// them), from pinkNoise().

// A seeded generator, so a test (or a preview) is the same every time.
export function seeded(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pink noise (Paul Kellet's filter), peak `peak`.
export function pinkNoise(length, rand = Math.random, peak = 0.5) {
  const out = new Float32Array(length);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
    b6 = w * 0.115926;
  }
  return normalize(out, peak);
}

function normalize(a, peak) {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i]));
  if (m > 0) for (let i = 0; i < a.length; i++) a[i] *= peak / m;
  return a;
}
// One-pole filters, in place.
function lowpass(a, f, sr) {
  const k = 1 - Math.exp((-2 * Math.PI * f) / sr);
  let y = 0;
  for (let i = 0; i < a.length; i++) { y += k * (a[i] - y); a[i] = y; }
  return a;
}
function highpass(a, f, sr) {
  const k = 1 - Math.exp((-2 * Math.PI * f) / sr);
  let low = 0;
  for (let i = 0; i < a.length; i++) { low += k * (a[i] - low); a[i] -= low; }
  return a;
}

// Rain on asphalt: `seconds` long, one array per channel (each channel its own drops, so it's wide).
// `rate`: taps a second in each channel.
export function rainLoop(sr, seconds = 6, { channels = 2, rate = 110, rand = Math.random } = {}) {
  const n = Math.round(sr * seconds);
  const out = [];
  for (let c = 0; c < channels; c++) {
    // The wash: pink noise kept between ~350 Hz and ~2.2 kHz, quiet.
    const bed = highpass(lowpass(pinkNoise(n, rand, 1), 2200, sr), 350, sr);
    normalize(bed, 0.05);
    // The taps.
    const taps = new Float32Array(n);
    const count = Math.round(rate * seconds);
    for (let k = 0; k < count; k++) {
      const at = Math.floor(rand() * n);
      const u = rand();
      const amp = 0.015 + 0.32 * u ** 4;                          // mostly faint, now and then close
      const f = 1400 + rand() * 3600 - u * 600;                    // nearer drops a little lower
      const len = Math.floor(sr * (0.006 + rand() * 0.016 + u * 0.01));
      const tau = len / 4;
      // A tiny ringing burst: noise through a resonant band-pass (RBJ), fading out.
      const w0 = (2 * Math.PI * f) / sr, q = 1.6 + rand() * 2, alpha = Math.sin(w0) / (2 * q);
      const a0 = 1 + alpha, b0 = alpha / a0, b2 = -alpha / a0, a1 = (-2 * Math.cos(w0)) / a0, a2 = (1 - alpha) / a0;
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let j = 0; j < len; j++) {
        const x = (rand() * 2 - 1) * Math.exp(-j / tau);
        const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y;
        taps[(at + j) % n] += y * amp * 3;
      }
    }
    lowpass(taps, 7000, sr);                                       // no glassy top
    const mix = new Float32Array(n);
    for (let i = 0; i < n; i++) mix[i] = bed[i] + taps[i];
    out.push(normalize(mix, 0.6));
  }
  return out;
}
