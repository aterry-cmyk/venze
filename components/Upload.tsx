"use client";
import { useState } from "react";
import { browserDb } from "@/lib/supabase/browser";
import { Icon } from "./Icon";
import { useT } from "./I18n";

const MAX = 50 * 1024 * 1024;
/** Uploads one clip or photo to the player's own folder. Returns the storage path. */
export function useUpload(userId: string) {
  const [progress, setProgress] = useState<"idle" | "uploading" | "done">("idle");
  const [error, setError] = useState("");
  async function upload(file: File, folder: string) {
    setError("");
    if (file.size > MAX) { setError("Ese archivo pesa más de 50 MB. Recorta el video e intenta de nuevo."); return null; }
    if (!/^(video\/(mp4|quicktime|webm)|image\/(jpeg|png|webp))$/.test(file.type)) { setError("Usa un video MP4, MOV o WebM, o una foto JPG, PNG o WebP."); return null; }
    setProgress("uploading");
    const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "mp4";
    const path = `${userId}/${folder}/${crypto.randomUUID()}.${ext}`;
    const { error } = await browserDb().storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
    if (error) { setProgress("idle"); setError("No se pudo subir. Revisa tu conexión e intenta de nuevo."); return null; }
    setProgress("done");
    return path;
  }
  return { upload, progress, error };
}

export function FilePick({ accept, onFile, label, capture }: { accept: string; onFile: (f: File) => void; label: string; capture?: boolean }) {
  const t = useT();
  return (
    <label className="card tier pad center" style={{ display: "block", cursor: "pointer", padding: "34px 16px" }}>
      <Icon name="camera" size={36} />
      <div className="b t15 mt8">{label}</div>
      <div className="t12 mut">{t("Hasta 50 MB")}</div>
      <input type="file" accept={accept} capture={capture ? "environment" : undefined} style={{ display: "none" }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
    </label>
  );
}
