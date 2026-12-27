import { ROUTES } from './data.js';
import { translate } from './i18n.js';

const DESCRIPTIONS = {
  home: 'International calling, messaging and digital wallet — CHAT -Pay frontend prototype.',
  login: 'Sign in to the CHAT -Pay demo or optional live account experience.',
  register: 'Create a CHAT -Pay demo profile without sending a real registration.',
  dashboard: 'Review your CHAT -Pay demo wallet, calls, rates and rewards.',
  dialer: 'Preview an international call and review a clearly marked demo rate.',
  contacts: 'Search and manage the CHAT -Pay demo contact directory.',
  history: 'Review incoming, outgoing and missed demo calls.',
  rates: 'Compare transparent CHAT -Pay demo rates by destination.',
  wallet: 'Review the CHAT -Pay demo wallet and recent activity.',
  'add-money': 'Simulate a wallet top-up without processing a real payment.',
  packages: 'Explore CHAT -Pay demo packages without creating a subscription.',
  transactions: 'Search, filter and export CHAT -Pay demo transactions.',
  refer: 'Explore simulated CHAT -Pay referral rewards.',
  'daily-bonus': 'Preview the CHAT -Pay daily bonus and reward streak.',
  'earn-ads': 'Explore simulated CHAT -Pay reward previews.',
  agent: 'Preview the CHAT -Pay demo agent application.',
  help: 'Search CHAT -Pay frequently asked questions and support guidance.',
  profile: 'Manage the CHAT -Pay demo profile and preferences.',
  settings: 'Manage CHAT -Pay language, theme and local demo data.',
};

export function pageMetadata(route, language = 'en') {
  const routeInfo = ROUTES.find((item) => item.id === route) || ROUTES[0];
  const label = translate(language, routeInfo.labelKey);
  return {
    title: route === 'home'
      ? 'CHAT -Pay — International Calling & Digital Wallet'
      : `${label} — CHAT -Pay`,
    description: DESCRIPTIONS[route] || DESCRIPTIONS.home,
  };
}
