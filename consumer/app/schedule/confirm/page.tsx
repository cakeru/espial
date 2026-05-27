"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { getStoredUser } from "@/lib/api";
import { api } from "@/lib/api";
import { Suspense } from "react";

// Parse strings like "₱1,234" or "1234.50" into integer centavos.
function parsePesosToCentavos(s: string): number {
  const digits = s.replace(/[^\d.]/g, "");
  if (!digits) return 0;
  const value = parseFloat(digits);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}

function pesos(centavos: number) {
  return (centavos / 100).toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

type SelectedPet = {
  id: string;
  name: string;
  species: string;
  breed: string;
  imageUrl: string;
};

function parsePetData(raw: string): SelectedPet[] | null {
  if (!raw) return null;
  try {
    const decoded = decodeURIComponent(raw);
    const parsed = JSON.parse(decoded);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((p) => ({
      id: String(p.id ?? ""),
      name: String(p.name ?? ""),
      species: String(p.species ?? "dog"),
      breed: String(p.breed ?? ""),
      imageUrl: String(p.imageUrl ?? ""),
    })).filter((p) => p.id);
  } catch {
    return null;
  }
}

function ConfirmContent() {
  useRequireAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const petName = searchParams.get("petName") || "";
  const petSpecies = searchParams.get("petSpecies") || "dog";
  const petBreed = searchParams.get("petBreed") || "";
  const petImage = searchParams.get("petImage") || "";
  const petId = searchParams.get("petId") || "";
  const petIdsParam = searchParams.get("petIds") || "";
  const petDataParam = searchParams.get("petData") || "";
  const dateStr = searchParams.get("date") || "";
  const time = searchParams.get("time") || "";
  const serviceParam = searchParams.get("service") || "";
  const serviceId = searchParams.get("serviceId") || "";
  const serviceIdsParam = searchParams.get("serviceIds") || "";
  const priceParam = searchParams.get("price") || "";
  const shopParam = searchParams.get("shop") || "";
  const shopName = searchParams.get("shopName") || shopParam;
  const shopAddress = searchParams.get("shopAddress") || "";
  const durationParam = searchParams.get("duration") || "";

  const user = getStoredUser<{ name: string; email: string; plan?: "flexible" | "annual" | null }>();
  const [annualDiscountBps, setAnnualDiscountBps] = useState(0);

  useEffect(() => {
    if (user?.plan !== "annual") return;
    api.get<{ annualDiscountBps: number }>("/pricing")
      .then((p) => setAnnualDiscountBps(p.annualDiscountBps ?? 0))
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parsedPets = parsePetData(petDataParam);
  const pets: SelectedPet[] = parsedPets ?? (petId ? [{
    id: petId, name: petName, species: petSpecies, breed: petBreed, imageUrl: petImage,
  }] : []);
  const petCount = pets.length;
  const primaryPet = pets[0];
  const primaryPetName = primaryPet?.name ?? petName;
  const headerLabel = petCount > 1
    ? `${primaryPetName} & ${petCount - 1} more`
    : primaryPetName;

  const grossCentavos = parsePesosToCentavos(priceParam);
  const isAnnual = user?.plan === "annual" && annualDiscountBps > 0 && grossCentavos > 0;
  const discountCentavos = isAnnual ? Math.round((grossCentavos * annualDiscountBps) / 10000) : 0;
  const finalCentavos = Math.max(0, grossCentavos - discountCentavos);

  const [guestName, setGuestName] = useState(user?.name ?? "");
  const [guestEmail, setGuestEmail] = useState(user?.email ?? "");
  const [notes, setNotes] = useState("");
  const [shareRecords, setShareRecords] = useState(false);
  const [careRecords, setCareRecords] = useState<any[] | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const trimmedName = guestName.trim();
  const trimmedEmail = guestEmail.trim();
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const nameError = trimmedName.length === 0 ? "Please enter your full name." : "";
  const emailError = trimmedEmail.length === 0
    ? "Please enter your email."
    : !emailValid ? "Please enter a valid email." : "";
  const canProceed = !nameError && !emailError;

  const dateObj = dateStr ? new Date(dateStr + "T00:00:00") : null;
  const formattedDate = dateObj
    ? dateObj.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })
    : "—";
  const dayOfWeek = dateObj
    ? dateObj.toLocaleDateString("en-PH", { weekday: "long" })
    : "";

  const durationLabel = durationParam ? `${durationParam} session` : "~90 min session";

  // Fetch care records when share toggle is enabled
  useEffect(() => {
    if (shareRecords && petId) {
      setRecordsLoading(true);
      api.get<{ pet: any }>(`/pets/${petId}`)
        .then(({ pet }) => setCareRecords(pet.careRecords ?? []))
        .catch(() => setCareRecords([]))
        .finally(() => setRecordsLoading(false));
    } else {
      setCareRecords(null);
    }
  }, [shareRecords, petId]);

  // Preserve all current params as the back-link destination
  const backParams = new URLSearchParams({
    petId, petName, petSpecies, petBreed, petImage,
    ...(petIdsParam ? { petIds: petIdsParam } : {}),
    ...(petDataParam ? { petData: petDataParam } : {}),
    date: dateStr, time, service: serviceParam, serviceId,
    ...(serviceIdsParam ? { serviceIds: serviceIdsParam } : {}),
    price: priceParam, shop: shopParam, shopName, shopAddress,
    ...(durationParam ? { duration: durationParam } : {}),
  }).toString();

  function handleProceed() {
    if (!canProceed) {
      setShowErrors(true);
      // Scroll the name field into view so the inline error is visible
      document.querySelector<HTMLInputElement>("input[name='guest-name']")?.focus();
      return;
    }
    const q = new URLSearchParams({
      petId, petName, petSpecies, petBreed, petImage,
      ...(petIdsParam ? { petIds: petIdsParam } : {}),
      ...(petDataParam ? { petData: petDataParam } : {}),
      date: dateStr, time, service: serviceParam, serviceId,
      ...(serviceIdsParam ? { serviceIds: serviceIdsParam } : {}),
      price: priceParam, shop: shopParam, shopName, shopAddress,
      ...(durationParam ? { duration: durationParam } : {}),
      guestName: trimmedName,
      guestEmail: trimmedEmail,
      notes: notes.trim(),
      sharesCareRecords: shareRecords ? "1" : "0",
    });
    router.push(`/schedule/payment?${q.toString()}`);
  }

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-2xl mx-auto">
        {/* Editorial Header */}
        <header className="mb-16">
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Almost <span className="text-primary italic">There.</span>
          </h1>
          <p className="text-on-surface-variant text-lg md:text-xl mt-4 max-w-2xl font-light">
            Review your booking details. One final touch before {petCount > 1
              ? `${petCount} appointments are`
              : `${headerLabel}'s appointment is`} confirmed.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Stepper Navigation */}
          <aside className="lg:col-span-3 sticky top-40">
            <div className="space-y-12">
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container font-bold shadow-sm ring-4 ring-surface">
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
                </div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 01</p>
                  <h3 className="text-on-surface font-semibold">Select Companion</h3>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container font-bold shadow-sm ring-4 ring-surface">
                  <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
                </div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 02</p>
                  <h3 className="text-on-surface font-semibold">Book Session</h3>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold shadow-xl ring-4 ring-surface animate-pulse">03</div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 03</p>
                  <h3 className="text-on-surface font-semibold">Confirm Care</h3>
                </div>
              </div>
              <div className="flex items-center gap-6 opacity-40">
                <div className="w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center font-bold ring-4 ring-surface">04</div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-on-surface-variant">Step 04</p>
                  <h3 className="text-on-surface-variant font-semibold">Secure Payment</h3>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Form Column */}
          <section className="lg:col-span-6 space-y-10">
            {/* Section 1 — Your Companion(s) */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <div className="flex items-center justify-between mb-6">
                <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">
                  {petCount > 1 ? "Your Companions" : "Your Companion"}
                </p>
                {petCount > 1 && (
                  <span className="inline-block px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container font-label text-xs font-bold uppercase tracking-widest">
                    {petCount} pets
                  </span>
                )}
              </div>
              <div className="space-y-3">
                {pets.map((p) => (
                  <div key={p.id} className="flex items-center gap-6 bg-surface-container-lowest p-6 rounded-lg ring-2 ring-primary/20">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} className="w-20 h-20 rounded-xl object-cover shadow-md flex-shrink-0" />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-surface-container flex items-center justify-center flex-shrink-0 shadow-md">
                        <span className="material-symbols-outlined text-on-surface-variant text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>pets</span>
                      </div>
                    )}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-xl font-headline font-bold text-on-surface">{p.name}</h3>
                        <span className="material-symbols-outlined text-on-surface-variant text-base" style={{ fontVariationSettings: "'FILL' 1" }} title={p.species}>pets</span>
                      </div>
                      <p className="text-sm text-on-surface-variant">{p.breed}{p.breed && p.species ? " · " : ""}{p.species}</p>
                    </div>
                    <span className="material-symbols-outlined text-primary flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 2 — The Moment */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">
                The Moment
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-surface-container-lowest p-5 rounded-lg text-center">
                  <span className="material-symbols-outlined text-primary text-2xl mb-2 block">calendar_month</span>
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Date</p>
                  <p className="font-headline font-bold text-on-surface">{formattedDate}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{dayOfWeek}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg text-center">
                  <span className="material-symbols-outlined text-primary text-2xl mb-2 block">schedule</span>
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Time</p>
                  <p className="font-headline font-bold text-on-surface">{time}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">{durationLabel}</p>
                </div>
                <div className="bg-surface-container-lowest p-5 rounded-lg text-center">
                  <span className="material-symbols-outlined text-primary text-2xl mb-2 block">storefront</span>
                  <p className="text-xs text-on-surface-variant uppercase tracking-widest mb-1">Sanctuary</p>
                  <p className="font-headline font-bold text-on-surface text-sm leading-tight">{shopName || "—"}</p>
                  {shopAddress && <p className="text-xs text-on-surface-variant mt-0.5">{shopAddress}</p>}
                </div>
              </div>
            </div>

            {/* Section 3 — Your Details */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">
                Your Details
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Full Name</label>
                  <input
                    name="guest-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    aria-invalid={showErrors && !!nameError}
                    className={`w-full bg-surface-container-lowest border rounded-lg px-5 py-3.5 text-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all ${showErrors && nameError ? "border-error focus:border-error" : "border-outline-variant/30 focus:border-primary"}`}
                  />
                  {showErrors && nameError && (
                    <p className="text-xs text-error mt-1.5">{nameError}</p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Email</label>
                  <input
                    name="guest-email"
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    aria-invalid={showErrors && !!emailError}
                    className={`w-full bg-surface-container-lowest border rounded-lg px-5 py-3.5 text-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 transition-all ${showErrors && emailError ? "border-error focus:border-error" : "border-outline-variant/30 focus:border-primary"}`}
                  />
                  {showErrors && emailError && (
                    <p className="text-xs text-error mt-1.5">{emailError}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 4 — Special Requests */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <div className="flex justify-between items-start mb-6">
                <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Special Requests</p>
                <span className="text-xs text-on-surface-variant italic">Optional</span>
              </div>
              <textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={`Share any notes for your groomer — sensitivities, preferred techniques, or anything that would help us craft a perfect sanctuary experience for ${petName}...`}
                className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-5 py-4 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none leading-relaxed"
              />
            </div>

            {/* Section 5 — Share Care History */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <div className="flex items-start justify-between gap-6">
                <div className="flex-1">
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-1">
                    Care History
                  </p>
                  <h3 className="font-headline font-bold text-on-surface text-base leading-snug mb-1">
                    Share {petName}&apos;s records with this sanctuary
                  </h3>
                  <p className="text-xs text-on-surface-variant leading-relaxed">
                    Allow the groomer to view {petName}&apos;s past visit history, coat notes, and service preferences before your session. Helps them deliver a more personalized experience.
                  </p>
                </div>
                <button
                  onClick={() => setShareRecords((v) => !v)}
                  className={`relative w-12 h-7 rounded-full transition-all flex-shrink-0 mt-1 active:scale-95 ${
                    shareRecords ? "bg-primary" : "bg-surface-container-highest"
                  }`}
                >
                  <span
                    className={`absolute top-1.5 w-4 h-4 bg-white rounded-full shadow-sm transition-all ${
                      shareRecords ? "left-7" : "left-1.5"
                    }`}
                  />
                </button>
              </div>

              {shareRecords && (
                <div className="mt-5 space-y-3">
                  {recordsLoading && (
                    <div className="p-4 bg-surface-container-lowest rounded-xl">
                      <p className="text-xs text-on-surface-variant italic">Loading care records…</p>
                    </div>
                  )}
                  {!recordsLoading && careRecords && careRecords.length === 0 && (
                    <div className="p-4 bg-surface-container-lowest rounded-xl">
                      <p className="text-xs text-on-surface-variant italic">
                        No past care records found for {petName}. Your future grooming sessions will appear here.
                      </p>
                    </div>
                  )}
                  {!recordsLoading && careRecords && careRecords.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-2">
                        {careRecords.length} past {careRecords.length === 1 ? 'record' : 'records'} found
                      </p>
                      {careRecords.slice(0, 5).map((rec: any, i: number) => (
                        <div key={rec.id || i} className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant/10">
                          <div className="flex items-start justify-between gap-3 mb-1.5">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="material-symbols-outlined text-base text-primary shrink-0">
                                {rec.type === "grooming" ? "content_cut" : "vaccines"}
                              </span>
                              <p className="font-label font-bold text-sm text-on-surface truncate">{rec.summary}</p>
                            </div>
                            <span className="text-[10px] text-on-surface-variant shrink-0 whitespace-nowrap">
                              {rec.createdAt
                                ? new Date(rec.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })
                                : rec.scheduledDate || "—"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-xs text-on-surface-variant ml-7">
                            {rec.providerName && <span>{rec.providerName}{rec.attendantName ? " ·" : ""}</span>}
                            {rec.attendantName && <span>{rec.attendantName}</span>}
                          </div>
                          {rec.servicesPerformed && rec.servicesPerformed.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-2 ml-7">
                              {rec.servicesPerformed.map((svc: string, j: number) => (
                                <span key={j} className="px-2 py-0.5 bg-primary/5 text-primary rounded-full text-[10px] font-label font-bold">
                                  {svc}
                                </span>
                              ))}
                            </div>
                          )}
                          {rec.notes && (
                            <p className="text-xs text-on-surface-variant italic mt-1.5 ml-7 line-clamp-2">{rec.notes}</p>
                          )}
                          {rec.weightKg && (
                            <div className="flex items-center gap-1 mt-1.5 ml-7">
                              <span className="material-symbols-outlined text-[14px] text-on-surface-variant">monitor_weight</span>
                              <span className="text-[10px] text-on-surface-variant">{rec.weightKg} kg</span>
                            </div>
                          )}
                          {rec.mood && (
                            <div className="flex items-center gap-1 mt-1.5 ml-7">
                              <span className="material-symbols-outlined text-[14px] text-on-surface-variant">mood</span>
                              <span className="text-[10px] capitalize text-on-surface-variant">{rec.mood}</span>
                            </div>
                          )}
                          {rec.healthFlags && (rec.healthFlags.skinCondition || rec.healthFlags.teethCondition) && (
                            <div className="flex flex-wrap gap-1.5 mt-1.5 ml-7">
                              {Object.entries(rec.healthFlags).filter(([k,v]) => v && k !== "fleasTicks" && typeof v === "string" && v !== "na" && v !== "normal" && v !== "clean" && v !== "clear").map(([k, v]) => (
                                <span key={k} className="px-2 py-0.5 bg-amber/10 text-amber-700 rounded-full text-[10px] font-label font-bold capitalize">
                                  {k.replace(/([A-Z])/g, " $1").trim()}: {String(v).replace(/([A-Z])/g, " $1").trim()}
                                </span>
                              ))}
                            </div>
                          )}
                          {rec.productRecommendations && rec.productRecommendations.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-1.5 ml-7">
                              {rec.productRecommendations.map((pr: string, j: number) => (
                                <span key={j} className="px-2 py-0.5 bg-tertiary/10 text-tertiary rounded-full text-[10px] font-label font-bold">
                                  {"recommend"} {pr}
                                </span>
                              ))}
                            </div>
                          )}
                          {rec.nextRecommended && (
                            <div className="flex items-center gap-1 mt-2 ml-7">
                              <span className="material-symbols-outlined text-[14px] text-tertiary">event</span>
                              <span className="text-[10px] font-label font-bold text-tertiary">Next: {rec.nextRecommended}</span>
                            </div>
                          )}
                        </div>
                      ))}
                      {careRecords.length > 5 && (
                        <p className="text-xs text-center text-on-surface-variant mt-1">
                          +{careRecords.length - 5} more records
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section 6 — The Espial Promise */}
            <div className="bg-surface-container-lowest border border-outline-variant/10 p-8 rounded-xl">
              <div className="flex items-center gap-4 mb-8">
                <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-on-tertiary-container" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
                </div>
                <div>
                  <h3 className="font-headline font-bold text-on-surface">The Espial Promise</h3>
                  <p className="text-xs text-on-surface-variant mt-0.5">Every reservation is protected and guaranteed.</p>
                </div>
              </div>
              <div className="space-y-5">
                <div className="flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">event_available</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface">Free Cancellation</p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">Cancel or reschedule at no charge up to 24 hours before your session begins.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">shield</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface">Care Guarantee</p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">If your companion isn&apos;t treated to our editorial standard, we&apos;ll make it right — no questions asked.</p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">lock</span>
                  <div>
                    <p className="text-sm font-bold text-on-surface">Secure Payment</p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">Your payment details are encrypted and never stored. Pay at the sanctuary on the day.</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Row */}
            <div className="flex justify-between items-center pt-8 border-t border-outline-variant/10">
              <Link
                href={`/schedule?${backParams}`}
                className="flex items-center gap-2 text-on-surface-variant font-label text-sm uppercase tracking-widest hover:text-on-surface transition-colors active:scale-95"
              >
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                Back to Timing
              </Link>
              <button
                onClick={handleProceed}
                className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-12 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                Proceed to Payment
              </button>
            </div>
          </section>

          {/* Reservation Sidebar */}
          <aside className="lg:col-span-3 space-y-6 sticky top-40">
            <div className="bg-surface-container-highest/30 backdrop-blur-md p-8 rounded-xl border border-outline-variant/10">
              <h3 className="text-xl font-headline font-bold mb-8">Booking Details</h3>
              <div className="space-y-5">
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Service</span>
                  <span className="text-sm font-semibold text-right max-w-[140px]">{serviceParam}</span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Companion</span>
                  <span className="text-sm font-semibold">{petName}</span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Date</span>
                  <span className="text-sm font-semibold">{formattedDate}</span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Time</span>
                  <span className="text-sm font-semibold">{time}</span>
                </div>
              </div>
              <div className="mt-6 pt-6 border-t border-outline-variant/20 space-y-3">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Price</p>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-on-surface-variant">Service</span>
                  <span className="text-sm font-semibold">{priceParam || "—"}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-on-surface-variant">Espial Fee</span>
                  <span className="text-sm font-semibold">Included</span>
                </div>
                {isAnnual && (
                  <div className="flex justify-between items-center text-tertiary">
                    <span className="text-sm font-semibold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>sell</span>
                      Annual member ({(annualDiscountBps / 100).toFixed(0)}% off)
                    </span>
                    <span className="text-sm font-semibold">−₱{pesos(discountCentavos)}</span>
                  </div>
                )}
                <div className="pt-4 border-t border-outline-variant/20 flex justify-between items-center text-primary">
                  <span className="text-sm font-bold uppercase tracking-widest">Total</span>
                  <span className="text-2xl font-headline font-extrabold">
                    {isAnnual ? `₱${pesos(finalCentavos)}` : (priceParam || "—")}
                  </span>
                </div>
                <p className="text-[10px] text-on-surface-variant/60 italic text-right">*Finalize payment on the next step</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-5 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
              <span className="material-symbols-outlined text-primary text-3xl flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
              <div>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface">Protected by Espial</p>
                <p className="text-[10px] text-on-surface-variant mt-0.5 leading-relaxed">Your booking is covered by our care guarantee and secure handling policy.</p>
              </div>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default function ScheduleConfirmPage() {
  return (
    <Suspense>
      <ConfirmContent />
    </Suspense>
  );
}
