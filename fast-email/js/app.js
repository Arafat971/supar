import {
  GUERRILLA_DOMAINS,
  availableDomains,
  boxFromShareCode,
  createBox,
  createGmailBox,
  createRandomBox,
  hasGmail,
  isValidName,
  providerOf,
  randomName,
  shareCode,
} from './mail.js';
import {
  MAX_BOXES,
  activeBox,
  addBox,
  dropBox,
  isSeen,
  markSeen,
  onExternalChange,
  save,
  state,
} from './store.js';
import { ARTICLES, PAGES } from './content.js';
import { dotted, gmailName, tagged } from './gmail.js';
import { buildMailDocument, escapeHtml as esc } from './safe-html.js';
import { formatClock, formatFull, formatShort, t } from './i18n.js';
import { icon } from './icons.js';
import qrcode from './qrcode.js';

const $ = (selector, root = document) => root.querySelector(selector);
const main = $('#main');
const dialog = $('#dialog');

const POLL_MS = 10000;
const POLL_HIDDEN_MS = 30000;
const POLL_MAX_MS = 60000;

// What is on screen right now. Nothing here is saved.
const inbox = { boxId: '', messages: [], loaded: false, checking: false, checkedAt: 0, error: '', fails: 0 };
let creating = false;
let createError = '';
let mail = null; // { id, data, error, showImages }
let form = null; // { name, domains, domain, error, busy }
let gmail = null; // { text, error, made: [address, address] }
let gmailReady; // undefined until the site has answered
let gmailBusy = false;
let route = { page: 'home', arg: '' };

const errorText = (err) => t(`err_${err?.code || 'server'}`);

// ------------------------------------------------------------------- Shell

const LOGO = `<svg viewBox="0 0 52 40" aria-hidden="true"><path class="fill" d="M18 5h30l-6 29H12z"/><path class="fold" d="M18 5l13 16L48 5"/><path d="M4 12h8M2 20h8"/></svg><b>FAST<i>EMAIL</i></b>`;
const MENU = [
  ['', 'home'],
  ['change', 'changeTitle'],
  ['gmail', 'gmailTitle'],
  ['faq', 'faq'],
  ['privacy', 'privacy'],
  ['terms', 'terms'],
];

function renderShell() {
  document.documentElement.lang = state.lang;
  $('#top').innerHTML = `
    <a class="skip" href="#main" data-act="skip">${t('skip')}</a>
    <div class="bar">
      <div class="bar-end">
        <div class="menu">
          <button class="pill pill-dark" data-act="menu" aria-expanded="false" aria-controls="menu-list">${icon('menu')}<span>${t('menu')}</span></button>
          <nav class="menu-list" id="menu-list" hidden>
            ${MENU.map(([path, key]) => `<a href="#/${path}">${t(key)}</a>`).join('')}
          </nav>
        </div>
        <button class="pill pill-dark" data-act="lang" lang="${state.lang === 'bn' ? 'en' : 'bn'}">${icon('lang')}<span>${t('otherLang')}</span></button>
      </div>
      <a class="logo" aria-label="FAST EMAIL" href="#/">${LOGO}</a>
      <div class="bar-end">
        <button class="pill pill-yellow" data-act="boxes">${t('myAddresses')}</button>
      </div>
    </div>`;

  const link = ({ name, url }) => `<a href="${url}" target="_blank" rel="noopener">${name}</a>`;
  const credits = ['guerrilla', 'mailgw'].map((provider) => link(providerOf({ provider }).credit));
  $('#footer').innerHTML = `
    <div class="foot">
      <a class="logo" aria-label="FAST EMAIL" href="#/">${LOGO}</a>
      <nav aria-label="FAST EMAIL">${MENU.map(([path, key]) => `<a href="#/${path}">${t(key)}</a>`).join('')}<button data-act="lang" lang="${state.lang === 'bn' ? 'en' : 'bn'}">${icon('lang')}${t('otherLang')}</button></nav>
      <p>${t('credit', { links: credits.join(', ') })} ${t('disclaimer')}</p>
    </div>`;
}

function renderBand() {
  const box = activeBox();
  $('#band').innerHTML = `
    <div class="box">
      <h2 id="address-label">${t('yourAddress')}</h2>
      <div class="field">
        <input id="address" readonly style="--n:${box?.address.length || 10}" aria-labelledby="address-label" value="${esc(box?.address || '')}" placeholder="${creating ? t('loading') : ''}">
        <button class="round round-dark" data-act="qr" aria-label="${t('showQr')}" ${box ? '' : 'disabled'}>${icon('qr')}<span>${t('qrCode')}</span></button>
        <button class="round round-green" data-act="copy" aria-label="${t('copy')}" ${box ? '' : 'disabled'}>${icon('copyFill')}<span>${t('copy')}</span></button>
      </div>
    </div>
    ${createError && !box ? `<div class="band-error" role="alert"><span>${createError}</span><button class="pill pill-green" data-act="retry-create">${t('retry')}</button></div>` : ''}
    <p class="lede">${t('lede')}</p>`;
}

