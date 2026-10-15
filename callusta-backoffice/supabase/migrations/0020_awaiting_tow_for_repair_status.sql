-- ADR-12/§7.3 (Sep 8) — split out of the fallback-redesign migration on
-- purpose: 0011's own comment already flagged this exact risk ("Postgres
-- requires a new enum value to be committed before it's usable in the
-- same session/migration run in some Supabase CLI setups") and 0021
-- actually USES this value inside a function body it creates (unlike
-- 0011/0015's enum additions, which were only ever compared against as
-- text via current_role(), never assigned to a column of the enum type
-- itself in the same file) — so this one needs its own transaction to be
-- safe, not just in-theory-risky.
--
-- A tow_and_repair job whose range was accepted through the priority-2
-- fallback doesn't go to `mechanic_en_route` — the mechanic isn't
-- traveling, the truck is (via an auto-created tow job). Distinct status
-- so both apps' polling/UI can tell "waiting on a tow to deliver the
-- truck" apart from "mechanic is driving over."

alter type public.job_status add value if not exists 'awaiting_tow_for_repair' after 'range_accepted';
