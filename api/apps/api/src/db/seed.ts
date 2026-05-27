import "dotenv/config";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../config";
import * as schema from "./schema";
import { eq } from "drizzle-orm";

const pool = new Pool({ connectionString: env.DATABASE_URL });
const db = drizzle(pool, { schema });

// ─── Providers from lib/shops.ts mock data ────────────────────────────────────

const SEED_PROVIDERS = [
  {
    name: "The Amber Sanctuary",
    slug: "the-amber-sanctuary",
    type: "Salon",
    ownerName: "Maria Santos",
    email: "hello@theambersanctuary.ph",
    contact: "+63 917 555 0192",
    address: "12 Burgos Street, Brgy. San Vicente, Tarlac City, 2300",
    description: "A sensory-driven grooming experience designed for the modern pet.",
    amenities: ["Live Camera", "Luxury Suite", "Organic Treats"],
    lat: 15.4755,
    lng: 120.5963,
    rating: 4.9,
    ratingCount: 124,
    status: "approved",
  },
  {
    name: "Pawsome Spa & Groom",
    slug: "pawsome-spa-groom",
    type: "Salon",
    ownerName: "Jose Reyes",
    email: "info@pawsomespa.ph",
    contact: "+63 918 555 0210",
    address: "45 MacArthur Highway, Tarlac City",
    description: "Premium grooming for pampered pets.",
    amenities: ["Organic Treats"],
    lat: 15.4762,
    lng: 120.5978,
    rating: 4.7,
    ratingCount: 89,
    status: "approved",
  },
  {
    name: "Tarlac Pet Clinic & Grooming",
    slug: "tarlac-pet-clinic",
    type: "Vet",
    ownerName: "Dr. Ana Bautista",
    email: "clinic@tarlacpet.ph",
    contact: "+63 920 555 0330",
    address: "78 F. Tanedo Street, Tarlac City",
    description: "Full-service veterinary clinic with grooming services.",
    amenities: [],
    lat: 15.4748,
    lng: 120.5952,
    rating: 4.8,
    ratingCount: 203,
    status: "approved",
  },
  {
    name: "Furever Grooming Studio",
    slug: "furever-grooming",
    type: "Salon",
    ownerName: "Liza Cruz",
    email: "furever@gmail.com",
    contact: "+63 916 555 0445",
    address: "22 Romulo Boulevard, Tarlac City",
    description: "Affordable, quality grooming for all breeds.",
    amenities: [],
    lat: 15.4770,
    lng: 120.5940,
    rating: 4.5,
    ratingCount: 67,
    status: "approved",
  },
  {
    name: "The Pet Boutique",
    slug: "the-pet-boutique",
    type: "Salon",
    ownerName: "Marco Dizon",
    email: "hello@petboutique.ph",
    contact: "+63 919 555 0556",
    address: "101 Mabini Extension, Tarlac City",
    description: "Boutique grooming with fashion-forward styles.",
    amenities: ["Luxury Suite"],
    lat: 15.4735,
    lng: 120.5970,
    rating: 4.6,
    ratingCount: 45,
    status: "approved",
  },
  {
    name: "Paws & Claws Veterinary Center",
    slug: "paws-claws-vet",
    type: "Vet",
    ownerName: "Dr. Ramon Villanueva",
    email: "paws@pawsclaws.ph",
    contact: "+63 917 555 0667",
    address: "55 Aquino Avenue, Tarlac City",
    description: "Comprehensive veterinary care for your beloved pets.",
    amenities: [],
    lat: 15.4780,
    lng: 120.5960,
    rating: 4.9,
    ratingCount: 318,
    status: "approved",
  },
  {
    name: "Happy Tails Grooming",
    slug: "happy-tails-grooming",
    type: "Salon",
    ownerName: "Rica Santos",
    email: "happy@happytails.ph",
    contact: "+63 915 555 0778",
    address: "33 Luna Street, Tarlac City",
    description: "Happy pets, happy tails — grooming done right.",
    amenities: ["Organic Treats"],
    lat: 15.4758,
    lng: 120.5985,
    rating: 4.4,
    ratingCount: 52,
    status: "approved",
  },
  {
    name: "Canine Castle Boarding & Spa",
    slug: "canine-castle",
    type: "Studio",
    ownerName: "Ben Magsaysay",
    email: "canine@caninecastle.ph",
    contact: "+63 921 555 0889",
    address: "88 Del Pilar Street, Tarlac City",
    description: "Luxury boarding and spa for dogs.",
    amenities: ["Live Camera", "Luxury Suite"],
    lat: 15.4742,
    lng: 120.5948,
    rating: 4.7,
    ratingCount: 78,
    status: "approved",
  },
  {
    name: "Meow & Woof Pet Shop",
    slug: "meow-woof",
    type: "Salon",
    ownerName: "Tess Garcia",
    email: "info@meowwoof.ph",
    contact: "+63 918 555 0990",
    address: "14 San Nicolas Street, Tarlac City",
    description: "Grooming and pet supplies under one roof.",
    amenities: [],
    lat: 15.4768,
    lng: 120.5975,
    rating: 4.3,
    ratingCount: 34,
    status: "approved",
  },
  {
    name: "PetCare Express",
    slug: "petcare-express",
    type: "Salon",
    ownerName: "Noel Reyes",
    email: "petcare@express.ph",
    contact: "+63 916 555 1001",
    address: "25 Calle Chino, Tarlac City",
    description: "Fast, affordable grooming — no appointment needed.",
    amenities: [],
    lat: 15.4753,
    lng: 120.5956,
    rating: 4.1,
    ratingCount: 28,
    status: "approved",
  },
  {
    name: "Dr. Paws Veterinary Clinic",
    slug: "dr-paws-vet",
    type: "Vet",
    ownerName: "Dr. Sofia Bautista",
    email: "drpaws@vet.ph",
    contact: "+63 920 555 1112",
    address: "67 Rizal Avenue, Tarlac City",
    description: "Expert veterinary care with a gentle touch.",
    amenities: [],
    lat: 15.4743,
    lng: 120.5966,
    rating: 4.8,
    ratingCount: 156,
    status: "approved",
  },
  {
    name: "CHIMICHOOMS PH",
    slug: "chimichooms-ph",
    type: "Salon",
    ownerName: "Chi Chi Uy",
    email: "chimi@chimichooms.ph",
    contact: "+63 917 555 2222",
    address: "99 Saranay Street, Tarlac City",
    description: "Budget grooming services.",
    amenities: [],
    lat: 15.4740,
    lng: 120.5942,
    rating: 3.8,
    ratingCount: 19,
    status: "suspended",
  },
] as const;

