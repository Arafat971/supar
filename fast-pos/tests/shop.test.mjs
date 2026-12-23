import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bars, eanCheck } from '../app/js/barcode.js';
import { merge3 } from '../app/js/merge.js';
import { applyOffers, price, drawer } from '../app/js/core.js';
import { prepareZXingModule, readBarcodes } from '../app/vendor/zxing.mjs';

const NOVAT = { on: false, rate: 15, inclusive: true };

test('printed labels can be read back by the scanner', async () => {
  await prepareZXingModule({ overrides: { wasmBinary: fs.readFileSync(new URL('../app/vendor/zxing_reader.wasm', import.meta.url)).buffer }, fireImmediately: true });
  const codes = ['ABC-123', 'x', '12345678901234', '4006381333931', '96385074', 'SKU 7/b~', '123456789'];
  for (let i = 0; i < 40; i++) { const s = `20${String(i * 7919 + 13).padStart(10, '0')}`; codes.push(s + eanCheck(s)); }
  for (let i = 32; i < 127; i++) codes.push(`A${String.fromCharCode(i)}z`);
  for (let i = 0; i < 100; i += 3) codes.push(`${String(i).padStart(2, '0')}${String(99 - i).padStart(2, '0')}`);
  for (const code of codes) {
    const b = `${'0'.repeat(12)}${bars(code)}${'0'.repeat(12)}`, k = 2, w = b.length * k, h = 60, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = b[Math.floor(x / k)] === '1' ? 0 : 255; data.set([v, v, v, 255], (y * w + x) * 4); }
    const [r] = await readBarcodes({ data, width: w, height: h, colorSpace: 'srgb' }, { formats: ['EAN-13', 'EAN-8', 'Code128'] });
    assert.equal(r?.text, code);
  }
  assert.equal(bars('منتج'), null);
});

const O = o => ({ id: o.name, on: true, scope: 'all', kind: 'pct', value: 0, code: '', from: '', to: '', ...o });
const P = { a: { id: 'a', category: 'Tea' }, b: { id: 'b', category: 'Rice', gid: 'g' } };
const cart = (x = {}) => ({ lines: [{ pid: 'a', qty: 5, price: 1000 }, { pid: 'b', qty: 1, price: 3000 }], discount: null, shipping: 0, ...x });
const run = (c, offers) => price(applyOffers(c, offers, l => P[l.pid], '2026-12-22'), NOVAT);

test('offers: the best one per item, then the best one on the bill', () => {
  const r = run(cart(), [O({ name: 'tea', scope: 'category', target: 'Tea', value: 10 }), O({ name: '2+1', kind: 'bxgy', scope: 'product', target: 'a', buy: 2, free: 1 }), O({ name: 'group', kind: 'amt', value: 500, scope: 'product', target: 'g' }), O({ name: 'bill', value: 10, min: 6000 }), O({ name: 'big', value: 50, min: 7000 })]);
  assert.equal(r.lines[0].lineDisc, 1000); // one of five free beats 10%
  assert.equal(r.lines[1].lineDisc, 500);
  assert.equal(r.subtotal, 6500); assert.equal(r.discount, 650); assert.equal(r.total, 5850); assert.equal(r.manual, 0);
});
test('offers: dates, limit, coupon and a manual discount', () => {
  const v = O({ name: 'x', value: 10 });
  const total = (o, c = {}) => run(cart(c), [{ ...v, ...o }]).total;
  assert.equal(total({}), 7200); assert.equal(total({ to: '2026-12-21' }), 8000); assert.equal(total({ from: '2026-12-23' }), 8000); assert.equal(total({ from: '2026-12-22', to: '2026-12-22' }), 7200);
  assert.equal(total({ limit: 3, used: 3 }), 8000); assert.equal(total({ limit: 3, used: 2 }), 7200); assert.equal(total({ on: false }), 8000);
  assert.equal(total({ code: 'EID' }), 8000); assert.equal(total({ code: 'EID' }, { coupon: 'EID' }), 7200);
  const c = cart({ discount: { type: 'pct', value: 10 } }); c.lines[0].disc = { type: 'amt', value: 500 };
  const r = run(c, [v, O({ name: 'tea', scope: 'category', target: 'Tea', value: 90 })]);
  assert.equal(r.subtotal, 7500); assert.equal(r.offerDisc, 750); assert.equal(r.discount, 750 + 675); assert.equal(r.manual, 500 + 675); assert.equal(r.gross, 8000);
});
test('drawer pays suppliers from cash', () => {
  assert.equal(drawer({ id: 'r', opening: 5000 }, { sales: [], returns: [], expenses: [], purchases: [{ payments: [{ registerId: 'r', method: 'cash', amount: 1200 }, { registerId: 'r', method: 'bank', amount: 9 }, { registerId: 'z', method: 'cash', amount: 9 }] }, {}] }).expected, 3800);
});

test('two tills: stock, balance, payments and returns add up', () => {
  const p = { id: 'a', name: 'Tea', price: 100, stock: 10 };
  assert.deepEqual(merge3('products', p, { ...p, stock: 7 }, { ...p, stock: 8, price: 120 }), { ...p, stock: 5, price: 120 });
  assert.deepEqual(merge3('products', p, { ...p, name: 'Black tea' }, { ...p, price: 90, off: true }), { ...p, name: 'Black tea', price: 90, off: true });
  const s = { id: 's', due: 100, payments: [{ amount: 5 }], lines: [{ qty: 3 }, { qty: 1 }] };
  const m = merge3('sales', s, { ...s, due: 70, payments: [{ amount: 5 }, { amount: 30 }], lines: [{ qty: 3, returned: 1 }, { qty: 1 }] }, { ...s, due: 80, payments: [{ amount: 5 }, { amount: 20 }], lines: [{ qty: 3, returned: 1 }, { qty: 1, returned: 1 }] });
  assert.deepEqual(m, { id: 's', due: 50, payments: [{ amount: 5 }, { amount: 20 }, { amount: 30 }], lines: [{ qty: 3, returned: 2 }, { qty: 1, returned: 1 }] });
  assert.deepEqual(merge3('meta', null, { id: 'counters', sale: 4, ret: 1 }, { id: 'counters', sale: 9 }), { id: 'counters', sale: 9, ret: 1 });
});
