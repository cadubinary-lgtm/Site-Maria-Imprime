import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const read = (file: string) => readFileSync(resolve(root, file), "utf8");

describe("login web do Operador Admin", () => {
  it("aceita admin nos escopos administrativo ou operacional, sem aceitar produção Mobile", () => {
    const auth = read("server/admin-auth.ts");
    const router = read("server/routers-admin-auth.ts");

    expect(auth).toContain('accountScope?: "administrator" | "operator" | "any"');
    expect(auth).toContain('inArray(adminAccounts.role, ["superadmin", "admin"])');
    expect(auth).toContain('inArray(adminAccounts.accountScope, ["administrator", "operator"])');
    expect(router).toContain('accountScope: "any"');
  });
});
