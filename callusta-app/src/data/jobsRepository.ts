// ADR-4 (SAD.md): every external dependency sits behind an interface.
// This file used to hold FixtureJobsRepository (the pitch-demo, fake-network
// implementation) behind that interface. As of this pass it's the real
// SupabaseJobsRepository (driver) / SupabaseMechanicRepository (mechanic)
// implementation — the fixture data (mechanics list, static quote, etc.)
// in ./fixtures.ts stays for screens this pass doesn't touch yet
// (RepairHistory, mechanic earnings history), but the live job/quote/chat
// path below is real.
//
// Known, deliberately-deferred gaps (see docs/callusta-technical-blueprint.md
// §20 and docs/callusta-pricing-cancellation-dispute-policy.md):
//  - No dispatch-broadcast Edge Function / mechanic location tracking yet
//    — "nearby mechanics" is genuinely just "the open broadcast pool,
//    first to claim wins" (SAD ADR-5), not a radius-filtered, mapped list.
//  - ADR-10's range-disclosure gate (range_proposed/range_accepted) needs
//    its own migration before it can be wired — not built here.
//  - Payment charging stays fully mocked (card/ComCheck/fleet) — Stripe
//    Connect is its own build item. `payments` has no client insert policy
//    at all by design (real charge/payout needs a service-role Edge
//    Function), so unlike jobs/quotes/chat/reviews below, nothing here
//    writes a real payments row yet — that's still a real, open gap
//    (docs/callusta-technical-blueprint.md §11), not solved in this pass.
//  - Fleet approval stays a local timer stub — there's no /fleet queue UI
//    yet for a quote to actually route to (same gap SAD/blueprint already
//    call out), and `fleet_invoices` has no client insert policy by design
//    (ADR-7 — real invoice creation needs a service-role Edge Function).
//  - Requires migration 0005 (`profiles: matched driver reads mechanic`)
//    to be run — without it, `getQuote()`/mechanic-name lookups fail RLS.

import { supabase } from '../lib/supabase';
import { IssueCategoryId } from './issues';
import { currentRequest, resetCurrentRequest, driverCoord, paymentState, Coord, LineItem, ChatMessage, handoffTravelFee, diagnosticHandoffRate } from './fixtures';
import { haversineMiles } from '../lib/geo';

export type JobStatus =
  | 'requested'
  | 'no_mechanic_available'
  | 'range_proposed'
  | 'range_pending_fleet_approval'
  | 'range_accepted'
  // ADR-12/§7.3's priority-2 fallback (migration 0020) — a sight-unseen
  // range was accepted, but the mechanic isn't traveling: a tow is
  // delivering the truck to them instead. Sits between range_accepted and
  // on_site_assessment, replacing mechanic_en_route for this one case.
  | 'awaiting_tow_for_repair'
  | 'mechanic_en_route'
  | 'on_site_assessment'
  | 'quoted'
  | 'fleet_approval_pending'
  | 'tow_pending_fleet_approval'
  | 'accepted'
  | 'repairing'
  | 'completed'
  | 'cancelled';

export type RepairLocation = 'mobile' | 'shop';
// docs/callusta-complete-job-workflow.md §13/§14 — a fleet manager or a
// towing company can now be the party at fault for a cancellation, not
// just the driver/mechanic/system this project already had.
export type CancelledBy = 'driver' | 'mechanic' | 'system' | 'fleet_manager' | 'towing_company';
export type PriceRange = { min: number; max: number; comment: string };

// §2/§7 — captured once at request creation, drives which dispatch pool
// a job enters. 'moves' + 'repair' is every job this project handled
// before this pass; the other combinations are new.
export type JobMobility = 'moves' | 'immobile';
export type JobRequestType = 'repair' | 'tow_only' | 'tow_and_repair';

export type JobRow = {
  id: string;
  driver_id: string;
  mechanic_id: string | null;
  towing_company_id: string | null;
  status: JobStatus;
  category: IssueCategoryId | null;
  subcategory: string | null;
  description: string | null;
  photos: string[];
  videos: string[];
  blocking_traffic: boolean;
  lat: number | null;
  lng: number | null;
  repair_location: RepairLocation | null;
  tow_partner: string | null;
  tow_fee: number | null;
  fleet_id: string | null;
  cancel_reason: string | null;
  cancelled_by: CancelledBy | null;
  price_range_min: number | null;
  price_range_max: number | null;
  range_comment: string | null;
  range_accepted_at: string | null;
  mobility: JobMobility;
  request_type: JobRequestType;
  released_to_towing_companies: boolean;
  // ADR-12/§7.2/§23 — tow-only's own fallback flag, separate from
  // released_to_towing_companies (which is already true for tow_only from
  // creation): true once the towing-company pool has also given up and
  // the job opens to towing-capable mechanics.
  released_to_towing_mechanics: boolean;
  related_job_id: string | null;
  warranty_expires_at: string | null;
  // ADR-12 (Sep 8) — real tow destination. Driver-entered for tow_only at
  // request time; derived from the assigned mechanic's shop_address once
  // one is assigned for tow_and_repair (§7.3/§7.6). dropoff_lat/lng are
  // null when a driver-typed address was never geocoded (no geocoding
  // service wired — §7.6's distance/time estimate degrades gracefully to
  // "address only" in that case) or before a mechanic is assigned.
  dropoff_address: string | null;
  dropoff_lat: number | null;
  dropoff_lng: number | null;
  // ADR-12/§7.4 (Sep 8, second pass) — the no-shop handoff: once released
  // to the sight-unseen pool, jobs.mechanic_id moves on to whichever
  // shop-based mechanic claims it, so the original on-site mechanic (owed
  // a travel fee + diagnostic-handoff cut, §7.4) is remembered here.
  // handoff_notes carries their actual on-site findings forward to
  // whoever picks it up — real information, not a cold sight-unseen guess.
  handoff_mechanic_id: string | null;
  handoff_notes: string | null;
  // §13.4/§21 — fleet-manager approval audit trail. Nothing in callusta-app
  // writes range_approved_by/quote_approved_by/tow_approved_by yet (that's
  // a callusta-backoffice action, migration 0011) — read-only here, used to
  // show the driver who/when a gate was decided.
  range_approved_by: string | null;
  range_decided_at: string | null;
  quote_approved_by: string | null;
  quote_decided_at: string | null;
  tow_approved_by: string | null;
  tow_decided_at: string | null;
  fleet_decision_reason: string | null;
  // §23 (docs/callusta-complete-job-workflow.md) — silent server-side clock,
  // no countdown ever shown to the fleet manager. Set when a job enters
  // any of the three pending-fleet statuses; read by the driver's own
  // screen to decide when to offer "notify again."
  fleet_pending_since: string | null;
  fleet_escalated_at: string | null;
  created_at: string;
  updated_at: string;
};

type QuoteRowRaw = {
  id: string;
  job_id: string;
  mechanic_id: string | null;
  towing_company_id: string | null;
  line_items: LineItem[];
  total: number;
  status: 'pending' | 'accepted' | 'declined' | 'negotiating';
  created_at: string;
};

