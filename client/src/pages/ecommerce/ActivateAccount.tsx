import { useState } from "react";
import { Link, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle, Eye, EyeOff, Loader2, KeyRound, UserRoundCheck } from "lucide-react";

export default function ActivateAccount() {
  const token = new URLSearchParams(window.location.search).get("token") || "";
  const [, navigate] = useLocation();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ newPassword: "", confirmPassword: "" });
  const friendlyError = (message: string) => {
    if (message.includes("Token inválido") || message.includes("Token expirado")) return "Este link de ativação expirou ou já foi substituído. Solicite um novo acesso e use o e-mail mais recente.";
    if (message.includes("maiúscula") || message.includes("8 caracteres") || message.includes("número")) return "A senha deve ter pelo menos 8 caracteres, uma letra maiúscula e um número.";
    return "Não foi possível ativar sua conta. Confira os dados e tente novamente.";
  };

  const activateAccount = trpc.customerAuth.resetPassword.useMutation({
    onSuccess: () => {
      setSuccess(true);
      window.setTimeout(() => navigate("/"), 1000);
    },
    onError: (err) => setError(friendlyError(err.message)),
  });

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (!token) {
      setError("Este link de ativação é inválido ou expirou. Solicite um novo acesso.");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError("As senhas não coincidem.");
      return;
    }
    if (form.newPassword.length < 8 || !/[A-Z]/.test(form.newPassword) || !/[0-9]/.test(form.newPassword)) {
      setError("A senha deve ter pelo menos 8 caracteres, uma letra maiúscula e um número.");
      return;
    }
    activateAccount.mutate({ token, newPassword: form.newPassword });
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-white flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-pink-100 shadow-xl">
          <CardContent className="pt-12 pb-12 text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-pink-100">
              <CheckCircle className="h-10 w-10 text-pink-600" />
            </div>
            <h2 className="mb-3 text-2xl font-bold text-slate-900">Conta ativada!</h2>
            <p className="mb-2 text-slate-600">Sua senha foi criada e o acesso ao cadastro da loja está liberado.</p>
            <p className="text-sm text-slate-500">Você já está conectado. Redirecionando para a loja...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-white flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-100">
            <UserRoundCheck className="h-6 w-6 text-pink-600" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Ative sua conta</h1>
          <p className="mt-2 text-slate-500">Seu cadastro do balcão já existe na Maria Imprime</p>
        </div>

        <Card className="border-pink-100 shadow-xl">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-lg">
              <KeyRound className="h-5 w-5 text-pink-600" />
              Crie sua senha de acesso
            </CardTitle>
            <CardDescription>
              Defina uma senha para transformar seu cadastro em uma conta ativa na loja. Depois disso, você ficará conectado automaticamente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!token && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>Este link de ativação é inválido ou expirou.</AlertDescription>
              </Alert>
            )}
            {error && (
              <Alert variant="destructive" className="mb-4">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="activation-password">Nova senha</Label>
                <div className="relative">
                  <Input
                    id="activation-password"
                    type={showPassword ? "text" : "password"}
                    value={form.newPassword}
                    onChange={(event) => setForm((previous) => ({ ...previous, newPassword: event.target.value }))}
                    placeholder="Mínimo 8 caracteres"
                    required
                    autoComplete="new-password"
                    className="pr-10"
                  />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="text-xs text-slate-400">Mínimo 8 caracteres, uma letra maiúscula e um número.</p>
              </div>

              <div className="space-y-1">
                <Label htmlFor="activation-password-confirm">Confirmar senha</Label>
                <div className="relative">
                  <Input
                    id="activation-password-confirm"
                    type={showConfirm ? "text" : "password"}
                    value={form.confirmPassword}
                    onChange={(event) => setForm((previous) => ({ ...previous, confirmPassword: event.target.value }))}
                    placeholder="Repita a senha"
                    required
                    autoComplete="new-password"
                    className="pr-10"
                  />
                  <button type="button" onClick={() => setShowConfirm((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={showConfirm ? "Ocultar confirmação" : "Mostrar confirmação"}>
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={activateAccount.isPending || !token} className="h-11 w-full bg-pink-600 text-white hover:bg-pink-700">
                {activateAccount.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Ativando...</> : "Ativar minha conta"}
              </Button>
            </form>
            <div className="mt-6 text-center text-sm text-slate-500">
              <Link href="/login-cliente" className="font-medium text-pink-600 hover:text-pink-700">Voltar para o login</Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
