"use client";

import { useActionState } from "react";
import { createFleet } from "./actions";

const inputStyle = {
  display: "block",
  width: "100%",
  marginTop: 4,
  padding: "8px 10px",
  border: "1px solid #d1d5db",
  borderRadius: 8,
} as const;

type PaymentMethod = { id: string; name: string };

export function CreateFleetForm({ paymentMethods }: { paymentMethods: PaymentMethod[] }) {
  const [state, formAction, pending] = useActionState<{ error: string | null }, FormData>(
    createFleet,
    { error: null }
  );

  return (
    <form action={formAction} style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 420 }}>
      <label style={{ fontSize: 12, fontWeight: 600 }}>
        Company name
        <input name="name" required style={inputStyle} />
      </label>
      <label style={{ fontSize: 12, fontWeight: 600 }}>
        MC/DOT number
        <input name="mc_dot_number" style={inputStyle} />
      </label>
      <label style={{ fontSize: 12, fontWeight: 600 }}>
        Billing contact name
        <input name="billing_contact_name" required style={inputStyle} />
      </label>
      <label style={{ fontSize: 12, fontWeight: 600 }}>
        Billing contact email
        <input name="billing_contact_email" type="email" required style={inputStyle} />
      </label>
      <label style={{ fontSize: 12, fontWeight: 600 }}>
        Payment method
        <select name="payment_method_id" required defaultValue="" style={inputStyle}>
          <option value="" disabled>
            Select the method you&apos;ll use to pay Call Usta
          </option>
          {paymentMethods.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      </label>
      <p style={{ color: "#9ca3af", fontSize: 12 }}>
        We ask upfront so we both know it&apos;s supported before any job needs paying for.
      </p>

      {state.error && <p style={{ color: "#b91c1c", fontSize: 13 }}>{state.error}</p>}

      <button
        type="submit"
        disabled={pending}
        style={{ marginTop: 8, padding: "10px 14px", borderRadius: 8, border: "none", background: "#d6531c", color: "#fff", fontWeight: 600, cursor: "pointer", opacity: pending ? 0.6 : 1 }}
      >
        {pending ? "Creating…" : "Create fleet"}
      </button>
    </form>
  );
}
