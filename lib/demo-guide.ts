// What each section of the app is for, shown to demo accounts only (components/DemoGuide.tsx).
// Text is Spanish (the app's source language); English and Portuguese are in lib/i18n/*/demo.ts.

export type Guide = { id: string; title: string; what: string; can: string[] };

/** The suggested walk through the demo, one section after another. */
export const DEMO_TOUR = ["/play", "/feed", "/nearby", "/games/new", "/crew", "/me", "/path", "/ranking", "/goals", "/championships"];

const G: { test: (p: string) => boolean; guide: Guide }[] = [
  { test: (p) => p.startsWith("/games/new"), guide: { id: "organize", title: "Organizar",
    what: "Aquí armas un partido en dos minutos: eliges la cancha, la hora, el tipo de juego y si es pagado o gratis.",
    can: ["Elegir 1v1, 3v3, 5v5, 7v7 u 11v11", "Partido pagado: el costo se divide entre todos y cada uno ve a quién pagar", "Partido gratis: solo para jugar", "Abierto para tu zona o solo con invitación"] } },
  { test: (p) => p.startsWith("/games/"), guide: { id: "game", title: "Un partido",
    what: "La ficha de un partido: quién juega, en qué cancha, a qué hora y cuánto paga cada uno.",
    can: ["Unirte a un lado y hacer check-in en la cancha", "Ver quién ya pagó", "Al terminar, votar el resultado y al mejor jugador", "Hablar con los jugadores del partido"] } },
  { test: (p) => p.startsWith("/play"), guide: { id: "home", title: "Inicio",
    what: "Lo importante de hoy: tu próximo partido, los partidos abiertos en tu zona y los eventos oficiales.",
    can: ["Ver tu próximo partido y cuánto falta", "Unirte a un partido cerca de ti", "Seguir los primeros pasos si eres nuevo"] } },
  { test: (p) => p.startsWith("/feed") || p.startsWith("/p/"), guide: { id: "feed", title: "Feed",
    what: "Los videos y fotos de los jugadores: primero los de tu zona, luego todos, más videos oficiales de tus equipos favoritos.",
    can: ["Para ti, Siguiendo, Tendencias y tu Equipo", "Dar like, comentar y seguir jugadores", "Subir tus jugadas y goles", "Reportar lo que no corresponde"] } },
  { test: (p) => p.startsWith("/post"), guide: { id: "post", title: "Subir un video",
    what: "Sube una jugada o un gol. Un gol cuenta para tus retos solo si es de un partido donde hiciste check-in.",
    can: ["Video o foto con una descripción", "Marcar la cancha o el partido", "Solo tu equipo o para todos"] } },
  { test: (p) => p.startsWith("/nearby") || p.startsWith("/courts"), guide: { id: "nearby", title: "Cerca",
    what: "El mapa de canchas de tu zona, pagadas y gratis, con los partidos que se están armando en cada una.",
    can: ["Filtrar por pagadas o gratis", "Ver precio por hora, tamaños y contacto", "Ver los partidos abiertos de cada cancha", "Agregar una cancha que falte"] } },
  { test: (p) => p.startsWith("/crew/chat"), guide: { id: "chat", title: "Chat del equipo",
    what: "La conversación de tu equipo. El punto en la pestaña Equipo avisa cuando hay mensajes nuevos.",
    can: ["Coordinar partidos y horarios", "Reportar o bloquear a alguien si hace falta"] } },
  { test: (p) => p.startsWith("/crew") || p.startsWith("/crews") || p.startsWith("/zones"), guide: { id: "crew", title: "Equipo",
    what: "Tu equipo de siempre y tus amigos. Juntos suben en el ranking de equipos y pueden entrar a torneos.",
    can: ["Invitar con un enlace", "Ver a tus compañeros y su nivel", "Abrir el chat del equipo", "Buscar y seguir jugadores"] } },
  { test: (p) => p === "/me" || p.startsWith("/me/") || p.startsWith("/u/"), guide: { id: "profile", title: "Perfil",
    what: "Tu carta de jugador: nivel, puntos, partidos, MVP, juego limpio y tus trofeos.",
    can: ["Editar posición, pie, zona y equipos favoritos", "Ver tus trofeos y tus videos", "Ajustes de cuenta e idioma"] } },
  { test: (p) => p.startsWith("/path") || p.startsWith("/levelup") || p.startsWith("/how"), guide: { id: "path", title: "Progreso",
    what: "Cómo subes de nivel: cada partido jugado, cada victoria y cada MVP te dan puntos; los niveles abren nuevos tipos de juego.",
    can: ["Ver cuántos puntos te faltan para el siguiente nivel", "Ver qué desbloquea cada nivel", "Entender las reglas de puntos"] } },
  { test: (p) => p.startsWith("/ranking"), guide: { id: "ranking", title: "Ranking",
    what: "Quién va primero esta temporada: jugadores, equipos y distritos, por puntos.",
    can: ["Ranking de la temporada o de siempre", "Jugadores, equipos y distritos", "Ver tu posición"] } },
  { test: (p) => p.startsWith("/goals") || p.startsWith("/review"), guide: { id: "goals", title: "Retos",
    what: "Retos de habilidad que se prueban con video. Jugadores verificados los revisan y, si se aprueban, ganas puntos.",
    can: ["Elegir un reto y subir tu video", "Seguir el estado de la revisión", "Si estás verificado, revisar los videos de otros"] } },
  { test: (p) => p.startsWith("/championships") || p.startsWith("/league"), guide: { id: "events", title: "Torneos y eventos",
    what: "Torneos entre equipos y los eventos oficiales de Venze, con inscripción, grupos y llaves.",
    can: ["Inscribir a tu equipo", "Ver grupos, partidos y tabla", "Check-in con código el día del evento"] } },
  { test: (p) => p.startsWith("/notifications"), guide: { id: "notifications", title: "Notificaciones",
    what: "Todo lo que pasa contigo: invitaciones, partidos por empezar, resultados, likes y avisos de Venze.",
    can: ["Abrir cada aviso para ir a lo que trata", "Ver solo lo que no has leído"] } },
  { test: (p) => p.startsWith("/merch"), guide: { id: "merch", title: "Tienda",
    what: "La tienda de Venze dentro de la app.",
    can: ["Ver los productos"] } },
];

export function guideFor(path: string): Guide | null {
  return G.find((g) => g.test(path))?.guide ?? null;
}

/** Every text in the guides, so the translation check can find a missing one. */
export function guideTexts(): string[] {
  return G.flatMap(({ guide: g }) => [g.title, g.what, ...g.can]);
}

/** The next section in the suggested walk, after the one at this path. */
export function nextInTour(path: string): string | null {
  const here = DEMO_TOUR.findIndex((p) => path === p || path.startsWith(p + "/") || (p === "/play" && path === "/"));
  if (here < 0) return DEMO_TOUR[0];
  return DEMO_TOUR[here + 1] ?? null;
}
