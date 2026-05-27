"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/useRequireAuth";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PetCareSection from "./PetCareSection";
import PetPhotoGallery from "./PetPhotoGallery";
import WeightChart from "./WeightChart";
import PetEditPanel from "./PetEditPanel";

function mapPet(raw: any) {
  const grooming = raw.groomingNotes ?? {};
  const ageYears = parseFloat(raw.ageYears ?? "0");
  const mapped: any = {
    ...raw,
    age: String(ageYears || "—"),
    weight: raw.weightKg ?? "—",
    image: raw.imageUrl ?? "/espial_homepage.png",
    grooming: {
      sensitivity: grooming.sensitivity ?? "—",
      preferredStyle: grooming.preferredStyle ?? "—",
      temperament: grooming.temperament ?? "—",
      groomerNotes: grooming.groomerNotes ?? "",
    },
    coatType: raw.coatType ?? "—",
    traits: raw.traits ?? [],
    vetClinic: { name: raw.vetClinicName ?? "—", phone: raw.vetClinicPhone ?? "" },
    joinDate: raw.createdAt ? new Date(raw.createdAt).toLocaleDateString("en-PH", { month: "short", year: "numeric" }) : "—",
    sessions: 0,
    sanctuaries: 0,
    nextVisit: "—",
    vaccinations: raw.vaccinations ?? [],
    weightHistory: (raw.weightHistory ?? []).map((e: any) => ({
      month: e.recordedAt ?? e.month ?? "",
      weight: parseFloat(e.weightKg ?? e.weight ?? 0),
    })),
    photos: (raw.photos ?? []).map((p: any) =>
      typeof p === "string" ? { url: p } : { id: p.id, url: p.url }
    ),
    careRecords: (raw.careRecords ?? []).map((r: any) => ({
      id: r.id,
      type: r.type,
      icon: r.type === "grooming" ? "content_cut" : "vaccines",
      provider: r.providerName ?? "Unknown Provider",
      date: r.createdAt
        ? new Date(r.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })
        : "—",
      summary: r.summary ?? "",
      attendant: {
        name: r.attendantName ?? "—",
        role: r.attendantRole ?? "—",
        rating: 5,
      },
      services: r.servicesPerformed ?? [],
      products: r.productsUsed ?? [],
      notes: r.notes ?? "",
      nextRecommended: r.nextRecommended ?? "—",
      // Clinical fields
      temperature: r.temperature,
      heartRate: r.heartRate,
      respiratoryRate: r.respiratoryRate,
      bcs: r.bcs,
      weightKg: r.weightKg,
      mood: r.mood,
      healthFlags: r.healthFlags,
      productRecommendations: r.productRecommendations,
      assessment: r.assessment,
      diagnosis: r.diagnosis,
      medications: r.medications,
      vaccinations: r.vaccinations,
      followUp: r.followUp,
      alertNotes: r.alertNotes,
    })),
  };
  mapped.recommendations = computeRecommendations(mapped);
  return mapped;
}

// Derive care recommendations from the pet's actual data — coat type, last grooming session,
// vaccination status. Falls back to generic-but-helpful copy when data is missing.
function computeRecommendations(pet: any) {
  // ── Next grooming ──────────────────────────────────────────────────────────
  const groomingRecords = (pet.careRecords ?? []).filter((r: any) => r.type === "grooming");
  let nextGroomingReason: string;
  if (groomingRecords.length > 0) {
    const last = groomingRecords[0]; // careRecords are sorted desc by createdAt
    if (last.nextRecommended && last.nextRecommended !== "—") {
      nextGroomingReason = `Last groomed on ${last.date}. Provider recommends a follow-up around ${last.nextRecommended}.`;
    } else {
      nextGroomingReason = `Last groomed on ${last.date}. A typical 4–6 week cycle suggests booking a follow-up soon.`;
    }
  } else {
    nextGroomingReason = "No grooming history yet — book a first session to start tracking your pet's care.";
  }

  // ── Seasonal tip — picked from coat type / species ─────────────────────────
  const coat = String(pet.coatType ?? "").toLowerCase();
  let seasonalTip: string;
  if (coat.includes("double")) {
    seasonalTip = "Double-coated breeds shed heavily in warm months. A de-shed treatment plus weekly brushing keeps the undercoat healthy.";
  } else if (coat.includes("long") || coat.includes("silk")) {
    seasonalTip = "Long coats mat easily in humid weather. Daily brushing and a 4–6 week professional groom prevent painful tangles.";
  } else if (coat.includes("short")) {
    seasonalTip = "Short coats need less brushing but watch for sunburn on lighter skin. A weekly wipe-down keeps the coat clean between sessions.";
  } else if (pet.species === "cat") {
    seasonalTip = "Cats self-groom but benefit from weekly brushing during shedding season. Keep fresh water available year-round.";
  } else {
    seasonalTip = "Keep fresh water available and limit outdoor activity during peak heat. Regular brushing keeps the coat in good condition.";
  }

  // ── Health reminder — picked from vaccination status ───────────────────────
  const vacs = pet.vaccinations ?? [];
  let healthReminder: string;
  if (vacs.length === 0) {
    healthReminder = "No vaccinations on file. Book a vet check so your pet's full immunisation history is tracked here.";
  } else {
    const overdue = vacs.find((v: any) => v.status === "overdue");
    const dueSoon = vacs.find((v: any) => v.status === "due_soon");
    if (overdue) {
      healthReminder = `${overdue.name} is overdue. Schedule a vet visit soon to keep your pet protected.`;
    } else if (dueSoon) {
      healthReminder = `${dueSoon.name} is due on ${dueSoon.nextDue}. Book a vet appointment in advance to avoid a lapse.`;
    } else {
      healthReminder = "All recorded vaccinations are current. Annual boosters keep your pet protected against common illnesses.";
    }
  }

  return { nextGroomingReason, seasonalTip, healthReminder };
}

