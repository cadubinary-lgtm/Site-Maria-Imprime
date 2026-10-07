import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/components/products/ProductVariationManager.tsx"), "utf8");

describe("gestão de variações de produto", () => {
  it("associa busca e escolhas de segmento e produto aos seus estados", () => {
    expect(source).toContain('htmlFor="variation-product-search"');
    expect(source).toContain('id="variation-product-search"');
    expect(source).toContain('aria-pressed={selectedSegmentId === null}');
    expect(source).toContain('aria-pressed={selectedProductId !== null && Number(selectedProductId) === Number(product.id)}');
    expect(source).toContain('(product) => Number(product.id) === Number(selectedProductId)');
  });

  it("oferece checkboxes acessíveis para cada opção global", () => {
    expect(source).toContain('aria-controls={`global-variation-options-${variationType.id}`}');
    expect(source).toContain('id={`global-variation-options-${variationType.id}`}');
    expect(source).toContain('<Checkbox');
    expect(source).toContain('aria-label={`Vincular ${option.name} a ${selectedProduct?.name ?? "produto"}`}');
  });

  it("mantém os cinco blocos de operação em uma fileira horizontal", () => {
    expect(source).toContain('grid-cols-[repeat(5,minmax(0,1fr))]');
    expect(source).toContain('min-w-[1398px]');
    expect(source).toContain('overflow-x-auto pb-2');
    expect(source).toContain('Variações do Produto');
    expect(source).toContain('renderProductVariationSummary()');
    expect(source).toContain('const activeProductVariations = useMemo');
    expect(source).toContain('renderGlobalColumn("comunicacao_visual", communicationVisualTypes)');
    expect(source).toContain('renderGlobalColumn("offset", offsetTypes)');
    expect(source).toContain('h-[calc(100vh-180px)]');
    expect(source.match(/min-h-\[138px\] shrink-0 border-b bg-gray-50 py-4/g)).toHaveLength(4);
    expect(source).toContain('overflow-y-auto');
    expect(source).toContain('Selecione um produto para marcar as opções deste grupo.');
    expect(source).not.toContain('Outras variações globais');
    expect(source).not.toContain('sticky bottom-4');
  });

  it("exibe o resumo em lista vertical preta e contador neutro", () => {
    expect(source).toContain('border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600');
    expect(source).toContain('h-3.5 w-3.5 text-gray-500');
    expect(source).toContain('aria-label={`${draftOptionIds.length} opções selecionadas`}');
    expect(source).toContain('aria-label={`Opções ativas de ${variationType.name}`}');
    expect(source).toContain('className="flex items-center gap-2 rounded-sm text-sm leading-5 text-black"');
    expect(source).not.toContain('import { Badge }');
    expect(source).not.toContain('<Badge key={option.id}');
  });

  it("recarrega os checks globais ao trocar o produto ativo", () => {
    expect(source).toContain("setSelectedProductId(productId)");
    expect(source).toContain("setDraftOptionIds([])");
    expect(source).toContain("const EMPTY_OPTION_IDS: number[] = [];");
    expect(source).toContain("const savedOptionIds = loadedOptionIds ?? EMPTY_OPTION_IDS;");
    expect(source).toContain("function hasSameOptionIds(current: number[], next: number[])");
    expect(source).toContain("hasSameOptionIds(current, savedOptionIds) ? current : savedOptionIds");
    expect(source).toContain("}, [selectedProductId, savedOptionIds]);");
    expect(source).toContain("const checked = draftOptionIdSet.has(option.id)");
  });

  it("não destaca o produto de ID zero enquanto a seleção está vazia", () => {
    expect(source).toContain("const selectedProduct = selectedProductId === null");
    expect(source).toContain('variant={selectedProductId !== null && Number(selectedProductId) === Number(product.id) ? "default" : "outline"}');
  });

	it("indica seleção e salvamento sem alterar a configuração de outro produto", () => {
		expect(source).not.toContain('Salvar opções');
		expect(source).toContain('const setProductOptionLink = trpc.adminVariations.setProductOptionLink.useMutation();');
		expect(source).toContain('setProductOptionLink.mutateAsync({');
		expect(source).toContain('setAutoSaveStatus("saving")');
		expect(source).toContain('"Alterações salvas!"');
		expect(source).toContain('utils.adminVariations.getProductOptionLinks.setData({ productId }, result.remainingOptionIds)');
		expect(source).toContain('utils.variations.getByProduct.invalidate({ productId })');
	});

	  it("permite remover uma opção diretamente do resumo e revalida as colunas globais", () => {
    expect(source).toContain("const removeProductOptionLink = trpc.adminVariations.removeProductOptionLink.useMutation();");
    expect(source).toContain("removeProductOptionLink.mutateAsync({ productId: selectedProductId, variationTypeId, optionId: option.id })");
    expect(source).toContain("result.remainingOptionIds");
    expect(source).toContain("utils.adminVariations.getProductOptionLinks.setData(");
    expect(source).toContain("setDraftOptionIds(result.remainingOptionIds)");
    expect(source).toContain("aria-label={`Remover ${option.name} de ${selectedProduct.name}`}");
    expect(source).toContain("<Trash2 className=\"h-3.5 w-3.5\" />");
	  });

  it("permite reordenar grupos e opções com atualização otimista e persistência automática", () => {
	    expect(source).toContain("const [draftTypeOrderIds, setDraftTypeOrderIds] = useState<number[]>([])");
	    expect(source).toContain("const [draftOptionOrderByType, setDraftOptionOrderByType] = useState<Record<number, number[]>>({})");
	    expect(source).toContain("const reorderProductGroups = trpc.adminVariations.reorderProductGroups.useMutation();");
	    expect(source).toContain("const reorderProductOptions = trpc.adminVariations.reorderProductOptions.useMutation();");
	    expect(source).toContain("draggable");
	    expect(source).toContain("setDraggedGroupId(variationType.id)");
	    expect(source).toContain("setDraggedOption({ typeId: variationType.id, optionId: option.id })");
	    expect(source).toContain("reorderProductGroups.mutateAsync");
	    expect(source).toContain("reorderProductOptions.mutateAsync");
    expect(source).toContain("queueOrderSave");
  });

  it("separa visualmente cada grupo ativo com uma faixa cinza discreta", () => {
    expect(source).toContain('className="space-y-2 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-2"');
  });
});
