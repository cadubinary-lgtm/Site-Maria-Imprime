import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type DashboardKpiCardProps = {
  icon?: ReactNode;
  title: string;
  value: ReactNode;
  detail?: ReactNode;
  active?: boolean;
  onClick?: () => void;
  href?: string;
  ariaLabel?: string;
  className?: string;
};

export default function DashboardKpiCard({ icon, title, value, detail, active = false, onClick, href, ariaLabel, className }: DashboardKpiCardProps) {
  const content = (
    <span className="flex h-full min-w-0 items-start justify-between gap-3">
      <span className="min-w-0 flex-1">
        <span className="block text-2xl font-bold leading-tight text-neutral-900">{value}</span>
        <span className="mt-1 block text-xs font-medium text-neutral-600">{title}</span>
        {detail && <span className="mt-1 block text-xs text-neutral-500">{detail}</span>}
      </span>
      {icon && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-50 text-pink-600 [&_svg]:text-pink-600" aria-hidden="true">{icon}</span>}
    </span>
  );
  const classes = cn(
    "block w-full rounded-xl border border-neutral-100 bg-white p-4 text-left shadow-sm transition-all duration-200",
    "hover:-translate-y-0.5 hover:border-neutral-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300",
    active && "border-pink-300 ring-1 ring-pink-200",
    onClick && "cursor-pointer",
    className,
  );

  if (href) return <a href={href} className={classes} aria-label={ariaLabel}>{content}</a>;
  if (onClick) return <button type="button" className={classes} onClick={onClick} aria-pressed={active} aria-label={ariaLabel ?? `Filtrar por ${title}`}>{content}</button>;
  return <div className={classes}>{content}</div>;
}
