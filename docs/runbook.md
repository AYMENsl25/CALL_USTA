# Runbook

Free-tier stack: Supabase (Frankfurt), Cloudflare Workers, Groq. Run SQL in the Supabase SQL editor or `supabase db query`.

## Supabase paused (7 days idle)

Symptoms: every API call fails, login fails, health check red.
1. Dashboard, project, Restore project. Wait a few minutes.
2. Check the data is there (`select count(*) from public.jobs;`). Free tier has no backups, so if the project was deleted, restore from the latest weekly `pg_dump` (artifact or R2).
3. Prevent it: the weekly `cron.yml` keep-alive must be running. Check the last GitHub Actions run. If it failed, fix the secret and re-run.

## Groq 429 storm

Symptoms: intake returns `fallback` often, logs show `llm http 429`.
- Already automatic: `callModel.ts` falls through `LLM_CHAIN` on 429, 5xx, timeout or network error, and skips a failed entry for 60 seconds. If every entry is open it tries the first anyway. The app falls back to the manual form when all fail.
- To change models, edit the `LLM_CHAIN` env (for example `groq:openai/gpt-oss-120b,groq:openai/gpt-oss-20b,compat:<model>`) and redeploy. The breaker is per instance, so a redeploy also resets it.
- Free limit is about 200,000 tokens per day per model. Upgrade to Groq Developer (pay as you go, about $0.001 per intake) once traffic passes about 80 intakes per day. Then raise nothing in code; the per-user quota in `rpc_consume_ai_quota` still applies.
- Never add a provider that trains on user data.

## Rollback

Forward migrations only. Never edit or delete an applied migration.
1. Revert the code deploy first (Cloudflare Workers, Deployments, roll back).
2. If the schema is the problem, write a new migration (`0026_...`) that undoes or fixes it, review it, and run it through the manual-approval `migrate` job.
3. For bad data, restore the affected rows from the latest `pg_dump` into the live database. Do not restore the whole database over live data.

## pg_cron retention job missing

0025 skips scheduling with a warning if pg_cron is unavailable. Check:
```sql
select jobname, schedule, active from cron.job;
```
Expect `agent_runs_retention`, `rate_limits_cleanup`, `domain_events_cleanup`, `ai_quota_cleanup`. If one is missing, enable pg_cron (Dashboard, Database, Extensions) and re-run the `cron.schedule(...)` calls from `0025_agents_platform.sql` section 6. Check `cron.job_run_details` for failures. `agent_runs` holds personal data, so retention (30 days) matters for KVKK.

## Rotating a leaked key

1. Revoke the old key at the provider first (Groq, Resend, Cloudflare token, GitHub token).
2. For Supabase: rotate the service-role key and JWT secret in Dashboard, Settings, API. Anon key and all sessions change, so users sign in again.
3. Create the new key and update it in Cloudflare secrets and GitHub Actions secrets. Redeploy.
4. Search the git history and logs for the old value (gitleaks). If it was committed, treat it as public forever.
5. Check usage on the provider dashboard and `agent_runs` / `ai_quota` for the leak window.
