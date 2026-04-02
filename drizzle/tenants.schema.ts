import { mysqlTable, int, varchar, bigint, mysqlEnum, text } from "drizzle-orm/mysql-core";

export const tenants = mysqlTable("tenants", {
  id: int("id").primaryKey().autoincrement(),
  name: varchar("name", { length: 255 }).notNull(),
  slug: varchar("slug", { length: 100 }).notNull().unique(),
  plan: mysqlEnum("plan", ["trial", "starter", "professional", "enterprise"]).notNull().default("trial"),
  status: mysqlEnum("status", ["active", "suspended", "cancelled"]).notNull().default("active"),
  maxAnalysts: int("maxAnalysts").notNull().default(5),
  maxRequestsPerMonth: int("maxRequestsPerMonth").notNull().default(50),
  customDomain: varchar("customDomain", { length: 255 }),
  logoUrl: text("logoUrl"),
  primaryColor: varchar("primaryColor", { length: 20 }).default("#1e90ff"),
  contactEmail: varchar("contactEmail", { length: 255 }),
  billingEmail: varchar("billingEmail", { length: 255 }),
  stripeCustomerId: varchar("stripeCustomerId", { length: 255 }),
  stripeSubscriptionId: varchar("stripeSubscriptionId", { length: 255 }),
  trialEndsAt: bigint("trialEndsAt", { mode: "number" }),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().default(0),
  updatedAt: bigint("updatedAt", { mode: "number" }).notNull().default(0),
});

export const tenantInvites = mysqlTable("tenant_invites", {
  id: int("id").primaryKey().autoincrement(),
  tenantId: int("tenantId").notNull(),
  email: varchar("email", { length: 255 }).notNull(),
  role: mysqlEnum("role", ["requester", "analyst", "manager", "admin"]).notNull().default("analyst"),
  token: varchar("token", { length: 255 }).notNull().unique(),
  expiresAt: bigint("expiresAt", { mode: "number" }).notNull(),
  acceptedAt: bigint("acceptedAt", { mode: "number" }),
  createdBy: int("createdBy"),
  createdAt: bigint("createdAt", { mode: "number" }).notNull().default(0),
});
