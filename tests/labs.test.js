import test from 'node:test';
import assert from 'node:assert/strict';
import { compareDuration, compareDurationConstantTime, mean, probePosition, ALPHABET } from '../src/lib/timing.js';
import { loginAttempt, enumerate, USERS, REAL_USERS } from '../src/lib/oracle.js';
import { compressedLength, breachProbe, commonPrefix, KNOWN_PREFIX, TOKEN } from '../src/lib/breach.js';

/* ---------- timing ---------- */

test('a matching prefix costs more than a mismatching one', () => {
  const secret = 'kangaroo';
  const samples = (guess) => Array.from({ length: 40 }, () => compareDuration(guess, secret));
  const short = mean(samples('zzz'));
  const long = mean(samples('kang'));
  assert.ok(long > short + 2, `expected a clear gap, got ${short} vs ${long}`);
});

test('constant-time comparison does not depend on the guess', () => {
  const secret = 'kangaroo';
  const a = mean(Array.from({ length: 200 }, () => compareDurationConstantTime('zzz', secret)));
  const b = mean(Array.from({ length: 200 }, () => compareDurationConstantTime('kangaroo', secret)));
  assert.ok(Math.abs(a - b) < 0.25, `constant time drifted: ${a} vs ${b}`);
});

test('the attack recovers the next character', () => {
  const secret = 'kangaroo';
  const r = probePosition({ secret, prefix: 'kang', alphabet: ALPHABET, samples: 24 });
  assert.equal(r.best, 'a');
  assert.ok(r.confident, 'the winner should clear the noise floor');
});

test('the fixed comparison leaves no confident winner', () => {
  const secret = 'kangaroo';
  const r = probePosition({ secret, prefix: 'kang', alphabet: ALPHABET, samples: 24, constantTime: true });
  assert.equal(r.confident, false, 'a constant-time check should not produce a signal');
});

test('the attack recovers the whole password', () => {
  const secret = 'kangaroo';
  let prefix = '';
  for (let i = 0; i < secret.length; i++) {
    prefix += probePosition({ secret, prefix, alphabet: ALPHABET, samples: 24 }).best;
  }
  assert.equal(prefix, secret);
});

/* ---------- oracle ---------- */

test('the leaky endpoint tells an attacker which accounts exist', () => {
  const known = loginAttempt('anita@acme.example', 'wrong', { leaky: true });
  const unknown = loginAttempt('nobody@acme.example', 'wrong', { leaky: true });
  assert.notEqual(known.message, unknown.message);
});

test('the fixed endpoint answers both cases the same way', () => {
  const known = loginAttempt('anita@acme.example', 'wrong', { leaky: false });
  const unknown = loginAttempt('nobody@acme.example', 'wrong', { leaky: false });
  assert.equal(known.message, unknown.message);
  assert.equal(known.ok, false);
});

test('enumeration finds the real accounts, and the fix finds none', () => {
  const leaky = enumerate(USERS, { leaky: true });
  assert.deepEqual(leaky.found.sort(), [...REAL_USERS].sort());
  assert.equal(leaky.requests, USERS.length);
  assert.deepEqual(enumerate(USERS, { leaky: false }).found, []);
});

/* ---------- compression ---------- */

test('compression shrinks when a guess matches the secret', () => {
  const avg = (g) => Array.from({ length: 40 }, () => compressedLength(g, TOKEN)).reduce((a, b) => a + b, 0) / 40;
  const wrong = avg('zzzzzzzz');
  const right = avg('sk-live-9');
  assert.ok(right < wrong - 4, `expected a clear saving: ${right} vs ${wrong}`);
});

test('the breach probe recovers the next character', () => {
  const { best } = breachProbe({ secret: TOKEN, prefix: 'sk-live-9f2c1a7' });
  assert.equal(best, '7');
});

test('the breach probe recovers the whole token from the known prefix', () => {
  let prefix = KNOWN_PREFIX;
  for (let i = prefix.length; i < TOKEN.length; i++) {
    prefix += breachProbe({ secret: TOKEN, prefix }).best;
  }
  assert.equal(prefix, TOKEN);
});

test('a reflection below the match token leaks nothing', () => {
  assert.equal(commonPrefix('s', TOKEN), 1);
  assert.equal(commonPrefix('z', TOKEN), 0);
  const avg = (g) => Array.from({ length: 60 }, () => compressedLength(g, TOKEN)).reduce((a, b) => a + b, 0) / 60;
  assert.ok(Math.abs(avg('s') - avg('z')) < 0.4, 'one byte is not enough for deflate to match');
});
