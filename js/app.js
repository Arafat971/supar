import {
  DEMO_CALLS, DEMO_CONTACTS, DEMO_TRANSACTIONS, DEMO_USER, DESTINATIONS, LANGUAGES, ROUTES,
} from './data.js';
import { isRTL, languageInfo, translate } from './i18n.js';
import {
  avatar, brandMark, emptyState, errorState, escapeHtml, icon, loadingState,
} from './components.js';
import { renderPage } from './pages.js';
import { pageMetadata } from './metadata.js';
import { buildGlobalSearchResults } from './search.js';
import {
  clearSession, getSession, isLiveEnabled, isLiveRequested, liveAccountData, liveCall, liveCheckout, liveSignIn, liveSignUp,
} from './live-api.js';

const STORAGE_KEY = 'chatpay-frontend-prototype-v1';
const app = document.querySelector('#app');
const modalRoot = document.querySelector('#modal-root');
const toastRoot = document.querySelector('#toast-root');

const defaults = {
  lang: 'en',
  theme: 'light',
  user: { ...DEMO_USER },
  balance: DEMO_USER.balance,
  points: DEMO_USER.points,
  streak: DEMO_USER.streak,
  calls: [...DEMO_CALLS],
  contacts: [...DEMO_CONTACTS],
  transactions: [...DEMO_TRANSACTIONS],
  dailyClaimed: false,
  demoError: false,
  settings: { callAlerts: true, rewardAlerts: true, emailUpdates: false },
};

function readStoredState() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      ...stored,
      user: { ...DEMO_USER, ...(stored.user || {}) },
      settings: { ...defaults.settings, ...(stored.settings || {}) },
    };
  } catch {
    return {};
  }
}

const state = { ...defaults, ...readStoredState() };
const liveRequested = isLiveRequested();
const liveEnabled = isLiveEnabled();
if (liveEnabled) {
  const session = getSession();
  const metadata = session?.user?.user_metadata || {};
  if (session?.user) {
    state.user = {
      ...state.user,
      id: session.user.id,
      name: metadata.full_name || state.user.name,
      firstName: (metadata.full_name || state.user.name).split(' ')[0],
      email: session.user.email || state.user.email,
      phone: session.user.phone || state.user.phone,
      country: metadata.country || state.user.country,
    };
  }
}
let renderTimer;
let renderSequence = 0;

function saveState() {
  state.user.balance = state.balance;
  state.user.points = state.points;
  state.user.streak = state.streak;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      lang: state.lang,
      theme: state.theme,
      user: state.user,
      balance: state.balance,
      points: state.points,
      streak: state.streak,
      calls: state.calls,
      contacts: state.contacts,
      transactions: state.transactions,
      dailyClaimed: state.dailyClaimed,
      settings: state.settings,
    }));
  } catch {
    // The prototype still works when storage is unavailable.
  }
}

async function refreshLiveWallet() {
  if (!liveEnabled || !getSession()) return;
  try {
    const data = await liveAccountData();
    if (data) {
      state.balance = data.balance;
      state.calls = data.calls;
      state.transactions = data.transactions;
      saveState();
      queueRender(false);
    }
  } catch (error) {
    showToast(error.message || 'Wallet could not be refreshed.', 'error');
  }
}

function handleLiveReturn() {
  if (!liveEnabled) return;
  const query = window.location.hash.split('?')[1] || '';
  const params = new URLSearchParams(query);
  if (params.get('payment') === 'success') {
    showToast('Payment return received. Your wallet updates after Stripe confirmation.', 'info');
    refreshLiveWallet();
  } else if (params.get('payment') === 'cancelled') {
    showToast('Checkout was cancelled. No payment was completed.', 'info');
  }
}

function currentQuery() {
  return new URLSearchParams(window.location.hash.split('?')[1] || '');
}

function currentRoute() {
  const requested = window.location.hash.replace(/^#\/?/, '').split('?')[0] || 'home';
  return ROUTES.some((route) => route.id === requested) ? requested : 'home';
}

function t(key, variables) {
  return translate(state.lang, key, variables);
}

function ctx() {
  return { state, t, routes: ROUTES, query: currentQuery(), live: liveEnabled, liveRequested };
}

function applyPreferences(route = currentRoute()) {
  const language = languageInfo(state.lang);
  const metadata = pageMetadata(route, state.lang);
  document.documentElement.lang = state.lang;
  document.documentElement.dir = isRTL(state.lang) ? 'rtl' : 'ltr';
  document.documentElement.dataset.theme = state.theme;
  document.body.classList.toggle('rtl', isRTL(state.lang));
  document.title = metadata.title;
  document.querySelector('meta[name="description"]')?.setAttribute('content', metadata.description);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'dark' ? '#071B17' : '#073F35');
}

function navLink(route, activeRoute, mobile = false) {
  const active = activeRoute === route.id || (route.id === 'wallet' && ['add-money', 'transactions'].includes(activeRoute));
  return `<a class="nav-link ${active ? 'is-active' : ''} ${mobile ? 'nav-link--mobile' : ''}" href="#/${route.id}" ${active ? 'aria-current="page"' : ''}><span class="nav-link__icon">${icon(route.icon, 19)}</span><span>${escapeHtml(t(route.labelKey))}</span>${route.id === 'daily-bonus' ? '<span class="nav-link__dot"></span>' : ''}</a>`;
}

