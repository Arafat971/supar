import test from 'node:test';
import assert from 'node:assert/strict';

import { DEMO_CONTACTS, DESTINATIONS, FAQS, LANGUAGES, ROUTES } from '../js/data.js';
import { translate } from '../js/i18n.js';
import { pageMetadata } from '../js/metadata.js';
import { buildGlobalSearchResults } from '../js/search.js';
import { renderAccountPage } from '../js/pages-account.js';
import { renderExtraPage } from '../js/pages-extra.js';

const routes = ROUTES.map((route) => ({ ...route, label: route.labelKey }));
const searchContext = { routes, contacts: DEMO_CONTACTS, destinations: DESTINATIONS };

test('every route has a specific browser title and description', () => {
  const titles = new Set();
  for (const route of ROUTES) {
    const metadata = pageMetadata(route.id, 'en');
    assert.ok(metadata.title.includes('CHAT -Pay'));
    assert.ok(metadata.description.length > 20);
    titles.add(metadata.title);
  }
  assert.equal(titles.size, ROUTES.length);
  assert.match(pageMetadata('rates', 'bn').title, /কলের রেট/);
});

test('global search returns useful page, contact and destination links', () => {
  const contactResults = buildGlobalSearchResults('Rafi', searchContext);
  assert.equal(contactResults[0].kind, 'Contact');
  assert.equal(contactResults[0].href, '#/contacts?q=Rafi%20Ahmed');

  const destinationResults = buildGlobalSearchResults('Bangladesh', searchContext);
  assert.ok(destinationResults.some((result) => result.kind === 'Destination' && result.href === '#/rates?q=Bangladesh'));

  const defaultResults = buildGlobalSearchResults('', searchContext);
  assert.equal(defaultResults.length, 6);
  assert.ok(defaultResults.every((result) => result.kind === 'Page'));
  assert.deepEqual(buildGlobalSearchResults('no-such-place', searchContext), []);
});

test('help FAQ buttons and answers expose their accessible relationship', () => {
  const html = renderAccountPage('help', { t: (key) => key, query: new URLSearchParams() });
  assert.match(html, /id="faq-question-0"[^>]*aria-controls="faq-answer-0"/);
  assert.match(html, /id="faq-answer-0"[^>]*role="region"[^>]*aria-labelledby="faq-question-0"/);
  assert.equal((html.match(/aria-expanded="false"/g) || []).length, FAQS.length - 1);
  assert.equal((html.match(/class="faq-item__answer"[^>]* hidden/g) || []).length, FAQS.length - 1);
});

test('search query links initialise the existing page filters', () => {
  const context = {
    state: { contacts: DEMO_CONTACTS, demoError: false },
    t: (key) => key,
    query: new URLSearchParams('q=Rafi'),
  };
  const contacts = renderExtraPage('contacts', context);
  assert.match(contacts, /data-live-search[^>]*value="Rafi"|value="Rafi"[^>]*data-live-search/);
  const rates = renderExtraPage('rates', { ...context, query: new URLSearchParams('q=Bangladesh') });
  assert.match(rates, /value="Bangladesh"/);
});

test('search UI translations and route labels cover every supported language', () => {
  const keys = [
    'search.title', 'search.placeholder', 'search.hint', 'search.noResultsTitle',
    'search.noResultsText', 'search.page', 'search.contact', 'search.destination', 'search.pageSubtitle',
  ];
  for (const language of LANGUAGES) {
    for (const key of keys) assert.notEqual(translate(language.code, key), key, `${language.code} is missing ${key}`);
    for (const route of ROUTES) assert.notEqual(translate(language.code, route.labelKey), route.labelKey, `${language.code} is missing ${route.labelKey}`);
  }
  assert.equal(translate('bn', 'search.page'), 'পেজ');
  assert.equal(translate('ar', 'search.contact'), 'جهة اتصال');
});
