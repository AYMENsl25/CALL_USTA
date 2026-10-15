"use server";

import { createClient } from "@/lib/supabase/server";

// No role metadata sent — handle_new_user() (0003) only allowlists
// driver/mechanic/towing_company from signup metadata, so this lands as a
// plain 'driver' row either way. Becoming a fleet_manager is a second,
// separate step (see src/app/create-fleet), not something this signup
// grants directly.
export async function signUp(
  _prevState: { error: string | null; success: boolean },
  formData: FormData
) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    return { error: error.message, success: false };
  }

  return { error: null, success: true };
}
