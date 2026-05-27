"use client";

import { useState } from "react";
import { api } from "../../lib/api";
import CareRecordForm from "./CareRecordForm";

import { showToast } from "@/lib/toast";
type BookingActionsProps = {
  status: string;
  bookingId?: string;
  staffName?: string;
  staffRole?: string;
  serviceCategory?: string;
  hasCareRecord?: boolean;
  careRecord?: any | null;
  paymentMethod?: string;
  checkedInAt?: string | null;
  price?: number;
  onStatusChange?: (s: string) => void;
};

export default function BookingActions({
  status,
  bookingId,
  staffName,
  staffRole,
  serviceCategory,
  hasCareRecord: initialHasCareRecord,
  careRecord: initialCareRecord,
  paymentMethod,
  checkedInAt,
  price,
  onStatusChange,
}: BookingActionsProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [completedLocally, setCompletedLocally] = useState(false);
  const [careRecordFiled, setCareRecordFiled] = useState(initialHasCareRecord ?? false);
  const [careRecord, setCareRecord] = useState<any | null>(initialCareRecord ?? null);
  const [showCareForm, setShowCareForm] = useState(false);

  const defaultType: "grooming" | "vet" = serviceCategory === "vet" ? "vet" : "grooming";

  async function confirmBooking() {
    if (bookingId) await api.patch(`/bookings/${bookingId}`, { status: "confirmed" }).catch(e => { showToast((e as any)?.message || "Operation failed"); console.error(e); });
    setConfirmed(true);
    onStatusChange?.("confirmed");
  }

  async function cancelBooking() {
    if (bookingId) await api.patch(`/bookings/${bookingId}`, { status: "cancelled" }).catch(e => { showToast((e as any)?.message || "Operation failed"); console.error(e); });
    setCancelled(true);
    onStatusChange?.("cancelled");
  }

  async function handleCheckIn() {
    if (bookingId) await api.patch("/bookings/" + bookingId + "/check-in").catch(e => { showToast((e as any)?.message || "Failed to check in"); console.error(e); });
    onStatusChange?.("completed");
  }

  // --- Completed state (from server or just marked via care record) ---
  const isCompleted = status === "completed" || completedLocally;

  if (isCompleted) {
    return (
      <>
        <div className="space-y-3">
          <div className="w-full bg-surface-container-highest text-on-surface-variant rounded-full py-3 font-label font-bold text-sm flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
              check_circle
            </span>
            Visit Completed
          </div>

          {careRecordFiled ? (
            <button
              onClick={() => setShowCareForm(true)}
              className="w-full bg-tertiary-container text-on-tertiary-container rounded-full py-3 font-label font-bold text-sm flex items-center justify-center gap-2 hover:brightness-95 active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
                edit_note
              </span>
              Edit Care Record
            </button>
          ) : (
            <button
              onClick={() => setShowCareForm(true)}
              className="w-full bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
            >
              File Care Record
            </button>
          )}
        </div>

        {showCareForm && bookingId && (
          <CareRecordForm
            bookingId={bookingId}
            mode={careRecordFiled ? "edit" : "amend"}
            defaultType={defaultType}
            defaultAttendantName={staffName ?? ""}
            defaultAttendantRole={staffRole ?? ""}
            initialValues={careRecord}
            onClose={() => setShowCareForm(false)}
            onSuccess={(updated) => {
              setShowCareForm(false);
              setCareRecordFiled(true);
              if (updated) setCareRecord(updated);
            }}
          />
        )}
      </>
    );
  }

  if (status === "cancelled") {
    return (
      <div className="space-y-3">
        <button className="w-full bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20">
          Rebook Appointment
        </button>
      </div>
    );
  }

  if (confirmed) {
    return (
      <div className="space-y-3">
        <div className="w-full bg-tertiary-container text-on-tertiary-container rounded-full py-3 font-label font-bold text-sm flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
            check_circle
          </span>
          Booking Confirmed
        </div>
        <button className="w-full bg-surface-container-highest text-on-surface rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all">
          Reschedule
        </button>
      </div>
    );
  }

  if (cancelled) {
    return (
      <div className="space-y-3">
        <div className="w-full bg-error/10 text-error rounded-full py-3 font-label font-bold text-sm flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
            cancel
          </span>
          Booking Cancelled
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {status === "pending" && (
          <button
            onClick={confirmBooking}
            className="w-full bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            Confirm Booking
          </button>
        )}

        {status === "confirmed" && paymentMethod === "cash" && (
          <button
            onClick={handleCheckIn}
            className="w-full bg-green-600 text-white rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-green-600/30 hover:bg-green-700 flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-base">login</span>
            Check In — Mark as Paid
          </button>
        )}
        {status === "confirmed" && (paymentMethod === undefined || paymentMethod !== "cash") && (
          <button
            onClick={() => setShowCareForm(true)}
            className="w-full bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            Mark as Complete
          </button>
        )}

        <button
          onClick={cancelBooking}
          className="w-full border-2 border-error text-error rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all"
        >
          Cancel Booking
        </button>

        <button className="w-full bg-surface-container-highest text-on-surface rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all">
          Reschedule
        </button>
      </div>

      {showCareForm && bookingId && (
        <CareRecordForm
          bookingId={bookingId}
          mode="complete"
          defaultType={defaultType}
          defaultAttendantName={staffName ?? ""}
          defaultAttendantRole={staffRole ?? ""}
          initialValues={null}
          onClose={() => setShowCareForm(false)}
          onSuccess={(updated) => {
            setShowCareForm(false);
            setCompletedLocally(true);
            setCareRecordFiled(true);
            if (updated) setCareRecord(updated);
            onStatusChange?.("completed");
          }}
        />
      )}
    </>
  );
}
