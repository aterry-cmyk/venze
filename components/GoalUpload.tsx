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
      {!file ? <FilePick accept="video/*" capture label="Record or pick the video" onFile={setFile} /> : (
        <div className="card pad row g8"><span className="b t14 ell" style={{ flex: 1 }}>{file.name}</span><button className="chip" onClick={() => setFile(null)}>Change</button></div>
      )}
      {(error || err) && <p className="err">{error || err}</p>}
      <button className="btn pri" onClick={send} disabled={!file || progress === "uploading"}>{progress === "uploading" ? "Uploading…" : "Send for review"}</button>
    </div>
  );
}
