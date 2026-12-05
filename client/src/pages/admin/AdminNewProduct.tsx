import AdminLayout from "@/components/AdminLayout";
import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, Loader2, Plus, Package, Trash2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { useLocation } from "wouter";
import MultiSegmentSelector from "@/components/MultiSegmentSelector";
import { DeliveryOptionsManager, type DeliveryOptionData } from "@/components/products/DeliveryOptionsManager";
import { ProductImageUploader } from "@/components/products/ProductImageUploader";
import { AutoExpandingSpecificationTextarea } from "@/components/products/AutoExpandingSpecificationTextarea";
import { GlobalCardSurchargeField } from "@/components/products/GlobalCardSurchargeField";
import { EDIT_PRODUCT_MODAL_LAYOUT, NEW_PRODUCT_FIELD_LAYOUT, PRODUCT_FORM_PANEL } from "@/lib/new-product-layout";
import { getLegacySegmentFromSelection } from "@/lib/new-product-segment";
import { ProductPriceTiersEditor, apiTiersToDraft, draftTiersToPayload, type ProductPriceTierDraft } from "@/components/products/ProductPriceTiersEditor";
import { EMPTY_FREE_SHIPPING_RULES, normalizeFreeShippingRules, type ProductFreeShippingRules } from "@shared/free-shipping-rules";
import { getCardDescriptionLines, PRODUCT_CARD_DESCRIPTION_LINE_MAX_LENGTH, updateCardDescriptionLine } from "@/lib/product-card-description";
import { formatProductPriceInput, normalizeProductPriceInput, parseProductPriceInput } from "@/lib/product-price-input";
import { scheduleProductPriceAutoAdvance } from "@/lib/product-price-auto-advance";
import { normalizeArtworkUploadMode, type ArtworkUploadMode } from "@/lib/artwork-upload-mode";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const DEFAULT_BRL_PRICE = "0,00";
const FREE_SHIPPING_UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const EMPTY_LOCAL_FREE_RULE = () => ({ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 0, maxWeightKg: 0, pickupDiscount: undefined as number | undefined });
const EMPTY_CARRIER_FREE_RULE = () => ({ state: "RJ", minOrderValue: 0, maxWeightKg: 0 });
const toBrazilianPriceInput = (value: unknown) => {
  const amount = parseProductPriceInput(String(value ?? 0));
  return Number.isFinite(amount) && amount >= 0 ? formatProductPriceInput(String(amount)) : DEFAULT_BRL_PRICE;
};

const getInitialCreateLogistics = () => ({
  weight: "",
  width: "",
  height: "",
  length: "",
  allowMotoExpress: true,
  motoMaxWeightKg: "10",
  motoMaxWidthM: "1.00",
  motoMaxHeightM: "1.00",
  motoMaxLengthM: "1.00",
  motoMaxCartItems: "1",
  carMaxWeightKg: "0",
  allowedCarrierIds: [] as number[],
  freeShippingRules: EMPTY_FREE_SHIPPING_RULES as ProductFreeShippingRules,
  globalFreeShippingEligible: true,
});

const getInitialCreateForm = () => ({
  name: "",
  cardSubtitle: "",
  description: "",
  price: "",
  pixPrice: "",
  maxInstallments: "12",
  resellerPrice: "",
  segment: "",
  imageUrl: "",
  imageKey: "",
  galleryUrls: [] as string[],
  calculationType: "unidade",
  pricePerM2: "",
  pixPricePerM2: "",
  resellerPricePerM2: "",
  minWidth: "",
  maxWidth: "",
  minHeight: "",
  maxHeight: "",
  segmentIds: [] as number[],
  specifications: [] as { label: string; value: string }[],
  tags: [] as string[],
  tagPosition: "top-right" as string,
  cardDescription: "",
  artworkUploadMode: "full" as ArtworkUploadMode,
  templateId: null as number | null,
  priceTiers: [] as ProductPriceTierDraft[],
});

type CreatePriceField = "price" | "pixPrice" | "resellerPrice" | "pricePerM2" | "pixPricePerM2" | "resellerPricePerM2";

