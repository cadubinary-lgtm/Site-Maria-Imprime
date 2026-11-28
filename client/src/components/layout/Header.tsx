import { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useCartDrawer } from "@/contexts/CartDrawerContext";
import { useAdminAuth as useManusAdminAuth } from "@/_core/hooks/useAdminAuth";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { Button } from "@/components/ui/button";
import { Menu, X, LogIn, UserPlus, LogOut, User, ShoppingCart, UserCircle, Package } from "lucide-react";
import { toast } from "sonner";
import { formatProductPrice } from "@/lib/productPrice";
import { HOME_PRIMARY_ACTION_CLASS, HOME_SECONDARY_ACTION_CLASS } from "@/lib/homeActionStyles";
import { SELLER_STORE_MODE_KEY } from "@/components/seller/SellerStoreBar";
import { clearBrowserSessionState, clearCustomerDeliverySnapshots } from "@/lib/sessionCleanup";

function CartIcon() {
  const { data: count } = trpc.cart.getCount.useQuery(undefined, {
    refetchInterval: 30000,
  });
  const cartCount = Number(count ?? 0);
  const { toggleCart } = useCartDrawer();
  return (
    <button onClick={toggleCart} className="relative rounded-lg p-2 transition hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500" aria-label={`Abrir carrinho com ${cartCount} ${cartCount === 1 ? "item" : "itens"}`} aria-haspopup="dialog">
      <ShoppingCart className="w-5 h-5 text-gray-600" aria-hidden="true" />
      {cartCount > 0 && (
        <span aria-hidden="true" className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-pink-600 text-xs font-bold text-white">
          {cartCount > 99 ? "99+" : cartCount}
        </span>
      )}
    </button>
  );
}