function sidebar(activeRoute) {
  const groups = [
    { label: 'OVERVIEW', ids: ['dashboard'] },
    { label: 'CALLS & CONTACTS', ids: ['dialer', 'contacts', 'history', 'rates'] },
    { label: 'MONEY & REWARDS', ids: ['wallet', 'add-money', 'packages', 'transactions', 'refer', 'daily-bonus', 'earn-ads'] },
    { label: 'ACCOUNT', ids: ['agent', 'help', 'profile', 'settings'] },
  ];
  return `<aside class="sidebar" id="sidebar"><div class="sidebar__brand">${brandMark()}<span class="demo-badge">${escapeHtml(t('app.demoMode'))}</span></div><nav class="sidebar__nav" aria-label="Main navigation">${groups.map((group) => `<div class="nav-group"><span class="nav-group__label">${group.label}</span>${group.ids.map((id) => navLink(ROUTES.find((route) => route.id === id), activeRoute)).join('')}</div>`).join('')}</nav><div class="sidebar__bottom"><a class="sidebar-support" href="#/help"><span>${icon('headset', 20)}</span><div><strong>${escapeHtml(t('common.support'))}</strong><small>${escapeHtml(t('dashboard.supportText'))}</small></div>${icon('chevronRight', 15)}</a><a class="sidebar-user" href="#/profile">${avatar(state.user.name)}<div><strong>${escapeHtml(state.user.name)}</strong><small>${escapeHtml(state.user.plan)}</small></div>${icon('chevronRight', 15)}</a></div></aside>`;
}

function topbar(route) {
  const routeInfo = ROUTES.find((item) => item.id === route) || ROUTES[0];
  return `<header class="topbar"><div class="topbar__left"><button class="icon-button mobile-menu-button" data-action="mobile-menu" aria-label="Open navigation">${icon('menu', 22)}</button><div class="topbar__title"><span>CHAT -Pay <i>/</i> ${escapeHtml(t('app.demoMode'))}</span><strong>${escapeHtml(t(routeInfo.labelKey))}</strong></div></div><div class="topbar__actions"><button class="topbar-search" data-action="global-search" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">${icon('search', 17)}<span>${escapeHtml(t('common.search'))}</span><kbd>⌘ K</kbd></button><label class="language-select" title="Interface language">${icon('globe', 17)}<select data-language aria-label="Interface language">${LANGUAGES.map((language) => `<option value="${language.code}" ${language.code === state.lang ? 'selected' : ''}>${language.native}</option>`).join('')}</select>${icon('chevronDown', 13)}</label><button class="icon-button theme-toggle" data-action="toggle-theme" aria-label="Toggle dark mode">${icon(state.theme === 'dark' ? 'sun' : 'moon', 19)}</button><button class="icon-button notification-button" data-action="notifications" aria-label="Notifications">${icon('bell', 19)}<span></span></button><a class="topbar-avatar" href="#/profile" aria-label="Open profile">${avatar(state.user.name)}</a></div></header>`;
}

function bottomNavigation(activeRoute) {
  const items = [
    { id: 'dashboard', label: t('nav.dashboard'), icon: 'grid' },
    { id: 'dialer', label: t('nav.dialerShort'), icon: 'phone' },
    { id: 'wallet', label: t('nav.walletShort'), icon: 'wallet' },
    { id: 'history', label: t('nav.history'), icon: 'history' },
  ];
  return `<nav class="bottom-nav" aria-label="Mobile navigation">${items.map((item) => `<a class="bottom-nav__item ${activeRoute === item.id || (item.id === 'wallet' && ['add-money', 'transactions'].includes(activeRoute)) ? 'is-active' : ''}" href="#/${item.id}">${icon(item.icon, 21)}<span>${escapeHtml(item.label)}</span></a>`).join('')}<button class="bottom-nav__item" data-action="mobile-menu">${icon('menu', 21)}<span>${escapeHtml(t('common.more'))}</span></button></nav>`;
}

function mobileDrawer(activeRoute) {
  return `<div class="drawer-overlay" data-action="close-drawer"></div><aside class="mobile-drawer" id="mobile-drawer" aria-label="Mobile navigation"><div class="mobile-drawer__header">${brandMark()}<button class="icon-button" data-action="close-drawer" aria-label="Close navigation">${icon('x', 21)}</button></div><nav>${ROUTES.filter((route) => !['home', 'login', 'register'].includes(route.id)).map((route) => navLink(route, activeRoute, true)).join('')}</nav><div class="mobile-drawer__footer"><a href="#/login">${icon('logout', 17)} ${escapeHtml(t('nav.login'))}</a><span>${escapeHtml(t('app.demoNotice'))}</span></div></aside>`;
}

function appShell(content, route) {
  return `<div class="app-shell">${sidebar(route)}<div class="main-shell">${topbar(route)}<main class="main-content" id="main-content">${content}</main></div>${bottomNavigation(route)}${mobileDrawer(route)}</div>`;
}

