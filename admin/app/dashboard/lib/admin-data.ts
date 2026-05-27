// ── Types ────────────────────────────────────────────────────────────────────

export type ProviderStatus = "approved" | "pending" | "suspended";
export type ProviderType = "Salon" | "Vet" | "Studio";

export type Provider = {
  id: string;
  name: string;
  type: ProviderType;
  owner: string;
  email: string;
  contact: string;
  address: string;
  status: ProviderStatus;
  joinedDate: string;
  totalBookings: number;
  totalRevenue: number;
  rating: number;
  serviceCount: number;
  staffCount: number;
};

export type ConsumerStatus = "active" | "suspended";

export type Consumer = {
  id: string;
  name: string;
  email: string;
  joinedDate: string;
  status: ConsumerStatus;
  plan: "flexible" | "annual" | null;
  totalBookings: number;
  totalSpend: number;
  petCount: number;
};

export type PlatformBookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

export type PlatformBooking = {
  id: string;
  refNumber: string;
  providerName: string;
  providerId: string;
  ownerName: string;
  petName: string;
  service: string;
  date: string;
  time: string;
  price: number;
  status: PlatformBookingStatus;
};

export type PayoutStatus = "pending" | "approved" | "rejected";
export type PayoutMethod = "gcash" | "maya" | "bank_transfer" | "cash";

export type PayoutRequest = {
  id: string;
  providerId: string;
  providerName: string;
  amount: number;
  method: PayoutMethod;
  destination: string;
  requestedDate: string;
  status: PayoutStatus;
};

export type PlatformReview = {
  id: string;
  providerName: string;
  consumerName: string;
  petName: string;
  service: string;
  rating: number;
  body: string;
  date: string;
  flagged: boolean;
};

export type MonthData = {
  month: string;
  bookings: number;
  revenue: number;
};

// ── Seed Data ────────────────────────────────────────────────────────────────

export const PROVIDERS: Provider[] = [
  {
    id: "pv-001",
    name: "The Amber Sanctuary",
    type: "Salon",
    owner: "Maria Santos",
    email: "hello@theambersanctuary.ph",
    contact: "+63 917 555 0192",
    address: "12 Burgos St, Brgy. San Vicente, Tarlac City",
    status: "approved",
    joinedDate: "Jan 2024",
    totalBookings: 312,
    totalRevenue: 1_248_000,
    rating: 4.9,
    serviceCount: 11,
    staffCount: 5,
  },
  {
    id: "pv-002",
    name: "Sniff Pet Salon & Hotel",
    type: "Salon",
    owner: "Roberto Cruz",
    email: "sniff@espial.pet",
    contact: "+63 918 222 3344",
    address: "45 Romulo Ave, Tarlac City",
    status: "approved",
    joinedDate: "Feb 2024",
    totalBookings: 278,
    totalRevenue: 945_000,
    rating: 4.8,
    serviceCount: 9,
    staffCount: 4,
  },
  {
    id: "pv-003",
    name: "Paws & Furs Animal Clinic",
    type: "Vet",
    owner: "Dr. Ligaya Reyes",
    email: "pawsandfurs@clinic.ph",
    contact: "+63 920 111 5566",
    address: "78 MacArthur Hwy, Tarlac City",
    status: "approved",
    joinedDate: "Mar 2024",
    totalBookings: 195,
    totalRevenue: 780_000,
    rating: 4.7,
    serviceCount: 7,
    staffCount: 3,
  },
  {
    id: "pv-004",
    name: "Luxe Paws Studio",
    type: "Studio",
    owner: "Camille Tan",
    email: "luxepaws@studio.ph",
    contact: "+63 917 888 9900",
    address: "23 F. Tañedo St, Tarlac City",
    status: "pending",
    joinedDate: "Apr 2024",
    totalBookings: 0,
    totalRevenue: 0,
    rating: 0,
    serviceCount: 0,
    staffCount: 0,
  },
  {
    id: "pv-005",
    name: "Petvetgo Animal Clinic & Wellness",
    type: "Vet",
    owner: "Dr. Ramon Villanueva",
    email: "petvetgo@wellness.ph",
    contact: "+63 919 333 7788",
    address: "101 Aquino Ave, Tarlac City",
    status: "approved",
    joinedDate: "Jan 2024",
    totalBookings: 148,
    totalRevenue: 592_000,
    rating: 4.6,
    serviceCount: 6,
    staffCount: 3,
  },
  {
    id: "pv-006",
    name: "Furever Clean Grooming",
    type: "Salon",
    owner: "Jasmine Dela Cruz",
    email: "fureverclean@ph.com",
    contact: "+63 921 444 2211",
    address: "55 Mabini St, Tarlac City",
    status: "pending",
    joinedDate: "Apr 2024",
    totalBookings: 0,
    totalRevenue: 0,
    rating: 0,
    serviceCount: 0,
    staffCount: 0,
  },
  {
    id: "pv-007",
    name: "CHIMICHOOMS PH",
    type: "Studio",
    owner: "Angelo Reyes",
    email: "chimi@chimichooms.ph",
    contact: "+63 915 777 0011",
    address: "88 Ligtasan St, Tarlac City",
    status: "suspended",
    joinedDate: "Nov 2023",
    totalBookings: 62,
    totalRevenue: 186_000,
    rating: 3.8,
    serviceCount: 4,
    staffCount: 2,
  },
  {
    id: "pv-008",
    name: "Bloom Pet Wellness",
    type: "Vet",
    owner: "Dr. Sofia Bautista",
    email: "bloom@petwellness.ph",
    contact: "+63 922 555 8899",
    address: "34 Paniqui Rd, Tarlac City",
    status: "pending",
    joinedDate: "Apr 2024",
    totalBookings: 0,
    totalRevenue: 0,
    rating: 0,
    serviceCount: 0,
    staffCount: 0,
  },
];

