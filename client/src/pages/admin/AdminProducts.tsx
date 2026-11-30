import AdminLayout from "@/components/AdminLayout";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Loader2, Edit2, Trash2, Plus, Search, X, Package, Copy, GripVertical } from "lucide-react";
import { getProductPaymentPrices, getProductPrice } from "@/lib/productPrice";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

import { ProductLogisticsTab } from "@/components/products/ProductLogisticsTab";
import { ProductImageUploader } from "@/components/products/ProductImageUploader";
import { AutoExpandingSpecificationTextarea } from "@/components/products/AutoExpandingSpecificationTextarea";
import MultiSegmentSelector from "@/components/MultiSegmentSelector";
import { DeliveryOptionsManager, type DeliveryOptionData } from "@/components/products/DeliveryOptionsManager";
import { GlobalCardSurchargeField } from "@/components/products/GlobalCardSurchargeField";
import { EDIT_PRODUCT_MODAL_LAYOUT, PRODUCT_FORM_PANEL } from "@/lib/new-product-layout";
import { getCardDescriptionLines, PRODUCT_CARD_DESCRIPTION_LINE_MAX_LENGTH, updateCardDescriptionLine } from "@/lib/product-card-description";
import { createProductEditSignature, hasUnsavedProductChanges, shouldInitializeProductEditSession } from "@/lib/product-edit-guard";
import { getProductEditDraftKey, parseProductEditDraft, serializeProductEditDraft } from "@/lib/product-edit-draft";
import { formatProductPriceInput, normalizeProductPriceInput, parseProductPriceInput } from "@/lib/product-price-input";
import { scheduleProductPriceAutoAdvance } from "@/lib/product-price-auto-advance";
import { normalizeArtworkUploadMode, type ArtworkUploadMode } from "@/lib/artwork-upload-mode";
import { calculateCardPriceFromBase } from "@/lib/cardPricing";
import { ProductPriceTiersEditor, apiTiersToDraft, draftTiersToPayload, type ProductPriceTierDraft } from "@/components/products/ProductPriceTiersEditor";

type EditPriceField = "price" | "pixPrice" | "cardPrice" | "resellerPrice" | "pricePerM2" | "pixPricePerM2" | "cardPricePerM2" | "resellerPricePerM2";
const DEFAULT_BRL_PRICE = "0,00";

function toBrazilianEditPrice(value: unknown): string {
  const formatted = formatProductPriceInput(String(value ?? ""));
  return formatted || DEFAULT_BRL_PRICE;
}

