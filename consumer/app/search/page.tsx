"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import MapWrapper from "@/components/MapWrapper";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { api } from "@/lib/api";
import { useUserLocation } from "@/lib/location";
import { showToast } from "@/lib/toast";

const SERVICE_TYPES = ["Grooming", "Boarding", "Therapy", "Training", "Veterinary"];

const LOCATION_PRESETS = [
  { label: "Tarlac City, Philippines",  lat: 15.4755, lng: 120.5963 },
  { label: "Manila, Philippines",        lat: 14.5995, lng: 120.9842 },
  { label: "Cebu City, Philippines",     lat: 10.3157, lng: 123.8854 },
  { label: "Davao City, Philippines",    lat: 7.1907,  lng: 125.4553 },
];

function distanceKm(userLat: number, userLng: number, shopLat: number, shopLng: number) {
  const R = 6371;
  const dLat = ((shopLat - userLat) * Math.PI) / 180;
  const dLng = ((shopLng - userLng) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((userLat * Math.PI) / 180) *
      Math.cos((shopLat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function locationLabel(lat: number, lng: number): string {
  let best = LOCATION_PRESETS[0];
  let bestDist = Infinity;
  for (const p of LOCATION_PRESETS) {
    const d = distanceKm(lat, lng, p.lat, p.lng);
    if (d < bestDist) { bestDist = d; best = p; }
  }
  // If within 50km of a preset, use its name; otherwise show raw coords
  return bestDist < 50 ? best.label : `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
}
const AMENITY_OPTIONS = [
  { key: "Organic Treats",    label: "Organic Treats Included" },
  { key: "Live Camera",       label: "24/7 Live Camera Access" },
  { key: "Luxury Suite",      label: "Luxury Suite Upgrades" },
  { key: "Free Parking",      label: "Free Parking" },
  { key: "Air-Conditioned",   label: "Air-Conditioned Facility" },
  { key: "Pet Waiting Area",  label: "Pet Waiting Area" },
  { key: "Walk-in Available", label: "Walk-in Available" },
  { key: "Home Service",      label: "Home Service Available" },
  { key: "Senior Pet Care",   label: "Senior Pet Care" },
];

export default function SearchPage() {
  const [allShops, setAllShops] = useState<any[]>([]);
  const [savedSlugs, setSavedSlugs] = useState<Set<string>>(new Set());
  const [activeService, setActiveService] = useState<string | null>(null);
  const [maxDistance, setMaxDistance] = useState(20);
  const [activeAmenities, setActiveAmenities] = useState<Set<string>>(new Set());
  const [locationQuery, setLocationQuery] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [perksOpen, setPerksOpen] = useState(false);
  const [minPrice, setMinPrice] = useState(0);
  const [maxPrice, setMaxPrice] = useState(5000);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const { lat, lng } = useUserLocation();

  useEffect(() => {
    const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
    if (minPrice > 0) params.set("minPrice", String(minPrice));
    if (maxPrice < 5000) params.set("maxPrice", String(maxPrice));
    api.get<{ shops: any[] }>(`/shops?${params}`).then(({ shops }) => setAllShops(shops)).catch(e => { showToast((e as any)?.message || "Failed to load shops"); console.error(e) });
    api.get<{ shops: any[] }>("/shops/saved").then(({ shops }) => setSavedSlugs(new Set(shops.map((s: any) => s.slug)))).catch(e => { showToast((e as any)?.message || "Failed to load shops"); console.error(e) });
  }, [lat, lng, minPrice, maxPrice]);

  async function toggleSaved(slug: string) {
    if (savedSlugs.has(slug)) {
      await api.delete(`/shops/${slug}/save`).catch(e => { showToast((e as any)?.message || "Failed to unsave shop"); console.error(e) });
      setSavedSlugs((prev) => { const n = new Set(prev); n.delete(slug); return n; });
    } else {
      await api.post(`/shops/${slug}/save`).catch(e => { showToast((e as any)?.message || "Failed to save shop"); console.error(e) });
      setSavedSlugs((prev) => new Set([...prev, slug]));
    }
  }

  function isSaved(slug: string) { return savedSlugs.has(slug); }

  function toggleAmenity(key: string) {
    setActiveAmenities((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  }

  const filteredShops = useMemo(() => {
    return allShops.filter((shop) => {
      if (locationQuery && !shop.name?.toLowerCase().includes(locationQuery.toLowerCase())) return false;
      if (activeService && shop.type?.toLowerCase() !== activeService.toLowerCase()) return false;
      if (activeAmenities.size > 0) {
        for (const amenity of activeAmenities) {
          if (!shop.amenities?.includes(amenity)) return false;
        }
      }
      if (shop.lat && shop.lng && distanceKm(lat, lng, parseFloat(shop.lat), parseFloat(shop.lng)) > maxDistance) return false;
      return true;
    });
  }, [allShops, locationQuery, activeService, activeAmenities, maxDistance, lat, lng]);

  const mapMarkers = filteredShops
    .filter((s) => s.lat && s.lng)
    .map((s) => {
      const dist = distanceKm(lat, lng, parseFloat(s.lat), parseFloat(s.lng));
      return {
        position: [parseFloat(s.lat), parseFloat(s.lng)] as [number, number],
        label: s.name,
        rating: parseFloat(s.rating ?? "0"),
        distance: `${dist.toFixed(1)} km`,
        hours: "",
        href: `/shop-details/${s.slug}`,
      };
    });

  const featuredShop = filteredShops[0];
  const regularShops = filteredShops.slice(1);

  return (
    <>
      <Header />

      <main className="pt-24 min-h-screen">
        {/* Mobile: filter toggle button + bottom-sheet drawer */}
        <div className="md:hidden px-4 pt-4 flex items-center justify-between">
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-surface-container-low text-on-surface font-label font-bold text-sm border border-outline-variant/20 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-base">tune</span>
            Filters
          </button>
          <button
            onClick={() => setShowMap((m) => !m)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-surface-container-low text-on-surface font-label font-bold text-sm border border-outline-variant/20 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-base">{showMap ? "list" : "map"}</span>
            {showMap ? "List" : "Map"}
          </button>
        </div>

        {/* Mobile drawer backdrop */}
        {mobileFiltersOpen && (
          <div
            className="md:hidden fixed inset-0 bg-black/40 z-40"
            onClick={() => setMobileFiltersOpen(false)}
          />
        )}

        <div className="max-w-screen-2xl mx-auto px-4 sm:px-8 md:px-12 pt-8 flex flex-col md:flex-row gap-6 md:gap-12">
          {/* Filters Sidebar — inline on md+, slide-up drawer on mobile */}
          <aside
            className={`${
              mobileFiltersOpen
                ? "fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto bg-surface rounded-t-2xl p-4 shadow-2xl"
                : "hidden md:block"
            } md:relative md:inset-auto md:bg-transparent md:p-0 md:rounded-none md:shadow-none md:max-h-none md:overflow-visible w-full md:w-80 flex-shrink-0`}
          >
            {mobileFiltersOpen && (
              <div className="md:hidden flex items-center justify-between mb-3 pb-3 border-b border-outline-variant/15">
                <p className="font-headline font-bold text-on-surface">Filters</p>
                <button
                  onClick={() => setMobileFiltersOpen(false)}
                  aria-label="Close filters"
                  className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center active:scale-95"
                >
                  <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
                </button>
              </div>
            )}
            <div className="md:sticky md:top-32 flex flex-col gap-4 md:max-h-[calc(100vh-9rem)] md:overflow-y-auto md:pr-1">
              <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 space-y-6">
                <p className="font-label font-bold text-xs uppercase tracking-widest text-on-surface-variant">
                  Refine Your Search
                </p>

                {/* Location */}
                <div className="border-b border-outline-variant/10 pb-6">
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline">location_on</span>
                    <input
                      className="w-full bg-surface-container-low border-none rounded-lg pl-12 pr-4 py-3 focus:ring-2 focus:ring-primary/40 font-body text-sm focus:outline-none"
                      placeholder="Search by name..."
                      type="text"
                      value={locationQuery}
                      onChange={(e) => setLocationQuery(e.target.value)}
                    />
                  </div>
                </div>

                {/* Service Type */}
                <div className="space-y-4 border-b border-outline-variant/10 pb-6">
                  <p className="font-label font-bold text-xs uppercase tracking-widest text-on-surface-variant">Service Type</p>
                  <div className="flex flex-wrap gap-2">
                    {SERVICE_TYPES.map((type) => (
                      <button
                        key={type}
                        onClick={() => setActiveService(activeService === type ? null : type)}
                        className={`px-5 py-2 rounded-full font-label text-sm font-medium active:scale-95 transition-all ${
                          activeService === type
                            ? "bg-primary text-on-primary"
                            : "bg-surface-container-highest text-on-surface hover:bg-surface-container-high"
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Price Range */}
                <div className="space-y-3 border-b border-outline-variant/10 pb-6">
                  <p className="font-label font-bold text-xs uppercase tracking-widest text-on-surface-variant">Price Range</p>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">₱</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="Min"
                        value={minPrice === 0 ? "" : minPrice}
                        onChange={(e) => setMinPrice(e.target.value ? Math.max(0, parseInt(e.target.value)) : 0)}
                        className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg pl-7 pr-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                    <span className="text-on-surface-variant text-sm flex-shrink-0">–</span>
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-sm">₱</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="Max"
                        value={maxPrice === 5000 ? "" : maxPrice}
                        onChange={(e) => setMaxPrice(e.target.value ? Math.max(0, parseInt(e.target.value)) : 5000)}
                        className="w-full bg-surface-container-low border border-outline-variant/30 rounded-lg pl-7 pr-3 py-2 text-sm focus:outline-none focus:border-primary transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Distance Range */}
                <div className="space-y-4 border-b border-outline-variant/10 pb-6">
                  <div className="flex justify-between items-center">
                    <p className="font-label font-bold text-xs uppercase tracking-widest text-on-surface-variant">Distance Range</p>
                    <span className="text-primary font-semibold text-sm">{maxDistance} km</span>
                  </div>
                  <input
                    className="w-full h-1 bg-surface-container-high rounded-full appearance-none accent-primary cursor-pointer"
                    type="range"
                    min={0}
                    max={20}
                    step={0.5}
                    value={maxDistance}
                    onChange={(e) => setMaxDistance(parseFloat(e.target.value))}
                  />
                </div>

                {/* Amenities */}
                <div className="space-y-3">
                  <button
                    onClick={() => setPerksOpen((v) => !v)}
                    className="w-full flex items-center justify-between group"
                  >
                    <span className="font-label font-bold text-xs uppercase tracking-widest text-on-surface-variant">Sanctuary Perks</span>
                    <span className="flex items-center gap-1.5">
                      {activeAmenities.size > 0 && (
                        <span className="text-[10px] font-bold bg-primary text-on-primary rounded-full w-4 h-4 flex items-center justify-center">
                          {activeAmenities.size}
                        </span>
                      )}
                      <span className={`material-symbols-outlined text-sm text-on-surface-variant transition-transform duration-200 ${perksOpen ? "rotate-180" : ""}`}>
                        expand_more
                      </span>
                    </span>
                  </button>
                  {perksOpen && (
                    <div className="space-y-3 pt-1">
                      {AMENITY_OPTIONS.map(({ key, label }) => (
                        <label key={key} className="flex items-center gap-3 cursor-pointer group">
                          <input
                            type="checkbox"
                            checked={activeAmenities.has(key)}
                            onChange={() => toggleAmenity(key)}
                            className="w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary/40"
                          />
                          <span className="text-on-surface group-hover:text-primary transition-colors text-sm">
                            {label}
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Map Toggle */}
              <button
                onClick={() => setShowMap((v) => !v)}
                className="w-full py-4 rounded-xl bg-surface-container-lowest border border-outline-variant/15 flex items-center justify-center gap-3 hover:bg-white transition-all active:scale-95 shadow-[0_8px_32px_rgba(48,51,48,0.04)]"
              >
                <span className="material-symbols-outlined text-primary">map</span>
                <span className="font-label font-bold text-sm text-on-surface">
                  {showMap ? "Hide Map" : "Switch to Interactive Map"}
                </span>
              </button>
            </div>
          </aside>

          {/* Results */}
          <section className="flex-grow pb-24">
            <div className="flex justify-between items-end mb-10">
              <div className="space-y-3">
                <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest">
                    {locationLabel(lat, lng)}
                  </span>
                <h2 className="text-4xl font-headline font-bold text-on-surface tracking-tight">
                  {filteredShops.length} {filteredShops.length === 1 ? "Sanctuary" : "Sanctuaries"} Found
                </h2>
                <p className="text-on-surface-variant text-sm">
                  {filteredShops.length > 0
                    ? "Curated venues available near you — sorted by proximity"
                    : "Try adjusting your filters to find more options"}
                </p>
              </div>
              <div className="flex items-center gap-4 bg-surface-container-low p-1 rounded-full">
                <button
                  onClick={() => setShowMap(false)}
                  className={`px-6 py-2 rounded-full font-label text-sm font-semibold active:scale-95 transition-all ${!showMap ? "bg-surface-container-lowest shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
                >
                  Grid View
                </button>
                <button
                  onClick={() => setShowMap(true)}
                  className={`px-6 py-2 rounded-full font-label text-sm font-semibold active:scale-95 transition-all ${showMap ? "bg-surface-container-lowest shadow-sm" : "text-on-surface-variant hover:text-on-surface"}`}
                >
                  Map Split
                </button>
              </div>
            </div>

            {/* Map View */}
            {showMap && (
              <div className="mb-10 rounded-2xl overflow-hidden border border-outline-variant/10 shadow-sm" style={{ height: 400 }}>
                <MapWrapper center={[lat, lng]} zoom={14} userLocation={[lat, lng]} markers={mapMarkers} />
              </div>
            )}

            {/* No Results */}
            {filteredShops.length === 0 && (
              <div className="flex flex-col items-center justify-center py-24 text-on-surface-variant">
                <span className="material-symbols-outlined text-5xl mb-4 opacity-30">search_off</span>
                <p className="font-headline font-bold text-xl mb-2">No sanctuaries match your filters</p>
                <p className="text-sm">Try widening your distance range or removing some filters.</p>
                <button
                  onClick={() => { setActiveService(null); setMaxDistance(20); setActiveAmenities(new Set()); setLocationQuery(""); setMinPrice(0); setMaxPrice(5000); }}
                  className="mt-6 px-6 py-2.5 rounded-full bg-primary text-on-primary font-label font-bold text-sm active:scale-95 transition-all"
                >
                  Clear All Filters
                </button>
              </div>
            )}

            {/* Shop Grid */}
            {filteredShops.length > 0 && (
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Featured Card */}
                {featuredShop && (
                  <div className="group bg-surface-container-lowest rounded-xl overflow-hidden hover:shadow-[0_12px_40px_rgba(48,51,48,0.08)] transition-all duration-500 xl:col-span-2 flex flex-col lg:flex-row border border-outline-variant/5">
                    <div className="lg:w-2/5 h-80 lg:h-auto overflow-hidden relative">
                      <img
                        alt={featuredShop.name ?? featuredShop.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        src={featuredShop.imageUrl ?? "/espial.png"}
                      />
                      <div className="absolute top-6 left-6 bg-tertiary-fixed text-on-tertiary-fixed px-4 py-1.5 rounded-full font-label text-xs font-bold uppercase tracking-widest shadow-lg">
                        Featured Studio
                      </div>
                    </div>
                    <div className="p-10 flex flex-col justify-between lg:w-3/5">
                      <div>
                        <div className="flex justify-between items-start mb-4">
                          <h3 className="text-3xl font-headline font-bold text-on-surface">{featuredShop.name ?? featuredShop.label}</h3>
                          <div className="flex items-center gap-1 text-tertiary">
                            <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                            <span className="font-bold">{parseFloat(String(featuredShop.rating ?? 0))}</span>
                          </div>
                        </div>
                        <p className="text-on-surface-variant leading-relaxed text-lg mb-8 italic">
                          &quot;{featuredShop.description}&quot;
                        </p>
                        <div className="flex gap-4 mb-8 flex-wrap">
                          {(featuredShop.amenities as string[] | null)?.slice(0, 2).map((amenity: string) => (
                            <span key={amenity} className="flex items-center gap-2 text-sm text-on-surface font-medium bg-surface-container-low px-4 py-2 rounded-full">
                              <span className="material-symbols-outlined text-primary scale-75">spa</span>
                              {amenity}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between border-t border-outline-variant/10 pt-6">
                        <div>
                          <p className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-widest mb-1">Pricing</p>
                          <p className="text-2xl font-headline font-bold text-primary">{featuredShop.minPrice ? `₱${(featuredShop.minPrice / 100).toLocaleString()}+` : "See prices"}</p>
                        </div>
                        <Link href={`/shop-details/${featuredShop.slug}`} className="bg-primary text-on-primary px-8 py-3 rounded-full font-label font-bold hover:shadow-lg hover:shadow-primary/20 transition-all active:scale-95">
                          Book Studio
                        </Link>
                      </div>
                    </div>
                  </div>
                )}

                {/* Regular Cards */}
                {regularShops.map((shop) => (
                  <div key={shop.id} className="bg-surface-container-lowest rounded-lg p-6 flex flex-col group border border-outline-variant/5">
                    <div className="aspect-[4/3] rounded-lg overflow-hidden mb-6 relative">
                      <img
                        alt={shop.name ?? shop.label}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                        src={shop.imageUrl ?? "/espial.png"}
                      />
                      <div className="absolute top-4 left-4 bg-surface-container-lowest/90 backdrop-blur px-3 py-1 rounded-full text-xs font-bold text-primary tracking-widest uppercase">
                        {shop.category}
                      </div>
                      <button
                        onClick={(e) => { e.preventDefault(); toggleSaved(shop.slug); }}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/80 backdrop-blur-md flex items-center justify-center text-primary hover:bg-white transition-all active:scale-95 shadow-sm"
                      >
                        <span className="material-symbols-outlined" style={isSaved(shop.slug) ? { fontVariationSettings: "'FILL' 1" } : {}}>favorite</span>
                      </button>
                    </div>
                    <div className="flex-grow">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-label font-bold text-on-surface-variant uppercase tracking-widest">
                          {shop.hours}
                        </span>
                        <div className="flex items-center gap-1 text-tertiary text-sm">
                          <span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                          <span className="font-bold">{parseFloat(String(shop.rating ?? 0))}</span>
                        </div>
                      </div>
                      <h3 className="text-xl font-headline font-bold text-on-surface mb-2">{shop.name ?? shop.label}</h3>
                      <p className="text-sm text-on-surface-variant line-clamp-2 mb-6">{shop.description}</p>
                    </div>
                    <div className="flex justify-between items-center pt-4 border-t border-outline-variant/10">
                      <div className="flex items-center gap-1.5 text-sm text-on-surface-variant">
                        <span className="material-symbols-outlined text-base">near_me</span>
                        <span className="font-medium">
                          {shop.lat && shop.lng
                            ? `${distanceKm(lat, lng, parseFloat(shop.lat), parseFloat(shop.lng)).toFixed(1)} km away`
                            : ""}
                        </span>
                      </div>
                      <Link href={'/shop-details/'+shop.slug} className="bg-surface-container-low text-on-surface px-5 py-2 rounded-full font-label font-bold text-sm group-hover:bg-primary group-hover:text-on-primary transition-all active:scale-95">
                        Book →
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <Footer />
    </>
  );
}
