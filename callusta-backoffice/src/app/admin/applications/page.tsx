import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getLang } from "@/app/get-lang";
import { reviewFleet } from "../actions";

type FleetRow = {
  id: string;
  name: string;
  mc_dot_number: string | null;
  billing_contact_name: string | null;
  billing_contact_email: string | null;
  status: string;
  created_at: string;
};

type Applicant = { fleet_id: string | null; phone: string | null };

export default async function ApplicationsPage({ searchParams }: {
  searchParams: Promise<{ result?: string }>;
}) {
  const lang = await getLang();
  const tr = lang === "tr";
  const { result } = await searchParams;
  let fleets: FleetRow[] = [];
  const phones = new Map<string, string>();
  let unavailable = !isSupabaseConfigured();

  if (!unavailable) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("fleets")
      .select("id,name,mc_dot_number,billing_contact_name,billing_contact_email,status,created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true });
    if (error) {
      console.error("pending fleet list failed", error.code);
      unavailable = true;
    } else {
      fleets = (data ?? []) as FleetRow[];
      if (fleets.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("fleet_id,phone")
          .in("fleet_id", fleets.map((fleet) => fleet.id));
        for (const profile of (profiles ?? []) as Applicant[]) {
          if (profile.fleet_id && profile.phone) phones.set(profile.fleet_id, profile.phone);
        }
      }
    }
  }

  const messages: Record<string, string> = tr
    ? {
        approved: "Filo başvurusu onaylandı.", blocked: "Filo başvurusu engellendi.",
        failed: "İşlem kaydedilemedi. Yetkinizi ve veritabanı geçişini kontrol edin.",
        invalid: "Başvuru bilgisi geçersiz.", "note-required": "Engellemek için kısa bir açıklama gerekli.",
        "already-reviewed": "Bu başvuru başka biri tarafından incelenmiş olabilir; listeyi yenileyin.",
        unavailable: "Başvuru kuyruğu şu anda kullanılamıyor.",
      }
    : {
        approved: "Fleet application approved.", blocked: "Fleet application blocked.",
        failed: "The decision could not be saved. Check your access and database migration.",
        invalid: "The application details are invalid.", "note-required": "Add a short reason before blocking an application.",
        "already-reviewed": "This application may have been reviewed by someone else. Refresh the queue.",
        unavailable: "The application queue is currently unavailable.",
      };

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-accent-dark uppercase">{tr ? "Yönetim" : "Administration"}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{tr ? "Filo başvuruları" : "Fleet applications"}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {tr ? "Bekleyen filoları inceleyin. Onaylanan hesaplar paneli kullanabilir; iş talebi oluşturma onaydan sonra açılır." : "Review pending fleets. Approved accounts can use the panel; job requests are enabled after approval."}
          </p>
        </div>
        <span className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-bold text-accent-dark">
          {fleets.length} {tr ? "bekliyor" : "pending"}
        </span>
      </div>

      {result && messages[result] && (
        <p role="status" className="mb-5 rounded-xl border border-panel-line bg-white px-4 py-3 text-sm text-ink">{messages[result]}</p>
      )}
      {unavailable ? (
        <div role="alert" className="rounded-2xl border border-panel-line bg-white p-6 text-sm text-muted">
          {tr ? "Supabase bağlı değil veya başvurular okunamadı." : "Supabase is not configured or the applications could not be loaded."}
        </div>
      ) : fleets.length === 0 ? (
        <div className="rounded-2xl border border-panel-line bg-white p-8 text-center">
          <h2 className="text-lg font-bold">{tr ? "Bekleyen başvuru yok" : "No pending applications"}</h2>
          <p className="mt-1 text-sm text-muted">{tr ? "Yeni filo başvuruları burada görünür." : "New fleet applications will appear here."}</p>
        </div>
      ) : (
        <ul className="grid gap-4">
          {fleets.map((fleet) => (
            <li key={fleet.id} className="rounded-2xl border border-panel-line bg-white p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold">{fleet.name}</h2>
                  <p className="mt-1 text-sm text-muted">{tr ? "Başvuru tarihi" : "Applied"}: {new Intl.DateTimeFormat(tr ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(fleet.created_at))}</p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">{tr ? "İnceleme bekliyor" : "Awaiting review"}</span>
              </div>
              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                <div><dt className="text-xs text-muted">{tr ? "Yetkili" : "Contact"}</dt><dd className="mt-1 font-semibold">{fleet.billing_contact_name || "—"}</dd></div>
                <div><dt className="text-xs text-muted">{tr ? "E-posta" : "Email"}</dt><dd className="mt-1 break-all font-semibold">{fleet.billing_contact_email || "—"}</dd></div>
                <div><dt className="text-xs text-muted">{tr ? "Telefon" : "Phone"}</dt><dd className="mt-1 font-semibold">{phones.get(fleet.id) || "—"}</dd></div>
                <div><dt className="text-xs text-muted">{tr ? "MC / DOT" : "MC / DOT"}</dt><dd className="mt-1 font-semibold">{fleet.mc_dot_number || "—"}</dd></div>
              </dl>
              <div className="mt-5 flex flex-col gap-3 border-t border-panel-line pt-4 sm:flex-row sm:items-end sm:justify-between">
                <form action={reviewFleet} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="fleet_id" value={fleet.id} />
                  <input type="hidden" name="decision" value="approved" />
                  <label className="sr-only" htmlFor={`approve-note-${fleet.id}`}>{tr ? "İnceleme notu (isteğe bağlı)" : "Review note (optional)"}</label>
                  <input id={`approve-note-${fleet.id}`} name="review_note" maxLength={500} placeholder={tr ? "İnceleme notu (isteğe bağlı)" : "Review note (optional)"} className="min-h-11 w-full rounded-lg border border-panel-line px-3 text-sm sm:w-64" />
                  <button className="min-h-11 rounded-lg bg-accent px-4 font-bold text-white hover:bg-accent-dark" type="submit">{tr ? "Onayla" : "Approve"}</button>
                </form>
                <form action={reviewFleet} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="fleet_id" value={fleet.id} />
                  <input type="hidden" name="decision" value="blocked" />
                  <label className="sr-only" htmlFor={`block-note-${fleet.id}`}>{tr ? "Engelleme nedeni" : "Reason for blocking"}</label>
                  <input id={`block-note-${fleet.id}`} name="review_note" maxLength={500} required placeholder={tr ? "Engelleme nedeni" : "Reason for blocking"} className="min-h-11 w-full rounded-lg border border-panel-line px-3 text-sm sm:w-64" />
                  <button className="min-h-11 rounded-lg border border-red-200 px-4 font-bold text-red-700 hover:bg-red-50" type="submit">{tr ? "Engelle" : "Block"}</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