function searchRoutes() {
  return ROUTES.map((route) => ({ ...route, label: t(route.labelKey) }));
}

function globalSearchResultsMarkup(results) {
  if (!results.length) {
    return `<div class="search-empty">${icon('search', 24)}<strong>${escapeHtml(t('search.noResultsTitle'))}</strong><p>${escapeHtml(t('search.noResultsText'))}</p></div>`;
  }
  const kindLabels = { Page: t('search.page'), Contact: t('search.contact'), Destination: t('search.destination') };
  return results.map((result) => {
    const subtitle = result.kind === 'Page' ? t('search.pageSubtitle') : result.subtitle;
    return `<a class="search-result" href="${escapeHtml(result.href)}" data-action="close-modal"><span class="search-result__icon">${icon(result.icon, 18)}</span><span class="search-result__copy"><small>${escapeHtml(kindLabels[result.kind] || result.kind)}</small><strong>${escapeHtml(result.title)}</strong><small>${escapeHtml(subtitle)}</small></span>${icon('arrowRight', 14)}</a>`;
  }).join('');
}

function updateGlobalSearchResults(query) {
  const container = document.querySelector('[data-global-search-results]');
  if (!container) return;
  const results = buildGlobalSearchResults(query, {
    routes: searchRoutes(), contacts: state.contacts, destinations: DESTINATIONS,
  });
  container.innerHTML = globalSearchResultsMarkup(results);
}

function applyInitialSearches() {
  document.querySelectorAll('[data-live-search]').forEach((input) => {
    if (input.value.trim()) input.dispatchEvent(new window.Event('input', { bubbles: true }));
  });
}

function render() {
  const route = currentRoute();
  applyPreferences(route);
  const sequence = ++renderSequence;
  const isPublic = ['home', 'login', 'register'].includes(route);
  try {
    if (isPublic) {
      app.innerHTML = renderPage(route, ctx());
    } else {
      const content = state.loading
        ? `<div class="page">${loadingState(t('common.loading'))}</div>`
        : renderPage(route, ctx());
      app.innerHTML = appShell(content, route);
    }
    if (sequence === renderSequence) {
      applyInitialSearches();
      document.querySelectorAll('[data-language]').forEach((select) => { select.value = state.lang; });
    }
  } catch (error) {
    console.error(error);
    app.innerHTML = `<div class="page">${errorState(t('common.errorTitle'), t('common.errorMessage'))}</div>`;
  }
}

function queueRender(withLoading = true) {
  window.clearTimeout(renderTimer);
  if (withLoading) {
    state.loading = true;
    render();
    renderTimer = window.setTimeout(() => {
      state.loading = false;
      render();
    }, 220);
  } else {
    state.loading = false;
    render();
  }
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  toast.innerHTML = `<span>${icon(type === 'error' ? 'alert' : 'checkCircle', 18)}</span><p>${escapeHtml(message)}</p><button data-action="dismiss-toast" aria-label="Dismiss">${icon('x', 15)}</button>`;
  toastRoot.appendChild(toast);
  window.setTimeout(() => toast.remove(), 4200);
}

let modalReturnFocus = null;

