import { pgTable, uuid, text, integer, boolean, timestamp, date, customType, jsonb } from "drizzle-orm/pg-core";

const uuidArray = customType<{ data: string[]; driverData: string }>({
  dataType() { return "uuid[]"; },
  fromDriver(val) { if (Array.isArray(val)) return val; return val ? (val as string).replace(/[{}]/g, "").split(",").filter(Boolean) : []; },
  toDriver(val) { return `{${val.join(",")}}`; },
});
// Note: date import kept for use in bookings.scheduledDate
import { users } from "./users";
import { providers } from "./providers";
import { pets } from "./pets";
import { services, staff } from "./services";

export const payments = pgTable("payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  bookingId: uuid("booking_id"), // FK set after booking insert (circular)
  amountCentavos: integer("amount_centavos").notNull(),
  method: text("method").notNull(), // 'gcash' | 'maya' | 'card' | 'cash'
  status: text("status").default("pending").notNull(), // 'pending' | 'paid' | 'failed' | 'refunded'
  paymongoPaymentIntentId: text("paymongo_payment_intent_id"),
  paymongoClientKey: text("paymongo_client_key"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const bookings = pgTable("bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  refNumber: text("ref_number").unique().notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  petId: uuid("pet_id").references(() => pets.id).notNull(),
  providerId: uuid("provider_id").references(() => providers.id).notNull(),
  serviceId: uuid("service_id").references(() => services.id).notNull(),
  staffId: uuid("staff_id").references(() => staff.id, { onDelete: "set null" }),
  scheduledDate: date("scheduled_date").notNull(),
  scheduledTime: text("scheduled_time").notNull(), // "HH:MM"
  durationMins: integer("duration_mins").notNull(),
  priceCentavos: integer("price_centavos").notNull(),
  status: text("status").default("pending").notNull(), // 'pending' | 'confirmed' | 'completed' | 'cancelled'
  notes: text("notes"),
  sharesCareRecords: boolean("shares_care_records").default(false).notNull(),
  paymentStatus: text("payment_status").default("unpaid").notNull(), // 'unpaid' | 'paid' | 'refunded'
  paymentId: uuid("payment_id").references(() => payments.id),
  serviceIds: uuidArray("service_ids").notNull().default([]),
  reminderSent: boolean("reminder_sent").notNull().default(false),
  checkedInAt: timestamp("checked_in_at", { withTimezone: true }),
  reservationPaid: boolean("reservation_paid").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const careRecords = pgTable("care_records", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookingId: uuid("booking_id").unique().references(() => bookings.id).notNull(),
  petId: uuid("pet_id").references(() => pets.id).notNull(),
  providerId: uuid("provider_id").references(() => providers.id).notNull(),
  type: text("type").notNull(), // 'grooming' | 'vet'
  summary: text("summary").notNull(),
  attendantName: text("attendant_name").notNull(),
  attendantRole: text("attendant_role").notNull(),
  servicesPerformed: text("services_performed").array().notNull(),
  productsUsed: text("products_used").array().notNull(),
  notes: text("notes"),
  nextRecommended: text("next_recommended"),
  photoUrls: text("photo_urls").array().default([]),
  weightKg: text("weight_kg"),
  mood: text("mood"), // 'calm' | 'nervous' | 'happy' | 'playful' | 'aggressive'
  healthFlags: jsonb("health_flags").default({}),
  productRecommendations: text("product_recommendations").array().default([]),
  temperature: text("temperature"),
  heartRate: text("heart_rate"),
  respiratoryRate: text("respiratory_rate"),
  bcs: text("bcs"),
  assessment: text("assessment"),
  diagnosis: text("diagnosis"),
  medications: jsonb("medications").default([]),
  vaccinations: jsonb("vaccinations").default([]),
  diagnosticTests: jsonb("diagnostic_tests").default([]),
  followUp: text("follow_up"),
  alertNotes: text("alert_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
