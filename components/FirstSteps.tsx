import Link from "@/components/motion/Go";
import { Icon } from "./Icon";
import { getT } from "@/lib/i18n/server";

export type Step = { key: string; label: string; why: string; href: string; done: boolean };

/** The new-player checklist on Play. Each step is read from real data and disappears once everything is done. */
export async function FirstSteps({ steps }: { steps: Step[] }) {
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  const next = steps.find((s) => !s.done)!;
  const t = await getT();
  return (
    <section className="card pad steps paper" aria-label={t("Tus primeros pasos")}>
      <div className="row g8">
        <span className="h steps-title">{t("Tus primeros pasos")}</span><span className="sp" />
        <span className="t13 b acc">{done}/{steps.length}</span>
      </div>
      <div className="prog mt8"><i style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol className="steps-list">
        {steps.map((s) => (
          <li key={s.key} className={s.done ? "done" : s.key === next.key ? "next" : ""}>
            <Link href={s.href} className="steps-row">
              <span className="steps-tick">{s.done ? <Icon name="check" size={16} /> : null}</span>
              <span className="steps-text"><b>{s.label}</b>{s.key === next.key && <small>{s.why}</small>}</span>
              {!s.done && <Icon name="back" size={16} className="steps-go" />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
