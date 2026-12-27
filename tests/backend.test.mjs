import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { callQuote, normalizePhone } = require('../api/_lib/rates.js');
const { paymentQuote } = require('../api/_lib/payments.js');
const { idempotencyKey } = require('../api/_lib/http.js');
const { rawBody, verifySignature } = require('../api/payments/webhook.js');

test('phone validation accepts E.164 and rejects unsafe input', () => {
  assert.equal(normalizePhone('+1 (202) 555-0147'), '+12025550147');
  assert.throws(() => normalizePhone('02025550147'), /E.164/);
  assert.throws(() => normalizePhone('+0123456789'), /E.164/);
});

test('call quote is calculated on the server', () => {
  assert.deepEqual(callQuote('BD', 2), { code: 'BD', minutes: 2, amountMinor: 4 });
  assert.throws(() => callQuote('XX', 2), /supported destination/);
  assert.throws(() => callQuote('BD', 0), /1 to 600/);
});

test('payment quote uses server package prices and validates top-ups', () => {
  assert.equal(paymentQuote({ kind: 'package', packageId: 'global' }).amountMinor, 1900);
  assert.equal(paymentQuote({ kind: 'wallet_topup', amount: 50.25 }).amountMinor, 5025);
  assert.throws(() => paymentQuote({ kind: 'wallet_topup', amount: 1.001 }), /two decimal/);
  assert.throws(() => paymentQuote({ kind: 'package', packageId: 'unknown' }), /supported package/);
});

test('idempotency keys are required and bounded', () => {
  assert.equal(idempotencyKey({ headers: { 'idempotency-key': 'abc123XYZ' } }), 'abc123XYZ');
  assert.throws(() => idempotencyKey({ headers: {} }), /Idempotency-Key/);
  assert.throws(() => idempotencyKey({ headers: { 'idempotency-key': 'short' } }), /Idempotency-Key/);
});

test('Stripe webhook signature verification accepts a valid signature', () => {
  const secret = 'whsec_test_only';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const raw = Buffer.from('{"id":"evt_test","type":"checkout.session.completed"}');
  const signature = crypto.createHmac('sha256', secret).update(`${timestamp}.${raw.toString()}`).digest('hex');
  assert.doesNotThrow(() => verifySignature(raw, `t=${timestamp},v1=${signature}`, secret));
});

test('Stripe webhook signature verification rejects tampering and expired timestamps', () => {
  const secret = 'whsec_test_only';
  const raw = Buffer.from('{"id":"evt_test"}');
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = crypto.createHmac('sha256', secret).update(`${timestamp}.${raw.toString()}`).digest('hex');
  assert.throws(() => verifySignature(raw, `t=${timestamp},v1=${'0'.repeat(64)}`, secret), /signature/i);
  const old = String(Math.floor(Date.now() / 1000) - 400);
  const oldSignature = crypto.createHmac('sha256', secret).update(`${old}.${raw.toString()}`).digest('hex');
  assert.throws(() => verifySignature(raw, `t=${old},v1=${oldSignature}`, secret), /timestamp/i);
});

test('raw webhook reader does not invoke a parsed body getter', async () => {
  const req = Readable.from([Buffer.from('{"id":'), Buffer.from('"evt_raw"}')]);
  Object.defineProperty(req, 'body', { get() { throw new Error('parsed body must not be read'); } });
  const raw = await rawBody(req);
  assert.equal(raw.toString(), '{"id":"evt_raw"}');
});
