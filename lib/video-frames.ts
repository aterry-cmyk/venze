/** A few still frames from a video file, taken in the browser before upload, so the moderator can look at the video. */
export async function videoFrames(file: File, count = 3, width = 512): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
  const wait = (ev: string) => new Promise<void>((ok, bad) => {
    const t = setTimeout(() => bad(new Error("timeout")), 8000);
    v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true });
    v.addEventListener("error", () => { clearTimeout(t); bad(new Error("video error")); }, { once: true });
  });
  try {
    await wait("loadedmetadata");
    const d = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1;
    const h = Math.round((width * (v.videoHeight || 16)) / (v.videoWidth || 9));
    const c = document.createElement("canvas"); c.width = width; c.height = h;
    const g = c.getContext("2d");
    if (!g) return [];
    const out: string[] = [];
    for (let i = 0; i < count; i++) {
      v.currentTime = Math.min(d - 0.05, (d * (i + 0.5)) / count);
      await wait("seeked");
      g.drawImage(v, 0, 0, width, h);
      out.push(c.toDataURL("image/jpeg", 0.7));
    }
    return out;
  } catch {
    return [];
  } finally {
    URL.revokeObjectURL(url);
  }
}
