'use strict';

const { json, methodNotAllowed, optionalEnv } = require('./_lib/http');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return methodNotAllowed(req, res, ['GET']);
  const supabase = optionalEnv('SUPABASE_URL') && optionalEnv('SUPABASE_ANON_KEY') && optionalEnv('SUPABASE_SERVICE_ROLE_KEY');
  const twilio = optionalEnv('TWILIO_ACCOUNT_SID') && optionalEnv('TWILIO_AUTH_TOKEN') && optionalEnv('TWILIO_FROM_NUMBER') && optionalEnv('TWILIO_TWIML_URL');
  const stripe = optionalEnv('STRIPE_SECRET_KEY') && optionalEnv('STRIPE_WEBHOOK_SECRET') && optionalEnv('APP_ORIGIN');
  json(res, 200, {
    ok: true,
    mode: supabase && (twilio || stripe) ? 'live-configured' : 'demo',
    services: { supabase, twilio, stripe },
  });
};
