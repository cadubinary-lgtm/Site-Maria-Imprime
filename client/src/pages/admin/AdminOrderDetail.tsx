import { useState, useRef, useEffect } from "react";
import { useRoute, useLocation, useSearch } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Loader2, ChevronLeft, Package, User, DollarSign, Truck, CheckCircle2, Banknote, CreditCard, QrCode,
  Download, FileImage, Upload, Trash2, Eye, ImagePlus, X, Printer, FileText,
  Ruler, Layers, Weight, StickyNote, AlertCircle, Clock, CheckCircle, PlayCircle, ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import { normalizeArtworkUploadMode, artworkModeLabel } from "@/lib/artwork-upload-mode";
import { ORDER_STATUS } from "./AdminOrders";
import { OrderItemSpecs } from "@/components/OrderItemSpecs";
import { ThermalLabelButton } from "@/components/expedition/ThermalLabelButton";
import { OrderShippingPanel } from "@/components/orders/OrderShippingPanel";
import { DeliveryConfirmationDialog, type DeliveryProtocol } from "@/components/orders/DeliveryConfirmationDialog";
import { ShippingLabelViewer } from "@/components/orders/ShippingLabelViewer";
import AdminLayout from "@/components/AdminLayout";
import AdminPageHeader from "@/components/AdminPageHeader";
import { getAdminMenuParentTarget } from "@/lib/adminNavigation";
import { getOrderPaymentStage } from "@shared/order-payment-stage";
import { PRE_PRODUCTION_STATUS_COLORS, PRODUCTION_STATUS_COLORS } from "@/lib/statusStyles";
import { OrderItemWorkflowCard, getInitiallyCollapsedItemIndexes, getWorkflowItemStatus, isItemSentToProduction } from "@/components/orders/OrderItemWorkflowCard";
import {
  deleteWhatsAppTemplates as deletePersistedWhatsAppTemplates,
  loadWhatsAppTemplates,
  saveWhatsAppTemplate as savePersistedWhatsAppTemplate,
} from "@/lib/whatsappTemplates";

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Formata telefone para (XX) XXXXX-XXXX ou (XX) XXXX-XXXX */
function formatPhone(phone?: string | null): string {
  if (!phone) return "Não informado";
  const cleaned = phone.replace(/\D/g, "");
  // Remove +55 se vier com código do país (13 dígitos = +55 + 11)
  const local = cleaned.startsWith("55") && cleaned.length > 11 ? cleaned.slice(2) : cleaned;
  if (local.length === 11) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  } else if (local.length === 10) {
    return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  return phone;
}

/** Formata CPF/CNPJ para exibição */
function formatCpfCnpj(doc?: string | null): string {
  if (!doc) return "Não informado";
  const cleaned = doc.replace(/\D/g, "");
  if (cleaned.length === 11) {
    // CPF: XXX.XXX.XXX-XX
    return `${cleaned.slice(0, 3)}.${cleaned.slice(3, 6)}.${cleaned.slice(6, 9)}-${cleaned.slice(9)}`;
  } else if (cleaned.length === 14) {
    // CNPJ: XX.XXX.XXX/XXXX-XX
    return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 5)}.${cleaned.slice(5, 8)}/${cleaned.slice(8, 12)}-${cleaned.slice(12)}`;
  }
  return doc;
}

function getAdminStatusSteps(order: any) {
  const isPickup = order.shippingMethod === "retirada" || order.shippingMethod === "pickup" || !order.deliveryStreet;
  const isInProduction = ["em_producao", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"].includes(order.status);
  const paymentStep = { key: getOrderPaymentStage(order) };
  const base = [
    paymentStep,
    { key: "analisando" },
    ...(!isInProduction ? [{ key: "com_problemas" }] : []),
    { key: "em_producao" },
  ];
  return isPickup
    ? [...base, { key: "pronto_retirada" }, { key: "entregue" }]
    : [...base, { key: "pronto_entrega" }, { key: "saiu_entrega" }, { key: "em_transporte" }, { key: "entregue" }];
}

const STATUS_OPTIONS = [
  ...Object.entries(ORDER_STATUS)
    .filter(([value]) => value !== "aguardando_pagamento")
    .flatMap(([value, cfg]) => [
      { value, label: cfg.label },
      // O gatilho fica imediatamente acima do status canônico.
      ...(value === "analisando"
        ? [{ value: "liberado_para_analise", label: "Liberado para análise" }]
        : []),
    ]),
];

const PRODUCTION_TAGS: Record<string, { label: string; className: string }> = {
  pendente: { label: "Pendente", className: PRODUCTION_STATUS_COLORS.pendente },
  impresso: { label: "Impresso", className: PRODUCTION_STATUS_COLORS.impresso },
  acabamento_finalizado: { label: "Acabamento Finalizado", className: PRODUCTION_STATUS_COLORS.acabamento_finalizado },
  encerrado: { label: "Encerrado", className: PRODUCTION_STATUS_COLORS.encerrado },
};

const PRE_PRODUCTION_OPTIONS = [
  { value: "aguardando_liberacao_comercial", label: "Aguardando Liberação", icon: Clock, color: PRE_PRODUCTION_STATUS_COLORS.aguardando_liberacao_comercial },
  { value: "liberado_analise",              label: "Analisar",                      icon: Clock, color: PRE_PRODUCTION_STATUS_COLORS.liberado_analise },
  { value: "ajustar_arte",                  label: "Ajuste Interno (Designer)",      icon: AlertCircle, color: PRE_PRODUCTION_STATUS_COLORS.ajustar_arte },
  { value: "aguardando_reenvio_arquivo",    label: "Aguardando Reenvio do Cliente",  icon: Clock, color: PRE_PRODUCTION_STATUS_COLORS.aguardando_reenvio_arquivo },
  { value: "aguardando_aprovacao_cliente",  label: "Aguardando Aprovação do Cliente", icon: Clock, color: PRE_PRODUCTION_STATUS_COLORS.aguardando_aprovacao_cliente },
  { value: "nova_arte_reenviada",           label: "Nova Arte Recebida",             icon: AlertCircle, color: PRE_PRODUCTION_STATUS_COLORS.nova_arte_reenviada },
  { value: "arte_final_aprovada",           label: "Arte Final Aprovada pelo cliente", icon: CheckCircle, color: PRE_PRODUCTION_STATUS_COLORS.arte_final_aprovada },
  { value: "em_producao",                   label: "Em Produção",                      icon: CheckCircle, color: PRE_PRODUCTION_STATUS_COLORS.em_producao },
];

const RECEIVED_PAYMENT_OPTIONS = [
  { value: "dinheiro", label: "Dinheiro", icon: Banknote },
  { value: "pix", label: "Pix", icon: QrCode },
  { value: "cartao_credito", label: "Crédito", icon: CreditCard },
  { value: "cartao_debito", label: "Débito", icon: CreditCard },
  { value: "transferencia", label: "Transferência", icon: DollarSign },
] as const;

type ReceivedPaymentMethod = (typeof RECEIVED_PAYMENT_OPTIONS)[number]["value"];

/** Status do pedido que bloqueiam a pré-impressão */
const LOCKED_ORDER_STATUSES = ["aguardando_pagamento", "pagamento_aprovado", "pagamento_retirada"];

function fileNameFromUrl(url: string): string {
  try {
    const parts = url.split("/");
    const raw = decodeURIComponent(parts[parts.length - 1] ?? "arquivo");
    // Remove prefixo de timestamp: "1784159743746-nome.cdr" → "nome.cdr"
    const withoutTimestamp = raw.replace(/^\d{10,}-/, '');
    // Remove hash de unicidade adicionado pelo storagePut: "nome_21ba3d1b.cdr" → "nome.cdr"
    const withoutHash = withoutTimestamp.replace(/_[0-9a-f]{8}(\.[^.]+)$/, '$1');
    return withoutHash || raw;
  } catch { return "arquivo"; }
}

/** O backend sugere o nome RIP; este fallback impede downloads legados sem extensão. */
function ensureDownloadExtension(fileName: string, sourceUrl: string): string {
  if (/\.[a-z0-9]{1,12}$/i.test(fileName)) return fileName;
  const sourceName = fileNameFromUrl(sourceUrl);
  const extension = sourceName.match(/\.[a-z0-9]{1,12}$/i)?.[0]?.toLowerCase() ?? ".bin";
  return `${fileName}${extension}`;
}

function getDownloadFileType(name: string): { description: string; mimeType: string; extension: string } {
  const extension = name.match(/\.([a-z0-9]{1,12})$/i)?.[1]?.toLowerCase() ?? "bin";
  const fileTypes: Record<string, { description: string; mimeType: string }> = {
    png: { description: "Imagem PNG", mimeType: "image/png" },
    jpg: { description: "Imagem JPEG", mimeType: "image/jpeg" },
    jpeg: { description: "Imagem JPEG", mimeType: "image/jpeg" },
    pdf: { description: "Documento PDF", mimeType: "application/pdf" },
    cdr: { description: "Arquivo CorelDRAW", mimeType: "application/octet-stream" },
    ai: { description: "Arquivo Adobe Illustrator", mimeType: "application/postscript" },
    eps: { description: "Arquivo EPS", mimeType: "application/postscript" },
    svg: { description: "Imagem SVG", mimeType: "image/svg+xml" },
    tif: { description: "Imagem TIFF", mimeType: "image/tiff" },
    tiff: { description: "Imagem TIFF", mimeType: "image/tiff" },
    webp: { description: "Imagem WEBP", mimeType: "image/webp" },
  };
  return { extension, ...(fileTypes[extension] ?? { description: "Arquivo de arte", mimeType: "application/octet-stream" }) };
}

type SaveFilePickerWindow = Window & {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types?: Array<{ description: string; accept: Record<string, string[]> }>;
  }) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;
};
async function downloadFile(url: string, name: string, onLegacyError?: () => void) {
  try {
    // O seletor precisa abrir antes de qualquer await para o navegador reconhecê-lo
    // como resultado direto do clique do operador e mostrar "Salvar como".
    const picker = (window as SaveFilePickerWindow).showSaveFilePicker;
    let fileHandle: Awaited<ReturnType<NonNullable<SaveFilePickerWindow["showSaveFilePicker"]>>> | null = null;
    if (picker) {
      try {
        const fileType = getDownloadFileType(name);
        fileHandle = await picker({
          suggestedName: name,
          types: [{ description: fileType.description, accept: { [fileType.mimeType]: [`.${fileType.extension}`] } }],
        });
      } catch (pickerError) {
        if (pickerError instanceof DOMException && pickerError.name === "AbortError") return;
        console.warn("[downloadFile] File System Access indisponível:", pickerError);
      }
    }

    const resp = await fetch(url);
    if (!resp.ok) {
      // Se 403 em arquivo legado com espaços, acionar callback de toast
      if (resp.status === 403 && onLegacyError) {
        onLegacyError();
        return;
      }
      throw new Error(`HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    if (fileHandle) {
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      return;
    }
    // Fallback para navegadores sem showSaveFilePicker: mantém o nome sugerido.
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
  } catch (err) {
    console.error("[downloadFile] error:", err);
    window.open(url, "_blank");
  }
}

const EXT_COLORS: Record<string, string> = {
  PDF: "bg-red-100 text-red-700", AI: "bg-orange-100 text-orange-700",
  PSD: "bg-blue-100 text-blue-700", CDR: "bg-green-100 text-green-700",
  EPS: "bg-orange-100 text-orange-700", SVG: "bg-teal-100 text-teal-700",
  JPG: "bg-yellow-100 text-yellow-700", JPEG: "bg-yellow-100 text-yellow-700",
  PNG: "bg-indigo-100 text-indigo-700",
};

