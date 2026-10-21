// Demo mode — in-memory stand-in for the Supabase database. Same table and
// column names as supabase/migrations, so pages read the same shapes they
// always did. Lives on globalThis so it survives dev-server hot reloads;
// a full server restart resets it to the seed below. Separate from the
// mobile app's own demo data (callusta-app/src/data/demoDb.ts) — the two
// apps don't share state in demo mode.

import type { Role } from "@/lib/auth/profile";

export type ProfileRow = {
  id: string;
  email: string;
  password: string;
  role: Role;
  full_name: string | null;
  fleet_id: string | null;
};

export type FleetRow = {
  id: string;
  name: string;
  mc_dot_number: string | null;
  billing_contact_name: string;
  billing_contact_email: string;
  payment_method_id: string;
  approval_threshold: number;
  net_terms_days: number;
  status: "pending" | "approved";
};

export type JobRow = {
  id: string;
  fleet_id: string | null;
  driver_id: string;
  status: string;
  category: string | null;
  subcategory: string | null;
  description: string | null;
  request_type: "repair" | "tow_only" | "tow_and_repair";
  price_range_min: number | null;
  price_range_max: number | null;
  range_comment: string | null;
  range_accepted_at: string | null;
  range_approved_by: string | null;
  range_decided_at: string | null;
  quote_approved_by: string | null;
  quote_decided_at: string | null;
  tow_approved_by: string | null;
  tow_decided_at: string | null;
  cancel_reason: string | null;
  cancelled_by: string | null;
  fleet_decision_reason: string | null;
  fleet_pending_since: string | null;
  fleet_escalated_at: string | null;
  created_at: string;
};

export type QuoteRow = { id: string; job_id: string; total: number; status: string };
export type FleetDriverRow = { fleet_id: string; driver_id: string; role_in_fleet: string; joined_at: string };
export type FleetInviteRow = { id: string; fleet_id: string; token: string; created_at: string; expires_at: string; used_by: string | null; used_at: string | null };
export type FleetInvoiceRow = { id: string; fleet_id: string; amount: number; status: string; issued_at: string; due_at: string };
export type PaymentMethodRow = { id: string; name: string };

type Db = {
  profiles: ProfileRow[];
  fleets: FleetRow[];
  jobs: JobRow[];
  quotes: QuoteRow[];
  fleet_drivers: FleetDriverRow[];
  fleet_invites: FleetInviteRow[];
  fleet_invoices: FleetInvoiceRow[];
  payment_methods: PaymentMethodRow[];
};

export const DEMO_PASSWORD = "demo1234";

export function newId(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();

function job(fields: Partial<JobRow> & Pick<JobRow, "id" | "status">): JobRow {
  return {
    fleet_id: "demo-fleet",
    driver_id: "demo-fleet-driver",
    category: null,
    subcategory: null,
    description: null,
    request_type: "repair",
    price_range_min: null,
    price_range_max: null,
    range_comment: null,
    range_accepted_at: null,
    range_approved_by: null,
    range_decided_at: null,
    quote_approved_by: null,
    quote_decided_at: null,
    tow_approved_by: null,
    tow_decided_at: null,
    cancel_reason: null,
    cancelled_by: null,
    fleet_decision_reason: null,
    fleet_pending_since: null,
    fleet_escalated_at: null,
    created_at: minutesAgo(30),
    ...fields,
  };
}

function seed(): Db {
  return {
    profiles: [
      { id: "demo-manager", email: "manager@demo.callusta", password: DEMO_PASSWORD, role: "fleet_manager", full_name: "Demo Fleet Manager", fleet_id: "demo-fleet" },
      { id: "demo-fleet-driver", email: "fleet@demo.callusta", password: DEMO_PASSWORD, role: "driver", full_name: "Demo Fleet Driver", fleet_id: "demo-fleet" },
      { id: "demo-fleet-driver-2", email: "driver2@demo.callusta", password: DEMO_PASSWORD, role: "driver", full_name: "Second Driver", fleet_id: "demo-fleet" },
    ],
    fleets: [
      {
        id: "demo-fleet", name: "Demo Logistics", mc_dot_number: null, billing_contact_name: "Demo Fleet Manager",
        billing_contact_email: "manager@demo.callusta", payment_method_id: "pm-transfer", approval_threshold: 150, net_terms_days: 30, status: "approved",
      },
    ],
    jobs: [
      job({
        id: "demo-job-range", status: "range_pending_fleet_approval", category: "electrical", description: "Dash lights flickering.",
        price_range_min: 150, price_range_max: 250, range_comment: "Likely a loose ground or alternator belt.", fleet_pending_since: minutesAgo(6), created_at: minutesAgo(9),
      }),
      job({
        id: "demo-job-quote", driver_id: "demo-fleet-driver-2", status: "fleet_approval_pending", category: "brakes",
        fleet_pending_since: minutesAgo(18), fleet_escalated_at: minutesAgo(2), created_at: minutesAgo(70),
      }),
      job({ id: "demo-job-done", status: "completed", category: "engine", created_at: minutesAgo(60 * 24 * 3) }),
    ],
    quotes: [
      { id: "demo-quote-1", job_id: "demo-job-quote", total: 320, status: "pending" },
      { id: "demo-quote-2", job_id: "demo-job-done", total: 185, status: "accepted" },
    ],
    fleet_drivers: [
      { fleet_id: "demo-fleet", driver_id: "demo-fleet-driver", role_in_fleet: "driver", joined_at: minutesAgo(60 * 24 * 10) },
      { fleet_id: "demo-fleet", driver_id: "demo-fleet-driver-2", role_in_fleet: "driver", joined_at: minutesAgo(60 * 24 * 5) },
    ],
    fleet_invites: [],
    fleet_invoices: [],
    payment_methods: [
      { id: "pm-card", name: "Company card" },
      { id: "pm-transfer", name: "Bank transfer" },
    ],
  };
}

const globalForDb = globalThis as unknown as { __callustaDemoDb?: Db };
export const db: Db = (globalForDb.__callustaDemoDb ??= seed());
