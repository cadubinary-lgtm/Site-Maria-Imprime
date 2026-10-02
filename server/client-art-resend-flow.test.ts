import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const clientSource = readFileSync(resolve(root, "client/src/pages/cliente/OrderDetailPage.tsx"), "utf8");

const getProcedure = (name: string, nextName: string) => {
  const start = routerSource.indexOf(`${name}:`);
  const end = routerSource.indexOf(`${nextName}:`, start);
  return routerSource.slice(start, end === -1 ? undefined : end);
};

describe("fluxo público de arte do cliente", () => {
  it("coloca todo reenvio de arquivo em Nova Arte Recebida e notifica o operador", () => {
    const resendProcedure = getProcedure("clientResendArt", "clientApproveProof");

    expect(resendProcedure).toContain('preProductionStatus: "nova_arte_reenviada"');
    expect(resendProcedure).toContain('title: "📨 Arte Reenviada pelo Cliente"');
    expect(resendProcedure).toContain('"Nova Arte Recebida"');
    expect(resendProcedure).not.toContain('preProductionStatus: "liberado_analise"');
    expect(clientSource).toContain('fetch("/api/upload-art-notify", { method: "POST", body: notifyFd })');
  });

  it("mantém a aprovação da prova na fase Arte Final Aprovada e avisa a equipe", () => {
    const approveProcedure = getProcedure("clientApproveProof", "// ─────────────────────────────────────────────────────────────────────────");

    expect(approveProcedure).toContain('preProductionStatus: "arte_final_aprovada"');
    expect(approveProcedure).toContain('title: "✅ Arte Aprovada pelo Cliente"');
    expect(approveProcedure).not.toContain('preProductionStatus: "nova_arte_reenviada"');
    expect(clientSource).toContain("Nossa equipe foi avisada para iniciar a produção.");
  });
});
