import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DICT } from '../app/js/i18n.js';

const dir = new URL('../app/js/', import.meta.url);
const used = new Set();
for (const f of fs.readdirSync(dir)) {
  if (f === 'i18n.js') continue;
  const s = fs.readFileSync(new URL(f, dir), 'utf8');
  for (const m of s.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) used.add(m[1]);
  // t(cond ? 'a' : 'b') and labels kept in tables
  for (const m of s.matchAll(/\bt\([^()']*\? '([^']+)' : '([^']+)'\)/g)) used.add(m[1]).add(m[2]);
  if (f === 'main.js') for (const m of s.matchAll(/\['\w+', '([\w ]+)', \w+/g)) used.add(m[1]);
  if (f === 'pos.js') for (const m of s.matchAll(/\['F\d+', '([^']+)'/g)) used.add(m[1]);
}
test('every string in the app has an Arabic and a Bangla translation', () => {
  assert.ok(used.size > 250);
  assert.deepEqual([...used].filter(k => !DICT[k]?.ar || !DICT[k]?.bn), []);
});
test('no translation drops or invents a placeholder', () => {
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  assert.deepEqual(Object.entries(DICT).filter(([en, v]) => ph(en) !== ph(v.ar) || ph(en) !== ph(v.bn)).map(x => x[0]), []);
});
test('no unused translations', () => assert.deepEqual(Object.keys(DICT).filter(k => !used.has(k)), []));
