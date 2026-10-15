import { createClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth/profile";
import { approveFleetJob, declineFleetJob, generateFleetInvite } from "./actions";
import EscalationAlert from "./EscalationAlert";

const card: React.CSSProperties = { border: "1px solid #e5e7eb", borderRadius: 10, padding: 16 };
const label: React.CSSProperties = { color: "#6b7280", fontSize: 12, marginBottom: 4 };
const value: React.CSSProperties = { fontSize: 22, fontWeight: 700 };

export default async function FleetDashboardPage() {
  const profile = await getProfile();
  const supabase = await createClient();
  const requestTime = new Date();

  if (!profile?.fleet_id) {
    return (
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Fleet Dashboard</h1>
        <p style={{ color: "#6b7280", fontSize: 14 }}>
          This account isn&apos;t linked to a fleet yet — that link is admin-only, by design (SAD ADR-7: a driver or
          fleet manager can never self-link, closing a fraud path). Ask an admin to set your <code>fleet_id</code>.
        </p>
      </div>
    );
  }

  const { data: fleet } = await supabase
    .from("fleets")
    .select("name, approval_threshold, net_terms_days")
    .eq("id", profile.fleet_id)
    .maybeSingle();

  const { data: allJobs } = await supabase
    .from("jobs")
    .select(
      "id, status, category, subcategory, description, created_at, driver_id, request_type, price_range_min, price_range_max, range_comment, fleet_pending_since, fleet_escalated_at"
    )
    .eq("fleet_id", profile.fleet_id)
    .order("created_at", { ascending: false });

  const jobs = allJobs ?? [];
  const jobIds = jobs.map((j) => j.id);
  const { data: quotes } = jobIds.length
    ? await supabase.from("quotes").select("job_id, total, status").in("job_id", jobIds)
    : { data: [] as { job_id: string; total: number; status: string }[] };
  const latestQuoteByJob = new Map<string, { total: number; status: string }>();
  for (const q of quotes ?? []) latestQuoteByJob.set(q.job_id, q); // jobs have one real quote each today (no negotiate/renegotiate, ADR-10)

  // §13 — every fleet-sponsored request now routes here, at whichever of
  // the three real gates it's sitting at: the range (before the mechanic
  // even travels), the firm repair price, or a tow's firm price. No
  // dollar threshold anymore — every size, not just above the fleet's old
  // approval_threshold. A fleet-linked job never actually reaches plain
  // 'range_proposed'/'quoted' — jobsRepository's fleetGatedStatus() routes
  // straight to the *_pending_fleet_approval status for any job with a
  // fleet_id, which every row on this page has by the query above.
  const pendingStatuses = new Set(["range_pending_fleet_approval", "fleet_approval_pending", "tow_pending_fleet_approval"]);
  const pendingJobs = jobs.filter((j) => pendingStatuses.has(j.status));
  const spendStatuses = new Set(["accepted", "repairing", "completed"]);
  const spendTotal = jobs
    .filter((j) => spendStatuses.has(j.status))
    .reduce((sum, j) => sum + (latestQuoteByJob.get(j.id)?.total ?? 0), 0);

  const { data: roster } = await supabase
    .from("fleet_drivers")
    .select("driver_id, role_in_fleet, joined_at, profiles(full_name, email)")
    .eq("fleet_id", profile.fleet_id);

  const { data: invites } = await supabase
    .from("fleet_invites")
    .select("id, token, created_at, expires_at, used_by, used_at")
    .eq("fleet_id", profile.fleet_id)
    .order("created_at", { ascending: false });

  const { data: invoices } = await supabase
    .from("fleet_invoices")
    .select("id, amount, status, issued_at, due_at")
    .eq("fleet_id", profile.fleet_id)
    .order("issued_at", { ascending: false });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{fleet?.name ?? "Fleet"} Dashboard</h1>
        <p style={{ color: "#6b7280", fontSize: 14 }}>
          Every request from this fleet's drivers routes here for approval, any size — net {fleet?.net_terms_days}-day
          terms. (The old ${fleet?.approval_threshold} auto-approval threshold no longer applies.)
        </p>
      </div>

      <EscalationAlert fleetId={profile.fleet_id} />

      <div style={{ display: "flex", gap: 16 }}>
        <div style={{ ...card, flex: 1 }}>
          <div style={label}>Spend (accepted+, from real quotes)</div>
          <div style={value}>${spendTotal.toFixed(2)}</div>
        </div>
        <div style={{ ...card, flex: 1 }}>
          <div style={label}>Pending approval</div>
          <div style={value}>{pendingJobs.length}</div>
        </div>
        <div style={{ ...card, flex: 1 }}>
          <div style={label}>Linked drivers</div>
          <div style={value}>{roster?.length ?? 0}</div>
        </div>
      </div>

      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Pending approval ({pendingJobs.length})</h2>
        {pendingJobs.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: 14 }}>Nothing waiting on a decision.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {pendingJobs.map((j) => {
              const quote = latestQuoteByJob.get(j.id);
              const gateLabel =
                j.status === "range_pending_fleet_approval"
                  ? "Range approval — mechanic hasn't travelled yet"
                  : j.status === "tow_pending_fleet_approval"
                    ? "Tow price approval"
                    : "Firm price approval — mechanic already assessed on-site";
              const amountLabel =
                j.status === "range_pending_fleet_approval"
                  ? `$${j.price_range_min ?? "—"}–$${j.price_range_max ?? "—"} range`
                  : `$${quote?.total ?? "—"} firm`;
              // §23 — the driver's own overdue threshold (15 min,
              // FLEET_PENDING_TIMEOUT_MS in callusta-app) is what actually
              // gates the "notify again" button on their side; this is
              // just a display of the same silent clock, not a separate
              // deadline the fleet manager is being held to.
              const pendingMinutes = j.fleet_pending_since ? Math.round((Date.now() - new Date(j.fleet_pending_since).getTime()) / 60000) : null;
              const escalated = !!j.fleet_escalated_at;
              return (
                <div
                  key={j.id}
                  style={{ ...card, display: "flex", flexDirection: "column", gap: 10, ...(escalated ? { borderColor: "#fca5a5", background: "#fef2f2" } : {}) }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>
                        {j.request_type === "tow_only" ? "Tow only" : j.request_type === "tow_and_repair" ? "Tow + repair" : j.category ?? "Not sure"}
                        {j.subcategory ? ` — ${j.subcategory}` : ""}
                        {escalated && <span style={{ color: "#b91c1c", marginLeft: 8, fontSize: 12 }}>● driver asked for another look</span>}
                      </div>
                      <div style={{ color: "#6b7280", fontSize: 13 }}>
                        {amountLabel} · requested {new Date(j.created_at).toLocaleDateString()}
                        {pendingMinutes != null && ` · waiting ${pendingMinutes} min`}
                      </div>
                      <div style={{ color: "#9ca3af", fontSize: 12, marginTop: 2 }}>{gateLabel}</div>
                      {j.status === "range_pending_fleet_approval" && j.range_comment && (
                        <div style={{ color: "#6b7280", fontSize: 12, fontStyle: "italic", marginTop: 2 }}>&ldquo;{j.range_comment}&rdquo;</div>
                      )}
                    </div>
                    <form action={approveFleetJob.bind(null, j.id, j.status)}>
                      <button type="submit" style={{ background: "#d6531c", color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px", fontSize: 13, cursor: "pointer" }}>
                        Approve
                      </button>
                    </form>
                  </div>
                  <form
                    action={async (formData: FormData) => {
                      "use server";
                      await declineFleetJob(j.id, String(formData.get("reason") ?? ""));
                    }}
                    style={{ display: "flex", gap: 8 }}
                  >
                    <input
                      name="reason"
                      placeholder="Reason (shown to the driver)"
                      style={{ flex: 1, border: "1px solid #e5e7eb", borderRadius: 6, padding: "6px 10px", fontSize: 13 }}
                    />
                    <button
                      type="submit"
                      style={{ background: "none", color: "#b91c1c", border: "1px solid #b91c1c", borderRadius: 6, padding: "6px 14px", fontSize: 13, cursor: "pointer" }}
                    >
                      Decline
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Driver roster ({roster?.length ?? 0})</h2>
        {!roster || roster.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: 14 }}>
            No drivers linked yet — send one of the join-links below to get started.
          </p>
        ) : (
          <ul style={{ paddingLeft: 18, fontSize: 14 }}>
            {roster.map((r) => {
              const p = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
              return (
                <li key={r.driver_id}>
                  {p?.full_name ?? p?.email ?? r.driver_id} — {r.role_in_fleet}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>Invite drivers</h2>
        <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 10 }}>
          Each link works once, for one driver. Send it however you&apos;d reach them (text, email) — they
          don&apos;t need to wait for your fleet to be approved to join and fill out their profile.
        </p>
        <form action={generateFleetInvite} style={{ marginBottom: 10 }}>
          <button type="submit" style={{ background: "#d6531c", color: "#fff", border: "none", borderRadius: 6, padding: "8px 16px", fontSize: 13, cursor: "pointer" }}>
            Generate driver join-link
          </button>
        </form>
        {!invites || invites.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: 14 }}>No links generated yet.</p>
        ) : (
          <ul style={{ paddingLeft: 18, fontSize: 13, display: "flex", flexDirection: "column", gap: 4 }}>
            {invites.map((inv) => {
              const expired = new Date(inv.expires_at) < requestTime;
              const statusLabel = inv.used_by ? `used ${new Date(inv.used_at!).toLocaleDateString()}` : expired ? "expired" : "not used yet";
              return (
                <li key={inv.id} style={{ color: inv.used_by || expired ? "#9ca3af" : undefined }}>
                  <code>callusta://join-fleet?token={inv.token}</code> — {statusLabel}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 10 }}>Invoice history ({invoices?.length ?? 0})</h2>
        {!invoices || invoices.length === 0 ? (
          <p style={{ color: "#6b7280", fontSize: 14 }}>
            No invoices issued yet — real invoice creation needs a service-role Edge Function (ADR-7), which doesn&apos;t
            exist yet. The spend total above is computed from quotes directly, not from an invoice.
          </p>
        ) : (
          <ul style={{ paddingLeft: 18, fontSize: 14 }}>
            {invoices.map((inv) => (
              <li key={inv.id}>
                ${inv.amount} · {inv.status} · issued {new Date(inv.issued_at).toLocaleDateString()}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
