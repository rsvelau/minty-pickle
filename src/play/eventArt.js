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

export const ART = {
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
};
