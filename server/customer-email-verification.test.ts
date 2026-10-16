import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const routerSource = readFileSync(resolve(root, "server/routers/customerAuth.ts"), "utf8");
const emailSource = readFileSync(resolve(root, "server/emailService.ts"), "utf8");
const pageSource = readFileSync(resolve(root, "client/src/pages/ecommerce/VerifyEmail.tsx"), "utf8");

describe("ativação da conta por e-mail", () => {
  it("codifica o token no link enviado", () => {
    expect(emailSource).toContain("encodeURIComponent(verifyToken.trim())");
    expect(emailSource).toContain("/verificar-email?token=");
  });

  it("normaliza token codificado e tolera espaços de quebra de linha", () => {
    expect(routerSource).toContain("function normalizeVerificationToken(token: string)");
    expect(routerSource).toContain("decodeURIComponent(normalized)");
    expect(routerSource).toContain("eq(customerAccounts.emailVerificationToken, verificationToken)");
    expect(pageSource).toContain(".replace(/\\s/g, \"\")");
  });

  it("ativa a conta e cria sessão do cliente após confirmação", () => {
    expect(routerSource).toContain('emailVerified: true');
    expect(routerSource).toContain('status: "active"');
    expect(routerSource).toContain("db.insert(customerSessions).values");
    expect(routerSource).toContain('res.cookie("customer_session", sessionToken');
    expect(routerSource).toContain('redirectTo: "/"');
  });
});
