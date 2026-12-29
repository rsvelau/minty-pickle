// The phone takes the graphics away and gives them back, or doesn't (src/app/graphicsLoss.js).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { watchGraphics } from '../src/app/graphicsWatch.js';

function setUp(t, restore = () => {}) {
  mock.timers.enable({ apis: ['setTimeout'] });
  t.after(() => mock.timers.reset());
  const canvas = new EventTarget(), doc = new EventTarget(), seen = [];
  doc.hidden = false;
  watchGraphics({ canvas, doc, wait: 1000, show: (s) => seen.push(s), restore: () => { seen.push('restore'); restore(); } });
  return { seen, lose: () => canvas.dispatchEvent(new Event('webglcontextlost')), back: () => canvas.dispatchEvent(new Event('webglcontextrestored')),
    hide: (h) => { doc.hidden = h; doc.dispatchEvent(new Event('visibilitychange')); } };
}

test('graphics that come back: a message, the board drawn again, no reload offered', (t) => {
  const g = setUp(t);
  g.lose(); mock.timers.tick(900); g.back(); mock.timers.tick(5000);
  assert.deepEqual(g.seen, ['waiting', 'restore', null]);
});

test("graphics that don't come back: a reload is offered, and withdrawn if they come after all", (t) => {
  const g = setUp(t);
  g.lose(); mock.timers.tick(1000);
  assert.deepEqual(g.seen, ['waiting', 'stuck']);
  g.back();
  assert.deepEqual(g.seen.slice(2), ['restore', null]);
});

test("time in the background doesn't count", (t) => {
  const g = setUp(t);
  g.hide(true); g.lose(); mock.timers.tick(60000);
  assert.deepEqual(g.seen, ['waiting']);
  g.hide(false); mock.timers.tick(1000);
  assert.deepEqual(g.seen, ['waiting', 'stuck']);
});

test('a restore that fails offers the reload', (t) => {
  t.mock.method(console, 'error', () => {});
  const g = setUp(t, () => { throw new Error('no'); });
  g.lose(); g.back();
  assert.equal(g.seen.at(-1), 'stuck');
});
