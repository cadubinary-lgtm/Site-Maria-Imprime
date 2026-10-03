import { useEffect, useState } from "react";
import { KeyRound, Loader2, Save, ShieldCheck, Smartphone } from "lucide-react";
import AdminLayout from "@/components/AdminLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

export default function ExpeditionInternalSettings() {
  const utils = trpc.useUtils();
  const settingsQuery = trpc.expedition.getMobileSettings.useQuery();
  const saveMutation = trpc.expedition.updateMobileSettings.useMutation({
    onSuccess: async () => {
      await settingsQuery.refetch();
      await utils.expedition.getMobileSettings.invalidate();
      toast.success("PIN dos operadores atualizado com sucesso.");
    },
    onError: (error) => toast.error(error.message || "Não foi possível salvar o PIN."),
  });
  const [pin, setPin] = useState("");

  useEffect(() => {
    if (settingsQuery.data?.pin) setPin(settingsQuery.data.pin);
  }, [settingsQuery.data?.pin]);

  const handlePinChange = (value: string) => {
    setPin(value.replace(/\D/g, "").slice(0, 4));
  };

  const handleSave = () => {
    if (!/^\d{4}$/.test(pin)) {
      toast.error("Digite exatamente 4 dígitos para o PIN.");
      return;
    }
    saveMutation.mutate({ pin });
  };

  return (
    <AdminLayout>
      <main className="min-h-full bg-slate-50/70 p-5 sm:p-8">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="flex flex-wrap items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-100 text-pink-700 shadow-sm">
              <Smartphone className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-pink-600">Expedição interna</p>
              <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-950">Gerenciamento da Expedição Mobile</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                Controle de acesso e segurança para os operadores de fábrica através de dispositivos móveis.
              </p>
            </div>
          </header>

          <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
            <CardHeader className="border-b border-slate-100 bg-white sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                  <KeyRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <CardTitle className="text-lg text-slate-950">PIN de Acesso dos Operadores</CardTitle>
                  <CardDescription className="mt-1 max-w-xl leading-5">
                    Este PIN é solicitado depois que o operador abre um QR Code válido da etiqueta de expedição.
                    A alteração passa a valer imediatamente nos próximos acessos mobile.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6 p-5 sm:p-6">
              {settingsQuery.isLoading ? (
                <div className="flex min-h-24 items-center justify-center text-slate-500" role="status" aria-live="polite">
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
                  Carregando PIN ativo...
                </div>
              ) : settingsQuery.isError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">
                  Não foi possível carregar o PIN ativo. Atualize a página e tente novamente.
                </div>
              ) : (
                <div className="max-w-sm space-y-2">
                  <Label htmlFor="expedition-mobile-pin">PIN de Acesso dos Operadores</Label>
                  <Input
                    id="expedition-mobile-pin"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{4}"
                    maxLength={4}
                    autoComplete="off"
                    value={pin}
                    onChange={(event) => handlePinChange(event.target.value)}
                    className="h-12 text-center text-xl font-semibold tracking-[0.5em]"
                    aria-describedby="expedition-pin-help"
                  />
                  <p id="expedition-pin-help" className="text-xs leading-5 text-slate-500">
                    Use exatamente 4 dígitos numéricos. O valor padrão inicial é 1234.
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>Somente administradores podem alterar esta credencial.</span>
                </div>
                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={settingsQuery.isLoading || settingsQuery.isError || saveMutation.isPending}
                  className="bg-pink-600 text-white hover:bg-pink-700 sm:min-w-44"
                >
                  {saveMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="mr-2 h-4 w-4" aria-hidden="true" />}
                  Salvar Alterações
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </AdminLayout>
  );
}
