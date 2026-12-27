'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { validateScoutUrl, assertScoutName, SpriteScout, SimulatedScout } = require('../lib/scout');

test('validateScoutUrl accepts public http/https and bare domains', () => {
  assert.equal(validateScoutUrl('https://exemplo.com/login').ok, true);
  assert.equal(validateScoutUrl('http://banco-falso.xyz/x').ok, true);
  const bare = validateScoutUrl('banco-seguro-verifica.xyz/login');
  assert.equal(bare.ok, true);
  assert.match(bare.url, /^https:\/\//);
});

test('validateScoutUrl blocks SSRF targets', () => {
  const blocked = [
    'http://localhost/admin',
    'http://foo.localhost/',
    'http://127.0.0.1/',
    'http://10.0.0.5/',
    'http://172.16.1.1/',
    'http://192.168.0.1/router',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[fe80::1]/',
    'http://[fd00::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://2130706433/', // 127.0.0.1 as a single integer
    'https://user:pass@exemplo.com/',
    'ftp://exemplo.com/arquivo',
    'file:///etc/passwd',
    'https://exemplo.com:8080/admin',
    'http://sprite.internal/v1/gateway',
    'http://servico.local/',
  ];
  for (const url of blocked) {
    assert.equal(validateScoutUrl(url).ok, false, `should block ${url}`);
  }
});

test('assertScoutName only allows batedor-* names', () => {
  assert.equal(assertScoutName('batedor-a1b2c3d4'), 'batedor-a1b2c3d4');
  for (const name of ['seiza-sensei', 'batedor', 'batedor-', 'x-batedor-1', '', null, 'batedor-../etc']) {
    assert.throws(() => assertScoutName(name), /Recusando destruir/);
  }
});

function fakeRunner({ failExec = false } = {}) {
  const calls = [];
  const runner = async (bin, args) => {
    calls.push(args);
    if (args[1] === 'exec') {
      if (failExec) throw new Error('exec explodiu');
      return {
        stdout: JSON.stringify({
          status: 200,
          finalUrl: 'https://banco-falso.xyz/login',
          redirects: [{ from: 'https://bit.ly/abc', to: 'https://banco-falso.xyz/login', status: 302 }],
          contentType: 'text/html',
          body: '<title>Banco Seguro - Confirme seus dados</title><form><input type="password"></form> URGENTE',
          error: null,
        }),
        stderr: '',
      };
    }
    return { stdout: '{}', stderr: '' };
  };
  return { calls, runner };
}

test('SpriteScout creates, inspects, reports findings and destroys', async () => {
  const { calls, runner } = fakeRunner();
  const scout = new SpriteScout({ runner });
  const report = await scout.inspect('https://bit.ly/abc');
  assert.equal(report.mode, 'sprite');
  assert.equal(report.destroyed, true);
  assert.match(report.scoutName, /^batedor-/);
  assert.equal(report.findings.hasPasswordField, true);
  assert.equal(report.findings.redirected, true);
  assert.ok(report.findings.notes.some((n) => /senha/i.test(n)));
  assert.deepEqual(calls.map((c) => c[1]), ['create', 'exec', 'destroy']);
  const createPayload = JSON.parse(calls[0][2]);
  assert.deepEqual(createPayload.labels, ['scout']);
  assert.equal(createPayload.start, true);
  assert.equal(calls[2][2], report.scoutName);
});

test('SpriteScout destroys even when inspection fails', async () => {
  const { calls, runner } = fakeRunner({ failExec: true });
  const scout = new SpriteScout({ runner });
  const report = await scout.inspect('https://exemplo.com/x');
  assert.equal(report.destroyed, true);
  assert.match(report.findings.error, /exec explodiu/);
  assert.deepEqual(calls.map((c) => c[1]), ['create', 'exec', 'destroy']);
});

test('SpriteScout never spawns for blocked URLs', async () => {
  const { calls, runner } = fakeRunner();
  const scout = new SpriteScout({ runner });
  const report = await scout.inspect('http://169.254.169.254/latest/meta-data/');
  assert.equal(report.blocked, true);
  assert.equal(calls.length, 0);
});

test('SimulatedScout keeps the same report shape locally', async () => {
  const report = await new SimulatedScout().inspect('https://exemplo.com');
  assert.equal(report.mode, 'simulated');
  assert.equal(report.destroyed, true);
  assert.equal(report.steps.length, 4);
});

test('parseScoutExecOutput unwraps sprite-env exec JSON lines', () => {
  const { parseScoutExecOutput } = require('../lib/scout');
  const inner = JSON.stringify({ status: 200, finalUrl: 'https://example.com/', body: '<title>Example</title>' });
  const stream = [
    JSON.stringify({ type: 'exec_status', status: 'running' }),
    JSON.stringify({ type: 'stdout', data: inner }),
    JSON.stringify({ type: 'exec', exit_status: 0, stdout: inner, stderr: '' }),
  ].join('\n');
  const raw = parseScoutExecOutput(stream);
  assert.equal(raw.status, 200);
  assert.equal(raw.finalUrl, 'https://example.com/');
});
