"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AddCompanionModal from "@/components/AddCompanionModal";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { api } from "@/lib/api";

type Pet = { id: string; name: string; species: string; breed: string; imageUrl: string };

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

function to12h(time24: string): string {
  const [h, m] = time24.split(":").map(Number);
  const meridiem = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 || 12;
  return `${String(hour12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${meridiem}`;
}

type CalendarDay =
  | { type: "padding" }
  | { type: "day"; day: number; isPast: boolean };

function buildCalendar(month: number, year: number): CalendarDay[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Mon-based: Mon=0 … Sun=6
  const startDow = (firstDay.getDay() + 6) % 7;
  const days: CalendarDay[] = [];

  for (let i = 0; i < startDow; i++) {
    days.push({ type: "padding" });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    days.push({ type: "day", day: d, isPast: date < today });
  }
  return days;
}

function formatDateParam(day: number, month: number, year: number): string {
  const mm = String(month + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function formatDateDisplay(day: number, month: number, year: number): string {
  const d = new Date(year, month, day);
  return d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

function ScheduleContent() {
  const isAuthed = useRequireAuth();
  const router = useRouter();
  const params = useSearchParams();
  const now = new Date();

  const serviceParam = params.get("service") ?? "";
  const priceParam = params.get("price") ?? "";
  const shopParam = params.get("shop") ?? "";
  const shopName = params.get("shopName") ?? "";
  const shopAddress = params.get("shopAddress") ?? "";
  const serviceId = params.get("serviceId") ?? "";
  const serviceIdsParam = params.get("serviceIds") ?? "";
  const durationParam = params.get("duration") ?? "";

  const [pets, setPets] = useState<Pet[]>([]);
  const [selectedPets, setSelectedPets] = useState<Pet[]>([]);
  const [petsLoading, setPetsLoading] = useState(true);
  const [petsError, setPetsError] = useState("");
  const [petsReloadTick, setPetsReloadTick] = useState(0);

  useEffect(() => {
    if (!isAuthed) return;
    setPetsLoading(true);
    setPetsError("");
    api.get<{ pets: any[] }>("/pets").then(({ pets: rows }) => {
      const mapped = rows.map((p) => ({
        id: p.id,
        name: p.name,
        species: p.species ?? "dog",
        breed: p.breed ?? "",
        imageUrl: p.imageUrl ?? "",
      }));
      setPets(mapped);
      if (mapped.length > 0) setSelectedPets([mapped[0]]);
    }).catch((err: any) => {
      setPetsError((err as any)?.message ?? "Couldn't load your pets. Please try again.");
    }).finally(() => setPetsLoading(false));
  }, [isAuthed, petsReloadTick]);

  function togglePet(pet: Pet) {
    setSelectedPets((prev) => prev.some((p) => p.id === pet.id)
      ? prev.filter((p) => p.id !== pet.id)
      : [...prev, pet]);
  }
  const [currentMonth, setCurrentMonth] = useState(now.getMonth());
  const [currentYear, setCurrentYear] = useState(now.getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  useEffect(() => {
    if (selectedDay === null || !shopParam) {
      setSlots([]);
      return;
    }
    const date = formatDateParam(selectedDay, currentMonth, currentYear);
    setLoadingSlots(true);
    setSelectedTime(null);
    // Pass duration so the API can return slots that fit the user's chosen service(s)
    // (e.g. a 30-min trim can still book a 09:30 slot when the shop closes at 10:00).
    const durationQs = durationParam ? `&durationMins=${encodeURIComponent(durationParam)}` : "";
    api.get<{ slots: { time: string; available: boolean }[] }>(
      `/bookings/availability?shopSlug=${shopParam}&date=${date}${durationQs}`
    )
      .then(({ slots }) => setSlots(slots ?? []))
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDay, currentMonth, currentYear, shopParam, durationParam]);

  const calendarDays = buildCalendar(currentMonth, currentYear);

  function prevMonth() {
    const today = new Date();
    if (currentYear > today.getFullYear() || currentMonth > today.getMonth()) {
      if (currentMonth === 0) {
        setCurrentMonth(11);
        setCurrentYear((y) => y - 1);
      } else {
        setCurrentMonth((m) => m - 1);
      }
      setSelectedDay(null);
    }
  }

  function nextMonth() {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
    setSelectedDay(null);
  }

  function handleConfirm() {
    if (!selectedDay || !selectedTime || selectedPets.length === 0) return;
    const date = formatDateParam(selectedDay, currentMonth, currentYear);
    const petIds = selectedPets.map((p) => p.id).join(",");
    const petData = encodeURIComponent(JSON.stringify(selectedPets.map((p) => ({
      id: p.id, name: p.name, species: p.species, breed: p.breed, imageUrl: p.imageUrl,
    }))));
    const first = selectedPets[0];
    const q = new URLSearchParams({
      // Backwards-compatible single-pet params point at the first pet so existing
      // consumers of these keys (back-link rebuilds, single-booking endpoint) keep working.
      petId: first.id,
      petName: first.name,
      petSpecies: first.species,
      petBreed: first.breed,
      petImage: first.imageUrl,
      petIds,
      petData,
      date,
      time: to12h(selectedTime),
      service: serviceParam,
      price: priceParam,
      shop: shopParam,
      shopName,
      shopAddress,
      serviceId,
      ...(serviceIdsParam ? { serviceIds: serviceIdsParam } : {}),
      ...(durationParam ? { duration: durationParam } : {}),
    });
    router.push(`/schedule/confirm?${q.toString()}`);
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isCurrentMonthToday =
    currentMonth === now.getMonth() && currentYear === now.getFullYear();

  const canGoBack =
    currentYear > today.getFullYear() ||
    (currentYear === today.getFullYear() && currentMonth > today.getMonth());

  const canConfirm = selectedDay !== null && selectedTime !== null && selectedPets.length > 0;

  const displayDate =
    selectedDay !== null
      ? formatDateDisplay(selectedDay, currentMonth, currentYear)
      : "—";

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-2xl mx-auto">
        {/* Editorial Header */}
        <header className="mb-16">
          <h1 className="text-5xl md:text-7xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Book Your <span className="text-primary italic">Session.</span>
          </h1>
          <p className="text-on-surface-variant text-lg md:text-xl mt-4 max-w-2xl font-light">
            Choose your date, time, and pet — and we&apos;ll take care of the rest.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Stepper Navigation */}
          <aside className="lg:col-span-3 sticky top-40">
            <div className="space-y-12">
              <div className="flex items-center gap-6 group">
                {selectedPets.length > 0 ? (
                  <div className="relative w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container font-bold shadow-sm ring-4 ring-surface">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
                    {selectedPets.length > 1 && (
                      <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-on-primary text-[10px] font-bold flex items-center justify-center shadow-md ring-2 ring-surface">
                        {selectedPets.length}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold shadow-xl ring-4 ring-surface animate-pulse">01</div>
                )}
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 01</p>
                  <h3 className="text-on-surface font-semibold">
                    Select Companion{selectedPets.length > 1 ? "s" : ""}
                  </h3>
                </div>
              </div>
              <div className="flex items-center gap-6 group">
                {selectedDay !== null && selectedTime ? (
                  <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container font-bold shadow-sm ring-4 ring-surface">
                    <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>check</span>
                  </div>
                ) : selectedPets.length > 0 ? (
                  <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center font-bold shadow-xl ring-4 ring-surface animate-pulse">02</div>
                ) : (
                  <div className="w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center font-bold">02</div>
                )}
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest text-primary">Step 02</p>
                  <h3 className="text-on-surface font-semibold">Book Session</h3>
                </div>
              </div>
              <div className="flex items-center gap-6 group opacity-40">
                <div className="w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center font-bold">03</div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest">Step 03</p>
                  <h3 className="text-on-surface font-semibold">Confirm Care</h3>
                </div>
              </div>
              <div className="flex items-center gap-6 group opacity-40">
                <div className="w-12 h-12 rounded-full bg-surface-container-highest text-on-surface-variant flex items-center justify-center font-bold">04</div>
                <div>
                  <p className="text-xs font-headline font-bold uppercase tracking-widest">Step 04</p>
                  <h3 className="text-on-surface font-semibold">Secure Payment</h3>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Form Canvas */}
          <section className="lg:col-span-6 space-y-12">
            {/* Pet Selection */}
            <div className="bg-surface-container-low p-8 rounded-xl">
              <div className="flex justify-between items-end mb-3">
                <h2 className="text-2xl font-headline font-bold text-on-surface">
                  Choose Your Companion{selectedPets.length > 1 ? "s" : ""}
                </h2>
                <AddCompanionModal variant="button" />
              </div>
              <p className="text-xs text-on-surface-variant mb-8">
                Select one or more pets — additional pets will be groomed back-to-back at the same session.
              </p>
              {petsLoading ? (
                <div className="py-8 text-center text-on-surface-variant text-sm">Loading your companions…</div>
              ) : petsError ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-error">{petsError}</p>
                  <button
                    onClick={() => setPetsReloadTick((n) => n + 1)}
                    className="px-5 py-2 rounded-full border border-primary text-primary font-label font-bold text-sm hover:bg-primary/5 active:scale-95 transition-all"
                  >
                    Retry
                  </button>
                </div>
              ) : pets.length === 0 ? (
                <div className="py-8 text-center text-on-surface-variant text-sm">
                  No companions yet. Add one to continue.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-4">
                  {pets.map((pet) => {
                    const isSelected = selectedPets.some((p) => p.id === pet.id);
                    return (
                      <button
                        key={pet.id}
                        onClick={() => togglePet(pet)}
                        aria-pressed={isSelected}
                        className={`relative group cursor-pointer overflow-hidden rounded-lg bg-surface-container-lowest p-4 transition-all active:scale-95 ${
                          isSelected ? "ring-2 ring-primary" : "hover:bg-surface-container"
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          {pet.imageUrl ? (
                            <img
                              alt={pet.name}
                              className={`w-16 h-16 rounded-md object-cover transition-all duration-500 ${isSelected ? "grayscale-0" : "grayscale opacity-60 group-hover:grayscale-0 group-hover:opacity-100"}`}
                              src={pet.imageUrl}
                            />
                          ) : (
                            <div className="w-16 h-16 rounded-md bg-surface-container flex items-center justify-center flex-shrink-0">
                              <span className="material-symbols-outlined text-on-surface-variant text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>pets</span>
                            </div>
                          )}
                          <div className="text-left">
                            <h4 className="font-bold text-on-surface">{pet.name}</h4>
                            <p className="text-xs text-on-surface-variant uppercase tracking-tighter">{pet.breed || pet.species}</p>
                          </div>
                        </div>
                        <div className="absolute top-4 right-4">
                          <span
                            className={`material-symbols-outlined transition-all ${
                              isSelected ? "text-primary" : "text-on-surface-variant/30"
                            }`}
                            style={{ fontVariationSettings: isSelected ? "'FILL' 1" : "'FILL' 0" }}
                          >
                            {isSelected ? "check_circle" : "radio_button_unchecked"}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Calendar & Time */}
            <div className="space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Calendar */}
                <div className="bg-surface-container-lowest p-6 rounded-lg shadow-sm">
                  <div className="flex justify-between items-center mb-6 px-2">
                    <h3 className="font-headline font-bold">
                      {MONTH_NAMES[currentMonth]} {currentYear}
                    </h3>
                    <div className="flex gap-2">
                      <button
                        onClick={prevMonth}
                        disabled={!canGoBack}
                        className="w-8 h-8 flex items-center justify-center hover:bg-surface-container rounded-full active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                      >
                        <span className="material-symbols-outlined text-sm">chevron_left</span>
                      </button>
                      <button
                        onClick={nextMonth}
                        className="w-8 h-8 flex items-center justify-center hover:bg-surface-container rounded-full active:scale-95 transition-all"
                      >
                        <span className="material-symbols-outlined text-sm">chevron_right</span>
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-on-surface-variant uppercase mb-4">
                    <span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span>
                  </div>
                  <div className="grid grid-cols-7 gap-1">
                    {calendarDays.map((cell, idx) => {
                      if (cell.type === "padding") {
                        return <span key={`pad-${idx}`} />;
                      }
                      const isSelected = selectedDay === cell.day;
                      const isToday =
                        isCurrentMonthToday &&
                        cell.day === now.getDate() &&
                        !cell.isPast;
                      return (
                        <button
                          key={cell.day}
                          disabled={cell.isPast}
                          onClick={() => setSelectedDay(cell.day)}
                          className={`p-2 text-sm rounded-full transition-all active:scale-95 ${
                            cell.isPast
                              ? "text-on-surface-variant/30 cursor-not-allowed"
                              : isSelected
                              ? "bg-primary text-on-primary font-bold shadow-md"
                              : isToday
                              ? "ring-2 ring-primary/40 font-semibold hover:bg-primary-container/20"
                              : "hover:bg-primary-container/20"
                          }`}
                        >
                          {cell.day}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Time Slots */}
                <div className="bg-surface-container-low p-6 rounded-lg">
                  <h3 className="font-headline font-bold mb-6">Available Moments</h3>
                  {loadingSlots ? (
                    <div className="flex items-center gap-2 text-on-surface-variant text-sm py-4">
                      <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                      Loading available times…
                    </div>
                  ) : selectedDay === null ? (
                    <p className="text-sm text-on-surface-variant py-4">Select a date to see available times.</p>
                  ) : slots.length === 0 ? (
                    <p className="text-sm text-on-surface-variant py-4">No available times for this date.</p>
                  ) : (
                    <div className="flex flex-wrap gap-3">
                      {slots.map(({ time, available }) => {
                        const isSelected = selectedTime === time;
                        return (
                          <button
                            key={time}
                            disabled={!available}
                            onClick={() => setSelectedTime(time)}
                            className={`px-5 py-2 text-sm rounded-full transition-all active:scale-95 ${
                              !available
                                ? "opacity-30 cursor-not-allowed border border-outline-variant/15"
                                : isSelected
                                ? "bg-primary text-on-primary font-bold shadow-md"
                                : "bg-surface-container-lowest border border-outline-variant/15 hover:border-primary"
                            }`}
                          >
                            {to12h(time)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex justify-between pt-8 border-t border-outline-variant/10">
              <Link href="/search" className="text-on-surface-variant font-label text-sm uppercase tracking-widest hover:text-on-surface">
                Cancel
              </Link>
              <button
                onClick={handleConfirm}
                disabled={!canConfirm}
                className="bg-on-surface text-surface px-12 py-4 rounded-full font-label font-bold uppercase tracking-widest hover:bg-primary transition-all shadow-lg active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-on-surface"
              >
                Confirm Your Sanctuary
              </button>
            </div>
          </section>

          {/* Summary Sidebar */}
          <aside className="lg:col-span-3 space-y-6">
            <div className="bg-surface-container-highest/30 backdrop-blur-md p-8 rounded-xl border border-outline-variant/10">
              <h3 className="text-xl font-headline font-bold mb-8">Reservation Details</h3>
              <div className="space-y-6">
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Service</span>
                  <span className="text-sm font-semibold text-right max-w-[180px]">{serviceParam || "—"}</span>
                </div>
                {shopParam && (
                  <div className="flex justify-between items-start">
                    <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Shop</span>
                    <span className="text-sm font-semibold text-right max-w-[180px] capitalize">{shopName || shopParam.replace(/-/g, " ")}</span>
                  </div>
                )}
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">
                    {selectedPets.length > 1 ? "Companions" : "Companion"}
                  </span>
                  <span className="text-sm font-semibold text-right max-w-[180px]">
                    {selectedPets.length === 0
                      ? "—"
                      : selectedPets.length === 1
                      ? selectedPets[0].name
                      : `${selectedPets.length} pets · ${selectedPets.map((p) => p.name).join(", ")}`}
                  </span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Date</span>
                  <span className="text-sm font-semibold">{displayDate}</span>
                </div>
                <div className="flex justify-between items-start">
                  <span className="text-xs uppercase tracking-widest font-bold text-on-surface-variant">Time</span>
                  <span className="text-sm font-semibold">{selectedTime ? to12h(selectedTime) : "—"}</span>
                </div>
                <div className="pt-6 border-t border-outline-variant/20">
                  <div className="flex justify-between items-center text-primary">
                    <span className="text-sm font-bold uppercase tracking-widest">Total Estimate</span>
                    <span className="text-2xl font-headline font-extrabold">
                      {priceParam ? (priceParam.startsWith("₱") ? priceParam : `₱${priceParam}`) : "—"}
                    </span>
                  </div>
                  {priceParam && <p className="text-[10px] text-on-surface-variant/60 mt-2 italic text-right">*Taxes and materials included</p>}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4 p-4 grayscale opacity-50">
              <span className="material-symbols-outlined text-4xl">verified_user</span>
              <p className="text-[10px] uppercase font-bold leading-tight tracking-widest">Professional handling <br /> certified by Espial</p>
            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}

export default function SchedulePage() {
  return (
    <Suspense>
      <ScheduleContent />
    </Suspense>
  );
}
