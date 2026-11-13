import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  Edit,
  Copy,
  Send,
  CheckCircle,
  XCircle,
  ArrowRight,
  Printer,
  FileText,
  User,
  Package,
  Truck,
  CreditCard,
  Clock,
  Calendar,
  Image as ImageIcon,
  MessageCircle,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import { createAdminDetailLocation, getAdminMenuParentTarget } from "@/lib/adminNavigation";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import SellerLayout from "@/components/seller/SellerLayout";
import { formatCompanyAddress } from "@/lib/companyQuotationDetails";
import { getSelectedQuotationSpecifications } from "@/lib/quotationSpecifications";
import { buildQuotationWhatsappUrl } from "@/lib/quotationWhatsappShare";
import { FaWhatsapp } from "react-icons/fa";

// ─── Status config ────────────────────────────────────────────────────────────
const STATUS_CONFIG: Record<string, { label: string; cls: string }> = {
  rascunho:      { label: "Rascunho",       cls: "bg-gray-100 text-gray-700" },
  enviado:       { label: "Enviado",         cls: "bg-blue-100 text-blue-700" },
  em_negociacao: { label: "Em Negociação",   cls: "bg-amber-100 text-amber-700" },
  aprovado:      { label: "Aprovado",        cls: "bg-green-100 text-green-700" },
  recusado:      { label: "Recusado",        cls: "bg-red-100 text-red-700" },
  expirado:      { label: "Expirado",        cls: "bg-orange-100 text-orange-700" },
  cancelado:     { label: "Cancelado",       cls: "bg-slate-100 text-slate-500" },
};

const PAYMENT_LABELS: Record<string, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  cartao_credito: "Cartão de débito/crédito",
  cartao_debito: "Cartão de débito/crédito",
  boleto: "Boleto",
  transferencia: "Transferência",
};

const DEFAULT_QUOTATION_LEGAL_TERMS = `Início da produção: após aprovação da arte, confirmação do pagamento e disponibilidade dos materiais.

Arte e aprovação: o cliente é responsável pela conferência de textos, imagens, medidas, cores e demais informações presentes na arte. Alterações após a aprovação podem gerar novo prazo e/ou custos adicionais.

Variação de cores: as cores visualizadas em tela podem variar em relação ao resultado final impresso devido às diferenças entre monitores, arquivos e processos de impressão.

Aceite do orçamento: ao aprovar este orçamento, o cliente declara concordar com produtos, quantidades, especificações, valores, prazos e condições comerciais apresentados.`;

function resolveQuotationLegalTerms(legalTerms?: string | null) {
  return legalTerms?.trim() || DEFAULT_QUOTATION_LEGAL_TERMS;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[character] ?? character));
}

function formatLegalTermsForPrint(legalTerms: string) {
  return legalTerms
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph.replace(/\s*\n\s*/g, " "));
      const separatorIndex = escaped.indexOf(":");
      return separatorIndex >= 0
        ? `<p><strong>${escaped.slice(0, separatorIndex + 1)}</strong>${escaped.slice(separatorIndex + 1)}</p>`
        : `<p>${escaped}</p>`;
    })
    .join("");
}

// ─── Mapa de tradução de chaves de especificação ─────────────────────────────
const SPEC_LABELS: Record<string, string> = {
  width: "Largura (m)",
  height: "Altura (m)",
  largura: "Largura (m)",
  altura: "Altura (m)",
  tipo_de_impressao: "Tipo de Impressão",
  tipo_de_material: "Tipo de Material",
  tipo_de_espessura: "Tipo de Espessura",
  tipo_de_acabamento: "Tipo de Acabamento",
  tipo_de_bastao: "Tipo de Bastão",
  tipo_de_qualidade: "Tipo de Qualidade",
  tipo_de_formato: "Tipo de Formato",
  tipo_de_papel: "Tipo de Papel",
  gramatura: "Gramatura",
  acabamento: "Acabamento",
  impressao: "Impressão",
  material: "Material",
  printingType: "Tipo de Impressão",
  finish: "Tipo de Acabamento",
  thickness: "Tipo de Espessura",
  quantidade: "Quantidade",
  arte: "Arte",
};
// Função que retorna linhas estruturadas para exibição em JSX
function buildSpecLines(s: string): { line1: string | null; rest: string[] } {
  try {
    const o: Record<string, string> = JSON.parse(s);
    const w = parseFloat((o.width ?? o.largura ?? "").replace(",", ".")) || 0;
    const h = parseFloat((o.height ?? o.altura ?? "").replace(",", ".")) || 0;
    const line1 = (w > 0 && h > 0)
      ? `Largura (m): ${w.toFixed(2).replace(".", ",")} x Altura (m): ${h.toFixed(2).replace(".", ",")} = ${(w * h).toFixed(2).replace(".", ",")} m²`
      : (w > 0 ? `Largura (m): ${w.toFixed(2).replace(".", ",")}` : null);
    const skip = new Set(["width", "height", "largura", "altura"]);
    const rest = Object.entries(o)
      .filter(([k, v]) => !skip.has(k) && !TECHNICAL_SPEC_KEYS.has(k) && v && String(v).trim())
      .map(([k, v]) => {
        if (k === "description") return String(v);
        const label = SPEC_LABELS[k] ?? k.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
        return `${label}: ${v}`;
      });
    return { line1, rest };
  } catch { return { line1: null, rest: [] }; }
}

// Retorna linhas no formato { label, value } para exibição com label e valor em linhas separadas
function buildSpecPairs(s: string): { label: string; value: string }[] {
  try {
    const o: Record<string, string> = JSON.parse(s);
    const w = parseFloat((o.width ?? o.largura ?? "").replace(",", ".")) || 0;
    const h = parseFloat((o.height ?? o.altura ?? "").replace(",", ".")) || 0;
    const pairs: { label: string; value: string }[] = [];
    if (w > 0 || h > 0) {
      const dim = w > 0 && h > 0
        ? `Largura(m): ${w.toFixed(2).replace(".", ",")} x Altura(m): ${h.toFixed(2).replace(".", ",")}`
        : w > 0 ? `Largura(m): ${w.toFixed(2).replace(".", ",")}` : `Altura(m): ${h.toFixed(2).replace(".", ",")}`;
      const area = w > 0 && h > 0 ? `Total = ${(w * h).toFixed(2).replace(".", ",")} m²` : "";
      pairs.push({ label: dim, value: area });
    }
    const skip = new Set(["width", "height", "largura", "altura"]);
    getSelectedQuotationSpecifications(s)
      .filter(({ key }) => !skip.has(key) && !TECHNICAL_SPEC_KEYS.has(key))
      .forEach(({ key, value }) => {
        const k = key;
        const v = value;
        if (k === "description") {
          pairs.push({ label: "", value: String(v) });
          return;
        }
        const label = SPEC_LABELS[k] ?? k.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
        pairs.push({ label: `${label}:`, value: String(v) });
      });
    return pairs;
  } catch { return []; }
}
// Retorna o label sem os dois pontos para uso no JSX (adicionamos os dois pontos no render)

