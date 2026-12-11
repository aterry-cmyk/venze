import { Icon } from "./Icon";
import { getT } from "@/lib/i18n/server";

/** "Tu rendimiento": points per week as a glowing line, with the change against the weeks before. */
export async function Performance({ per, recent, change }: { per: number[]; recent: number; change: number | null }) {
  const t = await getT();
  const W = 300, H = 86, pad = 8;
  const max = Math.max(...per, 1);
  const pts = per.map((v, i) => [pad + (i * (W - pad * 2)) / Math.max(per.length - 1, 1), H - pad - (v / max) * (H - pad * 2)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H} L${pts[0][0].toFixed(1)} ${H} Z`;
  const up = change == null ? recent > 0 : change >= 0;
  return (
    <div className="card perf">
      <div className="row">
        <span className="perf-t">{t("Tu rendimiento")}</span><span className="sp" />
        {change != null ? <b className={`perf-c${up ? "" : " down"}`}><Icon name="arrow" size={18} className={up ? "rot-up" : "rot-down"} />{change > 0 ? "+" : ""}{change}%</b>
          : recent > 0 ? <b className="perf-c"><Icon name="arrow" size={18} className="rot-up" />+{recent} {t("pts")}</b> : null}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="perf-g" preserveAspectRatio="none" aria-hidden>
        <defs><linearGradient id="perf-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--a)" stopOpacity=".28" /><stop offset="1" stopColor="var(--a)" stopOpacity="0" /></linearGradient></defs>
        <path d={area} fill="url(#perf-fill)" />
        <path d={line} className="perf-line" />
        {pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === pts.length - 1 ? 3.6 : 2.2} className={i === pts.length - 1 ? "perf-last" : "perf-dot"} />)}
      </svg>
      <div className="t12 mut">{recent > 0 ? t("Puntos por semana, últimas 8 semanas") : t("Juega y sube videos para ver tu rendimiento aquí.")}</div>
    </div>
  );
}
