"use client";

import { useState } from "react";
import { api } from "../lib/api";
import CareRecordForm from "./components/CareRecordForm";

import { showToast } from "@/lib/toast";
async function sendClaimLink(email: string): Promise<string> {
  await api.post("/auth/claim-account/init", { email });
  return "Claim link sent to " + email;
}

function normalizePrice(b: any): number {
  if (b.priceCentavos) return Math.round(b.priceCentavos) / 100;
  if (b.price) return b.price; // assume already normalized
  return 0;
}

function getInitials(name: string) {
  return name?.split(" ")?.map((n: string) => n?.[0])?.slice(0, 2)?.join("") ?? "??";
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-secondary-container text-on-secondary-container",
  confirmed: "bg-tertiary-container text-on-tertiary-container",
  completed: "bg-surface-container-highest text-on-surface-variant",
  cancelled: "bg-error/10 text-error",
  rejected: "bg-error/10 text-error",
};

export default function BookingDetailPanel({
  booking,
  onClose,
  onStatusChange,
  staffList = [],
  onAssignStaff,
}: {
  booking: any | null;
  onClose: () => void;
  onStatusChange: (id: string, status: string) => void | Promise<void>;
  staffList?: any[];
  onAssignStaff?: (id: string, staffId: string | null) => void | Promise<void>;
}) {
  const [showCareForm, setShowCareForm] = useState(false);
  const [claimMsg, setClaimMsg] = useState("");
  const [claimSending, setClaimSending] = useState(false);
  const [localCheckedInAt, setLocalCheckedInAt] = useState<string | null>(null);

  async function handleSendClaim() {
    if (!booking?.ownerEmail) return;
    setClaimSending(true);
    setClaimMsg("");
    try {
      const msg = await sendClaimLink(booking.ownerEmail);
      setClaimMsg(msg);
    } catch (err: any) {
      setClaimMsg((err as any)?.message ?? "Failed to send link.");
    } finally {
      setClaimSending(false);
    }
  }

  async function handleCheckIn() {
    if (!booking?.id) return;
    try {
      await api.patch("/bookings/" + booking.id + "/check-in");
      setLocalCheckedInAt(new Date().toISOString());
      onStatusChange(booking.id, "completed");
    } catch (err: any) {
      showToast("Check-in failed");
      showToast((err as any)?.message || "Check-in failed"); console.error("Check-in failed", err);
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
                <p className="font-headline font-bold text-lg text-on-surface">{booking.petName}</p>
                <p className="text-sm text-on-surface-variant mt-0.5">{booking.id}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-label font-bold capitalize ${STATUS_STYLES[booking.status]}`}>
                  {booking.status}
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

              {/* Pet Info */}
              <section>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Companion</p>
                <div className="bg-surface-container-low rounded-xl p-4 flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 font-headline font-bold text-base ${booking.petSpecies === "dog" ? "bg-tertiary-container text-on-tertiary-container" : "bg-secondary-container text-on-secondary-container"}`}>
                    {getInitials(booking.petName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-headline font-bold text-on-surface">{booking.petName}</p>
                    <p className="text-sm text-on-surface-variant">{booking.petBreed} · {booking.petGender} · {booking.petAge}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{booking.petWeight} · {booking.petCoatType}</p>
                  </div>
                </div>
              </section>

              {/* Owner Info */}
              <section>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Owner</p>
                <div className="bg-surface-container-low rounded-xl p-4 space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary text-base">person</span>
                    <span className="text-sm font-label font-bold text-on-surface">{booking.ownerName}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary text-base">call</span>
                    <span className="text-sm text-on-surface-variant">{booking.ownerPhone}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-primary text-base">mail</span>
                    <span className="text-sm text-on-surface-variant truncate">{booking.ownerEmail}</span>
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
                    <span className="text-sm font-label font-bold text-on-surface">{booking.duration} min</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm text-on-surface-variant flex-shrink-0">Assigned to</span>
                    {onAssignStaff && staffList.length > 0 ? (
                      <select
                        value={booking.staffId ?? ""}
                        onChange={(e) => onAssignStaff(booking.id, e.target.value || null)}
                        className="bg-surface-container border border-outline-variant/30 rounded-lg px-2 py-1 text-sm font-label font-bold text-on-surface focus:outline-none focus:border-primary transition-all max-w-[160px]"
                      >
                        <option value="">Unassigned</option>
                        {staffList.map((s: any) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    ) : (
                      <span className="text-sm font-label font-bold text-on-surface">{booking.staffName ?? "—"}</span>
                    )}
                  </div>
                  {booking.paymentMethod === "cash" && booking.status === "confirmed" && (
                    <div className="bg-tertiary-container/20 rounded-xl px-4 py-3 space-y-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-on-surface-variant">Payment</span>
                        <span className="text-xs font-label font-bold text-tertiary bg-tertiary-container px-2 py-0.5 rounded-full">Cash on Arrival</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-on-surface-variant">Reservation Fee</span>
                        <span className="text-sm font-label font-bold text-on-surface">Paid (₱100)</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-sm">hourglass</span>
                        <span>Awaiting check-in</span>
                      </div>
                    </div>
                  )}
                  {booking.paymentMethod === "cash" && booking.status === "completed" && (localCheckedInAt ?? booking.checkedInAt) && (
                    <div className="bg-tertiary-container/20 rounded-xl px-4 py-3 space-y-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-on-surface-variant">Payment</span>
                        <span className="text-xs font-label font-bold text-tertiary bg-tertiary-container px-2 py-0.5 rounded-full">Cash on Arrival</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-on-surface-variant">Checked In</span>
                        <span className="text-sm font-label font-bold text-on-surface">
                          {new Date(localCheckedInAt ?? booking.checkedInAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-on-surface-variant">Cash Paid</span>
                        <span className="text-sm font-label font-bold text-on-surface">₱{normalizePrice(booking).toLocaleString()} paid at salon</span>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-outline-variant/10 pt-3">
                    <span className="text-sm font-bold text-on-surface">Total</span>
                    <span className="text-lg font-headline font-extrabold text-primary">₱{normalizePrice(booking).toLocaleString()}</span>
                  </div>
                </div>
              </section>

              {/* Notes */}
              {booking.notes && (
                <section>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Owner Notes</p>
                  <div className="bg-surface-container-low rounded-xl p-4">
                    <p className="text-sm text-on-surface-variant leading-relaxed italic">&ldquo;{booking.notes}&rdquo;</p>
                  </div>
                </section>
              )}

              {/* Shared care records */}
              {booking.sharesCareRecords && booking.sharedCareRecords && booking.sharedCareRecords.length > 0 && (
                <section>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">Shared Care History</p>
                  <div className="space-y-1.5">
                    {(booking.sharedCareRecords as any[]).map((rec, i) => (
                      <div key={i} className="bg-surface-container-low rounded-lg px-4 py-2.5 flex items-center gap-2 text-sm">
                        <span className="material-symbols-outlined text-on-surface-variant text-sm flex-shrink-0">
                          {rec.type === "vet" ? "vaccines" : "content_cut"}
                        </span>
                        <span className="text-xs text-on-surface-variant flex-shrink-0">{rec.date}</span>
                        <span className="w-0.5 h-3 rounded-full bg-outline-variant/20 flex-shrink-0" />
                        <span className="font-label font-semibold text-on-surface truncate">{rec.attendant?.name || rec.summary}</span>
                        <span className="text-xs text-on-surface-variant truncate hidden sm:inline">
                          {rec.services?.slice(0, 2).join(", ")}{rec.services?.length > 2 ? "…" : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>

            {/* Claim link for walk-in / guest bookings */}
            {booking.ownerEmail && (
              <div className="px-6 py-3 border-t border-outline-variant/10 flex-shrink-0">
                <button
                  onClick={handleSendClaim}
                  disabled={claimSending}
                  className="w-full py-2.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-xs hover:bg-surface-container active:scale-95 transition-all disabled:opacity-50"
                >
                  {claimSending ? "Sending…" : "Send Account Claim Link"}
                </button>
                {claimMsg && <p className="text-xs text-center mt-1.5 text-on-surface-variant">{claimMsg}</p>}
              </div>
            )}

            {/* Actions */}
            {(booking.status === "pending" || booking.status === "confirmed") && (
              <div className="px-6 py-5 border-t border-outline-variant/10 flex gap-3 flex-shrink-0">
                {booking.status === "pending" && (
                  <button
                    onClick={() => { onStatusChange(booking.id, "confirmed"); onClose(); }}
                    className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
                  >
                    Confirm Booking
                  </button>
                )}
                {booking.status === "confirmed" && booking.paymentMethod === "cash" && (
                  <button
                    onClick={handleCheckIn}
                    className="flex-1 py-3 rounded-full bg-green-600 text-white font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-green-600/30 hover:bg-green-700"
                  >
                    <span className="flex items-center justify-center gap-2">
                      <span className="material-symbols-outlined text-base">login</span>
                      Check In — Mark as Paid
                    </span>
                  </button>
                )}
                {booking.status === "confirmed" && booking.paymentMethod !== "cash" && (
                  <button
                    onClick={() => setShowCareForm(true)}
                    className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
                  >
                    Mark as Complete
                  </button>
                )}
                {booking.status === "pending" && (
                  <button
                    onClick={() => {
                      if (window.confirm(`Reject this booking? The customer will be notified that ${booking.refNumber ?? "their booking"} couldn't be accepted.`)) {
                        onStatusChange(booking.id, "rejected");
                        onClose();
                      }
                    }}
                    className="px-5 py-3 rounded-full border border-error/40 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
                  >
                    Reject
                  </button>
                )}
                {booking.status === "confirmed" && (
                  <button
                    onClick={() => {
                      const wasPaid = booking.paymentStatus === "paid";
                      const msg = wasPaid
                        ? `Cancel this confirmed booking? The customer will be notified and a refund will be queued for ₱${(Math.round((booking.priceCentavos ?? 0) / 100)).toLocaleString()}.`
                        : "Cancel this confirmed booking? The customer will be notified.";
                      if (window.confirm(msg)) {
                        onStatusChange(booking.id, "cancelled");
                        onClose();
                      }
                    }}
                    className="px-5 py-3 rounded-full border border-outline-variant/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Care record gate for Mark as Complete */}
      {showCareForm && booking && (
        <CareRecordForm
          bookingId={booking.id}
          mode="complete"
          onSuccess={async () => {
            setShowCareForm(false);
            await onStatusChange(booking.id, "completed");
            onClose();
          }}
          onClose={() => setShowCareForm(false)}
        />
      )}
    </>
  );
}
