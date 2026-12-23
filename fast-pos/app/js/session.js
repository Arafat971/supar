import { db, all, shop } from './db.js';
import { fail } from './ui.js';
import { t, lang } from './i18n.js';

export const me = () => db.staff.get(sessionStorage.getItem('fp-user'));
export const signIn = id => sessionStorage.setItem('fp-user', id);
export const signOut = () => sessionStorage.removeItem('fp-user');
export const isAdmin = () => me()?.role === 'admin';
export const needAdmin = () => { if (!isAdmin()) fail(t('Only an admin can do this.')); };

export async function pinHash(pin, salt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

export const register = () => all('registers').find(r => !r.closedAt);
export const tax = () => { const s = shop(); return { on: s.vatOn, rate: s.vatRate, inclusive: s.vatInclusive }; };
export const cur = () => shop().currency;
export const pname = p => (lang() === 'ar' && p.nameAr) || p.name;
export const customerDue = id => all('sales').reduce((a, s) => a + (s.type === 'sale' && s.customerId === id ? s.due : 0), 0);
export const METHODS = ['cash', 'card', 'stcpay', 'bank'];
export const methodName = m => ({ cash: t('Cash'), card: t('Card (mada)'), stcpay: t('STC Pay'), bank: t('Bank transfer') }[m] || m);
// Wrapped in direction isolates so the date keeps its order inside Arabic text.
export const when = ts => `\u2066${new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}\u2069`;
