import { getDb } from "./db";
import { clients, customerAccounts, orders, orderItems } from "../drizzle/schema";
import { eq, desc, asc, sql, and, like, or, inArray, ne, gte, isNotNull } from "drizzle-orm";
import { aggregateCrmDashboardClients, summarizeCrmDashboard, toSiteDashboardClients } from "./crm-dashboard";
import { getTwoMonthsAgo, rankTopCustomersLastTwoMonths } from "./crm-top-customers";

/**
 * Criar novo cliente
 */
export async function createClient(data: {
  name: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  cpfCnpj?: string;
  addressZipCode?: string;
  addressStreet?: string;
  addressNumber?: string;
  addressComplement?: string;
  addressNeighborhood?: string;
  addressCity?: string;
  addressState?: string;
  clientType: "balcao" | "revendedor" | "agencia" | "corporativo" | "site";
  priceTier?: "final" | "reseller";
  userId?: number;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(clients).values({
    name: data.name.trim(),
    email: data.email?.trim().toLowerCase() || null,
    phone: data.phone?.trim() || null,
    whatsapp: data.whatsapp?.trim() || null,
    cpfCnpj: data.cpfCnpj?.replace(/\D/g, "") || null,
    addressZipCode: data.addressZipCode?.replace(/\D/g, "") || null,
    addressStreet: data.addressStreet?.trim() || null,
    addressNumber: data.addressNumber?.trim() || null,
    addressComplement: data.addressComplement?.trim() || null,
    addressNeighborhood: data.addressNeighborhood?.trim() || null,
    addressCity: data.addressCity?.trim() || null,
    addressState: data.addressState?.trim().toUpperCase() || null,
    clientType: data.clientType,
    priceTier: data.priceTier ?? "final",
    userId: data.userId,
    totalVolume: 0 as any,
    totalOrders: 0,
    averageTicket: 0 as any,
    isActive: true,
  });

  return result;
}

/**
 * Obter cliente por ID com histórico
 */
export async function getClientById(clientId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(clients).where(eq(clients.id, clientId)).limit(1);
  const client = result.length > 0 ? result[0] : null;

  if (!client) return null;

  // Buscar histórico de pedidos
  const orderHistory = await db
    .select()
    .from(orders)
    .where(eq(orders.clientId, clientId))
    .orderBy(desc(orders.createdAt));

  return {
    ...client,
    orderHistory,
  };
}

/**
 * Listar todos os clientes com paginação
 */
export async function listClients(options: {
  limit?: number;
  offset?: number;
  clientType?: string;
  isActive?: boolean;
}) {
  const { limit = 50, offset = 0, clientType, isActive = true } = options;

  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const conditions: any[] = [];
  if (isActive !== undefined) conditions.push(eq(clients.isActive, isActive));
  if (clientType) conditions.push(eq(clients.clientType, clientType as any));

  const result = await db
    .select()
    .from(clients)
    .where(conditions.length > 1 ? and(...conditions) : conditions.length === 1 ? conditions[0] : undefined)
    .orderBy(asc(clients.name), asc(clients.id))
    .limit(limit)
    .offset(offset);

  return result;
}

/**
 * Consolida o CRM por cliente usando os vínculos reais orders.clientId e orderItems.orderId.
 * Pedidos cancelados não compõem valor, recorrência ou produtos adquiridos.
 */
export async function getOperationalCrmDashboard(options: {
  limit?: number;
  offset?: number;
  clientType?: string;
  isActive?: boolean;
  search?: string;
}) {
  const { limit = 100, offset = 0, clientType, isActive, search } = options;
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const conditions: any[] = [];
  if (isActive !== undefined) conditions.push(eq(clients.isActive, isActive));
  if (clientType) conditions.push(eq(clients.clientType, clientType as any));
  const searchTerm = search?.trim();
  if (searchTerm) {
    const textLike = `%${searchTerm.toLocaleLowerCase("pt-BR")}%`;
    const normalizedDocument = searchTerm.replace(/\D/g, "");
    const searchConditions = [
      sql`LOWER(${clients.name}) LIKE ${textLike}`,
      sql`LOWER(COALESCE(${clients.email}, '')) LIKE ${textLike}`,
      sql`LOWER(COALESCE(${clients.phone}, '')) LIKE ${textLike}`,
      sql`LOWER(COALESCE(${clients.whatsapp}, '')) LIKE ${textLike}`,
      ...(normalizedDocument ? [sql`REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${clients.cpfCnpj}), '.', ''), '-', ''), '/', ''), ' ', '') LIKE ${`%${normalizedDocument}%`}`] : []),
    ];
    conditions.push(or(...searchConditions));
  }

  // Clientes Site é uma lista estrita de contas da loja virtual. Registros da
  // tabela legacy `clients`, mesmo se possuírem um tipo antigo "site", não
  // podem atravessar essa fronteira e aparecer ao lado de Agências ou parceiros.
  const legacyClientRows = clientType === "site"
    ? []
    : await db
      .select()
      .from(clients)
      .where(conditions.length > 1 ? and(...conditions) : conditions.length === 1 ? conditions[0] : undefined)
      .orderBy(asc(clients.name), asc(clients.id))
      .limit(limit)
      .offset(offset);

  const accountTypeByClientType: Record<string, "customer" | "balcao" | "reseller" | "agency"> = {
    site: "customer",
    balcao: "balcao",
    revendedor: "reseller",
    agencia: "agency",
  };
  const requestedAccountType = clientType ? accountTypeByClientType[clientType] : undefined;
  const shouldLoadAccounts = !clientType || Boolean(requestedAccountType);

  const normalizedAccountDocument = searchTerm?.replace(/\D/g, "");
  const accountTextLike = searchTerm ? `%${searchTerm.toLocaleLowerCase("pt-BR")}%` : undefined;
  const accountSearchCondition = searchTerm ? or(
    sql`LOWER(CONCAT(COALESCE(${customerAccounts.firstName}, ''), ' ', COALESCE(${customerAccounts.lastName}, ''))) LIKE ${accountTextLike}`,
    sql`LOWER(COALESCE(${customerAccounts.email}, '')) LIKE ${accountTextLike}`,
    sql`LOWER(COALESCE(${customerAccounts.phone}, '')) LIKE ${accountTextLike}`,
    ...(normalizedAccountDocument ? [sql`REPLACE(REPLACE(REPLACE(REPLACE(TRIM(${customerAccounts.cpfCnpj}), '.', ''), '-', ''), '/', ''), ' ', '') LIKE ${`%${normalizedAccountDocument}%`}`] : []),
  ) : undefined;
  const accountStatusCondition = isActive === undefined
    ? undefined
    : eq(customerAccounts.status, isActive ? "active" : "inactive");
  const accountConditions = [
    requestedAccountType ? eq(customerAccounts.accountType, requestedAccountType) : undefined,
    accountSearchCondition,
    accountStatusCondition,
  ].filter(Boolean) as any[];
  const siteAccountRows = shouldLoadAccounts
    ? await db
      .select({
        id: customerAccounts.id,
        firstName: customerAccounts.firstName,
        lastName: customerAccounts.lastName,
        email: customerAccounts.email,
        emailVerified: customerAccounts.emailVerified,
        phone: customerAccounts.phone,
        cpfCnpj: customerAccounts.cpfCnpj,
        addressZipCode: customerAccounts.addressZipCode,
        addressStreet: customerAccounts.addressStreet,
        addressNumber: customerAccounts.addressNumber,
        addressComplement: customerAccounts.addressComplement,
        addressNeighborhood: customerAccounts.addressNeighborhood,
        addressCity: customerAccounts.addressCity,
        addressState: customerAccounts.addressState,
        status: customerAccounts.status,
        accountType: customerAccounts.accountType,
        priceTier: customerAccounts.priceTier,
        allowStorePickup: customerAccounts.allowStorePickup,
        createdAt: customerAccounts.createdAt,
      })
      .from(customerAccounts)
      .where(accountConditions.length > 1 ? and(...accountConditions) : accountConditions[0])
      .orderBy(asc(customerAccounts.firstName), asc(customerAccounts.lastName), asc(customerAccounts.id))
    : [];

  const otherProfileAccountRows = requestedAccountType
    ? await db
      .select({ email: customerAccounts.email, accountType: customerAccounts.accountType })
      .from(customerAccounts)
      .where(ne(customerAccounts.accountType, requestedAccountType))
    : [];

  // Quando uma subpágina solicita um perfil específico, não permita que um
  // cadastro legacy com o mesmo e-mail de outra categoria atravesse a fronteira
  // da lista. Isso evita que, por exemplo, uma Agência apareça em Clientes Site
  // por existir também um registro antigo na tabela clients.
  const accountEmailsOfOtherProfiles = new Set(
    otherProfileAccountRows
      .filter((account) => requestedAccountType && account.accountType !== requestedAccountType)
      .filter((account) => Boolean(account.email))
      .map((account) => account.email!.trim().toLowerCase()),
  );
  const filteredLegacyClientRows = clientType
    ? legacyClientRows.filter((client) => !client.email || !accountEmailsOfOtherProfiles.has(client.email.trim().toLowerCase()))
    : legacyClientRows;

  const clientRows = [
    ...filteredLegacyClientRows.map((client) => ({ ...client, source: "crm", accountStatus: client.isActive ? "active" : "inactive", allowStorePickup: false })),
    ...toSiteDashboardClients(siteAccountRows),
  ];
  clientRows.sort((left, right) => left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }));

  if (clientRows.length === 0) {
    return { clients: [], metrics: summarizeCrmDashboard([]) };
  }

  const legacyClientIds = filteredLegacyClientRows.map((client) => client.id);
  const siteCustomerIds = siteAccountRows.map((account) => account.id);
  const legacyOrderCondition = legacyClientIds.length > 0
    ? and(inArray(orders.clientId, legacyClientIds), ne(orders.status, "cancelado"))
    : undefined;
  const siteOrderCondition = siteCustomerIds.length > 0
    ? and(inArray(orders.customerId, siteCustomerIds), ne(orders.status, "cancelado"))
    : undefined;

  const legacyOrderRows = legacyOrderCondition ? await db
    .select({ clientId: orders.clientId, totalPrice: orders.totalPrice, createdAt: orders.createdAt, paymentStatus: orders.paymentStatus, status: orders.status })
    .from(orders)
    .where(legacyOrderCondition) : [];
  const siteOrderRows = siteOrderCondition ? await db
    .select({ customerId: orders.customerId, totalPrice: orders.totalPrice, createdAt: orders.createdAt, paymentStatus: orders.paymentStatus, status: orders.status })
    .from(orders)
    .where(siteOrderCondition) : [];

  const legacyProductRows = legacyOrderCondition ? await db
    .select({ clientId: orders.clientId, productName: orderItems.productName, quantity: orderItems.quantity })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(legacyOrderCondition) : [];
  const siteProductRows = siteOrderCondition ? await db
    .select({ customerId: orders.customerId, productName: orderItems.productName, quantity: orderItems.quantity })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(siteOrderCondition) : [];

  const orderRows = [
    ...legacyOrderRows,
    ...siteOrderRows.flatMap((order) => order.customerId ? [{ clientId: -order.customerId, totalPrice: order.totalPrice, createdAt: order.createdAt, paymentStatus: order.paymentStatus, status: order.status }] : []),
  ];
  const productRows = [
    ...legacyProductRows,
    ...siteProductRows.flatMap((item) => item.customerId ? [{ clientId: -item.customerId, productName: item.productName, quantity: item.quantity }] : []),
  ];

  const dashboardClients = aggregateCrmDashboardClients(clientRows, orderRows, productRows).sort((left, right) =>
    left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" }),
  );
  return { clients: dashboardClients, metrics: summarizeCrmDashboard(dashboardClients) };
}

