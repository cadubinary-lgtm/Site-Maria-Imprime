import { Card, CardContent } from "@/components/ui/card";
import { ProductTagBadges } from "@/components/products/ProductTagBadges";
import { getProductPaymentPrices, type ProductPriceAudience } from "@/lib/productPrice";
import { getVisibleCardDescriptionLines } from "@/lib/product-card-description";
import { Award, Box, ImageOff, Store, Tag, Zap } from "lucide-react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { calculateCardPriceFromBase } from "@/lib/cardPricing";
import { formatProductDisplayName } from "@/lib/product-display-name";

type ProductCardData = {
  id: number;
  name: string;
  cardSubtitle?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  calculationType?: "m2" | "metro_linear" | "pacote" | "unidade" | string | null;
  unit?: string | null;
  minWidth?: string | number | null;
  minHeight?: string | number | null;
  allowPickup?: boolean | null;
  allowMotoExpress?: boolean | null;
  allowedCarriers?: string | null;
  specifications?: string | null;
  tags?: string | null;
  tagPosition?: string | null;
  freeShippingRules?: unknown;
  freeShippingLocalEnabled?: boolean | number | string | null;
  freeShippingCarrierEnabled?: boolean | number | string | null;
  cardDescription?: string | null;
  price: string | number;
  pixPrice?: string | number | null;
  cardPrice?: string | number | null;
  resellerPrice?: string | number | null;
  pricePerM2?: string | number | null;
  pixPricePerM2?: string | number | null;
  cardPricePerM2?: string | number | null;
  resellerPricePerM2?: string | number | null;
};

type RealSpecification = { label: string; value: string };

function formatCurrency(value: number, suffix = "") {
  return `${value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}${suffix}`;
}

