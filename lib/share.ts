/** A wa.me link that opens WhatsApp with the text ready to send to a group. */
export function whatsappShare(text: string) {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** A court's number as a wa.me number: Peruvian mobiles (9 digits starting with 9, or 51 + those). Null when it isn't one. */
export function waNumber(contact: string | null | undefined) {
  const d = (contact ?? "").replace(/\D/g, "");
  return d.length === 9 && d.startsWith("9") ? `51${d}` : d.length === 11 && d.startsWith("519") ? d : null;
}

/** Booking, WhatsApp first: opens a chat with the court with the request already written. Venze doesn't take the payment. */
export function bookingLink(contact: string | null | undefined, text: string) {
  const n = waNumber(contact);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}
