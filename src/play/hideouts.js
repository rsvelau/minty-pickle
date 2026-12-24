// The Hiding Spots on the board (docs/EVENT_SCENES.md): what somebody climbs into, and its cover on a hinge. Shut while
// nobody has used it, ajar with someone in there (nothing shows but the dark: designer, 2026-12-24), left open once it's
// used up. In metres, its front towards -z (whoever found it).
import * as THREE from 'three';
import { m } from '../core/scale.js';
import { OPPORTUNITY_PROPS } from './opportunitySights.js';

// `covers`: [part, hinge, how far it swings open (x, y, z radians), where it sits on it]. `slide`: it's drawn aside instead, to that share.
// `crack`: how far open each stays with someone inside. `top`: their name goes above it.
const KINDS = {
  wardrobe: { body: 'wardrobe', covers: [['leafl', [0.55, 0.1, -0.31], [0, -1.75, 0]], ['leafr', [-0.55, 0.1, -0.31], [0, 1.75, 0]]], crack: [0.02, 0.2], top: 2.05, drop: -0.1 },
  den: { body: 'den', covers: [['flap', [-0.6, 0, -0.47], null]], slide: 0.2, crack: [0.26], top: 1.85 },
  confessional: { body: 'confessional', covers: [['curtain', [-0.5, 0, -0.4], null]], slide: 0.24, crack: [0.3], top: 2.3 },
  cart: { body: 'cart', covers: [['sheets', [0, 0.65, 0.37], [1.7, 0, 0], [-0.55, 0, -0.37]]], crack: [0.13], top: 1.0 },
  hatch: { body: 'hatch', covers: [['lid', [-0.54, 0.135, 0], [0, 0, 1.75]]], crack: [0.13], top: 0.5 },
};
export const HIDEOUT_KINDS = Object.keys(KINDS);

export function createHideouts({ characters }) {
  const part = (name) => { const o = characters.propPart(OPPORTUNITY_PROPS, name); o?.scale.setScalar(1); return o; };

  // { root, at, yaw, top, open(k, held) }: null until its models are here.
  function make(kind, { at, yaw }) {
    const def = KINDS[kind], body = part(def.body), covers = def.covers.map(([n]) => part(n));
    if (!body || covers.some((c) => !c)) return null;
    const root = new THREE.Group();
    root.position.copy(at); root.rotation.y = yaw; root.scale.setScalar(m(1));
    root.add(body);
    const hung = covers.map((c, k) => { const h = new THREE.Group(); h.position.set(...def.covers[k][1]); const off = def.covers[k][3]; if (off) c.position.set(...off); else if (def.drop) c.position.y = def.drop; h.add(c); root.add(h); return h; });
    root.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; });
    const thing = {
      root, at: at.clone(), yaw, top: def.top,
      // 0 shut to 1 wide open; `held`: never less than the crack someone inside leaves.
      open(k, held = false) {
        hung.forEach((h, i) => { const r = def.covers[i][2], u = held ? Math.max(k, def.crack[i]) : k; if (r) h.rotation.set(r[0] * u, r[1] * u, r[2] * u); else h.scale.x = 1 - (1 - def.slide) * u; });
      },
    };
    thing.open(0);
    return thing;
  }
  return { make };
}
