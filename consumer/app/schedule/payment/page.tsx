"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";
import PaymentMethodSelector from "@/components/PaymentMethodSelector";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { api, getStoredUser } from "@/lib/api";

function parsePesosToCentavos(s: string): number {
  const digits = s.replace(/[^\d.]/g, "");
  if (!digits) return 0;
  const value = parseFloat(digits);
  return Number.isFinite(value) ? Math.round(value * 100) : 0;
}
function pesos(centavos: number) {
  return (centavos / 100).toLocaleString("en-PH", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function to24h(time12: string): string {
  const [timePart, meridiem] = time12.trim().split(" ");
  if (!meridiem) return timePart; // already 24h
  const [h, m] = timePart.split(":").map(Number);
  const hour24 = meridiem.toUpperCase() === "PM" && h !== 12 ? h + 12 : meridiem.toUpperCase() === "AM" && h === 12 ? 0 : h;
  return `${String(hour24).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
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

const RESERVATION_FEE_CENTAVOS = 10000; // ₱100

function PaymentContent() {
  useRequireAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [paymentMethod, setPaymentMethod] = useState<"gcash" | "maya" | "card" | "cash">("gcash");
  const [reservationMethod, setReservationMethod] = useState<"gcash" | "maya">("gcash");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const petName = searchParams.get("petName") || "";
  const petSpecies = searchParams.get("petSpecies") || "";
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
  const guestName = searchParams.get("guestName") || "";
  const guestEmail = searchParams.get("guestEmail") || "";
  const notes = searchParams.get("notes") || "";
  const sharesCareRecords = searchParams.get("sharesCareRecords") === "1";

  // Parse pets from petData (multi-pet) fallback to single-pet params
  const parsedPets = parsePetData(petDataParam);
  const isMultiPet = !!petIdsParam && petIdsParam.includes(",");
  const pets: SelectedPet[] = isMultiPet && parsedPets
    ? parsedPets
    : (petId ? [{ id: petId, name: petName, species: petSpecies, breed: petBreed, imageUrl: petImage }] : []);
  const petCount = pets.length;
  const primaryPetName = pets[0]?.name ?? petName;

  // Annual-plan members see the discount applied client-side before booking.
  // (The server re-applies it authoritatively — the UI here is just preview.)
  const storedUser = getStoredUser<{ plan?: "flexible" | "annual" | null }>();
  const [annualDiscountBps, setAnnualDiscountBps] = useState(0);
  useEffect(() => {
    if (storedUser?.plan !== "annual") return;
    api.get<{ annualDiscountBps: number }>("/pricing")
      .then((p) => setAnnualDiscountBps(p.annualDiscountBps ?? 0))
      .catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const grossCentavos = parsePesosToCentavos(priceParam);
  const isAnnual = storedUser?.plan === "annual" && annualDiscountBps > 0 && grossCentavos > 0;
  const discountCentavos = isAnnual ? Math.round((grossCentavos * annualDiscountBps) / 10000) : 0;
  const finalCentavos = Math.max(0, grossCentavos - discountCentavos);

  const dateObj = dateStr ? new Date(dateStr + "T00:00:00") : null;
  const formattedDate = dateObj
    ? dateObj.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })
    : "—";

  // Rebuild all params for the back link to confirm page
  const confirmParams = new URLSearchParams({
    petId, petName, petSpecies, petBreed, petImage,
    ...(petIdsParam ? { petIds: petIdsParam } : {}),
    ...(petDataParam ? { petData: petDataParam } : {}),
    date: dateStr, time, service: serviceParam, serviceId,
    ...(serviceIdsParam ? { serviceIds: serviceIdsParam } : {}),
    price: priceParam, shop: shopParam, shopName, shopAddress,
    ...(durationParam ? { duration: durationParam } : {}),
    guestName, guestEmail, notes,
    sharesCareRecords: sharesCareRecords ? "1" : "0",
  }).toString();

  async function handleComplete() {
    const hasService = serviceIdsParam || serviceId;
    if ((!petId && !petIdsParam) || !hasService || !dateStr || !time || !shopParam) {
      setError("Missing booking details. Please go back and try again.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const servicePayload = serviceIdsParam
      ? { serviceIds: serviceIdsParam.split(",") }
      : { serviceId };
    try {
      if (isMultiPet) {
        // Batch booking for multiple pets — uses existing flow
        // Note: Cash on Arrival for batch bookings follows the standard flow
        // since reservation fee per-booking is handled server-side
        const result = await api.post<{ bookings: Array<{ booking: { refNumber: string } }>, refNumbers: string[] }>("/bookings/batch", {
          shopSlug: shopParam,
          petIds: petIdsParam.split(","),
          serviceIds: serviceIdsParam ? serviceIdsParam.split(",") : [serviceId],
          date: dateStr,
          time: to24h(time),
          paymentMethod,
          notes: notes || undefined,
          sharesCareRecords,
        });

        router.push("/bookings");
      } else if (paymentMethod === "cash") {
        // === CASH ON ARRIVAL WITH RESERVATION FEE FLOW ===
        // Step 1: Create the booking (pending status)
        const result = await api.post<{ booking: { id: string; _id: string; refNumber: string } }>("/bookings", {
          shopSlug: shopParam,
          ...servicePayload,
          petId,
          date: dateStr,
          time: to24h(time),
          paymentMethod,
          notes: notes || undefined,
          sharesCareRecords,
        });

        const bookingId = result?.booking?.id || result?.booking?._id || "";
        const refNumber = result?.booking?.refNumber ?? "";

        // Step 2: Call reservation fee payment endpoint
        const reservationResult = await api.post<{ redirectUrl: string }>("/payments/reservation", {
          bookingId,
          method: reservationMethod,
        });

        // Step 3: Redirect to PayMongo checkout
        if (reservationResult?.redirectUrl) {
          // Build the confirmed URL params for when PayMongo redirects back
          const confirmedParams = new URLSearchParams({
            petName,
            service: serviceParam,
            price: priceParam,
            shop: shopName || shopParam,
            date: dateStr,
            time,
            refNumber,
            payment: "reservation_success",
          }).toString();
          
          // Store the confirmed URL in sessionStorage so we can redirect after payment
          if (typeof window !== "undefined") {
            sessionStorage.setItem("espial_cash_return_url", `/schedule/confirmed?${confirmedParams}`);
          }
          
          // Redirect to PayMongo
          window.location.href = reservationResult.redirectUrl;
        } else {
          throw new Error("No payment redirect URL received. Please try again.");
        }
      } else {
        // Standard online payment flow (gcash, maya, card)
        const result = await api.post<{ booking: { refNumber: string } }>("/bookings", {
          shopSlug: shopParam,
          ...servicePayload,
          petId,
          date: dateStr,
          time: to24h(time),
          paymentMethod,
          notes: notes || undefined,
          sharesCareRecords,
        });

        const refNumber = result?.booking?.refNumber ?? "";

        const confirmedParams = new URLSearchParams({
          petName,
          service: serviceParam,
          price: priceParam,
          shop: shopName || shopParam,
          date: dateStr,
          time,
          refNumber,
        }).toString();

        router.push(`/schedule/confirmed?${confirmedParams}`);
      }
    } catch (err: any) {
      setError((err as any)?.message ?? "Something went wrong. Please try again.");
      setSubmitting(false);
    }
  }

  // If the error indicates the slot was taken, build a back-link that returns the user
  // to the time-picker with all the prior context preserved, so they can pick another time.
  const slotTaken = !!error && /slot|already taken|just taken/i.test(error);
  const rescheduleParams = new URLSearchParams({
    petId, petName, petSpecies, petBreed, petImage,
    ...(petIdsParam ? { petIds: petIdsParam } : {}),
    ...(petDataParam ? { petData: petDataParam } : {}),
    date: dateStr, service: serviceParam, serviceId,
    ...(serviceIdsParam ? { serviceIds: serviceIdsParam } : {}),
    price: priceParam, shop: shopParam, shopName, shopAddress,
    ...(durationParam ? { duration: durationParam } : {}),
  }).toString();

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-2xl mx-auto">
        <header className="mb-16">
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Almost <span className="text-primary italic">Done.</span>
          </h1>
          <p className="text-on-surface-variant text-lg md:text-xl mt-4 max-w-2xl font-light">
            {petCount > 1
              ? `One final step. Choose how you&apos;d like to secure ${petCount} bookings.`
              : `One final step. Choose how you&apos;d like to secure ${primaryPetName}&apos;s booking.`}
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Stepper */}
          <aside className="lg:col-span-3 sticky top-40">
            <div className="space-y-12">
              {[
                { n: "01", label: "Select Companion", done: true },
                { n: "02", label: "Book Session", done: true },
                { n: "03", label: "Confirm Care", done: true },
              ].map(({ n, label }) => (
                <div key={n} className="flex items-center gap-6">
                  <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container font-bold shadow-sm ring-4 ring-surface">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "FILL 1" }}>check</span>
                  </div>
                  <div>
                    <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step {n}</p>
                    <h3 className="text-on-surface font-semibold">{label}</h3>
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-6">
                <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold shadow-xl ring-4 ring-surface animate-pulse">04</div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 04</p>
                  <h3 className="text-on-surface font-semibold">Secure Payment</h3>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Content */}
          <section className="lg:col-span-6 space-y-10">
            {/* Payment Method */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">Choose Payment Method</p>
              <PaymentMethodSelector value={paymentMethod} onChange={setPaymentMethod} price={priceParam} />
            </div>

            {/* Cash on Arrival — Reservation Fee Section */}
            {paymentMethod === "cash" && !isMultiPet && (
              <div className="bg-surface-container-low p-8 rounded-xl">
                <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary mb-6">Reservation Fee — Step 1 of 2</p>
                
                <div className="space-y-6">
                  {/* Two-step visual */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-primary/5 border border-primary/20 rounded-xl p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                          <span className="material-symbols-outlined text-on-primary text-sm">payments</span>
                        </div>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-primary">Step 1</p>
                          <p className="text-sm font-bold text-on-surface">Pay ₱{pesos(RESERVATION_FEE_CENTAVOS)} Reservation Fee</p>
                        </div>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        A non-refundable ₱{pesos(RESERVATION_FEE_CENTAVOS)} reservation fee is required to secure your slot. Choose your payment method below.
                      </p>
                    </div>
                    <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-8 h-8 rounded-full bg-tertiary-container/50 flex items-center justify-center">
                          <span className="material-symbols-outlined text-tertiary text-sm">storefront</span>
                        </div>
                        <div>
                          <p className="text-xs font-label font-bold uppercase tracking-widest text-tertiary">Step 2</p>
                          <p className="text-sm font-bold text-on-surface">Pay at Sanctuary</p>
                        </div>
                      </div>
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        Pay the remaining <span className="font-semibold text-on-surface">{priceParam || "balance"}</span> at the sanctuary on your appointment day.
                      </p>
                    </div>
                  </div>

                  {/* Reservation payment method selector */}
                  <div>
                    <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">
                      How would you like to pay the ₱{pesos(RESERVATION_FEE_CENTAVOS)} reservation fee?
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: "gcash" as const, icon: "payments", label: "GCash" },
                        { id: "maya" as const, icon: "account_balance_wallet", label: "Maya" },
                      ].map((method) => (
                        <button
                          key={method.id}
                          onClick={() => setReservationMethod(method.id)}
                          className={`bg-surface-container-lowest border-2 rounded-xl p-4 cursor-pointer transition-all active:scale-95 text-left ${
                            reservationMethod === method.id
                              ? "border-primary ring-2 ring-primary/20"
                              : "border-outline-variant/20 hover:border-primary/40"
                          }`}
                        >
                          <span
                            className={`material-symbols-outlined text-2xl mb-1 block ${
                              reservationMethod === method.id ? "text-primary" : "text-on-surface-variant"
                            }`}
                            style={{ fontVariationSettings: reservationMethod === method.id ? "FILL 1" : "FILL 0" }}
                          >
                            {method.icon}
                          </span>
                          <p
                            className={`font-label font-bold text-sm ${
                              reservationMethod === method.id ? "text-on-surface" : "text-on-surface-variant"
                            }`}
                          >
                            {method.label}
                          </p>
                          <p className="text-xs text-on-surface-variant mt-0.5">
                            Pay ₱{pesos(RESERVATION_FEE_CENTAVOS)} via {method.label}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Security Badges */}
            <div className="flex flex-wrap gap-3">
              {[
                { icon: "lock", label: "256-bit Encrypted" },
                { icon: "verified_user", label: "Espial Guarantee" },
                { icon: "shield", label: "PCI-DSS Compliant" },
              ].map(({ icon, label }) => (
                <div key={label} className="flex items-center gap-2 bg-surface-container-lowest rounded-full px-4 py-2 border border-outline-variant/10">
                  <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "FILL 1" }}>{icon}</span>
                  <span className="text-xs font-label font-bold text-on-surface">{label}</span>
                </div>
              ))}
            </div>

            {/* Bottom Row */}
            {error && (
              <div className="bg-error/10 text-error rounded-xl px-5 py-4 flex items-start gap-3">
                <span className="material-symbols-outlined text-base mt-0.5 flex-shrink-0">error</span>
                <div className="flex-1 min-w-0 space-y-2">
                  <p className="text-sm font-label font-bold">{error}</p>
                  {slotTaken && (
                    <Link
                      href={`/schedule?${rescheduleParams}`}
                      className="inline-flex items-center gap-1.5 text-xs font-label font-bold underline hover:no-underline"
                    >
                      <span className="material-symbols-outlined text-sm">event_repeat</span>
                      Pick another time
                    </Link>
                  )}
                </div>
              </div>
            )}
            <div className="flex justify-between items-center pt-8 border-t border-outline-variant/10">
              <Link href={`/schedule/confirm?${confirmParams}`} className="flex items-center gap-2 text-on-surface-variant font-label text-sm uppercase tracking-widest hover:text-on-surface transition-colors active:scale-95">
                <span className="material-symbols-outlined text-sm">arrow_back</span>
                Back to Confirm
              </Link>
              <button
                onClick={handleComplete}
                disabled={submitting}
                className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-12 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {submitting && <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>}
                {submitting
                  ? "Processing…"
                  : paymentMethod === "cash" && !isMultiPet
                    ? `Pay Reservation Fee (₱${pesos(RESERVATION_FEE_CENTAVOS)})`
                    : "Complete Booking"}
              </button>
            </div>
          </section>

          {/* Sidebar */}
          <aside className="lg:col-span-3 space-y-6 sticky top-40">
            <div className="bg-surface-container-highest/30 backdrop-blur-md p-8 rounded-xl border border-outline-variant/10">
              <h3 className="text-xl font-headline font-bold mb-8">Booking Details</h3>
              <div className="space-y-5">
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Service</span>
                  <span className="text-sm font-semibold text-right max-w-[140px]">{serviceParam}</span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Companion{petCount > 1 ? "s" : ""}</span>
                  <span className="text-sm font-semibold text-right max-w-[140px]">
                    {petCount > 1
                      ? `${primaryPetName} & ${petCount - 1} more`
                      : primaryPetName}
                  </span>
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
              {petCount > 1 && pets.length > 0 && (
                <div className="mt-4 pt-4 border-t border-outline-variant/20">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">All Companions</p>
                  <div className="space-y-2">
                    {pets.map((p) => (
                      <div key={p.id} className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt={p.name} className="w-8 h-8 rounded-full object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0">
                            <span className="material-symbols-outlined text-on-surface-variant text-sm" style={{ fontVariationSettings: "FILL 1" }}>pets</span>
                          </div>
                        )}
                        <span className="text-sm font-semibold text-on-surface">{p.name}</span>
                        <span className="text-xs text-on-surface-variant ml-auto">{p.breed || p.species}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-6 pt-6 border-t border-outline-variant/20 space-y-3">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">Price</p>
                <div className="flex justify-between items-center"><span className="text-sm text-on-surface-variant">Service</span><span className="text-sm font-semibold">{priceParam || "—"}</span></div>
                <div className="flex justify-between items-center"><span className="text-sm text-on-surface-variant">Espial Fee</span><span className="text-sm font-semibold">Included</span></div>
                {isAnnual && (
                  <div className="flex justify-between items-center text-tertiary">
                    <span className="text-sm font-semibold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "FILL 1" }}>sell</span>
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
                {paymentMethod === "cash" && !isMultiPet && (
                  <div className="mt-2 pt-3 border-t border-dashed border-outline-variant/20 space-y-2">
                    <div className="flex justify-between items-center text-xs text-on-surface-variant">
                      <span>Reservation Fee (non-refundable)</span>
                      <span className="font-semibold text-primary">₱{pesos(RESERVATION_FEE_CENTAVOS)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-on-surface-variant">
                      <span>Pay at Sanctuary</span>
                      <span className="font-semibold">{priceParam || "—"}</span>
                    </div>
                  </div>
                )}
                <p className="text-[10px] text-on-surface-variant/60 italic text-right">*Charged upon reservation confirmation</p>
              </div>
            </div>
            <div className="flex items-center gap-4 p-5 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
              <span className="material-symbols-outlined text-primary text-3xl flex-shrink-0" style={{ fontVariationSettings: "FILL 1" }}>verified_user</span>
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

export default function SchedulePaymentPage() {
  return (
    <Suspense>
      <PaymentContent />
    </Suspense>
  );
}
