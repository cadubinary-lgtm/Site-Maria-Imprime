import { useState, useEffect, useMemo, useRef } from "react";
import { useCartDrawer } from "@/contexts/CartDrawerContext";
import { useRoute, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "wouter";
import {
  Loader2, Upload, AlertCircle, CheckCircle2,
  ChevronLeft, ChevronRight, Star, Shield,
  Package, ChevronDown, ChevronUp, Link2, Search,
  ShoppingCart, Download, FileText, MessageCircle,
  Truck, CreditCard, Clock,
  Store, Bike, CarFront, Lightbulb, MapPin,
  AlertTriangle, CheckSquare, Info
} from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { TermsAcceptance } from "@/components/TermsAcceptance";
import { MariaGuide } from "@/components/products/MariaGuide";
import { processRules, generateInitialState } from "@/lib/attributes-engine";
import { useChunkedUpload } from "@/hooks/useChunkedUpload";
import { useCompanySettings } from "@/hooks/useCompanySettings";
import { useAuth } from "@/_core/hooks/useAuth";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { getProductPaymentPrices } from "@/lib/productPrice";
import { calculateCardPriceFromBase } from "@/lib/cardPricing";
import { getOrderTotal, getShippingSummary } from "@/lib/shipping-summary";
import { getProductRatingDisplay } from "@/lib/product-rating";
import { PENDING_FIELDS_NOTICE_MOTION } from "@/lib/pending-fields-notice";
import { formatProductionDeadlineSurcharge, getProductionDeadlineSurcharge } from "@/lib/production-deadline-pricing";
import { getNextTierMessage, resolveTierPrice } from "@/lib/product-price-tiers";
import { getProductSeoMetadata, getProductSeoScript } from "@shared/productSeo";
import { normalizeArtworkUploadMode, artworkModeRequiresUpload } from "@/lib/artwork-upload-mode";
import { formatProductSpecificationItems } from "@/lib/product-specifications";
import { formatProductDisplayName } from "@/lib/product-display-name";
import { analyzeImageQuality, professionalFileNotice, type ImageQualityResult } from "@/lib/fileValidation";
import { filterShippingOptions } from "@/lib/shipping-option-filter";
import { getShippingPresentation } from "@/lib/shipping-option-presentation";
import { deliveryStateFromAddress, getEffectiveFreeShipping, resolvedShippingDistance } from "@/lib/effective-free-shipping";
import { getSavedCartDeliverySnapshot, resolveCartDeliveryCoordinates } from "@/lib/cart-delivery-location";
import { getLocalMotoRestrictionReason, getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS, mergeLocalMotoLimits, getLocalMotoDimensionMode, getLocalMotoItemLimits, getLocalMotoItemDimensions } from "@/lib/local-delivery-eligibility";
import { getEffectiveCartWeight, getPrintRunWeightMultiplier, parsePrintRunValue } from "@/lib/print-run-weight";
import { DeliveryLocationModal } from "@/components/checkout/DeliveryLocationModal";
import { DeliveryAddressModal } from "@/components/checkout/DeliveryAddressModal";
import { DeliveryQuickFields } from "@/components/checkout/DeliveryQuickFields";
import { geocodeAddress, geocodeAddressCascade, type ReverseGeocodedLocation } from "@/lib/reverse-geocoding";
import { DEFAULT_DELIVERY_MAP_LOCATION } from "@/lib/delivery-map-defaults";
import { formatDeliveryAddressLabel } from "@/lib/delivery-address";
import { buildCartShippingRequest, getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { buildProductShippingPreviewItems } from "@/lib/product-shipping-preview";
import { getNextQuantityShippingWarning, getShippingRuleTooltip } from "@/lib/shipping-category";
import { getCartShippingDisplayLabel } from "@/lib/cart-delivery-summary";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

// ─── Tipos de frete dinâmico ─────────────────────────────────────────────────
interface ShippingQuote {
  id: string | number;
  name: string;
  company: string;
  logoUrl?: string | null;
  price: number;
  originalPrice?: number;
  globalFreeShippingApplied?: boolean;
  freeShippingApplied?: boolean;
  deliveryDays: number;
  isFixed?: boolean;
  fixedType?: string;
}

interface SelectedArtFile {
  id: string;
  file: File;
  preview: string | null;
  quality?: ImageQualityResult | null;
  professionalNotice?: string | null;
}

const ART_ALLOWED_EXTENSIONS = ["pdf", "ai", "cdr", "psd", "eps", "jpg", "jpeg", "png", "tiff", "tif", "svg"];
const ART_MAX_FILE_SIZE = 100 * 1024 * 1024;

function smoothScrollWindowTo(targetY: number, duration = 900) {
  const startY = window.scrollY;
  const distance = targetY - startY;
  if (Math.abs(distance) < 2) return;
  const startedAt = performance.now();
  const easeInOut = (progress: number) => progress < 0.5
    ? 2 * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 2) / 2;
  const tick = (now: number) => {
    const progress = Math.min((now - startedAt) / duration, 1);
    window.scrollTo(0, startY + distance * easeInOut(progress));
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// ─── Utilitários de data/prazo ─────────────────────────────────────────────
function addBusinessDays(startDate: Date, days: number): Date {
  const result = new Date(startDate);
  let added = 0;
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const dow = result.getDay();
    if (dow !== 0 && dow !== 6) added++; // pula sáb e dom
  }
  return result;
}

function formatDeliveryDate(date: Date): string {
  return date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
}

// ─── Accordion ──────────────────────────────────────────────────────────────
function AccordionStep({
  id, number, title, isOpen, onToggle, children, summary,
}: {
  id?: string; number: number; title: string; isOpen: boolean; onToggle: () => void; children: React.ReactNode; summary?: string;
}) {
  const isCompleted = !isOpen && !!summary;
  return (
    <div id={id} data-configurator-step="true" className="scroll-mt-24 border border-gray-200 rounded-xl overflow-hidden bg-white">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-5 py-4 hover:bg-gray-50 transition-colors text-left"
      >
        <div className={`w-3 h-3 rounded-full text-[7px] leading-none font-bold flex items-center justify-center flex-shrink-0 transition-colors ${
          isCompleted ? 'bg-gray-200 text-gray-500' : 'text-white'
        }`}
          style={{ backgroundColor: isCompleted ? undefined : '#ec4899' }}
        >
          {number}
        </div>
        <div className="flex-1 min-w-0 flex items-center gap-1.5">
          <span className="font-semibold text-gray-800 text-sm whitespace-nowrap">{title}</span>
          {isCompleted && summary && (
            <span className="text-xs text-gray-500 truncate">— {summary}</span>
          )}
        </div>
        {isOpen
          ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" />
          : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />}
      </button>
      {isOpen && (
        <div className="px-5 pb-5 pt-1 border-t border-gray-100">
          {children}
        </div>
      )}
    </div>
  );
}

// ─── Componente Principal ────────────────────────────────────────────────────
export default function ProductDetail() {
  const { user } = useAuth();
  const { customer } = useCustomerAuth();
  const { data: customerProfile } = trpc.customerAuth.getProfile.useQuery(undefined, { staleTime: 5 * 60 * 1000 });
  const updateCustomerProfile = trpc.customerAuth.updateProfile.useMutation();
  const { company } = useCompanySettings();
  const isOperator = user?.role === "admin";
  const [, params] = useRoute("/produto/:id");
  const productId = params?.id ? parseInt(params.id) : null;
  const routeQuery = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  // O timestamp força uma nova hidratação mesmo quando o produto e o item são
  // os mesmos e apenas alternamos entre Recomprar e Editar item.
  const routeTimestamp = routeQuery?.get("t") ?? "";
  const editCartItemId = Number(routeQuery?.get("editCartItemId") || routeQuery?.get("editCartItem") || 0);
  const isRebuy = routeQuery?.get("recomprar") === "1" || routeQuery?.get("rebuy") === "1";

  // Galeria
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const thumbnailsContainerRef = useRef<HTMLDivElement>(null);
  const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const galleryTouchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Configuração
  const [quantity, setQuantity] = useState(1);
  const [quantityInput, setQuantityInput] = useState("1");
  const [artFiles, setArtFiles] = useState<SelectedArtFile[]>([]);
  const [artUploadMode, setArtUploadMode] = useState<"single" | "multiple">("single");
  const [artFilesConfirmed, setArtFilesConfirmed] = useState(false);
  const [uploadQueue, setUploadQueue] = useState<{ current: number; total: number; completed: number; fileName: string } | null>(null);
  const [isArtDropActive, setIsArtDropActive] = useState(false);
  const [artUploadSuccess, setArtUploadSuccess] = useState<number | null>(null);
  const [artLink, setArtLink] = useState("");
  const [fileMode, setFileMode] = useState<"upload" | "link">("upload");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [selectedAttributes, setSelectedAttributes] = useState<Record<number, { valueIds: number[]; customValue?: string }>>({})
  const [selectedVariations, setSelectedVariations] = useState<Record<number, number>>({}) // variationTypeId -> optionId;
  const [notes, setNotes] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [totalPrice, setTotalPrice] = useState(0);
  const [selectedDeliveryOption, setSelectedDeliveryOption] = useState<any>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Medidas
  const [dimWidth, setDimWidth] = useState("");
  const [dimHeight, setDimHeight] = useState("");
  const [dimensionsConfirmed, setDimensionsConfirmed] = useState(false);

  // Acordeão
  const [openSteps, setOpenSteps] = useState<Record<number, boolean>>({ 0: true });
  const [advanceRequest, setAdvanceRequest] = useState(0);
  const [isMobileProductInfoOpen, setIsMobileProductInfoOpen] = useState(false);
  const [lightboxArt, setLightboxArt] = useState<SelectedArtFile | null>(null);
  const [infoImageOption, setInfoImageOption] = useState<{ name: string; infoImageUrl: string } | null>(null);
  const editHydratedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isRebuy) return;
    // Recompra nunca deve herdar a configuração do item original, mesmo se a
    // rota permanecer montada ao trocar entre itens do mesmo produto.
    setQuantity(1);
    setQuantityInput("1");
    setArtFiles([]);
    setArtFilesConfirmed(false);
    setUploadQueue(null);
    setIsArtDropActive(false);
    setArtUploadSuccess(null);
    setArtLink("");
    setFileMode("upload");
    setAcceptedTerms(false);
    setSelectedAttributes({});
    setSelectedVariations({});
    setNotes("");
    setSelectedDeliveryOption(null);
    setValidationError(null);
    setDimWidth("");
    setDimHeight("");
    setDimensionsConfirmed(false);
    setOpenSteps({ 0: true });
    setAdvanceRequest(0);
    editHydratedRef.current = null;
  }, [isRebuy, productId, routeTimestamp]);

  const openOnlyStep = (idx: number, targetId?: string) => {
    setOpenSteps({ [idx]: true });
    requestAnimationFrame(() => {
      const isMobileViewport = window.matchMedia("(max-width: 767px)").matches;
      const target = isMobileViewport && targetId
        ? document.getElementById(targetId)
        : Array.from(document.querySelectorAll<HTMLElement>("[data-configurator-step=\"true\"]"))[idx];
      if (!target) return;
      if (isMobileViewport) {
        // Aguarda o fechamento da etapa anterior e a abertura da próxima
        // antes de medir sua posição. O offset evita que o cabeçalho fixo
        // cubra o título no mobile.
        window.setTimeout(() => {
          requestAnimationFrame(() => {
            const rect = target.getBoundingClientRect();
            const headerOffset = 92;
            const targetTop = Math.max(0, window.scrollY + rect.top - headerOffset);
            window.scrollTo({ top: targetTop, behavior: "smooth" });
          });
        }, 180);
        return;
      }
      requestAnimationFrame(() => {
        const rect = target.getBoundingClientRect();
        const topSafeArea = 96;
        const bottomSafeArea = window.innerHeight - 24;
        if (rect.bottom > bottomSafeArea) {
          smoothScrollWindowTo(window.scrollY + rect.bottom - bottomSafeArea, 900);
        } else if (rect.top < topSafeArea) {
          smoothScrollWindowTo(window.scrollY + rect.top - topSafeArea, 900);
        }
      });
    });
  };

  const requestAdvanceToNextPendingStep = () => setAdvanceRequest((current) => current + 1);

  useEffect(() => {
    if (fileMode !== "upload" || artFiles.length === 0 || artFilesConfirmed) return;
    if (!window.matchMedia("(min-width: 768px)").matches) return;
    requestAnimationFrame(() => {
      const confirmation = document.getElementById("art-files-confirmation");
      if (!confirmation) return;
      const rect = confirmation.getBoundingClientRect();
      const targetY = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;
      smoothScrollWindowTo(targetY, 900);
    });
  }, [artFiles.length, artFilesConfirmed, fileMode]);
  const [isOrderSummaryOpen, setIsOrderSummaryOpen] = useState(false);

  // Frete dinâmico
  const [cep, setCep] = useState("");
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [cepAddress, setCepAddress] = useState<string | null>(null);
  const [deliveryNumber, setDeliveryNumber] = useState("");
  const [deliveryNeighborhood, setDeliveryNeighborhood] = useState("");
  const [deliveryComplement, setDeliveryComplement] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");
  const [showAddressModal, setShowAddressModal] = useState(false);
  const scrollToDeliveryOptions = () => {
    window.requestAnimationFrame(() => document.getElementById("delivery-options-anchor")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const scrollToConfiguratorTop = () => {
    window.requestAnimationFrame(() => document.getElementById("product-configurator-top")?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const scrollToOrderSummary = () => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const summary = document.getElementById("product-order-summary");
        if (!summary) return;
        const rect = summary.getBoundingClientRect();
        const headerOffset = 92;
        window.scrollTo({
          top: Math.max(0, window.scrollY + rect.top - headerOffset),
          behavior: "smooth",
        });
      });
    });
  };
  const [destinationAddressInput, setDestinationAddressInput] = useState("");
  const [destinationLocation, setDestinationLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [showDestinationMap, setShowDestinationMap] = useState(false);
  const [mapNeedsConfirmation, setMapNeedsConfirmation] = useState(false);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [shippingQuotes, setShippingQuotes] = useState<ShippingQuote[]>([]);
  const [shippingCalculated, setShippingCalculated] = useState(false);
  const [selectedShipping, setSelectedShipping] = useState<ShippingQuote | null>(null);
  const [combinedShippingPreview, setCombinedShippingPreview] = useState<ShippingQuote | null>(null);
  const [combinedShippingQuotes, setCombinedShippingQuotes] = useState<ShippingQuote[]>([]);
  const [combinedShippingWarning, setCombinedShippingWarning] = useState<string | null>(null);
  const [cutoffTime, setCutoffTime] = useState<string>('13:00');
  const [shippingLimitWarning, setShippingLimitWarning] = useState<string | null>(null);
  const calculateShippingMutation = trpc.logistics.shipping.calculate.useMutation();

  const clearDeliverySnapshot = () => {
    setCepAddress(null);
    setDestinationAddressInput("");
    setDestinationLocation(null);
    setDeliveryNumber("");
    setDeliveryNeighborhood("");
    setDeliveryComplement("");
    setDeliveryReference("");
    setRouteDistanceKm(null);
    setShowDestinationMap(false);
    setShowAddressModal(false);
    localStorage.removeItem("checkout_delivery_address");
    localStorage.removeItem("checkout_cep");
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [, setLocation] = useLocation();
  const { openCart } = useCartDrawer();
  const utils = trpc.useUtils();
  const { state: uploadState, upload: doChunkedUpload, cancel: cancelUpload, reset: resetUpload } = useChunkedUpload();

  // ─── Queries ────────────────────────────────────────────────────────────
  const { data: product, isLoading } = trpc.products.getById.useQuery(
    { id: productId || 0 }, { enabled: !!productId }
  );
  const displayName = formatProductDisplayName(product?.name ?? "", product?.cardSubtitle);
  const productFreeShippingNotice = (() => { try { const rules = typeof (product as any)?.freeShippingRules === "string" ? JSON.parse((product as any).freeShippingRules) : (product as any)?.freeShippingRules; const local = rules?.localEnabled && Array.isArray(rules?.local) && rules.local.length > 0; const carriers = rules?.carriersEnabled && Array.isArray(rules?.carriers) && rules.carriers.length > 0; return local || carriers ? { local, carriers } : null; } catch { return null; } })();
  const parseFreeShippingRules = (value: unknown) => { try { return typeof value === "string" ? JSON.parse(value) : value ?? {}; } catch { return {}; } };
  const currentProductFreeShippingRules = parseFreeShippingRules((product as any)?.freeShippingRules);
  const destinationState = (destinationAddressInput.match(/\b([A-Za-z]{2})\s*$/)?.[1] ?? "").toUpperCase();
  const { data: motoLimits = DEFAULT_LOCAL_MOTO_LIMITS } = trpc.logistics.settings.getMotoLimits.useQuery();
  const { data: productPriceTiers = [] } = trpc.products.getPriceTiers.useQuery(
    { productId: productId || 0 }, { enabled: !!productId }
  );
  const { data: productTemplate } = trpc.printTemplates.getPublicForProduct.useQuery(
    { productId: productId || 0 }, { enabled: !!productId }
  );
  const { data: cardPricing } = trpc.cardPricing.getPublic.useQuery();
  const { data: publicPaymentSettings } = trpc.payment.getPublicSettings.useQuery();
  const acceptsCard = publicPaymentSettings?.cardEnabled === true;
  const priceAudience = customer?.priceTier === "reseller" ? "reseller" : "final";
  const paymentProductPrices = useMemo(
    () => product ? getProductPaymentPrices(product as any, priceAudience) : { pix: { value: 0, label: "R$ 0.00", suffix: "" }, card: { value: 0, label: "R$ 0.00", suffix: "" } },
    [product, priceAudience],
  );
  const commercialProductPrice = paymentProductPrices.pix.value;
  const tieredUnitPrice = useMemo(() => {
    if (product?.calculationType !== "unidade") return commercialProductPrice;
    return resolveTierPrice(productPriceTiers as any, quantity) ?? commercialProductPrice;
  }, [commercialProductPrice, product?.calculationType, productPriceTiers, quantity]);
  const nextTierMessage = useMemo(
    () => product?.calculationType === "unidade" ? getNextTierMessage(productPriceTiers as any, quantity) : null,
    [product?.calculationType, productPriceTiers, quantity],
  );
  const productRating = useMemo(
    () => getProductRatingDisplay({ rating: (product as any)?.rating, reviewCount: (product as any)?.reviewCount }),
    [product],
  );
  const { data: productAttributes } = trpc.attributes.getProductAttributes.useQuery(
    productId || 0, { enabled: !!productId }
  );
  const { data: productRules } = trpc.attributes.getProductRules.useQuery(
    productId || 0, { enabled: !!productId }
  );
  const { data: deliveryOptions = [] } = trpc.deliveryOptions.getByProduct.useQuery(
    { productId: productId || 0 }, { enabled: !!productId }
  );
  const { data: variationTypes = [] } = trpc.variations.getByProduct.useQuery(
    { productId: productId || 0 }, { enabled: !!productId }
  );
  const addToCartMutation = trpc.cart.addItem.useMutation();
  const updateCartItemMutation = trpc.cart.updateItem.useMutation();
  const updateCartShipping = trpc.cart.updateShipping.useMutation();
  const { data: existingCartItems = [] } = trpc.cart.getItems.useQuery(undefined, {
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
  const hasActiveCartShipping = useMemo(
    () => (existingCartItems as any[]).some((item) => Boolean(item?.shippingMethod)),
    [existingCartItems],
  );
  const editingCartItem = useMemo(
    () => editCartItemId > 0 ? (existingCartItems as any[]).find((item) => Number(item.id) === editCartItemId) : null,
    [editCartItemId, existingCartItems],
  );
  useEffect(() => {
    const hydrationKey = `${editCartItemId}:${routeTimestamp}`;
    if (!editingCartItem || !product || productAttributes === undefined || editHydratedRef.current === hydrationKey) return;
    editHydratedRef.current = hydrationKey;
    setQuantity(Math.max(1, Number(editingCartItem.quantity ?? 1)));
    setQuantityInput(String(Math.max(1, Number(editingCartItem.quantity ?? 1))));
    setDimWidth(String(editingCartItem.customDimensions ?? "").split("x")[0] ?? "");
    setDimHeight(String(editingCartItem.customDimensions ?? "").split("x")[1]?.replace(/m$/, "") ?? "");
    setNotes(String(editingCartItem.notes ?? ""));
    setAcceptedTerms(true);
    try {
      const savedAddress = JSON.parse(
        localStorage.getItem("cart_delivery_address")
          || localStorage.getItem("checkout_delivery_address")
          || "{}",
      );
      const savedCep = String(savedAddress.zipCode || editingCartItem.cepDestino || "").replace(/\D/g, "");
      const savedStreet = String(savedAddress.street || "").trim();
      const savedNeighborhood = String(savedAddress.neighborhood || "").trim();
      const savedCity = String(savedAddress.city || "").trim();
      const savedState = String(savedAddress.state || "").trim();
      if (savedCep.length === 8) setCep(`${savedCep.slice(0, 5)}-${savedCep.slice(5)}`);
      if (savedStreet || savedCity) {
        setDestinationAddressInput([savedStreet, savedNeighborhood, savedCity, savedState].filter(Boolean).join(", "));
        setCepAddress(formatDeliveryAddressLabel(savedStreet || savedCity, savedNeighborhood, savedAddress.number, savedAddress.reference, savedAddress.complement));
      }
      setDeliveryNumber(String(savedAddress.number || ""));
      setDeliveryNeighborhood(savedNeighborhood);
      setDeliveryComplement(String(savedAddress.complement || ""));
      setDeliveryReference(String(savedAddress.reference || ""));
      if (Number.isFinite(Number(savedAddress.latitude)) && Number.isFinite(Number(savedAddress.longitude))) {
        setDestinationLocation({ latitude: Number(savedAddress.latitude), longitude: Number(savedAddress.longitude) });
      }
      if (savedStreet || savedCity || savedCep) {
        const normalizedAddress = {
          ...savedAddress,
          zipCode: savedCep || savedAddress.zipCode || "",
          street: savedStreet,
          neighborhood: savedNeighborhood,
          number: String(savedAddress.number || ""),
          complement: String(savedAddress.complement || ""),
          reference: String(savedAddress.reference || ""),
          city: savedCity,
          state: savedState,
        };
        localStorage.setItem("cart_delivery_address", JSON.stringify(normalizedAddress));
        localStorage.setItem("checkout_delivery_address", JSON.stringify(normalizedAddress));
      }
    } catch {
      // Um snapshot de endereço inválido não impede a edição do produto.
    }
    if (editingCartItem.shippingMethod) {
      setSelectedShipping({
        id: editingCartItem.shippingMethod,
        name: editingCartItem.shippingLabel || editingCartItem.shippingMethod,
        company: "",
        price: Number(editingCartItem.shippingPrice ?? 0),
        deliveryDays: 0,
        fixedType: /retirada|pickup/i.test(`${editingCartItem.shippingMethod} ${editingCartItem.shippingLabel ?? ""}`) ? "pickup" : undefined,
      });
    }
    if (editingCartItem.prazoName) {
      const savedDeadline = (deliveryOptions as any[]).find((option: any) => String(option.name) === String(editingCartItem.prazoName)) ?? {
        id: `saved-${editingCartItem.prazoName}`,
        name: editingCartItem.prazoName,
        daysToDeliver: Number(editingCartItem.prazoHours ?? 0) / 24,
        pricePerM2: Number(editingCartItem.urgencyRate ?? 0),
      };
      if (savedDeadline) setSelectedDeliveryOption(savedDeadline);
    }
    if (editingCartItem.artFileUrl || editingCartItem.artFileUrls) {
      setFileMode("link");
      const savedArtUrls = (() => {
        try {
          const parsed = JSON.parse(editingCartItem.artFileUrls || "[]");
          return Array.isArray(parsed) ? parsed.filter(Boolean).join("\n") : "";
        } catch {
          return "";
        }
      })();
      setArtLink(savedArtUrls || String(editingCartItem.artFileUrl || ""));
      setArtFilesConfirmed(true);
    }
    if (editingCartItem.cepDestino) setCep(String(editingCartItem.cepDestino));
    try {
      const snapshot = JSON.parse(editingCartItem.variationSnapshot || "[]");
      const restored: Record<number, number> = {};
      for (const variationType of (variationTypes as any[]) ?? []) {
        const saved = snapshot.find((entry: any) => String(entry?.name) === String(variationType.name));
        const option = saved ? variationType.options?.find((candidate: any) => String(candidate.name) === String(saved.value)) : null;
        if (option) restored[variationType.id] = option.id;
      }
      if (Object.keys(restored).length) setSelectedVariations(restored);
      const savedAttributes = JSON.parse(editingCartItem.selectedAttributes || "{}");
      const restoredAttributes: Record<number, { valueIds: number[] }> = {};
      for (const attribute of (productAttributes as any[]) ?? []) {
        const savedValue = savedAttributes[attribute.attribute?.name];
        const option = savedValue ? attribute.values?.find((candidate: any) => String(candidate.value) === String(savedValue)) : null;
        if (option) restoredAttributes[attribute.attributeId] = { valueIds: [option.id] };
      }
      if (Object.keys(restoredAttributes).length) setSelectedAttributes(restoredAttributes);
    } catch {
      // Dados antigos incompletos continuam editáveis manualmente.
    }
  }, [editCartItemId, routeTimestamp, editingCartItem, product, productAttributes, variationTypes, deliveryOptions]);

  // ─── Galeria ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!product) return;
    const imgs: string[] = [];
    if (product.imageUrl) imgs.push(product.imageUrl);
    try {
      if ((product as any).galleryUrls) {
        const parsed = JSON.parse((product as any).galleryUrls);
        if (Array.isArray(parsed)) imgs.push(...parsed);
      }
    } catch {}
    setGalleryImages(imgs);
    setCurrentImageIndex(0);
  }, [product]);

  useEffect(() => {
    const container = thumbnailsContainerRef.current;
    const thumbnail = thumbnailRefs.current[currentImageIndex];
    if (!container || !thumbnail) return;

    const containerRect = container.getBoundingClientRect();
    const thumbnailRect = thumbnail.getBoundingClientRect();
    const isOutsideLeft = thumbnailRect.left < containerRect.left;
    const isOutsideRight = thumbnailRect.right > containerRect.right;

    if (isOutsideLeft || isOutsideRight) {
      thumbnail.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [currentImageIndex, galleryImages.length]);

  const handleGalleryTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (galleryImages.length < 2) return;
    const touch = event.touches[0];
    galleryTouchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleGalleryTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    const start = galleryTouchStartRef.current;
    galleryTouchStartRef.current = null;
    if (!start || galleryImages.length < 2) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const minimumSwipeDistance = 40;
    if (Math.abs(deltaX) < minimumSwipeDistance || Math.abs(deltaX) <= Math.abs(deltaY)) return;

    setCurrentImageIndex((current) => deltaX < 0
      ? (current + 1) % galleryImages.length
      : (current - 1 + galleryImages.length) % galleryImages.length
    );
  };

  useEffect(() => {
    if (!product) return;

    const seo = getProductSeoMetadata(product as any);
    const originalTitle = document.title;
    const restoreEntries: Array<{ node: Element; attribute: "content" | "href"; value: string | null }> = [];

    const updateMeta = (selector: string, content: string) => {
      const node = document.querySelector(selector);
      if (!node) return;
      restoreEntries.push({ node, attribute: "content", value: node.getAttribute("content") });
      node.setAttribute("content", content);
    };

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      restoreEntries.push({ node: canonical, attribute: "href", value: canonical.getAttribute("href") });
      canonical.setAttribute("href", seo.url);
    }

    document.title = seo.title;
    updateMeta('meta[name="description"]', seo.description);
    updateMeta('meta[name="keywords"]', seo.keywords);
    updateMeta('meta[property="og:type"]', "product");
    updateMeta('meta[property="og:title"]', seo.title);
    updateMeta('meta[property="og:description"]', seo.description);
    updateMeta('meta[property="og:url"]', seo.url);
    updateMeta('meta[property="og:image"]', seo.image);
    updateMeta('meta[property="og:image:secure_url"]', seo.image);
    updateMeta('meta[property="og:image:alt"]', seo.imageAlt);
    updateMeta('meta[name="twitter:title"]', seo.title);
    updateMeta('meta[name="twitter:description"]', seo.description);
    updateMeta('meta[name="twitter:image"]', seo.image);
    updateMeta('meta[name="twitter:image:alt"]', seo.imageAlt);

    const previousStructuredData = document.getElementById("product-seo-jsonld");
    const previousStructuredContent = previousStructuredData?.textContent ?? null;
    const structuredData = previousStructuredData ?? document.createElement("script");
    structuredData.id = "product-seo-jsonld";
    structuredData.setAttribute("type", "application/ld+json");
    structuredData.textContent = getProductSeoScript(seo.jsonLd);
    if (!previousStructuredData) document.head.appendChild(structuredData);

    return () => {
      document.title = originalTitle;
      restoreEntries.forEach(({ node, attribute, value }) => {
        if (value === null) node.removeAttribute(attribute);
        else node.setAttribute(attribute, value);
      });
      if (previousStructuredData) previousStructuredData.textContent = previousStructuredContent;
      else structuredData.remove();
    };
  }, [product]);

  // ─── Regras dinâmicas ────────────────────────────────────────────────────
  const attributeState = useMemo(() => {
    if (!productAttributes || !productRules) return null;
    const ids = productAttributes.map(pa => pa.attributeId);
    const init = generateInitialState(ids);
    const sel = new Map<number, any>();
    Object.entries(selectedAttributes).forEach(([id, s]) => {
      sel.set(Number(id), s.valueIds[0] ?? s.customValue);
    });
    return processRules(productRules as any, sel, init);
  }, [productAttributes, productRules, selectedAttributes]);

  const visibleAttributes = useMemo(() => {
    if (!productAttributes) return [];
    if (!attributeState) return productAttributes;
    return productAttributes.filter(pa => attributeState[pa.attributeId]?.visible !== false);
  }, [productAttributes, attributeState]);

  // ─── Preço ───────────────────────────────────────────────────────────────
  const deadlineWidth = parseFloat(dimWidth.replace(",", ".")) || 0;
  const deadlineHeight = parseFloat(dimHeight.replace(",", ".")) || 0;
  const deadlineBilledArea = deadlineWidth > 0 && deadlineHeight > 0
    ? Math.max(deadlineWidth * deadlineHeight, 1)
    : 0;
  const deadlineLinearMeters = deadlineWidth > 0 ? deadlineWidth : 0;
  const deliveryTax = getProductionDeadlineSurcharge({
    rate: selectedDeliveryOption?.pricePerM2,
    calculationType: product?.calculationType,
    billedArea: deadlineBilledArea,
    linearMeters: deadlineLinearMeters,
  });

  const basePrice = useMemo(() => {
    if (!product) return 0;
    // Para m² e metro_linear, o preço base vem de pricePerM2 (calculado em effectivePrice)
    // Aqui só calculamos os modificadores de variações/atributos/prazo para não-m2
    const isM2Type = product.calculationType === "m2" || product.calculationType === "metro_linear";
    let total = isM2Type ? 0 : tieredUnitPrice;
    // Modificadores de variações (variationTypes/variationOptions)
    // O cálculo depende do calculationType da opção:
    // - unit: valor fixo por unidade (multiplicado pela quantidade no subtotal)
    // - m2: valor por m² (multiplicado pela billedArea)
    // - linear: valor por metro linear (largura em metros)
    // - package: valor fixo por pacote
    Object.entries(selectedVariations).forEach(([vtypeId, optId]) => {
      const vtype = variationTypes.find((vt: any) => vt.id === Number(vtypeId));
      const opt = vtype?.options?.find((o: any) => o.id === optId);
      if (!opt) return;
      const modifier = parseFloat(opt.priceModifier?.toString() ?? "0");
      const calcType = opt.calculationType || "unit";
      const w = parseFloat(dimWidth.replace(",", ".")) || 0;
      const h = parseFloat(dimHeight.replace(",", ".")) || 0;
      const areaM2 = Math.max(w * h, (w > 0 && h > 0) ? 1 : 0); // m² mínimo 1
      const linearM = w / 100; // cm -> metros
      if (calcType === "m2") {
        total += modifier * (areaM2 > 0 ? areaM2 : 1);
      } else if (calcType === "linear") {
        total += modifier * (linearM > 0 ? linearM : 1);
      } else {
        // unit ou package: valor fixo
        total += modifier;
      }
    });
    // Modificadores de atributos
    Object.entries(selectedAttributes).forEach(([attrId, sel]) => {
      const attr = productAttributes?.find(pa => pa.attributeId === Number(attrId));
      sel.valueIds.forEach(vid => {
        const v = attr?.values.find(v => v.id === vid);
        if (v) total += parseFloat(v.priceModifier?.toString() ?? "0");
      });
    });
    // Modificadores de prazo
    if (selectedDeliveryOption && !isM2Type) total += deliveryTax;
    return Math.max(0, total);
  }, [product, tieredUnitPrice, selectedVariations, variationTypes, selectedAttributes, productAttributes, selectedDeliveryOption, deliveryTax, dimWidth, dimHeight]);

  const area = useMemo(() => {
    const w = parseFloat(dimWidth.replace(",", "."));
    const h = parseFloat(dimHeight.replace(",", "."));
    if (!isNaN(w) && !isNaN(h) && w > 0 && h > 0) return w * h;
    return 0;
  }, [dimWidth, dimHeight]);

  const isM2 = product?.calculationType === "m2";
  const isMetroLinear = product?.calculationType === "metro_linear";
  // Produtos antigos ou sem o campo continuam exigindo arte para preservar o comportamento atual.
  const artworkUploadMode = normalizeArtworkUploadMode(product?.artworkUploadMode, product?.showArtworkUpload);
  const requiresArtwork = artworkModeRequiresUpload(artworkUploadMode);
  // Área mínima cobrada: sempre 1 m² (mesmo que o cliente informe menos)
  const billedArea = useMemo(() => Math.max(area, area > 0 ? 1 : 0), [area]);
  const effectivePrice = useMemo(() => {
    if (!product) return 0;
    // Metro Linear: preço = pricePerM2 * largura (em metros)
    if (isMetroLinear && commercialProductPrice > 0) {
      const w = parseFloat(dimWidth.replace(",", ".")) || 0;
      const linearM = w > 0 ? w : 1; // metros lineares (largura em cm / 100 se necessário)
      const productBase = commercialProductPrice * linearM;
      let varModifiers = 0;
      Object.entries(selectedVariations).forEach(([vtypeId, optId]) => {
        const vtype = (variationTypes as any[])?.find((vt: any) => vt.id === Number(vtypeId));
        const opt = vtype?.options?.find((o: any) => o.id === optId);
        if (!opt) return;
        const modifier = parseFloat(opt.priceModifier?.toString() ?? "0");
        varModifiers += modifier;
      });
      let attrModifiers = 0;
      Object.entries(selectedAttributes).forEach(([attrId, sel]) => {
        const attr = productAttributes?.find(pa => pa.attributeId === Number(attrId));
        (sel as any).valueIds.forEach((vid: number) => {
          const v = attr?.values.find((v: any) => v.id === vid);
          if (v) attrModifiers += parseFloat(v.priceModifier?.toString() ?? "0");
        });
      });
      const prazoMod = selectedDeliveryOption ? deliveryTax : 0;
      return Math.max(0, productBase + varModifiers + attrModifiers + prazoMod);
    }
    if (isM2 && commercialProductPrice > 0) {
      // Antes de informar medidas, exibe o preço mínimo faturável de 1 m².
      // A validação continua exigindo largura e altura para permitir a compra.
      const chargeableArea = billedArea > 0 ? billedArea : 1;
      // Preço base do produto (m² * preço/m²)
      const productBase = commercialProductPrice * chargeableArea;
      // Modificadores de variações (calculados separadamente para não duplicar)
      let varModifiers = 0;
      Object.entries(selectedVariations).forEach(([vtypeId, optId]) => {
        const vtype = (variationTypes as any[])?.find((vt: any) => vt.id === Number(vtypeId));
        const opt = vtype?.options?.find((o: any) => o.id === optId);
        if (!opt) return;
        const modifier = parseFloat(opt.priceModifier?.toString() ?? "0");
        const calcType = opt.calculationType || "unit";
        const w = parseFloat(dimWidth.replace(",", ".")) || 0;
        const h = parseFloat(dimHeight.replace(",", ".")) || 0;
        const areaM2 = Math.max(w * h, (w > 0 && h > 0) ? 1 : 0);
        const linearM = w / 100;
        if (calcType === "m2") {
          varModifiers += modifier * (areaM2 > 0 ? areaM2 : 1);
        } else if (calcType === "linear") {
          varModifiers += modifier * (linearM > 0 ? linearM : 1);
        } else {
          varModifiers += modifier;
        }
      });
      // Modificadores de atributos
      let attrModifiers = 0;
      Object.entries(selectedAttributes).forEach(([attrId, sel]) => {
        const attr = productAttributes?.find(pa => pa.attributeId === Number(attrId));
        (sel as any).valueIds.forEach((vid: number) => {
          const v = attr?.values.find((v: any) => v.id === vid);
          if (v) attrModifiers += parseFloat(v.priceModifier?.toString() ?? "0");
        });
      });
      // Modificadores de prazo
      const prazoMod = selectedDeliveryOption ? deliveryTax : 0;
      return Math.max(0, productBase + varModifiers + attrModifiers + prazoMod);
    }
    return basePrice;
  }, [isM2, isMetroLinear, billedArea, commercialProductPrice, basePrice, selectedVariations, variationTypes, selectedAttributes, productAttributes, selectedDeliveryOption, deliveryTax, dimWidth, dimHeight]);

  const cartShippingFallback = hasActiveCartShipping && (existingCartItems as any[])[0]?.shippingMethod
    ? {
        id: (existingCartItems as any[])[0].shippingMethod,
        name: (existingCartItems as any[])[0].shippingLabel || (existingCartItems as any[])[0].shippingMethod,
        company: "",
        price: Number((existingCartItems as any[])[0].shippingPrice ?? 0),
        deliveryDays: 0,
        fixedType: /retirada|pickup/i.test(`${(existingCartItems as any[])[0].shippingMethod} ${(existingCartItems as any[])[0].shippingLabel ?? ""}`) ? "pickup" : undefined,
      } as ShippingQuote
    : null;
  const summaryShipping = hasActiveCartShipping ? (combinedShippingPreview ?? selectedShipping ?? cartShippingFallback) : selectedShipping;
  // ─── Previsão de Entrega ─────────────────────────────────────────────
  const deliveryForecast = useMemo(() => {
    if (!selectedDeliveryOption) return null;
    const productionDays = Number(selectedDeliveryOption.daysToDeliver ?? 0);
    const isPickup = selectedShipping?.fixedType === 'pickup' || selectedShipping?.id === 'retirada';
    const isLocal = selectedShipping?.fixedType === 'local' || selectedShipping?.fixedType === 'local-distance'
      || /entrega local/i.test(`${selectedShipping?.name ?? ''} ${selectedShipping?.company ?? ''}`);
    const shippingDays = Math.max(0, Math.round(Number(selectedShipping?.deliveryDays ?? 0)));

    const today = new Date();
    // Considera prazo de produção em horas ou dias
    let productionDate: Date;
    if (selectedDeliveryOption.daysToDeliver === 1) {
      // 24 horas = 1 dia útil
      productionDate = addBusinessDays(today, 1);
    } else {
      productionDate = addBusinessDays(today, productionDays);
    }

    if (isPickup) {
      // Retirada na loja: apenas prazo de produção
      return {
        type: 'pickup' as const,
        date: productionDate,
        label: `Disponível para retirada: ${formatDeliveryDate(productionDate)}`,
        totalDays: productionDays,
      };
    }

    if (selectedShipping && !isPickup) {
      // Entrega via transportadora: produção + transporte
      const finalDate = addBusinessDays(productionDate, shippingDays);
      const totalDays = productionDays + shippingDays;
      return {
        type: 'shipping' as const,
        date: finalDate,
        label: `Previsão de entrega: ${formatDeliveryDate(finalDate)}`,
        productionDays,
        shippingDays,
        isLocal,
        totalDays,
      };
    }

    // Selecionou transportadora mas sem deliveryDays (ex: entrega local)
    if (selectedShipping) {
      return {
        type: 'shipping' as const,
        date: productionDate,
        label: `Disponível após produção: ${formatDeliveryDate(productionDate)}`,
        productionDays,
        shippingDays: 0,
        isLocal: false,
        totalDays: productionDays,
      };
    }

    return null;
  }, [selectedDeliveryOption, selectedShipping]);

  // ─── Validação de campos obrigatórios ────────────────────────────────────
  const missingFields = useMemo(() => {
    const missing: { id: string; message: string }[] = [];
    
    // 1. Variações obrigatórias
    (variationTypes ?? []).forEach((vt, idx) => {
      if (!selectedVariations[vt.id]) missing.push({ id: `var-${vt.id}`, message: `Selecione ${vt.name}` });
    });
    
    // 2. Atributos obrigatórios
    (visibleAttributes ?? []).forEach(attr => {
      if (attr.isRequired && !selectedAttributes[attr.attributeId]) {
        missing.push({ id: `attr-${attr.attributeId}`, message: `Preencha ${attr.attribute?.name}` });
      }
    });
    
    // 3. Medidas (se m²)
    if (isM2 && area === 0) missing.push({ id: "dimensions", message: "Informe as medidas (Largura e Altura)" });
    
    // 4. Arquivo
    if (requiresArtwork && fileMode === "upload" && artFiles.length === 0) missing.push({ id: "file-upload", message: "Envie ao menos um arquivo de arte" });
    if (requiresArtwork && fileMode === "upload" && artFiles.length > 0 && !artFilesConfirmed) missing.push({ id: "file-upload", message: "Confirme os arquivos selecionados para continuar" });
    if (requiresArtwork && fileMode === "link" && !artLink) missing.push({ id: "file-link", message: "Informe o link do arquivo" });
    
    // 5. Prazo de produção
    if (!selectedDeliveryOption) missing.push({ id: "prazo", message: "Selecione o prazo de produção" });

    // 6. Entrega
    if (!selectedShipping && !hasActiveCartShipping) missing.push({ id: "delivery-options", message: "Selecione uma opção de entrega" });
    
    // 7. Termos
    if (!acceptedTerms) missing.push({ id: "terms", message: "Aceite os termos e condições" });
    
    return missing;
  }, [variationTypes, selectedVariations, visibleAttributes, selectedAttributes, isM2, area, requiresArtwork, fileMode, artFiles, artFilesConfirmed, artLink, selectedDeliveryOption, selectedShipping, hasActiveCartShipping, acceptedTerms]);

  const canAddToCart = missingFields.length === 0;

  // O disparo acontece imediatamente após a seleção, mas a leitura só é
  // feita depois que o React aplicou o novo valor. Assim o autoavanço não
  // desaparece e também não reabre uma etapa já concluída.
  useEffect(() => {
    if (advanceRequest === 0) return;
    const varCount = variationTypes?.length ?? 0;
    const attrCount = (visibleAttributes?.length ?? 0) + varCount;
    const dimStepIdx = attrCount;
    const artworkStepIdx = attrCount + (isM2 ? 1 : 0);
    const prazoStepIdx = artworkStepIdx + (requiresArtwork ? 1 : 0);
    const deliveryStepIdx = prazoStepIdx + 1;
    const pendingSteps: Array<{ index: number; id: string }> = [];

    (variationTypes ?? []).forEach((vtype: any, idx: number) => {
      if (!selectedVariations[vtype.id]) pendingSteps.push({ index: idx, id: `var-${vtype.id}` });
    });
    (visibleAttributes ?? []).forEach((attr, idx) => {
      if (!selectedAttributes[attr.attributeId]) pendingSteps.push({ index: varCount + idx, id: `attr-${attr.attributeId}` });
    });
    if (isM2 && !dimensionsConfirmed) pendingSteps.push({ index: dimStepIdx, id: "dimensions" });
    const artComplete = !requiresArtwork || (fileMode === "upload"
      ? artFiles.length > 0 && artFilesConfirmed
      : Boolean(artLink.trim()));
    if (requiresArtwork && !artComplete) pendingSteps.push({ index: artworkStepIdx, id: "file-upload" });
    if (!selectedDeliveryOption) pendingSteps.push({ index: prazoStepIdx, id: "prazo" });
    if (!selectedShipping && !hasActiveCartShipping) pendingSteps.push({ index: deliveryStepIdx, id: "delivery-options" });

    const next = pendingSteps[0];
    if (next) openOnlyStep(next.index, next.id);
    else setOpenSteps({});
  }, [advanceRequest, variationTypes, visibleAttributes, selectedVariations, selectedAttributes, isM2, requiresArtwork, fileMode, artFiles, artFilesConfirmed, artLink, selectedDeliveryOption, selectedShipping, hasActiveCartShipping]);

  // ─── Função para rolar até o campo correspondente ──────────────────────────
  const scrollToField = (fieldId: string) => {
    const element = document.getElementById(fieldId);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      element.focus({ preventScroll: true });
    }
  };

  // ─── Atributos selecionados para resumo ──────────────────────────────────
  const selectedAttrsForSummary = useMemo(() => {
    return Object.entries(selectedAttributes)
      .map(([attrId, sel]) => {
        const attr = productAttributes?.find(pa => pa.attributeId === Number(attrId));
        if (!attr) return null;
        const val = attr.values.find(v => v.id === sel.valueIds[0]);
        return {
          name: attr.attribute?.name ?? "Atributo",
          value: val?.value ?? sel.customValue ?? "",
          priceModifier: parseFloat(val?.priceModifier?.toString() ?? "0"),
        };
      })
      .filter(Boolean) as { name: string; value: string; priceModifier: number }[];
  }, [selectedAttributes, productAttributes]);

  // ─── Auto-avanço: Medidas ──────────────────────────────────────────────
  const DIMENSIONS_AUTO_ADVANCE_MS = 4000;
  const [measuresCountdown, setMeasuresCountdown] = useState(0);
  const measuresInteractedRef = useRef(false);
  const measuresTimerRef = useRef<{
    advance?: ReturnType<typeof globalThis.setTimeout>;
    countdown?: ReturnType<typeof globalThis.setInterval>;
  }>({});

  const clearMeasuresTimer = () => {
    if (measuresTimerRef.current.advance) globalThis.clearTimeout(measuresTimerRef.current.advance);
    if (measuresTimerRef.current.countdown) globalThis.clearInterval(measuresTimerRef.current.countdown);
    measuresTimerRef.current = {};
    setMeasuresCountdown(0);
  };

  const startMeasuresTimer = (widthValue: string, heightValue: string) => {
    clearMeasuresTimer();
    const width = parseFloat(widthValue.replace(",", "."));
    const height = parseFloat(heightValue.replace(",", "."));
    const dimensionsAreValid = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;
    if (!measuresInteractedRef.current || !dimensionsAreValid) return;

    setMeasuresCountdown(4);
    measuresTimerRef.current.countdown = globalThis.setInterval(() => {
      setMeasuresCountdown((current) => Math.max(0, current - 1));
    }, 1000);
    measuresTimerRef.current.advance = globalThis.setTimeout(() => {
      clearMeasuresTimer();
      setDimensionsConfirmed(true);
      requestAdvanceToNextPendingStep();
    }, DIMENSIONS_AUTO_ADVANCE_MS);
  };

  const handleDimensionChange = (field: "width" | "height", value: string) => {
    measuresInteractedRef.current = true;
    setDimensionsConfirmed(false);
    if (field === "width") {
      setDimWidth(value);
      startMeasuresTimer(value, dimHeight);
    } else {
      setDimHeight(value);
      startMeasuresTimer(dimWidth, value);
    }
  };

  useEffect(() => () => clearMeasuresTimer(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleDimensionKeyDown = (event: React.KeyboardEvent<HTMLInputElement>, field: "width" | "height") => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (field === "width") {
      document.getElementById("product-dimension-height")?.focus();
      return;
    }
    const width = parseFloat(dimWidth.replace(",", "."));
    const height = parseFloat(dimHeight.replace(",", "."));
    if (width > 0 && height > 0) {
      clearMeasuresTimer();
      setDimensionsConfirmed(true);
      requestAdvanceToNextPendingStep();
    }
  };

  const handleConfirmDimensions = () => {
    const width = parseFloat(dimWidth.replace(",", "."));
    const height = parseFloat(dimHeight.replace(",", "."));
    if (!(width > 0 && height > 0)) return;
    clearMeasuresTimer();
    setDimensionsConfirmed(true);
    requestAdvanceToNextPendingStep();
  };

  // ─── Arquivo ─────────────────────────────────────────────────────────────
  const addArtFiles = async (selected: File[]) => {
    if (!selected.length) return;
    const unsupportedFiles = selected.filter((file) => !ART_ALLOWED_EXTENSIONS.includes(file.name.split(".").pop()?.toLowerCase() ?? ""));
    const oversizedFiles = selected.filter((file) => file.size > ART_MAX_FILE_SIZE);
    const validFiles = selected.filter((file) => !unsupportedFiles.includes(file) && !oversizedFiles.includes(file));
    if (unsupportedFiles.length) toast.error(`${unsupportedFiles.length} arquivo(s) ignorado(s): use PDF, AI, CDR, PSD, EPS, JPG, PNG, TIFF ou SVG.`);
    if (oversizedFiles.length) toast.error(`${oversizedFiles.length} arquivo(s) ignorado(s): cada arquivo pode ter no máximo 100 MB.`);
    if (!validFiles.length) return;
    const filesForMode = artUploadMode === "single" ? validFiles.slice(0, 1) : validFiles;
    if (artUploadMode === "single" && validFiles.length > 1) toast.info("Modo de arquivo único: apenas o primeiro arquivo foi selecionado.");
    const filesWithPreview = await Promise.all(filesForMode.map(async (file): Promise<SelectedArtFile> => {
      const preview = file.type.startsWith("image/")
        ? await new Promise<string | null>((resolve) => {
            const reader = new FileReader();
            reader.onload = (event) => resolve(event.target?.result as string);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
          })
        : null;
      const width = parseFloat(dimWidth.replace(",", ".")) || 0;
      const height = parseFloat(dimHeight.replace(",", ".")) || 0;
      const quality = await analyzeImageQuality(file, width * 100, height * 100);
      return {
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        file,
        preview,
        quality,
        professionalNotice: professionalFileNotice(file),
      };
    }));
    setArtFiles((current) => {
      const base = artUploadMode === "single" ? [] : current;
      const existing = new Set(base.map((item) => `${item.file.name}-${item.file.size}-${item.file.lastModified}`));
      return [...base, ...filesWithPreview.filter((item) => !existing.has(`${item.file.name}-${item.file.size}-${item.file.lastModified}`))];
    });
    setArtFilesConfirmed(false);
    setArtUploadSuccess(null);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await addArtFiles(Array.from(e.target.files ?? []));
    e.target.value = "";
  };

  const handleArtDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsArtDropActive(false);
    await addArtFiles(Array.from(event.dataTransfer.files ?? []));
  };

  const removeArtFile = (fileId: string) => {
    setArtFiles((current) => current.filter((item) => item.id !== fileId));
    setArtFilesConfirmed(false);
    setArtUploadSuccess(null);
    resetUpload();
  };

  const clearAllArtFiles = () => {
    setArtFiles([]);
    setArtFilesConfirmed(false);
    setArtUploadSuccess(null);
    setUploadQueue(null);
    resetUpload();
  };

  const selectArtUploadMode = (mode: "single" | "multiple") => {
    setArtUploadMode(mode);
    setArtFilesConfirmed(false);
    setArtUploadSuccess(null);
    if (mode === "single" && artFiles.length > 1) {
      setArtFiles((current) => current.slice(0, 1));
      toast.info("Mantivemos apenas o primeiro arquivo ao trocar para arquivo único.");
    }
  };

  const confirmArtFiles = () => {
    if (!artFiles.length) return;
    setArtFilesConfirmed(true);
    const isMobileViewport = window.matchMedia("(max-width: 767px)").matches;
    if (isMobileViewport) {
      requestAdvanceToNextPendingStep();
      return;
    }
    requestAdvanceToNextPendingStep();
  };

  const handleTermsChange = (checked: boolean) => {
    setAcceptedTerms(checked);
    if (checked) {
      localStorage.setItem("maria_imprime_terms_version", "2026-08-12");
      setValidationError(null);
      const noPendingConfiguration = missingFields.every((field) => field.id === "terms");
      if (noPendingConfiguration) {
        setOpenSteps({});
        setIsOrderSummaryOpen(true);
        scrollToOrderSummary();
      } else if (!window.matchMedia("(max-width: 767px)").matches) {
        requestAnimationFrame(() => requestAnimationFrame(() => smoothScrollWindowTo(0, 900)));
      }
    } else {
      localStorage.removeItem("maria_imprime_terms_version");
    }
  };

  // ─── CEP ─────────────────────────────────────────────────────────────────
  // Produtos cobrados por m² ou metro linear precisam levar a medida configurada
  // para o peso da cotação, além da quantidade selecionada.
  const shippingMeasureMultiplier = useMemo(() => {
    if (isM2) return billedArea > 0 ? billedArea : 1;
    if (isMetroLinear) return deadlineLinearMeters > 0 ? deadlineLinearMeters : 1;
    return 1;
  }, [isM2, isMetroLinear, billedArea, deadlineLinearMeters]);

  const printRunWeightMultiplier = useMemo(
    () => getPrintRunWeightMultiplier(variationTypes as any[], selectedVariations),
    [variationTypes, selectedVariations],
  );

  // Calcula dimensões e peso proporcionais à quantidade e à medida configurada.
  const getShippingParams = (qty: number) => {
    const baseWeight = product ? (parseFloat((product as any).weight ?? '0') || 0.5) : 0.5;
    const baseH = product ? (parseFloat((product as any).height ?? '0') || 5) : 5;
    const baseW = product ? (parseFloat((product as any).width ?? '0') || 30) : 30;
    const baseL = product ? (parseFloat((product as any).length ?? '0') || 40) : 40;
    const shippingUnits = qty * shippingMeasureMultiplier;
    // Peso cresce linearmente com a quantidade e a área/metro configurados.
    const totalWeight = Math.max(0.1, baseWeight * printRunWeightMultiplier * shippingUnits);
    // As medidas digitadas são usadas apenas na regra local da MOTO/CARRO.
    // Para transportadoras nacionais, enviar as dimensões administrativas do
    // produto; uma lona de 1 × 15 m não é um pacote postal de 1.500 cm.
    return {
      weight: Math.round(totalWeight * 1000) / 1000,
      height: baseH,
      width: baseW,
      length: baseL,
    };
  };

  const currentShippingParams = useMemo(
    () => getShippingParams(quantity),
    [product, quantity, shippingMeasureMultiplier, printRunWeightMultiplier, isM2, dimWidth, dimHeight],
  );
  const shippingChargeItems = buildProductShippingPreviewItems(existingCartItems as any[], {
    id: -Number(productId), quantity, priceAtCart: effectivePrice,
    shippingWeight: getShippingParams(1).weight, freeShippingRules: (product as any)?.freeShippingRules, globalFreeShippingEligible: (product as any)?.globalFreeShippingEligible,
  }, editingCartItem?.id);
  const shippingApplication = getEffectiveFreeShipping({
    quote: summaryShipping,
    allProductsGlobalFreeShippingEligible: shippingChargeItems.every((item: any) => item.globalFreeShippingEligible !== false),
    quotes: hasActiveCartShipping ? combinedShippingQuotes : shippingQuotes,
    ruleValues: shippingChargeItems.map((item: any) => item.freeShippingRules ?? {}),
    subtotal: shippingChargeItems.reduce((sum: number, item: any) => sum + Number(item.priceAtCart ?? 0) * Number(item.quantity ?? 1), 0),
    weightKg: shippingChargeItems.reduce((sum: number, item: any) => sum + getEffectiveCartWeight(item) * Number(item.quantity ?? 1), 0),
    distanceKm: routeDistanceKm,
    state: deliveryStateFromAddress((existingCartItems as any[])[0]?.deliveryAddress, destinationState || getSavedCartDeliverySnapshot().state),
    shippingMethod: summaryShipping?.id ? String(summaryShipping.id) : null,
    shippingLabel: summaryShipping?.name ?? null,
  });
  const effectiveSummaryShipping = summaryShipping ? { ...summaryShipping, price: shippingApplication.price } : null;
  const originalSummaryShippingPrice = shippingApplication.originalPrice;
  const shippingSummary = getShippingSummary({ selectedShipping: effectiveSummaryShipping, shippingCalculated: shippingCalculated || Boolean(combinedShippingPreview) });
  const shippingModeLabel = getCartShippingDisplayLabel(effectiveSummaryShipping?.id ? String(effectiveSummaryShipping.id) : null, effectiveSummaryShipping?.name);
  const fretePrice = shippingSummary.amount;
  const cardEffectivePrice = calculateCardPriceFromBase(effectivePrice, Number(cardPricing?.cardFeePercentage ?? 0));
  const cardSubtotal = cardEffectivePrice * quantity;
  const cardTotal = getOrderTotal(cardSubtotal, fretePrice);
  // A forma de pagamento é escolhida somente no Checkout. O item entra no
  // carrinho sempre com a base Pix/preço padrão, sem misturar condições entre
  // produtos adicionados em momentos diferentes.
  const selectedUnitPrice = effectivePrice;
  const subtotal = selectedUnitPrice * quantity;
  const total = getOrderTotal(subtotal, fretePrice);

  const productQuantityPreviewItems = buildProductShippingPreviewItems(
    existingCartItems as any[],
    {
      id: -Number(productId), quantity,
      shippingMethod: hasActiveCartShipping ? (existingCartItems as any[])[0]?.shippingMethod : summaryShipping?.id,
      shippingLabel: hasActiveCartShipping ? (existingCartItems as any[])[0]?.shippingLabel : summaryShipping?.name,
      shippingWeight: getShippingParams(1).weight, productWeight: getShippingParams(1).weight,
      productWidth: currentShippingParams.width, productHeight: currentShippingParams.height, productLength: currentShippingParams.length,
      customDimensions: isM2 && dimWidth && dimHeight ? `${dimWidth}x${dimHeight}m` : undefined,
      allowMotoExpress: (product as any)?.allowMotoExpress, carMaxWeightKg: (product as any)?.carMaxWeightKg,
      motoMaxWeightKg: (product as any)?.motoMaxWeightKg, motoMaxWidthM: (product as any)?.motoMaxWidthM,
      motoMaxHeightM: (product as any)?.motoMaxHeightM, motoMaxLengthM: (product as any)?.motoMaxLengthM,
      motoMaxCartItems: (product as any)?.motoMaxCartItems,
    },
    editingCartItem?.id,
  );
  const productShippingTooltip = getShippingRuleTooltip(productQuantityPreviewItems, summaryShipping?.id ? String(summaryShipping.id) : null, summaryShipping?.name);
  const productQuantityWarning = getNextQuantityShippingWarning(productQuantityPreviewItems, -Number(productId), motoLimits);

  const formattedShippingWeight = new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }).format(currentShippingParams.weight);

  const motoDimensionGuidance = useMemo(() => {
    const maxWidthM = Number((product as any)?.motoMaxWidthM) > 0 ? Number((product as any).motoMaxWidthM) : 0;
    const maxHeightM = Number((product as any)?.motoMaxHeightM) > 0 ? Number((product as any).motoMaxHeightM) : 0;
    const width = Number(String(dimWidth).replace(",", ".")) || 0;
    const height = Number(String(dimHeight).replace(",", ".")) || 0;
    const hasDimensions = width > 0 && height > 0;
    const widthExceeded = maxWidthM > 0 && width > maxWidthM + 0.001;
    const heightExceeded = maxHeightM > 0 && height > maxHeightM + 0.001;
    return {
      maxWidthM,
      maxHeightM,
      hasLimits: maxWidthM > 0 || maxHeightM > 0,
      widthExceeded,
      heightExceeded,
      exceedsMoto: widthExceeded || heightExceeded,
    };
  }, [dimHeight, dimWidth, product]);

  const localMotoRestrictionReason = useMemo(() => {
    const hasVariableLocalDimensions = (isM2 || isMetroLinear) && Number(dimWidth) > 0 && Number(dimHeight) > 0;
    const customWidthCm = hasVariableLocalDimensions ? Number(dimWidth) * 100 : 0;
    const customHeightCm = hasVariableLocalDimensions ? Number(dimHeight) * 100 : 0;
    const dimensionMode = hasVariableLocalDimensions ? "width-height" as const : "none" as const;
    const localWidthM = hasVariableLocalDimensions ? Number(dimWidth) : 0;
    const localHeightM = hasVariableLocalDimensions ? Number(dimHeight) : 0;
    const productLimits = mergeLocalMotoLimits(motoLimits, {
      maxWeightKg: Number((product as any)?.motoMaxWeightKg ?? motoLimits.maxWeightKg),
      maxWidthCm: Number((product as any)?.motoMaxWidthM ?? (motoLimits.maxWidthCm / 100)) * 100,
      maxHeightCm: Number((product as any)?.motoMaxHeightM ?? (motoLimits.maxHeightCm / 100)) * 100,
      maxLengthCm: Number((product as any)?.motoMaxLengthM ?? (motoLimits.maxLengthCm / 100)) * 100,
      maxCartItems: Number((product as any)?.motoMaxCartItems ?? motoLimits.maxCartItems),
    });
    return getLocalMotoRestrictionReason({
      allowMotoExpress: (product as any)?.allowMotoExpress,
      totalWeightKg: currentShippingParams.weight,
      dimensionsCm: [customWidthCm, customHeightCm, 0],
      dimensionsM: [localWidthM, localHeightM, 0],
      dimensionMode,
      limits: productLimits,
      limitsM: {
        maxWidthM: Number((product as any)?.motoMaxWidthM) > 0 ? Number((product as any)?.motoMaxWidthM) : motoLimits.maxWidthCm / 100,
        maxHeightM: Number((product as any)?.motoMaxHeightM) > 0 ? Number((product as any)?.motoMaxHeightM) : motoLimits.maxHeightCm / 100,
        maxLengthM: Number((product as any)?.motoMaxLengthM) > 0 ? Number((product as any)?.motoMaxLengthM) : motoLimits.maxLengthCm / 100,
      },
    });
  }, [currentShippingParams, dimHeight, dimWidth, isM2, isMetroLinear, motoLimits, product]);

  const localDeliveryEligibility = useMemo(() => {
    const hasVariableLocalDimensions = (isM2 || isMetroLinear) && Number(dimWidth) > 0 && Number(dimHeight) > 0;
    const localDimensionsCm = hasVariableLocalDimensions ? [Number(dimWidth) * 100, Number(dimHeight) * 100, 0] : [0, 0, 0];
    const localDimensionsM = hasVariableLocalDimensions ? [Number(dimWidth), Number(dimHeight), 0] : [0, 0, 0];
    const localDimensionMode = hasVariableLocalDimensions ? "width-height" as const : "none" as const;
    const eligibility = getLocalDeliveryEligibility({
      allowMotoExpress: (product as any)?.allowMotoExpress,
      totalWeightKg: currentShippingParams.weight,
      carMaxWeightKg: Number((product as any)?.carMaxWeightKg ?? 0),
      dimensionsCm: localDimensionsCm,
      dimensionsM: localDimensionsM,
      dimensionMode: localDimensionMode,
      itemCount: 1,
      limits: motoLimits,
      items: [{
        allowMotoExpress: (product as any)?.allowMotoExpress,
        totalWeightKg: currentShippingParams.weight,
        carMaxWeightKg: Number((product as any)?.carMaxWeightKg ?? 0),
        dimensionsCm: localDimensionsCm,
        dimensionsM: localDimensionsM,
        dimensionMode: localDimensionMode,
        ...getLocalMotoItemLimits(product as any, motoLimits),
      }],
    });
    return {
      ...eligibility,
      motoEligible: !localMotoRestrictionReason,
      hasLocalDelivery: !localMotoRestrictionReason || eligibility.carEligible,
    };
  }, [currentShippingParams, dimHeight, dimWidth, isM2, isMetroLinear, localMotoRestrictionReason, motoLimits, product]);

  const isMotoLocalQuote = (quote: ShippingQuote) => {
    const text = `${quote.company ?? ""} ${quote.name ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return (quote.fixedType === "local" || text.includes("entrega local")) && /\bmoto\b|motocicleta/.test(text);
  };
  const isCarLocalQuote = (quote: ShippingQuote) => {
    const text = `${quote.company ?? ""} ${quote.name ?? ""}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return (quote.fixedType === "local" || text.includes("entrega local")) && /\bcarro\b|automovel|automóvel/.test(text);
  };

  const doCalculateShipping = async (cleanCep: string, qty: number, prevQuotes?: ShippingQuote[], locationOverride?: { latitude: number; longitude: number } | null) => {
    const params = getShippingParams(qty);
    const quotes = await calculateShippingMutation.mutateAsync({
      destinationCep: cleanCep,
      ...params,
      itemCount: 1,
      subtotal: selectedUnitPrice * qty,
      destinationState: destinationState.trim().length === 2 ? destinationState : undefined,
      productFreeShippingRules: [currentProductFreeShippingRules],
      allProductsGlobalFreeShippingEligible: (product as any)?.globalFreeShippingEligible !== false,
      destinationLatitude: locationOverride === null ? undefined : locationOverride?.latitude ?? destinationLocation?.latitude,
      destinationLongitude: locationOverride === null ? undefined : locationOverride?.longitude ?? destinationLocation?.longitude,
      destinationAddress: destinationAddressInput.trim() || undefined,
    });
    // O UF pode chegar vazio na primeira chamada, enquanto o CEP ainda é
    // processado de forma assíncrona. Uma cotação válida posterior remove
    // qualquer mensagem transitória exibida ao cliente.
    setCepError(null);
    const result = quotes as any;
    if (result.destinationLocation) setDestinationLocation(result.destinationLocation);
    setRouteDistanceKm(resolvedShippingDistance(result.distanceKm));
    const filteredQuotes: ShippingQuote[] = filterShippingOptions(
      (Array.isArray(result) ? result : (result.quotes ?? [])) as ShippingQuote[],
    );
    const eligibleLocalQuotes = filteredQuotes.filter((quote) =>
      (!isMotoLocalQuote(quote) || localDeliveryEligibility.motoEligible)
      && (!isCarLocalQuote(quote) || localDeliveryEligibility.carEligible),
    );
    const hasEligibleLocal = eligibleLocalQuotes.some((quote) => isMotoLocalQuote(quote) || isCarLocalQuote(quote));
    const quotesArray = hasEligibleLocal
      ? eligibleLocalQuotes.filter((quote) => (quote as any).fixedType === "pickup" || /retirar na loja/i.test(`${quote.company ?? ""} ${quote.name ?? ""}`) || isMotoLocalQuote(quote) || isCarLocalQuote(quote))
      : eligibleLocalQuotes;
    const serverCutoff: string = result.cutoffTime ?? '13:00';
    const restrictedCarriers = Array.isArray(result.restrictedCarriers) ? result.restrictedCarriers : [];

    // Detectar transportadoras que foram removidas por excesso de peso/dimensão
    if (restrictedCarriers.length > 0) {
      const names = restrictedCarriers.map((carrier: any) => carrier.company || carrier.name).filter(Boolean).join(", ");
      setShippingLimitWarning(
        `As transportadoras ${names || "selecionadas"} não aceitam o peso ou as dimensões atuais. Escolha uma opção disponível, reduza as medidas ou divida o pedido.`
      );
    } else if (prevQuotes && prevQuotes.length > 0 && qty > 1) {
      const prevNonFixed = prevQuotes.filter(q => !(q as any).isFixed);
      const newNonFixed = quotesArray.filter(q => !(q as any).isFixed);
      const removedCarriers = prevNonFixed.filter(pq => !newNonFixed.some(nq => nq.id === pq.id));
      if (removedCarriers.length > 0) {
        const names = removedCarriers.map(c => c.company ? `${c.company} — ${c.name}` : c.name).join(', ');
        const params = getShippingParams(qty);
        setShippingLimitWarning(
          `⚠️ ${removedCarriers.length === 1 ? 'A transportadora' : 'As transportadoras'} ${names} ${removedCarriers.length === 1 ? 'não está disponível' : 'não estão disponíveis'} para ${qty} unidades (peso total: ${params.weight.toFixed(2)} kg). Escolha outra opção de entrega.`
        );
      } else {
        setShippingLimitWarning(null);
      }
    } else {
      setShippingLimitWarning(null);
    }

    setShippingQuotes(quotesArray);
    setCutoffTime(serverCutoff);
    setShippingCalculated(true);
    // Atualizar seleção se já havia uma transportadora selecionada
    setSelectedShipping(prev => {
      if (!prev) return null;
      if (!localDeliveryEligibility.motoEligible && isMotoLocalQuote(prev)) {
        return quotesArray.find(isCarLocalQuote) ?? null;
      }
      if (!localDeliveryEligibility.carEligible && isCarLocalQuote(prev)) return null;
      // Tentar encontrar a mesma transportadora nas novas cotações
      const updated = quotesArray.find(q => q.id === prev.id);
      if (!updated) {
        // Transportadora selecionada foi removida por limite de peso
        return null;
      }
      return updated;
    });
  };

  const handleCepSearch = async (cepOverride?: string) => {
    const clean = (cepOverride ?? cep).replace(/\D/g, "");
    if (clean.length !== 8) { setCepError("CEP deve ter 8 dígitos"); return; }
    setCepLoading(true); setCepError(null); clearDeliverySnapshot(); setMapNeedsConfirmation(true);
    setShippingQuotes([]); setShippingCalculated(false); setSelectedShipping(null);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const d = await res.json();
      if (d.erro) {
        setCepAddress("Marque o ponto exato no mapa para calcular o frete.");
        const cityLocation = await geocodeAddress(`${d.localidade || ""}, ${d.uf || ""}`);
        setDestinationLocation(cityLocation);
        setMapNeedsConfirmation(true);
        setShowDestinationMap(true);
        setCepLoading(false);
        localStorage.setItem("checkout_cep", clean);
        return;
      }
      if (!d.logradouro) {
        const cityText = [d.localidade, d.uf].filter(Boolean).join("/");
        setCepAddress(cityText || "Complete o endereço para calcular o frete.");
        setDeliveryNeighborhood(d.bairro || "");
        setDestinationAddressInput([d.bairro, d.localidade, d.uf].filter(Boolean).join(", "));
        const cityLocation = await geocodeAddress(`${d.localidade || ""}, ${d.uf || ""}`);
        setDestinationLocation(cityLocation);
        setMapNeedsConfirmation(true);
        setShowDestinationMap(true);
        localStorage.setItem("checkout_delivery_address", JSON.stringify({ customerId: customerProfile?.id, zipCode: clean, street: "", neighborhood: d.bairro || "", city: d.localidade || "", state: d.uf || "", complement: deliveryComplement, latitude: cityLocation?.latitude, longitude: cityLocation?.longitude }));
        await doCalculateShipping(clean, quantity, undefined, cityLocation);
        setShowAddressModal(true);
        localStorage.setItem("checkout_cep", clean);
        return;
      }
      const addressText = `${d.logradouro ? d.logradouro + ", " : ""}${d.bairro ? d.bairro + " — " : ""}${d.localidade}/${d.uf}`;
      setCepAddress(addressText);
      setDeliveryNeighborhood(d.bairro || "");
      setDestinationAddressInput([d.logradouro, d.bairro, d.localidade, d.uf].filter(Boolean).join(", "));
      setMapNeedsConfirmation(false);
      setShowDestinationMap(!d.logradouro);
      localStorage.setItem("checkout_delivery_address", JSON.stringify({
        customerId: customerProfile?.id,
        zipCode: clean,
        street: d.logradouro || "",
        neighborhood: d.bairro || "",
        city: d.localidade || "",
        state: d.uf || "",
        complement: deliveryComplement,
      }));
      await doCalculateShipping(clean, quantity);
      setShowAddressModal(true);
      // Salvar CEP no localStorage para pré-carregar no checkout
      localStorage.setItem("checkout_cep", clean);
    } catch { setCepError("Erro ao calcular frete. Tente novamente."); }
    finally { setCepLoading(false); }
  };

  // Clientes autenticados começam a compra com o endereço padrão já salvo.
  // Um snapshot da mesma conta indica que o cliente já editou o endereço nesta compra;
  // nesse caso, preservamos a escolha manual em vez de sobrescrevê-la.
  useEffect(() => {
    if (!customerProfile || !customerProfile.addressZipCode || !customerProfile.addressStreet || !customerProfile.addressNumber || !customerProfile.addressNeighborhood || !customerProfile.addressCity || !customerProfile.addressState) return;
    const clean = customerProfile.addressZipCode.replace(/\D/g, "").slice(0, 8);
    if (clean.length !== 8) return;
    let cancelled = false;
    const hydrate = async () => {
      const profileAddress = [
        `${customerProfile.addressStreet}, ${customerProfile.addressNumber}${customerProfile.addressComplement ? ` — ${customerProfile.addressComplement}` : ""}`,
        customerProfile.addressNeighborhood,
        `${customerProfile.addressCity} - ${String(customerProfile.addressState).toUpperCase()}`,
      ].filter(Boolean).join(", ");
      // O Nominatim recebe somente rua/bairro/cidade/UF: número e complemento
      // são dados de entrega, não parte da busca cartográfica.
      setCep(`${clean.slice(0, 5)}-${clean.slice(5)}`);
      setCepAddress(profileAddress);
      setDestinationAddressInput([customerProfile.addressStreet, customerProfile.addressNumber, customerProfile.addressNeighborhood, customerProfile.addressCity, customerProfile.addressState].filter(Boolean).join(", "));
      setDeliveryNumber(String(customerProfile.addressNumber));
      setDeliveryNeighborhood(String(customerProfile.addressNeighborhood));
      setDeliveryComplement(String(customerProfile.addressComplement || ""));
      setDeliveryReference(String(customerProfile.addressReference || ""));
      setMapNeedsConfirmation(false);
      setShowDestinationMap(false);
      setShowAddressModal(false);
      localStorage.setItem("checkout_cep", clean);
      try {
        const coordinates = await geocodeAddressCascade({
          street: customerProfile.addressStreet,
          neighborhood: customerProfile.addressNeighborhood,
          city: customerProfile.addressCity,
          state: customerProfile.addressState,
        });
        if (cancelled) return;
        setDestinationLocation(coordinates);
        localStorage.setItem("checkout_delivery_address", JSON.stringify({ customerId: customerProfile.id, zipCode: clean, street: customerProfile.addressStreet, number: customerProfile.addressNumber, complement: customerProfile.addressComplement || "", reference: customerProfile.addressReference || "", neighborhood: customerProfile.addressNeighborhood, city: customerProfile.addressCity, state: customerProfile.addressState, latitude: coordinates.latitude, longitude: coordinates.longitude }));
        setCepLoading(true);
        try { await doCalculateShipping(clean, quantity, shippingQuotesRef.current, coordinates); } finally { if (!cancelled) setCepLoading(false); }
      } catch {
        if (!cancelled) setCepError("Não foi possível calcular o frete para o endereço cadastrado.");
      }
    };
    void hydrate();
    return () => { cancelled = true; };
  }, [customerProfile]);

  // Recalcular frete automaticamente quando quantidade ou medida mudam.
  const shippingConfigurationKey = JSON.stringify({
    quantity,
    measureMultiplier: Number(shippingMeasureMultiplier.toFixed(4)),
    printRunMultiplier: Number(printRunWeightMultiplier.toFixed(4)),
    width: dimWidth,
    height: dimHeight,
    variations: selectedVariations,
    attributes: selectedAttributes,
    productionDeadline: selectedDeliveryOption?.id ?? selectedDeliveryOption?.name ?? "",
  });
  const prevShippingConfigurationRef = useRef(shippingConfigurationKey);
  const shippingQuotesRef = useRef(shippingQuotes);
  useEffect(() => { shippingQuotesRef.current = shippingQuotes; }, [shippingQuotes]);
  useEffect(() => {
    if (prevShippingConfigurationRef.current === shippingConfigurationKey) return;
    prevShippingConfigurationRef.current = shippingConfigurationKey;
    const clean = cep.replace(/\D/g, "");
    if (clean.length !== 8 || !shippingCalculated) return;
    if (mapNeedsConfirmation) return;
    if ((isM2 && billedArea <= 0) || (isMetroLinear && deadlineLinearMeters <= 0)) return;
    // Aguarda o término da edição para evitar cotar cada tecla digitada.
    const debounceId = window.setTimeout(() => {
      doCalculateShipping(clean, quantity, shippingQuotesRef.current).catch(() => {});
    }, 500);
    return () => window.clearTimeout(debounceId);
  }, [shippingConfigurationKey, cep, shippingCalculated, mapNeedsConfirmation, isM2, isMetroLinear, billedArea, deadlineLinearMeters]);

  // Prévia do frete único para o carrinho inteiro, sem persistir alterações
  // enquanto o cliente ainda está configurando este novo produto.
  useEffect(() => {
    const cart = existingCartItems as any[];
    const activeItem = cart.find((item) => item?.shippingMethod);
    const cleanCep = String(activeItem?.cepDestino ?? cep).replace(/\D/g, "");
    if (!activeItem || !product || cleanCep.length !== 8 || mapNeedsConfirmation) {
      setCombinedShippingPreview(null);
      setCombinedShippingWarning(null);
      return;
    }
    let cancelled = false;
    const preview = async () => {
      try {
        const currentItem = {
          id: -Number(productId),
          quantity,
          priceAtCart: selectedUnitPrice,
          shippingWeight: getShippingParams(1).weight,
          productWeight: getShippingParams(1).weight,
          productWidth: currentShippingParams.width,
          productHeight: currentShippingParams.height,
          productLength: currentShippingParams.length,
          customDimensions: (isM2 || isMetroLinear) && dimWidth && dimHeight ? `${dimWidth}x${dimHeight}m` : undefined,
          allowMotoExpress: (product as any).allowMotoExpress,
          carMaxWeightKg: Number((product as any).carMaxWeightKg ?? 0),
          motoMaxWeightKg: Number((product as any).motoMaxWeightKg ?? 0),
          motoMaxWidthM: Number((product as any).motoMaxWidthM ?? 0),
          motoMaxHeightM: Number((product as any).motoMaxHeightM ?? 0),
          motoMaxLengthM: Number((product as any).motoMaxLengthM ?? 0),
          motoMaxCartItems: Number((product as any).motoMaxCartItems ?? 0),
          calculationType: (product as any).calculationType,
          globalFreeShippingEligible: (product as any).globalFreeShippingEligible !== false,
          freeShippingRules: (product as any).freeShippingRules,
        };
        const combinedItems = buildProductShippingPreviewItems(cart, currentItem, editingCartItem?.id);
        const request = buildCartShippingRequest(combinedItems, cleanCep, activeItem.deliveryAddress);
        const combinedSubtotal = combinedItems.reduce((sum: number, item: any) => sum + Number(item.priceAtCart ?? item.unitPrice ?? 0) * Number(item.quantity ?? 1), 0);
        const combinedState = deliveryStateFromAddress(activeItem.deliveryAddress, destinationState || getSavedCartDeliverySnapshot().state);
        const coordinates = await resolveCartDeliveryCoordinates();
        if (cancelled) return;
        const result: any = await calculateShippingMutation.mutateAsync({ ...request, destinationLatitude: coordinates?.latitude, destinationLongitude: coordinates?.longitude, itemCount: request.itemCount, subtotal: combinedSubtotal, destinationState: combinedState.length === 2 ? combinedState : undefined, productFreeShippingRules: combinedItems.map((item: any) => parseFreeShippingRules(item.freeShippingRules)), allProductsGlobalFreeShippingEligible: combinedItems.every((item: any) => item.globalFreeShippingEligible !== false) });
        if (cancelled) return;
        setRouteDistanceKm(resolvedShippingDistance(result.distanceKm));
        const rawQuotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
        setCombinedShippingQuotes(rawQuotes as ShippingQuote[]);
        const eligibility = getLocalDeliveryEligibility({
          totalWeightKg: request.weight,
          dimensionsCm: [request.width, request.height, request.length],
          itemCount: request.itemCount,
          limits: motoLimits,
          items: combinedItems.map((item: any) => ({
            allowMotoExpress: item.allowMotoExpress,
            totalWeightKg: getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)),
            carMaxWeightKg: Number(item.carMaxWeightKg ?? 0),
            ...getLocalMotoItemDimensions(item),
            quantity: item.quantity,
            limits: {
              maxWeightKg: Number(item.motoMaxWeightKg ?? motoLimits.maxWeightKg),
              maxWidthCm: Number(item.motoMaxWidthM ?? (motoLimits.maxWidthCm / 100)) * 100,
              maxHeightCm: Number(item.motoMaxHeightM ?? (motoLimits.maxHeightCm / 100)) * 100,
              maxLengthCm: Number(item.motoMaxLengthM ?? (motoLimits.maxLengthCm / 100)) * 100,
              maxCartItems: Number(item.motoMaxCartItems ?? motoLimits.maxCartItems),
            },
          })),
        });
        const eligible = rawQuotes.filter((quote: any) => {
          const text = `${quote.name ?? ""} ${quote.company ?? ""}`;
          return (!isMotoLocalQuote(quote) || eligibility.motoEligible)
            && (!isCarLocalQuote(quote) || eligibility.carEligible);
        });
        const localAvailable = eligible.some((quote: any) => isMotoLocalQuote(quote) || isCarLocalQuote(quote));
        const visible = localAvailable && eligibility.hasLocalDelivery
          ? eligible.filter((quote: any) => quote.fixedType === "pickup" || /retirar na loja/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`) || isMotoLocalQuote(quote) || isCarLocalQuote(quote))
          : eligible;
        const carrierQuotes = visible
          .filter((quote: any) => quote.fixedType !== "pickup" && !/retirar na loja/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`) && !isMotoLocalQuote(quote) && !isCarLocalQuote(quote))
          .sort((left: any, right: any) => Number(left.price ?? Infinity) - Number(right.price ?? Infinity));
        // A entrega é substitutiva: a cotação do conjunto atual tem prioridade
        // sobre o frete salvo no primeiro item, que pode estar desatualizado.
        const selected = (eligibility.motoEligible ? visible.find(isMotoLocalQuote) : null)
          ?? (eligibility.carEligible ? visible.find(isCarLocalQuote) : null)
          ?? carrierQuotes[0]
          ?? visible.find((quote: any) => String(quote.id) === String(activeItem.shippingMethod))
          ?? visible.find((quote: any) => quote.fixedType === "pickup")
          ?? visible[0];
        if (!selected) return;
        const currentPrice = Number(activeItem.shippingPrice ?? 0);
        const changed = Math.abs(currentPrice - Number(selected.price ?? 0)) > 0.01
          || !String(activeItem.shippingLabel ?? "").toLowerCase().includes(String(selected.name ?? selected.id).toLowerCase());
        setCombinedShippingPreview(selected as ShippingQuote);
        const previousGlobalFreeShipping = Number(activeItem.shippingPrice ?? 0) <= 0
          && !/retirar|pickup/i.test(`${activeItem.shippingMethod ?? ""} ${activeItem.shippingLabel ?? ""}`);
        const lostGlobalFreeShipping = previousGlobalFreeShipping && Number(selected.price ?? 0) > 0;
        setCombinedShippingWarning(lostGlobalFreeShipping
          ? `O frete grátis não se aplica a todos os produtos deste pedido. Frete recalculado: ${selected.name ?? "Transportadora"} — ${Number(selected.price ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}.`
          : changed
            ? `Devido ao peso/tamanho do pedido, a entrega foi atualizada automaticamente para ${isCarLocalQuote(selected) ? "Carro" : isMotoLocalQuote(selected) ? "Moto" : selected.name ?? "Transportadora"}.`
            : null);
      } catch {
        if (!cancelled) {
          setCombinedShippingPreview(null);
          setCombinedShippingWarning(null);
        }
      }
    };
    const timer = window.setTimeout(() => void preview(), 450);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [existingCartItems, product, quantity, selectedUnitPrice, editingCartItem?.id, currentShippingParams, dimWidth, dimHeight, isM2, cep, mapNeedsConfirmation, motoLimits]);

  // ─── Add to Cart ─────────────────────────────────────────────────────────
  const handleAddToCart = async () => {
    if (!product || !productId) return;
    if (!acceptedTerms) { setValidationError("Aceite os termos para continuar"); return; }
    setValidationError(null);
    setIsProcessing(true);
    const optimisticItemId = -Date.now();
    let optimisticItemAdded = false;

    const removeOptimisticItem = () => {
      if (!optimisticItemAdded) return;
      utils.cart.getItems.setData(undefined, current =>
        ((current ?? []).filter((item: any) => item.id !== optimisticItemId) as any)
      );
      utils.cart.getCount.setData(undefined, current => Math.max(0, Number(current ?? 0) - quantity));
    };

    try {
      const attrsJson = Object.keys(selectedAttributes).length > 0
        ? JSON.stringify(Object.fromEntries(
            Object.entries(selectedAttributes).map(([attrId, sel]) => {
              const attr = productAttributes?.find(pa => pa.attributeId === Number(attrId));
              const val = attr?.values.find(v => v.id === sel.valueIds[0]);
              return [attr?.attribute?.name ?? attrId, val?.value ?? sel.customValue ?? ""];
            })
          ))
        : undefined;

      const shippingToSave = effectiveSummaryShipping ?? selectedShipping;
      const shippingId = shippingToSave ? String(shippingToSave.id) : String(editingCartItem?.shippingMethod ?? "retirada");
      const shippingPrice = shippingApplication.price;
      // Evitar duplicação: se o name já começa com company (ex: 'Entrega Local - Carro'), usar apenas name
      const shippingLabel = shippingToSave
        ? (shippingToSave.company && !shippingToSave.name.startsWith(shippingToSave.company)
            ? `${shippingToSave.company} — ${shippingToSave.name}`
            : shippingToSave.name)
        : String(editingCartItem?.shippingLabel ?? "Retirar na Loja");
      const combinedNotes = notes || undefined;

      // Snapshot de variações selecionadas
      const variationSnapshotJson = variationTypes && Object.keys(selectedVariations).length > 0
        ? JSON.stringify((variationTypes as any[]).map((vt: any) => {
            const optId = selectedVariations[vt.id];
            const opt = (vt.options ?? []).find((o: any) => o.id === optId);
            const isTiragem = String(vt.name ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase() === "tiragem";
            const runs = isTiragem
              ? (vt.options ?? []).map((option: any) => parsePrintRunValue(option.name)).filter((value: number | null): value is number => value !== null)
              : [];
            return opt
              ? { name: vt.name, value: opt.name, ...(isTiragem && runs.length ? { baseValue: String(Math.min(...runs)) } : {}) }
              : null;
          }).filter(Boolean))
        : undefined;

      // Prazo de produção
      const prazoName = selectedDeliveryOption?.name;
      const prazoHours = selectedDeliveryOption
        ? (selectedDeliveryOption.daysToDeliver === 1 ? 24 : (selectedDeliveryOption.daysToDeliver ?? 0) * 24)
        : 0;
      const urgencyMultiplier = selectedDeliveryOption
        ? (isM2 ? deadlineBilledArea : isMetroLinear ? deadlineLinearMeters : 1)
        : 0;
      const urgencyUnit = isM2 ? "m²" : isMetroLinear ? "metro linear" : product.calculationType === "pacote" ? "pacote" : "unidade";
      const urgencyRate = selectedDeliveryOption ? Number(selectedDeliveryOption.pricePerM2 ?? 0) : 0;
      const urgencySurcharge = deliveryTax;

      // Previsão de entrega
      const forecastDate = deliveryForecast ? deliveryForecast.date.toLocaleDateString('pt-BR') : undefined;
      const forecastLabel = deliveryForecast
        ? `${deliveryForecast.label}${deliveryForecast.type === 'shipping' && (deliveryForecast as any).isLocal
          ? ` — ${(deliveryForecast as any).productionDays}d produção + ${(deliveryForecast as any).shippingDays === 0 ? 'entrega no mesmo dia' : `${(deliveryForecast as any).shippingDays}d transporte`}`
          : ''}`
        : undefined;

      // CEP de destino
      const cepDestinoVal = cep.replace(/\D/g, '').length === 8 ? cep : undefined;

      const shippingWeight = getShippingParams(1).weight;

      // Dimensões customizadas
      const customDimensions = isM2 && dimWidth && dimHeight
        ? `${dimWidth}x${dimHeight}m`
        : undefined;

      // O frete fica consolidado no carrinho, mas o endereço precisa sobreviver
      // ao fechamento do configurador para o modal de troca de envio e o Checkout.
      try {
        const savedDelivery = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
        if (savedDelivery.street || savedDelivery.city || savedDelivery.zipCode) {
          localStorage.setItem("cart_delivery_address", JSON.stringify({
            ...savedDelivery,
            zipCode: savedDelivery.zipCode || cepDestinoVal || "",
            street: savedDelivery.street || destinationAddressInput,
            number: savedDelivery.number || deliveryNumber,
            neighborhood: savedDelivery.neighborhood || deliveryNeighborhood,
            reference: savedDelivery.reference || deliveryReference,
            latitude: savedDelivery.latitude ?? destinationLocation?.latitude,
            longitude: savedDelivery.longitude ?? destinationLocation?.longitude,
          }));
        }
      } catch {
        // Um snapshot inválido não deve impedir a inclusão do produto.
      }

      // Em edição, não criamos item otimista nem abrimos um novo pedido no carrinho.
      // Para inclusão normal, o drawer/contador são atualizados imediatamente.
      if (editingCartItem) {
        optimisticItemAdded = false;
      }
      if (!editingCartItem) {
      await Promise.all([
        utils.cart.getItems.cancel(),
        utils.cart.getCount.cancel(),
      ]);
      utils.cart.getItems.setData(undefined, current => ([
        ...(current ?? []),
        {
          id: optimisticItemId,
          productId,
          quantity,
          selectedAttributes: attrsJson ?? null,
          customDimensions: customDimensions ?? null,
          priceAtCart: String(selectedUnitPrice),
          pixPriceAtCart: String(effectivePrice),
          cardPriceAtCart: String(cardEffectivePrice),
          artFileUrl: fileMode === "link" ? artLink || null : null,
          artFileUrls: fileMode === "link" && artLink ? JSON.stringify([artLink]) : null,
          notes: combinedNotes ?? null,
          productName: displayName,
          productImage: product.imageUrl ?? null,
          calculationType: product.calculationType ?? "unidade",
          shippingWeight: String(shippingWeight),
          unit: product.unit ?? "unidade",
          shippingMethod: shippingId,
          shippingPrice: String(shippingPrice),
          shippingLabel,
          variationSnapshot: variationSnapshotJson ?? null,
          prazoName: prazoName ?? null,
          prazoHours,
          urgencyRate,
          urgencyMultiplier,
          urgencyUnit,
          urgencySurcharge,
          forecastDate: forecastDate ?? null,
          forecastLabel: forecastLabel ?? null,
          cepDestino: cepDestinoVal ?? null,
          freeShippingRules: JSON.stringify(currentProductFreeShippingRules),
          globalFreeShippingEligible: (product as any).globalFreeShippingEligible !== false,
        },
      ] as any));
      utils.cart.getCount.setData(undefined, current => Number(current ?? 0) + quantity);
      optimisticItemAdded = true;
      openCart();
      }

      let artUrls: string[] = fileMode === "link" && artLink
        ? artLink.split(/\r?\n/).map((url) => url.trim()).filter(Boolean)
        : [];
      setArtUploadSuccess(null);
      if (artFiles.length && fileMode === "upload") {
        try {
          for (let index = 0; index < artFiles.length; index += 1) {
            const art = artFiles[index];
            setUploadQueue({ current: index + 1, total: artFiles.length, completed: index, fileName: art.file.name });
            const { url } = await doChunkedUpload(art.file);
            artUrls.push(url);
            setUploadQueue({ current: index + 1, total: artFiles.length, completed: index + 1, fileName: art.file.name });
          }
          setArtUploadSuccess(artFiles.length);
          toast.success(`${artFiles.length} ${artFiles.length === 1 ? "arquivo enviado" : "arquivos enviados"} com sucesso.`);
        } catch (uploadErr: any) {
          if (uploadErr?.message === "CANCELLED") { removeOptimisticItem(); setIsProcessing(false); return; }
          console.error('[upload-art] catch:', uploadErr?.message);
          toast.error(uploadErr?.message ?? "Erro ao enviar o arquivo", { duration: 8000 });
          removeOptimisticItem();
          return;
        } finally {
          setUploadQueue(null);
        }
      }
      const artUrl = artUrls[0] ?? (editingCartItem?.artFileUrl ?? undefined);
      const itemPayload = {
        productId, quantity,
        shippingWeight,
        selectedAttributes: attrsJson,
        customDimensions,
        priceAtCart: selectedUnitPrice,
        pixPriceAtCart: effectivePrice,
        cardPriceAtCart: cardEffectivePrice,
        maxInstallments: Math.min(12, Math.max(1, Number(product.maxInstallments ?? 12))),
        notes: combinedNotes,
        artFileUrl: artUrl,
        artFileUrls: artUrls.length ? JSON.stringify(artUrls) : undefined,
        shippingMethod: shippingId,
        shippingPrice,
        shippingLabel,
        variationSnapshot: variationSnapshotJson,
        prazoName,
        prazoHours,
        urgencyRate,
        urgencyMultiplier,
        urgencyUnit,
        urgencySurcharge,
        forecastDate,
        forecastLabel,
        cepDestino: cepDestinoVal,
        freeShippingRules: JSON.stringify(currentProductFreeShippingRules),
        globalFreeShippingEligible: (product as any).globalFreeShippingEligible !== false,
      };
      if (editingCartItem) {
        await updateCartItemMutation.mutateAsync({
          id: Number(editingCartItem.id),
          ...itemPayload,
          artFileUrl: artUrl ?? null,
          artFileUrls: artUrls.length ? JSON.stringify(artUrls) : (editingCartItem.artFileUrls ?? null),
        });
        void utils.cart.getItems.invalidate();
        void utils.cart.getCount.invalidate();
        toast.success("Item atualizado no carrinho.", {
          action: { label: "Ver carrinho", onClick: () => setLocation("/carrinho") },
        });
        setLocation("/carrinho");
        return;
      }
      const addedItem = await addToCartMutation.mutateAsync(itemPayload);
      utils.cart.getItems.setData(undefined, current =>
        ((current ?? []).map((item: any) => item.id === optimisticItemId ? { ...item, id: addedItem.id } : item) as any)
      );
      void utils.cart.getItems.invalidate();
      void utils.cart.getCount.invalidate();
      toast.success("Adicionado ao carrinho!", {
        action: { label: "Ver Carrinho", onClick: () => setLocation("/carrinho") },
      });
    } catch {
      removeOptimisticItem();
      toast.error("Erro ao adicionar ao carrinho");
    }
    finally { setIsProcessing(false); }
  };

  const handleShippingOptionSelect = async (option: ShippingQuote) => {
    setSelectedShipping(option);
    if (hasActiveCartShipping) {
      try {
        if (option.fixedType === "pickup" || option.id === "retirada") {
          await updateCartShipping.mutateAsync({
            shippingMethod: "retirada",
            shippingPrice: 0,
            shippingLabel: "Retirar na Loja",
          });
          void utils.cart.getItems.invalidate();
          setOpenSteps({});
          scrollToConfiguratorTop();
          return;
        }
        const cart = existingCartItems as any[];
        const firstCartItem = cart[0];
        const destinationCep = String(firstCartItem?.cepDestino ?? cep).replace(/\D/g, "");
        const request = buildCartShippingRequest(cart, destinationCep, firstCartItem?.deliveryAddress);
        const cartSubtotal = cart.reduce((sum: number, item: any) => sum + Number(item.priceAtCart ?? item.unitPrice ?? 0) * Number(item.quantity ?? 1), 0);
        const cartState = String(firstCartItem?.deliveryAddress?.state ?? firstCartItem?.deliveryAddress?.uf ?? destinationState).trim().toUpperCase();
        const result: any = await calculateShippingMutation.mutateAsync({ ...request, itemCount: request.itemCount, subtotal: cartSubtotal, destinationState: cartState.length === 2 ? cartState : undefined, productFreeShippingRules: cart.map((item: any) => parseFreeShippingRules(item.freeShippingRules)), allProductsGlobalFreeShippingEligible: cart.every((item: any) => item.globalFreeShippingEligible !== false) });
        const quotes = filterShippingOptions((Array.isArray(result) ? result : (result.quotes ?? [])) as any[]);
        const consolidated = quotes.find((quote: any) => String(quote.id) === String(option.id));
        const selected = consolidated ?? option;
        const label = selected.company && !selected.name.startsWith(selected.company)
          ? `${selected.company} — ${selected.name}`
          : selected.name;
        await updateCartShipping.mutateAsync({
          shippingMethod: String(selected.id),
          shippingPrice: Number(selected.price ?? 0),
          shippingLabel: label,
          destinationCep: destinationCep.length === 8 ? destinationCep : undefined,
        });
        void utils.cart.getItems.invalidate();
      } catch {
        toast.error("Não foi possível atualizar a forma de envio.");
      }
    }
    setOpenSteps({});
    scrollToConfiguratorTop();
  };

  const toggleStep = (idx: number, isDimensionsStep = false) => {
    if (isDimensionsStep && !openSteps[idx]) {
      clearMeasuresTimer();
      setDimensionsConfirmed(false);
      measuresInteractedRef.current = false;
    }
    if (openSteps[idx]) {
      setOpenSteps({});
      return;
    }
    openOnlyStep(idx);
  };

  // Estes Hooks precisam ser executados em toda renderização, inclusive enquanto
  // o produto ainda está carregando, para manter a ordem de Hooks estável.
  const varCount = variationTypes?.length ?? 0;
  const attrCount = (visibleAttributes?.length ?? 0) + varCount;
  const dimStepIdx = attrCount;
  const artworkStepIdx = attrCount + (isM2 ? 1 : 0);
  const prazoStepIdx = artworkStepIdx + (requiresArtwork ? 1 : 0);
  const deliveryStepIdx = prazoStepIdx + 1;
  const deliveryAutoCalculationRef = useRef<string | null>(null);
  useEffect(() => {
    const clean = cep.replace(/\D/g, "");
    if (!openSteps[deliveryStepIdx] || clean.length !== 8 || mapNeedsConfirmation || shippingCalculated) return;
    const key = `${clean}|${quantity}|${shippingConfigurationKey}`;
    if (deliveryAutoCalculationRef.current === key) return;
    deliveryAutoCalculationRef.current = key;
    void doCalculateShipping(clean, quantity, shippingQuotesRef.current).catch(() => {
      deliveryAutoCalculationRef.current = null;
    });
  }, [openSteps, deliveryStepIdx, cep, mapNeedsConfirmation, shippingCalculated, quantity, shippingConfigurationKey]);

  // ─── Loading / Not Found ─────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    );
  }
  if (!product) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center gap-2 text-red-600 mb-4">
          <AlertCircle className="w-5 h-5" />
          <p>Produto não encontrado</p>
        </div>
        <Link href="/catalogo">
          <Button variant="outline">Voltar ao Catálogo</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-screen pb-16">
      <div className="w-full mx-auto px-4 py-6 max-w-7xl">

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
          <Link href="/" className="hover:text-orange-500">Início</Link>
          <span>/</span>
          <Link href="/catalogo" className="hover:text-orange-500">Catálogo</Link>
          <span>/</span>
          <span className="text-gray-800 font-medium">{displayName}</span>
        </nav>

        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(360px,1fr)_minmax(0,1.6fr)] xl:gap-6">

          {/* ═══════════════════════════════════════════════════════════════
              COLUNA ESQUERDA — Galeria + Info
          ═══════════════════════════════════════════════════════════════ */}
          <div className="space-y-3 lg:space-y-4">

            {/* Foto principal */}
            <div className="bg-white rounded-lg lg:rounded-2xl overflow-hidden border border-gray-100 shadow-sm">
              <div
                className="relative aspect-square bg-gray-50 overflow-hidden touch-pan-y"
                onTouchStart={handleGalleryTouchStart}
                onTouchEnd={handleGalleryTouchEnd}
                onTouchCancel={() => { galleryTouchStartRef.current = null; }}
              >
                {galleryImages.length > 0 ? (
                  <>
                    <img
                      src={galleryImages[currentImageIndex]}
                      alt={displayName}
                      className="w-full h-full object-contain"
                    />
                    {galleryImages.length > 1 && (
                      <>
                        <button
                          onClick={() => setCurrentImageIndex(p => (p - 1 + galleryImages.length) % galleryImages.length)}
                          className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-1.5 rounded-full shadow-md xl:hidden"
                        >
                          <ChevronLeft className="w-4 h-4 text-gray-700" />
                        </button>
                        <button
                          onClick={() => setCurrentImageIndex(p => (p + 1) % galleryImages.length)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/90 hover:bg-white p-1.5 rounded-full shadow-md xl:hidden"
                        >
                          <ChevronRight className="w-4 h-4 text-gray-700" />
                        </button>
                      </>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full bg-gray-100 flex items-center justify-center">
                    <Package className="w-16 h-16 text-gray-300" />
                  </div>
                )}
              </div>

              {/* Miniaturas */}
              {galleryImages.length > 1 && (
                <div ref={thumbnailsContainerRef} className="flex gap-2 p-3 overflow-x-auto xl:overflow-visible xl:flex-nowrap">
                  {galleryImages.map((img, idx) => (
                    <button
                      key={idx}
                      ref={(element) => { thumbnailRefs.current[idx] = element; }}
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden border-2 transition-all xl:flex-1 xl:shrink xl:min-w-0 xl:w-auto ${
                        idx === currentImageIndex
                          ? "border-orange-500"
                          : "border-gray-200 hover:border-orange-300"
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-contain bg-gray-50" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Nome, badge, avaliações, descrição, features */}
            <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm space-y-3">
              <span className="inline-flex items-center gap-1 bg-orange-100 text-orange-600 text-xs font-semibold px-2 py-0.5 rounded-full">
                <Star className="w-3 h-3 fill-orange-500" /> Mais vendido
              </span>
              <div className="flex items-center justify-between gap-3">
                <h1 className="text-xl font-bold text-gray-900">{displayName}</h1>
                <button
                  type="button"
                  onClick={() => setIsMobileProductInfoOpen((open) => !open)}
                  className="rounded-lg p-1 text-gray-500 transition-colors hover:bg-pink-50 hover:text-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 lg:hidden"
                  aria-expanded={isMobileProductInfoOpen}
                  aria-controls="product-mobile-information"
                  aria-label={isMobileProductInfoOpen ? "Fechar informações do produto" : "Expandir informações do produto"}
                >
                  {isMobileProductInfoOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
                </button>
              </div>
              {productFreeShippingNotice && (
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-700">
                  {productFreeShippingNotice.local && <span className="rounded-full bg-emerald-50 px-2.5 py-1">Frete local grátis conforme distância, pedido e peso</span>}
                  {productFreeShippingNotice.carriers && <span className="rounded-full bg-emerald-50 px-2.5 py-1">Frete de transportadora grátis conforme UF, pedido e peso</span>}
                </div>
              )}
              <div id="product-mobile-information" className={`space-y-3 ${isMobileProductInfoOpen ? "block" : "hidden"} lg:block`}>
              {productRating && (
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <div className="flex items-center gap-0.5 flex-shrink-0" aria-label={`${productRating.rating} de 5 estrelas`}>
                    {[1,2,3,4,5].map(i => (
                      <Star key={i} className="w-4 h-4 fill-orange-400 text-orange-400" />
                    ))}
                  </div>
                  <span className="text-sm text-gray-500">{productRating.rating} ({productRating.reviewCount} avaliações)</span>
                </div>
              )}
              {product.description && (
                <p className="text-sm text-gray-600 leading-relaxed lg:line-clamp-5 xl:line-clamp-none">{product.description}</p>
              )}

              {productTemplate && (
                <a href={productTemplate.fileUrl} target="_blank" rel="noopener noreferrer" download aria-label={`Baixar gabarito ${productTemplate.title}`} className="flex min-h-10 items-center justify-between rounded-lg border border-pink-200 bg-white px-3 py-2 text-sm font-bold text-pink-700 transition hover:border-pink-300 hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500">
                  <span>Gabarito</span>
                  <Download className="h-4 w-4 shrink-0 text-pink-600" aria-hidden="true" />
                </a>
              )}

              <div className="pt-1">
                <p className="mb-1 text-sm font-semibold text-pink-600">Dúvidas sobre o produto?</p>
                <details open className="group">
                  <summary className="flex items-center justify-between cursor-pointer text-sm font-medium text-gray-700 py-1 select-none list-none">
                    Ver especificações técnicas
                    <ChevronDown className="w-4 h-4 group-open:rotate-180 transition-transform" />
                  </summary>
                  <div className="mt-3 rounded-xl border border-pink-100 bg-pink-50/30 p-3 text-xs leading-relaxed text-slate-600">
                    {/* Especificações cadastradas pelo admin */}
                    {(() => {
                      try {
                        const specs = product.specifications ? JSON.parse(product.specifications) : [];
                        if (Array.isArray(specs) && specs.length > 0) {
                          const items = specs.flatMap((spec: { label?: string; value?: string }) => formatProductSpecificationItems([spec.label, spec.value].filter(Boolean).join(": ")));
                          if (items.length > 0) {
                            return <ul className="space-y-2.5">{items.map((item, i) => <li key={`${item.label ?? item.text}-${i}`} className={`flex items-start gap-2 ${item.isSection ? "pt-1 font-bold text-slate-800" : ""}`}><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" aria-hidden="true" /><span>{item.label && <strong className="font-semibold text-slate-800">{item.label}: </strong>}{item.text}</span></li>)}</ul>;
                          }
                        }
                      } catch {}
                      // Fallback: exibir dados padrão do produto
                      return <ul className="space-y-2.5"><li className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" aria-hidden="true" /><span><strong className="font-semibold text-slate-800">Cálculo: </strong>{product.calculationType === "m2" ? "Por m²" : product.calculationType === "metro_linear" ? "Metro linear" : product.calculationType === "pacote" ? "Pacote" : "Unidade"}</span></li>{product.unit && <li className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" aria-hidden="true" /><span><strong className="font-semibold text-slate-800">Unidade: </strong>{product.unit}</span></li>}{product.category && <li className="flex items-start gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-pink-500" aria-hidden="true" /><span><strong className="font-semibold text-slate-800">Categoria: </strong>{product.category}</span></li>}</ul>;
                    })()}
                  </div>
                </details>
              </div>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-5">
          {/* ═══════════════════════════════════════════════════════════════
              COLUNA CENTRAL — Configurador
          ═══════════════════════════════════════════════════════════════ */}
          <div className="space-y-3">

            {/* Cabeçalho do configurador */}
            <div className="bg-white rounded-2xl px-5 py-4 border border-gray-100 shadow-sm">
              <h2 className="text-xl font-bold text-gray-900">Configure seu produto</h2>
              <p className="text-sm text-gray-500 mt-0.5">Escolha as opções abaixo e veja o preço atualizado</p>

              {/* Alerta de campos obrigatórios */}
              {visibleAttributes && visibleAttributes.some(a => a.isRequired && !selectedAttributes[a.attributeId]) && (
                <div className="mt-3 flex items-center gap-2 bg-orange-50 border border-orange-200 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 text-orange-500 flex-shrink-0" />
                  <p className="text-xs text-orange-700">Preencha todas as opções obrigatórias para continuar</p>
                </div>
              )}
            </div>

            <div id="product-configurator-top" className="scroll-mt-24" />
            {/* ── Variações em acordeão (sistema variationTypes) ── */}
            {(variationTypes ?? []).map((vtype: any, idx: number) => {
              const selOptId = selectedVariations[vtype.id];
              const selOptName = vtype.options?.find((o: any) => o.id === selOptId)?.name;
              return (
                <AccordionStep
                  key={`vtype-${vtype.id}`}
                  id={`var-${vtype.id}`}
                  number={idx + 1}
                  title={vtype.name}
                  isOpen={!!openSteps[idx]}
                  onToggle={() => toggleStep(idx)}
                  summary={selOptName}
                >
                  <div className="space-y-2 mt-2">
                    {(vtype.options ?? []).map((opt: any) => {
                      const isSel = selOptId === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariations(prev => ({ ...prev, [vtype.id]: opt.id }));
                            requestAdvanceToNextPendingStep();
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                            isSel
                              ? "border-pink-500 bg-pink-50 shadow-sm"
                              : "border-gray-200 bg-white hover:border-pink-300 hover:bg-pink-50/30"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                            isSel ? "border-pink-500" : "border-gray-300"
                          }`}>
                            {isSel && <div className="w-2 h-2 rounded-full bg-pink-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`flex items-center gap-1.5 text-sm font-medium leading-tight ${isSel ? "text-pink-700" : "text-gray-800"}`}>
                              <span className="min-w-0 truncate">{opt.name}</span>
                              {opt.infoImageUrl && (
                                <span
                                  role="button"
                                  tabIndex={0}
                                  className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-400 transition hover:bg-pink-100 hover:text-pink-600 focus:outline-none focus:ring-2 focus:ring-pink-300"
                                  title={`Ver imagem informativa de ${opt.name}`}
                                  aria-label={`Ver imagem informativa de ${opt.name}`}
                                  onClick={(event) => { event.stopPropagation(); setInfoImageOption({ name: opt.name, infoImageUrl: opt.infoImageUrl }); }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      setInfoImageOption({ name: opt.name, infoImageUrl: opt.infoImageUrl });
                                    }
                                  }}
                                >
                                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              )}
                            </p>
                            {opt.description && (
                              <p className="text-xs text-gray-500 mt-0.5">{opt.description}</p>
                            )}
                          </div>
                          {parseFloat(opt.priceModifier?.toString() ?? "0") > 0 && (
                            <span className="text-xs font-semibold text-green-600 flex-shrink-0">
                              +R$ {parseFloat(opt.priceModifier.toString()).toFixed(2)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {(vtype.options ?? []).length === 0 && (
                      <p className="text-sm text-gray-400 italic">Nenhuma opção cadastrada para esta variação.</p>
                    )}
                  </div>
                </AccordionStep>
              );
            })}

            {/* ── Atributos em acordeão (sistema productAttributes) ── */}
            {(visibleAttributes ?? []).map((attr, idx) => {
              const globalIdx = varCount + idx; // continua numeração após variações
              const selVal = selectedAttributes[attr.attributeId];
              const selAttrName = selVal?.valueIds[0]
                ? attr.values.find(v => v.id === selVal.valueIds[0])?.value
                : selVal?.customValue;
              return (
                <AccordionStep
                  key={attr.attributeId}
                  id={`attr-${attr.attributeId}`}
                  number={globalIdx + 1}
                  title={attr.attribute?.name ?? `Atributo ${globalIdx + 1}`}
                  isOpen={!!openSteps[globalIdx]}
                  onToggle={() => toggleStep(globalIdx)}
                  summary={selAttrName}
                >
                  <div className="space-y-2 mt-2">
                    {attr.values.map(val => {
                      const isSel = selVal?.valueIds.includes(val.id);
                      return (
                        <button
                          key={val.id}
                          type="button"
                          onClick={() => {
                            setSelectedAttributes(prev => ({ ...prev, [attr.attributeId]: { valueIds: [val.id] } }));
                            requestAdvanceToNextPendingStep();
                          }}
                          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                            isSel
                              ? "border-pink-500 bg-pink-50 shadow-sm"
                              : "border-gray-200 bg-white hover:border-pink-300 hover:bg-pink-50/30"
                          }`}
                        >
                          <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                            isSel ? "border-pink-500" : "border-gray-300"
                          }`}>
                            {isSel && <div className="w-2 h-2 rounded-full bg-pink-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`flex items-center gap-1.5 text-sm font-medium leading-tight ${isSel ? "text-pink-700" : "text-gray-800"}`}>
                              <span className="min-w-0 truncate">{val.value}</span>
                              {(val as any).infoImageUrl && (
                                <span
                                  role="button"
                                  tabIndex={0}
                                  className="inline-flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-gray-400 transition hover:bg-pink-100 hover:text-pink-600 focus:outline-none focus:ring-2 focus:ring-pink-300"
                                  title={`Ver imagem informativa de ${val.value}`}
                                  aria-label={`Ver imagem informativa de ${val.value}`}
                                  onClick={(event) => { event.stopPropagation(); setInfoImageOption({ name: val.value, infoImageUrl: (val as any).infoImageUrl }); }}
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter" || event.key === " ") {
                                      event.preventDefault();
                                      event.stopPropagation();
                                      setInfoImageOption({ name: val.value, infoImageUrl: (val as any).infoImageUrl });
                                    }
                                  }}
                                >
                                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                                </span>
                              )}
                            </p>
                            {(val as any).description && (
                              <p className="text-xs text-gray-500 mt-0.5">{(val as any).description}</p>
                            )}
                          </div>
                          {parseFloat(val.priceModifier?.toString() ?? "0") > 0 && (
                            <span className="text-xs font-semibold text-green-600 flex-shrink-0">
                              +R$ {parseFloat(val.priceModifier.toString()).toFixed(2)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </AccordionStep>
              );
            })}

            {/* ── Medidas (m²) ── */}
            {isM2 && (
              <AccordionStep
                id="dimensions"
                number={dimStepIdx + 1}
                title="Medidas (metros)"
                isOpen={!!openSteps[dimStepIdx]}
                onToggle={() => toggleStep(dimStepIdx, true)}
                summary={area > 0 ? `${dimWidth}×${dimHeight} m — ${billedArea.toFixed(2)} m²` : undefined}
              >
                <div className="mt-3 space-y-4">
                  <div className="grid grid-cols-3 gap-3 items-start">
                    <div>
                      <Label className="text-xs text-gray-500 mb-1.5 block">Largura (metros)</Label>
                      <Input
                        type="number"
                        placeholder="0,00"
                        min="0"
                        value={dimWidth}
                        onChange={e => handleDimensionChange("width", e.target.value)}
                        onKeyDown={e => handleDimensionKeyDown(e, "width")}
                        onWheel={e => e.currentTarget.blur()}
                        id="product-dimension-width"
                        className="font-semibold text-base h-12 border-gray-200 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500 mb-1.5 block">
                        <span>Altura</span>
                        <span className="block md:inline"> (metros)</span>
                      </Label>
                      <Input
                        type="number"
                        placeholder="0,00"
                        min="0"
                        value={dimHeight}
                        onChange={e => handleDimensionChange("height", e.target.value)}
                        onKeyDown={e => handleDimensionKeyDown(e, "height")}
                        onWheel={e => e.currentTarget.blur()}
                        id="product-dimension-height"
                        className="font-semibold text-base h-12 border-gray-200 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                    </div>
                    {area > 0 && (
                      <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-center">
                        <p className="text-xs text-gray-500 mb-0.5">Área total</p>
                        <p className="text-xl font-bold text-orange-500">{billedArea.toFixed(2)} m²</p>
                        <p className="text-xs text-gray-400">{dimWidth} x {dimHeight} m</p>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2">
                    <AlertCircle className="w-4 h-4 text-blue-500 flex-shrink-0" />
                    <p className="text-xs text-blue-700">A área mínima cobrada é de 1 m²</p>
                  </div>

                  {(motoDimensionGuidance.hasLimits || Number((product as any)?.motoMaxWeightKg) > 0 || Number((product as any)?.carMaxWeightKg) > 0) && (
                    <div className={`rounded-lg border px-3 py-2.5 ${!localDeliveryEligibility.motoEligible ? "border-amber-200 bg-amber-50" : "border-pink-100 bg-pink-50/60"}`} role="status" aria-live="polite">
                      <div className="flex items-start gap-2">
                        {!localDeliveryEligibility.motoEligible ? (
                          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        ) : (
                          <Bike className="mt-0.5 h-4 w-4 shrink-0 text-pink-600" />
                        )}
                        <div className="min-w-0 text-xs leading-5">
                          <p className={!localDeliveryEligibility.motoEligible ? "font-semibold text-amber-800" : "font-semibold text-pink-800"}>
                            {localDeliveryEligibility.motoEligible
                              ? "Limites para entrega por MOTO"
                              : localDeliveryEligibility.carEligible
                                ? "Estas medidas/peso excedem o limite da MOTO."
                                : `Limites para entrega por CARRO excedidos (Peso máximo: ${Number((product as any)?.carMaxWeightKg ?? 0).toFixed(2).replace(".", ",")} kg).`}
                          </p>
                          <p className={!localDeliveryEligibility.motoEligible ? "text-amber-700" : "text-pink-700"}>
                            {localDeliveryEligibility.motoEligible ? (
                              <>Largura máxima: {(motoDimensionGuidance.maxWidthM || motoLimits.maxWidthCm / 100).toFixed(2).replace(".", ",")} m · Peso máximo: {mergeLocalMotoLimits(motoLimits, getLocalMotoItemLimits(product as any, motoLimits).limits).maxWeightKg.toFixed(2).replace(".", ",")} kg</>
                            ) : localDeliveryEligibility.carEligible ? (
                              <>Limites para entrega por CARRO: {Number((product as any)?.carMaxWeightKg) > 0 ? `Peso máximo ${Number((product as any)?.carMaxWeightKg).toFixed(2).replace(".", ",")} kg` : "sem limite de peso configurado"}; este pedido seguirá por CARRO ou Transportadora.</>
                            ) : (
                              <>Este produto não poderá ser entregue por MOTO nem CARRO; escolha uma Transportadora disponível.</>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {measuresCountdown > 0 && (
                    <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-lg px-3 py-2">
                      <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                      <p className="text-xs text-green-700">
                        <span>Medidas confirmadas — avançando em {measuresCountdown}s...</span>
                      </p>
                    </div>
                  )}
                  <Button
                    type="button"
                    onClick={handleConfirmDimensions}
                    disabled={!(parseFloat(dimWidth.replace(",", ".")) > 0 && parseFloat(dimHeight.replace(",", ".")) > 0)}
                    className="w-full bg-pink-600 text-white hover:bg-pink-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    Continuar e confirmar
                  </Button>
                </div>
              </AccordionStep>
            )}

            {/* ── Envio de arte/logo ── */}
            {requiresArtwork && <AccordionStep
              id="file-upload"
              number={artworkStepIdx + 1}
              title={artworkUploadMode === "logo" ? "Enviar Minha Logo" : "Enviar Minha Arte"}
              isOpen={!!openSteps[artworkStepIdx]}
              onToggle={() => toggleStep(artworkStepIdx)}
              summary={artFiles.length ? (artFiles.length === 1 ? artFiles[0].file.name : `${artFiles.length} arquivos selecionados`) : (artLink ? 'Link enviado' : undefined)}
            >
              <div className="mt-3 space-y-3">
                {artworkUploadMode === "logo" && (
                  <div className="rounded-xl border border-pink-100 bg-pink-50 px-3 py-2 text-xs text-pink-700">
                    Envie apenas o arquivo da sua logo para aplicarmos no modelo padrão deste produto.
                  </div>
                )}
                {/* Tabs */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setFileMode("upload")}
                    className={`flex min-h-12 items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    fileMode === "upload"
                        ? "border-pink-500 bg-pink-50 text-pink-700"
                        : "border-gray-200 bg-white text-gray-600 hover:border-pink-300"
                    }`}
                  >
                    <span className="whitespace-nowrap" style={{ fontSize: "16px" }}>Upload de arquivos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFileMode("link")}
                    className={`flex min-h-12 items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-all ${
                    fileMode === "link"
                        ? "border-pink-500 bg-pink-50 text-pink-700"
                        : "border-gray-200 bg-white text-gray-600 hover:border-pink-300"
                    }`}
                  >
                    <span className="whitespace-nowrap" style={{ fontSize: "16px" }}>Link da minha arte</span>
                  </button>
                </div>

                {fileMode === "upload" && (
                  <>
                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-gray-50 p-1">
                      <button type="button" onClick={() => selectArtUploadMode("single")} className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${artUploadMode === "single" ? "bg-white text-pink-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                        <span className="block" style={{ fontSize: "13px" }}>Arquivo único</span><span className="font-normal text-[11px] text-gray-400" style={{ fontSize: "13px" }}>Uma arte para este produto</span>
                      </button>
                      <button type="button" onClick={() => selectArtUploadMode("multiple")} className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${artUploadMode === "multiple" ? "bg-white text-pink-700 shadow-sm" : "text-gray-500 hover:text-gray-700"}`}>
                        <span className="block">Vários arquivos</span><span className="font-normal text-[11px] text-gray-400">Ex.: frente e verso</span>
                      </button>
                    </div>
                    <div
                      className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all ${isArtDropActive ? "border-pink-500 bg-pink-50 scale-[1.01]" : "border-gray-300 hover:border-pink-400 hover:bg-pink-50/20"}`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragEnter={(event) => { event.preventDefault(); setIsArtDropActive(true); }}
                      onDragOver={(event) => { event.preventDefault(); setIsArtDropActive(true); }}
                      onDragLeave={(event) => { event.preventDefault(); setIsArtDropActive(false); }}
                      onDrop={handleArtDrop}
                    >
                      <div className="flex flex-col items-center justify-center gap-2 text-center">
                        <div className="flex w-full min-w-0 flex-col items-center justify-center gap-1 text-center">
                          <Upload className="h-6 w-6 flex-shrink-0 text-gray-400" />
                          <div className="min-w-0 w-full">
                            <p className="break-words text-sm font-medium text-gray-600" style={{ fontSize: "13.2px" }}>{isArtDropActive ? "Solte os arquivos aqui" : artUploadMode === "single" ? "Clique para selecionar ou arraste seu arquivo" : "Clique para selecionar ou arraste seus arquivos"}</p>
                            <p className="text-xs text-gray-400" style={{ fontSize: "10.8px" }}>PDF, PNG, JPG, CDR, PSD... — máx 100MB</p>
                          </div>
                        </div>
                      </div>
                    </div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      className="hidden"
                      accept=".pdf,.ai,.cdr,.psd,.eps,.jpg,.jpeg,.png,.tiff,.tif,.svg"
                      multiple={artUploadMode === "multiple"}
                      onChange={handleFileChange}
                    />

                    {artFiles.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between px-1">
                          <span className="text-xs font-medium text-gray-600">{artFiles.length} {artFiles.length === 1 ? "arquivo selecionado" : "arquivos selecionados"}</span>
                          <button type="button" onClick={clearAllArtFiles} disabled={uploadState.isUploading} className="text-xs font-medium text-red-500 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50">Limpar todos</button>
                        </div>
                        {artFiles.map((art) => (
                          <div key={art.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 bg-green-50 border border-green-200 rounded-xl p-3">
                            {art.preview
                              ? <button type="button" className="group relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg border border-green-200 bg-white" onClick={() => setLightboxArt(art)} aria-label={`Ampliar prévia de ${art.file.name}`}><img src={art.preview} alt={`Prévia de ${art.file.name}`} className="h-full w-full object-cover transition group-hover:scale-105" /><span className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/55 px-1 py-0.5 text-[9px] font-semibold text-white opacity-0 transition group-hover:opacity-100">Ampliar</span></button>
                              : <div className="w-16 h-16 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0"><FileText className="w-8 h-8 text-green-600" /></div>}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-green-800 truncate">{art.file.name}</p>
                              <p className="text-xs text-green-600 mt-0.5">{(art.file.size / 1024 / 1024).toFixed(2)} MB</p>
                              <div className="flex items-center gap-1 mt-1"><CheckCircle2 className="w-3.5 h-3.5 text-green-600" /><span className="text-xs text-green-700 font-medium">Arquivo selecionado</span></div>
                            </div>
                            <button type="button" onClick={() => removeArtFile(art.id)} className="text-gray-400 hover:text-red-500" aria-label={`Remover ${art.file.name}`}>✕</button>
                            <p className="col-span-3 mt-1 w-full px-0 py-0 text-[10px] leading-tight text-gray-900">
                              A qualidade da impressão dependerá estritamente da resolução original do seu arquivo, não sendo de nossa responsabilidade quaisquer distorções ou pixels aparentes decorrentes de artes enviadas em baixa qualidade.
                            </p>
                            {art.professionalNotice && !art.file.name.toLowerCase().endsWith(".pdf") && (
                              <p className="col-span-3 mt-1 w-full rounded-lg border border-blue-200 bg-blue-50 px-2 py-1.5 text-[10px] leading-tight text-blue-700">{art.professionalNotice}</p>
                            )}
                          </div>
                        ))}
                        <div id="art-files-confirmation" className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${artFilesConfirmed ? "border-green-200 bg-green-50" : "border-pink-200 bg-pink-50"}`}>
                          <p className={`text-xs ${artFilesConfirmed ? "text-green-700" : "text-pink-700"}`}>{artFilesConfirmed ? `${artFiles.length} ${artFiles.length === 1 ? "arquivo confirmado" : "arquivos confirmados"}. Você pode continuar.` : `Revise os ${artFiles.length} ${artFiles.length === 1 ? "arquivo" : "arquivos"} antes de continuar.`}</p>
                          {!artFilesConfirmed && <Button type="button" size="sm" onClick={confirmArtFiles} className="h-8 bg-pink-600 text-xs hover:bg-pink-700">Confirmar e continuar</Button>}
                        </div>
                      </div>
                    )}
                    {uploadState.isUploading && (
                      <div className="space-y-1 mt-1">
                        <div className="flex items-center justify-between text-xs text-gray-500">
                          <span>{uploadQueue ? `Enviando arquivo ${uploadQueue.current} de ${uploadQueue.total}: ${uploadQueue.fileName}` : `Enviando... ${uploadState.currentChunk}/${uploadState.totalChunks} partes`}</span>
                          <span>{uploadQueue ? Math.round(((uploadQueue.completed + uploadState.progress / 100) / uploadQueue.total) * 100) : uploadState.progress}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-1.5">
                          <div
                            className="bg-pink-500 h-1.5 rounded-full transition-all duration-300"
                            style={{ width: `${uploadQueue ? Math.round(((uploadQueue.completed + uploadState.progress / 100) / uploadQueue.total) * 100) : uploadState.progress}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          className="text-xs text-gray-400 hover:text-red-500 underline"
                          onClick={cancelUpload}
                        >
                          Cancelar envio
                        </button>
                      </div>
                    )}
                    {artUploadSuccess && !uploadState.isUploading && (
                      <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 px-3 py-3 animate-pulse" aria-live="polite">
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-green-100"><CheckCircle2 className="h-5 w-5 text-green-600" /></div>
                        <div><p className="text-sm font-semibold text-green-800">Envio concluído com sucesso!</p><p className="text-xs text-green-700">{artUploadSuccess} {artUploadSuccess === 1 ? "arquivo foi enviado" : "arquivos foram enviados"} e serão incluídos no pedido.</p></div>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      <span>Dica: Use arquivos em alta resolução para melhor qualidade de impressão.</span>
                    </div>
                  </>
                )}

                {fileMode === "link" && (
                  <div className="space-y-3">
                    <div className="border-2 border-dashed border-gray-300 rounded-xl p-4">
                      <div className="flex items-center gap-3">
                        <Link2 className="w-5 h-5 text-gray-400 flex-shrink-0" />
                        <Input
                          type="url"
                          placeholder="https://chatgpt.com/minhaarte"
                          value={artLink}
                          onChange={e => {
                            setArtLink(e.target.value);
                            // Avança automaticamente quando o link parece válido
                            if (e.target.value.startsWith("http")) {
                              requestAdvanceToNextPendingStep();
                            }
                          }}
                          className="text-sm flex-1"
                        />
                      </div>
                    </div>
                    <p className="text-xs text-gray-500">Aceitamos links do Google Drive, Dropbox, OneDrive, WeTransfer, Canva, ChatGPT e outros.</p>
                    {artLink && (
                      <div className="flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                        <CheckCircle2 className="w-4 h-4 text-green-600" />
                        <span className="text-xs text-green-700">Link adicionado</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs text-gray-500">
                      <Lightbulb className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      <span>Dica: Use arquivos em alta resolução para melhor qualidade de impressão.</span>
                    </div>
                  </div>
                )}


              </div>
            </AccordionStep>}

            {/* ── Prazo de Produção ── */}
            {deliveryOptions && deliveryOptions.length > 0 && (
            <AccordionStep
              id="prazo"
              number={prazoStepIdx + 1}
              title="Prazo de produção"
              isOpen={!!openSteps[prazoStepIdx]}
              onToggle={() => toggleStep(prazoStepIdx)}
              summary={selectedDeliveryOption ? selectedDeliveryOption.name : undefined}
            >
                <div className="mt-3 space-y-2">
                  {deliveryOptions.map((opt: any) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setSelectedDeliveryOption(opt);
                        requestAdvanceToNextPendingStep();
                      }}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-sm transition-all duration-800 ${
                        selectedDeliveryOption?.id === opt.id
                          ? "border-pink-500 bg-pink-50 shadow-sm"
                          : "border-gray-200 bg-white hover:border-pink-300"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                          selectedDeliveryOption?.id === opt.id ? "border-pink-500" : "border-gray-300"
                        }`}>
                          {selectedDeliveryOption?.id === opt.id && <div className="w-2 h-2 rounded-full bg-pink-500" />}
                        </div>
                        <div className="text-left">
                          <span className={`font-medium block ${
                            selectedDeliveryOption?.id === opt.id ? "text-pink-700" : "text-gray-800"
                          }`}>
                            {opt.name}
                          </span>
                          {opt.daysToDeliver > 0 && (
                            <span className="text-xs text-gray-400">
                              {opt.daysToDeliver === 1 ? "24 horas" : `${opt.daysToDeliver} dias úteis`}
                            </span>
                          )}
                        </div>
                      </div>
                      {(opt.pricePerM2 ?? 0) > 0 && (
                        <span className="text-green-600 font-semibold text-xs flex-shrink-0">
                          +R$ {getProductionDeadlineSurcharge({
                            rate: opt.pricePerM2,
                            calculationType: product?.calculationType,
                            billedArea: deadlineBilledArea,
                            linearMeters: deadlineLinearMeters,
                          }).toFixed(2)}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </AccordionStep>
            )}

            {/* ── Opções de Entrega ── */}
            {!hasActiveCartShipping && <div id="delivery-options-anchor" className="scroll-mt-24">
            <AccordionStep
              id="delivery-options"
              number={deliveryStepIdx + 1}
              title="Opções de Entrega"
              isOpen={!!openSteps[deliveryStepIdx]}
              onToggle={() => toggleStep(deliveryStepIdx)}
              summary={selectedShipping
                ? (selectedShipping.fixedType === 'pickup' || selectedShipping.id === 'retirada'
                    ? 'Retirada na Loja'
                    : `${selectedShipping.company} — R$ ${selectedShipping.price.toFixed(2)}`)
                : undefined}
            >
              <div className="mt-3 space-y-2">
                <p className="text-xs text-gray-500 mb-3">Escolha como deseja receber seu pedido</p>

                {/* ─── Retirada na Loja: SEMPRE FIXA NO TOPO ─── */}
                {(() => {
                  const isPickupSel = selectedShipping?.fixedType === 'pickup' || selectedShipping?.id === 'retirada';
                  const pickupQuote = (shippingQuotes.find((quote) => quote.id === 'retirada' || quote.fixedType === 'pickup') ?? { id: 'retirada', name: 'Retirar na Loja', company: '', price: 0, deliveryDays: 0, fixedType: 'pickup' }) as any;
                  const pickupPrice = Number(pickupQuote.price ?? 0);
                  const pickupPriceLabel = pickupPrice < 0 ? `Desconto de R$ ${Math.abs(pickupPrice).toFixed(2)}` : pickupPrice === 0 ? 'Grátis' : `R$ ${pickupPrice.toFixed(2)}`;
                  return (
                    <div className="space-y-2">
                      <button
                        key="pickup-fixed"
                        type="button"
                        onClick={() => {
                          if (isPickupSel) {
                            setSelectedShipping(null);
                          } else {
                            handleShippingOptionSelect(pickupQuote);
                            // Limpar CEP ao selecionar retirada
                            setCep('');
                            setShippingQuotes([]);
                            setShippingCalculated(false);
                            setCepError(null);
                            setCepAddress(null);
                            setOpenSteps({});
                          }
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all duration-800 ${
                          isPickupSel
                            ? 'border-pink-500 bg-pink-50 shadow-sm'
                            : 'border-gray-200 bg-white hover:border-pink-300'
                        }`}
                      >
                        <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${isPickupSel ? 'border-pink-500' : 'border-gray-300'}`}>
                          {isPickupSel && <div className="w-2 h-2 rounded-full bg-pink-500" />}
                        </div>
                        <span className="flex-shrink-0">
                          <Store className="w-4 h-4 text-green-600" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm font-medium ${isPickupSel ? 'text-pink-700' : 'text-gray-800'}`}>Retirar na Loja</p>
                          <p className="text-xs text-gray-500">Retirada Presencial — {pickupPriceLabel}</p>
                        </div>
                        <span className={`text-sm font-bold flex-shrink-0 ${pickupPrice < 0 ? 'text-pink-700' : 'text-green-600'}`}>{pickupPriceLabel}</span>
                      </button>

                      {isPickupSel && (
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 space-y-2">
                          <div className="flex items-start gap-2">
                            <Store className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-blue-900">Endereço da Loja</p>
                              <p className="text-xs text-blue-700 leading-relaxed mt-0.5">Av. Ver. Antônio Ferreira dos Santos, 651 — Braga, Cabo Frio — RJ, 28908-200</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-2">
                            <Clock className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-blue-900">Horário de Funcionamento</p>
                              <p className="text-xs text-blue-700 leading-relaxed mt-0.5">Segunda a Sexta: 09:00 — 12:00 e 13:30 — 18:00<br />Sábado e Domingo: Fechado</p>
                            </div>
                          </div>
                          <div className="flex items-start gap-2 pt-1 border-t border-blue-200">
                            <MessageCircle className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                              <p className="text-xs font-semibold text-blue-900">Telefone</p>
                              <p className="text-xs text-blue-700">(22) 99945-9596</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Separador */}
                <div className="flex items-center gap-2 my-2">
                  <div className="flex-1 h-px bg-gray-100" />
                  <span className="text-xs text-gray-400">ou calcule o frete</span>
                  <div className="flex-1 h-px bg-gray-100" />
                </div>

                <DeliveryQuickFields
                  idPrefix="product-delivery"
                  cep={cep}
                  onCepChange={(value) => {
                    const formatted = value.length > 5 ? `${value.slice(0, 5)}-${value.slice(5)}` : value;
                    setCep(formatted);
                    setCepError(null);
                    clearDeliverySnapshot();
                    setMapNeedsConfirmation(value.length === 8);
                    if (value.length === 8) setTimeout(() => { void handleCepSearch(value); }, 100);
                    else {
                      setShippingQuotes([]);
                      setShippingCalculated(false);
                      if (selectedShipping && selectedShipping.fixedType !== 'pickup' && selectedShipping.id !== 'retirada') setSelectedShipping(null);
                    }
                  }}
                  onCepSubmit={() => { void handleCepSearch(); }}
                  onOpenMap={() => {
                    if (!destinationLocation) setDestinationLocation(DEFAULT_DELIVERY_MAP_LOCATION);
                    setDestinationAddressInput(destinationAddressInput || "Cabo Frio, RJ");
                    setShowDestinationMap(true);
                  }}
                  onLocationStart={clearDeliverySnapshot}
                  loading={cepLoading || calculateShippingMutation.isPending}
                  onUseLocation={async (address: ReverseGeocodedLocation, coordinates) => {
                    clearDeliverySnapshot();
                    const clean = address.postcode.replace(/\D/g, "").slice(0, 8);
                    setDestinationLocation(coordinates);
                    const gpsDisplayAddress = [address.street && `${address.street}${address.number ? `, ${address.number}` : ""}`, address.city, address.state].filter(Boolean).join(", ");
                    setDestinationAddressInput(address.formatted);
                    setCepAddress(gpsDisplayAddress || "Localização encontrada");
                    setDeliveryNumber(address.number || "");
                    setDeliveryNeighborhood("");
                    setDeliveryComplement("");
                    setDeliveryReference("");
                    setCep(clean.length === 8 ? `${clean.slice(0, 5)}-${clean.slice(5)}` : "");
                    setShowDestinationMap(clean.length !== 8);
                    setMapNeedsConfirmation(clean.length !== 8);
                    localStorage.setItem("checkout_delivery_address", JSON.stringify({ customerId: customerProfile?.id, zipCode: clean, street: address.street, number: address.number || "", complement: "", reference: "", neighborhood: "", city: address.city, state: address.state, latitude: coordinates.latitude, longitude: coordinates.longitude }));
                    if (clean.length === 8) {
                      setCepLoading(true);
                      try { await doCalculateShipping(clean, quantity, shippingQuotesRef.current, coordinates); localStorage.setItem("checkout_cep", clean); setShowAddressModal(true); }
                      catch { setCepError("Não foi possível calcular o frete para sua localização."); }
                      finally { setCepLoading(false); }
                    }
                  }}
                />
                {cepError && !mapNeedsConfirmation && (
                  <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mt-1">
                    <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                    <p className="text-xs text-red-700">{cepError}</p>
                  </div>
                )}
                {cepAddress && (
                  <div className="mt-3.5 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-600" />
                      <p className="min-w-0 flex-1 leading-5">{formatDeliveryAddressLabel(cepAddress, deliveryNeighborhood, deliveryNumber, deliveryReference, deliveryComplement)}</p>
                    </div>
                    <div className="mt-2 flex justify-end border-t border-green-200 pt-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs font-semibold text-pink-700 hover:bg-white/70 hover:text-pink-800"
                        onClick={() => setShowAddressModal(true)}
                        aria-label="Editar endereço de entrega"
                      >
                        Editar
                      </Button>
                    </div>
                  </div>
                )}
                {showDestinationMap && destinationLocation && <DeliveryLocationModal
                  open={showDestinationMap}
                  onOpenChange={setShowDestinationMap}
                  addressInput={destinationAddressInput}
                  onAddressInputChange={setDestinationAddressInput}
                  onSearch={async () => {
                    const cleanCep = cep.replace(/\D/g, "");
                    if ((mapNeedsConfirmation || !cleanCep) && destinationAddressInput.trim()) {
                      try { setDestinationLocation(await geocodeAddress(destinationAddressInput.trim())); } catch { setCepError("Não foi possível localizar esse endereço. Tente outro termo."); }
                      return;
                    }
                    if (mapNeedsConfirmation) return;
                    setDestinationLocation(null);
                    void doCalculateShipping(cleanCep, quantity, shippingQuotesRef.current, null);
                  }}
                  latitude={destinationLocation.latitude}
                  longitude={destinationLocation.longitude}
                  distanceKm={routeDistanceKm}
                  onPositionChange={(latitude, longitude, address) => {
                    const next = { latitude, longitude };
                    setDestinationLocation(next);
                    const normalizedPostcode = address?.postcode?.replace(/\D/g, "").slice(0, 8) ?? "";
                    const sameCityAsPreviousCep = !address?.city || !cepAddress || cepAddress.toLocaleLowerCase().includes(address.city.toLocaleLowerCase());
                    const nextCep = normalizedPostcode.length === 8
                      ? normalizedPostcode
                      : sameCityAsPreviousCep ? cep.replace(/\D/g, "") : "";
                    if (normalizedPostcode.length === 8) {
                      setCep(`${normalizedPostcode.slice(0, 5)}-${normalizedPostcode.slice(5)}`);
                      localStorage.setItem("checkout_cep", normalizedPostcode);
                    } else if (!sameCityAsPreviousCep) {
                      setCep("");
                      setShippingCalculated(false);
                      setSelectedShipping(null);
                    }
                    if (address) {
                      const typedNumber = destinationAddressInput.match(/(?:,|\s|n[ºo]?\.?\s*)?(\d{1,6})(?:\s|$)/i)?.[1] ?? "";
                      const formatted = address.number ? address.formatted : `${address.formatted}${typedNumber ? `, ${typedNumber}` : ""}`;
                      setDeliveryNumber(address.number || typedNumber || deliveryNumber);
                      setDeliveryNeighborhood("");
                      setDeliveryComplement("");
                      setDestinationAddressInput(formatted);
                      setCepAddress([address.street && `${address.street}${address.number ? `, ${address.number}` : typedNumber ? `, ${typedNumber}` : ""}`, address.city, address.state].filter(Boolean).join(", "));
                      localStorage.setItem("checkout_delivery_address", JSON.stringify({
                        customerId: customerProfile?.id,
                        zipCode: nextCep,
                        street: address.street,
                        number: address.number || typedNumber || deliveryNumber,
                        complement: deliveryComplement,
                        reference: deliveryReference,
                        neighborhood: "",
                        city: address.city,
                        state: address.state,
                        latitude,
                        longitude,
                      }));
                    }
                    if (nextCep.length === 8 && !mapNeedsConfirmation) {
                      void doCalculateShipping(nextCep, quantity, shippingQuotesRef.current, next);
                    }
                  }}
                  onConfirm={() => {
                    const confirmedCep = cep.replace(/\D/g, "");
                    setMapNeedsConfirmation(false);
                    if (confirmedCep.length === 8 && destinationLocation) {
                      void doCalculateShipping(confirmedCep, quantity, shippingQuotesRef.current, destinationLocation)
                        .then(() => setShowAddressModal(true))
                        .catch(() => setCepError("Não foi possível calcular o frete para esta localização."));
                    } else {
                      setShowAddressModal(true);
                    }
                  }}
                />}

                <DeliveryAddressModal
                  open={showAddressModal}
                  onOpenChange={setShowAddressModal}
                  addressLabel={formatDeliveryAddressLabel(cepAddress || destinationAddressInput, deliveryNeighborhood, deliveryNumber, deliveryReference, deliveryComplement)}
                  neighborhood={deliveryNeighborhood}
                  number={deliveryNumber}
                  complement={deliveryComplement}
                  reference={deliveryReference}
                  onNeighborhoodChange={(value) => {
                    setDeliveryNeighborhood(value);
                    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
                    const next = { ...saved, neighborhood: value };
                    localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
                    localStorage.setItem("cart_delivery_address", JSON.stringify(next));
                  }}
                  onNumberChange={(value) => {
                    setDeliveryNumber(value);
                    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
                    const next = { ...saved, number: value };
                    localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
                    localStorage.setItem("cart_delivery_address", JSON.stringify(next));
                  }}
                  onComplementChange={(value) => {
                    setDeliveryComplement(value);
                    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
                    const next = { ...saved, complement: value };
                    localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
                    localStorage.setItem("cart_delivery_address", JSON.stringify(next));
                  }}
                  onReferenceChange={(value) => {
                    setDeliveryReference(value);
                    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
                    const next = { ...saved, reference: value };
                    localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
                    localStorage.setItem("cart_delivery_address", JSON.stringify(next));
                  }}
                  onSave={() => {
                    const saved = JSON.parse(localStorage.getItem("checkout_delivery_address") || "{}");
                    const next = {
                      ...saved,
                      customerId: customerProfile?.id ?? saved.customerId,
                      number: deliveryNumber,
                      neighborhood: deliveryNeighborhood.trim(),
                      complement: deliveryComplement,
                      reference: deliveryReference,
                    };
                    localStorage.setItem("checkout_delivery_address", JSON.stringify(next));
                    localStorage.setItem("cart_delivery_address", JSON.stringify(next));
                    setShowAddressModal(false);
                    if (customerProfile) {
                      void updateCustomerProfile.mutateAsync({ addressReference: deliveryReference, addressNumber: deliveryNumber, addressComplement: deliveryComplement || undefined, addressNeighborhood: deliveryNeighborhood });
                    }
                    scrollToDeliveryOptions();
                  }}
                  onFillLater={() => { setShowAddressModal(false); scrollToDeliveryOptions(); }}
                />

                {shippingCalculated && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-sky-100 bg-sky-50 px-3 py-2" role="status" aria-live="polite">
                    <div className="flex min-w-0 items-center gap-2">
                      <Package className="h-4 w-4 shrink-0 text-sky-600" />
                      <span className="text-xs text-sky-900">Peso total considerado no frete</span>
                    </div>
                    <span className="whitespace-nowrap text-xs font-semibold text-sky-800">{formattedShippingWeight} kg</span>
                  </div>
                )}
                {combinedShippingWarning && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800" role="status" aria-live="polite">
                    {combinedShippingWarning}
                  </div>
                )}

                {/* Estado antes de calcular */}
                {!shippingCalculated && !cepLoading && (
                  <div className="text-center py-3 text-gray-400">
                    <Truck className="w-6 h-6 mx-auto mb-1 opacity-30" />
                    <p className="text-xs">Digite seu CEP para ver as opções de entrega</p>
                  </div>
                )}

                {/* Calculando */}
                {(cepLoading || calculateShippingMutation.isPending) && (
                  <div className="text-center py-4 text-gray-400">
                    <Loader2 className="w-7 h-7 mx-auto mb-1.5 animate-spin text-orange-500" />
                    <p className="text-sm">Calculando opções de entrega...</p>
                  </div>
                )}

                {/* Opções calculadas — filtra pickup para não duplicar com o botão fixo acima */}
                {shippingCalculated && shippingQuotes
                  .filter(opt => opt.fixedType !== 'pickup')
                  .map(opt => {
                  const isSel = selectedShipping && String(selectedShipping.id) === String(opt.id);
                  const productionDays = Number(selectedDeliveryOption?.daysToDeliver ?? 0);
                  const deliveryDaysNum = Number(opt.deliveryDays ?? 0);
                  const totalDays = Math.round(productionDays + deliveryDaysNum);
                  const presentation = getShippingPresentation(opt, productionDays);
                  const shippingServiceLabel = presentation.title;
                  const deadlineText = presentation.deadline;
                  return (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => {
                        handleShippingOptionSelect(opt);
                      }}
                      className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl border text-left transition-all ${
                        isSel
                          ? "border-pink-500 bg-pink-50 shadow-sm"
                          : "border-gray-200 bg-white hover:border-pink-300"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${isSel ? "border-pink-500" : "border-gray-300"}`}>
                        {isSel && <div className="w-2 h-2 rounded-full bg-pink-500" />}
                      </div>
                      <span className="flex-shrink-0 text-gray-500">
                        {presentation.icon === "moto" ? <Bike className="w-4 h-4 text-pink-500" />
                          : presentation.icon === "car" ? <CarFront className="w-4 h-4 text-pink-500" />
                            : <Truck className="w-4 h-4" />}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className={`truncate text-[11px] font-semibold tracking-wide ${isSel ? "text-pink-700" : "text-gray-800"}`} title={`${shippingServiceLabel} — ${deadlineText}`}>
                          {shippingServiceLabel}{deadlineText ? ` — ${deadlineText}` : ''}
                        </p>
                      </div>
                      <span className={`text-sm font-bold flex-shrink-0 ${isSel ? "text-pink-600" : "text-gray-700"}`}>
                        {opt.price === 0 ? <span className="text-green-600">Grátis</span> : `R$ ${opt.price.toFixed(2)}`}
                      </span>
                    </button>
                  );
                })}

                {shippingCalculated && shippingQuotes.filter(q => q.fixedType !== 'pickup').length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-3">Nenhuma transportadora disponível para este CEP.</p>
                )}

                {/* Aviso institucional da gráfica */}
                {shippingCalculated && shippingQuotes.some(q => q.fixedType === 'local') && (
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                    *Prazos válidos para arquivos enviados com arte aprovada até as {cutoffTime}. Pedidos de grandes formatos ou altas tiragens podem sofrer acréscimo de prazo após análise técnica.
                  </p>
                )}

                {shippingCalculated && shippingQuotes.some(q => !q.isFixed) && (
                  <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                    *Previsão estimada após a confirmação da produção, sujeita à operação da transportadora.
                  </p>
                )}


              </div>
            </AccordionStep>
            </div>}

            {/* Termos */}
            <div id="terms">
              <TermsAcceptance checked={acceptedTerms} onCheckedChange={handleTermsChange} />
              {validationError && (
                <div className="mt-2 flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
                  <p className="text-sm text-red-700">{validationError}</p>
                </div>
              )}
            </div>

          </div>

         {/* ═══════════════════════════════════════════════════════════════
             COLUNA DIREITA — Resumo do Pedido
         ═══════════════════════════════════════════════════════════════ */}
          <div className="h-fit space-y-4 lg:sticky lg:top-4">
             <div id="product-order-summary" className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden scroll-mt-24" style={{ paddingTop: "0px", paddingBottom: "20px", paddingLeft: "1px" }}>

              {/* Header do resumo */}
              <div className="border-b border-gray-100">
                <button
                  type="button"
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pink-500"
                  onClick={() => setIsOrderSummaryOpen((current) => !current)}
                  aria-expanded={isOrderSummaryOpen}
                  aria-controls="product-order-summary-content"
                >
                  <span className="flex items-center gap-2"><ShoppingCart className="h-4 w-4 text-pink-600" aria-hidden="true" /><span className="font-bold text-gray-900">Resumo do pedido</span></span>
                  {isOrderSummaryOpen ? <ChevronUp className="h-4 w-4 text-gray-400" aria-hidden="true" /> : <ChevronDown className="h-4 w-4 text-gray-400" aria-hidden="true" />}
                </button>
              </div>

              {isOrderSummaryOpen && <div id="product-order-summary-content">
              <div className="px-5 py-4 space-y-3">
                {/* Produto */}
                <div className="flex gap-3 pb-3 border-b border-gray-100">
                  {product.imageUrl && (
                    <img src={product.imageUrl} alt={displayName} className="w-14 h-14 object-cover rounded-lg flex-shrink-0 border border-gray-100" />
                  )}
                  <div>
                    <p className="text-xs text-gray-400">Produto</p>
                    <p className="text-sm font-bold text-gray-900">{displayName}</p>
                  </div>
                </div>

                {/* Variações selecionadas (sistema variationTypes) */}
                {variationTypes && variationTypes.length > 0 && Object.keys(selectedVariations).length > 0 && (
                  <div className="space-y-1.5 pb-3 border-b border-gray-100">
                    {(variationTypes as any[]).map((vtype: any) => {
                      const selOptId = selectedVariations[vtype.id];
                      const selOpt = (vtype.options ?? []).find((o: any) => o.id === selOptId);
                      if (!selOpt) return null;
                      return (
                        <div key={vtype.id} className="flex justify-between gap-2">
                          <span className="text-xs text-gray-400 flex-shrink-0">{vtype.name}</span>
                          <span className="text-xs font-medium text-gray-700 text-right truncate max-w-[120px]">{selOpt.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Atributos selecionados dinamicamente */}
                {selectedAttrsForSummary.length > 0 && (
                  <div className="space-y-1.5 pb-3 border-b border-gray-100">
                    {selectedAttrsForSummary.map((a, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span className="text-xs text-gray-400 flex-shrink-0">{a.name}</span>
                        <span className="text-xs font-medium text-gray-700 text-right truncate max-w-[120px]">{a.value}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Medidas */}
                {isM2 && area > 0 && (
                  <div className="pb-3 border-b border-gray-100 space-y-1">
                    <div className="flex justify-between gap-2">
                      <span className="text-xs text-gray-400">Medidas</span>
                      <span className="text-xs font-medium text-gray-700">{dimWidth} × {dimHeight} m</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-xs text-gray-400">Área total</span>
                      <span className="text-xs font-medium text-gray-700">{area.toFixed(2)} m²</span>
                    </div>
                  </div>
                )}

                {/* Prazo de produção selecionado */}
                {selectedDeliveryOption && (
                  <div className="flex justify-between gap-2 pb-2 border-b border-gray-100">
                    <span className="text-xs text-gray-400 flex-shrink-0">Prazo</span>
                    <span className="text-xs font-medium text-gray-700 text-right">
                      {selectedDeliveryOption.daysToDeliver === 1 ? "24h" : `${selectedDeliveryOption.daysToDeliver}d úteis`}
                    </span>
                  </div>
                )}

                {/* Entrega */}
                {!hasActiveCartShipping && summaryShipping && (
                  <div className="flex justify-between gap-2 pb-2 border-b border-gray-100">
                    <span className="inline-flex items-center gap-1 text-xs text-gray-400 flex-shrink-0">Entrega <Tooltip><TooltipTrigger asChild><button type="button" className="inline-flex rounded-full" aria-label="Ver regra do frete"><Info className="h-3.5 w-3.5" /></button></TooltipTrigger><TooltipContent side="top" className="max-w-[280px]">{productShippingTooltip}</TooltipContent></Tooltip></span>
                    <div className="text-right">
                      <span className={`text-xs font-medium block truncate max-w-[130px] ${shippingSummary.isFree ? "text-green-600" : "text-gray-700"}`}>
                        {shippingModeLabel}
                      </span>
                      <span className={`text-xs ${shippingSummary.isFree ? "text-green-600" : "text-gray-400"}`}>
                        {shippingSummary.label}
                      </span>
                    </div>
                  </div>
                )}

                {/* Previsão de Entrega */}
                {deliveryForecast && (
                  <div className="pb-2 border-b border-gray-100">
                    <div className="flex items-center gap-1.5 mb-1">
                      <Clock className="w-3.5 h-3.5 text-orange-500 flex-shrink-0" />
                      <span className="text-xs font-semibold text-gray-700">Previsão de Entrega</span>
                    </div>
                    {deliveryForecast.type === 'pickup' ? (
                      <div className="bg-blue-50 rounded-lg px-3 py-2 space-y-0.5">
                        <p className="text-xs font-semibold text-blue-800">
                          {formatDeliveryDate(deliveryForecast.date)}
                        </p>
                        <p className="text-xs text-blue-600">
                          Disponível para retirada na loja
                        </p>
                        {deliveryForecast.totalDays > 0 && (
                          <p className="text-xs text-blue-500">
                            {deliveryForecast.totalDays === 1 ? "Após 24h de produção" : `Após ${deliveryForecast.totalDays}d úteis de produção`}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="bg-orange-50 rounded-lg px-3 py-2 space-y-0.5">
                        <p className="text-xs font-semibold text-orange-800">
                          {formatDeliveryDate(deliveryForecast.date)}
                        </p>
                        <p className="text-xs text-orange-600">
                          {deliveryForecast.totalDays === 1
                            ? "Receba em 1 dia útil"
                            : `Receba em ${deliveryForecast.totalDays} dias úteis`}
                        </p>
                        {(deliveryForecast as any).shippingDays >= 0 && (
                          <p className="text-xs text-orange-400">
                            {(deliveryForecast as any).productionDays === 1 ? "24h" : `${(deliveryForecast as any).productionDays}d`} produção
                            {" + "}
                            {(deliveryForecast as any).shippingDays === 0 ? "entrega no mesmo dia" : `${(deliveryForecast as any).shippingDays}d transporte`}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
              </div>}

              <div className="px-5 pt-4 space-y-3">
                {/* Quantidade */}
                <div className="flex items-center justify-between pb-2 border-b border-gray-100">
                  <span className="text-sm font-semibold text-gray-600">Quantidade</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => { const next = Math.max(1, q - 1); setQuantityInput(String(next)); return next; })}
                      className="w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:border-pink-400 hover:text-pink-600 transition-colors text-sm font-bold"
                      aria-label="Diminuir quantidade"
                    >−</button>
                    <Input
                      aria-label="Quantidade"
                      inputMode="numeric"
                      type="text"
                      value={quantityInput}
                      onChange={(event) => {
                        const rawValue = event.target.value.replace(/\D/g, "");
                        setQuantityInput(rawValue);
                        if (rawValue) setQuantity(Math.max(1, Number(rawValue)));
                      }}
                      onBlur={() => {
                        const next = Math.max(1, Number(quantityInput) || 1);
                        setQuantity(next);
                        setQuantityInput(String(next));
                      }}
                      className="h-8 w-16 border-gray-200 bg-gray-50 px-1 text-center text-sm font-semibold text-gray-800"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => { const next = q + 1; setQuantityInput(String(next)); return next; })}
                      className="w-7 h-7 rounded-full border border-gray-200 flex items-center justify-center text-gray-600 hover:border-pink-400 hover:text-pink-600 transition-colors text-sm font-bold"
                      aria-label="Aumentar quantidade"
                    >+</button>
                  </div>
                </div>
                {productQuantityWarning && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-800">
                    <AlertTriangle className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    {productQuantityWarning}
                  </div>
                )}
                {nextTierMessage && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-5 text-amber-800">
                    <Lightbulb className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
                    {nextTierMessage}
                  </div>
                )}

                {/* Totais */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-sm font-semibold text-gray-600">Subtotal</span>
                    <span className="font-medium">R$ {subtotal.toFixed(2)}</span>
                  </div>
                  {deliveryTax > 0 && (
                    <div className="flex justify-between gap-3 text-sm">
                      <span className="text-gray-600">Urgência</span>
                      <span className="font-medium text-green-600 text-right">
                        {formatProductionDeadlineSurcharge({
                          rate: selectedDeliveryOption?.pricePerM2,
                          multiplier: isM2 ? deadlineBilledArea : isMetroLinear ? deadlineLinearMeters : 1,
                          unit: isM2 ? "m²" : isMetroLinear ? "metro linear" : product?.calculationType === "pacote" ? "pacote" : "unidade",
                          surcharge: deliveryTax,
                          quantity,
                        })}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-sm font-semibold text-gray-600">Entrega</span>
                    <span className={`font-medium text-right ${shippingSummary.isFree ? "text-green-600" : shippingSummary.isPending ? "text-gray-500" : ""}`}>
                      {shippingApplication.eligible && originalSummaryShippingPrice > 0 ? <><span>{shippingModeLabel} — <span className="mr-2 text-gray-400 line-through">R$ {originalSummaryShippingPrice.toFixed(2)}</span><span className="font-semibold text-emerald-600">Frete Grátis</span></span></> : shippingSummary.isPending ? shippingSummary.label : `${shippingModeLabel} — ${shippingSummary.label}`}
                    </span>
                  </div>
                  <div className="grid w-full grid-cols-1 gap-2 space-y-2 border-t border-gray-200 pt-3" aria-label="Preços informativos por forma de pagamento">
                    <div className="w-full rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2.5 text-left ring-1 ring-emerald-200">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold uppercase tracking-wide text-emerald-700">Preço especial no Pix</span>
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">à vista</span>
                      </div>
                      <p className="mt-1 font-extrabold tracking-tight text-emerald-700 text-3xl">R$ {getOrderTotal(effectivePrice * quantity, fretePrice).toFixed(2)}</p>
                    </div>
                    {acceptsCard && <div className="w-full rounded-xl border border-pink-300 bg-pink-50 px-3 py-2.5 text-left ring-1 ring-pink-200">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-xs font-bold uppercase tracking-wide text-gray-700">No cartão</span>
                        <CreditCard className="h-4 w-4 text-pink-600" aria-hidden />
                      </div>
                      <p className="mt-1 font-extrabold tracking-tight text-gray-800 text-3xl">R$ {cardTotal.toFixed(2)}</p>
                    </div>}
                  </div>
                </div>

                {/* Segurança */}
                <div className="flex items-center justify-between gap-3 rounded-xl bg-green-50 px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Shield className="h-5 w-5 flex-shrink-0 text-green-600" />
                    <div>
                      <p className="text-xs font-semibold text-green-800">Pagamento Seguro</p>
                      <p className="text-xs text-green-600">Processado pelo Mercado Pago.</p>
                    </div>
                  </div>
                  <span className="h-7 w-20 flex-shrink-0 overflow-hidden rounded-sm" aria-hidden>
                    <img
                      src="/manus-storage/mercado-pago-logo_3e251139.png"
                      alt="Mercado Pago"
                      className="h-full w-full object-cover"
                    />
                  </span>
                </div>
              </div>

              {/* Botões */}
              <div className="px-5 pb-5 space-y-2" style={{paddingTop: '20px'}}>
                <Button
                  onClick={handleAddToCart}
                  disabled={isProcessing || !canAddToCart}
                  className="w-full bg-pink-600 hover:bg-pink-700 text-white font-bold py-3 rounded-xl text-base h-12 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessing
                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />{uploadState.isUploading ? `Enviando arquivo... ${uploadState.progress}%` : "Processando..."}</>
                    : <><ShoppingCart className="w-4 h-4 mr-2" />{editingCartItem ? "Salvar alterações" : "Adicionar ao carrinho"}</>
                  }
                </Button>
                {isProcessing && uploadState.isUploading && (
                  <p className="mt-2 text-center text-xs text-gray-500" aria-live="polite">
                    Seu arquivo está sendo enviado. Aguarde a conclusão para adicionarmos o produto ao carrinho.
                  </p>
                )}
                
                {/* Botão Fazer Orçamento - apenas para operadores */}
                {isOperator && (
                  <Button
                    variant="outline"
                    className="w-full border-pink-300 text-pink-700 hover:bg-pink-50 font-semibold py-3 rounded-xl text-base h-12 gap-2"
                    onClick={() => {
                      const specs: Record<string, string> = {};
                      if (dimWidth) specs.width = dimWidth;
                      if (dimHeight) specs.height = dimHeight;
                      const params = new URLSearchParams({
                        productId: String(productId ?? ""),
                        productName: encodeURIComponent(displayName),
                        productImage: encodeURIComponent(product?.imageUrl ?? ""),
                        unitPrice: String(total),
                        quantity: String(quantity),
                        specifications: encodeURIComponent(JSON.stringify(specs)),
                        artFileUrl: encodeURIComponent(artLink || ""),
                      });
                      setLocation(`/admin/orcamentos/novo?${params.toString()}`);
                    }}
                  >
                    <FileText className="w-4 h-4" />
                    Fazer Orçamento
                  </Button>
                )}

              {/* Lista de campos pendentes */}
                {!canAddToCart && missingFields.length > 0 && (
                  <div className={`mt-4 p-4 bg-white border-2 border-pink-200 rounded-xl shadow-sm ${PENDING_FIELDS_NOTICE_MOTION}`}>
                    <div className="flex items-center gap-2 mb-3">
                      <AlertTriangle className="w-5 h-5 text-pink-500 flex-shrink-0" />
                      <p className="text-sm font-bold text-gray-900">Quase pronto! Complete os campos acima:</p>
                    </div>
                    <ul className="space-y-2">
                      {missingFields.map((field) => (
                        <li key={field.id} className="text-sm text-gray-800 flex items-start gap-3 pl-1 cursor-pointer hover:text-gray-950 transition-colors" onClick={() => scrollToField(field.id)}>
                          <CheckSquare className="w-4 h-4 text-pink-500 flex-shrink-0 mt-0.5" />
                          <span className="leading-snug">{field.message}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs text-gray-700 mt-3 pt-3 border-t border-pink-100 italic">Após preencher todos os campos, o botão será ativado automaticamente.</p>
                  </div>
                )}
              </div>
            </div>

          </div>

          <div className="lg:hidden">
            <MariaGuide compact />
          </div>

        </div>

        </div>

        <div className="hidden w-full max-w-6xl mx-auto px-4 lg:block" style={{ width: "1262px", height: "840px", paddingLeft: "10px", paddingRight: "19px" }}>
          <MariaGuide compact />
        </div>

        {lightboxArt?.preview && (
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4"
            role="dialog"
            aria-modal="true"
            aria-label={`Visualização ampliada de ${lightboxArt.file.name}`}
            onClick={() => setLightboxArt(null)}
            onKeyDown={(event) => { if (event.key === "Escape") setLightboxArt(null); }}
            tabIndex={-1}
          >
            <button type="button" className="absolute right-4 top-4 rounded-full bg-white/90 px-3 py-2 text-lg font-bold text-gray-800 shadow" onClick={() => setLightboxArt(null)} aria-label="Fechar visualização">×</button>
            <img src={lightboxArt.preview} alt={`Prévia ampliada de ${lightboxArt.file.name}`} className="max-h-[90vh] max-w-[95vw] object-contain" onClick={(event) => event.stopPropagation()} />
          </div>
        )}
        {infoImageOption && (
          <div
            className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/55 p-4 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-labelledby="variation-info-image-title"
            onClick={() => setInfoImageOption(null)}
            onKeyDown={(event) => { if (event.key === "Escape") setInfoImageOption(null); }}
            tabIndex={-1}
          >
            <div className="relative max-h-[90vh] w-full max-w-2xl overflow-hidden rounded-2xl bg-white p-4 shadow-2xl sm:p-6" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="absolute right-3 top-3 z-10 rounded-full bg-white/95 px-3 py-1 text-xl font-bold text-gray-700 shadow transition hover:text-pink-600" onClick={() => setInfoImageOption(null)} aria-label="Fechar imagem informativa">×</button>
              <h2 id="variation-info-image-title" className="pr-10 text-base font-bold text-gray-900">{infoImageOption.name}</h2>
              <p className="mt-1 text-xs text-gray-500">Imagem informativa da opção selecionada</p>
              <img src={infoImageOption.infoImageUrl} alt={`Imagem informativa de ${infoImageOption.name}`} className="mt-4 max-h-[72vh] w-full rounded-xl object-contain" />
            </div>
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
