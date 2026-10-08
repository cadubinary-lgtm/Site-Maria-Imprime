import { useEffect, useMemo, useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { UserRound, Search, X, Store } from "lucide-react";

export const SELLER_ASSOCIATED_CLIENT_KEY = "maria_imprime_seller_associated_client";
export const SELLER_STORE_MODE_KEY = "maria_imprime_seller_store_mode";

export type AssociatedSellerClient = {
  id: number;
  name: string;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
};

export default function SellerStoreBar() {
  const [query, setQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<AssociatedSellerClient | null>(null);
  const sellerQuery = trpc.sellers.seller.me.useQuery(undefined, { retry: false });
  const clientsQuery = trpc.sellers.seller.clients.useQuery(undefined, {
    enabled: Boolean(sellerQuery.data),
    retry: false,
  });

  useEffect(() => {
    if (!sellerQuery.data) return;
    try {
      const saved = window.localStorage.getItem(SELLER_ASSOCIATED_CLIENT_KEY);
      if (saved) setSelectedClient(JSON.parse(saved) as AssociatedSellerClient);
    } catch {
      window.localStorage.removeItem(SELLER_ASSOCIATED_CLIENT_KEY);
    }
  }, [sellerQuery.data]);

  const filteredClients = useMemo(() => {
    const term = query.trim().toLowerCase();
    const clients = clientsQuery.data ?? [];
    if (!term) return clients.slice(0, 8);
    return clients.filter((client) => [client.name, client.email, client.phone, client.whatsapp]
      .some((value) => String(value ?? "").toLowerCase().includes(term))).slice(0, 8);
  }, [clientsQuery.data, query]);

  if (!sellerQuery.data) return null;

  const selectClient = (client: AssociatedSellerClient) => {
    setSelectedClient(client);
    setQuery("");
    window.localStorage.setItem(SELLER_ASSOCIATED_CLIENT_KEY, JSON.stringify(client));
  };

  const clearClient = () => {
    setSelectedClient(null);
    window.localStorage.removeItem(SELLER_ASSOCIATED_CLIENT_KEY);
  };

  return (
    <div className="fixed inset-x-0 top-0 z-[60] border-b border-pink-200 bg-white/95 px-3 py-2 shadow-md backdrop-blur sm:px-6">
      <div className="mx-auto flex max-w-7xl items-center gap-3">
        <div className="hidden items-center gap-2 text-xs font-bold uppercase tracking-wide text-pink-700 md:flex">
          <Store className="h-4 w-4" aria-hidden="true" /> Vendas Loja
        </div>
        {selectedClient ? (
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5">
            <UserRound className="h-4 w-4 shrink-0 text-pink-600" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900">Cliente associado: {selectedClient.name}</p>
              <p className="truncate text-[11px] text-slate-500">{selectedClient.email || selectedClient.phone || "Sem contato cadastrado"}</p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-slate-500 hover:text-pink-700" onClick={clearClient} aria-label="Remover cliente associado">
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Associar Cliente — nome, e-mail, telefone ou CPF/CNPJ"
              className="h-9 border-pink-200 bg-white pl-9 text-sm focus-visible:ring-pink-300"
              aria-label="Associar Cliente"
            />
            {query.trim() && (
              <div className="absolute left-0 right-0 top-11 z-10 max-h-64 overflow-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xl">
                {filteredClients.length ? filteredClients.map((client) => (
                  <button key={client.id} type="button" onClick={() => selectClient(client)} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left hover:bg-pink-50">
                    <UserRound className="h-4 w-4 shrink-0 text-pink-600" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900">{client.name}</span>
                      <span className="block truncate text-xs text-slate-500">{client.email || client.phone || client.whatsapp || "Sem contato"}</span>
                    </span>
                  </button>
                )) : <p className="px-3 py-2 text-xs text-slate-500">Nenhum cliente encontrado.</p>}
              </div>
            )}
          </div>
        )}
        <span className="hidden whitespace-nowrap text-xs text-slate-500 lg:inline">O pedido será vinculado ao vendedor e ao cliente escolhido.</span>
      </div>
    </div>
  );
}
