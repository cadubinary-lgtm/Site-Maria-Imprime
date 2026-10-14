import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("defaults dos formulários de cliente e Pré-Impressão", () => {
  it("mantém o cadastro controlado e vazio, com placeholders apenas como orientação", () => {
    const source = read("client/src/pages/ecommerce/CustomerRegister.tsx");
    expect(source).toContain('firstName: ""');
    expect(source).toContain('lastName: ""');
    expect(source).toContain('email: ""');
    expect(source).toContain('phone: ""');
    expect(source).toContain('cpfCnpj: ""');
    expect(source).not.toMatch(/defaultValue\s*=|initialValue\s*:/);
    expect(source).not.toContain('placeholder="João"');
    expect(source).not.toContain('placeholder="Silva"');
    expect(source).not.toContain('placeholder="joao@email.com"');
  });

  it("não pré-preenche os acessos administrativo e comercial", () => {
    const adminLogin = read("client/src/pages/admin/AdminLogin.tsx");
    const sellerLogin = read("client/src/pages/seller/SellerLogin.tsx");
    expect(adminLogin).not.toContain("admin@mariaimprime.com.br");
    expect(adminLogin).toContain('autoComplete="off"');
    expect(sellerLogin).toContain('autoComplete="off"');
    expect(sellerLogin).toContain('<form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">');
  });

  it("inicia comunicação, aprovação e upload pendente sem dados fictícios", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain('useState("");');
    expect(source).toContain('const [arteFinalAprovada, setArteFinalAprovada] = useState(false);');
    expect(source).toContain('const [pendingFiles, setPendingFiles] = useState<Map<number, File>>(new Map());');
    expect(source).toContain('const [pendingNotes, setPendingNotes] = useState<Map<number, string>>(new Map());');
    expect(source).toContain('if (!requireResend && !sendProof && !arteFinalAprovada)');
    expect(source).toContain('setWhatsappMessage("");');
  });

  it("mantém prévias persistidas isoladas pelo pedido e pelo item", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain('trpc.checkout.getArtPreviews.useQuery({ orderId, orderItemId });');
  });
});