/** Lista os clientes com maior valor de pedidos não cancelados nos dois meses anteriores. */
export async function getTopCustomersLastTwoMonths(limit = 30) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const cutoff = getTwoMonthsAgo();
  const recentOrderCondition = (foreignKey: typeof orders.clientId | typeof orders.customerId) => and(
    isNotNull(foreignKey),
    ne(orders.status, "cancelado"),
    gte(orders.createdAt, cutoff),
  );

  const [legacyOrders, storeOrders] = await Promise.all([
    db.select({ clientId: orders.clientId, totalPrice: orders.totalPrice, createdAt: orders.createdAt })
      .from(orders)
      .where(recentOrderCondition(orders.clientId)),
    db.select({ customerId: orders.customerId, totalPrice: orders.totalPrice, createdAt: orders.createdAt })
      .from(orders)
      .where(recentOrderCondition(orders.customerId)),
  ]);

  const legacyIds = legacyOrders.flatMap((order) => order.clientId ? [order.clientId] : []);
  const customerIds = storeOrders.flatMap((order) => order.customerId ? [order.customerId] : []);
  const [legacyCustomers, storeCustomers] = await Promise.all([
    legacyIds.length ? db.select().from(clients).where(inArray(clients.id, legacyIds)) : [],
    customerIds.length ? db.select({
      id: customerAccounts.id,
      firstName: customerAccounts.firstName,
      lastName: customerAccounts.lastName,
      email: customerAccounts.email,
      phone: customerAccounts.phone,
      accountType: customerAccounts.accountType,
    }).from(customerAccounts).where(inArray(customerAccounts.id, customerIds)) : [],
  ]);

  const normalizedLegacyCustomers = legacyCustomers.map((customer) => ({
    key: `crm:${customer.id}`,
    id: customer.id,
    source: "crm" as const,
    name: customer.name,
    clientType: customer.clientType === "revendedor" || customer.clientType === "agencia" ? customer.clientType : "balcao" as const,
    email: customer.email,
    phone: customer.phone || customer.whatsapp,
  }));
  const normalizedStoreCustomers = storeCustomers.map((customer) => ({
    key: `site:${customer.id}`,
    id: -customer.id,
    externalId: customer.id,
    source: "site" as const,
    name: `${customer.firstName} ${customer.lastName}`.trim(),
    clientType: customer.accountType === "reseller" ? "revendedor" as const : customer.accountType === "agency" ? "agencia" as const : "site" as const,
    email: customer.email,
    phone: customer.phone,
  }));

  const recentOrders = [
    ...legacyOrders.flatMap((order) => order.clientId ? [{ customerKey: `crm:${order.clientId}`, totalPrice: order.totalPrice, createdAt: order.createdAt }] : []),
    ...storeOrders.flatMap((order) => order.customerId ? [{ customerKey: `site:${order.customerId}`, totalPrice: order.totalPrice, createdAt: order.createdAt }] : []),
  ];

  return {
    cutoff,
    customers: rankTopCustomersLastTwoMonths([...normalizedLegacyCustomers, ...normalizedStoreCustomers], recentOrders, { limit }),
  };
}

