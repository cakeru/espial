export type ServiceCategory = "grooming" | "vet" | "boarding";

export interface Service {
  id: string;
  providerId: string;
  name: string;
  category: ServiceCategory;
  icon: string | null;
  durationMins: number;
  priceCentavos: number;
  active: boolean;
  description: string | null;
  createdAt: string;
}

export interface Staff {
  id: string;
  providerId: string;
  name: string;
  role: string;
  specializations: string[];
  status: "available" | "on_break" | "off_today";
  joinedDate: string | null;
}
