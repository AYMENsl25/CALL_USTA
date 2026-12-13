import { checkGuard } from "@/lib/agents/guard";
import { getStore } from "@/lib/agents/runLog";
import { maskPii } from "@/lib/agents/mask";
import { transcribe } from "@/lib/agents/transcribe";

// Speech-to-text only — the usta's short voice reply in hands-free mode
// ("bir", "iki", "geç"). The phone maps the words to an action itself;
// nothing here reads or writes a job.
export async function POST(request: Request) {
  const g = await checkGuard(request.headers);
  if (!g.ok) return Response.json({ error: g.reason }, { status: g.status });
  const store = getStore();
  // Rate limit -> 429; daily quota -> 200 fallback (the app falls back to the manual form either way).
  if (!(await store.rateLimit(g.userId, "transcribe", 60, 20))) return Response.json({ status: "fallback", reason: "rate_limit" }, { status: 429 });
  if (!(await store.consumeQuota(g.userId, "transcribe", 0))) return Response.json({ status: "fallback", reason: "quota" });
  const fd = await request.formData().catch(() => null);
  const audio = fd?.get("audio");
  if (!(audio instanceof Blob)) return Response.json({ error: "bad_request" }, { status: 400 });
  const started = Date.now();
  try {
    const t = await transcribe(audio, { hintLanguage: String(fd?.get("language") ?? "tr"), durationSec: Number(fd?.get("durationSec") ?? 0) });
    await store.log({ agent: "handsfree", userId: g.userId, jobId: null, inputKind: "audio", transcript: maskPii(t.text), language: t.language, model: "", outputJson: null, flags: [], latencyMs: Date.now() - started, inputTokens: 0, outputTokens: 0, costUsd: 0, status: "ok" });
    return Response.json({ status: "ok", text: t.text });
  } catch (e) {
    console.error("[agents/transcribe]", e instanceof Error ? e.message : e);
    return Response.json({ status: "fallback", reason: "error" });
  }
}
