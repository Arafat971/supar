// Talks to the online database (Supabase) without a library: email sign-in and the functions of db/schema.sql.
import { CLOUD } from './config.js';
import { fail, UserError } from './ui.js';
import { t } from './i18n.js';

export const configured = () => !!CLOUD.url;
/** The signed-in shop owner. Kept only while the page is open: a till works with its own key, not with this. */
export const session = { token: '', email: '' };

export class ServerError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }
async function call(path, body, { method = 'POST', auth = true } = {}) {
  const r = await fetch(CLOUD.url + path, { method, headers: { apikey: CLOUD.key, 'content-type': 'application/json', ...(auth && session.token ? { authorization: `Bearer ${session.token}` } : {}) }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
  const text = await r.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
  if (!r.ok) throw new ServerError(j?.error_code || j?.message || j?.msg || String(r.status), r.status);
  return j;
}
/** Calls a function of the database. Till calls carry their own key and no sign-in. */
export const rpc = (name, args = {}, o) => call(`/rest/v1/rpc/${name}`, args, o);

const SAY = c => ({
  invalid_credentials: t('Wrong email or password.'), user_already_exists: t('This email already has an account. Sign in.'), email_exists: t('This email already has an account. Sign in.'),
  weak_password: t('Choose a stronger password.'), email_not_confirmed: t('Open the link in the email we sent you, then sign in.'), over_email_send_rate_limit: t('Too many emails were sent. Try again in an hour.'), over_request_rate_limit: t('Too many tries. Wait a few minutes.'),
  email_address_invalid: t('Check the email address.'), validation_failed: t('Check the email address.'), not_admin: t('This account is not the admin of FAST POS.'), too_many_shops: t('One account can have at most 10 shops.'), same_password: t('Choose a password that is different from the old one.'),
  signup_disabled: t('New accounts are closed at the moment.'),
}[c]);
/** Turns a failure into a message for the person at the screen. */
export async function ask(f) {
  try { return await f(); } catch (e) {
    if (e instanceof ServerError) { console.warn(e.code); if (e.status === 401 || e.code === 'sign_in') { session.token = ''; fail(t('Your sign-in has ended. Sign in again.')); } fail(SAY(e.code) || t('The server did not accept this. Try again.')); }
    if (e instanceof UserError) throw e;
    console.warn(e); fail(t('The server could not be reached. Check the internet and try again.'));
  }
}
const home = () => encodeURIComponent(location.origin + location.pathname);
const keep = r => { session.token = r.access_token; session.email = r.user?.email || ''; };
export const signInEmail = (email, password) => ask(async () => keep(await call('/auth/v1/token?grant_type=password', { email, password }, { auth: false })));
/** Returns false when the address must first be confirmed from an email. */
export const signUp = (email, password) => ask(async () => { const r = await call(`/auth/v1/signup?redirect_to=${home()}`, { email, password }, { auth: false }); if (!r.access_token) return false; keep(r); return true; });
export const forgot = email => ask(() => call(`/auth/v1/recover?redirect_to=${home()}`, { email }, { auth: false }));
export const newPassword = password => ask(() => call('/auth/v1/user', { password }, { method: 'PUT' }));
/** Links in emails come back with the sign-in in the address. Returns 'recovery', 'signup', 'error' or ''. */
export function fromLink() {
  const p = new URLSearchParams(location.hash.slice(1)); if (!p.has('access_token') && !p.has('error_code')) return '';
  history.replaceState(null, '', location.pathname);
  if (p.has('error_code')) return 'error';
  session.token = p.get('access_token'); return p.get('type') || 'signup';
}
