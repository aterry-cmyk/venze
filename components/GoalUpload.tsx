"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { friendly } from "@/lib/errors";
import { FilePick, useUpload } from "./Upload";

/** Film or pick the attempt, upload it, send it for review by 3 verified players. */
export function GoalUpload({ userId, goal }: { userId: string; goal: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [err, setErr] = useState("");
  const { upload, progress, error } = useUpload(userId);
  const router = useRouter();
  async function send() {
    if (!file) return;
    const path = await upload(file, "goals");
    if (!path) return;
    const { error } = await browserDb().rpc("submit_goal", { p_goal: goal, p_video_path: path });
    if (error) { setErr(friendly(error)); await browserDb().storage.from("media").remove([path]); return; }
    router.push("/goals?sent=1");
    router.refresh();
  }
  return (
    <div className="stack">
      {!file ? <FilePick accept="video/*" capture label="Graba o elige el video" onFile={setFile} /> : (
        <div className="card pad row g8"><span className="b t14 ell grow">{file.name}</span><button className="chip" onClick={() => setFile(null)}>Cambiar</button></div>
      )}
      {(error || err) && <p className="err">{error || err}</p>}
      <button className="btn pri" onClick={send} disabled={!file || progress === "uploading"}>{progress === "uploading" ? "Subiendo…" : "Enviar a revisión"}</button>
    </div>
  );
}
