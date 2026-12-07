import { useState } from "react";
import { Link } from "wouter";
import { Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { trpc } from "@/lib/trpc";

const money = (value: unknown) => Number(value ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const number = (value: unknown) => Number(value ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function FreeShippingBanner() {
  const [open, setOpen] = useState(false);
  const { data: banner } = trpc.homePromotion.getBanner.useQuery(undefined, { staleTime: 0, refetchOnWindowFocus: true });
  const { data, isLoading, isError, refetch } = trpc.homePromotion.getParticipants.useQuery(undefined, { enabled: open, staleTime: 0 });

  if (!banner?.isActive || !banner.imageUrl) return null;

  return (
    <section className="bg-white px-4 pt-3 sm:pt-4" aria-label="Frete grátis em produtos selecionados">
      <div className="mx-auto max-w-7xl">
        <button type="button" onClick={() => setOpen(true)} aria-label="Consultar regras de frete grátis" aria-haspopup="dialog" className="block w-full cursor-pointer rounded-2xl shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500 focus-visible:ring-offset-4">
          <img src={banner.imageUrl} alt="FRETE GRÁTIS em produtos selecionados — Consultar regras" className="block h-auto w-full rounded-2xl object-contain" />
        </button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto bg-white text-slate-900 sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl"><Truck className="h-5 w-5 shrink-0 text-pink-600" />Regras de Frete Grátis</DialogTitle>
            <DialogDescription>Benefício válido para produtos selecionados, conforme as condições do pedido e o endereço de entrega.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 text-sm leading-6 text-slate-600">
            <div className="rounded-xl border border-pink-100 bg-pink-50 p-4">
              <p className="font-semibold text-slate-900">Como aproveitar</p>
              <p>Escolha os produtos participantes indicados abaixo e pelas condições de Frete Grátis no configurador. Informe seu CEP para confirmar a disponibilidade. O benefício depende do valor mínimo, do peso total e da distância ou UF cadastrada.</p>
            </div>
            <div className="space-y-3">
              <p><strong className="text-slate-900">Entrega local (Moto ou Carro):</strong> válida nas faixas de distância em km cadastradas para os produtos, respeitando o valor mínimo e o peso máximo de cada faixa. Os limites normais de cada modalidade continuam valendo.</p>
              <p><strong className="text-slate-900">Retirada na loja:</strong> pode ter desconto no pedido quando a faixa de distância e os demais requisitos forem atendidos e houver desconto de retirada cadastrado. Não é um desconto automático para toda retirada.</p>
              <p><strong className="text-slate-900">Transportadoras:</strong> válida somente nas UFs participantes e dentro do valor mínimo e peso máximo cadastrados. A gratuidade se aplica à opção econômica disponível; modalidades expressas podem continuar pagas.</p>
              <p>Todos os itens precisam participar da campanha aplicável. Ao adicionar produtos ou aumentar a quantidade, o benefício pode deixar de valer; nesse caso, o frete normal será atualizado. A confirmação aparece no configurador, no carrinho e no Checkout após informar o endereço.</p>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="mb-3 font-semibold text-slate-900">Produtos participantes e condições cadastradas</h3>
              {isLoading ? <p role="status" className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" />Carregando condições...</p> : isError ? <div role="alert"><p>Não foi possível carregar as condições agora.</p><Button type="button" variant="outline" size="sm" onClick={() => refetch()} className="mt-2">Tentar novamente</Button></div> : (
                <>
                  {data?.global && <div className="mb-3 rounded-xl bg-emerald-50 p-3 text-emerald-900"><p className="font-semibold">Campanha geral de entrega local</p><p>Válida para os produtos liberados: {Number(data.global.minOrderValue) > 0 ? `pedido a partir de ${money(data.global.minOrderValue)}; ` : ""}{Number(data.global.maxWeightKg) > 0 ? `até ${number(data.global.maxWeightKg)} kg; ` : ""}{Number(data.global.maxDistanceKm) > 0 ? `até ${number(data.global.maxDistanceKm)} km.` : "conforme a região atendida."}</p></div>}
                  {data?.products.length ? <ul className="space-y-3">{data.products.map(product => (
                    <li key={product.id} className="rounded-xl border border-slate-200 p-3">
                      <Link href={`/produto/${product.id}`} onClick={() => setOpen(false)} className="font-semibold text-pink-700 underline-offset-4 hover:underline">{product.name}<span className="ml-2 text-xs font-medium text-emerald-700">Frete Grátis*</span></Link>
                      {product.global && <p className="mt-1 text-xs">Participa da campanha geral de entrega local, nas condições acima.</p>}
                      {product.local.map((rule, index) => <p key={`local-${index}`} className="mt-1 text-xs">Local: {number(rule.minDistanceKm)} a {number(rule.maxDistanceKm)} km · a partir de {money(rule.minOrderValue)} · até {number(rule.maxWeightKg)} kg{Number(rule.pickupDiscount) > 0 ? ` · desconto na retirada: ${money(rule.pickupDiscount)}` : ""}.</p>)}
                      {product.carriers.map((rule, index) => <p key={`carrier-${index}`} className="mt-1 text-xs">Transportadora: {rule.state} · a partir de {money(rule.minOrderValue)} · até {number(rule.maxWeightKg)} kg.</p>)}
                    </li>
                  ))}</ul> : <p>Nenhum produto participante disponível no momento. Consulte o catálogo para conhecer nossos produtos.</p>}
                  <p className="mt-3 text-xs">* Sujeito às condições cadastradas e à cotação para o endereço informado. O banner não garante gratuidade para todos os produtos ou regiões.</p>
                </>
              )}
            </div>
            <Button type="button" variant="outline" className="w-full border-pink-200 text-pink-700" onClick={() => setOpen(false)}>Entendi</Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
