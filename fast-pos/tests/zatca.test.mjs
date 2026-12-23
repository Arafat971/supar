import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as z from '../app/js/zatca.js';

const seller = { name: 'بقالة <واحد> & Sons', vatNo: '399999999900003', idType: 'CRN', crn: '1010010000', street: 'Prince Sultan', building: '2322', district: 'Al Murabba', city: 'Riyadh', postal: '23333' };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'z-')), f = n => path.join(dir, n);
const ossl = (...a) => execFileSync('openssl', a, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
// A throwaway authority signs the certificate request, as ZATCA would.
const key = z.newKey(), pem = z.csr(key, { cn: 'TST-1', org: seller.name, unit: 'Main', vatNo: seller.vatNo, serial: '1-FASTPOS|2-1|3-abc', address: 'Riyadh', industry: 'Retail', types: '1100' }, 'sandbox');
fs.writeFileSync(f('r.csr'), pem);
ossl('req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1', '-nodes', '-keyout', f('ca.key'), '-out', f('ca.pem'), '-subj', '/DC=local/DC=gov/CN=TEST-CA', '-days', '2');
ossl('x509', '-req', '-in', f('r.csr'), '-CA', f('ca.pem'), '-CAkey', f('ca.key'), '-set_serial', '0x6f0000012345678901234567890abcdef', '-days', '30', '-out', f('c.pem'));
const token = Buffer.from(fs.readFileSync(f('c.pem'), 'utf8').replace(/-----[^-]+-----|\s/g, '')).toString('base64');
const inv = { no: 'INV-1', uuid: crypto.randomUUID(), ts: Date.UTC(2026, 11, 22, 22, 30), type: 'invoice', standard: false, pay: 'cash', seller, rate: 15, vat: 300, icv: 1, pih: z.FIRST_PIH, lines: [{ name: 'A & B', qty: 3, net: 2000 }, { name: 'Medicine', qty: 1, net: 500, vatex: 'VATEX-SA-35' }] };
const s = z.sign(inv, key, token);

test('the first previous-invoice hash is the one ZATCA publishes', () => assert.equal(z.FIRST_PIH, 'NWZlY2ViNjZmZmM4NmYzOGQ5NTI3ODZjNmQ2OTZjNzljMmRiYzIzOWRkNGU5MWI0NjcyOWQ3M2EyN2ZiNTdlOQ=='));
test('openssl accepts the certificate request and its signature', () => {
  const t = ossl('req', '-in', f('r.csr'), '-noout', '-text', '-verify', '-utf8', '-nameopt', 'utf8');
  assert.match(t, /secp256k1/); assert.match(t, /TSTZATCA-Code-Signing/); assert.match(t, /DirName/);
});
test('certificate fields match openssl', () => {
  const c = z.readCert(token), x = new crypto.X509Certificate(fs.readFileSync(f('c.pem')));
  assert.equal(c.serial, BigInt(`0x${x.serialNumber}`).toString()); assert.equal(c.issuer, 'CN=TEST-CA, DC=gov, DC=local');
  assert.deepEqual(Buffer.from(c.publicKey), x.publicKey.export({ type: 'spki', format: 'der' })); assert.equal(c.until, Date.parse(x.validTo));
});
test('hash covers the invoice without signature parts, and the stamp verifies', () => {
  const pure = s.xml.replace(/^<\?xml[^>]*>\n/, '').replace(/<ext:UBLExtensions>.*<\/ext:UBLExtensions>/, '').replace(/<cac:Signature>.*?<\/cac:Signature>/, '').replace(/<cac:AdditionalDocumentReference><cbc:ID>QR<.*?<\/cac:AdditionalDocumentReference>/, '');
  const h = crypto.createHash('sha256').update(pure).digest(); assert.equal(h.toString('base64'), s.hash);
  const sig = Buffer.from(s.xml.match(/<ds:SignatureValue>([^<]+)/)[1], 'base64');
  assert.ok(crypto.verify('sha256', h, new crypto.X509Certificate(fs.readFileSync(f('c.pem'))).publicKey, sig));
});
test('QR has nine tags and Saudi local time', () => {
  const b = Buffer.from(s.qr, 'base64'), t = []; for (let i = 0; i < b.length; i += 2 + b[i + 1]) t[b[i]] = b.subarray(i + 2, i + 2 + b[i + 1]);
  assert.equal(t.length, 10); assert.equal(t[1].toString(), seller.name); assert.equal(t[3].toString(), '2026-12-23T01:30:00'); assert.equal(t[4].toString(), '28.00'); assert.equal(t[5].toString(), '3.00'); assert.equal(t[6].toString(), s.hash);
  assert.match(s.xml, /<cbc:IssueDate>2026-12-23</); assert.equal(z.qrOf(s.xml), s.qr);
});
