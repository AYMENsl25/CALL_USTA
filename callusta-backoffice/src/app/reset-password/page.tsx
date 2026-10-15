"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Reached from the emailed reset link. @supabase/ssr's browser client
// detects the recovery session from the URL fragment on load automatically
// (detectSessionInUrl, on by default) — proxy.ts's server-side gate never
// sees that session (the fragment never reaches the server), which is why
// "/reset-password" has to stay in middleware.ts's PUBLIC_PATHS: without
// that, an unauthenticated-looking request would get redirected to /login
// before this page's client JS ever runs to pick the session up.
export default function ResetPasswordPage() {
  const router = useRouter();
  const supabase = createClient();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setReady(true);
    });
    // Covers the case where the recovery session was already established
    // (e.g. a fast page load) before the listener above attached.
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    setStatus("saving");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError(error.message);
      setStatus("error");
      return;
    }
    router.push("/login");
  };

  if (!ready) {
    return (
      <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
        <p style={{ color: "#6b7280", fontSize: 14 }}>
          Open this page from the link in your password-reset email.
        </p>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 360, margin: "80px auto", padding: "0 20px" }}>
      <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 4 }}>Set a new password</h1>

      <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 20 }}>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          New password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
          />
        </label>
        <label style={{ fontSize: 12, fontWeight: 600 }}>
          Confirm new password
          <input
            type="password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            style={{ display: "block", width: "100%", marginTop: 4, padding: "8px 10px", border: "1px solid #d1d5db", borderRadius: 8 }}
          />
        </label>

        {error && <p style={{ color: "#b91c1c", fontSize: 13 }}>{error}</p>}

        <button
          type="submit"
          disabled={status === "saving"}
          style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "none", background: "#d6531c", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: status === "saving" ? 0.6 : 1 }}
        >
          {status === "saving" ? "Saving…" : "Save new password"}
        </button>
      </form>
    </main>
  );
}
