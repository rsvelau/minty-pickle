// The pictures drawn on an event scene's boards (docs/EVENT_SCENES.md): what people made, never what a monster did. Each
// fills a canvas `w` by `h`. The boards are 0.84 x 0.64 m; the loose string and its pin are the game's (eventActs.js).
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
const path = (g, pts, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
function card(g, x, y, w, h, turn, paper, draw) {
  g.save(); g.translate(x, y); g.rotate(turn);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(-w / 2 + 3, -h / 2 + 4, w, h);
  g.fillStyle = paper; g.fillRect(-w / 2, -h / 2, w, h);
  draw?.(w, h);
  g.restore();
}
const word = (g, t, x, y, size, c = '#2a2018') => { g.font = `900 ${size}px Impact, "Arial Narrow", sans-serif`; g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };

// A coded page (the Message Cypher): what it was, then the row of letters somebody hid the word in. `done`: how many of the
// letters that don't belong are struck off; `ring`: the word, written out and ringed; `mark`: the last line, underlined.
const ROW = 'LQOZOXVK', EXTRA = [1, 3, 5, 6];
function cypherPage(g, w, h, head, done = 0, ring = 0, mark = false) {
  g.fillStyle = '#eae2cc'; g.fillRect(0, 0, w, h);
  head(g, w, h * 0.44);
  const y = h * 0.57, at = (k) => w * (0.13 + (0.74 * k) / 7), size = w * 0.125;
  for (let k = 0; k < 8; k++) word(g, ROW[k], at(k), y, size, '#22242c');
  EXTRA.slice(0, done).forEach((k) => path(g, [[at(k) - size * 0.42, y + size * 0.45], [at(k) + size * 0.42, y - size * 0.45]], '#b02020', w * 0.018));
  if (mark) path(g, [[w * 0.08, y + size * 0.8], [w * 0.92, y + size * 0.72]], '#b02020', w * 0.018);
  if (!ring) return;
  word(g, 'LOOK', w * 0.5, h * 0.82, w * 0.24, '#22242c');
  g.strokeStyle = '#b02020'; g.lineWidth = w * 0.022; g.beginPath(); g.ellipse(w * 0.5, h * 0.82, w * 0.36, h * 0.12, -0.05, 0, Math.PI * 2 * ring); g.stroke();
}
const typed = (g, x, y, w, n, step, c = '#8a8478', t = 3) => { for (let k = 0; k < n; k++) path(g, [[x, y + k * step], [x + w * (0.7 + 0.3 * Math.abs(Math.sin(k * 2.3))), y + k * step]], c, t); };
const HEADS = {
  crossword(g, w, h) {
    const n = 9, s = Math.min(w * 0.82 / n, h * 0.92 / 6), x0 = (w - n * s) / 2, y0 = h * 0.08;
    for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) {
      const dark = (i * 3 + j * 5) % 7 === 0;
      g.fillStyle = dark ? '#22242c' : '#f6f0e0'; g.fillRect(x0 + i * s, y0 + j * s, s - 2, s - 2);
      if (!dark && (i + j * 2) % 4 !== 1) word(g, 'TENRAISODLUCHMP'[(i * 7 + j * 4) % 15], x0 + (i + 0.5) * s, y0 + (j + 0.52) * s, s * 0.62, '#3a4a7a');
      if ([[1, 2], [4, 1], [6, 4]].some(([a, b]) => a === i && b === j)) { g.strokeStyle = '#b02020'; g.lineWidth = 3; g.beginPath(); g.arc(x0 + (i + 0.5) * s, y0 + (j + 0.5) * s, s * 0.5, 0, 7); g.stroke(); }
    }
  },
  note(g, w, h) {
    g.fillStyle = 'rgba(210,200,150,.9)'; g.fillRect(w * 0.36, 0, w * 0.28, h * 0.1);
    word(g, 'IF YOU FIND THIS', w * 0.5, h * 0.27, w * 0.1, '#1c2a4a');
    ['XK 4 QJ', '7 VZ LM', 'QK 3 XJ'].forEach((l, k) => word(g, l, w * 0.5, h * (0.5 + k * 0.2), w * 0.095, '#4a5a8a'));
  },
  book(g, w, h) {
    typed(g, w * 0.06, h * 0.14, w * 0.38, 7, h * 0.12); typed(g, w * 0.55, h * 0.14, w * 0.38, 7, h * 0.12);
    path(g, [[w * 0.5, 0], [w * 0.5, h * 2.3]], '#b8ac90', 5);
    for (const [x, y, l] of [[0.1, 0.29, 0.12], [0.28, 0.53, 0.1], [0.6, 0.41, 0.14], [0.74, 0.77, 0.12]]) path(g, [[w * x, h * y], [w * (x + l), h * y]], '#b02020', 5);
  },
  numbers(g, w, h) {
    ['214  +7', '86  -3', '301  +9'].forEach((l, k) => word(g, l, w * 0.5, h * (0.24 + k * 0.28), w * 0.15, '#4a4438'));
  },
};
export const ART = {
  cypher: (g, w, h, kind, done, ring, mark) => cypherPage(g, w, h, HEADS[kind], done, ring, mark),
  // The numbers up for a service, one of them past the end of any book.
  hymns(g, w, h) {
    g.fillStyle = '#241a14'; g.fillRect(0, 0, w, h);
    word(g, 'HYMNS', w * 0.5, h * 0.11, h * 0.12, '#c8a850');
    ['214', '86', '3014', '9'].forEach((n, k) => { const y = h * (0.3 + k * 0.19); g.fillStyle = '#e8e0c8'; g.fillRect(w * 0.22, y - h * 0.08, w * 0.56, h * 0.16); word(g, n, w * 0.5, y + 2, h * 0.15, k === 2 ? '#a81c1c' : '#22201c'); });
  },
  // A price, marked down until nobody could refuse.
  marked(g, w, h) {
    g.fillStyle = '#ece6d2'; g.fillRect(0, 0, w, h);
    const top = h * 0.24, big = Math.min(w * 0.6, h * 0.5);
    for (const [t, x] of [['$90', 0.28], ['$40', 0.72]]) { word(g, t, w * x, top, Math.min(w * 0.19, h * 0.24), '#4a4438'); path(g, [[w * (x - 0.17), top + h * 0.07], [w * (x + 0.17), top - h * 0.07]], '#b82a20', 9); }
    word(g, '$1', w * 0.5, h * 0.68, big, '#a81c1c');
  },

  // Four people, their bus tickets and receipts, joined by string; one string left for the game.
  case(g, w, h) {
    g.fillStyle = '#a8804e'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 260; k++) dot(g, (k * 97) % w, (k * 61) % h, 1.6, k % 2 ? '#8f6a3e' : '#bb9360');
    const face = (hair, coat) => (cw, ch) => {
      g.fillStyle = '#8aa0a8'; g.fillRect(-cw / 2 + 6, -ch / 2 + 6, cw - 12, ch - 26);
      g.fillStyle = coat; g.fillRect(-22, 4, 44, ch / 2 - 24);
      dot(g, 0, -10, 17, hair); dot(g, 0, -5, 13, '#d8b090');
    };
    card(g, w * 0.21, h * 0.24, 92, 112, -0.05, '#ece6d6', face('#3a2418', '#7a2a2a'));
    card(g, w * 0.5, h * 0.24, 92, 112, 0.03, '#ece6d6', face('#c8a050', '#2a4a6a'));
    card(g, w * 0.8, h * 0.26, 92, 112, 0.05, '#ece6d6', face('#1c1a18', '#5a6a3a'));
    card(g, w * 0.21, h * 0.74, 92, 112, 0.04, '#ece6d6', face('#8a8a88', '#4a3a5a'));
    card(g, w * 0.53, h * 0.68, 124, 70, -0.04, '#f0e6b8', (cw) => { word(g, 'WHO LIED?', 0, -10, 26, '#a81c1c'); g.fillStyle = '#8a8068'; g.fillRect(-cw / 2 + 12, 12, cw - 34, 5); g.fillRect(-cw / 2 + 12, 22, cw - 60, 5); });
    card(g, w * 0.82, h * 0.76, 96, 62, 0.08, '#c8d8d8', () => { word(g, 'BUS 9:40', 0, 0, 20); });
    path(g, [[w * 0.5, h * 0.13], [w * 0.74, h * 0.31]], '#b82a20', 4);
    path(g, [[w * 0.53, h * 0.58], [w * 0.8, h * 0.66]], '#b82a20', 4);
    for (const [x, y] of [[0.5, 0.13], [0.74, 0.31], [0.53, 0.58], [0.8, 0.66]]) dot(g, w * x, h * y, 7, '#b82a20');
  },
  // Streets, the river, the park; the walk that should lead to the bridge.
  map(g, w, h) {
    g.fillStyle = '#e4dcc0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#a8c08a'; g.fillRect(w * 0.06, h * 0.52, w * 0.24, h * 0.36); g.fillRect(w * 0.7, h * 0.62, w * 0.22, h * 0.26);
    path(g, [[w * 0.52, -10], [w * 0.47, h * 0.3], [w * 0.56, h * 0.62], [w * 0.5, h + 10]], '#7aa8c0', 34);
    for (const y of [0.2, 0.45, 0.8]) path(g, [[0, h * y], [w, h * (y - 0.03)]], '#ffffff', 13);
    for (const x of [0.14, 0.36, 0.66, 0.86]) path(g, [[w * x, 0], [w * (x + 0.02), h]], '#ffffff', 10);
    g.fillStyle = '#b89a78';
    for (let k = 0; k < 22; k++) { const x = (k * 0.137) % 1, y = (k * 0.293) % 1; if (Math.abs(x - 0.51) > 0.1) g.fillRect(w * x, h * y + 9, 22, 15); }
    g.fillStyle = '#2a4a2a'; g.fillRect(0, 0, w, 46);
    word(g, 'WELCOME! TOWN WALK', w / 2, 24, 32, '#f0e2b8');
    word(g, 'YOU ARE HERE', w * 0.74, h * 0.4, 18, '#a81c1c');
    word(g, 'BRIDGE', w * 0.24, h * 0.27, 20, '#2a4a6a');
    word(g, 'PARK', w * 0.18, h * 0.62, 20, '#2a4a2a');
  },
  // Two pages of names and dates; the right one is the stub of a page and the next month.
  ledger(g, w, h) {
    g.fillStyle = '#e8dec2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d4c6a0'; g.fillRect(w * 0.47, 0, w * 0.06, h);
    word(g, 'SEPTEMBER', w * 0.24, 30, 30); word(g, 'NOVEMBER', w * 0.76, 30, 30);
    for (let k = 0; k < 11; k++) {
      const y = 66 + k * 29;
      for (const x of [0.04, 0.55]) {
        g.fillStyle = '#b0a07a'; g.fillRect(w * x, y + 10, w * 0.41, 1.6);
        path(g, Array.from({ length: 12 }, (_, j) => [w * (x + 0.02) + j * (6 + ((k * 3) % 4)), y + 3 * Math.sin(j * 2.1 + k * (x + 1))]), '#2a3a6a', 2.4);
        g.fillStyle = '#4a4030'; g.fillRect(w * (x + 0.31), y - 3, 26 + ((k * 7) % 14), 5);
      }
    }
  },
  // A family in chalk, hand in hand (on a clear ground: the bricks show through).
  chalk(g, w, h) {
    g.clearRect(0, 0, w, h);
    const who = [[0.2, 1, '#f0c850'], [0.4, 1.08, '#8ad0e0'], [0.58, 0.62, '#f0a0c0'], [0.74, 0.5, '#b8e08a']];
    for (const pass of [0, 2.5]) for (const [x, k, c] of who) {
      const X = w * x + pass, foot = h * 0.9, H = h * 0.6 * k, at = (dx, up) => [X + dx * k, foot - H * up];
      g.globalAlpha = 0.9;
      g.strokeStyle = c; g.lineWidth = 11;
      g.beginPath(); g.arc(X, foot - H * 0.86, H * 0.13, 0, 7); g.stroke();
      path(g, [at(0, 0.72), at(0, 0.34), at(-16, 0)], c, 11); path(g, [at(0, 0.34), at(16, 0)], c, 11);
      g.beginPath(); g.arc(X, foot - H * 0.88, H * 0.07, 0.3, 2.8); g.lineWidth = 6; g.stroke();
    }
    const hand = (x, k) => [w * x, h * 0.9 - h * 0.6 * k * 0.58];
    path(g, [hand(0.12, 0.8), hand(0.2, 1), hand(0.3, 0.72), hand(0.4, 1.08), hand(0.49, 0.8), hand(0.58, 0.62), hand(0.66, 0.62), hand(0.74, 0.5), hand(0.8, 0.7)], '#ece8e0', 10);
    g.globalAlpha = 0.85;
    g.strokeStyle = '#f0c850'; g.lineWidth = 11; g.beginPath(); g.arc(w * 0.9, h * 0.18, 24, 0, 7); g.stroke();
    word(g, 'US', w * 0.58, h * 0.2, 50, '#ece8e0');
    g.globalAlpha = 1;
  },

  // The Spirit Board, a shop's: letters in two arcs, a sun, a moon. (Nothing of a ritual: that's evidence.)
  spiritboard(g, w, h) {
    g.fillStyle = '#c8a468'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#4a2c14'; g.lineWidth = 6; g.strokeRect(12, 12, w - 24, h - 24);
    const arc = (t, y, bend, size) => [...t].forEach((l, k) => { const u = (k / (t.length - 1)) * 2 - 1; g.save(); g.translate(w / 2 + u * w * 0.38, y + bend * u * u); g.rotate(u * 0.32); word(g, l, 0, 0, size, '#3a2010'); g.restore(); });
    arc('ABCDEFGHIJKLM', h * 0.32, h * 0.1, h * 0.14); arc('NOPQRSTUVWXYZ', h * 0.52, h * 0.1, h * 0.14);
    word(g, '1234567890', w / 2, h * 0.76, h * 0.1, '#3a2010');
    word(g, 'YES', w * 0.2, h * 0.15, h * 0.11, '#3a2010'); word(g, 'NO', w * 0.8, h * 0.15, h * 0.11, '#3a2010');
    dot(g, w * 0.07, h * 0.14, h * 0.05, '#a8602a'); dot(g, w * 0.93, h * 0.14, h * 0.05, '#e8dcc0'); dot(g, w * 0.945, h * 0.125, h * 0.045, '#c8a468');
  },
  // Its box: a toy shop's, with the price on.
  spiritbox(g, w, h) {
    g.fillStyle = '#7a2a2a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8d8a0'; g.lineWidth = 5; g.strokeRect(10, 10, w - 20, h - 20);
    word(g, 'SPIRIT BOARD', w * 0.44, h * 0.42, h * 0.36, '#e8d8a0'); word(g, 'FUN FOR ALL THE FAMILY', w * 0.42, h * 0.76, h * 0.15, '#e8d8a0');
    dot(g, w * 0.89, h * 0.66, h * 0.2, '#f0d040'); word(g, '$2', w * 0.89, h * 0.67, h * 0.22, '#a81c1c');
  },
  dust(g, w, h, k) {
    g.fillStyle = `rgba(150,144,130,${0.82 * k})`; g.fillRect(0, 0, w, h);
    for (let n = 0; n < 300; n++) dot(g, (n * 97) % w, (n * 61) % h, 2 + (n % 3), `rgba(${n % 2 ? '176,170,156' : '120,114,102'},${0.5 * k})`);
  },

  // The television. `mode`: 0 off, 1 static, 2 a street of the town through it, 3 something at the glass.
  telly(g, w, h, mode, seed) {
    if (!mode) { g.fillStyle = '#0d1214'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(160,190,200,.12)'; g.beginPath(); g.moveTo(w * 0.1, h * 0.1); g.lineTo(w * 0.4, h * 0.1); g.lineTo(w * 0.2, h * 0.6); g.lineTo(w * 0.1, h * 0.6); g.fill(); return; }
    const B = 8;
    let s = (seed * 7919 + 13) % 2147483647;
    for (let y = 0; y < h; y += B) for (let x = 0; x < w; x += B) { s = (s * 16807) % 2147483647; const v = mode === 3 ? 150 + (s % 106) : 30 + (s % 170); g.fillStyle = `rgb(${v * 0.62 | 0},${v * 0.8 | 0},${v})`; g.fillRect(x, y, B, B); }
    if (mode === 2) {
      g.fillStyle = 'rgba(10,18,40,.72)'; g.fillRect(0, h * 0.62, w, h * 0.38);
      for (const [x, y, a, b] of [[0.06, 0.34, 0.24, 0.32], [0.36, 0.26, 0.2, 0.4], [0.66, 0.38, 0.28, 0.28]]) { g.fillStyle = 'rgba(6,10,26,.88)'; g.fillRect(w * x, h * y, w * a, h * b); g.beginPath(); g.moveTo(w * (x - 0.02), h * y); g.lineTo(w * (x + a / 2), h * (y - 0.16)); g.lineTo(w * (x + a + 0.02), h * y); g.fill(); g.fillStyle = 'rgba(200,220,255,.8)'; g.fillRect(w * (x + a * 0.4), h * (y + 0.1), w * 0.03, h * 0.08); }
    }
    if (mode === 3) { g.fillStyle = 'rgba(0,0,10,.94)'; g.beginPath(); g.ellipse(w * 0.5, h * 0.62, w * 0.2, h * 0.5, 0.12, 0, 7); g.fill(); g.beginPath(); g.ellipse(w * 0.5, h * 1.05, w * 0.46, h * 0.36, 0, 0, 7); g.fill(); for (const x of [0.43, 0.56]) { g.fillStyle = '#e8f4ff'; g.beginPath(); g.ellipse(w * x, h * (0.4 + (x - 0.43) * 0.3), w * 0.028, h * 0.012, 0.35, 0, 7); g.fill(); } }
    const roll = ((seed * 37) % 100) / 100;
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, h * roll, w, h * 0.06);
  },

  // Tarot: the backs, and what turns up.
  tarotback(g, w, h) {
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.fillStyle = '#3a2458'; g.fillRect(w * 0.07, w * 0.07, w * 0.86, h - w * 0.14);
    for (let k = 1; k < 8; k++) for (let j = 1; j < 5; j++) dot(g, (w * j) / 5, (h * k) / 8, w * 0.035, (j + k) % 2 ? '#c8a048' : '#7a5aa8');
    dot(g, w / 2, h / 2, w * 0.2, '#c8a048'); dot(g, w * 0.56, h * 0.48, w * 0.17, '#3a2458');
  },
  tarot(g, w, h, which) {
    const [name, sky] = [['THE TOWER', '#2a3a5a'], ['THE MOON', '#1c2444'], ['THE STRANGER', '#5a2a20'], ['THE TRUTH', '#d8b858']][which];
    g.fillStyle = '#efe6cc'; g.fillRect(0, 0, w, h); g.fillStyle = sky; g.fillRect(w * 0.08, w * 0.08, w * 0.84, h * 0.78);
    word(g, name, w / 2, h * 0.92, Math.min(h * 0.085, (w * 1.5) / name.length), '#2a1c10');
    if (which === 0) { g.fillStyle = '#a89c88'; g.fillRect(w * 0.36, h * 0.3, w * 0.28, h * 0.54); g.fillStyle = '#d8641c'; g.beginPath(); g.moveTo(w * 0.3, h * 0.3); g.lineTo(w * 0.52, h * 0.12); g.lineTo(w * 0.7, h * 0.3); g.fill(); path(g, [[w * 0.86, h * 0.08], [w * 0.62, h * 0.2], [w * 0.72, h * 0.24], [w * 0.5, h * 0.4]], '#ffe060', w * 0.045); }
    if (which === 1) { dot(g, w / 2, h * 0.32, w * 0.26, '#f0e8c0'); dot(g, w * 0.6, h * 0.29, w * 0.21, sky); g.fillStyle = '#0c1020'; for (const x of [0.12, 0.3, 0.5, 0.7]) { g.beginPath(); g.moveTo(w * x, h * 0.84); g.lineTo(w * (x + 0.1), h * 0.56); g.lineTo(w * (x + 0.2), h * 0.84); g.fill(); } }
    if (which === 2) { g.fillStyle = '#120a08'; dot(g, w / 2, h * 0.36, w * 0.13, '#120a08'); g.beginPath(); g.moveTo(w * 0.2, h * 0.84); g.lineTo(w * 0.38, h * 0.44); g.lineTo(w * 0.62, h * 0.44); g.lineTo(w * 0.8, h * 0.84); g.fill(); g.fillRect(w * 0.26, h * 0.27, w * 0.48, h * 0.035); g.fillRect(w * 0.36, h * 0.16, w * 0.28, h * 0.12); dot(g, w * 0.45, h * 0.37, w * 0.02, '#ffd860'); dot(g, w * 0.55, h * 0.37, w * 0.02, '#ffd860'); }
    if (which === 3) { for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; path(g, [[w / 2 + Math.cos(a) * w * 0.24, h * 0.42 + Math.sin(a) * w * 0.24], [w / 2 + Math.cos(a) * w * 0.38, h * 0.42 + Math.sin(a) * w * 0.38]], '#a8541c', w * 0.03); } g.fillStyle = '#fff'; g.beginPath(); g.ellipse(w / 2, h * 0.42, w * 0.22, w * 0.12, 0, 0, 7); g.fill(); dot(g, w / 2, h * 0.42, w * 0.095, '#2a5a7a'); dot(g, w / 2, h * 0.42, w * 0.045, '#0c0c10'); }
  },

  // The Haunted Portrait. `hurt` 0-1: whose pain it has; `smile` 0-1. `face`: a canvas of a head in place of the sitter's.
  portrait(g, w, h, hurt = 0, smile = 0, face = null) {
    const bg = g.createRadialGradient(w / 2, h * 0.42, w * 0.1, w / 2, h * 0.5, h * 0.72);
    bg.addColorStop(0, '#6a5a38'); bg.addColorStop(1, '#1a140c'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (face) { const s = Math.min(w / face.width, h / face.height) * 1.02; g.drawImage(face, (w - face.width * s) / 2, h - face.height * s, face.width * s, face.height * s); }
    else {
      const X = (u) => w / 2 + u * w, Y = (v) => v * h;
      g.fillStyle = '#231a22'; g.beginPath(); g.moveTo(X(-0.4), h); g.quadraticCurveTo(X(-0.36), Y(0.7), X(-0.1), Y(0.64)); g.lineTo(X(0.1), Y(0.64)); g.quadraticCurveTo(X(0.36), Y(0.7), X(0.4), h); g.fill();
      g.fillStyle = '#3a2418'; g.beginPath(); g.ellipse(X(0), Y(0.36), w * 0.235, h * 0.225, 0, 0, 7); g.fill();
      g.fillStyle = '#c8a888'; g.fillRect(X(-0.065), Y(0.52), w * 0.13, h * 0.13);
      g.fillStyle = '#e0c4a4'; g.beginPath(); g.ellipse(X(0), Y(0.4), w * 0.17, h * 0.175, 0, 0, 7); g.fill();
      g.fillStyle = 'rgba(120,80,60,.35)'; g.beginPath(); g.ellipse(X(0.09), Y(0.42), w * 0.08, h * 0.15, 0, 0, 7); g.fill();
      g.fillStyle = '#3a2418'; g.beginPath(); g.moveTo(X(-0.18), Y(0.38)); g.quadraticCurveTo(X(-0.12), Y(0.24), X(0), Y(0.245)); g.quadraticCurveTo(X(0.12), Y(0.24), X(0.18), Y(0.38)); g.lineTo(X(0.2), Y(0.2)); g.lineTo(X(-0.2), Y(0.2)); g.fill();
      g.fillStyle = '#e8e0d0'; g.fillRect(X(-0.09), Y(0.635), w * 0.18, h * 0.03);
      for (const s of [-1, 1]) {
        g.fillStyle = '#f0e8dc'; g.beginPath(); g.ellipse(X(s * 0.07), Y(0.385), w * 0.036, h * (0.014 + 0.006 * smile), 0, 0, 7); g.fill();
        dot(g, X(s * 0.07), Y(0.385), w * 0.017, '#1a1410');
        path(g, [[X(s * 0.03), Y(0.345 + 0.015 * hurt)], [X(s * 0.11), Y(0.34 + 0.02 * hurt - 0.012 * smile)]], '#3a2418', w * 0.013);
      }
      path(g, [[X(0), Y(0.4)], [X(0.018), Y(0.45)], [X(-0.005), Y(0.455)]], '#a88468', w * 0.01);
      const m = 0.045 + 0.05 * smile, up = 0.03 * smile - 0.012 * hurt * (1 - smile);
      if (smile > 0.5) { g.fillStyle = '#5a1c1c'; g.beginPath(); g.moveTo(X(-m), Y(0.5 - up)); g.quadraticCurveTo(X(0), Y(0.545), X(m), Y(0.5 - up)); g.quadraticCurveTo(X(0), Y(0.515), X(-m), Y(0.5 - up)); g.fill(); path(g, [[X(-m * 0.8), Y(0.503 - up * 0.6)], [X(0), Y(0.519)], [X(m * 0.8), Y(0.503 - up * 0.6)]], '#f0e8dc', w * 0.011); }
      g.strokeStyle = '#7a3a34'; g.lineWidth = w * 0.013; g.beginPath(); g.moveTo(X(-m), Y(0.5 - up)); g.quadraticCurveTo(X(0), Y(0.5 + up), X(m), Y(0.5 - up)); g.stroke();
    }
    // What it takes on: bruises, and the paint splitting.
    if (hurt > 0) {
      g.save(); g.globalAlpha = Math.min(1, hurt);
      for (const [x, y, r] of [[-0.08, 0.41, 0.06], [0.1, 0.48, 0.045], [0.04, 0.29, 0.05]]) { const b = g.createRadialGradient(w / 2 + x * w, y * h, 0, w / 2 + x * w, y * h, r * w * 1.3); b.addColorStop(0, 'rgba(70,40,90,.75)'); b.addColorStop(1, 'rgba(70,40,90,0)'); g.fillStyle = b; g.fillRect(0, 0, w, h); }
      for (const l of [[[0.12, 0.27], [0.07, 0.33], [0.1, 0.37], [0.05, 0.44], [0.075, 0.5]], [[-0.13, 0.46], [-0.08, 0.49], [-0.09, 0.53], [-0.04, 0.56]], [[-0.02, 0.24], [-0.05, 0.3], [-0.02, 0.34]], [[0.0, 0.66], [0.06, 0.74], [0.02, 0.82], [0.1, 0.92]]]) path(g, l.map(([x, y]) => [w / 2 + x * w, y * h]), '#0c0806', w * 0.012);
      g.restore();
    }
    g.fillStyle = 'rgba(255,220,150,.05)'; for (let y = 0; y < h; y += 6) g.fillRect(0, y, w, 2);
  },

  // Plain sentences in chalk (never symbols: those are evidence). `shown`: how many letters are written.
  chalkboard(g, w, h, lines, shown) {
    g.fillStyle = '#23302a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(210,220,210,.05)'; for (let k = 0; k < 9; k++) g.fillRect((k * 131) % w, (k * 77) % h, w * 0.4, h * 0.07);
    let left = shown;
    lines.forEach((l, k) => {
      const last = k === lines.length - 1, t = l.slice(0, Math.max(0, left));
      left -= l.length;
      if (!t) return;
      let size = h * (last ? 0.17 : 0.088);
      g.font = `${last ? 700 : 400} ${size}px "Comic Sans MS", "Chalkboard SE", "Segoe Print", cursive`;
      size *= Math.min(1, (w * 0.9) / g.measureText(l).width);
      g.font = `${last ? 700 : 400} ${size}px "Comic Sans MS", "Chalkboard SE", "Segoe Print", cursive`;
      g.fillStyle = '#eef2ea'; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText(t, w * 0.05, h * (0.15 + 0.119 * k + (last ? 0.03 : 0)));
    });
  },

  // The mirror's glass. `k` 0-1: how awake it is; `ring`: a ripple's age, from (x, y).
  glass(g, w, h, k, ring, x, y) {
    const b = g.createLinearGradient(0, 0, w, h), c = (r, gr, bl) => `rgb(${r[0] + (r[1] - r[0]) * k | 0},${gr[0] + (gr[1] - gr[0]) * k | 0},${bl[0] + (bl[1] - bl[0]) * k | 0})`;
    b.addColorStop(0, c([44, 110], [74, 190], [112, 255])); b.addColorStop(0.5, c([30, 60], [54, 140], [92, 250])); b.addColorStop(1, c([20, 40], [38, 100], [72, 220]));
    g.fillStyle = b; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(220,240,255,.12)'; g.beginPath(); g.moveTo(w * 0.1, 0); g.lineTo(w * 0.45, 0); g.lineTo(0, h * 0.4); g.lineTo(0, h * 0.1); g.fill();
    for (let n = 0; ring > 0 && n < 4; n++) { const r = (ring - n * 0.22) * w * 0.9; if (r <= 0) continue; g.strokeStyle = `rgba(235,248,255,${Math.max(0, 0.95 - r / (w * 1.3))})`; g.lineWidth = w * 0.022; g.beginPath(); g.ellipse(x, y, r, r * 0.92, 0, 0, 7); g.stroke(); }
  },
};
