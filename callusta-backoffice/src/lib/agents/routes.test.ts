// Run: npx tsx src/lib/agents/routes.test.ts  (demo mode: no Supabase env, memory store)
import assert from "node:assert/strict";

process.env.AGENTS_ENABLED = "true";
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
(process.env as Record<string, string>).NODE_ENV = "development";

(async () => {
  const { getStore } = await import("./runLog");
  const { DEMO_USER_ID } = await import("./guard");
  const { POST: intake } = await import("@/app/api/agents/intake/route");
  const { POST: decision } = await import("@/app/api/agents/runs/[id]/decision/route");
  const store = getStore();
  const json = (b: object) => new Request("http://x/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });

  // quota used up -> 200 fallback, no model call
  for (let i = 0; i < 20; i++) await store.consumeQuota(DEMO_USER_ID, "intake", 0);
  const q = await intake(json({ text: "aracim calismiyor" }));
  assert.equal(q.status, 200);
  assert.deepEqual(await q.json(), { status: "fallback", reason: "quota" });

  // rate limit exceeded -> 429 fallback
  for (let i = 0; i < 5; i++) await store.rateLimit(DEMO_USER_ID, "intake", 60, 5);
  const r = await intake(json({ text: "x" }));
  assert.equal(r.status, 429);
  assert.deepEqual(await r.json(), { status: "fallback", reason: "rate_limit" });

  // decision on another user's run -> 404; on own run -> 204
  const base = { agent: "intake" as const, jobId: null, inputKind: "text" as const, transcript: "", language: "tr", model: "", outputJson: null, flags: [], latencyMs: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, status: "ok" as const };
  const other = await store.log({ ...base, userId: "someone-else" });
  const mine = await store.log({ ...base, userId: DEMO_USER_ID });
  const call = (id: string) => decision(json({ decision: "confirmed" }), { params: Promise.resolve({ id }) });
  assert.equal((await call(other.id)).status, 404);
  assert.equal((await call(mine.id)).status, 204);
  console.log("routes: all passed");
})();
