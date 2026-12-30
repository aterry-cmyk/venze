"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { savePush, removePush } from "@/app/actions/push";
import { Icon } from "./Icon";
import { useT } from "./I18n";

// Push notifications and installing Venze on the phone.
// ServiceWorker (in the app layout) registers /sw.js and keeps this device's subscription saved;
// AppPanel (settings) and PushNudge (Home, once) let the player switch them on.

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
const CHANGED = "venze-app-setup";   // fired when permission, subscription or the install offer changes

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
declare global { interface Window { __venzeInstall?: InstallEvent | null } }

function b64(key: string) {
  const pad = "=".repeat((4 - (key.length % 4)) % 4);
  const raw = atob((key + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type Env = { push: boolean; standalone: boolean; ios: boolean; permission: string; canInstall: boolean };
function readEnv(): string {
  const push = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!VAPID;
  // the iPhone app counts as installed: no "add to home screen" inside it
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true || /\bVenzeApp\/\d+/.test(navigator.userAgent);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const permission = "Notification" in window ? Notification.permission : "none";
  return JSON.stringify({ push, standalone, ios, permission, canInstall: !!window.__venzeInstall } satisfies Env);
}
const listen = (cb: () => void) => {
  window.addEventListener(CHANGED, cb); document.addEventListener("visibilitychange", cb);
  return () => { window.removeEventListener(CHANGED, cb); document.removeEventListener("visibilitychange", cb); };
};
function useEnv(): Env | null {
  const raw = useSyncExternalStore(listen, readEnv, () => null);
  return raw ? (JSON.parse(raw) as Env) : null;
}
const changed = () => window.dispatchEvent(new Event(CHANGED));

/** Registers the service worker once per visit and re-saves this device's subscription (it may have changed hands or language). */
export function ServiceWorker() {
  useEffect(() => {
    const offer = (e: Event) => { e.preventDefault(); window.__venzeInstall = e as InstallEvent; changed(); };
    const done = () => { window.__venzeInstall = null; changed(); };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", done);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((r) => r.pushManager?.getSubscription())
        .then((s) => { if (s && Notification.permission === "granted") return savePush(s.toJSON() as Parameters<typeof savePush>[0]); })
        .catch((e) => console.error("service worker:", e));
    }
    return () => { window.removeEventListener("beforeinstallprompt", offer); window.removeEventListener("appinstalled", done); };
  }, []);
  return null;
}

function usePush() {
  const env = useEnv();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!env?.push) return;
    navigator.serviceWorker.ready.then((r) => r.pushManager.getSubscription()).then((s) => setOn(!!s)).catch(() => setOn(false));
  }, [env?.push, env?.permission]);

  async function enable() {
    setBusy(true); setError(null);
    try {
      const perm = await Notification.requestPermission();
      changed();
      if (perm !== "granted") return;
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      // the browser's push service can hang (no connection): give up after 20 s instead of spinning forever
      const sub = (await reg.pushManager.getSubscription()) ?? (await Promise.race([
        reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID) }),
        new Promise<never>((_, no) => setTimeout(() => no(new Error("push service timeout")), 20000)),
      ]));
      const r = await savePush(sub.toJSON() as Parameters<typeof savePush>[0]);
      if (r.error) { setError(r.error); await sub.unsubscribe(); setOn(false); } else setOn(true);
    } catch (e) {
      console.error("push:", e);
      setError("No se pudieron activar los avisos en este dispositivo.");
    } finally { setBusy(false); }
  }
  async function disable() {
    setBusy(true); setError(null);
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub) { await removePush(sub.endpoint); await sub.unsubscribe(); }
      setOn(false);
    } finally { setBusy(false); }
  }
  return { env, on, busy, error, enable, disable };
}

async function install() {
  const e = window.__venzeInstall;
  if (!e) return;
  await e.prompt();
  await e.userChoice.catch(() => null);
  window.__venzeInstall = null;
  changed();
}

function IosSteps() {
  const t = useT();
  return (
    <ol className="as-steps">
      <li>{t("Toca Compartir")} <span className="as-share" aria-hidden>⬆︎</span> {t("en Safari")}</li>
      <li>{t("Elige «Agregar a inicio»")}</li>
      <li>{t("Abre Venze desde el ícono y activa los avisos")}</li>
    </ol>
  );
}