export default function PetPage({ params }: { params: Promise<{ id: string }> }) {
  useRequireAuth();
  const { id } = use(params);
  const [pet, setPet] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<{ pet: any }>(`/pets/${id}`)
      .then(({ pet: raw }) => setPet(mapPet(raw)))
      .catch(() => setPet(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <>
        <Header />
        <main className="pt-40 pb-20 px-12 max-w-screen-2xl mx-auto text-on-surface-variant text-sm">
          Loading companion profile…
        </main>
      </>
    );
  }

  if (!pet) {
    return (
      <>
        <Header />
        <main className="pt-40 pb-20 px-12 max-w-screen-2xl mx-auto">
          <p className="text-on-surface-variant text-sm">Companion not found.</p>
          <Link href="/profile" className="text-primary font-label font-bold text-sm mt-4 inline-block">← Back to Profile</Link>
        </main>
      </>
    );
  }

  const ageNum = parseFloat(pet.age);
  const ageLabel = ageNum === 1 ? "year" : "years";
  const genderIcon = pet.gender === "male" ? "male" : "female";

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-2xl mx-auto">
        {/* Back Breadcrumb */}
        <Link
          href="/profile"
          className="inline-flex items-center gap-2 text-on-surface-variant font-label text-sm uppercase tracking-widest hover:text-on-surface transition-colors active:scale-95 mb-10"
        >
          <span className="material-symbols-outlined text-sm">arrow_back</span>
          Back to Profile
        </Link>

        {/* Editorial Header */}
        <header className="mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            Companion Profile
          </span>
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            {pet.name}.{" "}
            <span className="text-primary italic">{pet.breed}.</span>
          </h1>
          <p className="text-on-surface-variant text-lg mt-4 font-light">
            {pet.age} {ageLabel} · {pet.gender.charAt(0).toUpperCase() + pet.gender.slice(1)} · {pet.coatType} · {pet.grooming.temperament.split(",")[0]}
          </p>
          <div className="flex items-center gap-4 mt-6">
            <Link
              href="/schedule"
              className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-8 py-3 rounded-full font-label font-bold tracking-wide active:scale-95 transition-all shadow-lg shadow-primary/20"
            >
              Book a Grooming
            </Link>
            <PetEditPanel pet={pet} onUpdate={(updated) => setPet(mapPet({ ...updated, vaccinations: pet.vaccinations, weightHistory: pet.weightHistory, photos: pet.photos, careRecords: pet.careRecords }))} />
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Sidebar */}
          <aside className="lg:col-span-4 sticky top-40 space-y-4">
            {/* Pet Card */}
            <div className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl overflow-hidden">
              <div className="overflow-hidden organic-mask-1 h-64">
                <img
                  src={pet.image}
                  alt={pet.name}
                  data-alt={`Portrait of ${pet.name}, a ${pet.breed}`}
                  className="w-full h-64 object-cover"
                />
              </div>
              <div className="p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-headline font-bold text-on-surface">{pet.name}</h2>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container font-label text-xs font-bold uppercase tracking-widest">
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                    Verified
                  </span>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base">pets</span>
                    <span className="text-on-surface-variant">Breed</span>
                    <span className="font-semibold text-on-surface ml-auto">{pet.breed}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base">cake</span>
                    <span className="text-on-surface-variant">Age</span>
                    <span className="font-semibold text-on-surface ml-auto">{pet.age} {ageLabel} old</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base">{genderIcon}</span>
                    <span className="text-on-surface-variant">Gender</span>
                    <span className="font-semibold text-on-surface ml-auto">{pet.gender.charAt(0).toUpperCase() + pet.gender.slice(1)}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base">monitor_weight</span>
                    <span className="text-on-surface-variant">Weight</span>
                    <span className="font-semibold text-on-surface ml-auto">{pet.weight} kg</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base">calendar_month</span>
                    <span className="text-on-surface-variant">On Espial</span>
                    <span className="font-semibold text-on-surface ml-auto">{pet.joinDate}</span>
                  </div>
                  {pet.birthday && (
                    <div className="flex items-center gap-3 text-sm">
                      <span className="material-symbols-outlined text-primary text-base">cake</span>
                      <span className="text-on-surface-variant">Birthday</span>
                      <span className="font-semibold text-on-surface ml-auto text-right">{pet.birthday}</span>
                    </div>
                  )}
                  {pet.microchipId && (
                    <div className="flex items-center gap-3 text-sm">
                      <span className="material-symbols-outlined text-primary text-base">pin</span>
                      <span className="text-on-surface-variant flex-shrink-0">Microchip</span>
                      <span className="font-mono font-semibold text-on-surface ml-auto text-xs text-right">{pet.microchipId}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-3 text-sm">
                    <span className="material-symbols-outlined text-primary text-base mt-0.5">local_hospital</span>
                    <span className="text-on-surface-variant flex-shrink-0">Vet</span>
                    <div className="ml-auto text-right">
                      <p className="font-semibold text-on-surface">{pet.vetClinic.name}</p>
                      {pet.vetClinic.phone && <p className="text-xs text-on-surface-variant">{pet.vetClinic.phone}</p>}
                    </div>
                  </div>
                  {pet.insurance && (
                    <div className="flex items-center gap-3 text-sm">
                      <span className="material-symbols-outlined text-primary text-base">shield</span>
                      <span className="text-on-surface-variant">Insurance</span>
                      <span className="font-semibold text-on-surface ml-auto">{pet.insurance}</span>
                    </div>
                  )}
                </div>
                {pet.traits.length > 0 && (
                  <div className="pt-4 border-t border-outline-variant/10">
                    <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Traits</p>
                    <div className="flex flex-wrap gap-2">
                      {pet.traits.map((trait: string) => (
                        <span key={trait} className="bg-surface-container rounded-full px-3 py-1 text-xs font-label font-bold text-on-surface">
                          {trait}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Quick Stats */}
            <div className="bg-surface-container-low rounded-xl p-5">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-headline font-extrabold text-primary">{pet.sessions}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Sessions</p>
                </div>
                <div>
                  <p className="text-2xl font-headline font-extrabold text-primary">{pet.sanctuaries}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Sanctuaries</p>
                </div>
                <div>
                  <p className="text-2xl font-headline font-extrabold text-primary">{pet.nextVisit}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">Next Visit</p>
                </div>
              </div>
            </div>

            {/* Book CTA */}
            <Link
              href="/schedule"
              className="block text-center bg-gradient-to-r from-primary to-primary-dim text-on-primary py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20"
            >
              Book a Grooming
            </Link>
          </aside>

          {/* Main Content */}
          <section className="lg:col-span-8 space-y-10">
            {/* Photo Gallery */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">Photo Gallery</p>
              <PetPhotoGallery
                petId={pet.id}
                items={[{ url: pet.image }, ...pet.photos]}
                petName={pet.name}
                onDeleted={(photoId) =>
                  setPet((prev: any) => prev && { ...prev, photos: prev.photos.filter((p: any) => p.id !== photoId) })
                }
              />
            </div>

            {/* 🏥 Medical Passport */}
            {(pet.allergies?.length > 0 || pet.medicalConditions?.length > 0 || pet.pastSurgeries?.length > 0 || pet.dietaryNotes) && (
              <div className="bg-surface-container-low p-8 rounded-xl">
                <div className="flex items-center gap-3 mb-6">
                  <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>medical_services</span>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Medical Passport</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {pet.allergies?.length > 0 && (
                    <div className="bg-surface-container-lowest rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-error text-sm">warning</span>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-error">Allergies</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pet.allergies.map((a: string) => (
                          <span key={a} className="px-2 py-0.5 bg-error/10 text-error rounded-full text-xs font-label font-bold">{a}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {pet.medicalConditions?.length > 0 && (
                    <div className="bg-surface-container-lowest rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-secondary text-sm">monitor_heart</span>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-secondary">Conditions</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {pet.medicalConditions.map((c: string) => (
                          <span key={c} className="px-2 py-0.5 bg-secondary/10 text-secondary rounded-full text-xs font-label font-bold">{c}</span>
                        ))}
                      </div>
                    </div>
                  )}
                  {pet.pastSurgeries?.length > 0 && (
                    <div className="bg-surface-container-lowest rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-tertiary text-sm">biotech</span>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-tertiary">Past Surgeries</p>
                      </div>
                      <ul className="space-y-1">
                        {pet.pastSurgeries.map((s: string) => (
                          <li key={s} className="flex items-center gap-2 text-xs text-on-surface font-label font-semibold">
                            <span className="w-1 h-1 rounded-full bg-tertiary" />
                            {s}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {pet.dietaryNotes && (
                    <div className="bg-surface-container-lowest rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="material-symbols-outlined text-primary text-sm">restaurant</span>
                        <p className="text-[10px] font-label font-bold uppercase tracking-wider text-primary">Dietary Notes</p>
                      </div>
                      <p className="text-xs text-on-surface font-medium leading-relaxed">{pet.dietaryNotes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Grooming Profile */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">Grooming Profile</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <div className="bg-surface-container-lowest p-5 rounded-lg">
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Coat Type</p>
                  <p className="font-bold text-on-surface">{pet.coatType}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg">
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Sensitivity</p>
                  <p className="font-bold text-on-surface">{pet.grooming.sensitivity}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg">
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Preferred Style</p>
                  <p className="font-bold text-on-surface">{pet.grooming.preferredStyle}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg">
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Temperament</p>
                  <p className="font-bold text-on-surface">{pet.grooming.temperament}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg">
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Weight</p>
                  <p className="font-bold text-on-surface">{pet.weight} kg</p>
                </div>
              </div>
              {pet.grooming.groomerNotes && (
                <div className="bg-surface-container-lowest rounded-lg p-5">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Groomer Notes</p>
                  <p className="text-sm text-on-surface-variant leading-relaxed italic">&ldquo;{pet.grooming.groomerNotes}&rdquo;</p>
                </div>
              )}
            </div>

            {/* Vaccination & Health Records */}
            {pet.vaccinations.length > 0 && (
              <div className="bg-surface-container-low p-8 rounded-xl">
                <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">Vaccination & Health Records</p>
                <div className="space-y-3">
                  {pet.vaccinations.map((v: any) => {
                    const chipClass =
                      v.status === "current" ? "bg-tertiary-container text-on-tertiary-container"
                      : v.status === "due_soon" ? "bg-secondary-container text-on-secondary-container"
                      : "bg-error/10 text-error";
                    const statusLabel = v.status === "current" ? "Current" : v.status === "due_soon" ? "Due Soon" : "Overdue";
                    return (
                      <div key={v.id ?? v.name} className="bg-surface-container-lowest rounded-xl px-5 py-4 flex items-center gap-4">
                        <span className="material-symbols-outlined text-primary text-base flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>vaccines</span>
                        <div className="flex-1 min-w-0">
                          <p className="font-label font-bold text-sm text-on-surface">{v.name}</p>
                          <p className="text-xs text-on-surface-variant mt-0.5">Given {v.date} · Next due {v.nextDue ?? "—"}</p>
                        </div>
                        <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-label font-bold flex-shrink-0 ${chipClass}`}>{statusLabel}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Weight History */}
            {pet.weightHistory.length > 0 && (
              <div className="bg-surface-container-low p-8 rounded-xl">
                <WeightChart data={pet.weightHistory} />
              </div>
            )}

            {/* Care Record */}
            <PetCareSection records={pet.careRecords} />

            {/* Care recommendations (computed from real pet data) */}
            <div className="bg-surface-container-lowest border border-primary/10 p-8 rounded-xl">
              <div className="flex items-center gap-3 mb-6">
                <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
                <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Care Recommendations</p>
              </div>
              <div className="space-y-4">
                <div className="bg-surface-container-low p-5 rounded-xl flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary flex-shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>schedule</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface mb-1">Next Grooming</p>
                    <p className="text-sm text-on-surface-variant leading-relaxed">{pet.recommendations.nextGroomingReason}</p>
                  </div>
                </div>
                <div className="bg-surface-container-low p-5 rounded-xl flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary flex-shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>wb_sunny</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface mb-1">Seasonal Tip</p>
                    <p className="text-sm text-on-surface-variant leading-relaxed">{pet.recommendations.seasonalTip}</p>
                  </div>
                </div>
                <div className="bg-surface-container-low p-5 rounded-xl flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary flex-shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>vaccines</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface mb-1">Health Reminder</p>
                    <p className="text-sm text-on-surface-variant leading-relaxed">{pet.recommendations.healthReminder}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
