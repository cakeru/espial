import type { CareRecord } from "./pet";

export type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";
export type PaymentStatus = "unpaid" | "paid" | "refunded";

export interface Booking {
  id: string;
  refNumber: string; // PB-YYYYMMDD-####
  userId: string;
  petId: string;
  providerId: string;
  serviceId: string;
  staffId: string | null;
  scheduledDate: string; // ISO date
  scheduledTime: string; // "HH:MM"
  durationMins: number;
  priceCentavos: number;
  status: BookingStatus;
  notes: string | null;
  sharesCareRecords: boolean;
  paymentStatus: PaymentStatus;
  paymentId: string | null;
  createdAt: string;
  updatedAt: string;
  // Expanded
  petName?: string;
  petSpecies?: string;
  petBreed?: string;
  ownerName?: string;
  ownerPhone?: string;
  ownerEmail?: string;
  providerName?: string;
  providerAddress?: string;
  serviceName?: string;
  serviceCategory?: string;
  staffName?: string;
  sharedCareRecords?: CareRecord[];
}

// Consumer-friendly view
export interface UserBooking {
  id: string;
  refNumber: string;
  shopSlug: string;
  shopName: string;
  shopImage: string | null;
  shopAddress: string | null;
  petName: string;
  petSpecies: string;
  service: string;
  date: string;
  time: string;
  duration: string;
  priceCentavos: number;
  status: BookingStatus;
}
