/** A wa.me link that opens WhatsApp with the text ready to send to a group. */
export function whatsappShare(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** "sáb 14 dic, 8:00 p. m." in Lima time. */
export function limaTime(iso: string) {
  return new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}
