'use strict';

const {
  ApiError, handleError, idempotencyKey, isHttpsUrl, json, methodNotAllowed, readJson, requiredEnv,
} = require('../_lib/http');
const { requireUser, rpc } = require('../_lib/supabase');
const { callQuote, normalizePhone } = require('../_lib/rates');

async function settleCall(userId, key, providerCallSid, status, refund) {
  try {
    return await rpc('chatpay_settle_call', {
      p_user_id: userId,
      p_idempotency_key: key,
      p_provider_call_sid: providerCallSid || null,
      p_status: status,
      p_refund: Boolean(refund),
    });
  } catch (error) {
    console.error('[chatpay-api] call_settlement_failed', error?.code || error?.name || 'unknown');
    return null;
  }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return methodNotAllowed(req, res);
  let user;
  let key;
  let holdActive = false;
  let providerAttempted = false;
  let settlementFinished = false;
  try {
    user = await requireUser(req);
    const body = await readJson(req);
    key = idempotencyKey(req, body);
    const to = normalizePhone(body.to);
    const quote = callQuote(body.destinationCode, body.minutes);
    const from = normalizePhone(requiredEnv('TWILIO_FROM_NUMBER'));
    const twimlUrl = requiredEnv('TWILIO_TWIML_URL');
    if (!isHttpsUrl(twimlUrl)) throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'The call webhook URL is not configured securely.');
    const accountSid = requiredEnv('TWILIO_ACCOUNT_SID');
    const authToken = requiredEnv('TWILIO_AUTH_TOKEN');

    const authorization = await rpc('chatpay_authorize_call', {
      p_user_id: user.id,
      p_idempotency_key: key,
      p_to_e164: to,
      p_from_e164: from,
      p_amount_minor: quote.amountMinor,
    });

    // A repeated request with the same key must never create a second call.
    if (authorization?.provider_call_sid) {
      return json(res, 200, {
        callSid: authorization.provider_call_sid,
        status: authorization.status,
        balanceAfter: Number(authorization.balance_after_minor || 0) / 100,
        duplicate: true,
      });
    }
    if (!authorization?.call_id) throw new ApiError(502, 'CALL_AUTHORIZATION_FAILED', 'The wallet authorization could not be completed.');
    if (authorization.created === false) {
      throw new ApiError(409, 'CALL_ALREADY_PROCESSED', 'This call request has already been processed. Use a new request key for a new call.');
    }
    if (authorization.status && authorization.status !== 'authorized') {
      throw new ApiError(409, 'CALL_ALREADY_PROCESSED', 'This call request has already been processed. Use a new request key for a new call.');
    }
    holdActive = true;

    const form = new URLSearchParams({ To: to, From: from, Url: twimlUrl });
    let providerResponse;
    providerAttempted = true;
    try {
      providerResponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Calls.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
    } catch {
      // A network failure is ambiguous: do not refund automatically while the provider
      // might have accepted the call. The record is flagged for reconciliation.
      await settleCall(user.id, key, null, 'failed', false);
      settlementFinished = true;
      holdActive = false;
      throw new ApiError(502, 'CALL_PROVIDER_UNAVAILABLE', 'The call provider could not be reached. Contact support before retrying.');
    }

    if (!providerResponse.ok) {
      const refund = await settleCall(user.id, key, null, 'failed', true);
      settlementFinished = true;
      holdActive = false;
      if (!refund) throw new ApiError(502, 'REFUND_RECONCILIATION_REQUIRED', 'The call provider rejected the request, but the refund could not be confirmed. Contact support before retrying.');
      throw new ApiError(502, 'CALL_PROVIDER_REJECTED', 'The call provider rejected the request. Your wallet authorization was refunded.');
    }

    let call;
    try {
      call = await providerResponse.json();
    } catch {
      await settleCall(user.id, key, null, 'failed', false);
      settlementFinished = true;
      holdActive = false;
      throw new ApiError(502, 'CALL_PROVIDER_RESPONSE_INVALID', 'The call provider returned an invalid response.');
    }
    if (!call?.sid) {
      await settleCall(user.id, key, null, 'failed', false);
      settlementFinished = true;
      holdActive = false;
      throw new ApiError(502, 'CALL_PROVIDER_RESPONSE_INVALID', 'The call provider returned an invalid response.');
    }
    const settlement = await settleCall(user.id, key, call.sid, 'queued', false);
    settlementFinished = true;
    holdActive = false;
    if (!settlement) throw new ApiError(502, 'CALL_SETTLEMENT_FAILED', 'The call was accepted, but its status could not be saved. Contact support before placing another call.');
    json(res, 201, {
      callSid: call.sid,
      status: call.status || 'queued',
      balanceAfter: Number(settlement?.balance_after_minor ?? authorization.balance_after_minor ?? 0) / 100,
    });
  } catch (error) {
    // Only release a hold when no provider request was attempted. Once Twilio has
    // been contacted, an ambiguous outcome must be reconciled rather than auto-refunded.
    if (holdActive && !providerAttempted && !settlementFinished) {
      await settleCall(user.id, key, null, 'failed', true);
    }
    handleError(res, error);
  }
};
