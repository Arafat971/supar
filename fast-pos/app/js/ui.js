import { ICONS } from './icons.js';
import { t } from './i18n.js';

class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ESC[c]);
export const raw = s => new Raw(s);
const piece = v => v instanceof Raw ? v.s : Array.isArray(v) ? v.map(piece).join('') : v === false || v == null ? '' : esc(v);
/** Template tag: every interpolated value is HTML-escaped unless it came from html`` or raw(). */
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + piece(v[i - 1]) + x));

export const icon = (n, cls = '') => raw(`<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`);
export const MARK = raw('<svg class="mark" viewBox="0 0 40 32" aria-hidden="true"><path d="M8 0h5L7 32H2zM17 0h9l-6 32h-9zM30 0h3l-6 32h-3zM36 0h3l-6 32h-3z"/></svg>');
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const set = (el, h) => { el.innerHTML = piece(h); return el; };

/** data-act / data-form / data-input handlers, registered by each screen. */
export const actions = {}, forms = {}, inputs = {};
export function wire() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (el.tagName !== 'INPUT') e.preventDefault();
    run(() => actions[el.dataset.act]?.(el, e));
  });
  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    if (f.dataset.busy) return;
    f.dataset.busy = 1;
    run(() => forms[f.dataset.form]?.(Object.fromEntries(new FormData(f)), f)).finally(() => delete f.dataset.busy);
  });
  for (const ev of ['input', 'change']) document.addEventListener(ev, e => {
    const el = e.target.closest(`[data-${ev}]`);
    if (el) run(() => inputs[el.dataset[ev]]?.(el, e));
  });
}
async function run(f) {
  try { await f(); } catch (err) {
    if (!(err instanceof UserError)) console.error(err);
    toast(err instanceof UserError ? err.message : t('Could not save. Nothing was changed. Try again.'), 'bad');
  }
}
/** An error whose message is meant for the person at the till. */
export class UserError extends Error {}
export const fail = msg => { throw new UserError(msg); };

export function toast(msg, kind = '') {
  // A modal dialog makes the rest of the page inert, so the toast has to live inside the top one.
  const host = $$('dialog[open]').pop() || document.body;
  $$('.toast').forEach(x => x.remove());
  const el = document.createElement('div');
  el.className = `toast ${kind}`; el.setAttribute('role', kind === 'bad' ? 'alert' : 'status'); el.textContent = msg;
  host.append(el);
  setTimeout(() => el.remove(), kind === 'bad' ? 5000 : 2600);
}

export function modal(title, body, { size = '', foot = null, onClose, cls = '' } = {}) {
  const d = document.createElement('dialog');
  d.className = `modal ${size} ${cls}`;
  d.setAttribute('aria-label', title);
  set(d, html`<header><h2>${title}</h2><button type="button" class="ibtn" data-act="close" aria-label="${t('Close')}">${icon('x')}</button></header>
    <div class="body">${body}</div>${foot ? html`<footer>${foot}</footer>` : ''}`);
  d.addEventListener('close', () => { d.remove(); onClose?.(); });
  d.addEventListener('mousedown', e => { if (e.target === d) d.close(); });
  document.body.append(d);
  d.showModal();
  const af = $('[autofocus]', d);
  if (af) { af.focus(); af.select?.(); }
  return d;
}
actions.close = el => el.closest('dialog').close();
export const closeTop = () => $$('dialog[open]').pop()?.close();
export const closeAll = () => $$('dialog[open]').reverse().forEach(d => d.close());

export const confirmBox = (title, text, yes, danger = true) => new Promise(ok => {
  let v = false;
  const d = modal(title, html`<p>${text}</p>`, { size: 'sm', onClose: () => ok(v),
    foot: html`<button type="button" class="btn" data-act="close">${t('Go back')}</button><button type="button" class="btn ${danger ? 'stop' : 'go'}" data-yes>${yes}</button>` });
  $('[data-yes]', d).addEventListener('click', () => { v = true; d.close(); });
});

export const camBtn = () => html`<button type="button" class="cap" data-act="cam" aria-label="${t('Scan with the camera')}" title="${t('Scan with the camera')}">${icon('camera')}</button>`;
let n = 0;
export function field(label, name, value = '', o = {}) {
  const id = `f${++n}`;
  const at = raw([o.required && 'required', o.autofocus && 'autofocus', o.num && 'inputmode="decimal" class="num"', o.max && `maxlength="${o.max}"`, o.attrs].filter(Boolean).join(' '));
  const c = o.options ? html`<select id="${id}" name="${name}" ${at}>${o.options.map(([v, l]) => html`<option value="${v}" ${raw(String(v) === String(value) ? 'selected' : '')}>${l}</option>`)}</select>`
    : o.area ? html`<textarea id="${id}" name="${name}" rows="2" ${at}>${value}</textarea>`
    : html`<input id="${id}" name="${name}" type="${o.type || 'text'}" value="${value}" autocomplete="off" ${at} ${o.list ? raw(`list="${id}l"`) : ''}>`;
  const box = o.cam ? html`<div class="combo">${c}${camBtn()}</div>` : c;
  return html`<div class="field ${o.cls || ''}"><label for="${id}">${label}</label>${box}${o.list ? html`<datalist id="${id}l">${o.list.map(x => html`<option value="${x}">`)}</datalist>` : ''}${o.hint ? html`<small>${o.hint}</small>` : ''}</div>`;
}
export const check = (label, name, on, hint) => html`<label class="check"><input type="checkbox" name="${name}" ${raw(on ? 'checked' : '')}><span>${label}${hint ? html`<small>${hint}</small>` : ''}</span></label>`;

export function table(heads, rows, empty) {
  if (!rows.length) return html`<div class="empty">${empty}</div>`;
  return html`<div class="tw"><table><thead><tr>${heads.map(h => html`<th class="${h[1] || ''}">${h[0]}</th>`)}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
export function saveFile(name, text, type = 'text/csv;charset=utf-8') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
