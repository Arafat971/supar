'use strict';

const {
  ApiError, handleError, idempotencyKey, isHttpsUrl, json, methodNotAllowed, readJson, requiredEnv,
} = require('../_lib/http');
const { requireUser, rpc } = require('../_lib/supabase');
const { paymentQuote, stripeForm } = require('../_lib/payments');

async function failPayment(paymentId, reason) {
  try {
    await rpc('chatpay_fail_payment', { p_payment_id: paymentId, p_reason: String(reason || '').slice(0, 200) });
  } catch (error) {
    console.error('[chatpay-api] payment_failure_record_failed', error?.code || error?.name || 'unknown');
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(req, res);
  let payment;
  let stripeAttempted = false;
  try {
    const user = await requireUser(req);
    const body = await readJson(req);
    const key = idempotencyKey(req, body);
    const quote = paymentQuote(body);
    const appOrigin = new URL(requiredEnv('APP_ORIGIN'));
    if (appOrigin.protocol !== 'https:') throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'APP_ORIGIN must be an HTTPS origin.');
    const stripeKey = requiredEnv('STRIPE_SECRET_KEY');

    payment = await rpc('chatpay_create_payment', {
      p_user_id: user.id,
      p_idempotency_key: key,
      p_kind: quote.kind,
      p_amount_minor: quote.amountMinor,
      p_currency: quote.currency,
    });
    if (!payment?.id) throw new ApiError(502, 'PAYMENT_RECORD_FAILED', 'The payment could not be initialized.');
    if (payment.created === false) {
      throw new ApiError(409, 'PAYMENT_ALREADY_PROCESSED', 'This payment request has already been processed. Use a new request key for a new payment.');
    }
    if (payment.provider_session_id || payment.status !== 'pending') {
      throw new ApiError(409, 'PAYMENT_ALREADY_PROCESSED', 'This payment request has already been processed. Use a new request key for a new payment.');
    }

    const successUrl = `${appOrigin.origin}/#/wallet?payment=success&session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${appOrigin.origin}/#/add-money?payment=cancelled`;
    const fields = {
      'mode': 'payment',
      'success_url': successUrl,
      'cancel_url': cancelUrl,
      'client_reference_id': user.id,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': quote.currency,
      'line_items[0][price_data][unit_amount]': quote.amountMinor,
      'line_items[0][price_data][product_data][name]': quote.name,
      'metadata[chatpay_payment_id]': payment.id,
      'metadata[chatpay_idempotency_key]': key,
      'payment_intent_data[metadata][chatpay_payment_id]': payment.id,
      'payment_intent_data[metadata][chatpay_idempotency_key]': key,
    };
    if (user.email) fields.customer_email = user.email;
    const form = stripeForm(fields).replaceAll('%7BCHECKOUT_SESSION_ID%7D', '{CHECKOUT_SESSION_ID}');

    let stripeResponse;
    stripeAttempted = true;
    try {
      stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form,
      });
    } catch {
      throw new ApiError(502, 'PAYMENT_PROVIDER_UNAVAILABLE', 'The payment provider could not be reached. No checkout URL was issued.');
    }
    if (!stripeResponse.ok) {
      await failPayment(payment.id, 'stripe_checkout_rejected');
      throw new ApiError(502, 'PAYMENT_PROVIDER_REJECTED', 'The payment provider rejected the checkout request.');
    }
    const session = await stripeResponse.json();
    if (!session?.id || !isHttpsUrl(session.url)) {
      throw new ApiError(502, 'PAYMENT_PROVIDER_RESPONSE_INVALID', 'The payment provider returned an invalid checkout response.');
    }
    await rpc('chatpay_attach_payment', {
      p_payment_id: payment.id,
      p_provider_session_id: session.id,
    });
    json(res, 201, { url: session.url, paymentId: payment.id });
  } catch (error) {
    // Before Stripe is contacted, a pending row is safe to close. After contact,
    // leave reconciliation to the signed webhook instead of guessing payment state.
    if (payment?.id && payment.created === true && !stripeAttempted) await failPayment(payment.id, 'checkout_initialization_failed');
    handleError(res, error);
  }
};
