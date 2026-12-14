// Gameplay markers: a big icon badge floating over the cell (always facing
// the camera, so it reads from the overhead view) plus a coloured ring on
// the floor. Markers sit on top of a cell and never change it.
import * as THREE from 'three';

// Badge colours and icon drawing per marker type.
export const MARKER_STYLE = {
  investigation: { ring: '#e8b04a', bg: '#2a2116', fg: '#f3c460' },
  objective: { ring: '#e0503f', bg: '#2a1412', fg: '#f06a55' },
  whiteDice: { ring: '#e8e4d8', bg: '#e8e4d8', fg: '#1b1b1d' },
  blackDice: { ring: '#9aa0a8', bg: '#121315', fg: '#f2f0ea' },
  key: { ring: '#e6c25a', bg: '#2a2410', fg: '#f2d070' },
  research: { ring: '#a98be0', bg: '#1e1830', fg: '#c6aef5' },
  equipment: { ring: '#5fbf7a', bg: '#122418', fg: '#8fe0a2' },   // green, like the Equipment Obol
  // Optional objective (play only, never painted): a Missing-person memorial
  // where the Shadow People's candles can be relit. Pale blue, not the red flag.
  shrine: { ring: '#7fcfe6', bg: '#102028', fg: '#9fe0f2' },
};

const S = 256; // icon canvas size

