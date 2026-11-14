import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const routerSource = readFileSync(resolve(root, "server/routers/customerAuth.ts"), "utf8");
const emailSource = readFileSync(resolve(root, "server/emailService.ts"), "utf8");
const pageSource = readFileSync(resolve(root, "client/src/pages/ecommerce/VerifyEmail.tsx"), "utf8");
const activationPageSource = readFileSync(resolve(root, "client/src/pages/ecommerce/ActivateAccount.tsx"), "utf8");
const resetPageSource = readFileSync(resolve(root, "client/src/pages/ecommerce/ResetPassword.tsx"), "utf8");
const appSource = readFileSync(resolve(root, "client/src/App.tsx"), "utf8");
const clientsManagerSource = readFileSync(resolve(root, "client/src/pages/admin/ClientsManager.tsx"), "utf8");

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

  it("cadastra cliente novo como ativo, cria sessão imediata e mantém o boas-vindas informativo", () => {
    const registerSection = routerSource.slice(routerSource.indexOf("register: publicProcedure"), routerSource.indexOf("login: publicProcedure"));
    expect(registerSection).toContain('status: "active"');
    expect(registerSection).toContain('emailVerified: true');
    expect(registerSection).toContain('emailVerificationToken: null');
    expect(registerSection).toContain("void sendWelcomeEmail");
    expect(registerSection).toContain("db.insert(customerSessions).values");
    expect(registerSection).toContain('authenticated: true');
    expect(registerSection).toContain('message: "Cadastro realizado com sucesso! Você já está conectado."');
    const loginSection = routerSource.slice(routerSource.indexOf("login: publicProcedure"), routerSource.indexOf("resetPassword: publicProcedure"));
    expect(loginSection).not.toContain("Confirme seu email antes de fazer login");
  });

  it("usa e-mail ou CPF/CNPJ normalizados para localizar conta existente", () => {
    const registerSection = routerSource.slice(routerSource.indexOf("register: publicProcedure"), routerSource.indexOf("login: publicProcedure"));
    expect(registerSection).toContain("LOWER(TRIM(${customerAccounts.email})) = ${email}");
    expect(registerSection).toContain("REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${customerAccounts.cpfCnpj})");
    expect(registerSection).toContain("where(or(...existingAccountConditions))");
  });

  it("mantém o e-mail de boas-vindas puramente informativo", () => {
    expect(emailSource).toContain("sua conta já está ativa para fazer pedidos");
    expect(emailSource).toContain("Ir para o Site / Acessar Loja");
    expect(emailSource).not.toContain("Para ativar sua conta e começar a fazer pedidos");
    expect(emailSource).not.toContain("Confirmar meu email");
  });

  it("unifica cadastro existente com a senha informada e cria login automático", () => {
    expect(routerSource).toContain('authenticated: true');
    expect(routerSource).toContain('activationSource: "crm_resgate_direto"');
    expect(routerSource).toContain('passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS)');
    expect(routerSource).toContain('emailVerified: true');
    expect(routerSource).toContain('accountType: "customer"');
    expect(routerSource).toContain('clientType: "site", isActive: true');
    expect(routerSource).toContain('message: "Cadastro unificado com sucesso! Você já está conectado."');
    const registerSection = routerSource.slice(routerSource.indexOf("register: publicProcedure"), routerSource.indexOf("login: publicProcedure"));
    expect(registerSection).toContain('clientType: "site"');
    expect(registerSection).toContain('isActive: true');
    expect(registerSection).not.toContain("sendAccountActivationEmail");
  });

  it("faz merge por e-mail ou CPF e atualiza o registro CRM encontrado", () => {
    const registerSection = routerSource.slice(routerSource.indexOf("register: publicProcedure"), routerSource.indexOf("login: publicProcedure"));
    expect(registerSection).toContain("where(or(...existingAccountConditions))");
    expect(registerSection).toContain("LOWER(TRIM(${clients.email})) = ${email}");
    expect(registerSection).toContain("normalizedCpfCnpj");
    expect(registerSection).toContain("where(or(...legacyConditions))");
    expect(registerSection).toContain("where(eq(clients.id, legacyClient.id))");
    expect(registerSection).toContain('cpfCnpj: normalizedCpfCnpj || legacyClient.cpfCnpj || null');
    expect(registerSection).toContain('email,\n          cpfCnpj: normalizedCpfCnpj');
    expect(registerSection).toContain("REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${clients.cpfCnpj})");
    expect(registerSection).not.toContain("insert(clients)");
  });

  it("separa a ativação do CRM da redefinição de senha tradicional", () => {
    expect(emailSource).toContain("/ativar-conta?token=");
    expect(appSource).toContain('<Route path="/ativar-conta" component={ActivateAccount} />');
    expect(activationPageSource).toContain("Ative sua conta");
    expect(activationPageSource).toContain("customerAuth.resetPassword.useMutation");
    expect(activationPageSource).toContain('navigate("/")');
  });

  it("não exibe detalhes técnicos de validação e aceita token copiado com espaços", () => {
    expect(routerSource).toContain("customerAccounts.resetPasswordToken, input.token.trim()");
    expect(resetPageSource).toContain("A senha deve ter pelo menos 8 caracteres, uma letra maiúscula e um número.");
    expect(activationPageSource).toContain("Este link de ativação expirou ou já foi substituído.");
  });

  it("persiste e apresenta a auditoria da ativação do CRM", () => {
    expect(routerSource).toContain("activationMethod");
    expect(routerSource).toContain('activationSource: "crm_resgate_direto"');
    expect(routerSource).toContain("activationAt: customer.activationSource === \"crm_resgate\" ? now : customer.activationAt");
    expect(clientsManagerSource).toContain("Origem do resgate");
    expect(clientsManagerSource).toContain("Conta ativada em");
  });
});
