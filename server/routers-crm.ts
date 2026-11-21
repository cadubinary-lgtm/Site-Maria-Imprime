import { router, protectedProcedure } from "./_core/trpc";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { nanoid } from "nanoid";
import {
  createClient,
  getClientById,
  listClients,
  updateClient,
  deleteClient,
  getClientStats,
  getTopClients,
  getClientsByType,
  getOperationalCrmDashboard,
  getTopCustomersLastTwoMonths,
  updateClientStats,
} from "./db-crm";
import { getDb } from "./db";
import { eq, desc, asc, and, inArray, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { sendPasswordResetEmail } from "./emailService";

const CRM_PASSWORD_SALT_ROUNDS = 12;
const CRM_RESET_EXPIRES_MS = 24 * 60 * 60 * 1000;

/**
 * CRM Router - Gestão de Clientes
 */
export const crmRouter = router({
  /**
   * Criar novo cliente (admin only)
   */
  createClient: adminOrManusAuthProcedure
    .input(
      z.object({
        name: z.string().optional(),
        email: z.string().email().optional().or(z.literal("")),
        phone: z.string().optional(),
        whatsapp: z.string().optional(),
        cpfCnpj: z.string().optional(),
        addressZipCode: z.string().optional(),
        addressStreet: z.string().optional(),
        addressNumber: z.string().optional(),
        addressComplement: z.string().optional(),
        addressReference: z.string().optional(),
        addressNeighborhood: z.string().optional(),
        addressCity: z.string().optional(),
        addressState: z.string().max(2).optional(),
        clientType: z.enum(["balcao", "revendedor", "agencia", "site"]),
        priceTier: z.enum(["final", "reseller"]).optional(),
        initialPassword: z.string().optional(),
        userId: z.number().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      const uppercase = (value?: string | null) => value?.trim().toUpperCase() || undefined;
      if (input.clientType === "site" && !input.email?.trim() && !input.cpfCnpj?.replace(/\D/g, "")) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Para cadastrar Cliente site, informe e-mail ou CPF/CNPJ." });
      }
      if (input.clientType === "site" && input.initialPassword && (input.initialPassword.length < 8 || !/[A-Z]/.test(input.initialPassword) || !/[0-9]/.test(input.initialPassword))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A senha inicial deve ter 8 caracteres, uma letra maiúscula e um número." });
      }
      const { initialPassword: _initialPassword, ...clientInput } = input;
      const result = await createClient({
        ...clientInput,
        name: uppercase(input.name) || "NÃO INFORMADO",
        email: input.email?.trim() || undefined,
        addressStreet: uppercase(input.addressStreet),
        addressComplement: uppercase(input.addressComplement),
        addressNeighborhood: uppercase(input.addressNeighborhood),
        addressCity: uppercase(input.addressCity),
      });
      if (input.clientType === "site") {
        const { customerAccounts } = await import("../drizzle/schema.js");
        const email = input.email?.trim().toLowerCase() || null;
        const cpfCnpj = input.cpfCnpj?.replace(/\D/g, "") || null;
        const accountConditions: any[] = [];
        if (email) accountConditions.push(eq(customerAccounts.email, email));
        if (cpfCnpj) accountConditions.push(eq(customerAccounts.cpfCnpj, cpfCnpj));
        const [existingAccount] = await db.select().from(customerAccounts)
          .where(accountConditions.length === 1 ? accountConditions[0] : or(...accountConditions))
          .limit(1);
        if (!input.initialPassword && !email && !existingAccount?.passwordHash) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um e-mail para ativação ou defina uma senha inicial." });
        }
        const nameParts = (input.name || "Cliente").trim().split(/\s+/);
        const firstName = nameParts.shift() || "Cliente";
        const lastName = nameParts.join(" ") || "Cliente";
        const now = Date.now();
        const resetToken = input.initialPassword ? null : nanoid(64);
        const accountData: any = {
          firstName,
          lastName,
          email,
          phone: input.phone?.replace(/\D/g, "") || existingAccount?.phone || null,
          cpfCnpj: cpfCnpj || existingAccount?.cpfCnpj || null,
          passwordHash: input.initialPassword ? await bcrypt.hash(input.initialPassword, CRM_PASSWORD_SALT_ROUNDS) : existingAccount?.passwordHash ?? null,
          emailVerified: input.initialPassword ? true : existingAccount?.emailVerified ?? false,
          emailVerificationToken: null,
          emailVerificationExpires: null,
          resetPasswordToken: resetToken,
          resetPasswordExpires: resetToken ? now + CRM_RESET_EXPIRES_MS : null,
          activationAt: now,
          activationMethod: email ? "email" : "cpf",
          activationSource: "crm_resgate_direto",
          status: "active",
          accountType: "customer",
          priceTier: input.priceTier ?? "final",
          addressZipCode: input.addressZipCode?.replace(/\D/g, "") || null,
          addressStreet: input.addressStreet?.trim() || null,
          addressNumber: input.addressNumber?.trim() || null,
          addressComplement: input.addressComplement?.trim() || null,
          addressReference: input.addressReference?.trim() || null,
          addressNeighborhood: input.addressNeighborhood?.trim() || null,
          addressCity: input.addressCity?.trim() || null,
          addressState: input.addressState?.trim().toUpperCase() || null,
          loginAttempts: 0,
          lockedUntil: null,
          updatedAt: now,
        };
        if (existingAccount) {
          await db.update(customerAccounts).set(accountData).where(eq(customerAccounts.id, existingAccount.id));
        } else {
          await db.insert(customerAccounts).values({ ...accountData, createdAt: now });
        }
        if (resetToken && email) void sendPasswordResetEmail(email, firstName, resetToken).catch((error) => console.error("[CRM] Falha ao enviar convite de acesso:", error));
      }
      return result;
    }),

  /**
   * Obter cliente por ID
   */
  getClientById: protectedProcedure
    .input(z.object({ clientId: z.number() }))
    .query(async ({ input }) => {
      return await getClientById(input.clientId);
    }),

  /**
   * Listar clientes com paginação
   */
  listClients: protectedProcedure
    .input(
      z.object({
        limit: z.number().default(50),
        offset: z.number().default(0),
        clientType: z.string().optional(),
        isActive: z.boolean().optional(),
      })
    )
    .query(async ({ input }) => {
      return await listClients(input);
    }),

  getOperationalDashboard: adminOrManusAuthProcedure
    .input(
      z.object({
        limit: z.number().default(100),
        offset: z.number().default(0),
        clientType: z.string().optional(),
        search: z.string().optional(),
      })
    )
    .query(async ({ input }) => {
      return await getOperationalCrmDashboard(input);
    }),

  getTopCustomersLastTwoMonths: adminOrManusAuthProcedure
    .input(z.object({ limit: z.number().min(1).max(30).default(30) }))
    .query(async ({ input }) => {
      return await getTopCustomersLastTwoMonths(input.limit);
    }),

  /**
   * Atualizar cliente (admin only)
   */
  updateClient: adminOrManusAuthProcedure
    .input(
      z.object({
        clientId: z.number(),
        data: z.object({
          name: z.string().optional(),
          email: z.string().email().optional(),
          phone: z.string().optional(),
          whatsapp: z.string().optional(),
          clientType: z.enum(["balcao", "revendedor", "agencia", "site"]).optional(),
          notes: z.string().optional(),
          isActive: z.boolean().optional(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      return await updateClient(input.clientId, input.data);
    }),

  /**
   * Deletar cliente (soft delete - admin only)
   */
  deleteClient: adminOrManusAuthProcedure
    .input(z.object({ clientId: z.number() }))
    .mutation(async ({ input }) => {
      return await deleteClient(input.clientId);
    }),

  /**
   * Obter estatísticas de cliente
   */
  getClientStats: protectedProcedure
    .input(z.object({ clientId: z.number() }))
    .query(async ({ input }) => {
      return await getClientStats(input.clientId);
    }),

  /**
   * Obter top clientes por volume
   */
  getTopClients: protectedProcedure
    .input(z.object({ limit: z.number().default(10) }))
    .query(async ({ input }) => {
      return await getTopClients(input.limit);
    }),

  /**
   * Obter clientes por tipo
   */
  getClientsByType: protectedProcedure
    .input(
      z.object({
        clientType: z.enum(["balcao", "revendedor", "agencia"]),
      })
    )
    .query(async ({ input }) => {
      return await getClientsByType(input.clientType);
    }),

  /**
   * Atualizar estatísticas do cliente (chamado internamente após novo pedido)
   */
  updateClientStats: adminOrManusAuthProcedure
    .input(z.object({ clientId: z.number() }))
    .mutation(async ({ input }) => {
      return await updateClientStats(input.clientId);
    }),

  adminListBalcaoClients: adminOrManusAuthProcedure
    .input(z.object({
      search: z.string().optional(),
      clientType: z.string().optional(),
      limit: z.number().default(100),
      offset: z.number().default(0),
    }))
    .query(async ({ input }) => {
      const { clients, orders } = await import("../drizzle/schema.js");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      // Esta procedure alimenta exclusivamente a página Clientes Balcão.
      // O perfil não pode ser ampliado pelo cliente da aplicação.
      const conditions: any[] = [eq(clients.isActive, true), eq(clients.clientType, "balcao")];
      let rows = await db
        .select()
        .from(clients)
        .where(and(...conditions))
        .orderBy(asc(clients.name), asc(clients.id))
        .limit(input.limit)
        .offset(input.offset);
      if (input.search) {
        const s = input.search.toLowerCase();
        rows = rows.filter((c: any) =>
          c.name?.toLowerCase().includes(s) ||
          c.email?.toLowerCase().includes(s) ||
          c.phone?.includes(s) ||
          c.cpfCnpj?.includes(s)
        );
      }
      const ltvByClient = new Map<number, number>();
      if (rows.length) {
        const orderRows = await db.select({ clientId: orders.clientId, totalPrice: orders.totalPrice, paymentStatus: orders.paymentStatus, status: orders.status })
          .from(orders).where(inArray(orders.clientId, rows.map((row) => row.id)));
        for (const order of orderRows) {
          if (!order.clientId || (order.paymentStatus !== "pago" && !["entregue", "finalizado", "concluido"].includes(order.status || ""))) continue;
          ltvByClient.set(order.clientId, (ltvByClient.get(order.clientId) || 0) + Number(order.totalPrice || 0));
        }
      }
      return { clients: rows.map((client) => ({ ...client, totalSpent: ltvByClient.get(client.id) || 0 })), total: rows.length };
    }),

  adminGetBalcaoClientDetail: adminOrManusAuthProcedure
    .input(z.object({ clientId: z.number() }))
    .query(async ({ input }) => {
      const { clients, orders } = await import("../drizzle/schema.js");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      const [client] = await db.select().from(clients).where(eq(clients.id, input.clientId)).limit(1);
      if (!client) throw new TRPCError({ code: "NOT_FOUND", message: "Cliente não encontrado" });
      const orderRows = await db
        .select()
        .from(orders)
        .where(eq(orders.clientId, input.clientId))
        .orderBy(desc(orders.createdAt))
        .limit(20);
      return { client, orders: orderRows };
    }),

  adminUpdateBalcaoClient: adminOrManusAuthProcedure
    .input(z.object({
      clientId: z.number(),
      name: z.string().min(2),
      email: z.string().email().optional().or(z.literal("")),
      phone: z.string().optional(),
      whatsapp: z.string().optional(),
      cpfCnpj: z.string().optional(),
      priceTier: z.enum(["final", "reseller"]),
      clientType: z.enum(["balcao", "revendedor", "agencia", "site"]),
      initialPassword: z.string().optional(),
      addressZipCode: z.string().optional(),
      addressStreet: z.string().optional(),
      addressNumber: z.string().optional(),
      addressComplement: z.string().optional(),
      addressNeighborhood: z.string().optional(),
      addressCity: z.string().optional(),
      addressState: z.string().max(2).optional(),
    }))
    .mutation(async ({ input }) => {
      const { clients, customerAccounts } = await import("../drizzle/schema.js");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      const email = input.email?.trim().toLowerCase() || null;
      const cpfCnpj = input.cpfCnpj?.replace(/\D/g, "") || null;
      const initialPassword = input.initialPassword?.trim() || null;
      if (input.clientType === "site" && !email && !cpfCnpj) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Para converter para Cliente site, informe e-mail ou CPF/CNPJ." });
      }
      if (input.clientType === "site" && initialPassword && (initialPassword.length < 8 || !/[A-Z]/.test(initialPassword) || !/[0-9]/.test(initialPassword))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "A senha inicial deve ter 8 caracteres, uma letra maiúscula e um número." });
      }
      const existingAccountConditions = [] as any[];
      if (email) existingAccountConditions.push(eq(customerAccounts.email, email));
      if (cpfCnpj) existingAccountConditions.push(eq(customerAccounts.cpfCnpj, cpfCnpj));
      const [existingAccount] = existingAccountConditions.length
        ? await db.select().from(customerAccounts).where(existingAccountConditions.length === 1 ? existingAccountConditions[0] : or(...existingAccountConditions)).limit(1)
        : [];
      if (input.clientType === "site" && !initialPassword && !email && !existingAccount?.passwordHash) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Informe um e-mail para ativação ou defina uma senha inicial." });
      }
      if (input.clientType === "site" && existingAccount && existingAccount.activationSource !== "crm_resgate_direto" && existingAccount.email !== email && existingAccount.cpfCnpj !== cpfCnpj) {
        throw new TRPCError({ code: "CONFLICT", message: "Já existe outra conta com estes dados." });
      }
      await db.update(clients).set({
        name: input.name.trim(),
        email,
        phone: input.phone?.trim() || null,
        whatsapp: input.whatsapp?.trim() || null,
        cpfCnpj,
        priceTier: input.priceTier,
        clientType: input.clientType,
        addressZipCode: input.addressZipCode?.replace(/\D/g, "") || null,
        addressStreet: input.addressStreet?.trim() || null,
        addressNumber: input.addressNumber?.trim() || null,
        addressComplement: input.addressComplement?.trim() || null,
        addressNeighborhood: input.addressNeighborhood?.trim() || null,
        addressCity: input.addressCity?.trim() || null,
        addressState: input.addressState?.trim().toUpperCase() || null,
      } as any).where(eq(clients.id, input.clientId));

      if (input.clientType === "site") {
        const nameParts = input.name.trim().split(/\s+/);
        const firstName = nameParts.shift() || "Cliente";
        const lastName = nameParts.join(" ") || "Cliente";
        const now = Date.now();
        const shouldSendActivation = !initialPassword && (!existingAccount || !existingAccount.passwordHash);
        const resetToken = shouldSendActivation ? nanoid(64) : existingAccount?.resetPasswordToken ?? null;
        const accountData: any = {
          firstName, lastName, email, phone: input.phone?.replace(/\D/g, "") || null, cpfCnpj,
          passwordHash: initialPassword ? await bcrypt.hash(initialPassword, CRM_PASSWORD_SALT_ROUNDS) : existingAccount?.passwordHash ?? null,
          emailVerified: initialPassword ? true : existingAccount?.emailVerified ?? false, emailVerificationToken: null, emailVerificationExpires: null,
          resetPasswordToken: resetToken, resetPasswordExpires: shouldSendActivation ? now + CRM_RESET_EXPIRES_MS : existingAccount?.resetPasswordExpires ?? null,
          activationAt: now, activationMethod: email ? "email" : "cpf", activationSource: "crm_resgate_direto",
          status: "active", accountType: "customer", priceTier: input.priceTier,
          addressZipCode: input.addressZipCode?.replace(/\D/g, "") || null, addressStreet: input.addressStreet?.trim() || null,
          addressNumber: input.addressNumber?.trim() || null, addressComplement: input.addressComplement?.trim() || null,
          addressNeighborhood: input.addressNeighborhood?.trim() || null, addressCity: input.addressCity?.trim() || null,
          addressState: input.addressState?.trim().toUpperCase() || null, loginAttempts: 0, lockedUntil: null, updatedAt: now,
        };
        if (existingAccount) {
          await db.update(customerAccounts).set(accountData).where(eq(customerAccounts.id, existingAccount.id));
        } else {
          await db.insert(customerAccounts).values({ ...accountData, createdAt: now });
        }
        if (shouldSendActivation && resetToken && email) void sendPasswordResetEmail(email, firstName, resetToken).catch((error) => console.error("[CRM] Falha ao enviar convite de acesso:", error));
        return { success: true, accessCreated: true, activationSent: Boolean(shouldSendActivation && resetToken && email) };
      }
      return { success: true, accessCreated: false, activationSent: false };
    }),

  adminDeleteBalcaoClient: adminOrManusAuthProcedure
    .input(z.object({ clientId: z.number() }))
    .mutation(async ({ input }) => {
      return await deleteClient(input.clientId);
    }),

  adminToggleBalcaoPickup: adminOrManusAuthProcedure
    .input(z.object({ clientId: z.number(), allow: z.boolean() }))
    .mutation(async ({ input }) => {
      const { clients } = await import("../drizzle/schema.js");
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      await db.update(clients).set({ allowStorePickup: input.allow } as any).where(eq(clients.id, input.clientId));
      return { success: true };
    }),
});
