// Run: npx tsx src/lib/chunkedStorage.test.ts
import { chunkedStorage } from './chunkedStorage';

const m = new Map<string, string>();
const s = chunkedStorage({
  get: async (k) => m.get(k) ?? null,
  set: async (k, v) => {
    if (v.length > 2048) throw new Error('value too large');
    m.set(k, v);
  },
  del: async (k) => void m.delete(k),
});
(async () => {
  const big = 'x'.repeat(5000) + 'é';
  await s.setItem('sess', big);
  if ((await s.getItem('sess')) !== big) throw new Error('roundtrip failed');
  await s.setItem('sess', 'small');
  if (Array.from(m.keys()).length !== 2) throw new Error('stale chunks left');
  await s.removeItem('sess');
  if (Array.from(m.keys()).length !== 0 || (await s.getItem('sess')) !== null) throw new Error('remove failed');
  console.log('chunkedStorage ok');
})();
