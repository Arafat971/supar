import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../app/js/core.js';

const vat = { on: true, rate: 15, inclusive: true };
const sum = (a, k) => a.reduce((n, l) => n + l[k], 0);

test('numbers can be typed in Latin, Arabic and Bengali digits', () => {
  assert.equal(c.toMinor('1,250.50'), 125050);
  assert.equal(c.toMinor('١٢٫٥'), 1250);
  assert.equal(c.toMinor('১২.৫০'), 1250);
  assert.ok(Number.isNaN(c.parseNum('')));
  assert.ok(Number.isNaN(c.parseNum('12abc')));
});

test('inclusive VAT is taken out of the price', () => {
  const p = c.price({ lines: [{ qty: 1, price: 11500 }] }, vat);
  assert.deepEqual([p.total, p.vat, p.taxable], [11500, 1500, 10000]);
});

test('exclusive VAT is added on top', () => {
  const p = c.price({ lines: [{ qty: 1, price: 10000 }] }, { ...vat, inclusive: false });
  assert.deepEqual([p.total, p.vat, p.lines[0].total], [11500, 1500, 11500]);
});

test('no VAT when the shop is not registered, none on zero-rated lines', () => {
  assert.equal(c.price({ lines: [{ qty: 1, price: 11500 }] }, { ...vat, on: false }).vat, 0);
  const p = c.price({ lines: [{ qty: 1, price: 11500 }, { qty: 1, price: 5000, zero: true }] }, vat);
  assert.deepEqual([p.vat, p.lines[1].vat], [1500, 0]);
});

test('line figures always add up to the invoice figures', () => {
  for (const inclusive of [true, false]) for (let i = 1; i < 200; i++) {
    const lines = [{ qty: i % 7 + 1, price: 333 + i }, { qty: 1.255, price: 799, zero: i % 2 === 0 }, { qty: 3, price: 101, disc: { type: 'pct', value: 7.5 } }];
    const p = c.price({ lines, discount: { type: 'amt', value: i * 3 }, shipping: 0 }, { ...vat, inclusive });
    assert.equal(sum(p.lines, 'total'), p.total);
    assert.equal(sum(p.lines, 'vat'), p.vat);
  }
});

test('a discount never exceeds the bill', () => {
  assert.equal(c.price({ lines: [{ qty: 1, price: 500 }], discount: { type: 'amt', value: 900 } }, vat).total, 0);
});

test('change comes only from cash; cards cannot be overcharged', () => {
  const s = c.settle(4500, [{ method: 'card', amount: 2000 }, { method: 'cash', amount: 5000 }]);
  assert.deepEqual([s.change, s.due], [2500, 0]);
  assert.equal(sum(s.payments, 'amount'), 4500);
  assert.equal(c.settle(4500, [{ method: 'card', amount: 5000 }]).error, 'overpaid');
  assert.equal(c.settle(4500, [{ method: 'cash', amount: 1000 }]).due, 3500);
});

test('partial returns add up to the full line and cannot exceed it', () => {
  const line = { pid: 'a', name: 'x', qty: 3, total: 1000, vat: 130, cost: 100, returned: 0 };
  const sale = { lines: [line] };
  let total = 0, v = 0;
  for (let i = 0; i < 3; i++) { const r = c.refund(sale, [1]); total += r.total; v += r.vat; line.returned++; }
  assert.deepEqual([total, v], [1000, 130]);
  assert.throws(() => c.refund(sale, [1]));
});

test('stock cost is a weighted average', () => {
  assert.equal(c.averageCost(10, 100, 10, 200), 150);
  assert.equal(c.averageCost(0, 100, 5, 200), 200);
  assert.equal(c.averageCost(-3, 100, 5, 200), 200);
});

test('drawer counts only cash that moved in this register', () => {
  const reg = { id: 'r', opening: 10000 };
  const d = c.drawer(reg, {
    sales: [
      { type: 'sale', registerId: 'r', total: 5000, payments: [{ method: 'cash', amount: 3000, registerId: 'r' }, { method: 'card', amount: 2000, registerId: 'r' }] },
      { type: 'sale', registerId: 'old', total: 900, payments: [{ method: 'cash', amount: 900, registerId: 'r' }] },
      { type: 'quote', registerId: 'r', total: 999, payments: [] }],
    returns: [{ registerId: 'r', method: 'cash', paidOut: 500 }],
    expenses: [{ registerId: 'r', method: 'cash', amount: 700 }, { registerId: 'r', method: 'bank', amount: 100 }] });
  assert.equal(d.expected, 10000 + 3900 - 500 - 700);
  assert.equal(d.count, 1);
});

test('ZATCA QR payload decodes to the five tags, with UTF-8 byte lengths', () => {
  const b = Buffer.from(c.zatcaQr({ seller: 'بقالة سريع', vatNo: '300000000000003', ts: Date.UTC(2026, 11, 22, 10), total: 11500, vat: 1500 }), 'base64');
  const out = []; for (let i = 0; i < b.length;) { out[b[i]] = b.subarray(i + 2, i + 2 + b[i + 1]).toString(); i += 2 + b[i + 1]; }
  assert.deepEqual(out.slice(1), ['بقالة سريع', '300000000000003', '2026-12-22T10:00:00Z', '115.00', '15.00']);
  assert.ok(c.validVatNo('300000000000003')); assert.ok(!c.validVatNo('123'));
});

test('CSV survives a round trip and defuses formulas', () => {
  const rows = [['a,b', 'say "hi"', 'x\ny'], ['1', '-5', 'ok']];
  assert.deepEqual(c.parseCsv(c.toCsv(rows)), rows);
  assert.match(c.toCsv([['=1+1']]), /'=1\+1/);
});
