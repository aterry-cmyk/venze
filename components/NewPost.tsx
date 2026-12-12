"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createPost } from "@/app/actions/moderated";
import { videoFrames } from "@/lib/video-frames";
import { FilePick, useUpload } from "./Upload";
import { useT } from "./I18n";
import { BusyLabel } from "./Form";

type Game = { id: string; label: string; court_id: string };

/** Upload a clip. A goal counts on your profile only with video from a game you checked in to. */
export function NewPost({ userId, minor, courts, games, goal: startGoal }: { userId: string; minor: boolean; courts: { id: string; name: string }[]; games: Game[]; goal?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [court, setCourt] = useState("");
  const [goal, setGoal] = useState(!!startGoal && games.length > 0);
  const [game, setGame] = useState(games[0]?.id ?? "");
  const [crewOnly, setCrewOnly] = useState(minor);
  const [err, setErr] = useState("");
  const [checking, setChecking] = useState(false);
  const [held, setHeld] = useState("");
  const { upload, progress, error } = useUpload(userId);
  const router = useRouter();
  const t = useT();
  const isVideo = !!file?.type.startsWith("video");

  async function post() {
    if (!file) return;
    if (goal && (!isVideo || !game)) { setErr(t("Un gol necesita video y el partido donde lo hiciste.")); return; }
    setErr("");
    // a few frames from the video, so the moderator can look at it (photos are read on the server)
    const frames = isVideo ? await videoFrames(file) : [];
    const path = await upload(file, "posts");
    if (!path) return;
    const g = games.find((x) => x.id === game);
    setChecking(true);
    const r = await createPost({
      mediaPath: path, kind: isVideo ? "video" : "image", caption, courtId: goal ? g?.court_id ?? null : court || null,
      crewOnly, gameId: goal ? game : null, isGoal: goal, frames,
    }).catch(() => ({ ok: false as const, error: "No se pudo publicar. Inténtalo de nuevo." }));
    setChecking(false);
    if (!r.ok) { setErr(t(r.error)); return; }
    if (r.held) { setHeld(t(r.message ?? "")); return; }
    router.push("/feed");
    router.refresh();
  }

  return (
    <div className="stack">
      {!file ? <FilePick accept="video/*,image/*" label={t("Elige un video o foto")} onFile={(f) => { setFile(f); setPreview(URL.createObjectURL(f)); }} /> : (
        <div className="card" style={{ overflow: "hidden", aspectRatio: "9/12", position: "relative" }}>
          {isVideo ? <video src={preview} controls playsInline className="cover" /> : <img src={preview} alt="" className="cover" />}
          <button className="chip" style={{ position: "absolute", top: 10, right: 10 }} onClick={() => { setFile(null); setPreview(""); }}>{t("Cambiar")}</button>
        </div>
      )}
      <label className="row g8 t15 b"><input type="checkbox" checked={goal} disabled={games.length === 0} onChange={(e) => setGoal(e.target.checked)} className="check" /> {t("Es un gol mío")}</label>
      {games.length === 0 && <p className="t12 mut">{t("Para que un gol cuente en tu perfil, tiene que ser de un partido donde hiciste check-in.")}</p>}
      {goal && (
        <div className="field"><label htmlFor="game">{t("¿En qué partido?")}</label>
          <select id="game" className="input" value={game} onChange={(e) => setGame(e.target.value)}>
            {games.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
          </select></div>
      )}
      <div className="field"><label htmlFor="cap">{t("Texto")}</label><textarea id="cap" className="input" maxLength={300} value={caption} onChange={(e) => setCaption(e.target.value)} placeholder={t("Golazo de chalaca en el partido del viernes")} /></div>
      {!goal && (
        <div className="field"><label htmlFor="court">{t("Cancha (opcional)")}</label>
          <select id="court" className="input" value={court} onChange={(e) => setCourt(e.target.value)}>
            <option value="">{t("Ninguna")}</option>{courts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select></div>
      )}
      <label className="row g8 t15 b"><input type="checkbox" checked={crewOnly} disabled={minor} onChange={(e) => setCrewOnly(e.target.checked)} className="check" />
        {t("Solo lo ve mi equipo")}{minor ? ` ${t("(siempre para menores de 16)")}` : ""}</label>
      <p className="t12 mut">{t("Sube solo videos de personas que aceptaron ser grabadas.")}</p>
      {(error || err) && <p className="err">{t(error || err)}</p>}
      {held ? (
        <div className="card pad stack"><p className="t15 b">{held}</p><button className="btn sec" onClick={() => router.push("/feed")}>{t("Volver al feed")}</button></div>
      ) : (
        <button className="btn pri" onClick={post} disabled={!file || progress === "uploading" || checking} aria-busy={progress === "uploading" || checking || undefined}>
          <BusyLabel busy={progress === "uploading" || checking} text={checking ? t("Revisando…") : t("Subiendo…")}>{t("Publicar")}</BusyLabel></button>
      )}
    </div>
  );
}
