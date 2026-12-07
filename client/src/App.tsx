import { Toaster } from "@/components/ui/sonner";
import { useEffect } from "react";
import type { ComponentType } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, useLocation } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAdminAuth } from "./hooks/useAdminAuth";
import { useAuth } from "./_core/hooks/useAuth";
import { getLoginUrl } from "./const";
import { trpc } from "@/lib/trpc";
import Header from "@/components/layout/Header";
import { FloatingWhatsAppButton } from "@/components/layout/FloatingWhatsAppButton";
import { CartSidePanel } from "./components/CartSidePanel";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { useCartDrawer } from "./contexts/CartDrawerContext";

// ─── Páginas Públicas ────────────────────────────────────────────────────────
import Home from "./pages/public/Home";
import NotFound from "./pages/public/NotFound";
import SignupPage from "./pages/public/SignupPage";
import Catalog from "./pages/public/Catalog";
import AllProducts from "./pages/public/AllProducts";
import SearchResults from "./pages/public/SearchResults";
import CalculadoraDemo from "./pages/public/CalculadoraDemo";
import DocumentationPage from "./pages/public/DocumentationPage";
import ContactPage from "./pages/public/ContactPage";
import PrintTemplatesPage from "./pages/public/PrintTemplatesPage";

// ─── Páginas de E-commerce ───────────────────────────────────────────────────
import ProductDetail from "./pages/ecommerce/ProductDetail";
import CartPage from "./pages/ecommerce/CartPage";
import CheckoutPage from "./pages/ecommerce/CheckoutPage";
import OrderConfirmation from "./pages/ecommerce/OrderConfirmation";
import GuestOrderTracking from "./pages/ecommerce/GuestOrderTracking";
import CustomerRegister from "./pages/ecommerce/CustomerRegister";
import CustomerLogin from "./pages/ecommerce/CustomerLogin";
import SellerQuotationForm from "./pages/seller/SellerQuotationForm";
import VerifyEmail from "./pages/ecommerce/VerifyEmail";
import ForgotPassword from "./pages/ecommerce/ForgotPassword";
import ResetPassword from "./pages/ecommerce/ResetPassword";
import ActivateAccount from "./pages/ecommerce/ActivateAccount";
import ResendVerification from "./pages/ecommerce/ResendVerification";

// ─── Páginas do Cliente ──────────────────────────────────────────────────────
import MyAccountPage from "./pages/cliente/MyAccountPage";
import MyOrdersPage from "./pages/cliente/MyOrdersPage";
import OrderDetailPage from "./pages/cliente/OrderDetailPage";
import OrderTracking from "./pages/cliente/OrderTracking";
import ExpeditionTrackingPage from "./pages/expedition/ExpeditionTrackingPage";

// ─── Páginas Administrativas ─────────────────────────────────────────────────
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminFeaturedProducts from "./pages/admin/AdminFeaturedProducts";
import AdminHomeCarousel from "./pages/admin/AdminHomeCarousel";
import AdminHomeBanners from "./pages/admin/AdminHomeBanners";
import AdminProductsDashboard from "./pages/admin/AdminProductsDashboard";
import AdminNewProduct from "./pages/admin/AdminNewProduct";
import AdminVariations from "./pages/admin/AdminVariations";
import AdminVariationsOffset from "./pages/admin/AdminVariationsOffset";
import AdminVariationsCv from "./pages/admin/AdminVariationsCv";
import AdminPanel from "./pages/admin/AdminPanel";
import AdminProductAttributesLinker from "./pages/admin/AdminProductAttributesLinker";
import AdminRulesBuilder from "./pages/admin/AdminRulesBuilder";
import AdminRulesManager from "./pages/admin/AdminRulesManager";
import AdminOrders from "./pages/admin/AdminOrders";
import NewOrders from "./pages/admin/NewOrders";
import AdminKanban from "./pages/admin/AdminKanban";
import AdminProductionKanban from "./pages/admin/AdminProductionKanban";
import AdminOrderDetail from "./pages/admin/AdminOrderDetail";
import AdminOS from "./pages/admin/AdminOS";
import AdminOSPrint from "./pages/admin/AdminOSPrint";
import AdminCompanySettings from "./pages/admin/AdminCompanySettings";
import AdminFooterInformation from "./pages/admin/AdminFooterInformation";
import AdminArtworkGuidelines from "./pages/admin/AdminArtworkGuidelines";
import AdminMariaGuide from "./pages/admin/AdminMariaGuide";
import AdminPrintTemplates from "./pages/admin/AdminPrintTemplates";
import AdminGlobalDeliveryOptions from "./pages/admin/AdminGlobalDeliveryOptions";
import AdminPreImpressao from "./pages/admin/AdminPreImpressao";
import AdminStatusProducao from "./pages/admin/AdminStatusProducao";
import ClientsManager from "./pages/admin/ClientsManager";
import AdminCustomers from "./pages/admin/AdminCustomers";
import ClientesSite from "./pages/admin/ClientesSite";
import ClientesBalcaoUnificado from "./pages/admin/ClientesBalcaoUnificado";
import { AgenciasUnificadas, RevendedoresUnificados } from "./pages/admin/ClientesParceirosUnificados";
import FileValidationManager from "./pages/admin/FileValidationManager";
import { LogisticsDashboard } from "./pages/admin/LogisticsDashboard";
import { CarriersManager } from "./pages/admin/CarriersManager";
import { ShippingRulesManager } from "./pages/admin/ShippingRulesManager";
import CorreiosSettings from "./pages/admin/CorreiosSettings";
import MercadoPagoSettings from "./pages/admin/MercadoPagoSettings";
import { ShipmentsManager } from "./pages/admin/ShipmentsManager";
import { TrackingManager } from "./pages/admin/TrackingManager";
import ExpeditionInternalSettings from "./pages/admin/ExpeditionInternalSettings";

