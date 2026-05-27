export type PetSpecies = "dog" | "cat" | "rabbit" | "bird" | "reptile" | "small_mammal" | "other";
export type PetGender = "male" | "female";
export type VaccinationStatus = "current" | "due_soon" | "overdue";
export type CareRecordType = "grooming" | "vet";

export interface Vaccination {
  id: string;
  petId: string;
  name: string;
  date: string;
  nextDue: string | null;
  status: VaccinationStatus;
}

export interface WeightEntry {
  id: string;
  petId: string;
  recordedAt: string;
  weightKg: number;
}

export interface CareRecord {
  id: string;
  bookingId: string;
  petId: string;
  providerId: string;
  providerName?: string;
  type: CareRecordType;
  summary: string;
  attendantName: string;
  attendantRole: string;
  servicesPerformed: string[];
  productsUsed: string[];
  notes: string;
  nextRecommended: string | null;
  temperature?: string | null;
  heartRate?: string | null;
  respiratoryRate?: string | null;
  bcs?: string | null;
  weightKg?: string | null;
  mood?: string | null;
  healthFlags?: Record<string, any> | null;
  productRecommendations?: string[];
  assessment?: string | null;
  diagnosis?: string | null;
  medications?: Array<{name: string; dosage: string}>;
  vaccinations?: Array<{name: string; date: string}>;
  followUp?: string | null;
  alertNotes?: string | null;
  createdAt: string;
}

export interface GroomingNotes {
  sensitivity: string;
  preferredStyle: string;
  temperament: string;
  groomerNotes: string;
}

export interface Pet {
  id: string;
  userId: string;
  name: string;
  breed: string;
  species: PetSpecies;
  gender: PetGender;
  ageYears: number | null;
  weightKg: number | null;
  coatType: string | null;
  traits: string[];
  birthday: string | null;
  microchipId: string | null;
  insurance: string | null;
  vetClinicName: string | null;
  vetClinicPhone: string | null;
  imageUrl: string | null;
  groomingNotes: GroomingNotes | null;
  allergies: string[];
  medicalConditions: string[];
  pastSurgeries: string[];
  dietaryNotes: string | null;
  createdAt: string;
  updatedAt: string;
  // Expanded relations (returned on GET /pets/:id)
  vaccinations?: Vaccination[];
  weightHistory?: WeightEntry[];
  careRecords?: CareRecord[];
  photos?: string[];
}