function openModal(title, body, { wide = false } = {}) {
  const alreadyOpen = Boolean(modalRoot.querySelector('[data-modal-panel]'));
  if (!alreadyOpen) modalReturnFocus = document.activeElement;
  modalRoot.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal ${wide ? 'modal--wide' : ''}" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}" tabindex="-1" data-modal-panel><div class="modal__header"><h2>${escapeHtml(title)}</h2><button class="icon-button" data-action="close-modal" aria-label="Close">${icon('x', 20)}</button></div><div class="modal__body">${body}</div></section></div>`;
  document.body.classList.add('modal-open');
  const panel = modalRoot.querySelector('[data-modal-panel]');
  window.requestAnimationFrame(() => {
    const target = panel?.querySelector('[data-autofocus]')
      || panel?.querySelector('input:not([type="hidden"]), select, textarea, button, a[href]')
      || panel;
    target?.focus({ preventScroll: true });
  });
}

function closeModal() {
  if (!modalRoot.querySelector('[data-modal-panel]')) return;
  modalRoot.innerHTML = '';
  document.body.classList.remove('modal-open');
  const returnTarget = modalReturnFocus;
  modalReturnFocus = null;
  if (returnTarget?.isConnected) returnTarget.focus({ preventScroll: true });
}

function openDemoCall(name = 'destination', code = 'BD') {
  const destination = code ? `<span class="modal-country">${code} · ${escapeHtml(name)}</span>` : '';
  openModal('Demo call preview', `<div class="demo-call-modal"><span class="demo-call-modal__icon">${icon('phone', 30)}</span>${destination}<h3>${escapeHtml(name)}</h3><p>This is a frontend preview. No phone number will be dialed and no call will be connected.</p><div class="demo-notice demo-notice--warning">${icon('info', 17)} Demo mode — calls are not connected.</div><div class="modal-actions"><button class="button button--secondary" data-action="close-modal">${escapeHtml(t('common.cancel'))}</button><button class="button button--primary" data-action="confirm-demo-call">${icon('phone', 16)} Preview call</button></div></div>`);
}

function openLiveCall(name, code, phone = '', minutes = 1) {
  if (!liveEnabled) {
    openModal('Live integration not configured', `<div class="success-state"><span class="state-panel__icon">${icon('alert', 28)}</span><h3>Complete the live configuration</h3><p>The backend, Supabase Auth and provider settings must be configured before a real call can be placed. Demo mode is still available.</p><button class="button button--primary" data-action="close-modal">Close</button></div>`);
    return;
  }
  openModal('Confirm real call', `<div class="demo-call-modal"><span class="demo-call-modal__icon">${icon('phone', 30)}</span><span class="modal-country">${escapeHtml(code)} · ${escapeHtml(name)}</span><h3>Place a real call?</h3><p>This will use Twilio to place an outbound call and debit the server-calculated wallet rate.</p><form data-form="live-call" class="form-stack"><input type="hidden" name="name" value="${escapeHtml(name)}"><input type="hidden" name="destinationCode" value="${escapeHtml(code)}"><label>Phone number (E.164)<input name="phone" type="tel" value="${escapeHtml(phone)}" placeholder="+12025550147" required></label><label>Minutes<input name="minutes" type="number" min="1" max="600" value="${escapeHtml(minutes)}" required></label><div class="demo-notice demo-notice--warning">${icon('info', 17)} Real call · no demo simulation</div><div class="modal-actions"><button type="button" class="button button--secondary" data-action="close-modal">Cancel</button><button type="submit" class="button button--primary">${icon('phone', 16)} Place real call</button></div></form></div>`);
}

function copyText(text, message = 'Copied to clipboard') {
  const fallback = () => {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    showToast(message);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast(message)).catch(fallback);
  else fallback();
}

function setLoading(button, loading = true) {
  if (!button) return;
  button.disabled = loading;
  button.classList.toggle('is-loading', loading);
  if (loading) button.dataset.originalHtml = button.innerHTML;
  if (loading) button.innerHTML = `<span class="spinner"></span> Please wait…`;
  else if (button.dataset.originalHtml) button.innerHTML = button.dataset.originalHtml;
}

function downloadTransactions() {
  const rows = [['ID', 'Title', 'Date', 'Type', 'Amount', 'Status', 'Method'], ...state.transactions.map((item) => [item.id, item.title, item.date, item.type, item.amount, item.status, item.method])];
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'chat-pay-demo-transactions.csv';
  link.click();
  URL.revokeObjectURL(url);
  showToast('Demo CSV downloaded');
}

async function handleAction(action, element, event) {
  // Clicks on ordinary controls inside the modal panel must keep their native
  // behavior (especially form submit). Only the backdrop itself closes the modal.
  if (element.classList.contains('modal-backdrop') && event.target.closest('[data-modal-panel]')
    && !event.target.closest('button[data-action="close-modal"]')) return;
  const isNavigationLink = element.tagName === 'A' && action === 'close-modal';
  if (!isNavigationLink) event.preventDefault();
  switch (action) {
    case 'toggle-theme':
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState(); render();
      break;
    case 'toggle-password': {
      const input = element.parentElement.querySelector('input');
      input.type = input.type === 'password' ? 'text' : 'password';
      element.innerHTML = icon(input.type === 'password' ? 'eye' : 'eyeOff', 18);
      break;
    }
    case 'mobile-menu':
      document.body.classList.add('drawer-open');
      break;
    case 'close-drawer':
      document.body.classList.remove('drawer-open');
      break;
    case 'close-modal':
      if (isNavigationLink) { closeModal(); break; }
      if (event.target.closest('[data-modal-panel]') && !event.target.closest('button[data-action="close-modal"]')) break;
      closeModal();
      break;
    case 'dismiss-toast':
      element.closest('.toast')?.remove();
      break;
    case 'demo-call':
      if (liveRequested) openLiveCall(element.dataset.name || 'Destination', element.dataset.code || 'BD');
      else openDemoCall(element.dataset.name || 'Destination', element.dataset.code || 'BD');
      break;
    case 'confirm-demo-call':
      closeModal();
      showToast('Demo preview closed — no call was connected.', 'info');
      break;
    case 'notifications':
      openModal('Notifications', `<div class="notification-list"><div class="notification-item"><span class="notification-item__icon">${icon('gift', 19)}</span><div><strong>Your daily bonus is ready</strong><p>Claim your reward and keep your streak going.</p><a href="#/daily-bonus" data-action="close-modal">Open Daily Bonus</a></div></div><div class="notification-item"><span class="notification-item__icon">${icon('phone', 19)}</span><div><strong>New low rates this week</strong><p>Explore popular destinations from just $0.02/min.</p><a href="#/rates" data-action="close-modal">View rates</a></div></div></div>`);
      break;
    case 'global-search': {
      const results = buildGlobalSearchResults('', {
        routes: searchRoutes(), contacts: state.contacts, destinations: DESTINATIONS,
      });
      openModal(t('search.title'), `<label class="modal-search">${icon('search', 18)}<input type="search" placeholder="${escapeHtml(t('search.placeholder'))}" aria-label="${escapeHtml(t('search.placeholder'))}" autocomplete="off" data-autofocus data-global-search-input aria-controls="global-search-results"></label><div class="global-search-results" id="global-search-results" data-global-search-results aria-live="polite">${globalSearchResultsMarkup(results)}</div><p class="search-hint">${escapeHtml(t('search.hint'))}</p>`, { wide: true });
      window.setTimeout(() => document.querySelector('[data-global-search-input]')?.focus(), 0);
      break;
    }
    case 'retry':
      state.demoError = false;
      saveState(); queueRender(false);
      break;
    case 'copy-referral':
      copyText('https://chatpay.demo/r/AMINA250', 'Referral link copied');
      break;
    case 'claim-bonus': {
      if (state.dailyClaimed) { showToast('You already claimed today’s demo bonus.', 'info'); break; }
      setLoading(element, true);
      window.setTimeout(() => {
        state.dailyClaimed = true;
        state.points += 50;
        state.streak += 1;
        state.transactions.unshift({ id: `TX-${Date.now()}`, title: 'Daily bonus reward', date: 'Today', type: 'credit', amount: 5, status: 'Completed', method: 'Rewards' });
        saveState(); render(); showToast('Daily bonus claimed: +50 points');
      }, 700);
      break;
    }
    case 'watch-ad':
      openModal('Demo advertisement', `<div class="ad-preview ad-preview--${escapeHtml(element.dataset.color || 'green')}"><span>${icon('play', 34)}</span><span class="eyebrow">DEMO PARTNER</span><h3>${escapeHtml(element.dataset.title || 'A little boost for your day')}</h3><p>This simulated advertisement does not load external content.</p><div class="ad-progress"><span></span></div><small>Reward after preview: +${Number(element.dataset.reward || 10) * 10} points</small></div><div class="modal-actions"><button class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" data-action="complete-ad" data-reward="${escapeHtml(element.dataset.reward || '10')}">Complete demo preview</button></div>`);
      break;
    case 'complete-ad': {
      const reward = Number(element.dataset.reward || 10);
      state.points += reward * 10;
      state.transactions.unshift({ id: `TX-${Date.now()}`, title: 'Ad reward', date: 'Today', type: 'credit', amount: reward, status: 'Completed', method: 'Rewards' });
      saveState(); closeModal(); render(); showToast(`Demo ad reward earned: +${reward * 10} points`);
      break;
    }
    case 'select-package':
      if (liveRequested) {
        openModal('Confirm real package purchase', `<div class="package-modal"><span class="package-modal__icon">${icon('package', 28)}</span><h3>${escapeHtml(element.dataset.name)}</h3><p>${escapeHtml(element.dataset.label)}</p><strong>$${escapeHtml(element.dataset.price)}<small>/month</small></strong><div class="demo-notice demo-notice--warning">${icon('info', 16)} This opens a real Stripe Checkout. Payment is completed only on Stripe.</div><div class="modal-actions"><button class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" data-action="confirm-live-package" data-package-id="${escapeHtml(element.dataset.packageId || '')}">Continue to Stripe</button></div></div>`);
      } else {
        openModal('Choose your demo package', `<div class="package-modal"><span class="package-modal__icon">${icon('package', 28)}</span><h3>${escapeHtml(element.dataset.name)}</h3><p>${escapeHtml(element.dataset.label)}</p><strong>$${escapeHtml(element.dataset.price)}<small>/month</small></strong><div class="demo-notice">${icon('info', 16)} Package selection is a simulation. No charge will be made.</div><div class="modal-actions"><button class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" data-action="confirm-package" data-name="${escapeHtml(element.dataset.name)}">Select ${escapeHtml(element.dataset.name)}</button></div></div>`);
      }
      break;
    case 'confirm-package':
      closeModal(); showToast(`${element.dataset.name} selected for the demo — no charge made.`);
      break;
    case 'confirm-live-package':
      try {
        if (!liveEnabled) throw new Error('Live payment configuration is incomplete.');
        setLoading(element, true);
        const result = await liveCheckout({ kind: 'package', packageId: element.dataset.packageId });
        if (!result.url) throw new Error('Stripe did not return a checkout URL.');
        closeModal();
        window.location.assign(result.url);
      } catch (error) {
        setLoading(element, false);
        showToast(error.message || 'Checkout could not be started.', 'error');
      }
      break;
    case 'add-contact':
      openModal('Add a contact', `<form data-form="contact" class="form-stack"><label>${escapeHtml(t('common.name'))}<input name="name" required placeholder="Contact name"></label><label>${escapeHtml(t('common.country'))}<select name="country" required>${[...new Set([ 'Bangladesh', 'United Kingdom', 'India', 'Pakistan', 'Philippines', 'United States' ])].map((country) => `<option>${country}</option>`).join('')}</select></label><label>${escapeHtml(t('common.phone'))}<input name="phone" required placeholder="Phone number"></label><div class="modal-actions"><button type="button" class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" type="submit">Add contact</button></div></form>`);
      break;
    case 'clear-history':
      openModal('Clear call history?', `<p class="modal-copy">This removes the demo call records from this browser. Your wallet and contacts will not change.</p><div class="modal-actions"><button class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--danger" data-action="confirm-clear-history">Clear demo history</button></div>`);
      break;
    case 'confirm-clear-history':
      state.calls = []; saveState(); closeModal(); render(); showToast('Demo call history cleared', 'info');
      break;
    case 'download-transactions':
      downloadTransactions();
      break;
    case 'keypad': {
      const input = document.querySelector('#dialer-phone');
      if (input) { input.value += element.dataset.key; input.focus(); }
      break;
    }
    case 'scroll-section':
      document.getElementById(element.dataset.target || '')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
      break;
    case 'faq': {
      const item = element.closest('.faq-item');
      if (!item) break;
      const isOpen = item.classList.toggle('is-open');
      element.setAttribute('aria-expanded', String(isOpen));
      const answer = item.querySelector('.faq-item__answer');
      if (answer) answer.hidden = !isOpen;
      break;
    }
    case 'logout':
      if (liveRequested) clearSession();
      window.location.hash = '#/login';
      break;
    case 'state-demo': {
      const mode = element.dataset.state;
      state.demoError = mode === 'error';
      if (mode === 'empty') state.contacts = [];
      saveState();
      window.location.hash = mode === 'empty' ? '#/contacts' : '#/transactions';
      queueRender(mode === 'loading');
      showToast(`${mode[0].toUpperCase() + mode.slice(1)} state preview activated`, 'info');
      break;
    }
    case 'filter-calls': {
      const filter = element.dataset.filter || 'all';
      element.parentElement.querySelectorAll('button').forEach((button) => {
        button.classList.toggle('is-active', button === element);
        button.setAttribute('aria-pressed', String(button === element));
      });
      let visible = 0;
      document.querySelectorAll('[data-call-type]').forEach((row) => {
        const [direction, status] = row.dataset.callType.split(' ');
        const matches = filter === 'all' || (filter === 'missed' ? status === 'missed' : direction === filter);
        row.hidden = !matches;
        if (matches) visible += 1;
      });
      const empty = document.querySelector('[data-search-scope="history"] [data-empty-search]');
      if (empty) empty.hidden = visible !== 0;
      break;
    }
    case 'filter-transactions': {
      const filter = element.dataset.filter || 'all';
      element.parentElement.querySelectorAll('button').forEach((button) => {
        button.classList.toggle('is-active', button === element);
        button.setAttribute('aria-pressed', String(button === element));
      });
      let visible = 0;
      document.querySelectorAll('[data-transaction-type]').forEach((row) => {
        const matches = filter === 'all' || row.dataset.transactionType === filter;
        row.hidden = !matches;
        if (matches) visible += 1;
      });
      const empty = document.querySelector('[data-search-scope="transactions"] [data-empty-search]');
      if (empty) empty.hidden = visible !== 0;
      break;
    }
    case 'topup-preset': {
      const input = document.querySelector('#topup-amount');
      const amount = Number(element.dataset.amount || 0);
      if (input) {
        input.value = amount;
        input.dispatchEvent(new window.Event('input', { bubbles: true }));
      }
      break;
    }
    case 'demo-message':
      openModal('Demo message', `<div class="demo-call-modal"><span class="demo-call-modal__icon">${icon('message', 28)}</span><h3>${escapeHtml(element.dataset.name || 'Contact')}</h3><p>Messaging is not connected in this prototype. You can preview the composition screen below.</p><form data-form="message" class="form-stack"><label>Demo message<textarea name="message" required placeholder="Write a demo message…"></textarea></label><div class="modal-actions"><button type="button" class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" type="submit">${icon('send', 15)} Preview send</button></div></form></div>`);
      break;
    case 'support-request':
      openModal('Contact demo support', `<form data-form="support" class="form-stack"><input type="hidden" name="topic" value="${escapeHtml(element.dataset.topic || 'General support')}"><label>How can we help?<textarea name="message" required placeholder="Describe your demo question…"></textarea></label><div class="demo-notice">${icon('info', 15)} This form is a local simulation. No message is sent.</div><div class="modal-actions"><button type="button" class="button button--secondary" data-action="close-modal">Cancel</button><button class="button button--primary" type="submit">Send demo request</button></div></form>`);
      break;
    case 'add-payment-method':
      openModal('Demo payment methods', `<div class="success-state"><span>${icon('creditCard', 32)}</span><h3>Simple by design</h3><p>This prototype includes simulated card, mobile wallet and bank transfer options. Adding or charging a real payment method is intentionally disabled.</p><button class="button button--primary" data-action="close-modal">Got it</button></div>`);
      break;
    case 'toggle-favorite': {
      const contact = state.contacts.find((item) => String(item.id) === String(element.dataset.id));
      if (contact) { contact.favorite = !contact.favorite; saveState(); queueRender(false); showToast(contact.favorite ? 'Contact added to favorites' : 'Contact removed from favorites', 'info'); }
      break;
    }
    case 'restore-demo':
      state.contacts = [...DEMO_CONTACTS];
      state.calls = [...DEMO_CALLS];
      state.transactions = [...DEMO_TRANSACTIONS];
      state.demoError = false;
      saveState(); queueRender(false); showToast('Demo data restored');
      break;
    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  const actionElement = event.target.closest('[data-action]');
  if (actionElement) handleAction(actionElement.dataset.action, actionElement, event);
});