export default function AdminProducts() {
  const [location, navigate] = useLocation();
  const highlightedProductId = useMemo(() => {
    const productId = Number(new URLSearchParams(location.split("?")[1] || "").get("destacar"));
    return Number.isInteger(productId) && productId > 0 ? productId : null;
  }, [location]);
  const [recentlyCreatedProductId, setRecentlyCreatedProductId] = useState<number | null>(null);

  // ─── Estado de edição ─────────────────────────────────────────────────────
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editBaselineSignature, setEditBaselineSignature] = useState<string | null>(null);
  const [waitingInitialSegments, setWaitingInitialSegments] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<number | null>(null);
  const [editAutoSaveState, setEditAutoSaveState] = useState<"idle" | "waiting" | "saving" | "saved" | "error">("idle");
  const editAutoSaveTimerRef = useRef<number | null>(null);
  const [quickEditingId, setQuickEditingId] = useState<number | null>(null);
  const [quickPixPrice, setQuickPixPrice] = useState("");
  const [quickResellerPrice, setQuickResellerPrice] = useState("");
  const [quickCalculationType, setQuickCalculationType] = useState("unidade");
  const [searchQuery, setSearchQuery] = useState("");
  const [productStatusFilter, setProductStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [localProductOrder, setLocalProductOrder] = useState<number[] | null>(null);
  const [localSegmentProductOrder, setLocalSegmentProductOrder] = useState<number[] | null>(null);
  const [draggedProductId, setDraggedProductId] = useState<number | null>(null);
  const [selectedSegmentId, setSelectedSegmentId] = useState<number | null>(null);
  const [selectedProducts, setSelectedProducts] = useState<Set<number>>(new Set());
  const [productToDelete, setProductToDelete] = useState<any | null>(null);
  const [isBulkDeleteConfirmOpen, setIsBulkDeleteConfirmOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    name: "",
    cardSubtitle: "",
    description: "",
    price: "",
    pixPrice: "",
    maxInstallments: "12",
    cardPrice: "",
    resellerPrice: "",
    imageUrl: "",
    imageKey: "",
    galleryUrls: [] as string[],
    segment: "geral",
    segmentIds: [] as number[],
    calculationType: "unidade",
    pricePerM2: "",
    pixPricePerM2: "",
    cardPricePerM2: "",
    resellerPricePerM2: "",
    minWidth: "",
    maxWidth: "",
    minHeight: "",
    maxHeight: "",
    specifications: [] as { label: string; value: string }[],
    tags: [] as string[],
    tagPosition: "top-right" as string,
    cardDescription: "",
    artworkUploadMode: "full" as ArtworkUploadMode,
    templateId: null as number | null,
    priceTiers: [] as ProductPriceTierDraft[],
  });
  const lastCommittedEditFormRef = useRef<typeof editForm | null>(null);
  const [undoEditForm, setUndoEditForm] = useState<typeof editForm | null>(null);

  // ─── Queries & Mutations ──────────────────────────────────────────────────
  const { data: products, isLoading, refetch } = trpc.admin.getAllProducts.useQuery();
  const { data: productSegments } = trpc.productSegments.getProductSegments.useQuery(
    editingId || 0,
    { enabled: !!editingId }
  );
  const { data: editPriceTiers = [], isLoading: editPriceTiersLoading } = trpc.products.getPriceTiers.useQuery(
    { productId: editingId || 0 },
    { enabled: !!editingId },
  );
  const { data: availableSegments, isLoading: availableSegmentsLoading } = trpc.productSegments.getAllSegments.useQuery();
  const { data: selectedSegmentProducts, isLoading: selectedSegmentProductsLoading } = trpc.productSegments.getProductsBySegmentAdmin.useQuery(
    selectedSegmentId || 0,
    { enabled: selectedSegmentId !== null },
  );
  const { data: carriersData } = trpc.logistics.carriers.list.useQuery();
  const { data: templatesData = [] } = trpc.printTemplates.listAdmin.useQuery();
  const { data: cardPricing } = trpc.cardPricing.getAdmin.useQuery();
  const globalCardFeePercentage = Number(cardPricing?.cardFeePercentage ?? 0);

  const adminSegments = useMemo(() => {
    if (!availableSegments || availableSegments.length === 0) return [];
    return availableSegments.map((seg: any) => ({
      id: seg.id,
      name: seg.name,
      icon: typeof seg.icon === "string" && seg.icon.trim() ? seg.icon : null,
    }));
  }, [availableSegments]);

  const selectedSegmentProductIds = useMemo(
    () => new Set((selectedSegmentProducts || []).map((product: any) => product.id)),
    [selectedSegmentProducts],
  );

  const utils = trpc.useUtils();
  const updateProductMutation = trpc.admin.updateProduct.useMutation();
  const setProductActiveMutation = trpc.admin.setProductActive.useMutation({
    onMutate: async ({ id, isActive }) => {
      await utils.admin.getAllProducts.cancel();
      const previousProducts = utils.admin.getAllProducts.getData();
      utils.admin.getAllProducts.setData(undefined, (current) => current?.map((product) => product.id === id ? { ...product, isActive } : product));
      return { previousProducts };
    },
    onSuccess: async (_result, variables) => {
      await utils.admin.getAllProducts.invalidate();
      const product = products?.find((item) => item.id === variables.id);
      toast.success(variables.isActive ? "Produto ativado" : "Produto desativado", {
        description: `${product?.name ?? "Produto"} ${variables.isActive ? "voltou a aparecer" : "foi ocultado"} no catálogo público.`,
        position: "top-right",
        duration: 3500,
        id: `product-active-${variables.id}`,
      });
    },
    onError: (error, _variables, context) => {
      if (context?.previousProducts) utils.admin.getAllProducts.setData(undefined, context.previousProducts);
      toast.error("Não foi possível alterar o status do produto", { description: error.message, position: "top-right", id: "product-active-error" });
    },
  });
  const reorderProductsMutation = trpc.admin.reorderProducts.useMutation();
  const updateSegmentsMutation = trpc.productSegments.updateSegments.useMutation();
  const deleteProductMutation = trpc.admin.deleteProduct.useMutation({
    onSuccess: () => { utils.admin.getAllProducts.invalidate(); },
  });
  const deleteMultipleProductsMutation = trpc.admin.deleteMultipleProducts.useMutation({
    onSuccess: () => { utils.admin.getAllProducts.invalidate(); },
  });

  useEffect(() => {
    if (highlightedProductId === null) return;
    setRecentlyCreatedProductId(highlightedProductId);
    const timer = window.setTimeout(() => {
      setRecentlyCreatedProductId(null);
      navigate("/admin/produtos", { replace: true });
    }, 9000);
    return () => window.clearTimeout(timer);
  }, [highlightedProductId, navigate]);

  useEffect(() => {
    setLocalSegmentProductOrder(null);
  }, [selectedSegmentId]);

  // ─── Sincronizar segmentos ao editar ─────────────────────────────────────
  useEffect(() => {
    if (!shouldInitializeProductEditSession(editingId, waitingInitialSegments, productSegments) || editingId === null || !productSegments || editPriceTiersLoading) return;
    const productId = editingId;

    let nextForm = {
      ...editForm,
      segmentIds: productSegments.map((segment) => segment.id),
      priceTiers: apiTiersToDraft(editPriceTiers as any),
    };
    const committedForm = nextForm;
    const baselineSignature = createProductEditSignature(nextForm);
    const draft = typeof window !== "undefined"
      ? parseProductEditDraft(window.localStorage.getItem(getProductEditDraftKey(productId)))
      : null;

    if (draft?.baselineSignature === baselineSignature) {
      nextForm = draft.form;
      setDraftSavedAt(draft.savedAt);
      toast.info("Rascunho recuperado", {
        description: "As alterações locais deste produto foram restauradas.",
        position: "top-right",
        id: `product-draft-restored-${productId}`,
      });
    } else {
      setDraftSavedAt(null);
    }

    setEditForm(nextForm);
    setEditBaselineSignature(baselineSignature);
    lastCommittedEditFormRef.current = committedForm;
    setUndoEditForm(null);
    setWaitingInitialSegments(false);
  }, [editPriceTiers, editPriceTiersLoading, editingId, productSegments, waitingInitialSegments]);

  useEffect(() => {
    if (!editingId || !editBaselineSignature || !hasUnsavedProductChanges(editBaselineSignature, editForm)) return;

    const timeout = window.setTimeout(() => {
      const savedAt = Date.now();
      window.localStorage.setItem(
        getProductEditDraftKey(editingId),
        serializeProductEditDraft({
          version: 1,
          savedAt,
          baselineSignature: editBaselineSignature,
          form: editForm,
        }),
      );
      setDraftSavedAt(savedAt);
    }, 700);

    return () => window.clearTimeout(timeout);
  }, [editBaselineSignature, editForm, editingId]);

  const handleSegmentsChange = useCallback((segmentIds: number[]) => {
    setEditForm((prev) => ({ ...prev, segmentIds }));
  }, []);

  const finalizeEditPrice = useCallback((field: EditPriceField, syncBasePrice = false) => {
    setEditForm((prev) => {
      const formatted = toBrazilianEditPrice(prev[field]);
      if (formatted === prev[field]) return prev;
      return {
        ...prev,
        [field]: formatted,
        ...(syncBasePrice ? { price: formatted } : {}),
      };
    });
  }, []);

  const isEditFormReadyForAutoSave = useCallback(() => {
    if (!editForm.name.trim()) return false;
    const measureBased = isMeasureBased(editForm.calculationType);
    if (!measureBased) return parseProductPriceInput(editForm.pixPrice) > 0;
    const widthValid = parseFloat(editForm.minWidth) > 0 && parseFloat(editForm.maxWidth) > parseFloat(editForm.minWidth);
    const heightValid = parseFloat(editForm.minHeight) > 0 && parseFloat(editForm.maxHeight) > parseFloat(editForm.minHeight);
    return parseProductPriceInput(editForm.pixPricePerM2) > 0 && widthValid && heightValid;
  }, [editForm]);

  // ─── Editar produto ───────────────────────────────────────────────────────
  // ─── Filtro ───────────────────────────────────────────────────────────────
  const orderedProducts = useMemo(() => {
    const source = products || [];
    if (!localProductOrder) return source;
    const byId = new Map(source.map((product: any) => [product.id, product]));
    const ordered = localProductOrder.map((id) => byId.get(id)).filter(Boolean);
    return [...ordered, ...source.filter((product: any) => !localProductOrder.includes(product.id))];
  }, [products, localProductOrder]);

  const orderedSegmentProducts = useMemo(() => {
    const source = products || [];
    const byId = new Map(source.map((product: any) => [product.id, product]));
    const segmentIds = localSegmentProductOrder ?? (selectedSegmentProducts || []).map((product: any) => product.id);
    return segmentIds.map((id) => byId.get(id)).filter(Boolean);
  }, [products, localSegmentProductOrder, selectedSegmentProducts]);

  const productsInCurrentView = selectedSegmentId === null ? orderedProducts : orderedSegmentProducts;
  const canReorderProducts = productStatusFilter === "all" && !searchQuery.trim();
  const filteredProducts = productsInCurrentView.filter((product: any) => {
    const matchesStatus = productStatusFilter === "all"
      || (productStatusFilter === "active" && Boolean(product.isActive))
      || (productStatusFilter === "inactive" && !Boolean(product.isActive));
    return matchesStatus && product.name.toLowerCase().includes(searchQuery.toLowerCase());
  }) || [];

  const handleProductDrop = async (targetProductId: number) => {
    if (!canReorderProducts || draggedProductId === null || draggedProductId === targetProductId || reorderProductsMutation.isPending) return;
    const oldIndex = productsInCurrentView.findIndex((product: any) => product.id === draggedProductId);
    const newIndex = productsInCurrentView.findIndex((product: any) => product.id === targetProductId);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = [...productsInCurrentView];
    const [moved] = next.splice(oldIndex, 1);
    next.splice(newIndex, 0, moved);
    const nextIds = next.map((product: any) => product.id);
    if (selectedSegmentId === null) setLocalProductOrder(nextIds);
    else setLocalSegmentProductOrder(nextIds);
    setDraggedProductId(null);
    try {
      await reorderProductsMutation.mutateAsync({ productIds: nextIds, segmentId: selectedSegmentId ?? undefined });
      await utils.admin.getAllProducts.invalidate();
      if (selectedSegmentId !== null) {
        await utils.productSegments.getProductsBySegmentAdmin.invalidate(selectedSegmentId);
        setLocalSegmentProductOrder(null);
      } else {
        setLocalProductOrder(null);
      }
      toast.success("Ordem dos produtos atualizada", { description: "A nova posição foi salva no catálogo.", position: "top-right", id: "product-order-updated" });
    } catch (error) {
      setLocalProductOrder(null);
      setLocalSegmentProductOrder(null);
      toast.error("Não foi possível alterar a posição", { description: error instanceof Error ? error.message : "Tente novamente.", position: "top-right", id: "product-order-error" });
    }
  };

  const handleEdit = (product: any) => {
    setEditingId(product.id);
    setEditBaselineSignature(null);
    setWaitingInitialSegments(true);
    setDraftSavedAt(null);
    setEditAutoSaveState("idle");
    lastCommittedEditFormRef.current = null;
    setUndoEditForm(null);
    let parsedGallery: string[] = [];
    try {
      if (product.galleryUrls) parsedGallery = JSON.parse(product.galleryUrls);
    } catch {}
    setEditForm((prev) => ({
      ...prev,
      name: product.name,
      cardSubtitle: product.cardSubtitle || "",
      description: product.description || "",
      price: toBrazilianEditPrice(product.price),
      pixPrice: toBrazilianEditPrice(product.pixPrice ?? product.price),
      maxInstallments: String(Math.min(12, Math.max(1, Number(product.maxInstallments ?? 12)))),
      cardPrice: toBrazilianEditPrice(product.pixPrice ?? product.price),
      resellerPrice: toBrazilianEditPrice(product.resellerPrice),
      imageUrl: product.imageUrl || "",
      imageKey: product.imageKey || "",
      galleryUrls: parsedGallery,
      segment: product.segment || "geral",
      calculationType: product.calculationType || "unidade",
      pricePerM2: toBrazilianEditPrice(product.pricePerM2),
      pixPricePerM2: toBrazilianEditPrice(product.pixPricePerM2 ?? product.pricePerM2),
      cardPricePerM2: toBrazilianEditPrice(product.pixPricePerM2 ?? product.pricePerM2),
      resellerPricePerM2: toBrazilianEditPrice(product.resellerPricePerM2),
      minWidth: product.minWidth ? product.minWidth.toString() : "",
      maxWidth: product.maxWidth ? product.maxWidth.toString() : "",
      minHeight: product.minHeight ? product.minHeight.toString() : "",
      maxHeight: product.maxHeight ? product.maxHeight.toString() : "",
      specifications: (() => {
        try { return product.specifications ? JSON.parse(product.specifications) : []; } catch { return []; }
      })(),
      tags: (() => {
        try { return product.tags ? JSON.parse(product.tags) : []; } catch { return []; }
      })(),
      tagPosition: product.tagPosition || "top-right",
      cardDescription: product.cardDescription || "",
      artworkUploadMode: normalizeArtworkUploadMode(product.artworkUploadMode, product.showArtworkUpload),
      templateId: product.templateId ?? null,
    }));
  };

  const closeEditSession = () => {
    if (editingId && editBaselineSignature && hasUnsavedProductChanges(editBaselineSignature, editForm)) {
      const savedAt = Date.now();
      window.localStorage.setItem(getProductEditDraftKey(editingId), serializeProductEditDraft({ version: 1, savedAt, baselineSignature: editBaselineSignature, form: editForm }));
    } else if (editingId) {
      window.localStorage.removeItem(getProductEditDraftKey(editingId));
    }
    setEditingId(null);
    setEditBaselineSignature(null);
    setWaitingInitialSegments(false);
    setDraftSavedAt(null);
    setEditAutoSaveState("idle");
    lastCommittedEditFormRef.current = null;
    setUndoEditForm(null);
  };

  const requestEditClose = () => {
    closeEditSession();
  };

  const handleUndoLastAutoSave = () => {
    if (!undoEditForm || editAutoSaveState !== "saved") return;

    setUndoEditForm(null);
    setEditForm(undoEditForm);
    setEditAutoSaveState("waiting");
    toast.info("Revertendo a última alteração", {
      description: "A versão anterior será salva automaticamente em instantes.",
      position: "top-right",
    });
  };

  const isMeasureBased = (calculationType: string) =>
    calculationType === "m2" || calculationType === "metro_linear";

  const startQuickEdit = (product: any) => {
    const calculationType = product.calculationType || "unidade";
    const measureBased = isMeasureBased(calculationType);
    setQuickEditingId(product.id);
    setQuickCalculationType(calculationType);
    setQuickPixPrice(toBrazilianEditPrice(measureBased ? product.pixPricePerM2 ?? product.pricePerM2 : product.pixPrice ?? product.price));
    setQuickResellerPrice(toBrazilianEditPrice(measureBased ? product.resellerPricePerM2 : product.resellerPrice));
  };

  const toggleQuickEdit = (product: any) => {
    if (quickEditingId === product.id) {
      setQuickEditingId(null);
      return;
    }
    startQuickEdit(product);
  };

  const handleQuickPricingSave = async (product: any) => {
    const normalizePrice = (value: string) => normalizeProductPriceInput(value);
    const normalizedPixPrice = normalizePrice(quickPixPrice);
    const normalizedResellerPrice = normalizePrice(quickResellerPrice);
    const numericPixPrice = Number.parseFloat(normalizedPixPrice);
    const numericResellerPrice = normalizedResellerPrice ? Number.parseFloat(normalizedResellerPrice) : 0;
    const hasResellerPrice = Number.isFinite(numericResellerPrice) && numericResellerPrice > 0;

    if (!Number.isFinite(numericPixPrice) || numericPixPrice <= 0) {
      toast.error("Informe um preço via Pix maior que R$ 0,00");
      return;
    }
    if (!Number.isFinite(numericResellerPrice) || numericResellerPrice < 0) {
      toast.error("O preço revendedor deve ser maior que R$ 0,00 ou ficar em branco");
      return;
    }

    try {
      const measureBased = isMeasureBased(quickCalculationType);
      await updateProductMutation.mutateAsync({
        id: product.id,
        name: product.name,
        description: product.description || undefined,
        price: measureBased ? String(product.price ?? "0") : normalizedPixPrice,
        pixPrice: measureBased ? String(product.pixPrice ?? product.price ?? "0") : normalizedPixPrice,
        cardPrice: measureBased ? undefined : normalizedPixPrice,
        resellerPrice: measureBased ? undefined : (hasResellerPrice ? normalizedResellerPrice : ""),
        segment: product.segment || "geral",
        imageUrl: product.imageUrl || undefined,
        calculationType: quickCalculationType as "m2" | "metro_linear" | "pacote" | "unidade",
        pricePerM2: measureBased ? normalizedPixPrice : undefined,
        pixPricePerM2: measureBased ? normalizedPixPrice : undefined,
        cardPricePerM2: measureBased ? normalizedPixPrice : undefined,
        resellerPricePerM2: measureBased ? (hasResellerPrice ? normalizedResellerPrice : "") : undefined,
      });
      await utils.admin.getAllProducts.invalidate();
      setQuickEditingId(null);
      toast.success("Preço atualizado com sucesso", {
        description: `${product.name}: ${quickCalculationType === "m2" ? "valor por m²" : quickCalculationType === "metro_linear" ? "valor por metro linear" : "valor-base"} salvo.`,
        position: "top-right",
        duration: 3500,
        id: `quick-pricing-${product.id}`,
      });
    } catch (error) {
      console.error("Erro na edição rápida de preço:", error);
      toast.error("Não foi possível atualizar o preço do produto");
    }
  };

  const handleSave = async (automatic = false) => {
    if (!editingId) return;
    if (!editForm.name.trim()) { toast.error("Nome do produto é obrigatório"); return; }
    if ((editForm as any).calculationType !== "m2" && (editForm as any).calculationType !== "metro_linear") {
      if (!(editForm as any).pixPrice || parseProductPriceInput((editForm as any).pixPrice) <= 0) { toast.error("Preço via Pix é obrigatório e deve ser maior que 0"); return; }
    }

    if (isMeasureBased((editForm as any).calculationType)) {
      if (!(editForm as any).pixPricePerM2 || parseProductPriceInput((editForm as any).pixPricePerM2) <= 0) { toast.error(`Preço via Pix por ${(editForm as any).calculationType === "metro_linear" ? "metro linear" : "m²"} é obrigatório`); return; }
      if (!(editForm as any).minWidth || parseFloat((editForm as any).minWidth) <= 0) { toast.error("Largura mínima é obrigatória"); return; }
      if (!(editForm as any).maxWidth || parseFloat((editForm as any).maxWidth) <= 0) { toast.error("Largura máxima é obrigatória"); return; }
      if (!(editForm as any).minHeight || parseFloat((editForm as any).minHeight) <= 0) { toast.error("Altura mínima é obrigatória"); return; }
      if (!(editForm as any).maxHeight || parseFloat((editForm as any).maxHeight) <= 0) { toast.error("Altura máxima é obrigatória"); return; }
      if (parseFloat((editForm as any).minWidth) >= parseFloat((editForm as any).maxWidth)) { toast.error("Largura máxima deve ser maior que a mínima"); return; }
      if (parseFloat((editForm as any).minHeight) >= parseFloat((editForm as any).maxHeight)) { toast.error("Altura máxima deve ser maior que a mínima"); return; }
    }

    const previouslyCommittedForm = lastCommittedEditFormRef.current;
    try {
      await updateProductMutation.mutateAsync({
        id: editingId,
        name: editForm.name,
        cardSubtitle: editForm.cardSubtitle.trim() || undefined,
        description: editForm.description,
        price: normalizeProductPriceInput(isMeasureBased((editForm as any).calculationType) ? editForm.price : (editForm as any).pixPrice),
        pixPrice: normalizeProductPriceInput((editForm as any).pixPrice),
        cardPrice: normalizeProductPriceInput((editForm as any).pixPrice),
        maxInstallments: Math.min(12, Math.max(1, Number((editForm as any).maxInstallments || 12))),
        resellerPrice: normalizeProductPriceInput((editForm as any).resellerPrice),
        segment: editForm.segment || "geral",
        imageUrl: editForm.imageUrl,
        imageKey: (editForm as any).imageKey || undefined,
        galleryUrls: (editForm as any).galleryUrls?.length > 0 ? JSON.stringify((editForm as any).galleryUrls) : undefined,
        calculationType: (editForm as any).calculationType,
        pricePerM2: isMeasureBased((editForm as any).calculationType) ? normalizeProductPriceInput((editForm as any).pixPricePerM2) : undefined,
        pixPricePerM2: isMeasureBased((editForm as any).calculationType) ? normalizeProductPriceInput((editForm as any).pixPricePerM2) : undefined,
        cardPricePerM2: isMeasureBased((editForm as any).calculationType) ? normalizeProductPriceInput((editForm as any).pixPricePerM2) : undefined,
        resellerPricePerM2: isMeasureBased((editForm as any).calculationType) ? normalizeProductPriceInput((editForm as any).resellerPricePerM2) || "" : undefined,
        minWidth: isMeasureBased((editForm as any).calculationType) ? (editForm as any).minWidth : undefined,
        maxWidth: isMeasureBased((editForm as any).calculationType) ? (editForm as any).maxWidth : undefined,
        minHeight: isMeasureBased((editForm as any).calculationType) ? (editForm as any).minHeight : undefined,
        maxHeight: isMeasureBased((editForm as any).calculationType) ? (editForm as any).maxHeight : undefined,
        specifications: (editForm as any).specifications?.length > 0 ? JSON.stringify((editForm as any).specifications) : undefined,
        tags: (editForm as any).tags !== undefined ? JSON.stringify((editForm as any).tags || []) : undefined,
        tagPosition: (editForm as any).tagPosition || "top-right",
        cardDescription: (editForm as any).cardDescription?.trim() || "",
        artworkUploadMode: editForm.artworkUploadMode,
        showArtworkUpload: editForm.artworkUploadMode !== "hidden",
        templateId: (editForm as any).templateId ?? null,
        priceTiers: editForm.calculationType === "unidade" ? draftTiersToPayload(editForm.priceTiers) : [],
      });
      await updateSegmentsMutation.mutateAsync({
        productId: editingId,
        segmentIds: Array.from(new Set(editForm.segmentIds)).filter(Number.isFinite),
      });
      const signature = createProductEditSignature(editForm);
      setEditBaselineSignature(signature);
      if (automatic && previouslyCommittedForm && createProductEditSignature(previouslyCommittedForm) !== signature) {
        setUndoEditForm(previouslyCommittedForm);
      }
      lastCommittedEditFormRef.current = editForm;
      window.localStorage.removeItem(getProductEditDraftKey(editingId));
      setDraftSavedAt(null);
      setEditAutoSaveState("saved");
      await utils.admin.getAllProducts.invalidate();
      await refetch();
      if (!automatic) {
        toast.success("Produto atualizado com sucesso!", {
          description: "As alterações foram salvas e já estão refletidas no catálogo.",
          position: "top-right",
          duration: 3500,
        });
      }
      return true;
    } catch (error) {
      console.error("Erro ao atualizar produto:", error);
      const detail = error instanceof Error ? error.message : "Não foi possível concluir o salvamento.";
      setEditAutoSaveState("error");
      if (!automatic) toast.error("Erro ao atualizar produto", { description: detail, position: "top-right" });
      return false;
    }
  };

  useEffect(() => {
    if (!editingId || !editBaselineSignature || !hasUnsavedProductChanges(editBaselineSignature, editForm)) return;
    if (!isEditFormReadyForAutoSave()) {
      setEditAutoSaveState("waiting");
      return;
    }

    setEditAutoSaveState("waiting");
    if (editAutoSaveTimerRef.current) window.clearTimeout(editAutoSaveTimerRef.current);
    editAutoSaveTimerRef.current = window.setTimeout(async () => {
      setEditAutoSaveState("saving");
      await handleSave(true);
    }, 900);

    return () => {
      if (editAutoSaveTimerRef.current) window.clearTimeout(editAutoSaveTimerRef.current);
    };
  }, [editingId, editBaselineSignature, editForm, isEditFormReadyForAutoSave]);

  // ─── Seleção múltipla ─────────────────────────────────────────────────────
  const handleToggleProduct = (id: number) => {
    const newSelected = new Set(selectedProducts);
    if (newSelected.has(id)) { newSelected.delete(id); } else { newSelected.add(id); }
    setSelectedProducts(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedProducts.size === filteredProducts.length) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(filteredProducts.map((p: any) => p.id)));
    }
  };

  const handleDeleteMultiple = () => {
    if (selectedProducts.size === 0) { toast.error("Selecione pelo menos um produto"); return; }
    setIsBulkDeleteConfirmOpen(true);
  };

  const handleConfirmDeleteMultiple = async () => {
    const productIds = Array.from(selectedProducts);
    if (productIds.length === 0) return;
    try {
      await deleteMultipleProductsMutation.mutateAsync({ ids: productIds });
      toast.success(`${productIds.length} produto(s) removido(s) com sucesso!`);
      setSelectedProducts(new Set());
      setIsBulkDeleteConfirmOpen(false);
    } catch (error) { toast.error("Erro ao remover produtos"); }
  };


  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    const productId = productToDelete.id;
    try {
      utils.admin.getAllProducts.setData(undefined, (old: any) => old ? old.filter((p: any) => p.id !== productId) : old);
      await deleteProductMutation.mutateAsync({ id: productId });
      toast.success("Produto removido com sucesso!");
      setProductToDelete(null);
    } catch (error) {
      utils.admin.getAllProducts.invalidate();
      toast.error("Erro ao remover produto");
    }
  };

  if (isLoading || (selectedSegmentId !== null && selectedSegmentProductsLoading)) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" aria-label="Carregando produtos" />
      </div>
    );
  }

  return (
    <AdminLayout>
    <div className="admin-visual-system space-y-6">
      {/* Cabeçalho da página */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Produtos</h1>
          <p className="text-sm text-gray-500 mt-1">Gerencie o catálogo de produtos da gráfica</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            className="bg-pink-600 hover:bg-pink-700"
            onClick={() => navigate("/admin/variacoes")}
          >
            <span className="mr-2">⚙</span> Gerenciar Variações
          </Button>
          <Button
            className="bg-pink-600 hover:bg-pink-700"
            onClick={() => navigate("/admin/novo-produto")}
          >
            <Plus className="w-4 h-4 mr-2" /> Novo Produto
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[12.5rem_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-4 xl:self-start">
          <Card className="border-gray-200 shadow-sm">
            <CardContent className="p-4">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-gray-900">Segmentos</h2>
                <p className="mt-1 text-xs text-gray-500">Filtre a listagem por categoria.</p>
              </div>
              <nav aria-label="Filtrar produtos administrativos por segmento" className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-1">
                <Button
                  type="button"
                  variant={selectedSegmentId === null ? "default" : "outline"}
                  onClick={() => {
                    setSelectedSegmentId(null);
                    setSelectedProducts(new Set());
                  }}
                  aria-pressed={selectedSegmentId === null}
                  className={`h-auto justify-start whitespace-normal px-3 py-2 text-left text-sm ${selectedSegmentId === null ? "bg-pink-600 hover:bg-pink-700" : "border-gray-200 text-gray-700 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-700"}`}
                >
                  Todos os segmentos
                </Button>
                {availableSegmentsLoading ? (
                  <div className="col-span-full flex items-center gap-2 px-2 py-3 text-sm text-gray-500">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Carregando segmentos...
                  </div>
                ) : adminSegments.map((segment) => (
                  <Button
                    key={segment.id}
                    type="button"
                    variant={selectedSegmentId === segment.id ? "default" : "outline"}
                    onClick={() => {
                      setSelectedSegmentId(segment.id);
                      setSelectedProducts(new Set());
                    }}
                    aria-pressed={selectedSegmentId === segment.id}
                    className={`h-auto justify-start whitespace-normal px-3 py-2 text-left text-sm ${selectedSegmentId === segment.id ? "bg-pink-600 hover:bg-pink-700" : "border-gray-200 text-gray-700 hover:border-pink-200 hover:bg-pink-50 hover:text-pink-700"}`}
                  >
                    {segment.icon ? <span aria-hidden="true">{segment.icon}</span> : null}
                    <span>{segment.name}</span>
                  </Button>
                ))}
              </nav>
            </CardContent>
          </Card>
        </aside>

        <div className="min-w-0 space-y-6">
      {/* ─── Barra de busca e ações em lote ──────────────────────────────── */}
      <div className="space-y-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <Input
              aria-label="Buscar produtos por nome"
              placeholder="Buscar produto..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-10 py-2 border border-gray-300 rounded-lg"
            />
            {searchQuery && (
              <button type="button" onClick={() => setSearchQuery("")} aria-label="Limpar busca de produtos" className="absolute right-3 top-3 text-gray-400 hover:text-pink-600">
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div>
            <Label htmlFor="product-status-filter" className="sr-only">Filtrar produtos por status</Label>
            <Select value={productStatusFilter} onValueChange={(value) => setProductStatusFilter(value as "all" | "active" | "inactive")}>
              <SelectTrigger id="product-status-filter" aria-label="Filtrar produtos por status" className="h-10 border-gray-300 bg-white">
                <SelectValue placeholder="Status do produto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os produtos</SelectItem>
                <SelectItem value="active">Somente ativos</SelectItem>
                <SelectItem value="inactive">Somente inativos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        {(searchQuery || productStatusFilter !== "all") && (
          <p className="text-sm text-gray-600" aria-live="polite">
            {filteredProducts.length} produto{filteredProducts.length !== 1 ? "s" : ""} encontrado{filteredProducts.length !== 1 ? "s" : ""}
          </p>
        )}

        {filteredProducts.length > 0 && (
          <div className="flex items-center justify-between bg-white p-4 rounded-lg border border-gray-200">
            <div className="flex items-center gap-4">
              <input
                type="checkbox"
                checked={selectedProducts.size === filteredProducts.length && filteredProducts.length > 0}
                onChange={handleSelectAll}
                aria-label={`Selecionar todos os ${filteredProducts.length} produtos filtrados`}
                className="w-5 h-5 rounded border-gray-300 cursor-pointer"
              />
              <span className="text-sm text-gray-600">
                {selectedProducts.size > 0 ? `${selectedProducts.size} produto(s) selecionado(s)` : "Sem seleção: aplicar em todos os produtos ativos"}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <GlobalCardSurchargeField id="global-card-fee" className="min-w-[12rem]" />
              {selectedProducts.size > 0 && (
                <Button variant="destructive" onClick={handleDeleteMultiple} disabled={deleteMultipleProductsMutation.isPending}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  {deleteMultipleProductsMutation.isPending ? "Removendo..." : `Remover ${selectedProducts.size}`}
                </Button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ─── Lista de produtos ────────────────────────────────────────────── */}
      {!products || products.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-gray-600 mb-4">Nenhum produto criado ainda</p>
            <Button className="bg-pink-600 hover:bg-pink-700" onClick={() => navigate("/admin/novo-produto")}>
              Criar Primeiro Produto
            </Button>
          </CardContent>
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center">
            <p className="text-gray-600">Nenhum produto encontrado com os filtros atuais.</p>
            <Button variant="ghost" onClick={() => { setSearchQuery(""); setProductStatusFilter("all"); }} className="mt-4 text-pink-600 hover:text-pink-700">
              Limpar filtros
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6">
          {filteredProducts.map((product: any) => {
            const isRecentlyCreated = recentlyCreatedProductId === product.id;
            const paymentPrices = getProductPaymentPrices(product);
            const globalCardPrice = calculateCardPriceFromBase(paymentPrices.pix.value, globalCardFeePercentage);
            const globalCardPriceLabel = globalCardPrice.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) + paymentPrices.pix.suffix;
            const resellerPrice = getProductPrice(product, "reseller");
            return (
            <Card
              key={product.id}
              onDragOver={(event) => { if (canReorderProducts) event.preventDefault(); }}
              onDrop={() => { void handleProductDrop(product.id); }}
              className={`transition-all duration-150 ${selectedProducts.has(product.id) ? "border-pink-500 bg-pink-50" : ""} ${isRecentlyCreated ? "relative border-pink-400 bg-pink-50/70 ring-1 ring-pink-200" : ""} ${draggedProductId === product.id ? "scale-[1.01] border-pink-500 bg-pink-50 opacity-80 shadow-xl ring-2 ring-pink-400" : ""}`}
              style={{paddingBottom: '0px', paddingTop: '0px'}}
            >
              {isRecentlyCreated && (
                <span className="absolute right-4 top-3 rounded-full bg-pink-600 px-2.5 py-1 text-xs font-semibold text-white">
                  Produto recém-criado
                </span>
              )}
              <CardContent className="px-4 py-1.5">
                <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[auto_auto_6rem_minmax(0,1fr)_auto]">
                  <button
                    type="button"
                    draggable={canReorderProducts}
                    onDragStart={(event) => {
                      if (!canReorderProducts) return;
                      event.dataTransfer.effectAllowed = "move";
                      setDraggedProductId(product.id);
                    }}
                    onDragEnd={() => setDraggedProductId(null)}
                    disabled={!canReorderProducts || reorderProductsMutation.isPending}
                    className="flex cursor-grab items-center justify-center rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
                    title={canReorderProducts ? "Arraste para reordenar" : "Limpe os filtros para reordenar"}
                    aria-label={`Reordenar produto ${product.name}`}
                  >
                    <GripVertical className="h-5 w-5" aria-hidden="true" />
                  </button>
                  {/* Checkbox */}
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      checked={selectedProducts.has(product.id)}
                      onChange={() => handleToggleProduct(product.id)}
                      aria-label={`Selecionar produto ${product.name}`}
                      className="w-5 h-5 rounded border-gray-300 cursor-pointer"
                    />
                  </div>

                  {/* Product Image */}
                  <div className="flex aspect-square w-24 shrink-0 items-center justify-center rounded-lg bg-gray-50">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt={product.name} className="h-full w-full rounded-md object-contain" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center rounded-md bg-gray-200">
                        <span className="text-gray-400">Sem imagem</span>
                      </div>
                    )}
                  </div>

                  {/* Product Info */}
                  <div className="min-w-0" style={{paddingBottom: '2px', paddingRight: '20px'}}>
                    <h3 className="font-bold text-lg text-gray-900 mb-1">{product.name}</h3>
                    <p className="mb-2 line-clamp-2 text-sm text-gray-600">{product.description || "Sem descrição cadastrada."}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="inline-flex items-baseline gap-1.5 text-emerald-700">
                        <span className="font-medium text-gray-500">Pix</span>
                        <strong className="text-sm">{paymentPrices.pix.label}</strong>
                      </span>
                      <span className="inline-flex items-baseline gap-1.5 text-blue-700">
                        <span className="font-medium text-gray-500">Cartão</span>
                        <strong className="text-sm">{globalCardPriceLabel}</strong>
                      </span>
                      <span className="inline-flex items-baseline gap-1.5 text-violet-700">
                        <span className="font-medium text-gray-500">Revendedor</span>
                        <strong className="text-sm">{resellerPrice.label}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap justify-end gap-2">
                    <div className="flex items-center gap-2 rounded-md border border-gray-200 px-2.5 py-1.5" title={product.isActive ? "Produto visível no catálogo" : "Produto oculto do catálogo"}>
                      <span className={`text-xs font-semibold ${product.isActive ? "text-emerald-700" : "text-gray-500"}`}>
                        {product.isActive ? "Ativo" : "Inativo"}
                      </span>
                      <Switch
                        checked={Boolean(product.isActive)}
                        onCheckedChange={(isActive) => setProductActiveMutation.mutate({ id: product.id, isActive })}
                        disabled={setProductActiveMutation.isPending}
                        aria-label={`${product.isActive ? "Desativar" : "Ativar"} produto ${product.name}`}
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/admin/novo-produto?duplicar=${product.id}`)}
                    >
                      <Copy className="w-4 h-4 mr-2" />
                      Duplicar
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => toggleQuickEdit(product)}
                      aria-expanded={quickEditingId === product.id}
                    >
                      <Edit2 className="w-4 h-4 mr-2" />
                      Preço rápido
                    </Button>
                    <Dialog open={editingId === product.id} onOpenChange={(open) => !open && requestEditClose()}>
                      <DialogTrigger asChild>
                        <Button variant="outline" size="sm" onClick={() => handleEdit(product)}>
                          <Edit2 className="w-4 h-4 mr-2" />
                          Editar
                        </Button>
                      </DialogTrigger>
                      <DialogContent showCloseButton={false} className={`${EDIT_PRODUCT_MODAL_LAYOUT.dialog} admin-visual-system`}>
                        <DialogHeader className="sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div>
                            <DialogTitle>Editar Produto</DialogTitle>
                            <DialogDescription>Atualize as informações do produto</DialogDescription>
                          </div>
                          <div className="mt-2 flex w-fit items-center gap-3 sm:mt-0">
                            {editAutoSaveState !== "idle" && (
                              <div className="flex items-center gap-2">
                              <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                                editAutoSaveState === "error" ? "bg-red-50 text-red-700" : editAutoSaveState === "waiting" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
                              }`} aria-live="polite">
                                {editAutoSaveState === "saving" ? "Salvando automaticamente..." : editAutoSaveState === "saved" ? "Salvo automaticamente" : editAutoSaveState === "error" ? "Falha ao salvar: rascunho preservado" : "Aguardando dados obrigatórios"}
                              </span>
                              {editAutoSaveState === "saved" && undoEditForm && (
                                <button
                                  type="button"
                                  onClick={handleUndoLastAutoSave}
                                  className="text-xs font-medium text-gray-500 underline decoration-gray-300 underline-offset-2 transition-colors hover:text-pink-600 hover:decoration-pink-300 focus:outline-none focus-visible:text-pink-600"
                                  aria-label="Desfazer última alteração salva"
                                >
                                  Desfazer
                                </button>
                              )}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={requestEditClose}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 transition-colors hover:text-pink-600 focus:outline-none focus-visible:text-pink-600"
                              aria-label="Voltar para a lista de produtos"
                            >
                              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                              Voltar
                            </button>
                          </div>
                        </DialogHeader>

                        <div className="space-y-4">
                          <Card className={PRODUCT_FORM_PANEL.card}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <h3 className={PRODUCT_FORM_PANEL.title}>Dados comerciais</h3>
                              <div className={EDIT_PRODUCT_MODAL_LAYOUT.details}>
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.name}>
                              <Label htmlFor="edit-name">Nome</Label>
                              <Input id="edit-name" value={editForm.name} onChange={(e) => { setEditForm({ ...editForm, name: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                            </div>
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.name}>
                              <Label htmlFor="edit-cardSubtitle">Linha 2 do Título no Card (Subtítulo)</Label>
                              <Input id="edit-cardSubtitle" value={editForm.cardSubtitle} onChange={(e) => setEditForm({ ...editForm, cardSubtitle: e.target.value })} placeholder="Ex: Frente e Verso" maxLength={255} />
                            </div>
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.description}>
                              <Label htmlFor="edit-description">Descrição</Label>
                              <Textarea id="edit-description" rows={2} className="min-h-[68px]" value={editForm.description} onChange={(e) => { setEditForm({ ...editForm, description: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                            </div>
                            {/* Tipo de Cobrança — sempre primeiro */}
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.calculation}>
                              <Label htmlFor="edit-calculationType">Tipo de Cobrança</Label>
                              <Select
                                value={(editForm as any).calculationType || "unidade"}
                                onValueChange={(value) => setEditForm({ ...editForm, calculationType: value } as any)}
                              >
                                <SelectTrigger id="edit-calculationType">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="unidade">Unidade</SelectItem>
                                  <SelectItem value="m2">m² (Metro Quadrado)</SelectItem>
                                  <SelectItem value="metro_linear">Metro Linear</SelectItem>
                                  <SelectItem value="pacote">Pacote</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            {/* Preço Base: visível APENAS para Unidade e Pacote */}
                            {((editForm as any).calculationType === "unidade" || (editForm as any).calculationType === "pacote") && (
                              <div className={EDIT_PRODUCT_MODAL_LAYOUT.price}>
                                <Label htmlFor="edit-pixPrice">Preço via Pix (R$)</Label>
                                <Input id="edit-pixPrice" type="text" className="w-full min-w-0" inputMode="decimal" value={(editForm as any).pixPrice} onChange={(e) => { setEditForm({ ...editForm, pixPrice: e.target.value, price: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeEditPrice("pixPrice", true)} placeholder="0,00" />
                              </div>
                            )}
                            {((editForm as any).calculationType === "unidade" || (editForm as any).calculationType === "pacote") && (
                              <GlobalCardSurchargeField id="edit-card-surcharge" className={EDIT_PRODUCT_MODAL_LAYOUT.price} />
                            )}
                            {((editForm as any).calculationType === "unidade" || (editForm as any).calculationType === "pacote") && (
                              <div className={`${EDIT_PRODUCT_MODAL_LAYOUT.price} xl:col-span-3`}>
                                <Label htmlFor="edit-max-installments">Parcelas no Cartão</Label>
                                <Select value={String((editForm as any).maxInstallments || "12")} onValueChange={(value) => setEditForm({ ...editForm, maxInstallments: value } as any)}>
                                  <SelectTrigger id="edit-max-installments" className="w-full min-w-0"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="1">1x (Ocultar parcelas)</SelectItem>
                                    <SelectItem value="2">Até 2x</SelectItem>
                                    <SelectItem value="3">Até 3x</SelectItem>
                                    <SelectItem value="6">Até 6x</SelectItem>
                                    <SelectItem value="12">Até 12x</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                            )}
                            {((editForm as any).calculationType === "unidade" || (editForm as any).calculationType === "pacote") && (
                              <div className={EDIT_PRODUCT_MODAL_LAYOUT.price}>
                                <Label htmlFor="edit-resellerPrice">Preço Revendedor (R$)</Label>
                                <Input id="edit-resellerPrice" type="text" className="w-full min-w-0" inputMode="decimal" value={(editForm as any).resellerPrice || DEFAULT_BRL_PRICE} onChange={(e) => { setEditForm({ ...editForm, resellerPrice: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeEditPrice("resellerPrice")} placeholder="0,00" />
                              </div>
                            )}
                              </div>

                              {(editForm as any).calculationType === "unidade" && (
                                <ProductPriceTiersEditor
                                  tiers={editForm.priceTiers}
                                  onChange={(priceTiers) => setEditForm((current) => ({ ...current, priceTiers }))}
                                />
                              )}

                              {((editForm as any).calculationType === "m2" || (editForm as any).calculationType === "metro_linear") && (
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.measureFields}>
                              <div className="sm:col-span-1 xl:col-span-2">
                                <Label htmlFor="edit-pixPricePerM2">
                                  {(editForm as any).calculationType === "metro_linear" ? "Preço via Pix por Metro Linear (R$)" : "Preço via Pix por m² (R$)"}
                                </Label>
                                <Input id="edit-pixPricePerM2" type="text" inputMode="decimal" value={(editForm as any).pixPricePerM2 || DEFAULT_BRL_PRICE} onChange={(e) => { setEditForm({ ...editForm, pixPricePerM2: e.target.value, pricePerM2: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeEditPrice("pixPricePerM2")} placeholder="0,00" />
                              </div>
                              <GlobalCardSurchargeField id="edit-card-surcharge-measure" className="sm:col-span-1 xl:col-span-2" />
                              <div className="sm:col-span-1 xl:col-span-3">
                                <Label htmlFor="edit-max-installments-measure">Parcelas no Cartão</Label>
                                <Select value={String((editForm as any).maxInstallments || "12")} onValueChange={(value) => setEditForm({ ...editForm, maxInstallments: value } as any)}>
                                  <SelectTrigger id="edit-max-installments-measure" className="w-full min-w-0"><SelectValue /></SelectTrigger>
                                  <SelectContent>
                                    <SelectItem value="1">1x (Ocultar parcelas)</SelectItem>
                                    <SelectItem value="2">Até 2x</SelectItem>
                                    <SelectItem value="3">Até 3x</SelectItem>
                                    <SelectItem value="6">Até 6x</SelectItem>
                                    <SelectItem value="12">Até 12x</SelectItem>
                                  </SelectContent>
                                </Select>
                              </div>
                              <div className="sm:col-span-1 xl:col-span-2">
                                <Label htmlFor="edit-resellerPricePerM2">
                                  {(editForm as any).calculationType === "metro_linear" ? "Preço Revendedor por Metro Linear (R$)" : "Preço Revendedor por m² (R$)"}
                                </Label>
                                <Input id="edit-resellerPricePerM2" type="text" inputMode="decimal" value={(editForm as any).resellerPricePerM2 || DEFAULT_BRL_PRICE} onChange={(e) => { setEditForm({ ...editForm, resellerPricePerM2: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeEditPrice("resellerPricePerM2")} placeholder="0,00" />
                              </div>
                            </div>
                              )}
                            {/* Limites de medidas disponíveis para todos os tipos de cobrança. */}
                            <div className={EDIT_PRODUCT_MODAL_LAYOUT.measureFields}>
                              <div className="grid grid-cols-2 gap-3 sm:col-span-2 xl:col-span-6 xl:grid-cols-4">
	                                <div>
	                                  <Label htmlFor="edit-minWidth">Largura Mín (m)</Label>
	                                  <Input id="edit-minWidth" type="number" step="0.01" value={(editForm as any).minWidth || ""} onChange={(e) => { setEditForm({ ...editForm, minWidth: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
	                                </div>
	                                <div>
	                                  <Label htmlFor="edit-minHeight">Altura Mín (m)</Label>
	                                  <Input id="edit-minHeight" type="number" step="0.01" value={(editForm as any).minHeight || ""} onChange={(e) => { setEditForm({ ...editForm, minHeight: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
	                                </div>
	                                <div>
	                                  <Label htmlFor="edit-maxWidth">Largura Máx (m)</Label>
	                                  <Input id="edit-maxWidth" type="number" step="0.01" value={(editForm as any).maxWidth || ""} onChange={(e) => { setEditForm({ ...editForm, maxWidth: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
	                                </div>
	                                <div>
	                                  <Label htmlFor="edit-maxHeight">Altura Máx (m)</Label>
	                                  <Input id="edit-maxHeight" type="number" step="0.01" value={(editForm as any).maxHeight || ""} onChange={(e) => { setEditForm({ ...editForm, maxHeight: e.target.value } as any); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
	                                </div>
                              </div>
                            </div>
                            </CardContent>
                          </Card>

                          <div className={EDIT_PRODUCT_MODAL_LAYOUT.secondary}>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-stretch">

                          <Card className={`${PRODUCT_FORM_PANEL.card} sm:col-start-2 sm:row-start-1`}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <h3 className={PRODUCT_FORM_PANEL.title}>Segmentos</h3>
                              <MultiSegmentSelector
                                productId={editingId || 0}
                                selectedSegmentIds={editForm.segmentIds}
                                onSegmentsChange={handleSegmentsChange}
                              />
                            </CardContent>
                          </Card>

                          <Card className={`${PRODUCT_FORM_PANEL.card} sm:col-span-2 sm:row-start-2`}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <h3 className={PRODUCT_FORM_PANEL.title}>Gabarito recomendado</h3>
                              <p className="mb-3 text-sm text-gray-500">Defina o arquivo que ficará disponível para download na página deste produto.</p>
                              <Label htmlFor="edit-template-id" className="sr-only">Gabarito recomendado</Label>
                              <Select value={(editForm as any).templateId ? String((editForm as any).templateId) : "none"} onValueChange={(value) => setEditForm((current) => ({ ...current, templateId: value === "none" ? null : Number(value) }))}>
                                <SelectTrigger id="edit-template-id"><SelectValue placeholder="Nenhum gabarito vinculado" /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="none">Nenhum gabarito vinculado</SelectItem>
                                  {templatesData.map((template) => <SelectItem key={template.id} value={String(template.id)}>{template.title}{template.isPublished ? "" : " (oculto no site)"}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <p className="mt-2 text-xs leading-5 text-slate-500">Para cadastrar ou alterar arquivos, use Configurações do site → Gabaritos.</p>
                            </CardContent>
                          </Card>

                          {/* Upload de Fotos */}
                          <Card className={`${PRODUCT_FORM_PANEL.card} sm:col-start-1 sm:row-start-1`}>
                            <CardContent className="px-4">
                              <ProductImageUploader
                                mainImageUrl={editForm.imageUrl}
                                galleryUrls={(editForm as any).galleryUrls || []}
                                onMainImageChange={(url, key) => setEditForm({ ...editForm, imageUrl: url, imageKey: key || "" } as any)}
                                onGalleryChange={(urls) => setEditForm({ ...editForm, galleryUrls: urls } as any)}
                                compact
                              />
                            </CardContent>
                          </Card>

                          <div className="flex flex-col gap-4 sm:col-span-2 sm:row-start-3">
                          <Card className={PRODUCT_FORM_PANEL.card}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <h3 className={PRODUCT_FORM_PANEL.title}>Tags do Produto</h3>
                              <p className="text-sm text-gray-500">Selecione as tags que aparecerão sobre a imagem do produto no catálogo.</p>
                              <div className="grid grid-cols-1 gap-3">
                                {["Mais vendido", "Promoção", "Destaque", "Novo"].map((tag) => (
                                  <label key={tag} className="flex items-center gap-2 cursor-pointer select-none">
                                    <Checkbox
                                      checked={((editForm as any).tags || []).includes(tag)}
                                      onCheckedChange={(checked) => {
                                        setEditForm((prev) => ({
                                          ...prev,
                                          tags: checked
                                            ? [...((prev as any).tags || []), tag]
                                            : ((prev as any).tags || []).filter((t: string) => t !== tag),
                                        } as any));
                                      }}
                                    />
                                    <span className="text-sm text-gray-700">{tag}</span>
                                  </label>
                                ))}
                              </div>
                              {((editForm as any).tags || []).length > 0 && (
                                <div className="space-y-1">
                                  <Label className="text-sm font-medium text-gray-700">Posição das Tags no Card</Label>
                                  <Select
                                    value={(editForm as any).tagPosition || "top-right"}
                                    onValueChange={(val) => setEditForm((prev) => ({ ...prev, tagPosition: val } as any))}
                                  >
                                    <SelectTrigger className="w-full">
                                      <SelectValue placeholder="Selecione a posição" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value="top-left">Canto Superior Esquerdo</SelectItem>
                                      <SelectItem value="top-right">Canto Superior Direito (padrão)</SelectItem>
                                      <SelectItem value="bottom-left">Canto Inferior Esquerdo</SelectItem>
                                      <SelectItem value="bottom-right">Canto Inferior Direito</SelectItem>
                                      <SelectItem value="top-center">Centro Superior</SelectItem>
                                      <SelectItem value="bottom-center">Centro Inferior</SelectItem>
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                          <Card className={PRODUCT_FORM_PANEL.card}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <h3 className={PRODUCT_FORM_PANEL.title}>Descrição do Card</h3>
                              <p className="text-sm text-gray-500">Defina até duas linhas exibidas abaixo dos preços. Quando preenchidas, substituem o aviso automático de urgência.</p>
                              <div className="mt-4 space-y-3">
                                <div className="space-y-1">
                                  <Label htmlFor="edit-card-description-line-1" className="text-sm font-medium text-gray-700">Linha 1</Label>
                                  <Input
                                    id="edit-card-description-line-1"
                                    value={getCardDescriptionLines((editForm as any).cardDescription)[0]}
                                    onChange={(event) => { setEditForm((prev) => ({ ...prev, cardDescription: updateCardDescriptionLine((prev as any).cardDescription, 0, event.target.value) } as any)); scheduleProductPriceAutoAdvance(event.currentTarget); }}
                                    placeholder="Ex.: Produção no mesmo dia"
                                    maxLength={PRODUCT_CARD_DESCRIPTION_LINE_MAX_LENGTH}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label htmlFor="edit-card-description-line-2" className="text-sm font-medium text-gray-700">Linha 2</Label>
                                  <Input
                                    id="edit-card-description-line-2"
                                    value={getCardDescriptionLines((editForm as any).cardDescription)[1]}
                                    onChange={(event) => { setEditForm((prev) => ({ ...prev, cardDescription: updateCardDescriptionLine((prev as any).cardDescription, 1, event.target.value) } as any)); scheduleProductPriceAutoAdvance(event.currentTarget); }}
                                    placeholder="Ex.: Taxa de urgência de R$ 20,00/m²"
                                    maxLength={PRODUCT_CARD_DESCRIPTION_LINE_MAX_LENGTH}
                                  />
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                          <Card className={PRODUCT_FORM_PANEL.card}>
                            <CardContent className={PRODUCT_FORM_PANEL.content}>
                              <div className="space-y-3">
                                <div>
                                  <p className="text-sm font-semibold text-gray-800">Envio de Arquivo no Configurador</p>
                                  <p className="mt-1 text-xs text-gray-500">Defina se o cliente enviará a arte completa, apenas a logo ou nenhum arquivo.</p>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Envio de Arquivo no Configurador">
                                  {([
                                    ["full", "Arte Completa", "Obrigatório"],
                                    ["logo", "Apenas Logo", "Obrigatório"],
                                    ["hidden", "Oculto", "Arte pronta / Sem envio"],
                                  ] as const).map(([value, title, subtitle]) => (
                                    <button
                                      key={value}
                                      type="button"
                                      role="radio"
                                      aria-checked={editForm.artworkUploadMode === value}
                                      onClick={() => setEditForm((prev) => ({ ...prev, artworkUploadMode: value }) as typeof prev)}
                                      className={`rounded-xl border px-3 py-3 text-left transition-all ${editForm.artworkUploadMode === value ? "border-pink-500 bg-pink-50 text-pink-700 shadow-sm ring-1 ring-pink-200" : "border-gray-200 bg-white text-gray-700 hover:border-pink-300 hover:bg-pink-50/40"}`}
                                    >
                                      <span className="block text-xs font-bold">{title}</span>
                                      <span className="mt-1 block text-[11px] leading-4 text-gray-500">{subtitle}</span>
                                    </button>
                                  ))}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                          </div>

                          </div>

                          <div className="flex flex-col gap-4">
                          {editingId && (
                            <DeliveryOptionsManager
                              productId={editingId}
                              calculationType={(editForm as any).calculationType || "m2"}
                              compact
                            />
                          )}

                          {/* Aba Logística */}
                          {editingId && (
                            <Card className={PRODUCT_FORM_PANEL.card}>
                              <CardContent className={PRODUCT_FORM_PANEL.content}>
                                <h3 className={PRODUCT_FORM_PANEL.title}>Logística</h3>
                                <ProductLogisticsTab productId={editingId} />
                              </CardContent>
                            </Card>
                          )}

                          {/* Especificações Técnicas */}
                          <div className={PRODUCT_FORM_PANEL.inner}>
                            <div className="flex items-center justify-between mb-3">
                              <h3 className={PRODUCT_FORM_PANEL.title}>Especificações Técnicas</h3>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setEditForm((prev) => ({ ...prev, specifications: [...((prev as any).specifications || []), { label: "", value: "" }] } as any))}
                              >
                                + Adicionar
                              </Button>
                            </div>
                            {((editForm as any).specifications || []).length === 0 && (
                              <p className="text-sm text-gray-400">Nenhuma especificação adicionada. Clique em "+ Adicionar" para incluir.</p>
                            )}
                            {((editForm as any).specifications || []).map((spec: any, idx: number) => (
                              <div key={idx} className="flex gap-2 items-center mb-2">
                                <AutoExpandingSpecificationTextarea
                                  placeholder="Ex: Lona 440g impermeável, costura dupla, ilhós a cada 50cm..."
                                  value={spec.label}
                                  onChange={(e) => {
                                    const updated = [...((editForm as any).specifications || [])];
                                    updated[idx] = { ...updated[idx], label: e.target.value, value: "" };
                                    setEditForm((prev) => ({ ...prev, specifications: updated } as any));
                                  }}
                                  aria-label={`Especificação técnica ${idx + 1}`}
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-red-500 hover:text-red-700 px-2"
                                  onClick={() => setEditForm((prev) => ({ ...prev, specifications: ((prev as any).specifications || []).filter((_: any, i: number) => i !== idx) } as any))}
                                >
                                  ✕
                                </Button>
                              </div>
                            ))}
                          </div>
                          </div>
                          </div>

                        </div>
                      </DialogContent>
                    </Dialog>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setProductToDelete(product)}
                      disabled={deleteProductMutation.isPending}
                      title="Remover este produto individualmente"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {quickEditingId === product.id && (
                  <div className="mt-5 rounded-lg border border-pink-200 bg-pink-50/60 p-4" aria-label={`Edição rápida de preço para ${product.name}`}>
                    <div className="grid gap-4 md:grid-cols-4 md:items-end">
                      <div className="min-w-0">
                        <Label htmlFor={`quick-calculation-${product.id}`} className="text-sm font-semibold text-gray-900">Unidade de cobrança</Label>
                        <Select value={quickCalculationType} onValueChange={setQuickCalculationType}>
                          <SelectTrigger id={`quick-calculation-${product.id}`} className="mt-1 bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unidade">Unidade</SelectItem>
                            <SelectItem value="m2">m² (Metro Quadrado)</SelectItem>
                            <SelectItem value="metro_linear">Metro Linear</SelectItem>
                            <SelectItem value="pacote">Pacote</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="min-w-0">
                        <Label htmlFor={`quick-pix-${product.id}`} className="text-sm font-semibold text-gray-900">
                          {quickCalculationType === "m2"
                            ? "Preço via Pix por m² (R$)"
                            : quickCalculationType === "metro_linear"
                              ? "Preço via Pix por metro linear (R$)"
                              : "Preço via Pix (R$)"}
                        </Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          id={`quick-pix-${product.id}`}
                          value={quickPixPrice}
                          onChange={(event) => { setQuickPixPrice(event.target.value); scheduleProductPriceAutoAdvance(event.currentTarget); }}
                          onBlur={() => setQuickPixPrice(toBrazilianEditPrice(quickPixPrice))}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") handleQuickPricingSave(product);
                          }}
                          className="mt-1 bg-white"
                          placeholder="0,00"
                        />
                      </div>
                      <GlobalCardSurchargeField id={`quick-card-surcharge-${product.id}`} className="min-w-0" />
                      <div className="min-w-0">
                        <Label htmlFor={`quick-reseller-${product.id}`} className="text-sm font-semibold text-gray-900">
                          {quickCalculationType === "m2"
                            ? "Preço Revendedor por m² (R$)"
                            : quickCalculationType === "metro_linear"
                              ? "Preço Revendedor por metro linear (R$)"
                              : "Preço Revendedor (R$)"}
                        </Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          id={`quick-reseller-${product.id}`}
                          value={quickResellerPrice}
                          onChange={(event) => { setQuickResellerPrice(event.target.value); scheduleProductPriceAutoAdvance(event.currentTarget); }}
                          onBlur={() => setQuickResellerPrice(toBrazilianEditPrice(quickResellerPrice))}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") handleQuickPricingSave(product);
                          }}
                          className="mt-1 bg-white"
                          placeholder="0,00"
                        />
                      </div>
                      <div className="flex gap-2 md:col-span-4 md:justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setQuickEditingId(null)}
                          disabled={updateProductMutation.isPending}
                        >
                          Cancelar
                        </Button>
                        <Button
                          size="sm"
                          className="bg-pink-600 hover:bg-pink-700"
                          onClick={() => handleQuickPricingSave(product)}
                          disabled={updateProductMutation.isPending}
                        >
                          {updateProductMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Salvar"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}
        </div>
      </div>

      <AlertDialog open={Boolean(productToDelete)} onOpenChange={(open) => !open && setProductToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o produto “{productToDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>O produto será removido do catálogo e não poderá mais ser comprado. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteProductMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={deleteProductMutation.isPending} aria-busy={deleteProductMutation.isPending} onClick={(event) => { event.preventDefault(); handleConfirmDelete(); }}>
              {deleteProductMutation.isPending ? "Excluindo..." : "Excluir produto"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isBulkDeleteConfirmOpen} onOpenChange={setIsBulkDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {selectedProducts.size} produto(s) selecionado(s)?</AlertDialogTitle>
            <AlertDialogDescription>Todos os produtos selecionados serão removidos do catálogo. Esta ação não pode ser desfeita.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMultipleProductsMutation.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" disabled={deleteMultipleProductsMutation.isPending} aria-busy={deleteMultipleProductsMutation.isPending} onClick={(event) => { event.preventDefault(); handleConfirmDeleteMultiple(); }}>
              {deleteMultipleProductsMutation.isPending ? "Excluindo..." : "Excluir produtos"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
    </AdminLayout>
  );
}
