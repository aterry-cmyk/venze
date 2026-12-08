"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { friendly } from "@/lib/errors";
import { FilePick, useUpload } from "./Upload";

export function NewPost({ userId, minor, courts }: { userId: string; minor: boolean; courts: { id: string; name: string }[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [court, setCourt] = useState("");
  const [crewOnly, setCrewOnly] = useState(minor);
  const [err, setErr] = useState("");
  const { upload, progress, error } = useUpload(userId);
  const router = useRouter();

  async function post() {
    if (!file) return;
    const path = await upload(file, "posts");
    if (!path) return;
    const { error } = await browserDb().from("posts").insert({
      user_id: userId, media_path: path, media_kind: file.type.startsWith("video") ? "video" : "image",
      caption: caption.trim() || null, court_id: court || null, crew_only: crewOnly,
    });
    if (error) { setErr(friendly(error, "Couldn't post. Try again.")); return; }
    router.push("/feed");
    router.refresh();
  }

  return (
    <div className="stack">
      {!file ? <FilePick accept="video/*,image/*" label="Pick a clip or photo" onFile={(f) => { setFile(f); setPreview(URL.createObjectURL(f)); }} /> : (
        <div className="card" style={{ overflow: "hidden", aspectRatio: "9/12", position: "relative" }}>
          {file.type.startsWith("video") ? <video src={preview} controls playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} /> :
            <img src={preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          <button className="chip" style={{ position: "absolute", top: 10, right: 10 }} onClick={() => { setFile(null); setPreview(""); }}>Change</button>
        </div>
      )}
      <div className="field"><label htmlFor="cap">Caption</label><textarea id="cap" className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Friday nights hit different" /></div>
      <div className="field"><label htmlFor="court">Court (optional)</label>
        <select id="court" className="input" value={court} onChange={(e) => setCourt(e.target.value)}>
          <option value="">No court</option>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></div>
      <label className="row g8 t15 b"><input type="checkbox" checked={crewOnly} disabled={minor} onChange={(e) => setCrewOnly(e.target.checked)} style={{ accentColor: "var(--a)", width: 18, height: 18 }} />
        Only my crew can see this{minor ? " (always on under 16)" : ""}</label>
      <p className="t12 mut">Only post people who agreed to be filmed.</p>
      {(error || err) && <p className="err">{error || err}</p>}
      <button className="btn pri" onClick={post} disabled={!file || progress === "uploading"}>{progress === "uploading" ? "Uploading…" : "Post"}</button>
    </div>
  );
}