export type OpenPoolJob = Pick<
  JobRow,
  | 'id'
  | 'category'
  | 'subcategory'
  | 'description'
  | 'blocking_traffic'
  | 'lat'
  | 'lng'
  | 'created_at'
  | 'request_type'
  | 'mobility'
  | 'released_to_towing_companies'
  | 'released_to_towing_mechanics'
>;

/** §13 — a fleet-sponsored job's gates route to the fleet manager instead
 * of whoever would otherwise self-approve; reads jobs.fleet_id fresh
 * rather than trusting a caller-supplied flag, since this is a real
 * approval-routing decision, not a display concern. `fleetPendingSince`
 * is the silent §23 escalation clock — set only when actually entering a
 * fleet-gated status, so the caller can spread it straight into the same
 * UPDATE that sets the status itself. */
// §23 — the actual timeout threshold. Same value for all three gates
// (range/firm-price/tow), matching the "no exceptions" simplicity already
// chosen for the approval rule itself, not a per-gate tuning knob.
export const FLEET_PENDING_TIMEOUT_MS = 15 * 60 * 1000;

/** §23 — client-computed, since there's no server-pushed reminder: true
 * once a fleet-gated job has been sitting long enough that the driver
 * should be offered "notify again" instead of just waiting silently. */
export function isFleetPendingOverdue(fleetPendingSince: string | null): boolean {
  if (!fleetPendingSince) return false;
  return Date.now() - new Date(fleetPendingSince).getTime() > FLEET_PENDING_TIMEOUT_MS;
}

// ADR-12/§7.2/§7.3/§23 — same "silent client-computed clock" pattern as
// FLEET_PENDING_TIMEOUT_MS above, standing in for the dispatch-broadcast
// Edge Function this project still doesn't have (§technical-blueprint §8):
// nothing server-side ever flips released_to_towing_companies/
// released_to_towing_mechanics on its own, so whichever screen is
// actually open (MatchingScreen) is what notices a pool has gone cold
// and releases the job to its fallback — same self-service shape as a
// driver's own "notify again" button, just automatic instead of a tap.
export const TOW_POOL_TIMEOUT_MS = 3 * 60 * 1000;

async function fleetGatedStatus(
  jobId: string,
  fleetStatus: JobStatus,
  soloStatus: JobStatus
): Promise<{ status: JobStatus; fleet_pending_since: string | null }> {
  const { data, error } = await supabase.from('jobs').select('fleet_id').eq('id', jobId).maybeSingle();
  if (error) throw error;
  const isFleet = !!data?.fleet_id;
  return { status: isFleet ? fleetStatus : soloStatus, fleet_pending_since: isFleet ? new Date().toISOString() : null };
}

// Single active job per signed-in session — same pattern as fixtures.ts's
// currentRequest/activeQuote (mutable module state, no route-param
// threading, no global-state package per the "no additional packages"
// constraint). A real multi-job-at-once product is out of V1 scope either
// way (SAD §4). Not persisted across app restarts yet — a cold relaunch
// mid-job currently loses track of it; worth an AsyncStorage line item
// later, not blocking for a first real pass.
let activeJobId: string | null = null;
export function getActiveJobId() {
  return activeJobId;
}

/** §7.3/§7.5 — after a tow_and_repair job's tow leg completes and a new
 * repair job has been auto-created (create_followup_repair_job, migration
 * 0016/0017), the driver's app needs to start tracking that new job
 * instead of the one that just finished. Exported for TrackingScreen. */
export function switchActiveJobTo(jobId: string) {
  activeJobId = jobId;
}

/** Finds the auto-created follow-up job for a completed tow_and_repair
 * job, if one exists yet — the RPC that creates it runs from the
 * provider's side (mechanic/towing company completeJob()), so there can
 * be a brief window right at completion where it hasn't landed. Returns
 * null rather than throwing in that case; callers poll. */
export async function getFollowUpJob(originalJobId: string): Promise<JobRow | null> {
  const { data, error } = await supabase.from('jobs').select('*').eq('related_job_id', originalJobId).maybeSingle();
  if (error) throw error;
  return data as JobRow | null;
}

/** §7.3/§7.5, extended by ADR-12 — called from the provider side
 * (mechanic or towing company) on completing a tow job. Two distinct
 * cases, told apart by request_type/related_job_id, both landing here so
 * every completeJob() call site (mechanic AND towing company, priority-1
 * AND both fallbacks) only has to make one call and not know which case
 * it is:
 *  - `tow_and_repair` (priority-1: this provider tow'd the truck AND will
 *    repair it) — creates a brand-new, separately-priced repair job
 *    (migration 0016/0017/0020's create_followup_repair_job).
 *  - `tow_only` with a related_job_id (ADR-12's priority-2 fallback: this
 *    was the auto-created tow that delivered a truck to a sight-unseen
 *    mechanic's shop) — advances that already-existing, already-priced
 *    repair job from `awaiting_tow_for_repair` to on-site assessment
 *    (migration 0020's advance_repair_after_tow_delivery) instead of
 *    creating a new one.
 * A no-op for a plain tow_only job with no related_job_id (§7.2: nothing
 * else happens after transport) — both RPCs also check this server-side,
 * so this is just to avoid an unnecessary round-trip on the common case. */
async function advanceLinkedJobsAfterCompletion(jobId: string): Promise<void> {
  const job = await fetchJob(jobId);
  if (job?.request_type === 'tow_and_repair') {
    const { error } = await supabase.rpc('create_followup_repair_job', { completed_tow_job_id: jobId });
    if (error) throw error;
  } else if (job?.request_type === 'tow_only' && job.related_job_id) {
    const { error } = await supabase.rpc('advance_repair_after_tow_delivery', { completed_tow_job_id: jobId });
    if (error) throw error;
  }
}

// A mechanic tapping an open-pool card on MechanicDashboard is only
// *previewing* a job — claiming (and becoming activeJobId) happens when
// they actually tap Accept on MechanicJob, same two-step shape the
// existing screen already has. Separate from activeJobId so declining a
// preview never touches a job nobody's claimed yet.
let previewJobId: string | null = null;
export function setPreviewJobId(id: string | null) {
  previewJobId = id;
}
export function getPreviewJobId() {
  return previewJobId;
}

async function requireUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error('Not signed in');
  return data.user.id;
}

async function fetchJob(jobId: string): Promise<JobRow | null> {
  const { data, error } = await supabase.from('jobs').select('*').eq('id', jobId).maybeSingle();
  if (error) throw error;
  return data as JobRow | null;
}

