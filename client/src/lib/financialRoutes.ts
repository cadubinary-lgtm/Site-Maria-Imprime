export const CANONICAL_FINANCIAL_ROUTES = {
  dashboard: "/admin/financeiro-dashboard",
  receber: "/admin/financeiro/receber",
  recebidas: "/admin/financeiro/recebidas",
  retirada: "/admin/financeiro/retirada",
  fluxo: "/admin/financeiro/fluxo",
  relatorios: "/admin/financeiro/relatorios",
  estornos: "/admin/financeiro/estornos",
} as const;

export const LEGACY_FINANCIAL_REDIRECTS = {
  "/admin/gerenciador-financeiro": CANONICAL_FINANCIAL_ROUTES.dashboard,
  "/admin/gerenciador-financeiro/receber": CANONICAL_FINANCIAL_ROUTES.receber,
  "/admin/gerenciador-financeiro/recebidas": CANONICAL_FINANCIAL_ROUTES.recebidas,
  "/admin/gerenciador-financeiro/retirada": CANONICAL_FINANCIAL_ROUTES.retirada,
  "/admin/gerenciador-financeiro/fluxo": CANONICAL_FINANCIAL_ROUTES.fluxo,
  "/admin/gerenciador-financeiro/relatorios": CANONICAL_FINANCIAL_ROUTES.relatorios,
  "/admin/gerenciador-financeiro/estornos": CANONICAL_FINANCIAL_ROUTES.estornos,
} as const;

export type CanonicalFinancialRoute = (typeof CANONICAL_FINANCIAL_ROUTES)[keyof typeof CANONICAL_FINANCIAL_ROUTES];
