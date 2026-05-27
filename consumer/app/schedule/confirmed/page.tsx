"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useRequireAuth } from "@/lib/useRequireAuth";

function buildGoogleCalendarUrl(params: {
  title: string;
  date: string;
  time: string;
  location: string;
  details: string;
}): string {
  const [timePart, meridiem] = params.time.trim().split(" ");
  let [h, m] = timePart.split(":").map(Number);
  if (meridiem?.toUpperCase() === "PM" && h !== 12) h += 12;
  if (meridiem?.toUpperCase() === "AM" && h === 12) h = 0;

  const startDate = params.date.replace(/-/g, "");
  const startTime = `${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
  let endH = h + 1;
  let endM = m + 30;
  if (endM >= 60) { endH += 1; endM -= 60; }
  const endTime = `${String(endH).padStart(2, "0")}${String(endM).padStart(2, "0")}00`;

  const start = `${startDate}T${startTime}`;
  const end = `${startDate}T${endTime}`;

  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", params.title);
  url.searchParams.set("dates", `${start}/${end}`);
  url.searchParams.set("location", params.location);
  url.searchParams.set("details", params.details);
  return url.toString();
}

function ConfirmedContent() {
  useRequireAuth();
  const params = useSearchParams();
  const pet = params.get("petName") || params.get("pet") || "your companion";
  const service = params.get("service") ?? "";
  const rawPrice = params.get("price") ?? "";
  const date = params.get("date") ?? "—";
  const time = params.get("time") ?? "";
  const shop = params.get("shop") ?? "";
  const refNumber = params.get("refNumber") ?? "";
  const paymentStatus = params.get("payment") ?? "";
  const price = rawPrice.startsWith("₱") ? rawPrice : `₱${rawPrice}`;
  const dateTime = time ? `${date} · ${time}` : date;

  const calendarUrl = date !== "—" && time
    ? buildGoogleCalendarUrl({
        title: `${service || "Pet Session"} — ${shop || "Espial"}`,
        date,
        time,
        location: shop,
        details: `Espial booking for ${pet}. Reference: ${refNumber || "—"}`,
      })
    : null;

  const isReservationSuccess = paymentStatus === "reservation_success";
  const isPaymentCancelled = paymentStatus === "cancelled" || paymentStatus === "failed";

  if (typeof window !== "undefined" && paymentStatus === "reservation_success") {
    sessionStorage.removeItem("espial_cash_return_url");
  }

  return (
    <>
      <Header />

      <main className="pt-24">
        <section className="pt-20 pb-24 px-6 md:px-12 max-w-screen-2xl mx-auto text-center">
          <div className="flex justify-center mb-8">
            <div className={`w-24 h-24 rounded-full flex items-center justify-center shadow-xl ${
              isPaymentCancelled
                ? "bg-error/20 shadow-error/20"
                : "bg-tertiary-container shadow-tertiary-container/40"
            } animate-pulse`}>
              <span
                className={`material-symbols-outlined text-5xl ${
                  isPaymentCancelled ? "text-error" : "text-on-tertiary-container"
                }`}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {isPaymentCancelled ? "cancel" : "check_circle"}
              </span>
            </div>
          </div>

          <span className={`inline-block px-5 py-2 rounded-full font-label text-xs font-bold uppercase tracking-widest mb-8 ${
            isPaymentCancelled
              ? "bg-error/10 text-error"
              : isReservationSuccess
              ? "bg-secondary-container text-on-secondary-container"
              : "bg-tertiary-container text-on-tertiary-container"
          }`}>
            {isPaymentCancelled
              ? "Payment Cancelled"
              : isReservationSuccess
              ? "Reservation Fee Paid — Booking Confirmed"
              : "Booking Confirmed"}
          </span>

          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight mb-4"
            dangerouslySetInnerHTML={{
              __html: isPaymentCancelled
                ? "Payment was <span class=\"text-error italic\">Cancelled.</span>"
                : "Your Sanctuary <span class=\"text-primary italic\">Awaits.</span>"
            }}
          />

          {isPaymentCancelled ? (
            <div className="max-w-lg mx-auto">
              <p className="text-on-surface-variant text-lg mt-4 mb-2 font-light">
                The reservation fee payment was not completed.
              </p>
              <p className="text-sm text-on-surface-variant font-light">
                Your booking has been created but is not yet confirmed. Please complete the reservation fee payment to secure your slot.
              </p>
              <Link
                href="/bookings"
                className="inline-block mt-6 bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold uppercase tracking-wide active:scale-95 transition-all shadow-lg shadow-primary/20"
              >
                View My Bookings
              </Link>
            </div>
          ) : (
            <>
              <p className="text-on-surface-variant text-lg mt-4 mb-2 font-light">
                {pet}&apos;s {service ? `${service} session` : "session"} has been secured.
              </p>
              {isReservationSuccess && (
                <p className="text-sm text-on-surface-variant font-light mt-1">
                  ✓ Reservation fee (₱100) paid. Pay the remaining {price} at the sanctuary on your appointment day.
                </p>
              )}
            </>
          )}

          {refNumber && (
            <p className="font-label font-bold tracking-widest text-primary text-sm uppercase mb-12">
              Ref #{refNumber}
            </p>
          )}

          {!isPaymentCancelled && (
            <div className="max-w-lg mx-auto bg-surface-container-lowest border border-outline-variant/10 rounded-xl p-8 text-left mb-16 shadow-[0_8px_32px_rgba(48,51,48,0.06)]">
              <h3 className="font-headline font-bold text-on-surface text-center mb-6 text-lg">
                Booking Summary
              </h3>
              <div className="space-y-0">
                <div className="flex justify-between items-center border-b border-outline-variant/10 py-4">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Sanctuary</span>
                  <span className="text-sm font-semibold text-right">{shop}</span>
                </div>
                <div className="flex justify-between items-center border-b border-outline-variant/10 py-4">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Service</span>
                  <span className="text-sm font-semibold text-right max-w-[200px]">{service}</span>
                </div>
                <div className="flex justify-between items-center border-b border-outline-variant/10 py-4">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Companion</span>
                  <span className="text-sm font-semibold">{pet}</span>
                </div>
                <div className="flex justify-between items-center border-b border-outline-variant/10 py-4">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Date &amp; Time</span>
                  <span className="text-sm font-semibold">{dateTime}</span>
                </div>
                <div className="flex justify-between items-center pt-4">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Total</span>
                  <span className="text-xl font-headline font-extrabold text-primary">{price}</span>
                </div>
              </div>
              {isReservationSuccess && (
                <div className="mt-4 pt-4 border-t border-dashed border-outline-variant/20 space-y-1">
                  <div className="flex justify-between items-center text-xs text-on-surface-variant">
                    <span>✓ Reservation fee paid</span>
                    <span className="font-semibold text-tertiary">₱100</span>
                  </div>
                  <div className="flex justify-between items-center text-xs text-on-surface-variant">
                    <span>Pay at sanctuary</span>
                    <span className="font-semibold">{price}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {!isPaymentCancelled && (
            <div className="flex flex-row flex-wrap gap-4 justify-center">
              {calendarUrl ? (
                <a
                  href={calendarUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-2 border-primary text-primary px-10 py-4 rounded-full font-label font-bold uppercase tracking-wide active:scale-95 transition-all inline-flex items-center gap-3 hover:bg-primary/5"
                >
                  <span className="material-symbols-outlined text-base">calendar_add_on</span>
                  Add to Calendar
                </a>
              ) : (
                <button
                  disabled
                  className="border-2 border-outline-variant/30 text-on-surface-variant/50 px-10 py-4 rounded-full font-label font-bold uppercase tracking-wide inline-flex items-center gap-3 cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-base">calendar_add_on</span>
                  Add to Calendar
                </button>
              )}
              <Link
                href="/profile"
                className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold uppercase tracking-wide active:scale-95 transition-all shadow-lg shadow-primary/20 inline-flex items-center gap-3"
              >
                <span className="material-symbols-outlined text-base">person</span>
                View My Bookings
              </Link>
            </div>
          )}
        </section>

        {!isPaymentCancelled && (
          <section className="bg-surface-container-low py-24">
            <div className="px-6 md:px-12 max-w-screen-2xl mx-auto">
              <div className="text-center mb-16">
                <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-4">
                  For the Discerning Owner
                </span>
                <h2 className="text-4xl font-headline font-bold tracking-tight text-on-surface">
                  While You Wait
                </h2>
                <p className="text-on-surface-variant mt-3 max-w-md mx-auto font-light">
                  Curated guidance to make {pet}&apos;s sanctuary experience truly exceptional.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-surface-container-lowest rounded-xl p-8 border border-outline-variant/10 space-y-5">
                  <div className="w-12 h-12 rounded-full bg-primary-container/20 flex items-center justify-center">
                    <span className="material-symbols-outlined text-primary text-xl">spa</span>
                  </div>
                  <div>
                    <span className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Preparation</span>
                    <h3 className="text-xl font-headline font-bold text-on-surface mt-1">Pre-Visit Grooming Tips</h3>
                  </div>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    Give {pet} a light brush-out the evening before to remove surface tangles — this
                    helps your groomer achieve a flawless finish without added stress. Avoid bathing
                    at home 48 hours prior so the coat&apos;s natural oils remain intact for the sanctuary
                    treatment.
                  </p>
                  <div className="pt-2 border-t border-outline-variant/10">
                    <p className="text-xs text-on-surface-variant/70 italic">&ldquo;A well-prepared coat is a groomer&apos;s greatest canvas.&rdquo;</p>
                  </div>
                </div>

                <div className="bg-surface-container-lowest rounded-xl p-8 border border-outline-variant/10 space-y-5">
                  <div className="w-12 h-12 rounded-full bg-secondary-container/40 flex items-center justify-center">
                    <span className="material-symbols-outlined text-secondary text-xl">backpack</span>
                  </div>
                  <div>
                    <span className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Arrival Guide</span>
                    <h3 className="text-xl font-headline font-bold text-on-surface mt-1">What to Bring</h3>
                  </div>
                  <ul className="text-sm text-on-surface-variant leading-relaxed space-y-3">
                    <li className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">check_small</span>
                      A favourite toy or comfort item to ease settling in
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">check_small</span>
                      Any veterinary notes on skin sensitivities or allergies
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">check_small</span>
                      Your booking reference:{" "}
                      {refNumber && <strong className="text-on-surface font-bold">Ref #{refNumber}</strong>}
                    </li>
                    <li className="flex items-start gap-2">
                      <span className="material-symbols-outlined text-primary text-base mt-0.5 flex-shrink-0">check_small</span>
                      Arrive 10 minutes early to allow calm acclimatisation
                    </li>
                  </ul>
                </div>

                <div className="bg-surface-container-lowest rounded-xl p-8 border border-outline-variant/10 space-y-5">
                  <div className="w-12 h-12 rounded-full bg-tertiary-container/40 flex items-center justify-center">
                    <span className="material-symbols-outlined text-tertiary text-xl">person_celebrate</span>
                  </div>
                  <div>
                    <span className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Your Team</span>
                    <h3 className="text-xl font-headline font-bold text-on-surface mt-1">Meet Your Groomer</h3>
                  </div>
                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {shop ? `${shop}'s` : "Your"} grooming team brings breed-specific expertise and a calm, intuitive approach to every session.
                  </p>
                  <div className="flex items-center gap-3 pt-3 border-t border-outline-variant/10">
                    <div className="w-8 h-8 rounded-full bg-primary-container/30 flex items-center justify-center flex-shrink-0">
                      <span className="material-symbols-outlined text-primary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>verified_user</span>
                    </div>
                    <p className="text-xs text-on-surface-variant">Espial-verified sanctuary · Editorial standard care</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}

export default function ConfirmedPage() {
  return (
    <Suspense>
      <ConfirmedContent />
    </Suspense>
  );
}