// Job-context photo/video (what's wrong with the truck) — a private
// `job-media` bucket, distinct from `verification-docs` (identity/credential
// documents, deliberately deferred — docs/callusta-technical-blueprint.md §20).
// Path convention `<job_id>/<kind>.<ext>`, RLS-scoped to job participants.
// `fetch(uri).arrayBuffer()` again, no expo-file-system dependency needed.
async function uploadJobMedia(jobId: string, localUri: string, mimeType: string | undefined, kind: 'photo' | 'video'): Promise<string> {
  const ext = (mimeType?.split('/')[1] || (kind === 'photo' ? 'jpg' : 'mp4')).replace('jpeg', 'jpg');
  const path = `${jobId}/${kind}.${ext}`;
  const response = await fetch(localUri);
  const arrayBuffer = await response.arrayBuffer();
  const { error } = await supabase.storage
    .from('job-media')
    .upload(path, arrayBuffer, { contentType: mimeType || (kind === 'photo' ? 'image/jpeg' : 'video/mp4') });
  if (error) throw error;
  return path;
}

/** Signed URLs (bucket is private) for a job's attached photo/video, if
 * any — used by the mechanic side to actually view what was attached. */
export async function getJobMediaUrls(job: JobRow): Promise<{ photoUrl: string | null; videoUrl: string | null }> {
  const [photoUrl, videoUrl] = await Promise.all([
    job.photos[0]
      ? supabase.storage.from('job-media').createSignedUrl(job.photos[0], 600).then((r) => r.data?.signedUrl ?? null)
      : Promise.resolve(null),
    job.videos[0]
      ? supabase.storage.from('job-media').createSignedUrl(job.videos[0], 600).then((r) => r.data?.signedUrl ?? null)
      : Promise.resolve(null),
  ]);
  return { photoUrl, videoUrl };
}

export type MatchedMechanic = { name: string; rating: number | null; specialty: string; coord: Coord | null };
// §7 — a matched provider on a tow job is a towing company, not a
// mechanic; no `specialty`/live location for it yet (towing companies
// don't ping a live position the way migration 0008 has mechanics do).
export type MatchedProvider = { kind: 'mechanic' | 'towing_company'; name: string; rating: number | null; specialty: string; coord: Coord | null };

/** Looks up a mechanic's display info for a job that's been claimed but
 * doesn't have a quote yet (Matching screen) — getQuote() below covers
 * the same lookup once a quote exists. Requires migration 0005. `coord` is
 * the mechanic's last-pinged real position (migration 0008) — null until
 * they've granted location permission and pinged at least once. */
async function fetchMechanicInfo(mechanicId: string): Promise<MatchedMechanic> {
  const [{ data: profile, error: profileErr }, { data: mechProfile, error: mechErr }] = await Promise.all([
    supabase.from('profiles').select('full_name').eq('id', mechanicId).maybeSingle(),
    supabase.from('mechanic_profiles').select('rating_avg, services, lat, lng').eq('id', mechanicId).maybeSingle(),
  ]);
  if (profileErr) throw profileErr;
  if (mechErr) throw mechErr;
  return {
    name: profile?.full_name || 'Your mechanic',
    rating: mechProfile?.rating_avg ?? null,
    specialty: (mechProfile?.services ?? []).join(', '),
    coord: mechProfile?.lat != null && mechProfile?.lng != null ? { latitude: mechProfile.lat, longitude: mechProfile.lng } : null,
  };
}

/** Same lookup as fetchMechanicInfo, for a towing company (§7's new
 * dispatched party). towing_company_profiles has no `services`/live
 * lat-lng yet (§19 — no location-ping equivalent to migration 0008 built
 * for towing companies), so specialty/coord are always blank/null. */
async function fetchTowingCompanyInfo(towingCompanyId: string): Promise<MatchedMechanic> {
  const { data: profile, error } = await supabase.from('profiles').select('full_name').eq('id', towingCompanyId).maybeSingle();
  if (error) throw error;
  return { name: profile?.full_name || 'Your tow provider', rating: null, specialty: '', coord: null };
}

/** Provider-agnostic version of fetchMechanicInfo/fetchTowingCompanyInfo —
 * reads whichever of job.mechanic_id/towing_company_id is actually set.
 * Returns null if neither is (job not yet claimed by anyone). */
async function fetchProviderInfo(job: JobRow): Promise<MatchedProvider | null> {
  if (job.mechanic_id) {
    const info = await fetchMechanicInfo(job.mechanic_id);
    return { kind: 'mechanic', ...info };
  }
  if (job.towing_company_id) {
    const info = await fetchTowingCompanyInfo(job.towing_company_id);
    return { kind: 'towing_company', ...info };
  }
  return null;
}

// ============================================================
// Driver-side
// ============================================================

export type QuoteView = {
  quoteId: string;
  mechanicId: string | null;
  towingCompanyId: string | null;
  mechanicName: string;
  mechanicRating: number | null;
  mechanicSpecialty: string;
  categoryId: IssueCategoryId | null;
  subissueId: string | null;
  description: string;
  lineItems: LineItem[];
  total: number;
  status: QuoteRowRaw['status'];
};

export interface JobsRepository {
  /** Creates the real job row from what was captured on Home (currentRequest,
   * including the new mobility/requestType fields — §2) and enters the
   * broadcast pool (status: 'requested' — visible to whichever pool
   * request_type/mobility route it to, RLS-gated, §21). */
  requestHelp(): Promise<{ jobId: string }>;
  /** One-shot fetch of the active job's current row — screens poll this
   * instead of a Realtime subscription (no `supabase_realtime` publication
   * confirmed enabled on these tables yet; polling needs zero extra infra). */
  getJob(): Promise<JobRow | null>;
  /** Mechanic's name/rating/specialty as soon as one has claimed the job —
   * before there's a quote to read it off of (Matching screen). Repair
   * jobs only — a tow job's matched party may be a towing company, which
   * this never returns; use getMatchedProvider() for anything tow-related. */
  getMatchedMechanic(): Promise<MatchedMechanic | null>;
  /** Provider-agnostic version of getMatchedMechanic() — resolves whichever
   * of mechanic_id/towing_company_id is set on the active job (§7/§19). */
  getMatchedProvider(): Promise<MatchedProvider | null>;
  /** ADR-10 range gate: accept the mechanic's disclosed range, clearing
   * them to travel (status → `range_accepted`). Independent driver only —
   * a fleet-sponsored job's range gate is decided by the fleet manager in
   * callusta-backoffice (§13); calling this on a job whose status is
   * `range_pending_fleet_approval` is a no-op (guarded, not silently wrong). */
  acceptRange(): Promise<void>;
  /** Declines the disclosed range — nothing owed on either side yet
   * (docs/callusta-pricing-cancellation-dispute-policy.md §4), the mechanic
   * never travelled. Same independent-driver-only scope as acceptRange(). */
  declineRange(reasonKey: string | null): Promise<void>;
  /** §23 — call once the driver's screen decides the silent fleet_pending_since
   * clock has run out (no server-pushed reminder, this is client-computed on
   * whatever poll interval the calling screen already uses). Marks
   * fleet_escalated_at so the fleet manager's dashboard can alert on it —
   * a no-op if the job isn't actually at one of the three pending-fleet
   * gates, so a stale button tap can't do anything odd. */
  escalateFleetApproval(): Promise<void>;
  /** ADR-12/§7.2/§7.3/§23 — same "no dispatch-broadcast Edge Function"
   * situation as escalateFleetApproval: nothing server-side ever notices a
   * pool has gone cold, so whichever screen is open does it. Releases an
   * unclaimed tow_and_repair job from priority-1 (towing-capable
   * mechanics) to the sight-unseen fallback pool, or an unclaimed tow_only
   * job from the towing-company pool to towing-capable mechanics, once
   * TOW_POOL_TIMEOUT_MS has passed with nobody claiming. A no-op for every
   * other case (already claimed, wrong request_type, not stale yet) —
   * safe to call on every poll tick rather than gating the call site. */
  releaseTowJobToFallbackIfStale(job: JobRow): Promise<void>;
  /** ADR-12/§7.3's priority-2 fallback: once a sight-unseen mechanic's
   * range has been accepted (by the driver here, or a fleet manager via
   * approveFleetJob in callusta-backoffice), this actually dispatches the
   * tow that delivers the truck to that mechanic's shop
   * (create_tow_for_remote_estimate, migration 0020) — a no-op for every
   * job that isn't sitting in exactly that state. acceptRange() below
   * calls this automatically; exposed separately so callusta-backoffice's
   * equivalent fleet-manager approval path can call the same RPC. */
  confirmTowForRemoteEstimate(jobId: string): Promise<void>;
  /** Fetches the active job's quote (repair firm price OR a tow price —
   * §7.5, always a separate `quotes` row per job) once one exists. */
  getQuote(): Promise<QuoteView | null>;
  acceptQuote(): Promise<void>;
  declineQuote(reasonKey: string | null): Promise<void>;
  getChatMessages(): Promise<ChatMessage[]>;
  sendChatMessage(text: string): Promise<void>;
  /** `methodId` is one of fixtures.ts's paymentMethodIds ('card' | 'comcheck' | 'fleet'). */
  pay(methodId: string): Promise<void>;
  /** ComCheck/EFS path (SAD ADR-6) — still mocked by design, not a real Comdata/EFS call. */
  verifyComcheckCode(code: string): Promise<{ verified: boolean }>;
  cancelJob(reasonKey: string | null): Promise<void>;
  /** Closes a real gap flagged in docs/callusta-technical-blueprint.md §3.1 —
   * `reviews` had RLS but nothing wrote to it. Clears the active job after,
   * same as the old resetActiveQuote/resetCurrentRequest call on Invoice. */
  submitReview(rating: number, comment: string | null): Promise<void>;
}

