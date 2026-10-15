"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUp } from "./actions";

const inputStyle = {
  display: "block",
  width: "100%",
  marginTop: 4,
  padding: "8px 10px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
} as const;

export default function SignupPage() {
  const [state, formAction, pending] = useActionState<{ error: string | null; success: boolean }, FormData>(
    signUp,
    { error: null, success: false }
  );

  if (state.success) {
    return (
      <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Check your email</h1>
        <p style={{ color: "#6b7280", fontSize: 13 }}>
          We sent you a confirmation link. Once you confirm, come back and{" "}
          <Link href="/login" style={{ color: "#d6531c" }}>sign in</Link> — you&apos;ll land
          straight on the &quot;create your fleet&quot; page.
        </p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Create a fleet account</h1>
      <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 24 }}>
        For trucking companies signing their drivers up with Call Usta. Already have an account?{" "}
        <Link href="/login" style={{ color: "#d6531c" }}>Sign in</Link>.
      </p>

      <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Email
          <input name="email" type="email" required style={inputStyle} />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Password
          <input name="password" type="password" required minLength={6} style={inputStyle} />
        </label>

        {state.error && <p style={{ color: "#b91c1c", fontSize: 13 }}>{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "none", background: "#d6531c", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: pending ? 0.6 : 1 }}
        >
          {pending ? "Creating account…" : "Continue"}
        </button>
      </form>
    </main>
  );
}