const SEED_SERVICES: Record<string, Array<{
  name: string; category: string; icon: string;
  durationMins: number; priceCentavos: number; description: string;
}>> = {
  // (See DEFAULT_SERVICES_BY_TYPE below for the fallback used by all other shops.)
  "the-amber-sanctuary": [
    { name: "Royal Bath & Silk Cut", category: "grooming", icon: "star", durationMins: 120, priceCentavos: 680000, description: "Our signature full-grooming experience" },
    { name: "Editorial Styling", category: "grooming", icon: "content_cut", durationMins: 120, priceCentavos: 680000, description: "Breed-specific show-quality styling" },
    { name: "The Signature Soak", category: "grooming", icon: "water_drop", durationMins: 60, priceCentavos: 480000, description: "Deep-clean botanical bath" },
    { name: "Puppy's First Spa", category: "grooming", icon: "pets", durationMins: 45, priceCentavos: 370000, description: "Gentle first-time grooming for puppies" },
    { name: "Nail Trim & Ear Clean", category: "grooming", icon: "content_cut", durationMins: 30, priceCentavos: 120000, description: "Quick maintenance service" },
    { name: "Annual Check-up", category: "vet", icon: "medical_services", durationMins: 45, priceCentavos: 250000, description: "Comprehensive wellness exam" },
    { name: "Rabies + DHPP Vaccine", category: "vet", icon: "vaccines", durationMins: 30, priceCentavos: 180000, description: "Core vaccination bundle" },
    { name: "Daycare Full Day", category: "boarding", icon: "home", durationMins: 480, priceCentavos: 180000, description: "8-hour supervised daycare" },
    { name: "Overnight Boarding", category: "boarding", icon: "night_shelter", durationMins: 1440, priceCentavos: 350000, description: "24-hour boarding with bedtime routine" },
  ],
};