class SupabaseJobsRepository implements JobsRepository {
  async requestHelp() {
    const driverId = await requireUserId();
    // Snapshotted at request time (jobs.fleet_id's own column comment,
    // 0002_mobile_schema.sql) — a later admin change to profiles.fleet_id
    // shouldn't retroactively change who's billed for an already-created
    // job. Was missing entirely before this fix: every job's fleet_id was
    // silently null even for a genuinely fleet-linked driver, which would
    // have structurally broken the whole fleet-approval/dashboard chain.
    const { data: profile } = await supabase.from('profiles').select('fleet_id').eq('id', driverId).maybeSingle();
    // §2/§7 — tow-only has nothing to diagnose (category/subcategory stay
    // null); §7.2's tow-only pool is releasable to towing companies
    // immediately since there's no mechanic-priority stage for it at all,
    // unlike tow_and_repair which starts withheld (migration 0011's
    // released_to_towing_companies default false is correct for that case).
    const isTow = currentRequest.requestType !== 'repair';
    const { data, error } = await supabase
      .from('jobs')
      .insert({
        driver_id: driverId,
        fleet_id: profile?.fleet_id ?? null,
        status: 'requested',
        category: isTow ? null : currentRequest.categoryId,
        subcategory: isTow ? null : currentRequest.subissueId,
        description: currentRequest.description || null,
        blocking_traffic: currentRequest.blockingTraffic,
        mobility: currentRequest.mobility,
        request_type: currentRequest.requestType,
        released_to_towing_companies: currentRequest.requestType === 'tow_only',
        // Real GPS wiring isn't in this pass either (Home still shows the
        // fixture driverLocation string) — using the same fixture
        // coordinate keeps the map/ETA math consistent until that lands.
        lat: driverCoord.latitude,
        lng: driverCoord.longitude,
        // ADR-12/§7.2 — tow-only asks the driver for a drop-off directly;
        // tow_and_repair leaves this null until a mechanic is assigned
        // (§7.3 derives it from that mechanic's shop_address). No
        // geocoding service is wired (no additional-packages allowance),
        // so a driver-typed address never gets real coordinates — §7.6's
        // distance/time estimate degrades to "address only" for it.
        dropoff_address: currentRequest.requestType === 'tow_only' ? currentRequest.dropoffAddress || null : null,
      })
      .select('id')
      .single();
    if (error) throw error;
    activeJobId = data.id;

    // Upload any attached photo/video now that a job id exists to scope
    // the storage path to. Failure here shouldn't block the request
    // itself — a driver mid-breakdown needs the request to go through
    // either way; the attachment is a real, but non-critical, gap if it
    // fails (not silently claimed as done — logged instead).
    const uploads: Promise<void>[] = [];
    if (currentRequest.photoUri) {
      uploads.push(
        uploadJobMedia(data.id, currentRequest.photoUri, currentRequest.photoMimeType, 'photo')
          .then((path) => supabase.from('jobs').update({ photos: [path] }).eq('id', data.id))
          .then(() => undefined)
          .catch((e) => console.warn('Job photo upload failed:', e))
      );
    }
    if (currentRequest.videoUri) {
      uploads.push(
        uploadJobMedia(data.id, currentRequest.videoUri, currentRequest.videoMimeType, 'video')
          .then((path) => supabase.from('jobs').update({ videos: [path] }).eq('id', data.id))
          .then(() => undefined)
          .catch((e) => console.warn('Job video upload failed:', e))
      );
    }
    await Promise.all(uploads);

    return { jobId: data.id };
  }

  async getJob() {
    if (!activeJobId) return null;
    return fetchJob(activeJobId);
  }

  async getMatchedMechanic() {
    if (!activeJobId) return null;
    const job = await fetchJob(activeJobId);
    if (!job?.mechanic_id) return null;
    return fetchMechanicInfo(job.mechanic_id);
  }

  async getMatchedProvider() {
    if (!activeJobId) return null;
    const job = await fetchJob(activeJobId);
    if (!job) return null;
    return fetchProviderInfo(job);
  }

