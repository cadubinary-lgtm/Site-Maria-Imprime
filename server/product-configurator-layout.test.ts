import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");
const mariaGuidePath = resolve(process.cwd(), "client/src/components/products/MariaGuide.tsx");

describe("layout do configurador de produto", () => {
  it("não exibe o bloco de diferenciais ao lado do resumo do pedido", () => {
    const source = readFileSync(productDetailPath, "utf8");
    const guide = readFileSync(mariaGuidePath, "utf8");

    expect(source).not.toContain("Nossos diferenciais");
    expect(source).not.toContain("COMPANY_DIFFERENTIALS");
    expect(source).toContain("Resumo do pedido");
    expect(source).toContain("Pagamento Seguro");
    expect(source).toContain('xl:grid-cols-[minmax(360px,1fr)_minmax(0,1.6fr)]');
    expect(source).toContain('lg:grid-cols-[minmax(0,1fr)_280px]');
    expect(source).toContain('h-fit space-y-4 lg:sticky lg:top-4');
    expect(source).toContain("<MariaGuide compact />");
    expect(guide).toContain('w-full rounded-xl border border-pink-100');
    expect(guide).toContain('grid items-stretch gap-2 grid-cols-2 lg:grid-cols-4');
    expect(guide).toContain('expandedPanelCount === 2 ? "lg:grid-cols-2" : "lg:grid-cols-1"');
    expect(source).toContain('<div className="hidden w-full max-w-6xl mx-auto px-4 lg:block" style={{ width: "1262px", height: "840px", paddingLeft: "10px", paddingRight: "19px" }}>\n          <MariaGuide compact />\n        </div>');
    expect(source).toContain('<div className="lg:hidden">\n            <MariaGuide compact />');
    expect(source.lastIndexOf('<div className="lg:hidden">\n            <MariaGuide compact />')).toBeGreaterThan(source.indexOf("Resumo do pedido"));
    const desktopGuide = source.lastIndexOf('<div className="hidden w-full max-w-6xl mx-auto px-4 lg:block" style={{ width: "1262px", height: "840px", paddingLeft: "10px", paddingRight: "19px" }}>\n          <MariaGuide compact />');
    const outerGridClose = source.lastIndexOf('\n        </div>\n\n        </div>\n\n        <div className="hidden w-full max-w-6xl mx-auto px-4 lg:block" style={{ width: "1262px", height: "840px", paddingLeft: "10px", paddingRight: "19px" }}>');
    expect(desktopGuide).toBeGreaterThan(source.lastIndexOf("Resumo do pedido"));
    expect(outerGridClose).toBeGreaterThan(-1);
    expect(desktopGuide).toBeGreaterThan(outerGridClose);
    expect(guide).toContain('[&_.mg-top-title]:text-[15px]');
    expect(guide).toContain('[&_.mg-top-icon_svg]:h-5');
    expect(guide).toContain('lg:h-auto lg:min-h-[670px] lg:w-[1251px] lg:-ml-[13px]');
    expect(guide).toContain('lg:mt-[15px]');
    expect(guide).toContain('lg:py-3');
    expect(guide).not.toContain('lg:mb-[-18px]');
    expect(guide).not.toContain('lg:mb-[-12px]');
    expect(guide).not.toContain('style={compact ? { width: "1251px"');
    expect(source).toContain("leading-relaxed lg:line-clamp-5");
    expect(source).toContain("TermsAcceptance checked={acceptedTerms}");
    expect(source).toContain("const [isMobileProductInfoOpen, setIsMobileProductInfoOpen] = useState(false);");
    expect(source).toContain('aria-controls="product-mobile-information"');
    expect(source).toContain('aria-expanded={isMobileProductInfoOpen}');
    expect(source).toContain('className={`space-y-3 ${isMobileProductInfoOpen ? "block" : "hidden"} lg:block`}');
    expect(source).toContain('lg:line-clamp-5');
    expect(source).not.toContain("Solicitar orçamento");
    expect(source).not.toContain("Precisa de ajuda?");
    expect(source).not.toContain("handleExportBudget");
    expect(source).not.toContain("showWhatsApp");
  });

  it("padroniza os controles interativos e CTAs do configurador na identidade rosa", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("backgroundColor: isCompleted ? undefined : '#ec4899'");
    expect(source).toContain('bg-pink-600 hover:bg-pink-700 text-white font-bold py-3 rounded-xl text-base h-12');
    expect(source).toContain('border-pink-300 text-pink-700 hover:bg-pink-50');
    expect(source).toContain('border-pink-500 bg-pink-50 shadow-sm');
  });

  it("alinha os rótulos de largura e altura no mobile sem alterar o texto desktop", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('>Largura (metros)</Label>');
    expect(source).toContain('<span>Altura</span>');
    expect(source).toContain('<span className="block md:inline"> (metros)</span>');
  });

  it("mantém auto avanço de 4 segundos e permite avançar as medidas com Enter", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const DIMENSIONS_AUTO_ADVANCE_MS = 4000;");
    expect(source).toContain("dimensionsAdvanceTimerRef");
    expect(source).toContain('if (event.key !== "Enter") return;');
    expect(source).toContain('field === "width"');
    expect(source).toContain('id="product-dimension-width"');
    expect(source).toContain('id="product-dimension-height"');
    expect(source).toContain('Medidas confirmadas — avançando em 4 segundos...');
    expect(source).toContain('whitespace-nowrap text-[11px] sm:hidden');
    expect(source).toContain('Medidas confirmadas — avançando em 2 segundos...');
    expect(source).toContain("const handleConfirmDimensions = () =>");
    expect(source).toContain("Continuar e confirmar");
    expect(source).toContain("onClick={handleConfirmDimensions}");
  });

  it("remove os spinners e bloqueia alteração acidental pelo scroll nas medidas", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('onWheel={e => e.currentTarget.blur()}');
    expect(source).toContain('[appearance:textfield]');
    expect(source).toContain('[&::-webkit-inner-spin-button]:appearance-none');
    expect(source).toContain('[&::-webkit-outer-spin-button]:appearance-none');
    expect(source).toContain('id="product-dimension-width"');
    expect(source).toContain('id="product-dimension-height"');
  });

  it("organiza Upload e Link em título e apoio, sem alterar o fluxo de seleção", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("Upload de arquivos</span>");
    expect(source).toContain("Envie um ou mais arquivos do seu dispositivo</span>");
    expect(source).toContain("Link da arte</span>");
    expect(source).toContain("Cole o link da sua arte</span>");
    expect(source).toContain('className="flex min-w-0 flex-col items-start text-left leading-tight"');
    expect(source).toContain('className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-sm font-medium transition-all ${');
    expect(source).toContain('setFileMode("upload")');
    expect(source).toContain('setFileMode("link")');
  });

  it("empilha os controles de arte no mobile e organiza o seletor em blocos", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('className="grid grid-cols-1 gap-2 sm:grid-cols-2"');
    expect(source).toContain('className="flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-3"');
    expect(source).toContain('className="flex w-full min-w-0 items-start justify-center gap-3 text-left sm:w-auto sm:items-center"');
    expect(source).toContain('className="inline-flex w-full flex-shrink-0 items-center justify-center gap-1.5 rounded-lg border border-gray-300 px-3 py-1.5 text-xs text-gray-600 transition hover:bg-gray-50 sm:ml-auto sm:w-auto"');
  });

  it("exibe o aviso jurídico de qualidade sem mostrar DPI no configurador", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("A qualidade da impressão dependerá estritamente da resolução original do seu arquivo");
    expect(source).toContain("não sendo de nossa responsabilidade quaisquer distorções ou pixels aparentes");
    expect(source).not.toContain('"● Baixa resolução"');
    expect(source).not.toContain("{art.quality.message}");
  });

  it("oculta o aviso azul somente para arquivos PDF", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('art.professionalNotice && !art.file.name.toLowerCase().endsWith(".pdf")');
    expect(source).toContain('className="col-span-3 mt-1 w-full rounded-lg border border-blue-200 bg-blue-50');
  });

  it("mantém a miniatura ativa visível quando a imagem muda pelas setas", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const thumbnailsContainerRef = useRef<HTMLDivElement>(null);");
    expect(source).toContain("const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);");
    expect(source).toContain("thumbnail.scrollIntoView({ behavior: \"smooth\", block: \"nearest\", inline: \"center\" });");
    expect(source).toContain('ref={thumbnailsContainerRef} className="flex gap-2 p-3 overflow-x-auto xl:overflow-visible xl:flex-nowrap"');
    expect(source).toContain("thumbnailRefs.current[idx] = element");
  });

  it("mantém uma única etapa aberta e rola suavemente para a próxima", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('data-configurator-step="true"');
    expect(source).toContain("const openOnlyStep = (idx: number, targetId?: string) =>");
    expect(source).toContain("setOpenSteps({ [idx]: true });");
    expect(source).toContain('window.matchMedia("(max-width: 767px)").matches');
    expect(source).toContain('target.scrollIntoView({ behavior: "smooth", block: "start" });');
    expect(source).toContain('function smoothScrollWindowTo(targetY: number, duration = 900)');
    expect(source).toContain('smoothScrollWindowTo(window.scrollY + rect.bottom - bottomSafeArea, 900);');
    expect(source).toContain('smoothScrollWindowTo(window.scrollY + rect.top - topSafeArea, 900);');
    expect(source).toContain('if (fileMode !== "upload" || artFiles.length === 0 || artFilesConfirmed) return;');
    expect(source).toContain('window.matchMedia("(min-width: 768px)").matches');
    expect(source).toContain('const targetY = window.scrollY + rect.top - (window.innerHeight - rect.height) / 2;');
    expect(source).toContain('smoothScrollWindowTo(targetY, 900);');
    expect(source).toContain('id="art-files-confirmation"');
    expect(source).toContain("if (openSteps[idx])");
    expect(source).toContain('openOnlyStep(fileStepIdx, "file-upload");');
    expect(source).toContain('openOnlyStep(prazoStepIdx, "prazo");');
    expect(source).toContain('openOnlyStep(deliveryStepIdx, "delivery-options");');
    expect(source).toContain('const isMobileViewport = window.matchMedia("(max-width: 767px)").matches;');
    expect(source).toContain('if (isMobileViewport) {');
    expect(source).toContain('setOpenSteps({ [prazoStepIdx]: true });');
    expect(source).toContain('requestAnimationFrame(() => requestAnimationFrame(() => smoothScrollWindowTo(0, 900)))');
    expect(source).toContain('const handleTermsChange = (checked: boolean) =>');
    expect(source).toContain('onCheckedChange={handleTermsChange}');
    expect(source).not.toContain("[fileStepIdx]: false, [prazoStepIdx]: true");
  });

  it("mantém o aviso compacto, abre a arte em lightbox e preserva a proporção", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('className="col-span-3 mt-1 w-full px-0 py-0 text-[10px] leading-tight text-gray-900"');
    expect(source).toContain('grid grid-cols-[auto_minmax(0,1fr)_auto]');
    expect(source).not.toContain('border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px]');
    expect(source).toContain("const [lightboxArt, setLightboxArt] = useState<SelectedArtFile | null>(null);");
    expect(source).toContain("setLightboxArt(art)");
    expect(source).toContain("max-h-[90vh] max-w-[95vw] object-contain");
    expect(source).toContain('aria-label="Fechar visualização"');
    expect(source).toContain('className="scroll-mt-20 border border-gray-200');
  });
});
