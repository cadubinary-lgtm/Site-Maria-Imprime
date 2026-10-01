import { describe, expect, it } from "vitest";
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  deleteWhatsAppTemplate,
  deleteWhatsAppTemplates,
  loadWhatsAppTemplates,
  saveWhatsAppTemplate,
} from "../client/src/lib/whatsappTemplates";

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
}

describe("persistência dos modelos da mensagem verde", () => {
  it("mantém um modelo padrão excluído fora da lista após recarregar", () => {
    const storage = new MemoryStorage();
    const initial = loadWhatsAppTemplates(storage);
    const deleted = deleteWhatsAppTemplate(storage, initial, 0);

    expect(deleted.some((model) => model.name === DEFAULT_WHATSAPP_TEMPLATES[0].name)).toBe(false);
    expect(loadWhatsAppTemplates(storage).some((model) => model.name === DEFAULT_WHATSAPP_TEMPLATES[0].name)).toBe(false);
  });

  it("mantém um modelo criado pelo operador após salvar e excluir após recarregar", () => {
    const storage = new MemoryStorage();
    const custom = { name: "Arquivo Aberto", message: "Por favor, envie o arquivo aberto para conferência." };
    const saved = saveWhatsAppTemplate(storage, loadWhatsAppTemplates(storage), custom);

    expect(loadWhatsAppTemplates(storage).some((model) => model.name === custom.name)).toBe(true);
    const customIndex = saved.findIndex((model) => model.name === custom.name);
    deleteWhatsAppTemplate(storage, saved, customIndex);

    expect(loadWhatsAppTemplates(storage).some((model) => model.name === custom.name)).toBe(false);
  });

  it("remove em conjunto os modelos marcados e preserva os demais após recarregar", () => {
    const storage = new MemoryStorage();
    const initial = loadWhatsAppTemplates(storage);
    const updated = deleteWhatsAppTemplates(storage, initial, [0, 1]);

    expect(updated.map((model) => model.name)).toEqual(["Proporção Errada"]);
    expect(loadWhatsAppTemplates(storage).map((model) => model.name)).toEqual(["Proporção Errada"]);
  });
});
