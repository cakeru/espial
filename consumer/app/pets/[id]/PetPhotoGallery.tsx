"use client";

import { useState, useEffect } from "react";
import { api } from "@/lib/api";

type GalleryItem = { id?: string; url: string };

type Props = {
  petId: string;
  items: GalleryItem[];
  petName: string;
  onDeleted?: (photoId: string) => void;
};

export default function PetPhotoGallery({ petId, items, petName, onDeleted }: Props) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Reset transient state when the lightbox closes or the visible photo changes
  useEffect(() => {
    setConfirming(false);
    setDeleteError("");
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") setLightboxIndex((i) => (i === null ? 0 : (i + 1) % items.length));
      if (e.key === "ArrowLeft") setLightboxIndex((i) => (i === null ? 0 : (i - 1 + items.length) % items.length));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [lightboxIndex, items.length]);

  const current = lightboxIndex !== null ? items[lightboxIndex] : null;
  const canDelete = !!current?.id;

  async function handleDelete() {
    if (!current?.id || lightboxIndex === null) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/pets/${petId}/photos/${current.id}`);
      onDeleted?.(current.id);
      // Advance: if this was the last photo, close; otherwise stay on the same index
      // (the parent will re-render with one fewer item; if we were at the end, clamp).
      const nextLen = items.length - 1;
      if (nextLen <= 0) setLightboxIndex(null);
      else if (lightboxIndex >= nextLen) setLightboxIndex(nextLen - 1);
    } catch (e: any) {
      setDeleteError((e as any)?.message ?? "Failed to delete photo.");
    } finally {
      setDeleting(false);
      setConfirming(false);
    }
  }

  return (
    <>
      {/* Thumbnail strip */}
      <div className="flex gap-3 overflow-x-auto pb-1">
        {items.map((item, i) => (
          <button
            key={item.id ?? i}
            onClick={() => setLightboxIndex(i)}
            className="flex-shrink-0 w-24 h-24 rounded-xl overflow-hidden active:scale-95 transition-all ring-2 ring-transparent hover:ring-primary/40 focus:outline-none"
          >
            <img
              src={item.url}
              alt={`${petName} photo ${i + 1}`}
              className="w-full h-full object-cover"
            />
          </button>
        ))}
      </div>

      {/* Lightbox */}
      {lightboxIndex !== null && current && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4">
          <button
            className="absolute inset-0 w-full h-full cursor-default"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close lightbox"
          />

          {/* Close */}
          <button
            onClick={() => setLightboxIndex(null)}
            className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all active:scale-95 z-10"
          >
            <span className="material-symbols-outlined text-white text-xl">close</span>
          </button>

          {/* Delete (only on photos that came from the gallery, not the profile pic) */}
          {canDelete && (
            <button
              onClick={(e) => { e.stopPropagation(); setConfirming(true); }}
              className="absolute top-5 right-20 w-10 h-10 rounded-full bg-white/10 hover:bg-error/40 flex items-center justify-center transition-all active:scale-95 z-10"
              aria-label="Delete photo"
            >
              <span className="material-symbols-outlined text-white text-xl">delete</span>
            </button>
          )}

          {/* Index indicator */}
          <span className="absolute top-5 left-1/2 -translate-x-1/2 text-white/60 text-sm font-label font-bold z-10">
            {lightboxIndex + 1} / {items.length}
          </span>

          {/* Prev */}
          <button
            onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex - 1 + items.length) % items.length); }}
            className="absolute left-5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all active:scale-95 z-10"
          >
            <span className="material-symbols-outlined text-white text-xl">chevron_left</span>
          </button>

          {/* Image */}
          <img
            src={current.url}
            alt={`${petName} photo ${lightboxIndex + 1}`}
            className="relative z-10 max-w-2xl w-full max-h-[80vh] object-contain rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          />

          {/* Next */}
          <button
            onClick={(e) => { e.stopPropagation(); setLightboxIndex((lightboxIndex + 1) % items.length); }}
            className="absolute right-5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-all active:scale-95 z-10"
          >
            <span className="material-symbols-outlined text-white text-xl">chevron_right</span>
          </button>

          {/* Confirm overlay */}
          {confirming && (
            <div
              className="absolute inset-x-0 bottom-0 z-20 px-6 pb-8 pt-6 bg-gradient-to-t from-black/90 to-transparent flex justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bg-surface-container-lowest rounded-2xl px-6 py-5 max-w-sm w-full shadow-2xl">
                <p className="font-headline font-bold text-base text-on-surface mb-1">Delete this photo?</p>
                <p className="text-sm text-on-surface-variant mb-4">This can&rsquo;t be undone.</p>
                {deleteError && (
                  <p className="text-xs text-error mb-3">{deleteError}</p>
                )}
                <div className="flex gap-3">
                  <button
                    onClick={handleDelete}
                    disabled={deleting}
                    className="flex-1 py-2.5 rounded-full bg-error text-on-error font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-60"
                  >
                    {deleting ? "Deleting…" : "Delete"}
                  </button>
                  <button
                    onClick={() => setConfirming(false)}
                    disabled={deleting}
                    className="flex-1 py-2.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