function updateTitle() {
  const box = activeBox();
  const unread = box ? inbox.messages.filter((m) => !m.seen && !isSeen(box, m.id)).length : 0;
  document.title = `${unread ? `(${unread}) ` : ''}FAST EMAIL${route.page === 'home' ? `: ${t('yourAddress')}` : ''}`;
}

let toastTimer;
function toast(text) {
  const node = $('#toast');
  // A modal dialog hides everything behind it, so the toast moves inside.
  (dialog.open ? dialog : document.body).append(node);
  node.textContent = text;
  node.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.classList.remove('on'), 3200);
}

// ------------------------------------------------------------------- Views

function actionsHtml() {
  const off = activeBox() ? '' : 'disabled';
  return `
    <div class="action-band"><div class="actions">
      <button data-act="copy" ${off}>${icon('copyFill')}${t('copy')}</button>
      <button data-act="refresh" id="refresh" ${off}>${icon('turn')}${t('refresh')}</button>
      <a href="#/change">${icon('write')}${t('change')}</a>
      <button data-act="delete-box" ${off}>${icon('cross')}${t('delete')}</button>
    </div></div>`;
}

const subjectOf = (message) => message.subject || message.excerpt || t('noSubject');

function rowHtml(message, box) {
  const unread = !message.seen && !isSeen(box, message.id);
  const name = message.fromName || message.from || t('unknownSender');
  return `
    <li><a class="row cols ${unread ? 'new' : ''}" href="#/view/${encodeURIComponent(message.id)}" data-id="${esc(message.id)}">
      <span class="who">${unread ? `<span class="dot" role="img" aria-label="${t('unread')}"></span>` : ''}<b>${esc(name)}</b>${message.fromName ? `<small>${esc(message.from)}</small>` : ''}</span>
      <span class="what">${esc(subjectOf(message))}${message.hasFiles ? icon('clip') : ''}</span>
      <span class="go">${formatShort(message.date)}${icon('next')}</span>
    </a></li>`;
}

function renderInbox() {
  const holder = $('#inbox-body');
  if (!holder) return;
  const box = activeBox();
  if (box && inbox.messages.length) {
    const focused = document.activeElement?.dataset?.id;
    holder.innerHTML = `<ul class="rows">${inbox.messages.map((m) => rowHtml(m, box)).join('')}</ul>`;
    if (focused) $(`[data-id="${CSS.escape(focused)}"]`, holder)?.focus();
  } else {
    const waiting = inbox.loaded || !box;
    holder.innerHTML = `
      <div class="empty">
        <div class="waiting" aria-hidden="true">
          <svg class="spinner" viewBox="0 0 88 88"><g fill="none" stroke="#e5e5f0" stroke-width="3" stroke-linecap="round"><path d="M30 4.500A42 42 0 0 1 76 71"/><path d="M58 83.500A42 42 0 0 1 12 17"/></g><path fill="#e5e5f0" d="M68 65v14l13-3zM20 23V9L7 12z"/></svg>
          <svg class="mail" viewBox="0 0 40 36"><path fill="#e5e5f0" d="M0 13h40v19a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z"/><path fill="#cdcdd8" d="M0 13l20 11L2 35.500a4 4 0 0 1-2-3.500z"/><path fill="#8c92a5" d="M20 0l20 11.500-20 12L0 11.500z"/></svg>
        </div>
        <strong>${waiting ? t('emptyTitle') : t('openingInbox')}</strong>
        ${waiting ? `<p>${t('emptyText')}</p>` : ''}
      </div>`;
  }
  renderStatus();
}

const alertsActive = () =>
  state.alerts && 'Notification' in window && Notification.permission === 'granted';

function renderStatus() {
  $('#refresh')?.classList.toggle('spin', inbox.checking);
  const node = $('#inbox-status');
  if (!node) return;
  const box = activeBox();
  node.classList.toggle('bad', Boolean(inbox.error));
  if (inbox.error) {
    node.innerHTML = `<span class="grow" role="alert">${inbox.error}</span><button class="pill pill-line" data-act="refresh">${t('retry')}</button>`;
    return;
  }
  const checked = inbox.checkedAt ? t('checkedAt', { time: formatClock(inbox.checkedAt) }) : t('checking');
  const on = alertsActive();
  node.innerHTML = `
    <span>${box ? checked : ''}</span>
    <span class="grow">${box ? t(`keeps_${providerOf(box).keepsFor}`) : ''}</span>
    ${'Notification' in window ? `<button class="pill pill-line" data-act="alerts" aria-pressed="${on}">${icon(on ? 'bell' : 'bellOff')}${on ? t('alertsOn') : t('alertsOff')}</button>` : ''}`;
}

