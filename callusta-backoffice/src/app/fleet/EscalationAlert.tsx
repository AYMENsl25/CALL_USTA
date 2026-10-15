"use client";

import { useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

// §23 (docs/callusta-complete-job-workflow.md) — the driver's "notify again"
// button (jobs.fleet_escalated_at) is meant to be louder than the
// ambient "a new request showed up in your list" experience. Honest
// limitation, not glossed over: this only works while this /fleet tab is
// actually open in a browser — there is no real push/SMS/email delivery
// to a fleet manager who isn't looking yet (Expo Push doesn't apply here,
// callusta-backoffice isn't the Expo app; a real "reach them anywhere"
// channel is separate, unbuilt infra). This component is the honest,
// buildable-today version of that: a beep + a visible banner, live,
// for whoever currently has the dashboard open.
//
// A plain WHERE-filtered poll, not Realtime (same reasoning as every
// other poll in this project — no confirmed supabase_realtime publication
// on `jobs`, polling needs zero new infra).

const POLL_MS = 8000;

function beep() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
    // A second, slightly higher pulse right after — reads as more
    // "someone needs you" than a single flat tone.
    setTimeout(() => {
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = "sine";
      osc2.frequency.value = 1100;
      gain2.gain.setValueAtTime(0.15, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start();
      osc2.stop(ctx.currentTime + 0.5);
    }, 250);
  } catch {
    // Browser blocked audio without a prior user gesture, or has no
    // AudioContext at all — the visible banner below still carries the
    // signal either way, so this fails silently rather than throwing.
  }
}

export default function EscalationAlert({ fleetId }: { fleetId: string }) {
  const [escalatedCount, setEscalatedCount] = useState(0);
  const seenRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const supabase = createClient();
    let stopped = false;

    const poll = async () => {
      const { data } = await supabase
        .from("jobs")
        .select("id")
        .eq("fleet_id", fleetId)
        .not("fleet_escalated_at", "is", null)
        .in("status", ["range_pending_fleet_approval", "fleet_approval_pending", "tow_pending_fleet_approval"]);
      if (stopped) return;
      const rows = data ?? [];
      const newlySeen = rows.filter((r) => !seenRef.current.has(r.id));
      if (newlySeen.length > 0) beep();
      seenRef.current = new Set(rows.map((r) => r.id));
      setEscalatedCount(rows.length);
    };

    poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [fleetId]);

  if (escalatedCount === 0) return null;

  return (
    <div
      style={{
        background: "#fef2f2",
        border: "1px solid #fecaca",
        color: "#b91c1c",
        borderRadius: 8,
        padding: "10px 14px",
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      {escalatedCount === 1
        ? "1 request has been waiting a while — a driver asked for another look."
        : `${escalatedCount} requests have been waiting a while — drivers asked for another look.`}
    </div>
  );
}
