import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const routerSource = readFileSync(resolve(import.meta.dirname, "./routers.ts"), "utf8");
const schemaSource = readFileSync(resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");

describe("acompanhamento visual do pedido administrativo", () => {
  it("usa contêiner fluido e responsivo para aproveitar a área administrativa", () => {
    expect(source).toContain('w-[94%] max-w-[1600px] mx-auto px-4 space-y-6');
    expect(source).not.toContain('max-w-5xl mx-auto px-4 space-y-6');
  });

  it("mantém a mensagem WhatsApp visível, permite excluir modelos e identifica o pedido nos itens", () => {
    expect(source).toContain('whatsappMessageRef.current');
    expect(source).toContain('overflow-hidden rounded border border-green-200');
    expect(source).toContain('Excluir modelo de mensagem?');
    expect(source).toContain('localStorage.setItem("maria-imprime-whatsapp-templates", JSON.stringify(updated))');
    expect(source).toContain('<span className="font-mono text-sm font-semibold text-gray-500">#{o.orderNumber}</span>');
  });

  it("usa miniaturas amplas nas colunas de arquivo e prévia", () => {
    expect(source).toContain('w-[45%] max-w-[160px] ml-0 mr-auto max-h-32');
    expect(source).toContain('grid grid-cols-3 gap-2');
    expect(source).toContain('min-w-0 space-y-1.5 w-full');
    expect(source).toContain('border border-gray-200 bg-gray-50 w-full aspect-[4/3]');
  });

  it("identifica cada versão da prévia com status persistido", () => {
    expect(schemaSource).toContain('status: varchar("status", { length: 64 }).default("enviada").notNull()');
    expect(routerSource).toContain('status: z.string().max(64).optional()');
    expect(routerSource).toContain('status: input.status ?? "enviada"');
    expect(source).toContain('status: sendProof ? "aguardando_aprovacao" : requireResend ? "ajustes_solicitados" : "enviada"');
    expect(source).toContain('status: "arte_final_aprovada"');
    expect(source).toContain('ART_PREVIEW_STATUS_LABELS');
    expect(source).toContain('Versão {previews.length - index}');
  });

  it("organiza especificações, prévia e pré-impressão em painéis alinhados", () => {
    expect(source).toContain('grid grid-cols-1 items-start gap-3 bg-gray-50/60 p-3');
    expect(source).toContain('min-h-[190px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm');
    expect(source).toContain('min-h-[235px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm');
    expect(source).toContain('min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white p-5 shadow-sm');
    expect(source).toContain('min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm');
  });

  it("inclui Pronto para Entrega antes das etapas de despacho para pedidos com transportadora", () => {
    expect(source).toContain(': [...base, { key: "pronto_entrega" }, { key: "saiu_entrega" }, { key: "em_transporte" }, { key: "entregue" }]');
  });

  it("destaca a etapa cujo status corresponde ao pedido e mantém seu ícone", () => {
    expect(source).toContain("const currentStepIndex = STATUS_STEPS.findIndex((s: any) => s.key === o.status);");
    expect(source).toContain("const isCurrent = i === currentStepIndex;");
    expect(source).toContain('cfg?.icon ?? "●"');
    expect(source).toContain("isCurrent ? \"bg-indigo-600 border-indigo-600 text-white");
  });
});
