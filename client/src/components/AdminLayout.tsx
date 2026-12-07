import { useState, useRef, useEffect, createContext, useContext, useMemo } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import {
  LayoutDashboard, ShoppingCart, Package, Users, DollarSign,
  Settings, ChevronDown, ChevronRight, Bell, Search, LogOut,
  Kanban, BarChart3, Zap, Tag, Layers, FileCheck, Link2,
  Sliders, UserCheck, ClipboardList, Briefcase, TrendingUp,
  AlertCircle, Menu, X, Printer, Truck, Receipt, Calculator,
  ShieldCheck, ScrollText, UserCircle, Plus, CreditCard, X as XIcon, ArrowLeft
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";
import { ADMIN_MENU_GROUP_ICON_CLASS, getAdminMenuGroupColors } from "@/lib/admin-menu-group-colors";
import { shouldShowAdminMenuItemIcon } from "@/lib/admin-menu-item-visibility";
import { getAdminMenuParentTarget } from "@/lib/adminNavigation";
import { isNewOrderStatus } from "@/lib/newOrderStatus";
import { ADMIN_DASHBOARD_LINKS } from "@/lib/admin-dashboard-links";
import { getAdminMenuIndicators } from "@/lib/admin-menu-indicators";
import { ADMIN_VISUAL_SYSTEM } from "@/lib/admin-visual-system";
import { getPrepressIndicators } from "@/lib/prepressIndicators";
import { normalizeAdminMenuSearch } from "@/lib/admin-menu-search";
import { toast } from "sonner";

const SIDEBAR_SCROLL_KEY = "admin_sidebar_scroll";

interface NavItem {
  label: string;
  href?: string;
  icon?: React.ReactNode;
  children?: NavItem[];
  badge?: number;
}

const STATUS_LABELS: Record<string, string> = {
  pagamento_aprovado: "Pagamento Aprovado",
  pagamento_retirada: "Pagamento na Retirada",
  analisando: "Analisando",
  com_problemas: "Com Problemas",
  em_producao: "Em Produção",
  pronto_entrega: "Pronto para Envio",
  pronto_retirada: "Pronto para Retirada",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

// Contexto para compartilhar a ref da nav com os NavLinks
interface SidebarScrollCtx {
  navRef: React.RefObject<HTMLElement | null>;
  searchQuery: string;
}
const SidebarScrollContext = createContext<SidebarScrollCtx | null>(null);

function NavGroup({ label }: { label: string }) {
  return (
    <div className="px-3 pt-5 pb-1">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-gray-500">{label}</p>
    </div>
  );
}

// Função para verificar se um item corresponde à busca (recursivamente)
function matchesSearch(item: NavItem, query: string): boolean {
  const lowerQuery = query.toLowerCase();
  if (item.label.toLowerCase().includes(lowerQuery)) {
    return true;
  }
  if (item.children) {
    return item.children.some((child) => matchesSearch(child, query));
  }
  return false;
}

function NavLink({ item, depth = 0, searchQuery }: { item: NavItem; depth?: number; searchQuery: string }) {
  const [location] = useLocation();
  const locationSearch = useSearch();
  const ctx = useContext(SidebarScrollContext);
  const currentLocation = locationSearch ? `${location}?${locationSearch}` : location;

  const hasActiveChild = item.children?.some(
    (child) => child.href && currentLocation === child.href
  ) ?? false;
  const hasChildren = item.children && item.children.length > 0;
  const isActive = item.href ? currentLocation === item.href : false;
  const isGroupActive = hasChildren && hasActiveChild;
  const groupContentId = hasChildren
    ? `admin-nav-${item.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
    : undefined;

  // Chave única para persistir o estado no localStorage
  const storageKey = hasChildren ? `sidebar_open_${item.label}` : null;

  const [open, setOpen] = useState(() => {
    // Prioridade: filho ativo > localStorage > fechado por padrão
    if (hasActiveChild) return true;
    if (storageKey) {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved !== null) return saved === "true";
      } catch (_) {}
    }
    return false;
  });

  // Persiste o estado no localStorage ao mudar
  const toggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (storageKey) {
      try { localStorage.setItem(storageKey, String(next)); } catch (_) {}
    }
  };

  // Garante que o menu fique aberto quando um filho está ativo (ex: ao navegar diretamente pela URL)
  useEffect(() => {
    if (hasActiveChild) {
      setOpen(true);
      if (storageKey) {
        try { localStorage.setItem(storageKey, "true"); } catch (_) {}
      }
    }
  }, [hasActiveChild, location]);

  // Abre automaticamente se há busca e o item ou seus filhos correspondem
  useEffect(() => {
    if (searchQuery && hasChildren && matchesSearch(item, searchQuery)) {
      setOpen(true);
    }
  }, [searchQuery, hasChildren, item]);

  // Se há busca e o item não corresponde, não renderiza
  if (searchQuery && !matchesSearch(item, searchQuery)) {
    return null;
  }

  // Salva a posição do scroll no localStorage ANTES de navegar
  const saveScrollPosition = () => {
    if (ctx?.navRef.current) {
      const scrollTop = ctx.navRef.current.scrollTop;
      try {
        localStorage.setItem(SIDEBAR_SCROLL_KEY, String(scrollTop));
      } catch (_) {}
    }
  };

  if (hasChildren) {
    // Filtra filhos se houver busca
    const filteredChildren = searchQuery
      ? item.children!.filter((child) => matchesSearch(child, searchQuery))
      : item.children!;

    // Se não há filhos após filtrar, não renderiza o grupo
    if (searchQuery && filteredChildren.length === 0) {
      return null;
    }

    return (
      <div>
        <button
          type="button"
          onClick={() => {
            saveScrollPosition();
            toggleOpen();
          }}
          aria-expanded={open}
          aria-controls={groupContentId}
          className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors
            ${getAdminMenuGroupColors(isGroupActive, isActive)}
          `}
          style={{ paddingLeft: `${12 + depth * 12}px` }}
        >
          {item.icon && <span className={`w-4 h-4 flex-shrink-0 ${ADMIN_MENU_GROUP_ICON_CLASS}`}>{item.icon}</span>}
          <span className="flex-1 text-left">{item.label}</span>
          {item.badge ? <Badge className="bg-pink-600 text-white text-[10px] px-1.5 py-0 h-4">{item.badge}</Badge> : null}
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>
        {open && (
          <div id={groupContentId} className="mt-0.5">
            {filteredChildren.map((child) => (
              <NavLink key={child.label} item={child} depth={depth + 1} searchQuery={searchQuery} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <Link
      href={item.href || "#"}
      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors
        ${isActive ? "bg-pink-600 text-white font-medium" : "text-gray-300 hover:bg-gray-800 hover:text-white"}
      `}
      style={{ paddingLeft: `${12 + depth * 12}px` }}
      onClick={(e) => {
        saveScrollPosition();
        if (item.href === "#") {
          e.preventDefault();
        }
      }}
    >
      {item.icon && shouldShowAdminMenuItemIcon(item.label) && <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>}
      <span className="flex-1">{item.label}</span>
      {item.badge ? <Badge className="bg-pink-600 text-white text-[10px] px-1.5 py-0 h-4">{item.badge}</Badge> : null}
    </Link>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { adminUser: user, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const mainRef = useRef<HTMLElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [location, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [menuSearchFocused, setMenuSearchFocused] = useState(false);
  const returnTarget = getAdminMenuParentTarget(location);
  const shouldShowReturn = location !== "/admin";

  // Buscar permissões do operador logado (null = acesso total, [] = sem acesso, [...] = lista de chaves)
  const { data: myPermissions } = trpc.adminAuth.myPermissions.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  // Mapa: label do menu → chave de permissão
  const MENU_PERMISSION_MAP: Record<string, string> = {
    "VENDAS": "VENDAS",
    "Dashboard de Vendas": "VENDAS.DASHBOARD",
    "Novos Pedidos": "VENDAS.NOVOS_PEDIDOS",
    "Todos os Pedidos": "VENDAS.TODOS_PEDIDOS",
    "Pedidos Kanban": "VENDAS.PEDIDOS_KANBAN",
    "Ordens de Serviço (O.S.)": "VENDAS.OS",
    "Orçamentos": "VENDAS.ORCAMENTOS",
    "Pedidos Excluídos": "VENDAS.PEDIDOS_EXCLUIDOS",
    "Carrinho Abandonado": "VENDAS.CARRINHO",
    "LINHA DE PRODUÇÃO": "LINHA_PRODUCAO",
    "FINANCEIRO": "FINANCEIRO",
    "LOGÍSTICA": "LOGISTICA",
    "MEIOS DE PAGAMENTO": "API_PAGAMENTOS",
    "PRODUTOS": "PRODUTOS",
    "CLIENTES": "CRM",
    "RELATÓRIOS": "RELATORIOS",
    "GESTÃO DE ACESSOS": "SISTEMA",
    "CONFIGURAÇÕES DO SITE": "CONFIGURACOES_SITE",
    "BACKOFFICE": "BACKOFFICE",
  };

  const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
    production: ["LINHA_PRODUCAO", "LOGISTICA"],
  };

  // null = acesso total, array = lista de chaves permitidas
  const hasPermission = (label: string, inheritedParentKey?: string): boolean => {
    if (user?.role === "seller") return false;
    const key = MENU_PERMISSION_MAP[label];
    const roleDefaults = user?.role ? ROLE_DEFAULT_PERMISSIONS[user.role] : undefined;
    if (roleDefaults && key && !roleDefaults.includes(key)) return false;
    if (myPermissions === undefined) return true;
    if (myPermissions === null) return true;
    if (!key) return true;
    return (myPermissions as string[]).some((permission) =>
      permission === key ||
      permission.startsWith(`${key}.`) ||
      (inheritedParentKey ? permission === inheritedParentKey : false),
    );
  };

  // Filtra grupos e subitens com a mesma árvore usada no modal de operadores.
  // A seleção do grupo-pai continua liberando seus filhos; a ausência de seleção
  // não concede acesso implícito ao módulo.
  const filterNavByPermissions = (item: NavItem, inheritedParentKey?: string): NavItem | null => {
    if (item.href) return hasPermission(item.label, inheritedParentKey) ? item : null;
    if (!hasPermission(item.label, inheritedParentKey)) return null;
    if (!item.children) return item;
    const parentKey = MENU_PERMISSION_MAP[item.label] ?? inheritedParentKey;
    const children = item.children
      .map((child) => filterNavByPermissions(child, parentKey))
      .filter((child): child is NavItem => child !== null);
    return children.length > 0 ? { ...item, children } : null;
  };

  // Ao mudar de rota, restaura a posição da sidebar e reinicia o conteúdo no topo.
  useEffect(() => {
    // Reseta scroll do conteúdo principal
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
    // Restaura posição da sidebar a partir do localStorage
    const restore = () => {
      if (navRef.current) {
        try {
          const saved = localStorage.getItem(SIDEBAR_SCROLL_KEY);
          if (saved !== null) {
            navRef.current.scrollTop = parseInt(saved, 10);
          }
        } catch (_) {}
      }
    };
    const raf = requestAnimationFrame(() => {
      restore();
    });
    return () => cancelAnimationFrame(raf);
  }, [location]);

  // Também salva o scroll continuamente enquanto o usuário rola a sidebar
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const handleScroll = () => {
      try {
        localStorage.setItem(SIDEBAR_SCROLL_KEY, String(nav.scrollTop));
      } catch (_) {}
    };
    nav.addEventListener("scroll", handleScroll, { passive: true });
    return () => nav.removeEventListener("scroll", handleScroll);
  }, []);

  const { data: orders } = trpc.admin.getAllOrders.useQuery(undefined, {
    staleTime: 5 * 1000,
    refetchInterval: 10 * 1000,
    refetchOnWindowFocus: true,
  });
  const prepressIndicators = useMemo(() => getPrepressIndicators((orders as any[]) ?? []), [orders]);
  const previousNewArtCountRef = useRef<number | null>(null);

  useEffect(() => {
    const currentNewArtCount = prepressIndicators?.novaArteRecebida ?? 0;
    const previousNewArtCount = previousNewArtCountRef.current;
    previousNewArtCountRef.current = currentNewArtCount;

    if (previousNewArtCount === null || currentNewArtCount <= previousNewArtCount) return;

    const receivedCount = currentNewArtCount - previousNewArtCount;
    toast.info("Nova arte recebida", {
      id: "prepress-new-art-received",
      description: `${receivedCount} ${receivedCount === 1 ? "pedido retornou" : "pedidos retornaram"} para revisão na Pré-Impressão.`,
      duration: 7000,
    });
  }, [prepressIndicators?.novaArteRecebida]);
  const { data: products } = trpc.products.getAll.useQuery(undefined, {
    staleTime: 5 * 60 * 1000,
  });

  // Badge de Novos Pedidos: apenas pedidos recém-aprovados aguardando a primeira triagem.
  // Pedidos de pagamento na retirada seguem o fluxo financeiro e não devem permanecer como novos.
  const pendingCount = orders?.filter((o: any) => isNewOrderStatus(o.status)).length ?? 0;

  const menuIndicators = useMemo(
    () => getAdminMenuIndicators(orders as any[] ?? [], products?.length ?? 0),
    [orders, products],
  );

  const navItems: { group?: string; item?: NavItem }[] = [
    // Comercial / Vendas - Transformado em menu retrátil
    {
      item: {
        label: "COMERCIAL / VENDAS",
        icon: <ShoppingCart className="w-4 h-4" />,
        children: [
          { ...ADMIN_DASHBOARD_LINKS.sales, icon: <LayoutDashboard className="w-4 h-4" />, badge: menuIndicators.salesToday || undefined },
          { label: "Novos Pedidos", href: "/admin/pedidos/novos", badge: pendingCount || undefined },
          { label: "Todos os Pedidos", href: "/admin/pedidos" },
          { label: "Pedidos Kanban", href: "/admin/pedidos/kanban" },
          { label: "Ordens de Serviço (O.S.)", href: "/admin/os" },
          { label: "Orçamentos", href: "/admin/orcamentos" },
          { label: "Pedidos Excluídos", href: "/admin/pedidos-excluidos" },
          { label: "Carrinho Abandonado", href: "/admin/pedidos?view=carrinho-abandonado" },
        ],
      },
    },
    // LINHA DE PRODUÇÃO - Transformado em menu retrátil
    {
      item: {
        label: "LINHA DE PRODUÇÃO",
        icon: <Printer className="w-4 h-4" />,
        children: [
          { ...ADMIN_DASHBOARD_LINKS.production, icon: <LayoutDashboard className="w-4 h-4" /> },
          {
            label: "Pré-Impressão",
            href: "/admin/pre-impressao",
            badge: prepressIndicators?.novaArteRecebida || undefined,
          },
          {
            label: "Status de Produção",
            href: "/admin/status-producao",
          },
          { label: "Produção Kanban", href: "/admin/producao/kanban" },
        ],
      },
    },
    // Financeiro - Transformado em menu retrátil
    {
      item: {
        label: "FINANCEIRO",
        icon: <DollarSign className="w-4 h-4" />,
        children: [
          {
            label: "Gerenciador Financeiro",
            children: [
              { label: "Dashboard Financeiro", href: "/admin/financeiro-dashboard" },
              { label: "Contas a Receber", href: "/admin/financeiro/receber" },
              { label: "Contas Recebidas", href: "/admin/financeiro/recebidas" },
              { label: "Recibos", href: "/admin/financeiro/recibos" },
              { label: "Pagamentos na Retirada", href: "/admin/financeiro/retirada" },
              { label: "Fluxo de Caixa", href: "/admin/financeiro/fluxo" },
              { label: "Relatórios Financeiros", href: "/admin/financeiro/relatorios" },
              { label: "Todos os Estornos", href: "/admin/financeiro/estornos" },
              ...(user?.role === "superadmin" ? [{ label: "Comissões", href: "/admin/comissoes" }] : []),
            ],
          },
          {
            label: "Gestão Fiscal",
            children: [
              { label: "Dashboard Fiscal", href: "/admin/fiscal" },
              { label: "Notas Fiscais", href: "/admin/fiscal/notas" },
              { label: "Configurações Fiscais", href: "/admin/fiscal/configuracoes" },
            ],
          },
        ],
      },
    },
    // Produtos - Transformado em menu retrátil
    {
      item: {
        label: "PRODUTOS",
        icon: <Package className="w-4 h-4" />,
        children: [
          { ...ADMIN_DASHBOARD_LINKS.products, icon: <LayoutDashboard className="w-4 h-4" />, badge: menuIndicators.products || undefined },
          { label: "Todos os Produtos", href: "/admin/produtos" },
          { label: "Produtos em destaque", href: "/admin/produtos/destaques" },
          { label: "Novo Produto", href: "/admin/novo-produto" },
          { label: "Gabaritos", href: "/admin/configuracoes-site/gabaritos" },
          { label: "Prazos Padrão", href: "/admin/configuracoes-site/prazos-padrao" },
          { label: "Gerenciar Variações", href: "/admin/variacoes" },
          { label: "Variações Offset", href: "/admin/variacoesoffset" },
          { label: "Variações Comunicação Visual", href: "/admin/variacoescomunicacaovisual" },
          { label: "Segmentos", href: "/admin/segmentos" },
          { label: "Carrossel", href: "/admin/produtos/carrossel" },
        ],
      },
    },
    // Clientes - Transformado em menu retrátil
    {
      item: {
        label: "CLIENTES",
        icon: <Users className="w-4 h-4" />,
        children: [
          { ...ADMIN_DASHBOARD_LINKS.customers, icon: <LayoutDashboard className="w-4 h-4" />, badge: menuIndicators.customersWithOrders || undefined },
          { label: "Todos os Clientes", href: "/admin/clientes" },
          { label: "Clientes Site", href: "/admin/clientes-site" },
          { label: "Clientes Balcão", href: "/admin/clientes-balcao" },
          { label: "Revendedores", href: "/admin/clientes-revendedores" },
          { label: "Agências", href: "/admin/clientes-agencias" },
        ],
      },
    },
    // Logística - Transformado em menu retrátil
    {
      item: {
        label: "LOGÍSTICA",
        icon: <Truck className="w-4 h-4" />,
        children: [
          { label: "Dashboard", href: "/admin/logistica" },
          { label: "Configurações", href: "/admin/logistica/configuracoes" },
          { label: "Transportadoras", href: "/admin/logistica/transportadoras" },
          { label: "Regras de Frete", href: "/admin/logistica/regras-frete" },
          { label: "Expedição", href: "/admin/logistica/expedicao" },
          { label: "Expedição Interna", href: "/admin/logistica/expedicao-interna" },
          { label: "Rastreamento", href: "/admin/logistica/rastreamento" },
        ],
      },
    },
    // Meios de pagamento - Transformado em menu retrátil
    {
      item: {
        label: "MEIOS DE PAGAMENTO",
        icon: <CreditCard className="w-4 h-4" />,
        children: [
          { label: "Mercado Pago", href: "/admin/pagamentos/mercadopago" },
        ],
      },
    },
    // Relatórios - Transformado em menu retrátil
    {
      item: {
        label: "RELATÓRIOS",
        icon: <BarChart3 className="w-4 h-4" />,
        children: [
          { label: "Dashboards", href: "/admin/relatorios" },
          { label: "Relatórios Gerenciais", href: "/admin/erp" },
          { label: "Automação", href: "/admin/automacao" },
          { label: "Relatório de Entregas", href: "/admin/financeiro/relatorio-entregas" },
        ],
      },
    },
    // Gestão de acessos - administradores e operadores em diretórios separados
    {
      item: {
        label: "GESTÃO DE ACESSOS",
        icon: <Settings className="w-4 h-4" />,
        children: [
          { label: "Operador Admin", href: "/admin/operadores" },
          { label: "Operador Mobile", href: "/admin/operadores-mobile" },
          ...(user?.role === "superadmin" ? [{ label: "Vendedores", href: "/admin/vendedores" }] : []),
        ],
      },
    },
    // Configurações públicas - conteúdo administrável do site
    {
      item: {
        label: "CONFIGURAÇÕES DO SITE",
        icon: <Settings className="w-4 h-4" />,
        children: [
          { label: "Banners da Home", href: "/admin/configuracoes-site/banners" },
          { label: "Informações do rodapé", href: "/admin/configuracoes-site/rodape" },
          { label: "Normas de arte", href: "/admin/configuracoes-site/normas-de-arte" },
          { label: "Guia da Maria", href: "/admin/configuracoes-site/guia-da-maria" },
          { label: "Dados da Empresa", href: "/admin/configuracoes-site/dados-da-empresa" },
        ],
      },
    },
    // Backoffice - Transformado em menu retrátil
    {
      item: {
        label: "BACKOFFICE",
        icon: <Settings className="w-4 h-4" />,
        children: [
          { label: "Meu Perfil", href: "/admin/perfil" },
          { label: "Administradores", href: "/admin/administradores" },
          { label: "Logs de Auditoria", href: "/admin/auditoria" },
        ],
      },
    },
  ];

  const productionAllowedHrefs = [
    "/producao",
    "/admin/pre-impressao",
    "/admin/status-producao",
    "/admin/producao/kanban",
    "/admin/logistica",
    "/admin/logistica/expedicao",
    "/admin/logistica/expedicao-interna",
    "/admin/logistica/rastreamento",
  ];

  const filterNavByRole = (item: NavItem): NavItem | null => {
    if (user?.role !== "production") return item;
    if (item.href) return productionAllowedHrefs.includes(item.href) ? item : null;
    if (!item.children) return null;
    const children = item.children.map(filterNavByRole).filter((child): child is NavItem => child !== null);
    return children.length > 0 ? { ...item, children } : null;
  };

  const hasSearchResults = navItems.some(({ item }) => {
    if (!item || !hasPermission(item.label)) return false;
    const visibleItem = filterNavByPermissions(filterNavByRole(item) ?? item);
    return visibleItem !== null && matchesSearch(visibleItem, searchQuery);
  });

  return (
    <SidebarScrollContext.Provider value={{ navRef, searchQuery }}>
      <div
        className={`${ADMIN_VISUAL_SYSTEM.root} flex h-screen bg-gray-100 overflow-hidden`}
        data-admin-sidebar-open={sidebarOpen}
      >
        {/* Sidebar */}
        <aside
          className={`flex flex-col bg-gray-900 transition-all duration-300 flex-shrink-0 ${sidebarOpen ? "w-72" : "w-0 overflow-hidden"}`}
        >
          {/* Logo */}
          <div className="flex items-center gap-2.5 px-4 py-4 border-b border-gray-800">
            <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center flex-shrink-0">
              <Printer className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <p className="text-white font-bold text-sm leading-tight">Gráfica</p>
              <p className="text-orange-400 text-xs font-semibold">Ponto Digital</p>
            </div>
          </div>

          {/* Search */}
          <div className="px-3 py-3 border-b border-gray-800">
            <form role="search" aria-label="Busca do menu administrativo" autoComplete="off" onSubmit={(event) => event.preventDefault()} className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
              <input
                type="search"
                name="admin-menu-search"
                aria-label="Buscar menu"
                placeholder="Buscar menu..."
                value={searchQuery}
                readOnly={!menuSearchFocused}
                onFocus={(event) => {
                  // A busca não é um campo de usuário: descartar autofill silencioso.
                  event.currentTarget.value = searchQuery;
                  setMenuSearchFocused(true);
                }}
                onBlur={(event) => {
                  event.currentTarget.value = searchQuery;
                  setMenuSearchFocused(false);
                }}
                onChange={(event) => {
                  const nextQuery = normalizeAdminMenuSearch(event.target.value);
                  event.currentTarget.value = nextQuery;
                  setSearchQuery(nextQuery);
                }}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="search"
                data-form-type="other"
                data-lpignore="true"
                data-1p-ignore="true"
                className="w-full bg-gray-800 text-white text-sm rounded-lg pl-9 pr-9 py-2 focus:outline-none focus:ring-1 focus:ring-orange-500 placeholder-gray-500"
              />
              {searchQuery && (
                <button type="button" onClick={() => setSearchQuery("")} aria-label="Limpar busca do menu" className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-white focus-visible:ring-2 focus-visible:ring-pink-300">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </form>
          </div>

          {/* Navigation */}
          <nav
            ref={navRef}
            className="flex-1 overflow-y-auto px-2 py-3 space-y-1"
            style={{ scrollBehavior: "auto" }}
          >
            {navItems.map((item, idx) => {
              if (item.group) {
                return <NavGroup key={`group-${idx}`} label={item.group} />;
              }
              // Filtrar menus principais com base nas permissões do operador
              if (item.item && !hasPermission(item.item.label)) return null;
              const roleFilteredItem = item.item ? filterNavByRole(item.item) : null;
              const filteredItem = roleFilteredItem ? filterNavByPermissions(roleFilteredItem) : null;
              if (!filteredItem) return null;
              return (
                <NavLink
                  key={item.item?.label || idx}
                  item={filteredItem}
                  searchQuery={searchQuery}
                />
              );
            })}
            {searchQuery && !hasSearchResults && (
              <div role="status" className="px-3 py-4 text-sm text-gray-400">
                <p>Nenhum menu encontrado.</p>
                <button type="button" onClick={() => setSearchQuery("")} className="mt-2 text-pink-400 hover:underline">Limpar busca</button>
              </div>
            )}
          </nav>

          {/* Footer */}
          <div className="px-3 py-3 border-t border-gray-800">
            <button
              onClick={() => logout()}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair</span>
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main
          ref={mainRef}
          className="flex-1 min-h-0 overflow-y-scroll overscroll-contain bg-slate-50"
        >
          {/* Barra de topo administrativa */}
          <div className="sticky top-0 z-40 bg-white border-b border-gray-100 px-5 py-3 flex items-center justify-between shadow-sm">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-500"
              >
                {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
              {shouldShowReturn ? (
                <button
                  type="button"
                  onClick={() => setLocation(returnTarget.path)}
                  className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-pink-700 transition-colors hover:bg-pink-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"
                  aria-label={`Voltar: ${returnTarget.label}`}
                  title={returnTarget.label}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden md:inline">Voltar</span>
                </button>
              ) : null}
              <div>
                <p className="text-xs text-gray-400 leading-none">Painel Admin</p>
                <p className="text-sm font-semibold text-gray-800 leading-tight mt-0.5">
                  Bem-vindo de volta{user?.name ? `, ${user.name.split(" ")[0]}` : ""}!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-full px-3 py-1.5">
                <div className="w-6 h-6 bg-pink-500 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-white text-[10px] font-bold">
                    {user?.name ? user.name.charAt(0).toUpperCase() : "?"}
                  </span>
                </div>
                <span className="text-sm font-medium text-gray-700 max-w-[140px] truncate">
                  {user?.name || "Operador"}
                </span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${
                  user?.role === "superadmin" ? "bg-orange-100 text-orange-600" :
                  user?.role === "production" ? "bg-gray-100 text-gray-500" :
                  "bg-blue-100 text-blue-600"
                }`}>
                  {user?.role === "superadmin" ? "Super" : user?.role === "production" ? "Prod." : "Admin"}
                </span>
              </div>
              <button
                onClick={() => logout()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-transparent hover:border-red-100"
                title="Sair do sistema"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            {children}
          </div>
        </main>
      </div>
    </SidebarScrollContext.Provider>
  );
}