// ─── Coluna 2: Arquivo do item ───────────────────────────────────────────────
function ItemFileColumn({
  artFileUrl, showArtworkUpload, artworkUploadMode, onLightbox, preProductionStatus, orderItemId, orderId,
}: {
  artFileUrl?: string | null;
  showArtworkUpload?: boolean | null;
  artworkUploadMode?: string | null;
  onLightbox: (url: string) => void;
  preProductionStatus?: string;
  orderItemId?: number;
  orderId?: number;
}) {
  const utils = trpc.useUtils();
  const logDownloadMutation = trpc.checkout.logArtDownload.useMutation({
    onSuccess: () => utils.checkout.getOrderItemLogs.invalidate({ orderItemId }),
  });
  const downloadMetadataQuery = trpc.admin.getOrderItemDownloadMetadata.useQuery(
    { orderId: orderId ?? 0, orderItemId: orderItemId ?? 0 },
    { enabled: Boolean(orderId && orderItemId && artFileUrl), staleTime: 60_000 },
  );
  const preflightQuery = trpc.web2print.preflight.useQuery(
    { orderId: orderId ?? 0, orderItemId: orderItemId ?? 0 },
    { enabled: Boolean(orderId && orderItemId && artFileUrl), staleTime: 60_000 },
  );
  const upscaleMutation = trpc.web2print.upscaleImage.useMutation({
    onSuccess: (result) => toast.info(result.message),
    onError: (error) => toast.error(error.message),
  });
  const isDownloadMetadataLoading = Boolean(orderId && orderItemId && artFileUrl)
    && (downloadMetadataQuery.isLoading || downloadMetadataQuery.isFetching)
    && !downloadMetadataQuery.data;

  // Buscar histórico de versões (logs de reenvio) para exibir versões anteriores
  // Usamos os logs do item para detectar reenvios — por simplicidade, o artFileUrl atual é sempre a versão mais recente
  const isNewArt = preProductionStatus === "nova_arte_reenviada";

  const normalizedArtworkMode = normalizeArtworkUploadMode(artworkUploadMode, showArtworkUpload);
  if (normalizedArtworkMode === "hidden") {
    return (
      <div className="flex min-h-[100px] flex-col items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-4 text-center">
        <FileImage className="mb-1.5 h-8 w-8 text-emerald-500" />
        <p className="text-xs font-semibold text-emerald-700">{artworkModeLabel(normalizedArtworkMode)}</p>
        <p className="mt-1 text-[11px] text-emerald-600">Este produto não exige upload do cliente.</p>
      </div>
    );
  }

  if (!artFileUrl) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[100px] text-gray-300">
        <FileImage className="w-8 h-8 mb-1.5 opacity-40" />
        <p className="text-xs text-gray-400">Sem arquivo</p>
      </div>
    );
  }

  const name = fileNameFromUrl(artFileUrl);
  const isImage = /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(name);
  const isPdf = /\.pdf$/i.test(name);
  const ext = (name.split(".").pop() ?? "FILE").toUpperCase();
  const badgeColor = EXT_COLORS[ext] ?? "bg-gray-100 text-gray-700";
  const storageKey = artFileUrl.replace('/manus-storage/', '');
  const isLegacyFile = storageKey.includes(' ');

  async function handleDownload() {
    // Registrar log de download quando status é nova_arte_reenviada
    if (isNewArt && orderItemId && orderId) {
      logDownloadMutation.mutate({ orderItemId, orderId });
    }
    try {
      const metadata = orderItemId && orderId
        ? downloadMetadataQuery.data
        : { downloadUrl: artFileUrl!, fileName: name };
      if (!metadata) {
        throw new Error("Preparando o nome RIP do arquivo. Aguarde um instante e tente novamente.");
      }
      const fileName = ensureDownloadExtension(metadata.fileName, artFileUrl!);
      await downloadFile(
        metadata.downloadUrl,
        fileName,
        isLegacyFile
          ? () => toast.error(
              'Arquivo legado inacessível',
              {
                description:
                  'Este arquivo foi enviado com espaços no nome e está inacessível devido a uma limitação do servidor. Utilize o botão "Solicitar Reenvio de Arte" para atualizar o arquivo com o cliente.',
                duration: 8000,
              }
            )
          : undefined
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível preparar o download");
    }
  }

  return (
    <div className="space-y-2">
      {/* Badge de alerta: Nova Arte Reenviada */}
      {isNewArt && (
        <div className="flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5 mb-1">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wide">⚠️ NOVA ARTE REENVIADA</span>
        </div>
      )}

      {/* Label de versão */}
      {isNewArt && (
        <p className="text-[10px] font-semibold text-amber-700 uppercase tracking-wide">Versão 2 (Atual)</p>
      )}

      {/* Miniatura */}
      {isImage ? (
        <div
          className="relative group cursor-pointer rounded-lg overflow-hidden border border-gray-200 bg-gray-50 w-[90%] max-w-[320px] aspect-[4/3]"
          onClick={() => onLightbox(artFileUrl)}
        >
          <img
            src={artFileUrl} alt={name}
            className="w-full h-full object-contain transition-transform group-hover:scale-105"
            onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
          />
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
            <Eye className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
          </div>
        </div>
      ) : isPdf ? (
        <div
          className="flex flex-col items-center justify-center cursor-pointer rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 transition-colors w-[90%] max-w-[320px] aspect-[4/3]"
          onClick={() => onLightbox(artFileUrl)}
        >
          <FileImage className="w-8 h-8 text-red-500 mb-1" />
          <p className="text-[10px] font-semibold text-red-600">Ver PDF</p>
        </div>
      ) : (
        <div
          className="flex flex-col items-center justify-center rounded-lg border border-gray-200 bg-gray-50 w-[90%] max-w-[320px] aspect-[4/3]"
        >
          <span className={`text-xs font-bold px-2 py-1 rounded ${badgeColor}`}>{ext}</span>
          <p className="text-[10px] text-gray-500 mt-1">Arquivo</p>
        </div>
      )}

      {/* Nome + botões */}
      <div className="flex items-center gap-1.5">
        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded flex-shrink-0 ${badgeColor}`}>{ext}</span>
        <p className="text-xs text-gray-700 truncate flex-1 max-w-[90px]" title={name}>{name}</p>
      </div>
      {preflightQuery.data && (
        <div className="rounded-lg border border-gray-100 bg-gray-50 px-2.5 py-2 text-[10px] text-gray-700">
          <p className="font-bold uppercase tracking-wide">Preflight técnico</p>
          <p className="mt-0.5">{preflightQuery.data.dpi ? `${preflightQuery.data.dpi} DPI` : "Resolução não identificada"}{preflightQuery.data.widthPx ? ` · ${preflightQuery.data.widthPx} × ${preflightQuery.data.heightPx}px` : ""}</p>
          <p className="mt-0.5">Cor: {preflightQuery.data.colorMode}</p>
          {preflightQuery.data.issues.map((issue) => <p key={issue} className="mt-1 font-medium">• {issue}</p>)}
          {preflightQuery.data.isProfessional && <p className="mt-1">Arquivo profissional detectado. A conferência final deve ser feita no RIP.</p>}
          {preflightQuery.data.quality === "poor" && isImage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-2 h-7 w-full border-red-300 text-[10px] text-red-700 hover:bg-red-100"
              disabled={upscaleMutation.isPending}
              onClick={() => orderId && orderItemId && upscaleMutation.mutate({ orderId, orderItemId })}
            >
              {upscaleMutation.isPending ? "Enviando para IA..." : "Melhorar Resolução com IA"}
            </Button>
          )}
        </div>
      )}
      <div className="flex gap-1">
        {(isImage || isPdf) && (
          <Button variant="outline" size="sm" className="h-7 text-xs gap-1 px-2 text-blue-600 border-blue-200 hover:bg-blue-50"
            onClick={() => onLightbox(artFileUrl)}>
            <Eye className="w-3 h-3" /> Ver
          </Button>
        )}
        <Button variant="outline" size="sm"
          className={`h-7 text-xs gap-1 px-2 ${isNewArt ? "text-amber-700 border-amber-300 hover:bg-amber-50" : "text-gray-600 hover:bg-gray-50"}`}
          title={isDownloadMetadataLoading ? "Preparando download" : "Baixar arquivo com nome RIP"}
          onClick={handleDownload}
          disabled={isDownloadMetadataLoading}>
          {isDownloadMetadataLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />} {isDownloadMetadataLoading ? "Preparando..." : "Baixar"}
        </Button>
      </div>
    </div>
  );
}

const ART_PREVIEW_STATUS_LABELS: Record<string, string> = {
  enviada: "Enviada",
  aguardando_aprovacao: "Aguardando aprovação",
  ajustes_solicitados: "Ajustes solicitados",
  arte_final_aprovada: "Arte final aprovada",
  aprovada: "Aprovada",
  rejeitada: "Rejeitada",
};

function getArtPreviewStatus(status?: string | null) {
  const normalized = status || "enviada";
  return {
    label: ART_PREVIEW_STATUS_LABELS[normalized] ?? normalized.replaceAll("_", " "),
    className: normalized === "arte_final_aprovada" || normalized === "aprovada"
      ? "bg-green-100 text-green-700 border-green-200"
      : normalized === "ajustes_solicitados" || normalized === "rejeitada"
        ? "bg-amber-100 text-amber-700 border-amber-200"
        : normalized === "aguardando_aprovacao"
          ? "bg-blue-100 text-blue-700 border-blue-200"
          : "bg-gray-100 text-gray-600 border-gray-200",
  };
}

// ─── Coluna 3: Prévia da Arte (independente por item) ───────────────────────
// pendingPreviewFile e pendingPreviewNotes são controlados pelo pai (ItemPreviewSection)
// para que o botão "Enviar para o Cliente" possa disparar o upload junto com a ação de correção
function ArtPreviewColumn({
  orderId, orderItemId, previews, previewsLoading, onLightbox, onRefresh, disabled = false,
  pendingFile, pendingNotes, onPendingFileChange, onPendingNotesChange, selectedStatus,
}: {
  orderId: number; orderItemId: number; previews: any[]; previewsLoading: boolean;
  onLightbox: (url: string) => void; onRefresh: () => void;
  pendingFile: File | null; pendingNotes: string;
  onPendingFileChange: (f: File | null) => void; onPendingNotesChange: (n: string) => void;
  selectedStatus?: string; disabled?: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);
  const [pendingLightbox, setPendingLightbox] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const deletePreviewMutation = trpc.checkout.deleteArtPreview.useMutation({
    onSuccess: () => { onRefresh(); toast.success("Prévia removida"); },
    onError: (err) => toast.error(err.message || "Erro ao remover prévia"),
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    onPendingFileChange(file);
    if (fileRef.current) fileRef.current.value = "";
  };

  const acceptDroppedFile = (file: File | null) => {
    if (!file || !file.type.startsWith("image/")) {
      toast.error("Selecione uma imagem JPG, PNG, WEBP ou GIF.");
      return;
    }
    onPendingFileChange(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    acceptDroppedFile(e.dataTransfer.files?.[0] ?? null);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find(it => it.type.startsWith("image/"));
    if (!imageItem) return;
    e.preventDefault();
    const blob = imageItem.getAsFile();
    if (!blob) return;
    // Cria um File com nome descritivo baseado na data/hora
    const ext = blob.type === "image/png" ? "png" : blob.type === "image/jpeg" ? "jpg" : "webp";
    const now = new Date();
    const ts = `${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}${String(now.getSeconds()).padStart(2,'0')}`;
    const file = new File([blob], `print_${ts}.${ext}`, { type: blob.type });
    onPendingFileChange(file);
    toast.success("🖼️ Imagem colada da área de transferência!");
  };

  return (
    <>
    <div className={`space-y-3 ${disabled ? "pointer-events-none opacity-70" : ""}`}>
      {/* Upload — seleção local ou Ctrl+V; envio acontece via "Enviar para o Cliente" */}
      <div
        ref={dropZoneRef}
        className={`rounded-lg border p-2 transition-colors focus-within:ring-2 focus-within:ring-gray-300 focus-within:ring-offset-1 ${isDragging ? "border-gray-300 bg-gray-100" : "border-gray-100 bg-gray-50"}`}
        onPaste={handlePaste}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        tabIndex={0}
        title="Arraste uma imagem, clique em Anexar ou cole com Ctrl+V"
      >
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={handleFileSelect} aria-label="Selecionar prévia da arte" />
        {!pendingFile && (
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" className="h-7 shrink-0 gap-1 bg-pink-600 px-2.5 text-xs hover:bg-pink-700" onClick={() => fileRef.current?.click()}>
              <Upload className="h-3 w-3" aria-hidden="true" /> Anexar
            </Button>
            <div className="min-w-0 flex-1">
              <Textarea
                placeholder="Arraste, solte ou cole uma imagem (Ctrl + V)"
                value={pendingNotes}
                onChange={(e) => onPendingNotesChange(e.target.value)}
                rows={1}
                className="h-7 min-h-7 resize-none bg-white py-1 text-[11px]"
                aria-label="Observação da prévia e área para Ctrl V"
              />
              <p className="mt-0.5 truncate text-[9px] text-gray-400">JPG/PNG · até 10MB · arraste a imagem para cá</p>
            </div>
          </div>
        )}
        
        {pendingFile && (
          <div className="space-y-2">
            <img
              src={URL.createObjectURL(pendingFile)}
              alt="Prévia da arte selecionada"
              className="w-[45%] max-w-[160px] ml-0 mr-auto max-h-32 object-contain rounded border border-pink-200 bg-white cursor-zoom-in hover:opacity-90 transition-opacity"
              onClick={() => setPendingLightbox(true)}
              title="Clique para ampliar em tela cheia"
            />
            <button
              type="button"
              className="w-full py-1.5 text-sm bg-gray-100 hover:bg-red-50 text-gray-600 hover:text-red-600 rounded transition-colors"
              onClick={() => onPendingFileChange(null)}
              aria-label="Remover prévia da arte selecionada"
            >
              Excluir
            </button>
          </div>
        )}
        
        {pendingFile && (
          <p className="text-[10px] text-orange-600 font-medium">
            {selectedStatus === "arte_final_aprovada"
              ? '✅ Arquivo selecionado. Clique em "Salvar" para enviar a prévia da arte final para o cliente e liberar para a produção.'
              : '⚠️ Arquivo selecionado. Clique em "Enviar para o Cliente" para confirmar o envio.'}
          </p>
        )}
      </div>

      {/* Galeria de prévias */}
      {previewsLoading ? (
        <div className="flex justify-center py-2"><Loader2 className="w-4 h-4 animate-spin text-gray-400" /></div>
      ) : previews.length === 0 ? (
        <div className="text-center py-2 text-gray-400">
          <ImagePlus className="w-5 h-5 mx-auto mb-0.5 opacity-30" />
          <p className="text-[10px]">Nenhuma prévia enviada</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {[...previews].reverse().map((p: any, index: number) => {
            const previewStatus = getArtPreviewStatus(p.status);
            return (
              <div key={p.id} className="min-w-0 space-y-1.5 w-full">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="shrink-0 text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
                    Versão {index + 1}
                  </p>
                  <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold ${previewStatus.className}`}>
                    {previewStatus.label}
                  </span>
                </div>
                <div
                  className="relative group cursor-pointer rounded-lg overflow-hidden border border-gray-200 bg-gray-50 w-full aspect-[4/3]"
                  role="button"
                  tabIndex={0}
                  aria-label={`Abrir prévia da arte versão ${index + 1}`}
                  onClick={() => onLightbox(p.imageUrl)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") onLightbox(p.imageUrl);
                  }}
                >
                  <img
                    src={p.imageUrl}
                    alt={`Prévia da arte — versão ${index + 1}`}
                    className="w-full h-full object-contain transition-transform group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center">
                    <Eye className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                  </div>
                  <div className="absolute bottom-1.5 right-1.5 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      aria-label={`Excluir prévia da arte versão ${index + 1}`}
                      className="w-7 h-7 bg-white rounded-full shadow flex items-center justify-center"
                      onClick={(event) => {
                        event.stopPropagation();
                        deletePreviewMutation.mutate({ previewId: p.id });
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-red-500" />
                    </button>
                  </div>
                </div>
                {p.notes && <p className="text-[10px] text-gray-500 line-clamp-2">{p.notes}</p>}
              </div>
            );
          })}
        </div>
      )}
    </div>

    {/* Lightbox tela cheia para imagem pendente */}
    {pendingLightbox && pendingFile && (
      <div
        className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4"
        onClick={() => setPendingLightbox(false)}
      >
        <div className="relative max-w-[95vw] max-h-[95vh]" onClick={(e) => e.stopPropagation()}>
          <img
            src={URL.createObjectURL(pendingFile)}
            alt="Prévia ampliada"
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
          />
          <button
            className="absolute -top-3 -right-3 w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-lg hover:bg-gray-100 transition-colors"
            onClick={() => setPendingLightbox(false)}
            title="Fechar"
          >
            <X className="w-4 h-4 text-gray-700" />
          </button>
          <p className="text-center text-white/60 text-xs mt-2">Clique fora ou no X para fechar · {pendingFile.name}</p>
        </div>
      </div>
    )}
    </>
  );
}

