import React, { createContext, useContext, useEffect, useRef, ReactNode } from "react";
import { trpc } from "@/lib/trpc";
import { clearCustomerDeliverySnapshots } from "@/lib/sessionCleanup";

interface Customer {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  cpfCnpj: string | null;
  emailVerified: boolean;
  status: string;
  priceTier: "final" | "reseller";
  createdAt: number;
}

interface CustomerAuthContextType {
  customer: Customer | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  refetch: () => Promise<unknown>;
}

const CustomerAuthContext = createContext<CustomerAuthContextType>({
  customer: null,
  isLoading: true,
  isAuthenticated: false,
  refetch: async () => undefined,
});

export function CustomerAuthProvider({ children }: { children: ReactNode }) {
  const { data, isLoading, refetch } = trpc.customerAuth.me.useQuery(undefined, {
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const utils = trpc.useUtils();
  const previousCustomerIdRef = useRef<number | null | undefined>(undefined);

  // O cookie de sessão muda depois do login, mas as queries públicas do carrinho
  // não recebem automaticamente essa mudança de identidade. Invalidar aqui faz
  // o contador, o painel lateral e a página do carrinho lerem o carrinho correto
  // sem depender de F5.
  useEffect(() => {
    const customerId = data?.id ?? null;
    const previousCustomerId = previousCustomerIdRef.current;
    previousCustomerIdRef.current = customerId;
    if (previousCustomerId === undefined || previousCustomerId === customerId) return;
    if (previousCustomerId !== null && customerId === null) {
      clearCustomerDeliverySnapshots(previousCustomerId);
    }
    void utils.cart.getItems.invalidate();
    void utils.cart.getCount.invalidate();
  }, [data?.id, utils]);

  return (
    <CustomerAuthContext.Provider
      value={{
        customer: (data as Customer | null) ?? null,
        isLoading,
        isAuthenticated: !!data,
        refetch,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
