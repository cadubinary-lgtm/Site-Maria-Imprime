import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, ChevronDown, ChevronRight, GripVertical, Loader2, Search, Trash2 } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

interface VariationOption {
  id: number;
  name: string;
  priceModifier: string | number;
  calculationType?: string | null;
}

interface GlobalVariationType {
  id: number;
  name: string;
  scope?: string | null;
  isRequired: boolean;
  options?: VariationOption[];
}

const SCOPE_PRESENTATION: Record<string, { title: string; description: string }> = {
  comunicacao_visual: {
    title: "Variações Comunicação Visual",
    description: "Opções globais para produtos de comunicação visual.",
  },
  offset: {
    title: "Variações Offset",
    description: "Opções globais para produtos de impressão Offset.",
  },
};

const EMPTY_OPTION_IDS: number[] = [];

function optionPriceLabel(value: string | number) {
  const parsed = Number(value ?? 0);
  if (!Number.isFinite(parsed) || parsed === 0) return null;
  return `${parsed > 0 ? "+" : ""}R$ ${parsed.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function hasSameOptionIds(current: number[], next: number[]) {
  return current.length === next.length && current.every((optionId, index) => optionId === next[index]);
}

function hasSameIds(current: number[], next: number[]) {
  return current.length === next.length && current.every((id, index) => id === next[index]);
}

export function ProductVariationManager() {
  const utils = trpc.useUtils();
  const [selectedSegmentId, setSelectedSegmentId] = useState<number | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [expandedTypes, setExpandedTypes] = useState<Set<number>>(new Set());
  const [draftOptionIds, setDraftOptionIds] = useState<number[]>([]);
  const [isCopyDialogOpen, setIsCopyDialogOpen] = useState(false);
  const [copySearchQuery, setCopySearchQuery] = useState("");
  const [copyTargetIds, setCopyTargetIds] = useState<number[]>([]);
  const [autoSaveStatus, setAutoSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const autosaveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const autosaveSequenceRef = useRef(0);
  const [draftTypeOrderIds, setDraftTypeOrderIds] = useState<number[]>([]);
  const [draftOptionOrderByType, setDraftOptionOrderByType] = useState<Record<number, number[]>>({});
  const [draggedGroupId, setDraggedGroupId] = useState<number | null>(null);
  const [draggedOption, setDraggedOption] = useState<{ typeId: number; optionId: number } | null>(null);
  const orderSequenceRef = useRef(0);

  const { data: products = [], isLoading: productsLoading } = trpc.products.getAll.useQuery();
  const { data: allSegments = [] } = trpc.segments.list.useQuery();
  const { data: segmentProductIds = [] } = trpc.products.getBySegmentId.useQuery(
    { segmentId: selectedSegmentId ?? 0 },
    { enabled: selectedSegmentId !== null },
  );
  const {
    data: globalVariationTypes = [],
    isLoading: globalsLoading,
    isError: globalsError,
    refetch: refetchGlobals,
  } = trpc.variations.getGlobal.useQuery(undefined, {
    staleTime: 60_000,
    retry: false,
  });
  const {
    data: selectedProductEditorData,
    isLoading: selectedOptionsLoading,
    isError: selectedOptionsError,
    refetch: refetchSelectedOptions,
  } = trpc.adminVariations.getProductEditorData.useQuery(
    { productId: selectedProductId ?? 0 },
    {
      enabled: selectedProductId !== null,
      staleTime: 30_000,
      retry: false,
    },
  );
  const loadedOptionIds = selectedProductEditorData?.optionIds;
  const selectedProductConfiguration = selectedProductEditorData?.configuration ?? [];
  const savedOptionIds = loadedOptionIds ?? EMPTY_OPTION_IDS;
  const setProductOptionLink = trpc.adminVariations.setProductOptionLink.useMutation();
  const reorderProductGroups = trpc.adminVariations.reorderProductGroups.useMutation();
  const reorderProductOptions = trpc.adminVariations.reorderProductOptions.useMutation();
  const removeProductOptionLink = trpc.adminVariations.removeProductOptionLink.useMutation();
  const copyProductOptions = trpc.adminVariations.copyProductOptionLinks.useMutation();

  useEffect(() => {
    if (selectedProductId === null) return;

    setDraftOptionIds((current) => (
      hasSameOptionIds(current, savedOptionIds) ? current : savedOptionIds
    ));
  }, [selectedProductId, savedOptionIds]);

  useEffect(() => {
    if (selectedProductId === null) return;
    const configuredTypes = selectedProductConfiguration as GlobalVariationType[];
    const nextTypeOrderIds = configuredTypes.map((variationType) => variationType.id);
    const nextOptionOrderByType = Object.fromEntries(
      configuredTypes.map((variationType) => [
        variationType.id,
        (variationType.options ?? []).map((option) => option.id),
      ]),
    ) as Record<number, number[]>;

    setDraftTypeOrderIds((current) => hasSameIds(current, nextTypeOrderIds) ? current : nextTypeOrderIds);
    setDraftOptionOrderByType((current) => {
      const currentKeys = Object.keys(current).sort();
      const nextKeys = Object.keys(nextOptionOrderByType).sort();
      const same = currentKeys.length === nextKeys.length
        && currentKeys.every((key, index) => key === nextKeys[index])
        && nextKeys.every((key) => hasSameIds(current[Number(key)] ?? [], nextOptionOrderByType[Number(key)] ?? []));
      return same ? current : nextOptionOrderByType;
    });
  }, [selectedProductId, selectedProductConfiguration]);

  const filteredProducts = useMemo(() => {
    const normalizedSearch = productSearchQuery.trim().toLocaleLowerCase("pt-BR");
    return (products as any[]).filter((product) => {
      const matchesSearch = !normalizedSearch || product.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch);
      const matchesSegment = selectedSegmentId === null || (segmentProductIds as number[]).includes(product.id);
      return matchesSearch && matchesSegment;
    });
  }, [products, productSearchQuery, selectedSegmentId, segmentProductIds]);

  const copyCandidates = useMemo(() => {
    const normalizedSearch = copySearchQuery.trim().toLocaleLowerCase("pt-BR");
    return (products as any[]).filter((product) => (
      product.id !== selectedProductId
      && (!normalizedSearch || product.name.toLocaleLowerCase("pt-BR").includes(normalizedSearch))
    ));
  }, [products, copySearchQuery, selectedProductId]);

  const variationTypesByScope = useMemo(() => {
    const groups = new Map<string, GlobalVariationType[]>();
    for (const variationType of globalVariationTypes as GlobalVariationType[]) {
      const key = variationType.scope || "padrao";
      groups.set(key, [...(groups.get(key) ?? []), variationType]);
    }
    return groups;
  }, [globalVariationTypes]);

  const communicationVisualTypes = variationTypesByScope.get("comunicacao_visual") ?? [];
  const offsetTypes = variationTypesByScope.get("offset") ?? [];

  const draftOptionIdSet = useMemo(() => new Set(draftOptionIds), [draftOptionIds]);
  // IDs podem chegar serializados como string em algumas respostas do gateway.
  // Normalizar a comparação evita que a linha fique destacada enquanto o resumo
  // e as colunas globais ainda entendem que nenhum produto foi selecionado.
  const selectedProduct = selectedProductId === null
    ? undefined
    : (products as any[]).find((product) => Number(product.id) === Number(selectedProductId));
  const orderedTypeIds = useMemo(() => {
    const allTypes = globalVariationTypes as GlobalVariationType[];
    const allTypeIds = allTypes.map((variationType) => variationType.id);
    const knownTypeIds = new Set(allTypeIds);
    return [
      ...draftTypeOrderIds.filter((typeId) => knownTypeIds.has(typeId)),
      ...allTypeIds.filter((typeId) => !draftTypeOrderIds.includes(typeId)),
    ];
  }, [globalVariationTypes, draftTypeOrderIds]);

  const activeProductVariations = useMemo<GlobalVariationType[]>(() => {
    const typesById = new Map((globalVariationTypes as GlobalVariationType[]).map((variationType) => [variationType.id, variationType]));
    const activeTypes: GlobalVariationType[] = [];
    for (const typeId of orderedTypeIds) {
      const variationType = typesById.get(typeId);
      if (!variationType) continue;
      const optionOrder = draftOptionOrderByType[typeId] ?? [];
      const optionsById = new Map((variationType.options ?? []).map((option) => [option.id, option]));
      const orderedOptions = [
        ...optionOrder.filter((optionId) => optionsById.has(optionId)),
        ...(variationType.options ?? []).map((option) => option.id).filter((optionId) => !optionOrder.includes(optionId)),
      ];
      const activeOptions = orderedOptions
        .map((optionId) => optionsById.get(optionId))
        .filter((option): option is VariationOption => Boolean(option && draftOptionIdSet.has(option.id)));
      if (activeOptions.length > 0) {
        activeTypes.push({
        ...variationType,
          options: activeOptions,
        });
      }
    }
    return activeTypes;
  }, [globalVariationTypes, orderedTypeIds, draftOptionOrderByType, draftOptionIdSet]);

  const selectProduct = (productId: number) => {
    autosaveSequenceRef.current += 1;
    orderSequenceRef.current += 1;
    setSelectedProductId(productId);
    setDraftOptionIds([]);
    setDraftTypeOrderIds([]);
    setDraftOptionOrderByType({});
    setDraggedGroupId(null);
    setDraggedOption(null);
    setAutoSaveStatus("idle");
    setIsCopyDialogOpen(false);
    setCopyTargetIds([]);
  };

  const toggleOption = (variationTypeId: number, optionId: number, checked: boolean) => {
    if (selectedProductId === null) return;
    const productId = selectedProductId;
    const sequence = ++autosaveSequenceRef.current;
    const feedbackSequence = ++orderSequenceRef.current;
    setDraftOptionIds((current) => {
      if (checked) return current.includes(optionId) ? current : [...current, optionId];
      return current.filter((id) => id !== optionId);
    });

    setAutoSaveStatus("saving");
    const operation = autosaveQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        const result = await setProductOptionLink.mutateAsync({
          productId,
          variationTypeId,
          optionId,
          checked,
        });
        utils.adminVariations.getProductOptionLinks.setData({ productId }, result.remainingOptionIds);
        return result;
      });
    autosaveQueueRef.current = operation.catch(() => undefined);

    void operation.then((result) => {
      if (sequence !== autosaveSequenceRef.current || feedbackSequence !== orderSequenceRef.current || selectedProductId !== productId) return;
      setDraftOptionIds(result.remainingOptionIds);
      setAutoSaveStatus("saved");
      void utils.variations.getByProduct.invalidate({ productId });
    }).catch((error) => {
      if (sequence !== autosaveSequenceRef.current || feedbackSequence !== orderSequenceRef.current || selectedProductId !== productId) return;
      setAutoSaveStatus("error");
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar esta opção.", {
        id: `autosave-variation-option-${productId}-${optionId}`,
      });
      void utils.adminVariations.getProductOptionLinks.invalidate({ productId });
    });
  };

  const queueOrderSave = (save: () => Promise<unknown>, rollback: () => void, description: string) => {
    if (selectedProductId === null) return;
    const productId = selectedProductId;
    const sequence = ++orderSequenceRef.current;
    setAutoSaveStatus("saving");
    const operation = autosaveQueueRef.current
      .catch(() => undefined)
      .then(save);
    autosaveQueueRef.current = operation.catch(() => undefined);

    void operation.then(() => {
      if (sequence !== orderSequenceRef.current || selectedProductId !== productId) return;
      setAutoSaveStatus("saved");
      void utils.variations.getByProduct.invalidate({ productId });
    }).catch((error) => {
      if (sequence !== orderSequenceRef.current || selectedProductId !== productId) return;
      rollback();
      setAutoSaveStatus("error");
      toast.error(error instanceof Error ? error.message : `Não foi possível salvar a ordem de ${description}.`, {
        id: `reorder-variation-${description}-${productId}`,
      });
    });
  };

  const moveGroup = (sourceTypeId: number, targetTypeId: number) => {
    if (selectedProductId === null || sourceTypeId === targetTypeId) return;
    const currentOrder = activeProductVariations.map((variationType) => variationType.id);
    const sourceIndex = currentOrder.indexOf(sourceTypeId);
    const targetIndex = currentOrder.indexOf(targetTypeId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const nextOrder = [...currentOrder];
    nextOrder.splice(sourceIndex, 1);
    nextOrder.splice(targetIndex, 0, sourceTypeId);
    const previousOrder = draftTypeOrderIds;
    setDraftTypeOrderIds(nextOrder);
    queueOrderSave(
      () => reorderProductGroups.mutateAsync({ productId: selectedProductId, variationTypeIds: nextOrder }),
      () => setDraftTypeOrderIds(previousOrder),
      "grupo",
    );
  };

  const moveOption = (variationTypeId: number, sourceOptionId: number, targetOptionId: number) => {
    if (selectedProductId === null || sourceOptionId === targetOptionId) return;
    const variationType = activeProductVariations.find((item) => item.id === variationTypeId);
    if (!variationType) return;
    const currentOrder = variationType.options?.map((option) => option.id) ?? [];
    const sourceIndex = currentOrder.indexOf(sourceOptionId);
    const targetIndex = currentOrder.indexOf(targetOptionId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const nextOrder = [...currentOrder];
    nextOrder.splice(sourceIndex, 1);
    nextOrder.splice(targetIndex, 0, sourceOptionId);
    const previousOrder = draftOptionOrderByType;
    setDraftOptionOrderByType((current) => ({ ...current, [variationTypeId]: nextOrder }));
    queueOrderSave(
      () => reorderProductOptions.mutateAsync({ productId: selectedProductId, variationTypeId, optionIds: nextOrder }),
      () => setDraftOptionOrderByType(previousOrder),
      "opção",
    );
  };

  const removeOptionFromProduct = async (option: VariationOption, variationTypeId: number) => {
    if (selectedProductId === null || removeProductOptionLink.isPending) return;
    try {
      const result = await removeProductOptionLink.mutateAsync({ productId: selectedProductId, variationTypeId, optionId: option.id });
      utils.adminVariations.getProductOptionLinks.setData(
        { productId: selectedProductId },
        result.remainingOptionIds,
      );
      setDraftOptionIds(result.remainingOptionIds);
      await utils.variations.getByProduct.invalidate({ productId: selectedProductId });
      toast.success("Variação removida do produto.", {
        description: `${option.name} foi desvinculada de ${selectedProduct?.name ?? "este produto"}.`,
        position: "top-right",
        duration: 3500,
        id: `remove-variation-option-${selectedProductId}-${option.id}`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover a variação.");
    }
  };

  const toggleExpanded = (typeId: number) => {
    setExpandedTypes((current) => {
      const next = new Set(current);
      if (next.has(typeId)) next.delete(typeId);
      else next.add(typeId);
      return next;
    });
  };

  const toggleCopyTarget = (productId: number, checked: boolean) => {
    setCopyTargetIds((current) => {
      if (checked) return current.includes(productId) ? current : [...current, productId];
      return current.filter((id) => id !== productId);
    });
  };

  const selectAllCopyTargets = () => {
    setCopyTargetIds((current) => (
      current.length === copyCandidates.length ? [] : copyCandidates.map((product) => product.id)
    ));
  };

  const openCopyDialog = () => {
    if (autoSaveStatus === "saving") {
      toast.error("Aguarde o salvamento automático terminar antes de copiar a configuração.");
      return;
    }
    setCopySearchQuery("");
    setCopyTargetIds([]);
    setIsCopyDialogOpen(true);
  };

  const copyConfiguration = async () => {
    if (selectedProductId === null || copyTargetIds.length === 0) return;
    try {
      const result = await copyProductOptions.mutateAsync({
        sourceProductId: selectedProductId,
        targetProductIds: copyTargetIds,
      });
      await Promise.all([
        ...result.targetProductIds.map((productId) =>
          utils.adminVariations.getProductOptionLinks.invalidate({ productId }),
        ),
        ...result.targetProductIds.map((productId) =>
          utils.variations.getByProduct.invalidate({ productId }),
        ),
      ]);
      setIsCopyDialogOpen(false);
      setCopyTargetIds([]);
      toast.success(`Configurações copiadas com sucesso para ${result.copiedTo} produto${result.copiedTo === 1 ? "" : "s"}!`, {
        description: "Os vínculos anteriores dos produtos de destino foram substituídos.",
        position: "top-right",
        duration: 3500,
        id: `copy-variation-options-${selectedProductId}-${result.targetProductIds.slice().sort((a, b) => a - b).join("-")}`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível copiar a configuração.");
    }
  };

  const renderVariationType = (variationType: GlobalVariationType) => {
    const expanded = expandedTypes.has(variationType.id);
    const activeOptions = (variationType.options ?? []).filter((option) => draftOptionIdSet.has(option.id)).length;

    return (
      <div key={variationType.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
        <button
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-gray-50"
          onClick={() => toggleExpanded(variationType.id)}
          aria-expanded={expanded}
          aria-controls={`global-variation-options-${variationType.id}`}
        >
          {expanded ? <ChevronDown className="h-4 w-4 text-gray-400" /> : <ChevronRight className="h-4 w-4 text-gray-400" />}
          <span className="flex-1 text-sm font-medium text-gray-800">{variationType.name}</span>
          <span className="text-xs text-gray-500">{activeOptions}/{variationType.options?.length ?? 0}</span>
        </button>
        {expanded && (
          <div id={`global-variation-options-${variationType.id}`} className="space-y-1 border-t bg-gray-50 p-2">
            {(variationType.options ?? []).length === 0 ? (
              <p className="px-2 py-3 text-xs text-gray-500">Nenhuma opção cadastrada neste tipo.</p>
            ) : (variationType.options ?? []).map((option) => {
              const checked = draftOptionIdSet.has(option.id);
              const price = optionPriceLabel(option.priceModifier);
              return (
                <label
                  key={option.id}
                  htmlFor={`product-${selectedProductId}-option-${option.id}`}
                  className="flex cursor-pointer items-center gap-3 rounded-md border border-transparent bg-white px-3 py-2 text-sm hover:border-pink-200 hover:bg-pink-50"
                >
                  <Checkbox
                    id={`product-${selectedProductId}-option-${option.id}`}
                    checked={checked}
                    onCheckedChange={(value) => toggleOption(variationType.id, option.id, value === true)}
                    aria-label={`Vincular ${option.name} a ${selectedProduct?.name ?? "produto"}`}
                  />
                  <span className="min-w-0 flex-1 text-gray-700">{option.name}</span>
                  {price && <span className="whitespace-nowrap text-xs text-gray-500">{price}</span>}
                  {checked && <Check className="h-4 w-4 text-emerald-600" aria-label="Opção selecionada" />}
                </label>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderGlobalColumn = (scope: "comunicacao_visual" | "offset", types: GlobalVariationType[]) => {
    const presentation = SCOPE_PRESENTATION[scope];
    return (
      <Card className="flex h-[calc(100vh-180px)] min-h-[520px] min-w-0 flex-col overflow-hidden border-gray-200 shadow-sm">
        <CardHeader className="min-h-[138px] shrink-0 border-b bg-gray-50 py-4">
          <CardTitle className="text-sm uppercase tracking-wide text-gray-600">{presentation.title}</CardTitle>
          <CardDescription>{presentation.description}</CardDescription>
        </CardHeader>
        <CardContent className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
          {!selectedProduct ? (
            <div className="flex min-h-36 items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 text-center text-sm text-gray-500">
              Selecione um produto para marcar as opções deste grupo.
            </div>
          ) : globalsError || selectedOptionsError ? (
            <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-red-200 bg-red-50 px-4 text-center text-sm text-red-700">
              <span>Não foi possível carregar as opções deste produto.</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-red-200 bg-white text-red-700 hover:bg-red-100"
                onClick={() => void Promise.all([refetchGlobals(), refetchSelectedOptions()])}
              >
                Tentar novamente
              </Button>
            </div>
          ) : globalsLoading || selectedOptionsLoading ? (
            <div className="flex min-h-36 items-center justify-center gap-2 text-sm text-gray-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando opções...
            </div>
          ) : types.length === 0 ? (
            <p className="rounded-lg border border-dashed border-gray-200 px-3 py-5 text-center text-sm text-gray-500">
              Nenhum tipo global cadastrado neste grupo.
            </p>
          ) : types.map(renderVariationType)}
        </CardContent>
      </Card>
    );
  };

  const renderProductVariationSummary = () => (
    <Card className="flex h-[calc(100vh-180px)] min-h-[520px] min-w-0 flex-col overflow-hidden border-gray-200 shadow-sm">
      <CardHeader className="min-h-[138px] shrink-0 border-b bg-gray-50 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-sm uppercase tracking-wide text-gray-600">Variações do Produto</CardTitle>
            <CardDescription>
              {selectedProduct ? `Resumo das opções ativas em ${selectedProduct.name}.` : "Selecione um produto para consultar as opções ativas."}
            </CardDescription>
          </div>
          {selectedProduct && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600"
                aria-label={`${draftOptionIds.length} opções selecionadas`}
              >
                <Check className="h-3.5 w-3.5 text-gray-500" aria-hidden="true" />
                {draftOptionIds.length} selecionada(s)
              </span>
              <Button type="button" size="sm" variant="outline" className="min-w-[210px] whitespace-nowrap" onClick={openCopyDialog}>
                <Copy className="mr-2 h-4 w-4" />
                Copiar Variação do Produto
              </Button>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  autoSaveStatus === "error" ? "text-red-600" : "text-gray-500"
                }`}
                role="status"
                aria-live="polite"
              >
                {autoSaveStatus === "saving" && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {autoSaveStatus === "saved" && <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />}
                {autoSaveStatus === "saving" ? "Salvando..." : autoSaveStatus === "saved" ? "Alterações salvas!" : autoSaveStatus === "error" ? "Falha ao salvar" : ""}
              </span>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {!selectedProduct ? (
          <div className="flex min-h-36 items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 text-center text-sm text-gray-500">
            Selecione um produto ao lado.
          </div>
        ) : globalsError || selectedOptionsError ? (
          <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-red-200 bg-red-50 px-4 text-center text-sm text-red-700">
            <span>Não foi possível atualizar o resumo deste produto.</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-red-200 bg-white text-red-700 hover:bg-red-100"
              onClick={() => void Promise.all([refetchGlobals(), refetchSelectedOptions()])}
            >
              Tentar novamente
            </Button>
          </div>
        ) : globalsLoading || selectedOptionsLoading ? (
          <div className="flex min-h-36 items-center justify-center gap-2 text-sm text-gray-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Atualizando resumo...
          </div>
        ) : activeProductVariations.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
            Nenhuma opção vinculada a este produto.
          </div>
        ) : activeProductVariations.map((variationType) => (
          <section
            key={variationType.id}
            className="space-y-2 rounded-md border border-gray-200 bg-gray-50 px-2.5 py-2"
            draggable
            onDragStart={() => setDraggedGroupId(variationType.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={() => {
              if (draggedGroupId !== null) moveGroup(draggedGroupId, variationType.id);
              setDraggedGroupId(null);
            }}
            onDragEnd={() => setDraggedGroupId(null)}
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-950">
              <GripVertical className="h-4 w-4 cursor-grab text-gray-400 active:cursor-grabbing" aria-hidden="true" />
              <span>{variationType.name}</span>
            </p>
            <ul className="space-y-1.5" aria-label={`Opções ativas de ${variationType.name}`}>
              {(variationType.options ?? []).map((option) => (
                <li
                  key={option.id}
                  className="flex items-center gap-2 rounded-sm text-sm leading-5 text-black"
                  draggable
                  onDragStart={(event) => {
                    event.stopPropagation();
                    setDraggedOption({ typeId: variationType.id, optionId: option.id });
                  }}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.stopPropagation();
                    if (draggedOption?.typeId === variationType.id) moveOption(variationType.id, draggedOption.optionId, option.id);
                    setDraggedOption(null);
                  }}
                  onDragEnd={() => setDraggedOption(null)}
                >
                  <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-gray-300 active:cursor-grabbing" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{option.name}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 shrink-0 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => void removeOptionFromProduct(option, variationType.id)}
                    disabled={removeProductOptionLink.isPending}
                    aria-label={`Remover ${option.name} de ${selectedProduct.name}`}
                    title="Remover variação"
                  >
                    {removeProductOptionLink.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </CardContent>
    </Card>
  );

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[1398px] grid-cols-[repeat(5,minmax(0,1fr))] items-start gap-3">
        <Card className="flex h-[calc(100vh-180px)] min-h-[520px] flex-col overflow-hidden border-gray-200 shadow-sm">
          <CardHeader className="min-h-[138px] shrink-0 border-b bg-gray-50 py-4">
            <CardTitle className="text-sm uppercase tracking-wide text-gray-600">Segmentos</CardTitle>
            <CardDescription>Filtre os produtos que serão configurados.</CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
            <Button
              type="button"
              variant={selectedSegmentId === null ? "default" : "ghost"}
              className="w-full justify-start"
              onClick={() => setSelectedSegmentId(null)}
              aria-pressed={selectedSegmentId === null}
            >
              Todos os segmentos
            </Button>
            {(allSegments as any[]).map((segment) => (
              <Button
                key={segment.id}
                type="button"
                variant={selectedSegmentId === segment.id ? "default" : "ghost"}
                className="w-full justify-start text-left"
                onClick={() => setSelectedSegmentId(segment.id)}
                aria-pressed={selectedSegmentId === segment.id}
              >
                {segment.name}
              </Button>
            ))}
          </CardContent>
        </Card>

        <Card className="flex h-[calc(100vh-180px)] min-h-[520px] flex-col overflow-hidden border-gray-200 shadow-sm">
          <CardHeader className="min-h-[138px] shrink-0 border-b bg-gray-50 py-4">
            <CardTitle className="text-sm uppercase tracking-wide text-gray-600">Produtos</CardTitle>
            <CardDescription>Escolha o produto que receberá as opções.</CardDescription>
          </CardHeader>
          <CardContent className="flex min-h-0 flex-1 flex-col space-y-3 overflow-hidden p-3">
            <Label htmlFor="variation-product-search" className="sr-only">Buscar produto</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                id="variation-product-search"
                className="pl-9"
                placeholder="Buscar produto..."
                value={productSearchQuery}
                onChange={(event) => setProductSearchQuery(event.target.value)}
              />
            </div>
            <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-1">
              {productsLoading ? (
                <p className="py-6 text-center text-sm text-gray-400">Carregando produtos...</p>
              ) : filteredProducts.length === 0 ? (
                <p className="py-6 text-center text-sm text-gray-400">Nenhum produto encontrado.</p>
              ) : filteredProducts.map((product) => (
                <Button
                  key={product.id}
                  type="button"
                  variant={selectedProductId !== null && Number(selectedProductId) === Number(product.id) ? "default" : "outline"}
                  className="w-full justify-start whitespace-normal text-left"
                  onClick={() => selectProduct(product.id)}
                  aria-pressed={selectedProductId !== null && Number(selectedProductId) === Number(product.id)}
                >
                  {product.name}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {renderProductVariationSummary()}
        {renderGlobalColumn("comunicacao_visual", communicationVisualTypes)}
        {renderGlobalColumn("offset", offsetTypes)}
      </div>

      <Dialog open={isCopyDialogOpen} onOpenChange={setIsCopyDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Copiar configuração para...</DialogTitle>
            <DialogDescription>
              As {savedOptionIds.length} opção(ões) salvas em <strong>{selectedProduct?.name}</strong> substituirão as configurações atuais dos produtos escolhidos.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <Label htmlFor="copy-configuration-search" className="sr-only">Buscar produto de destino</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                id="copy-configuration-search"
                className="pl-9"
                placeholder="Buscar produto de destino..."
                value={copySearchQuery}
                onChange={(event) => setCopySearchQuery(event.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button type="button" variant="ghost" size="sm" onClick={selectAllCopyTargets} disabled={copyCandidates.length === 0 || copyProductOptions.isPending}>
                {copyTargetIds.length === copyCandidates.length && copyCandidates.length > 0 ? "Desmarcar todos" : "Selecionar todos"}
              </Button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto rounded-lg border bg-gray-50 p-2">
              {copyCandidates.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-gray-500">Nenhum outro produto encontrado.</p>
              ) : copyCandidates.map((product) => {
                const checked = copyTargetIds.includes(product.id);
                return (
                  <label
                    key={product.id}
                    htmlFor={`copy-configuration-product-${product.id}`}
                    className="flex cursor-pointer items-center gap-3 rounded-md bg-white px-3 py-2.5 text-sm hover:bg-pink-50"
                  >
                    <Checkbox
                      id={`copy-configuration-product-${product.id}`}
                      checked={checked}
                      onCheckedChange={(value) => toggleCopyTarget(product.id, value === true)}
                    />
                    <span className="flex-1 font-medium text-gray-800">{product.name}</span>
                    {checked && <Check className="h-4 w-4 text-emerald-600" aria-label="Produto selecionado" />}
                  </label>
                );
              })}
            </div>
            <p className="text-xs text-gray-500">{copyTargetIds.length} produto(s) de destino selecionado(s).</p>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsCopyDialogOpen(false)} disabled={copyProductOptions.isPending}>
              Cancelar
            </Button>
            <Button type="button" onClick={copyConfiguration} disabled={copyTargetIds.length === 0 || copyProductOptions.isPending}>
              {copyProductOptions.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Copy className="mr-2 h-4 w-4" />}
              Copiar para {copyTargetIds.length || "os produtos selecionados"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
