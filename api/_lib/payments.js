'use strict';

const { ApiError } = require('./http');

const PACKAGES = Object.freeze({
  starter: { name: 'CHAT -Pay Starter', amountMinor: 900 },
  global: { name: 'CHAT -Pay Global Explorer', amountMinor: 1900 },
  business: { name: 'CHAT -Pay Business', amountMinor: 4900 },
});

function paymentQuote(body) {
  const kind = String(body.kind || '');
  if (kind === 'package') {
    const product = PACKAGES[String(body.packageId || '')];
    if (!product) throw new ApiError(400, 'INVALID_PACKAGE', 'Choose a supported package.');
    return { kind, ...product, currency: 'usd' };
  }
  if (kind !== 'wallet_topup') throw new ApiError(400, 'INVALID_PAYMENT_KIND', 'Choose a wallet top-up or package.');
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount < 1 || amount > 1000) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Top-up amount must be between $1 and $1,000.');
  }
  const amountMinor = Math.round(amount * 100);
  if (amountMinor < 100 || amountMinor > 100000 || Math.abs(amount * 100 - amountMinor) > 0.001) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Enter an amount with no more than two decimal places.');
  }
  return { kind, name: 'CHAT -Pay wallet top-up', amountMinor, currency: 'usd' };
}

function stripeForm(fields) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) params.append(key, String(value));
  }
  return params.toString();
}

module.exports = { PACKAGES, paymentQuote, stripeForm };
