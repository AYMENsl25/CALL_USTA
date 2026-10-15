"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth/profile";

// RLS (migration 0011, extending 0009) already scopes this to the fleet
// manager's own fleet and to jobs actually awaiting one of the three real
// gates (docs/callusta-complete-job-workflow.md §13):
//   'range_proposed'/'range_pending_fleet_approval' — before the mechanic travels
//   'quoted'/'fleet_approval_pending'               — the firm repair price
//   'tow_pending_fleet_approval'                    — the firm tow price
// This is just the UI action, not a second authorization layer. Each gate
// has its own approved-by/decided-at audit column (0011) rather than one
// shared pair, so the trail shows which specific gate a fleet manager
// actually cleared.

type Gate = "range" | "quote" | "tow";

function gateFor(status: string): Gate | null {
  if (status === "range_proposed" || status === "range_pending_fleet_approval") return "range";
  if (status === "quoted" || status === "fleet_approval_pending") return "quote";
  if (status === "tow_pending_fleet_approval") return "tow";
  return null;
}

export async function approveFleetJob(jobId: string, status: string) {
  const gate = gateFor(status);
  if (!gate) return;
  const supabase = await createClient();
  const profile = await getProfile();
  const nowIso = new Date().toISOString();

  if (gate === "range") {
    // Approving the range clears the mechanic to travel — it does NOT
    // finish the job (§9's firm-price gate still comes later, once the
    // mechanic has actually assessed on-site).
    const { data: job } = await supabase
      .from("jobs")
      .select("request_type, released_to_towing_companies")
      .eq("id", jobId)
      .maybeSingle();
    await supabase
      .from("jobs")
      .update({ status: "range_accepted", range_accepted_at: nowIso, range_approved_by: profile?.id ?? null, range_decided_at: nowIso })
      .eq("id", jobId);
    // ADR-12/§7.3's priority-2 fallback — this range was disclosed
    // sight-unseen (no mechanic travel); accepting it dispatches the tow
    // that actually delivers the truck, same RPC callusta-app's own
    // acceptRange() calls for an independent driver (migration 0020).
    if (job?.request_type === "tow_and_repair" && job.released_to_towing_companies) {
      await supabase.rpc("create_tow_for_remote_estimate", { repair_job_id: jobId });
    }
  } else if (gate === "quote") {
    await supabase
      .from("jobs")
      .update({ status: "accepted", quote_approved_by: profile?.id ?? null, quote_decided_at: nowIso })
      .eq("id", jobId);
  } else {
    await supabase
      .from("jobs")
      .update({ status: "accepted", tow_approved_by: profile?.id ?? null, tow_decided_at: nowIso })
      .eq("id", jobId);
  }
  revalidatePath("/fleet");
}

// The fleet is 'pending' review the whole time this can be used — drivers
// joining doesn't wait on approval, only requesting a job does (migration
// 0023's prevent_unapproved_fleet_job_request).
export async function generateFleetInvite() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_fleet_invite");
  if (error) throw error;
  revalidatePath("/fleet");
}

export async function declineFleetJob(jobId: string, reason: string) {
  const supabase = await createClient();
  // §13.3 — the driver has to see this reason, verbatim, on whichever
  // screen they're waiting at (FleetApprovalScreen / MatchingScreen); a
  // blank reason still records *that* a fleet manager declined, which is
  // itself the minimum §13.3 requires.
  await supabase
    .from("jobs")
    .update({ status: "cancelled", cancel_reason: reason.trim() || null, cancelled_by: "fleet_manager", fleet_decision_reason: reason.trim() || null })
    .eq("id", jobId);
  revalidatePath("/fleet");
}
