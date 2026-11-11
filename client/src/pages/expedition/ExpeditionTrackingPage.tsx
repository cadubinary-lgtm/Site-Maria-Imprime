import { useState } from "react";
import { useLocation, useRoute } from "wouter";
import { CheckCircle2, ChevronLeft, CircleCheckBig, KeyRound, Loader2, PackageCheck, ShieldAlert, Truck } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DeliveryConfirmationDialog, type DeliveryProtocol } from "@/components/orders/DeliveryConfirmationDialog";
import { ExpeditionStatusConfirmationDialog, type ExpeditionStatus } from "@/components/orders/ExpeditionStatusConfirmationDialog";
import { getExpeditionSpecifications } from "@/lib/expeditionLabel";

const STATUS_LABELS: Record<string, string> = { aguardando_expedicao: "Aguardando expedição", pronto_retirada: "Pronto para retirada", em_transporte: "Em transporte", entregue: "Entregue" };
const INACTIVE_MESSAGE = "Este QR Code não está mais ativo porque este item já avançou na expedição ou o pedido foi cancelado.";
const EXPIRED_MESSAGE = "❌ Este QR Code expirou pelo tempo limite de armazenamento na expedição. Solicite uma nova etiqueta ao administrador.";

export default function ExpeditionTrackingPage() {
  const [, params] = useRoute("/expedicao/rastreio/:id");
  const [, navigate] = useLocation();
  const itemId = Number(params?.id);
  const token = typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("token") || "";
  const [operatorId, setOperatorId] = useState("");
  const [pin, setPin] = useState("");
  const [pinUnlocked, setPinUnlocked] = useState(false);
  const [deliveryDialogOpen, setDeliveryDialogOpen] = useState(false);
  const [statusConfirmation, setStatusConfirmation] = useState<ExpeditionStatus | null>(null);
  const utils = trpc.useUtils();
  const isValidId = Number.isInteger(itemId) && itemId > 0;
  const hasToken = token.length > 0;
  const itemQuery = trpc.expedition.getSecureTrackingItem.useQuery({ orderItemId: itemId, token }, { enabled: isValidId && hasToken, retry: false });
  const operatorsQuery = trpc.expedition.getMobileOperators.useQuery({ orderItemId: itemId, token }, { enabled: isValidId && hasToken, retry: false });
  const verifyPin = trpc.expedition.verifyTrackingPin.useMutation({ onSuccess: () => { setPinUnlocked(true); toast.success("Acesso liberado para o operador."); }, onError: (error) => { setPin(""); toast.error(error.message || "PIN incorreto."); } });
  const updateStatus = trpc.expedition.updateTrackingStatus.useMutation({ onSuccess: async (result) => { setDeliveryDialogOpen(false); toast.success(`Expedição atualizada: ${STATUS_LABELS[result.status]}.`); await Promise.all([utils.expedition.getSecureTrackingItem.invalidate({ orderItemId: itemId, token }), utils.expedition.listReadyItems.invalidate(), utils.checkout.getAllOrders.invalidate(), utils.admin.getAllOrders.invalidate()]); }, onError: (error) => toast.error(error.message || "Não foi possível atualizar a expedição.") });

  if (!isValidId || !hasToken) return <FailureScreen title="QR Code inválido" description="Esta etiqueta não possui um link seguro de expedição válido." />;
  if (itemQuery.isLoading) return <LoadingScreen />;
  if (itemQuery.isError || !itemQuery.data) return <FailureScreen title={itemQuery.error?.message?.includes("expirou") ? "QR Code expirado" : "QR Code não autorizado"} description={itemQuery.error?.message || "Este link de expedição não é válido."} blocked={Boolean(itemQuery.error?.message?.includes("expirou"))} />;
  const item = itemQuery.data;
  if (item.isBlocked) return <FailureScreen title="QR Code inativo" description={INACTIVE_MESSAGE} blocked />;
  const status = item.expeditionStatus || "aguardando_expedicao";
  const specs = getExpeditionSpecifications(item);
  const isDelivered = status === "entregue";
  const selectedOperator = operatorsQuery.data?.find((operator) => String(operator.id) === operatorId);
  const submitPin = () => { if (operatorId && pin.length === 4) verifyPin.mutate({ orderItemId: item.orderItemId, operatorId: Number(operatorId), token, pin }); };
  const changeStatus = (nextStatus: "pronto_retirada" | "em_transporte" | "entregue") => {
    if (nextStatus === "entregue") {
      setDeliveryDialogOpen(true);
      return;
    }
    setStatusConfirmation(nextStatus);
  };
  const confirmStatusChange = () => {
    if (!statusConfirmation) return;
    const nextStatus = statusConfirmation;
    setStatusConfirmation(null);
    updateStatus.mutate({ orderItemId: item.orderItemId, status: nextStatus, operatorId: Number(operatorId), token, pin });
  };
  const confirmDelivery = (deliveryProtocol: DeliveryProtocol) => {
    updateStatus.mutate({ orderItemId: item.orderItemId, status: "entregue", operatorId: Number(operatorId), token, pin, deliveryProtocol });
  };

  if (!pinUnlocked) return <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-5"><section className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl"><header className="bg-slate-950 px-5 py-5 text-white"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Maria Imprime</p><h1 className="mt-1 text-xl font-bold">Acesso à expedição</h1><p className="mt-1 text-sm text-slate-300">Pedido #{item.orderNumber}</p></header><div className="space-y-5 p-6"><div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-pink-50 text-pink-600"><KeyRound className="h-7 w-7" /></div><div className="text-center"><h2 className="text-lg font-bold text-slate-900">Identifique o operador</h2><p className="mt-1 text-sm text-slate-500">Selecione seu nome e informe seu PIN individual de 4 dígitos.</p></div><select aria-label="Operador da expedição" value={operatorId} onChange={(event) => setOperatorId(event.target.value)} className="h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium outline-none focus:border-pink-500"><option value="">Selecionar operador</option>{(operatorsQuery.data || []).map((operator) => <option key={operator.id} value={operator.id}>{operator.name} — {operator.sector}</option>)}</select>{selectedOperator && <p className="text-center text-xs text-slate-500">Setor autorizado: <strong>{selectedOperator.sector}</strong></p>}<input aria-label="PIN individual de 4 dígitos" inputMode="numeric" type="password" autoComplete="one-time-code" maxLength={4} value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))} onKeyDown={(event) => { if (event.key === "Enter") submitPin(); }} className="h-14 w-full rounded-xl border border-slate-300 text-center text-2xl font-bold tracking-[0.6em] outline-none focus:border-pink-500 focus:ring-2 focus:ring-pink-100" placeholder="••••" /><Button className="h-12 w-full bg-pink-600 text-base hover:bg-pink-700" disabled={!operatorId || pin.length !== 4 || verifyPin.isPending} onClick={submitPin}>{verifyPin.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <KeyRound className="mr-2 h-5 w-5" />}Liberar expedição</Button></div></section></main>;

  return <><main className="min-h-screen bg-slate-100 px-4 py-5 sm:px-6"><section className="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl"><header className="bg-slate-950 px-5 py-5 text-white"><div className="flex items-center gap-3"><div className="rounded-2xl bg-white/10 p-2.5"><PackageCheck className="h-6 w-6" /></div><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Maria Imprime</p><h1 className="text-xl font-bold">Conferência de expedição</h1><p className="text-xs text-slate-300">Operador: {selectedOperator?.name}</p></div></div></header><div className="space-y-5 p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pedido</p><p className="mt-1 text-lg font-bold text-slate-950">#{item.orderNumber}</p></div><Badge className={isDelivered ? "bg-emerald-100 text-emerald-800" : "bg-sky-100 text-sky-800"}>{STATUS_LABELS[status]}</Badge></div><div className="rounded-2xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Cliente</p><p className="mt-1 font-semibold text-slate-950">{item.deliveryFullName || item.guestName || "Cliente não informado"}</p>{item.deliveryPhone && <p className="mt-1 text-sm text-slate-600">{item.deliveryPhone}</p>}</div><div className="rounded-2xl border border-slate-200 p-4"><p className="text-xs font-medium uppercase tracking-wide text-slate-500">Produto para conferência</p><p className="mt-1 text-lg font-bold text-slate-950">{item.productName || "Produto personalizado"}</p><dl className="mt-4 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-slate-500">Medidas</dt><dd className="font-medium">{specs.measure}</dd></div><div><dt className="text-slate-500">Quantidade</dt><dd className="font-medium">{item.quantity}</dd></div><div><dt className="text-slate-500">Material</dt><dd className="font-medium">{specs.material}</dd></div><div><dt className="text-slate-500">Acabamento</dt><dd className="font-medium">{specs.finish}</dd></div></dl></div><div className="space-y-3"><p className="text-sm font-semibold text-slate-900">Confirmar próximo passo</p><Button className="h-14 w-full justify-start gap-3 bg-slate-900 text-left text-base" disabled={updateStatus.isPending || isDelivered} onClick={() => changeStatus("pronto_retirada")}><PackageCheck className="h-5 w-5" />Pronto para Retirada</Button><Button className="h-14 w-full justify-start gap-3 bg-sky-700 text-left text-base" disabled={updateStatus.isPending || isDelivered} onClick={() => changeStatus("em_transporte")}><Truck className="h-5 w-5" />Em Transporte</Button><Button className="h-14 w-full justify-start gap-3 bg-emerald-700 text-left text-base" disabled={updateStatus.isPending || isDelivered} onClick={() => changeStatus("entregue")}>{updateStatus.isPending ? <Loader2 className="h-5 w-5 animate-spin" /> : <CircleCheckBig className="h-5 w-5" />}Entregue</Button></div><button type="button" onClick={() => navigate("/admin/status-producao?status=acabamento_finalizado")} className="flex w-full items-center justify-center gap-1 pt-1 text-sm font-medium text-slate-600"><ChevronLeft className="h-4 w-4" />Voltar para Acabamento Finalizado</button></div></section></main><ExpeditionStatusConfirmationDialog open={statusConfirmation !== null} status={statusConfirmation} pending={updateStatus.isPending} onOpenChange={(open) => { if (!open) setStatusConfirmation(null); }} onConfirm={confirmStatusChange} /><DeliveryConfirmationDialog open={deliveryDialogOpen} orderLabel={item.orderNumber} pending={updateStatus.isPending} onOpenChange={setDeliveryDialogOpen} onConfirm={confirmDelivery} /></>;
}
function LoadingScreen() { return <main className="flex min-h-screen items-center justify-center bg-slate-950"><Loader2 className="h-9 w-9 animate-spin text-white" aria-label="Carregando expedição" /></main>; }
function FailureScreen({ title, description, blocked = false }: { title: string; description: string; blocked?: boolean }) { return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-5"><section className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">{blocked ? <ShieldAlert className="mx-auto h-10 w-10 text-red-500" /> : <CheckCircle2 className="mx-auto h-10 w-10 text-slate-300" />}<h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1><p className="mt-2 text-sm leading-6 text-slate-600">{description}</p></section></main>; }
