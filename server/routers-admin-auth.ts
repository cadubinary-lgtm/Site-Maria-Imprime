/**
 * Admin Auth Router
 * Procedures tRPC para autenticação própria de administradores e gestão de admins.
 * Separado do Manus OAuth — login via email + senha.
 */

import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { eq, desc, and, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { getDb } from "./db";
import { adminAccounts, adminSessions, auditLogs, orders, quotations, sellerCommissions, sellers } from "../drizzle/schema";
import {
  loginAdmin,
  logoutAdmin,
  hashPassword,
  logAudit as logAuditAction,
  createFirstSuperAdmin,
  ADMIN_SESSION_COOKIE,
  authenticateAdminRequest,
} from "./admin-auth";
// Alias para compatibilidade interna
const logAudit = logAuditAction;
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { ENV } from "./_core/env";
import crypto from "node:crypto";

// ─── Helpers ───────────────────────────────────────────────────────────────────

function resolveManusAdminUser(ctx: any) {
  const manusUser = ctx.user;
  if (!manusUser || (manusUser.role !== "admin" && manusUser.role !== "superadmin")) return null;

  const isProjectOwner = Boolean(ENV.ownerOpenId) && manusUser.openId === ENV.ownerOpenId;
  return {
    adminId: manusUser.id,
    name: manusUser.name || "Admin",
    email: manusUser.email || "",
    role: isProjectOwner ? "superadmin" : manusUser.role,
  };
}

/**
 * Procedure que requer autenticação admin própria (não Manus OAuth)
 * Lê o cookie admin_session do request
 */
const adminAuthProcedure = publicProcedure.use(async ({ ctx, next }) => {
  const adminUser = await authenticateAdminRequest(ctx.req);
  if (!adminUser) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Login de administrador necessário" });
  }
  return next({ ctx: { ...ctx, adminUser } });
});

/**
 * Procedure que aceita AMBOS os sistemas de autenticação:
 * - Autenticação própria (adminAuth via cookie admin_session)
 * - Manus OAuth com role admin
 * Usado para rotas que devem funcionar em ambos os ambientes (Manus e site)
 */
export const adminOrManusAuthProcedure = publicProcedure.use(async ({ ctx, next }) => {
  // Tentar autenticação própria (adminAuth)
  const adminUser = await authenticateAdminRequest(ctx.req);
  if (adminUser) {
    return next({ ctx: { ...ctx, adminUser, authType: "admin" } });
  }

  // Tentar autenticação Manus OAuth
  const adminUserFromManus = resolveManusAdminUser(ctx);
  if (adminUserFromManus) {
    return next({ ctx: { ...ctx, adminUser: adminUserFromManus, authType: "manus" } });
  }

  throw new TRPCError({ code: "UNAUTHORIZED", message: "Login de administrador necessário" });
});

/**
 * Procedure que requer role superadmin
 */
const superAdminProcedure = adminAuthProcedure.use(({ ctx, next }) => {
  if ((ctx as any).adminUser.role !== "superadmin" || (ctx as any).adminUser.accountScope !== "administrator") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas superadmin pode executar esta ação" });
  }
  return next({ ctx });
});

function requireBackofficeAccess(ctx: any) {
  if (ctx.adminUser?.role === "seller" || ctx.adminUser?.accountScope === "operator") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Vendedores não possuem acesso ao backoffice." });
  }
}

/** Operações da tela Operador Admin aceitam as duas sessões administrativas. */
const operatorAdminProcedure = adminOrManusAuthProcedure.use(({ ctx, next }) => {
  const adminUser = (ctx as any).adminUser;
  const isAdminRole = adminUser?.role === "admin" || adminUser?.role === "superadmin";
  const isAuthorizedScope = (ctx as any).authType === "manus" || adminUser?.accountScope === "administrator";
  if (!isAdminRole || !isAuthorizedScope) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas administradores podem gerenciar operadores." });
  }
  return next({ ctx });
});

// ─── Router ───────────────────────────────────────────────────────────────────

