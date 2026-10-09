import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type ProductPriceTierDraft = {
  minQuantity: string;
  maxQuantity: string;
  unitPrice: string;
};

export type ProductPriceTierValue = {
  minQuantity: number;
  maxQuantity: number | null;
  unitPrice: number;
};

export const emptyProductPriceTier = (): ProductPriceTierDraft => ({
  minQuantity: "",
  maxQuantity: "",
  unitPrice: "",
});

export function draftTiersToPayload(tiers: ProductPriceTierDraft[]): ProductPriceTierValue[] {
  return tiers
    .map((tier) => ({
      minQuantity: Number(tier.minQuantity),
      maxQuantity: tier.maxQuantity.trim() ? Number(tier.maxQuantity) : null,
      unitPrice: Number(tier.unitPrice.replace(",", ".")),
    }))
    .filter((tier) => Number.isInteger(tier.minQuantity) && tier.minQuantity > 0 && (tier.maxQuantity === null || (Number.isInteger(tier.maxQuantity) && tier.maxQuantity > 0)) && Number.isFinite(tier.unitPrice) && tier.unitPrice >= 0);
}

export function apiTiersToDraft(tiers: Array<{ minQuantity: unknown; maxQuantity: unknown; unitPrice: unknown }> | undefined): ProductPriceTierDraft[] {
  return (tiers ?? []).map((tier) => ({
    minQuantity: String(tier.minQuantity ?? ""),
    maxQuantity: tier.maxQuantity == null ? "" : String(tier.maxQuantity),
    unitPrice: String(tier.unitPrice ?? "").replace(".", ","),
  }));
}

type Props = {
  tiers: ProductPriceTierDraft[];
  onChange: (tiers: ProductPriceTierDraft[]) => void;
  disabled?: boolean;
};

export function ProductPriceTiersEditor({ tiers, onChange, disabled = false }: Props) {
  const updateTier = (index: number, field: keyof ProductPriceTierDraft, value: string) => {
    onChange(tiers.map((tier, tierIndex) => tierIndex === index ? { ...tier, [field]: value } : tier));
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4" aria-labelledby="price-tiers-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="price-tiers-title" className="text-sm font-semibold text-slate-900">Tabela de Preços Regressivos por Faixa</h3>
          <p className="mt-1 text-xs text-slate-500">Aplicada somente quando o Tipo de Cobrança for Unidade. Deixe a quantidade máxima vazia para a última faixa.</p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => onChange([...tiers, emptyProductPriceTier()])}>
          <Plus className="mr-1.5 h-4 w-4" /> Adicionar Nova Faixa
        </Button>
      </div>
      {tiers.length === 0 ? (
        <p className="rounded-lg border border-dashed border-slate-300 bg-white px-3 py-4 text-center text-xs text-slate-500">Nenhuma faixa cadastrada. O preço atual do produto continuará sendo usado.</p>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-[1fr_1fr_1fr_auto] gap-2 px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <span>Quantidade mínima</span><span>Quantidade máxima</span><span>Preço unitário (R$)</span><span className="sr-only">Ação</span>
          </div>
          {tiers.map((tier, index) => (
            <div key={index} className="grid grid-cols-[1fr_1fr_1fr_auto] items-center gap-2 rounded-lg bg-white p-2 shadow-sm">
              <Input type="number" min="1" step="1" placeholder="100" value={tier.minQuantity} disabled={disabled} onChange={(event) => updateTier(index, "minQuantity", event.target.value)} aria-label={`Quantidade mínima da faixa ${index + 1}`} />
              <Input type="number" min="1" step="1" placeholder="499" value={tier.maxQuantity} disabled={disabled} onChange={(event) => updateTier(index, "maxQuantity", event.target.value)} aria-label={`Quantidade máxima da faixa ${index + 1}`} />
              <Input type="text" inputMode="decimal" placeholder="0,50" value={tier.unitPrice} disabled={disabled} onChange={(event) => updateTier(index, "unitPrice", event.target.value)} aria-label={`Preço unitário da faixa ${index + 1}`} />
              <Button type="button" variant="ghost" size="icon" disabled={disabled} className="text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => onChange(tiers.filter((_, tierIndex) => tierIndex !== index))} aria-label={`Remover faixa ${index + 1}`} title="Remover faixa">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
