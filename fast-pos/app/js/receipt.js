import qrcode from '../vendor/qrcode.mjs';
import { db, shop } from './db.js';
import { fmt, fmtQty, zatcaQr, validVatNo } from './core.js';
import { html, raw, modal, icon, actions, set, $, fail, forms, field } from './ui.js';
import { t } from './i18n.js';
import { when, cur } from './session.js';

// Receipts are always printed in Arabic and English, whatever language the cashier uses:
// Saudi tax invoices must carry Arabic.
const TITLES = {
  sale: ['Receipt', 'إيصال'], tax: ['Simplified tax invoice', 'فاتورة ضريبية مبسطة'],
  quote: ['Quotation', 'عرض سعر'], draft: ['Draft', 'مسودة'], hold: ['Held sale', 'فاتورة معلقة'],
  std: ['Tax invoice', 'فاتورة ضريبية'], wait: ['Not a tax invoice yet: waiting for ZATCA', 'ليست فاتورة ضريبية بعد: بانتظار اعتماد الهيئة'],
  ret: ['Return receipt', 'إيصال مرتجع'], retTax: ['Credit note', 'إشعار دائن'],
};
const PAY = { cash: 'Cash / نقدي', card: 'Card / مدى', stcpay: 'STC Pay', bank: 'Bank / تحويل بنكي' };

const two = (en, ar) => html`<span>${en}</span> <span lang="ar" dir="rtl">${ar}</span>`;
const row = (en, ar, v, cls = '') => html`<div class="r ${cls}"><div>${two(en, ar)}</div><b dir="ltr">${v}</b></div>`;

export function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return raw(`<svg class="qr" viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" role="img" aria-label="QR"><path d="${d}"/></svg>`);
}

/** doc: a row from `sales` (sale, quote, draft, hold) or from `returns`. */
export function receipt(doc) {
  const s = shop(), isRet = !!doc.saleId, final = isRet || doc.type === 'sale';
  // Uses the VAT details stored on the document, so an old receipt reprints exactly as issued.
  const taxed = final && doc.vatNo && validVatNo(doc.vatNo);
  const open = doc.z?.std && doc.z.status !== 'cleared' && doc.z.status !== 'reported'; // a business invoice is valid only after ZATCA has cleared it
  const [en, ar] = TITLES[open ? 'wait' : doc.z?.std && !isRet ? 'std' : isRet ? (taxed ? 'retTax' : 'ret') : doc.type === 'sale' ? (taxed ? 'tax' : 'sale') : doc.type];
  const c = doc.customerId && db.customers.get(doc.customerId);
  const seller = doc.seller || s.name;
  return html`<article class="receipt" dir="ltr">
    ${s.logo ? html`<img class="logo" src="${s.logo}" alt="">` : ''}
    <h3>${seller}</h3>${s.nameAr ? html`<h3 lang="ar" dir="rtl">${s.nameAr}</h3>` : ''}
    ${s.address ? html`<p dir="auto">${s.address}</p>` : ''}${s.phone ? html`<p>${s.phone}</p>` : ''}
    ${doc.vatNo ? html`<p>VAT ${doc.vatNo}</p>` : ''}
    <div class="ti">${en}<br><span lang="ar" dir="rtl">${ar}</span></div>
    ${row('No.', 'رقم', doc.no)}${row('Date', 'التاريخ', when(doc.ts))}
    ${isRet ? row('For invoice', 'للفاتورة', doc.saleNo) : ''}
    ${doc.cashier ? row('Cashier', 'الكاشير', doc.cashier) : ''}
    ${c ? row('Customer', 'العميل', c.name) : ''}${c?.vatNo ? row('Customer VAT', 'ضريبة العميل', c.vatNo) : ''}${doc.z?.std && c ? html`<p dir="auto">${[c.building, c.street, c.district, c.city, c.postal].filter(Boolean).join(', ')}</p>` : ''}
    <table><thead><tr><th>Item<br>الصنف</th><th>Qty<br>الكمية</th><th>Total<br>المجموع</th></tr></thead><tbody>
    ${doc.lines.map(l => {
      const p = db.products.get(l.pid), nameAr = l.nameAr ?? p?.nameAr;
      return html`<tr><td dir="auto">${l.name}${nameAr ? html`<br><span lang="ar">${nameAr}</span>` : ''}${l.price != null ? html`<small dir="ltr">${fmtQty(l.qty)} × ${fmt(l.price)}${l.lineDisc ? ` − ${fmt(l.lineDisc)}` : ''}</small>` : ''}${l.lineDisc && l.offer ? html`<small dir="auto">${l.offer.name}</small>` : ''}${l.note ? html`<small dir="auto">${l.note}</small>` : ''}</td><td>${fmtQty(l.qty)}</td><td>${fmt(l.net ?? l.total)}</td></tr>`;
    })}</tbody></table>
    ${!isRet && (doc.discount || doc.shipping) ? row('Subtotal', 'المجموع الفرعي', fmt(doc.subtotal)) : ''}
    ${doc.offer ? row(doc.offer.name, 'عرض', `−${fmt(doc.offer.amount)}`) : ''}${doc.discount - (doc.offer?.amount || 0) > 0 ? row('Discount', 'الخصم', `−${fmt(doc.discount - (doc.offer?.amount || 0))}`) : ''}
    ${doc.shipping ? row('Delivery', 'التوصيل', fmt(doc.shipping)) : ''}
    ${doc.vatNo || doc.vat ? html`${row('Total excl. VAT', 'الإجمالي بدون الضريبة', fmt(doc.total - doc.vat))}${row(`VAT ${doc.vatRate}%`, 'ضريبة القيمة المضافة', fmt(doc.vat))}` : ''}
    ${row(isRet ? 'Refund total' : 'Total', isRet ? 'إجمالي المرتجع' : 'الإجمالي', `${s.currency} ${fmt(doc.total)}`, 'big')}
    ${doc.type === 'sale' ? html`${doc.payments.map(p => html`<div class="r"><div>${PAY[p.method] || p.method}</div><b>${fmt(p.amount + (p.method === 'cash' && p.first ? doc.change : 0))}</b></div>`)}
      ${doc.change ? row('Change', 'الباقي للعميل', fmt(doc.change)) : ''}
      ${doc.due ? row('Balance due', 'المبلغ المتبقي', fmt(doc.due), 'big') : ''}` : ''}
    ${isRet && doc.paidOut !== doc.total ? html`${row('Taken off balance', 'خصم من الرصيد', fmt(doc.total - doc.paidOut))}${row('Paid back', 'المدفوع للعميل', fmt(doc.paidOut))}` : ''}
    ${taxed && !open ? qrSvg(doc.z?.qr || zatcaQr({ seller, vatNo: doc.vatNo, ts: doc.ts, total: doc.total, vat: doc.vat })) : ''}
    ${doc.reason ? row('Reason', 'السبب', doc.reason) : ''}
    ${doc.note ? html`<p dir="auto">${doc.note}</p>` : ''}
    ${s.footer ? html`<p class="foot" dir="auto">${s.footer}</p>` : ''}
  </article>`;
}

