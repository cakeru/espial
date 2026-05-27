export type ProviderStatus = "approved" | "pending" | "suspended";
export type ProviderType = "Salon" | "Vet" | "Studio";
export type PayoutMethod = "gcash" | "maya" | "bank_transfer" | "cash";
export type PayoutSchedule = "weekly" | "bimonthly" | "monthly";

export interface DayHours {
  dayOfWeek: number; // 0=Monday … 6=Sunday
  open: boolean;
  openTime: string;  // "09:00"
  closeTime: string; // "19:00"
}

export interface PayoutSettings {
  method: PayoutMethod;
  schedule: PayoutSchedule;
  mobileNumber?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}

export interface Provider {
  id: string;
  name: string;
  slug: string;
  type: ProviderType;
  ownerName: string;
  email: string;
  contact: string | null;
  address: string | null;
  description: string | null;
  amenities: string[];
  lat: number | null;
  lng: number | null;
  status: ProviderStatus;
  rating: number;
  ratingCount: number;
  joinedDate: string;
  // Expanded relations
  hours?: DayHours[];
  services?: import("./service").Service[];
  payoutSettings?: PayoutSettings;
}

export interface ProviderListItem extends Omit<Provider, "hours" | "services" | "payoutSettings"> {
  distanceMeters?: number;
}
