// All shop data lives in IndexedDB on this device. `db` mirrors it in memory;
// commit() writes one IndexedDB transaction first and only then updates the mirror,
// so a failed write never leaves the screen showing a sale that was not saved.
const STORES = ['meta', 'products', 'customers', 'sales', 'returns', 'purchases', 'expenses', 'registers', 'staff', 'suppliers', 'counts', 'offers'];
// `device` (certificate, sign-in, till number) and `outbox` (changes the server has not seen) belong to this
// device only: they are in no backup and are never synced. `zdocs` holds the signed e-invoices. It grows with
// every sale, so it is read when needed and not kept in memory.
const LOCAL = ['device', 'outbox'], BULK = 'zdocs', MIRROR = [...STORES, ...LOCAL];
export const db = Object.fromEntries(MIRROR.map(s => [s, new Map()]));
const listeners = new Set();
const channel = 'BroadcastChannel' in self ? new BroadcastChannel('fast-pos') : null;
let handle;

const done = tx => new Promise((ok, no) => { tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error('aborted')); });
const got = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function open() {
  handle = await new Promise((ok, no) => {
    const r = indexedDB.open('fast-pos', 2);
    r.onupgradeneeded = () => [...MIRROR, BULK].forEach(s => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  // A newer version of the app is opening in another tab.
  handle.onversionchange = () => { handle.close(); location.reload(); };
  await load();
  if (channel) channel.onmessage = async () => { await load(); listeners.forEach(f => f()); };
}

async function load(names = MIRROR) {
  const tx = handle.transaction(names);
  const reqs = names.map(s => [s, tx.objectStore(s).getAll()]);
  await done(tx);
  for (const [s, r] of reqs) { db[s].clear(); r.result.forEach(o => db[s].set(o.id, o)); }
}

/** Called when another tab, or the server, changed the data. */
export const onRemoteChange = f => listeners.add(f);
export const changed = () => { channel?.postMessage(1); listeners.forEach(f => f()); };
let afterCommit = () => {};
export const onCommit = f => { afterCommit = f; };

/** One tab at a time, with fresh counters, stock and certificate: numbers and the e-invoice chain must never repeat. */
export const exclusive = f => (navigator.locks ? navigator.locks.request('fp-write', async () => { await load(['meta', 'products', 'device', 'offers']); return f(); }) : f());

export const linked = () => db.device.has('cloud');
const synced = (s, id) => (s === 'meta' ? id === 'shop' || id.startsWith('counters') : s === BULK || STORES.includes(s));
/** Remembers that a row changed, with the version the server last saw. An entry that is already waiting keeps its older base. */
function queue(tx, s, id) {
  if (!synced(s, id)) return;
  const o = tx.objectStore('outbox'), key = `${s}/${id}`, base = db[s]?.get(id) || null;
  o.get(key).onsuccess = e => { const row = { id: key, base: e.target.result ? e.target.result.base : base, mark: uid() }; o.put(row); db.outbox.set(key, row); };
}

export async function commit(puts = {}, dels = {}) {
  const on = linked(), names = [...new Set([...Object.keys(puts), ...Object.keys(dels), ...(on ? ['outbox'] : [])])];
  const tx = handle.transaction(names, 'readwrite');
  for (const [s, rows] of Object.entries(puts)) rows.forEach(r => { if (on) queue(tx, s, r.id); tx.objectStore(s).put(r); });
  for (const [s, ids] of Object.entries(dels)) ids.forEach(id => { if (on) queue(tx, s, id); tx.objectStore(s).delete(id); });
  try { await done(tx); } catch (e) { await load(LOCAL); throw e; }
  for (const [s, rows] of Object.entries(puts)) if (db[s]) rows.forEach(r => db[s].set(r.id, r));
  for (const [s, ids] of Object.entries(dels)) if (db[s]) ids.forEach(id => db[s].delete(id));
  channel?.postMessage(1);
  afterCommit();
}

/* ---------- used by the sync ---------- */
export const readDoc = id => got(handle.transaction(BULK).objectStore(BULK).get(id));
/** Marks everything on this device as not yet on the server. */
export async function queueAll(cloud) {
  const tx = handle.transaction([...STORES, BULK, ...LOCAL], 'readwrite'), o = tx.objectStore('outbox');
  tx.objectStore('device').put(cloud);
  for (const s of STORES) db[s].forEach((r, id) => { if (synced(s, id)) o.put({ id: `${s}/${id}`, base: null, mark: uid() }); });
  tx.objectStore(BULK).getAllKeys().onsuccess = e => e.target.result.forEach(id => o.put({ id: `${BULK}/${id}`, base: null, mark: uid() }));
  await done(tx); await load(LOCAL);
}
/** Writes rows that came from the server. A row that also changed here is combined with merge(store, base, mine, theirs). */
export async function applyRemote(rows, merge, cloud) {
  const tx = handle.transaction([...STORES, ...LOCAL], 'readwrite'), box = tx.objectStore('outbox');
  tx.objectStore('device').put(cloud);
  for (const r of rows) {
    if (!STORES.includes(r.store)) continue;
    const st = tx.objectStore(r.store), key = `${r.store}/${r.id}`;
    box.get(key).onsuccess = e => {
      const w = e.target.result;
      if (r.del) { st.delete(r.id); if (w) box.delete(key); return; }
      if (!w) { st.put(r.data); return; }
      st.get(r.id).onsuccess = m => {
        const mine = m.target.result; if (!mine) return; // deleted here: the deletion is still waiting to be sent
        st.put(merge(r.store, w.base, mine, r.data)); box.put({ ...w, base: r.data });
      };
    };
  }
  await done(tx); await load();
}
/** The server accepted these outbox entries: [{ id, mark, data }]. A row changed meanwhile stays, with what was sent as its base. */
export async function acknowledge(sent, cloud) {
  const tx = handle.transaction(LOCAL, 'readwrite'), box = tx.objectStore('outbox');
  tx.objectStore('device').put(cloud);
  for (const s of sent) box.get(s.id).onsuccess = e => { const w = e.target.result; if (!w) return; if (w.mark === s.mark) box.delete(s.id); else box.put({ ...w, base: s.data }); };
  await done(tx); await load(LOCAL); channel?.postMessage(1);
}

/** Restores a backup, or erases everything with {}. The certificate and sign-in of this device survive a restore. */
export async function replaceAll(data, { device = true } = {}) {
  // Numbers already used on this device must not be used again after an older backup is restored.
  const mine = [...db.meta.values()].filter(m => m.id.startsWith('counters')), meta = (data.meta || []).map(m => { const c = mine.find(x => x.id === m.id); return c ? topped(m, c) : m; });
  if (data.meta) mine.forEach(c => { if (!meta.some(m => m.id === c.id)) meta.push(c); });
  const tx = handle.transaction([...STORES, BULK, ...LOCAL], 'readwrite');
  for (const s of STORES) { const o = tx.objectStore(s); o.clear(); (s === 'meta' ? meta : data[s] || []).forEach(r => o.put(r)); }
  if (!device) { tx.objectStore('device').clear(); tx.objectStore(BULK).clear(); }
  tx.objectStore('outbox').clear();
  (data[BULK] || []).forEach(r => tx.objectStore(BULK).put(r));
  await done(tx);
  await load();
  channel?.postMessage(1);
}
export const topped = (a, b) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, k === 'id' ? a.id : Math.max(a[k] || 0, b[k] || 0)]));

export const dump = async () => ({ app: 'fast-pos', version: 2, exportedAt: new Date().toISOString(),
  data: { ...Object.fromEntries(STORES.map(s => [s, [...db[s].values()]])), [BULK]: await got(handle.transaction(BULK).objectStore(BULK).getAll()) } });

export const uid = () => crypto.randomUUID();
export const all = s => [...db[s].values()];
export const shop = () => db.meta.get('shop');
/** Number of this device in the shop. The first one is 1 and prints plain numbers; the second prints INV2-00001. */
export const till = () => db.device.get('cloud')?.till || 1;

const PREFIX = { sale: 'INV', draft: 'DRF', quote: 'QTN', hold: 'HLD', ret: 'RET', purchase: 'PUR', count: 'CNT', loss: 'LOS' };
/** Returns the next document number and the counters row to include in the same commit. */
export function nextNo(kind) {
  const n = till() > 1 ? till() : '', id = `counters${n}`, c = { ...(db.meta.get(id) || { id }) };
  c[kind] = (c[kind] || 0) + 1;
  return { no: `${PREFIX[kind]}${n}-${String(c[kind]).padStart(5, '0')}`, counters: c };
}