/**
 * Atualizar cliente
 */
export async function updateClient(
  clientId: number,
  data: Partial<{
    name: string;
    email: string;
    phone: string;
    whatsapp: string;
    clientType: "balcao" | "revendedor" | "agencia" | "corporativo" | "site";
    notes: string;
    isActive: boolean;
  }>
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db
    .update(clients)
    .set(data)
    .where(eq(clients.id, clientId));

  return result;
}

/**
 * Deletar cliente (soft delete)
 */
export async function deleteClient(clientId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const [client] = await db.select({ email: clients.email, cpfCnpj: clients.cpfCnpj }).from(clients).where(eq(clients.id, clientId)).limit(1);
  if (!client) return { success: true };

  const accountMatches = [
    client.email ? eq(customerAccounts.email, client.email) : undefined,
    client.cpfCnpj ? eq(customerAccounts.cpfCnpj, client.cpfCnpj) : undefined,
  ].filter(Boolean) as any[];
  if (accountMatches.length === 1) {
    await db.delete(customerAccounts).where(accountMatches[0]);
  } else if (accountMatches.length > 1) {
    await db.delete(customerAccounts).where(or(...accountMatches));
  }

  await db.delete(clients).where(eq(clients.id, clientId));
  return { success: true };
}

/**
 * Obter estatísticas de cliente
 */
