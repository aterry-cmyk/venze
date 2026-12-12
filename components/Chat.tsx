"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { browserDb } from "@/lib/supabase/browser";
import { friendly } from "@/lib/errors";
import { Icon } from "./Icon";
import { useT } from "./I18n";

type Msg = { id: number; user_id: string; body: string; created_at: string };

/** Live chat for a crew or a game. The database decides who can read and write. */
export function Chat({ crewId, gameId, me, initial, names, bar = true }: {
  crewId?: string; gameId?: string; me: string; initial: Msg[]; names: Record<string, string>; bar?: boolean;
}) {
  const [msgs, setMsgs] = useState(initial);
  const [who, setWho] = useState(names);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const t = useT();
  const router = useRouter();

  // the team chat is read while it's open: clear the unread dot (and refresh so the Equipo screen and tab bar drop it)
  const last = msgs.at(-1)?.id;
  useEffect(() => {
    if (!crewId) return;
    browserDb().rpc("mark_team_chat_read").then(({ error }) => {
      if (error) console.error("mark chat read failed:", error.message);
      else router.refresh();
    });
  }, [crewId, last, router]);

  useEffect(() => {
    const db = browserDb();
    const filter = crewId ? `crew_id=eq.${crewId}` : `game_id=eq.${gameId}`;
    const ch = db.channel(`chat:${crewId ?? gameId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter }, async (p) => {
        const m = p.new as Msg;
        setMsgs((list) => (list.some((x) => x.id === m.id) ? list : [...list, m]));
        setWho((w) => {
          if (!w[m.user_id]) db.from("profiles").select("display_name").eq("id", m.user_id).maybeSingle()
            .then(({ data }) => data && setWho((x) => ({ ...x, [m.user_id]: data.display_name })));
          return w;
        });
      })
      .subscribe();
    return () => { db.removeChannel(ch); };
  }, [crewId, gameId]);

  // the crew chat opens at the latest message; inside a game page only a new message scrolls, so the page opens at its top
  const seen = useRef(msgs.length);
  useEffect(() => {
    const added = msgs.length > seen.current;
    seen.current = msgs.length;
    if (bar || added) end.current?.scrollIntoView({ block: "end", behavior: added ? "smooth" : "auto" });
  }, [msgs.length, bar]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText("");
    const { data, error } = await browserDb().from("messages")
      .insert({ crew_id: crewId ?? null, game_id: gameId ?? null, user_id: me, body }).select().single();
    if (error) { setErr(t(friendly(error, "No se envió el mensaje."))); setText(body); return; }
    setErr("");
    setMsgs((list) => (list.some((x) => x.id === data.id) ? list : [...list, data]));
  }

  return (
    <>
      <div className="chat">
        {msgs.length === 0 && <p className="empty">{t("Aún no hay mensajes. Avisa a qué hora llegas.")}</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`msg${m.user_id === me ? " me" : ""}`}>
            {m.user_id !== me && <div className="who">{who[m.user_id] ?? t("Jugador")}</div>}
            {m.body}
          </div>
        ))}
        <div ref={end} />
      </div>
      {err && <p className="err mt8">{err}</p>}
      <form onSubmit={send} className={bar ? "chatbar" : "row g8 mt12"}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={t("Mensaje")} aria-label={t("Mensaje")} />
        <button className="iconbtn" style={{ background: "var(--grad)", color: "var(--on)", width: 50, height: 50 }} aria-label={t("Enviar")}><Icon name="send" /></button>
      </form>
    </>
  );
}
