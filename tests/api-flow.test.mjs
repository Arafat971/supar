import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const callHandler = require('../api/calls/create.js');
const checkoutHandler = require('../api/payments/create-checkout.js');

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
