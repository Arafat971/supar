export const BRAND = {
  name: 'CHAT -Pay',
  tagline: 'International calling, messaging & digital wallet',
  colors: { bright: '#38D98A', deep: '#073F35', gold: '#FFD166', white: '#FFFFFF' },
};

export const LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', native: 'العربية', dir: 'rtl' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', native: 'اردو', dir: 'rtl' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { code: 'fr', label: 'French', native: 'Français', dir: 'ltr' },
  { code: 'es', label: 'Spanish', native: 'Español', dir: 'ltr' },
  { code: 'zh', label: 'Chinese', native: '中文', dir: 'ltr' },
];

export const ROUTES = [
  { id: 'home', labelKey: 'nav.home', icon: 'home', group: 'public' },
  { id: 'login', labelKey: 'nav.login', icon: 'login', group: 'public' },
  { id: 'register', labelKey: 'nav.register', icon: 'userPlus', group: 'public' },
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: 'grid', group: 'overview' },
  { id: 'dialer', labelKey: 'nav.dialer', icon: 'phone', group: 'calls' },
  { id: 'contacts', labelKey: 'nav.contacts', icon: 'users', group: 'calls' },
  { id: 'history', labelKey: 'nav.history', icon: 'history', group: 'calls' },
  { id: 'rates', labelKey: 'nav.rates', icon: 'globe', group: 'calls' },
  { id: 'wallet', labelKey: 'nav.wallet', icon: 'wallet', group: 'money' },
  { id: 'add-money', labelKey: 'nav.addMoney', icon: 'plusCircle', group: 'money' },
  { id: 'packages', labelKey: 'nav.packages', icon: 'package', group: 'money' },
  { id: 'transactions', labelKey: 'nav.transactions', icon: 'receipt', group: 'money' },
  { id: 'refer', labelKey: 'nav.refer', icon: 'gift', group: 'rewards' },
  { id: 'daily-bonus', labelKey: 'nav.dailyBonus', icon: 'calendar', group: 'rewards' },
  { id: 'earn-ads', labelKey: 'nav.earnAds', icon: 'play', group: 'rewards' },
  { id: 'agent', labelKey: 'nav.agent', icon: 'headset', group: 'account' },
  { id: 'help', labelKey: 'nav.help', icon: 'help', group: 'account' },
  { id: 'profile', labelKey: 'nav.profile', icon: 'user', group: 'account' },
  { id: 'settings', labelKey: 'nav.settings', icon: 'settings', group: 'account' },
];

export const DEMO_USER = {
  name: 'Amina Rahman',
  firstName: 'Amina',
  email: 'amina@example.com',
  phone: '+880 1712 345 678',
  country: 'Bangladesh',
  plan: 'Global Explorer',
  balance: 248.60,
  points: 1250,
  streak: 6,
  memberSince: 'March 2026',
};

export const DESTINATIONS = [
  { code: 'GB', country: 'United Kingdom', flag: 'GB', dial: '+44', rate: 0.12 },
  { code: 'IN', country: 'India', flag: 'IN', dial: '+91', rate: 0.03 },
  { code: 'BD', country: 'Bangladesh', flag: 'BD', dial: '+880', rate: 0.02 },
  { code: 'PK', country: 'Pakistan', flag: 'PK', dial: '+92', rate: 0.04 },
  { code: 'PH', country: 'Philippines', flag: 'PH', dial: '+63', rate: 0.05 },
  { code: 'SA', country: 'Saudi Arabia', flag: 'SA', dial: '+966', rate: 0.08 },
  { code: 'AE', country: 'United Arab Emirates', flag: 'AE', dial: '+971', rate: 0.09 },
  { code: 'US', country: 'United States', flag: 'US', dial: '+1', rate: 0.11 },
  { code: 'CA', country: 'Canada', flag: 'CA', dial: '+1', rate: 0.10 },
  { code: 'NG', country: 'Nigeria', flag: 'NG', dial: '+234', rate: 0.07 },
  { code: 'EG', country: 'Egypt', flag: 'EG', dial: '+20', rate: 0.06 },
  { code: 'CN', country: 'China', flag: 'CN', dial: '+86', rate: 0.13 },
];

export const DEMO_CONTACTS = [
  { id: 1, name: 'Rafi Ahmed', initials: 'RA', country: 'Bangladesh', code: 'BD', flag: 'BD', phone: '1712 345 678', favorite: true, lastCall: 'Today, 09:42' },
  { id: 2, name: 'Sarah Johnson', initials: 'SJ', country: 'United Kingdom', code: 'GB', flag: 'GB', phone: '7700 900 123', favorite: true, lastCall: 'Yesterday' },
  { id: 3, name: 'Arjun Mehta', initials: 'AM', country: 'India', code: 'IN', flag: 'IN', phone: '98765 43210', favorite: false, lastCall: '12 May' },
  { id: 4, name: 'Omar Hassan', initials: 'OH', country: 'Egypt', code: 'EG', flag: 'EG', phone: '100 234 5678', favorite: false, lastCall: '10 May' },
  { id: 5, name: 'Maria Santos', initials: 'MS', country: 'Philippines', code: 'PH', flag: 'PH', phone: '917 123 4567', favorite: true, lastCall: '08 May' },
  { id: 6, name: 'Daniel Smith', initials: 'DS', country: 'United States', code: 'US', flag: 'US', phone: '202 555 0147', favorite: false, lastCall: '02 May' },
  { id: 7, name: 'Fatima Noor', initials: 'FN', country: 'Pakistan', code: 'PK', flag: 'PK', phone: '300 123 4567', favorite: false, lastCall: '28 Apr' },
  { id: 8, name: 'Chen Wei', initials: 'CW', country: 'China', code: 'CN', flag: 'CN', phone: '138 0013 8000', favorite: false, lastCall: '21 Apr' },
];

