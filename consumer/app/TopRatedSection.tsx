"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

export default function TopRatedSection() {
  const [shops, setShops] = useState<any[] | null>(null); // null = loading

  useEffect(() => {
    api.get<{ shops: any[] }>("/shops?limit=3")
      .then(({ shops: rows }) => setShops(rows))
      .catch(() => setShops([]));
  }, []);

  // Hide section entirely if loaded and empty
  if (shops !== null && shops.length === 0) return null;

  return (
    <section className="bg-surface-container-low py-24">
      <div className="px-12 max-w-screen-2xl mx-auto">
        <div className="flex justify-between items-end mb-16">
          <div className="space-y-4">
            <h2 className="text-4xl font-headline font-bold tracking-tight">
              Top Rated Near You
            </h2>
            <p className="text-on-surface-variant max-w-md">
              The highest-rated pet care providers in your area — grooming, boarding, vet care, and more.
            </p>
          </div>
          <Link
            href="/search"
            className="text-primary font-label font-bold text-sm uppercase tracking-widest border-b-2 border-primary/20 pb-1 hover:border-primary transition-all"
          >
            View All Shops
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {shops === null
            ? // Skeleton cards while loading
              [1, 2, 3].map((i) => (
                <div key={i} className="bg-surface-container-lowest rounded-lg overflow-hidden border border-outline-variant/10 animate-pulse">
                  <div className="h-64 bg-surface-container-high" />
                  <div className="p-8 space-y-4">
                    <div className="flex justify-between items-start gap-4">
                      <div className="h-6 bg-surface-container-high rounded-full w-3/4" />
                      <div className="h-6 bg-surface-container-high rounded-full w-10 flex-shrink-0" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-3 bg-surface-container-high rounded-full" />
                      <div className="h-3 bg-surface-container-high rounded-full w-5/6" />
                      <div className="h-3 bg-surface-container-high rounded-full w-2/3" />
                    </div>
                    <div className="h-12 bg-surface-container-high rounded-full mt-2" />
                  </div>
                </div>
              ))
            : shops.map((shop) => {
                const neighborhood = shop.address?.split(",")[0]?.trim() ?? "";
                const rating = parseFloat(shop.rating ?? "0");
                const hasRating = rating > 0;

                return (
                  <Link
                    key={shop.id}
                    href={`/shop-details/${shop.slug}`}
                    className="block group bg-surface-container-lowest rounded-lg overflow-hidden transition-all duration-300 hover:-translate-y-2 border border-outline-variant/10"
                  >
                    {/* Image */}
                    <div className="h-64 overflow-hidden relative">
                      {shop.imageUrl ? (
                        <img
                          alt={shop.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                          src={shop.imageUrl}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center">
                          <span
                            className="material-symbols-outlined text-7xl text-primary/30"
                            style={{ fontVariationSettings: "'FILL' 1" }}
                          >
                            pets
                          </span>
                        </div>
                      )}
                      {neighborhood && (
                        <div className="absolute top-4 left-4 bg-surface-container-lowest/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-primary tracking-widest uppercase">
                          {neighborhood}
                        </div>
                      )}
                    </div>

                    {/* Body */}
                    <div className="p-8 space-y-4">
                      <div className="flex justify-between items-start gap-3">
                        <h3 className="text-2xl font-headline font-bold leading-tight">{shop.name}</h3>
                        {hasRating && (
                          <div className="flex items-center gap-1 text-tertiary flex-shrink-0">
                            <span
                              className="material-symbols-outlined text-sm"
                              style={{ fontVariationSettings: "'FILL' 1" }}
                            >
                              star
                            </span>
                            <span className="font-bold">{rating.toFixed(1)}</span>
                          </div>
                        )}
                      </div>
                      <p className="text-on-surface-variant text-sm leading-relaxed">
                        {shop.description?.trim()
                          ? shop.description
                          : `Quality pet care in ${shop.address ?? "your area"}.`}
                      </p>
                      <div className="w-full py-4 rounded-full bg-surface-container-low font-label font-bold text-sm text-on-surface group-hover:bg-primary group-hover:text-on-primary transition-all text-center">
                        Check Availability
                      </div>
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
    </section>
  );
}
