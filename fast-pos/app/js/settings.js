import { db, all, commit, shop, uid, dump, replaceAll } from './db.js';
import { validVatNo, parseNum, dayKey } from './core.js';
import { html, icon, $, set, actions, forms, inputs, modal, field, check, fail, toast, table, saveFile, closeTop, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { me, needAdmin, pinHash, signOut, when } from './session.js';
import { shrink } from './stock.js';

let logo;
export function settings(el) {
  const s = shop(), b = db.meta.get('backup'); logo = s.logo || '';
  set(el, html`<div class="page narrow"><div class="head"><h1>${t('Settings')}</h1></div>
    <form data-form="shop"><section><h2>${t('Shop')}</h2>
      <div class="photo"><div id="logo">${logo ? html`<img src="${logo}" alt="">` : icon('image')}</div><div><label class="btn sm">${t('Choose logo')}<input type="file" accept="image/*" class="vh" data-change="logo"></label> <button type="button" class="link" data-act="nologo">${t('Remove')}</button></div></div>
      <div class="two">${field(t('Shop name'), 'name', s.name, { required: true, max: 80 })}${field(t('Arabic name'), 'nameAr', s.nameAr, { max: 80, attrs: 'dir="rtl" lang="ar"' })}</div>
      <div class="two">${field(t('Address'), 'address', s.address, { max: 160 })}${field(t('Phone'), 'phone', s.phone, { type: 'tel', max: 30 })}</div>
      ${field(t('Currency'), 'currency', s.currency, { required: true, max: 5 })}</section>
      <section><h2>${t('VAT')}</h2>${check(t('This shop is registered for VAT'), 'vatOn', s.vatOn, t('Leave this off if you have no VAT number. You may not charge VAT without one.'))}
      <div class="two">${field(t('VAT number'), 'vatNo', s.vatNo, { max: 15, attrs: 'inputmode="numeric"', hint: t('15 digits, starting and ending with 3.') })}${field(t('VAT rate %'), 'vatRate', s.vatRate, { num: true })}</div>
      ${check(t('Selling prices already include VAT'), 'vatInclusive', s.vatInclusive)}</section>
      <section><h2>${t('Receipt')}</h2><div class="two">${field(t('Paper'), 'paper', s.paper, { options: [['80', '80 mm'], ['58', '58 mm'], ['a4', 'A4']] })}${field(t('Message at the bottom'), 'footer', s.footer, { max: 160 })}</div>${check(t('Print automatically after each sale'), 'autoPrint', s.autoPrint)}</section>
      <section><h2>${t('Selling')}</h2>${check(t('Allow selling more than the stock'), 'oversell', s.oversell)}${check(t('Cashiers can change prices and give discounts'), 'cashierDiscount', s.cashierDiscount)}</section>
      <div class="acts"><button class="btn go">${t('Save settings')}</button></div></form>
    <section><h2>${t('Staff')}</h2>${table([[t('Name')], [t('Role')], ['']], all('staff').map(u => html`<tr><td dir="auto">${u.name}</td><td>${u.role === 'admin' ? t('Admin') : t('Cashier')}</td><td class="r"><button type="button" class="link" data-act="staff" data-id="${u.id}">${t('Edit')}</button></td></tr>`))}
      <p class="mut">${t('PINs keep staff on their own screens. They do not protect the data from someone with full access to this computer.')}</p><button type="button" class="btn" data-act="staff">${icon('plus')}${t('Add staff')}</button></section>
    <section><h2>${t('Data')}</h2><p>${t('Everything is stored in this browser on this device. It is not copied to a server. If the browser data is cleared, only a backup file can bring it back.')}</p>
      <p>${b ? t('Last backup: {x}', { x: when(b.ts) }) : html`<b class="bad">${t('No backup yet.')}</b>`}</p>
      <div class="row"><button type="button" class="btn go" data-act="backup">${icon('download')}${t('Download backup')}</button><label class="btn">${icon('upload')}${t('Restore backup')}<input type="file" accept=".json,application/json" class="vh" data-change="restore"></label><button type="button" class="btn stop" data-act="wipe">${icon('trash')}${t('Erase everything')}</button></div></section></div>`);
}
inputs.logo = async el => { if (!el.files[0]) return; try { logo = await shrink(el.files[0], 240); } catch { fail(t('That file is not a picture we can read.')); } set($('#logo'), html`<img src="${logo}" alt="">`); };
actions.nologo = () => { logo = ''; set($('#logo'), icon('image')); };
/** Shared by first-run setup and Settings. */
export function readShop(v, old) {
  const rate = parseNum(v.vatRate ?? '15'), vatNo = (v.vatNo || '').replace(/\s/g, '');
  if (!v.name.trim()) fail(t('Enter a name.'));
  if (v.vatOn && !validVatNo(vatNo)) fail(t('Check the VAT number: 15 digits, starting and ending with 3.'));
  if (Number.isNaN(rate) || rate < 0 || rate > 100) fail(t('Check the VAT rate.'));
  return { ...old, id: 'shop', name: v.name.trim(), nameAr: (v.nameAr || '').trim(), vatOn: !!v.vatOn, vatNo, vatRate: rate };
}
forms.shop = async v => {
  needAdmin();
  await commit({ meta: [{ ...readShop(v, shop()), logo, address: v.address.trim(), phone: v.phone.trim(), currency: v.currency.trim(), vatInclusive: !!v.vatInclusive, paper: v.paper, footer: v.footer.trim(), autoPrint: !!v.autoPrint, oversell: !!v.oversell, cashierDiscount: !!v.cashierDiscount }] });
  document.dispatchEvent(new Event('fp:refresh')); toast(t('Settings saved'));
};

actions.staff = el => {
  needAdmin(); const u = db.staff.get(el.dataset.id);
  modal(u ? t('Edit staff') : t('Add staff'), html`<form data-form="staff"><input type="hidden" name="id" value="${u?.id || ''}">${field(t('Name'), 'name', u?.name || '', { required: true, max: 40, autofocus: true })}
    ${field(t('Role'), 'role', u?.role || 'cashier', { options: [['cashier', t('Cashier')], ['admin', t('Admin')]], hint: t('Cashiers can sell and see their own sales. Admins can do everything.') })}
    ${field(u ? t('New PIN') : t('PIN'), 'pin', '', { type: 'password', required: !u, attrs: 'inputmode="numeric" minlength="4" maxlength="8"', hint: u ? t('Leave empty to keep the current PIN.') : t('4 to 8 digits.') })}
    <div class="acts">${u && u.id !== me().id ? html`<button type="button" class="btn stop" data-act="delStaff" data-id="${u.id}">${t('Remove')}</button>` : ''}<button class="btn go">${t('Save')}</button></div></form>`, { size: 'sm' });
};
export async function makeStaff(v, old) {
  const pin = String(v.pin || '');
  if (!v.name.trim()) fail(t('Enter a name.'));
  if ((pin || !old) && !/^\d{4,8}$/.test(pin)) fail(t('The PIN must be 4 to 8 digits.'));
  const salt = pin ? uid() : old.salt;
  return { id: old?.id || uid(), name: v.name.trim(), role: v.role, salt, pin: pin ? await pinHash(pin, salt) : old.pin };
}
const lastAdmin = id => !all('staff').some(u => u.role === 'admin' && u.id !== id);
forms.staff = async v => {
  needAdmin(); const old = db.staff.get(v.id);
  if (old?.role === 'admin' && v.role !== 'admin' && lastAdmin(old.id)) fail(t('Keep at least one admin.'));
  await commit({ staff: [await makeStaff(v, old)] }); closeTop(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Staff saved'));
};
actions.delStaff = async el => {
  needAdmin(); const u = db.staff.get(el.dataset.id); if (u.id === me().id || (u.role === 'admin' && lastAdmin(u.id))) return;
  if (!await confirmBox(t('Remove {x}?', { x: u.name }), t('Their past sales stay in the reports.'), t('Remove'))) return;
  await commit({}, { staff: [u.id] }); closeTop(); document.dispatchEvent(new Event('fp:refresh'));
};

actions.backup = async () => {
  needAdmin(); await commit({ meta: [{ id: 'backup', ts: Date.now() }] });
  saveFile(`fast-pos-backup-${dayKey(Date.now())}.json`, JSON.stringify(dump()), 'application/json');
  settings($('#main')); toast(t('Backup downloaded. Keep a copy off this device.'));
};
inputs.restore = async el => {
  const file = el.files[0]; if (!file) return; el.value = '';
  let b; try { b = JSON.parse(await file.text()); } catch { /* handled below */ }
  const d = b?.data;
  if (b?.app !== 'fast-pos' || b.version !== 1 || !d?.meta?.some(m => m.id === 'shop') || !d.staff?.some(u => u.role === 'admin')) fail(t('This is not a FAST POS backup file.'));
  if (!await confirmBox(t('Restore this backup?'), t('It has {a} products and {b} sales. Everything now on this device will be replaced.', { a: d.products?.length || 0, b: d.sales?.length || 0 }), t('Restore'))) return;
  await replaceAll(d); signOut(); localStorage.removeItem('fp-cart'); location.hash = ''; location.reload();
};
actions.wipe = async () => {
  needAdmin();
  if (!await confirmBox(t('Erase everything?'), t('All products, sales and customers on this device will be deleted. Download a backup first if you may need them.'), t('Erase everything'))) return;
  await replaceAll({}); signOut(); localStorage.removeItem('fp-cart'); location.hash = ''; location.reload();
};
