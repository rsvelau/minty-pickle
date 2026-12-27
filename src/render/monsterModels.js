// 3D figures for the card monsters, low-poly in the same style as the
// players (built in metres; a player is ~1.75 m tall). Each builder returns
// a Group facing +z with its feet at y = 0 and userData:
//   body   the part that stoops and lunges when it attacks
//   tick   optional (t, dt) idle animation (hovering, swirling, flicker)
//
// buildMonster(kind, { count }) picks the builder; Hellhounds come as a
// loose pack, one hound per action die.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { m } from '../core/scale.js';

export function createMonsterModels(terrainify) {
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const ghost = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false });
  const shadow = new THREE.MeshBasicMaterial({ color: '#050407', transparent: true, opacity: 0.88, depthWrite: false });
  const smokeMat = new THREE.MeshBasicMaterial({ color: '#0a0810', transparent: true, opacity: 0.4, depthWrite: false });   // the Shade's wisps
  const glowCache = {};
  const glowMat = (hex) => (glowCache[hex] ??= new THREE.MeshBasicMaterial({ color: hex, fog: false }));
  for (const mat of [solid, ghost, shadow, smokeMat]) terrainify(mat, { bridge: true });
  const spriteTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const spriteCache = {};
  const spriteMat = (hex, opacity = 1) => (spriteCache[`${hex}${opacity}`] ??= new THREE.SpriteMaterial({
    map: spriteTex, color: hex, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  const noRay = (o) => { o.raycast = () => {}; return o; };

  // A bag of coloured parts merged into one mesh (metres in, cells out).
  function parts() {
    const list = [];
    const add = (geo, hex) => {
      geo = geo.index ? geo.toNonIndexed() : geo;
      geo.deleteAttribute('uv');
      const c = new THREE.Color(hex);
      const col = new Float32Array(geo.attributes.position.count * 3);
      for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      list.push(geo);
      return geo;
    };
    const place = (geo, [x, y, z], [rx, ry, rz] = [0, 0, 0]) => geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(m(x), m(y), m(z));
    return {
      box: (w, h, d, at, hex, rot) => add(place(new THREE.BoxGeometry(m(w), m(h), m(d)), at, rot), hex),
      ball: (r, at, hex, [sx, sy, sz] = [1, 1, 1], rot) => add(place(new THREE.SphereGeometry(m(r), 10, 8).scale(sx, sy, sz), at, rot), hex),
      cyl: (r1, r2, h, at, hex, rot, seg = 8) => add(place(new THREE.CylinderGeometry(m(r1), m(r2), m(h), seg), at, rot), hex),
      cone: (r, h, at, hex, rot, seg = 8) => add(place(new THREE.ConeGeometry(m(r), m(h), seg), at, rot), hex),
      // A limb from a to b (metres), radius r1 at a, r2 at b.
      limb: (a, b, r1, r2, hex) => {
        const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
        const len = A.distanceTo(B);
        const g = new THREE.CylinderGeometry(m(r2), m(r1), m(len), 7);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
        g.applyQuaternion(q);
        const mid = A.add(B).multiplyScalar(0.5);
        g.translate(m(mid.x), m(mid.y), m(mid.z));
        return add(g, hex);
      },
      mesh: (mat = solid) => {
        const o = noRay(new THREE.Mesh(mergeGeometries(list), mat));
        o.castShadow = mat === solid;
        return o;
      },
    };
  }
  const eyes = (g, [x, y, z], hex, r = 0.035, glow = 0.3) => {
    for (const s of [-1, 1]) {
      const e = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(r), 8, 6), glowMat(hex)));
      e.position.set(m(s * x), m(y), m(z));
      g.add(e);
      if (glow) {
        const h = noRay(new THREE.Sprite(spriteMat(hex, 0.9)));
        h.position.copy(e.position);
        h.scale.setScalar(m(glow));
        g.add(h);
      }
    }
  };
  const rig = (body, tick) => {
    const root = new THREE.Group();
    root.add(body);
    root.userData = { body, tick };
    return root;
  };

  // --- the monsters ------------------------------------------------------------------
  const B = {};

  // A hulking, hunched wolf-man ~2.4 m, dark brindled fur, long clawed arms.
  B.werewolf = () => {
    const p = parts();
    const fur = '#3b2c22', dark = '#241a14', claw = '#d8cfb8';
    for (const s of [-1, 1]) {
      p.limb([s * 0.22, 0.95, -0.05], [s * 0.26, 0.5, 0.18], 0.13, 0.1, fur);   // thigh
      p.limb([s * 0.26, 0.5, 0.18], [s * 0.25, 0.12, -0.12], 0.09, 0.07, fur);  // shin (bent back)
      p.box(0.14, 0.08, 0.32, [s * 0.25, 0.04, -0.02], dark);                   // paw
      p.limb([s * 0.42, 1.7, 0.18], [s * 0.55, 1.15, 0.35], 0.11, 0.09, fur);   // upper arm
      p.limb([s * 0.55, 1.15, 0.35], [s * 0.5, 0.62, 0.5], 0.09, 0.07, fur);    // forearm
      for (let k = -1; k <= 1; k++) p.cone(0.025, 0.16, [s * 0.5 + k * 0.04, 0.52, 0.56], claw, [Math.PI * 0.8, 0, 0], 5);
      p.cone(0.07, 0.2, [s * 0.12, 2.32, 0.3], dark, [-0.2, 0, s * 0.2], 5);    // ears
    }
    p.ball(0.42, [0, 1.35, 0.05], fur, [1, 1.15, 0.85], [0.45, 0, 0]);          // barrel chest, leaning
    p.ball(0.3, [0, 0.98, -0.05], dark, [1, 0.9, 0.9]);                         // hips
    p.ball(0.2, [0, 2.08, 0.38], fur, [1, 0.95, 1.1]);                          // head
    p.box(0.16, 0.14, 0.3, [0, 2.0, 0.6], dark);                                // snout
    p.cone(0.09, 0.7, [0, 0.95, -0.45], dark, [-1.9, 0, 0], 6);                 // tail
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.08, 2.12, 0.55], '#ffd040');
    return rig(body);
  };

  // The Prime Werewolf: the Werewolf's build at a quarter more size (~3 m), a pale silver-grey alpha with a
  // dark spiked mane down its back and red eyes.
  B['prime-werewolf'] = () => {
    const p = parts();
    const fur = '#8a8780', dark = '#2a2622', claw = '#efe6d0';
    for (const s of [-1, 1]) {
      p.limb([s * 0.22, 0.95, -0.05], [s * 0.26, 0.5, 0.18], 0.14, 0.11, fur);
      p.limb([s * 0.26, 0.5, 0.18], [s * 0.25, 0.12, -0.12], 0.1, 0.08, fur);
      p.box(0.16, 0.08, 0.34, [s * 0.25, 0.04, -0.02], dark);
      p.limb([s * 0.45, 1.72, 0.18], [s * 0.6, 1.15, 0.35], 0.13, 0.11, fur);
      p.limb([s * 0.6, 1.15, 0.35], [s * 0.55, 0.6, 0.52], 0.11, 0.08, fur);
      for (let k = -1; k <= 1; k++) p.cone(0.03, 0.22, [s * 0.55 + k * 0.045, 0.48, 0.58], claw, [Math.PI * 0.8, 0, 0], 5);
      p.cone(0.08, 0.26, [s * 0.13, 2.36, 0.3], dark, [-0.2, 0, s * 0.2], 5);
    }
    p.ball(0.46, [0, 1.37, 0.05], fur, [1.1, 1.15, 0.9], [0.45, 0, 0]);
    p.ball(0.31, [0, 0.98, -0.05], dark, [1, 0.9, 0.9]);
    p.ball(0.21, [0, 2.1, 0.38], fur, [1, 0.95, 1.1]);
    p.box(0.17, 0.15, 0.32, [0, 2.02, 0.62], dark);
    for (let k = 0; k < 6; k++) p.cone(0.07, 0.32, [0, 2.05 - k * 0.17, -0.05 - k * 0.04], dark, [-0.6 - k * 0.12, 0, 0], 5);   // the mane
    p.cone(0.1, 0.8, [0, 0.95, -0.45], dark, [-1.9, 0, 0], 6);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.08, 2.14, 0.57], '#ff2a18', 0.04, 0.4);
    body.scale.setScalar(1.25);
    return rig(body);
  };

  // The Malformed Werewolf: a stunted, lopsided wolf-man ~1.9 m: one swollen arm, one withered, patchy
  // mangy fur over pale skin, a crooked spine, and a lopsided gait.
  B['malformed-werewolf'] = () => {
    const p = parts();
    const fur = '#5a4636', skin = '#b49a86', dark = '#2e231b', claw = '#d8cfb8';
    p.limb([-0.2, 0.8, -0.05], [-0.24, 0.42, 0.15], 0.12, 0.09, fur);        // left thigh
    p.limb([-0.24, 0.42, 0.15], [-0.22, 0.1, -0.1], 0.08, 0.06, fur);        // left shin
    p.limb([0.2, 0.8, -0.05], [0.2, 0.4, 0.05], 0.09, 0.07, skin);           // right leg, short and thin
    p.limb([0.2, 0.4, 0.05], [0.18, 0.16, 0.0], 0.07, 0.05, skin);
    p.box(0.14, 0.08, 0.3, [-0.22, 0.04, -0.02], dark);                     // paws
    p.box(0.11, 0.07, 0.22, [0.18, 0.1, 0.02], dark);
    p.limb([-0.4, 1.38, 0.15], [-0.6, 0.9, 0.35], 0.14, 0.11, fur);          // swollen left arm
    p.limb([-0.6, 0.9, 0.35], [-0.55, 0.38, 0.5], 0.12, 0.09, fur);
    for (let k = -1; k <= 1; k++) p.cone(0.03, 0.2, [-0.55 + k * 0.05, 0.28, 0.56], claw, [Math.PI * 0.8, 0, 0], 5);
    p.limb([0.34, 1.35, 0.18], [0.4, 1.05, 0.38], 0.06, 0.05, skin);         // withered right arm, held close
    p.limb([0.4, 1.05, 0.38], [0.3, 0.9, 0.5], 0.05, 0.04, skin);
    p.ball(0.36, [-0.05, 1.12, 0.05], fur, [1.1, 1.05, 0.85], [0.6, 0, 0.25]);   // hunched, twisted chest
    p.ball(0.18, [0.16, 1.2, 0.22], skin, [1, 0.8, 0.7]);                    // a bald patch
    p.ball(0.26, [0, 0.82, -0.05], dark, [1, 0.9, 0.9]);                     // hips
    p.ball(0.17, [-0.1, 1.58, 0.42], fur, [1, 0.9, 1.15]);                   // head, slumped low and to one side
    p.box(0.13, 0.11, 0.24, [-0.12, 1.5, 0.62], dark);                       // snout
    p.cone(0.06, 0.16, [-0.2, 1.78, 0.36], dark, [-0.2, 0, 0.3], 5);         // one ear (the other torn away)
    p.cone(0.06, 0.4, [0, 0.8, -0.38], dark, [-2.1, 0, 0.3], 5);             // stub of a tail
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.07, 1.62, 0.56], '#e8c050');
    return rig(body);
  };

  // A calf-sized black dog with a shaggy mane, dragging a chain; smoky, half there.
  B.barghest = () => {
    const p = parts();
    const coat = '#0d0b0e', mane = '#1a161c';
    p.ball(0.5, [0, 1.05, 0], coat, [0.9, 0.85, 1.7]);                          // body
    p.ball(0.3, [0, 1.38, 0.78], coat, [1, 1, 1.1]);                            // head
    p.box(0.22, 0.2, 0.38, [0, 1.3, 1.08], coat);                               // muzzle
    for (const [x, z] of [[-0.28, 0.55], [0.28, 0.55], [-0.28, -0.6], [0.28, -0.6]]) p.limb([x, 1.0, z], [x, 0.02, z + 0.05], 0.12, 0.08, coat);
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      p.cone(0.08, 0.5, [Math.cos(a) * 0.36, 1.45 + Math.sin(a) * 0.18, 0.45 + Math.sin(a) * 0.1], mane, [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], 4);
    }
    for (const s of [-1, 1]) p.cone(0.08, 0.24, [s * 0.16, 1.66, 0.74], coat, [0, 0, s * 0.3], 5);
    p.cone(0.07, 0.8, [0, 1.2, -0.95], coat, [-1.8, 0, 0], 5);                  // tail
    const chain = parts();
    for (let k = 0; k < 8; k++) chain.box(0.12, 0.05, 0.18, [0.3 + k * 0.05, 0.15 + Math.max(0, 1.05 - k * 0.16), 0.6 - k * 0.12], '#5a5a60', [k * 0.9, 0, 0]);
    const body = new THREE.Group();
    body.add(p.mesh(ghost), chain.mesh());
    eyes(body, [0.11, 1.48, 1.02], '#ff2a1a', 0.045, 0.4);
    for (let k = 0; k < 4; k++) {
      const smoke = noRay(new THREE.Sprite(spriteMat('#40304a', 0.5)));
      smoke.position.set(m((k - 1.5) * 0.4), m(0.4), m((k % 2 ? 0.5 : -0.5)));
      smoke.scale.setScalar(m(1.6));
      body.add(smoke);
    }
    return rig(body);
  };

  B['barghest-pack'] = B.barghest;
  B['gremlin-swarm'] = () => B.gremlin();
  B['hungry-host'] = () => B.preta();
  // The Death Coach (2026-12-17): a black hearse-coach on spoked wheels, its sides ribbed like a carcass, a coffin-lamp
  // burning green on the box, and a headless black horse in the shafts. Its Driver: the Dullahan's rider, on foot.
  B['death-coach'] = () => {
    const p = parts();
    const wood = '#141016', rib = '#d8cfb8', horse = '#141214';
    p.box(1.1, 0.9, 1.6, [0, 1.05, -0.35], wood);                       // the body
    p.box(1.2, 0.08, 1.7, [0, 1.54, -0.35], '#0a080c');                  // the roof
    for (let k = 0; k < 5; k++) for (const s0 of [-1, 1]) p.box(0.04, 0.8, 0.06, [s0 * 0.57, 1.05, -1.05 + k * 0.35], rib);   // ribs
    for (const [x, z] of [[-0.6, 0.25], [0.6, 0.25], [-0.6, -0.95], [0.6, -0.95]]) p.cyl(0.32, 0.32, 0.06, [x, 0.34, z], '#2a2228', [0, 0, Math.PI / 2], 12);   // wheels
    p.box(0.6, 0.12, 0.3, [0, 1.25, 0.55], wood);                        // the box seat
    p.ball(0.42, [0, 1.1, 1.35], horse, [0.7, 0.7, 1.45]);               // the horse's barrel
    for (const [x, z] of [[-0.16, 1.75], [0.16, 1.75], [-0.16, 0.95], [0.16, 0.95]]) p.limb([x, 0.95, z], [x, 0.04, z], 0.07, 0.045, horse);
    p.limb([0, 1.25, 1.8], [0, 1.6, 2.0], 0.14, 0.1, horse);             // the neck, ending in nothing
    p.cyl(0.1, 0.11, 0.06, [0, 1.62, 2.02], '#5a1010');
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.1, 1.75, 0.5], '#7aff60', 0.04, 0.5);                  // the coffin-lamp
    return rig(body, (t) => { body.position.y = m(0.02 * Math.abs(Math.sin(t * 2.4))); });
  };
  B['death-coach-driver'] = () => B.dullahan();
  B['weeping-kappa'] = () => B.kappa();
  B['mother-of-mares'] = () => { const o = B.mare(); o.scale.multiplyScalar(1.6); return o; };   // (the Mare, scaled up; defined below)
  B['night-foal'] = () => { const o = B.mare(); o.scale.multiplyScalar(0.7); return o; };   // (the Mare, small)   // (the Kappa's figure for now; defined below)
  B['clockwork-golem'] = () => B.golem();   // (the Golem's figure for now; defined below)   // (drawn as the Dullahan's rider for now; defined below)   // the Hungry Host: three Pretas (defined below; called at draw time)   // the Gremlin Swarm: three Gremlins (defined below; called at draw time)   // (the pack's first; the other two are plain Barghests)
  // The Alpha: a Barghest a third bigger, with an ash-pale mane and a longer chain.
  B['alpha-pack'] = () => {
    const fig = B.barghest();
    fig.scale.multiplyScalar(1.35);
    fig.traverse((o) => { if (o.isMesh && o.material?.color && o.material.color.getHex() === 0x1a161c) { o.material = o.material.clone(); o.material.color.set('#8a8490'); } });
    return fig;
  };

  // The Barghest Whelp (2026-12-10): a gangly black pup ~0.7 m at the shoulder, solid (it can be wounded), a sparse
  // mane, oversized paws and ember eyes; one wisp of the family's smoke.
  B['barghest-whelp'] = () => {
    const p = parts();
    const coat = '#141116', mane = '#262028';
    p.ball(0.3, [0, 0.66, 0], coat, [0.8, 0.8, 1.55]);                          // body
    p.ball(0.21, [0, 0.9, 0.5], coat, [1, 0.95, 1.1]);                          // head, big for its body
    p.box(0.15, 0.13, 0.24, [0, 0.85, 0.72], coat);                             // muzzle
    for (const [x, z] of [[-0.16, 0.32], [0.16, 0.32], [-0.16, -0.36], [0.16, -0.36]]) {
      p.limb([x, 0.62, z], [x, 0.04, z + 0.04], 0.07, 0.05, coat);
      p.ball(0.07, [x, 0.04, z + 0.07], coat, [1, 0.6, 1.3]);                  // the oversized paws
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      p.cone(0.05, 0.28, [Math.cos(a) * 0.2, 0.95 + Math.sin(a) * 0.1, 0.3], mane, [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2], 4);
    }
    for (const s of [-1, 1]) p.cone(0.06, 0.2, [s * 0.12, 1.1, 0.48], coat, [0, 0, s * 0.4], 5);   // ears, too big
    p.cone(0.045, 0.45, [0, 0.74, -0.55], coat, [-1.9, 0, 0], 5);              // tail
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.08, 0.96, 0.68], '#ff6a1a', 0.035, 0.3);
    const smoke = noRay(new THREE.Sprite(spriteMat('#40304a', 0.4)));
    smoke.position.set(0, m(0.3), m(-0.3));
    smoke.scale.setScalar(m(1.0));
    body.add(smoke);
    return rig(body);
  };

  // A wiry dog ~0.8 m at the shoulder, charred black with ember cracks and fire.
  function hellhound() {
    const p = parts();
    const coal = '#1c1210';
    p.ball(0.3, [0, 0.62, 0], coal, [0.75, 0.8, 1.6]);
    p.ball(0.17, [0, 0.82, 0.48], coal);
    p.box(0.13, 0.11, 0.2, [0, 0.77, 0.64], coal);
    for (const [x, z] of [[-0.14, 0.3], [0.14, 0.3], [-0.14, -0.32], [0.14, -0.32]]) p.limb([x, 0.6, z], [x, 0, z + 0.04], 0.07, 0.045, coal);
    for (const s of [-1, 1]) p.cone(0.05, 0.16, [s * 0.09, 0.98, 0.45], coal, [0, 0, s * 0.3], 4);
    p.cone(0.04, 0.45, [0, 0.72, -0.5], coal, [-2.0, 0, 0], 4);
    const g = new THREE.Group();
    g.add(p.mesh());
    // Ember cracks along the back and flames licking up.
    const ember = parts();
    for (let k = 0; k < 6; k++) ember.box(0.05, 0.02, 0.14, [(k % 2 ? 0.08 : -0.06), 0.86, -0.3 + k * 0.12], '#ff5a10', [0, k * 0.5, 0]);
    g.add(ember.mesh(glowMat('#ff6a18')));
    eyes(g, [0.06, 0.86, 0.62], '#ffb020', 0.028, 0.25);
    const flames = [];
    for (let k = 0; k < 3; k++) {
      const f = noRay(new THREE.Sprite(spriteMat(k ? '#ff6a10' : '#ffc040', 0.9)));
      f.position.set(0, m(1.0), m(-0.2 + k * 0.2));
      f.scale.setScalar(m(0.55));
      g.add(f);
      flames.push(f);
    }
    g.userData.flames = flames;
    return g;
  }
  B.hellhounds = ({ count = 4 } = {}) => {
    const body = new THREE.Group();
    const pack = [];
    for (let k = 0; k < Math.max(1, count); k++) {
      const h = hellhound();
      // A loose pack spread across the cell (cells are 7 m).
      const a = (k / count) * Math.PI * 2 + 0.6, r = count > 1 ? 1.9 : 0;
      h.position.set(m(Math.cos(a) * r), 0, m(Math.sin(a) * r));
      h.rotation.y = 0.5 * Math.sin(k * 2.3);
      h.userData.phase = k * 1.7;
      body.add(h);
      pack.push(h);
    }
    return rig(body, (t) => {
      for (const h of pack) {
        const ph = t * 5 + h.userData.phase;
        h.position.y = m(0.04) * Math.abs(Math.sin(ph));
        h.userData.flames.forEach((f, i) => { f.scale.setScalar(m(0.45 + 0.2 * Math.abs(Math.sin(ph * 1.7 + i)))); f.position.y = m(1.0 + 0.08 * Math.sin(ph * 2 + i)); });
      }
    });
  };

  // A gaunt figure under a coyote pelt, animal skull over its face, crouched low.
  B.skinwalker = () => {
    const p = parts();
    const skin = '#8f8270', pelt = '#6a5236', bone = '#ddd1b4';
    p.ball(0.3, [0, 1.15, 0.1], skin, [0.85, 1.25, 0.75], [0.7, 0, 0]);         // stooped torso
    p.ball(0.42, [0, 1.35, -0.05], pelt, [1.05, 0.55, 1.2], [0.5, 0, 0]);       // pelt over the back
    p.cone(0.18, 0.7, [0, 1.15, -0.62], pelt, [-1.7, 0, 0], 6);                 // pelt tail
    for (const s of [-1, 1]) {
      p.limb([s * 0.16, 0.85, -0.05], [s * 0.22, 0.45, 0.25], 0.08, 0.06, skin);
      p.limb([s * 0.22, 0.45, 0.25], [s * 0.2, 0.02, 0.0], 0.06, 0.04, skin);
      p.limb([s * 0.3, 1.4, 0.35], [s * 0.38, 0.75, 0.62], 0.06, 0.045, skin);  // long arms reaching down
      p.limb([s * 0.38, 0.75, 0.62], [s * 0.36, 0.05, 0.68], 0.045, 0.035, skin);
      p.cone(0.06, 0.2, [s * 0.1, 1.82, 0.5], pelt, [0, 0, s * 0.25], 4);       // coyote ears
    }
    p.ball(0.15, [0, 1.62, 0.52], bone, [0.85, 0.9, 1.25]);                     // skull
    p.box(0.12, 0.09, 0.22, [0, 1.56, 0.7], bone);                              // skull snout
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.055, 1.66, 0.64], '#f0f0ff', 0.024, 0.18);
    return rig(body);
  };

  // A towering, emaciated thing ~3 m: ash-pale skin over ribs, a deer skull with antlers.
  B.wendigo = () => {
    const p = parts();
    const skin = '#b5afa3', bone = '#ddd3bb', rot = '#6a5f55';
    for (const s of [-1, 1]) {
      p.limb([s * 0.13, 1.35, 0], [s * 0.17, 0.7, 0.08], 0.07, 0.05, skin);
      p.limb([s * 0.17, 0.7, 0.08], [s * 0.15, 0.02, -0.02], 0.05, 0.035, skin);
      p.limb([s * 0.24, 2.45, 0.1], [s * 0.38, 1.7, 0.25], 0.05, 0.04, skin);
      p.limb([s * 0.38, 1.7, 0.25], [s * 0.35, 0.95, 0.38], 0.04, 0.03, skin);
      // Antlers: a main beam and tines.
      p.limb([s * 0.08, 2.95, 0.15], [s * 0.45, 3.45, 0.0], 0.03, 0.02, bone);
      p.limb([s * 0.3, 3.24, 0.08], [s * 0.42, 3.55, 0.25], 0.02, 0.012, bone);
      p.limb([s * 0.42, 3.4, 0.03], [s * 0.7, 3.6, -0.05], 0.02, 0.012, bone);
      p.limb([s * 0.2, 3.1, 0.12], [s * 0.18, 3.42, 0.28], 0.018, 0.01, bone);
    }
    p.ball(0.24, [0, 2.15, 0.05], skin, [1, 1.9, 0.75], [0.15, 0, 0]);          // narrow chest
    for (let k = 0; k < 5; k++) p.box(0.5 - k * 0.04, 0.025, 0.36, [0, 2.38 - k * 0.12, 0.08], rot);   // ribs
    p.ball(0.17, [0, 1.42, 0], rot, [1.1, 0.7, 0.9]);                            // hips
    p.ball(0.13, [0, 2.85, 0.2], bone, [0.85, 1, 1.3]);                          // deer skull
    p.box(0.1, 0.08, 0.26, [0, 2.78, 0.38], bone);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 2.88, 0.31], '#a8e8ff', 0.02, 0.16);
    return rig(body);
  };

  // A wailing woman in a long grey, tattered gown, floating; white hair streaming.
  B.banshee = () => {
    const p = parts();
    const gown = '#9ea3a8', skin = '#d8dcdc', hair = '#eceff0';
    p.cone(0.5, 1.6, [0, 0.95, 0], gown, [0, 0, 0], 10);                       // gown
    p.ball(0.17, [0, 1.75, 0], gown, [1, 1.2, 0.8]);                            // bodice
    p.ball(0.12, [0, 2.0, 0.03], skin, [0.9, 1.1, 0.95]);                       // head
    p.cone(0.18, 0.9, [0, 1.65, -0.12], hair, [-0.25, 0, 0], 8);                // hair streaming down the back
    p.box(0.07, 0.07, 0.02, [0, 1.93, 0.13], '#101012');                        // open mouth
    for (const s of [-1, 1]) p.limb([s * 0.15, 1.82, 0], [s * 0.6, 1.95, 0.2], 0.035, 0.025, skin);   // arms flung out
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    eyes(body, [0.04, 2.03, 0.12], '#cfe8ff', 0.018, 0.2);
    const aura = noRay(new THREE.Sprite(spriteMat('#8090a0', 0.35)));
    aura.position.set(0, m(1.3), 0);
    aura.scale.setScalar(m(2.6));
    body.add(aura);
    return rig(body, (t) => { body.position.y = m(0.35 + 0.12 * Math.sin(t * 1.4)); });
  };

  // An ox-headed demon on a broad, crab-like shell: four splayed walking legs
  // and two heavy pincers, ~2.2 m high and wider than it is tall.
  B['ushi-oni'] = () => {
    const p = parts();
    const hide = '#3a1714', dark = '#1e0c0a', horn = '#d8ccb0', shell = '#4a1c16';
    p.ball(0.95, [0, 1.05, -0.35], shell, [1.35, 0.5, 1.05]);                  // broad, flat carapace
    p.ball(0.7, [0, 1.22, -0.35], hide, [1.2, 0.35, 0.9]);                      // ridge on top
    p.ball(0.36, [0, 1.25, 0.55], dark, [1.1, 0.8, 0.9]);                       // neck
    p.ball(0.34, [0, 1.5, 0.88], hide, [1, 1, 1.15]);                           // bull head
    p.box(0.34, 0.26, 0.3, [0, 1.4, 1.16], dark);                               // muzzle
    for (const s of [-1, 1]) {
      p.cone(0.07, 0.6, [s * 0.42, 1.85, 0.86], horn, [0, 0, -s * 1.1], 6);     // horns
      p.cone(0.04, 0.3, [s * 0.68, 2.1, 0.86], horn, [0, 0, -s * 0.1], 6);
      for (let k = 0; k < 2; k++) {                                              // walking legs, splayed sideways
        const z = -0.05 - k * 0.6;
        const knee = [s * 1.65, 1.55, z];
        p.limb([s * 0.95, 1.0, z], knee, 0.12, 0.09, dark);
        p.limb(knee, [s * 2.05, 0.02, z - 0.1], 0.09, 0.04, dark);
      }
      // A heavy pincer arm reaching forward.
      const elbow = [s * 1.15, 1.25, 0.75];
      p.limb([s * 0.85, 1.05, 0.35], elbow, 0.14, 0.12, shell);
      p.limb(elbow, [s * 0.95, 0.85, 1.35], 0.12, 0.1, shell);
      p.ball(0.24, [s * 0.92, 0.82, 1.45], shell, [0.9, 0.75, 1.3]);           // claw body
      p.cone(0.09, 0.5, [s * 0.98, 0.9, 1.82], horn, [Math.PI / 2 - 0.25, 0, 0], 5);   // upper finger
      p.cone(0.07, 0.42, [s * 0.86, 0.72, 1.78], dark, [Math.PI / 2 + 0.3, 0, 0], 5);  // lower finger
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.15, 1.62, 1.16], '#ff3020', 0.045, 0.35);
    return rig(body);
  };

  // A wizened, goblin-like old man ~1.2 m: blood-red cap, iron boots, a pikestaff.
  // The Goblin: a smaller, scrawnier redcap (~0.9 m), green-grey skin, a grubby brown cap, a rusty knife, no boots.
  B.goblin = () => {
    const p = parts();
    const skin = '#7d8a5a', rag = '#4a3a2a', cap = '#5a3a24', rust = '#7a4a2a';
    for (const s of [-1, 1]) {
      p.limb([s * 0.08, 0.42, 0], [s * 0.1, 0.08, 0.04], 0.045, 0.035, skin);
      p.box(0.1, 0.05, 0.16, [s * 0.1, 0.03, 0.06], skin);                        // bare feet
      p.limb([s * 0.15, 0.7, 0.04], [s * 0.22, 0.42, 0.18], 0.035, 0.03, skin);
      p.cone(0.035, 0.16, [s * 0.15, 0.86, 0.04], skin, [0, 0, s * 1.5], 4);      // big ears
    }
    p.ball(0.18, [0, 0.6, 0], rag, [1, 1.1, 0.85], [0.4, 0, 0]);
    p.ball(0.12, [0, 0.84, 0.1], skin, [1, 0.95, 1.05]);
    p.cone(0.03, 0.09, [0, 0.82, 0.24], skin, [Math.PI / 2, 0, 0], 4);            // a long nose
    p.cone(0.11, 0.26, [0.02, 1.02, 0.04], cap, [-0.45, 0, 0.15], 7);
    p.limb([0.22, 0.42, 0.18], [0.26, 0.62, 0.34], 0.015, 0.012, rust);           // rusty knife
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 0.87, 0.2], '#e8d040', 0.018, 0.12);
    return rig(body);
  };

  // The Red Monarch: the king of the redcaps (~1.6 m): the cap become a dripping crimson crown, a long red-black
  // cloak, iron boots and gauntlets, a great iron pike.
  B['red-monarch'] = () => {
    const p = parts();
    const skin = '#9a8a70', cloak = '#3a0a10', iron = '#3e4046', blood = '#9a0a14', gold = '#8a6a2a';
    for (const s of [-1, 1]) {
      p.limb([s * 0.14, 0.75, 0], [s * 0.16, 0.2, 0.04], 0.08, 0.065, cloak);
      p.box(0.18, 0.24, 0.3, [s * 0.16, 0.12, 0.06], iron);
      p.limb([s * 0.28, 1.3, 0.05], [s * 0.4, 0.8, 0.28], 0.06, 0.05, cloak);
      p.box(0.11, 0.12, 0.12, [s * 0.4, 0.76, 0.3], iron);                        // gauntlets
      p.cone(0.05, 0.16, [s * 0.24, 1.52, 0.05], skin, [0, 0, s * 1.4], 4);
    }
    p.cone(0.42, 1.2, [0, 0.62, -0.05], cloak, [0, 0, 0], 10);                    // the cloak
    p.ball(0.3, [0, 1.12, 0], cloak, [1, 1.1, 0.85], [0.2, 0, 0]);
    p.ball(0.19, [0, 1.5, 0.08], skin);
    p.cone(0.16, 0.16, [0, 1.35, 0.24], '#d0c8b0', [Math.PI, 0, 0], 6);           // long teeth
    p.cone(0.2, 0.5, [0.02, 1.8, 0.02], blood, [-0.25, 0, 0.08], 8);              // the crimson cap
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.cone(0.035, 0.14, [Math.cos(a) * 0.17, 1.72, Math.sin(a) * 0.17 + 0.02], gold, [0, 0, 0], 4); }   // crown points
    for (let k = 0; k < 4; k++) p.ball(0.025, [Math.cos(k * 1.7) * 0.15, 1.6, Math.sin(k * 1.7) * 0.15 + 0.06], blood, [1, 2, 1]);   // drips
    p.limb([0.42, 0.05, 0.36], [0.5, 2.3, 0.42], 0.035, 0.03, '#2a1e14');          // the pike
    p.cone(0.08, 0.42, [0.51, 2.5, 0.43], iron, [0, 0, 0], 4);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.06, 1.53, 0.24], '#ff1a0a', 0.03, 0.25);
    return rig(body);
  };

  B.redcap = () => {
    const p = parts();
    const skin = '#9a8a70', coat = '#3c3024', iron = '#4a4c52', cap = '#8a0a12';
    for (const s of [-1, 1]) {
      p.limb([s * 0.1, 0.55, 0], [s * 0.12, 0.15, 0.03], 0.06, 0.05, coat);
      p.box(0.14, 0.18, 0.24, [s * 0.12, 0.09, 0.05], iron);                     // iron boots
      p.limb([s * 0.2, 0.95, 0.05], [s * 0.3, 0.55, 0.22], 0.045, 0.04, coat);
      p.cone(0.04, 0.12, [s * 0.18, 1.12, 0.05], skin, [0, 0, s * 1.4], 4);       // pointed ears
    }
    p.ball(0.25, [0, 0.8, 0], coat, [1, 1.1, 0.85], [0.3, 0, 0]);
    p.ball(0.15, [0, 1.1, 0.1], skin);                                          // head
    p.cone(0.13, 0.12, [0, 0.98, 0.24], '#d0c8b0', [Math.PI, 0, 0], 6);           // long teeth / beard
    p.cone(0.16, 0.42, [0.02, 1.37, 0.02], cap, [-0.35, 0, 0.1], 8);            // the red cap
    p.limb([0.32, 0.05, 0.3], [0.38, 1.7, 0.36], 0.025, 0.02, '#4a3826');        // pikestaff
    p.cone(0.06, 0.3, [0.39, 1.85, 0.37], iron, [0, 0, 0], 4);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 1.13, 0.23], '#ff2a1a', 0.02, 0.16);
    return rig(body);
  };

  // No body at all: household things whirling in the air, and a cold haze.
  B.poltergeist = () => {
    const body = new THREE.Group();
    const swirl = new THREE.Group();
    body.add(swirl);
    const things = [];
    const thing = (build) => { const p = parts(); build(p); const o = p.mesh(); swirl.add(o); things.push(o); return o; };
    thing((p) => { p.box(0.45, 0.05, 0.45, [0, 0.45, 0], '#5a3a24'); for (const [x, z] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) p.box(0.05, 0.45, 0.05, [x, 0.22, z], '#4a2e1c'); p.box(0.45, 0.5, 0.05, [0, 0.72, -0.2], '#5a3a24'); });
    thing((p) => { p.box(0.24, 0.05, 0.32, [0, 0, 0], '#3a2a5a'); p.box(0.22, 0.04, 0.3, [0, 0.03, 0], '#e8e0cc'); });
    thing((p) => { p.cyl(0.15, 0.15, 0.03, [0, 0, 0], '#dedad0', [0, 0, 0], 14); });
    thing((p) => { p.cyl(0.1, 0.14, 0.32, [0, 0, 0], '#7a6a4a', [0, 0, 0], 10); p.cone(0.22, 0.24, [0, 0.27, 0], '#c8b890', [0, 0, 0], 10); });
    thing((p) => { p.box(0.3, 0.4, 0.04, [0, 0, 0], '#6a4a2a'); p.box(0.24, 0.32, 0.02, [0, 0, 0.02], '#8a9aa8'); });
    things.forEach((o, k) => { o.userData = { a: (k / things.length) * Math.PI * 2, r: 0.9 + (k % 2) * 0.4, h: 0.8 + k * 0.3 }; });
    const haze = noRay(new THREE.Sprite(spriteMat('#a0b0c8', 0.3)));
    haze.position.y = m(1.3);
    haze.scale.setScalar(m(3.4));
    body.add(haze);
    return rig(body, (t) => {
      for (const o of things) {
        const u = o.userData, a = u.a + t * 0.9;
        o.position.set(m(Math.cos(a) * u.r), m(u.h + 0.25 * Math.sin(t * 1.7 + u.a)), m(Math.sin(a) * u.r));
        o.rotation.set(t * 0.7 + u.a, t * 0.5, t * 0.3 + u.a * 2);
      }
    });
  };

  // A woman in a long white gown and veil, faintly glowing, drifting above the ground.
  B['white-lady'] = () => {
    const p = parts();
    const white = '#eef2fb';
    p.cone(0.48, 1.65, [0, 0.95, 0], white, [0, 0, 0], 12);                    // gown
    p.ball(0.16, [0, 1.78, 0], white, [1, 1.25, 0.8]);
    p.ball(0.11, [0, 2.02, 0.02], '#f4f4f8');                                   // face
    p.cone(0.26, 1.0, [0, 1.6, -0.04], white, [0, 0, 0], 12);                   // veil
    for (const s of [-1, 1]) p.limb([s * 0.14, 1.8, 0.02], [s * 0.05, 1.5, 0.22], 0.03, 0.025, white);   // hands clasped
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    const glow = noRay(new THREE.Sprite(spriteMat('#dfe8ff', 0.55)));
    glow.position.y = m(1.3);
    glow.scale.setScalar(m(3.0));
    body.add(glow);
    return rig(body, (t) => { body.position.y = m(0.25 + 0.1 * Math.sin(t * 1.1)); });
  };

  // The Shade (designer, 2026-12-09): a tall, faceless silhouette of smoke (~2 m), shoulders hunched, long thin arms
  // trailing into wisps, the hem frayed into the ground; two pale cold eyes; wisps of shadow curl around it.
  B.shade = () => {
    const p = parts();
    const dark = '#121018', smoke = '#24202e';
    p.cone(0.4, 1.5, [0, 0.75, 0], dark, [0, 0, 0], 9);                        // the trailing body
    p.ball(0.26, [0, 1.52, 0.02], dark, [1.2, 0.9, 0.8], [0.3, 0, 0]);          // hunched shoulders
    p.ball(0.15, [0, 1.84, 0.12], dark, [0.9, 1.25, 0.95]);                     // a faceless head
    for (const s of [-1, 1]) {
      p.limb([s * 0.28, 1.52, 0.04], [s * 0.42, 1.0, 0.26], 0.05, 0.03, dark);   // long thin arms
      p.limb([s * 0.42, 1.0, 0.26], [s * 0.36, 0.62, 0.42], 0.03, 0.01, smoke);  // fingers of smoke
    }
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; p.cone(0.07, 0.3, [Math.cos(a) * 0.36, 0.1, Math.sin(a) * 0.36], smoke, [Math.PI, 0, 0], 4); }   // a frayed hem
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    eyes(body, [0.05, 1.86, 0.24], '#c8e0ff', 0.022, 0.22);
    const wisps = [];
    for (let k = 0; k < 4; k++) {
      const w = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(0.16), 8, 6).scale(1.6, 0.7, 1), smokeMat));
      w.userData = { a: (k / 4) * Math.PI * 2, h: 0.4 + k * 0.35 };
      body.add(w); wisps.push(w);
    }
    return rig(body, (t) => {
      body.position.y = m(0.05 + 0.05 * Math.sin(t * 1.3));
      for (const w of wisps) {
        const u = w.userData, a = u.a + t * 0.6;
        w.position.set(m(Math.cos(a) * 0.55), m(u.h + 0.12 * Math.sin(t * 1.9 + u.a)), m(Math.sin(a) * 0.55));
        w.scale.setScalar(0.7 + 0.35 * Math.sin(t * 2.3 + u.a * 3));
      }
    });
  };

  // One of the Twin Shades (2026-12-27): a Shade seen edge-on, leaning, one arm stretched out toward where the other must
  // be, joined to nothing: half of a pair.
  B['twin-shades'] = () => {
    const p = parts();
    const dark = '#141020', smoke = '#2c2440';
    p.cone(0.3, 1.45, [-0.06, 0.72, 0], dark, [0, 0, 0.1], 9);
    p.ball(0.2, [-0.14, 1.46, 0.02], dark, [1.2, 0.9, 0.8]);
    p.ball(0.13, [-0.18, 1.74, 0.08], dark, [0.85, 1.35, 0.9], [0, 0, 0.25]);
    p.limb([0.02, 1.46, 0.04], [0.42, 1.36, 0.14], 0.05, 0.035, dark);             // the arm held out to the other
    p.limb([0.42, 1.36, 0.14], [0.82, 1.42, 0.2], 0.035, 0.02, dark);
    for (const f of [-1, 0, 1]) p.limb([0.82, 1.42, 0.2], [1.0, 1.42 + f * 0.07, 0.22], 0.014, 0.004, smoke);
    p.limb([-0.3, 1.44, 0.04], [-0.38, 0.8, 0.12], 0.045, 0.015, dark);           // the other hangs
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; p.cone(0.06, 0.28, [Math.cos(a) * 0.27, 0.1, Math.sin(a) * 0.27], smoke, [Math.PI, 0, 0], 4); }
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    const head = new THREE.Group();   // (eyes sit either side of their group's middle)
    head.position.x = m(-0.18);
    eyes(head, [0.045, 1.76, 0.19], '#d8b8ff', 0.02, 0.2);
    body.add(head);
    return rig(body, (t) => { body.position.y = m(0.05 + 0.05 * Math.sin(t * 1.3)); body.rotation.z = 0.05 * Math.sin(t * 0.9); });
  };

  // The Snuffer (2026-12-27): a lamplighter's shadow, all wrong: tall and stooped in a long coat of soot and a tall hat,
  // finger and thumb held out before it to pinch a wick, a thread of smoke going up from them.
  B.snuffer = () => {
    const p = parts();
    const soot = '#15130f', ash = '#3a342c', nail = '#7a7060';
    p.cone(0.42, 1.8, [0, 0.9, -0.04], soot, [0, 0, 0], 10);                       // the coat
    p.ball(0.26, [0, 1.74, 0.02], soot, [1.25, 0.7, 0.85], [0.4, 0, 0]);
    p.cone(0.24, 0.42, [0, 1.62, 0.02], ash, [0, 0, 0], 8);                        // its cape
    p.ball(0.14, [0, 1.98, 0.16], soot, [0.85, 1.25, 0.95], [0.3, 0, 0]);
    p.cyl(0.24, 0.24, 0.03, [0, 2.12, 0.14], ash, [0.22, 0, 0], 12);              // the hat
    p.cyl(0.13, 0.15, 0.36, [0, 2.3, 0.1], soot, [0.22, 0, 0], 12);
    p.limb([0.28, 1.74, 0.06], [0.46, 1.4, 0.36], 0.065, 0.05, soot);              // the arm that reaches
    p.limb([0.46, 1.4, 0.36], [0.24, 1.58, 0.78], 0.05, 0.035, soot);
    p.limb([0.24, 1.58, 0.78], [0.2, 1.72, 1.02], 0.02, 0.008, nail);              // finger ...
    p.limb([0.24, 1.58, 0.78], [0.18, 1.6, 1.0], 0.02, 0.008, nail);               // ... and thumb
    p.limb([-0.28, 1.74, 0.06], [-0.44, 1.1, 0.1], 0.065, 0.05, soot);
    p.limb([-0.44, 1.1, 0.1], [-0.38, 0.62, 0.22], 0.045, 0.03, soot);
    for (const f of [-1, 0, 1]) p.limb([-0.38, 0.62, 0.22], [-0.38 + f * 0.05, 0.38, 0.28], 0.016, 0.005, nail);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 2.0, 0.29], '#ff9a4a', 0.014, 0.14);                          // two wicks, just out
    const wisps = [];
    for (let k = 0; k < 4; k++) {
      const w = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(0.07), 8, 6), smokeMat));
      w.userData.k = k / 4;
      body.add(w); wisps.push(w);
    }
    return rig(body, (t) => {
      body.rotation.x = 0.03 * Math.sin(t * 0.8);
      for (const w of wisps) {
        const u = (w.userData.k + t * 0.22) % 1;
        w.position.set(m(0.19 + 0.05 * Math.sin(t * 1.7 + u * 6)), m(1.7 + u * 0.8), m(1.02));
        w.scale.setScalar(0.4 + u);
      }
    });
  };

  // The Gloam (2026-12-27): the Shade's cousin, drawn out thin: a bent, narrow column of dark, its arms three times too
  // long, folded forward and down to hands of splayed fingers that feel along the ground ahead of it.
  B.gloam = () => {
    const p = parts();
    const dark = '#0e0c16', smoke = '#221c34';
    p.cone(0.3, 1.7, [0, 0.85, -0.08], dark, [0, 0, 0], 9);
    p.ball(0.2, [0, 1.74, 0.02], dark, [1.3, 0.8, 0.8], [0.5, 0, 0]);
    p.ball(0.13, [0, 1.96, 0.2], dark, [0.8, 1.5, 0.9], [0.35, 0, 0]);
    for (const s of [-1, 1]) {
      p.limb([s * 0.22, 1.74, 0.06], [s * 0.58, 1.5, 0.42], 0.05, 0.035, dark);
      p.limb([s * 0.58, 1.5, 0.42], [s * 0.46, 0.55, 0.78], 0.035, 0.025, dark);
      p.limb([s * 0.46, 0.55, 0.78], [s * 0.3, 0.12, 0.98], 0.025, 0.02, smoke);
      for (const f of [-1, 0, 1]) p.limb([s * 0.3, 0.12, 0.98], [s * 0.3 + f * 0.09, 0.02, 1.2 - Math.abs(f) * 0.04], 0.014, 0.004, smoke);
    }
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; p.cone(0.06, 0.26, [Math.cos(a) * 0.27, 0.09, Math.sin(a) * 0.27 - 0.08], smoke, [Math.PI, 0, 0], 4); }
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    eyes(body, [0.045, 1.98, 0.31], '#b9a4ff', 0.018, 0.2);
    const wisps = [];
    for (let k = 0; k < 3; k++) {
      const w = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(0.14), 8, 6).scale(1.8, 0.6, 1), smokeMat));
      w.userData = { a: (k / 3) * Math.PI * 2, h: 0.35 + k * 0.45 };
      body.add(w); wisps.push(w);
    }
    return rig(body, (t) => {
      body.rotation.x = 0.03 * Math.sin(t * 0.9);
      body.position.y = m(0.03 + 0.03 * Math.sin(t * 1.1));
      for (const w of wisps) {
        const u = w.userData, a = u.a - t * 0.5;
        w.position.set(m(Math.cos(a) * 0.45), m(u.h + 0.1 * Math.sin(t * 1.7 + u.a)), m(Math.sin(a) * 0.45));
        w.scale.setScalar(0.7 + 0.3 * Math.sin(t * 2 + u.a * 3));
      }
    });
  };

  // The Umbra (2026-12-27): the shadow cast by an eclipse: a tall narrow robe of dark with no face, a black disc where the
  // head should be and a thin ring of cold fire round it, two hands held open at its sides.
  B.umbra = () => {
    const p = parts();
    const dark = '#08070c', smoke = '#1c1828';
    p.cone(0.44, 2.0, [0, 1.0, -0.04], dark, [0, 0, 0], 12);
    p.ball(0.24, [0, 1.92, 0], dark, [1.35, 0.6, 0.8]);
    for (const s of [-1, 1]) {
      p.limb([s * 0.28, 1.92, 0.02], [s * 0.6, 1.5, 0.12], 0.06, 0.04, dark);
      p.limb([s * 0.6, 1.5, 0.12], [s * 0.66, 1.12, 0.4], 0.04, 0.028, dark);
      for (const f of [-1, 0, 1]) p.limb([s * 0.66, 1.12, 0.4], [s * 0.66 + f * 0.08, 1.06, 0.6], 0.015, 0.004, smoke);
    }
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; p.cone(0.07, 0.3, [Math.cos(a) * 0.4, 0.1, Math.sin(a) * 0.4 - 0.04], smoke, [Math.PI, 0, 0], 4); }
    const body = new THREE.Group();
    body.add(p.mesh());
    const disc = noRay(new THREE.Mesh(new THREE.CircleGeometry(m(0.27), 32), new THREE.MeshBasicMaterial({ color: '#020203', side: THREE.DoubleSide })));
    disc.position.set(0, m(2.34), m(0.03));
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffe6c0', transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const ring = noRay(new THREE.Mesh(new THREE.RingGeometry(m(0.265), m(0.295), 40), ringMat));
    ring.position.set(0, m(2.34), m(0.035));
    const glowMat = new THREE.MeshBasicMaterial({ color: '#b98a5a', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    const halo = noRay(new THREE.Mesh(new THREE.RingGeometry(m(0.29), m(0.42), 40), glowMat));
    halo.position.set(0, m(2.34), m(0.02));
    body.add(disc, ring, halo);
    return rig(body, (t) => {
      body.position.y = m(0.04 + 0.04 * Math.sin(t * 0.8));
      ringMat.opacity = 0.75 + 0.2 * Math.sin(t * 2.1);
      halo.scale.setScalar(1 + 0.06 * Math.sin(t * 1.3));
      glowMat.opacity = 0.2 + 0.08 * Math.sin(t * 1.7);
    });
  };

  // The Long Dark (2026-12-27): the night itself come down into the street: a broad, hooded mountain of dark, far bigger
  // than the rest of its family, its cloak full of small town lights that go out one after another.
  B['long-dark'] = () => {
    const p = parts();
    const dark = '#07080f', fold = '#12141f';
    p.cone(0.86, 2.1, [0, 1.05, -0.1], dark, [0, 0, 0], 14);
    p.ball(0.46, [0, 1.98, -0.04], dark, [1.45, 0.72, 0.9]);
    p.ball(0.24, [0, 2.36, 0.12], dark, [1, 1.2, 1.05], [0.3, 0, 0]);
    p.cone(0.3, 0.6, [0, 2.56, 0.02], fold, [-0.35, 0, 0], 9);                      // the hood
    for (const s of [-1, 1]) {
      p.limb([s * 0.56, 2.0, 0], [s * 0.98, 1.6, 0.3], 0.16, 0.1, dark);
      p.limb([s * 0.98, 1.6, 0.3], [s * 0.92, 1.05, 0.66], 0.1, 0.06, dark);
      p.cone(0.24, 0.9, [s * 0.95, 1.2, 0.36], fold, [0, 0, s * 0.12], 7);          // sleeves, hanging
      for (const f of [-1.5, -0.5, 0.5, 1.5]) p.limb([s * 0.92, 1.05, 0.66], [s * 0.92 + f * 0.07, 0.86, 0.9], 0.024, 0.006, fold);
    }
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; p.cone(0.12, 0.42, [Math.cos(a) * 0.8, 0.14, Math.sin(a) * 0.8 - 0.1], fold, [Math.PI, 0, 0], 4); }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.08, 2.38, 0.37], '#dfe6ff', 0.022, 0.3);
    const lamps = [];
    for (let k = 0; k < 16; k++) {
      const h = 0.4 + ((k * 7) % 16) / 16 * 1.3, a = -1.15 + ((k * 5) % 16) / 15 * 2.3, r = 0.86 * (1 - h / 2.12) + 0.03;
      const mat = new THREE.MeshBasicMaterial({ color: '#ffc070', transparent: true, depthWrite: false });
      const l = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(0.022), 6, 5), mat));
      l.position.set(m(Math.sin(a) * r), m(h), m(Math.cos(a) * r - 0.1));
      l.userData.k = k; body.add(l); lamps.push(l);
    }
    return rig(body, (t) => {
      body.position.y = m(0.03 * Math.sin(t * 0.6));
      body.rotation.z = 0.02 * Math.sin(t * 0.5);
      const out = (t * 1.1) % 22;   // one after another they go out, then all come back
      for (const l of lamps) l.material.opacity = l.userData.k < out ? 0.04 : 0.75 + 0.2 * Math.sin(t * 5 + l.userData.k * 2);
    });
  };
  B['lesser-gloam'] = () => { const o = B.gloam(); o.scale.multiplyScalar(0.78); return o; };
  B['lesser-snuffer'] = () => { const o = B.snuffer(); o.scale.multiplyScalar(0.78); return o; };

  // Kage-onna (2026-12-27): a woman's shadow, flat as if still on the paper: a long kimono, wide sleeves, her hair up with
  // two pins, one hand raised to beckon. Almost no depth at all; a faint pale edge, the screen's own light behind her.
  B['kage-onna'] = () => {
    const p = parts();
    const ink = '#0b0910', wash = '#1d1824';
    p.cone(0.36, 1.35, [0, 0.67, 0], ink, [0, 0, 0], 12);
    p.ball(0.4, [0, 0.12, 0], ink, [1.25, 0.32, 1]);                            // the hem, pooled
    p.ball(0.2, [0, 1.3, 0], ink, [1.15, 0.95, 1]);
    p.limb([0, 1.4, 0], [0.02, 1.56, 0], 0.05, 0.045, ink);
    p.ball(0.13, [0.03, 1.68, 0], ink, [0.85, 1.1, 1]);
    p.ball(0.12, [-0.03, 1.84, 0], ink, [1.3, 0.8, 1]);                         // the hair, up
    p.limb([-0.2, 1.94, 0], [0.16, 1.8, 0], 0.012, 0.008, wash);
    p.limb([-0.22, 1.82, 0], [0.18, 1.92, 0], 0.012, 0.008, wash);
    p.ball(0.2, [0, 1.0, 0], wash, [1.05, 0.55, 1.05]);                         // the obi
    p.limb([0.18, 1.34, 0], [0.5, 1.42, 0], 0.07, 0.06, ink);                   // the raised arm, its sleeve hanging
    p.cone(0.17, 0.62, [0.45, 1.12, 0], ink, [0, 0, 0], 8);
    p.limb([0.5, 1.42, 0], [0.62, 1.62, 0], 0.03, 0.022, ink);
    for (const f of [-1, 0, 1]) p.limb([0.62, 1.62, 0], [0.62 + f * 0.05 + 0.04, 1.74 - Math.abs(f) * 0.02, 0], 0.012, 0.005, ink);
    p.limb([-0.18, 1.34, 0], [-0.34, 1.02, 0], 0.07, 0.06, ink);
    p.cone(0.15, 0.55, [-0.36, 0.82, 0], ink, [0, 0, 0], 8);
    const body = new THREE.Group(), flat = new THREE.Group();
    flat.add(p.mesh());
    flat.scale.z = 0.09;
    const mat = new THREE.MeshBasicMaterial({ color: '#f2dfb4', transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
    const pane = noRay(new THREE.Mesh(new THREE.PlaneGeometry(m(1.5), m(2.05)), mat));
    pane.position.set(0, m(1.05), m(-0.06));
    body.add(flat, pane);
    return rig(body, (t) => {
      flat.scale.x = 1 + 0.03 * Math.sin(t * 1.1);
      flat.rotation.z = 0.02 * Math.sin(t * 0.7);
      mat.opacity = 0.13 + 0.05 * Math.sin(t * 5.3) * Math.sin(t * 1.7);   // (candlelight)
    });
  };

  // The Borrowed Shadow (2026-12-27): a gentleman in a coat and tall hat, all shadow, bowing a little, his hat raised to
  // you; from his heels a second shadow lies along the ground, someone else's.
  B['borrowed-shadow'] = () => {
    const p = parts();
    const coat = '#0d0d16', edge = '#23243a';
    for (const s of [-1, 1]) {
      p.limb([s * 0.09, 0.92, 0], [s * 0.12, 0.48, 0.02], 0.075, 0.055, coat);
      p.limb([s * 0.12, 0.48, 0.02], [s * 0.13, 0.06, -0.02], 0.055, 0.04, coat);
      p.ball(0.07, [s * 0.13, 0.05, 0.05], coat, [0.8, 0.5, 1.6]);
      p.cone(0.12, 0.62, [s * 0.1, 0.78, -0.14], edge, [Math.PI + 0.2, 0, 0], 6);   // coat tails
    }
    p.limb([0, 0.9, 0], [0, 1.42, 0.06], 0.16, 0.19, coat);
    p.ball(0.2, [0, 1.46, 0.06], coat, [1.2, 0.65, 0.85]);
    p.limb([0, 1.52, 0.08], [0, 1.64, 0.12], 0.05, 0.045, coat);
    p.ball(0.125, [0, 1.76, 0.15], coat, [0.85, 1.15, 0.95], [0.25, 0, 0]);
    p.limb([-0.22, 1.46, 0.06], [-0.34, 1.14, -0.06], 0.06, 0.045, coat);        // one arm behind his back
    p.limb([-0.34, 1.14, -0.06], [-0.12, 1.02, -0.2], 0.045, 0.03, coat);
    p.limb([0.22, 1.46, 0.06], [0.52, 1.5, 0.2], 0.06, 0.045, coat);             // the other lifting his hat
    p.limb([0.52, 1.5, 0.2], [0.5, 1.86, 0.3], 0.045, 0.03, coat);
    p.cyl(0.15, 0.14, 0.28, [0.46, 2.1, 0.32], coat, [0.15, 0, -0.35]);
    p.cyl(0.25, 0.25, 0.025, [0.41, 1.97, 0.3], edge, [0.15, 0, -0.35]);
    const body = new THREE.Group(), man = new THREE.Group();
    man.add(p.mesh());
    eyes(man, [0.045, 1.78, 0.27], '#cfd6ff', 0.014, 0.16);
    const shape = new THREE.Shape();                                           // the stolen one: a person's outline, long and thin
    shape.moveTo(-0.08, 0); shape.lineTo(-0.2, 1.0); shape.lineTo(-0.36, 1.1); shape.lineTo(-0.3, 1.5); shape.lineTo(-0.1, 1.62);
    shape.absarc(0, 1.82, 0.16, Math.PI * 1.25, -Math.PI * 0.25, true);
    shape.lineTo(0.3, 1.5); shape.lineTo(0.36, 1.1); shape.lineTo(0.2, 1.0); shape.lineTo(0.08, 0);
    const mat = new THREE.MeshBasicMaterial({ color: '#04040a', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const cast = noRay(new THREE.Mesh(new THREE.ShapeGeometry(shape).scale(m(0.75), m(0.75), 1), mat));
    cast.rotation.set(-Math.PI / 2, 0, 0.5);
    cast.position.y = m(0.03);
    body.add(man, cast);
    return rig(body, (t) => {
      man.rotation.x = 0.05 + 0.04 * Math.sin(t * 0.8);
      cast.rotation.z = 0.5 + 0.22 * Math.sin(t * 0.55);   // it doesn't move as he does
      cast.scale.y = 1 + 0.08 * Math.sin(t * 1.9);
      mat.opacity = 0.5 + 0.12 * Math.sin(t * 1.4);
    });
  };

  // The Hidebehind (2026-12-27): the lumberjacks' beast, ~2.2 m and thin as a trunk, so it can stand behind one: a
  // narrow bark-dark body under a pelt of hanging strips, long hooked arms held in close, a small head craned out to
  // one side to look round whatever it is behind.
  B.hidebehind = () => {
    const p = parts();
    const pelt = '#241a12', bark = '#3a2b1d', claw = '#cbbf9f';
    p.limb([0, 0.75, 0], [0.02, 1.75, -0.02], 0.17, 0.15, pelt);
    p.ball(0.19, [0.02, 1.72, 0], pelt, [1.1, 0.8, 0.9]);
    p.limb([0.02, 1.82, 0.02], [0.2, 2.06, 0.12], 0.07, 0.055, pelt);            // the neck, craned to the side
    p.ball(0.11, [0.24, 2.12, 0.17], pelt, [0.85, 0.95, 1.35], [0.15, 0.2, 0.2]);
    p.limb([0.24, 2.09, 0.26], [0.26, 2.04, 0.4], 0.05, 0.025, bark);            // a narrow muzzle
    for (const s of [-1, 1]) {
      p.limb([s * 0.1, 0.8, 0], [s * 0.15, 0.42, 0.1], 0.08, 0.055, pelt);
      p.limb([s * 0.15, 0.42, 0.1], [s * 0.13, 0.04, -0.02], 0.055, 0.045, pelt);
      p.ball(0.07, [s * 0.13, 0.04, 0.05], bark, [0.8, 0.5, 1.5]);
      p.limb([s * 0.18, 1.7, 0.02], [s * 0.3, 1.2, 0.14], 0.06, 0.045, pelt);     // arms held in close
      p.limb([s * 0.3, 1.2, 0.14], [s * 0.14, 0.98, 0.36], 0.045, 0.035, pelt);
      for (const f of [-1, 0, 1]) p.limb([s * 0.14, 0.98, 0.36], [s * 0.14 + f * 0.05, 0.8, 0.46], 0.016, 0.004, claw);
    }
    for (let k = 0; k < 16; k++) {                                               // the pelt, in strips like loose bark
      const a = (k / 16) * Math.PI * 2, h = 1.62 - (k % 3) * 0.28;
      p.cone(0.05, 0.62, [Math.cos(a) * 0.17, h - 0.3, Math.sin(a) * 0.15], k % 2 ? bark : pelt, [Math.PI, 0, 0], 4);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    const head = new THREE.Group();   // (the eyes sit either side of the group's middle: move it out to the craned head)
    head.position.x = m(0.24);
    eyes(head, [0.045, 2.15, 0.31], '#ffd27a', 0.016, 0.24);
    body.add(head);
    return rig(body, (t) => { body.rotation.z = 0.035 * Math.sin(t * 0.7); body.rotation.y = 0.12 * Math.sin(t * 0.43); });
  };

  // The Mare (2026-12-14): a gaunt night-hag ~1.3 m crouched on its haunches, ash-grey skin stretched over long,
  // spindly limbs, a curtain of matted black hair hanging to the floor (the knotted mare-locks), pale empty eyes.
  // It sways, as if leaning over a sleeper's chest.
  B.mare = () => {
    const p = parts();
    const skin = '#9a9aa6', hair = '#14100e', knot = '#2a2018';
    p.ball(0.26, [0, 0.72, 0], skin, [0.85, 1.05, 0.75], [0.55, 0, 0]);       // a crooked, crouching torso
    p.ball(0.15, [0, 1.06, 0.2], skin, [0.85, 1.05, 0.95]);                     // the head, thrust forward
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.16, 0.5, -0.06], [s0 * 0.34, 0.62, 0.22], 0.06, 0.04, skin);   // thighs drawn up
      p.limb([s0 * 0.34, 0.62, 0.22], [s0 * 0.26, 0.04, 0.16], 0.04, 0.03, skin);   // shins to the floor
      p.limb([s0 * 0.2, 0.9, 0.08], [s0 * 0.36, 0.5, 0.42], 0.04, 0.03, skin);      // long arms reaching down
      p.limb([s0 * 0.36, 0.5, 0.42], [s0 * 0.3, 0.12, 0.56], 0.03, 0.015, skin);    // and longer fingers
    }
    // The hair: a curtain of strands from the crown to the floor, a few twisted into knots.
    for (let k = 0; k < 14; k++) {
      const a = -1.2 + (k / 13) * 2.4;
      p.cone(0.05, 0.95, [Math.sin(a) * 0.15, 0.62, 0.2 + Math.cos(a) * 0.08], hair, [Math.PI, 0, -Math.sin(a) * 0.15], 4);
      if (k % 4 === 1) p.ball(0.045, [Math.sin(a) * 0.15, 0.55, 0.24 + Math.cos(a) * 0.08], knot);
    }
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * 0.6 + (k / 8) * Math.PI * 0.8;
      p.cone(0.06, 1.05, [Math.sin(a) * 0.17, 0.6, 0.1 + Math.cos(a) * 0.2], hair, [Math.PI + 0.12, 0, 0], 4);   // down its back
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 1.08, 0.33], '#e8f0ff', 0.024, 0.22);
    return rig(body, (t) => { body.rotation.x = 0.06 * Math.sin(t * 0.9); body.position.y = m(0.02 * Math.sin(t * 1.8)); });
  };

  // The Dullahan (2026-12-14): a headless rider on a black horse (~2.5 m to the shoulders). A long dark coat, its
  // own pale head held up in its left hand (grinning, glowing eyes), a whip of white vertebrae in its right. The horse
  // is gaunt and black, eyes like coals; it paws and tosses its head, and the whip sways.
  B.dullahan = () => {
    const p = parts();
    const horse = '#141214', coat = '#1e1a1c', bone = '#e4dcc6', skin = '#c8c4b4';
    // The horse: a barrel body, a long neck and head, four legs, a tail.
    p.ball(0.42, [0, 1.2, 0], horse, [0.75, 0.72, 1.55]);                      // barrel
    p.limb([0, 1.35, 0.55], [0, 1.85, 0.9], 0.15, 0.1, horse);                  // neck
    p.ball(0.14, [0, 1.9, 1.05], horse, [0.7, 0.75, 1.7], [0.6, 0, 0]);         // head
    for (const [x, z] of [[-0.18, 0.5], [0.18, 0.5], [-0.18, -0.5], [0.18, -0.5]]) {
      p.limb([x, 1.0, z], [x, 0.5, z + 0.04], 0.07, 0.05, horse);
      p.limb([x, 0.5, z + 0.04], [x, 0.04, z], 0.05, 0.045, horse);
    }
    p.limb([0, 1.3, -0.62], [0, 0.6, -0.85], 0.06, 0.02, horse);                // tail
    // The rider: a headless torso in a long coat, sat astride; a stump of collar.
    p.cone(0.3, 0.9, [0, 1.9, -0.05], coat, [0, 0, 0], 8);                      // coat and torso
    p.cyl(0.1, 0.12, 0.08, [0, 2.36, -0.05], '#5a1010');                        // the bloody neck
    for (const s0 of [-1, 1]) p.limb([s0 * 0.2, 1.55, -0.05], [s0 * 0.34, 1.05, 0.1], 0.07, 0.05, coat);   // legs astride
    p.limb([-0.24, 2.15, -0.05], [-0.42, 1.95, 0.28], 0.05, 0.04, coat);        // left arm out
    p.limb([-0.42, 1.95, 0.28], [-0.4, 2.2, 0.42], 0.04, 0.035, coat);          // ...holding up
    p.ball(0.13, [-0.4, 2.36, 0.44], skin, [0.9, 1.1, 0.95]);                   // its own head
    p.limb([0.24, 2.15, -0.05], [0.46, 2.0, 0.2], 0.05, 0.04, coat);            // right arm, the whip hand
    const body = new THREE.Group();
    body.add(p.mesh());
    // The whip: a chain of small bones from the hand, swaying.
    const whip = new THREE.Group();
    whip.position.set(m(0.46), m(2.0), m(0.2));
    const w = parts();
    for (let k = 0; k < 10; k++) w.ball(0.035 - k * 0.002, [0.04 * k, -0.11 * k, 0.05 * k], bone, [1, 0.7, 1]);
    whip.add(w.mesh());
    body.add(whip);
    const held = new THREE.Group();                                             // the held head's eyes
    held.position.set(m(-0.4), m(2.38), m(0.44));
    eyes(held, [0.045, 0, 0.11], '#a0ff60', 0.02, 0.25);
    body.add(held);
    eyes(body, [0.07, 1.98, 1.28], '#ff4a10', 0.022, 0.22);                     // the horse's coals
    return rig(body, (t) => {
      whip.rotation.z = 0.35 * Math.sin(t * 2.1);
      whip.rotation.x = 0.2 * Math.sin(t * 1.3);
      body.position.y = m(0.03 * Math.abs(Math.sin(t * 1.6)));
    });
  };

  // The Preta (2026-12-14): a hungry ghost ~1.8 m, drifting a little off the ground. Pale grey-green skin over a
  // skeleton, a vast swollen belly, a neck as thin as a needle and a mouth no bigger than a pinhole; long arms
  // reaching out, the legs fading into smoke. Its belly heaves as it floats, and a sickly glow hangs around it.
  B.preta = () => {
    const p = parts();
    const skin = '#a8b49a', dark = '#59624c';
    p.ball(0.36, [0, 0.95, 0.06], skin, [1, 1.05, 1.05]);                     // the swollen belly
    p.ball(0.17, [0, 1.42, -0.02], skin, [1.15, 0.8, 0.7]);                    // a bony chest, ribs and all
    for (let k = 0; k < 4; k++) p.limb([-0.15, 1.36 + k * 0.05, 0.08], [0.15, 1.36 + k * 0.05, 0.08], 0.012, 0.012, dark);
    p.limb([0, 1.52, 0], [0, 1.78, 0.02], 0.018, 0.015, skin);                 // the needle-thin neck
    p.ball(0.15, [0, 1.9, 0.04], skin, [0.85, 1.1, 0.9]);                      // a gaunt head
    p.ball(0.012, [0, 1.84, 0.17], '#20180e');                                  // the pinhole mouth
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.17, 1.46, 0], [s0 * 0.36, 1.15, 0.3], 0.03, 0.022, skin);  // long thin arms
      p.limb([s0 * 0.36, 1.15, 0.3], [s0 * 0.3, 1.02, 0.62], 0.022, 0.012, skin); // reaching
      p.cone(0.09, 0.55, [s0 * 0.1, 0.42, 0], dark, [Math.PI, 0, 0], 6);         // legs fading to smoke
    }
    const body = new THREE.Group();
    const flesh = p.mesh(ghost);
    body.add(flesh);
    eyes(body, [0.05, 1.94, 0.15], '#e8ffb0', 0.018, 0.2);
    const glow = noRay(new THREE.Sprite(spriteMat('#c8e8a0', 0.35)));
    glow.position.y = m(1.1);
    glow.scale.setScalar(m(2.6));
    body.add(glow);
    return rig(body, (t) => {
      body.position.y = m(0.2 + 0.08 * Math.sin(t * 1.2));
      const heave = 1 + 0.04 * Math.sin(t * 2.4);
      flesh.scale.set(heave, 1, heave);
    });
  };

  // The Ankou (2026-12-14): Death's servant driving his cart. A lean white horse in the shafts; a rough two-wheeled
  // cart; standing in it a tall gaunt figure (~2.1 m) in a black cloak and a wide-brimmed hat, long white hair, a
  // scythe with its blade turned outward. The wheels creak round, the horse nods, and his head turns slowly all the
  // way round (the legend: he sees everything).
  B.ankou = () => {
    const p = parts();
    const horse = '#d8d2c4', wood = '#4a3a2a', iron = '#5a5a5e', cloak = '#141216', bone = '#d8d0b8';
    // The horse, ahead of the cart (+z): thin, ribs showing, head low.
    p.ball(0.3, [0, 1.0, 0.95], horse, [0.7, 0.75, 1.5]);
    p.limb([0, 1.1, 1.3], [0, 1.35, 1.6], 0.11, 0.07, horse);
    p.ball(0.11, [0, 1.3, 1.72], horse, [0.7, 0.75, 1.6], [0.9, 0, 0]);
    for (const [x, z] of [[-0.14, 1.25], [0.14, 1.25], [-0.14, 0.65], [0.14, 0.65]]) p.limb([x, 0.85, z], [x, 0.02, z], 0.05, 0.035, horse);
    for (let k = 0; k < 3; k++) p.limb([-0.2, 1.05, 0.8 + k * 0.12], [0.2, 1.05, 0.8 + k * 0.12], 0.01, 0.01, '#8a8478');   // ribs
    // The shafts and the cart bed.
    for (const s0 of [-1, 1]) p.limb([s0 * 0.3, 0.75, 0.3], [s0 * 0.22, 0.95, 1.2], 0.025, 0.02, wood);
    p.box(0.9, 0.08, 0.9, [0, 0.7, -0.15], wood);
    for (const s0 of [-1, 1]) p.box(0.06, 0.3, 0.9, [s0 * 0.42, 0.88, -0.15], wood);
    p.box(0.9, 0.3, 0.06, [0, 0.88, -0.58], wood);
    p.cyl(0.03, 0.03, 1.1, [0, 0.45, -0.15], iron, [0, 0, Math.PI / 2]);   // the axle; linchpins at its ends
    for (const s0 of [-1, 1]) p.cyl(0.02, 0.02, 0.12, [s0 * 0.56, 0.45, -0.15], '#9a9a9e');
    // Death's servant, standing in the cart.
    p.cone(0.28, 1.15, [0, 1.35, -0.2], cloak, [0, 0, 0], 8);
    p.ball(0.18, [0, 1.85, -0.2], cloak, [1.15, 0.7, 0.9]);                // shoulders
    for (const s0 of [-1, 1]) p.limb([s0 * 0.2, 1.82, -0.2], [s0 * 0.3, 1.45, 0.05], 0.05, 0.04, cloak);
    const body = new THREE.Group();
    body.add(p.mesh());
    // The wheels, which turn.
    const wheels = [-1, 1].map((s0) => {
      const w = new THREE.Group();
      w.position.set(m(s0 * 0.5), m(0.45), m(-0.15));
      const q = parts();
      q.cyl(0.42, 0.42, 0.05, [0, 0, 0], wood, [0, 0, Math.PI / 2], 14);
      for (let k = 0; k < 6; k++) q.limb([0, 0, 0], [0, Math.cos(k * Math.PI / 3) * 0.4, Math.sin(k * Math.PI / 3) * 0.4], 0.015, 0.015, '#2a2018');
      w.add(q.mesh());
      body.add(w);
      return w;
    });
    // The scythe, blade turned outward, in his right hand.
    const sc = parts();
    sc.limb([0.3, 0.75, 0.1], [0.3, 2.45, 0.05], 0.022, 0.018, wood);
    sc.cone(0.05, 0.7, [0.62, 2.4, 0.05], '#b8bcc0', [0, 0, Math.PI / 2], 4);   // the blade, facing out
    body.add(sc.mesh());
    // His head: the hat, long white hair, a pale bony face; it turns.
    const head = new THREE.Group();
    head.position.set(0, m(2.0), m(-0.2));
    const h = parts();
    h.ball(0.12, [0, 0.02, 0], bone, [0.85, 1.1, 0.95]);
    h.cyl(0.32, 0.32, 0.03, [0, 0.12, 0], cloak, [0, 0, 0], 14);              // the brim
    h.cyl(0.13, 0.15, 0.16, [0, 0.21, 0], cloak);                              // the crown
    for (let k = 0; k < 8; k++) { const a = Math.PI * 0.5 + (k / 7) * Math.PI; h.cone(0.035, 0.5, [Math.sin(a) * 0.12, -0.18, Math.cos(a) * 0.1], '#e8e6e0', [Math.PI, 0, 0], 4); }
    head.add(h.mesh());
    eyes(head, [0.04, 0.03, 0.1], '#bfe8ff', 0.016, 0.2);
    body.add(head);
    eyes(body, [0.05, 1.33, 1.86], '#e8f0ff', 0.016, 0.15);                  // the horse's pale eyes
    return rig(body, (t) => {
      for (const w of wheels) w.rotation.x = t * 0.6;
      head.rotation.y = t * 0.35;
      body.position.y = m(0.015 * Math.abs(Math.sin(t * 1.5)));
    });
  };

  // The Lantern Man (2026-12-15): a marsh light. A pale yellow-green flame the size of a lantern, bobbing at head height
  // (~1.7 m) inside a faint, stretched figure of mist: long arms, no legs, a trailing tail of fog where its feet should
  // be. The flame flickers and the whole thing sways, as if blown across the fen; two smaller sparks drift round it.
  B['lantern-man'] = () => {
    const p = parts();
    const mist = '#7e8a78', murk = '#4a5448';
    p.cone(0.3, 1.2, [0, 0.85, 0], mist, [Math.PI, 0, 0], 8);                  // the body of mist, tapering to the ground
    p.ball(0.24, [0, 1.48, 0], mist, [1.1, 0.8, 0.8]);                         // stooped shoulders
    for (const s of [-1, 1]) {
      p.limb([s * 0.22, 1.5, 0], [s * 0.42, 1.15, 0.28], 0.04, 0.025, mist);   // long arms of fog
      p.limb([s * 0.42, 1.15, 0.28], [s * 0.3, 1.55, 0.5], 0.025, 0.012, murk); // one reaching up to the light
    }
    p.cone(0.18, 0.5, [0, 0.12, -0.25], murk, [-1.2, 0, 0], 6);                 // a trailing tail of fog
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    const core = noRay(new THREE.Mesh(new THREE.SphereGeometry(m(0.11), 10, 8), glowMat('#f4ffb0')));
    core.position.set(0, m(1.72), m(0.38));
    body.add(core);
    const flame = noRay(new THREE.Sprite(spriteMat('#e8ff90', 0.85)));
    flame.position.copy(core.position);
    flame.scale.setScalar(m(1.1));
    body.add(flame);
    const halo = noRay(new THREE.Sprite(spriteMat('#b8e070', 0.35)));
    halo.position.copy(core.position);
    halo.scale.setScalar(m(3.2));
    body.add(halo);
    const sparks = [];
    for (let k = 0; k < 2; k++) {
      const s = noRay(new THREE.Sprite(spriteMat('#f0ffa0', 0.9)));
      s.scale.setScalar(m(0.25));
      s.userData = { a: k * Math.PI };
      body.add(s); sparks.push(s);
    }
    return rig(body, (t) => {
      body.position.y = m(0.15 + 0.12 * Math.sin(t * 1.1));
      body.rotation.z = 0.06 * Math.sin(t * 0.7);
      const f = 0.85 + 0.15 * Math.sin(t * 9.3) * Math.sin(t * 5.1);
      flame.scale.setScalar(m(1.1 * f));
      halo.material.opacity = 0.25 + 0.12 * f;
      for (const s of sparks) {
        const a = s.userData.a + t * 1.4;
        s.position.set(m(Math.cos(a) * 0.6), m(1.6 + 0.25 * Math.sin(t * 2 + s.userData.a)), m(Math.sin(a) * 0.6));
      }
    });
  };

  // The Kappa (2026-12-15): a river imp the size of a child (~1.1 m), green and slick, a turtle's shell on its back, a
  // yellow beak, webbed hands, a fringe of dark hair around the dish in its crown, the dish brimming with water. It
  // shifts from foot to foot in a wrestler's crouch; the water in the dish catches the light.
  B.kappa = () => {
    const p = parts();
    const skin = '#5e8a4a', belly = '#a8b870', shell = '#4a4a2a', beak = '#d8b040', hair = '#1e2418';
    p.ball(0.24, [0, 0.62, 0], skin, [1, 1.15, 0.85]);                         // a squat body
    p.ball(0.2, [0, 0.62, 0.1], belly, [0.8, 0.95, 0.5]);                      // the pale belly
    p.ball(0.27, [0, 0.66, -0.12], shell, [1, 1.1, 0.55]);                     // the shell on its back
    p.ball(0.17, [0, 0.98, 0.04], skin, [1, 0.9, 1]);                          // the head
    p.cone(0.07, 0.16, [0, 0.95, 0.24], beak, [Math.PI / 2, 0, 0], 6);         // the beak
    p.cyl(0.12, 0.11, 0.04, [0, 1.12, 0.02], '#c8d0c0');                       // the dish
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; p.cone(0.03, 0.1, [Math.cos(a) * 0.14, 1.06, 0.02 + Math.sin(a) * 0.14], hair, [Math.PI, 0, 0], 4); }   // the fringe
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.14, 0.42, 0], [s0 * 0.22, 0.22, 0.08], 0.06, 0.05, skin);   // thighs, splayed
      p.limb([s0 * 0.22, 0.22, 0.08], [s0 * 0.2, 0.02, 0.02], 0.05, 0.04, skin);
      p.box(0.12, 0.03, 0.16, [s0 * 0.2, 0.015, 0.06], skin);                    // webbed feet
      p.limb([s0 * 0.22, 0.78, 0.02], [s0 * 0.34, 0.6, 0.2], 0.05, 0.04, skin);   // arms out, ready to grapple
      p.box(0.1, 0.03, 0.1, [s0 * 0.36, 0.56, 0.26], skin);                      // webbed hands
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    const water = noRay(new THREE.Mesh(new THREE.CylinderGeometry(m(0.1), m(0.1), m(0.01), 12), glowMat('#80c8e0')));
    water.position.set(0, m(1.145), m(0.02));
    body.add(water);
    const glint = noRay(new THREE.Sprite(spriteMat('#b0e8ff', 0.5)));
    glint.position.copy(water.position);
    glint.scale.setScalar(m(0.45));
    body.add(glint);
    eyes(body, [0.07, 1.02, 0.17], '#f0e060', 0.02, 0.12);
    return rig(body, (t) => {
      body.position.x = m(0.04 * Math.sin(t * 1.8));
      body.rotation.z = 0.05 * Math.sin(t * 1.8);
      glint.material.opacity = 0.35 + 0.2 * Math.sin(t * 3.1);
    });
  };

  // The Duppy (2026-12-15): the restless dead, ~1.9 m: a gaunt figure in a long grey-white burial gown gone to tatters,
  // a cloth tied under the jaw, hollow sockets with a faint green light in them, long bony hands. It drifts a little
  // above the ground, sways, and its head tilts as if listening for its name; a thin mist hangs round its hem.
  B.duppy = () => {
    const p = parts();
    const gown = '#c8c4b4', skin = '#8a8a7a', tie = '#e8e4d8';
    p.cone(0.36, 1.45, [0, 0.78, 0], gown, [0, 0, 0], 10);                     // the long gown
    p.ball(0.2, [0, 1.5, 0], gown, [1.2, 0.8, 0.85]);                          // narrow shoulders
    p.limb([0, 1.58, 0], [0, 1.68, 0.02], 0.05, 0.045, skin);                  // the neck
    p.ball(0.13, [0, 1.8, 0.03], skin, [0.85, 1.1, 0.95]);                     // a gaunt head
    p.limb([-0.12, 1.72, 0.03], [0.12, 1.72, 0.03], 0.03, 0.03, tie);          // the jaw-cloth, over the crown
    p.limb([0, 1.92, 0.02], [0, 1.66, 0.12], 0.025, 0.025, tie);
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.2, 1.5, 0], [s0 * 0.28, 1.1, 0.18], 0.045, 0.035, gown);   // sleeves
      p.limb([s0 * 0.28, 1.1, 0.18], [s0 * 0.22, 0.9, 0.34], 0.025, 0.012, skin); // bony fingers
    }
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; p.cone(0.06, 0.22, [Math.cos(a) * 0.33, 0.06, Math.sin(a) * 0.33], gown, [Math.PI, 0, 0], 4); }   // tatters
    const body = new THREE.Group();
    body.add(p.mesh(ghost));
    eyes(body, [0.045, 1.83, 0.13], '#9aff9a', 0.018, 0.16);
    const mist = noRay(new THREE.Sprite(spriteMat('#d8f0d8', 0.25)));
    mist.position.y = m(0.2);
    mist.scale.set(m(1.8), m(0.6), 1);
    body.add(mist);
    return rig(body, (t) => {
      body.position.y = m(0.12 + 0.06 * Math.sin(t * 0.9));
      body.rotation.z = 0.04 * Math.sin(t * 0.6);
      body.rotation.y = 0.25 * Math.sin(t * 0.35);
    });
  };

  // The Pontianak (2026-12-15): a pale woman ~1.7 m in a long white gown, black hair to her knees hiding her face,
  // long nails; at the nape of her neck, under the hair, the hole for the nail. She faces the way she faces (facing.js),
  // so no turning about.
  B.pontianak = () => {
    const p = parts();
    const gown = '#e8e4dc', skin = '#d8d0c8', hair = '#0c0a0c';
    p.cone(0.38, 1.4, [0, 0.72, 0], gown, [0, 0, 0], 12);                     // the long gown
    p.ball(0.19, [0, 1.42, 0], gown, [1.15, 0.8, 0.8]);                        // shoulders
    p.ball(0.12, [0, 1.66, 0.02], skin, [0.85, 1.1, 0.95]);                    // the head
    p.ball(0.15, [0, 1.68, -0.03], hair, [0.95, 1.05, 0.95]);                  // hair over the crown
    p.cone(0.17, 1.15, [0, 1.12, -0.07], hair, [0, 0, 0], 8);                  // hair to the knees, down the back
    for (const s0 of [-0.07, 0.07]) p.limb([s0, 1.66, 0.1], [s0 * 1.3, 1.3, 0.14], 0.03, 0.02, hair);   // strands over the face
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.19, 1.42, 0], [s0 * 0.25, 1.08, 0.2], 0.04, 0.032, gown);   // sleeves, reaching
      p.limb([s0 * 0.25, 1.08, 0.2], [s0 * 0.2, 1.0, 0.36], 0.028, 0.02, skin);
      for (let k = -1; k <= 1; k++) p.cone(0.01, 0.16, [s0 * 0.2 + k * 0.022, 0.99, 0.44], '#f0ead8', [Math.PI / 2, 0, 0], 4);   // long nails
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.68, 0.12], '#ff4040', 0.016, 0.14);
    return rig(body, (t) => { body.position.y = m(0.08 + 0.04 * Math.sin(t * 0.8)); body.rotation.z = 0.03 * Math.sin(t * 0.5); });
  };

  // The Jiangshi (2026-12-15): a stiff corpse ~1.8 m in Qing official's robes and a round hat, arms held straight out;
  // a strip of yellow paper hangs from the hat's brim in front of its face. It hops.
  B.jiangshi = () => {
    const p = parts();
    const robe = '#1e2a48', trim = '#a8862a', skin = '#9aa890';
    p.box(0.5, 1.2, 0.32, [0, 0.72, 0], robe);                                   // the robe, stiff
    p.box(0.52, 0.06, 0.34, [0, 0.16, 0], trim);                                 // its hem
    p.box(0.24, 0.24, 0.02, [0, 1.0, 0.17], trim);                               // the rank badge
    p.ball(0.13, [0, 1.5, 0], skin, [0.9, 1.1, 0.95]);                           // the head
    p.cone(0.2, 0.08, [0, 1.64, 0], '#141418', [0, 0, 0], 10);                    // the hat's brim
    p.ball(0.11, [0, 1.68, 0], '#141418', [1, 0.6, 1]);                          // the crown
    p.ball(0.03, [0, 1.76, 0], '#c02020');                                       // the knob
    p.box(0.07, 0.22, 0.01, [0.05, 1.5, 0.15], '#e8c83c');                       // a torn talisman, hanging from the brim
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.22, 1.25, 0], [s0 * 0.18, 1.25, 0.6], 0.06, 0.05, robe);    // arms, straight out
      p.limb([s0 * 0.18, 1.25, 0.6], [s0 * 0.17, 1.24, 0.74], 0.035, 0.025, skin);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.52, 0.12], '#d8ffd0', 0.014, 0.1);
    return rig(body, (t) => { const h = Math.abs(Math.sin(t * 2.2)); body.position.y = m(0.12 * h); });
  };

  // The Ghūl (2026-12-15): a gaunt, grey-brown shape ~2 m, long-armed and stooped, a jackal's muzzle, a desert wrap
  // in rags; under it, a donkey's hooves.
  B.ghul = () => {
    const p = parts();
    const hide = '#6a5a4a', rag = '#a89878', hoof = '#2a2420';
    p.cone(0.36, 0.9, [0, 1.05, -0.02], rag, [0.15, 0, 0], 9);                   // the ragged wrap
    p.ball(0.24, [0, 1.5, 0.12], hide, [1.1, 0.9, 0.85], [0.4, 0, 0]);           // stooped shoulders
    p.ball(0.13, [0, 1.62, 0.34], hide, [0.85, 0.95, 1.1]);                       // the head
    p.cone(0.07, 0.2, [0, 1.6, 0.5], hide, [Math.PI / 2, 0, 0], 6);               // a jackal's muzzle
    for (const s0 of [-1, 1]) {
      p.cone(0.04, 0.14, [s0 * 0.08, 1.76, 0.32], hide, [0, 0, s0 * 0.4], 4);       // ears
      p.limb([s0 * 0.24, 1.48, 0.14], [s0 * 0.34, 0.95, 0.3], 0.05, 0.04, hide);   // long arms
      p.limb([s0 * 0.34, 0.95, 0.3], [s0 * 0.3, 0.6, 0.38], 0.04, 0.03, hide);
      p.limb([s0 * 0.13, 0.66, 0], [s0 * 0.14, 0.34, 0.08], 0.07, 0.05, hide);     // the legs
      p.limb([s0 * 0.14, 0.34, 0.08], [s0 * 0.14, 0.06, -0.02], 0.05, 0.04, hide);
      p.ball(0.06, [s0 * 0.14, 0.04, 0.01], hoof, [1, 0.7, 1.2]);                   // donkey's hooves
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 1.66, 0.44], '#ffb030', 0.018, 0.16);
    return rig(body, (t) => { body.rotation.x = 0.05 * Math.sin(t * 0.9); body.rotation.y = 0.15 * Math.sin(t * 0.4); });
  };

  // The Golem (2026-12-15): a hulking man of grey river clay ~2.4 m, blocky and rough, thumb-marks in its flanks; on its
  // brow the word emet, glowing faintly. It sways from foot to foot, slow and heavy.
  B.golem = () => {
    const p = parts();
    const clay = '#7a7268', dark = '#5a544c';
    p.box(0.8, 0.9, 0.5, [0, 1.45, 0], clay);                                   // the trunk
    p.box(0.66, 0.5, 0.44, [0, 0.82, 0], dark);                                 // the hips
    p.box(0.36, 0.38, 0.36, [0, 2.12, 0.04], clay);                             // a square head
    p.box(0.3, 0.05, 0.02, [0, 2.2, 0.23], '#3a342e');                          // the brow ridge
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.48, 1.8, 0], [s0 * 0.58, 1.1, 0.08], 0.14, 0.12, clay);     // great arms
      p.limb([s0 * 0.58, 1.1, 0.08], [s0 * 0.56, 0.62, 0.16], 0.12, 0.13, clay);
      p.ball(0.15, [s0 * 0.56, 0.52, 0.18], dark, [1, 1.1, 1]);                  // fists
      p.limb([s0 * 0.2, 0.6, 0], [s0 * 0.22, 0.08, 0.02], 0.15, 0.16, clay);     // legs like pillars
      p.box(0.3, 0.1, 0.38, [s0 * 0.22, 0.05, 0.06], dark);                      // feet
      for (let k = 0; k < 3; k++) p.ball(0.04, [s0 * 0.41, 1.3 + k * 0.18, 0.18], dark, [1, 1, 0.4]);   // thumb-marks
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    const word = noRay(new THREE.Mesh(new THREE.BoxGeometry(m(0.22), m(0.05), m(0.01)), glowMat('#ffd890')));
    word.position.set(0, m(2.27), m(0.225));
    body.add(word);
    eyes(body, [0.08, 2.14, 0.22], '#ffcc66', 0.025, 0.14);
    return rig(body, (t) => { body.rotation.z = 0.04 * Math.sin(t * 0.7); body.position.y = m(0.02 * Math.abs(Math.sin(t * 0.7))); });
  };

  // Kuchisake-onna (2026-12-15): a slim woman ~1.7 m in a long pale trench coat, black hair to her shoulders, a white
  // mask over her mouth; long shears in one hand. She stands very still, head tilted, then tilts it the other way.
  B['kuchisake-onna'] = () => {
    const p = parts();
    const coat = '#c8bca4', skin = '#e8dcd0', hair = '#0e0c0e', mask = '#f4f4ee', steel = '#b8bcc4';
    p.cone(0.34, 1.25, [0, 0.72, 0], coat, [0, 0, 0], 10);                      // the long coat
    p.ball(0.18, [0, 1.38, 0], coat, [1.15, 0.8, 0.8]);                         // shoulders
    p.limb([0, 1.44, 0], [0, 1.54, 0.01], 0.045, 0.04, skin);                    // the neck
    p.ball(0.12, [0, 1.64, 0.02], skin, [0.85, 1.1, 0.95]);                     // the head
    p.ball(0.135, [0, 1.68, -0.02], hair, [1, 1, 0.95]);                        // hair
    p.box(0.22, 0.24, 0.1, [0, 1.58, -0.08], hair);                             // to the shoulders
    p.box(0.16, 0.08, 0.04, [0, 1.6, 0.12], mask);                              // the mask
    for (const s0 of [-1, 1]) p.limb([s0 * 0.18, 1.38, 0], [s0 * 0.22, 1.02, 0.08], 0.04, 0.032, coat);   // sleeves
    p.limb([0.22, 1.02, 0.08], [0.22, 0.98, 0.14], 0.03, 0.025, skin);
    p.box(0.03, 0.42, 0.015, [0.21, 0.8, 0.18], steel, [0.15, 0, 0]);            // the shears, blades down
    p.box(0.03, 0.42, 0.015, [0.24, 0.8, 0.18], steel, [0.15, 0, 0.08]);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.67, 0.11], '#ff5050', 0.014, 0.12);
    return rig(body, (t) => { body.rotation.z = 0.06 * Math.sin(t * 0.45); });
  };

  // The Manananggal (2026-12-15): a woman's upper body alone, cut off at the waist, entrails trailing, hanging in the
  // air on great leathery bat wings; long black hair, a long tongue. Her legs stand at her Lair (play.js draws them).
  B.manananggal = () => {
    const p = parts();
    const skin = '#b88870', hair = '#120c0c', wing = '#2a1c1e', gut = '#7a1418';
    p.ball(0.2, [0, 1.6, 0], skin, [1.1, 1.3, 0.8]);                             // the torso
    p.ball(0.12, [0, 1.95, 0.04], skin, [0.85, 1.1, 0.95]);                      // the head
    p.cone(0.15, 0.7, [0, 1.7, -0.08], hair, [0, 0, 0], 8);                      // long hair down her back
    p.ball(0.13, [0, 1.99, 0], hair, [1, 0.95, 1]);
    p.limb([0, 1.88, 0.14], [0, 1.6, 0.3], 0.015, 0.008, '#8a2030');             // the tongue
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.18, 1.72, 0], [s0 * 0.24, 1.42, 0.2], 0.04, 0.03, skin);     // arms, clawing
      for (let k = -1; k <= 1; k++) p.cone(0.01, 0.1, [s0 * 0.24 + k * 0.02, 1.37, 0.25], '#e8d8c0', [Math.PI / 2, 0, 0], 4);
    }
    for (let k = 0; k < 4; k++) p.limb([(k - 1.5) * 0.06, 1.38, 0], [(k - 1.5) * 0.1, 1.0 - k * 0.06, 0.04], 0.03, 0.015, gut);   // trailing entrails
    const body = new THREE.Group();
    body.add(p.mesh());
    const wings = [];
    for (const s0 of [-1, 1]) {
      const w = parts();
      w.box(0.9, 0.03, 0.5, [s0 * 0.5, 0, 0], wing);                             // the membrane
      w.limb([0, 0, 0], [s0 * 0.95, 0.1, 0.05], 0.03, 0.015, '#1a1012');          // the wing bone
      const mesh = w.mesh();
      const g0 = new THREE.Group();
      g0.add(mesh);
      g0.position.set(m(s0 * 0.12), m(1.72), m(-0.12));
      body.add(g0);
      wings.push({ g: g0, s: s0 });
    }
    eyes(body, [0.04, 1.97, 0.12], '#ff3a20', 0.016, 0.16);
    return rig(body, (t) => {
      body.position.y = m(0.25 + 0.1 * Math.sin(t * 2.4));
      for (const w of wings) w.g.rotation.z = w.s * (0.35 * Math.sin(t * 4.8));
    });
  };

  // La Llorona (2026-12-15): a tall woman ~1.8 m in a soaked white dress and veil, long black hair plastered down,
  // arms reaching out; water drips from the hem. She sways, drifting, the dress trailing on the ground.
  B['la-llorona'] = () => {
    const p = parts();
    const dress = '#dcdcd4', veil = '#f0f0ec', skin = '#9aa8a8', hair = '#0a0c10', wet = '#6a8a98';
    p.cone(0.42, 1.35, [0, 0.68, 0], dress, [0, 0, 0], 12);                     // the long wet dress
    p.cone(0.46, 0.12, [0, 0.06, 0], wet, [0, 0, 0], 12);                       // the soaked hem, dripping
    p.ball(0.17, [0, 1.42, 0], dress, [1.1, 0.8, 0.8]);                         // shoulders
    p.limb([0, 1.48, 0], [0, 1.58, 0.01], 0.045, 0.04, skin);                    // the neck
    p.ball(0.12, [0, 1.69, 0.02], skin, [0.85, 1.1, 0.95]);                     // the head
    p.ball(0.135, [0, 1.73, -0.02], hair, [1, 1, 0.95]);                        // hair
    p.box(0.24, 0.5, 0.08, [0, 1.45, -0.09], hair);                             // plastered down her back
    p.cone(0.24, 0.85, [0, 1.42, -0.04], veil, [0, 0, 0], 10);                  // the veil
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.17, 1.42, 0], [s0 * 0.26, 1.3, 0.34], 0.04, 0.03, dress);   // sleeves, reaching
      p.limb([s0 * 0.26, 1.3, 0.34], [s0 * 0.24, 1.26, 0.48], 0.028, 0.022, skin);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.72, 0.11], '#a8e0ff', 0.013, 0.1);
    return rig(body, (t) => { body.rotation.z = 0.05 * Math.sin(t * 0.6); body.position.y = m(0.02 * Math.sin(t * 1.1)); });
  };

  // The Aswang, revealed: a gaunt grey-skinned figure, long-limbed and stooped, bat-winged shoulders, a long tongue
  // lolling, the remains of a villager's clothes.
  B.aswang = () => {
    const p = parts();
    const skin = '#6e6a72', cloth = '#8a7a5a', tongue = '#a03040';
    p.ball(0.2, [0, 1.15, 0.06], skin, [1, 1.3, 0.8], [0.4, 0, 0]);               // the stooped torso
    p.cone(0.3, 0.6, [0, 0.82, 0], cloth, [0, 0, 0], 8);                          // tattered clothes
    p.ball(0.13, [0, 1.48, 0.24], skin, [0.85, 1.1, 1.05]);                       // the head, thrust forward
    p.cone(0.02, 0.32, [0, 1.3, 0.38], tongue, [0.3, 0, 0], 5);                   // the long tongue
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.1, 0.62, 0], [s0 * 0.14, 0.02, 0.05], 0.05, 0.035, skin);     // long legs
      p.limb([s0 * 0.2, 1.3, 0.05], [s0 * 0.36, 0.85, 0.3], 0.04, 0.03, skin);     // long arms
      p.limb([s0 * 0.36, 0.85, 0.3], [s0 * 0.34, 0.6, 0.42], 0.03, 0.02, skin);
      p.cone(0.18, 0.5, [s0 * 0.32, 1.45, -0.15], '#2a2630', [0.3, 0, s0 * 0.9], 4);   // ragged wing-folds
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.045, 1.52, 0.34], '#ff6a20', 0.02, 0.15);
    return rig(body, (t) => { body.rotation.x = 0.04 * Math.sin(t * 1.3); });
  };

  // The Ahool (2026-12-16): a giant bat of the Javan forest, a body like a crouching monkey's, grey-brown fur, a flat
  // ape-like face with huge dark eyes, long hooked claws on its forearms, and leathery wings as wide as a car. It hangs
  // in the air, wings beating slowly.
  B.ahool = () => {
    const p = parts();
    const fur = '#5a4a3e', face = '#3a2e28', wing = '#2e2420', claw = '#e0d4bc';
    p.ball(0.22, [0, 1.3, 0], fur, [1, 1.25, 0.85]);                             // the furred body
    p.ball(0.15, [0, 1.62, 0.06], fur, [1.05, 0.95, 0.95]);                      // the head
    p.ball(0.1, [0, 1.6, 0.16], face, [1.2, 0.9, 0.5]);                          // the flat ape face
    for (const s0 of [-1, 1]) {
      p.cone(0.05, 0.12, [s0 * 0.09, 1.76, 0.02], fur, [0, 0, s0 * -0.3], 5);    // ears
      p.limb([s0 * 0.08, 1.05, 0], [s0 * 0.1, 0.82, 0.1], 0.05, 0.035, fur);      // legs, drawn up
      for (let k = -1; k <= 1; k++) p.cone(0.012, 0.12, [s0 * 0.1 + k * 0.02, 0.76, 0.14], claw, [Math.PI / 2.4, 0, 0], 4);   // hooked claws
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    const wings = [];
    for (const s0 of [-1, 1]) {
      const w = parts();
      w.box(1.2, 0.03, 0.62, [s0 * 0.65, 0, -0.04], wing);                       // the membrane, car-wide
      w.limb([0, 0, 0], [s0 * 1.25, 0.12, 0.08], 0.035, 0.015, '#1a1410');        // the forearm, the wing bone
      for (let k = -1; k <= 1; k++) w.cone(0.014, 0.14, [s0 * 0.62, 0.05, 0.36 + k * 0.03], claw, [Math.PI / 2, 0, 0], 4);   // claws at the wrist
      const g0 = new THREE.Group();
      g0.add(w.mesh());
      g0.position.set(m(s0 * 0.16), m(1.42), m(-0.04));
      body.add(g0);
      wings.push({ g: g0, s: s0 });
    }
    eyes(body, [0.05, 1.64, 0.18], '#1a0e08', 0.03, 0.1);                        // huge dark eyes
    return rig(body, (t) => {
      body.position.y = m(0.2 + 0.12 * Math.sin(t * 1.6));
      for (const w of wings) w.g.rotation.z = w.s * (0.45 * Math.sin(t * 3.2));
    });
  };

  // The Night Hag (2026-12-16): a crooked old woman in grey rags, hunched almost double, long knotted hair, bony
  // fingers spread to press down, eyes a dull ember. She sways as if crouched on a sleeper's chest.
  B['night-hag'] = () => {
    const p = parts();
    const rag = '#4a4640', skin = '#b8b0a0', hair = '#2a2622';
    p.cone(0.3, 0.9, [0, 0.45, 0], rag, [0, 0, 0], 7);                             // the ragged skirts
    p.ball(0.2, [0, 1.0, 0.06], rag, [1, 0.9, 1.1]);                              // the hunched back
    p.ball(0.12, [0, 1.12, 0.26], skin, [0.9, 1.05, 0.95]);                       // the head, thrust forward and low
    p.cone(0.03, 0.08, [0, 1.08, 0.38], skin, [Math.PI / 2, 0, 0], 4);            // the hooked nose
    for (let k = 0; k < 5; k++) p.cone(0.04, 0.42, [(k - 2) * 0.05, 1.0, 0.2 - (k % 2) * 0.04], hair, [Math.PI * 0.95, 0, (k - 2) * 0.08], 4);   // long knotted hair
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.16, 1.0, 0.12], [s0 * 0.2, 0.78, 0.42], 0.035, 0.025, skin);  // thin arms, reaching down
      for (let k = -1; k <= 1; k++) p.limb([s0 * 0.2, 0.78, 0.42], [s0 * (0.2 + k * 0.04), 0.66, 0.5], 0.012, 0.006, skin);   // bony fingers, spread
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.15, 0.36], '#c06a30', 0.016, 0.1);
    return rig(body, (t) => { body.rotation.x = 0.06 * Math.sin(t * 0.7); body.position.y = m(0.015 * Math.sin(t * 1.4)); });
  };

  // The Erlking (2026-12-16): the elf-king "with crown and train", tall and thin in a long mist-grey robe that trails
  // behind him over the ground, a pale narrow face and a wispy beard, a tarnished gold crown of alder twigs, one long
  // hand held out, beckoning. Eyes a cold, kind blue.
  B.erlking = () => {
    const p = parts();
    const robe = '#8a96a0', train = '#6e7a84', skin = '#d8dcd0', crown = '#b89a40', beard = '#c8ccc4', twig = '#5a4a30';
    p.cone(0.36, 1.6, [0, 0.8, 0], robe, [0, 0, 0], 10);                              // the robe, from the shoulders down
    p.cyl(0.17, 0.2, 0.42, [0, 1.38, 0], robe, [0, 0, 0], 10);                        // the narrow chest
    p.ball(0.19, [0, 1.56, 0], robe, [1, 0.45, 0.8]);                                 // the shoulders, sloping
    p.cyl(0.05, 0.06, 0.12, [0, 1.62, 0.01], skin, [0, 0, 0], 8);                     // the neck
    p.cyl(0.02, 0.34, 0.06, [0, 0.03, -0.35], train, [Math.PI * 0.47, 0, 0], 10);     // the train, along the ground behind
    p.cone(0.3, 0.9, [0, 0.12, -0.55], train, [-Math.PI / 2, 0, 0], 10);
    p.ball(0.12, [0, 1.72, 0.02], skin, [0.8, 1.15, 0.9]);                            // the long pale face
    p.cone(0.07, 0.3, [0, 1.52, 0.1], beard, [Math.PI, 0, 0], 6);                     // the wispy beard
    p.cyl(0.11, 0.12, 0.06, [0, 1.86, 0.02], crown, [0, 0, 0], 10);                    // the crown's band
    for (let k = 0; k < 7; k++) {                                                      // its points, alder twigs
      const a = (k / 7) * Math.PI * 2;
      p.cone(0.018, 0.12, [Math.sin(a) * 0.11, 1.94, 0.02 + Math.cos(a) * 0.11], k % 2 ? crown : twig, [0, 0, 0], 4);
    }
    p.limb([0.18, 1.54, 0.02], [0.3, 1.25, 0.32], 0.05, 0.04, robe);                  // the beckoning arm, held out
    p.limb([0.3, 1.25, 0.32], [0.33, 1.3, 0.55], 0.035, 0.02, skin);                  // the long hand
    p.limb([-0.18, 1.54, 0.02], [-0.24, 1.0, 0.08], 0.05, 0.04, robe);                // the other, at his side
    p.limb([-0.24, 1.0, 0.08], [-0.25, 0.86, 0.1], 0.03, 0.02, skin);                 // its long hand
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.04, 1.75, 0.11], '#9fd0ff', 0.016, 0.14);
    return rig(body, (t) => { body.rotation.y = 0.06 * Math.sin(t * 0.5); body.position.y = m(0.02 * Math.sin(t * 1.1)); });
  };

  // The Nachzehrer (2026-12-16): a corpse risen from its grave, stooped, swollen and ruddy from feeding, wrapped in a
  // grave shroud torn to rags; one fist holds a strip of the shroud to its mouth, chewing; the other hand hangs. Its
  // eyes a dull red.
  B.nachzehrer = () => {
    const p = parts();
    const shroud = '#d8d0b8', rag = '#b8ae94', skin = '#b06a5a', dirt = '#5a4a38', mouth = '#3a1a18';
    p.cyl(0.27, 0.36, 1.05, [0, 0.53, 0], shroud, [0, 0, 0], 10);                     // the shroud, to the ground
    for (let k = 0; k < 8; k++) {                                                      // its torn hem
      const a = (k / 8) * Math.PI * 2;
      p.cone(0.06, 0.22, [Math.sin(a) * 0.3, 0.09, Math.cos(a) * 0.3], k % 2 ? rag : dirt, [Math.PI, 0, 0], 4);
    }
    p.ball(0.29, [0, 1.12, 0.04], shroud, [1, 0.85, 0.9]);                              // the swollen body, stooped
    p.ball(0.2, [0, 1.42, 0.12], skin, [1.05, 0.9, 0.95]);                              // the ruddy shoulders, bare
    p.ball(0.15, [0, 1.6, 0.22], skin, [1, 1.05, 1]);                                   // the fat face, thrust forward
    p.ball(0.06, [0, 1.53, 0.35], mouth, [1, 0.6, 0.5]);                                // the chewing mouth
    p.limb([0.2, 1.42, 0.1], [0.22, 1.2, 0.34], 0.06, 0.05, skin);                      // the arm up to the mouth
    p.limb([0.22, 1.2, 0.34], [0.06, 1.5, 0.36], 0.05, 0.04, skin);
    p.limb([0.06, 1.52, 0.38], [0.14, 1.0, 0.42], 0.025, 0.04, rag);                    // the strip of shroud, chewed
    p.limb([-0.2, 1.42, 0.1], [-0.28, 0.95, 0.16], 0.06, 0.05, skin);                   // the other arm, hanging
    p.ball(0.06, [-0.29, 0.9, 0.17], skin, [1, 1.2, 1]);                                // its hand
    for (let k = 0; k < 5; k++) p.cone(0.02, 0.12, [-0.08 + k * 0.04, 1.74, 0.16], dirt, [-0.5, 0, 0], 4);   // lank grave-soiled hair
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.06, 1.64, 0.35], '#ff5040', 0.016, 0.1);
    return rig(body, (t) => { body.rotation.x = 0.04 * Math.sin(t * 2.4); body.position.y = m(0.01 * Math.sin(t * 4.8)); });   // chewing
  };

  // The Kelpie (2026-12-16): a fine grey horse, dripping wet, its mane hung with river weed, standing quiet with its
  // head low, as if waiting to be petted. Its eyes are a drowned green.
  B.kelpie = () => {
    const p = parts();
    const coat = '#8a9098', mane = '#2e4a3a', hoof = '#2a2a2a', weed = '#4a6a3a';
    p.ball(0.3, [0, 0.95, 0], coat, [0.8, 0.75, 1.5]);                              // the barrel
    p.limb([0, 1.1, 0.38], [0, 1.4, 0.58], 0.11, 0.08, coat);                      // the neck, arched
    p.ball(0.11, [0, 1.38, 0.72], coat, [0.75, 0.8, 1.6]);                         // the long head, low
    for (const s0 of [-1, 1]) {
      p.cone(0.03, 0.1, [s0 * 0.05, 1.52, 0.62], coat, [0, 0, s0 * -0.2], 4);      // ears
      for (const z of [-0.3, 0.3]) {
        p.limb([s0 * 0.13, 0.8, z], [s0 * 0.14, 0.12, z + 0.02], 0.05, 0.035, coat);   // the legs
        p.ball(0.05, [s0 * 0.14, 0.06, z + 0.03], hoof, [1, 0.6, 1.2]);                // hooves
      }
    }
    for (let k = 0; k < 6; k++) p.cone(0.03, 0.22, [0, 1.42 - k * 0.06, 0.52 - k * 0.04], k % 2 ? weed : mane, [Math.PI * 0.9, 0, 0], 4);   // the dripping mane, weed in it
    p.limb([0, 1.0, -0.44], [0, 0.55, -0.56], 0.04, 0.02, mane);                    // the tail, wet
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.06, 1.42, 0.74], '#6affc0', 0.018, 0.12);
    return rig(body, (t) => { body.rotation.x = 0.02 * Math.sin(t * 0.9); body.position.y = m(0.01 * Math.sin(t * 1.8)); });
  };

  // The Corrupted Yaksha: a towering guardian of bark and root, a pot belly and crowned head of a temple yaksha,
  // its limbs gnarled into branches, moss and rot on its shoulders, a sickly green glow in its eyes.
  B['corrupted-yaksha'] = () => {
    const p = parts();
    const bark = '#4a3826', moss = '#4a6a2a', gold = '#8a7a3a';
    p.cone(0.36, 0.9, [0, 0.45, 0], bark, [0, 0, 0], 7);                          // the trunk-legs, rooted
    p.ball(0.3, [0, 1.05, 0.04], bark, [1, 1.05, 0.9]);                           // the pot belly
    p.ball(0.22, [0, 1.42, 0], bark, [1.2, 0.7, 0.9]);                            // the shoulders
    p.ball(0.15, [0, 1.68, 0.04], bark, [0.95, 1.1, 0.95]);                       // the head
    p.cone(0.14, 0.26, [0, 1.9, 0], gold, [0, 0, 0], 6);                           // the temple crown, tarnished
    for (const s0 of [-1, 1]) {
      p.limb([s0 * 0.25, 1.42, 0], [s0 * 0.5, 1.05, 0.15], 0.07, 0.05, bark);      // branch arms
      p.limb([s0 * 0.5, 1.05, 0.15], [s0 * 0.62, 0.8, 0.3], 0.05, 0.02, bark);
      p.limb([s0 * 0.5, 1.05, 0.15], [s0 * 0.7, 1.2, 0.2], 0.03, 0.01, bark);       // twigs
      p.ball(0.12, [s0 * 0.2, 1.5, -0.05], moss, [1.2, 0.5, 1]);                     // moss on the shoulders
      p.limb([s0 * 0.15, 0.1, 0], [s0 * 0.45, 0.02, 0.2], 0.06, 0.02, bark);        // roots at its feet
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 1.7, 0.16], '#9aff6a', 0.022, 0.15);
    return rig(body, (t) => { body.rotation.z = 0.03 * Math.sin(t * 0.5); });
  };

  // The Sluagh: the host of the dead as a flock of black starlings swirling about a pale, hollow-eyed face.
  B.sluagh = () => {
    const p = parts();
    p.ball(0.16, [0, 1.15, 0], '#d8dce0', [0.9, 1.15, 0.7]);                     // the pale face of the host
    p.cone(0.3, 0.8, [0, 0.62, 0], '#1a1a22', [Math.PI, 0, 0], 8);               // a tail of shadow beneath
    const birds = [];
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4, r = 0.3 + (k % 4) * 0.08, y = 0.8 + (k % 5) * 0.16;
      p.cone(0.06, 0.12, [Math.cos(a) * r, y, Math.sin(a) * r], '#121218', [Math.PI / 2, a, 0], 3);
      birds.push(k);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.05, 1.18, 0.12], '#9fd8ff', 0.022, 0.15);
    return rig(body, (t) => { body.rotation.y = t * 0.8; body.position.y = m(0.05 * Math.sin(t * 1.4)); });
  };

  // The Pishtaco: a tall, gaunt butcher in a long dark coat over a stained apron, a broad hat, a cleaver in one hand
  // and a pouch of powder at the belt.
  B.pishtaco = () => {
    const p = parts();
    const skin = '#d8cfc0', coat = '#2a2622', apron = '#c8b89a', steel = '#a8aeb4';
    p.cone(0.34, 1.2, [0, 0.62, 0], coat, [0, 0, 0], 8);                          // the long coat
    p.ball(0.17, [0, 1.3, 0], coat, [1, 1.2, 0.8]);                              // the shoulders
    p.cone(0.18, 0.7, [0, 0.82, 0.12], apron, [0, 0, 0], 6);                      // the stained apron
    p.ball(0.1, [0, 1.6, 0.02], skin, [0.85, 1.2, 0.95]);                         // the long pale face
    p.cone(0.24, 0.04, [0, 1.72, 0], coat, [0, 0, 0], 12);                        // the hat brim
    p.cone(0.11, 0.16, [0, 1.8, 0], coat, [0, 0, 0], 10);                         // the crown
    for (const s0 of [-1, 1]) p.limb([s0 * 0.2, 1.32, 0], [s0 * 0.3, 0.9, 0.12], 0.045, 0.035, coat);   // long arms
    p.limb([0.3, 0.9, 0.12], [0.32, 1.12, 0.22], 0.015, 0.015, '#5a3a22');       // the cleaver's handle
    p.ball(0.09, [0.33, 1.2, 0.24], steel, [0.25, 1, 1.2]);                       // the blade
    p.ball(0.06, [-0.2, 0.86, 0.14], '#6a5038', [1, 0.8, 0.7]);                   // the powder pouch
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.035, 1.62, 0.1], '#e8e0c0', 0.014, 0.1);
    return rig(body, (t) => { body.rotation.y = 0.12 * Math.sin(t * 0.7); });
  };

  // The Gremlin: a knee-high, wiry sprite in a scrap of flying jacket, huge bat ears and a long nose, a spanner in one
  // fist, perched in a crouch.
  B.gremlin = () => {
    const p = parts();
    const skin = '#7a8a4a', jacket = '#5a3a22', steel = '#9aa0a8';
    p.ball(0.16, [0, 0.42, 0], jacket, [1, 1.15, 0.9]);                          // the body, in a scrap of flying jacket
    p.ball(0.15, [0, 0.72, 0.04], skin, [1.1, 0.95, 1]);                         // the big head
    p.cone(0.035, 0.2, [0, 0.7, 0.22], skin, [Math.PI / 2.2, 0, 0], 6);          // the long nose
    for (const s0 of [-1, 1]) {
      p.cone(0.09, 0.32, [s0 * 0.2, 0.84, 0], skin, [0, 0, s0 * 1.0], 5);         // the bat ears
      p.limb([s0 * 0.1, 0.3, 0], [s0 * 0.16, 0.12, 0.08], 0.035, 0.03, skin);     // crouched legs
      p.limb([s0 * 0.16, 0.12, 0.08], [s0 * 0.14, 0.02, 0.14], 0.03, 0.025, skin);
      p.limb([s0 * 0.14, 0.5, 0], [s0 * 0.24, 0.36, 0.14], 0.03, 0.025, skin);    // long arms
    }
    p.limb([0.24, 0.36, 0.14], [0.3, 0.62, 0.18], 0.018, 0.018, steel);          // the spanner, raised
    p.ball(0.04, [0.3, 0.64, 0.18], steel, [1.4, 0.6, 0.6]);
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.06, 0.76, 0.16], '#ffd84a', 0.018, 0.15);
    return rig(body, (t) => { body.rotation.y = 0.3 * Math.sin(t * 2.3); body.position.y = m(0.02 * Math.abs(Math.sin(t * 4))); });
  };

  // A hunched, bald revenant ~1.9 m in a rotting burial shroud, long nails, red eyes.
  B.strigoi = () => {
    const p = parts();
    const skin = '#c9c1b0', shroud = '#2b2226';
    p.cone(0.42, 1.3, [0, 0.66, 0], shroud, [0, 0, 0], 9);                     // shroud
    p.ball(0.25, [0, 1.42, 0.06], shroud, [1.1, 1, 0.85], [0.5, 0, 0]);         // hunched shoulders
    p.ball(0.14, [0, 1.66, 0.3], skin, [0.85, 1.1, 1]);                         // bald head, thrust forward
    for (const s of [-1, 1]) {
      p.cone(0.04, 0.16, [s * 0.13, 1.72, 0.27], skin, [0, 0, s * 1.2], 4);       // pointed ears
      p.limb([s * 0.26, 1.42, 0.1], [s * 0.32, 1.05, 0.4], 0.045, 0.035, skin);
      p.limb([s * 0.32, 1.05, 0.4], [s * 0.2, 1.0, 0.62], 0.035, 0.03, skin);
      for (let k = -1; k <= 1; k++) p.cone(0.012, 0.14, [s * 0.2 + k * 0.025, 0.98, 0.7], '#e0d8c0', [Math.PI / 2, 0, 0], 4);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.045, 1.69, 0.42], '#ff1a1a', 0.022, 0.2);
    return rig(body);
  };

  // The Adze, mid-transformation: a great veined cocoon in its lair, lit from
  // within and pulsing, bound to the ground by threads, a few flies drifting.
  B.adze = () => {
    const p = parts();
    const husk = '#5a5236', vein = '#2e2818';
    p.ball(0.62, [0, 1.15, 0], husk, [0.85, 1.7, 0.8]);                         // the cocoon
    for (let k = 0; k < 7; k++) {                                               // veins wrapping it
      const a = (k / 7) * Math.PI * 2;
      p.limb([Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.46], [Math.cos(a + 0.8) * 0.18, 2.1, Math.sin(a + 0.8) * 0.16], 0.03, 0.02, vein);
      p.limb([Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.46], [Math.cos(a) * 1.0, 0.0, Math.sin(a) * 0.95], 0.025, 0.015, '#8a8468');  // threads to the ground
    }
    p.cyl(0.08, 0.04, 0.5, [0, 2.25, 0], vein);                                   // stalk at the top
    const body = new THREE.Group();
    const cocoon = p.mesh();
    body.add(cocoon);
    const inner = noRay(new THREE.Sprite(spriteMat('#e8ff80', 0.7)));
    inner.position.set(0, m(1.15), m(0.2));
    inner.scale.setScalar(m(1.6));
    body.add(inner);
    const flies = [];
    for (let k = 0; k < 10; k++) {
      const f = noRay(new THREE.Sprite(spriteMat('#d8ff70', 0.95)));
      f.scale.setScalar(m(0.18));
      f.userData = { a: k * 2.4, r: 0.8 + (k % 3) * 0.3, h: 0.6 + (k % 4) * 0.4 };
      body.add(f);
      flies.push(f);
    }
    return rig(body, (t) => {
      const beat = 0.5 + 0.5 * Math.sin(t * 2.2);
      cocoon.scale.set(1 + 0.03 * beat, 1 + 0.05 * beat, 1 + 0.03 * beat);
      inner.material.opacity = 0.35 + 0.45 * beat;
      for (const f of flies) {
        const u = f.userData, a = u.a + t * 1.3;
        f.position.set(m(Math.cos(a) * u.r), m(u.h + 0.2 * Math.sin(t * 3 + u.a)), m(Math.sin(a) * u.r));
      }
    });
  };

  // An Adze fly swarm flying out to strike: a cloud of glowing motes.
  // The Adze's fly swarm: a ghastly green cloud; `burning`: flaming orange
  // (set alight by a Fire attack, heading back to the hive).
  // `tint`: the colour of the victim it's after (play/swarmGuide.js), mixed in.
  function makeSwarm({ burning = false, tint = null } = {}) {
    const g = new THREE.Group();
    const flies = [];
    const [a, b] = burning ? ['#ff7a1a', '#ffd04a'] : tint ? [tint, '#7dff8a'] : ['#7dff8a', '#c8ffb0'];
    for (let k = 0; k < 26; k++) {
      const f = noRay(new THREE.Sprite(spriteMat(k % 3 ? a : b, 0.95)));
      f.scale.setScalar(m((0.16 + (k % 4) * 0.04) * (tint ? 1.35 : 1)));   // a tinted (guided) swarm: a bit bigger, to stand out
      f.userData = { a: k * 2.39996, r: 0.25 + (k % 6) * 0.12, h: 0.6 + (k % 7) * 0.18, s: 2 + (k % 5) * 0.6 };
      g.add(f);
      flies.push(f);
    }
    // Singed by Fire (0..1 of the way to alight): that share of the flies glow orange.
    const own = flies.map((f) => f.material);
    const ember = [spriteMat('#ff7a1a', 0.95), spriteMat('#ffd04a', 0.95)];
    g.userData.setSinge = (frac) => {
      const n = Math.round(Math.max(0, Math.min(1, frac)) * flies.length);
      flies.forEach((f, k) => { f.material = (k * 7) % flies.length < n ? ember[k % 2] : own[k]; });   // spread through the cloud
    };
    g.userData.tick = (t) => {
      for (const f of flies) {
        const u = f.userData, a = u.a + t * u.s;
        f.position.set(m(Math.cos(a) * u.r), m(u.h + 0.25 * Math.sin(t * 5 + u.a)), m(Math.sin(a) * u.r));
      }
    };
    return g;
  }

  // The Shadow People have no body: nothing stands on the board. They only
  // take shape to strike (makeShadowGrab).
  B['shadow-people'] = () => rig(new THREE.Group());

  // Human silhouettes rising out of the ground around a player, reaching for
  // their shadow. grow(k) 0..1 raises them; the caller fades and removes it.
  function makeShadowGrab() {
    const g = new THREE.Group();
    const figs = [];
    for (let k = 0; k < 5; k++) {
      const p = parts();
      const h = 1.6 + (k % 3) * 0.3;
      p.cyl(0.12, 0.18, h * 0.6, [0, h * 0.3, 0], '#000000', [0, 0, 0], 7);
      p.ball(0.13, [0, h * 0.68, 0.02], '#000000', [0.9, 1.15, 0.9]);
      // Both arms stretched toward the middle, fingers spread.
      for (const s of [-1, 1]) {
        p.limb([s * 0.14, h * 0.55, 0], [s * 0.1, h * 0.62, 0.75], 0.035, 0.025, '#000000');
        for (let f = -1; f <= 1; f++) p.limb([s * 0.1, h * 0.62, 0.75], [s * 0.1 + f * 0.05, h * 0.6, 0.92], 0.012, 0.006, '#000000');
      }
      const o = p.mesh(shadow);
      const a = (k / 5) * Math.PI * 2;
      o.position.set(m(Math.cos(a) * 1.1), 0, m(Math.sin(a) * 1.1));
      o.lookAt(0, 0, 0);
      g.add(o);
      figs.push(o);
    }
    g.userData.grow = (k) => { for (const o of figs) { o.scale.set(1, Math.max(0.01, k), 1); } };
    return g;
  }

  // A townsperson the Adze preys on: sickly, slumped, in a drab coat; a
  // label names them. setDead() lays them down.
  function makeCivilian(name) {
    const p = parts();
    const coat = '#5a5a52', skin = '#b8b49a', pants = '#3a3c40';
    for (const s of [-1, 1]) {
      p.limb([s * 0.09, 0.85, 0], [s * 0.1, 0.05, 0.02], 0.065, 0.055, pants);
      p.limb([s * 0.22, 1.35, 0.02], [s * 0.2, 0.85, 0.12], 0.05, 0.045, coat);
    }
    p.ball(0.22, [0, 1.18, 0.02], coat, [1, 1.35, 0.75], [0.25, 0, 0]);      // slumped body
    p.ball(0.11, [0, 1.58, 0.12], skin);                                     // head, hanging forward
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.add(p.mesh());
    // A sickly green glow about them: the Adze's mark.
    const aura = noRay(new THREE.Sprite(spriteMat('#b8ff60', 0.45)));
    aura.position.y = m(1.1);
    aura.scale.setScalar(m(2.4));
    body.add(aura);
    body.scale.setScalar(1.15);
    g.add(body);
    // Name tag.
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = 'rgba(20,24,20,0.85)';
    x.beginPath(); x.roundRect(4, 6, 248, 52, 14); x.fill();
    x.fillStyle = '#e8f0c0'; x.font = '700 28px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(name, 128, 33);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const tag = noRay(new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, fog: false })));
    tag.position.y = m(2.3);
    tag.scale.set(m(2.8), m(0.7), 1);
    tag.renderOrder = 24;
    g.add(tag);
    g.userData = {
      body, tag,
      setDead(dead) {
        body.rotation.x = dead ? -Math.PI / 2 : 0;
        body.position.set(0, dead ? m(0.15) : 0, dead ? m(-0.7) : 0);
        tag.material.opacity = dead ? 0.45 : 1;
        aura.visible = !dead;
      },
      tick(t) { if (body.rotation.x === 0) body.rotation.z = 0.04 * Math.sin(t * 1.3); },
    };
    return g;
  }

  // The Shambler (an Anomaly): a big, bulbous, vaguely human mass ~2.6 m, dark and half see-through, with dark
  // green and dark purple light pulsing inside it. It swells as the night goes on (userData.setGrown).
  B.shambler = () => {
    const p = parts();
    const skin = '#2a2134', fold = '#3a2c45';
    p.ball(0.78, [0, 1.25, 0], skin, [1, 1.12, 0.9]);                              // the great body
    p.ball(0.45, [0.42, 1.75, 0.1], fold, [1, 0.9, 0.9]);                           // lumps
    p.ball(0.4, [-0.48, 1.55, -0.12], fold, [0.9, 1, 0.9]);
    p.ball(0.36, [0.2, 0.7, 0.32], fold, [1.1, 0.8, 0.9]);
    p.ball(0.3, [0.05, 2.32, 0.12], skin, [1, 0.9, 1]);                             // a head, sunk into it
    for (const sd of [-1, 1]) {
      p.limb([sd * 0.7, 1.75, 0.05], [sd * 0.95, 1.0, 0.25], 0.2, 0.16, skin);      // drooping arms
      p.limb([sd * 0.95, 1.0, 0.25], [sd * 0.9, 0.35, 0.35], 0.16, 0.2, fold);
      p.ball(0.2, [sd * 0.9, 0.3, 0.36], fold, [1.2, 0.8, 1.1]);                    // heavy hands
      p.limb([sd * 0.3, 0.6, 0], [sd * 0.36, 0.08, 0.05], 0.24, 0.26, skin);        // stumpy legs
    }
    const body = new THREE.Group();
    // Mostly solid, a little see-through: the light inside shows through it.
    const hide = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.88, emissive: '#160c20' });
    terrainify(hide, { bridge: true });
    const mass = p.mesh(hide);
    mass.castShadow = true;
    body.add(mass);
    // The light inside: soft orbs, each pulsing on its own beat.
    const glows = [];
    // (Low in the body: the sprites sit higher on screen than the mesh around them.)
    const inner = [[0.2, 0.75, 0.1, '#1f7a46'], [-0.25, 0.55, 0.05, '#5a2390'], [0.32, 1.0, 0.05, '#4c1e7a'], [-0.3, 0.95, -0.05, '#1c6a40'],
      [0.05, 0.4, 0.2, '#6a2aa0'], [0.0, 1.25, 0.15, '#22804a']];
    inner.forEach(([x, y, z, hex], k) => {
      // Drawn over the body (no depth test): the light reads as coming from inside it.
      const mat = new THREE.SpriteMaterial({ map: spriteTex, color: hex, opacity: 0.7, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false });
      const sp = noRay(new THREE.Sprite(mat));
      sp.position.set(m(x), m(y), m(z));
      sp.scale.setScalar(m(0.8));
      sp.renderOrder = 6;
      body.add(sp);
      glows.push({ sp, phase: k * 1.7, rate: 1.1 + (k % 3) * 0.35 });
    });
    eyes(body, [0.09, 1.4, 0.36], '#7dff9a', 0.03, 0.25);   // (placed to sit on its head as drawn)
    const root = rig(body, (t) => {
      // A slow, heaving breath, and the light inside swelling and fading.
      const br = 1 + 0.035 * Math.sin(t * 1.4);
      body.scale.set(br, 2 - br, br);
      for (const gl of glows) {
        const v = 0.5 + 0.5 * Math.sin(t * gl.rate + gl.phase);
        gl.sp.material.opacity = 0.25 + 0.45 * v;
        gl.sp.scale.setScalar(m(0.6 + 0.45 * v));
      }
    });
    // Every 5 turns it grows a little (shambler.js monster.grown).
    root.userData.setGrown = (n) => root.scale.setScalar(1 + 0.12 * Math.max(0, n | 0));
    return root;
  };

  // The Lesser Rakshasa: towering (~2.9 m) and hulking, ash-dark sinewy skin under coarse skins and bone, gnarled
  // claws, wild matted hair round a bestial face, jagged tusks, a lolling blood-stained tongue, glowing bloodshot eyes.
  B['lesser-rakshasa'] = () => {
    const p = parts();
    const skin = '#3a3633', sinew = '#2c2826', hide = '#5a4632', hideDark = '#43331f', bone = '#d8cfb8', hair = '#1c1816', claw = '#cfc4a8';
    for (const sd of [-1, 1]) {
      p.limb([sd * 0.22, 1.1, 0], [sd * 0.27, 0.55, 0.12], 0.15, 0.12, skin);          // thigh
      p.limb([sd * 0.27, 0.55, 0.12], [sd * 0.25, 0.08, -0.04], 0.11, 0.09, sinew);    // shin
      p.box(0.18, 0.09, 0.36, [sd * 0.25, 0.045, 0.06], sinew);                        // foot
      for (let k = -1; k <= 1; k++) p.cone(0.025, 0.12, [sd * 0.25 + k * 0.05, 0.05, 0.27], claw, [Math.PI / 2, 0, 0], 5);
      p.limb([sd * 0.55, 2.05, 0.05], [sd * 0.72, 1.45, 0.22], 0.14, 0.11, skin);       // upper arm, hanging long
      p.limb([sd * 0.72, 1.45, 0.22], [sd * 0.7, 0.85, 0.4], 0.11, 0.09, sinew);        // forearm
      for (let k = -1; k <= 1; k++) p.cone(0.03, 0.22, [sd * 0.7 + k * 0.05, 0.72, 0.46], claw, [Math.PI * 0.85, 0, 0], 5);   // gnarled claws
      p.ball(0.12, [sd * 0.56, 2.08, 0.02], bone, [1.2, 0.8, 1]);                       // bone pauldron
      p.cone(0.05, 0.28, [sd * 0.6, 2.22, 0.0], bone, [0, 0, sd * -0.6], 5);            // a horn of it
      p.cone(0.035, 0.22, [sd * 0.1, 2.38, 0.47], bone, [-1.1, 0, sd * 0.5], 5);        // tusks, jutting up
    }
    p.ball(0.5, [0, 1.75, 0.05], skin, [1.15, 1.1, 0.85], [0.3, 0, 0]);                 // the chest, leaning in
    p.ball(0.34, [0, 1.15, 0], sinew, [1, 0.9, 0.85]);                                  // waist
    p.box(0.95, 0.5, 0.6, [0, 1.6, -0.05], hide, [0.25, 0, 0]);                          // coarse skins across the back
    p.box(0.7, 0.4, 0.5, [0, 1.0, 0.02], hideDark);                                     // a hide kilt
    for (let k = 0; k < 6; k++) p.box(0.06, 0.16, 0.04, [-0.3 + k * 0.12, 1.32, 0.34], bone);   // a belt of bones
    p.ball(0.26, [0, 2.32, 0.3], skin, [1.05, 1, 1.05]);                                // head, thrust forward
    p.box(0.28, 0.18, 0.3, [0, 2.24, 0.52], sinew);                                     // a bestial muzzle
    p.box(0.08, 0.03, 0.18, [0, 2.12, 0.66], '#7a1a20', [0.6, 0, 0]);                    // the lolling, bloodied tongue
    for (let k = 0; k < 16; k++) {                                                      // wild, matted hair
      const a = (k / 16) * Math.PI * 2;
      p.cone(0.07, 0.55, [Math.cos(a) * 0.22, 2.42 + Math.sin(a) * 0.12, 0.22 + Math.sin(a) * 0.08 - 0.12], hair, [Math.sin(a) * 1.4 - 0.4, 0, -Math.cos(a) * 1.4], 4);
    }
    const body = new THREE.Group();
    body.add(p.mesh());
    eyes(body, [0.1, 2.36, 0.55], '#ff2a18', 0.04, 0.35);
    return rig(body);
  };

  function buildMonster(kind, opts = {}) {
    return B[kind]?.(opts) ?? null;
  }
  return { buildMonster, makeSwarm, makeShadowGrab, makeCivilian, kinds: Object.keys(B) };
}
