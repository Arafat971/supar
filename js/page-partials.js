import { avatar, escapeHtml, flag, icon } from './components.js';

export function callRow(call, t, { compact = false } = {}) {
  const directionIcon = call.direction === 'incoming' ? 'arrowLeft' : 'arrowRight';
  return `<div class="call-row ${compact ? 'call-row--compact' : ''}" data-call-type="${call.direction} ${call.status}" data-search-item data-search-text="${escapeHtml(`${call.name} ${call.code} ${call.status}`.toLowerCase())}">
    <div class="call-row__person">${avatar(call.name)}<div><strong>${escapeHtml(call.name)}</strong><span>${flag(call.flag, call.code)} ${escapeHtml(call.time)}</span></div></div>
    <div class="call-row__direction ${call.status === 'missed' ? 'is-missed' : ''}">${icon(directionIcon, 15)}<span>${escapeHtml(t(`common.${call.status}`))}</span></div>
    <div class="call-row__duration">${escapeHtml(call.duration)}</div>
    <button type="button" class="icon-button call-row__action" data-action="demo-call" data-name="${escapeHtml(call.name)}" data-code="${call.code}" aria-label="Call ${escapeHtml(call.name)}">${icon('phone', 17)}</button>
  </div>`;
}

export function destinationCard(destination, t, { compact = false } = {}) {
  return `<article class="destination-card ${compact ? 'destination-card--compact' : ''}" data-search-item data-search-text="${escapeHtml(destination.country.toLowerCase())}">
    <div class="destination-card__top"><span class="destination-card__flag">${destination.flag}</span><span class="rate-pill">$${destination.rate.toFixed(2)}<small>/min</small></span></div>
    <h3>${escapeHtml(destination.country)}</h3><p>${destination.dial} · ${escapeHtml(t('common.perMinute'))}</p>
    <button type="button" class="button button--soft button--small" data-action="demo-call" data-name="${escapeHtml(destination.country)}" data-code="${destination.code}">${icon('phone', 15)} ${escapeHtml(t('common.call'))}</button>
  </article>`;
}

export function searchBox(placeholder = 'Search…', value = '') {
  return `<div class="search-field">${icon('search', 17)}<input type="search" value="${escapeHtml(value)}" placeholder="${escapeHtml(placeholder)}" data-live-search aria-label="${escapeHtml(placeholder)}"><span data-search-count></span></div>`;
}

export function transactionRow(item) {
  const credit = item.type === 'credit';
  return `<div class="transaction-row" data-transaction-type="${item.type}" data-search-item data-search-text="${escapeHtml(`${item.id} ${item.title} ${item.method} ${item.status}`.toLowerCase())}"><span class="transaction-row__icon ${credit ? 'is-credit' : ''}">${icon(credit ? 'plusCircle' : 'phone', 18)}</span><div class="transaction-row__title"><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.id)} · ${escapeHtml(item.date)} · ${escapeHtml(item.method)}</small></div><span class="transaction-row__status">${escapeHtml(item.status)}</span><strong class="transaction-row__amount ${credit ? 'is-credit' : ''}">${credit ? '+' : '−'}$${Number(item.amount).toFixed(2)}</strong></div>`;
}

export function rateRow(destination) {
  return `<div class="rate-row" data-search-item data-search-text="${escapeHtml(destination.country.toLowerCase())}"><span class="rate-row__flag">${destination.flag}</span><div class="rate-row__country"><strong>${escapeHtml(destination.country)}</strong><small>${destination.dial} dialing code</small></div><span class="rate-row__rate">$${destination.rate.toFixed(2)}<small>/min</small></span><button type="button" class="button button--soft button--small" data-action="demo-call" data-name="${escapeHtml(destination.country)}" data-code="${destination.code}">${icon('phone', 14)} Call</button></div>`;
}
