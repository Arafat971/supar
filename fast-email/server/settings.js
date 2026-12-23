import { plainName } from './addresses.js';

/**
 * Finds the mailbox settings by what they look like, because the names are easy
 * to mistype in Vercel. Only variables with "gmail" in the name are looked at.
 * An app password is always 16 letters, usually pasted in four groups.
 * @param {Record<string, string | undefined>} env
 */
export function readSettings(env) {
  const values = Object.entries(env)
    .filter(([name]) => /gmail/i.test(name))
    .sort(([a], [b]) => /^GMAIL_/.test(b) - /^GMAIL_/.test(a)) // the documented names go first
    .map(([, value]) => String(value || '').trim());
  return {
    user: values.find((value) => plainName(value)) || '',
    password: values.find((value) => /^[a-z]{16}$/i.test(value.replace(/\s/g, ''))) || '',
  };
}
