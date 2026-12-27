// Errors on players' screens, sent to the game's own server, which writes them in its log (docs/ONLINE.md, "Error reports").
// Only in the online build (VITE_SERVER_URL=/play). A report says what broke and where in the game: no player's name,
// no investigators, nothing typed in. Imported first in src/main.js, so it hears whatever goes wrong while the game starts.
const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};
const MAX = 5;   // from one visit: the first few say what's wrong, the rest are usually the same thing again

// Not the game's: browser extensions, other sites' scripts, and a harmless complaint browsers make about layout.
const NOT_OURS = /(chrome|moz|safari-web)-extension:|^Script error\.?$|ResizeObserver loop/;

export function createReporter({ send, about = () => ({}), max = MAX }) {
  const seen = new Set();
  return function report(err, kind = 'error') {
    try {
      const message = String(err?.message ?? err ?? '').slice(0, 500);
      const stack = String(err?.stack ?? '').slice(0, 3000);
      if (!message || NOT_OURS.test(message) || NOT_OURS.test(stack)) return false;
      const key = `${message}|${stack.split('\n').slice(0, 3).join('|')}`;
      if (seen.has(key) || seen.size >= max) return false;
      seen.add(key);
      send({ message: err?.name && err.name !== 'Error' ? `${err.name}: ${message}` : message, stack, kind, ...about() });
      return true;
    } catch { return false; }   // reporting must never break anything itself
  };
}

let context = () => ({});
// What the game knows about where it is: set by online.js (the room's code).
export function setReportContext(fn) { context = fn; }

if (env.VITE_SERVER_URL === '/play' && globalThis.window) {
  window.reporting = true;   // (until now, index.html reports)
  const report = createReporter({
    send: (r) => { fetch('/report', { method: 'POST', body: JSON.stringify(r), keepalive: true }).catch(() => {}); },
    about: () => ({
      where: document.body?.className.match(/mode-\w+/)?.[0] ?? 'loading',
      build: document.querySelector('meta[name="build"]')?.content ?? '',
      screen: `${innerWidth}x${innerHeight}@${devicePixelRatio}`,
      page: `${Math.round(performance.now() / 1000)}s`,
      ...context(),
    }),
  });
  addEventListener('error', (e) => { if (e.error || e.message) report(e.error ?? e.message); });
  addEventListener('unhandledrejection', (e) => report(e.reason, 'promise'));
  // The phone took the graphics away (often: out of memory).
  addEventListener('webglcontextlost', () => report('The graphics were lost', 'graphics'), true);
  // Much of the game catches its own errors, so that one broken effect can't stop a night, and writes them to the console.
  const log = console.error;
  console.error = (...args) => { log.apply(console, args); const err = args.find((a) => a instanceof Error); if (err) report(err, 'caught'); };
}
