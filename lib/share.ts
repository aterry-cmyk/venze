/** A wa.me link that opens WhatsApp with the text ready to send to a group. */
export function whatsappShare(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
