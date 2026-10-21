import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const schema = readFileSync(resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");
const db = readFileSync(resolve(import.meta.dirname, "../server/db.ts"), "utf8");
const router = readFileSync(resolve(import.meta.dirname, "../server/routers.ts"), "utf8");
const manager = readFileSync(resolve(import.meta.dirname, "../client/src/components/products/ProductVariationManager.tsx"), "utf8");
const migration = readFileSync(resolve(import.meta.dirname, "../drizzle/0094_create_product_variation_option_links.sql"), "utf8");
const groupMigration = readFileSync(resolve(import.meta.dirname, "../drizzle/0095_add_variation_type_to_product_option_links.sql"), "utf8");
const orderMigration = readFileSync(resolve(import.meta.dirname, "../drizzle/0096_add_product_variation_order.sql"), "utf8");

// Regressões estáticas: não inserem dados de teste no banco operacional.
describe("vínculo individual de opções globais por produto", () => {
  it("persiste relação exclusiva por IDs com cascata de produto e opção", () => {
    expect(schema).toContain('export const productVariationOptionLinks = mysqlTable(');
    expect(schema).toContain('uniqueIndex("productVariationOptionLinks_product_option_unique")');
    expect(schema).toContain('name: "pvopt_product_fk"');
    expect(schema).toContain('name: "pvopt_type_fk"');
    expect(schema).toContain('name: "pvopt_option_fk"');
    expect(schema).toContain('onDelete("cascade")');
  });

  it("substitui a seleção do produto de forma transacional e valida opções globais", () => {
    expect(db).toContain("export async function replaceProductVariationOptionLinks");
    expect(db).toContain("await db.transaction");
    expect(db).toContain("Uma ou mais opções de variação são inválidas ou não são globais.");
    expect(db).toContain("tx.delete(productVariationOptionLinks)");
    expect(db).toContain("tx.insert(productVariationOptionLinks).values");
  });

  it("consulta o catálogo pelo vínculo em vez de copiar texto das opções", () => {
    expect(db).toContain("export async function getProductVariationConfiguration");
    expect(db).toContain(".from(productVariationOptionLinks)");
    expect(db).toContain("eq(productVariationOptionLinks.variationOptionId, variationOptions.id)");
    expect(db).toContain("isNull(variationTypes.productId)");
    expect(db).toContain("Opções globais são referenciadas diretamente");
  });

  it("remove vínculos de produtos ao excluir uma opção global", () => {
    expect(db).toContain("await db.delete(productVariationOptionLinks)");
    expect(db).toContain("eq(productVariationOptionLinks.variationOptionId, id)");
  });

  it("remove um vínculo específico sem apagar as demais opções do produto", () => {
    expect(db).toContain("export async function removeProductVariationOptionLink(productId: number, variationTypeId: number, optionId: number)");
    expect(db).toContain("A opção informada não pertence ao grupo de variação selecionado.");
    expect(db).toContain("Esta opção já não está vinculada ao produto selecionado.");
    expect(db).toContain("eq(productVariationOptionLinks.productId, productId)");
    expect(db).toContain("eq(productVariationOptionLinks.variationTypeId, variationTypeId)");
    expect(db).toContain("eq(productVariationOptionLinks.variationOptionId, optionId)");
    expect(db).toContain("await tx.delete(productVariationOptionLinks).where(eq(productVariationOptionLinks.id, link.id))");
    expect(db).toContain("remainingOptionIds: remainingLinks.map");
    expect(router).toContain("removeProductOptionLink: adminAnyProcedure");
    expect(router).toContain("variationTypeId: z.number().int().positive()");
  });

  it("migra o grupo por ID e mantém a coluna obrigatória", () => {
    expect(groupMigration).toContain("ADD COLUMN `variationTypeId` INT NULL");
    expect(groupMigration).toContain("INNER JOIN `variationOptions` AS vo");
    expect(groupMigration).toContain("SET link.`variationTypeId` = vo.`variationTypeId`");
    expect(groupMigration).toContain("MODIFY COLUMN `variationTypeId` INT NOT NULL");
    expect(groupMigration).toContain("CONSTRAINT `pvopt_type_fk`");
  });

  it("expõe seleção e salvamento de opções no contrato administrativo", () => {
    expect(router).toContain("getProductOptionLinks: adminAnyProcedure");
    expect(router).toContain("saveProductOptionLinks: adminAnyProcedure");
    expect(router).toContain("replaceProductVariationOptionLinks(input.productId, input.optionIds)");
  });

	it("mantém estado isolado por produto e checkboxes reativos no painel", () => {
    expect(manager).toContain("const [draftOptionIds, setDraftOptionIds] = useState<number[]>([])");
    expect(manager).toContain("useEffect(() => {");
    expect(manager).toContain("const EMPTY_OPTION_IDS: number[] = [];");
    expect(manager).toContain("hasSameOptionIds(current, savedOptionIds) ? current : savedOptionIds");
		expect(manager).toContain("onCheckedChange={(value) => toggleOption(variationType.id, option.id, value === true)}");
		expect(manager).toContain("setProductOptionLink.mutateAsync({");
		expect(manager).toContain("variationTypeId,");
		expect(manager).toContain('Vincular ${option.name} a ${selectedProduct?.name ?? "produto"}');
	});

	it("expõe autosave individual com contrato administrativo e estado de feedback", () => {
		expect(db).toContain("export async function setProductVariationOptionLink(productId: number, variationTypeId: number, optionId: number, checked: boolean)");
		expect(db).toContain("if (checked && !existingLink)");
		expect(db).toContain("else if (!checked && existingLink)");
		expect(router).toContain("setProductOptionLink: adminAnyProcedure");
		expect(router).toContain("checked: z.boolean()");
		expect(manager).toContain('setAutoSaveStatus("saving")');
		expect(manager).toContain('role="status"');
		expect(manager).toContain('"Alterações salvas!"');
	});

	it("persiste a ordem de grupos e opções de forma isolada por produto", () => {
		expect(schema).toContain('export const productVariationTypeOrders = mysqlTable(');
		expect(schema).toContain('uniqueIndex("productVariationTypeOrders_product_type_unique")');
		expect(schema).toContain('position: int("position").notNull().default(0)');
		expect(orderMigration).toContain("ADD COLUMN `position` int NOT NULL DEFAULT 0");
		expect(orderMigration).toContain("CREATE TABLE `productVariationTypeOrders`");
		expect(db).toContain("export async function reorderProductVariationGroups(productId: number, variationTypeIds: number[])");
		expect(db).toContain("export async function reorderProductVariationOptions(productId: number, variationTypeId: number, optionIds: number[])");
		expect(db).toContain("A ordem recebida não corresponde às opções ativas do produto.");
		expect(router).toContain("reorderProductGroups: adminAnyProcedure");
		expect(router).toContain("reorderProductOptions: adminAnyProcedure");
	});

  it("migra somente configurações associadas a produtos ainda existentes", () => {
    expect(migration).toContain("JOIN `products` product ON product.`id` = legacyType.`productId`");
    expect(migration).toContain("INSERT IGNORE INTO `productVariationOptionLinks`");
    expect(migration).toContain("globalOption.`id`");
  });
});
