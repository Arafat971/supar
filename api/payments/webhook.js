'use strict';

const crypto = require('node:crypto');
const { ApiError, handleError, json, methodNotAllowed, requiredEnv } = require('../_lib/http');
const { rpc } = require('../_lib/supabase');

async function rawBody(req) {
  // Do not access req.body here: Vercel's lazy getter parses JSON and can consume
  // the stream before Stripe's signature is verified. Only use an own data property
  // when a host explicitly supplied a Buffer/string; otherwise read the raw stream.
  const descriptor = Object.getOwnPropertyDescriptor(req, 'body');
  if (descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value')) {
    const body = descriptor.value;
    if (Buffer.isBuffer(body)) return body;
    if (typeof body === 'string') return Buffer.from(body, 'utf8');
    if (body && typeof body === 'object') {
      throw new ApiError(400, 'RAW_BODY_REQUIRED', 'The webhook raw body is required for signature verification.');
    }
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 65_536) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Webhook payload is too large.');
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  if (!chunks.length) throw new ApiError(400, 'RAW_BODY_REQUIRED', 'The webhook raw body stream was empty.');
  return Buffer.concat(chunks);
}

function verifySignature(raw, header, secret) {
  if (!header) throw new ApiError(400, 'SIGNATURE_REQUIRED', 'Stripe signature is missing.');
  const parts = String(header).split(',').map((part) => part.trim());
  const timestamp = parts.find((part) => part.startsWith('t='))?.slice(2);
  const signatures = parts.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) throw new ApiError(400, 'SIGNATURE_INVALID', 'Stripe signature is invalid.');
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) throw new ApiError(400, 'SIGNATURE_EXPIRED', 'Stripe signature timestamp is outside the allowed tolerance.');
  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${raw.toString('utf8')}`, 'utf8').digest('hex');
  const valid = signatures.some((signature) => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    return crypto.timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  });
  if (!valid) throw new ApiError(400, 'SIGNATURE_INVALID', 'Stripe signature verification failed.');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(req, res);
  try {
    const raw = await rawBody(req);
    verifySignature(raw, req.headers['stripe-signature'], requiredEnv('STRIPE_WEBHOOK_SECRET'));
    let event;
    try {
      event = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new ApiError(400, 'INVALID_JSON', 'Webhook payload is not valid JSON.');
    }
    const type = event?.type;
    const session = event?.data?.object;
    if (!session?.id || !type?.startsWith('checkout.session.')) return json(res, 200, { received: true, ignored: true });

    let status = 'processing';
    if (type === 'checkout.session.async_payment_succeeded' || (type === 'checkout.session.completed' && session.payment_status === 'paid')) status = 'succeeded';
    if (type === 'checkout.session.expired' || type === 'checkout.session.async_payment_failed') status = 'failed';
    const paymentIntent = typeof session.payment_intent === 'string' ? session.payment_intent : session.payment_intent?.id || null;
    await rpc('chatpay_complete_payment', {
      p_provider_session_id: session.id,
      p_provider_payment_intent_id: paymentIntent,
      p_status: status,
    });
    json(res, 200, { received: true });
  } catch (error) {
    handleError(res, error);
  }
};

module.exports.verifySignature = verifySignature;
module.exports.rawBody = rawBody;
