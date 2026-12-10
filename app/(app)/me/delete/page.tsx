import { requireMe } from "@/lib/me";
import { Top } from "@/components/ui";
import { Form, Submit } from "@/components/Form";
import { Screen } from "@/components/motion/Screen";
import { deleteAccount } from "@/app/actions/account";
import { getT } from "@/lib/i18n/server";

/** Delete your account: what goes, what stays, one confirmation. */
export default async function DeleteAccount() {
  await requireMe();
  const t = await getT();
  return (
    <Screen>
      <Top title={t("Eliminar cuenta")} back="/me" plain />
      <div className="card pad stack mt12">
        <p className="t15 b">{t("Esto no se puede deshacer.")}</p>
        <ul className="t14 mut lh155" style={{ paddingLeft: 18 }}>
          <li>{t("Se borran tu perfil, tus fotos y videos, tus puntos, tus mensajes y a quién sigues.")}</li>
          <li>{t("Los partidos que organizaste y nadie jugó se cancelan, y avisamos a los jugadores.")}</li>
          <li>{t("Si eres capitán, el jugador más antiguo de tu equipo pasa a ser capitán.")}</li>
          <li>{t("Los resultados de partidos ya jugados se quedan, sin tu nombre.")}</li>
        </ul>
      </div>
      <Form action={deleteAccount} className="stack mt16">
        <label className="row g8 t14"><input type="checkbox" name="sure" value="1" className="check" required /> {t("Entiendo que esto no se puede deshacer.")}</label>
        <Submit kind="danger" pending={t("Eliminando…")}>{t("Eliminar mi cuenta")}</Submit>
      </Form>
    </Screen>
  );
}
