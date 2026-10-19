import type { ReactNode } from "react";
import { AlertCircle, Loader2, SearchX } from "lucide-react";
import { cn } from "@/lib/utils";

type AdminTableStateProps = {
  loading?: boolean;
  error?: string | null;
  count?: number;
  total?: number;
  noun?: string;
  emptyMessage?: string;
  errorMessage?: string;
  children: ReactNode;
  className?: string;
};

export default function AdminTableState({ loading = false, error, count, total, noun = "itens", emptyMessage = "Nenhum registro encontrado.", errorMessage = "Não foi possível carregar os dados.", children, className }: AdminTableStateProps) {
  if (loading) return <div className={cn("flex min-h-32 items-center justify-center rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-500", className)} role="status" aria-live="polite"><Loader2 className="mr-2 h-5 w-5 animate-spin text-pink-600" aria-hidden="true" />Carregando {noun}...</div>;
  if (error) return <div className={cn("flex min-h-32 items-center justify-center rounded-lg border border-red-100 bg-red-50 p-6 text-sm text-red-700", className)} role="alert"><AlertCircle className="mr-2 h-5 w-5" aria-hidden="true" />{errorMessage}</div>;
  if (typeof count === "number" && count === 0) return <div className={cn("flex min-h-32 flex-col items-center justify-center rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-6 text-center text-sm text-neutral-500", className)} role="status"><SearchX className="mb-2 h-6 w-6 text-neutral-400" aria-hidden="true" />{emptyMessage}</div>;
  return <div className={className}><div className="mb-3 text-xs text-neutral-500" aria-live="polite">Mostrando {count ?? 0}{typeof total === "number" ? ` de ${total}` : ""} {noun}.</div>{children}</div>;
}