const inboxHtml = () => `
  <section class="panel" aria-label="${t('inbox')}">
    <div class="cols cols-head" aria-hidden="true"><span>${t('sender')}</span><span>${t('subject')}</span><span>${t('view')}</span></div>
    <div class="inbox-head"><b>${t('inbox')}</b><button class="pill" data-act="new-box">${t('newAddress')}${icon('plus')}</button></div>
    <div id="inbox-body"></div>
    <div class="status" id="inbox-status"></div>
  </section>`;

function readingHtml(except = '') {
  const items = Object.entries(ARTICLES).filter(([slug]) => slug !== except);
  return `
    <aside class="reading">
      <h2>${t('popular')}</h2>
      <ul>${items
        .map(
          ([slug, article]) =>
            `<li><a href="#/article/${slug}"><img src="${article.image}" alt="" width="96" height="96" loading="lazy"><b>${article[state.lang].title}</b></a></li>`,
        )
        .join('')}</ul>
    </aside>`;
}

function pageHtml(page, { heading = 'h1', stamp = false } = {}) {
  return `
    <div class="split">
      <article class="prose"><${heading}>${page.title}</${heading}>${page.body}${stamp ? `<p class="stamp">${t('updated')}</p>` : ''}</article>
      ${readingHtml()}
    </div>`;
}

function articleHtml(slug) {
  const article = ARTICLES[slug];
  const text = article[state.lang];
  return `
    <div class="split">
      <article class="prose">
        <img class="hero" src="${article.image}" alt="" width="560" height="560">
        <h1>${text.title}</h1><p>${text.intro}</p>${text.body}
      </article>
      ${readingHtml(slug)}
    </div>`;
}

function formatSize(bytes) {
  if (!bytes) return '';
  return bytes < 1048576 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
}

function filesHtml(data) {
  if (!data.fileCount) return '';
  const canDownload = data.files.some((f) => f.url);
  const items = data.files.map((file, index) => {
    const label = `${icon('clip')}${esc(file.name)} ${formatSize(file.size)}`;
    return file.url
      ? `<li><button class="pill pill-line" data-act="file" data-index="${index}">${label}</button></li>`
      : `<li><span class="file-name">${label}</span></li>`;
  });
  return `
    <section class="files">
      <h2>${t('attachments')} (${data.fileCount})</h2>
      <ul>${items.join('')}</ul>
      ${canDownload ? '' : `<p>${t('namesOnly')}</p>`}
    </section>`;
}

