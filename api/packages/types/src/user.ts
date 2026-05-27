export type UserStatus = "active" | "suspended";
export type SubscriptionPlan = "flexible" | "annual";

export interface User {
  id: string;
  name: string;
  email: string;
  verified: boolean;
  status: UserStatus;
  plan: SubscriptionPlan | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  userId: string;
  plan: SubscriptionPlan;
  status: "active" | "cancelled";
  startedAt: string;
  expiresAt: string | null;
}
