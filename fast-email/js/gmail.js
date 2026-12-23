// Spellings of one Gmail address that all reach the same inbox.
// Gmail ignores dots in the name, and everything from a plus sign on.

import { randomInt } from './mail.js';

/**
 * The domain is required: a bare name is easily a shortened one, which belongs to a stranger.
 * @returns {string} the name without dots or tag, or '' if this is not a full Gmail address
 */
export function gmailName(text) {
  const [name, domain = '', extra] = text.trim().toLowerCase().split('@');
  if (extra !== undefined || !/^(gmail|googlemail)\.com$/.test(domain)) return '';
  const plain = name.split('+')[0].replaceAll('.', '');
  return /^[a-z0-9]{5,30}$/.test(plain) ? plain : '';
}

const cleaned = (text) => text.trim().toLowerCase().split('@')[0].split('+')[0];

/** One or two dots in new places. `avoid` lists addresses that must not come back. */
export function dotted(name, avoid = []) {
  const taken = avoid.map(cleaned);
  for (;;) {
    const cuts = new Set([1 + randomInt(name.length - 1)]);
    if (name.length > 5 && randomInt(2)) cuts.add(1 + randomInt(name.length - 1));
    const spelling = [...name].map((c, i) => (cuts.has(i) ? `.${c}` : c)).join('');
    if (!taken.includes(spelling)) return `${spelling}@gmail.com`;
  }
}

export function tagged(name) {
  let tag = '';
  for (let i = 0; i < 5; i++) tag += 'abcdefghjkmnpqrstuvwxyz'[randomInt(23)];
  return `${name}+${tag}@gmail.com`;
}
