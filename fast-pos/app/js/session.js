import { db, all, shop, till } from './db.js';
import { fail } from './ui.js';
import { t, lang } from './i18n.js';

export const me = () => db.staff.get(sessionStorage.getItem('fp-user'));
export const signIn = id => sessionStorage.setItem('fp-user', id);
export const signOut = () => sessionStorage.removeItem('fp-user');
export const isAdmin = () => me()?.role === 'admin';
/** What a cashier may do. Accounts saved before permissions existed keep what the old shop-wide setting allowed. */
export const perms = u => {
  const d = shop()?.cashierDiscount === false ? 0 : 100;
  return { discount: d, price: !!d, refund: false, credit: true, allSales: false, stock: false, expenses: true, reports: false, ...u?.perms };
};
export const can = k => isAdmin() || !!perms(me())[k];
export const maxDiscount = () => (isAdmin() ? 100 : perms(me()).discount);
export const need = k => { if (!can(k)) fail(t('Your account cannot do this. Ask an admin.')); };
export const needAdmin = () => { if (!isAdmin()) fail(t('Only an admin can do this.')); };

export async function pinHash(pin, salt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}

export const register = () => all('registers').find(r => !r.closedAt && (r.till || 1) === till());
export const tax = () => { const s = shop(); return { on: s.vatOn, rate: s.vatRate, inclusive: s.vatInclusive }; };
export const cur = () => shop().currency;
export const pname = p => (lang() === 'ar' && p.nameAr) || p.name;
export const customerDue = id => all('sales').reduce((a, s) => a + (s.type === 'sale' && s.customerId === id ? s.due : 0), 0);
export const supplierDue = id => all('purchases').reduce((a, p) => a + (p.supplierId === id ? p.due || 0 : 0), 0);
export const METHODS = ['cash', 'card', 'stcpay', 'bank'];
export const methodName = m => ({ cash: t('Cash'), card: t('Card (mada)'), stcpay: t('STC Pay'), bank: t('Bank transfer') }[m] || m);
// Wrapped in direction isolates so the date keeps its order inside Arabic text.
export const when = ts => `\u2066${new Date(ts).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}\u2069`;
/** Puts the sizes and colours of one product together: [{ gid, name, rows }]. Products without variants come alone. */
export function grouped(list) {
  const out = [], by = new Map();
  for (const p of list) {
    if (!p.gid) { out.push({ gid: '', name: pname(p), rows: [p] }); continue; }
    let g = by.get(p.gid); if (!g) { g = { gid: p.gid, name: (lang() === 'ar' && p.baseAr) || p.base, rows: [] }; by.set(p.gid, g); out.push(g); }
    g.rows.push(p);
  }
  return out;
}
export const vlabel = p => [p.v?.colour, p.v?.size].filter(Boolean).join(' / ');
