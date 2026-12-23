// Gmail address versions, and the signed keys that open their inboxes.
// Gmail ignores dots in the name, and everything from a plus sign on.

import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

const HOUR = 3600000;
/** How long a visitor can read an address. */
export const LIFETIME_MS = 24 * HOUR;
/** How long before a dotted address may be given to somebody else. */
export const REST_MS = 14 * 24 * HOUR;

/** "Jane.Doe+x@Gmail.com" -> "janedoe", or '' if it is not a Gmail address. */
export function plainName(address) {
  const [name, domain, extra] = String(address).trim().toLowerCase().split('@');
  if (extra !== undefined || !/^(gmail|googlemail)\.com$/.test(domain || '')) return '';
  const plain = name.split('+')[0].replaceAll('.', '');
  return /^[a-z0-9]{6,30}$/.test(plain) ? plain : '';
}

function dotted(plain, dots) {
  const cuts = new Set();
  while (cuts.size < dots) cuts.add(1 + randomInt(plain.length - 1));
  return [...plain].map((c, i) => (cuts.has(i) ? `.${c}` : c)).join('');
}

function tagged(plain) {
  let tag = '';
  for (let i = 0; i < 9; i++) tag += 'abcdefghjkmnpqrstuvwxyz'[randomInt(23)];
  return `${plain}+${tag}`;
}

/**
 * A version nobody holds. Dots are accepted by more websites, but there are few
 * of them, so a tag takes over when most are resting.
 * @param {string} owner the mailbox's own address, which is never given out
 * @param {(address: string) => boolean} isTaken
 */
export function freeAddress(owner, isTaken) {
  const plain = plainName(owner);
  const own = owner.trim().toLowerCase().split('@')[0].split('+')[0];
  const most = Math.min(4, plain.length - 1);
  for (let i = 0; i < 60; i++) {
    const name = dotted(plain, Math.min(most, 1 + Math.floor(i / 10)));
    if (name !== own && !isTaken(`${name}@gmail.com`)) return `${name}@gmail.com`;
  }
  return `${tagged(plain)}@gmail.com`;
}

const sign = (secret, text) => createHmac('sha256', secret).update(`token ${text}`).digest('base64url');

/** The key proves which address was handed out, and when. Nothing is stored for it. */
export function makeKey(secret, address, from) {
  const text = Buffer.from(JSON.stringify([address, from])).toString('base64url');
  return `${text}.${sign(secret, text)}`;
}

/** @returns {{address: string, from: number, until: number} | null} */
export function readKey(secret, key) {
  const [text, mark, extra] = String(key).split('.');
  if (!text || !mark || extra !== undefined) return null;
  const expected = Buffer.from(sign(secret, text));
  const given = Buffer.from(mark);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  const [address, from] = JSON.parse(Buffer.from(text, 'base64url'));
  return { address, from, until: from + LIFETIME_MS };
}

/** Short one-way mark of a visitor's IP address, used only to count requests. */
export const visitorMark = (secret, ip) =>
  createHmac('sha256', secret).update(`visitor ${ip}`).digest('hex').slice(0, 12);

const ADDRESS = /[a-z0-9.+_-]+@(?:gmail|googlemail)\.com/g;

/**
 * Which addresses a message was sent to. Google writes the real one into its own
 * topmost "Received" line; To and Cc are only used when that is missing.
 * @param {string} headers raw header block
 */
export function recipients(headers) {
  const lines = headers.replace(/\r?\n[ \t]+/g, ' ').toLowerCase().split(/\r?\n/);
  for (const line of lines) {
    const match = /^received:.* by mx\.google\.com .* for <([^>]+)>/.exec(line);
    if (match) return [match[1].replace('@googlemail.com', '@gmail.com')];
  }
  return lines
    .filter((line) => /^(to|cc):/.test(line))
    .flatMap((line) => line.match(ADDRESS) || [])
    .map((address) => address.replace('@googlemail.com', '@gmail.com'));
}

/** Google's own mail can be about the mailbox itself, so visitors never see it. */
export const isFromGoogle = (address) => /@(?:[a-z0-9-]+\.)*google\.com$/i.test(address.trim());