const SPEC_FIRST = ["width", "height", "largura", "altura"];
const TECHNICAL_SPEC_KEYS = new Set(["itemType", "item_type"]);

function formatSpecs(s: string): string {
  try {
    const o: Record<string, string> = JSON.parse(s);
    const w = parseFloat((o.width ?? o.largura ?? "").replace(",", ".")) || 0;
    const h = parseFloat((o.height ?? o.altura ?? "").replace(",", ".")) || 0;
    const parts: string[] = [];
    if (w > 0 && h > 0) {
      parts.push(`Largura (m): ${w.toFixed(2).replace(".", ",")} ❯ Altura (m): ${h.toFixed(2).replace(".", ",")} ❯ Total = ${(w * h).toFixed(2).replace(".", ",")} m²`);
    } else if (w > 0) {
      parts.push(`Largura (m): ${w.toFixed(2).replace(".", ",")}`);
    } else if (h > 0) {
      parts.push(`Altura (m): ${h.toFixed(2).replace(".", ",")}`);
    }
    const skip = new Set(["width", "height", "largura", "altura"]);
    Object.entries(o)
      .filter(([k, v]) => !skip.has(k) && !TECHNICAL_SPEC_KEYS.has(k) && v && String(v).trim())
      .forEach(([k, v]) => {
        if (k === "description") {
          parts.push(String(v));
          return;
        }
        const label = SPEC_LABELS[k] ?? k.replace(/_/g, " ").replace(/^\w/, c => c.toUpperCase());
        parts.push(`${label}: ${v}`);
      });
    return parts.join(" ❯ ");
  } catch { return ""; }
}

function fmt(v: number | string | null | undefined) {
  return Number(v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function fmtDate(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("pt-BR");
}

function formatPostalCode(value: string | number | null | undefined): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length === 8 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : String(value ?? "");
}

function getQuotationDeliveryPostalCode(q: any): string {
  const stored = q.deliveryZipCode ?? q.shippingZipCode;
  if (stored) return formatPostalCode(stored);
  const match = String(q.deliveryAddress ?? "").match(/\b\d{5}[-\s]?\d{3}\b/);
  return match ? formatPostalCode(match[0]) : "";
}

function stripPostalCode(value: string | null | undefined): string {
  return String(value ?? "").replace(/\s*,?\s*(?:CEP\s*)?\d{5}[-\s]?\d{3}\s*$/i, "").replace(/[ ,]+$/, "").trim();
}

function formatCpfCnpj(value: string | number | null | undefined): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  if (digits.length === 11) return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  if (digits.length === 14) return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
  return String(value ?? "");
}

function formatQuotationClientAddress(q: any): string {
  return [
    q.clientStreet,
    q.clientNumber,
    q.clientComplement,
    q.clientNeighborhood,
    q.clientCity ? `${q.clientCity}${q.clientState ? ` - ${q.clientState}` : ""}` : q.clientState,
  ].filter(Boolean).join(", ");
}

function formatQuotationDeliveryAddress(q: any): string {
  const address = stripPostalCode(String(q.deliveryAddress ?? "").trim()).replace(/\s*\|\s*/g, ", ");
  if (!address || !q.clientState || address.toUpperCase().includes(String(q.clientState).toUpperCase())) return address;
  return `${address} - ${q.clientState}`;
}

function formatBrazilPhone(value: string | number | null | undefined) {
  const digits = String(value ?? "").replace(/\D/g, "");
  const localNumber = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
  if (localNumber.length === 11) return `(${localNumber.slice(0, 2)}) ${localNumber.slice(2, 7)}-${localNumber.slice(7)}`;
  if (localNumber.length === 10) return `(${localNumber.slice(0, 2)}) ${localNumber.slice(2, 6)}-${localNumber.slice(6)}`;
  return String(value ?? "");
}

