import { useMemo, useState } from "react";
import { Search, RefreshCw, CalendarDays } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { trpc } from "@/lib/trpc";

type Period = "today" | "7days" | "month" | "custom";

function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function formatDate(value: string | Date) {
  return new Date(value).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export default function FinanceiroRelatorioEntregas() {
  const [period, setPeriod] = useState<Period>("today");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [search, setSearch] = useState("");

  const queryInput = useMemo(() => ({
    period,
    startDate: period === "custom" && customStart ? new Date(`${customStart}T00:00:00`).getTime() : undefined,
    endDate: period === "custom" && customEnd ? new Date(`${customEnd}T23:59:59`).getTime() : undefined,
    search: search.trim() || undefined,
  }), [period, customStart, customEnd, search]);
  const { data: deliveries = [], isLoading, refetch } = trpc.financeiro.getRelatorioEntregas.useQuery(queryInput);

  return (
    <AdminLayout>
      <div className="w-full space-y-6 p-6">
        <AdminPageHeader
          title="Relatório de Entregas"
          description="Auditoria dos protocolos confirmados no balcão."
          icon={<CalendarDays className="h-6 w-6" />}
          breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Relatórios", href: "/admin/relatorios" }, { label: "Entregas" }]}
          actions={<Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="border-gray-200 text-gray-700"><RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />Atualizar</Button>}
        />

        <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm" aria-label="Filtros do relatório">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-800">
            <CalendarDays className="h-4 w-4 text-pink-600" aria-hidden="true" />Período da entrega
          </div>
          <div className="flex flex-wrap gap-2">
            {([
              ["today", "Hoje"],
              ["7days", "Últimos 7 dias"],
              ["month", "Este Mês"],
              ["custom", "Intervalo Personalizado"],
            ] as const).map(([value, label]) => (
              <Button key={value} type="button" size="sm" variant={period === value ? "default" : "outline"}
                onClick={() => setPeriod(value)}
                className={period === value ? "bg-pink-600 text-white hover:bg-pink-700" : "border-gray-200 text-gray-700 hover:bg-gray-50"}
                aria-pressed={period === value}>{label}</Button>
            ))}
          </div>
          {period === "custom" && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Input type="date" aria-label="Data inicial" value={customStart} onChange={(event) => setCustomStart(event.target.value)} className="w-44" />
              <span className="text-sm text-gray-500">até</span>
              <Input type="date" aria-label="Data final" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} className="w-44" />
            </div>
          )}
          <div className="relative mt-4 max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome do responsável / recebedor" aria-label="Buscar por nome do responsável ou recebedor" className="pl-9" />
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
            <h2 className="font-semibold text-gray-900">Entregas confirmadas</h2>
            <span className="text-sm text-gray-500">{deliveries.length} registro(s)</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Pedido</th>
                  <th className="px-5 py-3 font-semibold">Tipo</th>
                  <th className="px-5 py-3 font-semibold">Retirado por:</th>
                  <th className="px-5 py-3 font-semibold">Entregue por:</th>
                  <th className="px-5 py-3 font-semibold">Documento</th>
                  <th className="px-5 py-3 font-semibold">Relação</th>
                  <th className="px-5 py-3 font-semibold">Data/Hora</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {isLoading ? (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-gray-500">Carregando entregas...</td></tr>
                ) : deliveries.length === 0 ? (
                  <tr><td colSpan={7} className="px-5 py-10 text-center text-gray-500">Nenhuma entrega confirmada no período.</td></tr>
                ) : deliveries.map((delivery) => (
                  <tr key={`${delivery.orderId}-${delivery.deliveredAt}`} className="hover:bg-gray-50">
                    <td className="px-5 py-4 font-semibold text-pink-700">#{delivery.orderNumber}</td>
                    <td className="px-5 py-4 text-gray-700">{delivery.pickupType}</td>
                    <td className="px-5 py-4 font-medium text-gray-900">{delivery.responsibleName}</td>
                    <td className="px-5 py-4 font-medium text-gray-900">{delivery.deliveredBy}</td>
                    <td className="px-5 py-4 text-gray-700">{formatCpf(delivery.cpf)}</td>
                    <td className="px-5 py-4 text-gray-700">{delivery.relationship}</td>
                    <td className="px-5 py-4 whitespace-nowrap text-gray-600">{formatDate(delivery.deliveredAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
