export function normalizeWhatsAppNumber(value: unknown): string {
  return String(value ?? "").replace(/[^0-9]/g, "");
}

export function whatsappHref(value: unknown): string | null {
  const digits = normalizeWhatsAppNumber(value);
  return digits ? `https://wa.me/${digits}` : null;
}