// ─── PDF Print ───────────────────────────────────────────────────────────────
function printQuotationPDF(q: any, company?: any, responsible?: string) {
  const items = q.items ?? [];
  const hasDiscount = Number(q.discountAmount ?? 0) > 0;
  const companyAddress = stripPostalCode(formatCompanyAddress(company));
  const contactPhone = company?.whatsappNumber ?? company?.commercialPhone;
  const formattedContactPhone = formatBrazilPhone(contactPhone);
  const responsibleName = q.responsibleName?.trim() || responsible?.trim();
  const legalTermsHtml = formatLegalTermsForPrint(resolveQuotationLegalTerms(q.legalTerms));
  const specs = (s: string) => buildSpecPairs(s)
    .map(({ label, value }) => `<div>${label ? `<span style="color:#777">${label}</span> ` : ""}<span${label ? "" : " class=\"preserve-lines\""}>${value}</span></div>`)
    .join("");

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>Orçamento ${q.quotationNumber}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body { font-family: 'Helvetica Neue', Arial, sans-serif; color: #1a1a1a; background: #fff; }
  @page { size: A4; margin: 8mm; }
  .page { width: 190mm; min-height: 277mm; margin: 0 auto; padding: 0; }
  .header { margin-bottom:6px; border:1px solid #edd7e5; border-radius:10px; overflow:hidden; }
  .header-top { display:grid; grid-template-columns:31% 38% 31%; min-height:72px; background:#fff; border-bottom:1px solid #f1e2eb; }
  .brand { position:relative; display:flex; align-items:center; padding:6px 10px; }
  .brand img { width:126px; height:44px; object-fit:contain; object-position:left center; display:block; }
  .brand::after, .proposal-block::after { content:""; position:absolute; top:10px; bottom:10px; right:0; width:1px; background:#b9b9b9; }
  .proposal-block { position:relative; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:6px 10px; }
  .proposal-block h1 { font-size:16px; font-weight:800; text-transform:uppercase; letter-spacing:0.14em; color:#171717; }
  .proposal-block .responsible { margin-top:4px; display:flex; align-items:baseline; justify-content:center; gap:4px; color:#171717; text-align:center; white-space:nowrap; }
  .proposal-block .responsible strong { color:#777; font-size:10px; font-weight:400; text-transform:uppercase; letter-spacing:0.03em; }
  .proposal-block .responsible-name { font-size:14px; font-weight:700; color:#171717; }
  .doc-info { display:flex; flex-direction:column; align-items:flex-end; justify-content:center; padding:6px 10px; text-align:right; }
  .doc-info .doc-label { font-size:8px; font-weight:800; text-transform:uppercase; letter-spacing:0.1em; color:#8f225e; }
  .doc-info .num { margin-top:2px; font-size:15px; font-weight:800; color:#171717; }
  .doc-info .date { font-size:8px; color:#666; margin-top:3px; white-space:nowrap; }
  .status-badge { display:inline-block; padding:1px 7px; border-radius:10px; font-size:8px; font-weight:600; background:#e91e8c; color:#fff; margin-top:3px; }
  .section { margin-bottom:12px; }
  .section-title { font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.08em; color:#e91e8c; margin-bottom:5px; padding-bottom:3px; border-bottom:1px solid #f0f0f0; }
  .info-grid { display:grid; grid-template-columns:1fr 1fr; gap:6px 10px; }
  .info-item label { font-size:9px; color:#888; display:block; margin-bottom:1px; }
  .info-item span { font-size:11px; font-weight:500; color:#1a1a1a; }
  table { width:100%; border-collapse:collapse; table-layout:fixed; }
  th { font-size:9px; font-weight:700; text-transform:uppercase; color:#888; padding:5px 6px; background:#f8f8f8; text-align:left; border-bottom:2px solid #e0e0e0; }
  td { font-size:11px; padding:6px; border-bottom:1px solid #f0f0f0; vertical-align:top; }
  tr:last-child td { border-bottom:none; }
  .col-image { width:8%; } .col-product { width:19%; } .col-specs { width:36%; } .col-art { width:11%; } .col-qty { width:7%; } .col-unit { width:10%; } .col-total { width:11%; }
  .td-image, .td-art { text-align:center; }
  .product-image { width:36px; height:36px; object-fit:contain; border:1px solid #eee; border-radius:4px; }
  .art-image { width:48px; height:48px; object-fit:contain; border:1px solid #eee; border-radius:4px; }
  .empty-image { width:36px; height:36px; display:inline-block; border-radius:4px; background:#f5f5f5; }
  .td-specs { color:#666; font-size:10px; line-height:1.3; overflow-wrap:anywhere; }
  .td-specs div { display:block; margin-bottom:2px; }
  .td-specs .preserve-lines { white-space:pre-line; }
  .td-right { text-align:right; }
  .totals { margin-top:8px; border-top:2px solid #e0e0e0; padding-top:8px; }
  .total-row { display:flex; justify-content:space-between; font-size:11px; padding:2px 0; }
  .total-row.grand { background:#e91e8c; color:#fff; padding:2px 10px; min-height:24px; border-radius:7px; margin-top:4px; font-size:13px; line-height:1.05; font-weight:700; }
  .header-details { display:grid; grid-template-columns:1fr 1fr; gap:6px; padding:6px 8px 8px; }
  .info-panel { min-height:105px; border:1px solid #e9e9ec; border-radius:8px; padding:6px 8px; }
  .info-panel-title { display:flex; align-items:center; gap:4px; margin-bottom:4px; font-size:9px; font-weight:800; text-transform:uppercase; letter-spacing:0.09em; color:#8f225e; }
  .info-panel-title::before { content:""; width:4px; height:4px; border-radius:999px; background:#e91e8c; }
  .info-panel .info-grid { gap:2px 5px; }
  .info-panel .info-item label { font-size:8px; }
  .info-panel .info-item span { font-size:10px; }
  .whatsapp-icon { width:8px; height:8px; vertical-align:-1px; fill:#e91e8c; margin-right:2px; }
  .commerce-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:6px; margin-bottom:10px; }
  .commerce-grid .section { border:1px solid #e5e7eb; border-radius:8px; padding-top:8px !important; padding-bottom:8px !important; padding-left:8px; padding-right:8px; margin:0; }
  .client-summary { margin-top:6px; padding-top:4px; border-top:1px dashed #ddd; text-align:right; color:#333; }
  .client-summary p { margin:2px 0; font-size:10px; line-height:1.2; }
  .client-summary .client-contact { white-space:nowrap; }
  .legal-notes { margin-top:14px; padding-top:7px; border-top:1px solid #eee; font-size:9px; line-height:1.35; color:#555; }
  .custom-notes { margin-top:7px; padding:7px 8px; border:1px solid #f1d8e7; border-radius:6px; background:#fff9fc; font-size:9px; line-height:1.35; color:#555; white-space:pre-line; }
  .footer { margin-top:12px; padding-top:7px; border-top:1px solid #e0e0e0; font-size:9px; color:#aaa; text-align:center; }
  @media print { body { -webkit-print-color-adjust:exact; print-color-adjust:exact; } }
</style>
</head>
<body>
<div class="page">
	  <header class="header">
	    <div class="header-top">
	      <div class="brand"><img src="https://graficaapp-uwgro8uv.manus.space/manus-storage/logo-maria-imprime_acc5585b.webp" alt="Maria Imprime" /></div>
      <div class="proposal-block"><h1>Proposta Comercial</h1>${responsibleName ? `<div class="responsible"><strong>${q.sellerId ? "Vendedor responsável" : "Administrador responsável"}:</strong><span class="responsible-name">${escapeHtml(responsibleName)}</span></div>` : ""}</div>
        <div class="doc-info">
          <div class="doc-label">Identificação do orçamento</div>
          <div class="num">${q.quotationNumber}</div>
          <div class="date">Emitido em ${fmtDate(q.createdAt)} · Válido até ${fmtDate(q.expiresAt)}</div>
          <span class="status-badge">${STATUS_CONFIG[q.status]?.label ?? q.status}</span>
        </div>
	    </div>
	    <div class="header-details">
	      <section class="info-panel">
	        <div class="info-panel-title">Dados da Empresa</div>
	        <div class="info-grid">
	          <div class="info-item"><label>Empresa</label><span>${company?.tradeName ?? "Maria Imprime"}</span></div>
	          ${company?.cnpj ? `<div class="info-item"><label>CNPJ / Inscrição Estadual</label><span>${company.cnpj}${company.stateRegistration ? ` · IE ${company.stateRegistration}` : ""}</span></div>` : ""}
          ${contactPhone ? `<div class="info-item"><label>Telefone / WhatsApp</label><span>${formattedContactPhone}</span></div>` : ""}
	          ${company?.supportEmail ? `<div class="info-item"><label>E-mail</label><span>${company.supportEmail}</span></div>` : ""}
          ${companyAddress ? `<div class="info-item"><label>Endereço</label><span>${companyAddress}</span></div>` : ""}
          ${company?.zipCode ? `<div class="info-item"><label>CEP</label><span>${formatPostalCode(company.zipCode)}</span></div>` : ""}
	        </div>
	      </section>
	      <section class="info-panel">
	        <div class="info-panel-title">Cliente</div>
	        <div class="info-grid">
	          ${q.clientName ? `<div class="info-item"><label>Nome / Razão Social</label><span>${q.clientName}</span></div>` : ""}
	          ${q.clientEmail ? `<div class="info-item"><label>E-mail</label><span>${q.clientEmail}</span></div>` : ""}
          ${q.clientCpfCnpj ? `<div class="info-item"><label>CPF / CNPJ</label><span>${formatCpfCnpj(q.clientCpfCnpj)}</span></div>` : ""}
	          ${q.clientPhone || q.clientWhatsapp ? `<div class="info-item"><label>Telefone / WhatsApp</label><span>${formatBrazilPhone(q.clientPhone ?? q.clientWhatsapp)}</span></div>` : ""}
          ${(q.clientStreet || q.clientCity || q.clientZipCode) ? `<div class="info-item"><label>Endereço</label><span>${formatQuotationClientAddress(q)}</span></div>` : ""}
          ${q.clientZipCode ? `<div class="info-item"><label>CEP</label><span>${formatPostalCode(q.clientZipCode)}</span></div>` : ""}
	        </div>
	      </section>
	    </div>
	  </header>
		
	  <div class="section">
    <div class="section-title">Produtos / Serviços</div>
    <table>
      <thead>
        <tr>
          <th class="col-image"></th>
          <th class="col-product">Produto</th>
          <th class="col-specs">Especificações</th>
          <th class="col-art">Arte</th>
          <th class="col-qty" style="text-align:right">Qtd</th>
          <th class="col-unit" style="text-align:right">Unit.</th>
          <th class="col-total" style="text-align:right">Total</th>
        </tr>
      </thead>
      <tbody>
        ${items.map((i: any) => `
        <tr>
          <td class="td-image">${i.productImage ? `<img class="product-image" src="${i.productImage}" alt="" />` : `<span class="empty-image"></span>`}</td>
          <td><strong>${i.productName}</strong></td>
          <td class="td-specs">${specs(i.specifications) || "—"}</td>
          <td class="td-art">${i.artFileUrl ? `<img class="art-image" src="${i.artFileUrl}" alt="Arte" />` : "—"}</td>
          <td class="td-right">${i.quantity}</td>
          <td class="td-right">${fmt(i.unitPrice)}</td>
          <td class="td-right"><strong>${fmt(i.totalPrice)}</strong></td>
        </tr>`).join("")}
      </tbody>
    </table>
    <div class="totals">
      <div class="total-row"><span>Subtotal</span><span>${fmt(Number(q.total ?? 0) - Number(q.shippingPrice ?? 0) + Number(q.discountAmount ?? 0))}</span></div>
      ${hasDiscount ? `<div class="total-row" style="color:#16a34a"><span>Desconto</span><span>- ${fmt(q.discountAmount)}</span></div>` : ""}
      <div class="total-row"><span>Frete / Entrega</span><span>${fmt(q.shippingPrice)}</span></div>
      <div class="total-row grand"><span>TOTAL</span><span>${fmt(q.total)}</span></div>
    </div>
  </div>

	  <div class="commerce-grid">
	    <div class="section">
	      <div class="section-title">Entrega</div>
	      <div class="info-grid">
	        <div class="info-item"><label>Método</label><span>${q.shippingLabel ?? q.shippingMethod ?? "Retirada na loja"}</span></div>
	        <div class="info-item"><label>Valor do frete</label><span>${fmt(q.shippingPrice)}</span></div>
        ${q.deliveryAddress ? `<div class="info-item"><label>Endereço</label><span>${formatQuotationDeliveryAddress(q)}</span></div>` : ""}
        ${q.shippingEstimatedDays ? `<div class="info-item"><label>Prazo estimado</label><span>${q.shippingEstimatedDays} dias</span></div>` : ""}
        ${q.deliveryAddress && getQuotationDeliveryPostalCode(q) ? `<div class="info-item"><label>CEP</label><span>${getQuotationDeliveryPostalCode(q)}</span></div>` : ""}
	      </div>
	    </div>
	    <div class="section">
	      <div class="section-title">Condições Comerciais</div>
	      <div class="info-grid">
	        ${q.paymentMethod ? `<div class="info-item"><label>Forma de pagamento</label><span>${PAYMENT_LABELS[q.paymentMethod] ?? q.paymentMethod}</span></div>` : ""}
	        ${q.productionDeadline ? `<div class="info-item"><label>Prazo de produção</label><span>${q.productionDeadline} dias úteis</span></div>` : ""}
	        ${q.quotationValidity ? `<div class="info-item"><label>Validade</label><span>${q.quotationValidity} dias</span></div>` : ""}
	        <div class="info-item"><label>Expira em</label><span>${fmtDate(q.expiresAt)}</span></div>
	      </div>
	    </div>
	  </div>
	  <div class="legal-notes">
	    ${legalTermsHtml}
	  </div>
	  ${q.commercialNotes ? `<div class="custom-notes"><strong>Observações / Termos personalizados:</strong><br>${q.commercialNotes}</div>` : ""}

  <div class="footer">
    Maria Imprime — mariaimprime.com.br · Este orçamento é válido até ${fmtDate(q.expiresAt)} · Sujeito a confirmação de disponibilidade de material.
  </div>
</div>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (!win) return;
  win.document.write(html);
  win.document.close();
  win.focus();
  setTimeout(() => win.print(), 500);
}

// ─── Component ───────────────────────────────────────────────────────────────
function QuotationDetailShell({ sellerMode, children }: { sellerMode: boolean; children: React.ReactNode }) {
  if (sellerMode) {
    return <SellerLayout title="Detalhes do orçamento" description="Acompanhe e conduza as propostas da sua carteira comercial.">{children}</SellerLayout>;
  }
  return <AdminLayout>{children}</AdminLayout>;
}

export default function AdminQuotationDetail(_routeProps?: unknown) {
  const [location, navigate] = useLocation();
  const sellerMode = location.startsWith("/vendedor/");
  const params = useParams<{ id: string }>();
  const quotationId = parseInt(params.id);
  const returnTarget = sellerMode
    ? { path: "/vendedor/orcamentos", label: "Voltar para Meus Orçamentos" }
    : getAdminMenuParentTarget(`/admin/orcamentos/${quotationId}`);

  const [showConvertConfirm, setShowConvertConfirm] = useState(false);
  const [showEmailConfirm, setShowEmailConfirm] = useState(false);
  const [showLegalTermsSaveConfirm, setShowLegalTermsSaveConfirm] = useState(false);
  const [isEditingLegalTerms, setIsEditingLegalTerms] = useState(false);
  const [legalTermsDraft, setLegalTermsDraft] = useState("");
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const { data: quotation, isLoading, refetch } = trpc.quotations.getById.useQuery(
    { id: quotationId },
    { enabled: !!quotationId }
  );
  const { data: company } = trpc.companySettings.getPublic.useQuery();
  const { adminUser } = useAdminAuth();

  const updateStatus = trpc.quotations.updateStatus.useMutation({
    onSuccess: () => { toast.success("Status atualizado!"); refetch(); },
    onError: (e) => toast.error(e.message),
  });

  const duplicate = trpc.quotations.duplicate.useMutation({
    onSuccess: (res) => {
      toast.success(`Duplicado: ${res.newNumber}`);
      navigate(sellerMode ? `/vendedor/orcamentos/${res.newId}` : `/admin/orcamentos/${res.newId}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const convertToOrder = trpc.quotations.convertToOrder.useMutation({
    onSuccess: (res) => {
      toast.success(`Pedido ${res.orderNumber} criado com sucesso!`);
      navigate(sellerMode ? `/vendedor/pedidos/${res.orderId}` : createAdminDetailLocation(`/admin/pedidos/${res.orderId}`, returnTarget.path));
    },
    onError: (e) => toast.error(e.message),
  });

  const sendEmail = trpc.quotations.sendEmail.useMutation({
    onSuccess: (result) => {
      setShowEmailConfirm(false);
      toast.success(`Orçamento enviado para ${result.recipientEmail}.`);
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const updateLegalTerms = trpc.quotations.update.useMutation({
    onSuccess: async () => {
      await refetch();
      setShowLegalTermsSaveConfirm(false);
      setIsEditingLegalTerms(false);
      setLegalTermsDraft("");
      toast.success("Condições do orçamento salvas.", {
        description: "O texto atualizado será mantido na tela e na impressão.",
        position: "top-right",
        duration: 3500,
        id: `quotation-legal-terms-${quotationId}`,
      });
    },
    onError: (error) => toast.error(error.message),
  });

  if (isLoading) {
    return <QuotationDetailShell sellerMode={sellerMode}><div className="p-8 text-center text-gray-400" role="status">Carregando orçamento...</div></QuotationDetailShell>;
  }
  if (!quotation) {
    return <QuotationDetailShell sellerMode={sellerMode}><div className="p-8 text-center text-gray-400" role="status">Orçamento não encontrado.</div></QuotationDetailShell>;
  }

  const q = quotation;
  const responsibleName = q.responsibleName?.trim() || adminUser?.name?.trim() || "Administração";
  const sc = STATUS_CONFIG[q.status] ?? STATUS_CONFIG.rascunho;
  const isApproved = q.status === "aprovado";
  const isDraft = q.status === "rascunho";
  const isEditable = ["rascunho", "em_negociacao"].includes(q.status);
  const canEditLegalTerms = ["rascunho", "enviado", "em_negociacao"].includes(q.status);
  const currentLegalTerms = resolveQuotationLegalTerms(q.legalTerms);
  const legalTermsParagraphs = currentLegalTerms.split(/\n\s*\n/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const alreadyConverted = !!q.convertedOrderId;
  const shareQuotationOnWhatsapp = () => {
    const phone = q.clientWhatsapp || q.clientPhone;
    const message = [
      `Olá${q.clientName ? `, ${q.clientName}` : ""}!`,
      `Segue o orçamento ${q.quotationNumber} da Maria Imprime.`,
      `Total: ${fmt(q.total)}.`,
      `Validade: ${fmtDate(q.expiresAt)}.`,
      "Ficamos à disposição para esclarecer qualquer dúvida.",
    ].join("\n");
    const url = buildQuotationWhatsappUrl(phone, message);
    if (!url) {
      toast.error("Cadastre um telefone ou WhatsApp válido para este cliente antes de compartilhar.");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <QuotationDetailShell sellerMode={sellerMode}>
    <div className="admin-visual-system p-6 max-w-5xl mx-auto space-y-6">
      <AdminPageHeader
        title={q.quotationNumber}
        description="Detalhes comerciais, condições e histórico do orçamento"
        icon={<FileText className="h-6 w-6" />}
        backHref={returnTarget.path}
        backLabel={returnTarget.label}
        breadcrumbs={sellerMode ? [{ label: "Vendas", href: "/vendedor/orcamentos" }, { label: q.quotationNumber }] : [{ label: "Admin", href: "/admin" }, { label: "Orçamentos", href: "/admin/orcamentos" }, { label: q.quotationNumber }]}
      />
      <div className="no-print flex flex-wrap items-center gap-2 border-b border-gray-200 pb-3" aria-label="Ações do orçamento">
            <Button variant="outline" size="sm" className="gap-1" onClick={() => printQuotationPDF(q, company, adminUser?.name)}>
            <Printer className="w-3.5 h-3.5" aria-hidden="true" /> Imprimir PDF
          </Button>
          <Button variant="outline" size="sm" className="gap-1 text-green-700 border-green-200 hover:bg-green-50" onClick={shareQuotationOnWhatsapp}>
            <FaWhatsapp className="w-3.5 h-3.5" aria-hidden="true" /> WhatsApp
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1 text-pink-700 border-pink-200 hover:bg-pink-50"
            onClick={() => {
              if (!q.clientEmail) {
                toast.error("Cadastre um e-mail para este cliente antes de enviar o orçamento.");
                return;
              }
              setShowEmailConfirm(true);
            }}
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" /> E-mail
          </Button>
          <Button variant="outline" size="sm" className="gap-1" onClick={() => duplicate.mutate({ id: q.id })} aria-busy={duplicate.isPending}>
            <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Duplicar
          </Button>
          {isEditable && (
            <Button variant="outline" size="sm" className="gap-1" onClick={() => navigate(sellerMode ? `/vendedor/orcamentos/${q.id}/editar` : `/admin/orcamentos/${q.id}/editar`)}>
              <Edit className="w-3.5 h-3.5" aria-hidden="true" /> Editar
            </Button>
          )}
          {isDraft && (
            <Button
              size="sm"
              className="gap-1 bg-blue-600 hover:bg-blue-700 text-white"
              onClick={() => updateStatus.mutate({ id: q.id, status: "enviado" })}
              aria-busy={updateStatus.isPending}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" /> Enviar ao Cliente
            </Button>
          )}
          {q.status === "enviado" && (
            <>
              <Button
                size="sm"
                className="gap-1 bg-green-600 hover:bg-green-700 text-white"
                onClick={() => updateStatus.mutate({ id: q.id, status: "aprovado" })}
                aria-busy={updateStatus.isPending}
              >
                <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" /> Aprovar
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="gap-1 text-red-600 border-red-200 hover:bg-red-50"
                onClick={() => updateStatus.mutate({ id: q.id, status: "recusado" })}
                aria-busy={updateStatus.isPending}
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> Recusar
              </Button>
            </>
          )}
          {isApproved && !alreadyConverted && (
            <Button
              size="sm"
              className="gap-1 bg-pink-600 hover:bg-pink-700 text-white"
              onClick={() => setShowConvertConfirm(true)}
            >
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" /> Converter em Pedido
            </Button>
          )}
      </div>
      {/* Cabeçalho do documento — composição baseada na referência enviada */}
      <header className="overflow-hidden rounded-[22px] border border-pink-100 bg-white">
        <div className="grid min-h-[136px] grid-cols-1 md:grid-cols-[31%_38%_31%]">
          <div className="relative flex items-center px-4 py-3"><img src="/manus-storage/logo-maria-imprime_acc5585b.webp" alt="Maria Imprime" className="h-[79px] w-[221px] max-w-full object-contain object-left" /><span aria-hidden="true" className="absolute inset-y-5 right-0 hidden w-px bg-[#b9b9b9] md:block" /></div>
          <div className="relative flex flex-col items-center justify-center border-y border-pink-100 px-4 py-3 text-center md:border-y-0">
            <h1 className="text-[clamp(1.2rem,1.8vw,1.55rem)] font-extrabold uppercase tracking-[0.12em] text-gray-900">Proposta Comercial</h1>
            {responsibleName && (
              <p className="mt-2 flex flex-wrap items-center justify-center gap-x-1.5 text-xs text-gray-600">
                <User className="h-3.5 w-3.5 text-pink-600" aria-hidden="true" />
                <span className="text-[10px] font-normal uppercase tracking-[0.04em] text-gray-500">Responsável:</span>
                <span className="text-[15px] font-semibold text-gray-900">{responsibleName}</span>
              </p>
            )}
            <span aria-hidden="true" className="absolute inset-y-5 right-0 hidden w-px bg-[#b9b9b9] md:block" />
          </div>
          <div className="flex flex-col items-start justify-center px-4 py-3 text-left md:items-end md:text-right"><p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-black">Identificação do Orçamento</p><p className="mt-0.5 whitespace-nowrap text-[clamp(0.9rem,1vw,1.15rem)] font-extrabold tracking-tight text-gray-950">{q.quotationNumber}</p><p className="mt-0.5 whitespace-nowrap text-[clamp(0.62rem,0.72vw,0.75rem)] text-gray-500">Emitido em {fmtDate(q.createdAt)} · Válido até {fmtDate(q.expiresAt)}</p><span className={`mt-1.5 inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sc.cls}`} aria-live="polite">{sc.label}</span></div>
        </div>
        <div className="grid grid-cols-1 gap-2 border-t border-pink-100 bg-white p-3 lg:grid-cols-2">
          <section className="min-h-[170px] rounded-xl border border-gray-200 bg-white p-3">
            <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-[0.09em] text-black"><span className="h-2 w-2 rounded-full bg-pink-600" aria-hidden="true" />Dados da Empresa</h2>
            <div className="grid grid-cols-1 gap-x-5 gap-y-2 text-[12px] sm:grid-cols-2">
              <div><span className="text-gray-400 text-xs block">Empresa</span><span className="font-medium">{company?.tradeName ?? "Maria Imprime"}</span>{company?.legalName && <span className="block text-xs text-gray-500">{company.legalName}</span>}</div>
              {company?.cnpj && <div><span className="text-gray-400 text-xs block">CNPJ / Inscrição Estadual</span><span>{company.cnpj}</span>{company.stateRegistration && <span className="block text-xs text-gray-500">IE: {company.stateRegistration}</span>}</div>}
              {company?.whatsappNumber && <div><span className="text-gray-400 text-xs block">Telefone / WhatsApp</span><span>{formatBrazilPhone(company.whatsappNumber)}</span></div>}
              {company?.supportEmail && <div><span className="text-gray-400 text-xs block">E-mail</span><span>{company.supportEmail}</span></div>}
              {formatCompanyAddress(company) && <div><span className="text-gray-400 text-xs block">Endereço</span><span className="leading-relaxed">{stripPostalCode(formatCompanyAddress(company))}</span></div>}
              {company?.zipCode && <div><span className="text-gray-400 text-xs block">CEP</span><span>{formatPostalCode(company.zipCode)}</span></div>}
            </div>
          </section>
          <section className="min-h-[170px] rounded-xl border border-gray-200 bg-white p-3">
            <h2 className="mb-2.5 flex items-center gap-2 text-[13px] font-extrabold uppercase tracking-[0.09em] text-black"><span className="h-2 w-2 rounded-full bg-pink-600" aria-hidden="true" />Cliente</h2>
            <div className="grid grid-cols-1 gap-x-5 gap-y-2 text-[12px] sm:grid-cols-2">
              {q.clientName && <div><span className="text-gray-400 text-xs block">Nome / Razão Social</span><span className="font-medium">{q.clientName}</span></div>}
              {q.clientEmail && <div><span className="text-gray-400 text-xs block">E-mail</span><span>{q.clientEmail}</span></div>}
              {q.clientCpfCnpj && <div><span className="text-gray-400 text-xs block">CPF / CNPJ</span><span>{formatCpfCnpj(q.clientCpfCnpj)}</span></div>}
              {(q.clientPhone || q.clientWhatsapp) && <div><span className="text-gray-400 text-xs block">Telefone / WhatsApp</span><span>{q.clientPhone || q.clientWhatsapp}</span></div>}
              {(q.clientStreet || q.clientCity || q.clientZipCode) && <div><span className="text-gray-400 text-xs block">Endereço</span><span className="leading-relaxed">{formatQuotationClientAddress(q)}</span></div>}
              {q.clientZipCode && <div><span className="text-gray-400 text-xs block">CEP</span><span>{formatPostalCode(q.clientZipCode)}</span></div>}
            </div>
          </section>
        </div>
      </header>

      <section className="bg-white rounded-lg border border-gray-200 p-3">
        <div className="flex items-center gap-2 mb-2"><Package className="w-4 h-4 text-pink-600" /><h2 className="font-semibold text-gray-800">Produtos / Serviços</h2></div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-gray-50 border-y border-gray-100">{["Imagem", "Produto", "Especificações", "Arte", "Qtd", "Unit.", "Total"].map((h) => <th scope="col" key={h} className="text-left py-1.5 px-2 text-xs font-semibold text-gray-400 uppercase tracking-wide">{h === "Imagem" ? <span className="sr-only">Imagem</span> : h}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">
              {(q.items ?? []).map((item: any) => {
                const specPairs = buildSpecPairs(item.specifications);
                return <tr key={item.id}>
                  <td className="py-1.5 px-2">{item.productImage ? <button type="button" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300" onClick={() => setLightboxImg(item.productImage)} aria-label={`Ampliar imagem de ${item.productName}`}><img src={item.productImage} alt="" className="w-8 h-8 object-contain rounded border border-gray-100" /></button> : <div className="w-8 h-8 bg-gray-100 rounded flex items-center justify-center"><ImageIcon className="w-4 h-4 text-gray-300" aria-hidden="true" /></div>}</td>
                  <td className="py-1.5 px-2 font-semibold text-gray-800 align-top">{item.productName}</td>
                  <td className="py-1.5 px-2 text-[11px] text-gray-600 max-w-72 leading-4 align-top">{specPairs.length > 0 && <div className="space-y-0.5">{specPairs.map((pair, index) => <p key={index} className="block">{pair.label && <span className="text-gray-500">{pair.label} </span>}<span className={pair.label ? "text-gray-700" : "whitespace-pre-line text-gray-600"}>{pair.value}</span></p>)}</div>}</td>
                  <td className="py-1.5 px-2 align-top">{item.artFileUrl && <button type="button" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300" onClick={() => setLightboxImg(item.artFileUrl)} aria-label={`Ampliar arte de ${item.productName}`}><img src={item.artFileUrl} alt="" className="w-10 h-10 object-contain rounded border border-gray-100" /></button>}</td>
                  <td className="py-1.5 px-2 text-center align-top">{item.quantity}</td><td className="py-1.5 px-2 text-right align-top">{fmt(item.unitPrice)}</td><td className="py-1.5 px-2 font-semibold text-right align-top">{fmt(item.totalPrice)}</td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-white rounded-lg border border-gray-200 p-3">
        <div className="space-y-1 text-sm"><div className="flex justify-between"><span className="text-gray-600">Subtotal</span><span className="font-medium">{fmt(Number(q.total ?? 0) - Number(q.shippingPrice ?? 0) + Number(q.discountAmount ?? 0))}</span></div>{Number(q.discountAmount ?? 0) > 0 && <div className="flex justify-between text-green-600"><span>Desconto</span><span className="font-medium">- {fmt(q.discountAmount)}</span></div>}<div className="flex justify-between"><span className="text-gray-600">Frete / Entrega</span><span className="font-medium">{fmt(q.shippingPrice)}</span></div><div className="flex justify-between items-center bg-pink-600 text-white rounded-lg px-3 py-1 min-h-7 mt-2" aria-live="polite"><span className="font-semibold">TOTAL</span><span className="text-sm font-bold">{fmt(q.total)}</span></div></div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="bg-white rounded-lg border border-gray-200 p-3"><div className="flex items-center gap-2 mb-2"><Truck className="w-4 h-4 text-pink-600" /><h2 className="font-semibold text-gray-800">Entrega</h2></div><div className="grid grid-cols-2 gap-2 text-sm"><div><span className="text-gray-400 text-xs block">Método</span><span>{q.shippingLabel ?? q.shippingMethod ?? "Retirada na loja"}</span></div><div><span className="text-gray-400 text-xs block">Valor do frete</span><span>{fmt(q.shippingPrice)}</span></div>{q.deliveryAddress && <div><span className="text-gray-400 text-xs block">Endereço</span><span>{formatQuotationDeliveryAddress(q)}</span></div>}{q.shippingEstimatedDays && <div><span className="text-gray-400 text-xs block">Prazo estimado</span><span>{q.shippingEstimatedDays} dias</span></div>}{q.deliveryAddress && getQuotationDeliveryPostalCode(q) && <div><span className="text-gray-400 text-xs block">CEP</span><span>{getQuotationDeliveryPostalCode(q)}</span></div>}</div></section>
        <section className="bg-white rounded-lg border border-gray-200 p-3"><div className="flex items-center gap-2 mb-2"><CreditCard className="w-4 h-4 text-pink-600" /><h2 className="font-semibold text-gray-800">Condições Comerciais</h2></div><div className="grid grid-cols-2 gap-2 text-sm"><div><span className="text-gray-400 text-xs block">Forma de pagamento</span><span>{PAYMENT_LABELS[q.paymentMethod ?? ""] ?? q.paymentMethod ?? ""}</span></div>{q.productionDeadline && <div><span className="text-gray-400 text-xs block">Prazo de produção</span><span>{q.productionDeadline} dias úteis</span></div>}{q.quotationValidity && <div><span className="text-gray-400 text-xs block">Validade</span><span>{q.quotationValidity} dias</span></div>}<div><span className="text-gray-400 text-xs block">Expira em</span><span>{fmtDate(q.expiresAt)}</span></div></div></section>
      </div>

      <section id="quotation-legal-terms" className="pt-2 text-[11px] text-gray-600 leading-snug space-y-0.5" aria-label="Condições fixas do orçamento">
        <div className="no-print mb-2 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-gray-700">Condições do orçamento</p>
          {canEditLegalTerms && !isEditingLegalTerms && <Button type="button" variant="outline" size="sm" className="h-7 gap-1 border-pink-200 text-pink-700 hover:bg-pink-50" onClick={() => { setLegalTermsDraft(currentLegalTerms); setIsEditingLegalTerms(true); }}><Edit className="h-3.5 w-3.5" aria-hidden="true" />Editar condições</Button>}
        </div>
        {isEditingLegalTerms ? (
          <div className="no-print rounded-lg border border-pink-200 bg-pink-50/40 p-3">
            <label htmlFor="quotation-legal-terms" className="mb-2 block text-xs font-semibold text-gray-800">Condições exibidas na tela e na impressão</label>
            <textarea id="quotation-legal-terms" value={legalTermsDraft} onChange={(event) => setLegalTermsDraft(event.target.value)} className="min-h-44 w-full resize-y rounded-md border border-pink-200 bg-white p-3 text-sm leading-6 text-gray-800 outline-none focus-visible:border-pink-500 focus-visible:ring-2 focus-visible:ring-pink-100" aria-describedby="quotation-legal-terms-help" />
            <p id="quotation-legal-terms-help" className="mt-2 text-xs text-gray-500">Use uma linha em branco para separar os parágrafos. As alterações só serão aplicadas após confirmação.</p>
            <div className="mt-3 flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setShowLegalTermsSaveConfirm(true)}>Concluir edição</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-0.5">
            {legalTermsParagraphs.map((paragraph, index) => {
              const separatorIndex = paragraph.indexOf(":");
              return <p key={`${index}-${paragraph.slice(0, 24)}`}>{separatorIndex >= 0 ? <><strong>{paragraph.slice(0, separatorIndex + 1)}</strong>{paragraph.slice(separatorIndex + 1)}</> : paragraph}</p>;
            })}
          </div>
        )}
        {q.commercialNotes && <div className="mt-2 rounded border border-pink-100 bg-pink-50/40 px-3 py-2 whitespace-pre-line text-gray-700"><strong>Observações / Termos personalizados:</strong><br />{q.commercialNotes}</div>}
      </section>

      <AlertDialog open={showLegalTermsSaveConfirm} onOpenChange={setShowLegalTermsSaveConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Salvar alterações das condições?</AlertDialogTitle>
            <AlertDialogDescription>Ao salvar, o novo texto ficará registrado neste orçamento e será usado tanto na tela quanto na impressão. Se não salvar, será mantido o último texto registrado.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updateLegalTerms.isPending} onClick={() => { setLegalTermsDraft(currentLegalTerms); setIsEditingLegalTerms(false); }}>Não salvar</AlertDialogCancel>
            <AlertDialogAction className="bg-pink-600 hover:bg-pink-700" disabled={updateLegalTerms.isPending || !legalTermsDraft.trim()} onClick={() => updateLegalTerms.mutate({ id: q.id, legalTerms: legalTermsDraft.trim() })} aria-busy={updateLegalTerms.isPending}>{updateLegalTerms.isPending ? "Salvando..." : "Salvar alterações"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Modal de conversão */}
      <AlertDialog open={showConvertConfirm} onOpenChange={setShowConvertConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Converter em Pedido?</AlertDialogTitle>
            <AlertDialogDescription>
              Todos os dados deste orçamento (cliente, produtos, preços, frete e condições) serão clonados para um novo pedido. O orçamento permanecerá vinculado ao pedido para rastreabilidade.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-pink-600 hover:bg-pink-700"
              onClick={() => convertToOrder.mutate({ id: q.id })}
              aria-busy={convertToOrder.isPending}
            >
              Confirmar Conversão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showEmailConfirm} onOpenChange={setShowEmailConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enviar orçamento por e-mail?</AlertDialogTitle>
            <AlertDialogDescription>
              O orçamento {q.quotationNumber} será enviado para {q.clientEmail}. O e-mail incluirá itens, total, validade e condições comerciais.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sendEmail.isPending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-pink-600 hover:bg-pink-700"
              disabled={sendEmail.isPending}
              onClick={() => sendEmail.mutate({ id: q.id })}
              aria-busy={sendEmail.isPending}
            >
              {sendEmail.isPending ? "Enviando..." : "Confirmar envio"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Lightbox */}
      {lightboxImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center cursor-pointer"
          onClick={() => setLightboxImg(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Prévia ampliada da imagem"
        >
          <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(event) => event.stopPropagation()}>
            <button type="button" className="absolute right-2 top-2 rounded-full bg-white/90 p-2 text-slate-700 shadow transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300" onClick={() => setLightboxImg(null)} aria-label="Fechar prévia da imagem">×</button>
            <img src={lightboxImg} alt="Arte" className="max-h-[90vh] max-w-[90vw] rounded-lg object-contain" />
          </div>
        </div>
      )}
    </div>
    </QuotationDetailShell>
  );
}
