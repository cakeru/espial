"use client";

import { useState, useEffect, use } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import Header from "@/components/Header";
import GallerySection from "./GallerySection";
import ShopBookingFlow from "./ShopBookingFlow";
import Footer from "@/components/Footer";
import MapWrapper from "@/components/MapWrapper";
import { useUserLocation } from "@/lib/location";

type AmenityConfig = { icon: string; label: string; bg: string; iconColor: string };

const AMENITY_CONFIG: Record<string, AmenityConfig> = {
  "Live Camera":       { icon: "camera_outdoor",    label: "Live Camera",       bg: "bg-secondary-container/30", iconColor: "text-secondary" },
  "Luxury Suite":      { icon: "king_bed",           label: "Luxury Suite",      bg: "bg-tertiary-container/20",  iconColor: "text-tertiary" },
  "Free Parking":      { icon: "local_parking",      label: "Free Parking",      bg: "bg-primary/10",             iconColor: "text-primary" },
  "Air-Conditioned":   { icon: "ac_unit",            label: "Air-Conditioned",   bg: "bg-secondary-container/30", iconColor: "text-secondary" },
  "Organic Treats":    { icon: "eco",                label: "Organic Treats",    bg: "bg-tertiary-container/20",  iconColor: "text-tertiary" },
  "Pet Waiting Area":  { icon: "chair",              label: "Pet Waiting Area",  bg: "bg-primary/10",             iconColor: "text-primary" },
  "Walk-in Available": { icon: "directions_walk",    label: "Walk-in Available", bg: "bg-secondary-container/30", iconColor: "text-secondary" },
  "Home Service":      { icon: "home",               label: "Home Service",      bg: "bg-primary/10",             iconColor: "text-primary" },
  "Senior Pet Care":   { icon: "elderly",            label: "Senior Pet Care",   bg: "bg-tertiary-container/20",  iconColor: "text-tertiary" },
};

const AMENITY_FALLBACKS: AmenityConfig[] = [
  { icon: "pets",          label: "Pet-Friendly",  bg: "bg-secondary-container/30", iconColor: "text-secondary" },
  { icon: "shutter_speed", label: "Quiet Mode",    bg: "bg-tertiary-container/20",  iconColor: "text-tertiary" },
  { icon: "spa",           label: "Expert Care",   bg: "bg-primary/10",             iconColor: "text-primary" },
];

const SERVICE_ICONS: Record<string, string> = {
  grooming: "content_cut",
  vet: "vaccines",
  boarding: "king_bed",
  daycare: "wb_sunny",
  training: "school",
};

const SERVICE_COLORS: Record<string, string> = {
  grooming: "bg-tertiary-container/20 text-tertiary",
  vet: "bg-secondary-container/30 text-secondary",
  boarding: "bg-tertiary-container/20 text-tertiary",
  daycare: "bg-primary/10 text-primary",
  training: "bg-secondary-container/30 text-secondary",
};

function mapShop(raw: any) {
  const detailServices = (raw.services ?? []).map((s: any) => {
    const cat = (s.category ?? "grooming").toLowerCase();
    const priceNum = Math.round((s.priceCentavos ?? 0) / 100);
    return {
      ...s,
      name: s.name,
      description: s.description ?? "",
      price: `₱${priceNum.toLocaleString()}`,
      duration: s.durationMins ? `${s.durationMins} min` : "",
      colorClass: SERVICE_COLORS[cat] ?? "bg-surface-container/30 text-on-surface-variant",
      icon: SERVICE_ICONS[cat] ?? "spa",
    };
  });

  const minPrice = detailServices.length > 0
    ? Math.min(...detailServices.map((s: any) => parseFloat(s.price.replace(/[₱,]/g, "")) || 0))
    : 0;

  const todayHours = (() => {
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const today = days[new Date().getDay()];
    const h = (raw.hours ?? []).find((h: any) => h.dayOfWeek === today);
    if (!h || h.isClosed) return "Closed today";
    return `Open ${h.openTime ?? "09:00"} – ${h.closeTime ?? "18:00"}`;
  })();

  return {
    ...raw,
    label: raw.name,
    category: raw.type,
    image: raw.imageUrl ?? "/espial_homepage.png",
    longDescription: raw.description ?? "",
    openHours: todayHours,
    detailServices,
    startingPrice: minPrice > 0 ? `₱${minPrice.toLocaleString()}` : "—",
    gallery: raw.galleryImages ?? [],
    amenities: raw.amenities ?? [],
  };
}

