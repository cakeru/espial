export interface Review {
  id: string;
  bookingId: string;
  userId: string;
  providerId: string;
  rating: number;
  body: string | null;
  flagged: boolean;
  createdAt: string;
  // Expanded
  userName?: string;
  petName?: string;
  petSpecies?: string;
  petBreed?: string;
  serviceName?: string;
  providerName?: string;
  staffName?: string;
}