export const DEMO_CALLS = [
  { id: 1, name: 'Rafi Ahmed', initials: 'RA', code: 'BD', flag: 'BD', direction: 'outgoing', status: 'completed', duration: '12:48', time: 'Today, 09:42', amount: 0.26 },
  { id: 2, name: 'Sarah Johnson', initials: 'SJ', code: 'GB', flag: 'GB', direction: 'incoming', status: 'completed', duration: '08:16', time: 'Yesterday, 18:20', amount: 0.16 },
  { id: 3, name: 'Arjun Mehta', initials: 'AM', code: 'IN', flag: 'IN', direction: 'outgoing', status: 'missed', duration: '—', time: '12 May, 14:05', amount: 0 },
  { id: 4, name: 'Omar Hassan', initials: 'OH', code: 'EG', flag: 'EG', direction: 'outgoing', status: 'completed', duration: '21:03', time: '10 May, 11:30', amount: 1.26 },
  { id: 5, name: 'Maria Santos', initials: 'MS', code: 'PH', flag: 'PH', direction: 'incoming', status: 'completed', duration: '05:44', time: '08 May, 20:15', amount: 0.09 },
  { id: 6, name: 'Daniel Smith', initials: 'DS', code: 'US', flag: 'US', direction: 'outgoing', status: 'missed', duration: '—', time: '02 May, 16:40', amount: 0 },
];

export const DEMO_TRANSACTIONS = [
  { id: 'TX-90421', title: 'Wallet top-up', date: '26 Dec 2026', type: 'credit', amount: 100.00, status: 'Completed', method: 'Demo card' },
  { id: 'TX-90418', title: 'Call to United Kingdom', date: '25 Dec 2026', type: 'debit', amount: 2.40, status: 'Completed', method: 'Wallet' },
  { id: 'TX-90402', title: 'Daily bonus reward', date: '24 Dec 2026', type: 'credit', amount: 5.00, status: 'Completed', method: 'Rewards' },
  { id: 'TX-90387', title: 'Call to Bangladesh', date: '22 Dec 2026', type: 'debit', amount: 0.84, status: 'Completed', method: 'Wallet' },
  { id: 'TX-90351', title: 'Package: Global Explorer', date: '18 Dec 2026', type: 'debit', amount: 19.00, status: 'Completed', method: 'Demo wallet' },
  { id: 'TX-90320', title: 'Referral reward', date: '12 Dec 2026', type: 'credit', amount: 10.00, status: 'Completed', method: 'Rewards' },
];

export const PACKAGES = [
  { id: 'starter', name: 'Starter', price: 9, label: 'For occasional calls', features: ['100 international minutes', '12 destinations', 'Standard call quality', 'Email support'], accent: false },
  { id: 'global', name: 'Global Explorer', price: 19, label: 'Most popular for families', features: ['500 international minutes', '35 destinations', 'HD call quality', 'Priority support'], accent: true },
  { id: 'business', name: 'Business', price: 49, label: 'For teams and agents', features: ['2,000 international minutes', '60 destinations', 'Team call reports', 'Dedicated support'], accent: false },
];

export const FAQS = [
  { q: 'How do international call rates work?', a: 'Rates are shown per minute before you place a demo call. The final rate depends on the destination and any active package.' },
  { q: 'Can I use CHAT -Pay on my phone?', a: 'Yes. This responsive prototype works on desktop, Android and iPhone. Bottom navigation is included on small screens.' },
  { q: 'Are payments and calls connected?', a: 'No. This is a frontend prototype. Wallet top-ups, calls and rewards are clearly marked as simulations and do not move money or connect calls.' },
  { q: 'How do I change the interface language?', a: 'Open the language selector in the top bar or Settings. Arabic and Urdu automatically switch the interface to RTL.' },
  { q: 'How does the daily bonus work?', a: 'Claim once each day in this demo to build a streak and earn reward points. The claim is stored only in this browser.' },
  { q: 'How do I become an agent?', a: 'Open Agent Application and submit the demo form. No application is sent to a server in this prototype.' },
  { q: 'Can I export my transactions?', a: 'Yes. The Transactions page includes a frontend-only CSV export for the realistic demo records.' },
  { q: 'Where is my data stored?', a: 'Demo preferences and local prototype changes are stored in this browser only. No backend or API credentials are used.' },
];

export const ADVERTISEMENTS = [
  { id: 'ad-1', title: 'A little boost for your day', brand: 'Demo partner', reward: 10, duration: '15 sec', color: 'green' },
  { id: 'ad-2', title: 'Discover a new destination', brand: 'Demo partner', reward: 15, duration: '20 sec', color: 'gold' },
  { id: 'ad-3', title: 'Your next adventure awaits', brand: 'Demo partner', reward: 20, duration: '30 sec', color: 'deep' },
];

export const REFERRALS = [
  { name: 'Omar K.', status: 'Joined', reward: '$10.00', date: '12 Dec' },
  { name: 'Lina S.', status: 'Joined', reward: '$10.00', date: '08 Dec' },
  { name: 'Tariq M.', status: 'Invited', reward: 'Pending', date: '02 Dec' },
];

export const COUNTRIES = [...new Set(DESTINATIONS.map((item) => item.country))];
