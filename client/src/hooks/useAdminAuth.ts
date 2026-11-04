/**
 * Hook de autenticação para administradores do sistema.
 * Usa a autenticação própria (email/senha) independente do Manus OAuth.
 */

import { trpc } from "@/lib/trpc";
import { useAdminAuth as useManusAdminAuth } from "@/_core/hooks/useAdminAuth";
import { useCallback } from "react";
import { clearBrowserSessionState } from "@/lib/sessionCleanup";

export type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: "superadmin" | "admin" | "colaborador" | "production" | "seller";
  accountScope?: "administrator" | "operator";
};

export function useAdminAuth() {
  const { data: adminUser, isLoading, refetch } = trpc.adminAuth.me.useQuery(undefined, {
    retry: false,
    staleTime: 60 * 1000, // 1 minuto
  });

  const loginMutation = trpc.adminAuth.login.useMutation();
  const logoutMutation = trpc.adminAuth.logout.useMutation();
  const manusAuth = useManusAdminAuth();
  const manusUser = manusAuth.user;
  const usesManusAuth = typeof window !== "undefined" &&
    (window.location.hostname.includes("manus.") || window.location.hostname.includes("manus.space"));
  const manusRole = String(manusUser?.role ?? "");
  const isManusAdministrator = manusRole === "admin" || manusRole === "superadmin";
  const manusAdminUser = usesManusAuth && manusAuth.isAuthenticated && manusUser && isManusAdministrator
    ? {
        id: manusUser.id,
        name: manusUser.name || "Administrador",
        email: manusUser.email || "",
        role: manusRole === "superadmin" ? "superadmin" : "admin",
        accountScope: "administrator",
      }
    : null;
  const effectiveAdminUser = adminUser ?? manusAdminUser;

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginMutation.mutateAsync({ email, password });
    await refetch();
    return result;
  }, [loginMutation, refetch]);

  const logout = useCallback(async (redirectPath?: string) => {
    const isSellerSession = adminUser?.role === "seller";
    // Remove imediatamente os marcadores do modo Vendas Loja e qualquer
    // estado de cliente associado, antes mesmo da resposta da mutação.
    clearBrowserSessionState();
    if (!adminUser && manusAdminUser) {
      await manusAuth.logout();
      window.location.href = redirectPath ?? "/admin/login";
      return;
    }
    await logoutMutation.mutateAsync();
    await refetch();
    // O vendedor nunca deve cair no login público de clientes, mesmo que
    // algum chamador legado ainda forneça "/" como destino.
    window.location.href = isSellerSession ? "/vendedor/login" : (redirectPath ?? "/admin/login");
  }, [adminUser, logoutMutation, manusAdminUser, manusAuth, refetch]);

  return {
    adminUser: effectiveAdminUser,
    isLoading: isLoading || (usesManusAuth && manusAuth.loading),
    login,
    logout,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error?.message ?? null,
  };
}