function renderMail() {
  const holder = $('#mail');
  if (!holder || !mail) return;
  const box = activeBox();
  const tools = `
    <div class="tools">
      <a class="pill pill-dark" href="#/">${icon('back')}${t('back')}</a>
      <span class="grow"></span>
      ${mail.data && box && providerOf(box).hasSource ? `<button class="pill pill-dark" data-act="source">${icon('download')}${t('source')}</button>` : ''}
      ${mail.data ? `<button class="pill pill-dark" data-act="delete-mail">${icon('trash')}${t('delete')}</button>` : ''}
    </div>`;

  if (!mail.data) {
    holder.innerHTML = `${tools}<div class="empty" ${mail.error ? 'role="alert"' : ''}>${
      mail.error
        ? `<strong>${mail.error}</strong><button class="pill pill-line" data-act="reload-mail">${t('retry')}</button>`
        : `<svg class="i spinner" viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 1 9 9"/></svg><p>${t('loading')}</p>`
    }</div>`;
    return;
  }

  const { data } = mail;
  const hasBody = Boolean((data.html || data.text).trim());
  const built = buildMailDocument(data, mail.showImages);
  const sender = data.fromName ? `${data.fromName} <${data.from}>` : data.from || t('unknownSender');
  holder.innerHTML = `
    ${tools}
    <div class="mail-head">
      <h1 tabindex="-1">${esc(data.subject || t('noSubject'))}</h1>
      <dl><dt>${t('from')}</dt><dd>${esc(sender)}</dd><dt>${t('date')}</dt><dd>${formatFull(data.date)}</dd></dl>
    </div>
    ${built.hasRemoteImages && !mail.showImages ? `<div class="note"><span>${t('imagesBlocked')}</span><button class="pill pill-line" data-act="images">${icon('image')}${t('showImages')}</button></div>` : ''}
    ${hasBody ? '' : `<div class="empty"><p>${t('emptyMessage')}</p></div>`}
    ${filesHtml(data)}`;

  if (!hasBody) return;
  const frame = document.createElement('iframe');
  frame.className = 'mail-frame';
  frame.title = t('messageBody');
  // No allow-scripts: same-origin is only there so the height can be measured.
  frame.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox');
  frame.srcdoc = built.doc;
  const fit = () => {
    const root = frame.contentDocument?.documentElement;
    if (!root) return;
    frame.style.height = '0';
    frame.style.height = `${Math.min(root.scrollHeight + 2, 20000)}px`;
  };
  frame.addEventListener('load', () => {
    fit();
    frame.contentDocument.querySelectorAll('img').forEach((img) => {
      img.addEventListener('load', fit);
      img.addEventListener('error', fit);
    });
    let width = frame.clientWidth;
    new ResizeObserver(() => {
      if (frame.clientWidth === width) return;
      width = frame.clientWidth;
      fit();
    }).observe(frame);
  });
  const files = $('.files', holder);
  if (files) files.before(frame);
  else holder.append(frame);
}

function renderForm() {
  const holder = $('#change');
  if (!holder || !form) return;
  const chosen = form.domains.find((d) => d.domain === form.domain);
  const note = chosen?.provider === 'mailgw' ? 'privateNote' : 'publicNote';
  holder.innerHTML = `
    <form class="form" data-form="change" novalidate>
      <h1 tabindex="-1">${t('changeTitle')}</h1>
      <p>${t('changeText')}</p>
      <div class="form-row">
        <label>${t('name')}
          <input name="name" value="${esc(form.name)}" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="30" ${form.error ? 'aria-invalid="true" aria-describedby="form-error"' : ''}>
        </label>
        <label>${t('domain')}
          <select name="domain">${form.domains
            .map((d) => `<option ${d.domain === form.domain ? 'selected' : ''}>${esc(d.domain)}</option>`)
            .join('')}</select>
        </label>
      </div>
      ${form.error ? `<p class="bad" id="form-error" role="alert">${form.error}</p>` : ''}
      <p>${t(note, { domain: esc(form.domain) })}</p>
      <div class="buttons">
        <button class="pill pill-green" type="submit" ${form.busy ? 'disabled' : ''}>${icon('check')}${form.busy ? t('saving') : t('save')}</button>
        <button class="pill pill-line" type="button" data-act="random-name" ${form.busy ? 'disabled' : ''}>${icon('dice')}${t('random')}</button>
      </div>
    </form>`;
}

// Makes a Gmail address on the spot if the site can, otherwise leads to the page about it.
const refusedHtml = () =>
  gmailReady
    ? `<div class="refused"><span>${t('refused')} <a href="#/gmail">${t('sharedMore')}</a></span><button class="pill pill-green" data-act="new-gmail" ${gmailBusy ? 'disabled' : ''}>${icon('plus')}${t(gmailBusy ? 'sharedMaking' : 'sharedMake')}</button></div>`
    : `<a class="refused" href="#/gmail"><span>${t('refused')} <b>${t('refusedLink')}</b></span>${icon('next')}</a>`;

function renderRefused() {
  const node = $('.refused', main);
  if (node) node.outerHTML = refusedHtml();
}

function renderGmail() {
  const holder = $('#gmail');
  if (!holder || !gmail) return;
  const rows = gmail.made.map(
    (address, index) => `
      <li><span><small>${t(index ? 'gmailTagged' : 'gmailDotted')}</small><b>${esc(address).replace('@', '<wbr>@')}</b></span>
      <button class="pill pill-green" type="button" data-act="copy-gmail" data-index="${index}" aria-label="${t('copy')} ${esc(address)}">${icon('copy')}${t('copy')}</button></li>`,
  );
  const shared = gmailReady
    ? `
      <h1 tabindex="-1">${t('sharedTitle')}</h1>
      <p>${t('sharedText')}</p>
      <div class="buttons"><button class="pill pill-green" type="button" data-act="new-gmail" ${gmailBusy ? 'disabled' : ''}>${icon('plus')}${t(gmailBusy ? 'sharedMaking' : 'sharedMake')}</button></div>
      <p>${t('sharedNote')}</p>
      <hr>
      <h2>${t('ownTitle')}</h2>`
    : `<h1 tabindex="-1">${t('gmailTitle')}</h1>`;
  holder.innerHTML = `
    <form class="form" data-form="gmail" novalidate>
      ${shared}
      <p>${t('gmailText')}</p>
      <label>${t('gmailYours')}
        <input name="gmail" type="email" inputmode="email" value="${esc(gmail.text)}" placeholder="name@gmail.com" autocomplete="email" autocapitalize="none" spellcheck="false" ${gmail.error ? 'aria-invalid="true" aria-describedby="gmail-error"' : ''}>
      </label>
      ${gmail.error ? `<p class="bad" id="gmail-error" role="alert">${t('gmailError')}</p>` : ''}
      ${rows.length ? `<ul class="made">${rows.join('')}</ul>` : ''}
      <div class="buttons">
        <button class="pill ${rows.length || gmailReady ? 'pill-line' : 'pill-green'}" type="submit">${icon(rows.length ? 'dice' : 'check')}${t(rows.length ? 'gmailAnother' : 'gmailMake')}</button>
        ${rows.length ? `<a class="pill pill-line" href="https://mail.google.com/" target="_blank" rel="noopener noreferrer">${t('gmailOpen')}</a>` : ''}
      </div>
      <p>${t('gmailNote')}</p>
    </form>`;
}

function submitGmail() {
  gmail.text = $('[name="gmail"]', main).value.trim();
  const name = gmailName(gmail.text);
  gmail.error = !name;
  gmail.made = name ? [dotted(name, [gmail.text, gmail.made[0] || '']), tagged(name)] : [];
  if (name) {
    state.gmail = gmail.text;
    save();
  }
  renderGmail();
  if (name) $('.made button', main).focus();
  else $('[name="gmail"]', main).focus();
}

async function findGmail() {
  const ready = await hasGmail();
  if (ready === Boolean(gmailReady)) return;
  gmailReady = ready;
  renderRefused();
  if (!gmail) return;
  gmail.text = $('[name="gmail"]', main).value.trim();
  const typing = document.activeElement?.name === 'gmail';
  renderGmail();
  $(typing ? '[name="gmail"]' : 'h1', main).focus({ preventScroll: true });
}

function renderMain() {
  const { page, arg } = route;
  let html = '';
  if (page === 'view') html += '<section class="panel" id="mail"></section>';
  else if (page === 'change') html += `<section class="panel" id="change"></section>${refusedHtml()}`;
  else if (page === 'gmail') html += '<section class="panel" id="gmail"></section>';
  else if (page === 'home') html += refusedHtml() + inboxHtml() + pageHtml(PAGES.about[state.lang], { heading: 'h1' });
  else if (page === 'article') html += articleHtml(arg);
  else if (PAGES[page]) html += pageHtml(PAGES[page][state.lang], { stamp: page !== 'faq' });
  else html += pageHtml({ title: t('notFound'), body: `<p>${t('notFoundText')}</p>` });
  main.innerHTML = `${actionsHtml()}<div class="wrap">${html}</div>`;
  renderInbox();
  renderMail();
  renderForm();
  renderGmail();
  document.querySelectorAll('.menu-list a').forEach((a) => {
    const current = a.getAttribute('href') === `#/${page === 'home' ? '' : page}`;
    a.toggleAttribute('aria-current', current);
    if (current) a.setAttribute('aria-current', 'page');
  });
  updateTitle();
}

