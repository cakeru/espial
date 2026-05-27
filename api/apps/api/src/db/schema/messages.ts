import { pgTable, uuid, text, boolean, timestamp, integer, unique } from "drizzle-orm/pg-core";
import { users } from "./users";
import { providers } from "./providers";

export const messageThreads = pgTable("message_threads", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  providerId: uuid("provider_id").references(() => providers.id, { onDelete: "cascade" }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [unique().on(t.userId, t.providerId)]);

export const messages = pgTable("messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  threadId: uuid("thread_id").references(() => messageThreads.id, { onDelete: "cascade" }).notNull(),
  senderType: text("sender_type").notNull(), // 'user' | 'provider'
  senderId: uuid("sender_id").notNull(),
  content: text("content").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
