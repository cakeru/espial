"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PaymentMethodSelector from "@/components/PaymentMethodSelector";
import { api } from "@/lib/api";
import { getToken } from "@/lib/api";

type Pet = { id: string; name: string; species: string; breed: string; imageUrl: string };

const PLAN_LABELS: Record<string, string> = {
  flexible: "Flexible Plan — Pay Per Appointment",
  annual: "Annual Plan — Pay in Advance for a Year",
};

type Pricing = {
  flexibleFeeCentavos: number;
  annualPriceCentavos: number;
  annualDiscountBps: number;
};

function pesos(centavos: number) {
  return (centavos / 100).toLocaleString("en-PH");
}

export default function SubscriptionsPage() {
  const [activePlan, setActivePlan] = useState<"flexible" | "annual" | null>(null);
  const [pendingPlan, setPendingPlan] = useState<"flexible" | "annual" | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"gcash" | "maya" | "card" | "cash">("gcash");
  const [firstPet, setFirstPet] = useState<Pet | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [pricing, setPricing] = useState<Pricing | null>(null);

  useEffect(() => {
    // Pricing is public — fetch unconditionally so guests visiting the page see real numbers.
    api.get<Pricing>("/pricing").then(setPricing).catch(() => {});

    if (!getToken()) return;
    api.get<{ pets: Pet[] }>("/pets").then(({ pets }) => { if (pets?.length) setFirstPet(pets[0]); }).catch(() => {});
    // Read current plan only — management lives on /subscription. The marketing page just needs
    // to know which plan card to show as "Current Plan".
    api.get<{ subscription: any | null }>("/subscriptions")
      .then(({ subscription }) => {
        const active = subscription && subscription.status === "active" ? subscription : null;
        if (active?.plan) {
          setActivePlan(active.plan as "flexible" | "annual");
        } else {
          const stored = localStorage.getItem("espial_plan") as "flexible" | "annual" | null;
          setActivePlan(stored ?? null);
        }
      })
      .catch(() => {
        const stored = localStorage.getItem("espial_plan") as "flexible" | "annual" | null;
        setActivePlan(stored ?? null);
      });
  }, []);

  async function confirmPlan() {
    if (!pendingPlan) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      await api.post("/subscriptions", { plan: pendingPlan });
      setActivePlan(pendingPlan);
      localStorage.setItem("espial_plan", pendingPlan);
      setPendingPlan(null);
    } catch (err: any) {
      setConfirmError((err as any)?.message ?? "Failed to save subscription. Please try again.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-2xl mx-auto">
        {/* Editorial Header */}
        <header className="mb-20">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            Membership Plans
          </span>
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Grooming, <span className="text-primary italic">On Autopilot.</span>
          </h1>
          <p className="text-on-surface-variant text-lg md:text-xl mt-4 max-w-2xl font-light leading-relaxed">
            Espial helps you manage recurring grooming schedules with timely reminders. Choose how you'd
            like to pay — per visit or upfront for the year.
          </p>
          <p className="text-sm text-on-surface-variant/60 mt-3 max-w-xl italic">
            Grooming fees are paid directly to your chosen salon. Your Espial plan covers
            recurring schedule management, smart records, and platform benefits only.
          </p>
        </header>

        {/* Plan Cards */}
        <section className="mb-24">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl">
            {/* Flexible Plan */}
            <div className={`bg-surface-container-lowest border rounded-2xl p-8 flex flex-col hover:-translate-y-1 transition-all duration-300 ${activePlan === "flexible" ? "border-primary/30 ring-2 ring-primary/20" : "border-outline-variant/10 hover:border-primary/30"}`}>
              <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-2">
                Flexible Plan
              </p>
              <h2 className="text-3xl font-headline font-extrabold text-on-surface tracking-tight mb-3">
                Pay Per
                <br />
                Appointment
              </h2>
              <div className="mb-6">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-headline font-extrabold text-on-surface">
                    {pricing
                      ? pricing.flexibleFeeCentavos === 0 ? "Free" : `₱${pesos(pricing.flexibleFeeCentavos)}`
                      : <span className="inline-block w-20 h-9 bg-surface-container-low rounded animate-pulse align-middle" />}
                  </span>
                  {pricing && pricing.flexibleFeeCentavos > 0 && (
                    <span className="text-sm text-on-surface-variant">per visit</span>
                  )}
                </div>
                <p className="text-xs text-on-surface-variant mt-1">No platform fee for the Flexible tier.</p>
              </div>
              <p className="text-sm text-on-surface-variant leading-relaxed mb-8">
                Schedule reminders, charged only when confirmed. Perfect if your calendar is anything
                but predictable.
              </p>

              <div className="space-y-6 flex-1">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      calendar_month
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-surface">
                      Schedule reminders, 1 week in advance
                    </p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">
                      Espial notifies you and your salon when it's time for your next appointment — you confirm with one tap.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      credit_card
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-surface">Charged only when confirmed</p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">
                      No upfront payment. Billed only when your next appointment is scheduled and
                      confirmed.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      refresh
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-surface">Skip or reschedule anytime</p>
                    <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">
                      Plans change. Modify or skip without hassle — no penalties, no questions.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-5 bg-surface-container-low rounded-xl">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                  Who Loves Flexible
                </p>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2 text-xs text-on-surface-variant">
                    <span
                      className="material-symbols-outlined text-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    Pet owners who want schedule reminders with pay-per-visit
                  </li>
                  <li className="flex items-start gap-2 text-xs text-on-surface-variant">
                    <span
                      className="material-symbols-outlined text-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    New to Espial or trying different cadences
                  </li>
                  <li className="flex items-start gap-2 text-xs text-on-surface-variant">
                    <span
                      className="material-symbols-outlined text-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    Varied schedules or travel often
                  </li>
                </ul>
              </div>

              {activePlan === "flexible" ? (
                <div className="mt-6 py-4 rounded-full bg-tertiary-container text-on-tertiary-container font-label font-bold tracking-wide uppercase text-center flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  Current Plan
                </div>
              ) : activePlan ? (
                <Link
                  href="/subscription"
                  className="mt-6 block w-full text-center border-2 border-primary/30 text-primary py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all hover:bg-primary/5"
                >
                  Manage Subscription →
                </Link>
              ) : (
                <button
                  onClick={() => setPendingPlan("flexible")}
                  className="mt-6 block w-full text-center bg-gradient-to-r from-primary to-primary-dim text-on-primary py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20"
                >
                  Start Flexible
                </button>
              )}
            </div>

            {/* Annual Plan */}
            <div className={`bg-primary text-on-primary rounded-2xl p-8 flex flex-col shadow-2xl shadow-primary/30 hover:-translate-y-1 transition-all duration-300 relative ${activePlan === "annual" ? "ring-2 ring-primary-dim" : ""}`}>
              <div className="absolute top-6 right-6">
                <span className="inline-block px-3 py-1 rounded-full bg-on-primary/20 text-on-primary font-label text-xs font-bold uppercase tracking-widest">
                  Best Value
                </span>
              </div>
              <p className="text-xs font-label font-bold uppercase tracking-widest text-on-primary/60 mb-2">
                Annual Plan
              </p>
              <h2 className="text-3xl font-headline font-extrabold text-on-primary tracking-tight mb-3">
                Pay in Advance
                <br />
                for a Year
              </h2>
              <div className="mb-6">
                <div className="flex items-baseline gap-2">
                  <span className="text-4xl font-headline font-extrabold text-on-primary">
                    {pricing
                      ? `₱${pesos(pricing.annualPriceCentavos)}`
                      : <span className="inline-block w-28 h-9 bg-on-primary/15 rounded animate-pulse align-middle" />}
                  </span>
                  <span className="text-sm text-on-primary/70">per year</span>
                </div>
                {pricing && (
                  <p className="text-xs text-on-primary/70 mt-1">
                    ≈ ₱{pesos(Math.round(pricing.annualPriceCentavos / 12))} / month — billed once upfront.
                  </p>
                )}
              </div>
              <p className="text-sm text-on-primary/70 leading-relaxed mb-8">
                Lock in your rate, set your cadence once, and let Espial keep you on track with schedule reminders all year.
              </p>

              <div className="space-y-6 flex-1">
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-on-primary/15 flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-on-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      sell
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-primary">
                      {pricing ? `${(pricing.annualDiscountBps / 100).toFixed(0)}% off every grooming session` : "Member discount on every grooming session"}
                    </p>
                    <p className="text-xs text-on-primary/70 leading-relaxed mt-0.5">
                      Annual members save on every booking — the discount is applied automatically at checkout.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-on-primary/15 flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-on-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      lock
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-primary">Price locked for 12 months</p>
                    <p className="text-xs text-on-primary/70 leading-relaxed mt-0.5">
                      Enjoy the same rates all year. No seasonal or surge increases — ever.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-on-primary/15 flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-on-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      shield
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-primary">
                      Partial refunds for unused appointments
                    </p>
                    <p className="text-xs text-on-primary/70 leading-relaxed mt-0.5">
                      Life happens. Unused prepaid bookings may qualify for partial refunds based on platform policy.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-full bg-on-primary/15 flex items-center justify-center flex-shrink-0">
                    <span
                      className="material-symbols-outlined text-on-primary text-base"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      calendar_month
                    </span>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-on-primary">
                      Schedule reminders all year
                    </p>
                    <p className="text-xs text-on-primary/70 leading-relaxed mt-0.5">
                      Set your frequency once and we'll remind you when each appointment is coming due.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-5 bg-on-primary/10 rounded-xl">
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-primary/60 mb-3">
                  Who Loves Annual
                </p>
                <ul className="space-y-2">
                  <li className="flex items-start gap-2 text-xs text-on-primary/80">
                    <span
                      className="material-symbols-outlined text-on-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    Pet parents who love routine and reliability
                  </li>
                  <li className="flex items-start gap-2 text-xs text-on-primary/80">
                    <span
                      className="material-symbols-outlined text-on-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    Want protection from seasonal surges
                  </li>
                  <li className="flex items-start gap-2 text-xs text-on-primary/80">
                    <span
                      className="material-symbols-outlined text-on-primary text-sm flex-shrink-0 mt-0.5"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      pets
                    </span>
                    Owners who prefer to set it and forget it
                  </li>
                </ul>
              </div>

              {activePlan === "annual" ? (
                <div className="mt-6 py-4 rounded-full bg-on-primary/20 text-on-primary font-label font-bold tracking-wide uppercase text-center flex items-center justify-center gap-2">
                  <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                  Current Plan
                </div>
              ) : activePlan ? (
                <Link
                  href="/subscription"
                  className="mt-6 block w-full text-center border-2 border-on-primary/30 text-on-primary py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all hover:bg-on-primary/10"
                >
                  Manage Subscription →
                </Link>
              ) : (
                <button
                  onClick={() => setPendingPlan("annual")}
                  className="mt-6 block w-full text-center bg-on-primary text-primary py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg"
                >
                  Start Annual Plan
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Smart Vet Record */}
        <section className="mb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
            <div className="lg:col-span-5 space-y-6">
              <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest">
                Included in Every Plan
              </span>
              <h2 className="text-4xl md:text-5xl font-headline font-bold tracking-tight leading-tight">
                Smart Vet <span className="text-primary italic">Record.</span>
              </h2>
              <p className="text-on-surface-variant leading-relaxed">
                Every salon visit and vet appointment is logged directly on Espial by the
                provider. Your pet's full health and grooming history — always up to date, always in
                your pocket.
              </p>
              <p className="text-on-surface-variant leading-relaxed">
                Bring your companion to any new vet or groomer and share a complete, verified care
                record in seconds. No more digging through receipts or trying to remember the last
                vaccine date.
              </p>
              <div className="flex items-start gap-4 pt-2">
                <div className="w-10 h-10 rounded-full bg-tertiary-container flex items-center justify-center flex-shrink-0">
                  <span
                    className="material-symbols-outlined text-on-tertiary-container text-base"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    auto_awesome
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-on-surface">
                    AI-Powered Care Recommendations
                  </p>
                  <p className="text-xs text-on-surface-variant leading-relaxed mt-0.5">
                    Based on your pet's record, Espial surfaces personalized grooming frequency
                    suggestions, health flags, and seasonal care tips — so you always stay one step
                    ahead.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 overflow-hidden shadow-xl">
                {/* Record Header */}
                <div className="flex items-center justify-between p-6 border-b border-outline-variant/10">
                  <div className="flex items-center gap-4">
                    {firstPet?.imageUrl ? (
                      <img src={firstPet.imageUrl} alt={firstPet.name} className="w-12 h-12 rounded-xl object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-surface-container flex items-center justify-center flex-shrink-0">
                        <span className="material-symbols-outlined text-on-surface-variant text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>pets</span>
                      </div>
                    )}
                    <div>
                      <h3 className="font-headline font-bold text-on-surface">{firstPet?.name ?? "Your Companion"}</h3>
                      <p className="text-xs text-on-surface-variant">
                        {firstPet ? `${firstPet.breed || firstPet.species}` : "Add a pet to get started"}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-tertiary-container text-on-tertiary-container font-label text-xs font-bold uppercase tracking-widest">
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>
                    Verified Record
                  </span>
                </div>

                {/* Timeline */}
                <div className="p-6 space-y-5">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">
                    Care Timeline
                  </p>
                  <div className="flex flex-col items-center justify-center py-8 gap-3 text-center">
                    <span className="material-symbols-outlined text-on-surface-variant/40 text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>history</span>
                    <p className="text-sm text-on-surface-variant">No care history yet.</p>
                    <p className="text-xs text-on-surface-variant/60">Grooming and vet visits will appear here once logged by your provider.</p>
                  </div>
                </div>

                {/* AI Recommendation */}
                <div className="mx-6 mb-6 p-5 bg-surface-container-low border border-primary/10 rounded-xl">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>auto_awesome</span>
                    <div>
                      <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-1">
                        AI Recommendation
                      </p>
                      <p className="text-sm text-on-surface-variant leading-relaxed">
                        Once your pet has a care history, Espial will surface personalized grooming frequency suggestions, health flags, and seasonal care tips — tailored to their breed and record.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>


        {/* How It Works */}
        <section className="mb-24">
          <h2 className="text-4xl font-headline font-bold tracking-tight mb-4 text-center">
            How It Works.
          </h2>
          <p className="text-on-surface-variant text-center max-w-xl mx-auto mb-16">
            Three steps to set up recurring grooming reminders — your pet stays on schedule, every time.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 max-w-4xl mx-auto">
            <div className="text-center space-y-5">
              <div className="relative inline-flex mx-auto">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <span
                    className="material-symbols-outlined text-primary text-2xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    tune
                  </span>
                </div>
                <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center font-label">
                  01
                </span>
              </div>
              <h3 className="font-headline font-bold text-on-surface text-lg">
                Set Your Frequency
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Choose how often you'd like your pet groomed — weekly, bi-weekly, or monthly. Pick
                your plan and preferred salon.
              </p>
            </div>
            <div className="text-center space-y-5">
              <div className="relative inline-flex mx-auto">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <span
                    className="material-symbols-outlined text-primary text-2xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    auto_awesome
                  </span>
                </div>
                <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center font-label">
                  02
                </span>
              </div>
              <h3 className="font-headline font-bold text-on-surface text-lg">
                We Handle the Reminders
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Espial reminds you and your salon when your next appointment is due. You'll
                get a confirmation and reminder — nothing more to do.
              </p>
            </div>
            <div className="text-center space-y-5">
              <div className="relative inline-flex mx-auto">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                  <span
                    className="material-symbols-outlined text-primary text-2xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    health_and_safety
                  </span>
                </div>
                <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center justify-center font-label">
                  03
                </span>
              </div>
              <h3 className="font-headline font-bold text-on-surface text-lg">
                Every Visit is Recorded
              </h3>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                The salon logs the session to your Smart Vet Record. Your pet's care history grows
                automatically, ready to share with any vet or groomer.
              </p>
            </div>
          </div>
        </section>

        {/* CTA Banner */}
        <section className="mb-8">
          <div className="organic-mask-2 bg-primary text-on-primary p-16 md:p-20 relative overflow-hidden">
            <div className="absolute -top-10 -right-10 w-64 h-64 bg-primary-fixed/20 rounded-full blur-3xl"></div>
            <div className="relative z-10 flex flex-col md:flex-row justify-between items-center gap-10">
              <div className="space-y-4 max-w-xl">
                <h2 className="text-4xl md:text-5xl font-headline font-extrabold tracking-tight leading-tight">
                  Never miss a<br />
                  grooming day again.
                </h2>
                <p className="text-on-primary/70 text-lg font-light leading-relaxed">
                  Start with Flexible and pay only when an appointment confirms — no upfront
                  commitment, no risk.
                </p>
              </div>
              <div className="flex flex-col gap-4 flex-shrink-0">
                <Link
                  href="/search"
                  className="bg-on-primary text-primary px-10 py-4 rounded-full font-label font-bold text-lg active:scale-95 transition-all text-center whitespace-nowrap"
                >
                  Get Started Free
                </Link>
                <Link
                  href="/search"
                  className="border-2 border-on-primary/30 text-on-primary px-10 py-4 rounded-full font-label font-bold text-lg active:scale-95 transition-all text-center whitespace-nowrap hover:border-on-primary/60"
                >
                  Browse Sanctuaries
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {/* Payment Modal */}
      {pendingPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 max-w-lg w-full space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-1">Confirm Subscription</p>
                <h2 className="text-2xl font-headline font-extrabold text-on-surface">{PLAN_LABELS[pendingPlan]}</h2>
                <p className="text-sm text-on-surface-variant mt-2">Add your payment method to activate your Espial plan. Grooming service fees are paid separately at your chosen salon.</p>
              </div>
              <button onClick={() => setPendingPlan(null)} className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0 hover:bg-surface-container-high transition-all active:scale-95">
                <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
              </button>
            </div>

            <PaymentMethodSelector value={paymentMethod} onChange={setPaymentMethod} exclude={["cash"]} />

            {confirmError && (
              <div className="bg-error/10 text-error text-sm font-label font-bold rounded-xl px-4 py-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                {confirmError}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => { setPendingPlan(null); setConfirmError(null); }}
                disabled={confirming}
                className="flex-1 py-3 rounded-full border-2 border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm uppercase tracking-widest hover:border-outline-variant transition-all active:scale-95 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmPlan}
                disabled={confirming}
                className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {confirming && <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>}
                {confirming ? "Saving…" : "Confirm & Subscribe"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
