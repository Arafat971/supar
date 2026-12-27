'use strict';

class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(res, status, payload) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function methodNotAllowed(req, res, allowed = ['POST']) {
  res.setHeader('Allow', allowed.join(', '));
  json(res, 405, { error: { code: 'METHOD_NOT_ALLOWED', message: 'Method not allowed.' } });
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new ApiError(503, 'SERVICE_NOT_CONFIGURED', 'This live integration is not configured yet.');
  return value;
}

function optionalEnv(name) {
  return Boolean(process.env[name]);
}

async function readJson(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  let raw = req.body;
  if (raw === undefined || raw === null) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 16_384) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large.');
      chunks.push(chunk);
    }
    raw = Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('object required');
    return parsed;
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'Request body must be a JSON object.');
  }
}

function bearerToken(req) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new ApiError(401, 'AUTH_REQUIRED', 'Sign in to use live integrations.');
  return match[1].trim();
}

function idempotencyKey(req, body = {}) {
  const value = String(req.headers['idempotency-key'] || body.idempotencyKey || '').trim();
  if (!/^[A-Za-z0-9_-]{8,128}$/.test(value)) {
    throw new ApiError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A unique Idempotency-Key header is required.');
  }
  return value;
}

function handleError(res, error) {
  if (error instanceof ApiError) {
    json(res, error.status, { error: { code: error.code, message: error.message } });
    return;
  }
  // Do not log request bodies, provider responses, tokens or other secrets.
  console.error('[chatpay-api] internal_error', error?.code || error?.name || 'unknown');
  json(res, 500, { error: { code: 'INTERNAL_ERROR', message: 'The request could not be completed.' } });
}

function isHttpsUrl(value) {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

module.exports = {
  ApiError,
  handleError,
  idempotencyKey,
  isHttpsUrl,
  json,
  methodNotAllowed,
  optionalEnv,
  readJson,
  requiredEnv,
  bearerToken,
};
