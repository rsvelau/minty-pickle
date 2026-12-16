// Discoveries: how a cell changes when evidence is found there.
//
// Observations and Attack cards leave a mark painted onto the cell (frost,
// claw gouges, pooled blood, howl rings...). A Lair transforms its cell
// for good: an opened grave, a cave mouth, a scorched transformation site, a
// ritual circle, a ruin, a wrecked room, a pit of darkness, each with a
// coloured glow. The Initiative spawn marker lives here too.
//
// update(list): list = [{ cell, visual, lair }] (the evidence found so far).
// Each visual is drawn once into a canvas texture and shared.
import * as THREE from 'three';
import { m } from '../core/scale.js';

const S = 256; // decal texture size

// --- decal painters (canvas 2D, centre = cell centre) ---------------------------
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); }
export const PAINT = {
  frost(g, r) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 120);
    gr.addColorStop(0, 'rgba(210,235,255,0.75)'); gr.addColorStop(1, 'rgba(160,200,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(235,248,255,0.85)'; g.lineWidth = 1.5;
    for (let k = 0; k < 26; k++) { // frost ferns
      let x = 128 + (r() - 0.5) * 180, y = 128 + (r() - 0.5) * 180, a = r() * 6.3;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 6; s++) { a += (r() - 0.5); x += Math.cos(a) * 8; y += Math.sin(a) * 8; g.lineTo(x, y); }
      g.stroke();
    }
  },
  howl(g) {
    g.strokeStyle = 'rgba(200,190,255,0.7)';
    for (let k = 1; k <= 4; k++) { g.lineWidth = 5 - k; g.beginPath(); g.arc(128, 128, k * 28, 0, Math.PI * 2); g.stroke(); }
  },
  claws(g, r) {
    g.strokeStyle = 'rgba(25,12,8,0.9)'; g.lineCap = 'round';
    for (const off of [-30, 0, 30]) {
      g.lineWidth = 9; g.beginPath(); g.moveTo(70 + off, 50); g.quadraticCurveTo(120 + off, 128, 160 + off + r() * 10, 210); g.stroke();
      g.strokeStyle = 'rgba(120,70,50,0.6)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(25,12,8,0.9)';
    }
  },
  carcass(g, r) { PAINT.blood(g, r, 0.7); PAINT.bones(g, r); },
  tracks(g, r) {
    g.fillStyle = 'rgba(20,16,14,0.85)';
    for (let k = 0; k < 6; k++) {
      const x = 60 + k * 28 + (k % 2) * 8, y = 210 - k * 32;
      g.beginPath(); g.ellipse(x, y, 9, 13, 0.4, 0, Math.PI * 2); g.fill();
      for (let t = 0; t < 4; t++) { g.beginPath(); g.arc(x - 9 + t * 6, y - 17, 3.5, 0, Math.PI * 2); g.fill(); }
    }
    void r;
  },
  sulfur(g, r) {
    const gr = g.createRadialGradient(128, 128, 5, 128, 128, 125);
    gr.addColorStop(0, 'rgba(220,200,60,0.7)'); gr.addColorStop(0.6, 'rgba(120,100,20,0.4)'); gr.addColorStop(1, 'rgba(60,50,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(30,25,10,0.8)';
    for (let k = 0; k < 40; k++) { g.beginPath(); g.arc(30 + r() * 196, 30 + r() * 196, 2 + r() * 4, 0, 7); g.fill(); }
  },
  scattered(g, r) {
    // Dropped belongings: a shoe, a torn bag, papers.
    g.fillStyle = 'rgba(230,225,210,0.8)';
    for (let k = 0; k < 6; k++) { g.save(); g.translate(40 + r() * 170, 40 + r() * 170); g.rotate(r() * 6); g.fillRect(-10, -14, 20, 28); g.restore(); }
    g.fillStyle = 'rgba(60,40,30,0.9)'; g.beginPath(); g.ellipse(160, 90, 22, 10, 0.5, 0, 7); g.fill();
    g.fillStyle = 'rgba(40,60,90,0.9)'; g.fillRect(80, 150, 40, 30);
  },
  withered(g, r) {
    g.strokeStyle = 'rgba(70,55,40,0.9)'; g.lineWidth = 3;
    for (let k = 0; k < 14; k++) {
      const x = 30 + r() * 196, y = 30 + r() * 196;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 40, y + (r() - 0.5) * 40); g.stroke();
    }
    g.fillStyle = 'rgba(90,20,30,0.85)';
    for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(30 + r() * 196, 30 + r() * 196, 4 + r() * 4, 0, 7); g.fill(); }
  },
  bones(g, r) {
    g.fillStyle = 'rgba(230,222,200,0.95)';
    for (let k = 0; k < 7; k++) {
      g.save(); g.translate(50 + r() * 156, 50 + r() * 156); g.rotate(r() * 6.3);
      g.fillRect(-20, -3, 40, 6);
      for (const e of [-20, 20]) { g.beginPath(); g.arc(e, -3, 5, 0, 7); g.arc(e, 3, 5, 0, 7); g.fill(); }
      g.restore();
    }
  },
  sparks(g, r) {
    PAINT.scattered(g, r);
    g.strokeStyle = 'rgba(255,240,180,0.9)'; g.lineWidth = 2;
    for (let k = 0; k < 10; k++) { const x = 128 + (r() - 0.5) * 120, y = 128 + (r() - 0.5) * 120; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 30, y + (r() - 0.5) * 30); g.stroke(); }
  },
  static(g, r) {
    for (let y = 40; y < 216; y += 4) {
      g.fillStyle = `rgba(${150 + r() * 100},${150 + r() * 100},${170 + r() * 80},${0.15 + r() * 0.35})`;
      g.fillRect(40 + r() * 30, y, 120 + r() * 60, 2);
    }
  },
  cracks(g, r) {
    g.strokeStyle = 'rgba(10,8,6,0.95)'; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      let x = 128, y = 128, a = (k / 5) * 6.3 + r();
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 8; s++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * 15; y += Math.sin(a) * 15; g.lineTo(x, y); }
      g.stroke();
    }
  },
  puddles(g, r) {
    g.fillStyle = 'rgba(40,70,90,0.65)';
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(50 + r() * 156, 50 + r() * 156, 18 + r() * 22, 10 + r() * 12, r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(180,210,230,0.5)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(60 + r() * 136, 60 + r() * 136, 12, 6, 0, 0, 7); g.stroke(); }
  },
  whispers(g, r) {
    g.fillStyle = 'rgba(200,210,255,0.55)';
    g.font = 'italic 22px Georgia, serif';
    const words = ['help', 'stay', 'below', 'listen', 'go', 'mine'];
    for (let k = 0; k < 7; k++) { g.save(); g.translate(30 + r() * 180, 40 + r() * 180); g.rotate((r() - 0.5) * 1.2); g.fillText(words[k % words.length], 0, 0); g.restore(); }
  },
  blood(g, r, a = 0.9) {
    g.fillStyle = `rgba(110,8,14,${a})`;
    g.beginPath(); g.ellipse(128, 128, 60, 42, r(), 0, 7); g.fill();
    for (let k = 0; k < 16; k++) { g.beginPath(); g.arc(128 + (r() - 0.5) * 200, 128 + (r() - 0.5) * 200, 3 + r() * 9, 0, 7); g.fill(); }
  },
  sickness(g, r) {
    g.fillStyle = 'rgba(150,170,60,0.55)';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(50 + r() * 156, 50 + r() * 156, 20, 12, r() * 3, 0, 7); g.fill(); }
    PAINT.scattered(g, r);
  },
  motes(g, r) {
    for (let k = 0; k < 30; k++) {
      const x = 30 + r() * 196, y = 30 + r() * 196;
      const gr = g.createRadialGradient(x, y, 0, x, y, 9);
      gr.addColorStop(0, 'rgba(255,240,140,1)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
      g.fillStyle = gr; g.fillRect(x - 9, y - 9, 18, 18);
    }
  },
  shadow(g, r) {
    const gr = g.createRadialGradient(128, 128, 20, 128, 128, 126);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(0,0,0,0.9)';
    for (let k = 0; k < 6; k++) { g.save(); g.translate(128, 128); g.rotate(k + r()); g.beginPath(); g.ellipse(70, 0, 50, 8, 0, 0, 7); g.fill(); g.restore(); }
  },
  struggle(g, r) {
    PAINT.blood(g, r, 0.6);
    g.strokeStyle = 'rgba(40,20,15,0.8)'; g.lineWidth = 6; g.lineCap = 'round';
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(60 + r() * 40, 60 + r() * 140); g.lineTo(150 + r() * 60, 60 + r() * 140); g.stroke(); }
  },
  psychic(g) {
    g.strokeStyle = 'rgba(120,150,255,0.75)';
    for (let k = 0; k < 7; k++) { g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 14 + k * 16, k * 0.7, k * 0.7 + 4.2); g.stroke(); }
  },
  ectoplasm(g, r) {
    g.fillStyle = 'rgba(120,255,160,0.55)';
    g.beginPath(); g.ellipse(128, 128, 70, 45, r(), 0, 7); g.fill();
    for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(128 + (r() - 0.5) * 190, 128 + (r() - 0.5) * 190, 5 + r() * 10, 0, 7); g.fill(); }
  },
  glass(g, r) {     // Mangled Window: shattered glass and a bent frame
    g.strokeStyle = 'rgba(200,225,240,0.85)'; g.lineWidth = 1.5;
    for (let k = 0; k < 22; k++) {
      const x = 40 + r() * 176, y = 40 + r() * 176, s = 6 + r() * 14;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + s * 0.3); g.lineTo(x + s * 0.4, y + s); g.closePath();
      g.fillStyle = 'rgba(170,205,225,0.35)'; g.fill(); g.stroke();
    }
    g.strokeStyle = 'rgba(60,40,30,0.9)'; g.lineWidth = 6;
    g.beginPath(); g.moveTo(50, 70); g.lineTo(140, 60); g.lineTo(200, 110); g.stroke();
  },
  shriek(g) {       // Inhuman Shriek: jagged sound rings
    g.strokeStyle = 'rgba(255,170,200,0.75)'; g.lineWidth = 2.5;
    for (let k = 1; k <= 3; k++) {
      g.beginPath();
      for (let a = 0; a <= 36; a++) {
        const t = (a / 36) * Math.PI * 2, rr = k * 36 + (a % 2 ? 6 : -6);
        const x = 128 + Math.cos(t) * rr, y = 128 + Math.sin(t) * rr;
        a ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
    }
  },
  terror(g, r) {    // Lingering Terror: frantic scratches and dropped light
    PAINT.scattered(g, r);
    g.strokeStyle = 'rgba(15,10,10,0.85)'; g.lineWidth = 2;
    for (let k = 0; k < 18; k++) { const x = 40 + r() * 176, y = 40 + r() * 176; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 50, y + (r() - 0.5) * 50); g.stroke(); }
  },
  symbols(g, r) {   // Esoteric Symbols: chalked sigils
    g.strokeStyle = 'rgba(230,230,220,0.85)'; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) {
      const x = 50 + r() * 156, y = 50 + r() * 156, s = 16 + r() * 12;
      g.beginPath(); g.arc(x, y, s, 0, 7); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x + s * 0.6, y + s * 0.8); g.stroke();
    }
  },
  lightning(g, r) { // Distant Thunder: a lightning-scorched fork
    g.strokeStyle = 'rgba(20,15,10,0.95)'; g.lineWidth = 7;
    let x = 128, y = 20; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 8; k++) { x += (r() - 0.5) * 50; y += 26; g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(190,210,255,0.6)'; g.lineWidth = 2; g.stroke();
  },
  eyes(g, r) {      // Feeling of Being Watched: eyes in the dark
    PAINT.shadow(g, r);
    for (let k = 0; k < 4; k++) {
      const x = 60 + r() * 136, y = 60 + r() * 136;
      for (const dx of [-9, 9]) {
        const gr = g.createRadialGradient(x + dx, y, 0, x + dx, y, 7);
        gr.addColorStop(0, 'rgba(255,230,120,1)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
        g.fillStyle = gr; g.fillRect(x + dx - 7, y - 7, 14, 14);
      }
    }
  },
  lethargy(g, r) {  // Severe Lethargy: a slumped shape and spilled pills
    g.fillStyle = 'rgba(30,25,25,0.6)'; g.beginPath(); g.ellipse(128, 128, 70, 30, 0.3, 0, 7); g.fill();
    g.fillStyle = 'rgba(240,240,230,0.9)';
    for (let k = 0; k < 14; k++) { g.beginPath(); g.ellipse(60 + r() * 136, 60 + r() * 136, 4, 2.5, r() * 3, 0, 7); g.fill(); }
  },
  remains(g, r) { PAINT.withered(g, r); PAINT.bones(g, r); },
  // --- lairs (painted under their 3D pieces) ---
  scorched(g, r) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128);
    gr.addColorStop(0, 'rgba(5,3,2,0.97)'); gr.addColorStop(0.7, 'rgba(25,15,8,0.85)'); gr.addColorStop(1, 'rgba(25,15,8,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    PAINT.bones(g, r);
    g.fillStyle = 'rgba(90,60,40,0.9)';
    for (let k = 0; k < 5; k++) { g.save(); g.translate(60 + r() * 136, 60 + r() * 136); g.rotate(r() * 6); g.fillRect(-16, -5, 32, 10); g.restore(); }
  },
  grave(g, r) {
    g.fillStyle = 'rgba(60,42,28,0.95)';
    g.beginPath(); g.ellipse(128, 128, 110, 80, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(5,4,3,1)'; g.fillRect(88, 70, 80, 120);
    void r;
  },
  cave(g, r) {
    g.fillStyle = 'rgba(40,60,40,0.85)';
    for (let k = 0; k < 14; k++) { g.beginPath(); g.arc(30 + r() * 196, 30 + r() * 196, 10 + r() * 22, 0, 7); g.fill(); }
    PAINT.puddles(g, r);
  },
  ritual(g) {
    g.strokeStyle = 'rgba(255,60,40,0.95)'; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
    g.beginPath(); g.arc(128, 128, 84, 0, 7); g.stroke();
    g.beginPath();
    for (let k = 0; k <= 5; k++) { const a = -Math.PI / 2 + (k * 2 * 2 * Math.PI) / 5; const x = 128 + Math.cos(a) * 84, y = 128 + Math.sin(a) * 84; k ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
  },
  ruin(g, r) { PAINT.blood(g, r, 0.8); PAINT.cracks(g, r); },
  room(g, r) { PAINT.scattered(g, r); PAINT.cracks(g, r); PAINT.whispers(g, r); },
  pit(g) {
    const gr = g.createRadialGradient(128, 128, 30, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.92)'); gr.addColorStop(1, 'rgba(10,0,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  },
  // Initiative: where the monster will rise.
  spawn(g) {
    g.strokeStyle = 'rgba(255,40,30,1)'; g.lineWidth = 7;
    g.beginPath(); g.arc(128, 128, 110, 0, 7); g.stroke();
    g.setLineDash([14, 10]); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 88, 0, 7); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(255,60,40,0.95)'; g.font = 'bold 84px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('☠', 128, 132);
  },
  sigil(g) { PAINT.ritual(g); },
  // Without a Trace (Shambler): newspaper clippings about the vanished, scattered and overlapping.
  newspaper(g, r) {
    for (let k = 0; k < 5; k++) {
      g.save();
      g.translate(70 + r() * 116, 70 + r() * 116);
      g.rotate((r() - 0.5) * 1.2);
      const w = 70 + r() * 30, h = 90 + r() * 30;
      g.fillStyle = 'rgba(214,206,182,0.92)'; g.fillRect(-w / 2, -h / 2, w, h);
      g.fillStyle = 'rgba(30,28,24,0.9)'; g.fillRect(-w / 2 + 6, -h / 2 + 6, w - 12, 9);          // headline
      g.fillStyle = 'rgba(70,66,58,0.7)';
      for (let l = 0; l < 7; l++) g.fillRect(-w / 2 + 6, -h / 2 + 22 + l * 9, (w - 12) * (0.6 + r() * 0.4), 3);
      g.fillStyle = 'rgba(90,86,78,0.6)'; g.fillRect(w / 2 - 28, -h / 2 + 22, 20, 24);              // a photo
      g.restore();
    }
  },
  // Shimmering Air (Shambler): a heat-haze of bent light, faint green and violet.
  shimmer(g, r) {
    for (let k = 0; k < 9; k++) {
      g.strokeStyle = k % 2 ? 'rgba(150,110,230,0.45)' : 'rgba(110,220,170,0.4)';
      g.lineWidth = 3 + r() * 3;
      g.beginPath();
      const y0 = 40 + k * 22;
      for (let x = 20; x <= 236; x += 8) g.lineTo(x, y0 + Math.sin(x / 18 + k) * 7);
      g.stroke();
    }
  },
  // Looping Hallways (Lesser Rakshasa): the same corridor, framed again and again, smaller each time.
  loop(g) {
    for (let k = 0; k < 7; k++) {
      const s0 = 110 - k * 15;
      g.strokeStyle = `rgba(${200 - k * 18},${170 - k * 18},${120 - k * 10},${0.85 - k * 0.08})`;
      g.lineWidth = 5 - k * 0.5;
      g.strokeRect(128 - s0, 128 - s0 * 1.15, s0 * 2, s0 * 2.3);
    }
  },
  // Waking Nightmare (Lesser Rakshasa): a staring eye in the dark, bloodshot.
  nightmare(g, r) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 120);
    gr.addColorStop(0, 'rgba(120,20,30,0.55)'); gr.addColorStop(1, 'rgba(20,0,10,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(235,225,210,0.9)';
    g.beginPath(); g.ellipse(128, 128, 70, 34, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(190,30,40,0.7)'; g.lineWidth = 1.5;
    for (let k = 0; k < 14; k++) { const a = r() * 6.28; g.beginPath(); g.moveTo(128 + Math.cos(a) * 64, 128 + Math.sin(a) * 30); g.lineTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 18); g.stroke(); }
    g.fillStyle = 'rgba(160,20,20,0.95)'; g.beginPath(); g.arc(128, 128, 22, 0, 7); g.fill();
    g.fillStyle = 'rgba(10,0,0,1)'; g.beginPath(); g.arc(128, 128, 10, 0, 7); g.fill();
  },
  // Knotted Hair (the Mare): long dark hairs on the floor, twisted into tight knots and loops (mare-locks).
  knots(g, r) {
    for (let k = 0; k < 11; k++) {
      g.strokeStyle = k % 3 ? 'rgba(38,28,22,0.85)' : 'rgba(92,70,48,0.8)';
      g.lineWidth = 1.2 + r() * 1.3;
      const cx = 50 + r() * 156, cy = 50 + r() * 156, a0 = r() * 6.28;
      g.beginPath();
      g.moveTo(cx + Math.cos(a0) * 60, cy + Math.sin(a0) * 60);
      // a strand that winds into a knot and out again
      for (let t = 0; t <= 1; t += 0.04) {
        const w = 14 * Math.sin(t * Math.PI);
        const a = a0 + Math.PI + t * 9;
        g.lineTo(cx + Math.cos(a0) * 60 * (1 - 2 * t) + Math.cos(a) * w, cy + Math.sin(a0) * 60 * (1 - 2 * t) + Math.sin(a) * w);
      }
      g.stroke();
    }
  },
  // Gates Flung Open (the Dullahan): a door torn half off its hinges, the lock burst, splinters across the floor.
  gates(g, r) {
    g.strokeStyle = 'rgba(70,48,30,0.85)'; g.lineWidth = 3;
    for (let k = 0; k < 16; k++) {
      const x = 40 + r() * 176, y = 150 + r() * 80, a = r() * 6.28, l = 8 + r() * 18;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.save(); g.translate(128, 120); g.rotate(-0.5);
    g.fillStyle = 'rgba(96,64,38,0.92)'; g.fillRect(-34, -70, 68, 130);                          // the door, askew
    g.strokeStyle = 'rgba(40,26,16,0.9)'; g.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(k * 13, -68); g.lineTo(k * 13, 58); g.stroke(); }
    g.fillStyle = 'rgba(150,150,140,0.9)'; g.fillRect(18, -6, 12, 16);                           // the burst lock
    g.fillStyle = 'rgba(20,12,8,0.95)'; g.fillRect(21, 0, 5, 6);
    g.restore();
  },
  // Spoiled Offerings (the Preta): bowls of food left out overnight, rotted grey-green, one licked clean, joss sticks
  // burnt down to stubs.
  offerings(g, r) {
    for (const [x, y, full] of [[80, 110, 1], [150, 96, 1], [120, 170, 0]]) {
      g.fillStyle = 'rgba(200,190,170,0.9)'; g.beginPath(); g.ellipse(x, y, 30, 18, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = full ? 'rgba(110,120,70,0.9)' : 'rgba(170,160,140,0.9)'; g.beginPath(); g.ellipse(x, y, 22, 12, 0, 0, Math.PI * 2); g.fill();
      if (full) for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(60,70,40,0.8)'; g.beginPath(); g.arc(x - 14 + r() * 28, y - 6 + r() * 12, 2 + r() * 3, 0, 7); g.fill(); }
    }
    g.strokeStyle = 'rgba(90,40,30,0.9)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { const x = 190 + k * 9; g.beginPath(); g.moveTo(x, 150); g.lineTo(x + 2, 128 + r() * 8); g.stroke(); }   // stubs
    g.fillStyle = 'rgba(160,150,140,0.6)'; for (let k = 0; k < 10; k++) { g.beginPath(); g.arc(186 + r() * 40, 150 + r() * 10, 1.5, 0, 7); g.fill(); }   // ash
  },
  // Creaking Wheels (the Ankou): two deep cart ruts down the street, a dropped linchpin, and the creak itself as
  // short pale arcs hanging over the ruts.
  creak(g, r) {
    g.strokeStyle = 'rgba(30,22,16,0.85)'; g.lineCap = 'round';
    for (const off of [-34, 34]) {
      g.lineWidth = 11; g.beginPath(); g.moveTo(128 + off, 10); g.quadraticCurveTo(128 + off + (r() - 0.5) * 20, 128, 128 + off, 246); g.stroke();
      g.strokeStyle = 'rgba(90,70,50,0.5)'; g.lineWidth = 3; g.stroke(); g.strokeStyle = 'rgba(30,22,16,0.85)';
    }
    g.save(); g.translate(150, 170); g.rotate(0.6);                                                // the linchpin
    g.fillStyle = 'rgba(120,110,100,0.95)'; g.fillRect(-3, -16, 6, 32); g.beginPath(); g.arc(0, -18, 6, 0, 7); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(220,215,190,0.55)'; g.lineWidth = 2;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(128, 90, 18 + k * 12, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  },
  // Phantom Lights (the Lantern Man): pale yellow-green lights hanging in the dark where no one walks, and a lantern
  // dropped and smashed, its glass in shards.
  phantomLights(g, r) {
    for (const [x, y, s] of [[70, 70, 30], [170, 54, 22], [200, 120, 16], [110, 120, 12]]) {
      const gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, 'rgba(250,255,190,0.95)'); gr.addColorStop(0.4, 'rgba(200,240,120,0.5)'); gr.addColorStop(1, 'rgba(150,200,80,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
    }
    g.save(); g.translate(128, 196); g.rotate(-0.5);                                                  // the lantern, on its side
    g.strokeStyle = 'rgba(40,34,26,0.95)'; g.lineWidth = 4; g.strokeRect(-18, -24, 36, 48);
    g.beginPath(); g.arc(0, -30, 9, Math.PI, 0); g.stroke();
    g.restore();
    g.fillStyle = 'rgba(210,230,240,0.75)';
    for (let k = 0; k < 9; k++) { const x = 96 + r() * 80, y = 200 + r() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6 + r() * 6, y + 2); g.lineTo(x + 2, y + 7 + r() * 4); g.fill(); }
  },
  // Sickly Sweet Scent (the Pontianak): frangipani blossoms where none grow, the outer ones browning to rot, and a
  // haze drifting off them.
  sweetScent(g, r) {
    const gr = g.createRadialGradient(128, 128, 10, 128, 128, 120);
    gr.addColorStop(0, 'rgba(255,236,200,0.35)'); gr.addColorStop(1, 'rgba(255,236,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    [[96, 100, 0], [160, 92, 0], [128, 150, 0], [70, 170, 1], [190, 170, 1], [130, 210, 1]].forEach(([x, y, rot]) => {
      for (let k = 0; k < 5; k++) {
        const a = k * 1.2566 + r() * 0.2;
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = rot ? 'rgba(130,96,52,0.9)' : 'rgba(250,246,232,0.95)';
        g.beginPath(); g.ellipse(0, -12, 7, 13, 0.3, 0, 7); g.fill();
        g.restore();
      }
      g.fillStyle = rot ? 'rgba(90,64,30,0.95)' : 'rgba(250,206,70,0.95)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();
    });
  },
  // Torn Talismans (the Jiangshi): strips of yellow paper torn from a doorframe, red brush strokes on them.
  talismans(g, r) {
    for (const [x, y, a] of [[80, 90, -0.3], [150, 70, 0.2], [180, 160, 0.5], [100, 180, -0.1]]) {
      g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 0.2);
      g.fillStyle = 'rgba(236,200,60,0.95)';
      g.beginPath(); g.moveTo(-14, -40); g.lineTo(14, -40); g.lineTo(14, 18); g.lineTo(6, 26); g.lineTo(0, 16); g.lineTo(-6, 30); g.lineTo(-14, 20); g.fill();
      g.strokeStyle = 'rgba(190,30,24,0.95)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(-6, -32); g.lineTo(6, -32); g.moveTo(0, -36); g.lineTo(0, 8); g.moveTo(-7, -14); g.lineTo(7, -18); g.moveTo(-6, 0); g.lineTo(6, -4); g.stroke();
      g.restore();
    }
  },
  // Crumbled Clay (the Golem): great grey footprints of river clay, dried and flaking at the edges, clods broken off.
  clay(g, r) {
    for (const [x, y, a] of [[90, 200, -0.15], [150, 140, 0.1], [100, 70, -0.1]]) {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = 'rgba(128,122,110,0.92)'; g.beginPath(); g.ellipse(0, 0, 22, 36, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(88,82,72,0.9)'; g.beginPath(); g.ellipse(0, 4, 14, 26, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(170,164,150,0.8)'; g.lineWidth = 1.5;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-14 + r() * 28, -20 + r() * 40); g.lineTo(-14 + r() * 28, -20 + r() * 40); g.stroke(); }   // cracks
      g.restore();
    }
    g.fillStyle = 'rgba(140,134,120,0.9)';
    for (let k = 0; k < 9; k++) { g.beginPath(); g.arc(40 + r() * 180, 30 + r() * 200, 3 + r() * 5, 0, 7); g.fill(); }   // clods
  },
  // Discarded Mask (Kuchisake-onna): a white face mask in the gutter, its ear loops snapped, torn at both cheeks, and
  // red smears beside it.
  mask(g, r) {
    g.save(); g.translate(128, 132); g.rotate(-0.25);
    g.fillStyle = 'rgba(244,244,238,0.96)'; g.beginPath(); g.moveTo(-50, -26); g.quadraticCurveTo(0, -40, 50, -26); g.lineTo(46, 22); g.quadraticCurveTo(0, 44, -46, 22); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(190,190,180,0.9)'; g.lineWidth = 2;
    for (const y of [-12, 0, 12]) { g.beginPath(); g.moveTo(-40, y); g.lineTo(40, y); g.stroke(); }   // the pleats
    g.strokeStyle = 'rgba(160,20,24,0.9)'; g.lineWidth = 3;
    for (const s0 of [-1, 1]) { g.beginPath(); g.moveTo(s0 * 46, 4); g.lineTo(s0 * 28, 10); g.stroke(); }   // torn at the cheeks
    g.strokeStyle = 'rgba(230,230,224,0.9)'; g.lineWidth = 2;
    for (const s0 of [-1, 1]) { g.beginPath(); g.moveTo(s0 * 50, -20); g.quadraticCurveTo(s0 * 70, -34, s0 * 62, -50); g.stroke(); }   // snapped loops
    g.restore();
    g.fillStyle = 'rgba(140,16,20,0.75)';
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(70 + r() * 120, 190 + r() * 40, 4 + r() * 8, 2 + r() * 3, r() * 3, 0, 7); g.fill(); }
  },
  // Leathery Wingbeats (the Manananggal): roof thatch torn and scattered, and two great bat-wing shadows passing over.
  wings(g, r) {
    g.strokeStyle = 'rgba(150,120,60,0.85)'; g.lineWidth = 2;
    for (let k = 0; k < 26; k++) { const x = 30 + r() * 196, y = 150 + r() * 90, a = r() * Math.PI; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 18, y + Math.sin(a) * 18); g.stroke(); }   // thatch
    g.fillStyle = 'rgba(14,10,14,0.55)';
    for (const [cx, cy, s] of [[128, 80, 1], [80, 140, 0.6]]) {
      g.beginPath(); g.moveTo(cx, cy);
      for (const side of [-1, 1]) {
        g.moveTo(cx, cy);
        g.quadraticCurveTo(cx + side * 40 * s, cy - 30 * s, cx + side * 90 * s, cy - 10 * s);
        g.lineTo(cx + side * 70 * s, cy + 6 * s); g.lineTo(cx + side * 56 * s, cy - 2 * s); g.lineTo(cx + side * 40 * s, cy + 12 * s); g.lineTo(cx, cy + 6 * s);
      }
      g.fill();
    }
  },
  // Distant Weeping (La Llorona): a white veil snagged on reeds at the water's edge, tear-wet footprints leading in.
  weeping(g, r) {
    g.fillStyle = 'rgba(40,70,90,0.55)'; g.fillRect(0, 170, 256, 86);                     // dark water
    g.strokeStyle = 'rgba(150,190,210,0.5)'; g.lineWidth = 2;
    for (let k = 0; k < 7; k++) { const y = 185 + k * 10; g.beginPath(); g.moveTo(10 + r() * 30, y); g.lineTo(240 - r() * 30, y); g.stroke(); }
    g.strokeStyle = 'rgba(70,90,50,0.9)'; g.lineWidth = 3;
    for (let k = 0; k < 9; k++) { const x = 150 + k * 10; g.beginPath(); g.moveTo(x, 190); g.lineTo(x + (r() - 0.5) * 16, 110 + r() * 30); g.stroke(); }   // reeds
    g.fillStyle = 'rgba(235,235,240,0.8)';                                               // the veil
    g.beginPath(); g.moveTo(160, 120); g.quadraticCurveTo(200, 140, 190, 185); g.lineTo(170, 180); g.quadraticCurveTo(175, 150, 150, 135); g.fill();
    g.fillStyle = 'rgba(30,50,70,0.75)';                                                 // wet footprints, into the water
    for (let k = 0; k < 5; k++) { const x = 40 + k * 22, y = 80 + k * 20; g.beginPath(); g.ellipse(x, y, 6, 10, 0.5, 0, 7); g.fill(); }
  },
  // Sabotaged Machinery (the Gremlin): an engine block with its wires cut and splayed, and its bolts laid out beside it
  // in a neat, spiteful row.
  sabotage(g, r) {
    g.fillStyle = 'rgba(70,74,80,0.95)'; g.fillRect(50, 60, 130, 90);                    // the engine block
    g.fillStyle = 'rgba(46,48,52,0.95)'; for (let k = 0; k < 4; k++) g.fillRect(62 + k * 28, 46, 18, 20);   // cylinder heads
    for (const [col, y] of [['rgba(200,40,30,0.95)', 80], ['rgba(230,190,40,0.95)', 100], ['rgba(40,90,200,0.95)', 120]]) {
      g.strokeStyle = col; g.lineWidth = 4;
      g.beginPath(); g.moveTo(180, y); g.lineTo(205, y + (r() - 0.5) * 10); g.stroke();       // cut wires
      g.beginPath(); g.moveTo(214, y + 6); g.lineTo(236, y + 4 + (r() - 0.5) * 20); g.stroke();
    }
    g.fillStyle = 'rgba(190,190,195,0.95)';                                             // the bolts, in a neat row
    for (let k = 0; k < 8; k++) { const x = 40 + k * 24; g.fillRect(x, 200, 10, 22); g.beginPath(); g.arc(x + 5, 198, 8, 0, 7); g.fill(); }
  },
  // Roots Through the Floor (the Corrupted Yaksha): floorboards split and heaved up by thick, knotted roots.
  roots(g, r) {
    g.fillStyle = 'rgba(110,80,50,0.95)';
    for (let k = 0; k < 7; k++) g.fillRect(16 + k * 34, 20, 30, 216);                      // the floorboards
    g.fillStyle = 'rgba(40,28,18,0.95)'; g.fillRect(84, 90, 96, 70);                       // the split
    g.strokeStyle = 'rgba(70,52,30,0.98)'; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) {                                                          // the roots, writhing out
      g.lineWidth = 14 - k * 1.5;
      g.beginPath(); g.moveTo(132, 125);
      g.bezierCurveTo(132 + (r() - 0.5) * 160, 125 + (r() - 0.5) * 160, 132 + (r() - 0.5) * 220, 125 + (r() - 0.5) * 220, 20 + r() * 216, 20 + r() * 216);
      g.stroke();
    }
    g.fillStyle = 'rgba(70,120,50,0.9)';                                                   // a sapling, overnight
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(132 + (r() - 0.5) * 40, 80 + (r() - 0.5) * 30, 12, 6, r() * 3, 0, 7); g.fill(); }
  },
  // Tangled Bedsheets (the Night Hag): a bed stripped and knotted, two hollows pressed deep into the mattress.
  bedsheets(g, r) {
    g.fillStyle = 'rgba(70,50,35,0.95)'; g.fillRect(30, 30, 196, 200);                    // the bed frame
    g.fillStyle = 'rgba(200,195,185,0.95)'; g.fillRect(42, 42, 172, 176);                 // the mattress
    g.fillStyle = 'rgba(150,145,135,0.9)';                                                 // two hollows, pressed deep
    g.beginPath(); g.ellipse(100, 120, 26, 18, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(156, 120, 26, 18, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(235,232,225,0.95)'; g.lineWidth = 12; g.lineCap = 'round';       // the sheet, knotted and twisted
    g.beginPath(); g.moveTo(50, 190); g.bezierCurveTo(90, 150, 120, 220, 160, 175); g.bezierCurveTo(190, 145, 205, 200, 215, 60); g.stroke();
    g.fillStyle = 'rgba(235,232,225,0.95)'; g.beginPath(); g.arc(160, 175, 13, 0, 7); g.fill();   // a knot
    g.fillStyle = 'rgba(220,215,205,0.95)'; g.fillRect(70, 52, 116, 30);                  // the pillow, flung askew
  },
  // Small Footprints Leading Away (the Erlking): a child's bare footprints in the frost, walking off toward the trees,
  // none coming back; alder leaves blown along beside them.
  smallprints(g, r) {
    g.fillStyle = 'rgba(70,82,92,0.95)'; g.fillRect(0, 0, 256, 256);                       // night ground
    g.fillStyle = 'rgba(200,215,230,0.35)';                                                 // frost
    for (let k = 0; k < 90; k++) { g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 3, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(20,35,25,0.95)';                                                    // the treeline, far off
    for (let k = 0; k < 7; k++) { const x = k * 40 + r() * 10; g.beginPath(); g.moveTo(x - 22, 40); g.lineTo(x, 0); g.lineTo(x + 22, 40); g.fill(); }
    g.fillRect(0, 34, 256, 10);
    for (let k = 0; k < 8; k++) {                                                           // the footprints, toward the trees
      const x = 128 + (k % 2 ? 12 : -12) + Math.sin(k * 0.7) * 10, y = 236 - k * 24;
      g.fillStyle = 'rgba(40,48,56,0.95)';
      g.beginPath(); g.ellipse(x, y, 6, 10, 0, 0, 7); g.fill();                             // the sole
      for (let t = 0; t < 5; t++) { g.beginPath(); g.arc(x - 5 + t * 2.5, y - 12 - (t === 0 ? 1 : 0), 1.6, 0, 7); g.fill(); }   // toes
    }
    g.fillStyle = 'rgba(150,120,50,0.9)';                                                   // alder leaves
    for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(60 + r() * 140, 80 + r() * 160, 7, 4, r() * 3, 0, 7); g.fill(); }
  },
  // Hoofprints at the Water's Edge (the Kelpie): wet hoofprints across the mud, leading into the water, none back.
  hoofprints(g, r) {
    g.fillStyle = 'rgba(70,60,45,0.95)'; g.fillRect(0, 0, 256, 256);                      // the mud bank
    g.fillStyle = 'rgba(40,70,90,0.95)'; g.beginPath(); g.moveTo(0, 180); g.bezierCurveTo(80, 160, 170, 200, 256, 170); g.lineTo(256, 256); g.lineTo(0, 256); g.fill();   // the water
    g.strokeStyle = 'rgba(160,190,210,0.5)'; g.lineWidth = 2;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(20 + k * 60, 205 + k * 8); g.lineTo(60 + k * 60, 205 + k * 8); g.stroke(); }   // ripples
    for (let k = 0; k < 7; k++) {                                                          // hoofprints, toward the water
      const x = 70 + k * 18 + (k % 2) * 22, y = 20 + k * 24;
      g.fillStyle = 'rgba(25,20,15,0.95)'; g.beginPath(); g.arc(x, y, 11, Math.PI * 0.15, Math.PI * 1.85); g.fill();
      g.fillStyle = 'rgba(120,150,170,0.6)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill();   // standing water in them
    }
    g.strokeStyle = 'rgba(60,100,60,0.9)'; g.lineWidth = 3;                                // a strand of river weed
    g.beginPath(); g.moveTo(150, 150); g.bezierCurveTo(170, 140, 160, 120, 185, 110); g.stroke();
  },
  // A Bell Tolling at Night (the Nachzehrer): the church tower against the night, the bell swinging in its louvres,
  // sound rings spreading; the tower door chained shut.
  bell(g, r) {
    g.fillStyle = 'rgba(20,24,40,0.97)'; g.fillRect(0, 0, 256, 256);                       // the night sky
    g.fillStyle = 'rgba(220,220,240,0.6)';
    for (let k = 0; k < 40; k++) g.fillRect(r() * 256, r() * 120, 1.5, 1.5);              // stars
    g.fillStyle = 'rgba(55,50,48,1)'; g.fillRect(96, 70, 64, 186);                          // the tower
    g.beginPath(); g.moveTo(90, 72); g.lineTo(128, 10); g.lineTo(166, 72); g.fill();        // its spire
    g.fillStyle = 'rgba(15,12,10,1)'; g.fillRect(108, 90, 40, 50);                          // the belfry opening
    g.save(); g.translate(128, 96); g.rotate(0.35);                                          // the bell, mid-swing
    g.fillStyle = 'rgba(170,140,60,1)'; g.beginPath(); g.moveTo(-14, 30); g.quadraticCurveTo(-12, 4, 0, 2); g.quadraticCurveTo(12, 4, 14, 30); g.fill();
    g.restore();
    g.strokeStyle = 'rgba(200,190,150,0.35)'; g.lineWidth = 2;                              // the sound, spreading
    for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(128, 115, 30 + k * 22, -0.9, 0.9); g.stroke(); g.beginPath(); g.arc(128, 115, 30 + k * 22, Math.PI - 0.9, Math.PI + 0.9); g.stroke(); }
    g.fillStyle = 'rgba(70,45,30,1)'; g.fillRect(114, 210, 28, 46);                         // the tower door
    g.strokeStyle = 'rgba(150,150,160,0.9)'; g.lineWidth = 3;                               // chained shut
    g.beginPath(); g.moveTo(112, 228); g.lineTo(144, 238); g.moveTo(112, 238); g.lineTo(144, 228); g.stroke();
  },
  // Fish Bones on the Rooftops (the Ahool): roof tiles strewn with fish skeletons and scales, a gutter torn away.
  fishbones(g, r) {
    g.fillStyle = 'rgba(120,60,45,0.95)';                                                  // the roof tiles
    for (let row = 0; row < 7; row++) for (let k = 0; k < 6; k++) g.fillRect(14 + k * 40 + (row % 2) * 20, 16 + row * 32, 36, 28);
    g.fillStyle = 'rgba(90,90,95,0.95)'; g.fillRect(10, 232, 236, 10);                    // the gutter, torn
    g.save(); g.translate(180, 236); g.rotate(0.4); g.fillRect(0, -5, 70, 10); g.restore();
    g.strokeStyle = 'rgba(235,230,215,0.95)'; g.lineCap = 'round';
    for (let k = 0; k < 5; k++) {                                                          // fish skeletons
      const x = 40 + r() * 170, y = 40 + r() * 160, a = r() * 6;
      g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 3;
      g.beginPath(); g.moveTo(-26, 0); g.lineTo(22, 0); g.stroke();                        // the spine
      g.lineWidth = 2;
      for (let j = -18; j <= 14; j += 6) { g.beginPath(); g.moveTo(j, -8); g.lineTo(j + 3, 0); g.lineTo(j, 8); g.stroke(); }
      g.beginPath(); g.moveTo(22, 0); g.lineTo(30, -7); g.lineTo(30, 7); g.closePath(); g.stroke();   // the head
      g.restore();
    }
    g.fillStyle = 'rgba(200,210,220,0.8)';                                                 // scales
    for (let k = 0; k < 30; k++) { g.beginPath(); g.ellipse(r() * 256, r() * 256, 3, 2, r() * 3, 0, 7); g.fill(); }
  },
  // Birds at the West Window (the Sluagh): a window pane smeared with wing marks, dead starlings on the sill below.
  starlings(g, r) {
    g.fillStyle = 'rgba(60,50,40,0.95)'; g.fillRect(48, 24, 160, 150);                    // the frame
    g.fillStyle = 'rgba(120,140,160,0.85)'; g.fillRect(58, 34, 66, 62); g.fillRect(132, 34, 66, 62); g.fillRect(58, 104, 66, 62); g.fillRect(132, 104, 66, 62);
    g.strokeStyle = 'rgba(40,40,45,0.6)'; g.lineWidth = 3;                                 // wing smears on the glass
    for (let k = 0; k < 6; k++) { const x = 70 + r() * 110, y = 44 + r() * 110; g.beginPath(); g.arc(x, y, 12, Math.PI * 1.1, Math.PI * 1.9); g.arc(x + 22, y, 12, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    g.fillStyle = 'rgba(70,60,50,0.95)'; g.fillRect(40, 176, 176, 10);                    // the sill
    for (let k = 0; k < 5; k++) {                                                          // dead starlings
      const x = 50 + k * 38 + r() * 10, y = 210 + r() * 24;
      g.fillStyle = 'rgba(25,25,35,0.95)'; g.beginPath(); g.ellipse(x, y, 14, 7, r() - 0.5, 0, 7); g.fill();
      g.fillStyle = 'rgba(80,110,90,0.7)'; g.beginPath(); g.arc(x + 3, y - 1, 3, 0, 7); g.fill();
    }
  },
  // Rendered Tallow (the Pishtaco): a shelf of greasy jars of pale fat, drips down the glass, a meat hook above.
  tallow(g, r) {
    g.fillStyle = 'rgba(70,50,32,0.95)'; g.fillRect(24, 186, 208, 12);                   // the shelf
    for (let k = 0; k < 4; k++) {
      const x = 40 + k * 48, h = 60 + r() * 20;
      g.fillStyle = 'rgba(200,205,190,0.55)'; g.fillRect(x, 186 - h, 34, h);              // the jar
      g.fillStyle = 'rgba(240,226,180,0.95)'; g.fillRect(x + 3, 186 - h * 0.7, 28, h * 0.7 - 2);   // the fat
      g.fillStyle = 'rgba(120,90,60,0.95)'; g.fillRect(x - 2, 182 - h, 38, 8);            // the lid
      g.fillStyle = 'rgba(230,215,160,0.7)'; g.fillRect(x + 6 + r() * 20, 190 - h, 4, 20 + r() * 30);   // a drip
    }
    g.strokeStyle = 'rgba(160,160,165,0.95)'; g.lineWidth = 5;                           // the meat hook
    g.beginPath(); g.moveTo(128, 10); g.lineTo(128, 50); g.arc(118, 50, 10, 0, Math.PI); g.stroke();
    g.fillStyle = 'rgba(230,215,160,0.6)';
    for (let k = 0; k < 10; k++) { g.beginPath(); g.ellipse(30 + r() * 200, 230 + r() * 20, 10, 4, 0, 0, 7); g.fill(); }   // grease on the floor
  },
  // Inverted Reflection (the Aswang): a cracked hall mirror; in it a figure hangs upside down where no one stands.
  reflection(g, r) {
    g.fillStyle = 'rgba(70,50,30,0.95)'; g.fillRect(60, 30, 136, 196);                   // the frame
    g.fillStyle = 'rgba(150,165,175,0.9)'; g.fillRect(72, 42, 112, 172);                  // the glass
    g.fillStyle = 'rgba(20,18,22,0.85)';                                                   // the figure, upside down
    g.beginPath(); g.arc(128, 178, 14, 0, 7); g.fill();                                    // its head, at the bottom
    g.fillRect(116, 92, 24, 74);                                                           // body
    g.fillRect(114, 56, 9, 38); g.fillRect(133, 56, 9, 38);                                // legs, up
    g.strokeStyle = 'rgba(230,235,240,0.8)'; g.lineWidth = 1.5;                            // a crack
    g.beginPath(); g.moveTo(80, 60); g.lineTo(110 + r() * 10, 110); g.lineTo(100, 150); g.lineTo(150, 200); g.stroke();
  },
  // The Ossuary (Lair; the Ankou first): skulls and long bones stacked in an arched niche, candle stubs before it.
  ossuary(g, r) {
    g.fillStyle = 'rgba(40,34,28,0.92)'; g.beginPath(); g.moveTo(40, 230); g.lineTo(40, 100); g.arc(128, 100, 88, Math.PI, 0); g.lineTo(216, 230); g.fill();
    g.strokeStyle = 'rgba(200,190,160,0.9)'; g.lineWidth = 7; g.lineCap = 'round';
    for (let k = 0; k < 6; k++) { const y = 190 + (k % 3) * 12; g.beginPath(); g.moveTo(58 + (k > 2 ? 70 : 0), y); g.lineTo(128 + (k > 2 ? 70 : 0), y + (r() - 0.5) * 6); g.stroke(); }
    for (const [x, y] of [[84, 160], [128, 156], [172, 160], [106, 120], [150, 120], [128, 84]]) {
      g.fillStyle = 'rgba(225,215,185,0.95)'; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill();
      g.fillStyle = 'rgba(20,14,10,0.95)'; g.beginPath(); g.arc(x - 5, y - 1, 4, 0, 7); g.arc(x + 5, y - 1, 4, 0, 7); g.fill();
      g.fillRect(x - 1.5, y + 4, 3, 4);
    }
    g.fillStyle = 'rgba(240,230,200,0.9)'; for (const x of [70, 186]) g.fillRect(x - 4, 236, 8, 14);
  },
  // The Impossible Labyrinth (Shambler's Lair): a door into geometry that folds in on itself.
  labyrinth(g) {
    g.strokeStyle = 'rgba(170,120,255,0.85)'; g.lineWidth = 4;
    for (let k = 0; k < 6; k++) {
      const s0 = 24 + k * 18;
      g.save(); g.translate(128, 128); g.rotate(k * 0.26);
      g.strokeRect(-s0, -s0, s0 * 2, s0 * 2);
      g.restore();
    }
    g.fillStyle = 'rgba(10,6,18,0.95)'; g.fillRect(112, 96, 32, 56);                               // the door
    g.strokeStyle = 'rgba(90,230,170,0.8)'; g.lineWidth = 2; g.strokeRect(112, 96, 32, 56);
  },
};
// Which looks glow (additive, unlit) rather than stain the ground.
const GLOWS = new Set(['shriek', 'frost', 'howl', 'motes', 'psychic', 'ectoplasm', 'whispers', 'static', 'ritual', 'spawn', 'sparks', 'shimmer', 'labyrinth', 'nightmare']);
// Lair glow colours.
const LAIR_GLOW = { scorched: '#ff6a20', grave: '#7aff9a', cave: '#4ab0ff', ritual: '#ff2a1a', ruin: '#c01020', room: '#b080ff', pit: '#6a20c0', labyrinth: '#8a40ff', ossuary: '#e8dcb0' };

export function createDiscoveries(parent, { cellToWorld, cellTop, terrainify }) {
  const root = new THREE.Group();
  root.name = 'discoveries';
  parent.add(root);
  const textures = {};
  const texFor = (visual) => {
    if (!textures[visual]) {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      (PAINT[visual] ?? PAINT.sigil)(c.getContext('2d'), rng(visual.length * 7919 + visual.charCodeAt(0)));
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      textures[visual] = t;
    }
    return textures[visual];
  };
  const decalGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const lit = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const mats = {
    dirt: lit('#4a3524'), stone: lit('#7c7d78'), rock: lit('#4e554c'), wood: lit('#4a2f1c'), wax: new THREE.MeshBasicMaterial({ color: '#efe6cc' }),
    flame: new THREE.MeshBasicMaterial({ color: '#ffb040' }), black: new THREE.MeshBasicMaterial({ color: '#030303' }),
  };
  for (const mat of Object.values(mats)) terrainify(mat, { instance: true });
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  let items = []; // { key, group, anim? }
  const box = (mat, w, h, d, x, y, z, ry = 0, rz = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(m(w), m(h), m(d)), mat);
    o.position.set(m(x), m(y) + m(h) / 2, m(z)); o.rotation.set(0, ry, rz);
    o.castShadow = true; o.raycast = () => {};
    return o;
  };
  // The 3D pieces a Lair adds on top of its painted ground.
  const LAIR_PROPS = {
    grave: (g) => {
      g.add(box(mats.dirt, 1.6, 0.7, 2.4, 2.2, 0, 0.2, 0.2));        // heaped earth
      g.add(box(mats.stone, 0.9, 1.1, 0.25, -1.9, 0, -1.8, 0.3, 1.2)); // toppled headstone
      g.add(box(mats.wood, 0.7, 0.12, 2.0, -0.2, 0.05, 2.3, 0.7));    // splintered coffin lid
    },
    cave: (g) => {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(m(2.6), 0), mats.rock);
      mound.scale.set(1.2, 0.75, 1); mound.position.set(0, m(0.6), m(-0.8)); mound.castShadow = true; mound.raycast = () => {};
      g.add(mound);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(m(1.1), 16, 0, Math.PI), mats.black);
      mouth.position.set(0, m(0.02), m(1.15)); mouth.raycast = () => {};
      g.add(mouth);
    },
    scorched: (g) => {
      for (let k = 0; k < 5; k++) g.add(box(mats.wood, 0.15, 1.6 - k * 0.2, 0.15, Math.cos(k * 1.3) * 2.2, 0, Math.sin(k * 1.3) * 2.2, 0, (k - 2) * 0.3));
    },
    ritual: (g) => {
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 5;
        const x = Math.cos(a) * 2.4, z = Math.sin(a) * 2.4;
        g.add(box(mats.wax, 0.12, 0.35, 0.12, x, 0, z));
        const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffa040', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
        f.position.set(m(x), m(0.48), m(z)); f.scale.setScalar(m(0.45)); f.raycast = () => {};
        g.add(f);
      }
    },
    ruin: (g) => {
      g.add(box(mats.stone, 1.4, 1.6, 0.5, -2.0, 0, -1.6, 0.2));
      g.add(box(mats.stone, 0.9, 0.9, 0.9, 1.8, 0, 1.4, 0.7, 0.3));
      g.add(box(mats.stone, 2.2, 0.4, 0.6, 0.6, 0, -2.4, -0.3));
    },
    room: (g) => {
      g.add(box(mats.wood, 0.6, 0.45, 0.6, -1.6, 0, 1.2, 0.4, 1.4));   // overturned chair
      g.add(box(mats.wood, 1.6, 0.08, 0.9, 1.4, 0, -1.0, -0.6, 0.5));  // tipped table top
    },
    pit: () => {},
  };

  function build(d) {
    const g = new THREE.Group();
    const lair = d.lair;
    const size = lair ? 1.25 : d.visual === 'spawn' ? 0.95 : 0.9;
    const glow = GLOWS.has(d.visual);
    const mat = new THREE.MeshBasicMaterial({
      map: texFor(d.visual), transparent: true, depthWrite: false,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    if (!glow) mat.color.setScalar(0.75); // stains sit in the night's dimness
    terrainify(mat, { centre: true });
    const decal = new THREE.Mesh(decalGeo, mat);
    decal.scale.setScalar(size);
    decal.position.y = 0.012 + (lair ? 0.002 : 0);
    decal.renderOrder = 2;
    decal.raycast = () => {};
    g.add(decal);
    const anim = { decal, visual: d.visual, phase: (d.cell * 1.37) % 6.28 };
    if (lair) {
      LAIR_PROPS[d.visual]?.(g);
      // A lasting glow over the lair, in its colour.
      const halo = new THREE.Mesh(decalGeo, new THREE.MeshBasicMaterial({
        map: glowTex, color: LAIR_GLOW[d.visual] ?? '#ff4030', transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      terrainify(halo.material, { centre: true });
      halo.scale.setScalar(2.1);
      halo.position.y = 0.02;
      halo.renderOrder = 3;
      halo.raycast = () => {};
      g.add(halo);
      anim.halo = halo;
    }
    return { group: g, anim };
  }

  function update(list) {
    const want = new Map(list.map((d) => [`${d.cell}:${d.visual}:${d.lair ? 1 : 0}`, d]));
    items = items.filter((it) => {
      if (want.has(it.key)) return true;
      root.remove(it.group);
      return false;
    });
    const have = new Set(items.map((it) => it.key));
    for (const [key, d] of want) {
      if (have.has(key)) continue;
      const { group, anim } = build(d);
      items.push({ key, group, anim, cell: d.cell });
    }
    // Several finds on one cell sit side by side, slightly apart.
    const perCell = new Map();
    for (const it of items) {
      const n = perCell.get(it.cell) ?? 0;
      perCell.set(it.cell, n + 1);
      const p = cellToWorld(...cellXY(it.cell));
      const off = n ? [[0.18, 0.18], [-0.18, 0.18], [0.18, -0.18]][(n - 1) % 3] : [0, 0];
      it.group.position.set(p.x + off[0], cellTop(it.cell), p.z + off[1]);
      if (!it.group.parent) root.add(it.group);
    }
  }
  let cellXY = () => [0, 0];
  function setGrid(grid) { cellXY = (i) => { const c = grid.coords(i); return [c.x, c.y]; }; }

  function tick(t) {
    for (const { anim } of items) {
      const a = anim.phase + t;
      if (anim.visual === 'howl' || anim.visual === 'psychic') anim.decal.scale.setScalar(0.9 * (0.85 + 0.15 * Math.sin(a * 1.5)));
      else if (anim.visual === 'spawn') { anim.decal.material.opacity = 0.6 + 0.4 * Math.sin(a * 3); anim.decal.rotation.y = t * 0.4; }
      else if (anim.visual === 'motes' || anim.visual === 'sparks') anim.decal.material.opacity = 0.6 + 0.4 * Math.sin(a * 4.3);
      if (anim.halo) anim.halo.material.opacity = 0.42 + 0.15 * Math.sin(a * 1.2);
    }
  }
  return { update, tick, setGrid, setVisible: (v) => { root.visible = v; } };
}
