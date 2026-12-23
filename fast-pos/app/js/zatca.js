// ZATCA e-invoicing phase 2 (Fatoora): certificate request, UBL 2.1 invoice, cryptographic stamp and QR.
// Pure functions without DOM or storage. The key never leaves the device: it signs here, so a receipt
// printed without internet already carries its full QR and only the reporting waits.
import { secp256k1, sha256 } from '../vendor/noble.mjs';

const enc = new TextEncoder();
const bytes = s => (typeof s === 'string' ? enc.encode(s) : s);
const join = (...a) => { const p = a.map(bytes), o = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; p.forEach(x => { o.set(x, i); i += x.length; }); return o; };
export const b64 = v => { const b = bytes(v); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
export const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from(s.match(/../g), x => parseInt(x, 16));
/** ZATCA encodes some digests as base64 of the hex text instead of base64 of the bytes. */
const hexDigest = s => b64(hex(sha256(bytes(s))));

/** Hash that stands before the very first invoice of a device. */
export const FIRST_PIH = hexDigest('0');
export const ENVS = {
  sandbox: { template: 'TSTZATCA-Code-Signing' },
  simulation: { template: 'PREZATCA-Code-Signing' },
  production: { template: 'ZATCA-Code-Signing' },
};

/* ---------- DER ---------- */
const tlv = (tag, ...parts) => {
  const c = join(...parts), n = c.length;
  const len = n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255];
  return join(new Uint8Array([tag, ...len]), c);
};
const seq = (...p) => tlv(0x30, ...p), setOf = (...p) => tlv(0x31, ...p);
const oid = s => {
  const [a, b, ...r] = s.split('.').map(Number), out = [a * 40 + b];
  r.forEach(v => { const t = [v & 127]; while ((v = Math.floor(v / 128))) t.unshift((v & 127) | 128); out.push(...t); });
  return tlv(6, new Uint8Array(out));
};
const bits = b => tlv(3, new Uint8Array([0]), b);
const rdn = (id, v, tag = 0x0c) => setOf(seq(oid(id), tlv(tag, v)));
/** Reads the DER elements inside `b`: [{tag, body, raw}]. */
function kids(b) {
  const out = [];
  for (let i = 0; i < b.length;) {
    const start = i, tag = b[i++]; let n = b[i++];
    if (n & 128) { let k = n & 127; n = 0; while (k--) n = n * 256 + b[i++]; }
    out.push({ tag, body: b.subarray(i, i + n), raw: b.subarray(start, i + n) }); i += n;
  }
  return out;
}
const spki = pub => seq(seq(oid('1.2.840.10045.2.1'), oid('1.3.132.0.10')), bits(pub));

/* ---------- key and certificate request ---------- */
export const newKey = () => hex(secp256k1.utils.randomPrivateKey());
const ecdsa = (key, msg) => secp256k1.sign(sha256(msg), unhex(key)).toDERRawBytes();

/** d: { cn, org, unit, vatNo, serial, address, industry, types: '1100' | '0100' }. Returns PEM. */
export function csr(key, d, env) {
  const name = seq(rdn('2.5.4.6', 'SA', 0x13), rdn('2.5.4.11', d.unit), rdn('2.5.4.10', d.org), rdn('2.5.4.3', d.cn));
  const alt = seq(tlv(0xa4, seq(rdn('2.5.4.4', d.serial), rdn('0.9.2342.19200300.100.1.1', d.vatNo), rdn('2.5.4.12', d.types), rdn('2.5.4.26', d.address), rdn('2.5.4.15', d.industry))));
  const exts = seq(seq(oid('1.3.6.1.4.1.311.20.2'), tlv(4, tlv(0x0c, ENVS[env].template))), seq(oid('2.5.29.17'), tlv(4, alt)));
  const info = seq(tlv(2, new Uint8Array([0])), name, spki(secp256k1.getPublicKey(unhex(key), false)), tlv(0xa0, seq(oid('1.2.840.113549.1.9.14'), setOf(exts))));
  const out = seq(info, seq(oid('1.2.840.10045.4.3.2')), bits(ecdsa(key, info)));
  return `-----BEGIN CERTIFICATE REQUEST-----\n${b64(out).match(/.{1,64}/g).join('\n')}\n-----END CERTIFICATE REQUEST-----\n`;
}

