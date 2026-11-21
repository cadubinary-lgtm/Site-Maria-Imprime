import AdminLayout from "@/components/AdminLayout";
import { useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { readDashboardFilter, writeDashboardFilter } from "@/lib/dashboard-filter-url";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Link, useLocation, useSearch } from "wouter";
import { ArrowLeft, Plus, Trash2, Edit2, Eye, ChevronDown, Users, RefreshCw, Clock3, WalletCards, UserRoundCheck, RotateCcw, AlertTriangle, Ban, UserCheck, Loader2, Mail, Phone, MapPin, Calendar, Lock, ShoppingBag, CheckCircle, AlertCircle, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { ADMIN_VISUAL_SYSTEM } from "@/lib/admin-visual-system";
import { WhatsAppContact } from "@/components/WhatsAppContact";
import { formatCpfCnpj, formatPhone } from "@/lib/inputMasks";
import { CustomerEditDialog } from "./AdminCustomers";
import { BalcaoEditDialog } from "./ClientesBalcao";

const TYPE_LABELS: Record<string, { label: string; color: string }> = {
  balcao:      { label: "Cliente Balcão", color: "bg-blue-100 text-blue-800" },
  site:        { label: "Cliente Site", color: "bg-green-100 text-green-800" },
  revendedor:  { label: "Revendedor",  color: "bg-purple-100 text-purple-800" },
  agencia:     { label: "Agência",     color: "bg-pink-100 text-pink-800" },
};

const OPERATIONAL_STATUS_STYLES: Record<string, string> = {
  ativo: "bg-emerald-50 text-emerald-700 border-emerald-200",
  reativar: "bg-amber-50 text-amber-700 border-amber-200",
  atencao: "bg-rose-50 text-rose-700 border-rose-200",
  sem_compras: "bg-gray-100 text-gray-700 border-gray-200",
};

const currencyFormatter = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const formatCurrency = (value: unknown) => currencyFormatter.format(Number(value) || 0);
const formatDate = (value: Date | string | null | undefined) => value ? new Date(value).toLocaleDateString("pt-BR") : "Sem compras";
const normalizeCustomerLookup = (value: unknown) => String(value ?? "").trim().toLocaleLowerCase("pt-BR");
const normalizeCustomerDocument = (value: unknown) => String(value ?? "").replace(/\D/g, "");

function CustomerDetailsDialog({ selectedClient, open, onClose, onRefetch }: { selectedClient: any | null; open: boolean; onClose: () => void; onRefetch: () => void }) {
  const isStoreAccount = selectedClient?.source === "site";
  const { data: storeDetail, isLoading: isLoadingStoreDetail } = trpc.customerAuth.adminGetCustomerDetail.useQuery(
    { customerId: selectedClient?.externalId ?? 0 },
    { enabled: open && isStoreAccount && Boolean(selectedClient?.externalId) },
  );
  const { data: legacyDetail, isLoading: isLoadingLegacyDetail } = trpc.crm.adminGetBalcaoClientDetail.useQuery(
    { clientId: selectedClient?.id ?? 0 },
    { enabled: open && !isStoreAccount && Boolean(selectedClient?.id) },
  );
  const [newPassword, setNewPassword] = useState("");
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const setPassword = trpc.customerAuth.adminSetCustomerPassword.useMutation({
    onSuccess: () => { toast.success("Senha redefinida com sucesso!"); setNewPassword(""); setShowPasswordForm(false); },
    onError: (error) => toast.error(error.message),
  });
  const updateStorePriceTier = trpc.customerAuth.adminUpdateCustomerPriceTier.useMutation({
    onSuccess: () => { toast.success("Tabela de preços atualizada"); onRefetch(); },
    onError: (error) => toast.error(error.message),
  });

  const rawCustomer: any = isStoreAccount ? storeDetail?.customer : legacyDetail?.client;
  const orders = isStoreAccount ? storeDetail?.orders ?? [] : legacyDetail?.orders ?? [];
  const isLoading = isStoreAccount ? isLoadingStoreDetail : isLoadingLegacyDetail;
  const customer = rawCustomer && {
    name: isStoreAccount ? `${rawCustomer.firstName} ${rawCustomer.lastName}`.trim() : rawCustomer.name,
    cpfCnpj: rawCustomer.cpfCnpj,
    email: rawCustomer.email,
    emailVerified: rawCustomer.emailVerified,
    phone: rawCustomer.phone || rawCustomer.whatsapp,
    status: isStoreAccount ? rawCustomer.status : rawCustomer.isActive ? "active" : "inactive",
    allowStorePickup: rawCustomer.allowStorePickup,
    priceTier: rawCustomer.priceTier === "reseller" ? "reseller" : "final",
    createdAt: rawCustomer.createdAt,
    updatedAt: rawCustomer.updatedAt,
    lastLogin: rawCustomer.lastLogin,
    activationAt: rawCustomer.activationAt,
    activationMethod: rawCustomer.activationMethod,
    activationSource: rawCustomer.activationSource,
    loginAttempts: rawCustomer.loginAttempts,
    addressZipCode: rawCustomer.addressZipCode,
    addressStreet: rawCustomer.addressStreet,
    addressNumber: rawCustomer.addressNumber,
    addressComplement: rawCustomer.addressComplement,
    addressReference: rawCustomer.addressReference,
    addressNeighborhood: rawCustomer.addressNeighborhood,
    addressCity: rawCustomer.addressCity,
    addressState: rawCustomer.addressState,
  };

  const handleSetPassword = () => {
    if (!selectedClient?.externalId) return;
    if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      toast.error("A senha deve ter 8 caracteres, uma letra maiúscula e um número.");
      return;
    }
    setPassword.mutate({ customerId: selectedClient.externalId, newPassword });
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="admin-visual-system max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg text-pink-600"><Users className="h-5 w-5" />Detalhes do Cliente</DialogTitle>
          <DialogDescription>Informações completas e histórico de pedidos</DialogDescription>
        </DialogHeader>
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-pink-600" /></div>
        ) : !customer ? (
          <div className="py-8 text-center text-gray-500">Cliente não encontrado</div>
        ) : (
          <div className="space-y-5 pt-2">
            <section>
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-pink-600"><UserCheck className="h-4 w-4" />Informações Pessoais</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="mb-0.5 text-xs text-gray-500">Nome Completo</p><p className="font-medium text-gray-900">{customer.name}</p></div>
                <div><p className="mb-0.5 text-xs text-gray-500">CPF / CNPJ</p><p className="font-medium text-gray-900">{customer.cpfCnpj || "Não informado"}</p></div>
                <div><p className="mb-0.5 text-xs text-gray-500">E-mail</p><div className="flex items-center gap-1.5 text-gray-900"><Mail className="h-3.5 w-3.5 text-gray-400" /><span>{customer.email || "Não informado"}</span>{isStoreAccount && (customer.emailVerified ? <CheckCircle className="h-3.5 w-3.5 text-green-500" /> : <AlertCircle className="h-3.5 w-3.5 text-yellow-500" />)}</div></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Telefone / WhatsApp</p><div className="flex items-center gap-1.5 text-gray-900"><Phone className="h-3.5 w-3.5 text-gray-400" /><span>{customer.phone || "Não informado"}</span></div></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Status</p><Badge variant="outline" className={customer.status === "blocked" ? "border-red-200 bg-red-50 text-red-700" : customer.status === "inactive" ? "border-gray-200 bg-gray-100 text-gray-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}>{customer.status === "blocked" ? "Bloqueado" : customer.status === "inactive" ? "Inativo" : "Ativo"}</Badge></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Retirada na Loja</p><Badge variant="outline" className={customer.allowStorePickup ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-gray-200 bg-gray-100 text-gray-700"}>{customer.allowStorePickup ? "Liberado" : "Não liberado"}</Badge></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Tabela de Preços</p>{isStoreAccount ? <Select value={customer.priceTier} onValueChange={(priceTier: "final" | "reseller") => updateStorePriceTier.mutate({ customerId: selectedClient.externalId, priceTier })} disabled={updateStorePriceTier.isPending}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="final">Cliente final</SelectItem><SelectItem value="reseller">Revendedor</SelectItem></SelectContent></Select> : <Badge variant="outline" className="border-gray-200 bg-gray-50 text-gray-700">{customer.priceTier === "reseller" ? "Revendedor" : "Cliente final"}</Badge>}</div>
              </div>
            </section>
            <Separator />
            <section>
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-pink-600"><Calendar className="h-4 w-4" />Datas e Acesso</h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div><p className="mb-0.5 text-xs text-gray-500">Membro desde</p><p className="text-gray-900">{customer.createdAt ? new Date(customer.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "—"}</p></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Último Login</p><p className="text-gray-900">{customer.lastLogin ? new Date(customer.lastLogin).toLocaleString("pt-BR") : "Nunca"}</p></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Última Atualização</p><p className="text-gray-900">{customer.updatedAt ? new Date(customer.updatedAt).toLocaleString("pt-BR") : "—"}</p></div>
                <div><p className="mb-0.5 text-xs text-gray-500">Tentativas de Login Falhas</p><p className="text-gray-900">{isStoreAccount ? customer.loginAttempts || 0 : "Não aplicável"}</p></div>
                {customer.activationSource === "crm_resgate" && <>
                  <div><p className="mb-0.5 text-xs text-gray-500">Conta ativada em</p><p className="text-gray-900">{customer.activationAt ? new Date(customer.activationAt).toLocaleString("pt-BR") : "Pendente"}</p></div>
                  <div><p className="mb-0.5 text-xs text-gray-500">Origem do resgate</p><p className="text-gray-900">{customer.activationMethod === "cpf" ? "CPF" : "E-mail"} · Cadastro do CRM</p></div>
                </>}
              </div>
            </section>
            <Separator />
            <section>
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-pink-600"><MapPin className="h-4 w-4" />Endereço de Entrega</h3>
              {customer.addressStreet ? <div className="grid grid-cols-2 gap-3 text-sm"><div><p className="mb-0.5 text-xs text-gray-500">CEP</p><p className="text-gray-900">{customer.addressZipCode || "—"}</p></div><div><p className="mb-0.5 text-xs text-gray-500">Rua / Avenida</p><p className="text-gray-900">{customer.addressStreet}, {customer.addressNumber || "s/n"}</p></div>{customer.addressComplement && <div><p className="mb-0.5 text-xs text-gray-500">Complemento</p><p className="text-gray-900">{customer.addressComplement}</p></div>}<div><p className="mb-0.5 text-xs text-gray-500">Bairro</p><p className="text-gray-900">{customer.addressNeighborhood || "—"}</p></div>{customer.addressReference && <div><p className="mb-0.5 text-xs text-gray-500">Ponto de Referência</p><p className="text-gray-900">{customer.addressReference}</p></div>}<div><p className="mb-0.5 text-xs text-gray-500">Cidade / UF</p><p className="text-gray-900">{customer.addressCity || "—"}{customer.addressState ? ` — ${customer.addressState}` : ""}</p></div></div> : <p className="text-sm italic text-gray-400">Endereço não cadastrado</p>}
            </section>
            <Separator />
            <section>
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-pink-600"><Lock className="h-4 w-4" />Segurança</h3>
              {isStoreAccount ? !showPasswordForm ? <Button variant="outline" size="sm" className={ADMIN_VISUAL_SYSTEM.iconAction} onClick={() => setShowPasswordForm(true)}><Lock className="mr-1.5 h-3.5 w-3.5" />Redefinir Senha do Cliente</Button> : <div className="flex items-start gap-2"><div className="flex-1"><Input value={newPassword} onChange={(event) => setNewPassword(event.target.value)} placeholder="Nova senha (mín. 8 caracteres, 1 maiúscula, 1 número)" /><p className="mt-1 text-xs text-gray-400">Mínimo 8 caracteres, uma letra maiúscula e um número.</p></div><Button size="sm" disabled={setPassword.isPending} onClick={handleSetPassword}>{setPassword.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Salvar"}</Button><Button variant="ghost" size="sm" onClick={() => { setShowPasswordForm(false); setNewPassword(""); }}>Cancelar</Button></div> : <p className="text-sm italic text-gray-400">Cliente cadastrado no balcão não possui senha de acesso.</p>}
            </section>
            <Separator />
            <section>
              <h3 className="mb-3 flex items-center gap-1.5 text-sm font-semibold text-pink-600"><ShoppingBag className="h-4 w-4" />Histórico de Pedidos ({orders.length})</h3>
              {orders.length === 0 ? <p className="text-sm italic text-gray-400">Nenhum pedido encontrado</p> : <div className="space-y-2">{orders.map((order: any) => <div key={order.id} className="flex items-center justify-between rounded-lg bg-gray-50 p-3 text-sm"><div><p className="font-medium text-gray-900">#{order.orderNumber || order.id}</p><p className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleDateString("pt-BR")}{order.paymentMethod && ` · ${order.paymentMethod.toUpperCase()}`}</p></div><div className="flex items-center gap-3"><Badge variant="outline" className="border-gray-200 bg-white text-gray-700">{order.status}</Badge><span className="font-semibold text-gray-900">{formatCurrency(order.totalPrice)}</span></div></div>)}</div>}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function ClientsManager({ defaultType, title, ..._ }: { defaultType?: string; title?: string; [k: string]: any } = {}) {
  const searchParams = useSearch();
  const [, setLocation] = useLocation();
  const isDashboardView = new URLSearchParams(searchParams).get("view") === "dashboard";
  const isSiteClientsView = defaultType === "site";
  const pageTitle = title ?? (isDashboardView ? "Dashboard de Clientes" : "Todos os Clientes");
  const pageDescription = isDashboardView
    ? "Visão operacional para priorizar clientes ativos, reativações e oportunidades de atendimento."
    : isSiteClientsView
      ? "Acompanhe os clientes que possuem acesso à loja, seus dados de contato e a situação de compra."
      : "Consulta e gerenciamento completo dos cadastros de clientes.";
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<string>(() => defaultType ?? readDashboardFilter(["site", "balcao", "revendedor", "agencia"] as const, "", "type"));
  const [activityFilter, setActivityFilter] = useState("todos");
  const [quickStatusFilter, setQuickStatusFilter] = useState<"todos" | "ativos" | "nao_verificados" | "bloqueados">("todos");
  const [dashboardCardFilter, setDashboardCardFilter] = useState<"all" | "active" | "reactivation" | "attention" | "withoutPurchases" | "volume">(() => readDashboardFilter(["all", "active", "reactivation", "attention", "withoutPurchases", "volume"] as const, "all"));
  const [pendingDeleteClient, setPendingDeleteClient] = useState<any | null>(null);
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const [editingStoreCustomer, setEditingStoreCustomer] = useState<any | null>(null);
  const [editingLegacyCustomer, setEditingLegacyCustomer] = useState<any | null>(null);
  // Todas as ações começam abertas. A seta registra apenas as linhas que o
  // operador optou por recolher para ganhar espaço na tabela.
  const [collapsedActionClientIds, setCollapsedActionClientIds] = useState<Set<string>>(() => new Set());
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    whatsapp: "",
    initialPassword: "",
    clientType: (defaultType ?? "balcao") as any,
  });

  // Queries
  const { data: dashboard, isLoading, refetch } = trpc.crm.getOperationalDashboard.useQuery({
    limit: 100,
    offset: 0,
    clientType: filterType || undefined,
    search: search.trim() || undefined,
  });
  const { data: topCustomersData, isLoading: isLoadingTopCustomers } = trpc.crm.getTopCustomersLastTwoMonths.useQuery(
    { limit: 30 },
    { enabled: isDashboardView || Boolean(filterType) },
  );
  const filteredTopCustomers = useMemo(() => (topCustomersData?.customers ?? []).filter((customer: any) => {
    if (filterType && filterType !== "todos" && customer.clientType !== filterType) return false;
    if (dashboardCardFilter === "all" || dashboardCardFilter === "volume") return dashboardCardFilter === "all" || Number(customer.totalVolume) > 0;
    if (dashboardCardFilter === "withoutPurchases") return Number(customer.totalOrders) === 0;
    if (!customer.lastPurchase) return dashboardCardFilter === "attention";
    const daysSincePurchase = Math.floor((Date.now() - new Date(customer.lastPurchase).getTime()) / 86_400_000);
    if (dashboardCardFilter === "active") return daysSincePurchase <= 30;
    if (dashboardCardFilter === "reactivation") return daysSincePurchase > 30 && daysSincePurchase <= 90;
    return daysSincePurchase > 90;
  }), [dashboardCardFilter, filterType, isDashboardView, topCustomersData?.customers]);

  // Mutations
  const createClientMutation = trpc.crm.createClient.useMutation({
    onSuccess: () => {
      toast.success("Cliente criado com sucesso!");
      setFormData({ name: "", email: "", phone: "", whatsapp: "", initialPassword: "", clientType: "balcao" });
      setShowForm(false);
      refetch();
    },
    onError: (error) => {
      toast.error(`Erro ao criar cliente: ${error.message}`);
    },
  });

  const updateClientMutation = trpc.crm.updateClient.useMutation({
    onSuccess: () => {
      toast.success("Cliente atualizado com sucesso!");
      setEditingId(null);
      setFormData({ name: "", email: "", phone: "", whatsapp: "", initialPassword: "", clientType: "balcao" });
      refetch();
    },
    onError: (error) => {
      toast.error(`Erro ao atualizar cliente: ${error.message}`);
    },
  });

  const deleteClientMutation = trpc.crm.deleteClient.useMutation({
    onSuccess: () => {
      toast.success("Cliente deletado com sucesso!");
      refetch();
    },
    onError: (error) => {
      toast.error(`Erro ao deletar cliente: ${error.message}`);
    },
  });

  const updateStoreAccountStatus = trpc.customerAuth.adminUpdateCustomerStatus.useMutation({
    onSuccess: () => { toast.success("Status atualizado com sucesso!"); refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const deleteStoreAccount = trpc.customerAuth.adminDeleteCustomer.useMutation({
    onSuccess: () => { toast.success("Cliente excluído com sucesso!"); refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const updateLegacyStatus = trpc.crm.updateClient.useMutation({
    onSuccess: () => { toast.success("Status atualizado com sucesso!"); refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const toggleStorePickup = trpc.customerAuth.adminToggleStorePickup.useMutation({
    onSuccess: () => { toast.success("Retirada atualizada com sucesso!"); refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const toggleLegacyPickup = trpc.crm.adminToggleBalcaoPickup.useMutation({
    onSuccess: () => { toast.success("Retirada atualizada com sucesso!"); refetch(); },
    onError: (error) => toast.error(error.message),
  });
  const resendCustomerAccess = trpc.customerAuth.adminResendPartnerInvite.useMutation({
    onSuccess: () => toast.success("Novo link para definição de senha enviado por e-mail."),
    onError: (error) => toast.error(error.message),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error("Nome do cliente é obrigatório");
      return;
    }

    if (editingId) {
      const { initialPassword: _initialPassword, ...customerData } = formData;
      await updateClientMutation.mutateAsync({
        clientId: editingId,
        data: customerData,
      });
    } else {
      await createClientMutation.mutateAsync(formData);
    }
  };

  const handleEdit = (client: any) => {
    setEditingLegacyCustomer(client);
  };
  const handleEditFromAllClients = (client: any) => {
    if (client.source !== "site") {
      handleEdit(client);
      return;
    }
    const nameParts = String(client.name || "Cliente").trim().split(/\s+/);
    setEditingStoreCustomer({
      id: client.externalId,
      firstName: nameParts.shift() || "Cliente",
      lastName: nameParts.join(" ") || "",
      email: client.email || "",
      phone: client.phone || "",
      cpfCnpj: client.cpfCnpj || "",
      priceTier: client.priceTier,
      accountType: client.accountType || "customer",
      allowStorePickup: client.allowStorePickup,
    });
  };

  const handleDelete = (client: any) => {
    if (client.source === "site") {
      deleteStoreAccount.mutate({ customerId: client.externalId });
      return;
    }
    deleteClientMutation.mutate({ clientId: client.id });
  };

  const handleToggleBlock = (client: any) => {
    if (client.source === "site") {
      updateStoreAccountStatus.mutate({ customerId: client.externalId, status: client.accountStatus === "blocked" ? "active" : "blocked" });
      return;
    }
    updateLegacyStatus.mutate({ clientId: client.id, data: { isActive: !client.isActive } });
  };
  const handleTogglePickup = (client: any) => {
    if (client.source === "site") {
      toggleStorePickup.mutate({ customerId: client.externalId, allow: !client.allowStorePickup });
    } else {
      toggleLegacyPickup.mutate({ clientId: client.id, allow: !client.allowStorePickup });
    }
  };

  const getCustomerActionKey = (client: any) => `${client.source ?? "legacy"}-${client.externalId ?? client.id}`;

  const toggleActionExpansion = (clientId: string) => {
    setCollapsedActionClientIds((current) => {
      const next = new Set(current);
      next.has(clientId) ? next.delete(clientId) : next.add(clientId);
      return next;
    });
  };


  const handleCancel = () => {
    setShowForm(false);
    setEditingId(null);
    setFormData({ name: "", email: "", phone: "", whatsapp: "", initialPassword: "", clientType: (defaultType ?? "balcao") as any });
  };

  // Filtro local por busca de texto
  const clients = dashboard?.clients ?? [];
  const metrics = dashboard?.metrics;
  const filtered = useMemo(() => clients.filter((c: any) => {
    const matchesQuickStatus = quickStatusFilter === "todos"
      || (quickStatusFilter === "ativos" && (c.source === "site" ? c.accountStatus === "active" : c.isActive))
      || (quickStatusFilter === "nao_verificados" && c.source === "site" && !c.emailVerified)
      || (quickStatusFilter === "bloqueados" && c.accountStatus === "blocked");
    if (!matchesQuickStatus) return false;
    const matchesActivity = activityFilter === "todos" || c.operationalStatus === activityFilter;
    if (!matchesActivity) return false;
    if (!search.trim()) return true;
    const q = normalizeCustomerLookup(search);
    const documentQuery = normalizeCustomerDocument(search);
    return normalizeCustomerLookup(c.name).includes(q)
      || normalizeCustomerLookup(c.email).includes(q)
      || normalizeCustomerLookup(c.phone).includes(q)
      || normalizeCustomerLookup(c.whatsapp).includes(q)
      || (documentQuery.length > 0 && normalizeCustomerDocument(c.cpfCnpj).includes(documentQuery));
  }), [activityFilter, clients, quickStatusFilter, search]);
  const hasActiveFilters = Boolean(search) || Boolean(filterType) || activityFilter !== "todos" || quickStatusFilter !== "todos" || (isDashboardView && dashboardCardFilter !== "all");
  const clearClientFilters = () => {
    setSearch("");
    setActivityFilter("todos");
    setQuickStatusFilter("todos");
    setDashboardCardFilter("all");
    setFilterType(defaultType ?? "");
    writeDashboardFilter(null);
    writeDashboardFilter(null, "type");
  };
  const applyQuickStatusFilter = (filter: typeof quickStatusFilter) => {
    setQuickStatusFilter(filter);
    setActivityFilter("todos");
    if (filter === "todos") setSearch("");
  };
  const siteClientSummary = {
    total: clients.length,
    active: clients.filter((client: any) => client.accountStatus !== "blocked" && client.accountStatus !== "inactive").length,
    withoutPurchases: clients.filter((client: any) => client.operationalStatus === "sem_compras").length,
  };

  return (
    <AdminLayout>
    <div className="admin-visual-system min-h-screen bg-gray-50 py-8">
      <div className="w-full max-w-none mx-auto px-4">
        <Link href="/admin">
          <Button variant="ghost" className="mb-6">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Voltar
          </Button>
        </Link>

        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-pink-600">{isSiteClientsView ? "Clientes da loja" : "Relacionamento"}</p>
          <h1 className="text-3xl font-bold text-gray-900">{pageTitle}</h1>
          <p className="text-gray-600 mt-2">{pageDescription}</p>
        </div>

        {!isDashboardView && !isSiteClientsView && (
          <section className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4" aria-label="Indicadores globais de clientes">
            {[
              { label: "Total", value: clients.length, icon: Users, color: "blue", filter: "todos" as const },
              { label: "Ativos", value: clients.filter((client: any) => client.source === "site" ? client.accountStatus === "active" : client.isActive).length, icon: UserCheck, color: "green", filter: "ativos" as const },
              { label: "Não verificados", value: clients.filter((client: any) => client.source === "site" && !client.emailVerified).length, icon: AlertCircle, color: "yellow", filter: "nao_verificados" as const },
              { label: "Bloqueados", value: clients.filter((client: any) => client.accountStatus === "blocked").length, icon: Ban, color: "red", filter: "bloqueados" as const },
            ].map(({ label, value, icon: Icon, color, filter }) => (
              <button key={label} type="button" onClick={() => applyQuickStatusFilter(filter)} aria-pressed={quickStatusFilter === filter} className="w-full cursor-pointer rounded-xl text-left transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500">
              <Card className={`border-gray-200 shadow-sm transition-shadow hover:shadow-md ${quickStatusFilter === filter ? "ring-2 ring-pink-300" : ""}`}>
                <CardContent className="p-4">
                  <div className="flex items-center gap-3">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-lg bg-${color}-100`}><Icon className={`h-5 w-5 text-${color}-600`} aria-hidden="true" /></div>
                    <div><p className="text-2xl font-bold text-gray-900">{value}</p><p className="text-xs text-gray-500">{label}</p></div>
                  </div>
                </CardContent>
              </Card>
              </button>
            ))}
          </section>
        )}

        {isSiteClientsView && !isDashboardView && (
          <section className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Indicadores dos clientes do site">
            <Card className="border-pink-100 shadow-sm"><CardContent className="flex items-start justify-between gap-3 p-4"><div><p className="text-sm font-medium text-slate-600">Clientes cadastrados</p><p className="mt-1 text-2xl font-bold text-slate-900">{siteClientSummary.total}</p><p className="mt-1 text-xs leading-5 text-slate-500">Com acesso à loja virtual</p></div><span className="rounded-xl bg-pink-50 p-2.5 text-pink-700"><Store className="h-5 w-5" aria-hidden="true" /></span></CardContent></Card>
            <Card className="border-slate-200 shadow-sm"><CardContent className="flex items-start justify-between gap-3 p-4"><div><p className="text-sm font-medium text-slate-600">Contas ativas</p><p className="mt-1 text-2xl font-bold text-slate-900">{siteClientSummary.active}</p><p className="mt-1 text-xs leading-5 text-slate-500">Acessos sem bloqueio ou inativação</p></div><span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-700"><UserCheck className="h-5 w-5" aria-hidden="true" /></span></CardContent></Card>
            <Card className="border-slate-200 shadow-sm"><CardContent className="flex items-start justify-between gap-3 p-4"><div><p className="text-sm font-medium text-slate-600">Sem compras</p><p className="mt-1 text-2xl font-bold text-slate-900">{siteClientSummary.withoutPurchases}</p><p className="mt-1 text-xs leading-5 text-slate-500">Oportunidades de primeira compra</p></div><span className="rounded-xl bg-slate-100 p-2.5 text-slate-700"><ShoppingBag className="h-5 w-5" aria-hidden="true" /></span></CardContent></Card>
          </section>
        )}

        {isDashboardView && (
          <div className="grid grid-cols-2 gap-3 mb-6 lg:grid-cols-5">
            {[
              { key: "active" as const, value: metrics?.activeClients ?? 0, label: "Clientes ativos", detail: "Compra nos últimos 30 dias", icon: UserRoundCheck, tone: "text-pink-600" },
              { key: "reactivation" as const, value: metrics?.reactivationQueue ?? 0, label: "Reativar", detail: "31 a 90 dias sem comprar", icon: RotateCcw, tone: "text-amber-600" },
              { key: "attention" as const, value: metrics?.attentionQueue ?? 0, label: "Atenção", detail: "Mais de 90 dias sem comprar", icon: AlertTriangle, tone: "text-rose-600" },
              { key: "withoutPurchases" as const, value: metrics?.clientsWithoutPurchases ?? 0, label: "Sem compras", detail: "Clientes a ativar", icon: Clock3, tone: "text-gray-500" },
              { key: "volume" as const, value: formatCurrency(metrics?.totalVolume), label: "Volume comprado", detail: "Pedidos não cancelados", icon: WalletCards, tone: "text-pink-600" },
            ].map((card) => { const Icon = card.icon; const active = dashboardCardFilter === card.key; return <button key={card.key} type="button" onClick={() => { const next = active ? "all" : card.key; setDashboardCardFilter(next); writeDashboardFilter(next); }} aria-pressed={active} className="w-full cursor-pointer rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300"><Card className={`transition-all hover:-translate-y-0.5 hover:shadow-md ${active ? "border-pink-300 bg-pink-50 ring-1 ring-pink-200" : "border-gray-200 shadow-sm"}`}><CardContent className="p-4"><p className="text-2xl font-bold leading-none text-gray-900">{card.value}</p><div className="mt-2 flex items-center justify-between"><span className="text-xs font-medium text-gray-500">{card.label}</span><Icon className={`h-4 w-4 ${card.tone}`} /></div><p className="mt-1 text-xs text-gray-500">{card.detail}</p></CardContent></Card></button>; })}
          </div>
        )}

        {isDashboardView && (
          <Card className="mb-6 border-gray-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base text-gray-900">Cadastros por tipo de cliente</CardTitle>
              <CardDescription>Consolida clientes do site, balcão, revendedores e agências em uma única visão operacional.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {([
                { key: "site", label: "Clientes site", className: "border-green-200 bg-green-50 text-green-800" },
                { key: "balcao", label: "Clientes balcão", className: "border-blue-200 bg-blue-50 text-blue-800" },
                { key: "revendedor", label: "Revendedores", className: "border-purple-200 bg-purple-50 text-purple-800" },
                { key: "agencia", label: "Agências", className: "border-pink-200 bg-pink-50 text-pink-800" },
              ] as const).map((item) => {
                const active = filterType === item.key;
                return <button key={item.key} type="button" onClick={() => { const next = active ? "" : item.key; setFilterType(next); writeDashboardFilter(next || null, "type"); }} aria-pressed={active} className="w-full cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300">
                <div className={`rounded-lg border p-3 transition-all hover:-translate-y-0.5 hover:shadow-md ${item.className} ${active ? "ring-2 ring-pink-300" : ""}`}>
                  <p className="text-2xl font-bold leading-none" aria-label={`${item.label}: ${metrics?.clientsByType?.[item.key] ?? 0}`}>{metrics?.clientsByType?.[item.key] ?? 0}</p>
                  <p className="mt-2 text-xs font-medium">{item.label}</p>
                </div>
                </button>;
              })}
            </CardContent>
          </Card>
        )}

        {/* Barra de busca e filtros */}
        <div className="flex flex-wrap gap-3 mb-6" aria-label="Filtros de clientes">
          <div className="flex gap-2 flex-1 min-w-[200px]">
            <Input
              id="customer-search"
              aria-label="Buscar clientes por nome, CPF/CNPJ ou e-mail"
              placeholder="Buscar por nome, CPF/CNPJ ou e-mail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="flex-1"
            />
            <Button size="sm" variant="outline" onClick={() => refetch()} aria-label="Atualizar lista de clientes">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          {!defaultType && (
            <div>
            <Label id="customer-type-filter-label" className="sr-only">Filtrar por tipo de cliente</Label>
            <Select value={filterType || "todos"} onValueChange={(v) => setFilterType(v === "todos" ? "" : v)}>
              <SelectTrigger className="w-44" aria-labelledby="customer-type-filter-label">
                <SelectValue placeholder="Tipo de cliente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os tipos</SelectItem>
                <SelectItem value="balcao">Balcão</SelectItem>
                <SelectItem value="site">Site</SelectItem>
                <SelectItem value="revendedor">Revendedor</SelectItem>
                <SelectItem value="agencia">Agência</SelectItem>
              </SelectContent>
            </Select>
            </div>
          )}
          <div>
          <Label id="customer-activity-filter-label" className="sr-only">Filtrar por situação de compra</Label>
          <Select value={activityFilter} onValueChange={setActivityFilter}>
            <SelectTrigger className="w-44" aria-labelledby="customer-activity-filter-label"><SelectValue placeholder="Situação" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as situações</SelectItem>
              <SelectItem value="ativo">Ativos (até 30 dias)</SelectItem>
              <SelectItem value="reativar">Reativar (31 a 90 dias)</SelectItem>
              <SelectItem value="atencao">Atenção (+90 dias)</SelectItem>
              <SelectItem value="sem_compras">Sem compras</SelectItem>
            </SelectContent>
          </Select>
          </div>
          {hasActiveFilters && <Button type="button" variant="ghost" size="sm" onClick={clearClientFilters} className="text-pink-700 hover:bg-pink-50 hover:text-pink-800"><RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Limpar filtros</Button>}
        </div>

        {/* Formulário */}
        {!isDashboardView && showForm && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>{editingId ? "Editar Cliente" : "Novo Cliente"}</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Nome *</Label>
                    <Input
                      id="name"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Nome do cliente"
                      required
                    />
                  </div>

                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="email@example.com"
                    />
                  </div>

                  <div>
                    <Label htmlFor="phone">Telefone</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      placeholder="(11) 9999-9999"
                    />
                  </div>

                  <div>
                    <Label htmlFor="whatsapp">WhatsApp</Label>
                    <Input
                      id="whatsapp"
                      value={formData.whatsapp}
                      onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                      placeholder="(11) 9999-9999"
                    />
                  </div>

                  <div>
                    <Label htmlFor="clientType">Tipo de Cliente</Label>
                    <Select
                      value={formData.clientType}
                      onValueChange={(value: any) =>
                        setFormData({ ...formData, clientType: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="balcao">Balcão</SelectItem>
                        <SelectItem value="site">Cliente site</SelectItem>
                        <SelectItem value="revendedor">Revendedor</SelectItem>
                        <SelectItem value="agencia">Agência</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {formData.clientType === "site" && (
                    <div className="md:col-span-2">
                      <Label htmlFor="initial-access-key">Senha inicial (opcional)</Label>
                      <Input
                        id="initial-access-key"
                        type="text"
                        name="cadastro_cliente_access_key"
                        autoComplete="new-password"
                        readOnly
                        onFocus={(event) => event.currentTarget.removeAttribute("readonly")}
                        value={formData.initialPassword}
                        onChange={(event) => setFormData({ ...formData, initialPassword: event.target.value })}
                        placeholder="Deixe em branco para enviar um link por e-mail"
                      />
                      <p className="mt-1 text-xs text-gray-500">Sem senha, um link de ativação será enviado ao e-mail informado.</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button type="submit" disabled={createClientMutation.isPending || updateClientMutation.isPending}>
                    {editingId ? "Atualizar" : "Criar"} Cliente
                  </Button>
                  <Button type="button" variant="outline" onClick={handleCancel}>
                    Cancelar
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Botão para criar novo cliente */}
        {!isDashboardView && !showForm && (
          <div className="mb-6 flex flex-wrap gap-2">
            <Button onClick={() => setLocation(`/admin/clientes-loja?novo=cliente&tipo=${defaultType === "site" ? "site" : defaultType === "revendedor" ? "revendedor" : defaultType === "agencia" ? "agencia" : "balcao"}`)}>
              <Plus className="w-4 h-4 mr-2" />
              Novo Cliente
            </Button>
            <Button variant="outline" onClick={() => setLocation("/admin/clientes-loja")}>
              Gerenciar acessos e senhas
            </Button>
          </div>
        )}
        {!isDashboardView && !showForm && filterType === "site" && (
          <div className="mb-6 flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setLocation("/admin/clientes-loja")} className="border-pink-200 text-pink-700 hover:bg-pink-50 hover:text-pink-800">
              <Lock className="mr-2 h-4 w-4" aria-hidden="true" />
              Gerenciar acessos e senhas
            </Button>
          </div>
        )}

        {/* Lista de clientes */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-pink-600" />
                  Clientes
                </CardTitle>
                <CardDescription>
                  <span aria-live="polite">{filtered.length} cliente(s) encontrado(s){filterType ? ` · Tipo: ${TYPE_LABELS[filterType]?.label ?? filterType}` : ""}</span>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Carregando clientes...</p>
              </div>
            ) : filtered.length > 0 ? (
              <div className="w-full overflow-visible">
                <table className="customer-list-standard min-w-max w-full text-[11px]">
                  <thead>
                    <tr className="border-b">
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Cliente</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Contato</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">E-mail</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Status</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Cadastro</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Tabela de Preços</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Total Gasto (LTV)</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Retirada</th>
                      <th scope="col" className="text-left py-2 px-4 font-semibold">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((client: any) => {
                      const customerActionKey = getCustomerActionKey(client);
                      const isActionExpanded = !collapsedActionClientIds.has(customerActionKey);
                      return (
                      <tr key={customerActionKey} className="border-b hover:bg-gray-50">
                        <td className="whitespace-nowrap py-3 px-4">
                          <p className="font-medium text-gray-900">
                            {TYPE_LABELS[client.clientType]?.label ?? client.clientType}: {client.name}
                          </p>
                          {client.cpfCnpj && <p className="text-xs text-gray-500">{formatCpfCnpj(client.cpfCnpj)}</p>}
                        </td>
                        <td className="whitespace-nowrap py-3 px-4 text-sm text-gray-700">
                          <WhatsAppContact value={formatPhone(client.phone || client.whatsapp || "")} />
                        </td>
                        <td className="whitespace-nowrap py-3 px-4 text-sm text-gray-700">
                          <span title={client.email || undefined} className="whitespace-nowrap">
                            {client.email || "Não informado"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className={client.accountStatus === "blocked" ? "border-red-200 bg-red-50 text-red-700" : client.accountStatus === "inactive" ? "border-gray-200 bg-gray-100 text-gray-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}>{client.accountStatus === "blocked" ? "Bloqueado" : client.accountStatus === "inactive" ? "Inativo" : "Ativo"}</Badge>
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-600">
                          {client.createdAt ? formatDate(client.createdAt) : "—"}
                        </td>
                        <td className="py-3 px-4 text-sm text-gray-700">{client.priceTier === "reseller" ? "Revendedor" : "Cliente final"}</td>
                        <td className="py-3 px-4 text-sm font-semibold text-gray-900">{formatCurrency(client.totalSpent)}</td>
                        <td className="py-3 px-4 text-sm text-gray-600">
                          <Button variant="outline" size="sm" type="button" className={client.allowStorePickup ? "text-green-700 border-green-200 hover:bg-green-50 text-xs" : "text-gray-500 border-gray-200 hover:bg-pink-50 hover:text-pink-600 text-xs"} onClick={() => handleTogglePickup(client)} disabled={toggleStorePickup.isPending || toggleLegacyPickup.isPending} aria-busy={toggleStorePickup.isPending || toggleLegacyPickup.isPending}>
                            <Store className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> {client.allowStorePickup ? "Liberado" : "Liberar"}
                          </Button>
                        </td>
                        <td className="py-3 px-4">
                          <div data-customer-actions className="flex items-center gap-1 whitespace-nowrap">
                            <Button
                              size="sm"
                              variant="ghost"
                              className={ADMIN_VISUAL_SYSTEM.iconAction}
                              onClick={() => setSelectedClient(client)}
                            >
                              <Eye className="w-4 h-4" /> Ver
                            </Button>
                            {isActionExpanded && <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className={ADMIN_VISUAL_SYSTEM.iconAction}
                              onClick={() => handleEditFromAllClients(client)}
                            >
                              <Edit2 className="w-4 h-4" /> Editar
                            </Button>
                            {client.source === "site" && client.externalId && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className={ADMIN_VISUAL_SYSTEM.iconAction}
                                onClick={() => resendCustomerAccess.mutate({ customerId: client.externalId })}
                                disabled={resendCustomerAccess.isPending}
                                aria-busy={resendCustomerAccess.isPending}
                                aria-label={`Reenviar acesso para ${client.name}`}
                              >
                                <Mail className="w-4 h-4" /> Reenviar acesso
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="ghost"
                              className={ADMIN_VISUAL_SYSTEM.iconAction}
                              onClick={() => handleToggleBlock(client)}
                              disabled={updateStoreAccountStatus.isPending || updateLegacyStatus.isPending}
                            >
                              {client.source === "site" && client.accountStatus === "blocked" || client.source !== "site" && !client.isActive ? <><UserCheck className="w-4 h-4" /> Desbloquear</> : <><Ban className="w-4 h-4" /> Bloquear</>}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className={ADMIN_VISUAL_SYSTEM.iconAction}
                              onClick={() => setPendingDeleteClient(client)}
                              disabled={deleteStoreAccount.isPending || deleteClientMutation.isPending}
                            >
                              <Trash2 className="w-4 h-4" /> Excluir
                            </Button>
                            </>}
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={isActionExpanded ? `Recolher ações de ${client.name}` : `Expandir ações de ${client.name}`}
                              aria-expanded={isActionExpanded}
                              title={isActionExpanded ? "Recolher ações" : "Expandir ações"}
                              className={`${ADMIN_VISUAL_SYSTEM.iconAction} text-gray-400 hover:bg-transparent hover:text-pink-600`}
                              onClick={() => toggleActionExpansion(customerActionKey)}
                            >
                              <ChevronDown className={`h-4 w-4 transition-transform duration-200 ${isActionExpanded ? "rotate-180" : ""}`} />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500">Nenhum cliente cadastrado</p>
              </div>
            )}
          </CardContent>
        </Card>

          {(isDashboardView || Boolean(filterType)) && (
          <Card className="mb-6 border-gray-200 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><CardTitle className="text-base text-gray-900">30 clientes que mais compraram nos últimos dois meses</CardTitle><CardDescription>Mostrando {filteredTopCustomers.length} de {topCustomersData?.customers?.length ?? 0} clientes filtrados.</CardDescription></div><Button type="button" variant="outline" size="sm" onClick={clearClientFilters} disabled={!hasActiveFilters}>Limpar filtro</Button></div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoadingTopCustomers ? (
                <div className="py-8 text-center text-sm text-gray-500">Carregando ranking comercial...</div>
              ) : filteredTopCustomers.length ? (
                <div className="overflow-visible">
                  <table className="customer-list-standard w-full text-sm">
                    <thead>
                      <tr className="border-y bg-gray-50">
                        <th className="text-left font-medium text-gray-600">Pos.</th>
                        <th className="text-left font-medium text-gray-600">Cliente</th>
                        <th className="text-left font-medium text-gray-600">Tipo</th>
                        <th className="text-left font-medium text-gray-600">Pedidos</th>
                        <th className="text-left font-medium text-gray-600">Última compra</th>
                        <th className="text-left font-medium text-gray-600">Total no período</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                       {filteredTopCustomers.map((customer, index) => (
                        <tr key={customer.key} className="hover:bg-gray-50">
                          <td className="font-semibold text-gray-500">{index + 1}</td>
                          <td><p className="font-medium text-gray-900">{customer.name}</p><p className="text-xs text-gray-500">{customer.email || customer.phone || "Sem contato informado"}</p></td>
                          <td><span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${TYPE_LABELS[customer.clientType]?.color ?? "bg-gray-100 text-gray-700"}`}>{TYPE_LABELS[customer.clientType]?.label ?? customer.clientType}</span></td>
                          <td className="text-gray-700">{customer.totalOrders}</td>
                          <td className="text-gray-700">{formatDate(customer.lastPurchase)}</td>
                          <td className="font-semibold text-gray-900">{formatCurrency(customer.totalVolume)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-gray-500">Não há compras não canceladas nos últimos dois meses.</div>
                )}
            </CardContent>
          </Card>
          )}
        <CustomerDetailsDialog selectedClient={selectedClient} open={selectedClient !== null} onClose={() => setSelectedClient(null)} onRefetch={refetch} />
        <CustomerEditDialog customer={editingStoreCustomer} open={editingStoreCustomer !== null} onClose={() => setEditingStoreCustomer(null)} onSaved={refetch} />
        <BalcaoEditDialog client={editingLegacyCustomer} open={editingLegacyCustomer !== null} onClose={() => setEditingLegacyCustomer(null)} onSaved={refetch} />

        <AlertDialog open={pendingDeleteClient !== null} onOpenChange={(open) => !open && setPendingDeleteClient(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
              <AlertDialogDescription>O cliente “{pendingDeleteClient?.name}” será removido permanentemente.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  if (pendingDeleteClient) handleDelete(pendingDeleteClient);
                  setPendingDeleteClient(null);
                }}
              >
                Excluir cliente
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
    </AdminLayout>
  );
}
