import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { formatProductPrice } from "@/lib/productPrice";
import { formatProductDisplayName } from "@/lib/product-display-name";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";

const ICON_RAPIDA    = "/manus-storage/icone6_2b9ca331.png";
const ICON_ATENCIOSA = "/manus-storage/icone7_ddf5047c.png";
const ICON_CONFIAVEL = "/manus-storage/icone8_ed12432c.png";
const ICON_SIMPLES   = "/manus-storage/icone9_18e190d5.png";
const FUNDO_ROSA     = "/manus-storage/fundorosahome_c5c90261.webp";
const MASCOTE        = "/manus-storage/mascote-maria-v2_e85aa588.png";

const FONT = "'Bahnschrift', 'Segoe UI', sans-serif";

const pilares = [
  { icon: ICON_RAPIDA,    label: "AGILIDADE",    desc: "Atendimento pensado para facilitar seu dia a dia" },
  { icon: ICON_ATENCIOSA, label: "ATENCIOSA",    desc: "Sempre disposta a ajudar" },
  { icon: ICON_CONFIAVEL, label: "CONFIÁVEL",    desc: "Compromisso com cada pedido." },
  { icon: ICON_SIMPLES,   label: "FLEXIBILIDADE", desc: "Retire em nossa loja ou receba em regiões atendidas." },
];

