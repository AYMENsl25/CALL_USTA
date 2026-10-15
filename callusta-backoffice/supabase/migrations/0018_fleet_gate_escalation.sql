-- §23's fleet-manager-no-response question, resolved: no visible
-- countdown on the fleet manager's side (their dashboard just shows
-- pending requests, same as always) — the clock is silent. Once it lapses,
-- the DRIVER is told the fleet manager is taking too long and given a
-- button to re-notify them (not a blocking popup — someone stranded
-- roadside must never be locked out of their own phone). Re-notifying is
-- meant to be louder than the original, ambient "you have a new request"
-- signal — that's a UI/notification-delivery concern (callusta-backoffice),
-- this migration only adds the two timestamps needed to know *when* to
-- offer the button and *whether* an escalation is already in flight.
--
-- One shared pair of columns, not one per gate — same reasoning as
-- fleet_decision_reason (0011): only one of the three real gates is ever
-- pending on a job at a time, so there's nothing to disambiguate.

alter table public.jobs
  add column fleet_pending_since timestamptz,
  add column fleet_escalated_at timestamptz;
