import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("entrada de administradores com permissões parciais", () => {
  it("abre o painel pela primeira tela autorizada e limita o perfil à Linha de Produção", () => {
    const app = read("client/src/App.tsx");
    const layout = read("client/src/components/AdminLayout.tsx");

    expect(app).toContain("trpc.adminAuth.myPermissions.useQuery");
    expect(app).toContain('{ permission: "LINHA_PRODUCAO", path: "/producao" }');
    expect(app).toContain('location === "/admin/dashboard"');
    expect(app).toContain('window.location.replace(firstAllowedPath)');
    expect(app).toContain('LINHA_PRODUCAO: ["/producao", "/admin/pre-impressao", "/admin/status-producao", "/admin/producao"]');
    expect(layout).toContain('"LINHA DE PRODUÇÃO": "LINHA_PRODUCAO"');
    expect(layout).toContain('"/producao"');
  });
});
