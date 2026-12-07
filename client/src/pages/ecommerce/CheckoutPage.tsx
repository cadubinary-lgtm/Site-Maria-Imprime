import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { calculateCardPriceFromBase } from "@/lib/cardPricing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ShippingMethodSelector } from "@/components/checkout/ShippingMethodSelector";
import type { ReverseGeocodedLocation } from "@/lib/reverse-geocoding";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";
import { HOME_PRIMARY_ACTION_CLASS } from "@/lib/homeActionStyles";
import { formatCpfCnpj, formatCep, formatPhone, isValidCpfCnpj } from "@/lib/inputMasks";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { getEffectiveCartWeight } from "@/lib/print-run-weight";
import { getCartItemDimensionsCm } from "@/lib/cart-shipping-request";
import { DEFAULT_LOCAL_MOTO_LIMITS } from "@/lib/local-delivery-eligibility";
import { deliveryStateFromAddress, getEffectiveFreeShipping, resolvedShippingDistance, type PricedShippingQuote } from "@/lib/effective-free-shipping";
import { getSavedCartDeliverySnapshot, resolveCartDeliveryCoordinates } from "@/lib/cart-delivery-location";
import { SELLER_ASSOCIATED_CLIENT_KEY, SELLER_STORE_MODE_KEY, type AssociatedSellerClient } from "@/components/seller/SellerStoreBar";
import {
  ChevronRight, ChevronLeft, ChevronDown, ShoppingBag, MapPin,
  ClipboardList, CheckCircle2, Loader2, Truck, CreditCard,
  QrCode, Copy, Check, Store, AlertCircle, RefreshCw, Eye, EyeOff,
} from "lucide-react";

type Step = "dados" | "endereco" | "entrega" | "pagamento" | "revisao";
type PaymentMethod = "pix" | "cartao" | "retirada_loja";

interface FreteOption {
  id: string;
  name: string;
  description: string;
  price: number;
  days: string;
  highlight?: string;
  logo?: string;
  originalPrice?: number;
  globalFreeShippingApplied?: boolean;
  freeShippingApplied?: boolean;
}

const FRETE_OPTIONS: FreteOption[] = [
  { id: "retirada",        name: "Retirar na Loja",   description: "Retire seu pedido diretamente em nossa loja", price: 0,    days: "Conforme produção",    logo: "🏪" },
  { id: "motoboy",         name: "Moto Express",      description: "Entrega rápida via motoboy",                  price: 15,   days: "Entrega no mesmo dia*", highlight: "Entrega no mesmo dia*", logo: "🛵" },
  { id: "uber",            name: "Uber Entrega",      description: "Entrega via Uber Flash",                      price: 20,   days: "Entrega no mesmo dia*", highlight: "Entrega no mesmo dia*", logo: "🚗" },
  { id: "jadlog",          name: "Jadlog",            description: "Entrega via transportadora Jadlog",           price: 25.9, days: "3 a 5 dias úteis",      logo: "📦" },
  { id: "correios_sedex",  name: "Correios SEDEX",    description: "Entrega via Correios SEDEX",                  price: 18.5, days: "2 a 4 dias úteis",      logo: "📮" },
  { id: "correios_pac",    name: "Correios PAC",      description: "Entrega via Correios PAC",                    price: 12.3, days: "5 a 8 dias úteis",      logo: "📮" },
  { id: "transportadora",  name: "Transportadora",    description: "Entrega via transportadora parceira",         price: 35,   days: "5 a 10 dias úteis",     logo: "🚛" },
];

const STEPS: { id: Step; label: string; icon: React.ReactNode }[] = [
  { id: "dados",     label: "Dados",     icon: <ShoppingBag className="w-4 h-4" /> },
  { id: "endereco",  label: "Endereço",  icon: <MapPin className="w-4 h-4" /> },
  { id: "entrega",   label: "Entrega",   icon: <Truck className="w-4 h-4" /> },
  { id: "pagamento", label: "Pagamento", icon: <CreditCard className="w-4 h-4" /> },
  { id: "revisao",   label: "Revisão",   icon: <ClipboardList className="w-4 h-4" /> },
];

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

