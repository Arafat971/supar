// Pure sale arithmetic. No DOM, no storage, so it can be tested with `node --test`.
// Every money value is an integer number of halalas (1/100 of the currency).

const DIGITS = { '٫': '.', '٬': '', ',': '' };

/** Reads a number typed with Latin, Arabic-Indic, Persian or Bengali digits. */
export function parseNum(input) {
  const s = String(input ?? '')
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
    .replace(/[০-৯]/g, d => d.charCodeAt(0) - 0x9e6)
    .replace(/[٫٬,]/g, c => DIGITS[c])
    .trim();
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
  return Number(s);
}

export const toMinor = v => Math.round(parseNum(v) * 100);
export const fmt = m => (m / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const plain = m => (m / 100).toFixed(2);
export const fmtQty = q => String(Math.round(q * 1000) / 1000);

/** Splits `amount` over `weights` so the parts add up to `amount` exactly. */
export function allocate(amount, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum || !amount) return weights.map(() => 0);
  const raw = weights.map(w => (amount * w) / sum);
  const out = raw.map(Math.floor);
  let left = amount - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0; k++, left--) out[order[k % order.length][1]]++;
  return out;
}

export function discountAmount(d, base) {
  if (!d || !(d.value > 0)) return 0;
  const raw = d.type === 'pct' ? Math.round((base * d.value) / 100) : d.value;
  return Math.min(base, raw);
}

/**
 * Prices a cart.
 * cart: { lines:[{qty, price, disc:{type:'amt'|'pct',value}, zero}], discount, shipping }
 * tax:  { on, rate (percent), inclusive }
 */
export function price(cart, tax) {
  const rate = tax.on ? tax.rate / 100 : 0;
  const lines = cart.lines.map(l => {
    const gross = Math.round(l.price * l.qty);
    const lineDisc = discountAmount(l.disc, gross);
    return { ...l, gross, lineDisc, net: gross - lineDisc };
  });
  const subtotal = lines.reduce((a, l) => a + l.net, 0);
  const discount = discountAmount(cart.discount, subtotal);
  const parts = allocate(discount, lines.map(l => l.net));
  lines.forEach((l, i) => { l.after = l.net - parts[i]; });

  const shipping = cart.shipping || 0;
  const bases = [...lines.map(l => (l.zero ? 0 : l.after)), shipping];
  const std = bases.reduce((a, b) => a + b, 0);
  const vat = Math.round(tax.inclusive ? std - std / (1 + rate) : std * rate);
  const vats = allocate(vat, bases);
  lines.forEach((l, i) => {
    l.vat = vats[i];
    l.total = l.after + (tax.inclusive ? 0 : l.vat);
  });
  const total = subtotal - discount + shipping + (tax.inclusive ? 0 : vat);
  return { lines, subtotal, discount, shipping, vat, total, taxable: total - vat,
    count: lines.reduce((a, l) => a + l.qty, 0) };
}

/** Settles tendered payments. Change can only come out of cash. */
export function settle(total, payments) {
  const given = payments.filter(p => p.amount > 0);
  const nonCash = given.filter(p => p.method !== 'cash').reduce((a, p) => a + p.amount, 0);
  const cash = given.filter(p => p.method === 'cash').reduce((a, p) => a + p.amount, 0);
  if (nonCash > total) return { error: 'overpaid' };
  const cashKept = Math.min(cash, total - nonCash);
  const kept = given.filter(p => p.method !== 'cash').map(p => ({ ...p }));
  if (cashKept > 0) kept.unshift({ method: 'cash', amount: cashKept });
  return { payments: kept, tendered: cash + nonCash, change: cash - cashKept, due: total - nonCash - cashKept };
}

/** Money to give back for returning `qtys[i]` more units of each sale line. */
export function refund(sale, qtys) {
  let total = 0, vat = 0, cost = 0;
  const lines = [];
  sale.lines.forEach((l, i) => {
    const q = qtys[i] || 0;
    if (!(q > 0)) return;
    const before = l.returned || 0;
    if (before + q > l.qty + 1e-9) throw new Error('return exceeds sold quantity');
    // Cumulative rounding: several partial returns add up to exactly one full return.
    const share = (v, n) => Math.round((v * n) / l.qty);
    const t = share(l.total, before + q) - share(l.total, before);
    const v = share(l.vat, before + q) - share(l.vat, before);
    total += t; vat += v; cost += Math.round((l.cost || 0) * q);
    lines.push({ index: i, pid: l.pid, name: l.name, qty: q, total: t, vat: v });
  });
  return { lines, total, vat, cost };
}

export function averageCost(stock, cost, qty, unitCost) {
  if (stock <= 0) return unitCost;
  return Math.round((stock * cost + qty * unitCost) / (stock + qty));
}

/** What the drawer should hold: float + cash in - cash out, all tagged with the register id. */
export function drawer(reg, { sales, returns, expenses }) {
  const by = {};
  let refunds = 0, spent = 0, count = 0, sold = 0;
  for (const s of sales) {
    if (s.type !== 'sale') continue;
    if (s.registerId === reg.id) { count++; sold += s.total; }
    for (const p of s.payments) if (p.registerId === reg.id) by[p.method] = (by[p.method] || 0) + p.amount;
  }
  for (const r of returns) if (r.registerId === reg.id && r.method === 'cash') refunds += r.paidOut;
  for (const e of expenses) if (e.registerId === reg.id && e.method === 'cash') spent += e.amount;
  return { by, refunds, spent, count, sold, expected: reg.opening + (by.cash || 0) - refunds - spent };
}

export const validVatNo = s => /^3\d{13}3$/.test(s || '');

/** ZATCA phase-1 QR payload: base64 of TLV tags 1-5. */
export function zatcaQr({ seller, vatNo, ts, total, vat }) {
  const enc = new TextEncoder();
  const fields = [seller, vatNo, new Date(ts).toISOString().replace(/\.\d+Z$/, 'Z'), plain(total), plain(vat)];
  const bytes = [];
  fields.forEach((f, i) => {
    let v = enc.encode(f);
    if (v.length > 255) { let s = f; while (v.length > 255) { s = s.slice(0, -1); v = enc.encode(s); } }
    bytes.push(i + 1, v.length, ...v);
  });
  return btoa(String.fromCharCode(...bytes));
}

/** Small RFC-4180 reader, used by the product import. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = '', q = false;
  const t = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      row.push(cell); cell = ''; if (row.some(x => x.trim())) rows.push(row); row = [];
    } else cell += c;
  }
  row.push(cell); if (row.some(x => x.trim())) rows.push(row);
  return rows;
}

/** Cells starting with = + - @ are neutralised so a spreadsheet does not run them. */
export function toCsv(rows) {
  return '\uFEFF' + rows.map(r => r.map(v => {
    let s = String(v ?? '');
    if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\r\n');
}

export const dayKey = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
