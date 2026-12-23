// Combines a row that changed on two devices. Pure, so it can be tested with `node --test`.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const r3 = n => Math.round(n * 1000) / 1000;
// Amounts that both devices add to or take from: the server's value plus what changed here.
const ADD = new Set(['stock', 'due', 'used']);

/** base: the version both started from (null when this device created the row), mine: here, theirs: on the server. */
export function merge3(store, base, mine, theirs) {
  if (store === 'meta' && mine.id.startsWith('counters')) return Object.fromEntries([...new Set([...Object.keys(mine), ...Object.keys(theirs)])].map(k => [k, k === 'id' ? mine.id : Math.max(mine[k] || 0, theirs[k] || 0)]));
  const b = base || {}, out = {};
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const x = mine[k], y = theirs[k], was = b[k];
    if (same(x, was)) { if (k in theirs) out[k] = y; }
    else if (same(y, was) || !base) out[k] = x;
    else if (ADD.has(k)) out[k] = r3((y || 0) + (x || 0) - (was || 0));
    // Payments are only ever appended.
    else if (k === 'payments') out[k] = [...y, ...x.slice((was || []).length)];
    // The only thing that changes on the lines of a finished sale is how much came back.
    else if (k === 'lines' && y.length === x.length && was?.length === x.length) out[k] = y.map((l, i) => { const d = (x[i].returned || 0) - (was[i].returned || 0); return d ? { ...l, returned: r3((l.returned || 0) + d) } : l; });
    else out[k] = x;
  }
  return out;
}
