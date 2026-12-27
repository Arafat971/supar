import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const callHandler = require('../api/calls/create.js');
const checkoutHandler = require('../api/payments/create-checkout.js');
const webhookHandler = require('../api/payments/webhook.js');

const ENV = {
  SUPABASE_URL: 'https://supabase.test',
  SUPABASE_ANON_KEY: 'anon-test',
  SUPABASE_SERVICE_ROLE_KEY: 'service-test',
  APP_ORIGIN: 'https://chatpay.test',
  TWILIO_ACCOUNT_SID: 'AC_test',
  TWILIO_AUTH_TOKEN: 'twilio-test',
  TWILIO_FROM_NUMBER: '+12025550147',
  TWILIO_TWIML_URL: 'https://chatpay.test/api/calls/twiml',
  STRIPE_SECRET_KEY: 'sk_test_placeholder',
  STRIPE_WEBHOOK_SECRET: 'whsec_test_placeholder',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function responseRecorder() {
  return {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    end(body = '') { this.body = body; },
  };
}

function request(body, key = 'key12345') {
  return { method: 'POST', headers: { authorization: 'Bearer user-token', 'idempotency-key': key }, body };
}

async function withMockedEnvironment(run) {
  const previousFetch = globalThis.fetch;
  const previousEnv = Object.fromEntries(Object.keys(ENV).map((key) => [key, process.env[key]]));
  Object.assign(process.env, ENV);
  try {
    await run();
  } finally {
    globalThis.fetch = previousFetch;
    for (const [key, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test('call handler authorizes before Twilio and does not duplicate a provider call', async () => {
  await withMockedEnvironment(async () => {
    const providerCalls = [];
    const rpcCalls = [];
    globalThis.fetch = async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) return jsonResponse({ id: 'user-1', email: 'user@example.com' });
      if (target.includes('/rest/v1/rpc/chatpay_authorize_call')) {
        rpcCalls.push(options.body);
        return jsonResponse({ call_id: 'call-1', status: 'authorized', provider_call_sid: null, balance_after_minor: 1000, created: true });
      }
      if (target.includes('/rest/v1/rpc/chatpay_settle_call')) return jsonResponse({ balance_after_minor: 996 });
      if (target.includes('api.twilio.com')) {
        providerCalls.push(options);
        return jsonResponse({ sid: 'CA123', status: 'queued' });
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const res = responseRecorder();
    await callHandler(request({ to: '+12025550147', destinationCode: 'BD', minutes: 2 }), res);
    assert.equal(res.statusCode, 201);
    assert.equal(providerCalls.length, 1);
    assert.equal(rpcCalls.length, 1);
    assert.match(res.body, /CA123/);

    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) return jsonResponse({ id: 'user-1' });
      if (target.includes('/rest/v1/rpc/chatpay_authorize_call')) return jsonResponse({ call_id: 'call-1', status: 'queued', provider_call_sid: 'CA123', created: false });
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const duplicateRes = responseRecorder();
    await callHandler(request({ to: '+12025550147', destinationCode: 'BD', minutes: 2 }), duplicateRes);
    assert.equal(duplicateRes.statusCode, 200);
    assert.match(duplicateRes.body, /duplicate/);
  });
});

test('checkout handler uses the server price and attaches the Stripe session', async () => {
  await withMockedEnvironment(async () => {
    let stripeBody = '';
    globalThis.fetch = async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) return jsonResponse({ id: 'user-1', email: 'user@example.com' });
      if (target.includes('/rest/v1/rpc/chatpay_create_payment')) return jsonResponse({ id: 'pay-1', status: 'pending', created: true });
      if (target.includes('/rest/v1/rpc/chatpay_attach_payment')) return jsonResponse({ id: 'pay-1', provider_session_id: 'cs_123' });
      if (target.includes('api.stripe.com')) {
        stripeBody = options.body;
        return jsonResponse({ id: 'cs_123', url: 'https://checkout.stripe.com/test' });
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const res = responseRecorder();
    await checkoutHandler(request({ kind: 'wallet_topup', amount: 50, amountMinor: 1 }), res);
    assert.equal(res.statusCode, 201);
    const stripeParams = new URLSearchParams(stripeBody);
    assert.equal(stripeParams.get('line_items[0][price_data][unit_amount]'), '5000');
    assert.notEqual(stripeParams.get('line_items[0][price_data][unit_amount]'), '1');
    assert.match(res.body, /checkout\.stripe\.com/);
  });
});

test('call provider rejection refunds the wallet hold', async () => {
  await withMockedEnvironment(async () => {
    const settlements = [];
    let providerCalls = 0;
    globalThis.fetch = async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) return jsonResponse({ id: 'user-1' });
      if (target.includes('/rest/v1/rpc/chatpay_authorize_call')) {
        return jsonResponse({ call_id: 'call-1', status: 'authorized', balance_after_minor: 1000, created: true });
      }
      if (target.includes('/rest/v1/rpc/chatpay_settle_call')) {
        settlements.push(JSON.parse(options.body));
        return jsonResponse({ balance_after_minor: 1000 });
      }
      if (target.includes('api.twilio.com')) {
        providerCalls += 1;
        return jsonResponse({ error: 'rejected' }, 400);
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const res = responseRecorder();
    await callHandler(request({ to: '+12025550147', destinationCode: 'BD', minutes: 2 }), res);
    assert.equal(res.statusCode, 502);
    assert.match(res.body, /CALL_PROVIDER_REJECTED/);
    assert.equal(providerCalls, 1);
    assert.equal(settlements.length, 1);
    assert.equal(settlements[0].p_refund, true);
  });
});

test('duplicate checkout keys do not create another Stripe session', async () => {
  await withMockedEnvironment(async () => {
    let stripeCalls = 0;
    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes('/auth/v1/user')) return jsonResponse({ id: 'user-1' });
      if (target.includes('/rest/v1/rpc/chatpay_create_payment')) {
        return jsonResponse({ id: 'pay-1', status: 'pending', created: false, provider_session_id: 'cs_existing' });
      }
      if (target.includes('api.stripe.com')) stripeCalls += 1;
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const res = responseRecorder();
    await checkoutHandler(request({ kind: 'wallet_topup', amount: 50 }), res);
    assert.equal(res.statusCode, 409);
    assert.match(res.body, /PAYMENT_ALREADY_PROCESSED/);
    assert.equal(stripeCalls, 0);
  });
});

test('signed webhook settles valid events and rejects a bad signature without RPC', async () => {
  await withMockedEnvironment(async () => {
    const settlements = [];
    globalThis.fetch = async (url, options = {}) => {
      const target = String(url);
      if (target.includes('/rest/v1/rpc/chatpay_complete_payment')) {
        settlements.push(JSON.parse(options.body));
        return jsonResponse({});
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };
    const raw = Buffer.from(JSON.stringify({
      id: 'evt_test', type: 'checkout.session.completed',
      data: { object: { id: 'cs_test', payment_status: 'paid', payment_intent: 'pi_test' } },
    }));
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = crypto.createHmac('sha256', process.env.STRIPE_WEBHOOK_SECRET)
      .update(`${timestamp}.${raw.toString()}`).digest('hex');
    const validRes = responseRecorder();
    await webhookHandler(webhookRequest(raw, `t=${timestamp},v1=${signature}`), validRes);
    assert.equal(validRes.statusCode, 200);
    assert.equal(settlements.length, 1);
    assert.equal(settlements[0].p_status, 'succeeded');
    assert.equal(settlements[0].p_provider_session_id, 'cs_test');

    globalThis.fetch = async () => { throw new Error('Invalid signatures must not call Supabase'); };
    const invalidRes = responseRecorder();
    await webhookHandler(webhookRequest(raw, `t=${timestamp},v1=${'0'.repeat(64)}`), invalidRes);
    assert.equal(invalidRes.statusCode, 400);
    assert.match(invalidRes.body, /SIGNATURE_INVALID/);
    assert.equal(settlements.length, 1);
  });
});

function webhookRequest(raw, signature) {
  const req = Readable.from([raw]);
  req.method = 'POST';
  req.headers = { 'stripe-signature': signature };
  return req;
}
