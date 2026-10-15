"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// The heavy lifting (creating the fleets row + promoting the caller to
// fleet_manager, atomically) lives in the create_fleet_self_serve() DB
// function (migration 0023) — this is just the form glue. RLS/the
// function's own checks are the real authorization layer, not this action.
export async function createFleet(_prevState: { error: string | null }, formData: FormData) {
  const supabase = await createClient();

  const mcDot = String(formData.get("mc_dot_number") ?? "").trim();

  const { error } = await supabase.rpc("create_fleet_self_serve", {
    p_fleet_name: String(formData.get("name") ?? "").trim(),
    p_mc_dot_number: mcDot || null,
    p_billing_contact_name: String(formData.get("billing_contact_name") ?? "").trim(),
    p_billing_contact_email: String(formData.get("billing_contact_email") ?? "").trim(),
    p_payment_method_id: String(formData.get("payment_method_id") ?? ""),
  });

  if (error) {
    return { error: error.message };
  }

  redirect("/fleet");
}