  async getQuote(): Promise<QuoteView | null> {
    if (!activeJobId) return null;
    const job = await fetchJob(activeJobId);
    if (!job) return null;
    const { data: quoteRow, error: quoteErr } = await supabase
      .from('quotes')
      .select('*')
      .eq('job_id', activeJobId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (quoteErr) throw quoteErr;
    // §7.5 — a quote's provider is whichever of mechanic_id/towing_company_id
    // is set (migration 0013); a tow-only job never has a mechanic_id at all.
    const provider = await fetchProviderInfo(job);
    if (!quoteRow || !provider) return null;

    const q = quoteRow as QuoteRowRaw;
    return {
      quoteId: q.id,
      mechanicId: job.mechanic_id,
      towingCompanyId: job.towing_company_id,
      mechanicName: provider.name,
      mechanicRating: provider.rating,
      mechanicSpecialty: provider.specialty,
      categoryId: job.category,
      subissueId: job.subcategory,
      description: job.description ?? '',
      lineItems: q.line_items,
      total: q.total,
      status: q.status,
    };
  }

  /** Independent-driver-only (§13) — a fleet job's range never reaches
   * `range_proposed` in the first place (claimJob() below routes it
   * straight to `range_pending_fleet_approval`), so this guard is mostly
   * defensive: it stops a stale UI from writing over a fleet manager's
   * pending decision if it somehow gets called on the wrong job. */
  async acceptRange() {
    if (!activeJobId) return;
    const { data, error } = await supabase
      .from('jobs')
      .update({ status: 'range_accepted', range_accepted_at: new Date().toISOString() })
      .eq('id', activeJobId)
      .eq('status', 'range_proposed')
      .select('id, request_type, released_to_towing_companies')
      .maybeSingle();
    if (error) throw error;
    // ADR-12/§7.3 — a range only ever gets disclosed sight-unseen (no
    // travel) for a tow_and_repair job that's already in the fallback
    // pool; every other range (a plain repair job) is unaffected by this.
    if (data?.request_type === 'tow_and_repair' && data.released_to_towing_companies) {
      await this.confirmTowForRemoteEstimate(data.id);
    }
  }

  async confirmTowForRemoteEstimate(jobId: string) {
    const { error } = await supabase.rpc('create_tow_for_remote_estimate', { repair_job_id: jobId });
    if (error) throw error;
  }

  async releaseTowJobToFallbackIfStale(job: JobRow) {
    const stale = Date.now() - new Date(job.created_at).getTime() > TOW_POOL_TIMEOUT_MS;
    if (!stale || job.status !== 'requested') return;
    if (job.request_type === 'tow_and_repair' && !job.mechanic_id && !job.released_to_towing_companies) {
      const { error } = await supabase
        .from('jobs')
        .update({ released_to_towing_companies: true })
        .eq('id', job.id)
        .eq('status', 'requested')
        .is('mechanic_id', null);
      if (error) throw error;
    } else if (job.request_type === 'tow_only' && !job.towing_company_id && !job.mechanic_id && !job.released_to_towing_mechanics) {
      const { error } = await supabase
        .from('jobs')
        .update({ released_to_towing_mechanics: true })
        .eq('id', job.id)
        .eq('status', 'requested')
        .is('towing_company_id', null)
        .is('mechanic_id', null);
      if (error) throw error;
    }
  }

  async declineRange(reasonKey: string | null) {
    if (!activeJobId) return;
    const { error } = await supabase
      .from('jobs')
      .update({ status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' })
      .eq('id', activeJobId)
      .eq('status', 'range_proposed');
    if (error) throw error;
    activeJobId = null;
    resetCurrentRequest();
  }

  async escalateFleetApproval() {
    if (!activeJobId) return;
    const { error } = await supabase
      .from('jobs')
      .update({ fleet_escalated_at: new Date().toISOString() })
      .eq('id', activeJobId)
      .in('status', ['range_pending_fleet_approval', 'fleet_approval_pending', 'tow_pending_fleet_approval']);
    if (error) throw error;
  }

  // Independent-driver-only (§13) — a fleet job's status is already
  // `fleet_approval_pending` by the time a quote exists (submitQuote()'s
  // fleetGatedStatus), never `quoted`, so the WHERE guard below makes this
  // a no-op if it's somehow called on the wrong job rather than silently
  // overwriting a fleet manager's pending decision.
  async acceptQuote() {
    if (!activeJobId) return;
    const quote = await this.getQuote();
    if (!quote) return;
    const [{ error: qErr }, { error: jErr }] = await Promise.all([
      supabase.from('quotes').update({ status: 'accepted' }).eq('id', quote.quoteId),
      supabase.from('jobs').update({ status: 'accepted' }).eq('id', activeJobId).eq('status', 'quoted'),
    ]);
    if (qErr) throw qErr;
    if (jErr) throw jErr;
  }

  async declineQuote(reasonKey: string | null) {
    if (!activeJobId) return;
    const quote = await this.getQuote();
    await Promise.all([
      quote ? supabase.from('quotes').update({ status: 'declined' }).eq('id', quote.quoteId) : Promise.resolve(),
      supabase.from('jobs').update({ status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' }).eq('id', activeJobId).eq('status', 'quoted'),
    ]);
  }

  async getChatMessages(): Promise<ChatMessage[]> {
    if (!activeJobId) return [];
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('chat_messages')
      .select('sender_id, text')
      .eq('job_id', activeJobId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((m) => ({ from: m.sender_id === userId ? 'me' : 'them', text: m.text }));
  }

  async sendChatMessage(text: string) {
    if (!activeJobId || !text.trim()) return;
    const userId = await requireUserId();
    const { error } = await supabase
      .from('chat_messages')
      .insert({ job_id: activeJobId, sender_id: userId, text: text.trim() });
    if (error) throw error;
  }

  async pay(methodId: string) {
    // `payments` has NO client insert policy at all, by design (SAD ADR-7 /
    // docs/callusta-technical-blueprint.md §11) — real charge/payout creation
    // is meant to run through a service-role Edge Function (needs the
    // Stripe secret key), which doesn't exist yet. A client insert here
    // would just be rejected by RLS, so this stays a mocked, no-write
    // charge — same honest gap the blueprint already calls out ("fails
    // closed but incomplete"), not routed around for convenience.
    paymentState.method = methodId;
  }

  async verifyComcheckCode(code: string) {
    return { verified: code.trim().length >= 4 };
  }

  async cancelJob(reasonKey: string | null) {
    if (activeJobId) {
      await supabase.from('jobs').update({ status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' }).eq('id', activeJobId);
    }
    activeJobId = null;
    resetCurrentRequest();
  }

  async submitReview(rating: number, comment: string | null) {
    if (activeJobId) {
      const userId = await requireUserId();
      const { error } = await supabase
        .from('reviews')
        .insert({ job_id: activeJobId, author_id: userId, rating, comment });
      if (error) throw error;
    }
    activeJobId = null;
    resetCurrentRequest();
  }
}

export const jobsRepository: JobsRepository = new SupabaseJobsRepository();

// ============================================================
// Mechanic-side — never went through an interface at all before this
// pass (MechanicDashboard/Job/Tracking read fixtures.ts directly).
// ============================================================

export interface MechanicRepository {
  getAvailability(): Promise<boolean>;
  setAvailability(available: boolean): Promise<void>;
  /** Real device position (migration 0008) — `MechanicDashboard` pings
   * this on a timer while available, so a matched driver can see where
   * their mechanic actually is (`MatchedMechanic.coord`). */
  updateMyLocation(coord: Coord): Promise<void>;
  /** The real open broadcast pool (SAD ADR-5: nearest-available, first-
   * accept — not a driver-picked list). RLS already scopes this to jobs
   * with status='requested' and mechanic_id null, verified-mechanic-only.
   * When `nearFrom` is given, filtered client-side to `radiusMi` of it —
   * simple haversine, not a PostGIS query (ADR-5: not an optimization
   * engine); omit it (no location permission yet) to see the whole pool. */
  listOpenPool(nearFrom?: { coord: Coord; radiusMi: number }): Promise<OpenPoolJob[]>;
  /** Fetches one open-pool job's full detail for the pre-claim preview
   * (MechanicJob's 'request' stage) — still readable via the "mechanic
   * reads open pool" RLS policy since it's not claimed yet. */
  getPreviewJob(jobId: string): Promise<JobRow | null>;
  /** ADR-10: claiming a job now requires disclosing a price range +
   * reasoning in the same step (status → `range_proposed`, or
   * `range_pending_fleet_approval` for a fleet-sponsored job, §13) — a
   * mechanic can't claim without one. `repair` jobs only — a
   * `tow_and_repair` job is claimed via claimAndQuoteTowJob() instead
   * (§7.3, no range stage). Returns false if someone else claimed it first. */
  claimJob(jobId: string, range: PriceRange): Promise<boolean>;
  /** §7.3 — a towing-capable mechanic (mechanic_profiles.offers_towing)
   * claims a `tow_and_repair` job and submits its firm tow price in one
   * step (no range/assessment stage, mirroring §7.2's tow-only flow).
   * Returns false if someone else claimed it first. */
  claimAndQuoteTowJob(jobId: string, lineItems: LineItem[], total: number): Promise<boolean>;
  /** ADR-12/§7.3's priority-2 fallback: a shop-based mechanic
   * (mechanic_profiles.shop_address set) claims a `tow_and_repair` job
   * that's already exhausted priority-1 and discloses a sight-unseen
   * range from the submitted photos/video/description — same shape as
   * claimJob(), just against the fallback pool instead of the plain
   * open pool, and this mechanic never travels (the truck does, once the
   * range is accepted — acceptRange() auto-dispatches that tow). Returns
   * false if someone else claimed it first. */
  claimRemoteEstimate(jobId: string, range: PriceRange): Promise<boolean>;
  /** ADR-12/§7.2's tow-only fallback: a towing-capable mechanic claims a
   * `tow_only` job once the towing-company pool has given up
   * (released_to_towing_mechanics) — same firm-price shape as
   * claimAndQuoteTowJob(), just against tow_only instead of
   * tow_and_repair, and this mechanic does NOT continue into a repair
   * afterward (the driver only ever asked for a tow). */
  claimAndQuoteFallbackTow(jobId: string, lineItems: LineItem[], total: number): Promise<boolean>;
  getJob(): Promise<JobRow | null>;
  /** Bookkeeping write once the driver has accepted the range (job status
   * already `range_accepted`) — no new UI wait beyond that, same as the
   * rest of this screen's pre-existing on-site-assessment sequencing. */
  advanceToEnRoute(): Promise<void>;
  /** ADR-12/§7.4 (Sep 8, second pass) — the DB's `on_site_assessment`
   * status was, until now, only ever written as a side effect of
   * setRepairLocation() (mobile/shop). The no-shop handoff branch never
   * calls that (it doesn't set a repair_location at all — the job is
   * being released, not repaired here), so it needs this status written
   * explicitly before release_to_shop_handoff() can run (that RPC
   * requires status = 'on_site_assessment', matching every other real
   * assessment). Safe to leave the mobile/shop branches as they are;
   * this is additive, not a replacement for that existing write. */
  beginOnSiteAssessment(): Promise<void>;
  /** §6/§7.4 — "needs shop", discovered on-site. Still the simple
   * free-text tow_partner/tow_fee write this project already had (not a
   * fixture anymore — the mechanic types who/what it actually cost,
   * §7.1's Model A) rather than a real dispatch into the towing-company
   * pool. §7.4's fuller design (auto-dispatching this to towing companies
   * the way §7.3's fallback does) is real, separate follow-up work, not
   * built here — flagged rather than half-implemented under a misleading
   * name. */
  setRepairLocation(location: RepairLocation, tow?: { partner: string; fee: number }): Promise<void>;
  /** ADR-12/§7.4's no-shop handoff (Sep 8, second pass) — for a mechanic
   * with no shop_address on file: releases the active job into §7.3's
   * existing sight-unseen pool (release_to_shop_handoff, migration 0022)
   * instead of the old tow_partner/tow_fee fixture write above, carrying
   * `notes` (this mechanic's actual on-site findings) forward to whoever
   * claims it. Throws if this mechanic actually has a shop on file — that
   * case uses setRepairLocation('shop', ...) above instead (still the old
   * fixture, unbuilt real dispatch — §7.4's own open item). Clears
   * activeJobId on success since this mechanic is no longer assigned. */
  releaseToShopHandoff(notes: string): Promise<void>;
  submitQuote(lineItems: LineItem[], total: number): Promise<void>;
  /** The mechanic's own submitted total for the active job — used by
   * MechanicTracking's completion screen (earned = total * (1 - fee)). */
  getSubmittedQuoteTotal(): Promise<number | null>;
  advanceToRepairing(): Promise<void>;
  completeJob(): Promise<void>;
}

class SupabaseMechanicRepository implements MechanicRepository {
  async getAvailability() {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('mechanic_profiles')
      .select('availability')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data?.availability ?? false;
  }

  async setAvailability(available: boolean) {
    const userId = await requireUserId();
    const { error } = await supabase.from('mechanic_profiles').update({ availability: available }).eq('id', userId);
    if (error) throw error;
  }

  async updateMyLocation(coord: Coord) {
    const userId = await requireUserId();
    const { error } = await supabase
      .from('mechanic_profiles')
      .update({ lat: coord.latitude, lng: coord.longitude, location_updated_at: new Date().toISOString() })
      .eq('id', userId);
    if (error) throw error;
  }

  async listOpenPool(nearFrom?: { coord: Coord; radiusMi: number }): Promise<OpenPoolJob[]> {
    // §21's RLS already scopes what comes back (plain repair jobs always;
    // tow_and_repair only if this mechanic offers towing and it hasn't
    // been released to the towing-company pool yet) — this query doesn't
    // need its own request_type filter, just to select+surface the column
    // so the dashboard can show a tow-capable mechanic which is which.
    const { data, error } = await supabase
      .from('jobs')
      .select('id, category, subcategory, description, blocking_traffic, lat, lng, created_at, request_type, mobility, released_to_towing_companies, released_to_towing_mechanics')
      .eq('status', 'requested')
      .is('mechanic_id', null)
      .order('created_at', { ascending: true });
    if (error) throw error;
    const pool = data ?? [];
    if (!nearFrom) return pool;
    return pool.filter((job) => {
      // ADR-12/§21 — the sight-unseen fallback pool is deliberately NOT
      // radius-filtered (this mechanic never travels to the truck; the
      // truck travels to them), unlike every other case here.
      if (job.request_type === 'tow_and_repair' && job.released_to_towing_companies) return true;
      if (job.lat == null || job.lng == null) return true; // no job location yet — don't hide it
      return haversineMiles(nearFrom.coord, { latitude: job.lat, longitude: job.lng }) <= nearFrom.radiusMi;
    });
  }

  async getPreviewJob(jobId: string) {
    return fetchJob(jobId);
  }

  /** Returns false if someone else claimed it first — the RLS claim
   * policy's WHERE clause (status='requested' AND mechanic_id is null)
   * makes this a safe race: at most one mechanic's UPDATE actually
   * matches a row. */
  async claimJob(jobId: string, range: PriceRange) {
    const userId = await requireUserId();
    // §13 — a fleet-sponsored job's range goes to the fleet manager, not
    // straight to the driver's own accept/decline buttons.
    const { status, fleet_pending_since } = await fleetGatedStatus(jobId, 'range_pending_fleet_approval', 'range_proposed');
    const { data, error } = await supabase
      .from('jobs')
      .update({
        mechanic_id: userId,
        status,
        fleet_pending_since,
        price_range_min: range.min,
        price_range_max: range.max,
        range_comment: range.comment,
      })
      .eq('id', jobId)
      .eq('status', 'requested')
      .eq('request_type', 'repair')
      .is('mechanic_id', null)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return false;
    activeJobId = jobId;
    return true;
  }

  /** §7.3 — a towing-capable mechanic claims a tow_and_repair job and
   * submits its firm tow price atomically (no range stage). Mirrors
   * claimJob()'s race-safe WHERE clause; the quote insert only happens
   * once the claim itself is confirmed to have actually landed. */
  async claimAndQuoteTowJob(jobId: string, lineItems: LineItem[], total: number) {
    const userId = await requireUserId();
    const { status, fleet_pending_since } = await fleetGatedStatus(jobId, 'tow_pending_fleet_approval', 'quoted');
    // ADR-12/§7.3/§7.6 — priority-1: this mechanic ALSO becomes the one
    // who repairs, at their own shop, so the drop-off IS their shop —
    // fetched here rather than trusted from client state, same reasoning
    // as everywhere else in this file that reads a row fresh before
    // writing a derived value onto another one.
    const { data: shop } = await supabase.from('mechanic_profiles').select('shop_address, shop_lat, shop_lng').eq('id', userId).maybeSingle();
    const { data, error } = await supabase
      .from('jobs')
      .update({
        mechanic_id: userId,
        status,
        fleet_pending_since,
        dropoff_address: shop?.shop_address ?? null,
        dropoff_lat: shop?.shop_lat ?? null,
        dropoff_lng: shop?.shop_lng ?? null,
      })
      .eq('id', jobId)
      .eq('status', 'requested')
      .eq('request_type', 'tow_and_repair')
      .is('mechanic_id', null)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return false;
    const { error: quoteErr } = await supabase
      .from('quotes')
      .insert({ job_id: jobId, mechanic_id: userId, line_items: lineItems, total, status: 'pending' });
    if (quoteErr) throw quoteErr;
    activeJobId = jobId;
    return true;
  }

  /** ADR-12/§7.3 priority-2 — mirrors claimJob()'s race-safe shape exactly,
   * just against the fallback pool (released_to_towing_companies = true,
   * meaning "priority-1 exhausted, open to a sight-unseen quote" per
   * migration 0020's repurposing of that flag). */
  async claimRemoteEstimate(jobId: string, range: PriceRange) {
    const userId = await requireUserId();
    const { status, fleet_pending_since } = await fleetGatedStatus(jobId, 'range_pending_fleet_approval', 'range_proposed');
    const { data, error } = await supabase
      .from('jobs')
      .update({
        mechanic_id: userId,
        status,
        fleet_pending_since,
        price_range_min: range.min,
        price_range_max: range.max,
        range_comment: range.comment,
      })
      .eq('id', jobId)
      .eq('status', 'requested')
      .eq('request_type', 'tow_and_repair')
      .eq('released_to_towing_companies', true)
      .is('mechanic_id', null)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return false;
    activeJobId = jobId;
    return true;
  }

  /** ADR-12/§7.2 fallback — mirrors claimAndQuoteTowJob()'s shape against
   * tow_only + released_to_towing_mechanics instead of tow_and_repair. */
  async claimAndQuoteFallbackTow(jobId: string, lineItems: LineItem[], total: number) {
    const userId = await requireUserId();
    const { status, fleet_pending_since } = await fleetGatedStatus(jobId, 'tow_pending_fleet_approval', 'quoted');
    const { data, error } = await supabase
      .from('jobs')
      .update({ mechanic_id: userId, status, fleet_pending_since })
      .eq('id', jobId)
      .eq('status', 'requested')
      .eq('request_type', 'tow_only')
      .eq('released_to_towing_mechanics', true)
      .is('towing_company_id', null)
      .is('mechanic_id', null)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return false;
    const { error: quoteErr } = await supabase
      .from('quotes')
      .insert({ job_id: jobId, mechanic_id: userId, line_items: lineItems, total, status: 'pending' });
    if (quoteErr) throw quoteErr;
    activeJobId = jobId;
    return true;
  }

  async getJob() {
    if (!activeJobId) return null;
    return fetchJob(activeJobId);
  }

  async advanceToEnRoute() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'mechanic_en_route' }).eq('id', activeJobId);
    if (error) throw error;
  }

  async beginOnSiteAssessment() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'on_site_assessment' }).eq('id', activeJobId);
    if (error) throw error;
  }

  async setRepairLocation(location: RepairLocation, tow?: { partner: string; fee: number }) {
    if (!activeJobId) return;
    const { error } = await supabase
      .from('jobs')
      .update({
        repair_location: location,
        status: 'on_site_assessment',
        tow_partner: tow?.partner ?? null,
        tow_fee: tow?.fee ?? null,
      })
      .eq('id', activeJobId);
    if (error) throw error;
  }

  async releaseToShopHandoff(notes: string) {
    if (!activeJobId) return;
    const { error } = await supabase.rpc('release_to_shop_handoff', { job_id: activeJobId, notes });
    if (error) throw error;
    activeJobId = null;
  }

  async submitQuote(lineItems: LineItem[], total: number) {
    if (!activeJobId) return;
    const userId = await requireUserId();
    // ADR-12/§7.4 — if this repair started with a different mechanic's
    // on-site handoff, their travel fee + diagnostic-handoff cut land as
    // extra, visible line items on the SAME quote (the driver's bill),
    // not a separate payout of their own — real charging still waits on
    // Stripe like everything else here, but the itemization is real now.
    const job = await fetchJob(activeJobId);
    let finalLineItems = lineItems;
    let finalTotal = total;
    if (job?.handoff_mechanic_id) {
      const diagnosticCut = Math.round(total * diagnosticHandoffRate * 100) / 100;
      finalLineItems = [...lineItems, { key: 'handoffTravel', amount: handoffTravelFee }, { key: 'handoffDiagnostic', amount: diagnosticCut }];
      finalTotal = total + handoffTravelFee + diagnosticCut;
    }
    const { error: insertErr } = await supabase
      .from('quotes')
      .insert({ job_id: activeJobId, mechanic_id: userId, line_items: finalLineItems, total: finalTotal, status: 'pending' });
    if (insertErr) throw insertErr;
    // §9/§13 — the old `fleetApprovalThreshold` stub is gone: a
    // fleet-sponsored job always routes to the fleet manager now,
    // regardless of the quote's size, not just above a dollar amount.
    const { status, fleet_pending_since } = await fleetGatedStatus(activeJobId, 'fleet_approval_pending', 'quoted');
    const { error: jobErr } = await supabase.from('jobs').update({ status, fleet_pending_since }).eq('id', activeJobId);
    if (jobErr) throw jobErr;
  }

  async getSubmittedQuoteTotal() {
    if (!activeJobId) return null;
    const { data, error } = await supabase
      .from('quotes')
      .select('total')
      .eq('job_id', activeJobId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data?.total ?? null;
  }

  async advanceToRepairing() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'repairing' }).eq('id', activeJobId);
    if (error) throw error;
  }