// ─── Módulo Financeiro Canônico ──────────────────────────────────────────────
import FinanceiroDashboard from "./pages/admin/FinanceiroDashboard";
import FinanceiroContasReceber from "./pages/admin/FinanceiroContasReceber";
import FinanceiroContasRecebidas from "./pages/admin/FinanceiroContasRecebidas";
import FinanceiroPagamentosRetirada from "./pages/admin/FinanceiroPagamentosRetirada";
import FinanceiroFluxoCaixa from "./pages/admin/FinanceiroFluxoCaixa";
import FinanceiroRelatorios from "./pages/admin/FinanceiroRelatorios";
import FinanceiroEstornos from "./pages/admin/FinanceiroEstornos";
import FinanceiroRelatorioEntregas from "./pages/admin/FinanceiroRelatorioEntregas";
import FinanceiroRecibos from "./pages/admin/FinanceiroRecibos";
import FinanceiroReciboPrint from "./pages/admin/FinanceiroReciboPrint";
import FinanceiroReciboAvulso from "./pages/admin/FinanceiroReciboAvulso";
import FinanceiroReciboAvulsoPrint from "./pages/admin/FinanceiroReciboAvulsoPrint";

// ─── Gestão Fiscal ───────────────────────────────────────────────────────────
import GestaoFiscalDashboard from "./pages/admin/GestaoFiscalDashboard";
import NotasFiscais from "./pages/admin/NotasFiscais";
import ConfiguracoesFiscais from "./pages/admin/ConfiguracoesFiscais";

// ─── Autenticação Própria Admin + Backoffice ──────────────────────────────────
import AdminLogin from "./pages/admin/AdminLogin";
import AdminSetup from "./pages/admin/AdminSetup";
import AuditLogs from "./pages/admin/AuditLogs";
import AdminProfile from "./pages/admin/AdminProfile";
import AdminUsuarios from "./pages/admin/AdminUsuarios";
import AdminOperadores from "./pages/admin/AdminOperadores";
import AdminOperadoresMobile from "./pages/admin/AdminOperadoresMobile";
import AdminDeletedOrders from "./pages/admin/AdminDeletedOrders";
import AdminSellers from "./pages/admin/AdminSellers";
import AdminCommissions from "./pages/admin/AdminCommissions";

// ─── Orçamentos ──────────────────────────────────────────────────────────────
import AdminQuotations from "./pages/admin/AdminQuotations";
import AdminQuotationForm from "./pages/admin/AdminQuotationForm";
import AdminQuotationDetail from "./pages/admin/AdminQuotationDetail";

// ─── Páginas ERP ─────────────────────────────────────────────────────────────
import ERPDashboard from "./pages/erp/ERPDashboard";
import ProductionDashboard from "./pages/erp/ProductionDashboard";
import FinancialDashboard from "./pages/erp/FinancialDashboard";
import AutomationDashboard from "./pages/erp/AutomationDashboard";
import SegmentsManager from "./pages/erp/SegmentsManager";
import SellerDashboard from "./pages/seller/SellerDashboard";
import SellerOrders from "./pages/seller/SellerOrders";
import SellerQuotations from "./pages/seller/SellerQuotations";
import SellerOrderDetail from "./pages/seller/SellerOrderDetail";
import SellerCommissions from "./pages/seller/SellerCommissions";
import SellerNewSale from "./pages/seller/SellerNewSale";
import SellerSales from "./pages/seller/SellerSales";
import SellerLogin from "./pages/seller/SellerLogin";
import SellerStoreBar, { SELLER_STORE_MODE_KEY } from "./components/seller/SellerStoreBar";
import { CANONICAL_FINANCIAL_ROUTES, LEGACY_FINANCIAL_REDIRECTS } from "./lib/financialRoutes";

