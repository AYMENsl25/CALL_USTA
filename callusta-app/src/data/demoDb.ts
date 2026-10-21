// Demo mode — in-memory stand-in for the Supabase database this app used
// to talk to. Same table/column shapes as the old migrations
// (callusta-backoffice/supabase/migrations), so jobsRepository.ts reads
// and writes the same row types it always did. Nothing persists across an
// app reload: every launch starts from the seed below.

import type { JobRow, JobStatus } from './jobsRepository';
import type { LineItem } from './fixtures';
import { driverCoord } from './fixtures';

export type DemoRole = 'driver' | 'mechanic' | 'towing_company';

export type ProfileRow = {
  id: string;
  email: string;
  password: string;
  role: DemoRole;
  full_name: string;
  fleet_id: string | null;
  employment_type: string | null;
  declared_fleet_name: string | null;
  declared_fleet_mc_dot: string | null;
};

export type MechanicProfileRow = {
  id: string;
  services: string[];
  service_radius_mi: number;
  mobile_capable: boolean;
  years_experience: number | null;
  offers_towing: boolean;
  shop_address: string | null;
  shop_lat: number | null;
  shop_lng: number | null;
  rating_avg: number | null;
  availability: boolean;
  lat: number | null;
  lng: number | null;
};

export type TowingCompanyProfileRow = {
  id: string;
  service_area_mi: number;
  vehicle_types: string[];
  fleet_size: number | null;
  pricing_basis: string | null;
  availability: boolean;
};

export type VehicleRow = { id: string; driver_id: string; make: string; model: string | null; year: number | null; plate: string | null };

export type QuoteRow = {
  id: string;
  job_id: string;
  mechanic_id: string | null;
  towing_company_id: string | null;
  line_items: LineItem[];
  total: number;
  status: 'pending' | 'accepted' | 'declined' | 'negotiating';
  created_at: string;
};

export type ChatMessageRow = { id: string; job_id: string; sender_id: string; text: string; created_at: string };
export type ReviewRow = { id: string; job_id: string; author_id: string; rating: number; comment: string | null };

