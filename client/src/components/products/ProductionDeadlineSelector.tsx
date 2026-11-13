import React from "react";

export interface ProductionDeadlineOption {
  id: number;
  name: string;
  daysToDeliver: number;
  pricePerM2: number | string;
  isActive?: boolean;
}

interface ProductionDeadlineSelectorProps {
  options: ProductionDeadlineOption[];
  selectedId: number | string | null | undefined;
  onChange: (optionId: number) => void;
  calculationType?: string | null;
  name?: string;
  compact?: boolean;
  title?: string;
}

function formatPrice(value: number | string) {
  return Number(value || 0).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function ProductionDeadlineSelector({
  options,
  selectedId,
  onChange,
  calculationType,
  name = "production-deadline",
  compact = false,
  title = "Prazo de Produção",
}: ProductionDeadlineSelectorProps) {
  const activeOptions = options.filter((option) => option.isActive !== false);
  if (activeOptions.length === 0) return null;

  const priceSuffix = calculationType === "m2" ? "/m²" : calculationType === "metro_linear" ? "/m" : "";

  return (
    <div className={compact ? "col-span-2 space-y-1.5" : "space-y-4 bg-green-50 p-4 rounded-lg"}>
      <h3 className={compact ? "text-xs text-gray-500 font-medium" : "font-semibold text-lg"}>{title}</h3>
      <div className={compact ? "grid grid-cols-1 gap-2 sm:grid-cols-3" : "space-y-3"}>
        {activeOptions.map((option) => {
          const isSelected = String(selectedId ?? "") === String(option.id);
          const surcharge = Number(option.pricePerM2) || 0;
          return (
            <label
              key={option.id}
              className={compact
                ? `flex items-center gap-2 rounded-md border px-2.5 py-2 text-sm cursor-pointer transition ${isSelected ? "border-pink-400 bg-pink-50" : "border-gray-200 bg-white hover:border-pink-300"}`
                : "flex items-center p-3 border border-green-200 rounded-lg cursor-pointer hover:bg-green-100 transition"}
            >
              <input
                type="radio"
                name={name}
                value={option.id}
                checked={isSelected}
                onChange={() => onChange(option.id)}
                className={compact ? "h-3.5 w-3.5 text-pink-600" : "w-4 h-4 text-green-600"}
              />
              <div className="ml-1 flex-1 min-w-0">
                <p className={`font-semibold ${compact ? "truncate text-gray-800" : ""}`}>{option.name}</p>
                <p className="text-xs text-gray-500">
                  {option.daysToDeliver === 0 ? "Mesmo dia" : option.daysToDeliver === 1 ? "24 horas" : `${option.daysToDeliver} dias úteis`}
                </p>
              </div>
              {surcharge > 0 && (
                <span className="shrink-0 font-semibold text-green-600 text-xs">
                  +R$ {formatPrice(surcharge)}{priceSuffix}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </div>
  );
}
