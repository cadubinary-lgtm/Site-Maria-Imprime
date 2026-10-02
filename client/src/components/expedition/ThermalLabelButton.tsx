import { useState } from "react";
import { Printer, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { openThermalLabelPdf, type ExpeditionItem } from "@/lib/expeditionLabel";

type ThermalLabelButtonProps = {
  item: ExpeditionItem;
  className?: string;
  compact?: boolean;
};

export function ThermalLabelButton({ item, className, compact = false }: ThermalLabelButtonProps) {
  const [isPrinting, setIsPrinting] = useState(false);
  const isReprint = Boolean(item.etiquetaImpressa);
  const utils = trpc.useUtils();
  const markLabelPrinted = trpc.expedition.markLabelPrinted.useMutation({
    onSuccess: async () => {
      await utils.expedition.listReadyItems.invalidate();
      await utils.expedition.getTrackingItem.invalidate({ orderItemId: item.orderItemId });
    },
  });

  const handlePrint = async () => {
    setIsPrinting(true);
    try {
      const trackingUrl = `${window.location.origin}/expedicao/rastreio/${item.orderItemId}`;
      await openThermalLabelPdf(item, trackingUrl);
      await markLabelPrinted.mutateAsync({ orderItemId: item.orderItemId });
      toast.success(isReprint ? "Etiqueta térmica reaberta em PDF." : "Etiqueta térmica aberta em PDF.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar a etiqueta.");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className={className ?? "h-8 gap-1.5 text-xs"}
      onClick={handlePrint}
      disabled={isPrinting || markLabelPrinted.isPending}
      aria-label={`${isReprint ? "Reimprimir" : "Imprimir"} etiqueta do produto ${item.productName ?? item.orderItemId}`}
    >
      {isPrinting ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Printer className="h-3.5 w-3.5" aria-hidden="true" />}
      {compact ? (isReprint ? "Reimprimir" : "Etiqueta") : (isReprint ? "Reimprimir Etiqueta" : "Imprimir Etiqueta")}
    </Button>
  );
}
