// Talks to the online database: one POST for each function of server/cloud.mjs.
import { CLOUD } from './config.js';
import { fail, UserError } from './ui.js';
import { t } from './i18n.js';

export const configured = () => !!CLOUD.url;
/** The signed-in shop owner. Kept only while the page is open: a till works with its own key, not with this. */
export const session = { token: '', email: '' };

export class ServerError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
export async function rpc(name, args = {}, { auth = true } = {}) {
  const r = await fetch(`${CLOUD.url}/${name}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(auth && session.token ? { authorization: `Bearer ${session.token}` } : {}) }, body: JSON.stringify(args), signal: AbortSignal.timeout(30000) });
  let j = null; try { j = JSON.parse(await r.text()); } catch { /* not JSON */ }
  if (!r.ok || !j) throw new ServerError(j?.error || 'server', r.status);
  return j;
}

const SAY = c => ({
  wrong_login: t('Wrong email or password.'), email_taken: t('This email already has an account. Sign in.'), bad_email: t('Check the email address.'), slow_down: t('Too many tries. Wait a few minutes.'),
  not_admin: t('This account is not the admin of FAST POS.'), too_many_shops: t('One account can have at most 10 shops.'),
}[c]);
/** Turns a failure into a message for the person at the screen. */
export async function ask(f) {
  try { return await f(); } catch (e) {
    if (e instanceof ServerError) { console.warn(e.code); if (e.code === 'sign_in') { session.token = ''; fail(t('Your sign-in has ended. Sign in again.')); } fail(SAY(e.code) || t('The server did not accept this. Try again.')); }
    if (e instanceof UserError) throw e;
    console.warn(e); fail(t('The server could not be reached. Check the internet and try again.'));
  }
}
/** What the server gets instead of the password. The slow part runs here, so a stolen database is of little use and the free server plan has little to do. */
export async function proof(email, password) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: new TextEncoder().encode(`FAST POS ${email}`) }, k, 256);
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const enter = name => (email, password) => ask(async () => Object.assign(session, await rpc(name, { email, proof: await proof(email, password) }, { auth: false })));
export const signInEmail = enter('sign_in'), signUp = enter('sign_up');
export const newPassword = password => ask(async () => rpc('set_password', { proof: await proof(session.email, password) }));