  async completeJob() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'completed' }).eq('id', activeJobId);
    if (error) throw error;
    // §7.3/§7.5/ADR-12 — either this mechanic tow'd a tow_and_repair job
    // themselves (priority-1, a new separately-priced repair job is
    // auto-created) or this WAS that auto-created tow, delivering a truck
    // to a sight-unseen mechanic's shop (priority-2 fallback, that
    // existing repair job just advances) — see the helper's own comment.
    await advanceLinkedJobsAfterCompletion(activeJobId);
    activeJobId = null;
  }
}

export const mechanicRepository: MechanicRepository = new SupabaseMechanicRepository();

// ============================================================
// Towing company — §7's new first-class role. Deliberately smaller than
// MechanicRepository: no on-site assessment, no range stage, no
// mobile-vs-shop branch — a tow job is claim → firm price → transport →
// complete, full stop (§7.2/§7.3).
// ============================================================

export interface TowingCompanyRepository {
  getAvailability(): Promise<boolean>;
  setAvailability(available: boolean): Promise<void>;
  /** The open tow pool — tow_only jobs only (ADR-12/migration 0020
   * narrowed this: a towing company never receives a tow_and_repair job
   * directly anymore, only via an auto-created tow_only child, §7.3's
   * priority-2 fallback). Covers both the driver-originated ones (always
   * visible from creation) and the tow-only fallback-to-mechanics case
   * doesn't apply here (that's the mechanic pool, §7.2/§23). RLS
   * (migrations 0011/0020) already scopes this; not radius-filtered
   * client-side yet — no location-ping equivalent to migration 0008
   * exists for towing companies (§19), same "not built yet" gap as the
   * rest of §7. */
  listOpenTowPool(): Promise<OpenPoolJob[]>;
  getPreviewJob(jobId: string): Promise<JobRow | null>;
  /** Claims the job and submits its firm tow price in one atomic step —
   * there's no range stage to disclose first (§7.2). Returns false if
   * someone else claimed it first (same race-safe WHERE-clause pattern as
   * the mechanic repository's claim methods). */
  claimAndQuoteJob(jobId: string, lineItems: LineItem[], total: number): Promise<boolean>;
  getJob(): Promise<JobRow | null>;
  getSubmittedQuoteTotal(): Promise<number | null>;
  advanceToTransporting(): Promise<void>;
  completeJob(): Promise<void>;
}