// ── Componente: Timer decrescente do PIX ────────────────────────────────────
function PixCountdown({ expiresAt, onExpired }: { expiresAt: number; onExpired?: () => void }) {
  const [timeLeft, setTimeLeft] = useState(() => Math.max(0, Math.floor((expiresAt - Date.now()) / 1000)));
  const notifiedRef = useState(false);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        const next = Math.max(0, Math.floor((expiresAt - Date.now()) / 1000));
        if (next <= 0) {
          clearInterval(interval);
          if (!notifiedRef[0]) {
            notifiedRef[1](true);
            onExpired?.();
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [expiresAt]);

  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");

  if (timeLeft <= 0) {
    return <p className="text-xs text-center text-red-500 font-medium">QR Code expirado.</p>;
  }
  return (
    <p className="text-xs text-center text-gray-400">
      Expira em: <span className="font-mono font-semibold text-gray-600">{mm}:{ss}</span>
    </p>
  );
}

// PIX simulado
const SIMULATED_PIX_KEY = "00020126580014BR.GOV.BCB.PIX0136grafica-ponto-digital@pix.com.br5204000053039865802BR5925Grafica Ponto Digital6009SAO PAULO62070503***6304ABCD";
const DELIVERY_ADDRESS_STORAGE_KEY = "checkout_delivery_address";

function normalizeDeliveryForecast(value: string | null | undefined): string {
  const normalized = String(value ?? "").trim();
  if (!normalized || /conforme\s+produ[cç][aã]o/i.test(normalized)) return "Após produção";
  return normalized;
}

export default function CheckoutPage() {
  const [location, setLocation] = useLocation();
  const isSellerStoreMode = typeof window !== "undefined"
    && (new URLSearchParams(window.location.search).get("sellerMode") === "1"
      || window.localStorage.getItem(SELLER_STORE_MODE_KEY) === "1");
  const [step, setStep] = useState<Step>("dados");
  const [expandedCheckoutItems, setExpandedCheckoutItems] = useState<Set<number>>(new Set());
  const toggleCheckoutItem = (id: number) => setExpandedCheckoutItems(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pixCopied, setPixCopied] = useState(false);

  // Mercado Pago — estado do pagamento real
  const [mpOrderId, setMpOrderId] = useState<number | null>(null);
  const [mpOrderNumber, setMpOrderNumber] = useState<string | null>(null); // para redirect correto
  const [pixData, setPixData] = useState<{ qrCode: string; qrCodeBase64: string; paymentId: string; expiresAt?: number } | null>(null);
  const [pixExpired, setPixExpired] = useState(false); // true quando o timer chega a zero
  const [pixStatus, setPixStatus] = useState<"pending" | "approved" | "rejected" | "error">("pending");
  const [pixPolling, setPixPolling] = useState(false);
  const [pixErrorMsg, setPixErrorMsg] = useState<string | null>(null); // erro ao gerar QR Code
  const [cardToken, setCardToken] = useState("");
  const [cardPaymentMethodId, setCardPaymentMethodId] = useState("");
  const [cardIssuerId, setCardIssuerId] = useState("");
  const [mpError, setMpError] = useState<string | null>(null);
  const [payerCpf, setPayerCpf] = useState("");

  // Dados do cliente
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");

  // Endereço
  const [zipCode, setZipCode] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [stateUF, setStateUF] = useState("");
  const [cepMessage, setCepMessage] = useState("");
  const [cepLoading, setCepLoading] = useState(false);
  const [locationCoordinates, setLocationCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const checkoutAddressEditedRef = useRef(false);
  const [isRequestingLocation, setIsRequestingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const locationGeocodeAttemptedRef = useRef(false);
  const lastCepRequestedRef = useRef("");

  useEffect(() => {
    const cep = zipCode.replace(/\D/g, "");
    if (cep.length !== 8) {
      lastCepRequestedRef.current = "";
      if (cepMessage) setCepMessage("");
      return;
    }
    if (lastCepRequestedRef.current === cep) return;
    lastCepRequestedRef.current = cep;
    void lookupCep(cep);
  }, [zipCode]);

  // Frete
  const [selectedFrete, setSelectedFrete] = useState<FreteOption | null>(null);
  const [chargeQuotes, setChargeQuotes] = useState<PricedShippingQuote[]>([]);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | null>(null);
  const [isChangingShipping, setIsChangingShipping] = useState(false);
  const [motoToCarNotice, setMotoToCarNotice] = useState(false);
  const entregaCardRef = useRef<HTMLDivElement>(null);
  const isResettingFreteRef = useRef(false); // bloqueia auto-select ao resetar frete

  // Pagamento
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const paymentMethodUserSelectedRef = useRef(false);
  // Cartão
  const [cardNumber, setCardNumber] = useState("");
  const [cardName, setCardName] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [cardInstallments, setCardInstallments] = useState("1");

  // Convidado / conta opcional
  const [guestEmail, setGuestEmail] = useState("");
  const [showInlineLogin, setShowInlineLogin] = useState(false);
  const [inlineLoginPassword, setInlineLoginPassword] = useState("");
  const [showInlineLoginPassword, setShowInlineLoginPassword] = useState(false);
  const [associatedClient, setAssociatedClient] = useState<AssociatedSellerClient | null>(null);
  const [createAccountPassword, setCreateAccountPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { adminUser } = useAdminAuth();
  // O handoff de Vendas Loja pode chegar antes de adminAuth.me resolver;
  // seller.me continua sendo a fonte autenticada para liberar o checkout.
  const isSellerCheckout = adminUser?.role === "seller" || isSellerStoreMode;
  const { data: sellerProfile } = trpc.sellers.seller.me.useQuery(undefined, { enabled: isSellerCheckout, retry: false });

  const { data: cartItems, isLoading: cartLoading } = trpc.cart.getItems.useQuery();
  const { data: publicPaymentSettings } = trpc.payment.getPublicSettings.useQuery();
  const acceptsCard = publicPaymentSettings?.cardEnabled === true;
  const maxCardInstallments = useMemo(() => {
    const limits = (cartItems ?? []).map((item: any) => {
      const value = Number(item.maxInstallments ?? 12);
      return Number.isFinite(value) ? Math.min(12, Math.max(1, value)) : 12;
    });
    return limits.length > 0 ? Math.min(...limits) : 12;
  }, [cartItems]);
  useEffect(() => {
    if (Number(cardInstallments) > maxCardInstallments) setCardInstallments("1");
  }, [cardInstallments, maxCardInstallments]);
  useEffect(() => {
    if (!acceptsCard && paymentMethod === "cartao") {
      paymentMethodUserSelectedRef.current = false;
      setPaymentMethod("pix");
    }
  }, [acceptsCard, paymentMethod]);
  const { data: motoLimits = DEFAULT_LOCAL_MOTO_LIMITS } = trpc.logistics.settings.getMotoLimits.useQuery();
  const { data: customerProfile } = trpc.customerAuth.getProfile.useQuery();
  const updateCustomerProfile = trpc.customerAuth.updateProfile.useMutation();
  const canUsePickupPayment = isSellerCheckout ? sellerProfile?.allowStorePickupPayment === true : customerProfile?.allowStorePickup === true;
  const clearPaidCart = trpc.cart.clear.useMutation();
  const createOrderMutation = trpc.checkout.createOrder.useMutation();
  const recalculateAddressShipping = trpc.logistics.shipping.calculate.useMutation();
  const createPixMutation = trpc.payment.createPixPayment.useMutation();
  const createCardMutation = trpc.payment.createCardPayment.useMutation();
  const { data: mpPublicKeyData } = trpc.payment.getPublicKey.useQuery();
  const pixStatusQuery = trpc.payment.getPixStatus.useQuery(
    { paymentId: pixData?.paymentId ?? "" },
    { enabled: !!pixData?.paymentId && pixPolling, refetchInterval: 5000 }
  );
  const trpcUtils = trpc.useUtils();
  const { data: cardPricing } = trpc.cardPricing.getPublic.useQuery();
  const customerLoginMutation = trpc.customerAuth.login.useMutation({
    onSuccess: async () => {
      await Promise.all([
        trpcUtils.customerAuth.me.invalidate(),
        trpcUtils.customerAuth.getProfile.invalidate(),
      ]);
      setInlineLoginPassword("");
      setShowInlineLogin(false);
      toast.success("Login realizado. Seus dados foram carregados no checkout.");
    },
    onError: (error) => toast.error(error.message || "E-mail ou senha incorretos."),
  });

  const checkoutCartWeightKg = (cartItems ?? []).reduce(
    (total, item: any) => total + getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)),
    0,
  );
  const checkoutMotoLimitKg = Math.max(0, Number(motoLimits.maxWeightKg ?? 0));

  useEffect(() => {
    if (!isSellerCheckout) return;
    try {
      const saved = window.localStorage.getItem(SELLER_ASSOCIATED_CLIENT_KEY);
      if (!saved) return;
      const client = JSON.parse(saved) as AssociatedSellerClient;
      setAssociatedClient(client);
      if (client.name) setFullName(client.name);
      if (client.phone || client.whatsapp) setPhone(client.phone || client.whatsapp || "");
      if (client.email) setGuestEmail(client.email);
    } catch {
      window.localStorage.removeItem(SELLER_ASSOCIATED_CLIENT_KEY);
    }
  }, [isSellerCheckout]);

  useEffect(() => {
    if (!cartItems?.length) return;
    const pickupSelected = selectedFrete?.id === "retirada" || selectedFrete?.id === "pickup";
    if (!paymentMethodUserSelectedRef.current && pickupSelected && paymentMethod !== "retirada_loja" && cartItems[0]?.selectedPaymentMethod === "retirada_loja" && canUsePickupPayment) {
      setPaymentMethod("retirada_loja");
      return;
    }
    if (!pickupSelected && paymentMethod === "retirada_loja") {
      setPaymentMethod("pix");
      return;
    }
    if (paymentMethod) return;
    setPaymentMethod(acceptsCard && cartItems[0]?.selectedPaymentMethod === "cartao" ? "cartao" : "pix");
  }, [acceptsCard, cartItems, canUsePickupPayment, paymentMethod, selectedFrete]);

  const handleShippingMethodSelected = (method: any, zipCodeUsed: string) => {
    // Ignorar callback automático do ShippingMethodSelector durante reset de frete
    if (isResettingFreteRef.current) return;
    const isPickup = method.id === "retirada" || method.id === "pickup";
    const isLocal = /moto|carro|entrega local/i.test(`${method.id} ${method.name ?? ""}`);
    const wasMoto = Boolean(selectedFrete && /moto/i.test(`${selectedFrete.id} ${selectedFrete.name}`));
    const changedToCarBecauseOfWeight = wasMoto
      && /carro/i.test(`${method.id} ${method.name ?? ""}`)
      && checkoutMotoLimitKg > 0
      && checkoutCartWeightKg > checkoutMotoLimitKg + 0.001;
    setMotoToCarNotice(changedToCarBecauseOfWeight);
    const productionDays = Math.max(...(cartItems ?? []).map((item: any) => Number(item.prazoHours ?? 0) / 24), 0);
    const transportDays = Number(method.estimatedDays ?? 0);
    const freteOption: FreteOption = {
      id: method.id,
      name: method.name,
      description: method.description,
      price: method.price,
      days: method.estimatedDays > 0
        ? `${method.estimatedDays} dia${method.estimatedDays > 1 ? 's' : ''} uteis`
        : method.estimatedHours > 0
        ? `ate ${method.estimatedHours}h`
        : isLocal && productionDays > 0
        ? `${productionDays === 1 ? "1d" : `${productionDays}d`} produção + ${transportDays === 0 ? "entrega no mesmo dia" : `${transportDays}d transporte`}`
        : "Após produção",
      logo: isPickup ? "🏪" : method.id === "moto_express" ? "🛵" : "📦",
    };
    setSelectedFrete(freteOption);
    setIsChangingShipping(false);
    if (!isPickup) setZipCode(zipCodeUsed);
    // A seleção atualiza apenas o resumo. O cliente deve revisar a etapa Entrega
    // e clicar em Continuar; a navegação para endereço/pagamento ocorre em handleNext.
  };

  // Pré-selecionar frete via query string (?freteId=motoboy)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const freteId = params.get("freteId");
    if (freteId) {
      const found = FRETE_OPTIONS.find((f) => f.id === freteId);
      if (found) setSelectedFrete(found);
    }
  }, []);

  // Pré-preencher com dados do perfil do cliente quando carregarem
  useEffect(() => {
    if (!customerProfile || isSellerCheckout) return;
    const { firstName, lastName, phone: cPhone, addressZipCode, addressStreet, addressNumber, addressComplement, addressReference, addressNeighborhood, addressCity, addressState } = customerProfile;
    const hasConfirmedDeliveryAddress = typeof window !== "undefined" && Boolean(window.localStorage.getItem(DELIVERY_ADDRESS_STORAGE_KEY));
    if (firstName || lastName) setFullName(`${firstName ?? ""} ${lastName ?? ""}`.trim());
    if (cPhone) setPhone(cPhone);
    if (hasConfirmedDeliveryAddress) return;
    if (addressZipCode) {
      const z = addressZipCode.replace(/\D/g, "");
      setZipCode(z.length === 8 ? `${z.slice(0, 5)}-${z.slice(5)}` : z);
    }
    if (addressStreet) setStreet(addressStreet);
    if (addressNumber) setNumber(addressNumber);
    if (addressComplement) setComplement(addressComplement);
    if (addressReference) setDeliveryReference(addressReference);
    if (addressNeighborhood) setNeighborhood(addressNeighborhood);
    if (addressCity) setCity(addressCity);
    if (addressState) setStateUF(addressState);
  }, [customerProfile, isSellerCheckout]);

  useEffect(() => {
    if (customerProfile?.cpfCnpj) setPayerCpf(formatCpfCnpj(customerProfile.cpfCnpj));
  }, [customerProfile?.cpfCnpj]);

  // O endereço confirmado no cálculo de frete tem prioridade sobre um endereço
  // antigo do perfil nesta sessão de compra. Assim, o checkout não recalcula ou
  // salva o pedido com um CEP diferente do endereço usado no frete.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(DELIVERY_ADDRESS_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<{
        zipCode: string;
        street: string;
        number: string;
        complement: string;
        reference: string;
        neighborhood: string;
        city: string;
        state: string;
        latitude: number;
        longitude: number;
      }>;
      const profile = customerProfile;
      if (saved.zipCode || profile?.addressZipCode) setZipCode(formatCep(saved.zipCode || profile?.addressZipCode || ""));
      if (saved.street || profile?.addressStreet) setStreet(saved.street || profile?.addressStreet || "");
      if (saved.number || profile?.addressNumber) setNumber(saved.number || profile?.addressNumber || "");
      if (saved.complement || profile?.addressComplement) setComplement(saved.complement || profile?.addressComplement || "");
      if (saved.reference || profile?.addressReference) setDeliveryReference(saved.reference || profile?.addressReference || "");
      if (saved.neighborhood || profile?.addressNeighborhood) setNeighborhood(saved.neighborhood || profile?.addressNeighborhood || "");
      if (saved.city || profile?.addressCity) setCity(saved.city || profile?.addressCity || "");
      if (saved.state || profile?.addressState) setStateUF((saved.state || profile?.addressState || "").toUpperCase().slice(0, 2));
      if (typeof saved.latitude === "number" && typeof saved.longitude === "number") {
        setLocationCoordinates({ lat: saved.latitude, lng: saved.longitude });
      }
      setCepMessage("Endereço confirmado no cálculo do frete. Confira e edite se necessário.");
    } catch {
      window.localStorage.removeItem(DELIVERY_ADDRESS_STORAGE_KEY);
    }
  }, [customerProfile]);

  const lastSyncedCartShippingRef = useRef<string | null>(null);
  useEffect(() => {
    if (!cartItems?.length) return;
    const item = cartItems[0] as any;
    if (!item.shippingMethod) {
      return;
    }
    const isPickup = item.shippingMethod === "retirada" || item.shippingMethod === "pickup";
    const shippingSignature = `${isPickup ? "retirada" : String(item.shippingMethod)}|${Number(item.shippingPrice ?? 0)}|${String(item.shippingLabel ?? "")}`;
    if (lastSyncedCartShippingRef.current === shippingSignature) return;
    lastSyncedCartShippingRef.current = shippingSignature;
    setSelectedFrete({
      id: isPickup ? "retirada" : String(item.shippingMethod),
      name: isPickup ? "Retirar na Loja" : (item.shippingLabel || "Entrega selecionada"),
      description: isPickup ? "Retire seu pedido diretamente em nossa loja" : "Forma de envio escolhida na configuração do produto",
      price: Number(item.shippingPrice ?? 0),
      days: normalizeDeliveryForecast(item.forecastLabel || "Após produção"),
      logo: isPickup ? "🏪" : "📦",
    });
    if (item.cepDestino) setZipCode(formatCep(item.cepDestino));
  }, [cartItems]);

  const getSelectedItemUnitPrice = (item: any) => {
    const pixOrResellerBase = Number(item.pixPriceAtCart ?? item.priceAtCart) || 0;
    return paymentMethod === "cartao"
      ? calculateCardPriceFromBase(pixOrResellerBase, Number(cardPricing?.cardFeePercentage ?? 0))
      : pixOrResellerBase;
  };

  const subtotal = cartItems?.reduce(
    (sum: number, item: any) => sum + getSelectedItemUnitPrice(item) * item.quantity,
    0,
  ) ?? 0;

  // Usa frete selecionado na etapa Entrega, ou frete já salvo no carrinho (selecionado na página do produto)
  const cartShippingPrice = cartItems?.[0]?.shippingPrice != null ? Number(cartItems[0].shippingPrice) : 0;
  const shippingApplication = getEffectiveFreeShipping({
    quote: selectedFrete ?? { id: cartItems?.[0]?.shippingMethod ?? undefined, price: cartShippingPrice },
    quotes: chargeQuotes,
    allProductsGlobalFreeShippingEligible: (cartItems ?? []).every((item: any) => item.globalFreeShippingEligible !== false),
    ruleValues: (cartItems ?? []).map((item: any) => item.freeShippingRules ?? {}),
    subtotal,
    weightKg: checkoutCartWeightKg,
    distanceKm: routeDistanceKm,
    state: stateUF || deliveryStateFromAddress(cartItems?.[0]?.deliveryAddress, getSavedCartDeliverySnapshot().state),
    shippingMethod: selectedFrete?.id ?? cartItems?.[0]?.shippingMethod,
    shippingLabel: selectedFrete?.name ?? cartItems?.[0]?.shippingLabel,
  });
  const fretePrice = shippingApplication.price;
  const totalPrice = subtotal + fretePrice;

  const isStorePickupSelected = selectedFrete?.id === "retirada" || selectedFrete?.id === "pickup";
  const isLocalDeliverySelected = Boolean(selectedFrete && !isStorePickupSelected && /moto|carro|entrega local/i.test(`${selectedFrete.id} ${selectedFrete.name}`));
  const shouldShowShippingOptions = !selectedFrete || isChangingShipping;

  // Retirada na loja: ocultar Endereço da barra. Outras entregas: mostrar Endereço.
  // Antes de selecionar frete (selectedFrete null): mostrar todos os steps
  const visibleSteps = isStorePickupSelected
    ? STEPS.filter((s) => s.id !== "endereco")
    : STEPS;
  const stepIndex = STEPS.findIndex((s) => s.id === step);
  // Para a barra: quando retirada na loja e está no step endereco (não deveria acontecer), mapear para entrega
  const visibleStepForBar = (step === "endereco" && isStorePickupSelected) ? "entrega" : step;
  const visibleStepIndex = visibleSteps.findIndex((s) => s.id === visibleStepForBar);

  const lookupCep = async (cep: string) => {
    if (cep.length !== 8) return;
    setCepLoading(true);
    setCepMessage("Consultando CEP…");
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepMessage("CEP não encontrado. Confira os números ou preencha o endereço manualmente.");
      } else {
        if (data.logradouro?.trim()) setStreet(data.logradouro.trim());
        if (data.bairro?.trim()) setNeighborhood(data.bairro.trim());
        if (data.localidade?.trim()) setCity(data.localidade.trim());
        if (data.uf?.trim()) setStateUF(data.uf.trim());
        setCepMessage("CEP encontrado. Endereço preenchido automaticamente.");
      }
    } catch {
      setCepMessage("Não foi possível consultar o CEP agora. Preencha o endereço manualmente.");
    } finally {
      setCepLoading(false);
    }
  };

  const handleCepBlur = () => {
    void lookupCep(zipCode.replace(/\D/g, ""));
  };

  const checkoutQuoteRequestRef = useRef(0);
  const recalculateShippingForCheckoutAddress = async (
    cep: string,
    coordinatesOverride: { lat: number; lng: number } | null = locationCoordinates,
    addressOverride?: string,
  ) => {
    if (!cartItems?.length || cep.length !== 8) return;
    const requestId = ++checkoutQuoteRequestRef.current;
    const items = cartItems as any[];
    const weight = items.reduce((total, item) => total + getEffectiveCartWeight(item) * Math.max(1, Number(item.quantity ?? 1)), 0);
    const dimensions = (index: 0 | 1 | 2, fallback: number) => Math.max(fallback, ...items.map((item) => getCartItemDimensionsCm(item)[index]));
    const itemCount = items.reduce((total, item) => total + Math.max(0, Number(item.quantity ?? 0)), 0);
    try {
      const normalizedState = stateUF || deliveryStateFromAddress(items[0]?.deliveryAddress, getSavedCartDeliverySnapshot().state);
      const savedCoordinates = coordinatesOverride ?? await resolveCartDeliveryCoordinates().then(value => value ? { lat: value.latitude, lng: value.longitude } : null);
      const result = await recalculateAddressShipping.mutateAsync({
        destinationCep: cep,
        weight: Math.max(0.001, weight),
        width: dimensions(0, 30),
        height: dimensions(1, 5),
        length: dimensions(2, 40),
        itemCount: Math.max(1, itemCount),
        subtotal: items.reduce((sum, item) => sum + Number(item.priceAtCart ?? 0) * Number(item.quantity ?? 1), 0),
        destinationState: normalizedState.length === 2 ? normalizedState : undefined,
        productFreeShippingRules: items.map((item) => item.freeShippingRules ? (typeof item.freeShippingRules === "string" ? JSON.parse(item.freeShippingRules) : item.freeShippingRules) : {}),
        allProductsGlobalFreeShippingEligible: items.every((item) => item.globalFreeShippingEligible !== false),
        destinationLatitude: savedCoordinates?.lat,
        destinationLongitude: savedCoordinates?.lng,
        destinationAddress: addressOverride || [street, number, complement, neighborhood, city, stateUF].filter(Boolean).join(", ") || undefined,
      }) as any;
      if (requestId !== checkoutQuoteRequestRef.current) return;
      setRouteDistanceKm(resolvedShippingDistance(result.distanceKm));
      const quotes = Array.isArray(result) ? result : (result.quotes ?? []);
      setChargeQuotes(quotes);
      const selectedId = selectedFrete?.id ?? String(items[0]?.shippingMethod ?? "");
      const current = quotes.find((quote: any) => String(quote.id) === selectedId);
      const isMoto = /moto/i.test(`${selectedFrete?.id ?? ""} ${selectedFrete?.name ?? ""}`);
      const replacement = isMoto && !current
        ? quotes.find((quote: any) => /carro/i.test(`${quote.name ?? ""} ${quote.company ?? ""}`))
        : current;
      const quote = replacement ?? current;
      if (quote) {
        const isPickup = quote.id === "retirada" || quote.fixedType === "pickup";
        const changedToCarBecauseOfWeight = isMoto
          && /carro/i.test(`${quote.id ?? ""} ${quote.name ?? ""} ${quote.company ?? ""}`)
          && checkoutMotoLimitKg > 0
          && weight > checkoutMotoLimitKg + 0.001;
        setMotoToCarNotice(changedToCarBecauseOfWeight);
        setSelectedFrete({
          id: isPickup ? "retirada" : String(quote.id),
          name: isPickup ? "Retirar na Loja" : (quote.name ?? quote.company ?? "Entrega"),
          description: quote.description ?? "",
          price: Number(quote.price ?? 0),
          originalPrice: Number(quote.originalPrice ?? quote.price ?? 0),
          freeShippingApplied: quote.freeShippingApplied,
          globalFreeShippingApplied: quote.globalFreeShippingApplied,
          days: (quote.deliveryDays ?? 0) > 0 ? `${quote.deliveryDays} dias úteis` : "Após produção + entrega no mesmo dia",
          logo: isPickup ? "🏪" : /moto/i.test(String(quote.name ?? "")) ? "🛵" : "📦",
        });
      } else if (selectedFrete && !/retirada|pickup/i.test(`${selectedFrete.id} ${selectedFrete.name}`)) {
        setSelectedFrete(null);
        toast.info("A opção de entrega anterior não está disponível para o novo endereço. Escolha outra forma de envio.");
      }
      checkoutAddressEditedRef.current = false;
    } catch {
      toast.error("Não foi possível recalcular o frete para o novo endereço. Confira o CEP e tente novamente.");
    }
  };

  const checkoutChargeSignature = JSON.stringify({
    items: (cartItems ?? []).map((item: any) => [item.id, item.quantity, item.priceAtCart, item.pixPriceAtCart, item.shippingWeight, item.freeShippingRules, item.customDimensions]),
    cep: zipCode.replace(/\D/g, ""), stateUF, locationCoordinates,
    method: selectedFrete?.id ?? cartItems?.[0]?.shippingMethod,
  });
  useEffect(() => {
    const cleanCep = zipCode.replace(/\D/g, "");
    if (!cartItems?.length || cleanCep.length !== 8 || isStorePickupSelected) return;
    let active = true;
    const timer = window.setTimeout(() => { if (active) void recalculateShippingForCheckoutAddress(cleanCep); }, 150);
    return () => { active = false; checkoutQuoteRequestRef.current += 1; window.clearTimeout(timer); };
  }, [checkoutChargeSignature, isStorePickupSelected]);

  const previousCheckoutCepRef = useRef("");
  useEffect(() => {
    const cleanCep = zipCode.replace(/\D/g, "");
    if (step !== "endereco" || cleanCep.length !== 8 || previousCheckoutCepRef.current === cleanCep || !checkoutAddressEditedRef.current) return;
    previousCheckoutCepRef.current = cleanCep;
    void recalculateShippingForCheckoutAddress(cleanCep);
  }, [zipCode, step]);

  const requestDeliveryLocation = () => {
    if (!navigator.geolocation) {
      setLocationMessage("Seu navegador não disponibiliza localização. Preencha o endereço manualmente.");
      return;
    }

    locationGeocodeAttemptedRef.current = false;
    setIsRequestingLocation(true);
    setLocationMessage("Aguardando sua autorização no navegador…");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocationCoordinates({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocationMessage("Localização autorizada. Buscando uma sugestão de endereço…");
        setIsRequestingLocation(false);
      },
      (error) => {
        const message = error.code === error.PERMISSION_DENIED
          ? "Localização não autorizada. Você pode preencher o endereço manualmente."
          : "Não foi possível usar sua localização agora. Você pode preencher o endereço manualmente.";
        setLocationMessage(message);
        setIsRequestingLocation(false);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  };

  const suggestAddressFromLocation = () => {
    if (!locationCoordinates || locationGeocodeAttemptedRef.current || !window.google?.maps) return;

    locationGeocodeAttemptedRef.current = true;
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ location: locationCoordinates }, (results, status) => {
      setLocationCoordinates(null);

      if (status !== "OK" || !results?.[0]) {
        setLocationMessage("Não encontramos um endereço para esta localização. Preencha os campos manualmente.");
        return;
      }

      const parts = results[0].address_components ?? [];
      const part = (type: string, useShortName = false) => {
        const match = parts.find((item) => item.types.includes(type));
        return match ? (useShortName ? match.short_name : match.long_name) : "";
      };
      const suggestedZipCode = part("postal_code").replace(/\D/g, "");
      const suggestedStreet = part("route");
      const suggestedNumber = part("street_number");
      const suggestedNeighborhood = part("sublocality_level_1") || part("sublocality") || part("neighborhood");
      const suggestedCity = part("administrative_area_level_2") || part("locality");
      const suggestedState = part("administrative_area_level_1", true);

      if (suggestedZipCode) setZipCode(suggestedZipCode.length === 8 ? `${suggestedZipCode.slice(0, 5)}-${suggestedZipCode.slice(5)}` : suggestedZipCode);
      if (suggestedStreet) setStreet(suggestedStreet);
      if (suggestedNumber) setNumber(suggestedNumber);
      if (suggestedNeighborhood) setNeighborhood(suggestedNeighborhood);
      if (suggestedCity) setCity(suggestedCity);
      if (suggestedState) setStateUF(suggestedState);

      const nextLocation = { lat: locationCoordinates.lat, lng: locationCoordinates.lng };
      const nextCep = suggestedZipCode.length === 8 ? suggestedZipCode : zipCode.replace(/\D/g, "");
      if (nextCep.length === 8) {
        previousCheckoutCepRef.current = nextCep;
        void recalculateShippingForCheckoutAddress(
          nextCep,
          nextLocation,
          [suggestedStreet, suggestedNumber, suggestedNeighborhood, suggestedCity, suggestedState].filter(Boolean).join(", "),
        );
      }

      setLocationMessage("Sugestão aplicada. Confira os campos de endereço antes de continuar.");
    });
  };

  const formatCardNumber = (val: string) =>
    val.replace(/\D/g, "").slice(0, 16).replace(/(.{4})/g, "$1 ").trim();

  const formatExpiry = (val: string) => {
    const digits = val.replace(/\D/g, "").slice(0, 4);
    if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    return digits;
  };

  const validateDados = () => {
    if (!fullName.trim() || fullName.trim().length < 3) { toast.error(isSellerCheckout ? "Informe o nome completo do cliente" : "Informe seu nome completo"); return false; }
    if (!phone.trim() || phone.replace(/\D/g, "").length < 8) { toast.error("Informe um telefone válido"); return false; }
    if (!customerProfile || isSellerCheckout) {
      if (!associatedClient && (!guestEmail.trim() || !/^[^@]+@[^@]+\.[^@]+$/.test(guestEmail.trim()))) { toast.error(isSellerCheckout ? "Informe o e-mail do cliente ou associe um cadastro do CRM" : "Informe um e-mail válido"); return false; }
      if (!isSellerCheckout && createAccountPassword && createAccountPassword.length < 6) { toast.error("A senha deve ter pelo menos 6 caracteres"); return false; }
    }
    return true;
  };

  const validateEndereco = () => {
    if (zipCode.replace(/\D/g, "").length < 8) { toast.error("Informe um CEP válido"); return false; }
    if (!street.trim()) { toast.error("Informe a rua"); return false; }
    if (!number.trim()) { toast.error("Informe o número"); return false; }
    if (isLocalDeliverySelected && !deliveryReference.trim()) { toast.error("Informe um ponto de referência para a entrega local"); return false; }
    if (!neighborhood.trim()) { toast.error("Informe o bairro"); return false; }
    if (!city.trim()) { toast.error("Informe a cidade"); return false; }
    if (!stateUF.trim() || stateUF.length !== 2) { toast.error("Informe o estado (UF)"); return false; }
    return true;
  };

  const validateEntrega = () => {
    if (!selectedFrete) { toast.error("Selecione uma opção de entrega"); return false; }
    return true;
  };

  const persistCheckoutAddress = async () => {
    if (!customerProfile || isSellerCheckout) return;
    await updateCustomerProfile.mutateAsync({
      addressZipCode: zipCode.replace(/\D/g, ""),
      addressStreet: street,
      addressNumber: number,
      addressComplement: complement,
      addressReference: deliveryReference,
      addressNeighborhood: neighborhood,
      addressCity: city,
      addressState: stateUF,
    });
  };

  const validatePagamento = () => {
    if (!paymentMethod) { toast.error("Selecione uma forma de pagamento"); return false; }
    if (paymentMethod === "retirada_loja" && !canUsePickupPayment) {
      toast.error(isSellerCheckout ? "Pagamento na retirada não está liberado para este vendedor." : "Pagamento na retirada não está disponível para sua conta.");
      return false;
    }
    if ((paymentMethod === "pix" || paymentMethod === "cartao") && !isValidCpfCnpj(payerCpf)) {
      toast.error("Informe um CPF ou CNPJ válido para processar o pagamento");
      return false;
    }
    if (paymentMethod === "cartao") {
      if (cardNumber.replace(/\s/g, "").length < 16) { toast.error("Informe o número do cartão completo"); return false; }
      if (!cardName.trim()) { toast.error("Informe o nome no cartão"); return false; }
      if (cardExpiry.length < 5) { toast.error("Informe a validade do cartão"); return false; }
      if (cardCvv.length < 3) { toast.error("Informe o CVV do cartão"); return false; }
    }
    return true;
  };

  const showExistingAccountLoginNotice = (email?: string) => {
    const normalizedEmail = email?.trim() || guestEmail.trim();
    const loginHref = normalizedEmail
      ? `/login-cliente?email=${encodeURIComponent(normalizedEmail)}`
      : "/login-cliente";

    toast.error(
      <div className="space-y-1">
        <p>Este e-mail já possui uma conta cadastrada.</p>
        <p className="flex flex-wrap items-center gap-1">
          <span className="text-gray-400">Clique aqui</span>
          <Link href={loginHref} className="font-semibold text-pink-600 hover:text-pink-700">
            Fazer login para continuar
          </Link>
        </p>
      </div>,
      { duration: 6000 },
    );
  };

  const handleNext = async () => {
      if (step === "dados") {
      if (!validateDados()) return;
      // Verificar se e-mail já está cadastrado antes de avançar
      if (!isSellerCheckout && !customerProfile && guestEmail.trim()) {
        try {
          const result = await trpcUtils.customerAuth.checkEmailExists.fetch({ email: guestEmail.trim() });
          if (result.exists) {
            showExistingAccountLoginNotice(guestEmail);
            return;
          }
        } catch {
          // Ignorar erro de rede — validação também ocorre no backend
        }
      }
      if (step === "dados" && isStorePickupSelected) {
        setStep("entrega");
        return;
      }
    }
    if (step === "entrega" && !validateEntrega()) return;
    // Após selecionar entrega: pular endereço se retirada na loja
    if (step === "entrega" && isStorePickupSelected) {
      setStep("pagamento");
      return;
    }
    if (step === "endereco" && !validateEndereco()) return;
    if (step === "endereco") {
      await persistCheckoutAddress();
    }
    if (step === "endereco" && checkoutAddressEditedRef.current) {
      await recalculateShippingForCheckoutAddress(zipCode.replace(/\D/g, ""));
    }
    if (step === "pagamento" && !validatePagamento()) return;
    const next = STEPS[stepIndex + 1];
    if (next) setStep(next.id);
  };
  const handleBack = () => {
    const prev = STEPS[stepIndex - 1];
    // Ao voltar do pagamento: pular endereço se retirada na loja
    if (prev?.id === "endereco" && isStorePickupSelected) {
      setStep("entrega");
      return;
    }
    if (prev) setStep(prev.id);
  };

  const handleCopyPix = () => {
    const code = pixData?.qrCode || "";
    navigator.clipboard.writeText(code).then(() => {
      setPixCopied(true);
      setTimeout(() => setPixCopied(false), 3000);
    });
  };

  // Gerar novo QR Code quando o timer expirar
  const handleRegeneratePix = async () => {
    if (!mpOrderId) return;
    setPixExpired(false);
    setPixData(null);
    setPixErrorMsg(null);
    setPixStatus("pending");
    try {
      const pixResult = await createPixMutation.mutateAsync({
        orderId: mpOrderId,
        payerCpf: payerCpf.replace(/\D/g, "") || undefined,
        payerEmail: customerProfile?.email || guestEmail.trim() || undefined,
        payerName: fullName.trim() || undefined,
      });
      setPixData({
        qrCode: pixResult.qrCode || "",
        qrCodeBase64: pixResult.qrCodeBase64 || "",
        paymentId: pixResult.paymentId,
        expiresAt: pixResult.expiresAt
          ? (isNaN(Date.parse(String(pixResult.expiresAt))) ? Date.now() + 30*60*1000 : Date.parse(String(pixResult.expiresAt)))
          : Date.now() + 30*60*1000,
      });
      setPixPolling(true);
      toast.success("Novo QR Code gerado com sucesso!");
    } catch (err: any) {
      const errMsg = err?.message || "Erro ao gerar novo QR Code PIX";
      setPixErrorMsg(errMsg);
      setPixStatus("error");
      toast.error(errMsg);
    }
  };

  // Polling: detectar aprovação do PIX
  useEffect(() => {
    if (!pixStatusQuery.data) return;
    const st = pixStatusQuery.data.status;
    if (st === "approved") {
      setPixStatus("approved");
      setPixPolling(false);
      void clearPaidCart.mutateAsync();
      toast.success("Pagamento PIX aprovado! Redirecionando...");
      setTimeout(() => {
        // Usar orderNumber (string) para a rota /confirmacao/:orderNumber
        if (mpOrderNumber) setLocation(`/confirmacao/${mpOrderNumber}`);
        else if (mpOrderId) setLocation(`/confirmacao/${mpOrderId}`);
      }, 2000);
    } else if (st === "rejected" || st === "cancelled") {
      setPixStatus("rejected");
      setPixPolling(false);
    }
  }, [pixStatusQuery.data, mpOrderNumber, mpOrderId]);

  // Tokenizar cartão via MP.js SDK
  const tokenizeCard = async (publicKey: string): Promise<{ token: string; paymentMethodId: string; issuerId: string } | null> => {
    try {
      const mp = new (window as any).MercadoPago(publicKey, { locale: "pt-BR" });
      const cardData = {
        cardNumber: cardNumber.replace(/\s/g, ""),
        cardholderName: cardName,
        cardExpirationMonth: cardExpiry.split("/")[0],
        cardExpirationYear: `20${cardExpiry.split("/")[1]}`,
        securityCode: cardCvv,
        identificationType: payerCpf.replace(/\D/g, "").length === 14 ? "CNPJ" : "CPF",
        identificationNumber: payerCpf.replace(/\D/g, ""),
      };
      const result = await mp.createCardToken(cardData);
      return { token: result.id, paymentMethodId: result.payment_method_id, issuerId: result.issuer_id || "" };
    } catch (err: any) {
      console.error("[MP] Tokenize error:", err);
      return null;
    }
  };

  const handleFinalize = async () => {
    if (!cartItems || cartItems.length === 0) { toast.error("Seu carrinho está vazio"); return; }
    if (!isStorePickupSelected && !validateEndereco()) {
      setStep("endereco");
      return;
    }
    setIsSubmitting(true);
    setMpError(null);

    try {
      // 1. Criar o pedido
      const payload = {
        deliveryFullName: fullName,
        deliveryPhone: phone,
        ...(isStorePickupSelected ? {} : {
          deliveryStreet: street,
          deliveryNumber: number,
          deliveryComplement: complement || undefined,
          deliveryReference: deliveryReference.trim() || undefined,
          deliveryNeighborhood: neighborhood,
          deliveryCity: city,
          deliveryState: stateUF,
          deliveryZipCode: zipCode.replace(/\D/g, ""),
          deliveryLatitude: isStorePickupSelected ? undefined : locationCoordinates?.lat,
          deliveryLongitude: isStorePickupSelected ? undefined : locationCoordinates?.lng,
        }),
        freteId: selectedFrete?.id,
        selectedShippingMethod: selectedFrete?.id,
        selectedShippingPrice: fretePrice,
        selectedShippingLabel: selectedFrete?.name,
        notes: notes || undefined,
        guestEmail: guestEmail.trim() || undefined,
        guestName: fullName.trim() || undefined,
        associatedClientId: isSellerCheckout ? associatedClient?.id : undefined,
        accountPassword: isSellerCheckout ? undefined : createAccountPassword.trim() || undefined,
        paymentMethod: paymentMethod === "pix" ? "pix" : paymentMethod === "cartao" ? "cartao_credito" : paymentMethod === "retirada_loja" ? "pagar_na_retirada" : undefined,
        termsVersion: localStorage.getItem("maria_imprime_terms_version") ?? "",
      };

      const orderResult = await createOrderMutation.mutateAsync(payload);
      window.localStorage.removeItem(DELIVERY_ADDRESS_STORAGE_KEY);
      // O checkout pode criar a conta e emitir customer_session nesta mesma
      // resposta. Como o Header mantém a query de autenticação em cache,
      // revalidamos as duas queries antes de navegar para a confirmação para
      // que o cliente continue visivelmente logado após a compra.
      await Promise.all([
        trpcUtils.customerAuth.me.invalidate(),
        trpcUtils.customerAuth.getProfile.invalidate(),
      ]);
      const orderId = orderResult.orderId;
      setMpOrderId(orderId);
      setMpOrderNumber(orderResult.orderNumber); // salvar orderNumber para redirect correto

      // 2. Processar pagamento via Mercado Pago
      if (paymentMethod === "pix") {
        // Verificar se há chave MP configurada
        const hasMP = !!(mpPublicKeyData?.publicKey);
        if (!hasMP) {
          // Sem integração MP — redirecionar normalmente
          toast.success(`Pedido ${orderResult.orderNumber} criado! Aguardando pagamento PIX.`);
          setLocation(`/confirmacao/${orderResult.orderNumber}`);
          return;
        }
        // Mostrar tela de aguardo ANTES de chamar a API (evita flash)
        setStep("pix_aguardando" as any);
        try {
          const pixResult = await createPixMutation.mutateAsync({
            orderId,
            payerCpf: payerCpf.replace(/\D/g, "") || undefined,
            // Dados do formulário para checkout como visitante (guest)
            payerEmail: isSellerCheckout ? guestEmail.trim() || undefined : customerProfile?.email || guestEmail.trim() || undefined,
            payerName: fullName.trim() || undefined,
          });
          setPixData({
            qrCode: pixResult.qrCode || "",
            qrCodeBase64: pixResult.qrCodeBase64 || "",
            paymentId: pixResult.paymentId,
            expiresAt: pixResult.expiresAt ? (isNaN(Date.parse(String(pixResult.expiresAt))) ? Date.now() + 30*60*1000 : Date.parse(String(pixResult.expiresAt))) : Date.now() + 30*60*1000,
          });
          setPixPolling(true);
          // NÃO redirecionar aqui — manter na tela de aguardo até aprovação via polling
        } catch (pixErr: any) {
          console.error("[MP PIX] Error:", pixErr);
          // PIX falhou — mostrar erro NA TELA (não redirecionar)
          // O cliente pode tentar novamente ou ir para confirmação manualmente
          const errMsg = (pixErr as any)?.message || "Erro ao gerar QR Code PIX";
          setPixErrorMsg(errMsg);
          setPixStatus("error");
          // NÃO chamar setLocation — manter o cliente na tela de aguardo com mensagem de erro
        }
      } else if (paymentMethod === "cartao") {
        const publicKey = mpPublicKeyData?.publicKey;
        if (!publicKey) {
          toast.success(`Pedido ${orderResult.orderNumber} criado! Processando pagamento...`);
          setLocation(`/confirmacao/${orderResult.orderNumber}`);
          return;
        }
        // Tokenizar o cartão
        const tokenData = await tokenizeCard(publicKey);
        if (!tokenData) {
          setMpError("Não foi possível processar os dados do cartão. Verifique as informações e tente novamente.");
          setIsSubmitting(false);
          return;
        }
        try {
          const cardResult = await createCardMutation.mutateAsync({
            orderId,
            token: tokenData.token,
            installments: parseInt(cardInstallments),
            paymentMethodId: tokenData.paymentMethodId,
            issuerId: tokenData.issuerId || undefined,
            payerCpf: payerCpf.replace(/\D/g, "") || undefined,
            // Dados do formulário para checkout como visitante (guest)
            payerEmail: isSellerCheckout ? guestEmail.trim() || undefined : customerProfile?.email || guestEmail.trim() || undefined,
            payerName: fullName.trim() || undefined,
          });
          if (cardResult.status === "approved") {
            await clearPaidCart.mutateAsync();
            toast.success("Pagamento aprovado! Redirecionando...");
          } else {
            toast.info("Pedido criado. Pagamento em análise.");
          }
          setLocation(`/confirmacao/${orderResult.orderNumber}`);
        } catch (cardErr: any) {
          const msg = cardErr?.message || "Erro ao processar cartão";
          setMpError(msg);
          toast.error(msg);
          // Redirecionar mesmo assim — pedido foi criado
          setTimeout(() => setLocation(`/confirmacao/${orderResult.orderNumber}`), 3000);
        }
      } else {
        // Retirada na loja — sem pagamento online
        toast.success(`Pedido ${orderResult.orderNumber} criado com sucesso!`);
        setLocation(`/confirmacao/${orderResult.orderNumber}`);
      }
    } catch (err: any) {
      const errMsg = err?.message ?? err?.data?.message ?? "Erro ao finalizar pedido";
      if (errMsg.includes("já possui uma conta") || err?.data?.httpStatus === 409) {
        showExistingAccountLoginNotice(guestEmail);
        setStep("dados");
      } else {
        toast.error(errMsg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cartLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-pink-600" aria-label="Carregando checkout" />
      </div>
    );
  }

  // Tela de aguardo do PIX — exibida assim que o cliente confirma o pedido PIX
  // Permanece visível até: aprovação (polling), rejeição, erro ou expiração
  if ((step as string) === "pix_aguardando") {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="max-w-md mx-auto px-4">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 space-y-6">

            {/* Estado: Aprovado */}
            {pixStatus === "approved" && (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8 text-green-600" />
                </div>
                <h2 className="text-xl font-bold text-green-700">Pagamento Aprovado!</h2>
                <p className="text-sm text-gray-500">Seu pedido foi confirmado. Redirecionando...</p>
                <Loader2 className="w-5 h-5 animate-spin text-green-500" />
              </div>
            )}

            {/* Estado: Rejeitado */}
            {pixStatus === "rejected" && (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-8 h-8 text-red-500" />
                </div>
                <h2 className="text-xl font-bold text-red-700">Pagamento não aprovado</h2>
                <p className="text-sm text-gray-500">O PIX foi recusado ou expirou. Tente novamente.</p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setLocation("/checkout")}>
                    Tentar novamente
                  </Button>
                  {mpOrderNumber && (
                    <Button onClick={() => setLocation(`/confirmacao/${mpOrderNumber}`)} className="bg-orange-500 hover:bg-orange-600">
                      Ver pedido
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Estado: Erro ao gerar QR Code */}
            {pixStatus === "error" && (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center">
                  <AlertCircle className="w-8 h-8 text-yellow-600" />
                </div>
                <h2 className="text-xl font-bold text-gray-800">Problema ao gerar PIX</h2>
                <p className="text-sm text-gray-500">
                  {pixErrorMsg || "Não foi possível gerar o QR Code. Seu pedido foi criado — entre em contato para pagar."}
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" onClick={() => setLocation("/checkout")}>
                    Tentar novamente
                  </Button>
                  {mpOrderNumber && (
                    <Button onClick={() => setLocation(`/confirmacao/${mpOrderNumber}`)} className="bg-orange-500 hover:bg-orange-600">
                      Ver pedido
                    </Button>
                  )}
                </div>
              </div>
            )}

            {/* Estado: Carregando QR Code (pedido criado, aguardando resposta da API MP) */}
            {pixStatus === "pending" && !pixData && (
              <div className="flex flex-col items-center gap-4 text-center py-4">
                <Loader2 className="w-12 h-12 animate-spin text-orange-500" />
                <h2 className="text-lg font-semibold text-gray-800">Gerando QR Code PIX...</h2>
                <p className="text-sm text-gray-500">Aguarde, estamos preparando seu código de pagamento.</p>
              </div>
            )}

            {/* Estado: QR Code disponível — aguardando pagamento */}
            {pixStatus === "pending" && pixData && (
              <>
                <div className="flex flex-col items-center gap-2 text-center">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                    <QrCode className="w-6 h-6 text-green-600" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Pague via PIX</h2>
                  <p className="text-sm text-gray-500">Escaneie o QR Code ou copie o código abaixo</p>
                  {mpOrderNumber && (
                    <p className="text-xs text-gray-400">Pedido {mpOrderNumber}</p>
                  )}
                </div>

                {/* QR Code real */}
                <div className="flex justify-center">
                  {pixData.qrCodeBase64 ? (
                    <img
                      src={`data:image/png;base64,${pixData.qrCodeBase64}`}
                      alt="QR Code PIX"
                      className="w-48 h-48 border-2 border-gray-200 rounded-xl"
                    />
                  ) : (
                    <div className="w-48 h-48 bg-gray-100 rounded-xl flex items-center justify-center">
                      <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                    </div>
                  )}
                </div>

                {/* Código Copia e Cola */}
                <div className="space-y-2">
                  <p className="text-xs text-gray-500 text-center font-medium uppercase tracking-wide">Código Copia e Cola</p>
                  <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-lg p-3">
                    <p className="text-xs text-gray-600 flex-1 truncate font-mono">{pixData.qrCode.slice(0, 50)}...</p>
                    <button
                      type="button"
                      onClick={handleCopyPix}
                      className="flex items-center gap-1 text-xs bg-orange-500 text-white px-3 py-1.5 rounded-lg hover:bg-orange-600 transition-colors flex-shrink-0"
                    >
                      {pixCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {pixCopied ? "Copiado!" : "Copiar"}
                    </button>
                  </div>
                </div>

                {/* Polling status */}
                <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Aguardando confirmação do pagamento...</span>
                </div>

                {/* Timer decrescente */}
                {pixData.expiresAt && (
                  <PixCountdown
                    expiresAt={pixData.expiresAt}
                    onExpired={() => {
                      setPixExpired(true);
                      setPixPolling(false);
                    }}
                  />
                )}

                {/* Botão de regenerar QR Code — visível apenas após expiração */}
                {pixExpired && (
                  <div className="flex flex-col items-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={handleRegeneratePix}
                      disabled={createPixMutation.isPending}
                      className="flex items-center gap-2 bg-pink-600 hover:bg-pink-700 disabled:opacity-60 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors shadow-md"
                    >
                      {createPixMutation.isPending ? (
                        <><Loader2 className="w-4 h-4 animate-spin" /> Gerando...</>
                      ) : (
                        <><RefreshCw className="w-4 h-4" /> Gerar novo QR Code</>
                      )}
                    </button>
                    <p className="text-xs text-gray-400">O QR Code anterior expirou. Clique para gerar um novo.</p>
                  </div>
                )}

                {/* Link para ver pedido enquanto aguarda */}
                {mpOrderNumber && (
                  <p className="text-xs text-center text-gray-400">
                    <button
                      type="button"
                      onClick={() => setLocation(`/confirmacao/${mpOrderNumber}`)}
                      className="underline hover:text-gray-600"
                    >
                      Pagar depois — ver meu pedido
                    </button>
                  </p>
                )}
              </>
            )}

          </div>
        </div>
      </div>
    );
  }

  if (!cartItems || cartItems.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <ShoppingBag className="w-16 h-16 text-gray-300" />
        <h2 className="text-xl font-semibold text-gray-700">Seu carrinho está vazio</h2>
        <Button onClick={() => setLocation("/catalogo")} className={HOME_PRIMARY_ACTION_CLASS}>
          Ver Produtos
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Finalizar Pedido</h1>
          <p className="text-gray-500 mt-1">Complete as informações para confirmar seu pedido</p>
        </div>

        {/* Steps */}
        <div className="flex items-center gap-1 mb-8 overflow-x-auto pb-1" role="list" aria-label="Etapas do checkout">
          {visibleSteps.map((s, i) => (
            <div key={s.id} className="flex items-center gap-1 flex-shrink-0" role="listitem">
              <div
                aria-current={s.id === step ? "step" : undefined}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  s.id === step
                    ? "bg-pink-600 text-white shadow-md"
                    : i < visibleStepIndex
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {i < visibleStepIndex ? <CheckCircle2 className="w-4 h-4" /> : s.icon}
                <span className="hidden sm:inline">{s.label}</span>
              </div>
              {i < visibleSteps.length - 1 && (
                <ChevronRight className="w-4 h-4 text-gray-300 flex-shrink-0" />
              )}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
          {/* Formulário */}
          <div className="lg:col-span-2">
            <Card ref={entregaCardRef as any}>
              <CardHeader>
                <CardTitle className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className="flex items-center gap-2">
                    {STEPS[stepIndex].icon}
                    {step === "dados"     && "Dados do cliente"}
                    {step === "endereco"  && "Endereço de Entrega"}
                    {step === "entrega"   && "Opções de Entrega"}
                    {step === "pagamento" && "Forma de Pagamento"}
                    {step === "revisao"   && "Revisão do Pedido"}
                  </span>
                  {step === "dados" && !isSellerCheckout && !customerProfile && !showInlineLogin && (
                    <button
                      type="button"
                      className="text-left text-sm font-semibold leading-5 text-pink-600 hover:text-pink-700 sm:ml-auto sm:max-w-[360px] sm:text-right"
                      onClick={() => setShowInlineLogin(true)}
                    >
                      Já tenho cadastro — fazer login sem perder o pedido
                    </button>
                  )}
                </CardTitle>
                {step === "entrega" && (
                  <p className="text-sm text-gray-500">Escolha a melhor opção para você</p>
                )}
                {step === "pagamento" && (
                  <p className="text-sm text-gray-500">Selecione como deseja pagar</p>
                )}
              </CardHeader>
              <CardContent className="space-y-4">

                {/* ETAPA 1: Dados */}
                {step === "dados" && (
                  showInlineLogin && !customerProfile && !isSellerCheckout ? (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="inlineLoginEmail">E-mail</Label>
                        <Input
                          id="inlineLoginEmail"
                          type="email"
                          name="checkout-login-email"
                          autoComplete="username"
                          placeholder="seu@email.com"
                          value={guestEmail}
                          onChange={(event) => setGuestEmail(event.target.value)}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="inlineLoginPassword">Senha</Label>
                        <div className="relative">
                          <Input
                            id="inlineLoginPassword"
                            type={showInlineLoginPassword ? "text" : "password"}
                            name="checkout-login-password"
                            autoComplete="current-password"
                            placeholder="Sua senha"
                            value={inlineLoginPassword}
                            onChange={(event) => setInlineLoginPassword(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" && guestEmail.trim() && inlineLoginPassword) {
                                customerLoginMutation.mutate({ email: guestEmail.trim(), password: inlineLoginPassword });
                              }
                            }}
                            className="pr-10"
                          />
                          <button
                            type="button"
                            onClick={() => setShowInlineLoginPassword((value) => !value)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 transition-colors hover:text-gray-600"
                            aria-label={showInlineLoginPassword ? "Ocultar senha" : "Mostrar senha"}
                            aria-pressed={showInlineLoginPassword}
                          >
                            {showInlineLoginPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                          </button>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          size="sm"
                          className="bg-pink-600 hover:bg-pink-700"
                          disabled={!guestEmail.trim() || !inlineLoginPassword || customerLoginMutation.isPending}
                          onClick={() => customerLoginMutation.mutate({ email: guestEmail.trim(), password: inlineLoginPassword })}
                        >
                          {customerLoginMutation.isPending ? "Entrando..." : "Entrar e continuar"}
                        </Button>
                        <button type="button" className="text-sm text-gray-500 hover:text-gray-700" onClick={() => setShowInlineLogin(false)}>
                          Cancelar
                        </button>
                      </div>
                    </div>
                  ) : (
                  <>
                    {isSellerCheckout && (
                      <div className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-2 text-sm text-pink-800">
                        Venda registrada por <strong translate="no">{adminUser?.name}</strong>. Os dados abaixo serão usados para identificar e notificar o cliente.
                      </div>
                    )}
                    <div className="space-y-2">
                      <Label htmlFor="fullName">{isSellerCheckout ? "Nome do Cliente" : "Nome Completo"} *</Label>
                      <Input id="fullName" placeholder={isSellerCheckout ? "Nome completo do cliente" : "Seu nome completo"} value={fullName} onChange={(e) => setFullName(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Telefone / WhatsApp *</Label>
                      <Input id="phone" placeholder="(11) 99999-9999" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="customerDocument">CPF / CNPJ</Label>
                      <Input
                        id="customerDocument"
                        placeholder="000.000.000-00"
                        value={payerCpf}
                        onChange={(e) => setPayerCpf(formatCpfCnpj(e.target.value))}
                        maxLength={18}
                      />
                    </div>

                    {/* E-mail para convidados ou cliente atendido por vendedor */}
                    {(!customerProfile || isSellerCheckout) && (
                      <>
                        <div className="space-y-2">
                          <Label htmlFor="guestEmail">{isSellerCheckout ? "E-mail do Cliente" : "E-mail"} *</Label>
                          {/* Campo oculto para enganar o gerenciador de senhas do browser */}
                          <input type="text" name="fake-username" style={{display:'none'}} readOnly tabIndex={-1} />
                          <Input
                            id="guestEmail"
                            type="email"
                            name="guest-email"
                            autoComplete="email"
                            placeholder={isSellerCheckout ? "cliente@email.com" : "seu@email.com"}
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                          />
                          <p className="text-xs text-gray-500">{isSellerCheckout ? "O cliente receberá a confirmação e as atualizações do pedido neste e-mail." : "Você receberá a confirmação e o link de acompanhamento neste e-mail"}</p>
                        </div>

                        <div className={isSellerCheckout ? "hidden" : "border border-dashed border-orange-200 rounded-lg p-4 bg-orange-50/50 space-y-3"}>
                          <div>
                            <p className="text-sm font-medium text-gray-700">Criar conta para acompanhar pedidos futuros</p>
                            <p className="text-xs text-gray-500 mt-0.5">Opcional — deixe em branco para finalizar como convidado</p>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="createAccountPassword" className="text-sm">Criar senha (opcional)</Label>
                            <div className="relative">
                              <Input
                                id="createAccountPassword"
                                type={showPassword ? "text" : "password"}
                                name="new-account-password"
                                autoComplete="new-password"
                                placeholder="Mínimo 6 caracteres"
                                value={createAccountPassword}
                                onChange={(e) => setCreateAccountPassword(e.target.value)}
                                className="bg-white border-gray-200 pr-10"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                aria-label={showPassword ? "Ocultar senha" : "Exibir senha"}
                                aria-pressed={showPassword}
                              >
                                {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                              </button>
                            </div>
                            {createAccountPassword && createAccountPassword.length < 6 && (
                              <p className="text-xs text-red-500">Senha deve ter pelo menos 6 caracteres</p>
                            )}
                          </div>
                        </div>
                      </>
                    )}

                    <div className="space-y-2">
                      <Label htmlFor="notes">Observações (opcional)</Label>
                      <textarea
                        id="notes"
                        className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-pink-500"
                        rows={3}
                        placeholder="Instruções especiais, referências de entrega..."
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                      />
                    </div>
                  </>
                  )
                )}

                {/* ETAPA 2: Endereço — oculto para retirada na loja */}
                {step === "endereco" && isStorePickupSelected && (
                  <div className="bg-green-50 border border-green-200 rounded-xl p-6 flex flex-col items-center gap-3 text-center">
                    <span className="text-4xl">🏪</span>
                    <div>
                      <p className="font-semibold text-green-800">Retirada na Loja selecionada</p>
                      <p className="text-sm text-green-600 mt-1">Endereço de entrega não é necessário.</p>
                      <p className="text-sm text-green-600">Clique em Avançar para continuar.</p>
                    </div>
                  </div>
                )}
                {step === "endereco" && !isStorePickupSelected && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="zipCode">CEP *</Label>
                      <div className="relative">
                        <Input id="zipCode" placeholder="00000-000" value={zipCode} onChange={(e) => { checkoutAddressEditedRef.current = true; setZipCode(formatCep(e.target.value)); }} onBlur={handleCepBlur} maxLength={9} aria-busy={cepLoading} />
                        {cepLoading && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-pink-600" aria-label="Consultando CEP" />}
                      </div>
                      <p className={`text-xs ${cepMessage.includes("não encontrado") || cepMessage.includes("Não foi possível") ? "text-red-600" : cepMessage.includes("encontrado") ? "text-green-600" : "text-gray-500"}`} role={cepMessage ? "status" : undefined}>{cepMessage || "Digite o CEP para preencher o endereço automaticamente"}</p>
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2 space-y-2">
                        <Label htmlFor="street">Rua / Avenida *</Label>
                        <Input id="street" placeholder="Nome da rua" value={street} onChange={(e) => { checkoutAddressEditedRef.current = true; setStreet(e.target.value); }} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="number">Número *</Label>
                        <Input id="number" placeholder={number.trim() ? "123" : "Informe o número da residência"} value={number} onChange={(e) => { checkoutAddressEditedRef.current = true; setNumber(e.target.value); }} aria-required="true" aria-invalid={!number.trim()} className={!number.trim() ? "border-amber-300 focus-visible:ring-amber-400" : undefined} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="complement">Complemento</Label>
                      <Input id="complement" placeholder="Apto, sala, bloco..." value={complement} onChange={(e) => { checkoutAddressEditedRef.current = true; setComplement(e.target.value); }} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="deliveryReference">Ponto de Referência {isLocalDeliverySelected ? "*" : "(opcional)"}</Label>
                      <Input
                        id="deliveryReference"
                        placeholder="Ex: em frente à padaria, casa de muro azul"
                        value={deliveryReference}
                        onChange={(e) => { checkoutAddressEditedRef.current = true; setDeliveryReference(e.target.value); }}
                        aria-required={isLocalDeliverySelected}
                        className={isLocalDeliverySelected && !deliveryReference.trim() ? "border-amber-300 focus-visible:ring-amber-400" : undefined}
                      />
                      {isLocalDeliverySelected && <p className="text-xs text-amber-700">Obrigatório para orientar o motoboy ou motorista.</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="neighborhood">Bairro *</Label>
                      <Input id="neighborhood" placeholder="Bairro" value={neighborhood} onChange={(e) => { checkoutAddressEditedRef.current = true; setNeighborhood(e.target.value); }} />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-2 space-y-2">
                        <Label htmlFor="city">Cidade *</Label>
                        <Input id="city" placeholder="Cidade" value={city} onChange={(e) => { checkoutAddressEditedRef.current = true; setCity(e.target.value); }} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="stateUF">UF *</Label>
                        <Input id="stateUF" placeholder="SP" value={stateUF} onChange={(e) => { checkoutAddressEditedRef.current = true; setStateUF(e.target.value.toUpperCase().slice(0, 2)); }} maxLength={2} />
                      </div>
                    </div>
                  </>
                )}

                {/* ETAPA 3: Entrega / Frete */}
                {step === "entrega" && selectedFrete && !shouldShowShippingOptions && (
                  <div className="space-y-3">
                    {motoToCarNotice && (
                      <div role="status" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                        <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                        <div>
                          <p className="font-semibold">Atualizamos sua forma de entrega</p>
                          <p className="mt-1 text-sm leading-5">O peso total do seu pedido ultrapassou o limite da MOTO. Por segurança, a entrega foi alterada para CARRO, que comporta melhor este volume.</p>
                        </div>
                      </div>
                    )}
                    <div className="rounded-xl border border-green-200 bg-green-50 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-green-700">Entrega selecionada</p>
                        <p className="mt-1 font-semibold text-green-900">{selectedFrete.name}</p>
                        <p className="mt-1 text-sm text-green-800">{normalizeDeliveryForecast(selectedFrete.days)}</p>
                      </div>
                      <span className="shrink-0 font-bold text-green-800">
                        {shippingApplication.eligible && shippingApplication.originalPrice > 0 ? <><span className="mr-2 text-gray-400 line-through">{formatCurrency(shippingApplication.originalPrice)}</span><span className="font-semibold text-emerald-600">Frete Grátis</span></> : fretePrice < 0 ? `Desconto de ${formatCurrency(Math.abs(fretePrice))}` : fretePrice === 0 ? "Grátis" : formatCurrency(fretePrice)}
                      </span>
                    </div>
                  </div>
                  </div>
                )}
                {step === "entrega" && shouldShowShippingOptions && (
                  <ShippingMethodSelector
                    cartItems={cartItems?.map((item: any) => ({
                      productId: item.productId,
                      quantity: item.quantity,
                      customDimensions: item.customDimensions,
                      variationSnapshot: item.variationSnapshot,
                      shippingMethod: item.shippingMethod,
                      productWeight: item.productWeight,
                      shippingWeight: item.shippingWeight,
                      productWidth: item.productWidth,
                      productHeight: item.productHeight,
                      productLength: item.productLength,
                      allowMotoExpress: item.allowMotoExpress,
                      motoMaxWeightKg: item.motoMaxWeightKg,
                      motoMaxWidthM: item.motoMaxWidthM,
                      motoMaxHeightM: item.motoMaxHeightM,
                      motoMaxLengthM: item.motoMaxLengthM,
                      motoMaxCartItems: item.motoMaxCartItems,
                      carMaxWeightKg: item.carMaxWeightKg,
                    })) || []}
                    destinationAddress={[street, number, complement, neighborhood, city, stateUF, zipCode].filter(Boolean).join(", ")}
                    preSelectedMethod={cartItems?.[0]?.shippingMethod}
                    preSelectedLabel={cartItems?.[0]?.shippingLabel}
                    preSelectedPrice={cartItems?.[0]?.shippingPrice ? Number(cartItems[0].shippingPrice) : undefined}
                    preSelectedCep={cartItems?.[0]?.cepDestino}
                    onMethodSelected={handleShippingMethodSelected}
                    onDestinationAddressResolved={(address: ReverseGeocodedLocation, coordinates) => {
                      window.localStorage.setItem(DELIVERY_ADDRESS_STORAGE_KEY, JSON.stringify({
                        zipCode: address.postcode,
                        street: address.street,
                        number: address.number,
                        neighborhood: address.neighborhood,
                        city: address.city,
                        state: address.state,
                        latitude: coordinates.latitude,
                        longitude: coordinates.longitude,
                      }));
                      setStreet(address.street);
                      if (address.number) setNumber(address.number);
                      setNeighborhood(address.neighborhood);
                      setCity(address.city);
                      setStateUF(address.state.length === 2 ? address.state : stateUF);
                      if (address.postcode.length === 8) {
                        setZipCode(`${address.postcode.slice(0, 5)}-${address.postcode.slice(5)}`);
                        localStorage.setItem("checkout_cep", address.postcode);
                      }
                      setLocationCoordinates({ lat: coordinates.latitude, lng: coordinates.longitude });
                      setCepMessage("Ponto de entrega atualizado pelo mapa. Confira o número da residência.");
                    }}
                    disabled={isSubmitting}
                  />
                )}

                {/* ETAPA 4: Pagamento */}
                {step === "pagamento" && (
                  <div className="space-y-4">
                    {/* Seleção do método — todas as opções sempre disponíveis */}
                    <div className="grid grid-cols-2 gap-3">
                      {/* PIX */}
                      <button
                        type="button"
                        onClick={() => { paymentMethodUserSelectedRef.current = true; setPaymentMethod("pix"); }}
                        aria-pressed={paymentMethod === "pix"}
                        aria-label="Pagar via PIX"
                        className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                          paymentMethod === "pix" ? "border-pink-600 bg-pink-50 shadow-md" : "border-gray-200 hover:border-pink-300 bg-white"
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${paymentMethod === "pix" ? "bg-pink-100" : "bg-gray-100"}`}>
                          <QrCode className={`w-6 h-6 ${paymentMethod === "pix" ? "text-pink-600" : "text-gray-500"}`} />
                        </div>
                        <div className="text-center">
                          <p className={`font-semibold text-sm ${paymentMethod === "pix" ? "text-pink-700" : "text-gray-800"}`}>PIX</p>
                          <p className="text-xs text-gray-500 mt-0.5">Aprovação imediata</p>
                        </div>
                        {paymentMethod === "pix" && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Selecionado</span>
                        )}
                      </button>

                      {/* Pagamento na Retirada — apenas para clientes com permissão */}
                      {canUsePickupPayment && isStorePickupSelected && (
                          <button
                            type="button"
                            onClick={() => { paymentMethodUserSelectedRef.current = true; setPaymentMethod("retirada_loja"); }}
                            aria-pressed={paymentMethod === "retirada_loja"}
                            aria-label="Pagar na retirada da loja"
                            className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                            paymentMethod === "retirada_loja" ? "border-pink-600 bg-pink-50 shadow-md" : "border-gray-200 hover:border-pink-300 bg-white"
                            }`}
                          >
                          <div className={`w-12 h-12 rounded-full flex items-center justify-center ${paymentMethod === "retirada_loja" ? "bg-pink-100" : "bg-gray-100"}`}>
                            <Store className={`w-6 h-6 ${paymentMethod === "retirada_loja" ? "text-pink-600" : "text-gray-500"}`} />
                          </div>
                          <div className="text-center">
                            <p className={`font-semibold text-sm ${paymentMethod === "retirada_loja" ? "text-pink-700" : "text-gray-800"}`}>Pagar na Retirada</p>
                            <p className="text-xs text-gray-500 mt-0.5">Pague ao retirar</p>
                          </div>
                          {paymentMethod === "retirada_loja" && (
                            <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Selecionado</span>
                          )}
                        </button>
                      )}

                      {/* Cartão */}
                      {acceptsCard && <button
                        type="button"
                        onClick={() => { paymentMethodUserSelectedRef.current = true; setPaymentMethod("cartao"); }}
                        aria-pressed={paymentMethod === "cartao"}
                        aria-label="Pagar com cartão de débito ou crédito"
                        className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                          paymentMethod === "cartao" ? "border-pink-600 bg-pink-50 shadow-md" : "border-gray-200 hover:border-pink-300 bg-white"
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center ${paymentMethod === "cartao" ? "bg-pink-100" : "bg-gray-100"}`}>
                          <CreditCard className={`w-6 h-6 ${paymentMethod === "cartao" ? "text-pink-600" : "text-gray-500"}`} />
                        </div>
                        <div className="text-center">
                          <p className={`font-semibold text-sm ${paymentMethod === "cartao" ? "text-pink-700" : "text-gray-800"}`}>Cartão</p>
                          <p className="text-xs text-gray-500 mt-0.5">Crédito ou débito</p>
                        </div>
                        {paymentMethod === "cartao" && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">Selecionado</span>
                        )}
                      </button>}
                    </div>

                    {/* CPF do pagador — obrigatório para MP */}
                    {(paymentMethod === "pix" || paymentMethod === "cartao") && (
                      <div className="space-y-2">
                        <Label htmlFor="payerCpf">CPF / CNPJ do Titular *</Label>
                        <Input
                          id="payerCpf"
                          placeholder="000.000.000-00"
                          value={payerCpf}
                          onChange={(e) => {
                            setPayerCpf(formatCpfCnpj(e.target.value));
                          }}
                          maxLength={18}
                        />
                        <p className="text-xs text-gray-500">Necessário para processar o pagamento</p>
                      </div>
                    )}

                    {/* PIX: informativo antes de confirmar */}
                    {paymentMethod === "pix" && (
                      <div className="bg-green-50 border border-green-200 rounded-xl p-5 space-y-3">
                        <div className="flex items-center gap-2">
                          <QrCode className="w-5 h-5 text-green-600" />
                          <p className="font-semibold text-green-800">Pagamento via PIX</p>
                        </div>
                        <p className="text-sm text-green-700">Após confirmar o pedido, você receberá um QR Code e o código Copia e Cola para efetuar o pagamento. O pedido é confirmado automaticamente após a aprovação.</p>
                        <div className="flex items-center gap-2 text-xs text-green-600">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Aprovação em segundos — sem redirecionamento</span>
                        </div>
                      </div>
                    )}

                    {/* Cartão: formulário real */}
                    {paymentMethod === "cartao" && (
                      <div className="bg-gray-50 rounded-xl p-5 space-y-4 border border-gray-200">
                        <div className="flex items-center gap-2">
                          <CreditCard className="w-5 h-5 text-pink-600" />
                          <p className="font-semibold text-gray-800">Dados do Cartão</p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="cardNumber">Número do Cartão *</Label>
                          <Input
                            id="cardNumber"
                            placeholder="0000 0000 0000 0000"
                            value={cardNumber}
                            onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                            maxLength={19}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="cardName">Nome no Cartão *</Label>
                          <Input
                            id="cardName"
                            placeholder="Como está no cartão"
                            value={cardName}
                            onChange={(e) => setCardName(e.target.value.toUpperCase())}
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-2">
                            <Label htmlFor="cardExpiry">Validade *</Label>
                            <Input
                              id="cardExpiry"
                              placeholder="MM/AA"
                              value={cardExpiry}
                              onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                              maxLength={5}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor="cardCvv">CVV *</Label>
                            <Input
                              id="cardCvv"
                              placeholder="123"
                              value={cardCvv}
                              onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))}
                              maxLength={4}
                            />
                          </div>
                        </div>
                        {maxCardInstallments > 1 && <div className="space-y-2">
                          <Label htmlFor="cardInstallments">Parcelas</Label>
                          <select
                            id="cardInstallments"
                            className="w-full border border-gray-200 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 bg-white"
                            value={cardInstallments}
                            onChange={(e) => setCardInstallments(e.target.value)}
                          >
                            {[1, 2, 3, 6, 12].filter((installment) => installment <= maxCardInstallments).map((installment) => (
                              <option key={installment} value={String(installment)}>{installment}x de {formatCurrency(totalPrice / installment)} (sem juros)</option>
                            ))}
                          </select>
                        </div>}

                        {mpError && (
                          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3">
                            <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
                            <p className="text-xs text-red-700">{mpError}</p>
                          </div>
                        )}

                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                          <span>Dados protegidos via tokenização Mercado Pago — não armazenamos seu cartão</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* ETAPA 5: Revisão */}
                {step === "revisao" && (
                  <div className="space-y-4">
                    {/* Grid dados + endereço */}
                    <div className={`grid gap-4 ${isStorePickupSelected ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'}`}>
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h3 className="font-semibold text-gray-800 mb-2 text-sm">Dados do Cliente</h3>
                        <p className="text-sm text-gray-600">{fullName}</p>
                        <p className="text-sm text-gray-600">{phone}</p>
                        {notes && <p className="text-xs text-gray-500 mt-1 italic">Obs: {notes}</p>}
                      </div>
                      {!isStorePickupSelected && (
                        <div className="bg-gray-50 rounded-lg p-4">
                          <h3 className="font-semibold text-gray-800 mb-2 text-sm">Endereço de Entrega</h3>
                          <p className="text-sm text-gray-600">{street}, {number}{complement ? `, ${complement}` : ""}</p>
                          {deliveryReference && <p className="text-sm text-gray-600">Referência: {deliveryReference}</p>}
                          <p className="text-sm text-gray-600">{neighborhood}</p>
                          <p className="text-sm text-gray-600">{city} - {stateUF}</p>
                          <p className="text-sm text-gray-600">CEP: {zipCode}</p>
                        </div>
                      )}
                    </div>

                    {/* Entrega selecionada */}
                    {selectedFrete && (
                      <div className="bg-gray-50 rounded-lg p-4 flex items-center justify-between">
                        <div>
                          <h3 className="font-semibold text-gray-800 text-sm">Entrega Selecionada</h3>
                          <p className="text-sm text-gray-600 mt-0.5">{selectedFrete.name}</p>
                          <p className="text-xs text-gray-500">{selectedFrete.description}</p>
                          <p className="text-xs text-gray-500">{selectedFrete.days}</p>
                        </div>
                        <p className="font-bold text-orange-600 text-sm">
                          {shippingApplication.eligible && shippingApplication.originalPrice > 0 ? <><span className="mr-2 text-gray-400 line-through">{formatCurrency(shippingApplication.originalPrice)}</span><span className="font-semibold text-emerald-600">Frete Grátis</span></> : fretePrice < 0 ? `Desconto de ${formatCurrency(Math.abs(fretePrice))}` : fretePrice === 0 ? "Grátis" : formatCurrency(fretePrice)}
                        </p>
                      </div>
                    )}

                    {/* Forma de pagamento */}
                    {paymentMethod && (
                      <div className="bg-gray-50 rounded-lg p-4 flex items-center gap-3">
                        {paymentMethod === "pix" ? (
                          <QrCode className="w-5 h-5 text-orange-500 flex-shrink-0" />
                        ) : (
                          <CreditCard className="w-5 h-5 text-orange-500 flex-shrink-0" />
                        )}
                        <div>
                          <h3 className="font-semibold text-gray-800 text-sm">Forma de Pagamento</h3>
                          <p className="text-sm text-gray-600 mt-0.5">
                            {paymentMethod === "pix" && "PIX — Aprovação imediata"}
                            {paymentMethod === "cartao" && `Cartão — ${cardInstallments}x de ${formatCurrency(totalPrice / parseInt(cardInstallments))}`}
                            {paymentMethod === "retirada_loja" && "Pagamento na Retirada da Loja"}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Itens */}
                    <div>
                      <h3 className="font-semibold text-gray-800 mb-3 text-sm">Itens do Pedido</h3>
                      <div className="space-y-4">
                        {cartItems.map((item: any) => {
                            const isExpanded = expandedCheckoutItems.has(item.id);
                            return (
                              <div key={item.id} className="p-3 border rounded-lg">
                                <div className="flex items-start gap-3">
                                  {item.productImage && (
                                    <img src={item.productImage} alt={item.productName} className="w-10 h-10 object-cover rounded flex-shrink-0" />
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <button
                                      onClick={() => toggleCheckoutItem(item.id)}
                                      className="flex items-center gap-1 w-full text-left"
                                      aria-expanded={isExpanded}
                                      aria-controls={`checkout-item-specs-${item.id}`}
                                      aria-label={`${isExpanded ? "Ocultar" : "Exibir"} especificações de ${item.productName}`}
                                    >
                                      <p className="font-medium text-sm text-gray-900 truncate flex-1">{item.productName}</p>
                                      <ChevronDown className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`} />
                                    </button>
                                    <p className="text-xs text-gray-500">Qtd: {item.quantity}</p>
                                  </div>
                                  <p className="text-sm font-semibold text-gray-900 whitespace-nowrap">
                                    {formatCurrency(getSelectedItemUnitPrice(item) * item.quantity)}
                                  </p>
                                </div>
                                {/* Especificações recolhidas por padrão */}
                                <div id={`checkout-item-specs-${item.id}`} className={`overflow-hidden transition-all duration-200 ${isExpanded ? "max-h-96 mt-3" : "max-h-0"}`}>
                                  <OrderItemSpecs
                                    customDimensions={item.customDimensions}
                                    variationSnapshot={item.variationSnapshot}
                                    selectedAttributes={item.selectedAttributes}
                                    artFileUrl={item.artFileUrl}
                                    showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode}
                                    notes={item.notes}
                                    prazoName={item.prazoName}
                                    urgencyRate={item.urgencyRate}
                                    urgencyMultiplier={item.urgencyMultiplier}
                                    urgencyUnit={item.urgencyUnit}
                                    urgencySurcharge={item.urgencySurcharge}
                                    quantity={item.quantity}
                                    forecastLabel={item.forecastLabel}
                                    shippingLabel={item.shippingLabel}
                                    shippingPrice={item.shippingPrice}
                                  />
                                </div>
                              </div>
                            );
                          })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Botões de navegação */}
                <div className="flex justify-between pt-4">
                  {stepIndex > 0 ? (
                    <Button variant="outline" onClick={handleBack} disabled={isSubmitting}>
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Voltar
                    </Button>
                  ) : (
                    <Button variant="outline" onClick={() => setLocation("/carrinho")}>
                      <ChevronLeft className="w-4 h-4 mr-1" />
                      Carrinho
                    </Button>
                  )}

                  {step !== "revisao" ? (
                    !(step === "dados" && showInlineLogin && !customerProfile && !isSellerCheckout) ? (
                      <Button onClick={handleNext} className={HOME_PRIMARY_ACTION_CLASS}>
                        Continuar
                        <ChevronRight className="w-4 h-4 ml-1" />
                      </Button>
                    ) : null
                  ) : (
                    <Button
                      onClick={handleFinalize}
                      disabled={isSubmitting}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      {isSubmitting ? (
                        <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processando...</>
                      ) : (
                        <><CheckCircle2 className="w-4 h-4 mr-2" />Confirmar Pedido</>
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Resumo lateral */}
          <div className="lg:col-span-1">
            <Card className="sticky top-24">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Resumo do Pedido</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {cartItems.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span className="text-gray-600 truncate flex-1 mr-2">
                      {item.productName} × {item.quantity}
                    </span>
                    <span className="font-medium whitespace-nowrap">
                      {formatCurrency(getSelectedItemUnitPrice(item) * item.quantity)}
                    </span>
                  </div>
                ))}

                <Separator />

                {/* Subtotal */}
                <div className="flex justify-between text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>

                {/* Frete — usa selectedFrete (etapa Entrega) ou frete já salvo no carrinho */}
                {(() => {
                  const cartShippingLabel = cartItems?.[0]?.shippingLabel ?? null;
                  const cartShippingPrice = cartItems?.[0]?.shippingPrice != null ? Number(cartItems[0].shippingPrice) : null;
                  const effectiveName = selectedFrete?.name ?? cartShippingLabel;
                  const effectivePrice = selectedFrete || cartShippingPrice != null ? shippingApplication.price : null;
                  const originalPrice = shippingApplication.originalPrice;
                  return (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-600">
                        Frete {effectiveName ? `(${effectiveName})` : ""}
                      </span>
                      {effectivePrice != null ? (
                        <span className={shippingApplication.eligible && originalPrice > 0 ? "" : effectivePrice === 0 ? "text-green-600 font-medium" : ""}>
                          {shippingApplication.eligible && originalPrice > 0 ? <><span className="mr-2 text-gray-400 line-through">{formatCurrency(originalPrice)}</span><span className="font-semibold text-emerald-600">Frete Grátis</span></> : effectivePrice < 0 ? `Desconto de ${formatCurrency(Math.abs(effectivePrice))}` : effectivePrice === 0 ? "Grátis" : formatCurrency(effectivePrice)}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setStep("entrega")}
                          className="text-orange-500 text-xs underline hover:text-orange-600"
                        >
                          Selecionar frete
                        </button>
                      )}
                    </div>
                  );
                })()}

                {/* Forma de pagamento */}
                {paymentMethod && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-600">Pagamento</span>
                    <span className="text-gray-800 font-medium">
                      {paymentMethod === "pix" && "PIX"}
                      {paymentMethod === "cartao" && `Cartão ${cardInstallments}x`}
                      {paymentMethod === "retirada_loja" && "Retirada na Loja"}
                    </span>
                  </div>
                )}

                <Separator />

                {/* Total */}
                <div className="flex justify-between font-bold text-base">
                  <span>Total</span>
                  <span className="text-pink-600">{formatCurrency(totalPrice)}</span>
                </div>

                {/* Alterar frete */}
                <button
                  type="button"
                  onClick={() => {
                    // Ativa flag para bloquear auto-select do ShippingMethodSelector durante o reset
                    isResettingFreteRef.current = true;
                    setIsChangingShipping(true);
                    setSelectedFrete(null);
                    setStep("entrega");
                    // Desativa a flag após o React re-renderizar (2 frames)
                    setTimeout(() => {
                      isResettingFreteRef.current = false;
                      entregaCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 150);
                  }}
                  className="w-full text-xs text-center text-gray-500 border border-gray-200 rounded-lg py-1.5 hover:border-orange-300 hover:text-orange-600 transition-colors"
                >
                  Alterar forma de envio
                </button>

                {/* Alterar pagamento */}
                {paymentMethod && step !== "pagamento" && (
                  <button
                    type="button"
                    onClick={() => setStep("pagamento")}
                    className="w-full text-xs text-center text-gray-500 border border-gray-200 rounded-lg py-1.5 hover:border-orange-300 hover:text-orange-600 transition-colors"
                  >
                    Alterar pagamento
                  </button>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
