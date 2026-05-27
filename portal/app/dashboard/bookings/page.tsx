"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import DashboardHeader from "../components/DashboardHeader";
import StatusBadge from "../components/StatusBadge";
import { api } from "../lib/api";
import CalendarView from "./CalendarView";
import NewBookingDrawer from "./NewBookingDrawer";

import { showToast } from "@/lib/toast";
type BookingStatus = "pending" | "confirmed" | "completed" | "cancelled";

const TABS: { label: string; value: BookingStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Completed", value: "completed" },
  { label: "Cancelled", value: "cancelled" },
];

function getInitials(name: string) {
  return name.split(" ").map((n) => n[0]).slice(0, 2).join("");
}

function isToday(dateStr: string): boolean {
  if (!dateStr) return false;
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  if (dateStr.startsWith(todayStr)) return true;
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return (
      d.getFullYear() === today.getFullYear() &&
      d.getMonth() === today.getMonth() &&
      d.getDate() === today.getDate()
    );
  }
  return false;
}

export default function BookingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (() => {
    const s = searchParams.get("status");
    return s === "pending" || s === "confirmed" || s === "completed" || s === "cancelled" ? s : "all";
  })();
  const [bookings, setBookings] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<BookingStatus | "all">(initialTab);
  const [searchQ, setSearchQ] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "calendar">("list");
  const [newBookingOpen, setNewBookingOpen] = useState(false);

  async function handleCheckIn(bookingId: string) {
    try {
      await api.patch(`/bookings/${bookingId}/check-in`);
      setBookings((prev) => prev.map((b) =>
        b.id === bookingId ? { ...b, status: "completed", checkedInAt: new Date().toISOString() } : b
      ));
    } catch (err) {
      showToast("Check-in failed");
      showToast((err as any)?.message || "Check-in failed"); console.error("Check-in failed", err);
    }
  }

  useEffect(() => {
    api.get<{ bookings: any[] }>("/bookings").then(({ bookings: rows }) => {
      setBookings(rows.map((b: any) => ({
        ...b,
        date: b.scheduledDate ?? b.date,
        time: b.scheduledTime ?? b.time,
        duration: b.durationMins ?? b.duration,
        price: b.priceCentavos != null ? Math.round(b.priceCentavos / 100) : (b.price ?? 0),
        service: b.serviceName ?? b.service,
        petBreed: b.petBreed ?? "",
        petSpecies: b.petSpecies ?? "dog",
        ownerPhone: b.ownerPhone ?? "",
        groomerId: b.staffId ?? b.groomerId,
        paymentMethod: b.paymentMethod ?? "online",
        checkedInAt: b.checkedInAt ?? b.checked_in_at ?? null,
      })));
    }).catch(e => { showToast((e as any)?.message || "Failed to load bookings"); console.error(e); });
  }, []);

  function handleAddBooking(booking: any) {
    setBookings((prev) => [booking, ...prev]);
  }

  const [cancelTarget, setCancelTarget] = useState<{ id: string; reason: string } | null>(null);
  const PROVIDER_CANCEL_REASONS = ["Provider unavailable", "Equipment issue", "Schedule error", "Customer request", "Other"];

  const filtered = bookings
    .filter((b) => activeTab === "all" || b.status === activeTab)
    .filter((b) => {
      if (!searchQ.trim()) return true;
      const q = searchQ.toLowerCase();
      return (
        b.petName.toLowerCase().includes(q) ||
        b.ownerName.toLowerCase().includes(q) ||
        b.service.toLowerCase().includes(q) ||
        b.petBreed.toLowerCase().includes(q)
      );
    });

  function countFor(tab: BookingStatus | "all") {
    return tab === "all" ? bookings.length : bookings.filter((b) => b.status === tab).length;
  }

  return (
    <>
      <DashboardHeader title="Bookings" breadcrumb="Provider Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Controls row */}
        <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
          {/* Tab Bar */}
          <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-1 inline-flex gap-1 flex-wrap">
            {TABS.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => setActiveTab(tab.value)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-label font-bold text-sm transition-all active:scale-95 ${
                    active
                      ? "bg-primary text-on-primary shadow-md shadow-primary/20"
                      : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  {tab.label}
                  <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-xs font-label font-bold ${active ? "bg-on-primary/20 text-on-primary" : "bg-surface-container text-on-surface-variant"}`}>
                    {countFor(tab.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            {/* New Booking button */}
            <button
              onClick={() => setNewBookingOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm shadow-lg shadow-primary/20 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base">add</span>
              New Booking
            </button>

            {/* View toggle */}
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-1 inline-flex gap-1">
              {(["list", "calendar"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setViewMode(mode)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label font-bold text-sm transition-all active:scale-95 ${
                    viewMode === mode
                      ? "bg-primary text-on-primary shadow-md shadow-primary/20"
                      : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {mode === "list" ? "view_list" : "calendar_month"}
                  </span>
                  <span className="capitalize">{mode}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Calendar view */}
        {viewMode === "calendar" && (
          <CalendarView
            bookings={bookings}
            onSelect={(b) => router.push(`/dashboard/bookings/${b.id}`)}
          />
        )}

        {/* List view */}
        {viewMode === "list" && (
          filtered.length === 0 ? (
            <p className="text-on-surface-variant text-sm py-12 text-center">
              {searchQ.trim() ? `No bookings match "${searchQ}".` : "No bookings in this category."}
            </p>
          ) : (
            <div className="space-y-3">
              {filtered.map((booking) => (
                <div
                  key={booking.id}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 px-5 py-4 flex items-center gap-4 editorial-shadow hover:-translate-y-0.5 transition-all duration-200 cursor-pointer"
                  onClick={() => router.push(`/dashboard/bookings/${booking.id}`)}
                >
                  {/* Pet Avatar */}
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 font-headline font-bold text-sm ${booking.petSpecies === "dog" ? "bg-tertiary-container text-on-tertiary-container" : "bg-secondary-container text-on-secondary-container"}`}>
                    {getInitials(booking.petName)}
                  </div>

                  {/* Pet + Breed */}
                  <div className="w-36 flex-shrink-0 min-w-0">
                    <p className="font-headline font-bold text-sm text-on-surface truncate">{booking.petName}</p>
                    <p className="text-xs text-on-surface-variant truncate">{booking.petBreed}</p>
                  </div>

                  {/* Owner */}
                  <div className="w-36 flex-shrink-0 min-w-0 hidden md:block">
                    <p className="font-label font-bold text-sm text-on-surface truncate">{booking.ownerName}</p>
                    <p className="text-xs text-on-surface-variant truncate">{booking.ownerPhone}</p>
                  </div>

                  {/* Service */}
                  <div className="flex-1 min-w-0 hidden lg:block">
                    <p className="font-label font-bold text-sm text-on-surface truncate">{booking.service}</p>
                    <p className="text-xs text-on-surface-variant">{booking.duration} min · ₱{booking.price.toLocaleString()}</p>
                  </div>

                  {/* Date + Time */}
                  <div className="w-36 flex-shrink-0 hidden sm:block">
                    <p className="font-label font-bold text-sm text-on-surface">{booking.date}</p>
                    <p className="text-xs text-on-surface-variant">{booking.time}</p>
                  </div>

                  {/* Groomer */}
                  {booking.staffName && (
                    <div className="w-28 flex-shrink-0 hidden xl:flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <span className="text-xs font-headline font-bold text-primary">{getInitials(booking.staffName)}</span>
                      </div>
                      <p className="text-xs font-label font-bold text-on-surface-variant truncate">
                        {booking.staffName.split(" ")[0]}
                      </p>
                    </div>
                  )}

                  {/* Status / Check In */}
                  <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2">
                    {booking.status === "confirmed" && booking.paymentMethod === "cash" && isToday(booking.date) ? (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          try {
                            await api.patch("/bookings/" + booking.id + "/check-in");
                            setBookings((prev) => prev.map((b) =>
                              b.id === booking.id ? { ...b, status: "completed", checkedInAt: new Date().toISOString() } : b
                            ));
                          } catch (err) {
                            showToast((err as any)?.message || "Check-in failed"); console.error("Check-in failed", err);
                          }
                        }}
                        className="px-3 py-1.5 rounded-full bg-green-600 text-white font-label font-bold text-xs hover:bg-green-700 active:scale-95 transition-all shadow-sm"
                      >
                        Check In
                      </button>
                    ) : (
                      <StatusBadge status={booking.status} />
                    )}
                  </div>

                  {/* Nav hint */}
                  <span className="material-symbols-outlined text-on-surface-variant text-base flex-shrink-0">
                    chevron_right
                  </span>
                </div>
              ))}
            </div>
          )
        )}
      </main>

      {/* Cancel reason dialog */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setCancelTarget(null)}>
          <div className="bg-surface-container-lowest rounded-2xl shadow-2xl w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 space-y-4">
              <h3 className="font-headline font-bold text-lg text-on-surface">Why cancel?</h3>
              <div className="space-y-2">
                {PROVIDER_CANCEL_REASONS.map((reason) => (
                  <button
                    key={reason}
                    onClick={() => {
                      setCancelTarget(null);
                      api.patch("/bookings/" + cancelTarget.id, { status: "cancelled", cancellationReason: reason })
                        .then(() => {
                          setBookings((prev) => prev.map((b) =>
                            b.id === cancelTarget.id ? { ...b, status: "cancelled" as BookingStatus } : b
                          ));
                          showToast("Booking cancelled");
                        })
                        .catch((err: any) => {
                          showToast((err as any)?.message || "Failed to cancel");
                          console.error("Cancel failed", err);
                        });
                    }}
                    className="w-full text-left px-4 py-3 rounded-xl border-2 border-outline-variant/20 hover:border-primary/30 transition-all active:scale-95"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-label font-bold text-sm text-on-surface">{reason}</span>
                      <span className="material-symbols-outlined text-on-surface-variant/40 text-base">chevron_right</span>
                    </div>
                  </button>
                ))}
              </div>
              <button
                onClick={() => setCancelTarget(null)}
                className="w-full py-3 rounded-full border-2 border-outline-variant text-on-surface font-label font-bold tracking-wide uppercase active:scale-95 transition-all"
              >
                Keep Booking
              </button>
            </div>
          </div>
        </div>
      )}

      <NewBookingDrawer
        open={newBookingOpen}
        onClose={() => setNewBookingOpen(false)}
        onAdd={handleAddBooking}
      />
    </>
  );
}