function formatPriceAmount(value: number) {
  return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function parseSpecifications(specifications?: string | null): RealSpecification[] {
  if (!specifications) return [];

  try {
    const parsed = JSON.parse(specifications);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((item) => item && typeof item.label === "string" && typeof item.value === "string" && item.label.trim() && item.value.trim())
      .slice(0, 4)
      .map((item) => ({ label: item.label.trim(), value: item.value.trim() }));
  } catch {
    return [];
  }
}

export function PublicProductCard({ product, priceAudience = "final" }: { product: ProductCardData; priceAudience?: ProductPriceAudience }) {
  const displayName = formatProductDisplayName(product.name, product.cardSubtitle);
  const paymentPrices = getProductPaymentPrices(product, priceAudience);
  const { data: cardPricing } = trpc.cardPricing.getPublic.useQuery();
  const { data: publicPaymentSettings } = trpc.payment.getPublicSettings.useQuery();
  const globalCardPrice = calculateCardPriceFromBase(paymentPrices.pix.value, Number(cardPricing?.cardFeePercentage ?? 0));
  const specifications = parseSpecifications(product.specifications);
  const isReseller = priceAudience === "reseller";
  const acceptsCard = publicPaymentSettings?.cardEnabled === true;
  const cardDescriptionLines = getVisibleCardDescriptionLines(product.cardDescription);

  return (
    <Link href={`/produto/${product.id}`} className="group block">
    <Card className="overflow-hidden border border-gray-200 bg-white p-0 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg">
      <div className="relative aspect-square overflow-hidden bg-gray-50">
        <ProductTagBadges tags={product.tags} tagPosition={product.tagPosition} freeShippingRules={product.freeShippingRules} freeShippingLocalEnabled={product.freeShippingLocalEnabled} freeShippingCarrierEnabled={product.freeShippingCarrierEnabled} />
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={displayName}
            className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div
            role="img"
            aria-label={`Imagem de ${displayName} indisponível`}
            className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-pink-50 via-white to-slate-50 px-6 text-center"
          >
            <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full bg-pink-100/70" aria-hidden="true" />
            <div className="absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-pink-100/50" aria-hidden="true" />
            <div className="relative flex max-w-[11rem] flex-col items-center gap-2">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-100 bg-white text-pink-500 shadow-sm">
                <ImageOff className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold text-slate-700">Imagem em atualização</span>
              <span className="text-xs leading-relaxed text-slate-500">Confira os detalhes e opções deste produto.</span>
            </div>
          </div>
        )}
      </div>

      <CardContent className="product-card-content relative -mt-3 px-4 pb-4 pt-0">
        <div className="product-card-title min-h-[2.5rem] leading-snug">
          <h3 className="truncate whitespace-nowrap text-[13px] font-bold tracking-tight text-gray-900 sm:text-[15px]">{product.name}</h3>
          <p className="truncate whitespace-nowrap text-[13px] font-medium tracking-tight text-gray-600 sm:text-[15px]">{product.cardSubtitle || "\u00a0"}</p>
        </div>

        {specifications.length > 0 && (
          <div className="mt-3 grid grid-cols-2 border-y border-gray-100 py-2 sm:grid-cols-4">
            {specifications.map((specification, index) => {
              const SpecIcon = [Award, Tag, Box, Store][index] ?? Tag;
              return (
                <div key={`${specification.label}-${specification.value}`} className={`flex min-w-0 flex-col items-center px-1 text-center ${index < specifications.length - 1 ? "border-r border-gray-100" : ""}`}>
                  <SpecIcon className="mb-1 h-4 w-4 text-pink-600" aria-hidden="true" />
                  <span className="line-clamp-1 text-[10px] font-semibold text-gray-700">{specification.label}</span>
                  <span className="line-clamp-1 text-[10px] text-gray-500">{specification.value}</span>
                </div>
              );
            })}
          </div>
        )}

        <div className={`mt-1.5 ${acceptsCard && !isReseller ? "grid grid-cols-2 gap-2" : "flex flex-col items-start text-left"}`}>
          <div className={acceptsCard && !isReseller ? "min-w-0" : "w-full"}>
            <p className={`font-semibold uppercase tracking-wider ${acceptsCard ? "text-[7px] text-emerald-700" : "text-[11px] text-gray-400"}`}>{isReseller ? "Preço revendedor" : "A partir de"}</p>
            <div className={!acceptsCard && !isReseller ? "flex flex-col items-start sm:flex-row sm:items-baseline sm:gap-1.5" : undefined}>
              <p className={`product-card-pix-price mt-0.5 whitespace-nowrap font-extrabold leading-none ${!acceptsCard && !isReseller ? "text-3xl tracking-tight text-[#16a34a]" : "text-[clamp(0.9375rem,1.7vw,1.1875rem)] text-emerald-600"}`}>
                <span aria-hidden="true"><span className="product-card-currency">R$</span>{formatPriceAmount(paymentPrices.pix.value)}</span>
                <span className="sr-only">{formatCurrency(paymentPrices.pix.value)}</span>
              </p>
              {!isReseller && <p className={`product-card-pix-caption ${!acceptsCard ? "mt-1 text-sm font-bold leading-none text-[#15803d] sm:mt-0" : "mt-px text-[10px] font-semibold leading-none text-emerald-700"}`}>no Pix</p>}
            </div>
          </div>
          {acceptsCard && !isReseller && (
            <div className="relative z-10 min-w-0 border-l border-gray-200 bg-white pl-2">
              <p className="text-[7px] font-bold uppercase tracking-wide text-gray-400">A partir de</p>
              <p className="product-card-card-price mt-0.5 whitespace-nowrap text-[clamp(0.9375rem,1.7vw,1.1875rem)] font-bold leading-none text-gray-500">
                <span aria-hidden="true"><span className="product-card-currency">R$</span>{formatPriceAmount(globalCardPrice)}</span>
                <span className="sr-only">{formatCurrency(globalCardPrice)}</span>
              </p>
              <p className="product-card-card-caption mt-px text-[10px] font-medium leading-none text-gray-500">no Cartão</p>
            </div>
          )}
        </div>

        {cardDescriptionLines.length > 0 && (
          <div className="product-card-urgency mt-2 flex min-w-0 items-start gap-1 text-[9px] font-semibold leading-[1.2] tracking-[-0.015em] text-pink-700">
            <Zap className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              {cardDescriptionLines.map((line, index) => <span key={`${line}-${index}`} className="truncate" title={line}>{line}</span>)}
            </span>
          </div>
        )}

        <span className={`product-card-action mt-2 flex items-center justify-center rounded-full bg-pink-600 text-white shadow-sm transition-all hover:bg-pink-700 hover:shadow-md ${acceptsCard ? "mx-auto h-4 w-1/2 px-1 text-[9px]" : "w-full py-2.5 text-sm font-semibold"}`}>
          Ver opções
        </span>
      </CardContent>
    </Card>
    </Link>
  );
}