const PROOF_TERM = `Layout para aprovação! Favor conferir todas as informações contidas no layout. A aprovação do layout é de inteira responsabilidade do cliente a verificação de possíveis erros ortográficos ou de identidade. Cores dos produtos e materiais poderão sofrer variações de 15% para mais ou 15% para menos. Após confirmação, não nos responsabilizamos por erros. Obrigado pela compreensão!`;
function PreImpressaoColumn({
  orderId, orderItemId, productName, preProductionStatus, correctionAction, pendingPreviewFile, pendingPreviewNotes, onPreviewUploaded, onSelectedStatusChange, orderStatus, totalItems, onCollapseItem, onProductionComplete, disabled = false, canAdminEditSentStatus = false,
}: {
  orderId: number; orderItemId: number; productName?: string | null; preProductionStatus: string; correctionAction?: string | null;
  pendingPreviewFile: File | null; pendingPreviewNotes: string;
  onPreviewUploaded: () => void;
  onSelectedStatusChange?: (s: string) => void;
  orderStatus?: string;
  totalItems?: number;
  onCollapseItem?: () => void;
  onProductionComplete?: () => void;
  disabled?: boolean;
  canAdminEditSentStatus?: boolean;
}) {
  // totalItems: quando > 1, o botão Produzir apenas marca arte_final_aprovada sem mudar status global
  const isCommercialLocked = LOCKED_ORDER_STATUSES.includes(orderStatus ?? "");
  const itemIsSentToProduction = isItemSentToProduction(preProductionStatus);
  // `disabled` bloqueia todo o card na Pré-impressão; no detalhe geral, o Admin
  // pode reabrir somente este seletor, mantendo upload, aprovação e comunicação bloqueados.
  const statusControlDisabled = disabled && !canAdminEditSentStatus;
  const isReworking = ["rework", "refazer", "refazendo_material", "pedido_sendo_refeito"].includes(String(correctionAction ?? "")) || preProductionStatus === "refazendo_material" || orderStatus === "com_problemas";
  // Quando o pedido está bloqueado comercialmente, exibe sempre o status de espera
  const effectiveStatus = isCommercialLocked ? "aguardando_liberacao_comercial" : preProductionStatus;
  const [selected, setSelected] = useState(effectiveStatus);
  const [whatsappMessage, setWhatsappMessage] = useState("");
  const whatsappMessageRef = useRef<HTMLTextAreaElement>(null);
  const [whatsappTemplates, setWhatsappTemplates] = useState<Array<{ name: string; message: string }>>(() => {
    return loadWhatsAppTemplates(window.localStorage);
  });
  const [selectedWhatsAppTemplate, setSelectedWhatsAppTemplate] = useState("");
  const [activeTemplateIndexes, setActiveTemplateIndexes] = useState<number[]>([]);
  const [confirmTemplateDeletion, setConfirmTemplateDeletion] = useState(false);
  
  // ─── Sincronizar estado local com mudanças de orderStatus (reatividade em tempo real) ───
  useEffect(() => {
    const newEffectiveStatus = isCommercialLocked ? "aguardando_liberacao_comercial" : preProductionStatus;
    setSelected(newEffectiveStatus);
    onSelectedStatusChange?.(newEffectiveStatus);
  }, [orderStatus, preProductionStatus, isCommercialLocked, onSelectedStatusChange]);
  
  // Notifica o pai quando o status muda (para alerta dinâmico na col de prévia)
  const handleSelectedChange = (v: string) => {
    if (v === "refazendo_material" && canAdminEditSentStatus) {
      setPendingReworkStatus(v);
      setShowReworkConfirm(true);
      return;
    }
    if (v === "entregue" && canAdminEditSentStatus) {
      setShowDeliveryConfirm(true);
      return;
    }
    setSelected(v);
    onSelectedStatusChange?.(v);
    if (canAdminEditSentStatus && (itemIsSentToProduction || isReworking)) {
      mutation.mutate({ orderItemId, preProductionStatus: v as any, adminOverride: true });
    }
  };
  const [requireResend, setRequireResend] = useState(false);
  const [sendProof, setSendProof] = useState(false);
  const [isSendingToClient, setIsSendingToClient] = useState(false);
  const [showProductionConfirm, setShowProductionConfirm] = useState(false);
  const [showReworkConfirm, setShowReworkConfirm] = useState(false);
  const [pendingReworkStatus, setPendingReworkStatus] = useState<string | null>(null);
  const [showDeliveryConfirm, setShowDeliveryConfirm] = useState(false);
  const [arteFinalAprovada, setArteFinalAprovada] = useState(false);
  const utils = trpc.useUtils();
  const { data: whatsappOrder } = trpc.checkout.getOrderById.useQuery({ id: orderId }, { enabled: Boolean(orderId) });
  const customerName = whatsappOrder?.deliveryFullName || whatsappOrder?.customerData?.name || "cliente";
  const customerPhone = whatsappOrder?.customerData?.addrPhone || whatsappOrder?.customerData?.phone || whatsappOrder?.deliveryPhone || "";
  const [selectedPreviewUrl, setSelectedPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    setArteFinalAprovada(preProductionStatus === "arte_final_aprovada");
  }, [preProductionStatus]);

  useEffect(() => {
    if (!pendingPreviewFile) {
      setSelectedPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(pendingPreviewFile);
    setSelectedPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [pendingPreviewFile]);

  useEffect(() => {
    const base = `Olá, ${customerName}! Estamos entrando em contato referente ao pedido #${orderId} da Maria Imprime.`;
    setActiveTemplateIndexes([]);
    if (!requireResend && !sendProof && !arteFinalAprovada) {
      setWhatsappMessage("");
      return;
    }
    if (requireResend) {
      setWhatsappMessage(`${base}\n\nIdentificamos que a arte precisa de ajuste. Por favor, envie novamente o arquivo corrigido para continuarmos a produção.`);
      return;
    }
    if (sendProof) {
      setWhatsappMessage(`${base}\n\nEnviamos a prévia da sua arte para aprovação. Por favor, confira cuidadosamente todas as informações e responda confirmando a aprovação ou informando os ajustes necessários.\n\n${PROOF_TERM}`);
      return;
    }
    if (arteFinalAprovada) {
      setWhatsappMessage(`${base}\n\nSua arte foi aprovada e está pronta para seguir para produção. Em breve atualizaremos você sobre o andamento.`);
      return;
    }
    setWhatsappMessage(base);
  }, [orderId, customerName, requireResend, sendProof, arteFinalAprovada]);

  useEffect(() => {
    const textarea = whatsappMessageRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.max(textarea.scrollHeight, 72)}px`;
  }, [whatsappMessage]);

  const mutation = trpc.admin.updatePreProductionStatus.useMutation({
    onSuccess: async () => {
      toast.success("Pré-impressão atualizada!");
      await Promise.all([
        utils.checkout.getOrderById.invalidate({ id: orderId }),
        utils.admin.getPrepressMenuIndicators.invalidate(),
        utils.admin.getAllOrders.invalidate(),
      ]);
    },
    onError: () => toast.error("Erro ao atualizar pré-impressão"),
  });

  const productionMutation = trpc.admin.triggerProductionStart.useMutation({
    onSuccess: async () => {
      toast.success("▶ Item enviado para produção!");
      await Promise.all([
        utils.checkout.getOrderById.invalidate({ id: orderId }),
        utils.checkout.getOrderItemLogs.invalidate({ orderItemId }),
        utils.admin.getAllOrders.invalidate(),
        utils.admin.getPrepressMenuIndicators.invalidate(),
      ]);
      // Colapsa automaticamente o card deste item após aprovar
      onCollapseItem?.();
      onProductionComplete?.();
    },
    onError: () => toast.error("Erro ao iniciar produção"),
  });

  // Query de logs do item (linha do tempo)
  const { data: itemLogs = [] } = trpc.checkout.getOrderItemLogs.useQuery(
    { orderItemId },
    { refetchOnWindowFocus: false }
  );
  const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);

  const correctionMutation = trpc.checkout.saveArtCorrectionAction.useMutation({
    onSuccess: (data) => {
      const msg = data.correctionAction === "resend"
        ? "📨 Cliente será notificado para reenviar a arte!"
        : "✅ Prova enviada para aprovação do cliente!";
      toast.success(msg);
      // Resetar checkboxes e nota após envio bem-sucedido
      setRequireResend(false);
      setSendProof(false);
      utils.checkout.getOrderById.invalidate({ id: orderId });
      utils.checkout.getItemCorrectionAction.invalidate({ orderItemId });
      utils.checkout.getOrderItemLogs.invalidate({ orderItemId });
    },
    onError: () => toast.error("Erro ao enviar para o cliente"),
  });

  const logCommunicationMutation = trpc.checkout.logOrderItemCommunication.useMutation();

  const saveArtPreviewMutation = trpc.checkout.saveArtPreview.useMutation();

  const current = PRE_PRODUCTION_OPTIONS.find(o => o.value === selected);

  const handleRequireResendChange = (checked: boolean) => {
    setRequireResend(checked);
    if (checked) {
      setSendProof(false);
    }
  };

  const handleSendProofChange = (checked: boolean) => {
    setSendProof(checked);
    if (checked) {
      setRequireResend(false);
    }
  };

  const handleWhatsAppContact = async () => {
    if (!whatsappMessage.trim()) {
      toast.error("Digite uma mensagem antes de enviar pelo WhatsApp.");
      return;
    }
    const phoneDigits = String(customerPhone).replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      toast.error("O cliente não possui um telefone/WhatsApp válido cadastrado.");
      return;
    }
    const selectedTemplate = selectedWhatsAppTemplate !== ""
      ? whatsappTemplates[Number(selectedWhatsAppTemplate)]?.name
      : undefined;
    try {
      await logCommunicationMutation.mutateAsync({
        orderId,
        orderItemId,
        details: whatsappMessage.trim(),
        action: selectedTemplate
          ? `Enviou exigência pelo WhatsApp usando o modelo "${selectedTemplate}"`
          : "Enviou exigência pelo WhatsApp",
      });
      await utils.checkout.getOrderItemLogs.invalidate({ orderItemId });
    } catch {
      toast.error("Não foi possível registrar a exigência no histórico.");
    }
    const whatsappNumber = phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`;
    window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage.trim())}`, "_blank", "noopener,noreferrer");
    toast.success("Mensagem de WhatsApp preparada para o pedido.");
  };

  const saveWhatsAppTemplate = () => {
    const name = window.prompt("Nome do novo modelo de mensagem:");
    if (!name?.trim() || !whatsappMessage.trim()) return;
    const normalizedName = name.trim();
    const updated = savePersistedWhatsAppTemplate(window.localStorage, whatsappTemplates, { name: normalizedName, message: whatsappMessage.trim() });
    setWhatsappTemplates(updated);
    toast.success("Modelo de mensagem salvo.");
  };
  const deleteWhatsAppTemplate = () => {
    if (activeTemplateIndexes.length === 0) return;
    const updated = deletePersistedWhatsAppTemplates(window.localStorage, whatsappTemplates, activeTemplateIndexes);
    setWhatsappTemplates(updated);
    setSelectedWhatsAppTemplate("");
    setActiveTemplateIndexes([]);
    setConfirmTemplateDeletion(false);
    toast.success("Modelo de mensagem excluído.");
  };

  const toggleWhatsAppTemplate = (index: number, checked: boolean) => {
    setActiveTemplateIndexes((currentIndexes) => {
      const nextIndexes = checked
        ? [...currentIndexes, index]
        : currentIndexes.filter((item) => item !== index);
      setSelectedWhatsAppTemplate(checked ? String(index) : nextIndexes.length ? String(nextIndexes[nextIndexes.length - 1]) : "");
      setWhatsappMessage((currentMessage) => {
        const currentBlocks = currentIndexes
          .map((item) => whatsappTemplates[item]?.message.trim())
          .filter(Boolean) as string[];
        const withoutCurrentBlocks = currentBlocks.reduce((message, block) => message.split(block).join(""), currentMessage)
          .replace(/\n{3,}/g, "\n\n").trim();
        const nextBlocks = nextIndexes
          .map((item) => whatsappTemplates[item]?.message.trim())
          .filter(Boolean) as string[];
        const termStart = withoutCurrentBlocks.indexOf("\n\nLayout para aprovação!");
        const mainMessage = termStart >= 0 ? withoutCurrentBlocks.slice(0, termStart).trim() : withoutCurrentBlocks;
        const term = termStart >= 0 ? withoutCurrentBlocks.slice(termStart).trim() : "";
        return [mainMessage, ...nextBlocks, term].filter(Boolean).join("\n\n");
      });
      return nextIndexes;
    });
  };

  return (
    <div className="flex flex-col border-t border-gray-100 pt-3 space-y-2">
      <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
        <Layers className="w-3 h-3 text-pink-600" aria-hidden="true" /> Pré-Impressão
      </p>
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-gray-500">Status:</span>
        {current && (
          <Badge className={`${current.color} text-[10px] py-0 px-1.5`}>{current.label}</Badge>
        )}
      </div>
      {isReworking && (
        <Badge className="w-fit border border-orange-200 bg-orange-100 text-[10px] text-orange-800">Refazendo Material</Badge>
      )}
      {/* Banner de bloqueio comercial */}
      {isCommercialLocked && (
        <div className="flex items-center gap-1.5 bg-gray-100 border border-gray-300 rounded px-2 py-1.5 text-[10px] text-gray-600">
          <span>🔒</span>
          <span>Aguardando liberação do setor comercial. O pedido precisa estar em <strong>Analisando</strong> para liberar a pré-impressão.</span>
        </div>
      )}
      <div className="flex gap-1.5">
        <Select value={selected} onValueChange={handleSelectedChange} disabled={statusControlDisabled || (isCommercialLocked && !canAdminEditSentStatus)}>
          <SelectTrigger className={`flex-1 h-7 text-xs bg-white ${isCommercialLocked ? "opacity-50 cursor-not-allowed" : ""}`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRE_PRODUCTION_OPTIONS.map(opt => (
              <SelectItem key={opt.value} value={opt.value} className="text-xs">{opt.label}</SelectItem>
            ))}
            {canAdminEditSentStatus && itemIsSentToProduction && [
              ["pronto_entrega", "Pronto para envio"],
              ["pronto_retirada", "Pronto para retirada"],
              ["saiu_entrega", "Saiu para entrega"],
              ["em_transporte", "Em transporte"],
              ["entregue", "Entregue"],
            ].map(([value, label]) => (
              <SelectItem key={value} value={value} className="text-xs">{label}</SelectItem>
            ))}
            {canAdminEditSentStatus && (itemIsSentToProduction || isReworking) && (
              <SelectItem value="refazendo_material" className="text-xs">Refazer Material</SelectItem>
            )}
          </SelectContent>
        </Select>
      </div>

      {/* Ações de Correção — ocultas quando arte está aprovada ou pedido bloqueado comercialmente */}
      {isCommercialLocked ? null : <div className={`order-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5 space-y-2 mt-2 ${disabled || itemIsSentToProduction ? "pointer-events-none opacity-70" : ""}`}>
        <p className="text-[10px] font-semibold text-blue-800 uppercase tracking-wide">Ajuste Interno (Designer)</p>
        <div className="space-y-1.5">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={requireResend}
              onChange={(e) => handleRequireResendChange(e.target.checked)}
              className="mt-0.5 w-3.5 h-3.5 accent-pink-600 flex-shrink-0"
            />
            <div>
              <p className="text-xs font-medium text-gray-800">Exigir Reenvio do Cliente</p>
              <p className="text-[10px] text-gray-500">A mensagem será preparada na caixa verde abaixo</p>
            </div>
          </label>
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={sendProof}
              onChange={(e) => handleSendProofChange(e.target.checked)}
              className="mt-0.5 w-3.5 h-3.5 accent-blue-500 flex-shrink-0"
            />
            <div>
              <p className="text-xs font-medium text-gray-800">Enviar Prova para Aprovação</p>
              <p className="text-[10px] text-gray-500">A mensagem e o termo ficam editáveis na caixa verde</p>
            </div>
          </label>
        </div>

      </div>}

      {/* Comunicação com o cliente: permanece após a ação de correção */}
      {!isCommercialLocked && (
        <div className={`order-3 space-y-2 mt-2 ${disabled || itemIsSentToProduction ? "pointer-events-none opacity-70" : ""}`}>
          <textarea
            ref={whatsappMessageRef}
            value={whatsappMessage}
            onChange={(event) => setWhatsappMessage(event.target.value)}
            rows={3}
            placeholder="Digite a mensagem para o cliente..."
            className="w-full min-h-[72px] resize-none overflow-hidden rounded border border-gray-100 bg-gray-50 p-2 text-xs text-gray-700 focus:outline-none focus:ring-1 focus:ring-gray-300"
          />
          <div className="space-y-1.5 rounded border border-gray-100 bg-gray-50 p-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-medium text-gray-500">Modelos salvos</span>
              <span className="text-[9px] text-gray-400">Marque para adicionar</span>
            </div>
            {whatsappTemplates.length === 0 ? (
              <p className="px-1 py-1 text-[10px] text-gray-400">Nenhum modelo salvo.</p>
            ) : whatsappTemplates.map((model, index) => (
              <div key={`${model.name}-${index}`} className="flex items-center gap-1.5 rounded px-1 py-0.5 hover:bg-gray-100">
                <input
                  type="checkbox"
                  checked={activeTemplateIndexes.includes(index)}
                  onChange={(event) => toggleWhatsAppTemplate(index, event.target.checked)}
                  aria-label={`${activeTemplateIndexes.includes(index) ? "Remover" : "Adicionar"} erro ${model.name} na mensagem`}
                  className="h-3.5 w-3.5 accent-green-600"
                />
                <span className={`min-w-0 flex-1 truncate text-left text-[10px] ${activeTemplateIndexes.includes(index) ? "font-semibold text-green-700" : "text-gray-700"}`}>
                  {model.name}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" className="h-7 px-2 text-red-600 border-red-200 hover:bg-red-50" disabled={activeTemplateIndexes.length === 0} onClick={() => setConfirmTemplateDeletion(true)} aria-label="Excluir modelos marcados">
              <Trash2 className="w-3 h-3" />
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-7 flex-1 min-w-0 border-gray-300 bg-white px-2 text-[10px] text-gray-900 hover:bg-gray-100 hover:text-gray-900" onClick={saveWhatsAppTemplate}>Salvar modelo</Button>
            <Button
              size="sm"
              className="h-7 flex-1 min-w-0 border-gray-300 bg-white px-2 text-[10px] text-gray-900 hover:bg-gray-100 hover:text-gray-900"
              disabled={isSendingToClient || correctionMutation.isPending || (!requireResend && !sendProof)}
              onClick={async () => {
                setIsSendingToClient(true);
                try {
                  // Se há prévia pendente para upload, faz o upload primeiro
                  let uploadedPreviewUrl: string | undefined;
                  let uploadedPreviewKey: string | undefined;
                  if (pendingPreviewFile && (sendProof || requireResend)) {
                    const formData = new FormData();
                    formData.append("file", pendingPreviewFile);
                    const res = await fetch("/api/upload-art-preview", { method: "POST", body: formData });
                    if (!res.ok) { const err = await res.json(); throw new Error(err.error || "Erro no upload da prévia"); }
                    const { url, key } = await res.json();
                    uploadedPreviewUrl = url;
                    uploadedPreviewKey = key;
                    await saveArtPreviewMutation.mutateAsync({
                      orderId, orderItemId, imageUrl: url, imageKey: key,
                      notes: pendingPreviewNotes || undefined,
                      status: sendProof ? "aguardando_aprovacao_cliente" : requireResend ? "ajustes_solicitados" : "enviada",
                    });
                    onPreviewUploaded();
                  }
                  const fullMessage = whatsappMessage.trim();
                  const termStart = sendProof ? fullMessage.indexOf("Layout para aprovação!") : -1;
                  const messageForLog = termStart >= 0 ? fullMessage.slice(0, termStart).trim() : fullMessage;
                  const termForLog = termStart >= 0 ? fullMessage.slice(termStart).trim() : undefined;
                  await correctionMutation.mutateAsync({
                    orderItemId,
                    requireClientResend: requireResend,
                    sendProofForApproval: sendProof,
                    operatorNote: messageForLog || undefined,
                    termText: termForLog,
                  });
                  const autoStatus = requireResend ? "aguardando_reenvio_arquivo" : "aguardando_aprovacao_cliente";
                  await mutation.mutateAsync({ orderItemId, preProductionStatus: autoStatus as any });
                  await handleWhatsAppContact();
                } catch (err: any) {
                  toast.error(err?.message || "Erro ao enviar para o cliente");
                } finally {
                  setIsSendingToClient(false);
                }
              }}
            >
              {(isSendingToClient || correctionMutation.isPending) ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
              Enviar para o Cliente
            </Button>
          </div>
          {!isCommercialLocked && (
            <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-2">
              <label className="ml-1 flex min-w-0 items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={arteFinalAprovada}
                  disabled={disabled || itemIsSentToProduction}
                  onChange={(e) => {
                    setArteFinalAprovada(e.target.checked);
                    if (e.target.checked) {
                      mutation.mutate({ orderItemId, preProductionStatus: "arte_final_aprovada" as any });
                    }
                  }}
                  className="w-3.5 h-3.5 accent-green-600 flex-shrink-0"
                />
                <span className="text-xs font-medium text-gray-700">Pronto para produção</span>
              </label>
              <Button
                size="sm"
                className={`h-7 shrink-0 px-2.5 text-xs transition-colors ${itemIsSentToProduction ? 'bg-gray-300 text-gray-500 cursor-not-allowed' : arteFinalAprovada ? '!bg-green-600 !text-white hover:!bg-green-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}
                disabled={disabled || itemIsSentToProduction || !arteFinalAprovada || productionMutation.isPending}
                onClick={() => {
                  // Multi-item: libera somente este item. O comando global do rodapé
                  // continua reservado para concluir a liberação do pedido completo.
                  setShowProductionConfirm(true);
                }} style={itemIsSentToProduction || disabled || !arteFinalAprovada ? undefined : { backgroundColor: "#00a63e" }}
              >
                {productionMutation.isPending
                  ? <Loader2 className="w-3 h-3 animate-spin mx-auto" />
                  : itemIsSentToProduction ? "Item já enviado" : "Enviar"}
              </Button>
            </div>
          )}
          {selectedPreviewUrl && (
            <div className="flex items-center gap-2 rounded border border-green-100 bg-green-50/30 p-2">
              <img src={selectedPreviewUrl} alt="Prévia selecionada" className="h-12 w-12 rounded object-cover border border-green-200" />
              <span className="text-[10px] text-green-700">Prévia selecionada para conferência antes do contato.</span>
            </div>
          )}
        </div>
      )}

      <AlertDialog open={confirmTemplateDeletion} onOpenChange={setConfirmTemplateDeletion}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir modelo de mensagem?</AlertDialogTitle>
            <AlertDialogDescription>{activeTemplateIndexes.length === 1 ? "O modelo marcado será removido" : `${activeTemplateIndexes.length} modelos serão removidos`} apenas da lista salva neste navegador. Essa ação não altera pedidos nem mensagens já enviadas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deleteWhatsAppTemplate} className="bg-red-600 hover:bg-red-700">Excluir modelo</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={showReworkConfirm} onOpenChange={setShowReworkConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar refação do material?</AlertDialogTitle>
            <AlertDialogDescription>
              O item <strong>{productName || "selecionado"}</strong> será reaberto exclusivamente em
              <strong> Refazer Material / Pronto para iniciar a produção</strong>. Os demais itens deste pedido
              permanecerão bloqueados e inalterados.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setPendingReworkStatus(null)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                if (!pendingReworkStatus) return;
                setSelected(pendingReworkStatus);
                onSelectedStatusChange?.(pendingReworkStatus);
                mutation.mutate({ orderItemId, preProductionStatus: pendingReworkStatus as any, adminOverride: true });
                setPendingReworkStatus(null);
              }}
            >
              Confirmar Refazer Material
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <DeliveryConfirmationDialog
        open={showDeliveryConfirm}
        orderLabel={`${orderId} · ${productName || `Item ${orderItemId}`}`}
        pending={mutation.isPending}
        onOpenChange={setShowDeliveryConfirm}
        onConfirm={(deliveryProtocol: DeliveryProtocol) => {
          setSelected("entregue");
          onSelectedStatusChange?.("entregue");
          mutation.mutate({ orderItemId, preProductionStatus: "entregue", adminOverride: true, deliveryProtocol });
          setShowDeliveryConfirm(false);
        }}
      />
      {/* Nota visual para pedidos multi-item: o botão Produzir marca apenas este item */}
      {!isCommercialLocked && (totalItems ?? 1) > 1 && arteFinalAprovada && (
        <p className="order-4 text-[10px] text-green-700 italic mt-1">
          ✅ Item aprovado. O botão verde do rodapé libera todos os itens após a aprovação do pedido completo.
        </p>
      )}

      {/* Modal de confirmação de início de produção */}
      <Dialog open={showProductionConfirm} onOpenChange={setShowProductionConfirm}>
        <DialogContent className="max-w-sm" aria-describedby="prod-confirm-desc">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-700">
              <PlayCircle className="w-5 h-5" />
              Iniciar Produção
            </DialogTitle>
            <DialogDescription id="prod-confirm-desc" className="text-sm text-gray-600 pt-1">
              Ao confirmar, este item será enviado para <strong>Em Produção</strong>, a prévia aprovada será preservada para o cliente e o cliente será notificado. Os demais itens permanecem em suas etapas atuais.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 bg-transparent"
              onClick={() => setShowProductionConfirm(false)}
              disabled={productionMutation.isPending}
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              className="flex-1 !bg-green-600 !text-white hover:!bg-green-700"
              disabled={productionMutation.isPending}
              onClick={async () => {
                // Se há prévia pendente, faz upload e salva antes de iniciar produção
                if (pendingPreviewFile) {
                  try {
                    const formData = new FormData();
                    formData.append("file", pendingPreviewFile);
                    const res = await fetch("/api/upload-art-preview", { method: "POST", body: formData });
                    if (res.ok) {
                      const { url, key } = await res.json();
                      await saveArtPreviewMutation.mutateAsync({
                        orderId, orderItemId, imageUrl: url, imageKey: key,
                        notes: pendingPreviewNotes || undefined,
                        status: "arte_final_aprovada",
                      });
                      onPreviewUploaded();
                    }
                  } catch {
                    // Continua para produção mesmo se upload da prévia falhar
                  }
                }
                await productionMutation.mutateAsync({ orderItemId, orderId });
                setShowProductionConfirm(false);
              }}
            >
              {productionMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              Confirmar Produção
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Linha do tempo de logs do item */}
      {itemLogs.length > 0 && (
        <div className="order-5 mt-3 pt-3 border-t border-gray-100">
          <button type="button" onClick={() => setIsHistoryExpanded((expanded) => !expanded)} className="flex w-full items-center justify-between text-left text-[10px] font-semibold uppercase tracking-wider text-gray-400" aria-expanded={isHistoryExpanded}>
            <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Histórico ({itemLogs.length})</span>
            {isHistoryExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          {isHistoryExpanded && (
            <div className="mt-2 space-y-1.5">
              {(itemLogs as any[]).map((log: any) => {
                const d = new Date(log.createdAt);
                const dateStr = d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
                const timeStr = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                return (
                  <div key={log.id} className="flex items-start gap-1.5 text-[10px] text-gray-600">
                    <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                    <div>
                      <span className="font-medium text-gray-400">[{dateStr} - {timeStr}]</span>{" "}
                      <span className="font-semibold text-gray-700">{log.operatorName ?? "Operador"}</span>{" "}
                      <span className="text-gray-600">{log.action}</span>
                      {log.details && <p className="mt-1 whitespace-pre-wrap rounded border border-gray-100 bg-gray-50 px-2 py-1 text-[10px] leading-relaxed text-gray-600">{log.details}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Wrapper por item: carrega prévias independentes e renderiza Col 3 ─────────────────
function ItemPreviewSection({
  orderId, orderItemId, preProductionStatus, onLightbox, orderStatus, disabled = false,
  onExternalFileChange, onExternalNotesChange, externalFile,
}: {
  orderId: number; orderItemId: number; preProductionStatus: string; disabled?: boolean;
  onLightbox: (url: string) => void;
  orderStatus?: string;
  onExternalFileChange?: (f: File | null) => void;
  onExternalNotesChange?: (n: string) => void;
  externalFile?: File | null;
}) {
  const utils = trpc.useUtils();
  const [pendingPreviewFile, setPendingPreviewFile] = useState<File | null>(null);
  const [pendingPreviewNotes, setPendingPreviewNotes] = useState("");
  // Estado do status selecionado no dropdown (para mensagem dinâmica no alerta)
  const [selectedStatus, setSelectedStatus] = useState(preProductionStatus);
  
  // Sincronizar selectedStatus com preProductionStatus (reatividade em tempo real)
  useEffect(() => {
    setSelectedStatus(preProductionStatus);
  }, [preProductionStatus]);

  // Quando o pai zerar o arquivo (após envio confirmado), limpar o state local
  useEffect(() => {
    if (externalFile === null || externalFile === undefined) {
      setPendingPreviewFile(null);
      setPendingPreviewNotes("");
    }
  }, [externalFile]);

  const { data: itemPreviews = [], isLoading: itemPreviewsLoading } =
    trpc.checkout.getArtPreviews.useQuery({ orderId, orderItemId }, {
      staleTime: 0,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
      refetchInterval: disabled ? 5_000 : false,
    });
  const previews = itemPreviews as any[];

  const handlePreviewUploaded = () => {
    setPendingPreviewFile(null);
    setPendingPreviewNotes("");
    utils.checkout.getArtPreviews.invalidate({ orderId, orderItemId });
  };

  return (
    <div className="p-5">
      <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-3">
        <ImagePlus className="w-3 h-3 text-pink-600" aria-hidden="true" /> Prévia da Arte
      </p>
      <ArtPreviewColumn
        orderId={orderId}
        orderItemId={orderItemId}
        previews={previews}
        previewsLoading={itemPreviewsLoading}
        onLightbox={onLightbox}
        onRefresh={() => utils.checkout.getArtPreviews.invalidate({ orderId, orderItemId })}
        pendingFile={pendingPreviewFile}
        pendingNotes={pendingPreviewNotes}
        onPendingFileChange={(f) => { setPendingPreviewFile(f); onExternalFileChange?.(f); }}
        onPendingNotesChange={(n) => { setPendingPreviewNotes(n); onExternalNotesChange?.(n); }}
        selectedStatus={selectedStatus}
        disabled={disabled}
      />
    </div>
  );
}

// ─── Wrapper por item: Pré-Impressão e Ação de Correção (Col 3) ─────────────────
function ItemProductionSection({
  orderId, orderItemId, productName, preProductionStatus, correctionAction, orderStatus, totalItems,
  pendingPreviewFile, pendingPreviewNotes, onPreviewUploaded, onCollapseItem, onProductionComplete, disabled = false, canAdminEditSentStatus = false,
}: {
  orderId: number; orderItemId: number; productName?: string | null; preProductionStatus: string; correctionAction?: string | null;
  orderStatus?: string;
  totalItems?: number;
  disabled?: boolean;
  canAdminEditSentStatus?: boolean;
  pendingPreviewFile: File | null;
  pendingPreviewNotes: string;
  onPreviewUploaded: () => void;
  onCollapseItem?: () => void;
  onProductionComplete?: () => void;
}) {
  const [selectedStatus, setSelectedStatus] = useState(preProductionStatus);
  
  useEffect(() => {
    setSelectedStatus(preProductionStatus);
  }, [preProductionStatus]);

  return (
    <div className="p-5 space-y-4">
      <PreImpressaoColumn
        orderId={orderId}
        orderItemId={orderItemId}
        productName={productName}
        preProductionStatus={preProductionStatus}
        correctionAction={correctionAction}
        pendingPreviewFile={pendingPreviewFile}
        pendingPreviewNotes={pendingPreviewNotes}
        onPreviewUploaded={onPreviewUploaded}
        onSelectedStatusChange={setSelectedStatus}
        orderStatus={orderStatus}
        totalItems={totalItems}
        onCollapseItem={onCollapseItem}
        onProductionComplete={onProductionComplete}
        disabled={disabled}
        canAdminEditSentStatus={canAdminEditSentStatus}
      />
    </div>
  );
}

// ─── Visão compacta para operadores da Linha de Produção ────────────────────
function ProductionOrderFocusedView({
  order, orderId, backRoute, backLabel, pendingFiles, pendingNotes, setPendingFile,
  setPendingNote, onLightbox, onProductionComplete, canAdminEditSentStatus = false,
}: {
  order: any;
  orderId: number;
  backRoute: string;
  backLabel: string;
  pendingFiles: Map<number, File>;
  pendingNotes: Map<number, string>;
  setPendingFile: (itemId: number, file: File | null) => void;
  setPendingNote: (itemId: number, note: string) => void;
  onLightbox: (url: string) => void;
  onProductionComplete?: (orderItemId: number) => void;
  canAdminEditSentStatus?: boolean;
}) {
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [collapsedFocusedItems, setCollapsedFocusedItems] = useState<Set<number>>(() => new Set(
    (order.items ?? []).filter((item: any) => isItemSentToProduction(getWorkflowItemStatus(item, order.status))).map((item: any) => item.id),
  ));
  const itemStatusConfig: Record<string, { label: string; cls: string }> = {
    liberado_analise: { label: "Analisando", cls: PRE_PRODUCTION_STATUS_COLORS.liberado_analise },
    aguardando_liberacao_comercial: { label: "Aguardando Liberação", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_liberacao_comercial },
    ajustar_arte: { label: "Ajuste Interno (Designer)", cls: PRE_PRODUCTION_STATUS_COLORS.ajustar_arte },
    aguardando_reenvio_arquivo: { label: "Aguardando Reenvio do Cliente", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_reenvio_arquivo },
    aguardando_aprovacao_cliente: { label: "Aguardando Aprovação", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_aprovacao_cliente },
    nova_arte_reenviada: { label: "Nova Arte Recebida", cls: PRE_PRODUCTION_STATUS_COLORS.nova_arte_reenviada },
    arte_final_aprovada: { label: "Arte Final Aprovada", cls: PRE_PRODUCTION_STATUS_COLORS.arte_final_aprovada },
    em_producao: { label: "Em Produção", cls: PRE_PRODUCTION_STATUS_COLORS.em_producao },
    pronto_entrega: { label: "Pronto para envio", cls: "bg-blue-100 text-blue-800" },
    pronto_retirada: { label: "Pronto para retirada", cls: "bg-blue-100 text-blue-800" },
    saiu_entrega: { label: "Saiu para entrega", cls: "bg-indigo-100 text-indigo-800" },
    em_transporte: { label: "Em transporte", cls: "bg-indigo-100 text-indigo-800" },
    entregue: { label: "Entregue", cls: "bg-emerald-100 text-emerald-800" },
    refazendo_material: { label: "Refazendo Material", cls: "bg-red-100 text-red-800" },
  };
  const currentOrderStatus = ORDER_STATUS[order.status] ?? ORDER_STATUS.analisando;

  return (
    <div className="min-h-screen bg-gray-50 py-5">
      <div className="mx-auto w-[96%] max-w-[1600px] space-y-4 px-2 sm:px-4">
        <AdminPageHeader
          title={order.orderNumber}
          description="Detalhes operacionais, arquivos e acompanhamento do pedido"
          icon={<Package className="h-6 w-6" />}
          backHref={backRoute}
          backLabel={backLabel}
          breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Pedidos", href: "/admin/pedidos" }, { label: order.orderNumber }]}
          trailing={<Badge className={`${currentOrderStatus.color} text-xs`}>{currentOrderStatus.icon} {currentOrderStatus.label}</Badge>}
        />

        <Card className="border-pink-100 shadow-sm">
          <CardHeader className="border-b border-slate-100 py-3">
            <CardTitle className="flex items-center gap-2 text-base"><Package className="h-4 w-4 text-pink-600" /> Itens para operação</CardTitle>
            <p className="text-xs text-slate-500">Visualização operacional: arte, especificações e Pré-Impressão.</p>
          </CardHeader>
          <CardContent className="space-y-4 p-3 sm:p-4">
            {(order.items ?? []).map((item: any, index: number) => {
              const itemStatus = getWorkflowItemStatus(item, order.status);
              const status = itemStatusConfig[itemStatus] ?? { label: itemStatus, cls: "bg-slate-100 text-slate-700" };
              const isFocusedExpanded = !collapsedFocusedItems.has(item.id);
              const isItemSent = isItemSentToProduction(itemStatus);
                return (
                <OrderItemWorkflowCard
                  key={item.id ?? index}
                  item={item}
                  itemIndex={index + 1}
                  totalItems={(order.items ?? []).length}
                  statusLabel={status.label}
                  statusClassName={status.cls}
                  isExpanded={isFocusedExpanded}
                  onToggle={() => setCollapsedFocusedItems((current) => { const next = new Set(current); next.has(item.id) ? next.delete(item.id) : next.add(item.id); return next; })}
                >
                  <div className="bg-gray-50/60 p-3">
                    {(item.expeditionStatus || ["acabamento_finalizado", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"].includes(itemStatus)) && (
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                        <span className="text-xs font-medium text-slate-600">Etiqueta deste item</span>
                        <ThermalLabelButton
                          compact
                          item={{
                            ...order,
                            ...item,
                            orderId: order.id,
                            orderNumber: order.orderNumber,
                            purchaseDate: order.createdAt,
                            orderStatus: order.status,
                            productionStatus: order.productionStatus,
                            orderItemId: item.id,
                          }}
                        />
                      </div>
                    )}
                    <div className={`${isItemSent ? "pointer-events-none opacity-70" : ""} grid grid-cols-1 items-start gap-3 lg:grid-cols-3`}>
                    <div className="space-y-3">
                      <div className="min-h-[190px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400"><Ruler className="h-3 w-3" /> Especificações</p>
                        <OrderItemSpecs customDimensions={item.customDimensions} variationSnapshot={item.variationSnapshot} selectedAttributes={item.selectedAttributes} showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode} notes={item.notes} prazoName={item.prazoName} prazoHours={item.prazoHours} postPurchaseDisplay purchaseDate={order.createdAt} showUrgency={false} urgencyRate={item.urgencyRate} urgencyMultiplier={item.urgencyMultiplier} urgencyUnit={item.urgencyUnit} urgencySurcharge={item.urgencySurcharge} quantity={item.quantity} />
                      </div>
                      <div className="min-h-[235px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <p className="mb-3 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray-400"><FileImage className="h-3 w-3 text-blue-500" /> Arquivo do Cliente</p>
                            <ItemFileColumn artFileUrl={item.artFileUrl} showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode} onLightbox={setLightboxUrl} preProductionStatus={itemStatus} orderItemId={item.id} orderId={orderId} />
                      </div>
                    </div>
                    <div className="min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                      <ItemPreviewSection orderId={orderId} orderItemId={item.id} preProductionStatus={itemStatus} disabled={isItemSent} onLightbox={setLightboxUrl} orderStatus={order.status} onExternalFileChange={(file) => setPendingFile(item.id, file)} onExternalNotesChange={(notes) => setPendingNote(item.id, notes)} externalFile={pendingFiles.get(item.id) ?? null} />
                    </div>
                    <div className="min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                      <ItemProductionSection orderId={orderId} orderItemId={item.id} preProductionStatus={itemStatus} correctionAction={item.correctionAction} orderStatus={order.status} totalItems={(order.items ?? []).length} pendingPreviewFile={pendingFiles.get(item.id) ?? null} pendingPreviewNotes={pendingNotes.get(item.id) ?? ""} onPreviewUploaded={() => { setPendingFile(item.id, null); setPendingNote(item.id, ""); }} onCollapseItem={() => undefined} onProductionComplete={() => onProductionComplete?.(Number(item.id))} disabled={isItemSent} canAdminEditSentStatus={canAdminEditSentStatus} />
                    </div>
                    </div>
                  </div>
                </OrderItemWorkflowCard>
              );
            })}
          </CardContent>
        </Card>
      </div>
      <Dialog open={Boolean(lightboxUrl)} onOpenChange={(open) => !open && setLightboxUrl(null)}>
        <DialogContent className="max-w-5xl p-2"><DialogHeader><DialogTitle>Prévia da arte</DialogTitle></DialogHeader>{lightboxUrl && <img src={lightboxUrl} alt="Prévia ampliada da arte" className="max-h-[75vh] w-full object-contain" />}</DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Componente principal ────────────────────────────────────────────────────
export function OrderDetailContent({
  orderId: externalOrderId,
  backRoute = "/admin/pedidos",
  backLabel = "Voltar para Pedidos",
  sellerMode = false,
  productionOnly = false,
  returnToPrepress = false,
}: {
  orderId: number | null;
  backRoute?: string;
  backLabel?: string;
  sellerMode?: boolean;
  productionOnly?: boolean;
  returnToPrepress?: boolean;
}) {
  const [, setLocation] = useLocation();
  const orderId = externalOrderId;

  const [newStatus, setNewStatus] = useState<string>("");
  const [deliveryDialogOpen, setDeliveryDialogOpen] = useState(false);
  const [manualStatusConfirmationOpen, setManualStatusConfirmationOpen] = useState(false);
  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [refundMethod, setRefundMethod] = useState<"pix" | "cartao_credito" | "dinheiro" | "credito_loja">("pix");
  const [refundTransactionCode, setRefundTransactionCode] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [statusNotes, setStatusNotes] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [isReceiveDialogOpen, setIsReceiveDialogOpen] = useState(false);
  const [receivedPaymentMethod, setReceivedPaymentMethod] = useState<ReceivedPaymentMethod>("pix");
  const [receivedPaymentAmount, setReceivedPaymentAmount] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [showSendToProductionConfirm, setShowSendToProductionConfirm] = useState(false);
  // Accordion dos cards de item: Set de índices expandidos (todos expandidos por padrão)
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const initializedAccordionOrderRef = useRef<number | null>(null);
  const toggleItemExpanded = (idx: number) => setExpandedItems(prev => {
    const next = new Set(prev);
    if (next.has(idx)) next.delete(idx); else next.add(idx);
    return next;
  });
  const collapseItem = (idx: number) => setExpandedItems(prev => {
    const next = new Set(prev); next.delete(idx); return next;
  });

  // Estado compartilhado de prévia pendente por itemId (Col2 → Col3)
  const [pendingFiles, setPendingFiles] = useState<Map<number, File>>(new Map());
  const [pendingNotes, setPendingNotes] = useState<Map<number, string>>(new Map());
  const setPendingFile = (itemId: number, file: File | null) => {
    setPendingFiles(prev => { const m = new Map(prev); file ? m.set(itemId, file) : m.delete(itemId); return m; });
  };
  const setPendingNote = (itemId: number, note: string) => {
    setPendingNotes(prev => { const m = new Map(prev); m.set(itemId, note); return m; });
  };

  // Controle de visibilidade de preços por role
  const { adminUser } = useAdminAuth();
  const isProductionRole = adminUser?.role === "production";

  const utils = trpc.useUtils();

  const adminOrderQuery = trpc.checkout.getOrderById.useQuery(
    { id: orderId! }, {
      enabled: !!orderId && !sellerMode,
      refetchInterval: 15000, // Atualiza a cada 15s para detectar nova arte reenviada pelo cliente
    }
  );
  const sellerOrderQuery = trpc.sellers.seller.orderDetail.useQuery(
    { id: orderId! }, { enabled: !!orderId && sellerMode, refetchInterval: 15000 }
  );
  const adminHistoryQuery = trpc.checkout.getOrderHistory.useQuery(
    { orderId: orderId! }, { enabled: !!orderId && !sellerMode }
  );
  const sellerHistoryQuery = trpc.sellers.seller.orderHistory.useQuery(
    { orderId: orderId! }, { enabled: !!orderId && sellerMode }
  );
  const adminProductionHistoryQuery = trpc.admin.getProductionStatusHistory.useQuery(
    { orderId: orderId! }, { enabled: !!orderId && !sellerMode }
  );
  const sellerProductionHistoryQuery = trpc.sellers.seller.productionHistory.useQuery(
    { orderId: orderId! }, { enabled: !!orderId && sellerMode }
  );
  const order = sellerMode ? sellerOrderQuery.data : adminOrderQuery.data;
  const isLoading = sellerMode ? sellerOrderQuery.isLoading : adminOrderQuery.isLoading;
  const history = sellerMode ? sellerHistoryQuery.data : adminHistoryQuery.data;
  const histLoading = sellerMode ? sellerHistoryQuery.isLoading : adminHistoryQuery.isLoading;
  const productionHistory = sellerMode ? (sellerProductionHistoryQuery.data ?? []) : (adminProductionHistoryQuery.data ?? []);

  useEffect(() => {
    if (!order?.id || initializedAccordionOrderRef.current === order.id) return;
    const items = ((order as any).items ?? []) as any[];
    setExpandedItems(getInitiallyCollapsedItemIndexes(items));
    initializedAccordionOrderRef.current = order.id;
  }, [order]);
  // Prévias são carregadas por item individualmente via ItemPreviewCard

  const updateMutation = trpc.checkout.updateOrderStatus.useMutation({
    onSuccess: async () => {
      // Aguarda o refetch completo para que o painel de Pré-Impressão atualize em tempo real
      await utils.checkout.getOrderById.invalidate({ id: orderId! });
      utils.checkout.getOrderHistory.invalidate({ orderId: orderId! });
      utils.checkout.getAllOrders.invalidate();
      utils.admin.getAllOrders.invalidate();
      utils.admin.getPrepressMenuIndicators.invalidate();
    },
  });

  const confirmPaymentMutation = trpc.financeiro.confirmarPagamento.useMutation({
    onSuccess: async (data) => {
      setIsReceiveDialogOpen(false);
      await Promise.all([
        utils.checkout.getOrderById.invalidate({ id: orderId! }),
        utils.checkout.getOrderHistory.invalidate({ orderId: orderId! }),
        utils.checkout.getAllOrders.invalidate(),
        utils.admin.getAllOrders.invalidate(),
        utils.financeiro.getContasReceber.invalidate(),
        utils.financeiro.getContasRecebidas.invalidate(),
        utils.financeiro.getDashboard.invalidate(),
        utils.financeiro.getFluxoCaixa.invalidate(),
        utils.financeiro.getRecibos.invalidate(),
        utils.gerenciadorFinanceiro.getDashboardMetrics.invalidate(),
        utils.gerenciadorFinanceiro.getAccountsReceivable.invalidate(),
        utils.gerenciadorFinanceiro.getAccountsReceived.invalidate(),
        utils.gerenciadorFinanceiro.getCashFlow.invalidate(),
      ]);
      toast.success("Pagamento confirmado e recibo gerado", {
        description: data.receiptEmailSent
          ? `Recibo ${data.receiptNumber} enviado automaticamente por e-mail.`
          : `Recibo ${data.receiptNumber} vinculado ao pedido e disponível no Gerenciador Financeiro.`,
        position: "top-right",
        duration: 4500,
        action: {
          label: "Ver recibo",
          onClick: () => setLocation(`/admin/financeiro/recibos/${data.receiptId}/imprimir`),
        },
      });
    },
    onError: (error) => {
      toast.error("Não foi possível confirmar o pagamento", {
        description: error.message,
        position: "top-right",
      });
    },
  });

  const sendToProductionMutation = trpc.checkout.sendToProduction.useMutation({
    onSuccess: () => {
      utils.checkout.getOrderById.invalidate({ id: orderId! });
      utils.checkout.getOrderHistory.invalidate({ orderId: orderId! });
      utils.checkout.getAllOrders.invalidate();
      utils.admin.getAllOrders.invalidate();
      toast.success("Pedido enviado para produção com sucesso!");
    },
    onError: (err) => {
      toast.error(err.message || "Erro ao enviar para produção");
    },
  });

  const handleUpdate = async () => {
    if (!newStatus || !orderId) return;
    if (newStatus === "entregue") {
      setDeliveryDialogOpen(true);
      return;
    }
    if (newStatus === "cancelado") {
      setRefundDialogOpen(true);
      return;
    }
    setManualStatusConfirmationOpen(true);
  };

  const confirmCancellation = async () => {
    if (!orderId || !refundTransactionCode.trim() || !refundReason.trim()) {
      toast.error("Preencha a forma de devolução, o código da transação e o motivo.");
      return;
    }
    setIsUpdating(true);
    try {
      await updateMutation.mutateAsync({
        orderId,
        newStatus: "cancelado",
        notes: statusNotes || undefined,
        refundDetails: {
          refundMethod,
          transactionCode: refundTransactionCode.trim(),
          reason: refundReason.trim(),
        },
      });
      setRefundDialogOpen(false);
      setNewStatus("");
      setStatusNotes("");
      setRefundTransactionCode("");
      setRefundReason("");
      await utils.financeiro.getFluxoCaixa.invalidate();
      await utils.financeiro.getDashboard.invalidate();
      toast.success("Cancelamento e estorno registrados", {
        description: `Pedido ${orderId} lançado no histórico e no fluxo de caixa.`,
        id: `order-cancel-${orderId}`,
        position: "top-right",
        duration: 3500,
      });
    } catch (err: any) {
      toast.error(err?.message || "Não foi possível registrar o cancelamento.");
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmManualStatusUpdate = async () => {
    if (!newStatus || !orderId) return;
    setManualStatusConfirmationOpen(false);
    setIsUpdating(true);
    try {
      await updateMutation.mutateAsync({ orderId, newStatus: newStatus as any, notes: statusNotes || undefined });
      toast.success(`Status atualizado para ${STATUS_OPTIONS.find((option) => option.value === newStatus)?.label ?? newStatus}`);
      setNewStatus("");
      setStatusNotes("");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao atualizar status");
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmDelivery = async (deliveryProtocol: DeliveryProtocol) => {
    if (!orderId) return;
    setIsUpdating(true);
    try {
      await updateMutation.mutateAsync({ orderId, newStatus: "entregue", notes: statusNotes || undefined, deliveryProtocol });
      setDeliveryDialogOpen(false);
      setNewStatus("");
      setStatusNotes("");
      toast.success("Entrega confirmada e protocolo registrado.");
    } catch (err: any) {
      toast.error(err?.message || "Erro ao confirmar entrega");
    } finally {
      setIsUpdating(false);
    }
  };

  const fmt = (v: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(v);
  const formatPaymentMethod = (method?: string | null) => {
    const normalized = String(method ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
    const labels: Record<string, string> = {
      pix: "Pix",
      card: "Cartão de débito/crédito",
      credit_card: "Cartão de débito/crédito",
      debit_card: "Cartão de débito/crédito",
      cartao_credito: "Cartão de crédito",
      cartao_debito: "Cartão de débito",
      pagar_na_retirada: "Pagamento na retirada",
      cash_on_pickup: "Pagamento na retirada",
      boleto: "Boleto",
      mercado_pago: "Mercado Pago",
    };
    return labels[normalized] || String(method).replace(/_/g, " ");
  };
  const fmtDate = (d: any) =>
    d ? new Date(d).toLocaleDateString("pt-BR", { year: "numeric", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }
  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <p className="text-gray-600">Pedido não encontrado</p>
        <Button onClick={() => setLocation(backRoute)}>← {backLabel}</Button>
      </div>
    );
  }

  const o = order as any;
  const shippingAmount = Number(o.shippingPrice ?? 0);
  const isPickupShipping = [o.shippingMethod, o.shippingLabel].filter(Boolean).some((method: unknown) => /pickup|retirada/i.test(String(method)));
  const hasShipping = Boolean(o.shippingMethod || o.shippingLabel || o.shippingPrice !== null && o.shippingPrice !== undefined);
  const sc = ORDER_STATUS[o.status] ?? ORDER_STATUS.analisando;
  const STATUS_STEPS = getAdminStatusSteps(o);
  const currentStepIndex = STATUS_STEPS.findIndex((s: any) => s.key === o.status);
  const isCancelled = o.status === "cancelado";
  const handleProductionComplete = (sentItemId: number) => {
    if (!returnToPrepress) return;
    const items = (o.items ?? []) as any[];
    const allItemsSent = items.length > 0 && items.every((item: any) => (
      Number(item.id) === sentItemId || isItemSentToProduction(item.preProductionStatus)
    ));
    if (!allItemsSent) return;
    toast.success("Todos os itens foram enviados para produção. Retornando à Pré-impressão.");
    window.setTimeout(() => setLocation("/admin/pre-impressao"), 250);
  };
  if (newStatus === "" && o.status) setNewStatus(o.status);

  if (productionOnly || isProductionRole) {
    return (
      <ProductionOrderFocusedView
        order={o}
        orderId={orderId!}
        backRoute={backRoute}
        backLabel={backLabel}
        pendingFiles={pendingFiles}
        pendingNotes={pendingNotes}
        setPendingFile={setPendingFile}
        setPendingNote={setPendingNote}
        onLightbox={setLightboxUrl}
        onProductionComplete={handleProductionComplete}
        canAdminEditSentStatus={!sellerMode && Boolean(adminUser && ["admin", "superadmin"].includes(adminUser.role) && adminUser.accountScope !== "operator")}
      />
    );
  }

  return (
    <>
    <div className="min-h-screen bg-gray-50 py-8">
        <div className="w-[94%] max-w-[1600px] mx-auto px-4 space-y-6">

          {/* ── Header ── */}
          {!isProductionRole && <div>
            <div className="flex items-center justify-between mb-4">
              <Button variant="ghost" onClick={() => setLocation(backRoute)}>
                <ChevronLeft className="w-4 h-4 mr-1" /> {backLabel}
              </Button>
              <div className="flex items-center gap-2">
                {sellerMode && <Button size="sm"
                  onClick={() => setLocation(`/vendedor/os/${o.id}`)}
                  className="bg-orange-500 hover:bg-orange-600 text-white">
                  <Printer className="w-4 h-4 mr-1" /> Imprimir OS
                </Button>}
              {!sellerMode && <>
                <Button variant="outline" size="sm"
                  onClick={() => setLocation("/admin/os")}
                  className="border-orange-200 text-orange-600 hover:bg-orange-50">
                  <FileText className="w-4 h-4 mr-1" /> Ver todas as OS
                </Button>
                <Button size="sm"
                  onClick={() => setLocation(`/admin/os/${o.id}`)}
                  className="bg-orange-500 hover:bg-orange-600 text-white">
                  <Printer className="w-4 h-4 mr-1" /> Imprimir OS
                </Button>
              </>}
              </div>
            </div>
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">{o.orderNumber}</h1>
                <p className="text-gray-500 mt-1">Criado em {fmtDate(o.createdAt)}</p>
              </div>
              <Badge className={`${sc.color} text-base px-4 py-2`}>{sc.label}</Badge>
            </div>
          </div>}

          {isProductionRole && (
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{o.orderNumber}</h1>
                <p className="mt-1 text-sm text-gray-500">Criado em {fmtDate(o.createdAt)}</p>
              </div>
              <Badge className={`${sc.color} px-3 py-1.5 text-sm`}>{sc.label}</Badge>
            </div>
          )}

          {(o.status === "pronto_entrega" || o.status === "pronto_retirada") && (
            <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 shadow-sm">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
              <p className="text-sm font-semibold">📢 Pedido Pronto! Verifique se há saldo devedor pendente antes de realizar a liberação ao cliente.</p>
            </div>
          )}

          {/* ── Acompanhamento e Atualização do Pedido ── */}
          {!isProductionRole && <Card className="border-indigo-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-indigo-600" />
                Acompanhamento e Atualização do Pedido
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center gap-3 p-3 bg-indigo-50 rounded-lg border border-indigo-200">
                <div>
                  <p className="text-xs text-indigo-600 font-medium">Status atual</p>
                  <p className="font-bold text-indigo-900">{sc.label}</p>
                  {o.status === "em_producao" && (() => {
                    const productionTag = PRODUCTION_TAGS[o.productionStatus === "pending" ? "pendente" : o.productionStatus || "pendente"];
                    return productionTag ? <Badge variant="outline" className={`mt-1.5 ${productionTag.className}`}>Produção: {productionTag.label}</Badge> : null;
                  })()}
                </div>
              </div>

              {!isCancelled && (
                <div className="relative">
                  <div className="absolute top-5 left-5 right-5 h-1 bg-gray-200 rounded-full" />
                  <div
                    className="absolute top-5 left-5 h-1 bg-indigo-500 rounded-full transition-all duration-700"
                    style={{
                      width: currentStepIndex >= 0
                        ? `calc(${(currentStepIndex / (STATUS_STEPS.length - 1)) * 100}%)`
                        : "0%",
                      maxWidth: "calc(100% - 2.5rem)",
                    }}
                  />
                  <div className="relative flex justify-between">
                    {STATUS_STEPS.map((step: any, i: number) => {
                      const cfg = ORDER_STATUS[step.key];
                      const isPast = i < currentStepIndex;
                      const isCurrent = i === currentStepIndex;
                      return (
                        <div key={step.key} className="flex flex-col items-center gap-1.5"
                          style={{ width: `${100 / STATUS_STEPS.length}%` }}>
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm border-2 transition-all z-10 relative ${
                            isCurrent ? "bg-indigo-600 border-indigo-600 text-white shadow-md ring-4 ring-indigo-100 scale-110"
                            : isPast ? "bg-indigo-400 border-indigo-400 text-white"
                            : "bg-gray-100 border-gray-200 text-gray-300"
                          }`}>
                            {isPast || isCurrent ? <CheckCircle2 className="w-4 h-4" /> : <span className="text-base opacity-40">{cfg?.icon ?? "●"}</span>}
                          </div>
                          <span className={`text-center font-medium leading-tight ${
                            isCurrent ? "text-indigo-700 font-bold" : isPast ? "text-indigo-400" : "text-gray-300"
                          }`} style={{ fontSize: "0.6rem" }}>
                            {cfg?.label ?? step.key}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {!sellerMode && <div className="border-t pt-4 space-y-3">
                <p className="text-sm font-semibold text-gray-700">Alterar Status do Pedido</p>
                <div className="flex gap-3 flex-wrap">
                  <Select value={newStatus} onValueChange={setNewStatus}>
                    <SelectTrigger className="w-72 bg-white">
                      <SelectValue placeholder="Selecione o novo status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button onClick={handleUpdate} disabled={!newStatus || isUpdating} className="bg-indigo-600 hover:bg-indigo-700">
                    {isUpdating ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                    Atualizar Status
                  </Button>
                </div>
                <Textarea
                  placeholder="Observação sobre a mudança de status (opcional)..."
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  rows={2}
                  className="bg-white"
                />

              </div>}

              <div className="border-t pt-4">
                <button
                  onClick={() => setHistoryOpen(prev => !prev)}
                  className="flex items-center gap-2 w-full text-left cursor-pointer group mb-2"
                >
                  <p className="text-sm font-semibold text-gray-700">Histórico de Status</p>
                  <ChevronDown className={`w-4 h-4 text-gray-400 group-hover:text-gray-600 transition-transform duration-200 ${historyOpen ? 'rotate-180' : ''}`} />
                </button>
                {historyOpen && (histLoading ? (
                  <div className="flex justify-center py-4"><Loader2 className="w-6 h-6 animate-spin text-gray-400" /></div>
                ) : history && (history as any[]).length > 0 ? (
                  <div className="space-y-3">
                    {(history as any[]).map((entry, idx) => {
                      const cfg = ORDER_STATUS[entry.newStatus] ?? ORDER_STATUS.analisando;
                      return (
                        <div key={idx} className="flex gap-3 items-start">
                          <div className="flex flex-col items-center">
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-base ${cfg.color} flex-shrink-0`} aria-hidden="true" />
                            {idx < (history as any[]).length - 1 && <div className="w-0.5 h-4 bg-gray-200 my-1" />}
                          </div>
                          <div className="pt-1">
                            <p className="font-semibold text-gray-900 text-sm">{cfg.label}</p>
                            <p className="text-xs text-gray-500">{fmtDate(entry.createdAt)}</p>
                            {entry.notes && <p className="text-sm text-gray-600 mt-0.5 italic">{entry.notes}</p>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-gray-400 text-sm">Nenhum histórico disponível</p>
                ))}
              </div>

              {productionHistory.length > 0 && (
                <div className="border-t pt-4">
                  <p className="text-sm font-semibold text-gray-700">Histórico de Status de Produção</p>
                  <div className="mt-3 space-y-2">
                    {productionHistory.map((entry: any) => {
                      const productionTag = PRODUCTION_TAGS[entry.newStatus] ?? PRODUCTION_TAGS.encerrado;
                      return <div key={entry.id} className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={productionTag.className}>{productionTag.label}</Badge>
                          <span className="text-xs text-slate-500">{fmtDate(entry.createdAt)}</span>
                          {entry.changedByName && <span className="text-xs text-slate-500">por {entry.changedByName}</span>}
                        </div>
                        {entry.notes && <p className="mt-1 text-xs text-slate-600">{entry.notes}</p>}
                      </div>;
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>}

          {/* ── ITENS DO PEDIDO — campo padrão com cards por produto ── */}
          <Card id="order-items-section" className="border-gray-200 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Package className="w-5 h-5 text-pink-600" />
                <span>Itens do Pedido</span>
                <span className="font-mono text-sm font-semibold text-gray-500">#{o.orderNumber}</span>
                {o.items && <Badge variant="secondary">{o.items.length} {o.items.length === 1 ? "item" : "itens"}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="space-y-4">

            {o.items && o.items.length > 0 ? (
              o.items.map((item: any, i: number) => {
                // Initialize all items as expanded on first render
                if (expandedItems.size === 0 && o.items && o.items.length > 0) {
                  // Use a ref-free approach: start all expanded via the initial Set
                }
                const isExpanded = !expandedItems.has(i);
                // Parse variações
                let variations: { name: string; value: string }[] = [];
                if (item.variationSnapshot) { try { variations = JSON.parse(item.variationSnapshot); } catch {} }
                let attrObj: Record<string, any> = {};
                if (item.selectedAttributes) { try { attrObj = JSON.parse(item.selectedAttributes); } catch {} }

                const dims = item.customDimensions;
                let largura = "", altura = "";
                if (dims) {
                  const parts = String(dims).split(/[xX×]/);
                  if (parts.length >= 2) { largura = parts[0].trim(); altura = parts[1].trim(); }
                }

                const acabamentos = variations.filter(v =>
                  !["peso", "weight", "largura", "altura", "dimensão", "dimensao"].some(k => v.name?.toLowerCase().includes(k))
                );
                const outrasVariacoes = Object.entries(attrObj)
                  .filter(([k]) => !["peso", "weight", "weightKg", "largura", "altura"].includes(k))
                  .map(([k, v]) => ({ name: k, value: String(v) }));
                let itemDeliveryProtocol: any = null;
                if (item.deliveryProtocol) {
                  try { itemDeliveryProtocol = typeof item.deliveryProtocol === "string" ? JSON.parse(item.deliveryProtocol) : item.deliveryProtocol; } catch { itemDeliveryProtocol = null; }
                }

                // Badge de status do item
                const itemStatus = getWorkflowItemStatus(item, o.status);
                const isItemSent = isItemSentToProduction(itemStatus);
                const itemStatusConfig: Record<string, { label: string; cls: string }> = {
                  liberado_analise: { label: "Analisando", cls: PRE_PRODUCTION_STATUS_COLORS.liberado_analise },
                  aguardando_liberacao_comercial: { label: "Aguardando Liberação", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_liberacao_comercial },
                  ajustar_arte: { label: "Ajuste Interno (Designer)", cls: PRE_PRODUCTION_STATUS_COLORS.ajustar_arte },
                  aguardando_reenvio_arquivo: { label: "Aguardando Reenvio do Cliente", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_reenvio_arquivo },
                  aguardando_aprovacao_cliente: { label: "Aguardando Aprovação", cls: PRE_PRODUCTION_STATUS_COLORS.aguardando_aprovacao_cliente },
                  nova_arte_reenviada: { label: "Nova Arte Recebida", cls: PRE_PRODUCTION_STATUS_COLORS.nova_arte_reenviada },
                  arte_final_aprovada: { label: "Arte Final Aprovada", cls: PRE_PRODUCTION_STATUS_COLORS.arte_final_aprovada },
                  em_producao: { label: "Em Produção", cls: PRE_PRODUCTION_STATUS_COLORS.em_producao },
                  pronto_entrega: { label: "Pronto para envio", cls: "bg-blue-100 text-blue-800" },
                  pronto_retirada: { label: "Pronto para retirada", cls: "bg-blue-100 text-blue-800" },
                  saiu_entrega: { label: "Saiu para entrega", cls: "bg-indigo-100 text-indigo-800" },
                  em_transporte: { label: "Em transporte", cls: "bg-indigo-100 text-indigo-800" },
                  entregue: { label: "Entregue", cls: "bg-emerald-100 text-emerald-800" },
                  refazendo_material: { label: "Refazendo Material", cls: "bg-red-100 text-red-800" },
                };
                const statusBadge = itemStatusConfig[itemStatus] ?? { label: itemStatus, cls: "bg-gray-100 text-gray-700" };

                return (
                  <OrderItemWorkflowCard
                    key={i}
                    item={item}
                    itemIndex={i + 1}
                    totalItems={(o.items ?? []).length}
                    statusLabel={statusBadge.label}
                    statusClassName={statusBadge.cls}
                    isExpanded={isExpanded}
                    onToggle={() => toggleItemExpanded(i)}
                    trailing={!isProductionRole ? (
                      <span className="text-right">
                        <span className="block text-[10px] text-slate-400">Unit. {fmt(parseFloat(item.priceAtOrder))}</span>
                        <span className="block text-xs font-bold text-slate-700">Total: {fmt(parseFloat(item.priceAtOrder) * item.quantity)}</span>
                      </span>
                    ) : undefined}
                  >
                    {(Boolean(item.etiquetaImpressa) || Number(item.labelPrintCount ?? 0) > 0) && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-2.5">
                        <span className="text-xs font-medium text-slate-600">Etiqueta deste item</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[10px] text-slate-600">Já impressa · {item.labelPrintCount ?? 1}x</Badge>
                          <ThermalLabelButton
                            compact
                            item={{
                              ...o,
                              ...item,
                              orderId: o.id,
                              orderNumber: o.orderNumber,
                              purchaseDate: o.createdAt,
                              orderStatus: o.status,
                              orderItemId: item.id,
                            }}
                          />
                        </div>
                      </div>
                    )}
                    {itemDeliveryProtocol?.responsibleName && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-100 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">
                        <span className="font-semibold">Entrega deste item confirmada</span>
                        <span>Por: {itemDeliveryProtocol.responsibleName}</span>
                        {itemDeliveryProtocol.pickupType === "terceiros" && itemDeliveryProtocol.relationship && <span>Relação: {itemDeliveryProtocol.relationship}</span>}
                        {itemDeliveryProtocol.deliveredAt && <span>{new Date(itemDeliveryProtocol.deliveredAt).toLocaleString("pt-BR")}</span>}
                      </div>
                    )}
                    {/* Grid 3 colunas com divisores visuais — colapsável */}
                    <div className={`grid grid-cols-1 items-start gap-3 bg-gray-50/60 p-3 ${sellerMode ? "lg:grid-cols-2" : "lg:grid-cols-3"}`}>

                      {/* Col 1 — Especificações + Arquivo do Cliente */}
                      <div className="space-y-3">
                        {/* Especificações */}
                        <div className="min-h-[190px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-3">
                            <Ruler className="w-3 h-3" /> Especificações
                          </p>
                          <OrderItemSpecs
                            customDimensions={item.customDimensions}
                            variationSnapshot={item.variationSnapshot}
                            selectedAttributes={item.selectedAttributes}
                            artFileUrl={item.artFileUrl}
                            showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode}
                            shippingLabel={item.shippingLabel || item.delivery?.label || item.delivery?.name || item.shippingMethod}
                            shippingPrice={item.shippingPrice}
                            notes={item.notes}
                            prazoName={item.prazoName}
                            prazoHours={item.prazoHours}
                            postPurchaseDisplay
                            purchaseDate={o.createdAt}
                            showUrgency={false}
                            urgencyRate={item.urgencyRate}
                            urgencyMultiplier={item.urgencyMultiplier}
                            urgencyUnit={item.urgencyUnit}
                            urgencySurcharge={item.urgencySurcharge}
                            quantity={item.quantity}
                          />
                          {!item.customDimensions && !item.variationSnapshot && !item.selectedAttributes && !item.notes && (
                            <p className="text-xs text-gray-400 italic">Sem especificações adicionais</p>
                          )}
                        </div>

                        {/* Arquivo do Cliente */}
                        <div className="min-h-[235px] rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                          <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1.5 mb-3">
                            <FileImage className="w-3 h-3 text-blue-500" /> Arquivo do Cliente
                          </p>
                          <ItemFileColumn
                            artFileUrl={item.artFileUrl}
                            showArtworkUpload={item.showArtworkUpload} artworkUploadMode={item.artworkUploadMode}
                            onLightbox={setLightboxUrl}
                            preProductionStatus={item.preProductionStatus || "liberado_analise"}
                            orderItemId={sellerMode ? undefined : item.id}
                            orderId={sellerMode ? undefined : orderId!}
                          />
                        </div>
                      </div>

                      {/* Col 2 — Prévia da Arte (operacional apenas para admin) */}
                      {!sellerMode && <div className="min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                        <ItemPreviewSection
                          orderId={orderId!}
                          orderItemId={item.id}
                          preProductionStatus={itemStatus}
                          disabled={isItemSent}
                          onLightbox={setLightboxUrl}
                          orderStatus={o.status}
                          onExternalFileChange={(f) => setPendingFile(item.id, f)}
                          onExternalNotesChange={(n) => setPendingNote(item.id, n)}
                          externalFile={pendingFiles.get(item.id) ?? null}
                        />
                      </div>}

                      {sellerMode && <div className="border-t border-gray-100 p-5 lg:border-l lg:border-t-0">
                        <p className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Acompanhamento da arte</p>
                        <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadge.cls}`}>{statusBadge.label}</span>
                        <p className="mt-3 text-xs leading-relaxed text-gray-500">A conferência e a atualização de arte são realizadas pela equipe responsável. Use o arquivo deste pedido para acompanhar a versão em produção.</p>
                      </div>}

                      {/* Col 3 — Pré-Impressão + Ação de Correção */}
                      {!sellerMode && <div className="min-h-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        <ItemProductionSection
                          orderId={orderId!}
                          orderItemId={item.id}
                          productName={item.productName}
                          preProductionStatus={itemStatus}
                          correctionAction={item.correctionAction}
                          orderStatus={o.status}
                          totalItems={(o.items ?? []).length}
                          pendingPreviewFile={pendingFiles.get(item.id) ?? null}
                          pendingPreviewNotes={pendingNotes.get(item.id) ?? ""}
                          onPreviewUploaded={() => { setPendingFile(item.id, null); setPendingNote(item.id, ""); }}
                          onCollapseItem={() => collapseItem(i)}
                          disabled={isItemSent}
                          canAdminEditSentStatus={!sellerMode && Boolean(adminUser && ["admin", "superadmin"].includes(adminUser.role) && adminUser.accountScope !== "operator")}
                        />
                      </div>}

                    </div>
                  </OrderItemWorkflowCard>
                );
              })
            ) : (
              <Card>
                <CardContent className="py-10 text-center text-gray-400">
                  <Package className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Nenhum produto neste pedido</p>
                </CardContent>
              </Card>
            )}
              </div>
            </CardContent>
          </Card>

         {/* ── Botão Enviar para Produção — rodapé da seção de itens ── */}
          {!sellerMode && (o.status === "com_problemas" || o.status === "analisando") && (() => {
            // Bloco visível para pedidos em análise (analisando) ou com problemas (com_problemas).
            // O status global SÓ muda para em_producao quando o operador clicar em "Enviar para Produção".
            const items: any[] = o.items ?? [];
            // Para pedidos de 1 item: o bloco não precisa aparecer (o botão "Produzir" já cuida disso)
            if (items.length <= 1) return null;

            const allApproved = items.length > 0 && items.every(
              (i: any) => i.preProductionStatus === "arte_final_aprovada" || i.preProductionStatus === "em_producao"
            );

            const approvedCount = items.filter((i: any) => i.preProductionStatus === "arte_final_aprovada" || i.preProductionStatus === "em_producao").length;
            const pendingCount = items.length - approvedCount;
            const lockReason = allApproved
              ? ""
              : `${pendingCount} ${pendingCount === 1 ? "item ainda precisa" : "itens ainda precisam"} da aprovação da arte`;

            return (
              <Card id="multi-item-production-action" className={`border-2 ${
                allApproved ? "border-green-300 bg-green-50" : "border-amber-200 bg-amber-50"
              }`}>
                <CardContent className="py-5">
                  <div className="flex items-center justify-between flex-wrap gap-4">
                    <div>
                      <p className="font-semibold text-gray-800 text-sm mb-1">
                        {allApproved ? "✅ Artes aprovadas — pronto para produção" : "🔒 Produção aguardando aprovação das artes"}
                      </p>
                      <p className={`text-xs ${allApproved ? "text-green-700" : "text-amber-700"}`}>
                        {approvedCount} de {items.length} itens aprovados.
                      </p>
                      {!allApproved && lockReason && (
                        <p className="text-xs text-amber-700">{lockReason}</p>
                      )}
                      {allApproved && (
                        <p className="text-xs text-green-700">
                          Todos os itens foram aprovados pelo cliente. Clique para iniciar a produção.
                        </p>
                      )}
                    </div>
                    <Button
                      onClick={() => setShowSendToProductionConfirm(true)}
                      disabled={!allApproved || sendToProductionMutation.isPending}
                      size="lg"
                      className={`gap-2 ${
                        allApproved
                          ? "bg-green-600 hover:bg-green-700 text-white"
                          : "bg-gray-200 text-gray-400 cursor-not-allowed"
                      }`}
                    >
                      {sendToProductionMutation.isPending
                        ? <Loader2 className="w-5 h-5 animate-spin" />
                        : <PlayCircle className="w-5 h-5" />
                      }
                      Enviar para Produção
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* ── Dados do Cliente ── */}
          {/* ── Modal de confirmação: Enviar para Produção ── */}
          {!sellerMode && <Dialog open={showSendToProductionConfirm} onOpenChange={setShowSendToProductionConfirm}>
            <DialogContent className="max-w-sm" aria-describedby="send-prod-desc">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-green-700">
                  <PlayCircle className="w-5 h-5" />
                  Enviar para Produção
                </DialogTitle>
                <DialogDescription id="send-prod-desc" className="text-sm text-gray-600 pt-1">
                  Todos os itens deste pedido serão liberados para a linha de produção e o cliente será notificado. Essa ação não pode ser desfeita automaticamente.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter className="flex gap-2 pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1 bg-transparent"
                  onClick={() => setShowSendToProductionConfirm(false)}
                  disabled={sendToProductionMutation.isPending}
                >
                  Cancelar
                </Button>
                <Button
                  size="sm"
                  className="flex-1 !bg-green-600 !text-white hover:!bg-green-700"
                  disabled={sendToProductionMutation.isPending}
                  onClick={() => {
                    if (!orderId) return;
                    sendToProductionMutation.mutate({ orderId }, {
                      onSuccess: () => setShowSendToProductionConfirm(false),
                    });
                  }}
                >
                  {sendToProductionMutation.isPending
                    ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                    : null}
                  Confirmar Produção
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>}
          {(() => {
            // Prioridade: dados do perfil cadastrado > dados do checkout
            const cd = o.customerData;
            const name = cd ? `${cd.firstName} ${cd.lastName}` : (o.deliveryFullName || o.guestName || "Não informado");
            // Telefone: perfil (com remoção de +55) > checkout
            const phone = cd?.phone || o.deliveryPhone || null;
            const email = cd?.email || o.guestEmail || null;
            const cpfCnpj = cd?.cpfCnpj || o.cpfCnpj || null;
            return (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold">
                    <User className="w-5 h-5 text-pink-600" /> Dados do Cliente
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Nome</p>
                      <p className="font-semibold text-gray-900">{name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">Telefone</p>
                      <p className="font-semibold text-gray-900">{formatPhone(phone)}</p>
                    </div>
                    {email && (
                      <div>
                        <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">E-mail</p>
                        <p className="font-semibold text-gray-900 break-all">{email}</p>
                      </div>
                    )}
                    <div>
                      <p className="text-xs text-gray-500 font-medium uppercase tracking-wide">CPF/CNPJ</p>
                      <p className="font-semibold text-gray-900">{formatCpfCnpj(cpfCnpj)}</p>
                    </div>
                    <div className="md:col-span-2 mt-1 border-t border-pink-100 pt-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-pink-600">Vendedor Responsável</p>
                      <p className="font-semibold text-pink-700">{o.sellerName || o.salesOwnerName || "Venda Direta (Site)"}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* ── Resumo Financeiro ── */}
          {!isProductionRole && <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <DollarSign className="w-5 h-5 text-pink-600" aria-hidden="true" /> Resumo financeiro
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-50" role="list" aria-label="Composição financeira do pedido">
                {o.items && o.items.length > 0 && (() => {
                  const subtotal = o.items.reduce((acc: number, item: any) =>
                    acc + parseFloat(item.priceAtOrder) * item.quantity, 0);
                  return (
                    <div className="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3" role="listitem">
                      <div className="flex items-center gap-2">
                        <Package className="w-3.5 h-3.5 text-pink-500" aria-hidden="true" />
                        <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Subtotal Produtos</p>
                      </div>
                      <p className="text-sm font-semibold text-gray-800">{fmt(subtotal)}</p>
                    </div>
                  );
                })()}
                {hasShipping && (
                  <div className="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3" role="listitem">
                    <div className="flex items-center gap-2">
                      <Truck className="w-3.5 h-3.5 text-pink-500" aria-hidden="true" />
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Frete</p>
                    </div>
                    <p className={`text-sm font-semibold ${Number.isFinite(shippingAmount) && shippingAmount <= 0 ? "text-green-700" : "text-gray-800"}`}>
                      {isPickupShipping || (Number.isFinite(shippingAmount) && shippingAmount > 0) ? fmt(shippingAmount) : "Grátis"}
                    </p>
                  </div>
                )}
                <div className="flex items-center justify-between border-b border-gray-100 bg-white px-4 py-3" role="listitem">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-3.5 h-3.5 text-pink-600" aria-hidden="true" />
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wide">Total do Pedido</p>
                  </div>
                  <p className="text-base font-bold text-pink-700">{fmt(parseFloat(o.totalPrice))}</p>
                </div>
                <div className="grid grid-cols-1 gap-3 px-4 py-3 sm:grid-cols-2" role="listitem">
                  {o.paymentMethod && (
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-3.5 w-3.5 flex-shrink-0 text-pink-500" aria-hidden="true" />
                      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Método:</p>
                      <p className="text-sm font-semibold text-gray-800">{formatPaymentMethod(o.paymentMethod)}</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 flex-shrink-0 text-emerald-500" aria-hidden="true" />
                    <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Pagamento:</p>
                    <div className="min-w-0">
                      <span className={`inline-flex items-center leading-none text-sm font-semibold ${
                        o.paymentStatus === "pago" ? "text-emerald-700"
                        : o.paymentStatus === "parcial" ? "text-amber-700"
                        : o.paymentStatus === "cancelado" ? "text-red-700"
                        : "text-yellow-700"
                      }`}>
                        {o.paymentStatus === "pago" ? "Pago" : o.paymentStatus === "parcial" ? "Sinal Pago (Parcial)" : o.paymentStatus === "cancelado" ? "Cancelado" : o.paymentStatus === "reembolsado" ? "Reembolsado" : "Pendente"}
                      </span>
                      {o.paymentStatus === "parcial" && <p className="mt-1 text-xs text-amber-800">Recebido: {fmt(Number(o.amountPaid ?? 0))} · Saldo: {fmt(Number(o.amountDue ?? 0))}</p>}
                    </div>
                  </div>
                </div>
                {!sellerMode && o.paymentStatus !== "pago" && o.paymentStatus !== "cancelado" && (
                  <div className="border-t border-gray-100 bg-white px-4 py-3">
                    <Button
                      type="button"
                      className="w-full bg-pink-600 hover:bg-pink-700 sm:w-auto"
                      onClick={() => {
                        setReceivedPaymentMethod("pix");
                        setReceivedPaymentAmount(String(o.amountDue ?? o.totalPrice ?? "0").replace(".", ","));
                        setIsReceiveDialogOpen(true);
                      }}
                    >
                      <DollarSign className="mr-2 h-4 w-4" aria-hidden="true" />
                      Receber pagamento
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>}

          {!isProductionRole && !sellerMode && (
            <Dialog open={isReceiveDialogOpen} onOpenChange={setIsReceiveDialogOpen}>
              <DialogContent className="max-w-md" aria-describedby="receive-payment-description">
                <DialogHeader>
                  <DialogTitle>Confirmar Pagamento</DialogTitle>
                </DialogHeader>
                <p id="receive-payment-description" className="sr-only">Confirme a forma de pagamento recebida para registrar o recebimento do pedido.</p>
                <div className="space-y-5">
                  <div className="space-y-2 rounded-lg bg-gray-50 p-4">
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-gray-500">Pedido</span>
                      <span className="font-mono font-semibold text-right">#{o.orderNumber}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-gray-500">Cliente</span>
                      <span className="text-right font-medium">{o.guestName || o.deliveryFullName || "Cliente"}</span>
                    </div>
                    <div className="flex justify-between gap-4 text-sm">
                      <span className="text-gray-500">Saldo pendente</span>
                      <span className="text-base font-bold text-green-600">{fmt(parseFloat(o.amountDue || o.totalPrice || "0"))}</span>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="order-payment-amount" className="mb-2 block text-sm font-medium text-gray-700">Valor recebido</label>
                    <input
                      id="order-payment-amount"
                      inputMode="decimal"
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500"
                      value={receivedPaymentAmount}
                      onChange={(event) => setReceivedPaymentAmount(event.target.value.replace(/[^0-9,.]/g, ""))}
                      aria-describedby="order-payment-amount-help"
                    />
                    <p id="order-payment-amount-help" className="mt-1 text-xs text-gray-500">Informe um valor menor para registrar um sinal e manter o saldo devedor.</p>
                  </div>
                  <div>
                    <p className="mb-3 text-sm font-medium text-gray-700">Forma de Pagamento Recebida</p>
                    <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Forma de pagamento recebida">
                      {RECEIVED_PAYMENT_OPTIONS.map((option) => {
                        const Icon = option.icon;
                        const isSelected = receivedPaymentMethod === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            aria-label={`${option.label}${isSelected ? ", selecionado" : ""}`}
                            onClick={() => setReceivedPaymentMethod(option.value)}
                            className={`flex min-h-20 flex-col items-center justify-center gap-1 rounded-xl border-2 p-3 text-sm transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-2 ${
                              isSelected
                                ? "border-pink-500 bg-pink-50 font-semibold text-pink-700 shadow-[0_0_0_3px_rgba(236,72,153,0.14)]"
                                : "border-gray-200 text-gray-600 hover:border-pink-200 hover:bg-pink-50/40"
                            }`}
                          >
                            <Icon className="h-4 w-4" aria-hidden="true" />
                            <span>{option.label}</span>
                            {isSelected && <span className="sr-only">Forma de pagamento selecionada</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setIsReceiveDialogOpen(false)} disabled={confirmPaymentMutation.isPending}>
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    className="bg-pink-600 hover:bg-pink-700"
                    disabled={confirmPaymentMutation.isPending}
                    onClick={() => {
                      if (!orderId) return;
                      const normalizedAmount = Number(receivedPaymentAmount.replace(/\./g, "").replace(",", "."));
                      confirmPaymentMutation.mutate({ orderId, formaPagamento: receivedPaymentMethod, valorRecebido: normalizedAmount });
                    }}
                  >
                    {confirmPaymentMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />}
                    {confirmPaymentMutation.isPending ? "Confirmando..." : "Confirmar Pagamento"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          )}

          {/* ── Logística e Entrega ── */}
          {!isProductionRole && <OrderShippingPanel
            shippingMethod={o.shippingMethod}
            shippingLabel={o.shippingLabel}
            shippingPrice={o.shippingPrice}
            shippingEstimatedDays={o.shippingEstimatedDays}
            deliveryZipCode={o.deliveryZipCode}
            deliveryStreet={o.deliveryStreet}
            deliveryNumber={o.deliveryNumber}
            deliveryComplement={o.deliveryComplement}
            deliveryReference={o.deliveryReference}
            deliveryNeighborhood={o.deliveryNeighborhood}
            deliveryCity={o.deliveryCity}
            deliveryState={o.deliveryState}
            deliveryLatitude={o.deliveryLatitude}
            deliveryLongitude={o.deliveryLongitude}
            deliveryFullName={o.deliveryFullName}
            deliveryProtocol={o.deliveryProtocol}
          />}

          {!isProductionRole && !sellerMode && <ShippingLabelViewer orderId={o.id} />}

          {!isProductionRole && o.notes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Truck className="w-5 h-5" /> Observações do Pedido
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-gray-700 whitespace-pre-wrap text-sm">{o.notes}</p>
              </CardContent>
            </Card>
          )}

        </div>
      </div>

      <DeliveryConfirmationDialog
        open={deliveryDialogOpen}
        orderLabel={o.orderNumber}
        pending={isUpdating}
        onOpenChange={setDeliveryDialogOpen}
        onConfirm={confirmDelivery}
      />
      <Dialog open={refundDialogOpen} onOpenChange={(open) => { if (!isUpdating) setRefundDialogOpen(open); }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalhes do estorno</DialogTitle>
            <DialogDescription>
              O cancelamento do pedido <strong>{o.orderNumber}</strong> exige um registro financeiro completo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label htmlFor="refund-method" className="text-sm font-medium text-gray-700">Forma de devolução *</label>
              <Select value={refundMethod} onValueChange={(value) => setRefundMethod(value as typeof refundMethod)}>
                <SelectTrigger id="refund-method"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pix">Pix</SelectItem>
                  <SelectItem value="cartao_credito">Estorno no Cartão de Crédito</SelectItem>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="credito_loja">Crédito na Loja</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label htmlFor="refund-transaction" className="text-sm font-medium text-gray-700">Código de autenticação / transação *</label>
              <input
                id="refund-transaction"
                value={refundTransactionCode}
                onChange={(event) => setRefundTransactionCode(event.target.value)}
                placeholder="Ex.: TRN-2026-000123"
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-pink-500"
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="refund-reason" className="text-sm font-medium text-gray-700">Motivo do cancelamento *</label>
              <Textarea
                id="refund-reason"
                value={refundReason}
                onChange={(event) => setRefundReason(event.target.value)}
                placeholder="Descreva o motivo e o contexto da devolução..."
                rows={4}
              />
            </div>
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Será criada uma saída no fluxo de caixa com o valor de <strong>{fmt(Number(o.totalPrice ?? 0))}</strong> e os dados acima ficarão no histórico do pedido.
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRefundDialogOpen(false)} disabled={isUpdating}>Voltar</Button>
            <Button type="button" className="bg-red-600 hover:bg-red-700" onClick={() => void confirmCancellation()} disabled={isUpdating || !refundTransactionCode.trim() || !refundReason.trim()}>
              {isUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {isUpdating ? "Registrando..." : "Confirmar cancelamento e estorno"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog open={manualStatusConfirmationOpen} onOpenChange={setManualStatusConfirmationOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar mudança de status?</AlertDialogTitle>
            <AlertDialogDescription>
              O pedido <strong>{o.orderNumber}</strong> será alterado manualmente para <strong>{STATUS_OPTIONS.find((option) => option.value === newStatus)?.label ?? newStatus}</strong>. Deseja continuar?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isUpdating}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); void confirmManualStatusUpdate(); }} disabled={isUpdating}>
              {isUpdating ? "Atualizando..." : "Confirmar mudança"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {/* Lightbox */}
      <Dialog open={!!lightboxUrl} onOpenChange={() => setLightboxUrl(null)}>
        <DialogContent className="max-w-4xl p-2 bg-black/95" aria-describedby={undefined}>
          <DialogHeader className="sr-only">
            <DialogTitle>Visualizar imagem</DialogTitle>
            <DialogDescription>Visualização em tela cheia</DialogDescription>
          </DialogHeader>
          <div className="relative">
            <button
              onClick={() => setLightboxUrl(null)}
              className="absolute top-2 right-2 z-10 w-8 h-8 bg-white/20 hover:bg-white/40 rounded-full flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
            {lightboxUrl && (
              <img src={lightboxUrl} alt="Visualização" className="w-full max-h-[85vh] object-contain rounded-lg" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function AdminOrderDetail() {
  const [, params] = useRoute("/admin/pedidos/:id");
  const search = useSearch();
  const orderId = params?.id ? parseInt(params.id) : null;
  const searchParams = new URLSearchParams(search);
  const fromKanban = searchParams.get("from") === "kanban";
  const requestedKanbanRoute = searchParams.get("kanbanRoute");
  const kanbanRoutes = new Set(["/admin/kanban", "/admin/pedidos/kanban", "/admin/producao/kanban"]);
  const kanbanBackRoute = requestedKanbanRoute && kanbanRoutes.has(requestedKanbanRoute)
    ? requestedKanbanRoute
    : "/admin/producao/kanban";
  const { path: menuBackRoute, label: menuBackLabel } = getAdminMenuParentTarget(`/admin/pedidos/${orderId ?? "0"}`);
  const backRoute = fromKanban ? kanbanBackRoute : menuBackRoute;
  const backLabel = fromKanban ? "Voltar para Kanban" : menuBackLabel;
  const productionOnly = searchParams.get("view") === "production";
  const returnToPrepress = ["pre-impressao", "dashboard-producao", "pre-impressao-rework"].includes(searchParams.get("from") ?? "");
  return (
    <AdminLayout>
      <OrderDetailContent orderId={orderId} backRoute={backRoute} backLabel={backLabel} productionOnly={productionOnly} returnToPrepress={returnToPrepress} />
    </AdminLayout>
  );
}