function renderAll() {
  renderShell();
  renderBand();
  renderMain();
}

// ----------------------------------------------------------------- Routing

function readRoute() {
  const [page = '', ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  const arg = rest.join('/');
  if (page === '') return { page: 'home', arg: '' };
  if (page === 'article' && !Object.hasOwn(ARTICLES, arg)) return { page: 'missing', arg: '' };
  if (page === 'about') return { page: 'missing', arg: '' };
  return { page, arg };
}

function openShared(code) {
  // Replace the address bar entry first, so the key doesn't stay in history.
  history.replaceState(null, '', '#/');
  const box = boxFromShareCode(code);
  if (!box) {
    toast(t('badLink'));
    return;
  }
  const known = state.boxes.some((b) => b.id === box.id);
  if (known) state.active = box.id;
  else if (state.boxes.length >= MAX_BOXES) toast(t('err_full'));
  else addBox(box);
  save();
}

function onRoute(event) {
  let next = readRoute();
  if (next.page === 'open') {
    openShared(next.arg);
    next = readRoute();
    if (event) {
      resetInbox();
      renderBand();
      check();
    }
  }
  route = next;
  mail = null;
  form = null;
  gmail = route.page === 'gmail' ? { text: state.gmail || '', error: false, made: [] } : null;
  if (route.page === 'view') {
    let id = '';
    try {
      id = decodeURIComponent(route.arg);
    } catch {
      // A broken link simply finds no email.
    }
    mail = { id, data: null, error: '', showImages: false };
    loadMail();
  }
  if (route.page === 'change') openForm();
  renderMain();
  if (['home', 'change', 'gmail'].includes(route.page)) findGmail();
  if (!event) return;
  const heading = route.page === 'home' ? null : $('h1', main);
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    (heading.closest('.panel') || heading.closest('.split')).scrollIntoView();
  } else if (route.page === 'home') {
    scrollTo(0, 0);
  } else {
    $('#mail')?.scrollIntoView();
  }
}

// ----------------------------------------------------------------- Mailbox

function resetInbox() {
  Object.assign(inbox, {
    boxId: state.active,
    messages: [],
    loaded: false,
    checking: false,
    checkedAt: 0,
    error: '',
    fails: 0,
  });
}

