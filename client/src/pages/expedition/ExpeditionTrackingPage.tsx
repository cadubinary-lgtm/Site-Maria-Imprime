import { useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { CheckCircle2, ChevronLeft, CircleCheckBig, Loader2, PackageCheck, Truck } from "lucide-react";
import { toast } from "sonner";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { getExpeditionSpecifications } from "@/lib/expeditionLabel";

const STATUS_LABELS: Record<string, string> = {
  aguardando_expedicao: "Aguardando expedição",
  pronto_retirada: "Pronto para retirada",
  em_transporte: "Em transporte",
  entregue: "Entregue",
};

export default function ExpeditionTrackingPage() {
  const [, params] = useRoute("/expedicao/rastreio/:id");
  const [, navigate] = useLocation();
  const { adminUser, isLoading: isAuthLoading } = useAdminAuth();
  const itemId = Number(params?.id);
  const utils = trpc.useUtils();
  const isValidId = Number.isInteger(itemId) && itemId > 0;
  const canAccess = Boolean(adminUser && adminUser.role !== "seller");

  const itemQuery = trpc.expedition.getTrackingItem.useQuery(
    { orderItemId: itemId },
    { enabled: canAccess && isValidId, retry: false },
  );

  const updateStatus = trpc.expedition.updateTrackingStatus.useMutation({
    onSuccess: async (result) => {
      toast.success(`Expedição atualizada: ${STATUS_LABELS[result.status]}.`);
      await Promise.all([
        utils.expedition.getTrackingItem.invalidate({ orderItemId: itemId }),
        utils.expedition.listReadyItems.invalidate(),
        utils.checkout.getAllOrders.invalidate(),
        utils.admin.getAllOrders.invalidate(),
      ]);
    },
    onError: (error) => toast.error(error.message || "Não foi possível atualizar a expedição."),
  });

  useEffect(() => {
    if (!isAuthLoading && !adminUser) {
      navigate(`/admin/login?retorno=${encodeURIComponent(`/expedicao/rastreio/${itemId}`)}`);
    }
  }, [adminUser, isAuthLoading, itemId, navigate]);

  if (isAuthLoading || (!adminUser && typeof window !== "undefined")) {
    return <LoadingScreen />;
  }

  if (!canAccess) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-5">
        <section className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl">
          <h1 className="text-xl font-bold text-slate-900">Acesso restrito</h1>
          <p className="mt-2 text-sm text-slate-600">A expedição é acessível somente para administradores e operadores de produção.</p>
          <Button className="mt-5 w-full" onClick={() => navigate("/admin")}>Voltar ao painel</Button>
        </section>
      </main>
    );
  }

  if (!isValidId) {
    return <FailureScreen title="Etiqueta inválida" description="O código desta etiqueta não contém um item de expedição válido." />;
  }

  if (itemQuery.isLoading) return <LoadingScreen />;
  if (itemQuery.isError || !itemQuery.data) {
    return <FailureScreen title="Item não encontrado" description={itemQuery.error?.message || "Esta etiqueta não está mais disponível para expedição."} />;
  }

  const item = itemQuery.data;
  const specs = getExpeditionSpecifications(item);
  const status = item.expeditionStatus || "aguardando_expedicao";
  const isDelivered = status === "entregue";

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-5 sm:px-6">
      <section className="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <header className="bg-slate-950 px-5 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 p-2.5"><PackageCheck className="h-6 w-6" aria-hidden="true" /></div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-300">Maria Imprime</p>
              <h1 className="text-xl font-bold">Conferência de expedição</h1>
            </div>
          </div>
        </header>

        <div className="space-y-5 p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Pedido</p>
              <p className="mt-1 text-lg font-bold text-slate-950">#{item.orderNumber}</p>
            </div>
            <Badge className={isDelivered ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-100" : "bg-sky-100 text-sky-800 hover:bg-sky-100"}>{STATUS_LABELS[status]}</Badge>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Cliente</p>
            <p className="mt-1 font-semibold text-slate-950">{item.deliveryFullName || item.guestName || "Cliente não informado"}</p>
            {item.deliveryPhone && <p className="mt-1 text-sm text-slate-600">{item.deliveryPhone}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Produto para conferência</p>
            <p className="mt-1 text-lg font-bold text-slate-950">{item.productName || "Produto personalizado"}</p>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div><dt className="text-slate-500">Medidas</dt><dd className="mt-0.5 font-medium text-slate-900">{specs.measure}</dd></div>
              <div><dt className="text-slate-500">Quantidade</dt><dd className="mt-0.5 font-medium text-slate-900">{item.quantity}</dd></div>
              <div><dt className="text-slate-500">Material</dt><dd className="mt-0.5 font-medium text-slate-900">{specs.material}</dd></div>
              <div><dt className="text-slate-500">Acabamento</dt><dd className="mt-0.5 font-medium text-slate-900">{specs.finish}</dd></div>
            </dl>
            {specs.details && <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-600">{specs.details}</p>}
          </div>

          <div className="space-y-3" aria-label="Atualizar expedição">
            <p className="text-sm font-semibold text-slate-900">Confirmar próximo passo</p>
            <Button className="h-14 w-full justify-start gap-3 bg-slate-900 text-left text-base hover:bg-slate-800" disabled={updateStatus.isPending || isDelivered} onClick={() => updateStatus.mutate({ orderItemId: item.orderItemId, status: "pronto_retirada" })}>
              <PackageCheck className="h-5 w-5" aria-hidden="true" /> Pronto para Retirada
            </Button>
            <Button className="h-14 w-full justify-start gap-3 bg-sky-700 text-left text-base hover:bg-sky-800" disabled={updateStatus.isPending || isDelivered} onClick={() => updateStatus.mutate({ orderItemId: item.orderItemId, status: "em_transporte" })}>
              <Truck className="h-5 w-5" aria-hidden="true" /> Em Transporte
            </Button>
            <Button className="h-14 w-full justify-start gap-3 bg-emerald-700 text-left text-base hover:bg-emerald-800" disabled={updateStatus.isPending || isDelivered} onClick={() => updateStatus.mutate({ orderItemId: item.orderItemId, status: "entregue" })}>
              {updateStatus.isPending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <CircleCheckBig className="h-5 w-5" aria-hidden="true" />} Entregue
            </Button>
          </div>

          <button type="button" onClick={() => navigate("/admin/status-producao?status=acabamento_finalizado")} className="flex w-full items-center justify-center gap-1 pt-1 text-sm font-medium text-slate-600 hover:text-slate-950">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Voltar para Acabamento Finalizado
          </button>
        </div>
      </section>
    </main>
  );
}

function LoadingScreen() {
  return <main className="flex min-h-screen items-center justify-center bg-slate-950"><Loader2 className="h-9 w-9 animate-spin text-white" aria-label="Carregando expedição" /></main>;
}

function FailureScreen({ title, description }: { title: string; description: string }) {
  return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-5"><section className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"><CheckCircle2 className="mx-auto h-10 w-10 text-slate-300" aria-hidden="true" /><h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1><p className="mt-2 text-sm text-slate-600">{description}</p></section></main>;
}
