// The Hiding Spots on the board (docs/EVENT_SCENES.md): what somebody climbs into, its cover on a hinge, and two eyes at
// the gap when they're in there. In metres, its front towards -z (whoever found it).
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { OPPORTUNITY_PROPS } from './opportunitySights.js';

// `covers`: [part, hinge, how far it swings open (x, y, z radians), where it sits on it]. `slide`: it's drawn aside instead, to that share.
// `crack`: how far open it stays with someone inside. `eyes`: where they look out. `top`: their name goes above it.
const KINDS = {
  wardrobe: { body: 'wardrobe', covers: [['leafl', [0.55, 0.1, -0.31], [0, -1.75, 0]], ['leafr', [-0.55, 0.1, -0.31], [0, 1.75, 0]]], crack: 0, eyes: [-0.275, 1.3, -0.33], top: 2.05, drop: -0.1 },
  den: { body: 'den', covers: [['flap', [0, 1, -0.44], [1.75, 0, 0]]], crack: 0, eyes: [0, 0.735, -0.535], top: 1.15 },
  confessional: { body: 'confessional', covers: [['curtain', [-0.5, 0, -0.4], null]], slide: 0.24, crack: 0, eyes: [0.42, 1.25, -0.37], top: 2.3 },
  cart: { body: 'cart', covers: [['sheets', [0, 0.87, 0.37], [1.7, 0, 0], [-0.55, 0, -0.37]]], crack: 0, eyes: [0, 0.95, -0.355], top: 1.2 },
  hatch: { body: 'hatch', covers: [['lid', [-0.54, 0.135, 0], [0, 0, 1.75]]], crack: 0.13, eyes: [0.24, 0.215, -0.42], top: 0.5 },
};
export const HIDEOUT_KINDS = Object.keys(KINDS);
const APART = 0.046, SIZE = 0.03;   // metres: eyes a little larger than life, to be seen

export function createHideouts({ characters, terrainify }) {
  const mat = (col) => { const x = new THREE.MeshBasicMaterial({ color: col }); terrainify(x, { bridge: true }); return x; };
  const white = mat(0xe6dfcc), black = mat(0x0a0808), ball = new THREE.SphereGeometry(SIZE, 10, 8), dot = new THREE.SphereGeometry(SIZE * 0.52, 8, 6);
  const part = (name) => { const o = characters.propPart(OPPORTUNITY_PROPS, name); o?.scale.setScalar(1); return o; };

  // { root, at, yaw, top, open(k), peep(t) }: null until its models are here. open(0) is shut; peep(null): nobody in it.
  function make(kind, { at, yaw }) {
    const def = KINDS[kind], body = part(def.body), covers = def.covers.map(([n]) => part(n));
    if (!body || covers.some((c) => !c)) return null;
    const root = new THREE.Group();
    root.position.copy(at); root.rotation.y = yaw; root.scale.setScalar(m(1));
    root.add(body);
    const hung = covers.map((c, k) => { const h = new THREE.Group(); h.position.set(...def.covers[k][1]); const off = def.covers[k][3]; if (off) c.position.set(...off); else if (def.drop) c.position.y = def.drop; h.add(c); root.add(h); return h; });
    const eyes = new THREE.Group();
    eyes.position.set(...def.eyes);
    const pupils = [];
    for (const s of [1, -1]) {
      const e = new THREE.Mesh(ball, white), p = new THREE.Mesh(dot, black);
      e.position.x = s * APART; e.scale.z = 0.45; e.add(p); p.position.z = -SIZE * 0.8;
      eyes.add(e); pupils.push(p);
    }
    root.add(eyes);
    root.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; });
    const thing = {
      root, at: at.clone(), yaw, top: def.top,
      open(k) {
        hung.forEach((h, i) => { const r = def.covers[i][2]; if (r) h.rotation.set(r[0] * k, r[1] * k, r[2] * k); else h.scale.x = 1 - (1 - def.slide) * k; });
      },
      // Someone in there, `t` seconds on: they blink, and look one way and the other.
      peep(t) {
        eyes.visible = t !== null;
        if (t === null) return;
        const blink = t % 3.7 < 0.13 || (t + 1.3) % 6.1 < 0.12, look = Math.sin(t * 0.9) + Math.sin(t * 0.37 + 2);
        eyes.scale.y = blink ? 0.08 : Math.min(1, 0.1 + t * 4);
        for (const p of pupils) p.position.x += ((look > 0.6 ? 1 : look < -0.6 ? -1 : 0) * SIZE * 0.45 - p.position.x) * 0.25;
      },
      crack: def.crack,
    };
    thing.open(0); thing.peep(null);
    return thing;
  }
  return { make };
}
