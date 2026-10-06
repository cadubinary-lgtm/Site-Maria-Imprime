import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ClipboardList, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";

export default function AdminDeletedOrders() {
  const [search, setSearch] = useState("");
  const { data: audits = [], isLoading, refetch } = trpc.ordersTrash.listAudits.useQuery(undefined, {
    refetchOnWindowFocus: false,
  });

  const filteredAudits = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    if (!normalized) return audits;
    return audits.filter((audit: any) => [audit.orderNumber, audit.clientName, audit.deletedByAdminName, audit.deletionReason]
      .some((value) => String(value ?? "").toLowerCase().includes(normalized)));
  }, [audits, search]);

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2 text-pink-600">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-[0.18em]">Sistema</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">Pedidos Excluídos</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-500">Registro permanente das exclusões em cascata realizadas por administradores.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading} className="border-pink-200 text-pink-700 hover:bg-pink-50">
              <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? "animate-spin" : ""}`} aria-hidden="true" />
              Atualizar
            </Button>
          </div>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-100 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-slate-900">
                <ClipboardList className="h-4 w-4 text-pink-600" aria-hidden="true" />
                Histórico permanente
                <Badge variant="outline" className="ml-1 border-pink-200 text-pink-700">{audits.length}</Badge>
              </CardTitle>
              <div className="relative w-full sm:max-w-xs">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                <label htmlFor="deleted-orders-search" className="sr-only">Buscar no histórico de pedidos excluídos</label>
                <Input id="deleted-orders-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar pedido, cliente ou motivo" className="pl-9" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-pink-600" aria-label="Carregando auditoria" /></div>
              ) : filteredAudits.length === 0 ? (
                <div className="p-12 text-center">
                  <Trash2 className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 font-medium text-slate-700">Nenhum pedido excluído encontrado</p>
                  <p className="mt-1 text-sm text-slate-400">As próximas exclusões definitivas aparecerão aqui.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[850px] text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Data e hora</th>
                        <th className="px-4 py-3 font-semibold">ID do pedido</th>
                        <th className="px-4 py-3 font-semibold">Cliente</th>
                        <th className="px-4 py-3 font-semibold">Usuário que excluiu</th>
                        <th className="px-4 py-3 font-semibold">Motivo / justificativa</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredAudits.map((audit: any) => (
                        <tr key={audit.id} className="align-top hover:bg-slate-50">
                          <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">{new Date(audit.deletedAt).toLocaleString("pt-BR")}</td>
                          <td className="px-4 py-4 font-mono text-xs font-semibold text-pink-700">{audit.orderNumber}</td>
                          <td className="px-4 py-4 font-medium text-slate-800">{audit.clientName || "Cliente não informado"}</td>
                          <td className="px-4 py-4 text-slate-700">{audit.deletedByAdminName || "Usuário não informado"}</td>
                          <td className="max-w-md whitespace-normal px-4 py-4 text-slate-600">{audit.deletionReason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <Link href="/admin/pedidos" className="inline-flex items-center text-sm font-medium text-pink-700 hover:underline">Voltar para Todos os Pedidos</Link>
        </div>
      </div>
    </AdminLayout>
  );
}
