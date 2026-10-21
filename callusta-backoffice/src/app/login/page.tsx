"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signIn } from "./actions";

export default function LoginPage() {
  const [state, formAction, pending] = useActionState<{ error: string | null }, FormData>(
    signIn,
    { error: null }
  );

  return (
    <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Call Usta Back Office</h1>
      <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 24 }}>
        Fleet sign-in. Not for drivers or mechanics — use the Call Usta app. New fleet?{" "}
        <Link href="/signup" style={{ color: "#d6531c" }}>Create an account</Link>.
      </p>
      <p style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 8, padding: "8px 12px", fontSize: 12, marginBottom: 20 }}>
        <strong>Demo mode</strong> — no real database. Sign in with manager@demo.callusta / demo1234.
      </p>

      <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Email
          <input
            name="email"
            type="email"
            required
            style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
          />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Password
          <input
            name="password"
            type="password"
            required
            style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
          />
        </label>

        {state.error && (
          <p style={{ color: "#b91c1c", fontSize: 13 }}>{state.error}</p>
        )}

        <Link href="/forgot-password" style={{ fontSize: 12, color: "#6b7280", alignSelf: "flex-end" }}>
          Forgot password?
        </Link>

        <button
          type="submit"
          disabled={pending}
          style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "none", background: "#d6531c", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: pending ? 0.6 : 1 }}
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
