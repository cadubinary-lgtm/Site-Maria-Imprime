import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PackageCheck, Truck } from "lucide-react";

type ExpeditionStatus = "pronto_retirada" | "em_transporte";

interface ExpeditionStatusConfirmationDialogProps {
  open: boolean;
  status: ExpeditionStatus | null;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

const STATUS_COPY: Record<ExpeditionStatus, { title: string; description: string; confirm: string; icon: typeof PackageCheck }> = {
  pronto_retirada: {
    title: "Confirmar pronto para retirada",
    description: "Confirme somente depois de conferir que o item está separado e liberado para retirada pelo cliente.",
    confirm: "Confirmar retirada",
    icon: PackageCheck,
  },
  em_transporte: {
    title: "Confirmar envio para transporte",
    description: "Confirme somente depois de entregar o item ao transporte responsável pelo pedido.",
    confirm: "Confirmar transporte",
    icon: Truck,
  },
};

export function ExpeditionStatusConfirmationDialog({ open, status, pending, onOpenChange, onConfirm }: ExpeditionStatusConfirmationDialogProps) {
  if (!status) return null;
  const copy = STATUS_COPY[status];
  const Icon = copy.icon;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description} Esta ação atualizará o status do item no sistema.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white"><Icon className="h-5 w-5" /></span>
          <span>Revise a operação antes de confirmar para evitar um avanço acidental.</span>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={pending}>Cancelar</Button>
          <Button type="button" className="bg-slate-900 text-white hover:bg-slate-800" disabled={pending} onClick={onConfirm}>{pending ? "Atualizando..." : copy.confirm}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export type { ExpeditionStatus };
