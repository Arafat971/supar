// Where the online accounts are: the Worker that also serves these files (server/worker.mjs).
// The old Vercel address has no database. There the app works on one device and hides everything that needs an account.
export const CLOUD = { url: location.hostname.endsWith('.vercel.app') ? '' : '/api/cloud' };