class SupabaseTowingCompanyRepository implements TowingCompanyRepository {
  async getAvailability() {
    const userId = await requireUserId();
    const { data, error } = await supabase
      .from('towing_company_profiles')
      .select('availability')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw error;
    return data?.availability ?? false;
  }

  async setAvailability(available: boolean) {
    const userId = await requireUserId();
    const { error } = await supabase.from('towing_company_profiles').update({ availability: available }).eq('id', userId);
    if (error) throw error;
  }

  async listOpenTowPool(): Promise<OpenPoolJob[]> {
    const { data, error } = await supabase
      .from('jobs')
      .select('id, category, subcategory, description, blocking_traffic, lat, lng, created_at, request_type, mobility, released_to_towing_companies, released_to_towing_mechanics')
      .eq('status', 'requested')
      .is('towing_company_id', null)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return data ?? [];
  }

  async getPreviewJob(jobId: string) {
    return fetchJob(jobId);
  }

  async claimAndQuoteJob(jobId: string, lineItems: LineItem[], total: number) {
    const userId = await requireUserId();
    const { status, fleet_pending_since } = await fleetGatedStatus(jobId, 'tow_pending_fleet_approval', 'quoted');
    // ADR-12 (migration 0020) — narrowed to tow_only. A towing company
    // never receives a tow_and_repair job directly anymore; it only ever
    // gets the truck via an auto-created tow_only child job (§7.3's
    // priority-2 fallback), which is a tow_only row like any other.
    const { data, error } = await supabase
      .from('jobs')
      .update({ towing_company_id: userId, status, fleet_pending_since })
      .eq('id', jobId)
      .eq('status', 'requested')
      .eq('request_type', 'tow_only')
      .is('towing_company_id', null)
      .select('id')
      .maybeSingle();
    if (error) throw error;
    if (!data) return false;
    const { error: quoteErr } = await supabase
      .from('quotes')
      .insert({ job_id: jobId, towing_company_id: userId, line_items: lineItems, total, status: 'pending' });
    if (quoteErr) throw quoteErr;
    activeJobId = jobId;
    return true;
  }

