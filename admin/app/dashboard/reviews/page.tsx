"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import { api } from "../lib/api";

type RatingFilter = "all" | "5" | "4" | "low";

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`material-symbols-outlined text-base ${n <= rating ? "text-tertiary" : "text-outline-variant"}`}
          style={{ fontVariationSettings: n <= rating ? "'FILL' 1" : "'FILL' 0" }}>
          star
        </span>
      ))}
    </div>
  );
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [ratingFilter, setRatingFilter] = useState<RatingFilter>("all");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [searchQ, setSearchQ] = useState("");

  useEffect(() => {
    api.get<{ reviews: any[] }>("/reviews").then(({ reviews: rows }) => setReviews(rows)).catch(console.error);
  }, []);

  async function handleFlag(id: string) {
    await api.post(`/reviews/${id}/flag`).catch(console.error);
    setReviews((prev) => prev.map((r) => r.id === id ? { ...r, flagged: true } : r));
  }
  async function handleRemove(id: string) {
    await api.delete(`/reviews/${id}`).catch(console.error);
    setReviews((prev) => prev.filter((r) => r.id !== id));
  }

  const filtered = reviews.filter((r) => {
    if (flaggedOnly && !r.flagged) return false;
    if (ratingFilter === "5" && r.rating !== 5) return false;
    if (ratingFilter === "4" && r.rating !== 4) return false;
    if (ratingFilter === "low" && r.rating > 3) return false;
    if (searchQ) {
      const q = searchQ.toLowerCase();
      if (!r.providerName.toLowerCase().includes(q) && !r.consumerName.toLowerCase().includes(q) && !r.body.toLowerCase().includes(q)) return false;
    }
    return true;
  });

  return (
    <>
      <AdminHeader title="Reviews" breadcrumb="Admin Portal" onSearch={setSearchQ} />

      <main className="px-8 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-headline font-bold text-on-surface tracking-tight">Platform Reviews</h2>
            <p className="text-sm text-on-surface-variant mt-1">{reviews.filter((r) => r.flagged).length} flagged · {reviews.length} total</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3 mb-8">
          <div className="flex gap-2">
            {([["all", "All Ratings"], ["5", "5 ★"], ["4", "4 ★"], ["low", "≤ 3 ★"]] as [RatingFilter, string][]).map(([v, l]) => (
              <button key={v} onClick={() => setRatingFilter(v)}
                className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 ${
                  ratingFilter === v ? "bg-primary text-on-primary" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-primary/30"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <button
            onClick={() => setFlaggedOnly((v) => !v)}
            className={`px-4 py-2 rounded-full font-label font-bold text-sm transition-all active:scale-95 flex items-center gap-1.5 ${
              flaggedOnly ? "bg-error text-on-error" : "bg-surface-container-lowest border border-outline-variant/20 text-on-surface-variant hover:border-error/30"
            }`}
          >
            <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>flag</span>
            Flagged Only
          </button>
        </div>

        {/* Reviews Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {filtered.length === 0 ? (
            <div className="col-span-2 py-16 text-center text-on-surface-variant">
              <span className="material-symbols-outlined text-5xl opacity-30 block mb-3" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
              <p className="font-label font-bold text-sm">No reviews match your filters</p>
            </div>
          ) : (
            filtered.map((review) => (
              <div
                key={review.id}
                className={`rounded-2xl border p-6 flex flex-col gap-4 editorial-shadow transition-all duration-200 ${
                  review.flagged
                    ? "bg-error/5 border-error/20"
                    : "bg-surface-container-lowest border-outline-variant/10"
                }`}
              >
                {/* Provider + flag indicator */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-headline font-bold text-sm text-on-surface">{review.providerName}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{review.serviceName} · {new Date(review.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}</p>
                    <div className="mt-2">
                      <StarRating rating={review.rating} />
                    </div>
                  </div>
                  {review.flagged && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-label font-bold bg-error/10 text-error flex-shrink-0">
                      <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: "'FILL' 1" }}>flag</span>
                      Flagged
                    </span>
                  )}
                </div>

                {/* Review body */}
                <p className="text-sm text-on-surface-variant font-body leading-relaxed italic">
                  &ldquo;{review.body}&rdquo;
                </p>

                {/* Consumer + pet */}
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full text-xs font-label font-bold bg-secondary-container text-on-secondary-container">
                    {review.consumerName}
                  </span>
                  <span className="text-xs text-on-surface-variant">for {review.petName}</span>
                </div>

                {/* Actions */}
                <div className="flex gap-2 border-t border-outline-variant/10 pt-3">
                  <button
                    onClick={() => handleFlag(review.id)}
                    className={`flex-1 py-2 rounded-full font-label font-bold text-xs active:scale-95 transition-all flex items-center justify-center gap-1.5 ${
                      review.flagged
                        ? "border border-outline-variant/30 text-on-surface-variant hover:bg-surface-container"
                        : "border border-error/30 text-error hover:bg-error/5"
                    }`}
                  >
                    <span className="material-symbols-outlined text-xs" style={{ fontVariationSettings: review.flagged ? "'FILL' 0" : "'FILL' 1" }}>flag</span>
                    {review.flagged ? "Unflag" : "Flag"}
                  </button>
                  <button
                    onClick={() => handleRemove(review.id)}
                    className="flex-1 py-2 rounded-full border border-error/30 text-error font-label font-bold text-xs hover:bg-error/5 active:scale-95 transition-all flex items-center justify-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-xs">delete</span>
                    Remove
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

      </main>
    </>
  );
}
