export default function NoAccessPage() {
  return (
    <main style={{ maxWidth: 420, margin: "80px auto", padding: "0 20px", textAlign: "center" }}>
      <h1 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8 }}>This account isn&apos;t set up for the back office</h1>
      <p style={{ color: "#6b7280", fontSize: 14 }}>
        Driver and mechanic accounts live in the Call Usta app, not here. Support and admin
        accounts don&apos;t have a home here yet either — that portal is being rebuilt as its
        own app. If you&apos;re a fleet manager and think this is wrong, contact an admin.
      </p>
    </main>
  );
}
