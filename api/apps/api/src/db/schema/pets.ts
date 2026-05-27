import { pgTable, uuid, text, numeric, boolean, timestamp, jsonb, date } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";

export const pets = pgTable("pets", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  breed: text("breed").notNull(),
  species: text("species").notNull(), // 'dog' | 'cat'
  gender: text("gender").notNull(),   // 'male' | 'female'
  ageYears: numeric("age_years", { precision: 4, scale: 1 }),
  weightKg: numeric("weight_kg", { precision: 5, scale: 2 }),
  coatType: text("coat_type"),
  traits: text("traits").array().default(sql`'{}'`).notNull(),
  birthday: date("birthday"),
  microchipId: text("microchip_id"),
  insurance: text("insurance"),
  vetClinicName: text("vet_clinic_name"),
  vetClinicPhone: text("vet_clinic_phone"),
  imageUrl: text("image_url"),
  groomingNotes: jsonb("grooming_notes"), // { sensitivity, preferredStyle, temperament, groomerNotes }
  allergies: text("allergies").array().default(sql`'{}'`).notNull(),
  medicalConditions: text("medical_conditions").array().default(sql`'{}'`).notNull(),
  pastSurgeries: text("past_surgeries").array().default(sql`'{}'`).notNull(),
  dietaryNotes: text("dietary_notes"),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const petVaccinations = pgTable("pet_vaccinations", {
  id: uuid("id").primaryKey().defaultRandom(),
  petId: uuid("pet_id").references(() => pets.id, { onDelete: "cascade" }).notNull(),
  name: text("name").notNull(),
  date: date("date").notNull(),
  nextDue: date("next_due"),
  status: text("status").notNull(), // 'current' | 'due_soon' | 'overdue'
});

export const petWeightHistory = pgTable("pet_weight_history", {
  id: uuid("id").primaryKey().defaultRandom(),
  petId: uuid("pet_id").references(() => pets.id, { onDelete: "cascade" }).notNull(),
  recordedAt: date("recorded_at").notNull(),
  weightKg: numeric("weight_kg", { precision: 5, scale: 2 }).notNull(),
});

export const petPhotos = pgTable("pet_photos", {
  id: uuid("id").primaryKey().defaultRandom(),
  petId: uuid("pet_id").references(() => pets.id, { onDelete: "cascade" }).notNull(),
  url: text("url").notNull(),
  uploadedAt: timestamp("uploaded_at", { withTimezone: true }).defaultNow().notNull(),
});
