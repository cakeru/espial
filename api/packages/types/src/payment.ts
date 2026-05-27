export type PaymentMethod = "gcash" | "maya" | "card" | "cash";
export type PaymentState = "pending" | "paid" | "failed" | "refunded";
export type PayoutRequestStatus = "pending" | "approved" | "rejected";

export interface Payment {
  id: string;
  userId: string;
  bookingId: string;
  amountCentavos: number;
  method: PaymentMethod;
  status: PaymentState;
  paymongoPaymentIntentId: string | null;
  paymongoClientKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutRequest {
  id: string;
  providerId: string;
  providerName: string;
  amountCentavos: number;
  method: string;
  destination: string;
  status: PayoutRequestStatus;
  requestedAt: string;
  processedAt: string | null;
  rejectionReason: string | null;
}
