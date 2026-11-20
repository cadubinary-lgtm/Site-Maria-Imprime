export function formatDeliveryAddressLabel(
  baseAddress: string,
  neighborhood: string,
  number: string,
  reference: string,
) {
  const base = baseAddress.trim() || "Endereço localizado";
  const bairro = neighborhood.trim();
  const numero = number.trim();
  const referencia = reference.trim();
  const parts = base.split(",").map((part) => part.trim()).filter(Boolean);
  const hasNeighborhood = bairro && parts.some((part) => part.localeCompare(bairro, "pt-BR", { sensitivity: "accent" }) === 0);

  if (bairro && !hasNeighborhood) {
    if (parts.length > 1) parts.splice(1, 0, bairro);
    else parts.push(bairro);
  }

  if (numero && parts.length > 0) {
    const first = parts[0];
    const numberPattern = new RegExp(`(?:,|\\s)${numero.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}(?:\\s|$)`, "i");
    if (!numberPattern.test(first)) parts[0] = `${first}, ${numero}`;
  }

  const formatted = parts.join(", ");
  return referencia ? `${formatted} — Ref: ${referencia}` : formatted;
}