let pollTimer;
function schedule() {
  clearTimeout(pollTimer);
  const base = document.hidden ? POLL_HIDDEN_MS : POLL_MS;
  pollTimer = setTimeout(check, Math.min(base * 2 ** inbox.fails, POLL_MAX_MS));
}

function notify(box, fresh) {
  if (!alertsActive() || !document.hidden) return;
  for (const message of fresh.slice(0, 3)) {
    try {
      const note = new Notification(message.subject || message.excerpt || t('newMail'), {
        body: message.fromName || message.from,
        icon: 'img/icon.svg',
        tag: message.id,
      });
      note.onclick = () => {
        focus();
        if (state.active === box.id) location.hash = `#/view/${encodeURIComponent(message.id)}`;
        note.close();
      };
    } catch {
      // Some mobile browsers only allow notifications from a service worker.
    }
  }
}

async function check() {
  clearTimeout(pollTimer);
  const box = activeBox();
  if (!box || (inbox.checking && inbox.boxId === box.id)) return;
  if (inbox.boxId !== box.id) resetInbox();
  inbox.checking = true;
  renderStatus();
  try {
    const session = box.sid + box.token;
    const messages = (await providerOf(box).list(box)).sort((a, b) => b.date - a.date);
    if (session !== box.sid + box.token) save();
    if (state.active !== box.id) return;
    const known = new Set(inbox.messages.map((m) => m.id));
    const fresh = inbox.loaded ? messages.filter((m) => !known.has(m.id)) : [];
    const changed = !inbox.loaded || messages.length !== inbox.messages.length || fresh.length > 0;
    Object.assign(inbox, { messages, loaded: true, checkedAt: Date.now(), error: '', fails: 0 });
    if (fresh.length) {
      notify(box, fresh);
      toast(`${t('newMail')}: ${subjectOf(fresh[0])}`);
    }
    inbox.checking = false;
    if (changed) renderInbox();
    else renderStatus();
    updateTitle();
  } catch (err) {
    if (state.active !== box.id) return;
    inbox.checking = false;
    inbox.error = errorText(err);
    inbox.fails += 1;
    renderInbox();
  } finally {
    if (state.active === box.id) schedule();
  }
}

async function newRandomBox() {
  if (creating) return false;
  creating = true;
  createError = '';
  renderBand();
  try {
    addBox(await createRandomBox());
    return true;
  } catch (err) {
    createError = errorText(err);
    return false;
  } finally {
    creating = false;
    resetInbox();
    renderBand();
    renderMain();
    check();
  }
}

