"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import MapWrapper from "@/components/MapWrapper";
import { api } from "@/lib/api";
import { useUserLocation } from "@/lib/location";
import { showToast } from "@/lib/toast";

function distanceKm(userLat: number, userLng: number, lat: number, lng: number) {
  const R = 6371;
  const dLat = ((lat - userLat) * Math.PI) / 180;
  const dLng = ((lng - userLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((userLat * Math.PI) / 180) *
      Math.cos((lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function StudiosNearbySection() {
  const { lat, lng } = useUserLocation();
  const [shops, setShops] = useState<any[]>([]);

  useEffect(() => {
    api
      .get<{ shops: any[] }>(`/shops?lat=${lat}&lng=${lng}&limit=20`)
      .then(({ shops: s }) => setShops(s))
      .catch(e => { showToast((e as any)?.message || "Failed to load nearby studios"); console.error(e) });
  }, [lat, lng]);

  const markers = shops
    .filter((s) => s.lat && s.lng)
    .map((s) => ({
      position: [parseFloat(s.lat), parseFloat(s.lng)] as [number, number],
      label: s.name,
      rating: parseFloat(s.rating ?? "0"),
      distance:
        s.lat && s.lng
          ? `${distanceKm(lat, lng, parseFloat(s.lat), parseFloat(s.lng)).toFixed(1)} km`
          : "",
      hours: "",
      href: `/shop-details/${s.slug}`,
    }));

  return (
    <section className="px-12 py-24 max-w-screen-2xl mx-auto">
      <div className="bg-surface-container-low rounded-xl overflow-hidden shadow-sm flex flex-col md:flex-row h-[700px]">
        <div className="w-full md:w-1/3 p-12 bg-surface-container-lowest flex flex-col justify-between">
          <div>
            <h2 className="text-4xl font-headline font-bold tracking-tight mb-4">Studios Nearby</h2>
            <p className="text-on-surface-variant mb-8">
              We&apos;ve mapped out the finest pet care experts in your neighborhood.
            </p>
            <div className="space-y-3 overflow-y-auto max-h-80 pr-1">
              {shops.slice(0, 12).map((shop, i) => {
                const dist =
                  shop.lat && shop.lng
                    ? `${distanceKm(lat, lng, parseFloat(shop.lat), parseFloat(shop.lng)).toFixed(1)} km`
                    : "";
                return (
                  <Link
                    key={shop.id ?? i}
                    href={`/shop-details/${shop.slug}`}
                    className={`flex items-start gap-4 p-4 rounded-lg transition-colors hover:bg-surface-container-low group ${
                      i === 0 ? "bg-surface-container-low border-l-4 border-primary" : ""
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined ${
                        i === 0 ? "text-primary" : "text-on-surface-variant group-hover:text-primary"
                      } transition-colors`}
                    >
                      location_on
                    </span>
                    <div>
                      <p className="font-bold group-hover:text-primary transition-colors">{shop.name}</p>
                      <p className="text-xs text-on-surface-variant">{dist && `${dist} away`}</p>
                    </div>
                  </Link>
                );
              })}
              {shops.length === 0 && (
                <p className="text-sm text-on-surface-variant">Loading studios…</p>
              )}
            </div>
          </div>
          <div className="pt-8 border-t border-outline-variant/10">
            <Link
              href="/search"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full border-2 border-primary text-primary font-label font-bold text-sm hover:bg-primary hover:text-on-primary active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined text-base">search</span>
              Search Another Area
            </Link>
          </div>
        </div>
        <div className="flex-1 relative overflow-hidden min-h-0">
          <MapWrapper
            center={[lat, lng]}
            zoom={14}
            userLocation={[lat, lng]}
            markers={markers}
          />
        </div>
      </div>
    </section>
  );
}
