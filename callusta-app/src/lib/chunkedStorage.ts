// SecureStore caps values at ~2KB; Supabase sessions are bigger, so split across keys.
export type KV = {
  get: (k: string) => Promise<string | null>;
  set: (k: string, v: string) => Promise<void>;
  del: (k: string) => Promise<void>;
};

const CHUNK = 1800;

export function chunkedStorage(kv: KV) {
  const removeItem = async (key: string) => {
    const n = Number(await kv.get(`${key}.n`)) || 0;
    for (let i = 0; i < n; i++) await kv.del(`${key}.${i}`);
    await kv.del(`${key}.n`);
  };
  return {
    async getItem(key: string) {
      const n = Number(await kv.get(`${key}.n`)) || 0;
      if (!n) return null;
      const parts = await Promise.all(Array.from({ length: n }, (_, i) => kv.get(`${key}.${i}`)));
      return parts.some((p) => p == null) ? null : parts.join('');
    },
    async setItem(key: string, value: string) {
      await removeItem(key);
      const n = Math.ceil(value.length / CHUNK);
      for (let i = 0; i < n; i++) await kv.set(`${key}.${i}`, value.slice(i * CHUNK, (i + 1) * CHUNK));
      await kv.set(`${key}.n`, String(n));
    },
    removeItem,
  };
}
