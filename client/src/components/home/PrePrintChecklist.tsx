import { Link } from "wouter";
import { HOME_PRIMARY_ACTION_CLASS } from "@/lib/homeActionStyles";

const MASCOTE = "/manus-storage/mascote-loira-lupa_c11b5ab3.png";
const MOBILE_MASCOTE = "/manus-storage/mascote-loira-mobile_07e9366c.png";
const FUNDO   = "/manus-storage/fundorosa2_7ec48199.webp";
const CHECK   = "/manus-storage/certo_54c281fc.png";

const checks = [
  "Fechamento técnico em 300 DPI",
  "Conversão de cores (RGB para CMYK)",
  "Ajuste de sangria e margens de corte",
  "Conferência de fontes em curvas",
  "Criação e ajuste de máscara de corte",
  "Adequação ao formato e tamanho do pedido",
];

const FONT = "'Bahnschrift', 'Segoe UI', sans-serif";

export function PrePrintChecklist() {
  return (
    <section className="w-full bg-white px-4 pt-3 pb-5 lg:px-8" aria-label="Conferência de arquivo antes da produção">
      <div className="mx-auto max-w-7xl">
        <div className="relative" style={{ paddingTop: '12px' }}>

          {/* ── CARD ROSA ── */}
          <div
            className="relative rounded-3xl overflow-visible"
            style={{
              backgroundImage: `url(${FUNDO})`,
              backgroundSize: "cover",
              backgroundPosition: "center",
              backgroundColor: "#fdf0f5",
            }}
          >

            {/* ══════════════════════════════════════════
                DESKTOP / TABLET (md+) — layout original
                Mascote absoluta à esquerda, conteúdo à direita
            ══════════════════════════════════════════ */}
            <div className="hidden md:flex flex-row items-stretch" style={{ minHeight: "360px" }}>
              {/* Espaço reservado para a mascote */}
              <div className="flex-shrink-0" style={{ width: "280px" }} />

              {/* Conteúdo */}
              <div className="flex-1 py-10" style={{
                paddingLeft: 'clamp(1rem, 5vw, 165px)',
                paddingRight: 'clamp(1rem, 5vw, 45px)',
                paddingTop: '47px',
                paddingBottom: '80px',
              }}>
                <h2 className="mb-2 text-2xl font-black leading-tight text-gray-900 lg:text-3xl" style={{ fontFamily: FONT }}>
                  Antes de imprimir,{" "}
                  <span style={{ color: "#E6005C" }}>nós preparamos seu arquivo!</span>
                </h2>
                <p className="text-gray-600 text-sm lg:text-base mb-6" style={{ fontFamily: FONT }}>
                  Nossa equipe realiza os ajustes técnicos necessários para a produção, mantendo a qualidade original da arte enviada por você.
                </p>
                <ul className="grid grid-cols-2 gap-3 md:gap-4" aria-label="Itens conferidos no arquivo">
                  {checks.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 md:gap-3">
                      <img src={CHECK} alt="" aria-hidden="true" className="mt-0.5 h-7 w-7 shrink-0 object-contain" />
                      <span className="text-gray-800 text-sm lg:text-base font-medium leading-snug" style={{ fontFamily: FONT }}>
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Mascote desktop — posicionada absolutamente */}
            <img
              src={MASCOTE}
              alt=""
              aria-hidden="true"
              className="hidden md:block absolute object-contain object-bottom drop-shadow-lg pointer-events-none"
              style={{
                width: "auto",
                bottom: 0,
                left: "0px",
                top: "-80px",
                height: "calc(100% + 80px)",
                maxHeight: "none",
                objectFit: "contain",
                objectPosition: "bottom",
              }}
              draggable={false}
            />

            <Link href="/documentos/normas-envio-arte" aria-label="Ver normas para envio da arte" className={`${HOME_PRIMARY_ACTION_CLASS} absolute bottom-4 left-1/2 hidden max-md:hidden w-40 -translate-x-1/2 !px-0 md:inline-flex`}>
              Ver normas
            </Link>

            {/* ══════════════════════════════════════════
                MOBILE (<md) — layout da imagem enviada:
                1. Título + subtítulo no topo
                2. Mascote à esquerda + grid 2 colunas à direita
            ══════════════════════════════════════════ */}
            <div className="md:hidden px-4 pt-5 pb-5">
              {/* Título */}
              <h2 className="mb-2 text-[25px] font-black leading-[1.12] text-gray-900" style={{ fontFamily: FONT }}>
                Antes de imprimir,{" "}
                <span style={{ color: "#E6005C" }}>nós preparamos seu arquivo!</span>
              </h2>
              {/* Subtítulo */}
              <p className="mb-5 text-[15px] leading-[1.35] text-gray-600" style={{ fontFamily: FONT }}>
                Nossa equipe realiza os ajustes técnicos necessários para a produção, mantendo a qualidade original da arte enviada por você.
              </p>

              {/* Mascote + checks lado a lado */}
              <div className="flex items-stretch gap-2.5">
                {/* Mascote ampliada — ocupa a coluna esquerda como na referência */}
                <div className="flex flex-shrink-0 items-end" style={{ width: "50%" }}>
                  <img
                    src={MOBILE_MASCOTE}
                    alt="Mascote Maria Imprime conferindo a arte"
                    className="h-auto w-full object-contain drop-shadow-lg"
                    draggable={false}
                  />
                </div>

                {/* Grid 2 colunas de checks — texto bem pequeno */}
                <div className="flex min-w-0 flex-1 flex-col">
                  <ul className="grid min-w-0 grid-cols-2 gap-x-2.5 gap-y-2.5" aria-label="Itens conferidos no arquivo">
                    {checks.map((item, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <img src={CHECK} alt="" aria-hidden="true" className="mt-0.5 shrink-0 object-contain" style={{width: '14px', height: '14px'}} />
                        <span style={{ fontFamily: FONT, fontSize: '10px', lineHeight: '1.28', color: '#1f2937', fontWeight: 600 }}>
                          {item}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <Link href="/documentos/normas-envio-arte" aria-label="Ver normas para envio da arte" className={`${HOME_PRIMARY_ACTION_CLASS} mt-5 w-36 self-center`}>
                    Ver normas
                  </Link>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
}
