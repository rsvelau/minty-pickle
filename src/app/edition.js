// Which edition this build is (designer, 2026-12-01):
//   dev     every setting and switch, every map and monster pick, the map editor, debugging tools;
//   player  the game as everyone plays it: default rules only, a campaign from the four starters, rewards earned.
// Set at build time: VITE_EDITION=player npx vite build (npm run build:player). Anything else is the dev edition.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
export const EDITION = env.VITE_EDITION === 'player' ? 'player' : 'dev';
export const PLAYER = EDITION === 'player';
export const DEV = !PLAYER;
