import { useEffect, useState } from "react";
import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Eye, EyeOff, Loader2, Lock, Mail, ArrowLeft } from "lucide-react";
import { clearBrowserSessionState } from "@/lib/sessionCleanup";
import { SELLER_STORE_MODE_KEY } from "@/components/seller/SellerStoreBar";

export default function SellerLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailReadOnly, setEmailReadOnly] = useState(true);
  const [passwordReadOnly, setPasswordReadOnly] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const customerLogout = trpc.customerAuth.logout.useMutation();
  const sellerLogin = trpc.adminAuth.loginSeller.useMutation({
    onError: (err) => setError(err.message || "Falha no login comercial."),
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(SELLER_STORE_MODE_KEY);
    }
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    try {
      // Encerra uma sessão de cliente que possa estar no mesmo navegador antes
      // de criar a sessão comercial própria.
      await customerLogout.mutateAsync().catch(() => undefined);
      clearBrowserSessionState();
      await sellerLogin.mutateAsync({ email, password });
      window.localStorage.setItem(SELLER_STORE_MODE_KEY, "1");
      window.location.assign("/?sellerMode=1");
    } catch (err: any) {
      setError(err?.message || "Falha no login comercial.");
    }
  };

  const isPending = sellerLogin.isPending || customerLogout.isPending;

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" className="mb-4 inline-flex items-center gap-2 text-pink-400 hover:text-pink-300 text-sm">
            <ArrowLeft className="h-4 w-4" /> Voltar para a loja
          </Link>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-pink-600 shadow-lg shadow-pink-500/30">
            <Lock className="h-8 w-8 text-white" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-white">Acesso do Vendedor</h1>
          <p className="mt-1 text-slate-400">Entre para iniciar as vendas no balcão</p>
        </div>
        <Card className="border-slate-800 bg-slate-900 shadow-2xl">
          <CardHeader>
            <CardTitle className="text-white">Login comercial</CardTitle>
            <CardDescription className="text-slate-400">Use as credenciais da sua conta de vendedor.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4" autoComplete="off">
              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
              <div className="space-y-2">
                <Label htmlFor="seller-email" className="text-slate-300">E-mail</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <Input id="seller-email" name="acesso_usuario_campo" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" readOnly={emailReadOnly} onFocus={(e) => { e.currentTarget.removeAttribute("readOnly"); setEmailReadOnly(false); }} required disabled={isPending} className="bg-slate-800 border-slate-700 pl-10 text-white" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="seller-password" className="text-slate-300">Senha</Label>
                <div className="relative">
                  <Input id="seller-password" name="acesso_chave_campo" type="text" style={{ WebkitTextSecurity: showPassword ? "none" : "disc" } as React.CSSProperties} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" readOnly={passwordReadOnly} onFocus={(e) => { e.currentTarget.removeAttribute("readOnly"); setPasswordReadOnly(false); }} required disabled={isPending} className="bg-slate-800 border-slate-700 pr-10 text-white" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300" aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <Button type="submit" disabled={isPending} className="h-11 w-full bg-pink-600 font-semibold text-white hover:bg-pink-700">
                {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Entrando...</> : "Entrar como vendedor"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <p className="mt-6 text-center text-xs text-slate-600">Acesso exclusivo para vendedores autorizados.</p>
      </div>
    </div>
  );
}
