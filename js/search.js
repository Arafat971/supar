const FEATURED_ROUTES = new Set(['dashboard', 'dialer', 'rates', 'wallet', 'contacts', 'help']);

function normalize(value) {
  return String(value || '').trim().toLowerCase();
}

function money(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

/**
 * Build local, navigation-only search results. No network request or provider
 * data is involved; contacts and destinations come from the current demo state.
 */
export function buildGlobalSearchResults(query, { routes = [], contacts = [], destinations = [] } = {}, limit = 8) {
  const normalized = normalize(query);
  const pages = routes.map((route) => ({
    id: `page-${route.id}`,
    kind: 'Page',
    title: route.label,
    subtitle: 'CHAT -Pay page',
    href: `#/${route.id}`,
    icon: route.icon || 'grid',
    routeId: route.id,
    searchText: `${route.label} ${route.id} CHAT Pay`,
  }));
  const contactResults = contacts.map((contact) => ({
    id: `contact-${contact.id}`,
    kind: 'Contact',
    title: contact.name,
    subtitle: `${contact.country} · ${contact.phone}`,
    href: `#/contacts?q=${encodeURIComponent(contact.name)}`,
    icon: 'users',
    searchText: `${contact.name} ${contact.country} ${contact.phone} contact`,
  }));
  const destinationResults = destinations.map((destination) => ({
    id: `destination-${destination.code}`,
    kind: 'Destination',
    title: destination.country,
    subtitle: `${destination.dial} · ${money(destination.rate)}/min`,
    href: `#/rates?q=${encodeURIComponent(destination.country)}`,
    icon: 'globe',
    searchText: `${destination.country} ${destination.code} ${destination.dial} ${money(destination.rate)} destination`,
  }));
  const results = [...pages, ...contactResults, ...destinationResults];
  const matches = normalized
    ? results.filter((item) => normalize(item.searchText).includes(normalized))
    : pages.filter((item) => FEATURED_ROUTES.has(item.routeId));
  return matches.slice(0, Math.max(0, limit));
}