const NAMES = { '2.5.4.3': 'CN', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU', '0.9.2342.19200300.100.1.25': 'DC' };
const readOid = b => { const o = [Math.min(2, Math.floor(b[0] / 40))]; o.push(b[0] - o[0] * 40); let v = 0; for (const x of b.subarray(1)) { v = v * 128 + (x & 127); if (!(x & 128)) { o.push(v); v = 0; } } return o.join('.'); };
/** Reads ZATCA's binarySecurityToken, which is base64 of the base64 certificate. */
export function readCert(token) {
  const body = new TextDecoder().decode(unb64(token)).trim(), der = unb64(body);
  const [tbs, , sig] = kids(kids(der)[0].body), f = kids(tbs.body); if (f[0].tag === 0xa0) f.shift();
  const issuer = kids(f[2].body).map(r => { const [t, v] = kids(kids(r.body)[0].body), o = readOid(t.body); return `${NAMES[o] || o}=${new TextDecoder().decode(v.body)}`; }).reverse().join(', ');
  const until = new TextDecoder().decode(kids(f[3].body)[1].body), y = until.length === 13 ? `20${until}` : until;
  return { body, hash: hexDigest(body), issuer, serial: BigInt(`0x${hex(f[0].body)}`).toString(), publicKey: f[5].raw, signature: sig.body.subarray(1),
    until: Date.UTC(+y.slice(0, 4), +y.slice(4, 6) - 1, +y.slice(6, 8), +y.slice(8, 10), +y.slice(10, 12), +y.slice(12, 14) || 0) };
}

/* ---------- invoice ---------- */
// No whitespace between elements and namespaces in canonical order, so the text is already in the
// canonical form (C14N 1.1) that ZATCA hashes. Characters XML does not allow are dropped.
const x = v => String(v ?? '').replace(/[^\t\n\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const el = (n, v, at = '') => `<${n}${at}>${v}</${n}>`;
const opt = (n, v) => (v ? el(n, x(v)) : '');
const money = v => { const a = Math.abs(v); return `${v < 0 ? '-' : ''}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`; };
const amt = (n, v) => el(n, money(v), ' currencyID="SAR"');
const TYPES = { invoice: '388', credit: '381', debit: '383' };
const PAY = { cash: '10', card: '48', stcpay: '48', bank: '42', credit: '30' };
export const VATEX = {
  'VATEX-SA-35': 'Medicines and medical equipment', 'VATEX-SA-32': 'Export of goods', 'VATEX-SA-33': 'Export of services',
  'VATEX-SA-34-1': 'The international transport of Goods', 'VATEX-SA-34-2': 'International transport of passengers', 'VATEX-SA-36': 'Qualifying metals',
  'VATEX-SA-EDU': 'Private education to citizen', 'VATEX-SA-HEA': 'Private healthcare to citizen',
};
export const local = ts => new Date(ts + 3 * 36e5).toISOString().slice(0, 19); // Saudi time, no daylight saving

function party(p, seller) {
  const addr = p.city ? el('cac:PostalAddress', `${opt('cbc:StreetName', p.street)}${opt('cbc:BuildingNumber', p.building)}${opt('cbc:CitySubdivisionName', p.district)}${opt('cbc:CityName', p.city)}${opt('cbc:PostalZone', p.postal)}${el('cac:Country', el('cbc:IdentificationCode', 'SA'))}`) : '';
  return el('cac:Party', `${p.crn ? el('cac:PartyIdentification', el('cbc:ID', x(p.crn), ` schemeID="${p.idType || 'CRN'}"`)) : ''}${addr}${seller || p.vatNo ? el('cac:PartyTaxScheme', `${opt('cbc:CompanyID', p.vatNo)}${el('cac:TaxScheme', el('cbc:ID', 'VAT'))}`) : ''}${el('cac:PartyLegalEntity', el('cbc:RegistrationName', x(p.name)))}`);
}
const unit = (net, qty) => { const s = (net / 100 / qty).toFixed(10).replace(/0+$/, ''), d = s.split('.')[1] || ''; return d.length < 2 ? `${s.split('.')[0]}.${d.padEnd(2, '0')}` : s; };

/**
 * i: { no, uuid, ts, type: invoice|credit|debit, standard, ref, reason, pay, seller, buyer, rate, vat, icv, pih,
 *      lines: [{ name, qty, net, vatex }] }  (net = line amount without VAT, in halalas; vatex set = zero-rated)
 */
export function ubl(i) {
  const at = local(i.ts), net = i.lines.reduce((a, l) => a + l.net, 0), gross = net + i.vat, rate = Number(i.rate).toFixed(2);
  const groups = new Map();
  i.lines.forEach(l => groups.set(l.vatex || 'S', (groups.get(l.vatex || 'S') || 0) + l.net));
  const doc = (id, inner) => el('cac:AdditionalDocumentReference', `${el('cbc:ID', id)}${inner}`);
  return `<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">`
    + `${el('cbc:ProfileID', 'reporting:1.0')}${el('cbc:ID', x(i.no))}${el('cbc:UUID', i.uuid)}${el('cbc:IssueDate', at.slice(0, 10))}${el('cbc:IssueTime', at.slice(11))}`
    + `${el('cbc:InvoiceTypeCode', TYPES[i.type], ` name="${i.standard ? '0100000' : '0200000'}"`)}${el('cbc:DocumentCurrencyCode', 'SAR')}${el('cbc:TaxCurrencyCode', 'SAR')}`
    + `${i.ref ? el('cac:BillingReference', el('cac:InvoiceDocumentReference', el('cbc:ID', x(i.ref)))) : ''}`
    + `${doc('ICV', el('cbc:UUID', i.icv))}${doc('PIH', el('cac:Attachment', el('cbc:EmbeddedDocumentBinaryObject', i.pih, ' mimeCode="text/plain"')))}`
    + el('cac:AccountingSupplierParty', party(i.seller, true))
    + el('cac:AccountingCustomerParty', i.buyer ? party(i.buyer, false) : '')
    + `${i.standard ? el('cac:Delivery', el('cbc:ActualDeliveryDate', at.slice(0, 10))) : ''}`
    + el('cac:PaymentMeans', `${el('cbc:PaymentMeansCode', PAY[i.pay] || '1')}${i.reason ? el('cbc:InstructionNote', x(i.reason)) : ''}`)
    + el('cac:TaxTotal', amt('cbc:TaxAmount', i.vat))
    + el('cac:TaxTotal', amt('cbc:TaxAmount', i.vat) + [...groups].map(([k, v]) => el('cac:TaxSubtotal', `${amt('cbc:TaxableAmount', v)}${amt('cbc:TaxAmount', k === 'S' ? i.vat : 0)}${el('cac:TaxCategory',
      `${el('cbc:ID', k === 'S' ? 'S' : 'Z', ' schemeAgencyID="6" schemeID="UN/ECE 5305"')}${el('cbc:Percent', k === 'S' ? rate : '0.00')}${k === 'S' ? '' : el('cbc:TaxExemptionReasonCode', k) + el('cbc:TaxExemptionReason', x(VATEX[k]))}${el('cac:TaxScheme', el('cbc:ID', 'VAT', ' schemeAgencyID="6" schemeID="UN/ECE 5153"'))}`)}`)).join(''))
    + el('cac:LegalMonetaryTotal', `${amt('cbc:LineExtensionAmount', net)}${amt('cbc:TaxExclusiveAmount', net)}${amt('cbc:TaxInclusiveAmount', gross)}${amt('cbc:AllowanceTotalAmount', 0)}${amt('cbc:PrepaidAmount', 0)}${amt('cbc:PayableAmount', gross)}`)
    + i.lines.map((l, n) => { const vat = l.vatex ? 0 : Math.round(l.net * i.rate / 100); return el('cac:InvoiceLine', `${el('cbc:ID', n + 1)}${el('cbc:InvoicedQuantity', l.qty, ' unitCode="PCE"')}${amt('cbc:LineExtensionAmount', l.net)}`
      + `${el('cac:TaxTotal', `${amt('cbc:TaxAmount', vat)}${amt('cbc:RoundingAmount', l.net + vat)}`)}${el('cac:Item', `${el('cbc:Name', x(l.name))}${el('cac:ClassifiedTaxCategory', `${el('cbc:ID', l.vatex ? 'Z' : 'S')}${el('cbc:Percent', l.vatex ? '0.00' : rate)}${el('cac:TaxScheme', el('cbc:ID', 'VAT'))}`)}`)}`
      + el('cac:Price', el('cbc:PriceAmount', unit(l.net, l.qty), ' currencyID="SAR"'))); }).join('')
    + '</Invoice>';
}

const DS = 'http://www.w3.org/2000/09/xmldsig#', XA = 'http://uri.etsi.org/01903/v1.3.2#', S256 = 'http://www.w3.org/2001/04/xmlenc#sha256', XP = 'http://www.w3.org/TR/1999/REC-xpath-19991116', C14 = 'http://www.w3.org/2006/12/xml-c14n11';
/** ZATCA hashes these properties with the ds namespace repeated on every ds element and DigestMethod self-closed. */
const props = (time, c, hashing) => {
  const ns = hashing ? ` xmlns:ds="${DS}"` : '';
  return `<xades:SignedProperties xmlns:xades="${XA}" Id="xadesSignedProperties"><xades:SignedSignatureProperties><xades:SigningTime>${time}</xades:SigningTime><xades:SigningCertificate><xades:Cert><xades:CertDigest><ds:DigestMethod${ns} Algorithm="${S256}"/><ds:DigestValue${ns}>${c.hash}</ds:DigestValue></xades:CertDigest><xades:IssuerSerial><ds:X509IssuerName${ns}>${x(c.issuer)}</ds:X509IssuerName><ds:X509SerialNumber${ns}>${c.serial}</ds:X509SerialNumber></xades:IssuerSerial></xades:Cert></xades:SigningCertificate></xades:SignedSignatureProperties></xades:SignedProperties>`;
};
const cut = s => { let b = enc.encode(s); while (b.length > 255) { s = s.slice(0, -1); b = enc.encode(s); } return b; };

/** Signs invoice `i` (see ubl). Returns { xml, hash, qr }: `hash` is the next invoice's `pih`. */
export function sign(i, key, token, now = Date.now()) {
  const pure = ubl(i), digest = sha256(bytes(pure)), hash = b64(digest), c = readCert(token);
  const sig = b64(ecdsa(key, digest)), time = `${new Date(now).toISOString().slice(0, 19)}Z`, net = i.lines.reduce((a, l) => a + l.net, 0);
  const tags = [cut(i.seller.name), i.seller.vatNo, local(i.ts), money(net + i.vat), money(i.vat), hash, sig, c.publicKey, ...(i.standard ? [] : [c.signature])];
  const qr = b64(join(...tags.map((v, n) => { const b = bytes(v); return join(new Uint8Array([n + 1, b.length]), b); })));
  const ref = (at, inner, d) => `<ds:Reference${at}>${inner}<ds:DigestMethod Algorithm="${S256}"/><ds:DigestValue>${d}</ds:DigestValue></ds:Reference>`;
  const not = p => `<ds:Transform Algorithm="${XP}"><ds:XPath>not(//ancestor-or-self::${p})</ds:XPath></ds:Transform>`;
  const ext = `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionURI>urn:oasis:names:specification:ubl:dsig:enveloped:xades</ext:ExtensionURI><ext:ExtensionContent><sig:UBLDocumentSignatures xmlns:sac="urn:oasis:names:specification:ubl:schema:xsd:SignatureAggregateComponents-2" xmlns:sbc="urn:oasis:names:specification:ubl:schema:xsd:SignatureBasicComponents-2" xmlns:sig="urn:oasis:names:specification:ubl:schema:xsd:CommonSignatureComponents-2"><sac:SignatureInformation><cbc:ID>urn:oasis:names:specification:ubl:signature:1</cbc:ID><sbc:ReferencedSignatureID>urn:oasis:names:specification:ubl:signature:Invoice</sbc:ReferencedSignatureID>`
    + `<ds:Signature xmlns:ds="${DS}" Id="signature"><ds:SignedInfo><ds:CanonicalizationMethod Algorithm="${C14}"/><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256"/>`
    + ref(' Id="invoiceSignedData" URI=""', `<ds:Transforms>${not('ext:UBLExtensions')}${not('cac:Signature')}${not("cac:AdditionalDocumentReference[cbc:ID='QR']")}<ds:Transform Algorithm="${C14}"/></ds:Transforms>`, hash)
    + ref(' Type="http://www.w3.org/2000/09/xmldsig#SignatureProperties" URI="#xadesSignedProperties"', '', hexDigest(props(time, c, true)))
    + `</ds:SignedInfo><ds:SignatureValue>${sig}</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${c.body}</ds:X509Certificate></ds:X509Data></ds:KeyInfo><ds:Object><xades:QualifyingProperties xmlns:xades="${XA}" Target="signature">${props(time, c, false)}</xades:QualifyingProperties></ds:Object></ds:Signature></sac:SignatureInformation></sig:UBLDocumentSignatures></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>`;
  const qrRef = `<cac:AdditionalDocumentReference><cbc:ID>QR</cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject mimeCode="text/plain">${qr}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment></cac:AdditionalDocumentReference><cac:Signature><cbc:ID>urn:oasis:names:specification:ubl:signature:Invoice</cbc:ID><cbc:SignatureMethod>urn:oasis:names:specification:ubl:dsig:enveloped:xades</cbc:SignatureMethod></cac:Signature>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${pure.replace(/^(<Invoice[^>]*>)/, (m) => m + ext).replace('<cac:AccountingSupplierParty>', () => `${qrRef}<cac:AccountingSupplierParty>`)}`;
  return { xml, hash, qr };
}

/** The QR of a cleared standard invoice comes back inside ZATCA's own copy of the XML. */
export const qrOf = xml => xml.match(/<cbc:ID>QR<\/cbc:ID>[\s\S]*?<cbc:EmbeddedDocumentBinaryObject[^>]*>([^<]+)</)?.[1] || '';

/** One sample of every document type the device will issue: ZATCA checks them before giving the real certificate. */
export function samples(seller, start = 1) {
  const buyer = { name: 'Sample Buyer Co', vatNo: '399999999800003', street: 'King Fahd Road', building: '1234', district: 'Al Olaya', city: 'Riyadh', postal: '12214' };
  return [false, true].flatMap(standard => ['invoice', 'credit', 'debit'].map(type => ({ type, standard, buyer: standard ? buyer : null, ref: type === 'invoice' ? '' : 'SMP-0', reason: type === 'invoice' ? '' : 'Sample' })))
    .map((s, n) => ({ ...s, no: `SMP-${start + n}`, uuid: crypto.randomUUID(), ts: Date.now(), pay: 'cash', seller, rate: 15, vat: 300, lines: [{ name: 'Sample item', qty: 2, net: 2000 }] }));
}

/** Turns a sale or a return into the invoice that sign() expects. Line figures stay exactly as sold. */
export function fromDoc(d, o) {
  const lines = d.lines.map(l => ({ name: l.name, qty: l.qty, net: l.total - l.vat, vatex: l.zero ? l.vatex : '' })), net = d.total - d.vat, rest = net - lines.reduce((a, l) => a + l.net, 0);
  if (d.shipping) lines.push({ name: 'Delivery / توصيل', qty: 1, net: rest });
  const main = [...(d.payments || [])].sort((a, b) => b.amount - a.amount)[0];
  return { no: d.no, uuid: o.uuid, ts: d.ts, type: d.saleId ? 'credit' : 'invoice', standard: o.standard, ref: d.saleNo || '', reason: d.reason || (d.saleId ? 'Returned goods' : ''),
    pay: d.saleId ? d.method : main?.method || 'credit', seller: o.seller, buyer: o.buyer, rate: d.vatRate, vat: d.vat, icv: o.icv, pih: o.pih, lines };
}
