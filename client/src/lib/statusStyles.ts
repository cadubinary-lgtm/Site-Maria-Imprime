export const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  confirmed: "bg-blue-100 text-blue-800 border-blue-200",
  in_production: "bg-amber-100 text-amber-800 border-amber-200",
  ready: "bg-purple-100 text-purple-800 border-purple-200",
  shipped: "bg-indigo-100 text-indigo-800 border-indigo-200",
  delivered: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelled: "bg-red-100 text-red-800 border-red-200",
  aguardando_pagamento: "bg-amber-100 text-amber-800 border-amber-200",
  pagamento_aprovado: "bg-green-100 text-green-800 border-green-200",
  pagamento_retirada: "bg-blue-100 text-blue-800 border-blue-200",
  analisando: "bg-amber-100 text-amber-800 border-amber-200",
  com_problemas: "bg-red-100 text-red-800 border-red-200",
  em_producao: "bg-amber-100 text-amber-800 border-amber-200",
  pronto_entrega: "bg-teal-100 text-teal-800 border-teal-200",
  pronto_retirada: "bg-cyan-100 text-cyan-800 border-cyan-200",
  saiu_entrega: "bg-indigo-100 text-indigo-800 border-indigo-200",
  em_transporte: "bg-sky-100 text-sky-800 border-sky-200",
  entregue: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelado: "bg-red-100 text-red-800 border-red-200",
};

export const PRE_PRODUCTION_STATUS_COLORS: Record<string, string> = {
  aguardando_liberacao_comercial: "bg-pink-100 text-pink-800 border-pink-200",
  liberado_analise: "bg-amber-100 text-amber-800 border-amber-200",
  ajustar_arte: "bg-orange-100 text-orange-800 border-orange-200",
  aguardando_reenvio_arquivo: "bg-red-100 text-red-800 border-red-200",
  aguardando_aprovacao_cliente: "bg-purple-100 text-purple-800 border-purple-200",
  nova_arte_reenviada: "bg-indigo-100 text-indigo-800 border-indigo-200",
  em_revisao: "bg-blue-100 text-blue-800 border-blue-200",
  arte_final_aprovada: "bg-green-100 text-green-800 border-green-200",
  em_producao: "bg-blue-100 text-blue-800 border-blue-200",
};

export const ORDER_STATUS_SOLID_COLORS: Record<string, string> = {
  aguardando_pagamento: "bg-amber-600",
  pagamento_aprovado: "bg-green-600",
  pagamento_retirada: "bg-blue-600",
  analisando: "bg-amber-600",
  com_problemas: "bg-red-600",
  em_producao: "bg-amber-600",
  pronto_entrega: "bg-teal-600",
  pronto_retirada: "bg-cyan-600",
  saiu_entrega: "bg-indigo-600",
  em_transporte: "bg-sky-600",
  entregue: "bg-emerald-600",
  cancelado: "bg-red-600",
};

export const PRODUCTION_STATUS_COLORS: Record<string, string> = {
  pendente: "border-gray-200 bg-gray-100 text-gray-700",
  impresso: "border-blue-200 bg-blue-50 text-blue-700",
  acabamento_finalizado: "border-green-200 bg-green-50 text-green-700",
  encerrado: "border-slate-200 bg-slate-50 text-slate-600",
};
