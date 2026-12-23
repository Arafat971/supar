// Sample shop so the system can be tried before entering real products.
import { uid } from './db.js';
import { price } from './core.js';

const P = [
  // name, Arabic, category, brand, price, cost, stock, alert, img, extra
  ['Drinking water 600 ml', 'مياه شرب ٦٠٠ مل', 'Drinks', '', 100, 55, 240, 48, 'water'],
  ['Fresh laban 1 L', 'لبن طازج ١ لتر', 'Dairy', '', 650, 480, 36, 10, 'laban'],
  ['Basmati rice 5 kg', 'أرز بسمتي ٥ كجم', 'Grocery', '', 4200, 3350, 22, 6, 'rice'],
  ['Arabic bread', 'خبز عربي', 'Bakery', '', 200, 110, 40, 12, 'bread'],
  ['Black tea, 100 bags', 'شاي أسود ١٠٠ كيس', 'Grocery', '', 1595, 1130, 18, 6, 'tea'],
  ['Potato chips', 'رقائق بطاطس', 'Snacks', '', 350, 220, 60, 15, 'chips'],
  ['Sukkari dates 1 kg', 'تمر سكري ١ كجم', 'Grocery', '', 2850, 1900, 4, 5, 'dates'],
  ['Eggs, tray of 30', 'بيض ٣٠ حبة', 'Dairy', '', 2195, 1720, 15, 5, 'eggs'],
  ['Bananas, per kg', 'موز بالكيلو', 'Fruit', '', 595, 380, 32.5, 8, 'banana'],
  ['Sunflower oil 1.5 L', 'زيت دوار الشمس ١٫٥ لتر', 'Grocery', '', 1850, 1390, 0, 6, 'oil'],
  ['Phone charging cable', 'كابل شحن جوال', 'Electronics', '', 1500, 700, 25, 5, ''],
  ['Karak tea, cup', 'شاي كرك', 'Drinks', '', 200, 60, 0, 0, '', { track: false }],
  ['Photocopy, per page', 'تصوير مستندات', 'Services', '', 50, 10, 0, 0, '', { track: false }],
  ['AA batteries, 4 pack', 'بطاريات AA ٤ حبات', 'Electronics', '', 1295, 820, 14, 5, ''],
];
export function demo(staff, regId) {
  const products = P.map(([name, nameAr, category, brand, pr, cost, stock, alert, im, x], i) => {
    let sku = `20${String(1000001 + i).padStart(10, '0')}`; sku += (10 - [...sku].reduce((a, d, k) => a + d * (k % 2 ? 3 : 1), 0) % 10) % 10;
    return { id: uid(), name, nameAr, sku, category, brand, price: pr, cost, stock, alert, track: true, zero: false, off: false, img: im && `img/${im}.webp`, ...x };
  });
  const customers = [['Rahim Uddin', '0500000001'], ['Al Noor Restaurant', '0500000002'], ['سعيد الغامدي', '0500000003']].map(([name, phone]) => ({ id: uid(), name, phone, vatNo: '', address: '', createdAt: Date.now() }));
  // Two weeks of past sales, so the dashboard and reports have something to show.
  const sales = []; let seed = 7; const rnd = n => (seed = (seed * 16807) % 2147483647) % n;
  const now = Date.now(), start = new Date(); start.setHours(0, 0, 0, 0);
  for (let d = 13; d >= 0; d--) for (let k = 0, n = 5 + rnd(6); k < n; k++) {
    const day = new Date(start); day.setDate(day.getDate() - d); const ts = d ? day.getTime() + (8 + rnd(14)) * 36e5 + rnd(3600) * 1e3 : start.getTime() + Math.floor((now - start) * (k + 1) / (n + 1));
    const lines = []; for (let j = 0, m = 1 + rnd(4); j < m; j++) { const p = products[rnd(products.length)]; if (!lines.some(l => l.pid === p.id)) lines.push({ pid: p.id, name: p.name, nameAr: p.nameAr, sku: p.sku, qty: 1 + rnd(3), price: p.price, cost: p.cost, zero: false, disc: null, note: '' }); }
    const r = price({ lines, discount: null, shipping: 0 }, { on: false, rate: 15, inclusive: true }), credit = rnd(14) === 0, method = ['cash', 'cash', 'card', 'card', 'stcpay'][rnd(5)];
    sales.push({ id: uid(), no: '', type: 'sale', ts, registerId: regId, customerId: credit ? customers[rnd(3)].id : '', note: '', by: staff.id, cashier: staff.name, subtotal: r.subtotal, discount: 0, discountRule: null, shipping: 0, vat: 0, total: r.total, vatRate: 0, vatNo: '', seller: 'FAST Demo Shop',
      lines: r.lines.map(({ after, ...l }) => l), payments: credit ? [] : [{ method, amount: r.total, ts, registerId: regId, first: true }], change: 0, due: credit ? r.total : 0 });
  }
  sales.sort((a, b) => a.ts - b.ts).forEach((s, i) => { s.no = `INV-${String(i + 1).padStart(5, '0')}`; });
  return { products, customers, sales, counter: sales.length };
}
