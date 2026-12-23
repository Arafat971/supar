// ZATCA phase 2 in the app: connecting this till, signing each document as it is made, and sending it.
import { db, all, commit, shop, uid, till, exclusive, readDoc } from './db.js';
import { validVatNo, dayKey } from './core.js';
import { html, icon, $, actions, forms, modal, field, fail, toast, closeAll, closeTop, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { needAdmin, tax, when } from './session.js';
import * as z from './zatca.js';

const HOUR = 36e5, SANDBOX_VAT = '399999999900003';
const dev = () => db.device.get('zatca');
/** True when this till signs e-invoices. */
export const ready = () => !!dev()?.token && tax().on;
const refresh = () => document.dispatchEvent(new Event('fp:refresh'));

/* ---------- buyer details for a tax invoice between businesses ---------- */
const PARTS = () => [['street', t('Street')], ['building', t('Building number')], ['district', t('District')], ['city', t('City')], ['postal', t('Postal code')]];
export const addressFields = c => html`<div class="two">${PARTS().map(([k, l]) => field(l, k, c?.[k] || '', { max: 60, attrs: k === 'building' || k === 'postal' ? 'inputmode="numeric"' : '' }))}</div>`;
export function checkBuyer(c) {
  if (!validVatNo(c.vatNo)) fail(t('Check the VAT number of {x}: 15 digits, starting and ending with 3.', { x: c.name }));
  if (PARTS().some(([k]) => !c[k])) fail(t('ZATCA needs the full address of {x}. Open the customer and fill it in.', { x: c.name }));
  if (!/^\d{4}$/.test(c.building) || !/^\d{5}$/.test(c.postal)) fail(t('The building number has 4 digits and the postal code 5.'));
}

/* ---------- signing ---------- */
function seal(doc, kind, standard) {
  const d = dev(), c = db.customers.get(doc.customerId);
  if (d.seller.vatNo !== shop().vatNo) fail(t('The VAT number of the shop has changed. Connect this till to ZATCA again.'));
  if (d.until < Date.now()) fail(t('The ZATCA certificate of this till has ended. Connect it again in Settings.'));
  const bad = doc.lines.find(l => l.zero && !z.VATEX[l.vatex]); if (bad) fail(t('Choose the reason for zero VAT of {x} in Products.', { x: bad.name }));
  if (standard) checkBuyer(c);
  const uuid = uid(), icv = d.icv + 1, s = z.sign(z.fromDoc(doc, { uuid, icv, pih: d.pih, seller: d.seller, standard, buyer: standard ? c : c ? { name: c.name } : null }), d.key, d.token);
  const st = standard ? 'pending' : 'queued';
  return { doc: { ...doc, z: { uuid, icv, unit: d.unit, qr: s.qr, std: standard, status: st } },
    puts: { device: [{ ...d, icv, pih: s.hash }], zdocs: [{ id: uuid, doc: doc.id, kind, no: doc.no, icv, unit: d.unit, ts: doc.ts, std: standard, hash: s.hash, xml: s.xml, status: st }] } };
}
export const signSale = doc => (ready() ? seal(doc, 'sales', validVatNo(db.customers.get(doc.customerId)?.vatNo)) : { doc, puts: {} });
export const signReturn = (doc, sale) => (ready() && doc.vatNo ? seal(doc, 'returns', sale.z ? sale.z.std : validVatNo(db.customers.get(doc.customerId)?.vatNo)) : { doc, puts: {} });

/* ---------- sending ---------- */
const mine = () => { const u = dev()?.unit; return u ? [...all('sales'), ...all('returns')].filter(d => d.z?.unit === u) : []; };
const waiting = () => mine().filter(d => d.z.status === 'queued' || d.z.status === 'pending').sort((a, b) => a.z.icv - b.z.icv);
export const pendingCount = () => waiting().length;
const rowOf = id => db.sales.get(id) || db.returns.get(id);
const kindOf = d => (d.saleId ? 'returns' : 'sales');
async function call(b) {
  const r = await fetch('../api/zatca/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  if (!r.ok) throw new Error(`proxy ${r.status}`);
  return r.json();
}
const messages = b => { const v = b?.validationResults, l = [...(v?.errorMessages || []), ...(Array.isArray(b?.errors) ? b.errors : [])].map(m => m?.message || m?.code || String(m)); return l.length ? l.slice(0, 5) : b?.message ? [String(b.message).slice(0, 300)] : []; };

async function send(d) {
  const v = dev(), file = await readDoc(d.z.uuid); if (!file) return false;
  const body = { env: v.env, step: d.z.std ? 'clear' : 'report', token: v.token, secret: v.secret, hash: file.hash, uuid: file.id, xml: z.b64(file.xml) };
  let r = await call(body); if (r.status === 303) r = await call({ ...body, step: 'report' }); // ZATCA has switched clearance off: the invoice is reported instead
  const b = r.body || {}, now = rowOf(d.id), up = { ...now.z }, f = { ...file, at: Date.now() };
  if (r.status === 200 || r.status === 202 || r.status === 208 || r.status === 409) {
    up.status = f.status = d.z.std ? 'cleared' : 'reported'; delete up.msgs;
    if (b.clearedInvoice) { f.xml = new TextDecoder().decode(z.unb64(b.clearedInvoice)); up.qr = z.qrOf(f.xml) || up.qr; }
    const w = (b.validationResults?.warningMessages || []).map(m => m.message); if (w.length) f.warnings = w;
  } else if (r.status === 400) { up.status = f.status = 'rejected'; up.msgs = messages(b); }
  else if (r.status === 401 || r.status === 403) { await commit({ device: [{ ...dev(), problem: 'auth' }] }); return false; }
  else throw new Error(`zatca ${r.status}`);
  await commit({ [kindOf(now)]: [{ ...now, z: up }], zdocs: [f], ...(dev().problem ? { device: [{ ...dev(), problem: '' }] } : {}) });
  return true;
}
let fails = 0, next = 0;
/** Sends everything that is waiting. With an id, sends that document first and returns it as it is afterwards. */
export async function sendNow(id) {
  if (!dev()?.token) return id && rowOf(id);
  const box = id && !$('.receipt') ? modal(t('ZATCA'), html`<p role="status">${t('Asking ZATCA to approve the tax invoice…')}</p>`, { size: 'sm' }) : null;
  const run = async () => {
    try {
      if (id) { const d = rowOf(id); if (['queued', 'pending'].includes(d.z?.status)) await send(d); return; }
      for (const d of waiting()) { const x = rowOf(d.id); if (['queued', 'pending'].includes(x?.z.status) && !await send(x)) break; }
      fails = 0; next = 0;
    } catch (e) { console.info('ZATCA:', e.message); if (!id) { fails++; next = Date.now() + Math.min(15, 2 ** fails) * 6e4; } }
  };
  try { await (navigator.locks ? navigator.locks.request('fp-zatca', run) : run()); } finally { box?.close(); }
  document.dispatchEvent(new Event('fp:notice'));
  return id && rowOf(id);
}
export function start() {
  setInterval(() => { if (navigator.onLine && Date.now() >= next && waiting().length) sendNow(); }, 30000);
  addEventListener('online', () => { next = 0; sendNow(); });
  if (dev()) sendNow();
}
actions.zsend = async el => {
  const d = rowOf(el.dataset.id);
  if (!ready()) fail(t('This till is not connected to ZATCA.'));
  if (d.z.unit !== dev().unit) fail(t('This document belongs to another till. Send it from there.'));
  // A rejected document was never issued: it is signed again as a new one, with the customer details as they are now.
  if (d.z.status === 'rejected') await exclusive(async () => { const { z: old, ...bare } = rowOf(d.id), e = seal(bare, kindOf(d), old.std); await commit({ [kindOf(d)]: [e.doc], ...e.puts }); });
  closeAll(); const out = await sendNow(d.id); refresh();
  if (['reported', 'cleared'].includes(out.z.status)) toast(t('ZATCA has accepted {no}', { no: out.no }));
  else if (out.z.status === 'rejected') modal(t('ZATCA did not accept {no}', { no: out.no }), html`<ul class="how">${(out.z.msgs || []).map(m => html`<li dir="auto">${m}</li>`)}</ul>`, { size: 'sm' });
  else toast(t('ZATCA could not be reached. It will be sent again by itself.'), 'bad');
};
const NAME = s => ({ queued: t('Waiting for ZATCA'), pending: t('Waiting for ZATCA'), reported: t('Sent to ZATCA'), cleared: t('Approved by ZATCA'), rejected: t('Refused by ZATCA') }[s]);
export const statusTag = d => (d.z && d.z.status !== 'reported' && d.z.status !== 'cleared' ? html` <span class="tag ${d.z.status === 'rejected' ? 'bad' : ''}">${NAME(d.z.status)}</span>` : '');

/** The most urgent thing to say about ZATCA, or ''. */
export function notice() {
  const d = dev(); if (!d?.token || !tax().on) return '';
  const l = waiting(), r = mine().filter(x => x.z.status === 'rejected').length;
  if (d.problem === 'auth') return t('ZATCA no longer accepts this till. Connect it again in Settings.');
  if (r) return t('ZATCA refused {n} documents. Open them in Sales to see why.', { n: r });
  if (l.some(x => Date.now() - x.ts > 18 * HOUR)) return t('{n} invoices have not reached ZATCA. They must be sent within 24 hours: check the internet.', { n: l.length });
  if (d.until - Date.now() < 30 * 24 * HOUR) return t('The ZATCA certificate of this till ends on {x}. Connect it again in Settings.', { x: dayKey(d.until) });
  return '';
}

/* ---------- connecting ---------- */
const ENV = () => ({ sandbox: t('Practice (ZATCA sandbox)'), simulation: t('Test (simulation portal)'), production: t('Real invoices') });
export function section() {
  const d = dev();
  if (!tax().on) return '';
  return html`<section><h2>${t('ZATCA e-invoicing')}</h2>${d?.token ? html`<dl class="sum"><div><dt>${t('Status')}</dt><dd>${d.problem ? html`<b class="bad">${t('Needs to be connected again')}</b>` : t('Connected')}</dd></div><div><dt>${t('Used for')}</dt><dd>${ENV()[d.env]}</dd></div><div><dt>${t('Documents signed')}</dt><dd>${d.icv}</dd></div>
      <div><dt>${t('Waiting to be sent')}</dt><dd>${waiting().length}</dd></div><div><dt>${t('Certificate ends')}</dt><dd>${when(d.until)}</dd></div></dl>`
    : html`<p>${t('Phase 2 sends every invoice to ZATCA. You need it from the date in the notice ZATCA sent to your shop.')}</p>`}
    <div class="row">${d?.token ? html`<button type="button" class="btn" data-act="zflush">${icon('send')}${t('Send now')}</button><button type="button" class="btn" data-act="zconnect">${icon('shield')}${t('Connect again')}</button><button type="button" class="btn stop" data-act="zoff">${t('Disconnect')}</button>` : html`<button type="button" class="btn go" data-act="zconnect">${icon('shield')}${t('Connect this till to ZATCA')}</button>`}</div></section>`;
}
actions.zflush = async () => { next = 0; await sendNow(); refresh(); toast(waiting().length ? t('ZATCA could not be reached. It will be sent again by itself.') : t('Nothing is waiting.')); };
const idle = () => { if (waiting().length) fail(t('{n} documents are still waiting for ZATCA. Send them first.', { n: waiting().length })); };
actions.zoff = async () => {
  needAdmin(); idle();
  if (!await confirmBox(t('Disconnect from ZATCA?'), t('New invoices will not be sent. Do this only if ZATCA does not require it for your shop, or before changing the VAT number.'), t('Disconnect'))) return;
  await commit({}, { device: ['zatca'] }); refresh();
};
actions.zconnect = () => {
  needAdmin(); idle(); const s = dev()?.seller || {}, demo = shop().demo;
  if (shop().currency !== 'SAR') fail(t('E-invoices are only for shops that sell in SAR.'));
  if (demo && shop().vatNo !== SANDBOX_VAT) fail(t('In the demo shop, first set the VAT number to {x}.', { x: SANDBOX_VAT }));
  modal(t('Connect this till to ZATCA'), html`<form data-form="zconnect"><ol class="how"><li>${t('Sign in to the Fatoora portal with the tax account of the shop.')} <a class="link" href="https://fatoora.zatca.gov.sa" target="_blank" rel="noopener">fatoora.zatca.gov.sa</a></li><li>${t('Choose to add a new device and create one code (OTP). It works for one hour.')}</li><li>${t('Write the code here. Each till needs its own code.')}</li></ol>
    <div class="two">${field(t('Used for'), 'env', demo ? 'sandbox' : 'production', { options: Object.entries(ENV()).filter(([k]) => (k === 'sandbox') === !!demo) })}${field(t('Code from the portal (OTP)'), 'otp', demo ? '123345' : '', { required: true, max: 6, attrs: 'inputmode="numeric"' })}</div>
    <div class="two">${field(t('Commercial registration number'), 'crn', s.crn || (demo ? '1010010000' : ''), { required: true, max: 10, attrs: 'inputmode="numeric"' })}${field(t('Kind of business'), 'industry', s.industry || (demo ? 'Retail' : ''), { required: true, max: 60 })}</div>
    <h3>${t('National address of the shop')}</h3>${addressFields(demo ? { street: 'Prince Sultan', building: '2322', district: 'Al Murabba', city: 'Riyadh', postal: '23333', ...s } : s)}
    <p class="mut" role="status" id="zstep"></p><div class="acts"><button class="btn go">${icon('shield')}${t('Connect')}</button></div></form>`);
};
forms.zconnect = async v => {
  needAdmin(); idle();
  const seller = { name: shop().name, vatNo: shop().vatNo, idType: 'CRN', crn: v.crn.trim(), industry: v.industry.trim() }; PARTS().forEach(([k]) => { seller[k] = v[k].trim(); });
  if (!/^\d{6}$/.test(v.otp.trim())) fail(t('The code has 6 digits.'));
  if (!/^\d{10}$/.test(seller.crn)) fail(t('The commercial registration number has 10 digits.'));
  if (PARTS().some(([k]) => !seller[k])) fail(t('Fill in the whole address.'));
  if (!/^\d{4}$/.test(seller.building) || !/^\d{5}$/.test(seller.postal)) fail(t('The building number has 4 digits and the postal code 5.'));
  const step = s => { const p = $('#zstep'); if (p) p.textContent = s; };
  const ask = async b => {
    let r; try { r = await call({ env: v.env, ...b }); } catch { step(''); fail(t('ZATCA could not be reached. Check the internet and try again.')); }
    if (r.status !== 200 && r.status !== 202) { step(''); console.warn(r); fail(`${t('ZATCA refused the request.')} ${messages(r.body).join(' ')}`); }
    return r.body;
  };
  const key = z.newKey(), unit = uid();
  step(t('Asking for a certificate…'));
  const c = await ask({ step: 'compliance', otp: v.otp.trim(), csr: z.b64(z.csr(key, { cn: `FASTPOS-${seller.vatNo}-${till()}`, org: seller.name, unit: `${seller.city} ${till()}`, vatNo: seller.vatNo, serial: `1-FASTPOS|2-1.0|3-${unit}`, address: `${seller.building} ${seller.street}, ${seller.city}`, industry: seller.industry, types: '1100' }, v.env)) });
  let pih = z.FIRST_PIH, icv = 0; const l = z.samples(seller);
  for (const s of l) {
    step(t('Checking sample invoices {a} of {b}…', { a: icv + 1, b: l.length }));
    const d = z.sign({ ...s, icv: ++icv, pih }, key, c.binarySecurityToken); pih = d.hash;
    await ask({ step: 'check', token: c.binarySecurityToken, secret: c.secret, hash: d.hash, uuid: s.uuid, xml: z.b64(d.xml) });
  }
  step(t('Getting the final certificate…'));
  const p = await ask({ step: 'production', token: c.binarySecurityToken, secret: c.secret, requestId: c.requestID });
  await commit({ device: [{ id: 'zatca', env: v.env, unit, key, token: p.binarySecurityToken, secret: p.secret, until: z.readCert(p.binarySecurityToken).until, seller, icv: 0, pih: z.FIRST_PIH, at: Date.now(), problem: '' }] });
  closeTop(); refresh(); toast(t('This till is connected to ZATCA'));
};
/** Before a restore or an erase: signed invoices that ZATCA has not seen must not disappear. */
export const mustBeSent = idle;
