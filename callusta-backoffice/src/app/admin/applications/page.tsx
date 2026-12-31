import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getLang } from "@/app/get-lang";
import { reviewFleet, reviewFleetApplication } from "../actions";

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
type RequestTruck = {
  id: string;
  row_number: number;
  plate: string;
  truck_type: string;
  make: string | null;
  model: string | null;
  year: number | null;
  depot_name: string;
  depot_address: string;
  depot_latitude: number;
  depot_longitude: number;
};
type FleetApplication = {
  id: string;
  name: string;
  phone: string;
  company: string;
  email: string | null;
  extra: string;
  created_at: string;
  fleet_id: string | null;
  account_request_trucks: RequestTruck[];
};

/** Usta, tow and waiting-list sign-ups. Read only: nothing here gives access to jobs. */
type Lead = { id: string; type: "usta" | "esnaf" | "bireysel"; name: string; phone: string; company: string; extra: string; created_at: string };

export default async function ApplicationsPage({ searchParams }: {
  searchParams: Promise<{ result?: string }>;
}) {
  const lang = await getLang();
  const tr = lang === "tr";
  const { result } = await searchParams;
  let fleets: FleetRow[] = [];
  let applications: FleetApplication[] = [];
  let leads: Lead[] = [];
  const phones = new Map<string, string>();
  let unavailable = !isSupabaseConfigured();

  if (!unavailable) {
    const supabase = await createClient();
    const { data: requestData, error: requestError } = await supabase
      .from("account_requests")
      .select("id,name,phone,company,email,extra,created_at,fleet_id,account_request_trucks(id,row_number,plate,truck_type,make,model,year,depot_name,depot_address,depot_latitude,depot_longitude)")
      .eq("type", "filo")
      .eq("review_status", "pending")
      .order("created_at", { ascending: true });
    if (requestError) {
      console.error("pending fleet request list failed", requestError.code);
      unavailable = true;
    } else {
      applications = (requestData ?? []) as unknown as FleetApplication[];
    }

    // ponytail: newest 500 only; add paging when the list gets near that.
    const { data: leadData, error: leadError } = await supabase
      .from("account_requests")
      .select("id,type,name,phone,company,extra,created_at")
      .in("type", ["usta", "esnaf", "bireysel"])
      .order("created_at", { ascending: false })
      .limit(500);
    if (leadError) {
      console.error("provider application list failed", leadError.code);
      unavailable = true;
    } else {
      leads = (leadData ?? []) as Lead[];
    }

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
      const linkedFleetIds = new Set(applications.flatMap((application) => application.fleet_id ? [application.fleet_id] : []));
      fleets = fleets.filter((fleet) => !linkedFleetIds.has(fleet.id));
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
        unconfirmed: "Başvuru sahibi e-postasını henüz doğrulamadı; onaylanamaz.",
        "duplicate-plate": "Listedeki bir plaka bu filoda zaten kayıtlı; onaylanamadı.",
        "application-approved": "Filo başvurusu onaylandı.",
      }
    : {
        approved: "Fleet application approved.", blocked: "Fleet application blocked.",
        failed: "The decision could not be saved. Check your access and database migration.",
        invalid: "The application details are invalid.", "note-required": "Add a short reason before blocking an application.",
        "already-reviewed": "This application may have been reviewed by someone else. Refresh the queue.",
        unavailable: "The application queue is currently unavailable.",
        unconfirmed: "The applicant has not confirmed their email yet; it cannot be approved.",
        "duplicate-plate": "A listed plate is already registered in this fleet; the application was not approved.",
        "application-approved": "Fleet application approved.",
      };

  const date = new Intl.DateTimeFormat(tr ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" });
  const leadGroups = [
    {
      id: "usta", rows: leads.filter((lead) => lead.type === "usta"),
      title: tr ? "Usta ve çekici başvuruları" : "Mechanic and tow applications",
      note: tr ? "Belgeleri için arayın. Bu liste yalnız okunur: burada görünmek iş alma yetkisi vermez." : "Call them about their papers. This list is read only: being on it gives no access to jobs.",
      empty: tr ? "Henüz usta ya da çekici başvurusu yok." : "No mechanic or tow applications yet.",
      extra: tr ? "Hizmet / uzmanlık" : "Service / speciality",
    },
    {
      id: "bekleme", rows: leads.filter((lead) => lead.type !== "usta"),
      title: tr ? "Bekleme listesi" : "Waiting list",
      note: tr ? "Bölgelerinde açıldığımızda haber bekleyen bireysel ve esnaf kayıtları." : "Individuals and small businesses waiting to hear when we open in their area.",
      empty: tr ? "Bekleme listesi boş." : "The waiting list is empty.",
      extra: tr ? "Araç" : "Vehicle",
    },
  ];

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold tracking-[0.16em] text-accent-dark uppercase">{tr ? "Yönetim" : "Administration"}</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight">{tr ? "Başvurular" : "Applications"}</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {tr ? "Bekleyen filoları inceleyin. Onaylanan hesaplar paneli kullanabilir; iş talebi oluşturma onaydan sonra açılır." : "Review pending fleets. Approved accounts can use the panel; job requests are enabled after approval."}
          </p>
        </div>
        <span className="rounded-full bg-accent/10 px-3 py-1.5 text-sm font-bold text-accent-dark">
          {fleets.length + applications.length} {tr ? "filo bekliyor" : "fleets pending"}
        </span>
      </div>

      {result && messages[result] && (
        <p role="status" className="mb-5 rounded-xl border border-panel-line bg-white px-4 py-3 text-sm text-ink">{messages[result]}</p>
      )}
      {unavailable ? (
        <div role="alert" className="rounded-2xl border border-panel-line bg-white p-6 text-sm text-muted">
          {tr ? "Supabase bağlı değil veya başvurular okunamadı." : "Supabase is not configured or the applications could not be loaded."}
        </div>
      ) : fleets.length === 0 && applications.length === 0 ? (
        <div className="rounded-2xl border border-panel-line bg-white p-8 text-center">
          <h2 className="text-lg font-bold">{tr ? "Bekleyen filo başvurusu yok" : "No pending fleet applications"}</h2>
          <p className="mt-1 text-sm text-muted">{tr ? "Yeni filo başvuruları burada görünür." : "New fleet applications will appear here."}</p>
        </div>
      ) : (
        <div className="space-y-8">
        {applications.length > 0 && (
          <section>
            <div className="mb-4">
              <h2 className="text-xl font-extrabold">{tr ? "Filo talepleri ve kamyon listeleri" : "Fleet requests and truck lists"}</h2>
              <p className="mt-1 text-sm text-muted">{tr ? "Her satır başvuru sahibinin CSV dosyasından alınmıştır. Koordinatlar depo konumudur; canlı araç takibi değildir." : "Rows below came from the applicant's CSV. Coordinates mark depot locations, not live truck tracking."}</p>
            </div>
            <ul className="grid gap-4">
              {applications.map((application) => (
                <li key={application.id} className="rounded-2xl border border-panel-line bg-white p-5 shadow-sm sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xl font-extrabold">{application.company}</h3>
                      <p className="mt-1 text-sm text-muted">{tr ? "Başvuru tarihi" : "Applied"}: {new Intl.DateTimeFormat(tr ? "tr-TR" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(application.created_at))}</p>
                    </div>
                    <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">{tr ? "İnceleme bekliyor" : "Awaiting review"}</span>
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><dt className="text-xs text-muted">{tr ? "Yetkili" : "Contact"}</dt><dd className="mt-1 font-semibold">{application.name}</dd></div>
                    <div><dt className="text-xs text-muted">{tr ? "E-posta" : "Email"}</dt><dd className="mt-1 break-all font-semibold">{application.email || "—"}</dd></div>
                    <div><dt className="text-xs text-muted">{tr ? "Telefon" : "Phone"}</dt><dd className="mt-1 font-semibold">{application.phone}</dd></div>
                    <div><dt className="text-xs text-muted">{tr ? "Kamyon" : "Trucks"}</dt><dd className="mt-1 font-semibold">{application.account_request_trucks.length} / {application.extra}</dd></div>
                  </dl>
                  {application.fleet_id
                    ? <p className="mt-4 text-sm font-semibold text-green-700">{tr ? "E-posta doğrulandı · hesap bağlı" : "Email confirmed · account linked"}</p>
                    : <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{tr ? "Başvuru sahibi e-postasını henüz doğrulamadı, bu yüzden şimdilik onaylanamaz." : "The applicant has not confirmed their email yet, so it cannot be approved yet."}</p>}
                  <details className="mt-4 rounded-xl border border-panel-line">
                    <summary className="cursor-pointer px-4 py-3 font-semibold">{tr ? "Kamyon ve depo ayrıntılarını göster" : "Show truck and depot details"}</summary>
                    <div className="overflow-x-auto border-t border-panel-line">
                      <table className="w-full min-w-[900px] text-left text-sm">
                        <thead className="bg-panel text-xs uppercase tracking-wide text-muted"><tr><th className="px-3 py-2">{tr ? "Plaka" : "Plate"}</th><th className="px-3 py-2">{tr ? "Tür" : "Type"}</th><th className="px-3 py-2">{tr ? "Marka / model / yıl" : "Make / model / year"}</th><th className="px-3 py-2">{tr ? "Depo" : "Depot"}</th><th className="px-3 py-2">{tr ? "Koordinatlar" : "Coordinates"}</th></tr></thead>
                        <tbody className="divide-y divide-panel-line">{application.account_request_trucks.map((truck) => <tr key={truck.id}><td className="px-3 py-2 font-semibold">{truck.plate}</td><td className="px-3 py-2">{truck.truck_type}</td><td className="px-3 py-2">{[truck.make, truck.model, truck.year].filter(Boolean).join(" · ") || "—"}</td><td className="px-3 py-2">{truck.depot_name}<br /><span className="text-xs text-muted">{truck.depot_address}</span></td><td className="px-3 py-2 tabular-nums">{truck.depot_latitude}, {truck.depot_longitude}</td></tr>)}</tbody>
                      </table>
                    </div>
                  </details>
                  <div className="mt-5 flex flex-col gap-3 border-t border-panel-line pt-4 sm:flex-row sm:items-end sm:justify-between">
                    <form action={reviewFleetApplication} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="request_id" value={application.id} /><input type="hidden" name="decision" value="approved" />
                      <label className="sr-only" htmlFor={`app-approve-note-${application.id}`}>{tr ? "İnceleme notu (isteğe bağlı)" : "Review note (optional)"}</label>
                      <input id={`app-approve-note-${application.id}`} name="review_note" maxLength={500} placeholder={tr ? "İnceleme notu (isteğe bağlı)" : "Review note (optional)"} className="min-h-11 w-full rounded-lg border border-panel-line px-3 text-sm sm:w-64" />
                      <button className="min-h-11 rounded-lg bg-accent px-4 font-bold text-white hover:bg-accent-dark disabled:cursor-not-allowed disabled:bg-panel-line disabled:text-muted" type="submit" disabled={!application.fleet_id}>{tr ? "Onayla" : "Approve"}</button>
                      <p className="w-full text-xs text-muted">{tr ? `Onaylamak, listedeki ${application.account_request_trucks.length} kamyonu filonun paneline ekler.` : `Approving adds the ${application.account_request_trucks.length} listed trucks to the fleet's dashboard.`}</p>
                    </form>
                    <form action={reviewFleetApplication} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="request_id" value={application.id} /><input type="hidden" name="decision" value="blocked" />
                      <label className="sr-only" htmlFor={`app-block-note-${application.id}`}>{tr ? "Engelleme nedeni" : "Reason for blocking"}</label>
                      <input id={`app-block-note-${application.id}`} name="review_note" maxLength={500} required placeholder={tr ? "Engelleme nedeni" : "Reason for blocking"} className="min-h-11 w-full rounded-lg border border-panel-line px-3 text-sm sm:w-64" />
                      <button className="min-h-11 rounded-lg border border-red-200 px-4 font-bold text-red-700 hover:bg-red-50" type="submit">{tr ? "Engelle" : "Block"}</button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {fleets.length > 0 && (
        <section>
        <h2 className="mb-4 text-xl font-extrabold">{tr ? "Eski filo başvuruları" : "Existing fleet accounts awaiting review"}</h2>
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
        </section>
        )}
        </div>
      )}
      {!unavailable && leadGroups.map((group) => (
        <section key={group.id} aria-labelledby={`${group.id}-h`} className="mt-10">
          <h2 id={`${group.id}-h`} className="text-xl font-extrabold">{group.title} <span className="font-semibold text-muted">({group.rows.length})</span></h2>
          <p className="mt-1 text-sm text-muted">{group.note}</p>
          {group.rows.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-panel-line bg-white p-6 text-sm text-muted">{group.empty}</p>
          ) : (
            <div className="mt-4 overflow-x-auto rounded-2xl border border-panel-line bg-white" role="region" aria-labelledby={`${group.id}-h`} tabIndex={0}>
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-panel text-xs uppercase tracking-wide text-muted">
                  <tr>{[tr ? "Ad soyad" : "Name", tr ? "İşletme" : "Business", group.extra, tr ? "Telefon" : "Phone", tr ? "Başvuru tarihi" : "Applied"].map((label) => <th key={label} scope="col" className="px-4 py-3">{label}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-panel-line">
                  {group.rows.map((lead) => (
                    <tr key={lead.id}>
                      <td className="px-4 py-3 font-semibold">{lead.name}</td>
                      <td className="px-4 py-3">{lead.company || "—"}</td>
                      <td className="px-4 py-3">{lead.type === "esnaf" && lead.extra ? `${lead.extra} ${tr ? "araç" : "vehicles"}` : lead.extra || "—"}</td>
                      <td className="px-4 py-3"><a className="inline-flex min-h-11 items-center font-semibold text-accent-dark underline" href={`tel:+90${lead.phone.slice(-10)}`}>{lead.phone}</a></td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{date.format(new Date(lead.created_at))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </section>
  );
}
