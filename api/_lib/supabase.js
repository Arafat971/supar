'use strict';

const { ApiError, bearerToken, requiredEnv } = require('./http');

function supabaseUrl() {
  return requiredEnv('SUPABASE_URL').replace(/\/$/, '');
}

async function supabaseRequest(path, { method = 'GET', body, token, service = false } = {}) {
  const serviceKey = service ? requiredEnv('SUPABASE_SERVICE_ROLE_KEY') : requiredEnv('SUPABASE_ANON_KEY');
  const authorization = service ? serviceKey : token;
  if (!authorization) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to use live integrations.');
  let response;
  try {
    response = await fetch(`${supabaseUrl()}${path}`, {
      method,
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${authorization}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(502, 'SUPABASE_UNAVAILABLE', 'The account service is unavailable.');
  }
  if (!response.ok) {
    // The response body can contain database details; do not expose it to the browser.
    throw new ApiError(response.status === 401 || response.status === 403 ? 401 : 502, 'SUPABASE_REQUEST_FAILED', 'The account service rejected the request.');
  }
  if (response.status === 204) return null;
  return response.json();
}

async function requireUser(req) {
  const token = bearerToken(req);
  const user = await supabaseRequest('/auth/v1/user', { token });
  if (!user?.id || typeof user.id !== 'string') throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to use live integrations.');
  return user;
}

async function rpc(name, params) {
  if (!/^[a-z][a-z0-9_]*$/.test(name)) throw new Error('Invalid RPC name');
  return supabaseRequest(`/rest/v1/rpc/${name}`, { method: 'POST', service: true, body: params });
}

module.exports = { requireUser, rpc, supabaseRequest };
