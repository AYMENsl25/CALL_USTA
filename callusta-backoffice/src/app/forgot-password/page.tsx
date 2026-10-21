import Link from "next/link";

// Demo mode — there's no email service, so password reset isn't available.
export default function ForgotPasswordPage() {
  return (
    <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Reset your password</h1>
      <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 24 }}>
        Password reset isn&apos;t available in demo mode. Sign in with manager@demo.callusta / demo1234,
        or create a new account.
      </p>
      <p style={{ marginTop: 20, fontSize: 13 }}>
        <Link href="/login" style={{ color: "#6b7280" }}>← Back to sign in</Link>
      </p>
    </main>
  );
}
