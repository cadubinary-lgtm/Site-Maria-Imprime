import { useEffect, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GlobalCardSurchargeFieldProps = {
  id: string;
  className?: string;
  initialPercentage?: number;
};

/**
 * Único editor da taxa percentual global de cartão.
 * A alteração é aplicada aos preços de cartão de todos os produtos, sem criar
 * uma taxa diferente por item.
 */
export function GlobalCardSurchargeField({
  id,
  className = "",
  initialPercentage,
}: GlobalCardSurchargeFieldProps) {
  const utils = trpc.useUtils();
  const { data: cardPricing, isLoading } = trpc.cardPricing.getAdmin.useQuery();
  const [percentage, setPercentage] = useState("");
  const updateCardPricingMutation = trpc.cardPricing.update.useMutation();

  useEffect(() => {
    if (initialPercentage !== undefined) {
      setPercentage(String(initialPercentage).replace(".", ","));
      return;
    }
    if (cardPricing) {
      setPercentage(String(cardPricing.cardFeePercentage ?? 0).replace(".", ","));
    }
  }, [cardPricing, initialPercentage]);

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
    } catch {
      toast.error("Não foi possível salvar o acréscimo do cartão.");
    }
  };

  return (
    <div className={className}>
      <Label htmlFor={id}>Acréscimo Cartão (%)</Label>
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
        aria-label="Acréscimo global do cartão em porcentagem"
        className="bg-white"
      />
    </div>
  );
}
