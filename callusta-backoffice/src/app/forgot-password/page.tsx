"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

// Client component, not a server action like login/actions.ts's signIn —
// resetPasswordForEmail needs an absolute redirectTo URL, and window.location
// is the simplest correct source for that (a server action would need to
// read it off request headers instead, for no real benefit here).
export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      setError(error.message);
      setStatus("error");
      return;
    }
    setStatus("sent");
  };

  return (
    <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Reset your password</h1>
      <p style={{ color: "#6b7280", fontSize: 13, marginBottom: 24 }}>
        Enter the email on your back-office account and we&apos;ll send a reset link.
      </p>

      {status === "sent" ? (
        <p style={{ fontSize: 14 }}>
          If an account exists for that email, a reset link is on its way. Check your inbox
          (and spam folder).
        </p>
      ) : (
        <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ fontSize: 12, fontWeight: 600 }}>
            Email
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
            />
          </label>

          {error && <p style={{ color: "#b91c1c", fontSize: 13 }}>{error}</p>}

          <button
            type="submit"
            disabled={status === "sending"}
            style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "none", background: "#d6531c", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: status === "sending" ? 0.6 : 1 }}
          >
            {status === "sending" ? "Sending…" : "Send reset link"}
          </button>
        </form>
      )}

      <p style={{ marginTop: 20, fontSize: 13 }}>
        <Link href="/login" style={{ color: "#6b7280" }}>← Back to sign in</Link>
      </p>
    </main>
  );
}
