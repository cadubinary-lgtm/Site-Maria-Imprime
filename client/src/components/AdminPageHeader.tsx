import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

type AdminBreadcrumb = {
  label: string;
  href?: string;
};

type AdminPageHeaderProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  backHref?: string;
  backLabel?: string;
  breadcrumbs?: AdminBreadcrumb[];
  actions?: ReactNode;
  trailing?: ReactNode;
  className?: string;
};

export default function AdminPageHeader({
  title,
  description,
  icon,
  backHref = "/admin",
  backLabel = "Voltar ao Admin",
  breadcrumbs = [],
  actions,
  trailing,
  className = "",
}: AdminPageHeaderProps) {
  return (
    <header className={`space-y-3 border-b border-neutral-100 pb-4 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {breadcrumbs.length > 0 && (
            <nav aria-label="Navegação estrutural" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-neutral-500">
              {breadcrumbs.map((breadcrumb, index) => (
                <span key={`${breadcrumb.label}-${index}`} className="flex items-center gap-1">
                  {index > 0 && <span aria-hidden="true">/</span>}
                  {breadcrumb.href ? (
                    <Link href={breadcrumb.href} className="transition-colors hover:text-pink-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300">
                      {breadcrumb.label}
                    </Link>
                  ) : (
                    <span aria-current={index === breadcrumbs.length - 1 ? "page" : undefined}>{breadcrumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
          )}
          <div className="flex min-w-0 items-center gap-3">
            {icon && <span className="shrink-0 text-pink-600" aria-hidden="true">{icon}</span>}
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold text-neutral-900">{title}</h1>
              {description && <p className="mt-1 text-sm text-neutral-500">{description}</p>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {trailing}
          {actions}
          {backHref && (
            <Button variant="outline" size="sm" asChild>
              <Link href={backHref} aria-label={backLabel}>
                <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
                {backLabel}
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
