export function formatProductDisplayName(name: unknown, subtitle?: unknown): string {
  const baseName = String(name ?? "").trim();
  const cardSubtitle = String(subtitle ?? "").trim();
  return [baseName, cardSubtitle].filter(Boolean).join(" ");
}