export function printBox(cls, page, content) {
  let st = $('#page-size'); if (!st) { st = document.createElement('style'); st.id = 'page-size'; document.head.append(st); }
  st.textContent = `@page{${page}}`;
  const box = $('#print'); box.className = cls; set(box, content);
  const imgs = [...box.querySelectorAll('img')].map(i => i.decode().catch(() => {}));
  return Promise.all(imgs).then(() => window.print());
}
export function print(doc) { const w = shop().paper; return printBox(`p${w}`, w === 'a4' ? 'size:A4;margin:14mm' : `size:${w}mm auto;margin:0`, receipt(doc)); }

let shown;
export function showReceipt(doc, { fresh = false, extra = '' } = {}) {
  shown = doc;
  const d = modal(fresh ? t('Sale complete') : doc.no, html`
    ${fresh && doc.change ? html`<div class="change"><span>${t('Change to give')}</span><b>${cur()} ${fmt(doc.change)}</b></div>` : ''}
    ${doc.z?.std && doc.z.status === 'pending' ? html`<div class="result warn"><span>${t('ZATCA has not approved this yet. Do not hand it over as a tax invoice: open it again in Sales when the internet is back.')}</span></div>` : doc.z?.status === 'rejected' ? html`<div class="result bad"><span>${t('Refused by ZATCA')}: ${(doc.z.msgs || []).join(' ')}</span></div>` : ''}
    <div class="paper">${receipt(doc)}</div>`, { size: 'rc', foot: html`${extra}
      <button type="button" class="btn" data-act="whatsapp">${icon('phone')}WhatsApp</button>
      <button type="button" class="btn ${fresh ? '' : 'go'}" data-act="print">${icon('print')}${t('Print')}</button>
      ${fresh ? html`<button type="button" class="btn go" data-act="close" autofocus>${t('Next customer')}</button>` : ''}` });
  if (fresh && shop().autoPrint) print(doc);
  return d;
}
actions.print = () => print(shown);
actions.whatsapp = () => {
  const c = shown.customerId && db.customers.get(shown.customerId);
  const d = modal(t('Send by WhatsApp'), html`<form data-form="whatsapp">${field(t('Mobile number'), 'phone', c?.phone || '', { required: true, autofocus: true, type: 'tel', hint: t('Saudi numbers can start with 05. For other countries include the country code.') })}
    <div class="acts"><button class="btn go">${t('Open WhatsApp')}</button></div></form>`, { size: 'sm' });
  return d;
};
forms.whatsapp = ({ phone }, f) => {
  let n = phone.replace(/\D/g, '').replace(/^00/, '');
  if (/^05\d{8}$/.test(n)) n = `966${n.slice(1)}`; else if (/^5\d{8}$/.test(n)) n = `966${n}`;
  if (n.length < 10 || n[0] === '0') fail(t('Check the mobile number.'));
  const s = shop();
  const text = [`*${s.name}*`, `${shown.no}  ${when(shown.ts)}`, '',
    ...shown.lines.map(l => `${l.name} × ${fmtQty(l.qty)}  ${fmt(l.net ?? l.total)}`), '',
    `*Total / الإجمالي: ${s.currency} ${fmt(shown.total)}*`, shown.vat ? `VAT / الضريبة: ${fmt(shown.vat)}` : '',
    shown.due ? `Balance due / المتبقي: ${fmt(shown.due)}` : '', s.footer || ''].filter((x, i, a) => x || a[i - 1]).join('\n');
  window.open(`https://wa.me/${n}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  f.closest('dialog').close();
};
