import test from 'node:test';
import assert from 'node:assert';
import { counts, summary, wrapped } from './stats.js';
const r = (m, d, vid = 'a') => ({ vid, title: vid, artist: vid, sec: 100, ts: new Date(2026, m, d, 12).getTime() });
test('soglia di ascolto', () => { assert(!counts(10, 200)); assert(counts(30, 200)); assert(counts(15, 20)); });
test('serie e totali', () => { const s = summary([r(0, 1), r(0, 2), r(0, 5, 'b')]); assert.equal(s.streak, 2); assert.equal(s.sec, 300); assert.equal(s.songs[0].plays, 2); });
test('wrapped esclude dicembre ed esce il 1 dicembre', () => {
  const l = [r(0, 1), r(11, 2)];
  assert.equal(wrapped(l, 2026, new Date(2026, 10, 30).getTime()), null);
  assert.equal(wrapped(l, 2026, new Date(2026, 11, 3).getTime()).plays, 1);
});
