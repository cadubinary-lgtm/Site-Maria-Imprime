import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GlobalCardSurchargeFieldProps = {
  id: string;
  className?: string;
  compact?: boolean;
};

/**
 * Único editor da taxa percentual global de cartão.
 * A alteração é aplicada aos preços de cartão de todos os produtos, sem criar
 * uma taxa diferente por item.
 */
export function GlobalCardSurchargeField({
  id,
  className = "",
  compact = false,
}: GlobalCardSurchargeFieldProps) {
  const utils = trpc.useUtils();
  const { data: cardPricing, isLoading } = trpc.cardPricing.getAdmin.useQuery();
  const [percentage, setPercentage] = useState("");
  const updateCardPricingMutation = trpc.cardPricing.update.useMutation();

  useEffect(() => {
    if (cardPricing) {
      setPercentage(String(cardPricing.cardFeePercentage ?? 0).replace(".", ","));
    }
  }, [cardPricing]);

  const handleSave = async () => {
    const value = Number(percentage.replace(",", "."));
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      toast.error("Informe um acréscimo entre 0% e 100%.");
      return;
    }

    try {
      await updateCardPricingMutation.mutateAsync({ cardFeePercentage: value });
      await Promise.all([
        utils.cardPricing.getAdmin.invalidate(),
        utils.cardPricing.getPublic.invalidate(),
      ]);
      toast.success("Acréscimo do cartão atualizado", {
        description: `${value.toLocaleString("pt-BR", { maximumFractionDigits: 3 })}% será aplicado sobre o Pix ou o preço de revenda.`,
      });
    } catch {
      toast.error("Não foi possível salvar o acréscimo do cartão.");
    }
  };

  return (
    <div className={`rounded-md border border-pink-100 bg-pink-50/60 px-3 py-2 ${className}`}>
      <Label htmlFor={id} className="text-sm font-semibold text-gray-900">
        Acréscimo Cartão (%)
      </Label>
      <div className="mt-1 flex items-center gap-2">
        <Input
          id={id}
          type="text"
          inputMode="decimal"
          value={percentage}
          onChange={(event) => setPercentage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void handleSave();
            }
          }}
          disabled={isLoading || updateCardPricingMutation.isPending}
          placeholder="0,00"
          aria-label="Acréscimo global do cartão em porcentagem"
          className="h-8 min-w-0 bg-white"
        />
        <Button
          type="button"
          size="sm"
          className="h-8 shrink-0 bg-pink-600 hover:bg-pink-700"
          onClick={() => void handleSave()}
          disabled={isLoading || updateCardPricingMutation.isPending}
        >
          {updateCardPricingMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : compact ? "Salvar" : "Salvar acréscimo"}
        </Button>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-gray-600">
        Aplicado sobre o preço Pix ou de revenda.
      </p>
    </div>
  );
}
