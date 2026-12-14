// P2-03: Supabase implementations of the repository interfaces in
// jobsRepository.ts. Runs as the signed-in user's JWT under RLS (never the
// service role). Picked at runtime by jobsRepository.ts when a session exists.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { JobsRepository, MechanicRepository, TowingCompanyRepository, JobRow, JobStatus, PriceRange, RepairLocation } from './jobsRepository';
import { currentRequest, resetCurrentRequest, driverCoord, paymentState, handoffTravelFee, diagnosticHandoffRate, LineItem, Coord } from './fixtures';
import { mapJob, mapPoolJob, filterNear, mapChat, mapProvider, mapQuoteView, withHandoffLines } from './supabaseMappers';

/** The single "active job" pointer lives in jobsRepository.ts; shared via this. */
export type ActiveJob = { get(): string | null; set(id: string | null): void };

const PENDING_FLEET = ['range_pending_fleet_approval', 'fleet_approval_pending', 'tow_pending_fleet_approval'];

export function createSupabaseRepositories(sb: SupabaseClient, uidOf: () => string | null, active: ActiveJob) {
  const uid = () => {
    const id = uidOf();
    if (!id) throw new Error('Not signed in');
    return id;
  };
  // PostgREST returns {data,error}; surface errors instead of silently dropping writes.
  const ok = <T>(r: { data: T; error: { message: string } | null }): NonNullable<T> => {
    if (r.error) throw new Error(r.error.message);
    return r.data as NonNullable<T>; // maybeSingle() callers still null-check with ?.
  };
  const jobById = async (id: string): Promise<JobRow | null> => {
    const r = ok(await sb.from('jobs').select('*').eq('id', id).maybeSingle());
    return r ? mapJob(r) : null;
  };
  const activeJob = async () => {
    const id = active.get();
    return id ? jobById(id) : null;
  };
  /** Conditional UPDATE — the WHERE clause is the race guard. True if a row changed. */
  const updateWhere = async (id: string, patch: Record<string, unknown>, where: Record<string, unknown> = {}, nulls: string[] = []) => {
    let q = sb.from('jobs').update(patch).eq('id', id);
    for (const [k, v] of Object.entries(where)) q = Array.isArray(v) ? q.in(k, v) : q.eq(k, v as never);
    for (const k of nulls) q = q.is(k, null);
    return ok(await q.select('id')).length > 0;
  };
  const patchActive = async (patch: Record<string, unknown>, where: Record<string, unknown> = {}) => {
    const id = active.get();
    return id ? updateWhere(id, patch, where) : false;
  };
  const latestQuote = async (jobId: string) =>
    ok(await sb.from('quotes').select('*').eq('job_id', jobId).order('created_at', { ascending: false }).limit(1).maybeSingle());
  /** §13 — a fleet-sponsored job's gates route to the fleet manager. */
  const gated = async (jobId: string, fleetStatus: JobStatus, soloStatus: JobStatus) => {
    const j = await jobById(jobId);
    return { status: j?.fleet_id ? fleetStatus : soloStatus, fleet_pending_since: j?.fleet_id ? new Date().toISOString() : null };
  };
  const insertQuote = async (jobId: string, who: { mechanic_id?: string; towing_company_id?: string }, line_items: LineItem[], total: number) =>
    ok(await sb.from('quotes').insert({ job_id: jobId, ...who, line_items, total, status: 'pending' }));
  const providerOf = async (job: JobRow) => {
    if (job.mechanic_id) {
      const [p, m] = await Promise.all([
        sb.from('profiles').select('full_name').eq('id', job.mechanic_id).maybeSingle(),
        sb.from('mechanic_profiles').select('rating_avg, services, lat, lng').eq('id', job.mechanic_id).maybeSingle(),
      ]);
      return mapProvider('mechanic', p.data, m.data, 'Your mechanic');
    }
    if (job.towing_company_id) {
      // ponytail: profiles RLS only lets a driver read a matched *mechanic's* name (0005), so this is usually the fallback.
      const [p, t] = await Promise.all([
        sb.from('profiles').select('full_name').eq('id', job.towing_company_id).maybeSingle(),
        sb.from('towing_company_profiles').select('rating_avg').eq('id', job.towing_company_id).maybeSingle(),
      ]);
      return mapProvider('towing_company', p.data, t.data, 'Your tow provider');
    }
    return null;
  };
  /** Mechanic/tow-company availability + completion hooks shared by both provider repos. */
  const profileTable = (t: 'mechanic_profiles' | 'towing_company_profiles') => ({
    get: async () => !!ok(await sb.from(t).select('availability').eq('id', uid()).maybeSingle())?.availability,
    set: async (availability: boolean) => void ok(await sb.from(t).update({ availability }).eq('id', uid())),
  });
  const finishJob = async () => {
    const job = await activeJob();
    if (!job) return;
    await updateWhere(job.id, { status: 'completed' });
    // Existing RPCs (0021): spawn the follow-up repair / advance the waiting repair job.
    if (job.request_type === 'tow_and_repair') ok(await sb.rpc('create_followup_repair_job', { completed_tow_job_id: job.id }));
    else if (job.request_type === 'tow_only' && job.related_job_id) ok(await sb.rpc('advance_repair_after_tow_delivery', { completed_tow_job_id: job.id }));
    active.set(null);
  };
  const quoteTotal = async () => {
    const id = active.get();
    const q = id ? await latestQuote(id) : null;
    return q ? Number(q.total) : null;
  };

  const driver: JobsRepository = {
    async requestHelp() {
      const driverId = uid();
      const isTow = currentRequest.requestType !== 'repair';
      const me = ok(await sb.from('profiles').select('fleet_id').eq('id', driverId).maybeSingle());
      const row = ok(
        await sb.from('jobs').insert({
          driver_id: driverId,
          fleet_id: me?.fleet_id ?? null, // snapshot at request time
          category: isTow ? null : currentRequest.categoryId,
          subcategory: isTow ? null : currentRequest.subissueId,
          description: currentRequest.description || null,
          blocking_traffic: currentRequest.blockingTraffic,
          mobility: currentRequest.mobility,
          request_type: currentRequest.requestType,
          released_to_towing_companies: currentRequest.requestType === 'tow_only',
          lat: driverCoord.latitude,
          lng: driverCoord.longitude,
          dropoff_address: currentRequest.requestType === 'tow_only' ? currentRequest.dropoffAddress || null : null,
        }).select('id').single(),
      );
      active.set(row.id);
      await uploadMedia(row.id);
      return { jobId: row.id };
    },
    getJob: activeJob,
    async getMatchedMechanic() {
      const job = await activeJob();
      return job?.mechanic_id ? providerOf(job) : null;
    },
    async getMatchedProvider() {
      const job = await activeJob();
      return job ? providerOf(job) : null;
    },
    async getQuote() {
      const job = await activeJob();
      if (!job) return null;
      const [q, provider] = await Promise.all([latestQuote(job.id), providerOf(job)]);
      return q && provider ? mapQuoteView(job, q, provider) : null;
    },
    async acceptRange() {
      const id = active.get();
      if (!id) return;
      const done = await updateWhere(id, { status: 'range_accepted', range_accepted_at: new Date().toISOString() }, { status: 'range_proposed' });
      const job = done ? await jobById(id) : null;
      if (job?.request_type === 'tow_and_repair' && job.released_to_towing_companies) await driver.confirmTowForRemoteEstimate(id);
    },
    async confirmTowForRemoteEstimate(jobId) {
      const job = await jobById(jobId);
      if (job?.status !== 'range_accepted') return;
      ok(await sb.rpc('create_tow_for_remote_estimate', { repair_job_id: jobId }));
    },
    async declineRange(reasonKey) {
      await patchActive({ status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' }, { status: 'range_proposed' });
      active.set(null);
      resetCurrentRequest();
    },
    async escalateFleetApproval() {
      await patchActive({ fleet_escalated_at: new Date().toISOString() }, { status: PENDING_FLEET });
    },
    async releaseTowJobToFallbackIfStale(job) {
      const stale = Date.now() - new Date(job.created_at).getTime() > 3 * 60 * 1000; // TOW_POOL_TIMEOUT_MS
      if (!stale || job.status !== 'requested') return;
      if (job.request_type === 'tow_and_repair' && !job.mechanic_id && !job.released_to_towing_companies) {
        await updateWhere(job.id, { released_to_towing_companies: true }, { status: 'requested' }, ['mechanic_id']);
      } else if (job.request_type === 'tow_only' && !job.towing_company_id && !job.mechanic_id && !job.released_to_towing_mechanics) {
        await updateWhere(job.id, { released_to_towing_mechanics: true }, { status: 'requested' }, ['towing_company_id', 'mechanic_id']);
      }
    },
    // ponytail: no atomic accept RPC exists in 0001-0028 (only rpc_fleet_decide_job, fleet-only):
    // two writes, job first (guarded by status='quoted') then the quote.
    async acceptQuote() {
      const id = active.get();
      const q = id ? await latestQuote(id) : null;
      if (!id || !q) return;
      if (await updateWhere(id, { status: 'accepted' }, { status: 'quoted' })) ok(await sb.from('quotes').update({ status: 'accepted' }).eq('id', q.id));
    },
    async declineQuote(reasonKey) {
      const id = active.get();
      const q = id ? await latestQuote(id) : null;
      if (!id) return;
      if (await updateWhere(id, { status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' }, { status: 'quoted' }) && q) {
        ok(await sb.from('quotes').update({ status: 'declined' }).eq('id', q.id));
      }
    },
    async getChatMessages() {
      const id = active.get();
      if (!id) return [];
      return mapChat(ok(await sb.from('chat_messages').select('sender_id, text').eq('job_id', id).order('created_at')), uid());
    },
    async sendChatMessage(text) {
      const id = active.get();
      if (!id || !text.trim()) return;
      ok(await sb.from('chat_messages').insert({ job_id: id, sender_id: uid(), text: text.trim() }));
    },
    // Payments stay mocked: `payments` has read-only RLS for participants and no payment provider is wired.
    async pay(methodId) {
      paymentState.method = methodId;
    },
    async verifyComcheckCode(code) {
      return { verified: code.trim().length >= 4 };
    },
    async cancelJob(reasonKey) {
      await patchActive({ status: 'cancelled', cancel_reason: reasonKey, cancelled_by: 'driver' });
      active.set(null);
      resetCurrentRequest();
    },
    async submitReview(rating, comment) {
      const id = active.get();
      if (id) ok(await sb.from('reviews').insert({ job_id: id, author_id: uid(), rating, comment }));
      active.set(null);
      resetCurrentRequest();
    },
  };

  /** Best-effort: job-media bucket, `<jobId>/<name>` (0006). A failed upload never blocks the request. */
  async function uploadMedia(jobId: string) {
    const up = async (uri: string | null | undefined, name: string, mime: string) => {
      if (!uri) return null;
      try {
        const body = await (await fetch(uri)).arrayBuffer();
        const path = `${jobId}/${name}`;
        const { error } = await sb.storage.from('job-media').upload(path, body, { contentType: mime, upsert: true });
        return error ? null : path;
      } catch {
        return null;
      }
    };
    const [photo, video] = await Promise.all([up(currentRequest.photoUri, 'photo.jpg', 'image/jpeg'), up(currentRequest.videoUri, 'video.mp4', 'video/mp4')]);
    if (photo || video) await sb.from('jobs').update({ photos: photo ? [photo] : [], videos: video ? [video] : [] }).eq('id', jobId);
  }

  const claim = async (jobId: string, patch: Record<string, unknown>, where: Record<string, unknown>, nulls: string[]) => {
    if (!(await updateWhere(jobId, patch, where, nulls))) return false;
    active.set(jobId);
    return true;
  };

  const mechanic: MechanicRepository = {
    getAvailability: profileTable('mechanic_profiles').get,
    setAvailability: profileTable('mechanic_profiles').set,
    async updateMyLocation(c: Coord) {
      ok(await sb.from('mechanic_profiles').update({ lat: c.latitude, lng: c.longitude, location_updated_at: new Date().toISOString() }).eq('id', uid()));
    },
    async listOpenPool(nearFrom) {
      // RLS already scopes this to what this mechanic may see (§21).
      const pool = ok(await sb.from('jobs').select('*').eq('status', 'requested').is('mechanic_id', null)).map(mapPoolJob);
      return nearFrom ? filterNear(pool, nearFrom.coord, nearFrom.radiusKm) : pool;
    },
    getPreviewJob: jobById,
    async getOwnShop() {
      const r = ok(await sb.from('mechanic_profiles').select('shop_address, shop_lat, shop_lng').eq('id', uid()).maybeSingle());
      return r ? { address: r.shop_address, lat: r.shop_lat == null ? null : Number(r.shop_lat), lng: r.shop_lng == null ? null : Number(r.shop_lng) } : null;
    },
    async claimJob(jobId, range: PriceRange) {
      const g = await gated(jobId, 'range_pending_fleet_approval', 'range_proposed');
      return claim(jobId, { mechanic_id: uid(), ...g, price_range_min: range.min, price_range_max: range.max, range_comment: range.comment },
        { status: 'requested', request_type: 'repair' }, ['mechanic_id']);
    },
    async claimAndQuoteTowJob(jobId, lineItems, total) {
      const g = await gated(jobId, 'tow_pending_fleet_approval', 'quoted');
      const shop = await mechanic.getOwnShop(); // priority-1: drop-off is this mechanic's own shop
      const won = await claim(jobId, { mechanic_id: uid(), ...g, dropoff_address: shop?.address ?? null, dropoff_lat: shop?.lat ?? null, dropoff_lng: shop?.lng ?? null },
        { status: 'requested', request_type: 'tow_and_repair' }, ['mechanic_id']);
      if (won) await insertQuote(jobId, { mechanic_id: uid() }, lineItems, total);
      return won;
    },
    async claimRemoteEstimate(jobId, range) {
      const g = await gated(jobId, 'range_pending_fleet_approval', 'range_proposed');
      return claim(jobId, { mechanic_id: uid(), ...g, price_range_min: range.min, price_range_max: range.max, range_comment: range.comment },
        { status: 'requested', request_type: 'tow_and_repair', released_to_towing_companies: true }, ['mechanic_id']);
    },
    async claimAndQuoteFallbackTow(jobId, lineItems, total) {
      const g = await gated(jobId, 'tow_pending_fleet_approval', 'quoted');
      const won = await claim(jobId, { mechanic_id: uid(), ...g },
        { status: 'requested', request_type: 'tow_only', released_to_towing_mechanics: true }, ['towing_company_id', 'mechanic_id']);
      if (won) await insertQuote(jobId, { mechanic_id: uid() }, lineItems, total);
      return won;
    },
    getJob: activeJob,
    async advanceToEnRoute() {
      await patchActive({ status: 'mechanic_en_route' });
    },
    async beginOnSiteAssessment() {
      await patchActive({ status: 'on_site_assessment' });
    },
    async setRepairLocation(location: RepairLocation, tow) {
      await patchActive({ repair_location: location, status: 'on_site_assessment', tow_partner: tow?.partner ?? null, tow_fee: tow?.fee ?? null });
    },
    async releaseToShopHandoff(notes) {
      const id = active.get();
      if (!id) return;
      ok(await sb.rpc('release_to_shop_handoff', { job_id: id, notes }));
      active.set(null);
    },
    async submitQuote(lineItems, total) {
      const id = active.get();
      if (!id) return;
      const job = await jobById(id);
      const q = job?.handoff_mechanic_id ? withHandoffLines(lineItems, total, handoffTravelFee, diagnosticHandoffRate) : { lineItems, total };
      await insertQuote(id, { mechanic_id: uid() }, q.lineItems, q.total);
      await updateWhere(id, await gated(id, 'fleet_approval_pending', 'quoted'));
    },
    getSubmittedQuoteTotal: quoteTotal,
    async advanceToRepairing() {
      await patchActive({ status: 'repairing' });
    },
    completeJob: finishJob,
  };

  const towing: TowingCompanyRepository = {
    getAvailability: profileTable('towing_company_profiles').get,
    setAvailability: profileTable('towing_company_profiles').set,
    async listOpenTowPool() {
      return ok(await sb.from('jobs').select('*').eq('status', 'requested').eq('request_type', 'tow_only').is('towing_company_id', null).is('mechanic_id', null)).map(mapPoolJob);
    },
    getPreviewJob: jobById,
    async claimAndQuoteJob(jobId, lineItems, total) {
      const g = await gated(jobId, 'tow_pending_fleet_approval', 'quoted');
      const won = await claim(jobId, { towing_company_id: uid(), ...g }, { status: 'requested', request_type: 'tow_only' }, ['towing_company_id']);
      if (won) await insertQuote(jobId, { towing_company_id: uid() }, lineItems, total);
      return won;
    },
    getJob: activeJob,
    getSubmittedQuoteTotal: quoteTotal,
    async advanceToTransporting() {
      await patchActive({ status: 'repairing' }); // §20: tow jobs reuse 'repairing' for "in transport"
    },
    completeJob: finishJob,
  };

  return {
    driver, mechanic, towing,
    async getFollowUpJob(originalJobId: string) {
      const r = ok(await sb.from('jobs').select('*').eq('related_job_id', originalJobId).limit(1).maybeSingle());
      return r ? mapJob(r) : null;
    },
    async getJobMediaUrls(job: JobRow) {
      const sign = async (p: string | undefined) => (p ? (await sb.storage.from('job-media').createSignedUrl(p, 3600)).data?.signedUrl ?? null : null);
      return { photoUrl: await sign(job.photos[0]), videoUrl: await sign(job.videos[0]) };
    },
  };
}