  async getJob() {
    if (!activeJobId) return null;
    return fetchJob(activeJobId);
  }

  async getSubmittedQuoteTotal() {
    if (!activeJobId) return null;
    const { data, error } = await supabase
      .from('quotes')
      .select('total')
      .eq('job_id', activeJobId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data?.total ?? null;
  }

  /** §20's tow-job status walk reuses 'repairing' to mean "in transport" —
   * there's no separate status for it (deliberately, per
   * docs/callusta-complete-job-workflow.md §19's "reuse existing structures"
   * principle: a distinct value here would only matter if something
   * needed to tell a tow-in-progress apart from a repair-in-progress by
   * status alone, and nothing does — request_type already does that). */
  async advanceToTransporting() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'repairing' }).eq('id', activeJobId);
    if (error) throw error;
  }

  async completeJob() {
    if (!activeJobId) return;
    const { error } = await supabase.from('jobs').update({ status: 'completed' }).eq('id', activeJobId);
    if (error) throw error;
    // §7.2/§7.3/ADR-12 — a no-op for a plain tow_only job (§7.2: nothing
    // else happens after transport). For the priority-2 fallback's
    // auto-created tow, this advances the waiting repair job instead of
    // creating a new one — see the helper's own comment.
    await advanceLinkedJobsAfterCompletion(activeJobId);
    activeJobId = null;
  }
}

export const towingCompanyRepository: TowingCompanyRepository = new SupabaseTowingCompanyRepository();
