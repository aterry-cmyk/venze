"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { friendly } from "@/lib/errors";

/** Sends the phone's position once; the database keeps only the distance to the court. */
export function CheckIn({ game }: { game: string }) {
  const [msg, setMsg] = useState<{ t: string; ok?: boolean }>();
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  function go() {
    if (!navigator.geolocation) return setMsg({ t: "This phone can't share its location." });
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { data, error } = await browserDb().rpc("check_in", { p_game: game, p_lat: pos.coords.latitude, p_lng: pos.coords.longitude });
        setBusy(false);
        if (error) return setMsg({ t: friendly(error) });
        setMsg({ t: `Checked in · ${data} m from the court`, ok: true });
        router.refresh();
      },
      () => { setBusy(false); setMsg({ t: "Allow location to check in. It's only used once, right now." }); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  return (
    <div className="stack">
      <button className="btn pri" onClick={go} disabled={busy}>{busy ? "Checking…" : "Check in at the court"}</button>
      {msg && <p className={msg.ok ? "okmsg" : "err"}>{msg.t}</p>}
    </div>
  );
}