function switchTo(id) {
  state.active = id;
  save();
  resetInbox();
  renderBand();
  if (location.hash.replace(/^#\/?/, '')) location.hash = '#/';
  else renderMain();
  check();
}

async function deleteBox(id) {
  const box = state.boxes.find((b) => b.id === id);
  if (!box) return;
  const wasActive = id === state.active;
  const messageIds = wasActive ? inbox.messages.map((m) => m.id) : [];
  // The address leaves this browser even if the mail server can't be reached.
  providerOf(box)
    .destroy(box, messageIds)
    .catch(() => {});
  dropBox(id);
  if (!wasActive) return;
  state.active = '';
  save();
  resetInbox();
  if (location.hash.replace(/^#\/?/, '')) location.hash = '#/';
  if (await newRandomBox()) toast(t('addressDeleted'));
}

async function loadMail() {
  const box = activeBox();
  const current = mail;
  if (!box) {
    current.error = t('err_gone');
    renderMail();
    return;
  }
  try {
    const data = await providerOf(box).read(box, current.id);
    markSeen(box, current.id);
    if (mail !== current) return;
    current.data = data;
  } catch (err) {
    if (mail !== current) return;
    current.error = errorText(err);
  }
  renderMail();
  updateTitle();
  $('h1', main)?.focus({ preventScroll: true });
}

async function openForm() {
  const current = { name: randomName(), domains: [], domain: '', error: '', busy: false };
  form = current;
  const box = activeBox();
  current.domains = GUERRILLA_DOMAINS.map((domain) => ({ provider: 'guerrilla', domain }));
  current.domain = current.domains[0].domain;
  const domains = await availableDomains();
  if (form !== current || current.busy) return;
  current.domains = domains;
  const inUse = box?.address.split('@')[1];
  if (domains.some((d) => d.domain === inUse)) current.domain = inUse;
  readForm();
  renderFormKeepingFocus();
}

function readForm() {
  const node = $('[data-form="change"]');
  if (!node || !form) return;
  form.name = node.elements.name.value.trim().toLowerCase();
  if (node.elements.domain.dataset.touched) form.domain = node.elements.domain.value;
}

function renderFormKeepingFocus() {
  const name = document.activeElement?.closest?.('[data-form]') ? document.activeElement.name : '';
  const caret = document.activeElement?.selectionStart;
  renderForm();
  const field = name && $(`[name="${name}"]`, $('#change'));
  if (!field) return;
  field.focus({ preventScroll: true });
  if (typeof caret === 'number' && field.setSelectionRange) field.setSelectionRange(caret, caret);
}

async function submitForm() {
  readForm();
  const current = form;
  const chosen = current.domains.find((d) => d.domain === current.domain);
  const known = state.boxes.find((b) => b.address === `${current.name}@${current.domain}`);
  if (known) {
    switchTo(known.id);
    toast(t('changed'));
    return;
  }
  current.error = '';
  if (!isValidName(current.name)) current.error = t('err_invalid');
  else if (state.boxes.length >= MAX_BOXES) current.error = t('err_full');
  if (current.error) {
    renderForm();
    $('[name="name"]', main).focus();
    return;
  }
  current.busy = true;
  renderForm();
  try {
    const box = await createBox(current.name, chosen.provider, chosen.domain);
    addBox(box);
    switchTo(box.id);
    toast(t('changed'));
  } catch (err) {
    current.busy = false;
    current.error = errorText(err);
    renderForm();
  }
}

// ----------------------------------------------------------------- Dialogs

function openDialog(title, body) {
  dialog.innerHTML = `
    <div class="dlg-head"><h2 id="dialog-title">${title}</h2><button data-act="close" aria-label="${t('close')}">${icon('close')}</button></div>${body}`;
  if (!dialog.open) dialog.showModal();
}

const shareUrl = (box) => `${location.origin}${location.pathname}#/open/${shareCode(box)}`;

function showQr() {
  const qr = qrcode(0, 'M');
  qr.addData(shareUrl(activeBox()));
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) if (qr.isDark(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1z`;
  openDialog(
    t('qrTitle'),
    `<p>${t('qrText')}</p>
     <svg class="qr" viewBox="0 0 ${size + 8} ${size + 8}" role="img" aria-label="QR" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#21232a"/></svg>
     <div class="buttons"><button class="pill pill-line" data-act="copy-link">${icon('copy')}${t('copyLink')}</button></div>`,
  );
}

function showBoxes() {
  const full = state.boxes.length >= MAX_BOXES;
  openDialog(
    t('myAddresses'),
    `<p>${full ? t('err_full') : t('boxesText')}</p>
     <ul class="boxes">${state.boxes
       .map((box) => {
         const address = esc(box.address);
         const current = box.id === state.active;
         return `<li>
           <button class="use" data-act="use" data-id="${esc(box.id)}" aria-label="${t('useThis', { address })}">${address}${current ? `<small>${t('current')}</small>` : ''}</button>
           <button class="del" data-act="ask-delete" data-id="${esc(box.id)}" aria-label="${t('deleteThis', { address })}">${icon('trash')}</button>
         </li>`;
       })
       .join('')}</ul>
     <div class="buttons"><button class="pill pill-green" data-act="new-box" ${full ? 'disabled' : ''}>${icon('plus')}${t('newAddress')}</button></div>`,
  );
}

function askDelete(id) {
  const box = state.boxes.find((b) => b.id === id);
  if (!box) return;
  openDialog(
    t('confirmTitle'),
    `<p>${t('confirmText', { address: `<strong>${esc(box.address)}</strong>` })}</p>
     <div class="buttons">
       <button class="pill pill-red" data-act="confirm-delete" data-id="${esc(id)}">${icon('trash')}${t('delete')}</button>
       <button class="pill pill-line" data-act="close">${t('cancel')}</button>
     </div>`,
  );
}

// ----------------------------------------------------------------- Actions

async function copyText(text, field) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and embedded previews: copy from a selected field.
    const temp = field || Object.assign(document.createElement('textarea'), { value: text });
    if (!field) (dialog.open ? dialog : document.body).append(temp);
    temp.focus();
    temp.select();
    const done = document.execCommand('copy');
    if (!field) temp.remove();
    return done;
  }
}

function saveFile(blob, name) {
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function closeMenu() {
  const list = $('#menu-list');
  if (!list || list.hidden) return;
  list.hidden = true;
  $('[data-act="menu"]').setAttribute('aria-expanded', 'false');
}

const ACTIONS = {
  skip(_, event) {
    event.preventDefault();
    main.focus();
  },
  menu(button) {
    const list = $('#menu-list');
    list.hidden = !list.hidden;
    button.setAttribute('aria-expanded', String(!list.hidden));
  },
  lang() {
    readForm();
    if (gmail) gmail.text = $('[name="gmail"]', main).value.trim();
    state.lang = state.lang === 'bn' ? 'en' : 'bn';
    save();
    if (form) form.error = '';
    if (inbox.error) check();
    renderAll();
    // Phones only show the switch in the footer.
    const pill = $('#top [data-act="lang"]');
    (pill.offsetParent ? pill : $('#footer [data-act="lang"]')).focus({ preventScroll: true });
  },
  async copy() {
    const box = activeBox();
    if (box) toast((await copyText(box.address, $('#address'))) ? t('copied') : t('copyFailed'));
  },
  async 'copy-gmail'(button) {
    toast((await copyText(gmail.made[button.dataset.index])) ? t('copied') : t('copyFailed'));
  },
  async 'copy-link'() {
    if (await copyText(shareUrl(activeBox()))) toast(t('linkCopied'));
  },
  refresh() {
    inbox.fails = 0;
    if (route.page !== 'home') location.hash = '#/';
    check();
  },
  'retry-create': newRandomBox,
  qr: showQr,
  boxes: showBoxes,
  close: () => dialog.close(),
  use(button) {
    dialog.close();
    switchTo(button.dataset.id);
  },
  async 'new-box'(button) {
    if (state.boxes.length >= MAX_BOXES) {
      toast(t('err_full'));
      return;
    }
    button.disabled = true;
    const made = await newRandomBox();
    dialog.close();
    if (!made) toast(createError);
    else if (route.page !== 'home') location.hash = '#/';
  },
  async 'new-gmail'() {
    if (state.boxes.length >= MAX_BOXES) {
      toast(t('err_full'));
      return;
    }
    gmailBusy = true;
    renderGmail();
    renderRefused();
    try {
      const box = await createGmailBox();
      addBox(box);
      switchTo(box.id);
      toast(t('changed'));
    } catch (err) {
      toast(errorText(err));
    }
    gmailBusy = false;
    renderGmail();
    renderRefused();
  },
  'delete-box'() {
    if (inbox.messages.length) askDelete(state.active);
    else deleteBox(state.active);
  },
  'ask-delete': (button) => askDelete(button.dataset.id),
  'confirm-delete'(button) {
    dialog.close();
    deleteBox(button.dataset.id);
  },
  async alerts() {
    if (alertsActive()) state.alerts = false;
    else {
      state.alerts = (await Notification.requestPermission()) === 'granted';
      if (!state.alerts) toast(t('alertsBlocked'));
    }
    save();
    renderStatus();
  },
  images() {
    mail.showImages = true;
    renderMail();
  },
  'reload-mail'() {
    mail.error = '';
    renderMail();
    loadMail();
  },
  async 'delete-mail'(button) {
    button.disabled = true;
    const box = activeBox();
    const { id } = mail;
    try {
      await providerOf(box).remove(box, id);
      inbox.messages = inbox.messages.filter((m) => m.id !== id);
      toast(t('emailDeleted'));
      location.hash = '#/';
    } catch (err) {
      button.disabled = false;
      toast(errorText(err));
    }
  },
  async source(button) {
    button.disabled = true;
    try {
      const box = activeBox();
      const text = await providerOf(box).source(box, mail.id);
      saveFile(new Blob([text], { type: 'message/rfc822' }), 'email.eml');
    } catch (err) {
      toast(errorText(err));
    }
    button.disabled = false;
  },
  async file(button) {
    const file = mail.data.files[button.dataset.index];
    button.disabled = true;
    try {
      const box = activeBox();
      saveFile(await providerOf(box).file(box, file.url, mail.id), file.name);
    } catch (err) {
      toast(errorText(err));
    }
    button.disabled = false;
  },
  'random-name'() {
    readForm();
    form.name = randomName();
    form.error = '';
    renderForm();
    $('[data-act="random-name"]').focus();
  },
};

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-act]');
  if (!event.target.closest('.menu') || event.target.closest('.menu-list a')) closeMenu();
  if (target) ACTIONS[target.dataset.act](target, event);
  else if (event.target === dialog) dialog.close(); // a click on the backdrop
});
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || $('#menu-list')?.hidden !== false) return;
  closeMenu();
  $('[data-act="menu"]').focus();
});
document.addEventListener('focusin', (event) => {
  if (event.target.id === 'address') event.target.select();
  if (!event.target.closest('.menu')) closeMenu();
});
document.addEventListener('submit', (event) => {
  event.preventDefault();
  if (event.target.dataset.form === 'gmail') submitGmail();
  else submitForm();
});
document.addEventListener('change', (event) => {
  if (event.target.name !== 'domain' || !form) return;
  event.target.dataset.touched = '1';
  readForm();
  renderFormKeepingFocus();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && Date.now() - inbox.checkedAt > POLL_MS) check();
});
addEventListener('online', () => {
  if (activeBox()) check();
  else newRandomBox();
});
addEventListener('hashchange', onRoute);
onExternalChange(() => {
  if (state.active !== inbox.boxId) {
    resetInbox();
    renderAll();
    check();
  }
});

// Start
if (!activeBox()) state.active = state.boxes[0]?.id || '';
renderShell();
onRoute();
renderBand();
if (activeBox()) check();
else newRandomBox();
