export interface MonthData {
  month: string;
  bookings: number;
  revenueCentavos: number;
}

export interface ServiceRanking {
  serviceId: string;
  serviceName: string;
  bookingCount: number;
  revenueCentavos: number;
  percentage: number;
}

export interface ProviderAnalytics {
  period: string;
  revenueByMonth: MonthData[];
  bookingsByMonth: MonthData[];
  topServices: ServiceRanking[];
  avgBookingValueCentavos: number;
  repeatCustomerRate: number;
  cancellationRate: number;
  totalCustomers: number;
  availableBalanceCentavos: number;
}

export interface PlatformAnalytics {
  period: string;
  revenueByMonth: MonthData[];
  bookingsByMonth: MonthData[];
  topProviders: Array<{
    providerId: string;
    providerName: string;
    revenueCentavos: number;
    bookingCount: number;
  }>;
  totalProviders: number;
  pendingProviders: number;
  totalConsumers: number;
  totalBookings: number;
  totalRevenueCentavos: number;
  avgBookingValueCentavos: number;
  repeatCustomerRate: number;
  cancellationRate: number;
}

export interface PlatformSettings {
  commissionRateBps: number;
  flexibleFeeCentavos: number;
  annualPriceCentavos: number;
  supportEmail: string;
  maintenanceMode: boolean;
}
