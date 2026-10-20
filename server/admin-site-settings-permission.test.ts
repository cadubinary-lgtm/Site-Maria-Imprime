import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("permissões de Configurações do Site nos operadores", () => {
  it("expõe a chave no menu, na árvore de permissões e no guard de rotas", () => {
    const layout = read("client/src/components/AdminLayout.tsx");
    const adminOperators = read("client/src/pages/admin/AdminOperadores.tsx");
    const adminUsers = read("client/src/pages/admin/AdminUsuarios.tsx");
    const app = read("client/src/App.tsx");

    expect(layout).toContain('"CONFIGURAÇÕES DO SITE": "CONFIGURACOES_SITE"');
    expect(adminOperators).toContain('key: "CONFIGURACOES_SITE", label: "CONFIGURAÇÕES DO SITE"');
    expect(adminUsers).toContain('key: "CONFIGURACOES_SITE", label: "CONFIGURAÇÕES DO SITE"');
    expect(app).toContain('CONFIGURACOES_SITE: ["/admin/configuracoes-site"]');
    expect(app).toContain('CONFIGURACOES_SITE", path: "/admin/configuracoes-site/rodape"');
    expect(app).toContain('item.startsWith(`${permission}.`)');
    expect(layout).toContain('permission.startsWith(`${key}.`)');
  });

  it("mantém os modais de criação e edição altos e com a lista de permissões expansível", () => {
    const adminOperators = read("client/src/pages/admin/AdminOperadores.tsx");

    expect(adminOperators).toContain("h-[90vh]");
    expect(adminOperators).toContain("max-h-[calc(100vh-2rem)]");
    expect(adminOperators).toContain("[&>div]:max-h-none");
    expect(adminOperators).toContain("<PermissionsPanel value={createPermissions}");
    expect(adminOperators).toContain("<PermissionsPanel value={editPermissions}");
  });
});
