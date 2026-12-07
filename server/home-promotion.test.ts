import { beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { homePromotionSettings, logisticsSettings, products } from "../drizzle/schema";
import { DEFAULT_FREE_SHIPPING_BANNER, getPromotionParticipant, promotionFlag } from "../shared/free-shipping-promotion";
import { homePromotionRouter } from "./homePromotionRouter";

const mocks = vi.hoisted(() => ({ getDb: vi.fn() }));
vi.mock("./db", () => ({ getDb: mocks.getDb }));
// Isola a autenticação externa; o gate admin/superadmin do router permanece real.
vi.mock("./routers-admin-auth", async () => {
  const { publicProcedure } = await import("./_core/trpc");
  const { TRPCError } = await import("@trpc/server");
  return {
    adminOrManusAuthProcedure: publicProcedure.use(({ ctx, next }) => {
      if (!(ctx as any).adminUser) throw new TRPCError({ code: "UNAUTHORIZED" });
      return next({ ctx });
    }),
  };
});

const root = path.resolve(__dirname, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");
const localRule = { minDistanceKm: 0, maxDistanceKm: 12, minOrderValue: 150, maxWeightKg: 5, pickupDiscount: 10 };
const carrierRule = { state: "SP", minOrderValue: 250, maxWeightKg: 8 };
const baseProduct = { id: 42, name: "Adesivo", cardSubtitle: "Vinil branco", isActive: true, freeShippingRules: null };

beforeEach(() => vi.clearAllMocks());

describe("getPromotionParticipant", () => {
  it.each([false, 0, "0", "false", null, undefined])("exclui produto inativo (%s), mesmo com campanha e regras", isActive => {
    expect(getPromotionParticipant({ ...baseProduct, isActive, freeShippingRules: { localEnabled: true, local: [localRule] } }, true)).toBeNull();
  });

  it("exclui produto sem regras e sem campanha geral", () => {
    expect(getPromotionParticipant(baseProduct, false)).toBeNull();
  });

  it("projeta regras locais e nome completo sem conceder campanha geral", () => {
    expect(getPromotionParticipant({ ...baseProduct, freeShippingRules: { localEnabled: true, local: [localRule] } }, false)).toEqual({
      id: 42, name: "Adesivo Vinil branco", local: [localRule], carriers: [], global: false,
    });
  });

  it("projeta transportadoras de JSON persistido e normaliza a UF", () => {
    expect(getPromotionParticipant({ ...baseProduct, freeShippingRules: JSON.stringify({ carriersEnabled: true, carriers: [{ ...carrierRule, state: " sp " }] }) }, false)).toMatchObject({
      local: [], carriers: [carrierRule], global: false,
    });
  });

  it("não anuncia regras cadastradas cujo grupo está desligado", () => {
    expect(getPromotionParticipant({ ...baseProduct, freeShippingRules: { localEnabled: false, local: [localRule], carriersEnabled: false, carriers: [carrierRule] } }, false)).toBeNull();
  });

  it("combina grupos local e transportadoras ativos", () => {
    expect(getPromotionParticipant({ ...baseProduct, freeShippingRules: { localEnabled: true, local: [localRule], carriersEnabled: true, carriers: [carrierRule] } }, false)).toMatchObject({ local: [localRule], carriers: [carrierRule] });
  });

  it.each([true, 1, "1", "true", null, undefined])("inclui elegibilidade geral %s somente com campanha habilitada", globalFreeShippingEligible => {
    const product = { ...baseProduct, globalFreeShippingEligible };
    expect(getPromotionParticipant(product, false)).toBeNull();
    expect(getPromotionParticipant(product, true)).toMatchObject({ global: true, local: [], carriers: [] });
  });

  it.each([false, 0, "0", "false"])("respeita exclusão explícita da campanha geral (%s)", globalFreeShippingEligible => {
    expect(getPromotionParticipant({ ...baseProduct, globalFreeShippingEligible }, true)).toBeNull();
  });

  it.each([1, "1", "true", true])("aceita isActive SQL/serializado %s", isActive => {
    expect(getPromotionParticipant({ ...baseProduct, isActive }, true)?.id).toBe(42);
  });

  it("exclusão global não remove regras locais próprias", () => {
    expect(getPromotionParticipant({ ...baseProduct, globalFreeShippingEligible: 0, freeShippingRules: { localEnabled: true, local: [localRule] } }, true)).toMatchObject({ global: false, local: [localRule] });
  });

  it("tolera JSON inválido sem inventar regras e preserva a campanha geral", () => {
    const product = { ...baseProduct, freeShippingRules: "{invalid-json" };
    expect(getPromotionParticipant(product, false)).toBeNull();
    expect(getPromotionParticipant(product, true)).toMatchObject({ local: [], carriers: [], global: true });
  });

  it.each([null, undefined, ""])("não acrescenta separadores quando subtítulo está ausente (%s)", cardSubtitle => {
    expect(getPromotionParticipant({ ...baseProduct, cardSubtitle }, true)?.name).toBe("Adesivo");
  });

  it("não modifica o produto nem regras aninhadas recebidas", () => {
    const rules = { localEnabled: true, local: [{ ...localRule }], carriersEnabled: true, carriers: [{ ...carrierRule, state: " sp " }] };
    const product = { ...baseProduct, freeShippingRules: rules };
    const original = JSON.stringify(product);
    Object.freeze(rules.local[0]);
    Object.freeze(rules.carriers[0]);
    Object.freeze(rules.local);
    Object.freeze(rules.carriers);
    Object.freeze(rules);
    Object.freeze(product);
    const result = getPromotionParticipant(product, true)!;
    expect(JSON.stringify(product)).toBe(original);
    expect(result.local).not.toBe(rules.local);
    expect(result.local[0]).not.toBe(rules.local[0]);
    expect(result.carriers[0].state).toBe("SP");
    expect(rules.carriers[0].state).toBe(" sp ");
  });

  it("normaliza flags SQL 0/1 sem considerar a string 0 verdadeira", () => {
    expect([0, "0", false].map(promotionFlag)).toEqual([false, false, false]);
    expect([1, "1", true].map(promotionFlag)).toEqual([true, true, true]);
  });
});

describe("contratos de fonte da promoção na Home", () => {
  const home = read("client/src/pages/public/Home.tsx");
  const banner = read("client/src/components/home/FreeShippingBanner.tsx");
  const admin = read("client/src/pages/admin/AdminHomeBanners.tsx");
  const router = read("server/homePromotionRouter.ts");

  it("mantém Categories → Banner → Featured, sem duplicar o banner", () => {
    expect(home).toMatch(/<CategoriesCarousel\s*\/>[\s\S]*<FreeShippingBanner\s*\/>[\s\S]*<FeaturedProducts\s*\/>/);
    expect(home.match(/<FreeShippingBanner\s*\/>/g)).toHaveLength(1);
  });

  it.each([["público", banner], ["prévia administrativa", admin]])("preserva a imagem inteira em largura total e altura automática: %s", (_, source) => {
    const images = source.match(/<img\b[^>]*>/g) ?? [];
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image).toMatch(/className="[^"]*\bw-full\b/);
      expect(image).toMatch(/className="[^"]*\bh-auto\b/);
      expect(image).toContain("object-contain");
      expect(image).not.toContain("object-cover");
    }
  });

  it("consulta participantes somente com modal aberto e respeita banner inativo", () => {
    expect(banner).toMatch(/getParticipants\.useQuery\(undefined,\s*\{\s*enabled:\s*open/);
    expect(banner).toContain("<Dialog open={open} onOpenChange={setOpen}>");
    expect(banner).toContain("onClick={() => setOpen(true)}");
    expect(banner).toContain('aria-haspopup="dialog"');
    expect(banner).toContain("if (!banner?.isActive || !banner.imageUrl) return null;");
  });

  it("distingue exibição do banner de ativação das regras de frete", () => {
    expect(admin).toContain("Este controle só mostra ou oculta o banner. Não ativa nem desativa as regras de frete grátis.");
    expect(admin).toMatch(/<Switch\b[^>]*checked=\{draft\.isActive\}[^>]*onCheckedChange=\{isActive => setDraft/);
    expect(admin).not.toMatch(/(?:freeShippingEnabled|localEnabled|carriersEnabled)\s*:/);
  });

  it("mantém o título da Home e o status textual vinculado ao switch", () => {
    expect(admin).toContain("<CardTitle>Banner de Frete Grátis (Home)</CardTitle>");
    expect(admin).toMatch(/\{draft\.isActive \? "Ativo" : "Oculto"\}/);
    expect(admin).toMatch(/\{draft\.isActive \? "Ativo" : "Oculto"\}[\s\S]*?<Switch\b[^>]*checked=\{draft\.isActive\}/);
  });

  it("mantém a troca de imagem ligada ao input e ao upload validado", () => {
    expect(admin).toContain("Trocar / Enviar nova imagem");
    expect(admin).toContain("onClick={() => imageInput.current?.click()}");
    expect(admin).toContain('accept="image/png,image/jpeg,image/webp"');
    expect(admin).toMatch(/file\.size > 2 \* 1024 \* 1024/);
    expect(admin).toMatch(/fetch\("\/api\/upload",\s*\{ method: "POST", body: formData \}\)/);
    expect(admin).toContain("setDraft(current => ({ ...current, imageUrl: payload.url }))");
  });

  it("mantém a Home como consumidora do banner padrão e de getBanner", () => {
    expect(home).toContain("<FreeShippingBanner />");
    expect(banner).toContain("trpc.homePromotion.getBanner.useQuery");
    expect(banner).toMatch(/if \(!banner\?\.isActive \|\| !banner\.imageUrl\) return null;/);
    expect(read("shared/free-shipping-promotion.ts")).toContain("export const DEFAULT_FREE_SHIPPING_BANNER =");
    expect(read("shared/free-shipping-promotion.ts")).toMatch(/imageUrl:\s*"[^"]*truck|imageUrl:\s*"[^"]*frete/i);
  });

  it("confirma salvamento somente depois da mutation e invalidate, com toast fixo e deduplicado", () => {
    const handler = admin.slice(admin.indexOf("const handleSave = async"), admin.indexOf("const busy ="));
    expect(handler).toMatch(/await save\.mutateAsync\(draft\);\s*await utils\.homePromotion\.getBanner\.invalidate\(\);\s*toast\.success\("Banner salvo com sucesso"/);
    expect(handler).toContain('position: "top-right"');
    expect(handler).toContain('id: "home-free-shipping-banner-save"');
    expect(handler).toMatch(/duration:\s*3500/);
    expect(handler).toMatch(/catch\s*\(error\)\s*\{\s*toast\.error/);
    expect(handler.slice(handler.indexOf("catch"))).not.toContain("toast.success");
  });

  it("reserva saveBanner a admin/superadmin mesmo com sessão administrativa", () => {
    expect(router).toContain('!["admin", "superadmin"].includes(String((ctx as any).adminUser?.role))');
    expect(router).toContain('code: "FORBIDDEN"');
    expect(router).toContain("saveBanner: bannerAdminProcedure.input(");
  });
});

// Fluent mock do Drizzle, sem conexão real nem importação do appRouter completo.
function mockDb(resultSets: unknown[][] = []) {
  const queries: any[] = [];
  const onDuplicateKeyUpdate = vi.fn().mockResolvedValue(undefined);
  const values = vi.fn().mockReturnValue({ onDuplicateKeyUpdate });
  const db = {
    select: vi.fn((_fields: Record<string, unknown>) => {
      const rows = resultSets.shift() ?? [];
      const query: any = {
        from: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue(rows),
        then: (resolve: any, reject: any) => Promise.resolve(rows).then(resolve, reject),
      };
      queries.push(query);
      return query;
    }),
    insert: vi.fn().mockReturnValue({ values }),
  };
  mocks.getDb.mockResolvedValue(db);
  return { db, queries, values, onDuplicateKeyUpdate };
}
const caller = (role?: string) => homePromotionRouter.createCaller({ user: null, ...(role ? { adminUser: { role } } : {}) } as any);

describe("homePromotionRouter com banco e autenticação simulados", () => {
  it("nega gravação anônima antes de acessar o banco", async () => {
    await expect(caller().saveBanner(DEFAULT_FREE_SHIPPING_BANNER)).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it.each(["seller", "production", "colaborador", "user"])("nega gravação ao perfil %s", async role => {
    await expect(caller(role).saveBanner(DEFAULT_FREE_SHIPPING_BANNER)).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it.each(["admin", "superadmin"])("permite upsert id 1 e desativação por %s", async role => {
    const { db, values, onDuplicateKeyUpdate } = mockDb();
    const input = { imageUrl: "https://cdn.example.com/banner.png", isActive: false };
    await expect(caller(role).saveBanner(input)).resolves.toEqual({ success: true });
    expect(db.insert).toHaveBeenCalledWith(homePromotionSettings);
    expect(values).toHaveBeenCalledWith({ id: 1, ...input });
    expect(onDuplicateKeyUpdate).toHaveBeenCalledWith({ set: { ...input, updatedAt: expect.any(Date) } });
  });

  it.each([false, 0, "0"])("retorna banner salvo desativado publicamente (%s), sem substituir pelo padrão ativo", async isActive => {
    const imageUrl = "/manus-storage/public/custom.png";
    const { db, queries } = mockDb([[{ imageUrl, isActive }]]);
    await expect(caller().getBanner()).resolves.toEqual({ imageUrl, isActive: false });
    expect(db.select).toHaveBeenCalledWith({ imageUrl: homePromotionSettings.imageUrl, isActive: homePromotionSettings.isActive });
    expect(queries[0].where).toHaveBeenCalledWith(eq(homePromotionSettings.id, 1));
  });

  it("retorna arte padrão quando não existe configuração", async () => {
    mockDb([[]]);
    await expect(caller().getBanner()).resolves.toEqual(DEFAULT_FREE_SHIPPING_BANNER);
  });

  it.each(["http://example.com/banner.png", "javascript:alert(1)", "", "/other/banner.png"])("rejeita URL não permitida (%s)", async imageUrl => {
    await expect(caller("admin").saveBanner({ imageUrl, isActive: true })).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(mocks.getDb).not.toHaveBeenCalled();
  });

  it("mantém somente participantes locais quando campanha geral está desligada", async () => {
    const { db, queries } = mockDb([[{ enabled: 0 }], [baseProduct, { ...baseProduct, id: 43, freeShippingRules: { localEnabled: true, local: [localRule] } }]]);
    await expect(caller().getParticipants()).resolves.toMatchObject({ global: null, products: [{ id: 43, global: false, local: [localRule] }] });
    expect(queries[1].where).toHaveBeenCalledWith(eq(products.isActive, true));
    expect(Object.keys(db.select.mock.calls[0][0] as object).sort()).toEqual(["enabled", "maxDistanceKm", "maxWeightKg", "minOrderValue"]);
    expect(queries[0].from).toHaveBeenCalledWith(logisticsSettings);
  });

  it("normaliza campanha global SQL 1 e filtra produtos sem elegibilidade", async () => {
    mockDb([[{ enabled: 1, minOrderValue: "200", maxWeightKg: "5", maxDistanceKm: "15" }], [baseProduct, { ...baseProduct, id: 43, globalFreeShippingEligible: 0 }, { ...baseProduct, id: 44, isActive: 0 }]]);
    const result = await caller().getParticipants();
    expect(result.products).toEqual([{ id: 42, name: "Adesivo Vinil branco", local: [], carriers: [], global: true }]);
    expect(result.global).toMatchObject({ enabled: 1, minOrderValue: "200" });
  });

  it("retorna erro controlado quando o banco está indisponível", async () => {
    mocks.getDb.mockResolvedValue(null);
    await expect(caller().getBanner()).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
  });
});
