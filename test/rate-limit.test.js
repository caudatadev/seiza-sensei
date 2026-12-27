'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createRateLimiter, clientIp } = require('../lib/rate-limit');

test('rate limit: allows up to the limit, then blocks with retry hint', () => {
  let t = 1000000;
  const rl = createRateLimiter({ windowMs: 60000, limits: { analyze: 3 }, now: () => t });
  assert.equal(rl.check('analyze', '1.2.3.4').ok, true);
  assert.equal(rl.check('analyze', '1.2.3.4').ok, true);
  assert.equal(rl.check('analyze', '1.2.3.4').ok, true);
  const blocked = rl.check('analyze', '1.2.3.4');
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec > 0);
  // outro IP e outro bucket não são afetados
  assert.equal(rl.check('analyze', '5.6.7.8').ok, true);
  assert.equal(rl.check('speak', '1.2.3.4').ok, true);
  // janela desliza: depois de expirar, libera
  t += 61000;
  assert.equal(rl.check('analyze', '1.2.3.4').ok, true);
});

test('clientIp: first x-forwarded-for wins, socket is fallback', () => {
  assert.equal(clientIp({ headers: { 'x-forwarded-for': '9.9.9.9, 10.0.0.1' }, socket: {} }), '9.9.9.9');
  assert.equal(clientIp({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), '127.0.0.1');
});