let seq = 0;
export function newId(prefix: string) {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

export function nowIso() {
  return new Date().toISOString();
}

// Simulated counterparts — the "other side" of a job when you're only
// running one phone. See simulateCounterparty() below.
export const SIM_MECHANIC_ID = 'sim-mechanic';
export const SIM_TOWING_ID = 'sim-towing';
export const SIM_DRIVER_ID = 'sim-driver';

export const DEMO_PASSWORD = 'demo1234';

const profile = (p: Partial<ProfileRow> & Pick<ProfileRow, 'id' | 'email' | 'role' | 'full_name'>): ProfileRow => ({
  password: DEMO_PASSWORD,
  fleet_id: null,
  employment_type: null,
  declared_fleet_name: null,
  declared_fleet_mc_dot: null,
  ...p,
});

export const db = {
  profiles: [
    profile({ id: 'demo-driver', email: 'driver@demo.callusta', role: 'driver', full_name: 'Demo Driver', employment_type: 'owner-operator' }),
    profile({ id: 'demo-fleet-driver', email: 'fleet@demo.callusta', role: 'driver', full_name: 'Demo Fleet Driver', fleet_id: 'demo-fleet', employment_type: 'company-driver' }),
    profile({ id: 'demo-mechanic', email: 'mechanic@demo.callusta', role: 'mechanic', full_name: 'Demo Usta' }),
    profile({ id: 'demo-towing', email: 'tow@demo.callusta', role: 'towing_company', full_name: 'Demo Towing Co.' }),
    profile({ id: SIM_MECHANIC_ID, email: 'sim-mechanic@demo.callusta', role: 'mechanic', full_name: "Mike's Diesel Repair" }),
    profile({ id: SIM_TOWING_ID, email: 'sim-towing@demo.callusta', role: 'towing_company', full_name: 'RoadFix Towing' }),
    profile({ id: SIM_DRIVER_ID, email: 'sim-driver@demo.callusta', role: 'driver', full_name: 'Sample Driver' }),
  ] as ProfileRow[],
  mechanic_profiles: [
    {
      id: 'demo-mechanic', services: ['engine', 'electrical', 'brakes'], service_radius_mi: 50, mobile_capable: true, years_experience: 8,
      offers_towing: true, shop_address: 'Demo Shop, Forsyth GA', shop_lat: 33.034, shop_lng: -83.938, rating_avg: 4.8, availability: false, lat: null, lng: null,
    },
    {
      id: SIM_MECHANIC_ID, services: ['diesel', 'electrical'], service_radius_mi: 50, mobile_capable: true, years_experience: 12,
      offers_towing: true, shop_address: "Mike's Diesel, Forsyth GA", shop_lat: 33.0421, shop_lng: -83.951, rating_avg: 4.9, availability: true, lat: 33.0421, lng: -83.951,
    },
  ] as MechanicProfileRow[],
  towing_company_profiles: [
    { id: 'demo-towing', service_area_mi: 60, vehicle_types: ['heavy'], fleet_size: 3, pricing_basis: null, availability: false },
    { id: SIM_TOWING_ID, service_area_mi: 60, vehicle_types: ['heavy'], fleet_size: 5, pricing_basis: null, availability: true },
  ] as TowingCompanyProfileRow[],
  vehicles: [] as VehicleRow[],
  jobs: [] as JobRow[],
  quotes: [] as QuoteRow[],
  chat_messages: [] as ChatMessageRow[],
  reviews: [] as ReviewRow[],
};

export function baseJob(fields: Partial<JobRow> & Pick<JobRow, 'driver_id'>): JobRow {
  const now = nowIso();
  return {
    id: newId('job'),
    mechanic_id: null,
    towing_company_id: null,
    status: 'requested',
    category: null,
    subcategory: null,
    description: null,
    photos: [],
    videos: [],
    blocking_traffic: false,
    lat: null,
    lng: null,
    repair_location: null,
    tow_partner: null,
    tow_fee: null,
    fleet_id: null,
    cancel_reason: null,
    cancelled_by: null,
    price_range_min: null,
    price_range_max: null,
    range_comment: null,
    range_accepted_at: null,
    mobility: 'moves',
    request_type: 'repair',
    released_to_towing_companies: false,
    released_to_towing_mechanics: false,
    related_job_id: null,
    warranty_expires_at: null,
    dropoff_address: null,
    dropoff_lat: null,
    dropoff_lng: null,
    handoff_mechanic_id: null,
    handoff_notes: null,
    range_approved_by: null,
    range_decided_at: null,
    quote_approved_by: null,
    quote_decided_at: null,
    tow_approved_by: null,
    tow_decided_at: null,
    fleet_decision_reason: null,
    fleet_pending_since: null,
    fleet_escalated_at: null,
    created_at: now,
    updated_at: now,
    ...fields,
  };
}

// Seed open-pool jobs so the mechanic and towing-company dashboards have
// something to claim without a second phone.
db.jobs.push(
  baseJob({
    driver_id: SIM_DRIVER_ID, category: 'electrical', description: 'Dash lights flickering, battery warning on.',
    lat: driverCoord.latitude + 0.01, lng: driverCoord.longitude - 0.01,
  }),
  baseJob({
    driver_id: SIM_DRIVER_ID, request_type: 'tow_only', mobility: 'immobile', released_to_towing_companies: true,
    description: 'Truck will not start, need a tow.', dropoff_address: 'Forsyth Truck Center',
    lat: driverCoord.latitude - 0.012, lng: driverCoord.longitude + 0.008,
  }),
);

export function findJob(id: string) {
  return db.jobs.find((j) => j.id === id) ?? null;
}

/** Applies `patch` to job `id` only if `guard` passes against the current
 * row — the in-memory equivalent of an UPDATE ... WHERE that the old
 * Supabase code used for race-safe claims and status gates. Returns the
 * updated row, or null if the guard didn't match. */
export function updateJob(id: string, patch: Partial<JobRow>, guard: (j: JobRow) => boolean = () => true): JobRow | null {
  const job = findJob(id);
  if (!job || !guard(job)) return null;
  Object.assign(job, patch, { updated_at: nowIso() });
  return job;
}

export function latestQuote(jobId: string): QuoteRow | null {
  const rows = db.quotes.filter((q) => q.job_id === jobId);
  return rows.length ? rows[rows.length - 1] : null;
}

export function insertQuote(q: Omit<QuoteRow, 'id' | 'created_at'>): QuoteRow {
  const row = { ...q, id: newId('quote'), created_at: nowIso() };
  db.quotes.push(row);
  return row;
}

// ============================================================
// Counterparty simulation — with no server and usually one phone, nobody
// is on the other end of a job. Every repository read runs this first:
// any job waiting on the party you're NOT signed in as advances on its
// own after a short delay, so a full request → completion walk-through
// works solo. Fleet gates (decided in the web backoffice in the real
// product) auto-approve the same way.
// ============================================================

const STEP_MS = 4000;
const SIM_REPAIR_ITEMS: LineItem[] = [
  { key: 'diagnostic', amount: 45 },
  { key: 'labor', amount: 110 },
  { key: 'minorParts', amount: 30 },
];
const SIM_TOW_ITEMS: LineItem[] = [{ key: 'labor', amount: 250 }];

const sum = (items: LineItem[]) => items.reduce((s, i) => s + i.amount, 0);

function due(job: JobRow) {
  return Date.now() - new Date(job.updated_at).getTime() >= STEP_MS;
}

export function simulateCounterparty(job: JobRow | null, viewer: DemoRole | null): JobRow | null {
  if (!job || !viewer || !due(job)) return job;
  const advance = (patch: Partial<JobRow>) => updateJob(job.id, patch);
  const ts = nowIso();

  if (viewer === 'driver') {
    switch (job.status as JobStatus) {
      case 'requested':
        if (job.request_type === 'repair') {
          return advance({
            mechanic_id: SIM_MECHANIC_ID,
            status: job.fleet_id ? 'range_pending_fleet_approval' : 'range_proposed',
            fleet_pending_since: job.fleet_id ? ts : null,
            price_range_min: 150,
            price_range_max: 250,
            range_comment: 'Sounds electrical — likely a loose ground or alternator belt.',
          });
        }
        insertQuote({
          job_id: job.id,
          mechanic_id: job.request_type === 'tow_and_repair' ? SIM_MECHANIC_ID : null,
          towing_company_id: job.request_type === 'tow_only' ? SIM_TOWING_ID : null,
          line_items: SIM_TOW_ITEMS,
          total: sum(SIM_TOW_ITEMS),
          status: 'pending',
        });
        return advance({
          ...(job.request_type === 'tow_and_repair' ? { mechanic_id: SIM_MECHANIC_ID } : { towing_company_id: SIM_TOWING_ID }),
          status: job.fleet_id ? 'tow_pending_fleet_approval' : 'quoted',
          fleet_pending_since: job.fleet_id ? ts : null,
        });
      case 'range_pending_fleet_approval':
        return advance({ status: 'range_accepted', range_accepted_at: ts, range_approved_by: 'demo-fleet-manager', range_decided_at: ts });
      case 'range_accepted':
        return advance({ status: 'mechanic_en_route' });
      case 'mechanic_en_route':
        return advance({ status: 'on_site_assessment', repair_location: 'mobile' });
      case 'on_site_assessment':
        insertQuote({ job_id: job.id, mechanic_id: job.mechanic_id, towing_company_id: null, line_items: SIM_REPAIR_ITEMS, total: sum(SIM_REPAIR_ITEMS), status: 'pending' });
        return advance({ status: job.fleet_id ? 'fleet_approval_pending' : 'quoted', fleet_pending_since: job.fleet_id ? ts : null });
      case 'fleet_approval_pending':
      case 'tow_pending_fleet_approval': {
        const q = latestQuote(job.id);
        if (q) q.status = 'accepted';
        return advance({ status: 'accepted', quote_approved_by: 'demo-fleet-manager', quote_decided_at: ts });
      }
      case 'accepted':
        return advance({ status: 'repairing' });
      case 'repairing':
        advance({ status: 'completed' });
        if (job.request_type === 'tow_and_repair') createFollowupRepairJob(job.id);
        return findJob(job.id);
      default:
        return job;
    }
  }

  // Viewer is a provider — simulate the driver (and fleet manager).
  switch (job.status as JobStatus) {
    case 'range_proposed':
    case 'range_pending_fleet_approval':
      return advance({ status: 'range_accepted', range_accepted_at: ts });
    case 'quoted':
    case 'fleet_approval_pending':
    case 'tow_pending_fleet_approval': {
      const q = latestQuote(job.id);
      if (q) q.status = 'accepted';
      return advance({ status: 'accepted' });
    }
    default:
      return job;
  }
}

/** In-memory version of migration 0016/0017's create_followup_repair_job:
 * after a tow_and_repair job's tow leg completes, a separate repair job
 * starts at the same mechanic's shop. */
export function createFollowupRepairJob(completedTowJobId: string) {
  const tow = findJob(completedTowJobId);
  if (!tow || db.jobs.some((j) => j.related_job_id === tow.id)) return;
  db.jobs.push(
    baseJob({
      driver_id: tow.driver_id,
      fleet_id: tow.fleet_id,
      mechanic_id: tow.mechanic_id,
      status: 'on_site_assessment',
      repair_location: 'shop',
      category: tow.category,
      subcategory: tow.subcategory,
      description: tow.description,
      mobility: tow.mobility,
      request_type: 'repair',
      related_job_id: tow.id,
      lat: tow.dropoff_lat,
      lng: tow.dropoff_lng,
    }),
  );
}