// Fallback catalogs keyed by provider.type — ensures every seeded shop has a realistic
// service list rather than a single placeholder "Basic Grooming" row.
const DEFAULT_SERVICES_BY_TYPE: Record<"Grooming" | "Veterinary" | "Boarding", Array<{
  name: string; category: string; icon: string;
  durationMins: number; priceCentavos: number; description: string;
}>> = {
  Grooming: [
    { name: "Full Bath & Brush",     category: "grooming", icon: "water_drop",  durationMins: 60,  priceCentavos: 45000, description: "Bath, blow-dry, brush-out" },
    { name: "Nail Trim & Ear Clean", category: "grooming", icon: "content_cut", durationMins: 30,  priceCentavos: 18000, description: "Quick maintenance service" },
    { name: "Premium Cut",           category: "grooming", icon: "star",        durationMins: 90,  priceCentavos: 80000, description: "Full bath + breed-specific styling" },
    { name: "De-shed Treatment",     category: "grooming", icon: "pets",        durationMins: 75,  priceCentavos: 60000, description: "Heavy-coat de-shed and finish" },
  ],
  Veterinary: [
    { name: "Annual Check-up",       category: "vet", icon: "medical_services", durationMins: 45, priceCentavos: 25000, description: "Comprehensive wellness exam" },
    { name: "Rabies + DHPP Vaccine", category: "vet", icon: "vaccines",         durationMins: 30, priceCentavos: 18000, description: "Core vaccination bundle" },
    { name: "Deworming",             category: "vet", icon: "medication",       durationMins: 20, priceCentavos: 12000, description: "Routine parasite treatment" },
    { name: "Spay / Neuter Consult", category: "vet", icon: "monitor_heart",    durationMins: 30, priceCentavos: 20000, description: "Pre-procedure consultation" },
  ],
  Boarding: [
    { name: "Daycare Full Day",   category: "boarding", icon: "home",          durationMins: 480,  priceCentavos: 18000, description: "8-hour supervised daycare" },
    { name: "Overnight Boarding", category: "boarding", icon: "night_shelter", durationMins: 1440, priceCentavos: 35000, description: "24-hour boarding with bedtime routine" },
    { name: "Weekend Stay",       category: "boarding", icon: "weekend",       durationMins: 2880, priceCentavos: 60000, description: "2-night stay package" },
  ],
};

async function main() {
  console.log("Seeding database…");
  const SALT = 12;

  // ─── Admin ────────────────────────────────────────────────────────────────────
  const adminHash = await bcrypt.hash(env.ADMIN_PASSWORD, SALT);
  await db.insert(schema.adminAccounts)
    .values({ email: env.ADMIN_EMAIL, passwordHash: adminHash, name: "Platform Admin" })
    .onConflictDoNothing();
  console.log(`✓ Admin: ${env.ADMIN_EMAIL}`);

  // ─── Providers ───────────────────────────────────────────────────────────────
  const defaultPassword = await bcrypt.hash("provider123456", SALT);

  for (const p of SEED_PROVIDERS) {
    const [provider] = await db.insert(schema.providers).values({
      ...p,
      lat: String(p.lat),
      lng: String(p.lng),
      rating: String(p.rating),
      passwordHash: defaultPassword,
      amenities: [...p.amenities],
    }).onConflictDoNothing().returning();

    if (!provider) {
      console.log(`  skip (exists): ${p.slug}`);
      continue;
    }

    // Default operating hours (Mon–Sat 09:00–19:00, Sun closed)
    await db.insert(schema.providerHours).values(
      Array.from({ length: 7 }, (_, i) => ({
        providerId: provider.id,
        dayOfWeek: i,
        open: i < 6,
        openTime: "09:00",
        closeTime: "19:00",
      }))
    ).onConflictDoNothing();

    // Default payout settings
    await db.insert(schema.providerPayoutSettings).values({
      providerId: provider.id,
      method: "gcash",
      schedule: "weekly",
    }).onConflictDoNothing();

    // Services. The Amber sanctuary gets a hand-curated catalog; every other shop falls back
    // to a type-appropriate default catalog so the UI never shows a single-service dropdown.
    const svcList = SEED_SERVICES[p.slug as keyof typeof SEED_SERVICES];
    if (svcList) {
      await db.insert(schema.services).values(
        svcList.map((s) => ({ ...s, providerId: provider.id }))
      ).onConflictDoNothing();
    } else {
      const defaults = DEFAULT_SERVICES_BY_TYPE[p.type as keyof typeof DEFAULT_SERVICES_BY_TYPE]
        ?? DEFAULT_SERVICES_BY_TYPE.Grooming;
      await db.insert(schema.services).values(
        defaults.map((s) => ({ ...s, providerId: provider.id }))
      ).onConflictDoNothing();
    }

    console.log(`✓ Provider: ${p.name}`);
  }

  // ─── Platform settings (single row) ──────────────────────────────────────────
  await db.insert(schema.platformSettings).values({ id: 1 }).onConflictDoNothing();
  console.log("✓ Platform settings");

  console.log("\nSeed complete.");
  await pool.end();
}

main().catch((err) => { console.error(err); process.exit(1); });