document.addEventListener('change', (event) => {
  if (event.target.matches('[data-language]')) {
    state.lang = event.target.value;
    saveState(); queueRender(false);
  }
  if (event.target.matches('[data-setting]')) {
    state.settings[event.target.dataset.setting] = event.target.checked;
    saveState(); showToast('Preference saved');
  }
  if (event.target.id === 'dialer-country') {
    const option = event.target.selectedOptions[0];
    const estimate = document.querySelector('#dialer-estimate');
    if (estimate && option) estimate.textContent = `${option.dataset.dial} · $${Number(option.dataset.rate).toFixed(2)}/min · demo rate`;
  }
});

document.addEventListener('input', (event) => {
  const input = event.target;
  if (input.matches('[data-global-search-input]')) updateGlobalSearchResults(input.value);
  if (input.matches('[data-live-search]')) {
    const scope = input.closest('[data-search-scope]') || document;
    const query = input.value.trim().toLowerCase();
    let visible = 0;
    scope.querySelectorAll('[data-search-item]').forEach((item) => {
      const matches = !query || (item.dataset.searchText || item.textContent).toLowerCase().includes(query);
      item.hidden = !matches;
      if (matches) visible += 1;
    });
    const empty = scope.querySelector('[data-empty-search]');
    if (empty) empty.hidden = visible !== 0;
    const count = scope.querySelector('[data-search-count]');
    if (count) count.textContent = `${visible} result${visible === 1 ? '' : 's'}`;
  }
  if (input.id === 'dialer-phone') {
    const estimate = document.querySelector('#dialer-estimate');
    if (estimate) estimate.textContent = input.value.trim() ? 'Rate calculated · demo only' : 'Enter a number to see your estimate';
  }
  if (input.id === 'topup-amount') {
    const amount = Number(input.value || 0);
    const summary = document.querySelector('#topup-summary');
    if (summary) summary.textContent = `$${amount.toFixed(2)}`;
    const newBalance = document.querySelector('.topup-summary__total strong');
    if (newBalance) newBalance.textContent = `$${(state.balance + amount).toFixed(2)}`;
  }
});

