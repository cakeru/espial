"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_STYLES: Record<string, string> = {
  upcoming: "bg-tertiary-container text-on-tertiary-container",
  pending: "bg-secondary-container text-on-secondary-container",
  completed: "bg-surface-container-highest text-on-surface-variant",
  cancelled: "bg-error/10 text-error",
};

const STATUS_LABELS: Record<string, string> = {
  upcoming: "Upcoming",
  pending: "Awaiting Payment",
  completed: "Completed",
  cancelled: "Cancelled",
};

const CANCEL_REASONS = [
  "Schedule conflict",
  "Found another provider",
  "Change of plans",
  "Emergency",
  "Other",
];

export default function BookingDetailPanel({
  booking,
  onClose,
  onCancel,
  onReschedule,
}: {
  booking: any | null;
  onClose: () => void;
  onCancel: (id: string, reason?: string) => void;
  onReschedule?: (id: string, date: string, time: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [showCancelReason, setShowCancelReason] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showReschedule, setShowReschedule] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [rescheduleSlots, setRescheduleSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [rescheduleSlotsLoading, setRescheduleSlotsLoading] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState("");
  const [fullBooking, setFullBooking] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    setConfirming(false);
    setShowCancelReason(false);
    setCancelReason("");
    setShowReschedule(false);
    setRescheduleDate("");
    setRescheduleTime("");
    setRescheduleSlots([]);
    setRescheduleError("");
    setFullBooking(null);
  }, [booking]);

  useEffect(() => {
    if (!booking?.id) return;
    setLoadingDetail(true);
    api.get<{ booking: any }>(`/bookings/${booking.id}`)
      .then(({ booking: b }) => setFullBooking(b))
      .catch(() => setFullBooking(null))
      .finally(() => setLoadingDetail(false));
  }, [booking?.id]);

  useEffect(() => {
    if (!rescheduleDate || !booking?.shopSlug) return;
    setRescheduleSlotsLoading(true);
    api.get<{ slots: { time: string; available: boolean }[] }>(
      `/bookings/availability?shopSlug=${booking.shopSlug}&date=${rescheduleDate}`
    )
      .then(({ slots }) => setRescheduleSlots(slots))
      .catch(() => setRescheduleSlots([]))
      .finally(() => setRescheduleSlotsLoading(false));
  }, [rescheduleDate, booking?.shopSlug]);

  async function handleReschedule() {
    if (!rescheduleDate || !rescheduleTime) return;
    setRescheduling(true);
    setRescheduleError("");
    try {
      await api.patch(`/bookings/${booking.id}/reschedule`, { date: rescheduleDate, time: rescheduleTime });
      onReschedule?.(booking.id, rescheduleDate, rescheduleTime);
      setShowReschedule(false);
      onClose();
    } catch (err: any) {
      setRescheduleError((err as any)?.message ?? "Failed to reschedule. Please try another time.");
    } finally {
      setRescheduling(false);
    }
  }

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 bg-inverse-surface/30 z-40 transition-opacity duration-200 ${booking ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={`fixed top-0 right-0 h-full w-full max-w-[480px] bg-surface-container-lowest border-l border-outline-variant/15 shadow-2xl z-50 flex flex-col transition-transform duration-300 ease-out ${booking ? "translate-x-0" : "translate-x-full"}`}
      >
        {!booking ? null : (
          <>
            {/* Header */}
            <div className="px-6 py-5 border-b border-outline-variant/10 flex items-center justify-between flex-shrink-0">
              <div>
                <p className="font-headline font-bold text-lg text-on-surface">{booking.shopName}</p>
                <p className="text-sm text-on-surface-variant mt-0.5">#{booking.refNumber}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-label font-bold capitalize ${STATUS_STYLES[booking.status]}`}>
                  {STATUS_LABELS[booking.status]}
                </span>
                <button
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95"
                >
                  <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
                </button>
              </div>
            </div>

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">

              {/* Sanctuary */}
              <section>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Sanctuary</p>
                <div className="bg-surface-container-low rounded-xl overflow-hidden">
                  <img
                    src={booking.shopImage}
                    alt={booking.shopName}
                    data-alt={`${booking.shopName} pet grooming salon exterior`}
                    className="w-full h-40 object-cover"
                  />
                  <div className="p-4">
                    <p className="font-headline font-bold text-on-surface">{booking.shopName}</p>
                    <div className="flex items-start gap-2 mt-1.5">
                      <span className="material-symbols-outlined text-primary text-base flex-shrink-0 mt-0.5">location_on</span>
                      <p className="text-sm text-on-surface-variant leading-relaxed">{booking.shopAddress}</p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Companion */}
              <section>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Companion</p>
                <div className="bg-surface-container-low rounded-xl p-4 flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${booking.petSpecies === "dog" ? "bg-tertiary-container text-on-tertiary-container" : "bg-secondary-container text-on-secondary-container"}`}>
                    <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                      {booking.petSpecies === "dog" ? "pets" : "set_meal"}
                    </span>
                  </div>
                  <div>
                    <p className="font-headline font-bold text-on-surface">{booking.petName}</p>
                    <p className="text-sm text-on-surface-variant capitalize">{booking.petSpecies}</p>
                  </div>
                </div>
              </section>

              {/* Appointment */}
              <section>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Appointment</p>
                <div className="bg-surface-container-low rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Service</span>
                    <span className="text-sm font-label font-bold text-on-surface">{booking.service}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Date & Time</span>
                    <span className="text-sm font-label font-bold text-on-surface">{booking.date} · {booking.time}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-on-surface-variant">Duration</span>
                    <span className="text-sm font-label font-bold text-on-surface">{booking.duration}</span>
                  </div>
                  <div className="flex items-center justify-between border-t border-outline-variant/10 pt-3">
                    <span className="text-sm font-bold text-on-surface">Total</span>
                    <span className="text-lg font-headline font-extrabold text-primary">₱{booking.price.toLocaleString()}</span>
                  </div>
                </div>
              </section>

              {/* Shared Care History — simplified one-liners */}
              {!loadingDetail && fullBooking?.sharesCareRecords && fullBooking?.sharedCareRecords?.length > 0 && (
                <section>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                    Shared Care History
                    <span className="ml-2 font-normal normal-case text-on-surface-variant/60">
                      ({fullBooking.sharedCareRecords.length} {fullBooking.sharedCareRecords.length === 1 ? "record" : "records"})
                    </span>
                  </p>
                  <div className="space-y-2">
                    {fullBooking.sharedCareRecords.map((rec: any) => (
                      <div key={rec.id} className="bg-surface-container-low rounded-xl px-4 py-3 flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          rec.type === "vet" ? "bg-error/10 text-error" : "bg-primary/10 text-primary"
                        }`}>
                          <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
                            {rec.type === "vet" ? "stethoscope" : "content_cut"}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-label font-bold text-on-surface truncate">
                            {rec.summary}
                          </p>
                          <p className="text-xs text-on-surface-variant">
                            {formatDate(rec.createdAt)}
                            {rec.servicesPerformed?.length > 0 && ` · ${rec.servicesPerformed.slice(0, 3).join(", ")}`}
                            {rec.servicesPerformed?.length > 3 && " +more"}
                          </p>
                        </div>
                        <span className="material-symbols-outlined text-on-surface-variant/30 text-sm">chevron_right</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              {!loadingDetail && fullBooking?.sharesCareRecords && (!fullBooking?.sharedCareRecords || fullBooking.sharedCareRecords.length === 0) && (
                <section>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Shared Care History</p>
                  <div className="bg-surface-container-low rounded-xl px-4 py-3">
                    <p className="text-sm text-on-surface-variant italic">No shared care records yet.</p>
                  </div>
                </section>
              )}

            </div>

            {/* Footer actions */}
            <div className="px-6 py-5 border-t border-outline-variant/10 flex-shrink-0">
              {booking.status === "upcoming" && !confirming && !showReschedule && (
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowReschedule(true)}
                    className="flex-1 py-3 rounded-full bg-surface-container-low border border-outline-variant/30 text-on-surface font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                  >
                    Reschedule
                  </button>
                  <button
                    onClick={() => setShowCancelReason(true)}
                    className="flex-1 py-3 rounded-full border border-outline-variant/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {booking.status === "upcoming" && showReschedule && (
                <div className="space-y-3">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Pick a New Date & Time</p>
                  <input
                    type="date"
                    value={rescheduleDate}
                    min={new Date().toISOString().split("T")[0]}
                    onChange={(e) => { setRescheduleDate(e.target.value); setRescheduleTime(""); }}
                    className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
                  />
                  {rescheduleDate && (
                    <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                      {rescheduleSlotsLoading ? (
                        Array.from({ length: 6 }).map((_, i) => (
                          <div key={i} className="h-7 w-14 rounded-lg bg-surface-container-low animate-pulse" />
                        ))
                      ) : rescheduleSlots.length === 0 ? (
                        <p className="text-xs text-on-surface-variant">No available slots on this day.</p>
                      ) : null}
                      {!rescheduleSlotsLoading && rescheduleSlots.map((s) => (
                        <button
                          key={s.time}
                          disabled={!s.available}
                          onClick={() => setRescheduleTime(s.time)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-label font-bold transition-all ${
                            rescheduleTime === s.time
                              ? "bg-primary text-on-primary"
                              : s.available
                              ? "bg-surface-container-low text-on-surface hover:bg-surface-container"
                              : "bg-surface-container text-on-surface-variant/40 cursor-not-allowed line-through"
                          }`}
                        >
                          {s.time}
                        </button>
                      ))}
                    </div>
                  )}
                  {rescheduleError && <p className="text-xs text-error">{rescheduleError}</p>}
                  <div className="flex gap-3">
                    <button
                      onClick={handleReschedule}
                      disabled={!rescheduleDate || !rescheduleTime || rescheduling}
                      className="flex-1 py-3 rounded-full bg-primary text-on-primary font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-50"
                    >
                      {rescheduling ? "Saving…" : "Confirm Reschedule"}
                    </button>
                    <button
                      onClick={() => setShowReschedule(false)}
                      className="px-4 py-3 rounded-full border border-outline-variant/30 text-on-surface font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}

              {booking.status === "upcoming" && showCancelReason && !confirming && (
                <div className="space-y-3">
                  <p className="text-center text-sm font-label font-bold text-on-surface mb-3">Why are you cancelling?</p>
                  <div className="space-y-2">
                    {CANCEL_REASONS.map((reason) => (
                      <button
                        key={reason}
                        onClick={() => { setCancelReason(reason); setConfirming(true); }}
                        className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all active:scale-95 ${
                          cancelReason === reason
                            ? "border-primary bg-primary/5"
                            : "border-outline-variant/20 hover:border-primary/30"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-label font-bold text-sm text-on-surface">{reason}</span>
                          {cancelReason === reason && (
                            <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-3 pt-2">
                    <button
                      onClick={() => { setShowCancelReason(false); setCancelReason(""); }}
                      className="flex-1 py-3 rounded-full border border-outline-variant/30 text-on-surface font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}

              {booking.status === "upcoming" && confirming && (
                <div className="space-y-3">
                  <p className="text-center text-sm font-label font-bold text-on-surface">
                    Cancel{cancelReason ? ` "${cancelReason}"` : ""}?
                  </p>
                  <p className="text-center text-xs text-on-surface-variant">This action cannot be undone</p>
                  <div className="flex gap-3">
                    <button
                      onClick={() => { onCancel(booking.id, cancelReason || undefined); onClose(); }}
                      className="flex-1 py-3 rounded-full bg-error text-white font-label font-bold text-sm active:scale-95 transition-all"
                    >
                      Yes, Cancel
                    </button>
                    <button
                      onClick={() => { setConfirming(false); setShowCancelReason(true); }}
                      className="flex-1 py-3 rounded-full border border-outline-variant/30 text-on-surface font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                    >
                      Back
                    </button>
                  </div>
                </div>
              )}

              {booking.status === "completed" && (
                <div className="flex gap-3">
                  <Link
                    href={`/schedule?shop=${booking.shopSlug}`}
                    className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 text-center"
                  >
                    Rebook
                  </Link>
                  <Link
                    href="/reviews"
                    className="flex-1 py-3 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:border-primary hover:text-primary active:scale-95 transition-all text-center"
                  >
                    Leave a Review
                  </Link>
                </div>
              )}

              {booking.status === "cancelled" && (
                <Link
                  href={`/schedule?shop=${booking.shopSlug}`}
                  className="block w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 text-center"
                >
                  Rebook
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