export default function AdminNewProduct() {
  const [location, navigate] = useLocation();
  const duplicateProductId = useMemo(() => {
    const queryString = typeof window !== "undefined" ? window.location.search : location.split("?")[1] || "";
    const productId = Number(new URLSearchParams(queryString).get("duplicar"));
    return Number.isInteger(productId) && productId > 0 ? productId : null;
  }, [location]);

  const [createDeliveryOptions, setCreateDeliveryOptions] = useState<DeliveryOptionData[]>([]);
  const [autoCreatedProductId, setAutoCreatedProductId] = useState<number | null>(null);
  const [autoSaveState, setAutoSaveState] = useState<"idle" | "waiting" | "saving" | "saved" | "error">("idle");
  const [lastSyncedSignature, setLastSyncedSignature] = useState("");
  const [autoSaveRevision, setAutoSaveRevision] = useState(0);
  const [draftResetVersion, setDraftResetVersion] = useState(0);
  const [isDiscardDraftDialogOpen, setIsDiscardDraftDialogOpen] = useState(false);
  const [isDuplicatingDraft, setIsDuplicatingDraft] = useState(false);
  const [isClearDuplicateImagesDialogOpen, setIsClearDuplicateImagesDialogOpen] = useState(false);
  const isAutoSaveInFlightRef = useRef(false);
  const autoSaveTimerRef = useRef<number | null>(null);
  const duplicatedProductIdRef = useRef<number | null>(null);
  const [createLogistics, setCreateLogistics] = useState(getInitialCreateLogistics);
  const [createForm, setCreateForm] = useState(getInitialCreateForm);
  const isMeasureBased = createForm.calculationType === "m2" || createForm.calculationType === "metro_linear";

  const { data: segmentsData } = trpc.segments.getAll.useQuery();
  const { data: carriersData } = trpc.logistics.carriers.list.useQuery();
  const { data: templatesData = [] } = trpc.printTemplates.listAdmin.useQuery();
  const { data: duplicateSourceProduct, isLoading: isDuplicateSourceLoading } = trpc.products.getById.useQuery(
    { id: duplicateProductId || 0 },
    { enabled: duplicateProductId !== null },
  );
  const { data: duplicateSourceSegments, isLoading: isDuplicateSegmentsLoading } = trpc.productSegments.getProductSegments.useQuery(
    duplicateProductId || 0,
    { enabled: duplicateProductId !== null },
  );
  const { data: duplicateSourceDeliveryOptions, isLoading: isDuplicateDeliveryOptionsLoading } = trpc.deliveryOptions.getByProduct.useQuery(
    { productId: duplicateProductId || 0 },
    { enabled: duplicateProductId !== null },
  );
  const { data: duplicateSourcePriceTiers, isLoading: isDuplicatePriceTiersLoading } = trpc.products.getPriceTiers.useQuery(
    { productId: duplicateProductId || 0 },
    { enabled: duplicateProductId !== null },
  );

  const createProductMutation = trpc.admin.createProduct.useMutation();
  const updateProductMutation = trpc.admin.updateProduct.useMutation();
  const createDeliveryOptionMutation = trpc.deliveryOptions.create.useMutation();
  const updateSegmentsMutation = trpc.productSegments.updateSegments.useMutation();
  const utils = trpc.useUtils();

  useEffect(() => {
    if (duplicateProductId !== null) return;
    const rawDraft = window.localStorage.getItem("maria-imprime-new-product-autosave");
    if (!rawDraft) return;
    try {
      const draft = JSON.parse(rawDraft);
        if (draft?.createForm?.name) {
          setCreateForm((current) => ({
            ...current,
            ...draft.createForm,
            price: toBrazilianPriceInput(draft.createForm.price),
            pixPrice: toBrazilianPriceInput(draft.createForm.pixPrice),
            resellerPrice: toBrazilianPriceInput(draft.createForm.resellerPrice),
            pricePerM2: toBrazilianPriceInput(draft.createForm.pricePerM2),
            pixPricePerM2: toBrazilianPriceInput(draft.createForm.pixPricePerM2),
            resellerPricePerM2: toBrazilianPriceInput(draft.createForm.resellerPricePerM2),
          }));
          if (draft.createLogistics) setCreateLogistics((current) => ({ ...current, ...draft.createLogistics }));
          if (Array.isArray(draft.createDeliveryOptions)) setCreateDeliveryOptions(draft.createDeliveryOptions);
          setAutoSaveState("waiting");
          toast.info("Rascunho recuperado", { description: "Conclua os dados obrigatórios e clique em Criar produto para confirmar o cadastro." });
      }
    } catch {
      window.localStorage.removeItem("maria-imprime-new-product-autosave");
    }
  }, [duplicateProductId]);

  useEffect(() => {
    if (
      duplicateProductId === null
      || duplicatedProductIdRef.current === duplicateProductId
      || isDuplicateSourceLoading
      || isDuplicateSegmentsLoading
      || isDuplicateDeliveryOptionsLoading
      || isDuplicatePriceTiersLoading
      || !duplicateSourceProduct
    ) return;

    const parseJsonArray = <T,>(value: string | null | undefined, fallback: T[]) => {
      try {
        const parsed = value ? JSON.parse(value) : fallback;
        return Array.isArray(parsed) ? parsed : fallback;
      } catch {
        return fallback;
      }
    };
    const toInputValue = (value: unknown) => value === null || value === undefined ? "" : String(value);
    const toMetersInputValue = (value: unknown) => {
      if (value === null || value === undefined || value === "") return "";
      return (Number(value) / 100).toFixed(2);
    };
    const source = duplicateSourceProduct as any;
    const sourceSegmentIds = (duplicateSourceSegments || []).map((segment: any) => segment.id);
    const sourceDeliveryOptions = (duplicateSourceDeliveryOptions || []).map((option: any, index: number) => ({
      id: option.id ?? -(index + 1),
      name: option.name,
      daysToDeliver: Number(option.daysToDeliver),
      pricePerM2: Number(option.pricePerM2),
      isActive: Boolean(option.isActive),
      order: index,
    }));
    const sourceAllowedCarrierIds = parseJsonArray<number>(source.allowedCarriers, []).filter(Number.isFinite);
    const duplicatedForm = {
      ...getInitialCreateForm(),
      name: `Cópia de ${source.name}`,
      cardSubtitle: source.cardSubtitle || "",
      description: source.description || "",
      price: toBrazilianPriceInput(source.price),
      pixPrice: toBrazilianPriceInput(source.pixPrice ?? source.price),
      maxInstallments: String(Math.min(12, Math.max(1, Number(source.maxInstallments ?? 12)))),
      resellerPrice: toBrazilianPriceInput(source.resellerPrice),
      segment: source.segment || "geral",
      imageUrl: source.imageUrl || "",
      imageKey: source.imageKey || "",
      galleryUrls: parseJsonArray<string>(source.galleryUrls, []),
      calculationType: source.calculationType || "unidade",
      pricePerM2: toBrazilianPriceInput(source.pricePerM2),
      pixPricePerM2: toBrazilianPriceInput(source.pixPricePerM2 ?? source.pricePerM2),
      resellerPricePerM2: toBrazilianPriceInput(source.resellerPricePerM2),
      minWidth: toInputValue(source.minWidth),
      maxWidth: toInputValue(source.maxWidth),
      minHeight: toInputValue(source.minHeight),
      maxHeight: toInputValue(source.maxHeight),
      segmentIds: sourceSegmentIds,
      specifications: parseJsonArray<{ label: string; value: string }>(source.specifications, []),
      tags: parseJsonArray<string>(source.tags, []),
      tagPosition: source.tagPosition || "top-right",
      cardDescription: source.cardDescription || "",
      artworkUploadMode: normalizeArtworkUploadMode(source.artworkUploadMode, source.showArtworkUpload),
      templateId: source.templateId ?? null,
      priceTiers: apiTiersToDraft(duplicateSourcePriceTiers as any),
    };
    const duplicatedLogistics = {
      weight: toInputValue(source.weight),
      width: toMetersInputValue(source.width),
      height: toMetersInputValue(source.height),
      length: toMetersInputValue(source.length),
      allowMotoExpress: source.allowMotoExpress !== false,
      motoMaxWeightKg: String(source.motoMaxWeightKg ?? 10),
      motoMaxWidthM: Number(source.motoMaxWidthM ?? 1).toFixed(2),
      motoMaxHeightM: Number(source.motoMaxHeightM ?? 1).toFixed(2),
      motoMaxLengthM: Number(source.motoMaxLengthM ?? 1).toFixed(2),
      motoMaxCartItems: String(source.motoMaxCartItems ?? 1),
      carMaxWeightKg: String(source.carMaxWeightKg ?? 0),
      allowedCarrierIds: sourceAllowedCarrierIds,
      freeShippingRules: normalizeFreeShippingRules(source.freeShippingRules),
      globalFreeShippingEligible: source.globalFreeShippingEligible !== false,
    };

    duplicatedProductIdRef.current = duplicateProductId;
    setCreateForm(duplicatedForm);
    setCreateLogistics(duplicatedLogistics);
    setCreateDeliveryOptions(sourceDeliveryOptions);
    setAutoCreatedProductId(null);
    setIsDuplicatingDraft(true);
    setLastSyncedSignature("");
    setAutoSaveState("waiting");
    setDraftResetVersion((version) => version + 1);
    window.localStorage.removeItem("maria-imprime-new-product-autosave");
    toast.success("Produto pronto para duplicação", {
      description: "Revise os dados e clique em Criar produto para confirmar o novo cadastro.",
      position: "top-right",
      duration: 3500,
      id: `product-duplicate-ready-${duplicateProductId}`,
    });
  }, [duplicateProductId, duplicateSourceDeliveryOptions, duplicateSourcePriceTiers, duplicateSourceProduct, duplicateSourceSegments, isDuplicateDeliveryOptionsLoading, isDuplicatePriceTiersLoading, isDuplicateSegmentsLoading, isDuplicateSourceLoading]);

  const handleCreateSegmentsChange = useCallback((segmentIds: number[]) => {
    setCreateForm((prev) => ({
      ...prev,
      segmentIds,
      segment: getLegacySegmentFromSelection(segmentIds, segmentsData || []),
    }));
  }, [segmentsData]);

  const finalizeCreatePrice = useCallback((field: CreatePriceField, syncBasePrice = false) => {
    setCreateForm((previous) => {
      const formatted = formatProductPriceInput(previous[field]);
      if (formatted === previous[field]) return previous;
      return {
        ...previous,
        [field]: formatted,
        ...(syncBasePrice ? { price: formatted } : {}),
      };
    });
  }, []);

  const isCreateFormReadyForAutoSave = useCallback(() => {
    if (!createForm.name.trim()) return false;
    const isMeasureBased = createForm.calculationType === "m2" || createForm.calculationType === "metro_linear";
    if (!isMeasureBased) return parseProductPriceInput(createForm.pixPrice) > 0;
    return parseProductPriceInput(createForm.pixPricePerM2) > 0
      && parseFloat(createForm.minWidth) > 0
      && parseFloat(createForm.maxWidth) > parseFloat(createForm.minWidth)
      && parseFloat(createForm.minHeight) > 0
      && parseFloat(createForm.maxHeight) > parseFloat(createForm.minHeight);
  }, [createForm]);

  const getCreatePayload = useCallback(() => {
    const isMeasureBased = createForm.calculationType === "m2" || createForm.calculationType === "metro_linear";
    const pixPrice = normalizeProductPriceInput(createForm.pixPrice);
    const resellerPrice = normalizeProductPriceInput(createForm.resellerPrice);
    const pixPricePerM2 = normalizeProductPriceInput(createForm.pixPricePerM2);
    const resellerPricePerM2 = normalizeProductPriceInput(createForm.resellerPricePerM2);
    const hasResellerPrice = parseProductPriceInput(createForm.resellerPrice) > 0;
    const hasResellerPricePerM2 = parseProductPriceInput(createForm.resellerPricePerM2) > 0;
    return {
      name: createForm.name,
      cardSubtitle: createForm.cardSubtitle.trim() || undefined,
      description: createForm.description,
      price: isMeasureBased ? (normalizeProductPriceInput(createForm.price) || pixPricePerM2) : pixPrice,
      pixPrice,
      cardPrice: pixPrice,
      maxInstallments: Number(createForm.maxInstallments) || 12,
      resellerPrice: hasResellerPrice ? resellerPrice : undefined,
      segment: createForm.segment?.trim() || "geral",
      imageUrl: createForm.imageUrl,
      imageKey: createForm.imageKey || undefined,
      galleryUrls: createForm.galleryUrls.length > 0 ? JSON.stringify(createForm.galleryUrls) : undefined,
      calculationType: createForm.calculationType as "m2" | "metro_linear" | "pacote" | "unidade",
      pricePerM2: isMeasureBased ? pixPricePerM2 : undefined,
      pixPricePerM2: isMeasureBased ? pixPricePerM2 : undefined,
      cardPricePerM2: isMeasureBased ? pixPricePerM2 : undefined,
      resellerPricePerM2: isMeasureBased && hasResellerPricePerM2 ? resellerPricePerM2 : undefined,
      minWidth: isMeasureBased ? createForm.minWidth : undefined,
      maxWidth: isMeasureBased ? createForm.maxWidth : undefined,
      minHeight: isMeasureBased ? createForm.minHeight : undefined,
      maxHeight: isMeasureBased ? createForm.maxHeight : undefined,
      weight: createLogistics.weight ? parseFloat(createLogistics.weight) : undefined,
      // A interface usa metros; o banco e o cálculo de frete continuam em centímetros.
      logisticsWidth: createLogistics.width ? parseFloat(createLogistics.width) * 100 : undefined,
      logisticsHeight: createLogistics.height ? parseFloat(createLogistics.height) * 100 : undefined,
      logisticsLength: createLogistics.length ? parseFloat(createLogistics.length) * 100 : undefined,
      allowMotoExpress: createLogistics.allowMotoExpress,
      motoMaxWeightKg: Number(createLogistics.motoMaxWeightKg),
      motoMaxWidthM: Number(createLogistics.motoMaxWidthM),
      motoMaxHeightM: Number(createLogistics.motoMaxHeightM),
      motoMaxLengthM: Number(createLogistics.motoMaxLengthM),
      motoMaxCartItems: Number(createLogistics.motoMaxCartItems),
      carMaxWeightKg: Number(createLogistics.carMaxWeightKg) || 0,
      allowedCarrierIds: createLogistics.allowedCarrierIds,
      freeShippingRules: createLogistics.freeShippingRules,
      globalFreeShippingEligible: createLogistics.globalFreeShippingEligible,
      specifications: createForm.specifications.length > 0 ? JSON.stringify(createForm.specifications) : undefined,
      tags: createForm.tags.length > 0 ? JSON.stringify(createForm.tags) : undefined,
      tagPosition: createForm.tagPosition || "top-right",
      cardDescription: createForm.cardDescription.trim(),
      artworkUploadMode: createForm.artworkUploadMode,
      showArtworkUpload: createForm.artworkUploadMode !== "hidden",
      templateId: createForm.templateId,
      priceTiers: createForm.calculationType === "unidade" ? draftTiersToPayload(createForm.priceTiers) : [],
      skipDefaultDeliveryOptions: isDuplicatingDraft,
    };
  }, [createForm, createLogistics, isDuplicatingDraft]);

  const getNewProductSignature = useCallback(() => JSON.stringify({ createForm, createLogistics, createDeliveryOptions }), [createForm, createDeliveryOptions, createLogistics]);

  const synchronizeNewProduct = useCallback(async () => {
    if (isAutoSaveInFlightRef.current || !autoCreatedProductId || !isCreateFormReadyForAutoSave()) return;
    const signatureAtStart = getNewProductSignature();
    isAutoSaveInFlightRef.current = true;
    setAutoSaveState("saving");
    try {
      const payload = getCreatePayload();
      await updateProductMutation.mutateAsync({ id: autoCreatedProductId, ...payload });
      await updateSegmentsMutation.mutateAsync({ productId: autoCreatedProductId, segmentIds: createForm.segmentIds });
      await utils.products.getAll.invalidate();
      setLastSyncedSignature(signatureAtStart);
      window.localStorage.removeItem("maria-imprime-new-product-autosave");
      setAutoSaveState("saved");
    } catch (error) {
      console.error("[new-product-autosave]", error);
      window.localStorage.setItem("maria-imprime-new-product-autosave", JSON.stringify({ createForm, createLogistics, createDeliveryOptions, savedAt: Date.now() }));
      setLastSyncedSignature(signatureAtStart);
      setAutoSaveState("error");
      toast.error("Falha ao salvar automaticamente: rascunho preservado no navegador");
    } finally {
      isAutoSaveInFlightRef.current = false;
      setAutoSaveRevision((revision) => revision + 1);
    }
  }, [autoCreatedProductId, createDeliveryOptions, createForm, createLogistics, getCreatePayload, getNewProductSignature, isCreateFormReadyForAutoSave, updateProductMutation, updateSegmentsMutation, utils]);

  const handleCreateProduct = useCallback(async () => {
    if (isAutoSaveInFlightRef.current || autoCreatedProductId) return;
    if (!isCreateFormReadyForAutoSave()) {
      setAutoSaveState("waiting");
      toast.error("Preencha os dados obrigatórios antes de criar o produto");
      return;
    }

    const signatureAtStart = getNewProductSignature();
    isAutoSaveInFlightRef.current = true;
    setAutoSaveState("saving");
    try {
      const result = await createProductMutation.mutateAsync(getCreatePayload());
      const productId = Number((result as { id?: unknown } | undefined)?.id);
      if (!Number.isInteger(productId) || productId <= 0) {
        throw new Error("O produto não retornou um identificador válido");
      }

      const productName = createForm.name.trim();
      const wasDuplicatingDraft = isDuplicatingDraft;
      const activeOptions = createDeliveryOptions.filter((opt) => opt.isActive);
      const postCreateResults = await Promise.allSettled([
        ...activeOptions.map((opt, index) => createDeliveryOptionMutation.mutateAsync({
          productId, name: opt.name, daysToDeliver: opt.daysToDeliver, pricePerM2: opt.pricePerM2, isActive: true, order: index,
        })),
        updateSegmentsMutation.mutateAsync({ productId, segmentIds: createForm.segmentIds }),
      ]);
      const hasPostCreateFailure = postCreateResults.some((result) => result.status === "rejected");

      await utils.products.getAll.invalidate();
      const initialForm = getInitialCreateForm();
      const initialLogistics = getInitialCreateLogistics();
      const initialDeliveryOptions: DeliveryOptionData[] = [];
      setCreateForm(initialForm);
      setCreateLogistics(initialLogistics);
      setCreateDeliveryOptions(initialDeliveryOptions);
      setAutoCreatedProductId(null);
      setIsDuplicatingDraft(false);
      duplicatedProductIdRef.current = null;
      setLastSyncedSignature(JSON.stringify({
        createForm: initialForm,
        createLogistics: initialLogistics,
        createDeliveryOptions: initialDeliveryOptions,
      }));
      setAutoSaveRevision((revision) => revision + 1);
      setDraftResetVersion((version) => version + 1);
      window.localStorage.removeItem("maria-imprime-new-product-autosave");
      setAutoSaveState("idle");
      toast.success("Produto criado com sucesso", {
        description: wasDuplicatingDraft
          ? `${productName}: a cópia foi criada e será destacada na lista de produtos.`
          : `${productName}: cadastro confirmado e formulário pronto para um novo produto.`,
        position: "top-right",
        duration: 3500,
        id: `new-product-created-${productId}`,
        icon: <CheckCircle2 className="h-5 w-5 animate-[pulse_1.2s_ease-in-out_2] text-emerald-600" aria-hidden="true" />,
        className: "border-emerald-200 bg-emerald-50 text-emerald-950 shadow-lg",
      });
      if (hasPostCreateFailure) {
        toast.warning("Produto criado com dados complementares pendentes", {
          description: "Revise prazos de produção e segmentos quando estiver pronto. O cadastro principal foi confirmado.",
          position: "top-right",
          duration: 4500,
          id: `new-product-post-create-warning-${productId}`,
        });
      }
      navigate(`/admin/produtos?destacar=${productId}`);
    } catch (error) {
      console.error("[new-product-create]", error);
      window.localStorage.setItem("maria-imprime-new-product-autosave", JSON.stringify({ createForm, createLogistics, createDeliveryOptions, savedAt: Date.now() }));
      setAutoSaveState("error");
      toast.error("Falha ao criar produto: rascunho preservado no navegador");
    } finally {
      isAutoSaveInFlightRef.current = false;
    }
  }, [autoCreatedProductId, createDeliveryOptionMutation, createDeliveryOptions, createForm, createProductMutation, getCreatePayload, isCreateFormReadyForAutoSave, isDuplicatingDraft, navigate, updateSegmentsMutation, utils]);

  const handleClearDuplicateImages = useCallback(() => {
    if (!isDuplicatingDraft || autoCreatedProductId) return;
    setCreateForm((current) => ({
      ...current,
      imageUrl: "",
      imageKey: "",
      galleryUrls: [],
    }));
    setIsClearDuplicateImagesDialogOpen(false);
    toast.info("Imagens removidas", {
      description: "Adicione as fotos do novo produto quando estiver pronto.",
      position: "top-right",
      duration: 3500,
      id: "new-product-duplicate-images-cleared",
    });
  }, [autoCreatedProductId, isDuplicatingDraft]);

  const handleDiscardDraft = useCallback(() => {
    if (autoCreatedProductId || createProductMutation.isPending) return;
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);

    const initialForm = getInitialCreateForm();
    const initialLogistics = getInitialCreateLogistics();
    const initialDeliveryOptions: DeliveryOptionData[] = [];
    setCreateForm(initialForm);
    setCreateLogistics(initialLogistics);
    setCreateDeliveryOptions(initialDeliveryOptions);
    setAutoCreatedProductId(null);
    setIsDuplicatingDraft(false);
    duplicatedProductIdRef.current = null;
    setLastSyncedSignature(JSON.stringify({
      createForm: initialForm,
      createLogistics: initialLogistics,
      createDeliveryOptions: initialDeliveryOptions,
    }));
    setAutoSaveState("idle");
    setAutoSaveRevision((revision) => revision + 1);
    setDraftResetVersion((version) => version + 1);
    window.localStorage.removeItem("maria-imprime-new-product-autosave");
    setIsDiscardDraftDialogOpen(false);
    toast.info("Rascunho descartado", {
      description: "Os dados preenchidos foram removidos.",
      position: "top-right",
      duration: 3500,
      id: "new-product-draft-discarded",
    });
  }, [autoCreatedProductId, createProductMutation.isPending]);

  useEffect(() => {
    const signature = getNewProductSignature();
    if (signature === lastSyncedSignature) return;
    window.localStorage.setItem("maria-imprime-new-product-autosave", JSON.stringify({ createForm, createLogistics, createDeliveryOptions, savedAt: Date.now() }));
    if (!autoCreatedProductId) {
      setAutoSaveState("waiting");
      return;
    }
    if (!isCreateFormReadyForAutoSave()) {
      setAutoSaveState("waiting");
      return;
    }
    setAutoSaveState("waiting");
    if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = window.setTimeout(() => synchronizeNewProduct(), 900);
    return () => {
      if (autoSaveTimerRef.current) window.clearTimeout(autoSaveTimerRef.current);
    };
  }, [autoCreatedProductId, autoSaveRevision, createDeliveryOptions, createForm, createLogistics, getNewProductSignature, isCreateFormReadyForAutoSave, lastSyncedSignature, synchronizeNewProduct]);

  const isPreparingDuplicate = duplicateProductId !== null
    && !isDuplicatingDraft
    && duplicatedProductIdRef.current !== duplicateProductId;

  if (isPreparingDuplicate) {
    return (
      <AdminLayout>
        <div className="flex min-h-[60vh] items-center justify-center px-6">
          <div className="text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-pink-600" aria-label="Carregando dados para duplicação" />
            <h1 className="mt-4 text-lg font-bold text-gray-900">Preparando a cópia do produto</h1>
            <p className="mt-1 text-sm text-gray-500">Carregando fotos, segmentos, prazos e demais configurações.</p>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="admin-visual-system min-h-full space-y-4 xl:space-y-5">
        {/* Cabeçalho */}
        <div className="sticky top-16 z-30 border-b border-gray-200 bg-white/95 py-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/85">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Novo Produto</h1>
              <p className="mt-1 text-sm text-gray-500">Preencha os dados para criar um novo produto no catálogo</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 xl:justify-end">
            {autoSaveState !== "idle" && (
              <span role="status" className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                autoSaveState === "error" ? "bg-red-50 text-red-700" : autoSaveState === "waiting" ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"
              }`} aria-live="polite">
                {autoSaveState === "saving" ? (autoCreatedProductId ? "Salvando automaticamente..." : "Criando produto...") : autoSaveState === "saved" ? "Salvo automaticamente" : autoSaveState === "error" ? "Falha ao salvar: rascunho preservado" : autoCreatedProductId ? "Aguardando dados obrigatórios" : "Pronto para criar"}
              </span>
            )}
            {!autoCreatedProductId && (createForm.name.trim() || createForm.description.trim() || createForm.pixPrice || createForm.pixPricePerM2 || createForm.imageUrl || createForm.galleryUrls.length > 0 || createForm.segmentIds.length > 0 || createForm.specifications.length > 0 || createForm.tags.length > 0 || createForm.cardDescription.trim() || createLogistics.weight || createLogistics.width || createLogistics.height || createLogistics.length || createLogistics.allowedCarrierIds.length > 0 || createDeliveryOptions.length > 0) && (
              <Button
                type="button"
                variant="outline"
                disabled={createProductMutation.isPending}
                className="text-gray-500 hover:bg-pink-50 hover:text-pink-600 focus-visible:bg-pink-50 focus-visible:text-pink-600"
                onClick={() => setIsDiscardDraftDialogOpen(true)}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Descartar Rascunho
              </Button>
            )}
            <Button type="button" onClick={handleCreateProduct} disabled={Boolean(autoCreatedProductId) || createProductMutation.isPending} aria-busy={createProductMutation.isPending} className="bg-pink-600 hover:bg-pink-700 focus-visible:ring-pink-300">
              {createProductMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="mr-2 h-4 w-4" aria-hidden="true" />}
              {autoCreatedProductId ? "Produto criado" : "Criar produto"}
            </Button>
            <Button variant="outline" onClick={() => navigate("/admin/produtos")}>
              ← Voltar para Produtos
            </Button>
            </div>
          </div>
        </div>

        <Card className={PRODUCT_FORM_PANEL.card}>
          <CardContent className={PRODUCT_FORM_PANEL.content}>
            <h3 className={PRODUCT_FORM_PANEL.title}>Dados comerciais</h3>
            <form onSubmit={(event) => { event.preventDefault(); handleCreateProduct(); }} className="space-y-4">
              <div className={EDIT_PRODUCT_MODAL_LAYOUT.details}>
                <div className={EDIT_PRODUCT_MODAL_LAYOUT.name}>
                  <Label htmlFor="create-name">Nome</Label>
                  <Input
                    id="create-name"
                    value={createForm.name}
                    onChange={(e) => {
                      setCreateForm({ ...createForm, name: e.target.value });
                      scheduleProductPriceAutoAdvance(e.currentTarget);
                    }}
                    placeholder="Ex: Adesivo Brilho"
                    required
                  />
                </div>

                <div className={EDIT_PRODUCT_MODAL_LAYOUT.name}>
                  <Label htmlFor="create-cardSubtitle">Linha 2 do Título no Card (Subtítulo)</Label>
                  <Input
                    id="create-cardSubtitle"
                    value={createForm.cardSubtitle}
                    onChange={(e) => setCreateForm({ ...createForm, cardSubtitle: e.target.value })}
                    placeholder="Ex: Verniz Localizado"
                    maxLength={255}
                  />
                </div>

                <div className={EDIT_PRODUCT_MODAL_LAYOUT.description}>
                  <Label htmlFor="create-description">Descrição</Label>
                  <Textarea
                    id="create-description"
                    value={createForm.description}
                    onChange={(e) => {
                      setCreateForm({ ...createForm, description: e.target.value });
                      scheduleProductPriceAutoAdvance(e.currentTarget);
                    }}
                    placeholder="Descreva o produto"
                    rows={2}
                    className="min-h-[68px]"
                  />
                </div>

                <div className={EDIT_PRODUCT_MODAL_LAYOUT.calculation}>
                  <Label htmlFor="create-calculationType">Tipo de Cobrança *</Label>
                  <Select
                    value={createForm.calculationType}
                    onValueChange={(value) => setCreateForm({
                      ...createForm,
                      calculationType: value,
                      price: "",
                      pixPrice: "",
                      resellerPrice: "",
                      pricePerM2: "",
                      pixPricePerM2: "",
                      resellerPricePerM2: "",
                      minWidth: "",
                      maxWidth: "",
                      minHeight: "",
                      maxHeight: "",
                      priceTiers: [],
                    })}
                  >
                    <SelectTrigger id="create-calculationType">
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
                {(createForm.calculationType === "unidade" || createForm.calculationType === "pacote") && (
                  <div className={EDIT_PRODUCT_MODAL_LAYOUT.price}>
                    <Label htmlFor="create-pixPrice">Preço via Pix (R$) *</Label>
                    <Input
                      id="create-pixPrice"
                      type="text"
                      className="w-full min-w-0"
                      inputMode="decimal"
                      value={createForm.pixPrice}
                      onChange={(e) => {
                        setCreateForm({ ...createForm, pixPrice: e.target.value, price: e.target.value });
                        scheduleProductPriceAutoAdvance(e.currentTarget);
                      }}
                      onBlur={() => finalizeCreatePrice("pixPrice", true)}
                      required
                    />
                  </div>
                )}
                {(createForm.calculationType === "unidade" || createForm.calculationType === "pacote") && (
                  <GlobalCardSurchargeField id="create-card-surcharge" className={EDIT_PRODUCT_MODAL_LAYOUT.price} initialPercentage={18} />
                )}
                {(createForm.calculationType === "unidade" || createForm.calculationType === "pacote") && (
                  <div className={`${EDIT_PRODUCT_MODAL_LAYOUT.price} xl:col-span-3`}>
                    <Label htmlFor="create-max-installments">Parcelas no Cartão</Label>
                    <Select value={createForm.maxInstallments} onValueChange={(value) => setCreateForm((current) => ({ ...current, maxInstallments: value }))}>
                      <SelectTrigger id="create-max-installments" className="w-full min-w-0"><SelectValue /></SelectTrigger>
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
                {(createForm.calculationType === "unidade" || createForm.calculationType === "pacote") && (
                  <div className={EDIT_PRODUCT_MODAL_LAYOUT.price}>
                    <Label htmlFor="create-resellerPrice">Preço Revendedor (R$)</Label>
                    <Input id="create-resellerPrice" type="text" className="w-full min-w-0" inputMode="decimal" value={createForm.resellerPrice} onChange={(e) => { setCreateForm({ ...createForm, resellerPrice: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeCreatePrice("resellerPrice")} />
                  </div>
                )}
              </div>
              {createForm.calculationType === "unidade" && (
                <ProductPriceTiersEditor
                  tiers={createForm.priceTiers}
                  onChange={(priceTiers) => setCreateForm((current) => ({ ...current, priceTiers }))}
                />
              )}
              {/* Campos condicionais para m² e metro linear */}
              {(createForm.calculationType === "m2" || createForm.calculationType === "metro_linear") && (
                <div className={EDIT_PRODUCT_MODAL_LAYOUT.measureFields}>
                    <div className="sm:col-span-1 xl:col-span-2">
                      <Label htmlFor="create-pixPricePerM2">
                        {createForm.calculationType === "metro_linear" ? "Preço via Pix por Metro Linear (R$)" : "Preço via Pix por m² (R$)"}
                      </Label>
                      <Input id="create-pixPricePerM2" type="text" inputMode="decimal" value={createForm.pixPricePerM2} onChange={(e) => { setCreateForm({ ...createForm, pixPricePerM2: e.target.value, pricePerM2: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeCreatePrice("pixPricePerM2", true)} />
                    </div>
                    <GlobalCardSurchargeField id="create-card-surcharge-measure" className="sm:col-span-1 xl:col-span-2" initialPercentage={18} />
                    <div className="sm:col-span-1 xl:col-span-3">
                      <Label htmlFor="create-max-installments-measure">Parcelas no Cartão</Label>
                      <Select value={createForm.maxInstallments} onValueChange={(value) => setCreateForm((current) => ({ ...current, maxInstallments: value }))}>
                          <SelectTrigger id="create-max-installments-measure" className="w-full min-w-0"><SelectValue /></SelectTrigger>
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
	                      <Label htmlFor="create-resellerPricePerM2">
	                        {createForm.calculationType === "metro_linear" ? "Preço Revendedor por Metro Linear (R$)" : "Preço Revendedor por m² (R$)"}
	                      </Label>
                      <Input id="create-resellerPricePerM2" type="text" inputMode="decimal" value={createForm.resellerPricePerM2} onChange={(e) => { setCreateForm({ ...createForm, resellerPricePerM2: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} onBlur={() => finalizeCreatePrice("resellerPricePerM2")} />
	                    </div>
	                </div>
	              )}
              {/* Limites de medidas: Unidade e m² usam as quatro dimensões;
                  Metro Linear usa somente a largura mínima; Pacote não usa dimensões. */}
              {createForm.calculationType !== "pacote" && (
                <div className={EDIT_PRODUCT_MODAL_LAYOUT.measureFields}>
                  <div className="grid grid-cols-2 gap-3 sm:col-span-2 xl:col-span-6 xl:grid-cols-4">
                    <div>
                      <Label htmlFor="create-minWidth">Largura Mínima (m)</Label>
                      <Input id="create-minWidth" type="number" step="0.01" value={createForm.minWidth} onChange={(e) => { setCreateForm({ ...createForm, minWidth: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                    </div>
                    {createForm.calculationType !== "metro_linear" && (
                      <>
                        <div>
                          <Label htmlFor="create-minHeight">Altura Mínima (m)</Label>
                          <Input id="create-minHeight" type="number" step="0.01" value={createForm.minHeight} onChange={(e) => { setCreateForm({ ...createForm, minHeight: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                        </div>
                        <div>
                          <Label htmlFor="create-maxWidth">Largura Máxima (m)</Label>
                          <Input id="create-maxWidth" type="number" step="0.01" value={createForm.maxWidth} onChange={(e) => { setCreateForm({ ...createForm, maxWidth: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                        </div>
                        <div>
                          <Label htmlFor="create-maxHeight">Altura Máxima (m)</Label>
                          <Input id="create-maxHeight" type="number" step="0.01" value={createForm.maxHeight} onChange={(e) => { setCreateForm({ ...createForm, maxHeight: e.target.value }); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}
              <div className={EDIT_PRODUCT_MODAL_LAYOUT.secondary}>
                <div className="space-y-4">
                 {/* Fotos + Segmentos lado a lado */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:items-stretch">
                    {/* Upload de Fotos */}
                    <Card className={PRODUCT_FORM_PANEL.card}>
                      {/* h-full para igualar altura ao card de Segmentos */}
                      <CardContent className="px-4">
                        {isDuplicatingDraft && !autoCreatedProductId && (
                          <div className="flex justify-end pb-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!createForm.imageUrl && createForm.galleryUrls.length === 0}
                              className="text-gray-500 hover:bg-pink-50 hover:text-pink-600 focus-visible:bg-pink-50 focus-visible:text-pink-600"
                              onClick={() => setIsClearDuplicateImagesDialogOpen(true)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Limpar imagens
                            </Button>
                          </div>
                        )}
                        <ProductImageUploader
                          mainImageUrl={createForm.imageUrl}
                          galleryUrls={createForm.galleryUrls}
                          onMainImageChange={(url, key) => setCreateForm({ ...createForm, imageUrl: url, imageKey: key || "" })}
                          onGalleryChange={(urls) => setCreateForm({ ...createForm, galleryUrls: urls })}
                          compact
                        />
                      </CardContent>
                    </Card>
                    {/* Segmentos */}
                    <Card className={PRODUCT_FORM_PANEL.card}>
                      <CardContent className={PRODUCT_FORM_PANEL.content}>
                        <h3 className={PRODUCT_FORM_PANEL.title}>Segmentos</h3>
                        <MultiSegmentSelector
                          productId={autoCreatedProductId || 0}
                          selectedSegmentIds={createForm.segmentIds}
                          onSegmentsChange={handleCreateSegmentsChange}
                        />
                      </CardContent>
                    </Card>
                  </div>
                  {/* Gabarito recomendado */}
                  <Card className={PRODUCT_FORM_PANEL.card}>
                    <CardContent className={PRODUCT_FORM_PANEL.content}>
                      <h3 className={PRODUCT_FORM_PANEL.title}>Gabarito recomendado</h3>
                      <p className="mb-3 text-sm text-gray-500">Vincule o arquivo correto deste produto para que o cliente possa baixá-lo na página do produto.</p>
                      <Label htmlFor="create-template-id" className="sr-only">Gabarito recomendado</Label>
                      <Select value={createForm.templateId ? String(createForm.templateId) : "none"} onValueChange={(value) => setCreateForm((current) => ({ ...current, templateId: value === "none" ? null : Number(value) }))}>
                        <SelectTrigger id="create-template-id"><SelectValue placeholder="Nenhum gabarito vinculado" /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Nenhum gabarito vinculado</SelectItem>
                          {templatesData.map((template) => <SelectItem key={template.id} value={String(template.id)}>{template.title}{template.isPublished ? "" : " (oculto no site)"}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <p className="mt-2 text-xs leading-5 text-slate-500">Gerencie os arquivos em Configurações do site → Gabaritos.</p>
                    </CardContent>
                  </Card>
                  {/* Tags do Produto */}
                  <Card className={PRODUCT_FORM_PANEL.card}>
                    <CardContent className={PRODUCT_FORM_PANEL.content}>
                      <h3 className={PRODUCT_FORM_PANEL.title}>Tags do Produto</h3>
                      <p className="text-sm text-gray-500">Selecione as tags que aparecerão sobre a imagem do produto no catálogo.</p>
                      <div className="grid grid-cols-1 gap-3">
                        {["Mais vendido", "Promoção", "Destaque", "Novo"].map((tag) => (
                          <label key={tag} className="flex items-center gap-2 cursor-pointer select-none">
                            <Checkbox
                              checked={createForm.tags.includes(tag)}
                              onCheckedChange={(checked) => {
                                setCreateForm((prev) => ({
                                  ...prev,
                                  tags: checked
                                    ? [...prev.tags, tag]
                                    : prev.tags.filter((t) => t !== tag),
                                }));
                              }}
                            />
                            <span className="text-sm text-gray-700">{tag}</span>
                          </label>
                        ))}
                      </div>
                      {createForm.tags.length > 0 && (
                        <div className="space-y-1">
                          <Label className="text-sm font-medium text-gray-700">Posição das Tags no Card</Label>
                          <Select
                            value={createForm.tagPosition}
                            onValueChange={(val) => setCreateForm((prev) => ({ ...prev, tagPosition: val }))}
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
                  {/* Descrição do Card */}
                  <Card className={PRODUCT_FORM_PANEL.card}>
                    <CardContent className={PRODUCT_FORM_PANEL.content}>
                      <h3 className={PRODUCT_FORM_PANEL.title}>Descrição do Card</h3>
                      <p className="text-sm text-gray-500">Defina até duas linhas exibidas abaixo dos preços. Quando preenchidas, substituem o aviso automático de urgência.</p>
                      <div className="mt-4 space-y-3">
                        <div className="space-y-1">
                          <Label htmlFor="create-card-description-line-1" className="text-sm font-medium text-gray-700">Linha 1</Label>
                          <Input
                            id="create-card-description-line-1"
                            value={getCardDescriptionLines(createForm.cardDescription)[0]}
                            onChange={(event) => {
                              setCreateForm((prev) => ({ ...prev, cardDescription: updateCardDescriptionLine(prev.cardDescription, 0, event.target.value) }));
                              scheduleProductPriceAutoAdvance(event.currentTarget);
                            }}
                            placeholder="Ex.: Produção no mesmo dia"
                            maxLength={PRODUCT_CARD_DESCRIPTION_LINE_MAX_LENGTH}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="create-card-description-line-2" className="text-sm font-medium text-gray-700">Linha 2</Label>
                          <Input
                            id="create-card-description-line-2"
                            value={getCardDescriptionLines(createForm.cardDescription)[1]}
                            onChange={(event) => {
                              setCreateForm((prev) => ({ ...prev, cardDescription: updateCardDescriptionLine(prev.cardDescription, 1, event.target.value) }));
                              scheduleProductPriceAutoAdvance(event.currentTarget);
                            }}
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
                              aria-checked={createForm.artworkUploadMode === value}
                              onClick={() => setCreateForm((prev) => ({ ...prev, artworkUploadMode: value }))}
                              className={`rounded-xl border px-3 py-3 text-left transition-all ${createForm.artworkUploadMode === value ? "border-pink-500 bg-pink-50 text-pink-700 shadow-sm ring-1 ring-pink-200" : "border-gray-200 bg-white text-gray-700 hover:border-pink-300 hover:bg-pink-50/40"}`}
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
                <div className="space-y-4">
                  {/* Prazos de Produção */}
                  <DeliveryOptionsManager
                    key={`${autoCreatedProductId || "new-product-draft"}-${draftResetVersion}`}
                    productId={autoCreatedProductId || undefined}
                    calculationType={createForm.calculationType}
                    onChange={autoCreatedProductId ? undefined : setCreateDeliveryOptions}
                    initialOptions={createDeliveryOptions}
                    compact
                  />
              {/* Logística */}
              <Card className={PRODUCT_FORM_PANEL.card}>
                <CardContent className={PRODUCT_FORM_PANEL.content}>
                  <h3 className={`${PRODUCT_FORM_PANEL.title} flex items-center gap-2`}>
                    <Package className="w-4 h-4 text-pink-600" aria-hidden="true" />
                    Logística
                  </h3>
                <div className={PRODUCT_FORM_PANEL.inner}>
                  <p className="text-sm font-medium text-gray-700">Dimensões e Peso da Embalagem</p>
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                    <div>
                      <Label htmlFor="create-weight">Peso (kg)</Label>
                      <Input id="create-weight" type="number" step="0.01" placeholder="Ex: 0.5" value={createLogistics.weight} onChange={(e) => { setCreateLogistics((prev) => ({ ...prev, weight: e.target.value })); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                    </div>
                    <div>
                      <Label htmlFor="create-log-width">Largura (m)</Label>
                      <Input id="create-log-width" type="number" step="0.01" placeholder="Ex: 0,20" value={createLogistics.width} onChange={(e) => { setCreateLogistics((prev) => ({ ...prev, width: e.target.value })); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                    </div>
                    <div>
                      <Label htmlFor="create-log-height">Altura (m)</Label>
                      <Input id="create-log-height" type="number" step="0.01" placeholder="Ex: 0,30" value={createLogistics.height} onChange={(e) => { setCreateLogistics((prev) => ({ ...prev, height: e.target.value })); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                    </div>
                    <div>
                      <Label htmlFor="create-log-length">Comprimento (m)</Label>
                      <Input id="create-log-length" type="number" step="0.01" placeholder="Ex: 1,00" value={createLogistics.length} onChange={(e) => { setCreateLogistics((prev) => ({ ...prev, length: e.target.value })); scheduleProductPriceAutoAdvance(e.currentTarget); }} />
                    </div>
                  </div>
                  <div className="mt-4 border-t border-gray-100 pt-4">
                    <p className="text-sm font-medium text-gray-700">Regras de Entrega Local (Moto e Carro)</p>
                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                      <Label htmlFor="create-local-delivery-mode" className="shrink-0">Modalidade de Entrega Local</Label>
                      <Select
                        value={createLogistics.allowMotoExpress ? "moto-carro" : "somente-carro"}
                        onValueChange={(value) => setCreateLogistics((prev) => ({ ...prev, allowMotoExpress: value === "moto-carro" }))}
                      >
                        <SelectTrigger id="create-local-delivery-mode" className="w-full sm:w-[280px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="moto-carro">Permitir Moto e Carro</SelectItem>
                          <SelectItem value="somente-carro">Somente Carro (Restringir Moto)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-gray-500 sm:ml-auto">Produtos grandes ou frágeis podem restringir a entrega por Moto.</p>
                    </div>
                    {createLogistics.allowMotoExpress && (
                      <div className="mt-4 grid grid-cols-2 gap-4 xl:grid-cols-5">
                        {[
                          ["Peso Máximo Moto (kg)", "motoMaxWeightKg", "0.01"],
                          ["Peso Máximo Carro (kg)", "carMaxWeightKg", "0.01"],
                          ...(isMeasureBased ? [
                            ["Largura Máxima Moto (m)", "motoMaxWidthM", "0.01"],
                            ["Altura Máxima Moto (m)", "motoMaxHeightM", "0.01"],
                          ] : []),
                          ["Máx. de Itens no Carrinho", "motoMaxCartItems", "1"],
                        ].map(([label, field, step]) => (
                          <div key={field}>
                            <Label htmlFor={`create-${field}`}>{label}</Label>
                            <Input
                              id={`create-${field}`}
                              type="number"
                              min="0"
                              step={step}
                              value={createLogistics[field as keyof typeof createLogistics] as string}
                              onChange={(e) => setCreateLogistics((prev) => ({ ...prev, [field]: e.target.value }))}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="mt-5 rounded-lg border border-pink-100 bg-pink-50/30 p-4 space-y-3">
                      <p className="text-sm font-semibold text-gray-700">Frete grátis condicional por produto</p>
                      <label className="flex items-center gap-2 text-sm font-medium text-gray-700"><input type="checkbox" checked={createLogistics.globalFreeShippingEligible} onChange={e=>setCreateLogistics(p=>({...p,globalFreeShippingEligible:e.target.checked}))}/>Frete grátis global: {createLogistics.globalFreeShippingEligible ? "Liberado" : "Não liberado"}</label>
                      <p className="text-xs text-gray-500">As mesmas regras ficam disponíveis em Editar Produto → Logística.</p>
                      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={createLogistics.freeShippingRules.localEnabled} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,localEnabled:e.target.checked}}))}/>Ativar Frete Grátis Local</label>
                      {createLogistics.freeShippingRules.local.map((rule, i) => <div key={`new-local-${i}`} className="grid grid-cols-2 gap-2 rounded border bg-white p-3 lg:grid-cols-6">
                        <div><Label>Dist. mín. (km)</Label><Input type="number" min="0" value={rule.minDistanceKm} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.map((x,j)=>j===i?{...x,minDistanceKm:Number(e.target.value)}:x)}}))}/></div>
                        <div><Label>Dist. máx. (km)</Label><Input type="number" min="0" value={rule.maxDistanceKm} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.map((x,j)=>j===i?{...x,maxDistanceKm:Number(e.target.value)}:x)}}))}/></div>
                        <div><Label>Pedido mínimo</Label><Input type="number" min="0" value={rule.minOrderValue} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.map((x,j)=>j===i?{...x,minOrderValue:Number(e.target.value)}:x)}}))}/></div>
                        <div><Label>Peso máximo</Label><Input type="number" min="0" value={rule.maxWeightKg} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.map((x,j)=>j===i?{...x,maxWeightKg:Number(e.target.value)}:x)}}))}/></div>
                        <div><Label>Desconto retirada</Label><Input type="number" min="0" value={rule.pickupDiscount ?? ""} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.map((x,j)=>j===i?{...x,pickupDiscount:e.target.value===""?undefined:Number(e.target.value)}:x)}}))}/></div>
                        <Button type="button" variant="ghost" className="self-end text-red-600" onClick={()=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:p.freeShippingRules.local.filter((_,j)=>j!==i)}}))}>Excluir</Button>
                      </div>)}
                      <Button type="button" variant="outline" size="sm" onClick={()=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,local:[...p.freeShippingRules.local,EMPTY_LOCAL_FREE_RULE()]}}))}>+ Adicionar Faixa de Distância</Button>
                      <label className="flex items-center gap-2 pt-2 text-sm"><input type="checkbox" checked={createLogistics.freeShippingRules.carriersEnabled} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriersEnabled:e.target.checked}}))}/>Ativar Frete Grátis Transportadoras</label>
                      {createLogistics.freeShippingRules.carriers.map((rule, i) => <div key={`new-carrier-${i}`} className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 rounded border bg-white p-3"><div><Label>UF</Label><select className="h-10 w-full rounded-md border border-gray-200 bg-white px-3" value={rule.state} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriers:p.freeShippingRules.carriers.map((x,j)=>j===i?{...x,state:e.target.value}:x)}}))}>{FREE_SHIPPING_UFS.map(uf=><option key={uf}>{uf}</option>)}</select></div><div><Label>Pedido mínimo</Label><Input type="number" min="0" value={rule.minOrderValue} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriers:p.freeShippingRules.carriers.map((x,j)=>j===i?{...x,minOrderValue:Number(e.target.value)}:x)}}))}/></div><div><Label>Peso máximo</Label><Input type="number" min="0" value={rule.maxWeightKg} onChange={e=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriers:p.freeShippingRules.carriers.map((x,j)=>j===i?{...x,maxWeightKg:Number(e.target.value)}:x)}}))}/></div><Button type="button" variant="ghost" className="self-end text-red-600" onClick={()=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriers:p.freeShippingRules.carriers.filter((_,j)=>j!==i)}}))}>Excluir</Button></div>)}
                      <Button type="button" variant="outline" size="sm" onClick={()=>setCreateLogistics(p=>({...p,freeShippingRules:{...p.freeShippingRules,carriers:[...p.freeShippingRules.carriers,EMPTY_CARRIER_FREE_RULE()]}}))}>+ Adicionar Estado</Button>
                    </div>
                  </div>
                </div>
                </CardContent>
              </Card>
              {/* Especificações Técnicas */}
              <div className={PRODUCT_FORM_PANEL.inner}>
                <div className="flex items-center justify-between">
                  <h3 className={PRODUCT_FORM_PANEL.title}>Especificações Técnicas</h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setCreateForm((prev) => ({ ...prev, specifications: [...prev.specifications, { label: "", value: "" }] }))}
                  >
                    + Adicionar
                  </Button>
                </div>
                {createForm.specifications.length === 0 && (
                  <p className="text-sm text-gray-400">Nenhuma especificação adicionada. Clique em "+ Adicionar" para incluir.</p>
                )}
                {createForm.specifications.map((spec, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <AutoExpandingSpecificationTextarea
                      placeholder="Ex: Lona 440g impermeável, costura dupla, ilhós a cada 50cm..."
                      value={spec.label}
                      onChange={(e) => {
                        const updated = [...createForm.specifications];
                        updated[idx] = { ...updated[idx], label: e.target.value, value: "" };
                        setCreateForm((prev) => ({ ...prev, specifications: updated }));
                      }}
                      aria-label={`Especificação técnica ${idx + 1}`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-9 w-9 p-0 text-gray-400 hover:bg-pink-50 hover:text-pink-600 focus-visible:bg-pink-50 focus-visible:text-pink-600"
                      onClick={() => setCreateForm((prev) => ({ ...prev, specifications: prev.specifications.filter((_, i) => i !== idx) }))}
                      title="Excluir especificação"
                      aria-label="Excluir especificação"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 pt-2 text-sm text-gray-500">
                <p>{autoCreatedProductId ? "As alterações são salvas automaticamente após a criação." : "Preencha os dados obrigatórios e clique em Criar produto para iniciar o autosalvamento."}</p>
                <Button type="button" variant="outline" onClick={() => navigate("/admin/produtos")}>Voltar</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
      <AlertDialog open={isDiscardDraftDialogOpen} onOpenChange={setIsDiscardDraftDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Descartar rascunho?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os dados preenchidos neste novo produto serão removidos e não poderão ser recuperados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction onClick={handleDiscardDraft} className="bg-pink-600 text-white hover:bg-pink-700">
              Descartar rascunho
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={isClearDuplicateImagesDialogOpen} onOpenChange={setIsClearDuplicateImagesDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Limpar imagens da cópia?</AlertDialogTitle>
            <AlertDialogDescription>
              A foto principal e todas as fotos adicionais serão removidas somente deste novo rascunho.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter imagens</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearDuplicateImages} className="bg-pink-600 text-white hover:bg-pink-700">
              Limpar imagens
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}