export function HeroSection() {
  const [searchQuery, setSearchQuery] = useState("");
  const { customer } = useCustomerAuth();
  const priceAudience = customer?.priceTier === "reseller" ? "reseller" : "final";
  const [showProductResults, setShowProductResults] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();
  const normalizedQuery = searchQuery.trim();
  const { data: searchResults, isLoading: isSearching } = trpc.search.global.useQuery(
    { query: normalizedQuery },
    { enabled: normalizedQuery.length > 0 }
  );
  const productResults = searchResults?.products ?? [];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowProductResults(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectProduct = (productId: number) => {
    navigate(`/produto/${productId}`);
    setSearchQuery("");
    setShowProductResults(false);
  };

  const submitProductSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (productResults.length === 1) {
      selectProduct(productResults[0].id);
      return;
    }

    if (normalizedQuery.length > 0) {
      navigate(`/busca?q=${encodeURIComponent(normalizedQuery)}`);
    }
  };

  return (
    <section
      className="w-full relative overflow-hidden"
      style={{ minHeight: "520px", backgroundColor: "#ffffff", fontFamily: FONT }}
      aria-labelledby="hero-title"
    >
      {/* Fundo rosa blob */}
      <img
        src={FUNDO_ROSA}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none select-none"
        style={{
          objectFit: "cover",
          objectPosition: "right bottom",
        }}
        draggable={false}
      />

      {/* Container principal */}
      <div
        className="relative z-10 flex flex-col lg:flex-row items-center"
        style={{
          maxWidth: "1280px",
          margin: "0 auto",
          minHeight: "auto",
          padding: "0",
        }}
      >
        {/* ── COLUNA ESQUERDA ── */}
        <div
          style={{
            flex: "1 1 100%",
            maxWidth: "100%",
            paddingTop: "clamp(1.5rem, 4vw, 3.5rem)",
            paddingBottom: "clamp(1.5rem, 4vw, 3.5rem)",
            paddingRight: "clamp(0, 5vw, 2rem)",
          }}
        >
          {/* Título principal */}
          <h1
            style={{
              fontSize: "clamp(1.75rem, 5vw, 3.8rem)",
              fontWeight: 900,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: "#111827",
              marginBottom: "clamp(0.75rem, 2vw, 1.25rem)",
              fontFamily: FONT, paddingLeft: '18px',
            }}
            className="lg:text-left text-left"
            id="hero-title"
          >
            Precisou imprimir?<br />
            Pede pra{" "}
            <span style={{ color: "#E6005C" }}>Maria.</span>
          </h1>

          {/* Subtítulo */}
          <p
            style={{
              fontSize: "clamp(0.875rem, 3vw, 1.05rem)",
              fontWeight: 400,
              color: "#4B5563",
              lineHeight: 1.6,
              marginBottom: "clamp(1rem, 3vw, 1.75rem)",
              fontFamily: FONT,
              paddingLeft: '24px',
            }}
            className="lg:text-left text-left"
          >
            Materiais gráficos para sua empresa, eventos e negócios,<br />
            com praticidade e qualidade.
          </p>

          {/* Barra de busca */}
          <div ref={searchRef} style={{ maxWidth: "100%", marginBottom: "clamp(1rem, 3vw, 1.5rem)", position: "relative" }}>
            <form
              onSubmit={submitProductSearch}
              style={{
                display: "flex",
                alignItems: "center",
                backgroundColor: "#ffffff",
                borderRadius: "50px",
                border: "1.5px solid #e5e7eb",
                boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
                padding: "clamp(0.75rem, 2vw, 1rem) clamp(1rem, 3vw, 1.25rem)",
                gap: "12px",
              }}
            >
              <svg
                style={{ width: "18px", height: "18px", color: "#9CA3AF", flexShrink: 0 }}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="search"
                placeholder="Buscar produtos..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowProductResults(e.target.value.trim().length > 0);
                }}
                onFocus={() => normalizedQuery.length > 0 && setShowProductResults(true)}
                name="hero-product-search"
                autoComplete="off"
                aria-label="Buscar produtos no catálogo"
                aria-autocomplete="list"
                aria-busy={isSearching}
                aria-expanded={showProductResults && normalizedQuery.length > 0}
                aria-controls="hero-product-results"
                style={{
                  flex: 1,
                  background: "transparent",
                  border: "none",
                  outline: "none",
                  fontSize: "0.95rem",
                  color: "#374151",
                  fontFamily: FONT,
                }}
              />
              {isSearching && (
                <span
                  aria-label="Buscando produtos"
                  role="status"
                  className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-gray-200 border-t-pink-600"
                />
              )}
            </form>

            {showProductResults && normalizedQuery.length > 0 && (
              <div
                id="hero-product-results"
                role="listbox"
                aria-label="Resultados da busca de produtos"
                className="absolute left-0 right-0 z-30 overflow-y-auto bg-white border border-gray-200 rounded-2xl shadow-lg"
                style={{ top: "calc(100% + 8px)", maxHeight: "260px" }}
              >
                {isSearching ? (
                  <p role="status" className="px-5 py-3 text-sm text-gray-500">Buscando produtos...</p>
                ) : productResults.length > 0 ? (
                  <div className="divide-y divide-gray-100">
                    {productResults.map((product) => (
                      <button
                        key={product.id}
                        type="button"
                        role="option"
                        aria-selected="false"
                          aria-label={`${formatProductDisplayName(product.name, product.cardSubtitle)}, ${formatProductPrice(product, priceAudience)}`}
                        onClick={() => selectProduct(product.id)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-pink-50 focus:bg-pink-50 focus:outline-none"
                      >
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-lg border border-gray-100 object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-pink-50 text-xs font-bold text-pink-600"
                          >
                            MI
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-gray-900">{formatProductDisplayName(product.name, product.cardSubtitle)}</span>
                          <span className="mt-0.5 block text-xs text-gray-600">{formatProductPrice(product, priceAudience)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p role="status" className="px-5 py-4 text-sm text-gray-500">
                    Nenhum produto encontrado para “{normalizedQuery}”. Tente outro termo.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* 4 Pilares */}
          <div
            className="pilares-row"
            role="list"
            aria-label="Pilares da Maria Imprime"
            style={{
              display: "flex",
              flexDirection: "row",
              alignItems: "flex-start",
              gap: "clamp(0.25rem, 1vw, 1.5rem)",
              flexWrap: "nowrap",
              width: "100%",
              justifyContent: "space-between",
            }}
          >
            {pilares.map((pilar, idx) => (
              <div
                key={idx}
                className="pilar-item"
                role="listitem"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "4px",
                  flex: "1 1 0",
                  minWidth: "0",
                  textAlign: "center",
                }}
              >
                <img
                  src={pilar.icon}
                  alt=""
                  aria-hidden="true"
                  className="pilar-icon"
                  style={{
                    width: "clamp(22px, 5vw, 36px)",
                    height: "clamp(22px, 5vw, 36px)",
                    objectFit: "contain",
                    flexShrink: 0,
                  }}
                />
                <div>
                  <p
                    style={{
                      fontWeight: 800,
                      fontSize: "clamp(0.55rem, 1.8vw, 0.85rem)",
                      color: "#111827",
                      lineHeight: 1.2,
                      fontFamily: FONT,
                      margin: "0",
                      whiteSpace: "normal",
                    }}
                  >
                    {pilar.label}
                  </p>
                  <p
                    className="pilar-desc"
                    style={{
                      fontWeight: 400,
                      fontSize: "clamp(0.5rem, 1.5vw, 0.78rem)",
                      color: "#6B7280",
                      lineHeight: 1.3,
                      fontFamily: FONT,
                      margin: "0",
                    }}
                  >
                    {pilar.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── COLUNA DIREITA — mascote ── */}
        <div
          className="w-full lg:w-1/2 flex justify-center items-end"
          style={{
            flex: "1 1 50%",
            maxWidth: "100%",
            height: "auto",
            minHeight: "clamp(200px, 50vh, 520px)",
            display: "flex",
          }}
        >
          <img
            src={MASCOTE}
            alt="Maria Imprime - Mascote"
            style={{
              height: "clamp(200px, 50vh, 537px)",
              width: "auto",
              maxWidth: "100%",
              objectFit: "contain",
              objectPosition: "bottom center",
            }}
            draggable={false}
          />
        </div>
      </div>
    </section>
  );
}
