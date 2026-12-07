import { boolean, int, mysqlTable, text, timestamp } from "drizzle-orm/mysql-core";

/** Aparência da Home apenas: não controla a elegibilidade nem o cálculo de frete. */
export const homePromotionSettings = mysqlTable("homePromotionSettings", {
  id: int("id").primaryKey(),
  imageUrl: text("imageUrl").notNull(),
  isActive: boolean("isActive").default(true).notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
