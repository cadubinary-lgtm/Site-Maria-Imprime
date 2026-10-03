import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { trpc } from "@/lib/trpc";
import { openConsolidatedThermalLabelsPdf, type ExpeditionItem } from "@/lib/expeditionLabel";

type BulkThermalLabelsButtonProps = {
  items: ExpeditionItem[];
};

export function BulkThermalLabelsButton({ items }: BulkThermalLabelsButtonProps) {
  const [isPrinting, setIsPrinting] = useState(false);
  const isReprint = items.length > 0 && items.every((item) => Boolean(item.etiquetaImpressa));
  const utils = trpc.useUtils();
  const markLabelsPrinted = trpc.expedition.markLabelsPrinted.useMutation({
    onSuccess: async () => {
      await utils.expedition.listReadyItems.invalidate();
    },
  });

  const handlePrint = async () => {
    if (items.length === 0) {
      toast.error("Selecione ao menos um produto para imprimir as etiquetas.");
      return;
    }

    setIsPrinting(true);
    try {
      const trackingUrls = new Map<number, string>();
      for (const item of items) {
        const result = await utils.expedition.getSecureTrackingLink.fetch({ orderItemId: item.orderItemId, origin: window.location.origin });
        if (!result?.url) throw new Error("Não foi possível gerar um dos links seguros das etiquetas.");
        trackingUrls.set(item.orderItemId, result.url);
      }
      await openConsolidatedThermalLabelsPdf(items, (item) => trackingUrls.get(item.orderItemId) ?? "");
      const result = await markLabelsPrinted.mutateAsync({ orderItemIds: items.map((item) => item.orderItemId) });
      toast.success(isReprint
        ? `${result.printedCount} etiqueta${result.printedCount !== 1 ? "s" : ""} reimpressa${result.printedCount !== 1 ? "s" : ""} em um único PDF.`
        : `${result.printedCount} etiqueta${result.printedCount !== 1 ? "s" : ""} reunida${result.printedCount !== 1 ? "s" : ""} em um único PDF.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível gerar as etiquetas selecionadas.");
    } finally {
      setIsPrinting(false);
    }
  };

  return (
    <Button
      type="button"
      size="sm"
      className="h-9 gap-2"
      onClick={handlePrint}
      disabled={items.length === 0 || isPrinting || markLabelsPrinted.isPending}
      aria-label={`${isReprint ? "Reimprimir" : "Imprimir"} ${items.length} etiqueta${items.length !== 1 ? "s" : ""} selecionada${items.length !== 1 ? "s" : ""}`}
    >
      {isPrinting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Printer className="h-4 w-4" aria-hidden="true" />}
      {isReprint ? "Reimprimir Etiquetas Selecionadas" : "Imprimir Etiquetas Selecionadas"}{items.length > 0 ? ` (${items.length})` : ""}
    </Button>
  );
}
