import { checkGuard } from "@/lib/agents/guard";
import { getStore, costUsd, priceKnown } from "@/lib/agents/runLog";
import { transcribe } from "@/lib/agents/transcribe";
import { runIntake, IntakeError, type IntakeDraft } from "@/lib/agents/intake";
import { maskPii } from "@/lib/agents/mask";
import { ProviderError } from "@/lib/agents/providerError";

const MAX_TEXT = 2000;
const TIMEOUT_MS = 20_000;

type Parsed = { audio?: Blob; durationSec: number; text?: string; language: string; previous?: IntakeDraft; answers?: string[] };

async function parse(request: Request): Promise<Parsed | null> {
  const type = request.headers.get("content-type") ?? "";
  if (type.startsWith("multipart/form-data")) {
    const fd = await request.formData();
    const audio = fd.get("audio");
    if (!(audio instanceof Blob)) return null;
    return { audio, durationSec: Number(fd.get("durationSec") ?? 0), language: String(fd.get("language") ?? "tr") };
  }
  const b = await request.json().catch(() => null);
  if (!b || typeof b.text !== "string") return null;
  return { text: maskPii(b.text), durationSec: 0, language: typeof b.language === "string" ? b.language : "tr", previous: b.previous, answers: Array.isArray(b.answers) ? b.answers.map((a: unknown) => maskPii(String(a))) : undefined };
}

export async function POST(request: Request) {
  const g = await checkGuard(request.headers);
  if (!g.ok) return Response.json({ error: g.reason }, { status: g.status });
  const store = getStore();
  // Rate limit -> 429; daily quota -> 200 fallback (the app falls back to the manual form either way).
  if (!(await store.rateLimit(g.userId, "intake", 60, 5))) return Response.json({ status: "fallback", reason: "rate_limit" }, { status: 429 });
  if (!(await store.consumeQuota(g.userId, "intake", 0))) return Response.json({ status: "fallback", reason: "quota" });

  const input = await parse(request);
  if (!input) return Response.json({ error: "bad_request" }, { status: 400 });
  const answersLen = (input.answers ?? []).join("").length;
  // previous is client-sent (demo) — count it too so it can't bypass the cap (review I-5).
  const previousLen = input.previous ? JSON.stringify(input.previous).length : 0;
  if ((input.text?.length ?? 0) + answersLen > MAX_TEXT || previousLen > MAX_TEXT * 2) return Response.json({ status: "fallback", reason: "too_long" });

  const started = Date.now();
  let transcript = input.text ?? "";
  let language = input.language;
  let confidence: number | undefined;
  const base = { agent: "intake" as const, userId: g.userId, jobId: null, inputKind: input.audio ? ("audio" as const) : ("text" as const) };

  try {
    const work = (async () => {
      if (input.audio) {
        // KEEP_AUDIO=false: the blob is only held in memory for this request.
        const t = await transcribe(input.audio, { hintLanguage: input.language, durationSec: input.durationSec });
        transcript = maskPii(t.text);
        language = t.language;
        confidence = t.confidence;
      }
      return runIntake({ text: transcript, language, previous: input.previous, answers: input.answers });
    })();
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), TIMEOUT_MS));
    const r = await Promise.race([work, timeout]);

    const flags: string[] = [...r.draft.safetyFlags];
    if (confidence !== undefined && confidence < 0.6) flags.push("low_confidence");
    if (!priceKnown(r.model)) flags.push("price_unknown");
    const run = await store.log({
      ...base, transcript, language, model: r.model, outputJson: r.draft, flags, latencyMs: Date.now() - started,
      inputTokens: r.usage.in, outputTokens: r.usage.out, costUsd: costUsd(r.model, r.usage.in, r.usage.out), status: "ok",
    });
    return Response.json({ status: "ok", runId: run.id, draft: r.draft, transcript });
  } catch (e) {
    const reason =
      e instanceof IntakeError ? e.code
        : e instanceof ProviderError ? e.code
          : e instanceof Error && e.message === "timeout" ? "timeout" : "error";
    const status = reason === "refused" || reason === "off_topic" ? "refused" : reason === "timeout" || reason === "too_long" ? "fallback" : "error";
    if (status === "error") console.error("[agents/intake]", e instanceof Error ? e.message : e);
    const run = await store.log({
      ...base, transcript, language, model: "", outputJson: null, flags: [], latencyMs: Date.now() - started,
      inputTokens: 0, outputTokens: 0, costUsd: 0, status,
    });
    return Response.json({ status: "fallback", runId: run.id, reason });
  }
}