export async function getClientStats(clientId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const clientOrders = await db
    .select({
      totalOrders: sql<number>`COUNT(*)`.as("totalOrders"),
      totalVolume: sql<number>`COALESCE(SUM(CAST(${orders.totalPrice} AS DECIMAL(15,2))), 0)`.as("totalVolume"),
      averageTicket: sql<number>`COALESCE(AVG(CAST(${orders.totalPrice} AS DECIMAL(10,2))), 0)`.as("averageTicket"),
    })
    .from(orders)
    .where(eq(orders.clientId, clientId));

  return clientOrders[0] || {
    totalOrders: 0,
    totalVolume: 0,
    averageTicket: 0,
  };
}

/**
 * Buscar cliente por email
 */
export async function getClientByEmail(email: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(clients).where(eq(clients.email, email)).limit(1);
  return result.length > 0 ? result[0] : null;
}

/**
 * Buscar cliente por telefone/WhatsApp
 */
export async function getClientByPhone(phone: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(clients).where(eq(clients.phone, phone)).limit(1);
  return result.length > 0 ? result[0] : null;
}

/**
 * Atualizar estatísticas do cliente (chamado após novo pedido)
 */
export async function updateClientStats(clientId: number) {
  const stats = await getClientStats(clientId);
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db
    .update(clients)
    .set({
      totalVolume: (stats.totalVolume || 0) as any,
      totalOrders: (stats.totalOrders || 0),
      averageTicket: (stats.averageTicket || 0) as any,
    })
    .where(eq(clients.id, clientId));
}

/**
 * Obter top clientes por volume
 */
export async function getTopClients(limit: number = 10) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return await db
    .select()
    .from(clients)
    .where(eq(clients.isActive, true))
    .orderBy(desc(clients.totalVolume))
    .limit(limit);
}

/**
 * Obter clientes por tipo
 */
export async function getClientsByType(
  clientType: "balcao" | "revendedor" | "agencia" | "corporativo" | "site"
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return await db
    .select()
    .from(clients)
    .where(eq(clients.clientType, clientType as any))
    .orderBy(desc(clients.totalVolume));
}
