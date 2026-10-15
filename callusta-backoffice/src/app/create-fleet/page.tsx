import { createClient } from "@/lib/supabase/server";
import { CreateFleetForm } from "./CreateFleetForm";

export default async function CreateFleetPage() {
  const supabase = await createClient();
  const { data: paymentMethods } = await supabase
    .from("payment_methods")
    .select("id, name")
    .order("name");

  return (
    <div style={{ maxWidth: 480 }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Create your fleet</h1>
      <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 24 }}>
        Tell us about your company. We review every new fleet before its drivers can request a
        job — but your drivers can start joining and filling out their own profiles right away,
        no need to wait on that.
      </p>
      <CreateFleetForm paymentMethods={paymentMethods ?? []} />
    </div>
  );
}
