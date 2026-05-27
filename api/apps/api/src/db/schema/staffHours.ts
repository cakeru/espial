import { pgTable, uuid, integer, boolean, time, unique } from "drizzle-orm/pg-core";
import { staff } from "./services";

export const staffHours = pgTable("staff_hours", {
  id: uuid("id").primaryKey().defaultRandom(),
  staffId: uuid("staff_id").references(() => staff.id, { onDelete: "cascade" }).notNull(),
  dayOfWeek: integer("day_of_week").notNull(), // Mon=0 … Sun=6
  open: boolean("open").notNull().default(true),
  openTime: time("open_time").notNull().default("09:00"),
  closeTime: time("close_time").notNull().default("18:00"),
}, (t) => [unique().on(t.staffId, t.dayOfWeek)]);
