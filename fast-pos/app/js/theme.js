// Screen colours, remembered on this device. The colours themselves are in css/app.css under [data-theme].
import { html, icon, actions, modal, $$ } from './ui.js';
import { t, lang, LANGS } from './i18n.js';

const KEY = 'fp-theme';
const list = () => [['sand', t('Sand')], ['blue', t('Blue')], ['rose', t('Rose')], ['night', t('Night')]];
const ok = k => list().some(x => x[0] === k);
const now = () => document.documentElement.dataset.theme;
function apply(k) {
  document.documentElement.dataset.theme = k;
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--ground').trim() || '#f3efe6';
}
const saved = localStorage.getItem(KEY);
apply(ok(saved) ? saved : 'sand');

export const langs = () => html`<div class="langs" role="group" aria-label="Language">${LANGS.map(([k, n]) => html`<button type="button" data-act="lang" data-id="${k}" lang="${k}" aria-pressed="${k === lang()}">${n}</button>`)}</div>`;
actions.theme = () => modal(t('Theme'), html`<div class="themes">${list().map(([k, n]) => html`<button type="button" data-act="setTheme" data-id="${k}" data-theme="${k}" aria-pressed="${k === now()}"><i></i><b>${n}</b>${icon('check')}</button>`)}</div>
  <div class="tlang"><span>${t('Language')}</span>${langs()}</div>`, { size: 'sm' });
actions.setTheme = el => { localStorage.setItem(KEY, el.dataset.id); apply(el.dataset.id); $$('.themes button').forEach(b => b.setAttribute('aria-pressed', b === el)); };
