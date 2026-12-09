"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { useUpload } from "./Upload";

/** Your card photo: uploaded to your own folder, saved on your profile. */
export function AvatarUpload({ userId, has }: { userId: string; has: boolean }) {
  const { upload, progress, error } = useUpload(userId);
  const [err, setErr] = useState("");
  const router = useRouter();
  async function pick(f: File) {
    if (!f.type.startsWith("image/")) { setErr("Elige una foto (JPG, PNG o WebP)."); return; }
    const path = await upload(f, "avatar");
    if (!path) return;
    const { error } = await browserDb().from("profiles").update({ avatar_path: path }).eq("id", userId);
    if (error) { setErr("No se pudo guardar tu foto."); return; }
    router.refresh();
  }
  return (
    <div className="field">
      <label>Foto de tu tarjeta</label>
      <label className="btn sec">
        {progress === "uploading" ? "Subiendo…" : has ? "Cambiar foto" : "Agregar tu foto"}
        <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void pick(f); }} />
      </label>
      <span className="t12 mut2">Sale en tu tarjeta de jugador. Usa una foto tuya, no de otra persona.</span>
      {(error || err) && <p className="err">{error || err}</p>}
    </div>
  );
}
