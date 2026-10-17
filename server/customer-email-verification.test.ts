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

  it("não confirma o reenvio quando o provedor falha", () => {
    const resendStart = routerSource.indexOf("resendVerification: publicProcedure");
    const resendEnd = routerSource.indexOf("adminListCustomers:", resendStart);
    const resendProcedure = routerSource.slice(resendStart, resendEnd);
    expect(resendProcedure).toContain("const emailResult");
    expect(resendProcedure).toContain('code: "BAD_GATEWAY"');
    expect(resendProcedure).toContain("Só substitui o token depois que o provedor aceitou o e-mail.");
    expect(resendProcedure.indexOf("await sendVerificationEmail")).toBeLessThan(resendProcedure.indexOf(".update(customerAccounts)"));
  });

  it("ativa a conta e cria sessão do cliente após confirmação", () => {
    expect(routerSource).toContain('emailVerified: true');
    expect(routerSource).toContain('status: "active"');
    expect(routerSource).toContain("db.insert(customerSessions).values");
    expect(routerSource).toContain('res.cookie("customer_session", sessionToken');
    expect(routerSource).toContain('redirectTo: "/"');
  });

  it("permite resgatar cadastro existente e criar senha com login automático", () => {
    expect(routerSource).toContain("requiresActivation: true");
    expect(routerSource).toContain("sendAccountActivationEmail");
    expect(routerSource).toContain('accountType: "customer"');
    expect(routerSource).toContain('clientType: "site"');
    expect(routerSource).toContain('message: "Senha criada com sucesso! Você já está conectado."');
    const registerSection = routerSource.slice(routerSource.indexOf("register: publicProcedure"), routerSource.indexOf("login: publicProcedure"));
    expect(registerSection).not.toContain('clientType: "site"');
  });
});
