import Link from "next/link";
import { db } from "@/lib/supabase/server";
import { getT } from "@/lib/i18n/server";
import { Empty } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { handleScouting, markRewardPaid } from "@/app/actions/staff";
import { CBox, CHead } from "@/components/console/ui";

/** Console: first-game rewards to pay out, and players who asked to be scouted. */
export default async function Rewards() {
  const supabase = await db();
  const t = await getT();
  const [rewards, scouts] = await Promise.all([
    supabase.from("promo_rewards").select("user_id,invites,claimed_at,paid_at,note,profiles!promo_rewards_user_id_fkey(display_name,handle)").order("claimed_at", { ascending: false }).limit(50),
    supabase.from("scouting_requests").select("user_id,created_at,handled_at,profiles!scouting_requests_user_id_fkey(display_name,handle,player_stats(games,level))").order("created_at", { ascending: false }).limit(50),
  ]);
  return (
    <>
      <CHead title={t("Premios y scouting")} sub={t("Premios del primer partido por pagar, y jugadores que pidieron que los vean.")} />
      <div className="cgrid">
        <CBox title={t("Premios del primer partido")}>
      {(rewards.data ?? []).length === 0 ? <Empty prop={false}>{t("Nadie pidió su premio todavía.")}</Empty> : (
        <div className="card list">{rewards.data!.map((r) => (
          <div key={r.user_id} className="li">
            <div className="grow"><div className="b t14">{r.profiles?.display_name} · @{r.profiles?.handle}</div>
              <div className="t12 mut">{t("{n} amigos verificados", { n: r.invites })}{r.paid_at ? ` · ${t("Pagado")}${r.note ? `: ${r.note}` : ""}` : ""}</div></div>
            {!r.paid_at && <Form action={markRewardPaid} className="row g8"><input type="hidden" name="user" value={r.user_id} />
              <input className="input" name="note" placeholder={t("Cómo se pagó")} maxLength={200} style={{ height: 38, width: 130 }} /><Submit small>{t("Pagado")}</Submit></Form>}
          </div>
        ))}</div>
      )}
        </CBox>
        <CBox title={t("Pedidos de scouting")}>
      {(scouts.data ?? []).length === 0 ? <Empty prop={false}>{t("No hay pedidos de scouting.")}</Empty> : (
        <div className="card list">{scouts.data!.map((r) => (
          <div key={r.user_id} className="li">
            <Link href={`/admin/players/${r.user_id}`} className="grow"><div className="b t14">{r.profiles?.display_name} · @{r.profiles?.handle}</div>
              <div className="t12 mut">{t("{n} partidos · nivel {l}", { n: r.profiles?.player_stats?.games ?? 0, l: r.profiles?.player_stats?.level ?? 0 })}{r.handled_at ? ` · ${t("Atendido")}` : ""}</div></Link>
            {!r.handled_at && <Form action={handleScouting}><input type="hidden" name="user" value={r.user_id} /><Submit small kind="sec">{t("Atendido")}</Submit></Form>}
          </div>
        ))}</div>
      )}
        </CBox>
      </div>
    </>
  );
}