export const adminAuthRouter = router({

  // ─── Autenticação ───────────────────────────────────────────────────────────

  /**
   * Login de administrador — email + senha
   * Retorna token JWT e seta cookie admin_session
   */
  login: publicProcedure
    .input(z.object({
      email: z.string().email("E-mail inválido"),
      password: z.string().min(1, "Senha obrigatória"),
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        const ipAddress = ctx.req.ip || ctx.req.connection?.remoteAddress || "unknown";
        const userAgent = ctx.req.headers["user-agent"] || "";

        const { token, admin } = await loginAdmin({
          email: input.email,
          password: input.password,
          accountScope: "any",
          ipAddress,
          userAgent,
        });
        ctx.res.clearCookie("customer_session", { path: "/" });

        // Setar cookie HTTP-only
        ctx.res.cookie(ADMIN_SESSION_COOKIE, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 8 * 60 * 60 * 1000, // 8 horas
          path: "/",
        });

        // Buscar permissões para retornar junto com o login
        const db2 = (await getDb())!;
        const adminRow = await (db2 as any).query.adminAccounts.findFirst({
          where: eq(adminAccounts.id, admin.adminId),
        });
        const permissions = adminRow?.role === "superadmin"
          ? null
          : (adminRow?.permissions ? JSON.parse(adminRow.permissions) : null);

        return {
          success: true,
          admin: {
            id: admin.adminId,
            name: admin.name,
            email: admin.email,
            role: admin.role,
            permissions,
          },
        };
      } catch (err) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: err instanceof Error ? err.message : "Falha no login",
        });
      }
    }),

  /** Login comercial: só autentica contas com perfil de vendedor ativo. */
  loginSeller: publicProcedure
    .input(z.object({
      email: z.string().email("E-mail inválido"),
      password: z.string().min(1, "Senha obrigatória"),
    }))
    .mutation(async ({ input, ctx }) => {
      try {
        const ipAddress = ctx.req.ip || ctx.req.connection?.remoteAddress || "unknown";
        const userAgent = ctx.req.headers["user-agent"] || "";
        const { token, admin } = await loginAdmin({
          email: input.email,
          password: input.password,
          accountScope: "operator",
          ipAddress,
          userAgent,
          sellerOnly: true,
        });
        ctx.res.clearCookie("customer_session", { path: "/" });
        ctx.res.cookie(ADMIN_SESSION_COOKIE, token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: 8 * 60 * 60 * 1000,
          path: "/",
        });
        return { success: true, admin: { id: admin.adminId, name: admin.name, email: admin.email } };
      } catch (err) {
        throw new TRPCError({
          code: "UNAUTHORIZED",
          message: err instanceof Error ? err.message : "Falha no login comercial",
        });
      }
    }),

  /**
   * Verificar sessão admin atual
   */
  me: publicProcedure.query(async ({ ctx }) => {
    const adminUser = await authenticateAdminRequest(ctx.req);
    if (!adminUser) {
      const manusAdminUser = resolveManusAdminUser(ctx);
      if (!manusAdminUser) return null;
      return {
        id: manusAdminUser.adminId,
        name: manusAdminUser.name,
        email: manusAdminUser.email,
        role: manusAdminUser.role,
        accountScope: undefined,
        lastLogin: null,
      };
    }
    // Buscar dados completos do banco para incluir lastLogin
    const db = (await getDb())!;
    const adminRow = await (db as any).query.adminAccounts.findFirst({
      where: eq(adminAccounts.id, adminUser.adminId),
    });
    return {
      id: adminUser.adminId,
      name: adminUser.name,
      email: adminUser.email,
      role: adminUser.role,
      accountScope: adminUser.accountScope,
      lastLogin: adminRow?.lastLogin ?? null,
    };
  }),

  /**
   * Logout — invalida sessão e remove cookie
   */
  logout: publicProcedure.mutation(async ({ ctx }) => {
    const cookieHeader = ctx.req.headers.cookie || "";
    const cookies = Object.fromEntries(
      cookieHeader.split(";").map(c => {
        const [k, ...v] = c.trim().split("=");
        return [k.trim(), decodeURIComponent(v.join("="))];
      })
    );
    const token = cookies[ADMIN_SESSION_COOKIE];
    if (token) {
      await logoutAdmin(token);
    }
    ctx.res.clearCookie(ADMIN_SESSION_COOKIE, { path: "/" });
    ctx.res.clearCookie("customer_session", { path: "/" });
    return { success: true };
  }),

  /**
   * Criar primeiro superadmin (apenas quando não existe nenhum)
   */
  createFirstSuperAdmin: publicProcedure
    .input(z.object({
      name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
      email: z.string().email("E-mail inválido"),
      password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
      setupKey: z.string(), // Chave de setup para evitar criação não autorizada
    }))
    .mutation(async ({ input }) => {
      // Verificar chave de setup (variável de ambiente)
      const expectedKey = process.env.ADMIN_SETUP_KEY || "setup-grafica-2024";
      if (input.setupKey !== expectedKey) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Chave de setup inválida" });
      }

      try {
        await createFirstSuperAdmin({
          name: input.name,
          email: input.email,
          password: input.password,
        });
        return { success: true };
      } catch (err) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: err instanceof Error ? err.message : "Erro ao criar superadmin",
        });
      }
    }),

  // ─── Gestão de Administradores ──────────────────────────────────────────────

  /**
   * Listar todos os administradores (superadmin ou admin podem ver)
   */
  listAdmins: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireBackofficeAccess(ctx);
    const db = (await getDb())!;
    const result = await (db as any).query.adminAccounts.findMany({
      where: eq(adminAccounts.accountScope, "administrator"),
      orderBy: (t: any, { desc }: any) => desc(t.createdAt),
    });
    const sellerProfiles = await db.select({ adminAccountId: sellers.adminAccountId }).from(sellers);
    const sellerAccountIds = new Set(sellerProfiles.map((seller: any) => seller.adminAccountId));
    // Nunca retornar passwordHash
    return result.filter((a: any) => !sellerAccountIds.has(a.id) && a.role !== "seller").map((a: any) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      status: a.status,
      lastLogin: a.lastLogin,
      createdAt: a.createdAt,
      createdBy: a.createdBy,
    }));
  }),

  /**
   * Criar novo administrador (apenas superadmin)
   */
  createAdmin: superAdminProcedure
    .input(z.object({
      name: z.string().min(2),
      email: z.string().email(),
      password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
      role: z.enum(["superadmin", "admin"]).default("admin"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const now = Date.now();
      const adminUser = (ctx as any).adminUser;

      // Verificar se email já existe
      const existing = await (db as any).query.adminAccounts.findFirst({
        where: and(
          eq(adminAccounts.email, input.email.toLowerCase().trim()),
          eq(adminAccounts.accountScope, "administrator"),
        ),
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "E-mail já cadastrado" });
      }

      const passwordHash = await hashPassword(input.password);

      const result = await db.insert(adminAccounts).values({
        name: input.name,
        email: input.email.toLowerCase().trim(),
        passwordHash,
        role: input.role,
        accountScope: "administrator",
        status: "active",
        createdBy: adminUser.adminId,
        createdAt: now,
        updatedAt: now,
      });

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "create_admin",
        entity: "adminAccounts",
        entityId: String((result as any).insertId),
        after: { name: input.name, email: input.email, role: input.role },
      });

      return { success: true, id: Number((result as any).insertId) };
    }),

  /**
   * Criar operador do setor (produção ou admin operacional), separado do backoffice.
   */
  createOperator: operatorAdminProcedure
    .input(z.object({
      name: z.string().min(2),
      email: z.string().email().optional(),
      password: z.string().min(8, "Senha deve ter pelo menos 8 caracteres").optional(),
      role: z.enum(["production", "admin", "colaborador"]).default("production"),
      pin: z.string().regex(/^\d{4}$/, "O PIN deve conter exatamente 4 dígitos").optional(),
      sector: z.enum(["Produção", "Acabamento", "Expedição"]).default("Produção"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const now = Date.now();
      const adminUser = (ctx as any).adminUser;
      const email = input.email?.toLowerCase().trim() || `operator-${crypto.randomUUID()}@internal.mariaimprime.local`;
      const existing = input.email ? await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.email, email), eq(adminAccounts.accountScope, "operator")),
      }) : null;
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "E-mail já cadastrado" });
      if (input.role === "production" && !input.pin) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um PIN de 4 dígitos para liberar o acesso mobile." });
      }
      if (input.role !== "production" && !input.password) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Informe uma senha para o operador administrativo." });
      }

      const result = await db.insert(adminAccounts).values({
        name: input.name,
        email,
        // Operadores Mobile acessam por QR Code + PIN; não recebem uma senha utilizável.
        passwordHash: await hashPassword(input.password ?? crypto.randomBytes(32).toString("base64url")),
        role: input.role,
        accountScope: "operator",
        status: "active",
        createdBy: adminUser.adminId,
        createdAt: now,
        updatedAt: now,
        expeditionPinHash: input.pin ? await hashPassword(input.pin) : null,
        expeditionSector: input.role === "production" ? (input.sector ?? "Produção") : null,
      });
      const createdId = Number((result as any).insertId ?? (result as any)[0]?.insertId);
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "create_operator",
        entity: "adminAccounts",
        entityId: String(createdId),
        after: { name: input.name, email, role: input.role, accountScope: "operator" },
      });
      return { success: true, id: createdId };
    }),

  /**
   * Atualizar administrador (apenas superadmin)
   */
  updateAdmin: superAdminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(2).optional(),
      email: z.string().email().optional(),
      role: z.enum(["superadmin", "admin"]).optional(),
      status: z.enum(["active", "inactive"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const now = Date.now();
      const adminUser = (ctx as any).adminUser;

      // Buscar estado anterior para auditoria
      const before = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")),
      });
      if (!before) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Administrador não encontrado" });
      }

      const updateData: Record<string, any> = { updatedAt: now };
      if (input.name !== undefined) updateData.name = input.name;
      if (input.email !== undefined) updateData.email = input.email.toLowerCase().trim();
      if (input.role !== undefined) updateData.role = input.role;
      if (input.status !== undefined) updateData.status = input.status;

      await db.update(adminAccounts)
        .set(updateData)
        .where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")));

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "update_admin",
        entity: "adminAccounts",
        entityId: String(input.id),
        before: { name: before.name, email: before.email, role: before.role, status: before.status },
        after: updateData,
      });

      return { success: true };
    }),

  updateOperator: operatorAdminProcedure
    .input(z.object({
      id: z.number(),
      name: z.string().min(2).optional(),
      email: z.string().email().optional(),
      role: z.enum(["production", "admin", "colaborador"]).optional(),
      status: z.enum(["active", "inactive"]).optional(),
      sector: z.enum(["Produção", "Acabamento", "Expedição"]).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      const before = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")),
      });
      if (!before) throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado" });

      const updateData: Record<string, any> = { updatedAt: Date.now() };
      if (input.name !== undefined) updateData.name = input.name;
      if (input.email !== undefined) updateData.email = input.email.toLowerCase().trim();
      if (input.role !== undefined) updateData.role = input.role;
      if (input.sector !== undefined) updateData.expeditionSector = input.sector;
      if (input.status !== undefined) updateData.status = input.status;
      await db.update(adminAccounts).set(updateData).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "update_operator",
        entity: "adminAccounts",
        entityId: String(input.id),
        before: { name: before.name, email: before.email, role: before.role, status: before.status },
        after: updateData,
      });
      return { success: true };
    }),

  /**
   * Resetar senha de administrador (apenas superadmin)
   * Retorna a nova senha gerada aleatoriamente
   */
  resetAdminPassword: superAdminProcedure
    .input(z.object({
      id: z.number(),
      newPassword: z.string().min(8, "Senha deve ter pelo menos 8 caracteres"),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const now = Date.now();
      const adminUser = (ctx as any).adminUser;

      const admin = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")),
      });
      if (!admin) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Administrador não encontrado" });
      }

      const passwordHash = await hashPassword(input.newPassword);

      await db.update(adminAccounts)
        .set({ passwordHash, updatedAt: now, loginAttempts: 0, lockedUntil: null })
        .where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")));

      // Invalidar todas as sessões ativas do admin
      await db.delete(adminSessions).where(eq(adminSessions.adminId, input.id));

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "reset_password",
        entity: "adminAccounts",
        entityId: String(input.id),
        after: { note: "Senha resetada pelo superadmin" },
      });

      return { success: true };
    }),

  /**
   * Ativar/desativar administrador (apenas superadmin)
   */
  toggleAdminStatus: superAdminProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["active", "inactive"]),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const now = Date.now();
      const adminUser = (ctx as any).adminUser;

      await db.update(adminAccounts)
        .set({ status: input.status, updatedAt: now })
        .where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")));

      // Se desativando, invalidar sessões
      if (input.status === "inactive") {
        await db.delete(adminSessions).where(eq(adminSessions.adminId, input.id));
      }

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: input.status === "active" ? "activate_admin" : "deactivate_admin",
        entity: "adminAccounts",
        entityId: String(input.id),
        after: { status: input.status },
      });

      return { success: true };
    }),

  /**
   * Excluir administrador permanentemente (apenas superadmin).
   * Mantém os registros de auditoria e invalida todas as sessões do operador removido.
   */
  deleteAdmin: superAdminProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;

      if (input.id === adminUser.adminId) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode excluir sua própria conta." });
      }

      const target = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")),
      });
      if (!target) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado." });
      }

      if (target.role === "superadmin") {
        if (adminUser.adminId !== 1) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Somente o Superadmin principal (ID 1) pode excluir um Superadmin." });
        }
        const [superadminCount] = await db
          .select({ total: sql<number>`count(*)` })
          .from(adminAccounts)
          .where(eq(adminAccounts.role, "superadmin"));
        if (Number(superadminCount?.total ?? 0) <= 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Mantenha pelo menos um Superadmin ativo no sistema." });
        }
      }

      const [sellerProfile] = await db
        .select({ id: sellers.id })
        .from(sellers)
        .where(eq(sellers.adminAccountId, input.id))
        .limit(1);

      if (sellerProfile) {
        const [commission] = await db
          .select({ id: sellerCommissions.id })
          .from(sellerCommissions)
          .where(eq(sellerCommissions.sellerId, sellerProfile.id))
          .limit(1);
        if (commission) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Este vendedor possui histórico de comissões. Desative-o em Comercial → Vendedores para preservar as vendas e auditorias.",
          });
        }
      }

      await (db as any).transaction(async (tx: any) => {
        if (sellerProfile) {
          // Pedidos e orçamentos sem comissão são desvinculados antes de remover o perfil.
          await tx.update(orders).set({ sellerId: null, updatedAt: new Date() }).where(eq(orders.sellerId, sellerProfile.id));
          await tx.update(quotations).set({ sellerId: null, updatedAt: new Date() }).where(eq(quotations.sellerId, sellerProfile.id));
          await tx.delete(sellers).where(eq(sellers.id, sellerProfile.id));
        }
        await tx.delete(adminSessions).where(eq(adminSessions.adminId, input.id));
        await tx.delete(adminAccounts).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")));
      });

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "delete_admin",
        entity: "adminAccounts",
        entityId: String(input.id),
        before: { name: target.name, email: target.email, role: target.role, status: target.status },
        after: { permanentlyDeletedAt: Date.now(), removedSellerProfile: Boolean(sellerProfile) },
      });

      return { success: true };
    }),

  toggleOperatorStatus: operatorAdminProcedure
    .input(z.object({ id: z.number(), status: z.enum(["active", "inactive"]) }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      const target = await (db as any).query.adminAccounts.findFirst({ where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")) });
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado" });
      await db.update(adminAccounts).set({ status: input.status, updatedAt: Date.now() }).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      if (input.status === "inactive") await db.delete(adminSessions).where(eq(adminSessions.adminId, input.id));
      await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: input.status === "active" ? "activate_operator" : "deactivate_operator", entity: "adminAccounts", entityId: String(input.id), after: { status: input.status } });
      return { success: true };
    }),

  resetOperatorPassword: operatorAdminProcedure
    .input(z.object({ id: z.number(), newPassword: z.string().min(8, "Nova senha deve ter pelo menos 8 caracteres") }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      const target = await (db as any).query.adminAccounts.findFirst({ where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")) });
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado" });
      await db.update(adminAccounts).set({ passwordHash: await hashPassword(input.newPassword), updatedAt: Date.now(), loginAttempts: 0, lockedUntil: null }).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      await db.delete(adminSessions).where(eq(adminSessions.adminId, input.id));
      await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: "reset_operator_password", entity: "adminAccounts", entityId: String(input.id), after: { note: "Senha do operador redefinida" } });
      return { success: true };
    }),

  deleteOperator: operatorAdminProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      if (input.id === adminUser.adminId) throw new TRPCError({ code: "BAD_REQUEST", message: "Você não pode excluir sua própria conta." });
      const target = await (db as any).query.adminAccounts.findFirst({ where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")) });
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado." });
      await (db as any).transaction(async (tx: any) => {
        await tx.delete(adminSessions).where(eq(adminSessions.adminId, input.id));
        await tx.delete(adminAccounts).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      });
      await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: "delete_operator", entity: "adminAccounts", entityId: String(input.id), before: { name: target.name, email: target.email, role: target.role, accountScope: target.accountScope }, after: { permanentlyDeletedAt: Date.now() } });
      return { success: true };
    }),

  // ─── Auditoria ──────────────────────────────────────────────────────────────

  /**
   * Listar logs de auditoria (apenas superadmin ou admin)
   */
  listAuditLogs: adminOrManusAuthProcedure
    .input(z.object({
      limit: z.number().min(1).max(200).default(50),
      offset: z.number().min(0).default(0),
    }))
    .query(async ({ input }) => {
      const db = (await getDb())!;
      const result = await (db as any).query.auditLogs.findMany({
        orderBy: (t: any, { desc }: any) => desc(t.createdAt),
        limit: input.limit,
        offset: input.offset,
      });
      return result;
    }),

  /**
   * Alterar própria senha (admin autenticado)
   */
  changePassword: adminOrManusAuthProcedure
    .input(z.object({
      currentPassword: z.string().min(1, "Senha atual é obrigatória"),
      newPassword: z.string().min(8, "Nova senha deve ter pelo menos 8 caracteres"),
    }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = await authenticateAdminRequest(ctx.req);
      if (!adminUser) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = (await getDb())!;
      const admin = await (db as any).query.adminAccounts.findFirst({
        where: eq(adminAccounts.id, adminUser.adminId),
      });
      if (!admin) throw new TRPCError({ code: "NOT_FOUND" });

      const valid = await bcrypt.compare(input.currentPassword, admin.passwordHash);
      if (!valid) throw new TRPCError({ code: "BAD_REQUEST", message: "Senha atual incorreta." });

      if (input.newPassword === input.currentPassword) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A nova senha não pode ser igual à senha atual." });
      }

      const newHash = await bcrypt.hash(input.newPassword, 12);
      await db.update(adminAccounts)
        .set({ passwordHash: newHash, updatedAt: Date.now() })
        .where(eq(adminAccounts.id, adminUser.adminId));

      // Invalidar todas as outras sessões (exceto a atual)
      const cookieHeader = ctx.req.headers.cookie || "";
      const cookies = Object.fromEntries(
        cookieHeader.split(";").map(c => {
          const [k, ...v] = c.trim().split("=");
          return [k.trim(), decodeURIComponent(v.join("="))];
        })
      );
      const currentToken = cookies[ADMIN_SESSION_COOKIE];
      if (currentToken) {
        await db.delete(adminSessions)
          .where(and(eq(adminSessions.adminId, adminUser.adminId), sql`token != ${currentToken}`));
      }

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "change_password",
        entity: "adminAccounts",
        entityId: String(adminUser.adminId),
      });

      return { success: true };
    }),

  /**
   * Atualizar próprio perfil (nome e e-mail)
   */
  updateProfile: adminOrManusAuthProcedure
    .input(z.object({
      name: z.string().min(2, "Nome deve ter pelo menos 2 caracteres"),
      email: z.string().email("E-mail inválido"),
    }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = await authenticateAdminRequest(ctx.req);
      if (!adminUser) throw new TRPCError({ code: "UNAUTHORIZED" });

      const db = (await getDb())!;

      // Verificar se o e-mail já está em uso por outro admin
      const existing = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.email, input.email.toLowerCase().trim()), sql`id != ${adminUser.adminId}`),
      });
      if (existing) {
        throw new TRPCError({ code: "CONFLICT", message: "Este e-mail já está em uso por outro administrador." });
      }

      await db.update(adminAccounts)
        .set({ name: input.name, email: input.email.toLowerCase().trim(), updatedAt: Date.now() })
        .where(eq(adminAccounts.id, adminUser.adminId));

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "update_profile",
        entity: "adminAccounts",
        entityId: String(adminUser.adminId),
        after: { name: input.name, email: input.email },
      });

      return { success: true };
    }),

  /**
   * Verificar se existe algum superadmin cadastrado
   */
  hasSuperAdmin: publicProcedure.query(async () => {
    const db = (await getDb())!;
    const existing = await (db as any).query.adminAccounts.findFirst({
      where: eq(adminAccounts.role, "superadmin"),
    });
    return { exists: !!existing };
  }),

  /**
   * Listar admins com campo permissions incluído
   */
  listAdminsWithPermissions: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireBackofficeAccess(ctx);
    const db = (await getDb())!;
    const result = await (db as any).query.adminAccounts.findMany({
      where: eq(adminAccounts.accountScope, "administrator"),
      orderBy: (t: any, { desc }: any) => desc(t.createdAt),
    });
    const sellerProfiles = await db.select({ adminAccountId: sellers.adminAccountId }).from(sellers);
    const sellerAccountIds = new Set(sellerProfiles.map((seller: any) => seller.adminAccountId));
    return result.filter((a: any) => !sellerAccountIds.has(a.id) && a.role !== "seller").map((a: any) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      status: a.status,
      lastLogin: a.lastLogin,
      createdAt: a.createdAt,
      permissions: a.permissions ? JSON.parse(a.permissions) : null,
    }));
  }),

  listAdminOperatorsWithPermissions: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireBackofficeAccess(ctx);
    const db = (await getDb())!;
    const result = await (db as any).query.adminAccounts.findMany({
      where: and(eq(adminAccounts.accountScope, "operator"), sql`${adminAccounts.role} in ('admin', 'colaborador')`),
      orderBy: (t: any, { desc }: any) => desc(t.createdAt),
    });
    return result.map((a: any) => ({
      id: a.id,
      name: a.name,
      email: a.email,
      role: a.role,
      status: a.status,
      lastLogin: a.lastLogin,
      createdAt: a.createdAt,
      permissions: a.permissions ? JSON.parse(a.permissions) : null,
      sector: a.expeditionSector,
    }));
  }),

  /**
   * Atualizar permissões de menu de um operador
   */
  updateAdminPermissions: superAdminProcedure
    .input(z.object({
      id: z.number(),
      permissions: z.array(z.string()).nullable(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      await db.update(adminAccounts)
        .set({
          permissions: input.permissions ? JSON.stringify(input.permissions) : null,
          updatedAt: Date.now(),
        } as any)
        .where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "administrator")));
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "update_permissions",
        entity: "adminAccounts",
        entityId: String(input.id),
        after: { permissions: input.permissions },
      });
      return { success: true };
    }),

  updateOperatorPermissions: operatorAdminProcedure
    .input(z.object({
      id: z.number(),
      permissions: z.array(z.string()).nullable(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = (await getDb())!;
      const adminUser = (ctx as any).adminUser;
      const target = await (db as any).query.adminAccounts.findFirst({
        where: and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")),
      });
      if (!target) throw new TRPCError({ code: "NOT_FOUND", message: "Operador não encontrado" });
      await db.update(adminAccounts).set({
        permissions: input.permissions ? JSON.stringify(input.permissions) : null,
        updatedAt: Date.now(),
      } as any).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "update_operator_permissions",
        entity: "adminAccounts",
        entityId: String(input.id),
        after: { permissions: input.permissions },
      });
      return { success: true };
    }),

  /**
   * Retornar permissões do admin logado (para o AdminLayout filtrar menus)
   */
  myPermissions: publicProcedure.query(async ({ ctx }) => {
    const adminUser = await authenticateAdminRequest(ctx.req);
    if (!adminUser) return null;
    const db = (await getDb())!;
    const row = await (db as any).query.adminAccounts.findFirst({
      where: eq(adminAccounts.id, adminUser.adminId),
    });
    if (!row) return null;
    // superadmin tem acesso total (null = sem restrição)
    if (row.role === "superadmin") return null;
    return row.permissions ? JSON.parse(row.permissions) : null;
  }),
});