export default function ShopDetailsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [shop, setShop] = useState<any | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { lat: userLat, lng: userLng } = useUserLocation();
  useEffect(() => {
    Promise.all([
      api.get<{ shop: any }>(`/shops/${slug}`),
      api.get<{ reviews: any[] }>(`/shops/${slug}/reviews`),
    ])
      .then(([{ shop: raw }, { reviews: revs }]) => {
        setShop(mapShop(raw));
        setReviews(revs ?? []);
      })
      .catch(() => setShop(null))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <>
        <Header />
        <main className="pt-40 pb-20 px-12 max-w-screen-2xl mx-auto text-on-surface-variant text-sm">
          Loading sanctuary details…
        </main>
      </>
    );
  }

  if (!shop) {
    return (
      <>
        <Header />
        <main className="pt-40 pb-20 px-12 max-w-screen-2xl mx-auto">
          <p className="text-on-surface-variant text-sm">Sanctuary not found.</p>
          <Link href="/search" className="text-primary font-label font-bold text-sm mt-4 inline-block">← Back to Search</Link>
        </main>
      </>
    );
  }

  const avgRating = reviews.length
    ? (reviews.reduce((s: number, r: any) => s + r.rating, 0) / reviews.length).toFixed(1)
    : null;

  const shopLat = shop.lat ? parseFloat(shop.lat) : null;
  const shopLng = shop.lng ? parseFloat(shop.lng) : null;

  // Build exactly 3 amenity cards: mapped from provider's set amenities, padded with fallbacks
  const bentoAmenities = (() => {
    const mapped = (shop.amenities as string[])
      .filter((a) => AMENITY_CONFIG[a])
      .map((a) => AMENITY_CONFIG[a]);
    const fallbackIter = AMENITY_FALLBACKS.filter(
      (f) => !mapped.some((m) => m.label === f.label)
    );
    const combined = [...mapped, ...fallbackIter];
    return combined.slice(0, 3);
  })();

  return (
    <>
      <Header />

      <main className="pt-24 pb-20">
        {/* Hero Section */}
        <section className="max-w-screen-2xl mx-auto px-12 grid grid-cols-1 md:grid-cols-12 gap-12 items-end mb-20">
          <div className="md:col-span-8 relative">
            <div className="overflow-hidden rounded-xl h-[500px]">
              <img
                alt={shop.label}
                className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
                src={shop.image}
                data-alt={`${shop.label} — ${shop.category} sanctuary in Tarlac City`}
              />
            </div>
            <div className="absolute -bottom-10 left-10 bg-surface-container-lowest p-8 rounded-lg editorial-shadow max-w-md pointer-events-none">
              <div className="flex items-center gap-2 mb-2">
                <span className="bg-tertiary-container/20 text-tertiary px-3 py-1 rounded-full text-xs font-bold uppercase tracking-widest">
                  {shop.category}
                </span>
                <div className="flex items-center text-tertiary ml-auto">
                  <span className="material-symbols-outlined text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  <span className="text-sm font-bold ml-1">{parseFloat(String(shop.rating ?? 0)).toFixed(1)}</span>
                </div>
              </div>
              <h1 className="font-headline text-4xl md:text-5xl font-extrabold text-on-surface tracking-tight mb-3 leading-tight">
                {shop.label.split(" ").slice(0, -1).join(" ")}{" "}
                <span className="text-primary italic">{shop.label.split(" ").at(-1)}.</span>
              </h1>
              <p className="text-on-surface-variant text-sm leading-relaxed mb-4">{shop.longDescription}</p>
              <div className="flex items-center gap-4 text-xs font-semibold text-on-surface-variant">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-base">location_on</span>
                  {shop.address}
                </span>
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-base">schedule</span>
                  {shop.openHours}
                </span>
              </div>
            </div>
          </div>

          {/* Bento-style Feature Cards */}
          <div className="md:col-span-4 grid grid-cols-2 gap-4">

            {/* Card 1 — Featured service (full width, tall) */}
            <div className="col-span-2 bg-surface-container-low rounded-2xl p-6 flex flex-col justify-between min-h-[160px]">
              <span className="material-symbols-outlined text-primary text-3xl">spa</span>
              <div>
                <h3 className="font-headline font-bold text-lg leading-tight">
                  {shop.detailServices[0]?.name ?? `${shop.category} Care`}
                </h3>
                <p className="text-xs text-on-surface-variant mt-1 leading-relaxed line-clamp-2">
                  {shop.detailServices[0]?.description ?? "Premium bespoke care for your companion."}
                </p>
              </div>
            </div>

            {/* Cards 2 & 3 — Two small amenity cards side by side */}
            {bentoAmenities.slice(0, 2).map((amenity) => (
              <div key={amenity.label} className={`${amenity.bg} rounded-2xl p-5 flex flex-col justify-between min-h-[110px]`}>
                <span className={`material-symbols-outlined text-2xl ${amenity.iconColor}`}
                  style={{ fontVariationSettings: "'FILL' 1" }}>
                  {amenity.icon}
                </span>
                <h3 className="font-headline font-bold text-sm leading-tight">{amenity.label}</h3>
              </div>
            ))}

            {/* Card 4 — Third amenity, full width */}
            {bentoAmenities[2] && (
              <div className={`col-span-2 ${bentoAmenities[2].bg} rounded-2xl p-5 flex items-center gap-5 min-h-[80px]`}>
                <span className={`material-symbols-outlined text-3xl flex-shrink-0 ${bentoAmenities[2].iconColor}`}
                  style={{ fontVariationSettings: "'FILL' 1" }}>
                  {bentoAmenities[2].icon}
                </span>
                <h3 className="font-headline font-bold text-base">{bentoAmenities[2].label}</h3>
              </div>
            )}

          </div>
        </section>

        {/* Gallery */}
        {/* Gallery + Reviews side-by-side */}
        {(shop.gallery.length >= 1 || reviews.length > 0) && (
          <section className="max-w-screen-2xl mx-auto px-12 mb-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">

            {/* Left — Gallery */}
            {shop.gallery.length >= 1 && (
              <div className="lg:col-span-7">
                <h2 className="font-headline text-2xl font-bold tracking-tight mb-8 flex items-center gap-3">
                  The Experience{" "}
                  <span className="h-px bg-outline-variant flex-grow opacity-30"></span>
                </h2>
                <GallerySection images={shop.gallery} shopName={shop.label} />
              </div>
            )}

            {/* Right — Reviews */}
            {reviews.length > 0 && (
              <div className={shop.gallery.length >= 1 ? "lg:col-span-5" : "lg:col-span-12"}>
                <div className="flex items-center justify-between mb-8">
                  <h2 className="font-headline text-2xl font-bold tracking-tight">What Pet Parents Say</h2>
                  {avgRating && (
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <span
                          key={n}
                          className="material-symbols-outlined text-base text-tertiary"
                          style={{ fontVariationSettings: n <= Math.round(Number(avgRating)) ? "'FILL' 1" : "'FILL' 0" }}
                        >
                          star
                        </span>
                      ))}
                      <span className="font-headline font-bold text-base text-on-surface ml-1">{avgRating}</span>
                    </div>
                  )}
                </div>
                <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
                  {reviews.map((review: any) => (
                    <div key={review.id} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-5 space-y-3 editorial-shadow">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-label font-bold text-sm text-on-surface">
                            {review.consumerName ?? "Pet Parent"}
                          </p>
                          {review.petName && (
                            <p className="text-xs text-on-surface-variant">{review.petName}{review.petBreed ? ` · ${review.petBreed}` : ""}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-0.5 flex-shrink-0">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <span
                              key={n}
                              className="material-symbols-outlined text-sm text-tertiary"
                              style={{ fontVariationSettings: n <= review.rating ? "'FILL' 1" : "'FILL' 0" }}
                            >
                              star
                            </span>
                          ))}
                        </div>
                      </div>
                      {review.body && (
                        <p className="text-sm text-on-surface-variant font-body leading-relaxed italic">
                          &ldquo;{review.body}&rdquo;
                        </p>
                      )}
                      <p className="text-[10px] uppercase tracking-widest text-outline">
                        {review.date ?? new Date(review.createdAt).toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" })}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-on-surface-variant mt-3">{reviews.length} review{reviews.length !== 1 ? "s" : ""}</p>
              </div>
            )}
          </section>
        )}

        {/* Service Selection + Booking Widget */}
        <ShopBookingFlow shop={shop} />

        {/* Location */}
        {shopLat && shopLng && (
          <section className="max-w-screen-2xl mx-auto px-12 mt-16">
            <h2 className="font-headline text-2xl font-bold tracking-tight mb-8 flex items-center gap-3">
              How to Find Us
              <span className="h-px bg-outline-variant flex-grow opacity-30" />
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Map */}
              <div className="lg:col-span-8 rounded-2xl overflow-hidden border border-outline-variant/10 shadow-sm" style={{ height: 320 }}>
                <MapWrapper
                  center={[shopLat, shopLng]}
                  zoom={16}
                  userLocation={[userLat, userLng]}
                  markers={[{ position: [shopLat, shopLng], label: shop.label }]}
                />
              </div>

              {/* Info card */}
              <div className="lg:col-span-4 bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 flex flex-col justify-between shadow-sm">
                <div className="space-y-5">
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>location_on</span>
                    <div>
                      <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Address</p>
                      <p className="text-sm font-body text-on-surface leading-relaxed">{shop.address}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="material-symbols-outlined text-primary mt-0.5">schedule</span>
                    <div>
                      <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Hours Today</p>
                      <p className="text-sm font-body text-on-surface">{shop.openHours}</p>
                    </div>
                  </div>
                  {shop.contact && (
                    <div className="flex items-start gap-3">
                      <span className="material-symbols-outlined text-primary mt-0.5">call</span>
                      <div>
                        <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Contact</p>
                        <p className="text-sm font-body text-on-surface">{shop.contact}</p>
                      </div>
                    </div>
                  )}
                </div>
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${shopLat},${shopLng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 flex items-center justify-center gap-2 w-full py-3 rounded-full border-2 border-primary text-primary font-label font-bold text-sm hover:bg-primary hover:text-on-primary active:scale-95 transition-all"
                >
                  <span className="material-symbols-outlined text-base">directions</span>
                  Get Directions
                </a>
              </div>
            </div>
          </section>
        )}
      </main>

      <Footer />
    </>
  );
}
