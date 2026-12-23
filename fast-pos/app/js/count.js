// Stock check: counting the shelves, and goods that were damaged, expired or lost.
import { db, all, commit, uid, nextNo, exclusive } from './db.js';
import { fmt, fmtQty, parseNum } from './core.js';
import { html, icon, $, set, actions, forms, inputs, modal, field, fail, toast, table, closeAll, confirmBox } from './ui.js';
import { t } from './i18n.js';
import { need, when, me, pname } from './session.js';
import { pickField, pickStart } from './lines.js';

const REASONS = () => [['damaged', t('Damaged')], ['expired', t('Expired')], ['lost', t('Lost or stolen')], ['used', t('Used in the shop')], ['gift', t('Given away free')]];
const what = c => (c.kind === 'count' ? t('Stock count') : REASONS().find(r => r[0] === c.reason)?.[1] || c.reason);
const r3 = n => Math.round(n * 1000) / 1000;
const neg = v => (v < 0 ? `−${fmt(-v)}` : fmt(v));
export function stockCheck(el) {
  const l = all('counts').sort((a, b) => b.ts - a.ts);
  set(el, html`<div class="page"><div class="head"><h1>${t('Stock check')}</h1><button type="button" class="btn" data-act="cnt" data-id="loss">${icon('minus')}${t('Damaged or lost goods')}</button><button type="button" class="btn go" data-act="cnt" data-id="count">${icon('clip')}${t('Count stock')}</button></div>
    ${table([[t('No.')], [t('Date')], [t('What for')], [t('By'), 'opt'], [t('Items'), 'r'], [t('Value at cost'), 'r']], l.slice(0, 300).map(c => html`<tr class="tap" data-act="cntView" data-id="${c.id}"><td><button type="button" class="link">${c.no}</button></td><td>${when(c.ts)}</td><td>${what(c)}</td><td class="opt" dir="auto">${c.by}</td><td class="r num">${c.lines.length}</td><td class="r num ${c.value < 0 ? 'bad' : ''}">${neg(c.value)}</td></tr>`), t('Nothing recorded yet. Count a shelf to correct the stock, or write off goods that cannot be sold.'))}</div>`);
}
actions.cntView = el => {
  const c = db.counts.get(el.dataset.id);
  modal(c.no, html`<p>${what(c)}<br>${when(c.ts)}, <span dir="auto">${c.by}</span>${c.note ? html`<br><span dir="auto">${c.note}</span>` : ''}</p>${table([[t('Product')], [t('Before'), 'r'], [t('After'), 'r'], [t('Difference'), 'r']], c.lines.map(l => { const d = r3(l.after - l.before); return html`<tr><td dir="auto">${l.name}</td><td class="r num">${fmtQty(l.before)}</td><td class="r num">${fmtQty(l.after)}</td><td class="r num ${d < 0 ? 'bad' : ''}">${d > 0 ? '+' : ''}${fmtQty(d)}</td></tr>`; }))}<p class="count"><span>${t('Value at cost')}</span><b class="num">${neg(c.value)}</b></p>`);
};

let kind, cl;
actions.cnt = el => {
  need('stock'); kind = el.dataset.id; cl = [];
  const cats = [...new Set(all('products').filter(p => p.track).map(p => p.category).filter(Boolean))].sort();
  modal(kind === 'count' ? t('Count stock') : t('Damaged or lost goods'), html`<form data-form="cnt"><p>${kind === 'count' ? t('Scan each piece, or search a product and type how many are on the shelf. Products you do not add stay as they are.') : t('These goods leave the stock without a sale. Their cost is shown as a loss in Reports.')}</p>
    ${kind === 'loss' ? field(t('Reason'), 'reason', 'damaged', { options: REASONS() }) : ''}${pickField()}
    ${kind === 'count' ? html`<div class="field"><select data-change="cntCat" aria-label="${t('Add a whole category')}"><option value="">${t('Add a whole category')}</option>${['*', ...cats].map(c => html`<option value="${c}">${c === '*' ? t('All products') : c}</option>`)}</select></div>` : ''}
    <div id="cntl"></div>${field(t('Note'), 'note', '', { max: 200 })}<div class="acts"><button class="btn ${kind === 'count' ? 'go' : 'stop'}">${kind === 'count' ? t('Save count') : t('Take out of stock')}</button></div></form>`);
  pickStart(p => { const l = cl.find(x => x.pid === p.id); if (l) l.q = String(r3((parseNum(l.q || '0') || 0) + 1)); else cl.unshift(line(p, '1')); draw(); }, p => p.track);
  draw();
};
// The stock is remembered when the product is added, so a sale made while counting is not lost.
const line = (p, q) => ({ pid: p.id, before: p.stock, q });
inputs.cntCat = el => { const c = el.value; el.value = ''; if (!c) return; all('products').filter(p => p.track && !p.off && (c === '*' || p.category === c) && !cl.some(l => l.pid === p.id)).sort((a, b) => pname(a).localeCompare(pname(b))).forEach(p => cl.push(line(p, ''))); draw(); };
function draw() {
  set($('#cntl'), table([[t('Product')], [t('In the system'), 'r'], [kind === 'count' ? t('Counted') : t('Quantity')], ['']], cl.map((l, i) => { const p = db.products.get(l.pid); return html`<tr><td dir="auto">${pname(p)}</td><td class="r num">${fmtQty(l.before)}</td><td><input class="num short" inputmode="decimal" value="${l.q}" data-input="cntq" data-i="${i}" aria-label="${t('Quantity')} ${pname(p)}"></td><td><button type="button" class="ibtn" data-act="cntRm" data-i="${i}" aria-label="${t('Remove')}">${icon('x')}</button></td></tr>`; }), t('Scan or search above to start.')));
}
inputs.cntq = el => { cl[el.dataset.i].q = el.value; };
actions.cntRm = el => { cl.splice(el.dataset.i, 1); draw(); };
forms.cnt = async v => {
  need('stock');
  const rows = cl.filter(l => l.q.trim()).map(l => { const q = parseNum(l.q), p = db.products.get(l.pid); if (!(q >= 0) || (kind === 'loss' && !(q > 0))) fail(t('Check the quantity of {x}.', { x: pname(p) })); return { ...l, diff: r3(kind === 'count' ? q - l.before : -q) }; });
  if (!rows.length) fail(t('Add at least one product.'));
  const k = kind, off = rows.filter(r => r.diff).length;
  if (k === 'count' && !await confirmBox(t('Save this count?'), t('{a} products counted, {b} different from the system. Their stock will be changed.', { a: rows.length, b: off }), t('Save count'), false)) return;
  await exclusive(async () => {
    const lines = rows.map(r => { const p = db.products.get(r.pid); return { pid: p.id, name: p.name, before: p.stock, after: r3(p.stock + r.diff), cost: p.cost }; }), { no, counters } = nextNo(k);
    await commit({ counts: [{ id: uid(), no, kind: k, ts: Date.now(), by: me().name, reason: v.reason || '', note: v.note.trim(), lines, value: lines.reduce((a, l) => a + Math.round((l.after - l.before) * l.cost), 0) }], meta: [counters], products: lines.map(l => ({ ...db.products.get(l.pid), stock: l.after })) });
  });
  closeAll(); document.dispatchEvent(new Event('fp:refresh')); toast(t('Stock updated'));
};
