import Link from "@/components/motion/Go";
import { notFound } from "next/navigation";
import { requireMe } from "@/lib/me";
import { db } from "@/lib/supabase/server";
import { loadFeed } from "@/lib/feed";
import { Avatar, Lvl, Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { ago } from "@/lib/format";
import { comment, deletePost, report } from "@/app/actions/social";
import { Screen } from "@/components/motion/Screen";
import { must } from "@/lib/must";
import { embedSrc } from "@/lib/embeds";
import { getLang } from "@/lib/i18n/server";
import { translator } from "@/lib/i18n";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe();
  const supabase = await db();
  const lang = await getLang(), t = translator(lang);
  const [p] = await loadFeed(supabase, me.id, { postId: id, limit: 1 });
  if (!p) notFound();
  const { data: comments } = must(await supabase.from("comments").select("id,body,created_at,user_id,profiles(display_name,handle)").eq("post_id", id).order("created_at").limit(200), "comments");
  return (
    <Screen>
      <Top title={t("VIDEO")} back="/feed" />
      <div className="card clip">
        {p.kind === "tiktok" || p.kind === "youtube" || p.kind === "instagram" || p.kind === "facebook" ? <iframe src={embedSrc({ kind: p.kind, id: p.embedId ?? "" })} title={p.caption ?? t("Video")} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen style={{ width: "100%", aspectRatio: "9/16", maxHeight: "70dvh", border: 0, background: "#000" }} />
          : p.kind === "video" ? <video src={p.url} controls playsInline loop style={{ width: "100%", maxHeight: "70dvh", background: "#000" }} /> : <img src={p.url} alt="" style={{ width: "100%" }} />}
        <div className="pad">
          <div className="row g8"><Link href={`/u/${p.user.handle}`} className="b">@{p.user.handle}</Link><Lvl tier={p.user.tier} level={p.user.level} /><span className="sp" /><span className="t12 mut2">{ago(p.created_at, lang)}</span></div>
          {p.caption && <p className="t14 mt8">{p.caption}</p>}
          <div className="t13 mut mt8">{t("{n} me gusta", { n: p.likes })}{p.goal ? ` · ⚽ ${t("gol en video")}` : ""}{p.court ? ` · ${p.court}` : ""}</div>
        </div>
      </div>
      <div className="sec">{t("Comentarios")}</div>
      <div className="card list">
        {(comments ?? []).map((c) => (
          <div key={c.id} className="li top-align">
            <Avatar name={c.profiles?.display_name ?? t("Jugador")} size={32} />
            <div className="grow"><span className="b t14">{c.profiles?.display_name ?? t("Jugador")}</span> <span className="t12 mut2">{ago(c.created_at, lang)}</span><div className="t14">{c.body}</div></div>
          </div>
        ))}
        {(comments ?? []).length === 0 && <div className="li t13 mut">{t("Aún no hay comentarios.")}</div>}
      </div>
      <Form action={comment} className="row g8 mt12"><input type="hidden" name="post" value={id} /><input className="input" name="body" maxLength={300} placeholder={t("Escribe un comentario")} required /><Submit small>{t("Enviar")}</Submit></Form>
      <div className="mt24">
        {p.mine ? (
          <Form action={deletePost} confirm="¿Borrar este video?"><input type="hidden" name="post" value={id} /><Submit kind="danger" small>{t("Borrar video")}</Submit></Form>
        ) : (
          <details className="card pad"><summary className="t14 b">{t("Reportar este video")}</summary>
            <Form action={report} className="stack mt12"><input type="hidden" name="post" value={id} />
              <select className="input" name="reason" defaultValue="Inapropiado">{["Inapropiado", "Grabaron a alguien sin permiso", "Odio o acoso", "Spam", "Gol falso"].map((r) => <option key={r} value={r}>{t(r)}</option>)}</select>
              <Submit kind="sec">{t("Enviar reporte")}</Submit></Form>
          </details>
        )}
      </div>
    </Screen>
  );
}
