import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ImagePlus, Loader2, RotateCcw, Save, Upload } from "lucide-react";
import { toast } from "sonner";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { trpc } from "@/lib/trpc";
import { DEFAULT_FREE_SHIPPING_BANNER } from "@shared/free-shipping-promotion";

export default function AdminHomeBanners() {
  const utils = trpc.useUtils();
  const imageInput = useRef<HTMLInputElement>(null);
  const { data, isLoading, isError, refetch } = trpc.homePromotion.getBanner.useQuery();
  const save = trpc.homePromotion.saveBanner.useMutation();
  const [draft, setDraft] = useState(DEFAULT_FREE_SHIPPING_BANNER);
  const [uploading, setUploading] = useState(false);
  useEffect(() => { if (data) setDraft(data); }, [data]);

  const uploadImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      toast.error("Use uma imagem PNG, JPG ou WEBP de até 2 MB.");
      event.target.value = "";
      return;
    }
    setUploading(true);
    try {
      // Reutiliza o endpoint de upload já usado pelo carrossel da Home.
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/upload", { method: "POST", body: formData });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || "Não foi possível enviar a imagem.");
      setDraft(current => ({ ...current, imageUrl: payload.url }));
      toast.success("Imagem carregada", { description: "Clique em Salvar banner para aplicar na Home.", position: "top-right", duration: 3500, id: "home-free-shipping-banner-upload" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar a imagem.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const handleSave = async () => {
    try {
      await save.mutateAsync(draft);
      await utils.homePromotion.getBanner.invalidate();
      toast.success("Banner salvo com sucesso", {
        description: draft.isActive ? "O banner de Frete Grátis está ativo na Home." : "O banner de Frete Grátis está oculto na Home.",
        position: "top-right", duration: 3500, id: "home-free-shipping-banner-save",
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o banner.");
    }
  };

  const busy = isLoading || isError || uploading || save.isPending;
  return (
    <AdminLayout>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center gap-3"><ImagePlus className="h-7 w-7 text-pink-600" /><div><h1 className="text-2xl font-bold text-slate-900">Banners da Home</h1><p className="mt-1 text-sm text-slate-600">Gerencie a imagem e a exibição do banner de Frete Grátis.</p></div></header>
        <Card>
          <CardHeader><CardTitle>Banner de Frete Grátis (Home)</CardTitle><CardDescription>Exibido abaixo de Acesso rápido e acima de Produtos em destaque. Ao clicar, o cliente consulta as regras e os produtos participantes.</CardDescription></CardHeader>
          <CardContent className="space-y-5">
            {isLoading ? <p role="status" className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" />Carregando banner...</p> : isError ? <div role="alert"><p className="text-sm text-red-600">Não foi possível carregar o banner. Tente novamente antes de editar.</p><Button type="button" variant="outline" className="mt-2" onClick={() => refetch()}>Tentar novamente</Button></div> : <>
              <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4"><div><Label htmlFor="free-shipping-banner-active" className="font-semibold">Exibir banner de Frete Grátis na Home</Label><p className="mt-1 text-xs text-slate-500">Este controle só mostra ou oculta o banner. Não ativa nem desativa as regras de frete grátis.</p></div><div className="flex shrink-0 items-center gap-2"><span aria-live="polite" className="text-sm font-medium text-slate-600">{draft.isActive ? "Ativo" : "Oculto"}</span><Switch id="free-shipping-banner-active" checked={draft.isActive} disabled={busy} onCheckedChange={isActive => setDraft(current => ({ ...current, isActive }))} /></div></div>
              <div className="rounded-2xl border border-pink-100 bg-white p-2"><img src={draft.imageUrl} alt="Prévia do banner de Frete Grátis" className="h-auto w-full rounded-2xl object-contain" /></div>
              <input ref={imageInput} type="file" className="hidden" aria-label="Selecionar nova imagem do banner" accept="image/png,image/jpeg,image/webp" onChange={uploadImage} />
              <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" disabled={busy} onClick={() => imageInput.current?.click()}>{uploading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}Trocar / Enviar nova imagem</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setDraft(current => ({ ...current, imageUrl: DEFAULT_FREE_SHIPPING_BANNER.imageUrl }))}><RotateCcw className="mr-2 h-4 w-4" />Usar arte original</Button></div>
              <p className="text-xs leading-5 text-slate-500">PNG, JPG ou WEBP, até 2 MB. Arte original: 1000 × 101 px. Para maior nitidez em telas grandes, use uma versão maior na mesma proporção. A imagem inteira é preservada, sem recorte.</p>
              <Button type="button" disabled={busy} className="bg-pink-600 hover:bg-pink-700" onClick={handleSave}>{save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Salvar banner</Button>
            </>}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}
