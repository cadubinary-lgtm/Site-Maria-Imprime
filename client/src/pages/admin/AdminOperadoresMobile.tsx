import { useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import AdminLayout from "@/components/AdminLayout";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { KeyRound, Loader2, Pencil, Plus, RefreshCw, Save, Smartphone, Trash2, UserRound, X } from "lucide-react";
import { toast } from "sonner";

type Sector = "Produção" | "Acabamento" | "Expedição";
const sectors: Sector[] = ["Produção", "Acabamento", "Expedição"];

type MobileOperator = { id: number; name: string; status: string; sector: Sector | null; hasPin: boolean };

export default function AdminOperadoresMobile() {
  const { adminUser } = useAdminAuth();
  const isSuperAdmin = adminUser?.role === "superadmin";
  const utils = trpc.useUtils();
  const operatorsQuery = trpc.expedition.listMobileOperators.useQuery();
  const operators = (operatorsQuery.data ?? []) as MobileOperator[];
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({ name: "", password: "", pin: "", sector: "Expedição" as Sector });
  const [pinDraft, setPinDraft] = useState<Record<number, string>>({});
  const [sectorDraft, setSectorDraft] = useState<Record<number, Sector>>({});
  const [editTarget, setEditTarget] = useState<MobileOperator | null>(null);
  const [editName, setEditName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<MobileOperator | null>(null);

  const invalidate = () => void utils.expedition.listMobileOperators.invalidate();
  const createOperator = trpc.adminAuth.createOperator.useMutation({
    onSuccess: () => {
      toast.success("Operador mobile criado e habilitado.");
      setCreateOpen(false);
      setCreateForm({ name: "", password: "", pin: "", sector: "Expedição" });
      invalidate();
    },
    onError: (error) => toast.error(error.message),
  });
  const updateOperator = trpc.adminAuth.updateOperator.useMutation({
    onSuccess: () => { toast.success("Nome atualizado."); setEditTarget(null); invalidate(); },
    onError: (error) => toast.error(error.message),
  });
  const saveMobileAccess = trpc.expedition.updateMobileOperator.useMutation({
    onSuccess: () => { toast.success("Setor e PIN salvos."); setPinDraft({}); invalidate(); },
    onError: (error) => toast.error(error.message),
  });
  const toggleStatus = trpc.adminAuth.toggleOperatorStatus.useMutation({
    onSuccess: () => { toast.success("Status atualizado."); invalidate(); },
    onError: (error) => toast.error(error.message),
  });
  const deleteOperator = trpc.adminAuth.deleteOperator.useMutation({
    onSuccess: () => { toast.success("Operador mobile excluído."); setDeleteTarget(null); invalidate(); },
    onError: (error) => toast.error(error.message),
  });

  const saveRow = (operator: MobileOperator) => {
    const pin = pinDraft[operator.id];
    if (pin && pin.length !== 4) { toast.error("O PIN precisa ter 4 dígitos."); return; }
    saveMobileAccess.mutate({ id: operator.id, sector: sectorDraft[operator.id] ?? operator.sector ?? "Expedição", ...(pin ? { pin } : {}) });
  };

  return (
    <AdminLayout>
      <main className="min-h-full bg-slate-50/70 p-5 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100 text-pink-700"><Smartphone className="h-6 w-6" /></div>
              <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-pink-600">Gestão de acessos</p><h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Operador Mobile</h1><p className="mt-2 text-sm text-slate-600">Contas que aparecem no QR Code e trabalham na Produção, Acabamento e Expedição.</p></div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => operatorsQuery.refetch()}><RefreshCw className="mr-2 h-4 w-4" />Atualizar</Button>
              {isSuperAdmin && <Button className="bg-pink-600 hover:bg-pink-700" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Novo Operador Mobile</Button>}
            </div>
          </header>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="flex flex-row items-center justify-between"><div><CardTitle className="flex items-center gap-2 text-lg"><UserRound className="h-5 w-5 text-pink-600" />Acessos Mobile</CardTitle><p className="mt-1 text-sm text-slate-500">Somente operadores de produção com PIN aparecem no seletor do QR Code.</p></div><span className="text-xs text-slate-500">{operators.filter((operator) => operator.hasPin && operator.status === "active").length} habilitado(s)</span></CardHeader>
            <CardContent className="p-0"><div className="overflow-x-auto"><table className="w-full min-w-[780px] text-left text-sm"><thead className="border-y bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Nome</th><th className="px-4 py-3">Setor</th><th className="px-4 py-3">PIN</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Ações</th></tr></thead><tbody>
              {operatorsQuery.isLoading ? <tr><td colSpan={5} className="px-4 py-12 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin text-pink-600" /></td></tr> : operators.map((operator) => <tr key={operator.id} className="border-b border-slate-100"><td className="px-4 py-3 font-semibold text-slate-900">{operator.name}</td><td className="px-4 py-3"><select aria-label={`Setor de ${operator.name}`} value={sectorDraft[operator.id] ?? operator.sector ?? "Expedição"} onChange={(event) => setSectorDraft((current) => ({ ...current, [operator.id]: event.target.value as Sector }))} className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm">{sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}</select></td><td className="px-4 py-3"><Input aria-label={`PIN de ${operator.name}`} className="h-9 w-28" inputMode="numeric" maxLength={4} placeholder={operator.hasPin ? "Definido" : "4 dígitos"} value={pinDraft[operator.id] ?? ""} onChange={(event) => setPinDraft((current) => ({ ...current, [operator.id]: event.target.value.replace(/\D/g, "").slice(0, 4) }))} /></td><td className="px-4 py-3"><span className={operator.status === "active" ? "text-emerald-700" : "text-slate-400"}>{operator.status === "active" ? "Ativo" : "Inativo"}</span></td><td className="px-4 py-3"><div className="flex justify-end gap-2"><Button variant="outline" size="sm" onClick={() => saveRow(operator)} disabled={saveMobileAccess.isPending}><Save className="mr-1.5 h-3.5 w-3.5" />Salvar</Button><Button variant="outline" size="sm" onClick={() => { setEditTarget(operator); setEditName(operator.name); }}><Pencil className="mr-1.5 h-3.5 w-3.5" />Editar</Button><Button variant="outline" size="sm" onClick={() => toggleStatus.mutate({ id: operator.id, status: operator.status === "active" ? "inactive" : "active" })}>{operator.status === "active" ? "Desativar" : "Ativar"}</Button><Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50" onClick={() => setDeleteTarget(operator)}><Trash2 className="mr-1.5 h-3.5 w-3.5" />Excluir</Button></div></td></tr>)}
              {!operatorsQuery.isLoading && !operators.length && <tr><td colSpan={5} className="px-4 py-12 text-center text-slate-500">Nenhum operador mobile cadastrado.</td></tr>}
            </tbody></table></div></CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-pink-100 bg-pink-50/50 p-4 text-sm text-slate-600"><span className="flex items-center gap-2"><KeyRound className="h-4 w-4 text-pink-600" />O mesmo operador e o mesmo histórico são usados pela Expedição Interna.</span><Link href="/admin/logistica/expedicao-interna" className="font-semibold text-pink-700 hover:underline">Ver histórico da Expedição →</Link></div>
        </div>
      </main>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}><DialogContent><DialogHeader><DialogTitle className="flex items-center gap-2 text-pink-700"><Plus className="h-5 w-5" />Novo Operador Mobile</DialogTitle></DialogHeader><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); createOperator.mutate({ name: createForm.name, password: createForm.password, pin: createForm.pin, role: "production", sector: createForm.sector }); }}><div><Label htmlFor="mobile-name">Nome completo</Label><Input id="mobile-name" required value={createForm.name} onChange={(event) => setCreateForm((current) => ({ ...current, name: event.target.value }))} placeholder="Ex.: Cadu Noaves" className="mt-1.5" /></div><div><Label htmlFor="mobile-password">Senha de acesso</Label><Input id="mobile-password" type="password" minLength={8} required value={createForm.password} onChange={(event) => setCreateForm((current) => ({ ...current, password: event.target.value }))} placeholder="Mínimo de 8 caracteres" className="mt-1.5" /></div><div><Label htmlFor="mobile-pin">PIN mobile</Label><Input id="mobile-pin" inputMode="numeric" maxLength={4} required value={createForm.pin} onChange={(event) => setCreateForm((current) => ({ ...current, pin: event.target.value.replace(/\D/g, "").slice(0, 4) }))} placeholder="0000" className="mt-1.5" /><p className="mt-1 text-xs text-slate-500">É o PIN usado para liberar o pedido no QR Code.</p></div><div><Label htmlFor="mobile-sector">Setor</Label><select id="mobile-sector" value={createForm.sector} onChange={(event) => setCreateForm((current) => ({ ...current, sector: event.target.value as Sector }))} className="mt-1.5 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm">{sectors.map((sector) => <option key={sector} value={sector}>{sector}</option>)}</select></div><DialogFooter><Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancelar</Button><Button type="submit" className="bg-pink-600 hover:bg-pink-700" disabled={createOperator.isPending || createForm.pin.length !== 4}>{createOperator.isPending ? "Criando..." : "Criar operador"}</Button></DialogFooter></form></DialogContent></Dialog>
      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}><DialogContent><DialogHeader><DialogTitle>Editar Operador Mobile</DialogTitle></DialogHeader><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (editTarget) updateOperator.mutate({ id: editTarget.id, name: editName, role: "production" }); }}><div><Label htmlFor="mobile-edit-name">Nome completo</Label><Input id="mobile-edit-name" required value={editName} onChange={(event) => setEditName(event.target.value)} className="mt-1.5" /></div><DialogFooter><Button type="button" variant="outline" onClick={() => setEditTarget(null)}>Cancelar</Button><Button type="submit" className="bg-pink-600 hover:bg-pink-700" disabled={updateOperator.isPending}>Salvar</Button></DialogFooter></form></DialogContent></Dialog>
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Excluir operador mobile?</AlertDialogTitle><AlertDialogDescription>O acesso de {deleteTarget?.name} será removido e deixará de aparecer no QR Code.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={() => deleteTarget && deleteOperator.mutate({ id: deleteTarget.id })}>Excluir</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
    </AdminLayout>
  );
}
