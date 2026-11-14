import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("autofill seguro dos logins", () => {
  it("mantém os três formulários vazios e só habilita senha com e-mail", () => {
    const customer = read("client/src/pages/ecommerce/CustomerLogin.tsx");
    const seller = read("client/src/pages/seller/SellerLogin.tsx");
    const admin = read("client/src/pages/admin/AdminLogin.tsx");

    for (const source of [customer, seller, admin]) {
      expect(source).toContain('autoComplete="on"');
      expect(source).toContain('autoComplete="username"');
      expect(source).toContain('autoComplete="current-password"');
      expect(source).toContain('disabled={!');
    }

    expect(customer).toContain('password: prev.email && prev.email !== value ? "" : prev.password');
    expect(seller).toContain('if (email && email !== e.target.value) setPassword("")');
    expect(admin).toContain('if (email && email !== value) setPassword("")');
  });

  it("limita a neutralização do autofill às classes de senha", () => {
    const css = read("client/src/index.css");
    expect(css).toContain("input.login-password-autofill-light:-webkit-autofill");
    expect(css).toContain("input.login-password-autofill-dark:-webkit-autofill");
    expect(css).toContain("0 0 0 1000px #ffffff inset");
    expect(css).toContain("0 0 0 1000px rgb(30 41 59) inset");
    expect(css).toContain("-webkit-text-fill-color");
    expect(css).not.toContain("img {");
  });
});
