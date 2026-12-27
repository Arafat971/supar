/* Public runtime configuration only. Never put service-role, Twilio or Stripe secret keys here. */
window.CHATPAY_CONFIG = Object.assign({
  live: false,
  apiBase: '',
  supabaseUrl: '',
  supabaseAnonKey: '',
}, window.CHATPAY_CONFIG || {});
