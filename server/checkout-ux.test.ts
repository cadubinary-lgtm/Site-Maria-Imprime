import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");

describe("checkout público", () => {
  it("padroniza controles de pagamento e continuidade na identidade rosa", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain("HOME_PRIMARY_ACTION_CLASS");
    expect(source).toContain("bg-pink-600 text-white shadow-md");
    expect(source).toContain("border-pink-600 bg-pink-50 shadow-md");
    expect(source).toContain("text-pink-600");
    expect(source).toContain("Alterar forma de envio");
  });

  it("expõe estados e controles de checkout com nomes acessíveis", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain('aria-label="Etapas do checkout"');
    expect(source).toContain('aria-current={s.id === step ? "step" : undefined}');
    expect(source).toContain('aria-label="Pagar via PIX"');
    expect(source).toContain('aria-label="Pagar com cartão de débito ou crédito"');
    expect(source).toContain("aria-expanded={isExpanded}");
  });

  it("aplica máscara e consulta CEP automaticamente com feedback visual", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain("setPhone(formatPhone(e.target.value))");
    expect(source).toContain("setPayerCpf(formatCpfCnpj(e.target.value))");
    expect(source).toContain('identificationType: payerCpf.replace(/\\D/g, "").length === 14 ? "CNPJ" : "CPF"');
    expect(source).toContain("isValidCpfCnpj(payerCpf)");
    expect(source).toContain("lastCepRequestedRef.current = cep");
    expect(source).toContain("void lookupCep(cep)");
    expect(source).toContain("CEP não encontrado. Confira os números");
    expect(source).toContain('aria-label="Consultando CEP"');
    expect(source).toContain("formatCep(e.target.value)");
  });

  it("mantém Endereço antes de Entrega e só avança após confirmar a modalidade", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    const callbackStart = source.indexOf("const handleShippingMethodSelected");
    const callbackEnd = source.indexOf("// Pré-selecionar frete", callbackStart);
    const callback = source.slice(callbackStart, callbackEnd);

    expect(source.indexOf('id: "endereco"')).toBeLessThan(source.indexOf('id: "entrega"'));
    expect(source).toContain('if (step === "entrega" && !validateEntrega()) return;');
    expect(callback).toContain("setSelectedFrete(freteOption);");
    expect(callback).not.toContain('setStep(isPickup ? "pagamento" : "endereco")');
    expect(callback).toContain("A seleção atualiza apenas o resumo");
  });

  it("mantém a entrega confirmada enxuta e restringe pagamento na retirada", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain("shouldShowShippingOptions");
    expect(source).toContain("Alterar forma de envio");
    expect(source).toContain("canUsePickupPayment && isStorePickupSelected");
    expect(source).toContain('if (!pickupSelected && paymentMethod === "retirada_loja")');
    expect(source).not.toContain("Preencher endereço pela sua localização");
  });

  it("não duplica o aviso verde de retirada na revisão", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain("Entrega Selecionada");
    expect(source).not.toContain("Sem necessidade de endereço de entrega");
  });

  it("impede finalizar entrega sem número e dá foco visual ao campo", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain('if (!isStorePickupSelected && !validateEndereco())');
    expect(source).toContain('deliveryNumber: number');
    expect(source).toContain('placeholder={number.trim() ? "123" : "Informe o número da residência"}');
    expect(source).toContain('aria-required="true"');
    expect(source).toContain('aria-invalid={!number.trim()}');
  });

  it("usa o padrão Eye/EyeOff nas senhas de Dados do cliente", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");

    expect(source).toContain("Eye, EyeOff");
    expect(source).toContain("showInlineLoginPassword");
    expect(source).toContain('type={showInlineLoginPassword ? "text" : "password"}');
    expect(source).toContain('aria-label={showInlineLoginPassword ? "Ocultar senha" : "Mostrar senha"}');
    expect(source).toContain("showPassword ? <EyeOff");
  });

  it("destaca somente a senha opcional de criação de conta", () => {
    const source = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
    const passwordStart = source.indexOf('id="createAccountPassword"');
    const passwordEnd = source.indexOf("</Input>", passwordStart);
    const passwordInput = source.slice(passwordStart, passwordEnd === -1 ? passwordStart + 600 : passwordEnd);

    expect(passwordInput).toContain("className=\"bg-white border-gray-200 pr-10\"");
  });
});
