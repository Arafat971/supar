'use strict';

const { ApiError } = require('./http');

// Server-side rates are authoritative. Never accept a price or balance from the browser.
const RATES = Object.freeze({
  GB: 0.12, IN: 0.03, BD: 0.02, PK: 0.04, PH: 0.05, SA: 0.08,
  AE: 0.09, US: 0.11, CA: 0.10, NG: 0.07, EG: 0.06, CN: 0.13,
});

function normalizePhone(value) {
  const phone = String(value || '').replace(/[\s()-]/g, '');
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    throw new ApiError(400, 'INVALID_PHONE', 'Enter a valid international phone number in E.164 format.');
  }
  return phone;
}

function callQuote(destinationCode, minutes) {
  const code = String(destinationCode || '').toUpperCase();
  const rate = RATES[code];
  const duration = Number(minutes);
  if (!rate) throw new ApiError(400, 'INVALID_DESTINATION', 'Choose a supported destination.');
  if (!Number.isInteger(duration) || duration < 1 || duration > 600) {
    throw new ApiError(400, 'INVALID_DURATION', 'Call duration must be a whole number from 1 to 600 minutes.');
  }
  return { code, minutes: duration, amountMinor: Math.max(1, Math.ceil(rate * duration * 100)) };
}

module.exports = { RATES, callQuote, normalizePhone };
