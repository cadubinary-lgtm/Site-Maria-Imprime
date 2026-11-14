import { useEffect, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft, Search, Users, UserCheck, AlertCircle, Ban, ChevronDown,
  RefreshCw, Mail, Phone, Trash2, Eye, MapPin, ShoppingBag,
  Calendar, Plus, Store, StoreIcon, Pencil,
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { WhatsAppContact } from "@/components/WhatsAppContact";
import { formatCpfCnpj, formatCep, formatPhone } from "@/lib/inputMasks";

const TYPE_LABELS: Record<string, string> = {
  balcao: "Balcão", site: "Site", revendedor: "Revendedor",
  agencia: "Agência",
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pagamento_aprovado: "Pag. Aprovado", pagamento_retirada: "Pagar na Retirada",
  analisando: "Analisando", em_producao: "Em Produção",
  pronto_entrega: "Pronto Envio", pronto_retirada: "Pronto Retirada",
  entregue: "Entregue", cancelado: "Cancelado",
};

function ClientDetailModal({ clientId, open, onClose }: { clientId: number | null; open: boolean; onClose: () => void }) {
  const { data, isLoading } = trpc.crm.adminGetBalcaoClientDetail.useQuery(
    { clientId: clientId! },
    { enabled: !!clientId && open }
  );
  const client = data?.client;
  const orders = data?.orders ?? [];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="admin-visual-system max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-pink-600">
            <Users className="w-5 h-5" />
            Detalhes do Cliente
          </DialogTitle>
          <p className="text-sm text-gray-500">Informações completas e histórico de pedidos</p>
        </DialogHeader>
        {isLoading ? (
          <div className="py-8 text-center text-gray-400">Carregando...</div>
        ) : !client ? (
          <div className="py-8 text-center text-gray-400">Cliente não encontrado</div>
        ) : (
          <div className="space-y-5 pt-2">
            {/* Informações Pessoais */}
            <div>
              <h3 className="text-sm font-semibold text-pink-600 flex items-center gap-1.5 mb-3">
                <Users className="w-4 h-4" /> Informações Pessoais
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Nome Completo</p>
                  <p className="font-semibold text-gray-900">{client.name}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">CPF / CNPJ</p>
                  <p className="text-gray-900">{client.cpfCnpj || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">E-mail</p>
                  <p className="text-gray-900">{client.email || "—"}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Telefone / WhatsApp</p>
                  <p className="text-gray-900 flex items-center gap-1">
                    {client.phone || client.whatsapp ? (
                      <><Phone className="w-3.5 h-3.5 text-gray-400" />{client.phone || client.whatsapp}</>
                    ) : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Tipo</p>
                  <span className="inline-block px-2 py-0.5 text-xs font-semibold bg-blue-100 text-blue-800 rounded-full">
                    {TYPE_LABELS[client.clientType] ?? client.clientType}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Status</p>
                  <span className={`inline-block px-2 py-0.5 text-xs font-semibold rounded-full ${client.isActive ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                    {client.isActive ? "Ativo" : "Inativo"}
                  </span>
                </div>
              </div>
            </div>
            <Separator />
            {/* Datas */}
            <div>
              <h3 className="text-sm font-semibold text-pink-600 flex items-center gap-1.5 mb-3">
                <Calendar className="w-4 h-4" /> Datas
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Cadastrado em</p>
                  <p className="text-gray-900">{new Date(client.createdAt).toLocaleDateString("pt-BR")}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Última Atualização</p>
                  <p className="text-gray-900">{new Date(client.updatedAt).toLocaleDateString("pt-BR")}</p>
                </div>
              </div>
            </div>
            <Separator />
            {/* Endereço */}
            <div>
              <h3 className="text-sm font-semibold text-pink-600 flex items-center gap-1.5 mb-3">
                <MapPin className="w-4 h-4" /> Endereço de Entrega
              </h3>
              {client.addressStreet ? (
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">CEP</p>
                    <p className="text-gray-900">{client.addressZipCode || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Rua / Avenida</p>
                    <p className="text-gray-900">{client.addressStreet}, {client.addressNumber}</p>
                  </div>
                  {client.addressComplement && (
                    <div>
                      <p className="text-xs text-gray-500 mb-0.5">Complemento</p>
                      <p className="text-gray-900">{client.addressComplement}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Bairro</p>
                    <p className="text-gray-900">{client.addressNeighborhood || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-0.5">Cidade / UF</p>
                    <p className="text-gray-900">{client.addressCity} — {client.addressState}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400 italic">Endereço não cadastrado</p>
              )}
            </div>
            <Separator />
            {/* Histórico de Pedidos */}
            <div>
              <h3 className="text-sm font-semibold text-pink-600 flex items-center gap-1.5 mb-3">
                <ShoppingBag className="w-4 h-4" /> Histórico de Pedidos ({orders.length})
              </h3>
              {orders.length === 0 ? (
                <p className="text-sm text-gray-400 italic">Nenhum pedido encontrado</p>
              ) : (
                <div className="space-y-2">
                  {orders.map((order: any) => (
                    <div key={order.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg text-sm">
                      <div>
                        <p className="font-medium text-gray-900">#{order.orderNumber || order.id}</p>
                        <p className="text-xs text-gray-500">
                          {new Date(order.createdAt).toLocaleDateString("pt-BR")}
                          {order.paymentMethod && ` · ${order.paymentMethod}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                          {ORDER_STATUS_LABELS[order.status] || order.status}
                        </span>
                        <span className="font-semibold text-gray-900">
                          R$ {Number(order.totalPrice || 0).toFixed(2).replace(".", ",")}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function BalcaoEditDialog({ client, open, onClose, onSaved }: { client: any | null; open: boolean; onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "", whatsapp: "", cpfCnpj: "", initialPassword: "", priceTier: "final" as "final" | "reseller", clientType: "balcao" as "balcao" | "revendedor" | "agencia" | "site", addressZipCode: "", addressStreet: "", addressNumber: "", addressComplement: "", addressNeighborhood: "", addressCity: "", addressState: "" });
  const updateClient = trpc.crm.adminUpdateBalcaoClient.useMutation({
    onSuccess: (result) => { toast.success(result.activationSent ? "Cliente convertido para Cliente site. Link de ativação enviado por e-mail." : "Cliente atualizado com sucesso!"); onSaved(); onClose(); },
    onError: (error) => toast.error(error.message),
  });

  useEffect(() => {
    if (!client) return;
    setForm({
      name: client.name || "", email: client.email || "", phone: client.phone || "", whatsapp: client.whatsapp || "", cpfCnpj: client.cpfCnpj || "", initialPassword: "", priceTier: client.priceTier === "reseller" ? "reseller" : "final", clientType: client.clientType === "revendedor" || client.clientType === "agencia" || client.clientType === "site" ? client.clientType : "balcao",
      addressZipCode: client.addressZipCode || "", addressStreet: client.addressStreet || "", addressNumber: client.addressNumber || "", addressComplement: client.addressComplement || "", addressNeighborhood: client.addressNeighborhood || "", addressCity: client.addressCity || "", addressState: client.addressState || "",
    });
  }, [client]);

  const field = (key: keyof typeof form, label: string, placeholder: string, className = "", type = "text") => (
    <label className={`grid gap-1.5 text-sm font-medium text-gray-700 ${className}`}>
      <span>{label}</span>
      <Input type={type === "email" ? "text" : type} name={`edicao_balcao_${String(key)}`} autoComplete="off" readOnly onFocus={(event) => event.currentTarget.removeAttribute("readonly")} placeholder={placeholder} value={form[key] as string} onChange={(event) => { const value = key === "phone" || key === "whatsapp" ? formatPhone(event.target.value) : key === "cpfCnpj" ? formatCpfCnpj(event.target.value) : key === "addressZipCode" ? formatCep(event.target.value) : event.target.value; setForm({ ...form, [key]: value }); }} />
    </label>
  );

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="admin-visual-system max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Editar Cliente Balcão</DialogTitle><p className="text-sm text-gray-500">Atualize os dados cadastrados e a tabela comercial.</p></DialogHeader>
        <form autoComplete="off" className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (client) updateClient.mutate({ clientId: client.id, ...form }); }}>
          <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4"><h3 className="font-semibold text-gray-900">Dados Pessoais</h3><p className="text-xs text-gray-500">Informações de atendimento e contato do cliente.</p></div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {field("name", "Nome completo *", "Nome do cliente", "md:col-span-2")}{field("email", "E-mail", "email@exemplo.com", "md:col-span-2", "email")}{field("phone", "Telefone", "(00) 00000-0000")}{field("whatsapp", "WhatsApp", "(00) 00000-0000")}{field("cpfCnpj", "CPF / CNPJ", "000.000.000-00")}
              <label className="grid gap-1.5 text-sm font-medium text-gray-700"><span>Tipo de cliente</span><Select value={form.clientType} onValueChange={(value: "balcao" | "revendedor" | "agencia" | "site") => setForm({ ...form, clientType: value })}><SelectTrigger aria-label="Tipo de cliente"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="balcao">Cliente balcão</SelectItem><SelectItem value="site">Cliente site</SelectItem><SelectItem value="revendedor">Revendedor</SelectItem><SelectItem value="agencia">Agência</SelectItem></SelectContent></Select></label>
              {form.clientType === "site" && <div className="md:col-span-2"><label className="grid gap-1.5 text-sm font-medium text-gray-700"><span>Senha inicial (opcional)</span><Input type="text" name="edicao_balcao_initial_access_key" autoComplete="new-password" readOnly onFocus={(event) => event.currentTarget.removeAttribute("readonly")} value={form.initialPassword} onChange={(event) => setForm({ ...form, initialPassword: event.target.value })} placeholder="Deixe em branco para enviar um link por e-mail" /></label><p className="mt-1 text-xs text-gray-500">Sem senha, o cliente receberá um link para criar o acesso no e-mail informado.</p></div>}
              <label className="grid gap-1.5 text-sm font-medium text-gray-700"><span>Tabela de Preços</span><Select value={form.priceTier} onValueChange={(value: "final" | "reseller") => setForm({ ...form, priceTier: value })}><SelectTrigger aria-label="Tabela de preços"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="final">Cliente final</SelectItem><SelectItem value="reseller">Revendedor</SelectItem></SelectContent></Select></label>
            </div>
          </section>
          <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <div className="mb-4"><h3 className="font-semibold text-gray-900">Endereço de Entrega</h3><p className="text-xs text-gray-500">Preenchido automaticamente no checkout quando disponível.</p></div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {field("addressZipCode", "CEP", "00000-000", "md:col-span-2")}{field("addressStreet", "Rua / Avenida", "Nome da rua")}{field("addressNumber", "Número", "123")}{field("addressComplement", "Complemento", "Apto, sala, bloco...", "md:col-span-2")}{field("addressNeighborhood", "Bairro", "Bairro", "md:col-span-2")}{field("addressCity", "Cidade", "Cidade")}{field("addressState", "UF", "SP")}
            </div>
          </section>
          <div className="flex gap-2"><Button type="submit" disabled={updateClient.isPending}>Salvar alterações</Button><Button type="button" variant="outline" onClick={onClose}>Cancelar</Button></div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ClientesBalcao() {
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<any | null>(null);
  // As ações iniciam abertas em linha; a seta guarda somente quem foi
  // recolhido manualmente pelo operador.
  const [collapsedActionClientIds, setCollapsedActionClientIds] = useState<Set<number>>(() => new Set());
  const [quickStatusFilter, setQuickStatusFilter] = useState<"all" | "active" | "unverified" | "blocked">("all");

  const { data, isLoading, refetch } = trpc.crm.adminListBalcaoClients.useQuery({
    search: search || undefined,
    clientType: "balcao",
    limit: 100,
    offset: 0,
  });

  const deleteClient = trpc.crm.adminDeleteBalcaoClient.useMutation({
    onSuccess: () => { toast.success("Cliente excluído com sucesso!"); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const togglePickup = trpc.crm.adminToggleBalcaoPickup.useMutation({
    onSuccess: (_, vars) => {
      toast.success(vars.allow ? "Retirada na loja liberada!" : "Retirada na loja revogada!");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleBlocked = trpc.crm.updateClient.useMutation({
    onSuccess: (_, variables) => {
      toast.success(variables.data.isActive ? "Cliente desbloqueado!" : "Cliente bloqueado!");
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });
  const updatePriceTier = trpc.crm.adminUpdateBalcaoClient.useMutation({
    onSuccess: () => { toast.success("Tabela de preços atualizada"); refetch(); },
    onError: (err) => toast.error(err.message),
  });
  const resendCustomerAccess = trpc.customerAuth.adminResendPartnerInvite.useMutation({
    onSuccess: () => toast.success("Novo link para definição de senha enviado por e-mail."),
    onError: (err) => toast.error(err.message),
  });
  const toggleActionExpansion = (clientId: number) => {
    setCollapsedActionClientIds((current) => {
      const next = new Set(current);
      next.has(clientId) ? next.delete(clientId) : next.add(clientId);
      return next;
    });
  };

  const handlePriceTierChange = (client: any, priceTier: "final" | "reseller") => {
    updatePriceTier.mutate({
      clientId: client.id,
      name: client.name,
      email: client.email || "",
      phone: client.phone || "",
      whatsapp: client.whatsapp || "",
      cpfCnpj: client.cpfCnpj || "",
      priceTier,
      clientType: client.clientType === "revendedor" || client.clientType === "agencia" ? client.clientType : "balcao",
      addressZipCode: client.addressZipCode || "",
      addressStreet: client.addressStreet || "",
      addressNumber: client.addressNumber || "",
      addressComplement: client.addressComplement || "",
      addressNeighborhood: client.addressNeighborhood || "",
      addressCity: client.addressCity || "",
      addressState: client.addressState || "",
    });
  };

  const clients = data?.clients ?? [];
  const total = data?.total ?? 0;
  const activeCount = clients.filter((c: any) => c.isActive).length;
  const blockedCount = clients.filter((c: any) => !c.isActive).length;
  const visibleClients = quickStatusFilter === "active" ? clients.filter((client: any) => client.isActive)
    : quickStatusFilter === "blocked" ? clients.filter((client: any) => !client.isActive)
      : quickStatusFilter === "unverified" ? [] : clients;
  const applyQuickStatusFilter = (filter: typeof quickStatusFilter) => setQuickStatusFilter(filter);

  return (
    <AdminLayout>
      <div className="admin-visual-system min-h-screen bg-gray-50 p-6">
        <div className="w-full max-w-none mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-4">
              <Link href="/admin">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" /> Voltar
                </Button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                  <Users className="w-6 h-6 text-pink-500" />
                  Clientes Balcão
                </h1>
                <p className="text-gray-500 text-sm mt-0.5">Clientes cadastrados pelo operador / balcão</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4 mr-2" /> Atualizar
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              {[
              { label: "Total", value: total, icon: Users, color: "blue", filter: "all" as const },
              { label: "Ativos", value: activeCount, icon: UserCheck, color: "green", filter: "active" as const },
              { label: "Não verificados", value: 0, icon: AlertCircle, color: "yellow", filter: "unverified" as const },
              { label: "Bloqueados", value: blockedCount, icon: Ban, color: "red", filter: "blocked" as const },
            ].map(({ label, value, icon: Icon, color, filter }) => (
              <button key={label} type="button" onClick={() => applyQuickStatusFilter(filter)} aria-pressed={quickStatusFilter === filter} className="w-full cursor-pointer rounded-xl text-left transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-500">
              <Card className={`border-0 shadow-sm transition-shadow hover:shadow-md ${quickStatusFilter === filter ? "ring-2 ring-pink-300" : ""}`}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`p-2 rounded-lg bg-${color}-100`}>
                    <Icon className={`w-5 h-5 text-${color}-600`} />
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-gray-900">{value}</p>
                    <p className="text-xs text-gray-500">{label}</p>
                  </div>
                </CardContent>
              </Card>
              </button>
            ))}
          </div>

          {/* Busca */}
          <Card className="border-0 shadow-sm mb-6">
            <CardContent className="p-4">
              <div className="flex gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    placeholder="Buscar por nome, email ou telefone..."
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") setSearch(searchInput); }}
                    className="pl-9"
                  />
                </div>
                <Button onClick={() => setSearch(searchInput)}>
                  <Search className="w-4 h-4" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Tabela */}
          <Card className="border-0 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                {isLoading ? "Carregando..." : `${visibleClients.length} clientes encontrados`}
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-8 text-center text-gray-400">Carregando...</div>
              ) : visibleClients.length === 0 ? (
                <div className="p-8 text-center">
                  <Users className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500">Nenhum cliente encontrado</p>
                </div>
              ) : (
                <div className="overflow-visible">
                  <table className="customer-list-standard min-w-max w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Cliente</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Contato</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Email</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Status</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Cadastro</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Tabela de Preços</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Total Gasto (LTV)</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Retirada</th>
                        <th className="text-left px-4 py-3 font-medium text-gray-600">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {visibleClients.map((client: any) => (
                        <tr key={client.id} className="hover:bg-gray-50 transition">
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="whitespace-nowrap font-medium text-gray-900">{client.name}</div>
                            {client.cpfCnpj && <div className="text-xs text-gray-500">{client.cpfCnpj}</div>}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            {client.phone || client.whatsapp ? (
                              <div className="flex items-center gap-2 whitespace-nowrap text-gray-600">
                                <WhatsAppContact value={client.phone || client.whatsapp} />
                              </div>
                            ) : (
                              <span className="text-gray-400 italic text-xs">Não informado</span>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <div className="flex items-center gap-2 whitespace-nowrap">
                              <Mail className="w-3.5 h-3.5 text-gray-400" />
                              <span title={client.email || undefined} className="whitespace-nowrap text-gray-700">{client.email || "—"}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${client.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                              {client.isActive ? "Ativo" : "Inativo"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-gray-500 text-xs">
                            {new Date(client.createdAt).toLocaleDateString("pt-BR")}
                          </td>
                          <td className="px-4 py-3">
                            <Select value={client.priceTier === "reseller" ? "reseller" : "final"} onValueChange={(priceTier: "final" | "reseller") => handlePriceTierChange(client, priceTier)} disabled={updatePriceTier.isPending}>
                              <SelectTrigger className="h-8 min-w-28 text-xs" aria-label={`Tabela de preços de ${client.name}`}><SelectValue /></SelectTrigger>
                              <SelectContent><SelectItem value="final">Cliente final</SelectItem><SelectItem value="reseller">Revendedor</SelectItem></SelectContent>
                            </Select>
                          </td>
                          <td className="px-4 py-3 font-semibold text-gray-900">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(client.totalSpent) || 0)}</td>
                          <td className="px-4 py-3">
                            {client.allowStorePickup ? (
                              <Button
                                variant="outline" size="sm"
                                type="button"
                                className="text-green-700 border-green-200 hover:bg-green-50 text-xs"
                                onClick={() => togglePickup.mutate({ clientId: client.id, allow: false })}
                                disabled={togglePickup.isPending}
                                aria-busy={togglePickup.isPending}
                                aria-label={`Desativar retirada em loja para ${client.name}`}
                              >
                                <Store className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Liberado
                              </Button>
                            ) : (
                              <Button
                                variant="outline" size="sm"
                                type="button"
                                className="text-gray-500 border-gray-200 hover:bg-pink-50 hover:text-pink-600 hover:border-pink-200 text-xs"
                                onClick={() => togglePickup.mutate({ clientId: client.id, allow: true })}
                                disabled={togglePickup.isPending}
                                aria-busy={togglePickup.isPending}
                                aria-label={`Liberar retirada em loja para ${client.name}`}
                              >
                                <StoreIcon className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Liberar
                              </Button>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div data-customer-actions className="flex items-center gap-1 whitespace-nowrap">
                              <Button
                                variant="outline" size="sm"
                                className="text-pink-600 border-pink-200 hover:bg-pink-50 text-xs"
                                onClick={() => { setSelectedClientId(client.id); setDetailOpen(true); }}
                              >
                                <Eye className="w-3.5 h-3.5 mr-1" /> Ver
                              </Button>
                              {!collapsedActionClientIds.has(client.id) && <>
                              <Button variant="outline" size="sm" className="text-pink-600 border-pink-200 hover:bg-pink-50 text-xs" onClick={() => setEditingClient(client)}>
                                <Pencil className="w-3.5 h-3.5 mr-1" /> Editar
                              </Button>
                              {client.email && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-pink-600 border-pink-200 hover:bg-pink-50 text-xs"
                                  onClick={() => resendCustomerAccess.mutate({ email: client.email })}
                                  disabled={resendCustomerAccess.isPending}
                                  aria-busy={resendCustomerAccess.isPending}
                                  aria-label={`Reenviar acesso para ${client.name}`}
                                >
                                  <Mail className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Reenviar acesso
                                </Button>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                type="button"
                                className={`text-xs ${client.isActive ? "text-red-600 border-red-200 hover:bg-red-50" : "text-green-700 border-green-200 hover:bg-green-50"}`}
                                onClick={() => toggleBlocked.mutate({ clientId: client.id, data: { isActive: !client.isActive } })}
                                disabled={toggleBlocked.isPending}
                                aria-busy={toggleBlocked.isPending}
                                aria-label={`${client.isActive ? "Bloquear" : "Desbloquear"} ${client.name}`}
                              >
                                {client.isActive ? <><Ban className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Bloquear</> : <><UserCheck className="w-3.5 h-3.5 mr-1" aria-hidden="true" /> Desbloquear</>}
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="outline" size="sm"
                                    className="text-gray-500 border-gray-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-xs"
                                    disabled={deleteClient.isPending}
                                  >
                                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Excluir
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Excluir cliente?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Você está prestes a excluir <strong>{client.name}</strong>. Esta ação não pode ser desfeita.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction
                                      className="bg-red-600 hover:bg-red-700 text-white"
                                      onClick={() => deleteClient.mutate({ clientId: client.id })}
                                    >
                                      Sim, excluir
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                              </>}
                              <Button variant="outline" size="sm" className="text-gray-400 border-transparent hover:bg-transparent hover:text-pink-600" onClick={() => toggleActionExpansion(client.id)} aria-label={!collapsedActionClientIds.has(client.id) ? `Recolher ações de ${client.name}` : `Expandir ações de ${client.name}`} aria-expanded={!collapsedActionClientIds.has(client.id)} title={!collapsedActionClientIds.has(client.id) ? "Recolher ações" : "Expandir ações"}>
                                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${!collapsedActionClientIds.has(client.id) ? "rotate-180" : ""}`} aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
      <ClientDetailModal
        clientId={selectedClientId}
        open={detailOpen}
        onClose={() => { setDetailOpen(false); setSelectedClientId(null); }}
      />
      <BalcaoEditDialog client={editingClient} open={!!editingClient} onClose={() => setEditingClient(null)} onSaved={refetch} />
    </AdminLayout>
  );
}
