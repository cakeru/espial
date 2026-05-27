"use client";

import { useState, useEffect } from "react";
import Header from "@/components/Header";
import { api } from "@/lib/api";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { showToast } from "@/lib/toast";

function StarRating({ rating, interactive = false, onChange }: {
  rating: number;
  interactive?: boolean;
  onChange?: (r: number) => void;
}) {
  const [hovered, setHovered] = useState(0);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= (interactive ? (hovered || rating) : rating);
        return (
          <span
            key={n}
            onClick={() => interactive && onChange?.(n)}
            onMouseEnter={() => interactive && setHovered(n)}
            onMouseLeave={() => interactive && setHovered(0)}
            className={`material-symbols-outlined text-xl transition-colors ${
              filled ? "text-tertiary" : "text-outline-variant"
            } ${interactive ? "cursor-pointer hover:scale-110 transition-transform" : ""}`}
            style={{ fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0" }}
          >
            star
          </span>
        );
      })}
    </div>
  );
}

const PET_COLORS = [
  "bg-tertiary-container text-on-tertiary-container",
  "bg-secondary-container text-on-secondary-container",
  "bg-primary-container text-on-primary-container",
];

function ReviewCard({
  review,
  onEdit,
  onDelete,
}: {
  review: any;
  onEdit: (r: any) => void;
  onDelete: (id: string) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const colorIdx = (review.petName?.charCodeAt(0) ?? 0) % PET_COLORS.length;
  const petColor = PET_COLORS[colorIdx];

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.delete(`/reviews/${review.id}`);
      onDelete(review.id);
    } catch (e) {
      showToast((e as any)?.message || "Failed to submit review"); console.error(e);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 space-y-4 shadow-sm hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start gap-4">
        <img
          src={review.shopImage}
          alt={review.shopName}
          className="w-12 h-12 rounded-xl object-cover flex-shrink-0"
        />
        <div className="flex-1 min-w-0">
          <p className="font-headline font-bold text-sm text-on-surface">{review.shopName}</p>
          <p className="text-xs text-on-surface-variant mt-0.5">{review.service} · {review.date}</p>
          <div className="mt-2">
            <StarRating rating={review.rating} />
          </div>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={() => onEdit(review)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-primary transition-all active:scale-95"
            title="Edit review"
          >
            <span className="material-symbols-outlined text-base">edit</span>
          </button>
          {confirmDelete ? (
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-error font-label font-bold">Delete?</span>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-2.5 py-1 rounded-full bg-error text-on-error text-xs font-label font-bold active:scale-95 transition-all disabled:opacity-50"
              >
                {deleting ? "…" : "Yes"}
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                className="px-2.5 py-1 rounded-full border border-outline-variant/30 text-on-surface-variant text-xs font-label font-bold active:scale-95 transition-all"
              >
                No
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDelete(true)}
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-error/10 hover:text-error transition-all active:scale-95"
              title="Delete review"
            >
              <span className="material-symbols-outlined text-base">delete</span>
            </button>
          )}
        </div>
      </div>
      <p className="text-sm text-on-surface-variant font-body leading-relaxed italic">
        &ldquo;{review.body}&rdquo;
      </p>
      <div className="flex items-center gap-2 pt-1">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-label font-bold ${petColor}`}>
          {review.petName}
        </span>
      </div>
    </div>
  );
}

export default function ReviewsPage() {
  const isAuthed = useRequireAuth();
  const [reviews, setReviews] = useState<any[]>([]);
  const [pendingBookings, setPendingBookings] = useState<any[]>([]);
  const [modalBookingId, setModalBookingId] = useState<string | null>(null);
  const [editingReview, setEditingReview] = useState<any | null>(null);
  const [draftRating, setDraftRating] = useState(5);
  const [draftBody, setDraftBody] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!isAuthed) return;
    api.get<{ reviews: any[] }>("/reviews").then(({ reviews: rows }) => {
      setReviews(rows.map((r) => ({
        id: r.id,
        bookingId: r.bookingId,
        shopSlug: r.providerSlug ?? "",
        shopName: r.providerName ?? "",
        shopImage: "/espial.png",
        service: r.serviceName ?? "",
        petName: r.petName ?? "",
        rating: r.rating,
        body: r.body ?? "",
        date: new Date(r.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }),
      })));
    }).catch(e => { showToast((e as any)?.message || "Failed to load reviews"); console.error(e) });

    api.get<{ bookings: any[] }>("/bookings?status=completed").then(({ bookings: rows }) => {
      setPendingBookings(rows.map((b) => ({
        id: b.id,
        shopName: b.providerName ?? "",
        shopImage: "/espial.png",
        service: b.serviceName ?? "",
        date: b.scheduledDate ?? "",
        petName: b.petName ?? "",
        petSpecies: b.petSpecies ?? "dog",
        shopSlug: b.providerSlug ?? b.providerId ?? "",
      })));
    }).catch(e => { showToast((e as any)?.message || "Failed to load reviews"); console.error(e) });
  }, [isAuthed]);

  const reviewedIds = new Set(reviews.map((r) => r.bookingId));
  const unreviewedBookings = pendingBookings.filter((b) => !reviewedIds.has(b.id));
  const modalBooking = pendingBookings.find((b) => b.id === modalBookingId) ?? null;

  function openEdit(review: any) {
    setSubmitError("");
    setEditingReview(review);
    setDraftRating(review.rating);
    setDraftBody(review.body);
  }

  async function submitReview() {
    if (!modalBooking || !draftBody.trim()) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      const { review } = await api.post<{ review: any }>("/reviews", {
        bookingId: modalBooking.id,
        rating: draftRating,
        body: draftBody.trim(),
      });
      const newReview = {
        id: review.id,
        bookingId: modalBooking.id,
        shopSlug: modalBooking.shopSlug,
        shopName: modalBooking.shopName,
        shopImage: modalBooking.shopImage,
        service: modalBooking.service,
        petName: modalBooking.petName,
        rating: draftRating,
        body: draftBody.trim(),
        date: new Date().toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }),
      };
      setReviews((prev) => [newReview, ...prev]);
      setModalBookingId(null);
      setDraftRating(5);
      setDraftBody("");
    } catch (err: any) {
      setSubmitError((err as any)?.message ?? "Couldn't post review. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function saveEdit() {
    if (!editingReview || !draftBody.trim()) return;
    setSubmitting(true);
    setSubmitError("");
    try {
      await api.patch(`/reviews/${editingReview.id}`, {
        rating: draftRating,
        body: draftBody.trim(),
      });
      setReviews((prev) => prev.map((r) =>
        r.id === editingReview.id ? { ...r, rating: draftRating, body: draftBody.trim() } : r
      ));
      setEditingReview(null);
    } catch (err: any) {
      setSubmitError((err as any)?.message ?? "Couldn't save your changes. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function closeModal() {
    setModalBookingId(null);
    setEditingReview(null);
    setDraftRating(5);
    setDraftBody("");
    setSubmitError("");
  }

  const modalOpen = !!(modalBookingId || editingReview);
  const modalTitle = editingReview ? "Edit Review" : "Write a Review";
  const modalSubtitle = editingReview
    ? `${editingReview.shopName} · ${editingReview.service}`
    : modalBooking ? `${modalBooking.shopName} · ${modalBooking.service}` : "";

  return (
    <>
      <Header />
      <main className="pt-24 pb-16 px-12 max-w-3xl mx-auto space-y-10">

        <div>
          <h1 className="text-3xl font-headline font-bold text-on-surface tracking-tight">
            My Reviews
          </h1>
          <p className="text-on-surface-variant mt-1 text-sm font-body">
            Your experiences across Espial sanctuaries
          </p>
        </div>

        {unreviewedBookings.length > 0 && (
          <section>
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">
              Awaiting Your Review
            </p>
            <div className="space-y-3">
              {unreviewedBookings.map((booking) => {
                const petColor = booking.petSpecies === "cat"
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-tertiary-container text-on-tertiary-container";
                return (
                  <div
                    key={booking.id}
                    className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 px-5 py-4 flex items-center gap-4 shadow-sm"
                  >
                    <img
                      src={booking.shopImage}
                      alt={booking.shopName}
                      className="w-12 h-12 rounded-xl object-cover flex-shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="font-headline font-bold text-sm text-on-surface">{booking.shopName}</p>
                      <p className="text-xs text-on-surface-variant mt-0.5">{booking.service} · {booking.date}</p>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-label font-bold mt-1.5 ${petColor}`}>
                        {booking.petName}
                      </span>
                    </div>
                    <button
                      onClick={() => { setSubmitError(""); setModalBookingId(booking.id); setDraftRating(5); setDraftBody(""); }}
                      className="px-4 py-2 border border-outline-variant/30 text-on-surface-variant rounded-full font-label font-bold text-xs hover:border-primary hover:text-primary transition-all active:scale-95 flex-shrink-0"
                    >
                      Write Review
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-4">
            {reviews.length} Review{reviews.length !== 1 ? "s" : ""}
          </p>
          {reviews.length === 0 ? (
            <div className="py-16 text-center">
              <span className="material-symbols-outlined text-5xl text-on-surface-variant/30 block mb-4" style={{ fontVariationSettings: "'FILL' 1" }}>
                star
              </span>
              <p className="text-on-surface-variant font-label font-bold">No reviews yet.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {reviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  onEdit={openEdit}
                  onDelete={(id) => setReviews((prev) => prev.filter((r) => r.id !== id))}
                />
              ))}
            </div>
          )}
        </section>

      </main>

      {/* Write / Edit Review Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-inverse-surface/40 backdrop-blur-sm"
            onClick={closeModal}
          />
          <div className="relative bg-surface-container-lowest rounded-3xl border border-outline-variant/10 shadow-2xl w-full max-w-lg">
            <div className="px-7 py-6 border-b border-outline-variant/10 flex items-center justify-between">
              <div>
                <h3 className="font-headline font-bold text-lg text-on-surface">{modalTitle}</h3>
                {modalSubtitle && (
                  <p className="text-xs text-on-surface-variant mt-0.5">{modalSubtitle}</p>
                )}
              </div>
              <button
                onClick={closeModal}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-base">close</span>
              </button>
            </div>

            <div className="px-7 py-6 space-y-5">
              <div>
                <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-3">
                  Your Rating
                </label>
                <StarRating rating={draftRating} interactive onChange={setDraftRating} />
              </div>
              <div>
                <label className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant block mb-2">
                  Your Review
                </label>
                <textarea
                  value={draftBody}
                  onChange={(e) => setDraftBody(e.target.value)}
                  placeholder="Share your experience…"
                  rows={4}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm font-body focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all resize-none"
                />
              </div>
            </div>

            {submitError && (
              <div className="mx-7 mb-3 flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
                <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
                <p className="text-xs text-error leading-relaxed">{submitError}</p>
              </div>
            )}
            <div className="px-7 py-5 border-t border-outline-variant/10 flex gap-3">
              <button
                onClick={closeModal}
                className="flex-1 border border-outline-variant/30 text-on-surface-variant rounded-full py-3 font-label font-bold text-sm hover:border-primary hover:text-primary transition-all active:scale-95"
              >
                Cancel
              </button>
              <button
                onClick={editingReview ? saveEdit : submitReview}
                disabled={!draftBody.trim() || submitting}
                className="flex-1 bg-gradient-to-r from-primary to-primary-dim text-on-primary rounded-full py-3 font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center gap-2"
              >
                {submitting && <span className="w-3.5 h-3.5 border-2 border-on-primary/40 border-t-on-primary rounded-full animate-spin" />}
                {editingReview ? "Save Changes" : "Submit Review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
