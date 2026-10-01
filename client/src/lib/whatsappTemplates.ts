export type WhatsAppTemplate = { name: string; message: string };

export const DEFAULT_WHATSAPP_TEMPLATES: WhatsAppTemplate[] = [
  { name: "Baixa Resolução", message: "Identificamos que a arte está com baixa resolução e pode perder qualidade na impressão. Por favor, envie um arquivo com maior resolução." },
  { name: "Sangria Incorreta", message: "Identificamos que a sangria do arquivo precisa ser ajustada para garantir um acabamento correto." },
  { name: "Proporção Errada", message: "Identificamos que a proporção da arte não corresponde às medidas do produto. Por favor, ajuste o arquivo e envie novamente." },
];

export const WHATSAPP_TEMPLATES_KEY = "maria-imprime-whatsapp-templates";
export const DELETED_WHATSAPP_TEMPLATES_KEY = "maria-imprime-deleted-whatsapp-templates";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function readArray(storage: StorageLike, key: string): any[] {
  try {
    const value = JSON.parse(storage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function loadWhatsAppTemplates(storage: StorageLike): WhatsAppTemplate[] {
  const deleted = readArray(storage, DELETED_WHATSAPP_TEMPLATES_KEY).filter((item): item is string => typeof item === "string");
  const saved = readArray(storage, WHATSAPP_TEMPLATES_KEY).filter(
    (model): model is WhatsAppTemplate => Boolean(model && typeof model.name === "string" && typeof model.message === "string"),
  );
  return [
    ...DEFAULT_WHATSAPP_TEMPLATES.filter((model) => !deleted.includes(model.name)),
    ...saved.filter((model) => !DEFAULT_WHATSAPP_TEMPLATES.some((item) => item.name === model.name)),
  ];
}

export function saveWhatsAppTemplate(storage: StorageLike, templates: WhatsAppTemplate[], template: WhatsAppTemplate): WhatsAppTemplate[] {
  const updated = [...templates, template];
  storage.setItem(WHATSAPP_TEMPLATES_KEY, JSON.stringify(updated));
  const deleted = readArray(storage, DELETED_WHATSAPP_TEMPLATES_KEY).filter((item) => item !== template.name);
  storage.setItem(DELETED_WHATSAPP_TEMPLATES_KEY, JSON.stringify(deleted));
  return updated;
}

export function deleteWhatsAppTemplate(storage: StorageLike, templates: WhatsAppTemplate[], index: number): WhatsAppTemplate[] {
  return deleteWhatsAppTemplates(storage, templates, [index]);
}

export function deleteWhatsAppTemplates(storage: StorageLike, templates: WhatsAppTemplate[], indexes: number[]): WhatsAppTemplate[] {
  const indexSet = new Set(indexes);
  const deletedTemplates = templates.filter((_, index) => indexSet.has(index));
  const updated = templates.filter((_, index) => !indexSet.has(index));
  storage.setItem(WHATSAPP_TEMPLATES_KEY, JSON.stringify(updated));
  const deleted = readArray(storage, DELETED_WHATSAPP_TEMPLATES_KEY);
  for (const deletedTemplate of deletedTemplates) {
    if (deletedTemplate && DEFAULT_WHATSAPP_TEMPLATES.some((model) => model.name === deletedTemplate.name) && !deleted.includes(deletedTemplate.name)) {
      deleted.push(deletedTemplate.name);
    }
  }
  storage.setItem(DELETED_WHATSAPP_TEMPLATES_KEY, JSON.stringify(deleted));
  return updated;
}
