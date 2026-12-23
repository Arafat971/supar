// TEMPORARY: runs the whole onboarding against ZATCA's public sandbox with sample data.
import * as z from '../app/js/zatca.js';
import { forward } from './zatca.mjs';
export async function GET() {
  const log = [], env = 'sandbox';
  try {
    const seller = { name: 'متجر فاست & Co', vatNo: '399999999900003', idType: 'CRN', crn: '1010010000', street: 'Prince Sultan', building: '2322', district: 'Al Murabba', city: 'Riyadh', postal: '23333' };
    const key = z.newKey(), csr = z.b64(z.csr(key, { cn: 'TST-EGS-1', org: seller.name, unit: 'Main Branch', vatNo: seller.vatNo, serial: `1-FASTPOS|2-1.0|3-${crypto.randomUUID()}`, address: 'RRRD2929', industry: 'Retail', types: '1100' }, env));
    const c = await forward({ env, step: 'compliance', otp: '123345', csr }); log.push(['csid', c.status, c.body.requestID || c.body]);
    if (c.status !== 200) return Response.json(log);
    const token = c.body.binarySecurityToken, secret = c.body.secret; let pih = z.FIRST_PIH, icv = 1;
    const send = async (step, i, tk, sc, label) => { const s = z.sign({ ...i, icv: icv++, pih }, key, tk); pih = s.hash; const r = await forward({ env, step, token: tk, secret: sc, hash: s.hash, uuid: i.uuid, xml: z.b64(s.xml) }); const v = r.body.validationResults || {}; log.push([label, r.status, r.body.reportingStatus || r.body.clearanceStatus || r.body.message, (v.errorMessages || []).map(m => [m.code, m.message]), (v.warningMessages || []).map(m => [m.code, m.message]), r.body.clearedInvoice ? z.qrOf(new TextDecoder().decode(z.unb64(r.body.clearedInvoice))).length : 0]); return r; };
    for (const s of z.samples(seller)) await send('check', s, token, secret, `${s.type} ${s.standard}`);
    const p = await forward({ env, step: 'production', token, secret, requestId: c.body.requestID }); log.push(['production', p.status, p.body.requestID || p.body]);
    const pt = p.body.binarySecurityToken, ps = p.body.secret; if (!pt) return Response.json(log);
    log.push(['cert', z.readCert(pt).issuer, z.readCert(pt).until]);
    const base = z.samples(seller), one = base[0], b2b = base[3];
    await send('report', { ...one, uuid: crypto.randomUUID() }, pt, ps, 'report');
    await send('clear', { ...b2b, uuid: crypto.randomUUID() }, pt, ps, 'clear');
    // Prices that include VAT: 0.04 -> 0.03 + 0.01, 1.00 -> 0.87 + 0.13, 20.70 -> 18.00 + 2.70, and an off-by-one halala.
    await send('report', { ...one, uuid: crypto.randomUUID(), vat: 13, lines: [{ name: 'One riyal', qty: 3, net: 87 }] }, pt, ps, 'one riyal, 3 pcs');
    for (const off of [1, -1]) await send('report', { ...one, uuid: crypto.randomUUID(), vat: 300 + off, lines: [{ name: 'Off by one', qty: 1, net: 2000 }] }, pt, ps, `off ${off}`);
    await send('report', { ...one, uuid: crypto.randomUUID(), vat: 270, lines: [{ name: 'Std', qty: 1.5, net: 1800 }, { name: 'Medicine', qty: 7, net: 1000, vatex: 'VATEX-SA-35' }] }, pt, ps, 'zero rated');
    await send('report', { ...one, uuid: crypto.randomUUID(), pay: 'credit', buyer: { name: 'Rahim', vatNo: '' } }, pt, ps, 'named buyer');
    await send('clear', { ...b2b, uuid: crypto.randomUUID(), type: 'credit', ref: 'INV-1', reason: 'Returned goods' }, pt, ps, 'clear credit');
  } catch (e) { log.push(['threw', String(e), e.cause ? String(e.cause) : '', String(e.stack).slice(0, 400)]); }
  return Response.json(log);
}