document.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const type = form.dataset.form;
  if (!form.reportValidity()) return;
  const data = Object.fromEntries(new FormData(form).entries());
  if ((type === 'login' || type === 'register') && liveRequested) {
    const button = form.querySelector('[type="submit"]');
    setLoading(button, true);
    try {
      if (!liveEnabled) throw new Error('Live Supabase configuration is incomplete.');
      const result = type === 'login'
        ? await liveSignIn(data.email, data.password)
        : await liveSignUp(data.name, data.email, data.password, data.country);
      if (!result.access_token) {
        showToast('Check your email to confirm your account, then sign in.', 'info');
        return;
      }
      const metadata = result.user?.user_metadata || {};
      state.user = {
        ...state.user,
        id: result.user.id,
        name: metadata.full_name || data.name || state.user.name,
        firstName: (metadata.full_name || data.name || state.user.name).split(' ')[0],
        email: result.user.email || data.email,
        country: metadata.country || data.country || state.user.country,
        phone: result.user.phone || state.user.phone,
      };
      saveState();
      window.location.hash = '#/dashboard';
      showToast(type === 'login' ? 'Signed in securely' : 'Demo-free account created');
      await refreshLiveWallet();
    } catch (error) {
      showToast(error.message || 'Authentication failed.', 'error');
    } finally {
      setLoading(button, false);
    }
    return;
  }
  if (type === 'login' || type === 'register') {
    const button = form.querySelector('[type="submit"]');
    setLoading(button, true);
    window.setTimeout(() => {
      if (type === 'register' && data.name) {
        state.user.name = data.name;
        state.user.firstName = data.name.split(' ')[0];
        state.user.email = data.email;
        state.user.country = data.country || state.user.country;
        saveState();
      }
      window.location.hash = '#/dashboard';
      showToast(type === 'login' ? 'Welcome back to the demo' : 'Demo profile created');
    }, 700);
    return;
  }
  if (type === 'dialer') {
    const phone = String(data.phone || '').trim();
    if (phone.replace(/\D/g, '').length < 6) {
      showToast('Enter a valid demo phone number.', 'error');
      return;
    }
    if (liveRequested) openLiveCall(data.contactName || 'International destination', data.countryCode || 'BD', phone, data.minutes || 1);
    else openDemoCall(data.contactName || 'International destination', data.countryCode || 'BD');
    return;
  }
  if (type === 'live-call') {
    const button = form.querySelector('[type="submit"]');
    setLoading(button, true);
    try {
      if (!liveEnabled) throw new Error('Live call configuration is incomplete.');
      const result = await liveCall({ to: data.phone, destinationCode: data.destinationCode, minutes: Number(data.minutes || 1) });
      if (Number.isFinite(result.balanceAfter)) { state.balance = result.balanceAfter; saveState(); }
      closeModal(); queueRender(false);
      showToast(`Real call queued${result.callSid ? ` · ${result.callSid}` : ''}`);
    } catch (error) {
      showToast(error.message || 'The call could not be placed.', 'error');
    } finally {
      setLoading(button, false);
    }
    return;
  }
  if (type === 'contact') {
    const countryCode = { Bangladesh: 'BD', 'United Kingdom': 'GB', India: 'IN', Pakistan: 'PK', Philippines: 'PH', 'United States': 'US' }[data.country] || 'BD';
    const flags = { BD: 'BD', GB: 'GB', IN: 'IN', PK: 'PK', PH: 'PH', US: 'US' };
    state.contacts.unshift({ id: Date.now(), name: data.name, initials: data.name.split(' ').map((part) => part[0]).join('').slice(0, 2).toUpperCase(), country: data.country, code: countryCode, flag: flags[countryCode], phone: data.phone, favorite: false, lastCall: 'Not called yet' });
    saveState(); closeModal(); queueRender(false); showToast('Demo contact added');
    return;
  }
  if (type === 'add-money' && liveRequested) {
    const amount = Number(data.amount);
    if (!amount || amount < 1 || amount > 1000) { showToast('Enter an amount between $1 and $1,000.', 'error'); return; }
    const button = form.querySelector('[type="submit"]');
    setLoading(button, true);
    try {
      if (!liveEnabled) throw new Error('Live payment configuration is incomplete.');
      const result = await liveCheckout({ kind: 'wallet_topup', amount });
      if (!result.url) throw new Error('Stripe did not return a checkout URL.');
      window.location.assign(result.url);
    } catch (error) {
      setLoading(button, false);
      showToast(error.message || 'Checkout could not be started.', 'error');
    }
    return;
  }
  if (type === 'add-money') {
    const amount = Number(data.amount);
    if (!amount || amount < 1) { showToast('Enter an amount of at least $1.', 'error'); return; }
    const button = form.querySelector('[type="submit"]');
    setLoading(button, true);
    window.setTimeout(() => {
      state.balance += amount;
      state.transactions.unshift({ id: `TX-${Date.now()}`, title: 'Demo wallet top-up', date: 'Today', type: 'credit', amount, status: 'Completed', method: data.method || 'Demo card' });
      saveState(); closeModal(); queueRender(false); showToast(`Demo top-up of $${amount.toFixed(2)} added — no payment taken`);
    }, 900);
    return;
  }
  if (type === 'agent') {
    openModal('Application received', `<div class="success-state"><span>${icon('checkCircle', 34)}</span><h3>Thank you, ${escapeHtml(data.name)}</h3><p>Your demo agent application has been captured locally. No application was sent to a server.</p><button class="button button--primary" data-action="close-modal">Done</button></div>`);
    form.reset();
    return;
  }
  if (type === 'profile') {
    state.user.name = data.name;
    state.user.firstName = data.name.split(' ')[0];
    state.user.email = data.email;
    state.user.phone = data.phone;
    state.user.country = data.country;
    saveState(); queueRender(false); showToast('Profile changes saved locally');
    return;
  }
  if (type === 'rate-calculator') {
    const destination = DESTINATIONS.find((item) => item.code === data.countryCode) || DESTINATIONS[0];
    const minutes = Math.max(1, Number(data.minutes || 1));
    const result = document.querySelector('#rate-calculator-result');
    if (result) result.textContent = `${destination.flag} ${destination.country} · ${minutes} min × $${destination.rate.toFixed(2)} = $${(minutes * destination.rate).toFixed(2)}`;
    showToast('Demo rate estimate calculated', 'info');
    return;
  }
  if (type === 'message') {
    closeModal(); showToast('Demo message previewed — no message was sent', 'info');
    return;
  }
  if (type === 'support') {
    closeModal(); showToast('Demo support request noted — no message was sent');
    return;
  }
});

window.addEventListener('hashchange', () => {
  document.body.classList.remove('drawer-open');
  closeModal();
  queueRender(true);
  handleLiveReturn();
});

document.addEventListener('keydown', (event) => {
  const panel = modalRoot.querySelector('[data-modal-panel]');
  if (event.key === 'Escape') {
    if (panel) {
      event.preventDefault();
      closeModal();
    } else if (document.body.classList.contains('drawer-open')) {
      document.body.classList.remove('drawer-open');
    }
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    document.querySelector('[data-action="global-search"]')?.click();
    return;
  }
  if (event.target.matches('[data-global-search-input]')) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      document.querySelector('[data-global-search-results] .search-result')?.focus();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      document.querySelector('[data-global-search-results] .search-result')?.click();
    }
    return;
  }
  if (event.key === 'Tab' && panel) {
    const focusable = [...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .filter((element) => !element.hidden && element.getAttribute('aria-hidden') !== 'true');
    if (!focusable.length) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || document.activeElement === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

render();
if (liveEnabled) {
  handleLiveReturn();
  refreshLiveWallet();
}