export const CONSUMERS: Consumer[] = [
  { id: "cu-001", name: "Maria Santos", email: "maria@example.ph", joinedDate: "Jan 2024", status: "active", plan: "flexible", totalBookings: 12, totalSpend: 49_200, petCount: 2 },
  { id: "cu-002", name: "Juan dela Cruz", email: "juan@example.ph", joinedDate: "Feb 2024", status: "active", plan: "annual", totalBookings: 18, totalSpend: 72_000, petCount: 1 },
  { id: "cu-003", name: "Ana Reyes", email: "ana@example.ph", joinedDate: "Feb 2024", status: "active", plan: "flexible", totalBookings: 7, totalSpend: 28_700, petCount: 3 },
  { id: "cu-004", name: "Carlo Mendoza", email: "carlo@example.ph", joinedDate: "Mar 2024", status: "active", plan: "annual", totalBookings: 15, totalSpend: 63_000, petCount: 2 },
  { id: "cu-005", name: "Bianca Lim", email: "bianca@example.ph", joinedDate: "Mar 2024", status: "active", plan: null, totalBookings: 3, totalSpend: 9_600, petCount: 1 },
  { id: "cu-006", name: "Miguel Torres", email: "miguel@example.ph", joinedDate: "Jan 2024", status: "active", plan: "flexible", totalBookings: 9, totalSpend: 36_900, petCount: 2 },
  { id: "cu-007", name: "Patricia Sy", email: "patricia@example.ph", joinedDate: "Mar 2024", status: "suspended", plan: "flexible", totalBookings: 4, totalSpend: 16_800, petCount: 1 },
  { id: "cu-008", name: "Raul Aquino", email: "raul@example.ph", joinedDate: "Apr 2024", status: "active", plan: null, totalBookings: 1, totalSpend: 4_200, petCount: 1 },
  { id: "cu-009", name: "Theresa Gomez", email: "theresa@example.ph", joinedDate: "Feb 2024", status: "active", plan: "annual", totalBookings: 22, totalSpend: 88_000, petCount: 4 },
  { id: "cu-010", name: "Edgar Villanueva", email: "edgar@example.ph", joinedDate: "Jan 2024", status: "active", plan: "flexible", totalBookings: 8, totalSpend: 33_600, petCount: 2 },
  { id: "cu-011", name: "Liza Navarro", email: "liza@example.ph", joinedDate: "Apr 2024", status: "active", plan: null, totalBookings: 2, totalSpend: 8_400, petCount: 1 },
  { id: "cu-012", name: "Jerome Castillo", email: "jerome@example.ph", joinedDate: "Mar 2024", status: "suspended", plan: "annual", totalBookings: 11, totalSpend: 46_200, petCount: 2 },
];

