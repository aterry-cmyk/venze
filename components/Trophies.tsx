import { ACHIEVEMENTS, MEDALS, metalOf, type Cabinet, type Metal } from "@/lib/trophies";
import { getT } from "@/lib/i18n/server";

const METAL: Record<Metal | "cup", [string, string, string]> = {
  cup: ["#FFE89A", "#F5C542", "#9C6B00"],
  elite: ["#F4FFB8", "#D6FF29", "#6E8A00"],
  diamond: ["#E6FBFF", "#7FE3FF", "#1F7FA8"],
  gold: ["#FFE89A", "#F5C542", "#9C6B00"],
  silver: ["#FFFFFF", "#C9CED6", "#6B717B"],
  bronze: ["#FFD3A8", "#D98A4A", "#7A3E12"],
};

function Cup({ id, dim }: { id: string; dim?: boolean }) {
  const [a, b, c] = METAL.cup;
  return (
    <svg viewBox="0 0 64 64" className={`tro-art${dim ? " dim" : ""}`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".5" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs>
      <path d="M18 10h28v10c0 9-6 16-14 16s-14-7-14-16z" fill={`url(#${id})`} />
      <path d="M18 14H9c0 8 4 12 10 13M46 14h9c0 8-4 12-10 13" fill="none" stroke={`url(#${id})`} strokeWidth="4" strokeLinecap="round" />
      <path d="M28 36h8v8h-8z" fill={c} />
      <path d="M20 46h24l3 8H17z" fill={`url(#${id})`} />
      <path d="M23 13c1 7 3 12 7 15" stroke="#fff" strokeOpacity=".55" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Medal({ id, metal, dim }: { id: string; metal: Metal; dim?: boolean }) {
  const [a, b, c] = METAL[metal];
  return (
    <svg viewBox="0 0 64 64" className={`tro-art${dim ? " dim" : ""}`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient></defs>
      <path d="M20 2h10l6 22h-10zM44 2H34l-6 22h10z" fill={metal === "elite" ? "#050608" : "#1B1E25"} stroke={b} strokeWidth="1.5" />
      <circle cx="32" cy="40" r="19" fill={`url(#${id})`} />
      <circle cx="32" cy="40" r="13.5" fill="none" stroke={c} strokeOpacity=".7" strokeWidth="2" />
      <path d="M32 31l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L32 45.3l-5.6 2.9 1.1-6.2-4.5-4.4 6.2-.9z" fill={c} fillOpacity=".85" />
      <path d="M20 34a14 14 0 0 1 9-9" stroke="#fff" strokeOpacity=".6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

function Badge({ id, mark, dim }: { id: string; mark: string; dim?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={`tro-art${dim ? " dim" : ""}`} aria-hidden>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ECFF8F" /><stop offset=".6" stopColor="#D6FF29" /><stop offset="1" stopColor="#7E9A00" /></linearGradient></defs>
      <path d="M32 4l24 14v28L32 60 8 46V18z" fill={`url(#${id})`} />
      <path d="M32 10l19 11v22L32 54 13 43V21z" fill="#050608" />
      <text x="32" y="37" textAnchor="middle" fontSize={mark.length > 2 ? 13 : 17} fontWeight="900" fill="#D6FF29" fontFamily="inherit">{mark}</text>
    </svg>
  );
}

/** The cabinet, 8 Ball Pool style: shelves of cups, season medals and achievements. Locked ones show their progress. */
export async function Trophies({ cab, stats, uid }: { cab: Cabinet; stats: { games: number; wins: number; mvps: number }; uid: string }) {
  const t = await getT();
  const have = { ...stats, organized: cab.organized, streaks: cab.streaks };
  const done = ACHIEVEMENTS.filter((a) => cab.earned.has(a.code)).length;
  return (
    <div className="tro">
      <div className="tro-sum">
        <div><b>{cab.cups.length}</b><small>{t("Copas")}</small></div>
        <div><b>{cab.medals.length}</b><small>{t("Medallas")}</small></div>
        <div><b>{done}/{ACHIEVEMENTS.length}</b><small>{t("Logros")}</small></div>
      </div>

      <div className="sec">{t("Copas")}</div>
      <div className="tro-shelf">
        {cab.cups.length === 0 ? (
          <div className="tro-it locked"><Cup id={`cup-${uid}-x`} dim /><b>{t("Tu primera copa")}</b><small>{t("Gana un torneo o termina Top 3 de tu distrito en una temporada.")}</small></div>
        ) : cab.cups.map((c) => (
          <div key={c.id} className="tro-it"><Cup id={`cup-${uid}-${c.id}`} /><b className="ell2">{t(c.title)}</b><small>{c.detail ? t(c.detail) : new Date(c.earned_at).getFullYear()}</small></div>
        ))}
      </div>

      <div className="sec">{t("Medallas de temporada")}</div>
      <div className="tro-shelf">
        {cab.medals.map((m) => (
          <div key={m.id} className="tro-it"><Medal id={`med-${uid}-${m.id}`} metal={metalOf(m.title)} /><b className="ell2">{t(m.title)}</b></div>
        ))}
        {cab.medals.length === 0 && MEDALS.map((m) => (
          <div key={m.metal} className="tro-it locked"><Medal id={`med-${uid}-${m.metal}`} metal={m.metal} dim /><b>{t(m.name)}</b><small>{t(m.need)}</small></div>
        ))}
      </div>
      {cab.medals.length === 0 && <p className="t12 mut">{t("Al cierre de cada temporada de dos meses recibes la medalla de los XP que sumaste en ella.")}</p>}

      <div className="sec">{t("Logros")}</div>
      <div className="tro-grid">
        {ACHIEVEMENTS.map((a) => {
          const got = cab.earned.has(a.code), n = Math.min(have[a.stat], a.goal);
          return (
            <div key={a.code} className={`tro-it${got ? "" : " locked"}`}>
              <Badge id={`ach-${uid}-${a.code.replace(/\W/g, "")}`} mark={a.mark} dim={!got} />
              <b className="ell2">{t(a.title)}</b>
              {got ? <small className="acc">{t("Logrado")}</small> : <><span className="tro-bar"><i style={{ width: `${Math.max(4, (n / a.goal) * 100)}%` }} /></span><small>{n}/{a.goal}</small></>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