// Draw one marker's badge into a canvas: a round badge with a bold icon.
export function drawMarkerIcon(type, size = S) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const st = MARKER_STYLE[type];
  const k = size / S;
  g.scale(k, k);
  // Badge with a dark outline so it reads on light and dark ground.
  g.beginPath();
  g.arc(128, 128, 112, 0, Math.PI * 2);
  g.fillStyle = st.bg;
  g.fill();
  g.lineWidth = 14;
  g.strokeStyle = st.ring;
  g.stroke();
  g.beginPath();
  g.arc(128, 128, 122, 0, Math.PI * 2);
  g.lineWidth = 6;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.stroke();

  g.fillStyle = st.fg;
  g.strokeStyle = st.fg;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const pip = (x, y, r = 11) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  switch (type) {
    case 'investigation': // magnifying glass
      g.lineWidth = 16;
      g.beginPath(); g.arc(112, 110, 40, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 22;
      g.beginPath(); g.moveTo(142, 140); g.lineTo(180, 178); g.stroke();
      break;
    case 'objective': // flag on a pole
    case 'shrine':    // the same flag, with a small candle flame at its foot
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(90, 190); g.lineTo(90, 66); g.stroke();
      g.beginPath(); g.moveTo(96, 68); g.lineTo(182, 92); g.lineTo(96, 122); g.closePath(); g.fill();
      if (type === 'shrine') {
        g.beginPath(); g.moveTo(150, 132); g.quadraticCurveTo(170, 158, 150, 176); g.quadraticCurveTo(130, 158, 150, 132); g.fill();
        g.fillRect(140, 178, 20, 18);
      }
      break;
    case 'whiteDice':
    case 'blackDice': { // a die showing five
      const fill = type === 'whiteDice' ? '#ffffff' : '#26282c';
      const edge = type === 'whiteDice' ? '#1b1b1d' : '#d8d6cf';
      g.fillStyle = fill;
      g.strokeStyle = edge;
      g.lineWidth = 8;
      roundRect(g, 74, 74, 108, 108, 20);
      g.fill(); g.stroke();
      g.fillStyle = type === 'whiteDice' ? '#1b1b1d' : '#f2f0ea';
      for (const [x, y] of [[100, 100], [156, 100], [128, 128], [100, 156], [156, 156]]) pip(x, y);
      break;
    }
    case 'key': // old skeleton key
      g.lineWidth = 14;
      g.beginPath(); g.arc(92, 128, 26, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 16;
      g.beginPath(); g.moveTo(118, 128); g.lineTo(196, 128); g.stroke();
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(170, 128); g.lineTo(170, 156); g.moveTo(190, 128); g.lineTo(190, 150); g.stroke();
      break;
    case 'research': // open book
      g.lineWidth = 8;
      g.beginPath();
      g.moveTo(128, 92); g.quadraticCurveTo(100, 78, 66, 86); g.lineTo(66, 170); g.quadraticCurveTo(100, 162, 128, 176);
      g.quadraticCurveTo(156, 162, 190, 170); g.lineTo(190, 86); g.quadraticCurveTo(156, 78, 128, 92);
      g.closePath();
      g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1; g.stroke();
      g.beginPath(); g.moveTo(128, 92); g.lineTo(128, 176); g.stroke();
      g.lineWidth = 5;
      for (const y of [108, 124, 140]) {
        g.beginPath(); g.moveTo(80, y); g.lineTo(116, y + 2); g.moveTo(140, y + 2); g.lineTo(176, y); g.stroke();
      }
      break;
    case 'equipment': { // a toolbox
      g.lineWidth = 10;
      roundRect(g, 66, 108, 124, 76, 10);
      g.globalAlpha = 0.3; g.fill(); g.globalAlpha = 1; g.stroke();
      g.beginPath(); g.moveTo(104, 108); g.lineTo(104, 84); g.lineTo(152, 84); g.lineTo(152, 108); g.stroke();   // handle
      g.beginPath(); g.moveTo(66, 136); g.lineTo(190, 136); g.stroke();                                       // lid line
      g.fillRect(118, 128, 20, 18);                                                                            // clasp
      break;
    }
    default:
  }
  return c;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Greyscale, darkened version of a marker's badge with a green check.
function drawCollectedIcon(type) {
  const c = drawMarkerIcon(type);
  const g = c.getContext('2d');
  const img = g.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.55;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  g.putImageData(img, 0, 0);
  g.beginPath();
  g.arc(190, 190, 50, 0, Math.PI * 2);
  g.fillStyle = '#2fae5f';
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#0d1a12';
  g.stroke();
  g.beginPath();
  g.moveTo(166, 190); g.lineTo(184, 210); g.lineTo(216, 170);
  g.lineWidth = 14;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.strokeStyle = '#ffffff';
  g.stroke();
  return c;
}

// Floating text label (e.g. "+1 White Die").
function drawLabel(text, colour) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const g = c.getContext('2d');
  // Shrink long words to fit the label (the message feed has the whole line).
  let size = 58;
  const font = (px) => `700 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  g.font = font(size);
  while (size > 30 && g.measureText(text).width > 488) g.font = font(size -= 2);
  if (g.measureText(text).width > 488) {
    while (text.length > 4 && g.measureText(`${text}…`).width > 488) text = text.slice(0, -1);
    text = `${text.trimEnd()}…`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 12;
  g.strokeStyle = 'rgba(0,0,0,0.85)';
  g.strokeText(text, 256, 66);
  g.fillStyle = colour;
  g.fillText(text, 256, 66);
  return c;
}

function radialTexture(colour) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 20, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.7, colour);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createMarkers(group) {
  const spriteMats = {};
  const ringMats = {};
  const fadedSpriteMats = {};
  const fadedRingMats = {};
  for (const type of Object.keys(MARKER_STYLE)) {
    const tex = new THREE.CanvasTexture(drawMarkerIcon(type));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    spriteMats[type] = new THREE.SpriteMaterial({ map: tex, depthTest: true, fog: false });
    ringMats[type] = new THREE.MeshBasicMaterial({
      color: MARKER_STYLE[type].ring, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide,
    });
    // Collected / used markers: greyscale with a green check mark.
    const doneTex = new THREE.CanvasTexture(drawCollectedIcon(type));
    doneTex.colorSpace = THREE.SRGBColorSpace;
    fadedSpriteMats[type] = new THREE.SpriteMaterial({
      map: doneTex, depthTest: true, fog: false, transparent: true, opacity: 0.7,
    });
    fadedRingMats[type] = new THREE.MeshBasicMaterial({
      color: MARKER_STYLE[type].ring, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide,
    });
  }
  const ringGeo = new THREE.RingGeometry(0.33, 0.44, 32).rotateX(-Math.PI / 2);
  const stemGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 6).translate(0, 0.5, 0);
  const stemMat = new THREE.MeshBasicMaterial({ color: '#d8d2c0', transparent: true, opacity: 0.6 });
  const items = []; // { sprite, ring, stem, baseY, phase }
  const root = new THREE.Group();
  group.add(root);
  const SIZE = 0.62;    // badge size in cells
  const LIFT = 0.55;    // badge height above the floor (cells)

  // list: [{ type, x, y, z (floor), dim, faded, key (its cell: for hop) }]
  function update(list) {
    while (items.length > list.length) {
      const it = items.pop();
      root.remove(it.sprite, it.ring, it.stem);
    }
    while (items.length < list.length) {
      const it = {
        sprite: new THREE.Sprite(spriteMats.investigation),
        ring: new THREE.Mesh(ringGeo, ringMats.investigation),
        stem: new THREE.Mesh(stemGeo, stemMat),
        baseY: 0,
        phase: 0,
      };
      it.sprite.scale.set(SIZE, SIZE, 1);
      it.sprite.renderOrder = 20;
      it.ring.renderOrder = 4;
      it.sprite.raycast = it.ring.raycast = it.stem.raycast = () => {};
      root.add(it.sprite, it.ring, it.stem);
      items.push(it);
    }
    list.forEach((m, n) => {
      const it = items[n];
      it.key = m.key ?? null;
      it.sprite.material = (m.faded ? fadedSpriteMats : spriteMats)[m.type];
      it.ring.material = (m.faded ? fadedRingMats : ringMats)[m.type];
      it.baseY = m.y;
      it.phase = (m.x * 3.1 + m.z * 1.7) % (Math.PI * 2);
      it.ring.position.set(m.x, m.y + 0.015, m.z);
      it.stem.position.set(m.x, m.y, m.z);
      it.stem.scale.set(1, LIFT - SIZE / 2, 1);
      it.sprite.position.set(m.x, m.y + LIFT, m.z);
      it.sprite.visible = it.ring.visible = true;
      it.stem.visible = !m.faded;
      // Smaller badge: a marker left on a blocked cell, or one collected.
      it.dim = m.dim || m.faded;
      it.sprite.scale.set(it.dim ? SIZE * 0.7 : SIZE, it.dim ? SIZE * 0.7 : SIZE, 1);
    });
  }

  // Collect effect: the badge pops outward, a coloured ring flashes and a
  // label floats up. (x, y, z) is the marker's floor point (already lifted).
  const bursts = [];
  const ringTex = {};
  function burst(type, x, y, z, text) {
    ringTex[type] ??= radialTexture(MARKER_STYLE[type].ring);
    const pop = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteMats[type].map, transparent: true, depthTest: false, fog: false }));
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ringTex[type], transparent: true, depthTest: false, fog: false, blending: THREE.AdditiveBlending,
    }));
    const labelTex = new THREE.CanvasTexture(drawLabel(text, MARKER_STYLE[type].fg === '#1b1b1d' ? '#ffffff' : MARKER_STYLE[type].fg));
    labelTex.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false, fog: false }));
    for (const s of [pop, flash, label]) { s.renderOrder = 30; s.raycast = () => {}; root.add(s); }
    bursts.push({ pop, flash, label, x, y, z, age: 0 });
  }
  let lastT = null;
  function tickBursts(t, camera) {
    const dt = lastT === null ? 0 : Math.min(0.1, t - lastT);
    lastT = t;
    for (let k = bursts.length - 1; k >= 0; k--) {
      const b = bursts[k];
      b.age += dt;
      const d = camera ? camera.position.distanceTo(tmp.set(b.x, b.y, b.z)) : 10;
      const a1 = Math.min(1, b.age / 0.8), a2 = Math.min(1, b.age / 2.2);
      b.pop.material.opacity = b.flash.material.opacity = 1 - a1;
      b.label.material.opacity = a2 < 0.6 ? 1 : 1 - (a2 - 0.6) / 0.4;
      if (close) {
        // The Shoulder camera (designer, 2026-12-14: "flashed and took up most of my screen"): it sits ~4 cells
        // from the figure, so the board-size burst (a 2.4-cell flash, a 1.8-cell label) filled the view. Up close
        // it starts from the badge as it's drawn there (tick: tiny on the street, bigger overhead in a building),
        // swells less, and the label is sized to the camera distance (about 4% of the screen's height).
        const v = view(camera), size = Math.max(v.minSize, d * v.grow), y = b.y + v.lift;
        b.pop.position.set(b.x, y + a1 * size * 0.6, b.z);
        b.pop.scale.setScalar(size * (1 + a1 * 0.8));
        b.flash.position.set(b.x, y, b.z);
        b.flash.scale.setScalar(size * (0.8 + a1 * 1.4));
        const lh = d * 0.032;
        b.label.position.set(b.x, y + size * 0.6 + lh * (1 + a2 * 2.5), b.z);
        b.label.scale.set(lh * 4, lh, 1);
      } else {
        const f = Math.max(1, (d * 0.03) / SIZE); // same minimum size as badges
        b.pop.position.set(b.x, b.y + LIFT * f + a1 * 0.3 * f, b.z);
        b.pop.scale.setScalar(SIZE * f * (1 + a1 * 1.6));
        b.flash.position.set(b.x, b.y + LIFT * f, b.z);
        b.flash.scale.setScalar(SIZE * f * (0.8 + a1 * 3));
        b.label.position.set(b.x, b.y + (LIFT + 0.45 + a2 * 0.9) * f, b.z);
        b.label.scale.set(1.8 * f, 0.45 * f, 1);
      }
      if (b.age >= 2.2) {
        for (const s of [b.pop, b.flash, b.label]) {
          root.remove(s);
          if (s === b.label) s.material.map.dispose();
          s.material.dispose();
        }
        bursts.splice(k, 1);
      }
    }
  }

  // A marker just come into sight (src/game/sight.js) hops: a jump, a smaller second bounce and a swell,
  // so the eye goes to it. hop(key) by its cell; it starts on the next frame.
  const HOP_TIME = 0.75;
  const hops = new Map();   // key -> start time (null: not started)
  function hop(key) { hops.set(key, null); }
  function hopOffset(it, t) {
    if (!hops.has(it.key)) return { y: 0, s: 1 };
    if (hops.get(it.key) === null) hops.set(it.key, t);
    const p = (t - hops.get(it.key)) / HOP_TIME;
    if (p >= 1) { hops.delete(it.key); return { y: 0, s: 1 }; }
    // Two arcs: a big one (0..0.6), then a little one (0.6..1).
    const y = p < 0.6 ? Math.sin(Math.PI * p / 0.6) * 0.42 : Math.sin(Math.PI * (p - 0.6) / 0.4) * 0.1;
    return { y, s: 1 + 0.28 * Math.sin(Math.PI * Math.min(1, p / 0.6)) };
  }

  // Gentle bob so markers read as tokens, not scenery. Badges never get
  // smaller on screen than about 3% of the camera distance, so they stay
  // easy to spot when zoomed out; up close they're 0.62 cells across.
  const tmp = new THREE.Vector3();
  // The Shoulder camera (app/loop.js) looks from street level: small badges, low down, small rings, there
  // (designer, 2026-12-14: "much, much more compact": about chest height, ~0.7 m across up close).
  let close = false;
  function setCloseView(v) { close = !!v; }
  const CLOSE_SIZE = 0.1, CLOSE_LIFT = 0.22, CLOSE_RING = 0.45;
  // Inside a building the Shoulder camera rises to look down on ~3 cells (play.js overheadPose, 15 degrees off
  // straight down): there the street-level badges are specks, so they grow back to about board size (designer,
  // 2026-12-14: "easily visible at that level of zoom"). Read from the camera's pitch, so it eases in and out with
  // the camera's own move (the street view looks 25 degrees down; overhead, about 75).
  const OVER_SIZE = 0.48, OVER_LIFT = 0.42, OVER_RING = 0.85, OVER_GROW = 0.03;
  const lerp = THREE.MathUtils.lerp, dir = new THREE.Vector3();
  // The badge sizing for this camera: { over, minSize, lift, grow } (bursts use it too).
  function view(camera) {
    const over = close && camera ? THREE.MathUtils.smoothstep(-camera.getWorldDirection(dir).y, 0.7, 0.9) : 0;
    return {
      over,
      minSize: close ? lerp(CLOSE_SIZE, OVER_SIZE, over) : SIZE,
      lift: close ? lerp(CLOSE_LIFT, OVER_LIFT, over) : LIFT,
      grow: close ? lerp(0.012, OVER_GROW, over) : 0.03,
    };
  }
  function tick(t, camera) {
    tickBursts(t, camera);
    const { over, minSize, lift, grow } = view(camera);
    const ringK = close ? lerp(CLOSE_RING, OVER_RING, over) : 1, stemK = close ? lerp(0.5, 1, over) : 1;
    for (const it of items) {
      const h = hopOffset(it, t);
      it.sprite.position.y = it.baseY + lift + Math.sin(t * 1.6 + it.phase) * (close ? lerp(0.008, 0.02, over) : 0.025);
      it.ring.scale.setScalar(ringK);
      it.stem.scale.set(stemK, lift - minSize / 2, stemK);
      if (camera) {
        const d = camera.position.distanceTo(tmp.copy(it.sprite.position));
        const near = close ? Math.max(over, THREE.MathUtils.smoothstep(d, 0.35, 0.8)) : 1;   // (shrinks away right at the Shoulder camera)
        const size = Math.max(minSize, d * grow) * (it.dim ? 0.7 : 1) * near;
        it.sprite.scale.set(Math.max(1e-4, size * h.s), Math.max(1e-4, size * h.s), 1);
        // Lift big badges so they clear their ring and the cell (and the hop scales with them).
        it.sprite.position.y += Math.max(0, size - minSize) * 0.5 + h.y * (size / SIZE);
      } else it.sprite.position.y += h.y;
    }
  }

  function setVisible(v) { root.visible = v; }
  // Fade every badge and ring (0..1): the game-start camera move fades them in.
  function setOpacity(k) {
    root.traverse((o) => {
      for (const m of [].concat(o.material ?? [])) {
        m.userData.baseOpacity ??= m.transparent ? m.opacity : 1;
        if (k < 1) m.transparent = true;
        m.opacity = m.userData.baseOpacity * k;
      }
    });
  }

  return { update, tick, setCloseView, setVisible, setOpacity, burst, hop, busy: () => bursts.length > 0 || hops.size > 0 };
}
