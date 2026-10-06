import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { templateProductionStarted } from "./emailService";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("melhorias de expedição, acompanhamento e auditoria", () => {
  it("aplica filtros server-side de operador, setor e período na auditoria", () => {
    const source = read("server/expeditionRouter.ts");
    expect(source).toContain("listAuditLogs: adminOrManusAuthProcedure");
    expect(source).toContain("like(expeditionAuditLogs.operatorName");
    expect(source).toContain("eq(expeditionAuditLogs.sector");
    expect(source).toContain("gte(expeditionAuditLogs.createdAt");
    expect(source).toContain("lte(expeditionAuditLogs.createdAt");
  });

  it("retorna o status individual da expedição para a timeline do cliente", () => {
    const router = read("server/routers.ts");
    const page = read("client/src/pages/cliente/OrderDetailPage.tsx");
    expect(router).toContain("e.status as expeditionStatus");
    expect(page).toContain("ItemProgressTimeline");
    expect(page).toContain("ITEM_TIMELINE_STEPS");
    expect(page).toContain("item.expeditionStatus");
  });

  it("mantém o assunto e o conteúdo dinâmico do aviso de produção", () => {
    const html = templateProductionStarted("Cadu", "PD-123", "Lona premium", "https://example.test/pedido/123");
    expect(html).toContain("Seu produto entrou em produção");
    expect(html).toContain("Cadu");
    expect(html).toContain("PD-123");
    expect(html).toContain("Lona premium");
    expect(read("server/routers.ts")).toContain("sendProductionStartedEmail");
    expect(read("server/routers.ts")).toContain('emailType: "production_started"');
  });

  it("oferece o download do snapshot bruto na auditoria", () => {
    const page = read("client/src/pages/admin/AdminDeletedOrders.tsx");
    expect(page).toContain("downloadSnapshotJson");
    expect(page).toContain("application/json;charset=utf-8");
    expect(page).toContain("Baixar JSON");
  });

  it("mantém filtros e histórico em containers amplos e sem rolagem interna", () => {
    const page = read("client/src/pages/admin/AdminDeletedOrders.tsx");
    expect(page).toContain('className="w-full max-w-none space-y-6"');
    expect(page).toContain('className="w-full overflow-visible"');
    expect(page).toContain('className="w-full table-auto text-sm"');
    expect(page).toContain('className="w-[35%] whitespace-normal');
    expect(page).not.toContain("max-w-7xl");
    expect(page).not.toContain("overflow-x-auto");
  });
});