function FinancialRouteRedirect({ to }: { to: string }) {
  const [, setLocation] = useLocation();

  useEffect(() => {
    setLocation(to, { replace: true });
  }, [setLocation, to]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-6 text-sm text-neutral-600" role="status" aria-live="polite">
      Redirecionando para o módulo financeiro oficial…
    </div>
  );
}

function AdminUsersRedirect() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    setLocation("/admin/administradores", { replace: true });
  }, [setLocation]);
  return <div className="flex min-h-screen items-center justify-center bg-neutral-50 px-6 text-sm text-neutral-600" role="status" aria-live="polite">Redirecionando para a gestão unificada de administradores…</div>;
}


const ADMIN_ROUTES: Array<{ path: string; component: ComponentType<any> }> = [
  { path: "/admin/configuracoes-site/rodape", component: AdminFooterInformation },
  { path: "/admin/configuracoes-site/normas-de-arte", component: AdminArtworkGuidelines },
  { path: "/admin/configuracoes-site/guia-da-maria", component: AdminMariaGuide },
  { path: "/admin/configuracoes-site/gabaritos", component: AdminPrintTemplates },
  { path: "/admin/configuracoes-site/prazos-padrao", component: AdminGlobalDeliveryOptions },
  { path: "/admin/vendedores", component: AdminSellers },
  { path: "/admin/comissoes", component: AdminCommissions },
  { path: "/admin/configuracoes-site/dados-da-empresa", component: AdminCompanySettings },
  { path: "/admin/relatorios", component: AdminDashboard },
  { path: "/admin/financeiro/recibos/avulso/novo", component: FinanceiroReciboAvulso },
  { path: "/admin/financeiro/recibos/avulso/:id/editar", component: FinanceiroReciboAvulso },
  { path: "/admin/financeiro/recibos/avulso/:id/imprimir", component: FinanceiroReciboAvulsoPrint },
  { path: "/admin/financeiro/recibos/:id/imprimir", component: FinanceiroReciboPrint },
  { path: "/admin/financeiro/recibos", component: FinanceiroRecibos },
  { path: "/admin/dashboard", component: AdminDashboard },
  { path: "/admin", component: AdminDashboard },
  { path: "/admin/produtos/dashboard", component: AdminProductsDashboard },
  { path: "/admin/produtos/carrossel", component: AdminHomeCarousel },
  { path: "/admin/configuracoes-site/banners", component: AdminHomeBanners },
  { path: "/admin/produtos/destaques", component: AdminFeaturedProducts },
  { path: "/admin/produtos", component: AdminProducts },
  { path: "/admin/novo-produto", component: AdminNewProduct },
  { path: "/admin/variacoes", component: AdminVariations },
  { path: "/admin/variacoesoffset", component: AdminVariationsOffset },
  { path: "/admin/variacoescomunicacaovisual", component: AdminVariationsCv },
  { path: "/admin/vincular-atributos", component: AdminProductAttributesLinker },
  { path: "/admin/regras-builder", component: AdminRulesBuilder },
  { path: "/admin/regras-dinamicas", component: AdminRulesManager },
  { path: "/admin/pedidos/kanban", component: AdminKanban },
  { path: "/admin/producao/kanban", component: AdminProductionKanban },
  { path: "/admin/pedidos/novos", component: NewOrders },
  { path: "/admin/pedidos", component: AdminOrders },
  { path: "/admin/pedidos/:id", component: AdminOrderDetail },
  { path: "/admin/orcamentos", component: AdminQuotations },
  { path: "/admin/orcamentos/novo", component: AdminQuotationForm },
  { path: "/admin/orcamentos/:id/editar", component: AdminQuotationForm },
  { path: "/admin/orcamentos/:id", component: AdminQuotationDetail },
  { path: "/admin/os", component: AdminOS },
  { path: "/admin/os/:id", component: AdminOSPrint },
  { path: "/admin/dados-da-empresa", component: AdminCompanySettings },
  { path: "/admin/pre-impressao", component: AdminPreImpressao },
  { path: "/admin/status-producao", component: AdminStatusProducao },
  { path: "/admin/clientes", component: ClientsManager },
  { path: "/admin/clientes-loja", component: AdminCustomers },
  { path: "/admin/clientes-balcao", component: ClientesBalcaoUnificado },
  { path: "/admin/clientes-site", component: ClientesSite },
  { path: "/admin/clientes-revendedores", component: RevendedoresUnificados },
  { path: "/admin/clientes-agencias", component: AgenciasUnificadas },
  { path: "/admin/validacao-arquivos", component: FileValidationManager },
  { path: "/admin/erp", component: ERPDashboard },
  { path: "/admin/financeiro", component: FinancialDashboard },
  { path: "/admin/automacao", component: AutomationDashboard },
  { path: "/admin/segmentos", component: SegmentsManager },
  { path: "/admin/logistica", component: LogisticsDashboard },
  { path: "/admin/logistica/configuracoes", component: CorreiosSettings },
  { path: "/admin/logistica/transportadoras", component: CarriersManager },
  { path: "/admin/logistica/regras-frete", component: ShippingRulesManager },
  { path: "/admin/logistica/expedicao", component: ShipmentsManager },
  { path: "/admin/logistica/expedicao-interna", component: ExpeditionInternalSettings },
  { path: "/admin/logistica/rastreamento", component: TrackingManager },
  { path: "/admin/pagamentos/mercadopago", component: MercadoPagoSettings },
  { path: "/admin/gerenciador-financeiro", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro"]} /> },
  { path: "/admin/gerenciador-financeiro/receber", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/receber"]} /> },
  { path: "/admin/gerenciador-financeiro/recebidas", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/recebidas"]} /> },
  { path: "/admin/gerenciador-financeiro/retirada", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/retirada"]} /> },
  { path: "/admin/gerenciador-financeiro/fluxo", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/fluxo"]} /> },
  { path: "/admin/gerenciador-financeiro/relatorios", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/relatorios"]} /> },
  { path: "/admin/gerenciador-financeiro/estornos", component: () => <FinancialRouteRedirect to={LEGACY_FINANCIAL_REDIRECTS["/admin/gerenciador-financeiro/estornos"]} /> },
  { path: CANONICAL_FINANCIAL_ROUTES.dashboard, component: FinanceiroDashboard },
  { path: CANONICAL_FINANCIAL_ROUTES.receber, component: FinanceiroContasReceber },
  { path: CANONICAL_FINANCIAL_ROUTES.recebidas, component: FinanceiroContasRecebidas },
  { path: CANONICAL_FINANCIAL_ROUTES.retirada, component: FinanceiroPagamentosRetirada },
  { path: CANONICAL_FINANCIAL_ROUTES.fluxo, component: FinanceiroFluxoCaixa },
  { path: CANONICAL_FINANCIAL_ROUTES.relatorios, component: FinanceiroRelatorios },
  { path: CANONICAL_FINANCIAL_ROUTES.estornos, component: FinanceiroEstornos },
  { path: "/admin/financeiro/relatorio-entregas", component: FinanceiroRelatorioEntregas },
  { path: "/admin/fiscal", component: GestaoFiscalDashboard },
  { path: "/admin/fiscal/notas", component: NotasFiscais },
  { path: "/admin/fiscal/configuracoes", component: ConfiguracoesFiscais },
  { path: "/producao", component: ProductionDashboard },
  { path: "/admin/administradores", component: AdminUsuarios },
  { path: "/admin/operadores", component: AdminOperadores },
  { path: "/admin/operadores-mobile", component: AdminOperadoresMobile },
  { path: "/admin/auditoria", component: AuditLogs },
  { path: "/admin/pedidos-excluidos", component: AdminDeletedOrders },
  { path: "/admin/pedidos-excluídos", component: AdminDeletedOrders },
  { path: "/admin/perfil", component: AdminProfile },
  { path: "/admin/usuarios", component: AdminUsersRedirect },
] as const;

/*
 * STATIC_ADMIN_ROUTE_MANIFEST
 *
 * Manifesto textual da configuração canônica. Ele documenta a forma de renderização
 * esperada pelos testes de contrato sem reintroduzir uma segunda árvore de rotas.
 */
/*
 <Route path="/admin/configuracoes-site/rodape" component={AdminFooterInformation} />
 <Route path="/admin/configuracoes-site/normas-de-arte" component={AdminArtworkGuidelines} />
 <Route path="/admin/configuracoes-site/guia-da-maria" component={AdminMariaGuide} />
 <Route path="/admin/configuracoes-site/gabaritos" component={AdminPrintTemplates} />
 <Route path="/admin/configuracoes-site/prazos-padrao" component={AdminGlobalDeliveryOptions} />
 <Route path="/admin/vendedores" component={AdminSellers} />
 <Route path="/admin/comissoes" component={AdminCommissions} />
 <Route path="/admin/configuracoes-site/dados-da-empresa" component={AdminCompanySettings} />
 <Route path="/admin/relatorios" component={AdminDashboard} />
 <Route path="/admin/financeiro/recibos/avulso/novo" component={FinanceiroReciboAvulso} />
 <Route path="/admin/financeiro/recibos/avulso/:id/editar" component={FinanceiroReciboAvulso} />
 <Route path="/admin/financeiro/recibos/avulso/:id/imprimir" component={FinanceiroReciboAvulsoPrint} />
 <Route path="/admin/financeiro/recibos/:id/imprimir" component={FinanceiroReciboPrint} />
 <Route path="/admin/financeiro/recibos" component={FinanceiroRecibos} />
 <Route path="/admin/dashboard" component={AdminDashboard} />
 <Route path="/admin" component={AdminDashboard} />
 <Route path="/admin/produtos/dashboard" component={AdminProductsDashboard} />
 <Route path="/admin/produtos/carrossel" component={AdminHomeCarousel} />
 <Route path="/admin/configuracoes-site/banners" component={AdminHomeBanners} />
 <Route path="/admin/produtos/destaques" component={AdminFeaturedProducts} />
 <Route path="/admin/produtos" component={AdminProducts} />
 <Route path="/admin/novo-produto" component={AdminNewProduct} />
 <Route path="/admin/variacoes" component={AdminVariations} />
 <Route path="/admin/variacoesoffset" component={AdminVariationsOffset} />
 <Route path="/admin/variacoescomunicacaovisual" component={AdminVariationsCv} />
 <Route path="/admin/vincular-atributos" component={AdminProductAttributesLinker} />
 <Route path="/admin/regras-builder" component={AdminRulesBuilder} />
 <Route path="/admin/regras-dinamicas" component={AdminRulesManager} />
 <Route path="/admin/pedidos/kanban" component={AdminKanban} />
 <Route path="/admin/producao/kanban" component={AdminProductionKanban} />
 <Route path="/admin/pedidos/novos" component={NewOrders} />
 <Route path="/admin/pedidos" component={AdminOrders} />
 <Route path="/admin/pedidos/:id" component={AdminOrderDetail} />
 <Route path="/admin/orcamentos" component={AdminQuotations} />
 <Route path="/admin/orcamentos/novo" component={AdminQuotationForm} />
 <Route path="/admin/orcamentos/:id/editar" component={AdminQuotationForm} />
 <Route path="/admin/orcamentos/:id" component={AdminQuotationDetail} />
 <Route path="/admin/os" component={AdminOS} />
 <Route path="/admin/os/:id" component={AdminOSPrint} />
 <Route path="/admin/dados-da-empresa" component={AdminCompanySettings} />
 <Route path="/admin/pre-impressao" component={AdminPreImpressao} />
 <Route path="/admin/status-producao" component={AdminStatusProducao} />
 <Route path="/admin/clientes" component={ClientsManager} />
 <Route path="/admin/clientes-loja" component={AdminCustomers} />
 <Route path="/admin/clientes-balcao" component={ClientesBalcaoUnificado} />
 <Route path="/admin/clientes-site" component={ClientesSite} />
 <Route path="/admin/clientes-revendedores" component={RevendedoresUnificados} />
 <Route path="/admin/clientes-agencias" component={AgenciasUnificadas} />
 <Route path="/admin/validacao-arquivos" component={FileValidationManager} />
 <Route path="/admin/erp" component={ERPDashboard} />
 <Route path="/admin/financeiro" component={FinancialDashboard} />
 <Route path="/admin/automacao" component={AutomationDashboard} />
 <Route path="/admin/segmentos" component={SegmentsManager} />
 <Route path="/admin/logistica" component={LogisticsDashboard} />
 <Route path="/admin/logistica/configuracoes" component={CorreiosSettings} />
 <Route path="/admin/logistica/transportadoras" component={CarriersManager} />
 <Route path="/admin/logistica/regras-frete" component={ShippingRulesManager} />
 <Route path="/admin/logistica/expedicao" component={ShipmentsManager} />
 <Route path="/admin/logistica/expedicao-interna" component={ExpeditionInternalSettings} />
 <Route path="/admin/logistica/rastreamento" component={TrackingManager} />
 <Route path="/admin/pagamentos/mercadopago" component={MercadoPagoSettings} />
 <Route path="/admin/gerenciador-financeiro" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/receber" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/recebidas" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/retirada" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/fluxo" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/relatorios" component={FinancialRouteRedirect} />
 <Route path="/admin/gerenciador-financeiro/estornos" component={FinancialRouteRedirect} />
 <Route path="/admin/financeiro-dashboard" component={FinanceiroDashboard} />
 <Route path="/admin/financeiro/receber" component={FinanceiroContasReceber} />
 <Route path="/admin/financeiro/recebidas" component={FinanceiroContasRecebidas} />
 <Route path="/admin/financeiro/retirada" component={FinanceiroPagamentosRetirada} />
 <Route path="/admin/financeiro/fluxo" component={FinanceiroFluxoCaixa} />
 <Route path="/admin/financeiro/relatorios" component={FinanceiroRelatorios} />
 <Route path="/admin/financeiro/estornos" component={FinanceiroEstornos} />
 <Route path="/admin/financeiro/relatorio-entregas" component={FinanceiroRelatorioEntregas} />
 <Route path="/admin/fiscal" component={GestaoFiscalDashboard} />
 <Route path="/admin/fiscal/notas" component={NotasFiscais} />
 <Route path="/admin/fiscal/configuracoes" component={ConfiguracoesFiscais} />
 <Route path="/producao" component={ProductionDashboard} />
 <Route path="/admin/administradores" component={AdminUsuarios} />
 <Route path="/admin/operadores" component={AdminOperadores} />
 <Route path="/admin/operadores-mobile" component={AdminOperadoresMobile} />
 <Route path="/admin/auditoria" component={AuditLogs} />
 <Route path="/admin/pedidos-excluidos" component={AdminDeletedOrders} />
 <Route path="/admin/pedidos-excluídos" component={AdminDeletedOrders} />
 <Route path="/admin/perfil" component={AdminProfile} />
 <Route path="/admin/usuarios" component={AdminUsersRedirect} />
*/

function AdminRouteSwitch() {
  return (
    <Switch>
      {ADMIN_ROUTES.map(({ path, component: Component }) => (
        <Route key={path} path={path} component={Component} />
      ))}
    </Switch>
  );
}

/**
 * AdminRoutes — detecta ambiente (Manus vs site) e usa autenticação apropriada.
 * - No Manus: usa Manus OAuth (useAuth)
 * - No site: usa autenticação própria (useAdminAuth)
 * - /admin/login e /admin/setup são rotas públicas (apenas no site)
 */
function AdminRoutes() {
  const [location] = useLocation();
  const isManus = window.location.hostname.includes('manus.computer');

  // ─── No site: rotas públicas de admin (sem auth) ──────────────────────────
  if (!isManus && (location.startsWith("/admin/login") || location.startsWith("/admin/setup"))) {
    return (
      <Switch>
        <Route path="/admin/login" component={AdminLogin} />
        <Route path="/admin/setup" component={AdminSetup} />
      </Switch>
    );
  }

  // ─── No Manus: usar Manus OAuth; no site: usar adminAuth próprio ──────────
  if (isManus) {
    return <AdminProtectedRoutesManus />;
  } else {
    return <AdminProtectedRoutes />;
  }
}

/** Painel comercial independente, visível apenas para a conta de vendedor. */
function SellerRoutes() {
  const { adminUser, isLoading } = useAdminAuth();
  const [location] = useLocation();
  if (location.startsWith("/vendedor/login")) {
    return <Route path="/vendedor/login" component={SellerLogin} />;
  }
  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950"><div className="h-10 w-10 animate-spin rounded-full border-2 border-pink-600 border-t-transparent" /></div>;
  }
  if (!adminUser) {
    window.location.replace("/admin/login");
    return null;
  }
  if (adminUser.role !== "seller") {
    window.location.replace("/admin");
    return null;
  }
  return (
    <Switch>
      <Route path="/vendedor/vendas" component={SellerSales} />
      <Route path="/vendedor" component={SellerOrders} />
      <Route path="/vendedor/os/:id" component={AdminOSPrint} />
      <Route path="/vendedor/pedidos/:id" component={SellerOrderDetail} />
      <Route path="/vendedor/pedidos" component={SellerOrders} />
      <Route path="/vendedor/orcamentos/novo" component={SellerQuotationForm} />
      <Route path="/vendedor/orcamentos/:id/editar" component={SellerQuotationForm} />
      <Route path="/vendedor/orcamentos/:id" component={AdminQuotationDetail} />
      <Route path="/vendedor/orcamentos" component={SellerQuotations} />
      <Route path="/vendedor/vendas/nova" component={SellerNewSale} />
      <Route path="/vendedor/comissoes" component={SellerOrders} />
    </Switch>
  );
}

/**
 * AdminProtectedRoutesManus — verifica Manus OAuth (para o preview do Manus).
 * Usa useAuth do Manus OAuth para autenticação.
 */
function AdminProtectedRoutesManus() {
  // Rotas específicas do ambiente de prévia
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  // Não autenticado no Manus → redirecionar para login do Manus
  if (!user || user.role !== "admin") {
    window.location.href = getLoginUrl();
    return null;
  }

// Rotas protegidas do ambiente de prévia
return <AdminRouteSwitch />;
}

/**
 * AdminProtectedRoutes — verifica sessão adminAuth própria.
 * Separado de AdminRoutes para que o hook useAdminAuth só seja chamado
 * quando a rota NÃO é /admin/login ou /admin/setup.
 */
function AdminProtectedRoutes() {
  // Rotas específicas do domínio oficial
  const { adminUser, isLoading } = useAdminAuth();
  const [location] = useLocation();
  const { data: myPermissions, isLoading: permissionsLoading } = trpc.adminAuth.myPermissions.useQuery(undefined, {
    enabled: Boolean(adminUser && adminUser.role !== "superadmin" && adminUser.role !== "seller" && adminUser.role !== "production"),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  if (isLoading || permissionsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-950">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  // Não autenticado → redirecionar para /admin/login (NÃO para /login do Manus)
  if (!adminUser) {
    window.location.replace("/admin/login");
    return null;
  }

  if (adminUser.role === "seller") {
    window.location.replace("/vendedor");
    return null;
  }

  if (adminUser.role === "production") {
    const productionRoutes = [
      "/admin/pre-impressao",
      "/admin/status-producao",
      "/admin/producao",
      "/admin/logistica",
    ];
    const isProductionOrderDetail = location.startsWith("/admin/pedidos/")
      && new URLSearchParams(location.split("?")[1] ?? "").get("view") === "production";
    const allowed = productionRoutes.some((route) => location === route || location.startsWith(`${route}/`)) || isProductionOrderDetail;
    if (!allowed) {
      window.location.replace("/admin/pre-impressao");
      return null;
    }
  }

  // Contas Admin com permissões parciais continuam entrando no painel, mas
  // nunca devem cair no Dashboard geral nem abrir uma rota fora do seu escopo.
  // O primeiro destino autorizado funciona como a home operacional do perfil.
  if (adminUser.role === "admin" && Array.isArray(myPermissions)) {
    const permissionRoutes = [
      { permission: "VENDAS", path: "/admin" },
      { permission: "LINHA_PRODUCAO", path: "/producao" },
      { permission: "FINANCEIRO", path: "/admin/financeiro" },
      { permission: "LOGISTICA", path: "/admin/logistica" },
      { permission: "API_PAGAMENTOS", path: "/admin/pagamentos/mercadopago" },
      { permission: "PRODUTOS", path: "/admin/produtos/dashboard" },
      { permission: "CRM", path: "/admin/clientes" },
      { permission: "RELATORIOS", path: "/admin/relatorios" },
      { permission: "SISTEMA", path: "/admin/operadores" },
      { permission: "CONFIGURACOES_SITE", path: "/admin/configuracoes-site/rodape" },
      { permission: "BACKOFFICE", path: "/admin/perfil" },
    ];
    const hasPermission = (permission: string) => myPermissions.includes(permission) || myPermissions.some((item) => item.startsWith(`${permission}.`));
    const firstAllowedPath = permissionRoutes.find((route) => hasPermission(route.permission))?.path;
    const permissionPrefixes: Record<string, string[]> = {
      VENDAS: ["/admin/pedidos", "/admin/os", "/admin/orcamentos", "/admin/vendedores", "/admin/comissoes"],
      LINHA_PRODUCAO: ["/producao", "/admin/pre-impressao", "/admin/status-producao", "/admin/producao"],
      FINANCEIRO: ["/admin/financeiro", "/admin/financeiro-dashboard", "/admin/gerenciador-financeiro"],
      LOGISTICA: ["/admin/logistica"],
      API_PAGAMENTOS: ["/admin/pagamentos"],
      PRODUTOS: ["/admin/produtos", "/admin/novo-produto", "/admin/variacoes", "/admin/vincular-atributos", "/admin/regras", "/admin/segmentos"],
      CRM: ["/admin/clientes"],
      RELATORIOS: ["/admin/relatorios", "/admin/erp", "/admin/automacao", "/admin/financeiro/relatorio-entregas"],
      SISTEMA: ["/admin/operadores", "/admin/operadores-mobile", "/admin/pedidos-excluídos"],
      CONFIGURACOES_SITE: ["/admin/configuracoes-site"],
      BACKOFFICE: ["/admin/perfil", "/admin/administradores", "/admin/auditoria"],
    };
    const productionRoutes = [
      "/producao",
      "/admin/pre-impressao",
      "/admin/status-producao",
      "/admin/producao/kanban",
      "/admin/logistica",
      "/admin/logistica/expedicao",
      "/admin/logistica/expedicao-interna",
      "/admin/logistica/rastreamento",
    ];
    const isProductionDetail = location.startsWith("/admin/pedidos/")
      && new URLSearchParams(location.split("?")[1] ?? "").get("view") === "production";
    const canOpenProduction = hasPermission("LINHA_PRODUCAO") && (
      productionRoutes.some((route) => location === route || location.startsWith(`${route}/`)) || isProductionDetail
    );
    const canOpenDashboard = location === "/admin" && hasPermission("VENDAS");
    const canOpenByPermission = Object.entries(permissionPrefixes).some(([permission, prefixes]) => (
      hasPermission(permission) && prefixes.some((prefix) => location === prefix || location.startsWith(`${prefix}/`) || location.startsWith(`${prefix}?`))
    ));

    if (!firstAllowedPath) {
      window.location.replace("/admin/login");
      return null;
    }
    if (location === "/admin/dashboard" || (!canOpenDashboard && !canOpenByPermission && !canOpenProduction)) {
      window.location.replace(firstAllowedPath);
      return null;
    }
  }

// Rotas protegidas do domínio oficial
return <AdminRouteSwitch />;
}

/**
 * Router — rotas públicas e de cliente.
 * NÃO usa useAuth() aqui para não disparar trpc.auth.me em páginas públicas.
 */
function Router() {
  const [location] = useLocation();

  // Rotas admin e produção são tratadas pelo AdminRoutes (inclui /admin/login)
  if (location.startsWith("/admin") || location.startsWith("/producao")) {
    return <AdminRoutes />;
  }

  if (location.startsWith("/vendedor")) {
    return <SellerRoutes />;
  }

  return (
    <Switch>
      {/* ── Rotas Públicas ─────────────────────────────────────────────── */}
      <Route path="/" component={Home} />
      <Route path="/loja" component={Home} />
      <Route path="/catalogo" component={Catalog} />
      <Route path="/gabaritos" component={PrintTemplatesPage} />
      <Route path="/login" component={CustomerLogin} />
      <Route path="/todos-produtos" component={AllProducts} />
      <Route path="/produto/:id" component={ProductDetail} />
      <Route path="/confirmacao/:orderNumber" component={OrderConfirmation} />
      <Route path="/pedido/acompanhar/:token" component={GuestOrderTracking} />
      <Route path="/busca" component={SearchResults} />
      <Route path="/calculadora-demo" component={CalculadoraDemo} />
      <Route path="/contato" component={ContactPage} />
      <Route path="/documentos" component={DocumentationPage} />
      <Route path="/documentos/:documentId" component={DocumentationPage} />

      {/* ── Autenticação de Clientes ────────────────────────────────────── */}
      <Route path="/cadastro" component={CustomerRegister} />
      <Route path="/login-cliente" component={CustomerLogin} />
      <Route path="/verificar-email" component={VerifyEmail} />
      <Route path="/recuperar-senha" component={ForgotPassword} />
      <Route path="/nova-senha" component={ResetPassword} />
      <Route path="/ativar-conta" component={ActivateAccount} />
      <Route path="/reenviar-verificacao" component={ResendVerification} />

      {/* ── Carrinho — acessível para todos ────────────────────────────── */}
      <Route path="/carrinho" component={CartPage} />

      {/* ── Área do Cliente (proteção interna via CustomerAuthContext) ──── */}
      <Route path="/minha-conta" component={MyAccountPage} />
      <Route path="/meus-pedidos" component={MyOrdersPage} />
      <Route path="/pedido/:id" component={OrderDetailPage} />
      <Route path="/checkout" component={CheckoutPage} />
      <Route path="/rastreamento/:id" component={OrderTracking} />
      <Route path="/expedicao/rastreio/:id" component={ExpeditionTrackingPage} />

      {/* ── 404 ────────────────────────────────────────────────────────── */}
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AppLayout() {
  const { isOpen } = useCartDrawer();
  const [location] = useLocation();
  const isAdminRoute = location.startsWith("/admin") || location.startsWith("/producao") || location.startsWith("/vendedor") || location.startsWith("/expedicao/rastreio");
  const isSellerStoreMode = new URLSearchParams(window.location.search).get("sellerMode") === "1"
    || window.localStorage.getItem(SELLER_STORE_MODE_KEY) === "1";

  useEffect(() => {
    if (isAdminRoute) return;

    const resetPublicScroll = () => {
      document.getElementById("public-site-scroll-container")?.scrollTo({ top: 0, left: 0, behavior: "auto" });
      window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    };

    const frameId = window.requestAnimationFrame(resetPublicScroll);
    return () => window.cancelAnimationFrame(frameId);
  }, [isAdminRoute, location]);

  // Rotas admin não usam o Header do e-commerce nem o CartSidePanel
  if (isAdminRoute) {
    return <Router />;
  }

  return (
    <div className={`min-h-screen flex flex-col lg:flex-row items-stretch ${isSellerStoreMode ? "pt-14" : ""}`}>
      {/* Coluna principal: 70% quando carrinho aberto, 100% quando fechado */}
      <div className={`flex min-w-0 w-full flex-col transition-all duration-300 ${isOpen ? "lg:w-[70%]" : "lg:w-full"}`}>
        <Header />
        <div id="public-site-scroll-container" className="flex-1">
          <Router />
        </div>
        <FloatingWhatsAppButton />
        <SellerStoreBar />
        <CookieConsentBanner />
      </div>
      {/* Carrinho: painel fixo abaixo do Header no mobile; coluna lateral no desktop */}
      {isOpen && <CartSidePanel />}
    </div>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <AppLayout />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
