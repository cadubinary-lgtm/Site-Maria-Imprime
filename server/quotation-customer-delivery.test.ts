import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const form = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminQuotationForm.tsx"), "utf8");
const crm = readFileSync(resolve(process.cwd(), "server/crm-dashboard.ts"), "utf8");
const dbCrm = readFileSync(resolve(process.cwd(), "server/db-crm.ts"), "utf8");
const router = readFileSync(resolve(process.cwd(), "server/quotationsRouter.ts"), "utf8");

describe("cliente e entrega no Novo Orçamento", () => {
  it("retorna endereço completo para clientes CRM e contas do site", () => {
    for (const field of ["addressZipCode", "addressStreet", "addressNumber", "addressComplement", "addressNeighborhood", "addressCity", "addressState"]) {
      expect(crm).toContain(field);
      expect(dbCrm).toContain(`customerAccounts.${field}`);
    }
    expect(router).toContain("clientZipCode: clients.addressZipCode");
    expect(router).toContain("clientState: clients.addressState");
  });

  it("exibe os dados cadastrais completos no cartão do cliente", () => {
    for (const placeholder of ["Nome / Razão social", "CPF / CNPJ", "E-mail", "Telefone / WhatsApp", "CEP", "Rua / Avenida", "Número", "Complemento", "Bairro", "Cidade", "UF"]) {
      expect(form).toContain(`placeholder=\"${placeholder}\"`);
    }
  });

  it("preenche endereço completo para entrega e limpa retirada na loja", () => {
    expect(form).toContain("formatQuotationDeliveryAddress");
    expect(form).toContain('if (shippingMethod === "pickup")');
    expect(form).toContain('setDeliveryAddress("")');
    expect(form).toContain('shippingMethod !== "pickup"');
    expect(form).toContain("newClientNeighborhood");
    expect(form).toContain("newClientState");
  });

  it("é reutilizado pela rota da Central do Vendedor", () => {
    expect(form).toContain('window.location.pathname.startsWith("/vendedor/")');
    expect(form).toContain("isSellerMode");
  });
});
