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
    if (!navigator.geolocation) return setMsg({ t: "Este celular no puede compartir su ubicación." });
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { data, error } = await browserDb().rpc("check_in", { p_game: game, p_lat: pos.coords.latitude, p_lng: pos.coords.longitude });
        setBusy(false);
        if (error) return setMsg({ t: friendly(error) });
        setMsg({ t: `Check-in listo · a ${data} m de la cancha`, ok: true });
        router.refresh();
      },
      () => { setBusy(false); setMsg({ t: "Permite la ubicación para hacer check-in. Se usa una sola vez, ahora." }); },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }
  return (
    <div className="stack">
      <button className="btn pri" onClick={go} disabled={busy}>{busy ? "Verificando…" : "Hacer check-in en la cancha"}</button>
      {msg && <p className={msg.ok ? "okmsg" : "err"}>{msg.t}</p>}
    </div>
  );
}
