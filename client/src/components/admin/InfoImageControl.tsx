import { ImagePlus, Trash2, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

type Scope = "offset" | "cv";

type Props = {
  optionId: number;
  optionName: string;
  infoImageUrl?: string | null;
  scope: Scope;
  onSaved: () => void;
};

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

function readAsBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem"));
    reader.readAsDataURL(file);
  });
}

export function InfoImageControl({ optionId, optionName, infoImageUrl, scope, onSaved }: Props) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const uploadOffset = trpc.variationsOffset.uploadOptionInfoImage.useMutation();
  const uploadCv = trpc.variationsCv.uploadOptionInfoImage.useMutation();
  const removeOffset = trpc.variationsOffset.removeOptionInfoImage.useMutation();
  const removeCv = trpc.variationsCv.removeOptionInfoImage.useMutation();

  const handleFile = async (file?: File) => {
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type as (typeof ACCEPTED_TYPES)[number])) {
      toast.error("Use uma imagem PNG, JPG ou WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem precisa ter até 5 MB.");
      return;
    }
    setIsUploading(true);
    try {
      const dataBase64 = await readAsBase64(file);
      const input = { optionId, fileName: file.name, contentType: file.type as "image/png" | "image/jpeg" | "image/webp", dataBase64 };
      if (scope === "offset") await uploadOffset.mutateAsync(input);
      else await uploadCv.mutateAsync(input);
      toast.success("Imagem informativa salva!");
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a imagem informativa.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setIsUploading(true);
    try {
      if (scope === "offset") await removeOffset.mutateAsync({ optionId });
      else await removeCv.mutateAsync({ optionId });
      toast.success("Imagem informativa removida.");
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível remover a imagem.");
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-3" aria-label={`Imagem informativa de ${optionName}`}>
      <input ref={fileInputRef} type="file" accept={ACCEPTED_TYPES.join(",")} className="hidden" onChange={(event) => void handleFile(event.target.files?.[0])} />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className={`transition ${infoImageUrl ? "text-pink-500 hover:text-pink-700" : "text-gray-400 hover:text-pink-600"}`}
        title={infoImageUrl ? "Substituir imagem informativa" : "Adicionar imagem informativa"}
        aria-label={infoImageUrl ? `Substituir imagem informativa de ${optionName}` : `Adicionar imagem informativa para ${optionName}`}
      >
        {isUploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : infoImageUrl ? <img src={infoImageUrl} alt={`Miniatura da imagem informativa de ${optionName}`} className="h-7 w-7 rounded object-cover border border-pink-300" /> : <ImagePlus className="h-3.5 w-3.5" />}
      </button>
      {infoImageUrl && (
        <button type="button" onClick={() => void handleRemove()} disabled={isUploading} className="text-gray-300 transition hover:text-red-500" title="Remover imagem informativa" aria-label={`Remover imagem informativa de ${optionName}`}>
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </span>
  );
}