export const PLATFORM_BOOKINGS: PlatformBooking[] = [
  { id: "pb-001", refNumber: "PB-20240419-0001", providerName: "The Amber Sanctuary", providerId: "pv-001", ownerName: "Maria Santos", petName: "Barnaby", service: "Royal Bath & Silk Cut", date: "Apr 19, 2024", time: "11:00 AM", price: 8200, status: "confirmed" },
  { id: "pb-002", refNumber: "PB-20240419-0002", providerName: "Sniff Pet Salon & Hotel", providerId: "pv-002", ownerName: "Juan dela Cruz", petName: "Coco", service: "Editorial Styling", date: "Apr 19, 2024", time: "2:00 PM", price: 6500, status: "confirmed" },
  { id: "pb-003", refNumber: "PB-20240419-0003", providerName: "Paws & Furs Animal Clinic", providerId: "pv-003", ownerName: "Ana Reyes", petName: "Mochi", service: "Annual Check-up", date: "Apr 19, 2024", time: "10:00 AM", price: 2500, status: "completed" },
  { id: "pb-004", refNumber: "PB-20240418-0012", providerName: "The Amber Sanctuary", providerId: "pv-001", ownerName: "Carlo Mendoza", petName: "Luna", service: "Signature Soak", date: "Apr 18, 2024", time: "3:30 PM", price: 4800, status: "completed" },
  { id: "pb-005", refNumber: "PB-20240418-0011", providerName: "Petvetgo Animal Clinic", providerId: "pv-005", ownerName: "Bianca Lim", petName: "Butter", service: "Rabies Vaccine", date: "Apr 18, 2024", time: "9:00 AM", price: 1800, status: "completed" },
  { id: "pb-006", refNumber: "PB-20240418-0010", providerName: "Sniff Pet Salon & Hotel", providerId: "pv-002", ownerName: "Miguel Torres", petName: "Pepper", service: "Express Groom", date: "Apr 18, 2024", time: "1:00 PM", price: 3200, status: "cancelled" },
  { id: "pb-007", refNumber: "PB-20240417-0009", providerName: "The Amber Sanctuary", providerId: "pv-001", ownerName: "Theresa Gomez", petName: "Yuki", service: "Breed-Specific Cut", date: "Apr 17, 2024", time: "11:30 AM", price: 5500, status: "completed" },
  { id: "pb-008", refNumber: "PB-20240417-0008", providerName: "Paws & Furs Animal Clinic", providerId: "pv-003", ownerName: "Edgar Villanueva", petName: "Bruno", service: "Dental Cleaning", date: "Apr 17, 2024", time: "2:30 PM", price: 3500, status: "confirmed" },
  { id: "pb-009", refNumber: "PB-20240417-0007", providerName: "CHIMICHOOMS PH", providerId: "pv-007", ownerName: "Patricia Sy", petName: "Mango", service: "Basic Bath & Brush", date: "Apr 17, 2024", time: "10:00 AM", price: 1500, status: "completed" },
  { id: "pb-010", refNumber: "PB-20240416-0006", providerName: "Sniff Pet Salon & Hotel", providerId: "pv-002", ownerName: "Liza Navarro", petName: "Choco", service: "De-shedding Treatment", date: "Apr 16, 2024", time: "9:30 AM", price: 2800, status: "completed" },
  { id: "pb-011", refNumber: "PB-20240416-0005", providerName: "The Amber Sanctuary", providerId: "pv-001", ownerName: "Raul Aquino", petName: "Oreo", service: "Puppy First Spa", date: "Apr 16, 2024", time: "4:00 PM", price: 3800, status: "pending" },
  { id: "pb-012", refNumber: "PB-20240416-0004", providerName: "Petvetgo Animal Clinic", providerId: "pv-005", ownerName: "Jerome Castillo", petName: "Nala", service: "Wellness Check", date: "Apr 16, 2024", time: "11:00 AM", price: 2200, status: "cancelled" },
  { id: "pb-013", refNumber: "PB-20240415-0003", providerName: "Paws & Furs Animal Clinic", providerId: "pv-003", ownerName: "Maria Santos", petName: "Luna", service: "Vaccination Package", date: "Apr 15, 2024", time: "10:30 AM", price: 2800, status: "completed" },
  { id: "pb-014", refNumber: "PB-20240415-0002", providerName: "The Amber Sanctuary", providerId: "pv-001", ownerName: "Carlo Mendoza", petName: "Shadow", service: "Royal Bath & Silk Cut", date: "Apr 15, 2024", time: "2:00 PM", price: 8200, status: "completed" },
  { id: "pb-015", refNumber: "PB-20240415-0001", providerName: "Sniff Pet Salon & Hotel", providerId: "pv-002", ownerName: "Theresa Gomez", petName: "Caramel", service: "Overnight Boarding", date: "Apr 15, 2024", time: "6:00 PM", price: 4500, status: "completed" },
];

