"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { friendly } from "@/lib/errors";
import { FilePick, useUpload } from "./Upload";

type Game = { id: string; label: string; court_id: string };

/** Upload a clip. A goal counts on your profile only with video from a pichanga you checked in to. */
export function NewPost({ userId, minor, courts, games, goal: startGoal }: { userId: string; minor: boolean; courts: { id: string; name: string }[]; games: Game[]; goal?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [court, setCourt] = useState("");
  const [goal, setGoal] = useState(!!startGoal && games.length > 0);
  const [game, setGame] = useState(games[0]?.id ?? "");
  const [crewOnly, setCrewOnly] = useState(minor);
  const [err, setErr] = useState("");
  const { upload, progress, error } = useUpload(userId);
  const router = useRouter();
  const isVideo = !!file?.type.startsWith("video");

  async function post() {
    if (!file) return;
    if (goal && (!isVideo || !game)) { setErr("Un gol necesita video y el partido donde lo hiciste."); return; }
    const path = await upload(file, "posts");
    if (!path) return;
    const g = games.find((x) => x.id === game);
    const { error } = await browserDb().from("posts").insert({
      user_id: userId, media_path: path, media_kind: isVideo ? "video" : "image",
      caption: caption.trim() || null, court_id: goal ? g?.court_id ?? null : court || null, crew_only: crewOnly,
      game_id: goal ? game : null, is_goal: goal,
    });
    if (error) { setErr(friendly(error, "No se pudo publicar. Inténtalo de nuevo.")); return; }
    router.push("/feed");
    router.refresh();
  }

  return (
    <div className="stack">
      {!file ? <FilePick accept="video/*,image/*" label="Elige un video o foto" onFile={(f) => { setFile(f); setPreview(URL.createObjectURL(f)); }} /> : (
        <div className="card" style={{ overflow: "hidden", aspectRatio: "9/12", position: "relative" }}>
          {isVideo ? <video src={preview} controls playsInline className="cover" /> : <img src={preview} alt="" className="cover" />}
          <button className="chip" style={{ position: "absolute", top: 10, right: 10 }} onClick={() => { setFile(null); setPreview(""); }}>Cambiar</button>
        </div>
      )}
      <label className="row g8 t15 b"><input type="checkbox" checked={goal} disabled={games.length === 0} onChange={(e) => setGoal(e.target.checked)} className="check" /> Es un gol mío</label>
      {games.length === 0 && <p className="t12 mut">Para que un gol cuente en tu perfil, tiene que ser de una pichanga donde hiciste check-in.</p>}
      {goal && (
        <div className="field"><label htmlFor="game">¿En qué partido?</label>
          <select id="game" className="input" value={game} onChange={(e) => setGame(e.target.value)}>
            {games.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select></div>
      )}
      <div className="field"><label htmlFor="cap">Texto</label><textarea id="cap" className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Golazo de chalaca en la pichanga del viernes" /></div>
      {!goal && (
        <div className="field"><label htmlFor="court">Cancha (opcional)</label>
          <select id="court" className="input" value={court} onChange={(e) => setCourt(e.target.value)}>
            <option value="">Ninguna</option>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></div>
      )}
      <label className="row g8 t15 b"><input type="checkbox" checked={crewOnly} disabled={minor} onChange={(e) => setCrewOnly(e.target.checked)} className="check" />
        Solo lo ve mi equipo{minor ? " (siempre para menores de 16)" : ""}</label>
      <p className="t12 mut">Sube solo a personas que aceptaron ser grabadas.</p>
      {(error || err) && <p className="err">{error || err}</p>}
      <button className="btn pri" onClick={post} disabled={!file || progress === "uploading"}>{progress === "uploading" ? "Subiendo…" : "Publicar"}</button>
    </div>
  );
}
