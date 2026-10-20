import { useMemo, useState } from "react";
import { Link } from "wouter";
import { toast } from "sonner";
import {
  CalendarDays,
  ClipboardList,
  Download,
  FileDown,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { trpc } from "@/lib/trpc";

type DeletedAudit = {
  id: number;
  recordType?: "audit" | "trash";
  trashId?: number;
  orderId: number;
  orderNumber: string;
  clientName: string | null;
  deletedByAdminName: string | null;
  deletionReason: string;
  deletedAt: number;
  snapshotJson: string | null;
  restoredAt: number | null;
  restoredByAdminName: string | null;
  permanentlyDeletedAt: number | null;
  permanentlyDeletedByAdminName: string | null;
};

function displayDate(timestamp: number | null | undefined) {
  return timestamp ? new Date(timestamp).toLocaleString("pt-BR") : "—";
}

function downloadTextFile(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/"/g, '""')}"`;
}

export default function AdminDeletedOrders() {
  const [orderNumber, setOrderNumber] = useState("");
  const [adminName, setAdminName] = useState("todos");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [auditToPermanentlyDelete, setAuditToPermanentlyDelete] = useState<DeletedAudit | null>(null);
  const [destructionPin, setDestructionPin] = useState("");
  const utils = trpc.useUtils();
  const queryInput = useMemo(() => ({
    orderNumber: orderNumber.trim() || undefined,
    adminName: adminName === "todos" ? undefined : adminName,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  }), [adminName, dateFrom, dateTo, orderNumber]);
  const { data, isLoading, isFetching, refetch } = trpc.ordersTrash.listAudits.useQuery(queryInput, {
    refetchOnWindowFocus: false,
  });
  const audits = (data?.audits ?? []) as DeletedAudit[];
  const administrators = data?.administrators ?? [];
  const restoreAudit = trpc.ordersTrash.restoreAudit.useMutation({
    onSuccess: async (result) => {
      await utils.ordersTrash.listAudits.invalidate();
      toast.success("Pedido restaurado", { description: `${result.orderNumber} voltou para o painel ativo.` });
    },
    onError: (error) => toast.error("Não foi possível restaurar o pedido", { description: error.message }),
  });
  const restoreTrash = trpc.ordersTrash.restore.useMutation({
    onSuccess: async () => {
      await utils.ordersTrash.listAudits.invalidate();
      toast.success("Pedido restaurado", { description: "O pedido voltou para o painel ativo." });
    },
    onError: (error) => toast.error("Não foi possível restaurar o pedido", { description: error.message }),
  });
  const permanentlyDeleteAudit = trpc.ordersTrash.permanentlyDelete.useMutation({
    onSuccess: async (result) => {
      await utils.ordersTrash.listAudits.invalidate();
      setAuditToPermanentlyDelete(null);
      setDestructionPin("");
      toast.success("Registro apagado definitivamente", { description: `${result.orderNumber} foi limpo e não poderá ser restaurado.`, position: "top-right", duration: 3500, id: `order-audit-permanent-delete-${result.orderNumber}` });
    },
    onError: (error) => toast.error("Não foi possível apagar definitivamente", { description: error.message }),
  });
  const permanentlyDeleteTrash = trpc.ordersTrash.permanentlyDelete.useMutation({
    onSuccess: async (result) => {
      await utils.ordersTrash.listAudits.invalidate();
      setAuditToPermanentlyDelete(null);
      setDestructionPin("");
      toast.success("Registro apagado definitivamente", { description: `${result.orderNumber} foi limpo e não poderá ser restaurado.` });
    },
    onError: (error) => toast.error("Não foi possível apagar definitivamente", { description: error.message }),
  });

  const hasFilters = Boolean(orderNumber || adminName !== "todos" || dateFrom || dateTo);
  const clearFilters = () => {
    setOrderNumber("");
    setAdminName("todos");
    setDateFrom("");
    setDateTo("");
  };

  const downloadSnapshotJson = (audit: DeletedAudit) => {
    if (!audit.snapshotJson) {
      toast.error("Este registro não possui snapshot JSON disponível.");
      return;
    }
    try {
      const parsed = JSON.parse(audit.snapshotJson);
      const content = JSON.stringify(parsed, null, 2);
      downloadTextFile(content, `snapshot-${String(audit.orderNumber).replace(/[^a-zA-Z0-9-]/g, "-")}-${audit.id}.json`, "application/json;charset=utf-8");
      toast.success("Snapshot JSON baixado", { description: `Dados brutos do pedido ${audit.orderNumber}.` });
    } catch (error) {
      toast.error("Não foi possível ler o snapshot JSON", { description: error instanceof Error ? error.message : "Formato inválido." });
    }
  };

  const exportCsv = () => {
    if (audits.length === 0) {
      toast.error("Não há registros para exportar com os filtros atuais.");
      return;
    }
    const header = ["Data e hora da exclusão", "ID do pedido", "Nome do cliente", "Administrador responsável", "Motivo / justificativa", "Status da restauração"];
    const rows = audits.map((audit) => [
      displayDate(audit.deletedAt),
      audit.orderNumber,
      audit.clientName || "Cliente não informado",
      audit.deletedByAdminName || "Usuário não informado",
      audit.deletionReason,
      audit.restoredAt ? `Restaurado em ${displayDate(audit.restoredAt)} por ${audit.restoredByAdminName || "administrador"}` : "Excluído",
    ]);
    const content = "\ufeff" + [header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n");
    downloadTextFile(content, `pedidos-excluidos-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    toast.success("CSV exportado", { description: `${audits.length} registro(s) incluído(s).` });
  };

  const exportPdf = async () => {
    if (audits.length === 0) {
      toast.error("Não há registros para exportar com os filtros atuais.");
      return;
    }
    setExportingPdf(true);
    try {
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const left = 12;
      const pageWidth = doc.internal.pageSize.getWidth();
      let y = 16;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(16);
      doc.text("Maria Imprime — Pedidos Excluídos", left, y);
      y += 7;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(`Relatório gerado em ${new Date().toLocaleString("pt-BR")} · ${audits.length} registro(s)`, left, y);
      y += 9;
      const columns = [
        { title: "Data e hora", x: 12, width: 34 },
        { title: "ID do pedido", x: 48, width: 43 },
        { title: "Cliente", x: 93, width: 55 },
        { title: "Administrador", x: 150, width: 46 },
        { title: "Motivo / justificativa", x: 198, width: 75 },
      ];
      const drawHeader = () => {
        doc.setFillColor(249, 168, 212);
        doc.rect(left, y - 5, pageWidth - left * 2, 7, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        columns.forEach((column) => doc.text(column.title, column.x, y));
        y += 7;
        doc.setFont("helvetica", "normal");
      };
      drawHeader();
      audits.forEach((audit) => {
        const values = [
          displayDate(audit.deletedAt),
          audit.orderNumber,
          audit.clientName || "Cliente não informado",
          audit.deletedByAdminName || "Usuário não informado",
          audit.deletionReason,
        ];
        const lines = values.map((value, index) => doc.splitTextToSize(value, columns[index].width));
        const rowHeight = Math.max(...lines.map((value) => value.length), 1) * 4 + 3;
        if (y + rowHeight > 190) {
          doc.addPage();
          y = 16;
          drawHeader();
        }
        lines.forEach((value, index) => doc.text(value, columns[index].x, y));
        y += rowHeight;
        doc.setDrawColor(225, 225, 225);
        doc.line(left, y - 2, pageWidth - left, y - 2);
      });
      doc.save(`pedidos-excluidos-${new Date().toISOString().slice(0, 10)}.pdf`);
      toast.success("PDF exportado", { description: `${audits.length} registro(s) incluído(s).` });
    } catch (error) {
      toast.error("Não foi possível gerar o PDF", { description: error instanceof Error ? error.message : "Tente novamente." });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <AdminLayout>
      <div className="min-h-screen bg-slate-50 p-4 sm:p-6">
        <div className="w-full max-w-none space-y-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <div className="flex items-center gap-2 text-pink-600">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-[0.18em]">Sistema</span>
              </div>
              <h1 className="mt-2 text-2xl font-bold text-slate-900">Pedidos Excluídos</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-500">Registro permanente das exclusões em cascata realizadas por administradores, com restauração dos pedidos removidos após esta atualização.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading || isFetching} className="border-pink-200 text-pink-700 hover:bg-pink-50">
              <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} aria-hidden="true" />
              Atualizar
            </Button>
          </div>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="flex items-center gap-2 text-base text-slate-900">
                <Filter className="h-4 w-4 text-pink-600" aria-hidden="true" />
                Filtros avançados
                {hasFilters && <Badge variant="outline" className="border-pink-200 text-pink-700">Ativos</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 p-4">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
                <div className="space-y-1.5">
                  <label htmlFor="deleted-order-number" className="text-xs font-semibold text-slate-600">Buscar por ID do Pedido</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                    <Input id="deleted-order-number" inputMode="numeric" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value)} placeholder="Número ou PD-..." className="pl-9" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600">Administrador responsável</label>
                  <Select value={adminName} onValueChange={setAdminName}>
                    <SelectTrigger><UserRound className="mr-2 h-4 w-4 text-slate-400" aria-hidden="true" /><SelectValue placeholder="Todos os administradores" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos os administradores</SelectItem>
                      {administrators.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="deleted-date-from" className="text-xs font-semibold text-slate-600">Data inicial</label>
                  <div className="relative">
                    <CalendarDays className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                    <Input id="deleted-date-from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} className="pl-9" />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="deleted-date-to" className="text-xs font-semibold text-slate-600">Data final</label>
                  <div className="relative">
                    <CalendarDays className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
                    <Input id="deleted-date-to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} className="pl-9" />
                  </div>
                </div>
              </div>
              <div className="flex flex-col justify-between gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
                <Button variant="ghost" size="sm" onClick={clearFilters} disabled={!hasFilters} className="justify-start text-slate-600 hover:text-pink-700 sm:justify-center">
                  <X className="mr-2 h-4 w-4" aria-hidden="true" /> Limpar filtros
                </Button>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={exportCsv} disabled={isLoading || audits.length === 0} className="border-emerald-200 text-emerald-700 hover:bg-emerald-50">
                    <FileDown className="mr-2 h-4 w-4" aria-hidden="true" /> Exportar CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={exportPdf} disabled={isLoading || exportingPdf || audits.length === 0} className="border-sky-200 text-sky-700 hover:bg-sky-50">
                    {exportingPdf ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <FileText className="mr-2 h-4 w-4" aria-hidden="true" />}
                    Exportar PDF
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-col gap-3 border-b border-slate-100 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle className="flex items-center gap-2 text-base text-slate-900">
                <ClipboardList className="h-4 w-4 text-pink-600" aria-hidden="true" />
                Histórico permanente
                <Badge variant="outline" className="ml-1 border-pink-200 text-pink-700">{audits.length}</Badge>
                {isFetching && <Loader2 className="h-4 w-4 animate-spin text-pink-600" aria-label="Atualizando resultados" />}
              </CardTitle>
              <span className="text-xs text-slate-500">Os filtros são aplicados automaticamente.</span>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-pink-600" aria-label="Carregando auditoria" /></div>
              ) : audits.length === 0 ? (
                <div className="p-12 text-center">
                  <Trash2 className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" />
                  <p className="mt-3 font-medium text-slate-700">Nenhum pedido excluído encontrado</p>
                  <p className="mt-1 text-sm text-slate-400">Ajuste os filtros ou aguarde novas exclusões.</p>
                </div>
              ) : (
                <div className="w-full overflow-visible">
                  <table className="w-full table-auto text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Data e hora</th>
                        <th className="px-4 py-3 font-semibold">ID do pedido</th>
                        <th className="px-4 py-3 font-semibold">Cliente</th>
                        <th className="px-4 py-3 font-semibold">Usuário que excluiu</th>
                        <th className="px-4 py-3 font-semibold">Motivo / justificativa</th>
                        <th className="px-4 py-3 font-semibold">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {audits.map((audit) => {
                        const restored = Boolean(audit.restoredAt);
                        const permanentlyDeleted = Boolean(audit.permanentlyDeletedAt);
                        const isSoftTrash = audit.recordType === "trash";
                        const canRestore = (isSoftTrash || Boolean(audit.snapshotJson)) && !restored;
                        return (
                          <tr key={audit.id} className="align-top hover:bg-slate-50">
                            <td className="whitespace-nowrap px-4 py-4 text-xs text-slate-600">{displayDate(audit.deletedAt)}</td>
                            <td className="px-4 py-4 font-mono text-xs font-semibold text-pink-700">{audit.orderNumber}</td>
                            <td className="whitespace-nowrap px-4 py-4 font-medium text-slate-800">{audit.clientName || "Cliente não informado"}</td>
                            <td className="whitespace-nowrap px-4 py-4 text-slate-700">{audit.deletedByAdminName || "Usuário não informado"}</td>
                            <td className="w-[35%] whitespace-normal px-4 py-4 text-slate-600">{audit.deletionReason}</td>
                            <td className="px-4 py-4">
                              <div className="flex flex-wrap gap-2">
                              {permanentlyDeleted ? (
                                <div className="space-y-1">
                                  <Badge className="bg-red-100 text-red-700 hover:bg-red-100">APAGADO DEFINITIVO</Badge>
                                  <p className="whitespace-nowrap text-[11px] text-slate-500">{displayDate(audit.permanentlyDeletedAt)}</p>
                                  <p className="text-[11px] text-slate-500">por {audit.permanentlyDeletedByAdminName || "administrador"}</p>
                                </div>
                              ) : <>
                                <Button size="sm" variant="outline" disabled={!audit.snapshotJson} title={audit.snapshotJson ? "Baixar snapshot JSON completo" : "Snapshot não disponível para a lixeira reversível"} onClick={() => downloadSnapshotJson(audit)} className="border-slate-200 text-slate-700 hover:bg-slate-50">
                                  <FileDown className="mr-2 h-4 w-4" aria-hidden="true" /> Baixar JSON
                                </Button>
                                {restored ? (
                                <div className="space-y-1">
                                  <Badge className="bg-emerald-100 text-emerald-700 hover:bg-emerald-100">Restaurado</Badge>
                                  <p className="whitespace-nowrap text-[11px] text-slate-500">{displayDate(audit.restoredAt)}</p>
                                  <p className="text-[11px] text-slate-500">por {audit.restoredByAdminName || "administrador"}</p>
                                </div>
                                ) : (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!canRestore || restoreAudit.isPending || restoreTrash.isPending}
                                  title={canRestore ? "Restaurar pedido e seus dados" : "Exclusão anterior ao snapshot restaurável"}
                                  onClick={() => isSoftTrash ? restoreTrash.mutate({ orderId: audit.orderId }) : restoreAudit.mutate({ auditId: audit.id })}
                                  className="border-amber-200 text-amber-700 hover:bg-amber-50"
                                >
                                  {(restoreAudit.isPending || restoreTrash.isPending) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />}
                                  {canRestore ? "Restaurar" : "Indisponível"}
                                </Button>
                                )}
                                <Button size="sm" variant="ghost" className="h-9 w-9 p-0 text-red-600 hover:bg-red-50 hover:text-red-700" title="Apagar registro definitivamente" aria-label={`Apagar registro ${audit.orderNumber} definitivamente`} onClick={() => setAuditToPermanentlyDelete(audit)}>
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                </Button>
                              </>}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <Link href="/admin/pedidos" className="font-medium text-pink-700 hover:underline">Voltar para Todos os Pedidos</Link>
            <span className="text-slate-400">|</span>
            <span className="inline-flex items-center gap-1 text-slate-500"><Download className="h-3.5 w-3.5" aria-hidden="true" /> Exportações respeitam os filtros ativos.</span>
          </div>
        </div>
      </div>
      <Dialog open={Boolean(auditToPermanentlyDelete)} onOpenChange={(open) => { if (!open && !permanentlyDeleteAudit.isPending) { setAuditToPermanentlyDelete(null); setDestructionPin(""); } }}>
        <DialogContent className="border-red-200 sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700"><Trash2 className="h-5 w-5" aria-hidden="true" />Excluir registro definitivamente</DialogTitle>
            <DialogDescription className="text-slate-600">O snapshot JSON do pedido <strong>{auditToPermanentlyDelete?.orderNumber}</strong> será apagado fisicamente. Esta ação não pode ser desfeita e o pedido não poderá ser restaurado.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-4">
            <label htmlFor="destruction-pin" className="text-sm font-semibold text-red-800">Digite seu PIN de 4 dígitos para confirmar</label>
            <Input id="destruction-pin" type="password" inputMode="numeric" maxLength={4} autoComplete="one-time-code" value={destructionPin} onChange={(event) => setDestructionPin(event.target.value.replace(/\D/g, "").slice(0, 4))} placeholder="••••" className="border-red-300 bg-white text-center text-lg tracking-[0.5em]" />
            <p className="text-xs text-red-700">Use o mesmo PIN individual configurado para a Expedição Mobile.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={permanentlyDeleteAudit.isPending} onClick={() => { setAuditToPermanentlyDelete(null); setDestructionPin(""); }}>Cancelar</Button>
            <Button variant="destructive" disabled={destructionPin.length !== 4 || permanentlyDeleteAudit.isPending || permanentlyDeleteTrash.isPending} onClick={() => { if (auditToPermanentlyDelete) { if (auditToPermanentlyDelete.recordType === "trash") permanentlyDeleteTrash.mutate({ orderId: auditToPermanentlyDelete.orderId, pin: destructionPin }); else permanentlyDeleteAudit.mutate({ auditId: auditToPermanentlyDelete.id, pin: destructionPin }); } }}>{permanentlyDeleteAudit.isPending || permanentlyDeleteTrash.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Apagando...</> : "Confirmar exclusão definitiva"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