export const PAYOUT_REQUESTS: PayoutRequest[] = [
  { id: "po-001", providerId: "pv-001", providerName: "The Amber Sanctuary", amount: 124_800, method: "gcash", destination: "0917 555 0192", requestedDate: "Apr 19, 2024", status: "pending" },
  { id: "po-002", providerId: "pv-002", providerName: "Sniff Pet Salon & Hotel", amount: 94_500, method: "maya", destination: "0918 222 3344", requestedDate: "Apr 19, 2024", status: "pending" },
  { id: "po-003", providerId: "pv-003", providerName: "Paws & Furs Animal Clinic", amount: 58_200, method: "bank_transfer", destination: "BDO · 1234567890", requestedDate: "Apr 18, 2024", status: "pending" },
  { id: "po-004", providerId: "pv-005", providerName: "Petvetgo Animal Clinic", amount: 42_000, method: "gcash", destination: "0919 333 7788", requestedDate: "Apr 17, 2024", status: "approved" },
  { id: "po-005", providerId: "pv-007", providerName: "CHIMICHOOMS PH", amount: 18_600, method: "cash", destination: "Manual collection", requestedDate: "Apr 15, 2024", status: "rejected" },
  { id: "po-006", providerId: "pv-001", providerName: "The Amber Sanctuary", amount: 98_400, method: "gcash", destination: "0917 555 0192", requestedDate: "Apr 5, 2024", status: "approved" },
];

export const PLATFORM_REVIEWS: PlatformReview[] = [
  { id: "rv-001", providerName: "The Amber Sanctuary", consumerName: "Maria Santos", petName: "Barnaby", service: "Royal Bath & Silk Cut", rating: 5, body: "Absolutely exceptional — Barnaby came home looking like he just stepped off a fashion shoot. The silk finish on his coat was extraordinary.", date: "Nov 14, 2024", flagged: false },
  { id: "rv-002", providerName: "Sniff Pet Salon & Hotel", consumerName: "Ana Reyes", petName: "Luna", service: "Breed-Specific Cut", rating: 4, body: "Great service overall. Luna was well-cared for and the staff were gentle throughout. Only minor feedback: the wait was a bit long.", date: "Oct 2, 2024", flagged: false },
  { id: "rv-003", providerName: "CHIMICHOOMS PH", consumerName: "Miguel Torres", petName: "Pepper", service: "Basic Bath & Brush", rating: 2, body: "Not happy with the results. Pepper seemed stressed after the session and the coat was left uneven. Expected better for the price.", date: "Sep 18, 2024", flagged: true },
  { id: "rv-004", providerName: "The Amber Sanctuary", consumerName: "Theresa Gomez", petName: "Yuki", service: "Signature Soak", rating: 5, body: "Yuki smelled divine for two whole weeks. The ozone soak is absolutely worth it — no other salon comes close.", date: "Apr 17, 2024", flagged: false },
  { id: "rv-005", providerName: "Paws & Furs Animal Clinic", consumerName: "Carlo Mendoza", petName: "Shadow", service: "Annual Check-up", rating: 5, body: "Dr. Reyes was thorough, warm, and took time to explain everything. Shadow didn't even whimper — that says a lot.", date: "Apr 15, 2024", flagged: false },
  { id: "rv-006", providerName: "Sniff Pet Salon & Hotel", consumerName: "Bianca Lim", petName: "Butter", service: "Express Groom", rating: 3, body: "Decent but nothing remarkable. The groomer seemed rushed and didn't follow my instructions exactly. Would try again once.", date: "Apr 18, 2024", flagged: false },
  { id: "rv-007", providerName: "CHIMICHOOMS PH", consumerName: "Patricia Sy", petName: "Mango", service: "Basic Bath & Brush", rating: 1, body: "Mango was returned to me with a scratch on her ear that wasn't there before. Staff were dismissive when I raised the concern. Will not return.", date: "Apr 17, 2024", flagged: true },
  { id: "rv-008", providerName: "Petvetgo Animal Clinic", consumerName: "Edgar Villanueva", petName: "Bruno", service: "Dental Cleaning", rating: 4, body: "Bruno's teeth look great and he's eating better already. Staff were professional and the clinic was clean. Highly recommend.", date: "Apr 16, 2024", flagged: false },
];

export const PLATFORM_MONTHLY: MonthData[] = [
  { month: "Nov", bookings: 142, revenue: 568_000 },
  { month: "Dec", bookings: 189, revenue: 756_000 },
  { month: "Jan", bookings: 156, revenue: 624_000 },
  { month: "Feb", bookings: 178, revenue: 712_000 },
  { month: "Mar", bookings: 201, revenue: 804_000 },
  { month: "Apr", bookings: 218, revenue: 872_000 },
];

export const PLATFORM_STATS = {
  totalProviders: PROVIDERS.filter((p) => p.status === "approved").length,
  pendingApprovals: PROVIDERS.filter((p) => p.status === "pending").length,
  totalConsumers: CONSUMERS.length,
  bookingsToday: 8,
  revenueThisMonth: 872_000,
  pendingPayouts: PAYOUT_REQUESTS.filter((p) => p.status === "pending").length,
};