export default function Header() {
  const [, navigate] = useLocation();
  const { user: manusUser, isAuthenticated: isManusAuth, logout: manusLogout } = useManusAdminAuth();
  const { adminUser, logout: adminLogout } = useAdminAuth();
  
  // Detectar se está no Manus (preview) ou no site de produção
  const isManus = typeof window !== 'undefined' && 
    (window.location.hostname.includes('manus.') || window.location.hostname.includes('manus.space'));
  
  // No Manus: usar Manus OAuth | No site: usar sistema próprio.
  // No modo Vendas Loja, seller.me é a fonte de verdade da sessão comercial;
  // isso evita que o Header dependa de uma segunda consulta adminAuth.me.
  const isSellerStoreMode = typeof window !== "undefined"
    && (new URLSearchParams(window.location.search).get("sellerMode") === "1"
      || window.localStorage.getItem(SELLER_STORE_MODE_KEY) === "1");
  const salesToken = typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("auth_sales_token")
    : null;
  // A barra rosa é o sinal visual imediato do modo comercial. O Header não
  // deve esperar seller.me para esconder Login/Cadastrar.
  const isSellerModeActive = isSellerStoreMode || Boolean(salesToken);
  const { data: sellerSession } = trpc.sellers.seller.me.useQuery(undefined, {
    enabled: isSellerModeActive,
    retry: false,
    staleTime: 60 * 1000,
  });
  const activeSeller = sellerSession ?? (adminUser?.role === "seller" ? adminUser : null);
  const isAuthenticated = isManus ? isManusAuth : !!adminUser || !!sellerSession;
  const user = isManus ? manusUser : (activeSeller ?? (adminUser ? { name: adminUser.name, email: adminUser.email } : null));
  const isSellerSession = isSellerModeActive || !!activeSeller;
  const sellerDisplayName = activeSeller?.name?.trim() || "Vendedor";
  const { customer, isAuthenticated: isCustomerAuth, refetch: refetchCustomer } = useCustomerAuth();
  const priceAudience = customer?.priceTier === "reseller" ? "reseller" : "final";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const customerLogout = trpc.customerAuth.logout.useMutation({
    onSuccess: () => {
      clearCustomerDeliverySnapshots(customer?.id);
      refetchCustomer();
      clearBrowserSessionState();
      toast.success("Desconectado com sucesso");
      navigate("/");
      setMobileMenuOpen(false);
    },
  });

  const handleAdminLogout = async () => {
    const sellerLogout = isSellerModeActive || adminUser?.role === "seller";
    if (sellerLogout) {
      // Limpa a barra e o cliente associado imediatamente; o hook também
      // invalida a sessão HTTP-only e força o destino exclusivo do vendedor.
      clearBrowserSessionState();
      await adminLogout("/vendedor/login");
      setMobileMenuOpen(false);
      return;
    }
    if (isManus) {
      await manusLogout();
      clearBrowserSessionState();
      window.location.href = "/";
    } else {
      await adminLogout("/");
    }
    toast.success("Desconectado com sucesso");
    navigate("/");
    setMobileMenuOpen(false);
  };

  const scrollHomeToTop = () => {
    window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
  };

  const handleLogoClick = () => {
    setMobileMenuOpen(false);
    if (window.location.pathname === "/") {
      scrollHomeToTop();
      return;
    }

    navigate("/");
    requestAnimationFrame(() => window.setTimeout(scrollHomeToTop, 80));
  };

  return (
    <header className={`sticky z-50 bg-white border-b border-gray-100 shadow-sm no-print ${isSellerStoreMode ? "top-[50px]" : "top-0"}`}>
      <div className="max-w-7xl mx-auto px-4" style={{paddingTop: '18px', paddingBottom: '2px', paddingLeft: '1px'}}>
        {/* Desktop Layout */}
        <div className="hidden md:flex items-center justify-between gap-6" style={{height: '73px', paddingLeft: '23px'}}>
          {/* Logo Oficial */}
          <div
            onClick={handleLogoClick}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleLogoClick();
              }
            }}
            role="button"
            tabIndex={0}
            className="flex items-center cursor-pointer hover:opacity-80 transition flex-shrink-0"
          >
            <img
              src="/manus-storage/logo-maria-imprime_acc5585b.webp"
              alt="Maria Imprime - Sua Gráfica Online"
              className="h-10 w-auto" style={{height: '62px', width: '203px', paddingBottom: '4px', paddingTop: '2px'}}
            />
          </div>

          {/* User Menu */}
          <div className="flex items-center gap-3">
            {/* Carrinho sempre visível */}
            <CartIcon />

            {/* Sessão comercial do vendedor */}
            {isSellerModeActive ? (
              <div className="flex items-center gap-2">
                <Link href="/vendedor/pedidos">
                  <Button variant="ghost" size="sm" className="flex items-center gap-1.5 text-gray-700 hover:text-pink-600">
                    <Package className="w-4 h-4" />
                    Minhas Vendas
                  </Button>
                </Link>
                <span className="rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pink-700" translate="no">
                  Olá, {sellerDisplayName}
                </span>
                <Button onClick={handleAdminLogout} variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 hover:text-red-700" title="Sair do modo vendedor">
                  <LogOut className="mr-1 h-4 w-4" />Sair
                </Button>
              </div>
            ) : isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <button
                  onClick={handleAdminLogout}
                  className="p-2 hover:bg-gray-100 rounded-lg transition" title="Sair"
                >
                  <LogOut className="w-5 h-5 text-gray-600" />
                </button>
              </div>
            ) : isCustomerAuth && customer ? (
              /* Cliente logado via email/senha */
              <div className="flex items-center gap-3">
                <Link href="/meus-pedidos">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="flex items-center gap-1.5 text-gray-700 hover:text-pink-600"
                  >
                    <Package className="w-4 h-4" />
                    Meus Pedidos
                  </Button>
                </Link>
                <Link href="/minha-conta">
                  <Button
                    variant="outline"
                    size="sm"
                    className={`flex items-center gap-2 ${HOME_SECONDARY_ACTION_CLASS}`}
                  >
                    <UserCircle className="w-4 h-4" />
                    <span translate="no">Olá, {customer.firstName}!</span>
                  </Button>
                </Link>
                <Button
                  onClick={() => customerLogout.mutate()}
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  disabled={customerLogout.isPending}
                >
                  <LogOut className="w-4 h-4 mr-1" />
                  Sair
                </Button>
              </div>
            ) : (
              /* Visitante */
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link href="/cadastro">
                  <Button size="sm" className={HOME_PRIMARY_ACTION_CLASS}>
                    Cadastrar
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Mobile Layout */}
        <div className="md:hidden flex items-center justify-between px-4">
          <div
            onClick={handleLogoClick}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                handleLogoClick();
              }
            }}
            role="button"
            tabIndex={0}
            className="flex items-center self-center cursor-pointer"
          >
              <img
                src="/manus-storage/logo-maria-imprime_acc5585b.webp"
                alt="Maria Imprime - Sua Gráfica Online"
                className="h-8 w-auto"
              />
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
            {isCustomerAuth && customer && (
              <span
                className="max-w-[92px] truncate px-1 text-xs font-semibold text-gray-700"
                translate="no"
                title={`Olá, ${customer.firstName}`}
              >
                Olá, {customer.firstName}
              </span>
            )}
            <CartIcon />
            {!isSellerModeActive && !isAuthenticated && !isCustomerAuth ? (
              <>
                <Link href="/login-cliente">
                  <button
                    type="button"
                    className="rounded-lg p-2 text-gray-600 transition hover:bg-pink-50 hover:text-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                    aria-label="Entrar na conta"
                    title="Entrar"
                  >
                    <LogIn className="h-5 w-5" aria-hidden="true" />
                  </button>
                </Link>
                <Link href="/cadastro">
                  <button
                    type="button"
                    className="rounded-lg p-2 text-gray-600 transition hover:bg-pink-50 hover:text-pink-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                    aria-label="Criar cadastro"
                    title="Cadastrar"
                  >
                    <UserPlus className="h-5 w-5" aria-hidden="true" />
                  </button>
                </Link>
              </>
            ) : (
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="rounded-lg p-2 transition hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                aria-label={mobileMenuOpen ? "Fechar menu" : "Abrir menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-navigation"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5 text-gray-600" />
                ) : (
                  <Menu className="w-5 h-5 text-gray-600" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div id="mobile-navigation" className="md:hidden mt-3 space-y-2 border-t pt-3">
            {/* Mobile User Menu */}
            {isSellerModeActive ? (
              <div className="space-y-2">
                <div className="rounded-lg bg-pink-50 px-3 py-2 text-sm font-medium text-pink-700" translate="no">Olá, {sellerDisplayName}</div>
                <Link href="/vendedor/pedidos">
                  <Button variant="outline" size="sm" className={`w-full justify-start ${HOME_SECONDARY_ACTION_CLASS}`} onClick={() => setMobileMenuOpen(false)}>
                    <Package className="mr-2 h-4 w-4" />Minhas Vendas
                  </Button>
                </Link>
                <Button onClick={handleAdminLogout} variant="ghost" size="sm" className="w-full justify-start text-red-600 hover:bg-red-50 hover:text-red-700">
                  <LogOut className="mr-2 h-4 w-4" />Sair
                </Button>
              </div>
            ) : isAuthenticated && user ? (
              /* Admin */
              <div className="space-y-2">
                <div className="text-sm text-gray-700" translate="no">{user.name || user.email}</div>
                <Button
                  onClick={handleAdminLogout}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sair
                </Button>
              </div>
            ) : isCustomerAuth && customer ? (
              /* Cliente */
              <div className="space-y-2">
                <div className="text-sm font-medium text-gray-800">
                  <span translate="no">Olá, {customer.firstName}!</span>
                </div>
                <Link href="/meus-pedidos">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-gray-700 hover:bg-gray-50 hover:text-pink-600"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Package className="w-4 h-4 mr-2" />
                    Meus Pedidos
                  </Button>
                </Link>
                <Link href="/minha-conta">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start text-gray-700"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <UserCircle className="w-4 h-4 mr-2" />
                    Minha Conta
                  </Button>
                </Link>
                <Button
                  onClick={() => customerLogout.mutate()}
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50"
                  disabled={customerLogout.isPending}
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Sair
                </Button>
              </div>
            ) : (
              /* Visitante */
              <div className="space-y-2">
                <Link href="/login">
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Login
                  </Button>
                </Link>
                <Link href="/cadastro">
                  <Button
                    size="sm"
                    className={`w-full ${HOME_PRIMARY_ACTION_CLASS}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Cadastrar
                  </Button>
                </Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
