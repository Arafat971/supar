// All shop data lives in IndexedDB on this device. `db` mirrors it in memory;
// commit() writes one IndexedDB transaction first and only then updates the mirror,
// so a failed write never leaves the screen showing a sale that was not saved.
const STORES = ['meta', 'products', 'customers', 'sales', 'returns', 'purchases', 'expenses', 'registers', 'staff'];
export const db = Object.fromEntries(STORES.map(s => [s, new Map()]));
const listeners = new Set();
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('fast-pos') : null;
let handle;

const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('aborted')); });

export async function open() {
  handle = await new Promise((ok, no) => {
    const r = indexedDB.open('fast-pos', 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.createObjectStore(s, { keyPath: 'id' }));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  handle.onversionchange = () => handle.close();
  await load();
  if (channel) channel.onmessage = async () => { await load(); listeners.forEach(f => f()); };
}

async function load() {
  const tx = handle.transaction(STORES);
  const reqs = STORES.map(s => [s, tx.objectStore(s).getAll()]);
  await done(tx);
  for (const [s, r] of reqs) { db[s].clear(); r.result.forEach(o => db[s].set(o.id, o)); }
}

/** Called when another tab changed the data. */
export const onRemoteChange = f => listeners.add(f);

export async function commit(puts = {}, dels = {}) {
  const names = [...new Set([...Object.keys(puts), ...Object.keys(dels)])];
  const tx = handle.transaction(names, 'readwrite');
  for (const [s, rows] of Object.entries(puts)) rows.forEach(r => tx.objectStore(s).put(r));
  for (const [s, ids] of Object.entries(dels)) ids.forEach(id => tx.objectStore(s).delete(id));
  await done(tx);
  for (const [s, rows] of Object.entries(puts)) rows.forEach(r => db[s].set(r.id, r));
  for (const [s, ids] of Object.entries(dels)) ids.forEach(id => db[s].delete(id));
  channel?.postMessage(1);
}

export async function replaceAll(data) {
  const tx = handle.transaction(STORES, 'readwrite');
  for (const s of STORES) { const o = tx.objectStore(s); o.clear(); (data[s] || []).forEach(r => o.put(r)); }
  await done(tx);
  await load();
  channel?.postMessage(1);
}

export const dump = () => ({ app: 'fast-pos', version: 1, exportedAt: new Date().toISOString(),
  data: Object.fromEntries(STORES.map(s => [s, [...db[s].values()]])) });

export const uid = () => crypto.randomUUID();
export const all = s => [...db[s].values()];
export const shop = () => db.meta.get('shop');

const PREFIX = { sale: 'INV', draft: 'DRF', quote: 'QTN', hold: 'HLD', ret: 'RET', purchase: 'PUR' };
/** Returns the next document number and the counters row to include in the same commit. */
export function nextNo(kind) {
  const c = { ...(db.meta.get('counters') || { id: 'counters' }) };
  c[kind] = (c[kind] || 0) + 1;
  return { no: `${PREFIX[kind]}-${String(c[kind]).padStart(5, '0')}`, counters: c };
}
