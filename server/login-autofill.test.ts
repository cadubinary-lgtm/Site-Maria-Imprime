import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const files = [
  "client/src/pages/ecommerce/CustomerLogin.tsx",
  "client/src/pages/seller/SellerLogin.tsx",
  "client/src/pages/admin/AdminLogin.tsx",
].map((file) => ({ file, source: readFileSync(resolve(process.cwd(), file), "utf8") }));

describe("proteção contra autofill nos logins", () => {
  it.each(files)("protege o formulário $file", ({ source }) => {
    expect(source).toContain('autoComplete="off"');
    expect(source).toContain('name="acesso_usuario_campo"');
    expect(source).toContain('name="acesso_chave_campo"');
    expect(source).toContain('type="text"');
    expect(source).toContain('WebkitTextSecurity: showPassword ? "none" : "disc"');
    expect(source).toContain('removeAttribute("readOnly")');
    expect(source).toContain("readOnly=");
  });

  it("mantém os controles de mostrar e ocultar senha", () => {
    for (const { source } of files) {
      expect(source).toContain("showPassword");
      expect(source).toContain("EyeOff");
      expect(source).toContain("Eye");
    }
  });

  it("mapeia os nomes neutros do cliente para email e senha", () => {
    const customer = files[0].source;
    expect(customer).toContain('name === "acesso_usuario_campo" ? "email"');
    expect(customer).toContain('name === "acesso_chave_campo" ? "password"');
    expect(customer).toContain("login.mutate(form)");
  });
});
