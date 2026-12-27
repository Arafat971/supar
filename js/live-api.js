const config = () => window.CHATPAY_CONFIG || {};
const TOKEN_KEY = 'chatpay.supabase.session';

export function isLiveRequested() {
  return config().live === true;
}

export function isLiveEnabled() {
  const value = config();
  return isLiveRequested() && Boolean(value.apiBase && value.supabaseUrl && value.supabaseAnonKey);
}

function storage() {
  try { return window.sessionStorage; } catch { return null; }
}

export function getSession() {
  try {
    const raw = storage()?.getItem(TOKEN_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function saveSession(session) {
  if (!session?.access_token || !session?.user?.id) throw new Error('The authentication service returned an invalid session.');
  storage()?.setItem(TOKEN_KEY, JSON.stringify({ access_token: session.access_token, user: session.user }));
}

export function clearSession() {
  storage()?.removeItem(TOKEN_KEY);
}

async function parseResponse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error_description || data.msg || data.error?.message || data.message || 'The service request failed.');
    error.code = data.error?.code || data.code || 'REQUEST_FAILED';
    throw error;
  }
  return data;
}

async function authRequest(path, body) {
  const value = config();
  if (!value.supabaseUrl || !value.supabaseAnonKey) throw new Error('Live Supabase configuration is incomplete.');
  const response = await fetch(`${value.supabaseUrl.replace(/\/$/, '')}${path}`, {
    method: 'POST',
    headers: { apikey: value.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return parseResponse(response);
}

export async function liveSignIn(email, password) {
  const session = await authRequest('/auth/v1/token?grant_type=password', { email, password });
  saveSession(session);
  return session;
}

export async function liveSignUp(name, email, password, country) {
  const session = await authRequest('/auth/v1/signup', {
    email, password, data: { full_name: name, country: country || 'BD' },
  });
  if (session.access_token) saveSession(session);
  return session;
}

function requestKey() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return `cp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function apiRequest(path, body) {
  const value = config();
  const session = getSession();
  if (!session?.access_token) throw new Error('Please sign in to use live integrations.');
  if (!value.apiBase) throw new Error('Live API configuration is incomplete.');
  const key = requestKey();
  const response = await fetch(`${value.apiBase.replace(/\/$/, '')}/api${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': key,
    },
    body: JSON.stringify({ ...body, idempotencyKey: key }),
  });
  return parseResponse(response);
}

export function liveCall({ to, destinationCode, minutes = 1 }) {
  return apiRequest('/calls/create', { to, destinationCode, minutes });
}

export function liveCheckout({ kind, amount, packageId }) {
  return apiRequest('/payments/create-checkout', { kind, amount, packageId });
}

async function supabaseGet(path) {
  const value = config();
  const session = getSession();
  if (!session?.access_token || !value.supabaseUrl || !value.supabaseAnonKey) return null;
  const response = await fetch(`${value.supabaseUrl.replace(/\/$/, '')}${path}`, {
    headers: { apikey: value.supabaseAnonKey, Authorization: `Bearer ${session.access_token}` },
  });
  return parseResponse(response);
}

export async function liveWallet() {
  const session = getSession();
  if (!session?.user?.id) return null;
  const rows = await supabaseGet(`/rest/v1/chatpay_wallets?select=balance_minor,currency&user_id=eq.${encodeURIComponent(session.user.id)}`);
  return Array.isArray(rows) && rows[0] ? { balance: Number(rows[0].balance_minor) / 100, currency: rows[0].currency } : null;
}

export async function liveAccountData() {
  const session = getSession();
  if (!session?.user?.id) return null;
  const user = encodeURIComponent(session.user.id);
  const [walletRows, callRows, ledgerRows] = await Promise.all([
    supabaseGet(`/rest/v1/chatpay_wallets?select=balance_minor,currency&user_id=eq.${user}`),
    supabaseGet(`/rest/v1/chatpay_call_records?select=id,to_e164,amount_minor,status,created_at&user_id=eq.${user}&order=created_at.desc&limit=50`),
    supabaseGet(`/rest/v1/chatpay_ledger?select=reference,kind,amount_minor,status,created_at&user_id=eq.${user}&order=created_at.desc&limit=50`),
  ]);
  const calls = Array.isArray(callRows) ? callRows.map((call) => ({
    id: call.id,
    name: call.to_e164,
    code: 'INT',
    flag: 'INT',
    direction: 'outgoing',
    status: call.status === 'completed' ? 'completed' : ['failed', 'refunded'].includes(call.status) ? 'missed' : 'pending',
    duration: '—',
    time: new Date(call.created_at).toLocaleString(),
    amount: Number(call.amount_minor) / 100,
  })) : [];
  const transactions = Array.isArray(ledgerRows) ? ledgerRows.map((item) => ({
    id: item.reference,
    title: item.kind === 'payment' ? 'Wallet top-up' : item.kind === 'call_refund' ? 'Call refund' : 'International call',
    date: new Date(item.created_at).toLocaleString(),
    type: Number(item.amount_minor) >= 0 ? 'credit' : 'debit',
    amount: Math.abs(Number(item.amount_minor)) / 100,
    status: item.status === 'completed' ? 'Completed' : item.status === 'refunded' ? 'Refunded' : 'Pending',
    method: item.kind === 'payment' ? 'Stripe' : 'Twilio',
  })) : [];
  return {
    balance: Array.isArray(walletRows) && walletRows[0] ? Number(walletRows[0].balance_minor) / 100 : 0,
    calls,
    transactions,
  };
}