/** Settings: notifications on this device, and installing the app. */
export function AppPanel() {
  const t = useT();
  const { env, on, busy, error, enable, disable } = usePush();
  if (!env) return <div className="card as-card" aria-busy />;
  return (
    <div className="card as-card" data-testid="app-panel">
      <div className="as-row">
        <span className="as-ic"><Icon name="bell" size={20} /></span>
        <div className="as-txt">
          <b>{t("Notificaciones")}</b>
          <span>{t("Cuando alguien se une a tu partido, una hora antes de jugar, los resultados y el chat de tu equipo.")}</span>
        </div>
      </div>
      {env.push ? (
        env.permission === "denied" ? <p className="as-note">{t("Bloqueaste los avisos para Venze. Actívalos en los ajustes del navegador o del teléfono.")}</p>
        : on ? (
          <div className="as-actions"><span className="as-on"><Icon name="check" size={16} /> {t("Activados en este dispositivo")}</span>
            <button type="button" className="btn sec as-btn" onClick={disable} disabled={busy}>{t("Desactivar")}</button></div>
        ) : (
          <button type="button" className="btn pri as-btn" onClick={enable} disabled={busy || on === null}>{busy ? t("Activando…") : t("Activar avisos")}</button>
        )
      ) : env.ios && !env.standalone ? (
        <><p className="as-note">{t("En iPhone, los avisos llegan cuando Venze está en tu pantalla de inicio:")}</p><IosSteps /></>
      ) : (
        <p className="as-note">{t("Este navegador no recibe avisos. Prueba con Chrome o Safari.")}</p>
      )}
      {error && <p className="err t14 mt8">{t(error)}</p>}

      <div className="as-row as-sep">
        <span className="as-ic"><Icon name="plus" size={20} /></span>
        <div className="as-txt">
          <b>{t("Venze en tu pantalla de inicio")}</b>
          <span>{env.standalone ? t("Ya la tienes instalada en este dispositivo.") : t("Se abre como una app, a pantalla completa, sin buscarla en el navegador.")}</span>
        </div>
      </div>
      {!env.standalone && (env.canInstall ? (
        <button type="button" className="btn pri as-btn" onClick={install}>{t("Instalar Venze")}</button>
      ) : env.ios ? (env.push ? <IosSteps /> : null) /* without push the steps are already shown above */ : (
        <p className="as-note">{t("En el menú del navegador, elige «Instalar app» o «Agregar a pantalla de inicio».")}</p>
      ))}
    </div>
  );
}

const NUDGE = "venze-nudge-push";
const nudgeSeen = () => { try { return localStorage.getItem(NUDGE) === "1" ? "1" : "0"; } catch { return "1"; } };

/** Home, once: ask to switch notifications on (or, on an iPhone in Safari, to install first). */
export function PushNudge() {
  const t = useT();
  const { env, on, busy, enable } = usePush();
  const seen = useSyncExternalStore(listen, nudgeSeen, () => "1");
  const hide = () => { try { localStorage.setItem(NUDGE, "1"); } catch { /* private mode */ } changed(); };
  if (!env || seen === "1" || env.permission === "denied") return null;
  const iosInstall = env.ios && !env.standalone && !env.push;
  if (!iosInstall && !(env.push && on === false && env.permission !== "granted")) return null;
  return (
    <div className="card as-nudge rise" data-testid="push-nudge">
      <span className="as-ic"><Icon name="bell" size={20} /></span>
      <div className="as-txt">
        <b>{iosInstall ? t("Instala Venze en tu iPhone") : t("Activa los avisos")}</b>
        <span>{iosInstall ? t("Toca Compartir y «Agregar a inicio» para recibir avisos de tus partidos.") : t("Entérate cuando alguien se une a tu partido y una hora antes de jugar.")}</span>
        <div className="as-actions">
          {!iosInstall && <button type="button" className="btn pri as-btn" disabled={busy} onClick={async () => { await enable(); hide(); }}>{t("Activar")}</button>}
          <button type="button" className="btn sec as-btn" onClick={hide}>{iosInstall ? t("Entendido") : t("Ahora no")}</button>
        </div>
      </div>
    </div>
  );
}
