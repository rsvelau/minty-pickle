// Limits against abuse, and error reports (docs/ONLINE.md). The server's side of both, in Cloudflare's own runtime, is tried
// by `npm run online:check`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBucket, networkOf, cleanReport, MESSAGES } from '../server/limits.js';
import { createReporter } from '../src/app/errorReport.js';

test('a bucket lets a burst through, then a steady pace', () => {
  let t = 0;
  const b = createBucket(MESSAGES, () => t);
  let n = 0;
  while (b.take()) n++;
  assert.equal(n, MESSAGES.burst);
  t += 1000;
  for (n = 0; b.take();) n++;
  assert.equal(n, MESSAGES.perSecond);
  t += 3600_000;
  for (n = 0; b.take();) n++;
  assert.equal(n, MESSAGES.burst, 'never more than a full bucket');
});

test('one home is one network, however its address is written', () => {
  assert.equal(networkOf('203.0.113.7'), '203.0.113.7');
  assert.equal(networkOf('::ffff:203.0.113.7'), '::ffff:203.0.113.7');
  assert.equal(networkOf('2001:DB8:1:2:aaaa:bbbb:cccc:dddd'), '2001:db8:1:2');
  assert.equal(networkOf('2001:db8:1:2::9'), '2001:db8:1:2');
  assert.equal(networkOf('2001:0db8:0001:0002::9'), '2001:db8:1:2');
  assert.equal(networkOf('2001:db8::9'), '2001:db8:0:0');
  assert.notEqual(networkOf('2001:db8:1:3::9'), networkOf('2001:db8:1:2::9'));
  assert.equal(networkOf(null), 'unknown');
});

test('a report keeps only what a report has', () => {
  assert.equal(cleanReport('nonsense'), null);
  assert.equal(cleanReport('null'), null);
  assert.equal(cleanReport('{"message":7}'), null);
  assert.equal(cleanReport(JSON.stringify({ message: 'x'.repeat(9000) })), null);
  const r = cleanReport(JSON.stringify({ message: 'bad\u0000 thing', stack: 'a\nb', code: 'ABCDEFGHIJKL', name: 'Ada', where: { a: 1 } }));
  assert.deepEqual(r, { message: 'bad  thing', stack: 'a\nb', code: 'ABCDEFGH' });
});

test('the browser reports each error once, a few a visit, and only the game\'s own', () => {
  const sent = [];
  const report = createReporter({ send: (r) => sent.push(r), about: () => ({ where: 'mode-game' }), max: 3 });
  const err = new TypeError('x is undefined');
  assert.equal(report(err), true);
  assert.equal(report(err), false, 'the same again (every frame, perhaps)');
  assert.equal(sent[0].message, 'TypeError: x is undefined');
  assert.equal(sent[0].where, 'mode-game');
  for (const not of ['Script error.', 'ResizeObserver loop completed with undelivered notifications.', '', null]) assert.equal(report(not), false);
  const ext = new Error('boo'); ext.stack = 'at chrome-extension://abc/x.js:1:1';
  assert.equal(report(ext), false);
  assert.equal(report('two', 'promise'), true);
  assert.equal(report('three'), true);
  assert.equal(report('four'), false, 'enough for one visit');
  const broken = createReporter({ send: () => { throw new Error('no network'); } });
  assert.equal(broken(new Error('y')), false, 'never throws');
});
