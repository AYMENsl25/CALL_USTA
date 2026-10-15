import { redirect } from "next/navigation";
import { getProfile } from "@/lib/auth/profile";
import { roleHome } from "@/lib/auth/role-home";
import { signOut } from "@/lib/auth/sign-out";

// Only a fresh, fleet-less driver account belongs here (see role-home.ts's
// comment on why "driver" is ambiguous between an independent driver and
// someone mid self-serve fleet signup). Anyone else — already a fleet
// manager, already a fleet-linked driver, mechanic, support/admin — gets
// sent to their real home instead of seeing this form.
export default async function CreateFleetLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect("/login");
  if (profile.role !== "driver" || profile.fleet_id) {
    redirect(roleHome(profile.role, profile.fleet_id));
  }

  return (
    <div>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "14px 24px",
          borderBottom: "1px solid #e5e7eb",
        }}
      >
        <strong style={{ color: "#d6531c" }}>Call Usta · Fleet</strong>
        <form action={signOut}>
          <button type="submit" style={{ background: "none", border: "none", color: "#6b7280", textDecoration: "underline", cursor: "pointer", font: "inherit" }}>
            Sign out
          </button>
        </form>
      </header>
      <main style={{ padding: 24 }}>{children}</main>
    </div>
  );
}
