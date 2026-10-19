import type { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { writeVersionedFilter } from "@/lib/versioned-filter-url";

type FilterOption<T extends string> = { value: T; label: string; icon?: ReactNode };

type FilterBarProps<T extends string> = {
  filterKey: string;
  value: T;
  options: readonly FilterOption<T>[];
  onChange: (value: T) => void;
  defaultValue: T;
  className?: string;
  showClear?: boolean;
};

export default function FilterBar<T extends string>({ filterKey, value, options, onChange, defaultValue, className, showClear = true }: FilterBarProps<T>) {
  const select = (next: T) => {
    onChange(next);
    writeVersionedFilter(next === defaultValue ? null : next, filterKey);
  };
  return <div className={cn("flex flex-wrap items-center gap-2", className)} aria-label="Filtros da listagem">
    {options.map((option) => {
      const active = value === option.value;
      return <button key={option.value} type="button" onClick={() => select(option.value)} aria-pressed={active} className={cn("inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-neutral-100 px-3 py-2 text-xs font-medium text-neutral-700 transition-colors hover:border-pink-300 hover:bg-pink-50 hover:text-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300", active && "border-pink-600 bg-pink-600 text-white hover:bg-pink-600 hover:text-white")}>{option.icon}{option.label}</button>;
    })}
    {showClear && value !== defaultValue && <Button type="button" variant="ghost" size="sm" onClick={() => select(defaultValue)} className="h-9 text-pink-700 hover:bg-pink-50 hover:text-pink-800"><RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />Limpar filtros</Button>}
  </div>;
}
