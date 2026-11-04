import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/erp/ProductionDashboard.tsx"), "utf8");
const prepressSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const productionStatusSource = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/admin/AdminStatusProducao.tsx"), "utf8");

describe("indicadores de Pré-Impressão no Dashboard de Produção", () => {
  it("usa os indicadores oficiais dentro do contêiner de Pré-Impressão", () => {
    expect(source).toContain("trpc.admin.getPrepressMenuIndicators.useQuery(undefined, {");
    expect(source).toContain('aria-label="Pré-Impressão"');
    expect(source).toContain("Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.");
    expect(source).toContain('href="/admin/pre-impressao"');
    expect(source).toContain("Ver Pré-Impressão →");
    expect(source).toContain("Liberado para análise");
    expect(source).toContain("Nova Arte Recebida");
    expect(source).toContain("prepressIndicators?.novaArteRecebida ?? 0");
    expect(source).toContain("Arte Final Aprovada");
    expect(source).toContain("md:grid-cols-4 xl:grid-cols-8");
    expect(source).not.toContain('aria-label="Status de Pré-Impressão"');
  });

  it("torna todos os cards filtros rápidos e atualiza os indicadores automaticamente", () => {
    expect(source).toContain("const [quickCardFilter, setQuickCardFilter]");
    expect(source).toContain("const toggleQuickCardFilter = (filter: string) =>");
    expect(source).toContain('aria-pressed={quickCardFilter === filter || (filter === "total" && !quickCardFilter)}');
    expect(source).toContain('aria-pressed={quickCardFilter === stage.key}');
    expect(source).toContain("refetchInterval: 10 * 1000");
    expect(source).toContain("refetchOnWindowFocus: true");
    expect(source).toContain('quickCardFilter === "awaiting_release"');
    expect(source).toContain('quickCardFilter === "approved"');
  });

  it("mantém o conteúdo do Dashboard expandido sem max-width na raiz", () => {
    expect(source).toContain('<div className="w-full space-y-5">');
    expect(source).not.toContain("max-w-7xl");
  });

  it("mantém Status de Produção neutro por padrão e rosa apenas quando ativo", () => {
    expect(source).toContain("border-gray-200 bg-gray-100 p-3 text-left text-gray-700");
    expect(source).toContain("border-2 border-pink-600 bg-pink-600 text-white");
    expect(source).toContain("quickCardFilter === stage.key ?");
    const numberPosition = source.indexOf('<p className="text-2xl font-bold">{productionStatusSummary[stage.key]}</p>');
    const labelPosition = source.indexOf('<p className="mt-2 text-sm font-semibold">{stage.label}</p>');
    expect(numberPosition).toBeGreaterThan(-1);
    expect(labelPosition).toBeGreaterThan(numberPosition);
    expect(source).toContain('<p className="mt-1 text-xs leading-5 opacity-80">{stage.description}</p>');
  });

  it("inicia Status de Produção com o filtro Pendente selecionado", () => {
    expect(productionStatusSource).toContain('const [quickCardFilter, setQuickCardFilter] = useState<string | null>("pendente");');
  });

  it("mantém itens prontos sem etiqueta na fila de acabamento até a primeira impressão", () => {
    expect(productionStatusSource).toContain('const isUnprintedReadyItem = (item: any) => isReadyForExpedition(item) && !item?.etiquetaImpressa;');
    expect(productionStatusSource).toContain('getProductionStage(item.preProductionStatus)');
    expect(productionStatusSource).toContain('|| isUnprintedReadyItem(item)');
  });

  it("mantém os 8 cards neutros e pinta o card inteiro somente quando selecionado", () => {
    expect(source).toContain('className="rounded-xl text-left transition-all hover:-translate-y-0.5 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"');
    expect(source).toContain("bg-gray-100 text-gray-700");
    expect(source).toContain("text-2xl font-bold leading-none");
    expect(source).toContain("text-sm font-semibold");
    expect(source).not.toContain("Icon: AlertTriangle");
    expect(source).toContain("border-2 border-pink-600 bg-pink-600 text-white shadow-md ring-2 ring-pink-100");
    expect(source).toContain("quickCardFilter === filter || (filter === \"total\" && !quickCardFilter)");
  });

  it("iguala a altura dos cards de Pré-Impressão ao padding de Status de Produção", () => {
    expect(source).toContain('className={`h-[120px] border-gray-200');
    expect(source).toContain('<CardContent className="p-3">');
    expect(source).toContain('className={`h-[120px] rounded-xl border border-gray-200 bg-gray-100 p-3');
    expect(source).not.toContain('h-[110px]');
    expect(source).not.toContain('line-clamp-2');
    expect(source).not.toContain('<CardContent className="p-4">');
    expect(source).toContain('bg-gray-100 p-3 text-left text-gray-700');
    expect(source).toContain('md:grid-cols-4 xl:grid-cols-8');
    expect(source).toContain('sm:grid-cols-3');
  });

  it("exibe o resumo de Status de Produção abaixo da fila principal", () => {
    expect(source).toContain("PRODUCTION_STATUS_STAGES");
    expect(source).toContain('aria-label="Status de Produção"');
    expect(source).toContain("productionStatusSummary");
    expect(source).toContain("Pendente");
    expect(source).toContain("Impresso");
    expect(source).toContain("Acabamento Finalizado");
  });

  it("espelha a fileira de oito cards e a barra de filtros sem trazer Status de Produção", () => {
    expect(prepressSource).toContain('aria-label="Pré-Impressão"');
    expect(prepressSource).toContain("md:grid-cols-4 xl:grid-cols-8");
    expect(prepressSource).toContain('className={`h-[120px] border-gray-200');
    expect(prepressSource).toContain('<CardContent className="p-3">');
    expect(prepressSource).not.toContain('<CardContent className="p-4">');
    expect(prepressSource).toContain("bg-gray-100 text-gray-700");
    expect(prepressSource).toContain("text-2xl font-bold leading-none");
    expect(prepressSource).toContain("CalendarDays");
    expect(prepressSource).toContain('value="all">Todas as filas</option>');
    expect(prepressSource).toContain('value="highest_value">Maior valor</option>');
    expect(prepressSource).not.toContain("Etapa da arte");
    expect(prepressSource).not.toContain('aria-label="Status de produção"');
  });

  it("mantém a esteira de Status de Produção e suas ações operacionais", () => {
    expect(productionStatusSource).toContain('aria-label="Status de Produção"');
    expect(productionStatusSource).toContain("PRODUCTION_STATUS_STAGES");
    expect(productionStatusSource).not.toContain('aria-label="Pré-Impressão"');
    expect(productionStatusSource).toContain("Marcar item como Impresso");
    expect(productionStatusSource).toContain("Marcar item como Acabamento Finalizado");
    expect(productionStatusSource).toContain("Controle de impressão de etiquetas");
    expect(productionStatusSource).toContain("Pendentes de Etiqueta");
    expect(productionStatusSource).toContain("Já Impressos");
    expect(productionStatusSource).toContain("ThermalLabelButton");
    expect(productionStatusSource).toContain("BulkThermalLabelsButton");
  });

  it("mantém a prévia ampliada e mostra as especificações do item selecionado", () => {
    expect(productionStatusSource).toContain("selectedPreview.item");
    expect(productionStatusSource).toContain("<OrderItemSpecs");
    expect(productionStatusSource).toContain("customDimensions={selectedPreview.item.customDimensions}");
    expect(productionStatusSource).toContain("variationSnapshot={selectedPreview.item.variationSnapshot}");
    expect(productionStatusSource).toContain('aria-label={`Especificações de ${selectedPreview.productName}`}');
  });
});
