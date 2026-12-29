import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Form, Submit } from "@/components/Form";
import { postEmbed } from "@/app/actions/staff";
import { CBox, CHead, ago } from "@/components/console/ui";

/** Console: put TikTok or YouTube videos in the feed, and see the latest ones. */
export default async function Feed() {
  const supabase = await db();
  const t = await getT();
  const posts = await supabase.from("posts").select("id,caption,embed_kind,embed_author,created_at,hidden,views").not("embed_kind", "is", null).order("created_at", { ascending: false }).limit(30);
  return (
    <>
      <CHead title={t("Videos del feed")} sub={t("Videos oficiales de ligas, clubes y creadores, con el reproductor de TikTok, YouTube, Instagram o Facebook.")} />
      <div className="cgrid">
        <CBox title={t("Publicar un video")}>
      <Form action={postEmbed} className="stack">
        <p className="t13 mut">{t("Pega el enlace de un video de TikTok, YouTube, Instagram o Facebook (de jugadores, creadores o cuentas oficiales). Se reproduce con el reproductor oficial; no se descarga nada.")}</p>
        <div className="field"><label htmlFor="em-url">{t("Enlace")}</label><input className="input" id="em-url" name="url" type="url" placeholder={t("https://www.tiktok.com/@usuario/video/...")} required /></div>
        <div className="grid2">
          <div className="field"><label htmlFor="em-author">{t("Autor (opcional)")}</label><input className="input" id="em-author" name="author" maxLength={60} placeholder={t("@creador o canal")} /></div>
          <div className="field"><label htmlFor="em-cap">{t("Texto")}</label><input className="input" id="em-cap" name="caption" maxLength={300} placeholder={t("Golazo de la fecha")} /></div>
        </div>
        <Submit pending={t("Publicando…")}>{t("Publicar en el feed")}</Submit>
      </Form>
        </CBox>
        <CBox title={t("Publicados por el equipo")}>
          {(posts.data ?? []).length === 0 ? <p className="t14 mut">{t("Todavía no hay videos del equipo.")}</p> : (
            <div className="ctable-wrap"><table className="ctable"><tbody>
              {posts.data!.map((p) => (
                <tr key={p.id}>
                  <td><span className="tag">{{ tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", facebook: "Facebook" }[p.embed_kind ?? ""] ?? p.embed_kind}</span></td>
                  <td><Link href={`/p/${p.id}`}>{p.caption || p.embed_author || t("Sin texto")}</Link>{p.hidden ? <span className="tag bad" style={{ marginLeft: 6 }}>{t("oculto")}</span> : null}</td>
                  <td className="num">{t("{n} vistas", { n: p.views ?? 0 })}</td>
                  <td className="num mut">{ago(p.created_at, t)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </CBox>
      </div>
    </>
  );
}
