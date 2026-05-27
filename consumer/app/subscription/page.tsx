"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PaymentMethodSelector from "@/components/PaymentMethodSelector";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { api } from "@/lib/api";

type Subscription = {
  id: string;
  plan: "flexible" | "annual";
  status: string;
  startedAt: string | null;
  expiresAt: string | null;
  nextBookingDate: string | null;
  skipNextBooking: boolean;
  preferredShopSlug: string | null;
  preferredServiceId: string | null;
  frequencyDays: number | null;
};

const PLAN_LABEL: Record<"flexible" | "annual", string> = {
  flexible: "Flexible — Pay Per Appointment",
  annual: "Annual — Pay in Advance",
};

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" });
}

function ShopPickerCard({ shop, selected, onPick }: {
  shop: { slug: string; name: string; address: string; rating: number; imageUrl: string | null };
  selected: boolean;
  onPick: () => void;
}) {
  return (
    <button
      onClick={onPick}
      className={`relative flex items-center gap-3 p-3 rounded-xl border-2 text-left transition-all active:scale-[0.98] ${
        selected
          ? "border-primary bg-primary/5"
          : "border-outline-variant/20 hover:border-outline-variant/40 bg-surface-container-low"
      }`}
    >
      <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 bg-surface-container">
        {shop.imageUrl ? (
          <img src={shop.imageUrl} alt={shop.name} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="material-symbols-outlined text-on-surface-variant text-xl">storefront</span>
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-label font-bold text-sm text-on-surface truncate">{shop.name}</p>
        <p className="text-xs text-on-surface-variant truncate">{shop.address}</p>
        {Number(shop.rating) > 0 && (
          <p className="text-xs text-on-surface-variant flex items-center gap-1 mt-0.5">
            <span className="material-symbols-outlined text-xs text-tertiary" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
            {parseFloat(String(shop.rating)).toFixed(1)}
          </p>
        )}
      </div>
      {selected && (
        <span className="material-symbols-outlined text-primary text-base flex-shrink-0" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
      )}
    </button>
  );
}

export default function MySubscriptionPage() {
  return (
    <Suspense fallback={null}>
      <MySubscriptionContent />
    </Suspense>
  );
}

function MySubscriptionContent() {
  useRequireAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Auto-schedule preferences
  const [autoShopSlug, setAutoShopSlug] = useState("");
  const [autoServiceId, setAutoServiceId] = useState("");
  const [autoFrequency, setAutoFrequency] = useState<7 | 14 | 30>(30);
  const [autoFirstDate, setAutoFirstDate] = useState<string>(""); // YYYY-MM-DD
  const [firstDateTouched, setFirstDateTouched] = useState(false);
  const [autoServices, setAutoServices] = useState<{ id: string; name: string; durationMins?: number; priceCentavos: number }[]>([]);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsError, setPrefsError] = useState("");
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [savedShops, setSavedShops] = useState<{ slug: string; name: string; address: string; rating: number; imageUrl: string | null; status: string }[]>([]);
  const [savedShopsLoading, setSavedShopsLoading] = useState(true);

  // Inline shop search — for users who haven't saved shops yet (or want to pick a different one).
  const [shopQuery, setShopQuery] = useState("");
  const [shopResults, setShopResults] = useState<{ slug: string; name: string; address: string; rating: number; imageUrl: string | null }[]>([]);
  const [shopSearching, setShopSearching] = useState(false);
  const [selectedShopName, setSelectedShopName] = useState<string>("");

  // Management actions
  const [skipping, setSkipping] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [mgmtError, setMgmtError] = useState("");
  const [mgmtNotice, setMgmtNotice] = useState("");

  // Plan switch modal
  const [switchTarget, setSwitchTarget] = useState<"flexible" | "annual" | null>(null);
  const [switchMethod, setSwitchMethod] = useState<"gcash" | "maya" | "card" | "cash">("gcash");
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState("");

  async function loadSubscription(): Promise<Subscription | null> {
    try {
      const { subscription } = await api.get<{ subscription: Subscription | null }>("/subscriptions");
      const active = subscription && subscription.status === "active" ? subscription : null;
      setSubscription(active);
      if (active?.preferredShopSlug) setAutoShopSlug(active.preferredShopSlug);
      if (active?.preferredServiceId) setAutoServiceId(active.preferredServiceId);
      if (active?.frequencyDays) setAutoFrequency(active.frequencyDays as 7 | 14 | 30);
      // Preserve user's existing first-booking date if it's still in the future; otherwise
      // let the smart-default effect below pick a sensible new one.
      if (active?.nextBookingDate) {
        const todayPH = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString().split("T")[0];
        if (active.nextBookingDate > todayPH) setAutoFirstDate(active.nextBookingDate);
      }
      return active;
    } catch (err: any) {
      setLoadError((err as any)?.message ?? "Couldn't load your subscription.");
      return null;
    }
  }

  useEffect(() => {
    // Load saved shops in parallel — used by the preferences picker below.
    api.get<{ shops: any[] }>("/shops/saved")
      .then(({ shops }) => setSavedShops(shops ?? []))
      .catch(() => setSavedShops([]))
      .finally(() => setSavedShopsLoading(false));

    (async () => {
      setLoading(true);
      const active = await loadSubscription();
      // Deep-link from "Upcoming Auto-Booking" notification: ?skip=<subId> auto-applies the skip.
      const skipParam = searchParams.get("skip");
      if (skipParam && active && active.id === skipParam && !active.skipNextBooking) {
        try {
          const { subscription: updated } = await api.post<{ subscription: Subscription }>("/subscriptions/skip-next");
          setSubscription(updated);
          setMgmtNotice("This cycle has been skipped — your subscription continues.");
        } catch (err: any) {
          setMgmtError((err as any)?.message ?? "Couldn't skip this cycle.");
        }
      }
      if (skipParam) router.replace("/subscription");
      setLoading(false);
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load the shop's services + display name whenever the shop slug changes
  useEffect(() => {
    if (!autoShopSlug.trim()) { setAutoServices([]); setSelectedShopName(""); return; }
    api.get<{ shop: { name: string; services: any[] } }>(`/shops/${autoShopSlug.trim()}`)
      .then(({ shop }) => {
        setSelectedShopName(shop?.name ?? autoShopSlug);
        const svcs = shop?.services ?? [];
        setAutoServices(svcs);
        if (svcs.length && !svcs.find((s: any) => s.id === autoServiceId)) {
          setAutoServiceId("");
        }
      })
      .catch(() => { setAutoServices([]); setSelectedShopName(autoShopSlug); });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoShopSlug]);

  // Smart default for the first-booking date: today + frequencyDays, unless the user has
  // already touched the picker (in which case we respect their choice).
  useEffect(() => {
    if (firstDateTouched) return;
    const seed = new Date(Date.now() + 8 * 60 * 60 * 1000 + autoFrequency * 24 * 60 * 60 * 1000)
      .toISOString().split("T")[0];
    setAutoFirstDate(seed);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFrequency]);

  // Debounced search across all approved shops — for users without saved favorites
  // or who want to pick a different one.
  useEffect(() => {
    const q = shopQuery.trim();
    if (q.length < 2) { setShopResults([]); return; }
    setShopSearching(true);
    const handle = setTimeout(() => {
      api.get<{ shops: any[] }>(`/shops?search=${encodeURIComponent(q)}&limit=8`)
        .then(({ shops }) => setShopResults(shops ?? []))
        .catch(() => setShopResults([]))
        .finally(() => setShopSearching(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [shopQuery]);

  async function saveAutoPrefs() {
    setSavingPrefs(true);
    setPrefsError("");
    setPrefsSaved(false);
    try {
      const { subscription: updated } = await api.patch<{ subscription: Subscription }>("/subscriptions/preferences", {
        preferredShopSlug: autoShopSlug.trim() || null,
        preferredServiceId: autoServiceId.trim() || null,
        frequencyDays: autoShopSlug.trim() ? autoFrequency : null,
        firstBookingDate: autoShopSlug.trim() && autoFirstDate ? autoFirstDate : null,
      });
      setSubscription(updated);
      setPrefsSaved(true);
      setTimeout(() => setPrefsSaved(false), 3000);
    } catch (err: any) {
      setPrefsError((err as any)?.message ?? "Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleSkipNext() {
    if (!subscription || subscription.skipNextBooking) return;
    setSkipping(true);
    setMgmtError("");
    setMgmtNotice("");
    try {
      const { subscription: updated } = await api.post<{ subscription: Subscription }>("/subscriptions/skip-next");
      setSubscription(updated);
      setMgmtNotice("Next auto-booking will be skipped.");
    } catch (err: any) {
      setMgmtError((err as any)?.message ?? "Couldn't skip this cycle.");
    } finally {
      setSkipping(false);
    }
  }

  async function handleCancel() {
    setCancelling(true);
    setMgmtError("");
    setMgmtNotice("");
    try {
      await api.delete("/subscriptions");
      localStorage.removeItem("espial_plan");
      setSubscription(null);
      setConfirmCancel(false);
      setMgmtNotice("Your subscription has been cancelled. You can resubscribe anytime.");
    } catch (err: any) {
      setMgmtError((err as any)?.message ?? "Couldn't cancel subscription. Please try again.");
    } finally {
      setCancelling(false);
    }
  }

  async function confirmSwitch() {
    if (!switchTarget) return;
    setSwitching(true);
    setSwitchError("");
    try {
      await api.post("/subscriptions", { plan: switchTarget });
      localStorage.setItem("espial_plan", switchTarget);
      setSwitchTarget(null);
      await loadSubscription();
      setMgmtNotice(`Switched to ${PLAN_LABEL[switchTarget]}.`);
    } catch (err: any) {
      setSwitchError((err as any)?.message ?? "Couldn't switch plans. Please try again.");
    } finally {
      setSwitching(false);
    }
  }

  return (
    <>
      <Header />

      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        <header className="mb-10">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-4">
            My Subscription
          </span>
          <h1 className="text-4xl md:text-5xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Manage your plan.
          </h1>
          <p className="text-on-surface-variant text-base mt-3 max-w-xl">
            Switch plans, skip a cycle, or cancel — all in one place.
          </p>
        </header>

        {loading ? (
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 px-6 py-12 text-center text-sm text-on-surface-variant">
            Loading subscription…
          </div>
        ) : !subscription ? (
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 p-8 space-y-4">
            {loadError && <p className="text-xs text-error">{loadError}</p>}
            {mgmtNotice && <p className="text-sm text-on-surface-variant">{mgmtNotice}</p>}
            <h2 className="font-headline font-bold text-xl text-on-surface">You don&rsquo;t have an active plan</h2>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              Choose a plan to start managing your pet's grooming schedule. Espial handles the reminders.
            </p>
            <Link
              href="/subscriptions"
              className="inline-flex items-center gap-1.5 px-6 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-md shadow-primary/20"
            >
              View Plans
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header card with current plan + switch */}
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-outline-variant/10 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant">Current Plan</p>
                  <h2 className="font-headline font-bold text-xl text-on-surface mt-1">
                    {subscription.plan === "annual" ? "Annual Plan" : "Flexible Plan"}
                  </h2>
                </div>
                <button
                  onClick={() => setSwitchTarget(subscription.plan === "annual" ? "flexible" : "annual")}
                  className="px-4 py-2 rounded-full border-2 border-primary/30 text-primary font-label font-bold text-sm hover:bg-primary/5 active:scale-95 transition-all"
                >
                  Switch to {subscription.plan === "annual" ? "Flexible" : "Annual"}
                </button>
              </div>

              {/* Status / dates */}
              <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-surface-container-low rounded-xl p-4">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">Next Auto-Booking</p>
                  <p className="text-sm font-bold text-on-surface">
                    {subscription.skipNextBooking
                      ? <span className="text-on-surface-variant">Skipped — resumes after</span>
                      : subscription.nextBookingDate
                        ? fmtDate(subscription.nextBookingDate)
                        : <span className="text-on-surface-variant">Set preferences below</span>}
                  </p>
                </div>
                <div className="bg-surface-container-low rounded-xl p-4">
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">
                    {subscription.plan === "annual" ? "Plan Renews" : "Plan Started"}
                  </p>
                  <p className="text-sm font-bold text-on-surface">
                    {subscription.plan === "annual" ? fmtDate(subscription.expiresAt) : fmtDate(subscription.startedAt)}
                  </p>
                </div>
              </div>

              {(mgmtNotice || mgmtError) && (
                <div className="px-6 pb-3 space-y-2">
                  {mgmtNotice && (
                    <div className="flex items-start gap-2 px-4 py-3 bg-tertiary-container/40 rounded-xl">
                      <span className="material-symbols-outlined text-on-tertiary-container text-base flex-shrink-0 mt-0.5" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                      <p className="text-xs text-on-tertiary-container leading-relaxed">{mgmtNotice}</p>
                    </div>
                  )}
                  {mgmtError && (
                    <div className="flex items-start gap-2 px-4 py-3 bg-error/8 border border-error/20 rounded-xl">
                      <span className="material-symbols-outlined text-error text-base flex-shrink-0 mt-0.5">error</span>
                      <p className="text-xs text-error leading-relaxed">{mgmtError}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="px-6 pb-6 flex flex-wrap gap-3">
                {subscription.nextBookingDate && !subscription.skipNextBooking && (
                  <button
                    onClick={handleSkipNext}
                    disabled={skipping}
                    className="flex-1 min-w-[160px] py-3 rounded-full border-2 border-outline-variant/30 text-on-surface font-label font-bold text-sm hover:border-primary/40 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {skipping ? "Skipping…" : "Skip Next Booking"}
                  </button>
                )}
                {subscription.skipNextBooking && (
                  <div className="flex-1 min-w-[160px] py-3 rounded-full bg-secondary-container/60 text-on-secondary-container font-label font-bold text-sm text-center">
                    Next cycle skipped
                  </div>
                )}
                {!confirmCancel ? (
                  <button
                    onClick={() => setConfirmCancel(true)}
                    className="flex-1 min-w-[160px] py-3 rounded-full border-2 border-error/30 text-error font-label font-bold text-sm hover:bg-error/5 active:scale-95 transition-all"
                  >
                    Cancel Subscription
                  </button>
                ) : (
                  <div className="w-full bg-error/5 border border-error/20 rounded-xl p-4 space-y-3">
                    <p className="text-sm text-on-surface">
                      Cancel your <span className="font-bold">{subscription.plan === "annual" ? "Annual" : "Flexible"} Plan</span>?
                      Auto-scheduling will stop. You can resubscribe anytime.
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={handleCancel}
                        disabled={cancelling}
                        className="flex-1 py-2.5 rounded-full bg-error text-on-error font-label font-bold text-sm active:scale-95 transition-all disabled:opacity-60"
                      >
                        {cancelling ? "Cancelling…" : "Yes, cancel"}
                      </button>
                      <button
                        onClick={() => setConfirmCancel(false)}
                        disabled={cancelling}
                        className="flex-1 py-2.5 rounded-full border border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm hover:bg-surface-container active:scale-95 transition-all"
                      >
                        Keep
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Auto-schedule preferences */}
            <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/20 shadow-sm overflow-hidden">
              <div className="px-6 py-5 border-b border-outline-variant/10">
                <h3 className="font-headline font-bold text-base text-on-surface">Auto-Schedule Preferences</h3>
                <p className="text-xs text-on-surface-variant mt-0.5">Pick where to book, what service, and how often. We&rsquo;ll handle the rest.</p>
              </div>
              <div className="px-6 py-6 space-y-7">

                {/* STEP 1 — Choose a shop (search or pick a saved favorite) */}
                <div>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                    <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-primary text-on-primary text-[10px] mr-2">1</span>
                    Choose a shop
                  </p>

                  {/* Search input — always available so users don't need to save first */}
                  <div className="relative mb-3">
                    <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant text-base pointer-events-none">search</span>
                    <input
                      type="text"
                      placeholder="Search shops by name or address…"
                      value={shopQuery}
                      onChange={(e) => setShopQuery(e.target.value)}
                      className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl pl-11 pr-10 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                    />
                    {shopQuery && (
                      <button
                        onClick={() => setShopQuery("")}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-surface-container flex items-center justify-center"
                      >
                        <span className="material-symbols-outlined text-on-surface-variant text-base">close</span>
                      </button>
                    )}
                  </div>

                  {/* Search results take priority when the user is typing */}
                  {shopQuery.trim().length >= 2 ? (
                    shopSearching && shopResults.length === 0 ? (
                      <div className="bg-surface-container-low rounded-xl p-4 text-sm text-on-surface-variant">Searching…</div>
                    ) : shopResults.length === 0 ? (
                      <div className="bg-surface-container-low rounded-xl p-4 text-sm text-on-surface-variant text-center">
                        No shops match &ldquo;{shopQuery}&rdquo;. <Link href="/search" className="text-primary font-bold hover:underline">Browse all →</Link>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {shopResults.map((shop) => (
                          <ShopPickerCard
                            key={shop.slug}
                            shop={shop}
                            selected={autoShopSlug === shop.slug}
                            onPick={() => { setAutoShopSlug(shop.slug); setSelectedShopName(shop.name); setShopQuery(""); }}
                          />
                        ))}
                      </div>
                    )
                  ) : savedShopsLoading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[0, 1].map((i) => (
                        <div key={i} className="h-20 rounded-xl bg-surface-container-low animate-pulse" />
                      ))}
                    </div>
                  ) : savedShops.filter((s) => s.status === "approved").length > 0 ? (
                    <>
                      <p className="text-[11px] font-label font-bold uppercase tracking-widest text-on-surface-variant/70 mb-2">Your saved shops</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {savedShops.filter((s) => s.status === "approved").map((shop) => (
                          <ShopPickerCard
                            key={shop.slug}
                            shop={shop}
                            selected={autoShopSlug === shop.slug}
                            onPick={() => { setAutoShopSlug(shop.slug); setSelectedShopName(shop.name); }}
                          />
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-on-surface-variant/70 italic text-center py-2">
                      Search above, or <Link href="/search" className="text-primary font-bold hover:underline">browse shops</Link> to save favorites.
                    </p>
                  )}

                  {/* Show currently-selected shop pill when picked but not visible in current list */}
                  {autoShopSlug && selectedShopName && shopQuery.trim().length < 2 && !savedShops.find((s) => s.slug === autoShopSlug) && (
                    <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-primary/5 border border-primary/20 rounded-xl">
                      <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                      <p className="text-xs text-on-surface">Selected: <span className="font-bold">{selectedShopName}</span></p>
                    </div>
                  )}
                </div>

                {/* STEP 2 — Service */}
                <div>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                    <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] mr-2 ${autoShopSlug ? "bg-primary text-on-primary" : "bg-surface-container-highest text-on-surface-variant"}`}>2</span>
                    Pick a service
                  </p>
                  {!autoShopSlug ? (
                    <p className="text-xs text-on-surface-variant/70 italic">Pick a shop above to see its services.</p>
                  ) : autoServices.length === 0 ? (
                    <div className="bg-surface-container-low rounded-xl p-4 text-sm text-on-surface-variant">Loading services…</div>
                  ) : (
                    <div className="space-y-2">
                      {autoServices.map((s) => {
                        const selected = autoServiceId === s.id;
                        return (
                          <button
                            key={s.id}
                            onClick={() => setAutoServiceId(s.id)}
                            className={`w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 text-left transition-all active:scale-[0.99] ${
                              selected
                                ? "border-primary bg-primary/5"
                                : "border-outline-variant/20 hover:border-outline-variant/40 bg-surface-container-low"
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-label font-bold text-sm text-on-surface truncate">{s.name}</p>
                              {s.durationMins != null && (
                                <p className="text-xs text-on-surface-variant mt-0.5">{s.durationMins} min</p>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className="text-sm font-headline font-bold text-on-surface">₱{Math.round(s.priceCentavos / 100).toLocaleString()}</span>
                              {selected && (
                                <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* STEP 3 — Schedule (frequency + first booking date) */}
                <div>
                  <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-3">
                    <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] mr-2 ${autoServiceId ? "bg-primary text-on-primary" : "bg-surface-container-highest text-on-surface-variant"}`}>3</span>
                    Schedule
                  </p>

                  <div className="space-y-4">
                    {/* Frequency */}
                    <div>
                      <label className="block text-[11px] font-label font-bold uppercase tracking-widest text-on-surface-variant/70 mb-2">How often</label>
                      <div className="grid grid-cols-3 gap-2">
                        {([{ d: 7, label: "Weekly", sub: "Every 7 days" }, { d: 14, label: "Biweekly", sub: "Every 2 weeks" }, { d: 30, label: "Monthly", sub: "Every 4 weeks" }] as const).map(({ d, label, sub }) => (
                          <button
                            key={d}
                            onClick={() => setAutoFrequency(d as 7 | 14 | 30)}
                            className={`px-3 py-3 rounded-xl border-2 text-left transition-all active:scale-[0.98] ${
                              autoFrequency === d
                                ? "border-primary bg-primary/5"
                                : "border-outline-variant/20 hover:border-outline-variant/40 bg-surface-container-low"
                            }`}
                          >
                            <p className="font-label font-bold text-sm text-on-surface">{label}</p>
                            <p className="text-[11px] text-on-surface-variant mt-0.5">{sub}</p>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* First booking date */}
                    <div>
                      <label className="block text-[11px] font-label font-bold uppercase tracking-widest text-on-surface-variant/70 mb-2">First booking</label>
                      <input
                        type="date"
                        value={autoFirstDate}
                        min={new Date(Date.now() + 8 * 60 * 60 * 1000 + 24 * 60 * 60 * 1000).toISOString().split("T")[0]}
                        onChange={(e) => { setAutoFirstDate(e.target.value); setFirstDateTouched(true); }}
                        className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                      />
                      <p className="text-[11px] text-on-surface-variant/70 mt-1.5">
                        We&rsquo;ll book the first appointment on this date, then repeat at your chosen frequency.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Summary + save */}
                <div className="pt-2 border-t border-outline-variant/10">
                  {autoShopSlug && autoServiceId ? (
                    <p className="text-xs text-on-surface-variant text-center mb-3">
                      First booking on{" "}
                      <span className="font-bold text-on-surface">{autoFirstDate ? fmtDate(autoFirstDate) : "—"}</span>{" "}at{" "}
                      <span className="font-bold text-on-surface">{selectedShopName || savedShops.find((s) => s.slug === autoShopSlug)?.name || autoShopSlug}</span>, then{" "}
                      <span className="font-bold text-on-surface">{autoFrequency === 7 ? "every week" : autoFrequency === 14 ? "every 2 weeks" : "every month"}</span>.
                    </p>
                  ) : (
                    <p className="text-xs text-on-surface-variant/60 text-center mb-3 italic">
                      Pick a shop and service to enable auto-booking.
                    </p>
                  )}
                  {prefsError && <p className="text-xs text-error text-center mb-2">{prefsError}</p>}
                  <button
                    onClick={saveAutoPrefs}
                    disabled={savingPrefs}
                    className="w-full py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {prefsSaved
                      ? <><span className="material-symbols-outlined text-base" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span> Preferences Saved</>
                      : savingPrefs ? "Saving…" : "Save Preferences"}
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      <Footer />

      {/* Switch plan modal */}
      {switchTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 max-w-lg w-full space-y-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-1">Switch Plan</p>
                <h2 className="text-2xl font-headline font-extrabold text-on-surface">{PLAN_LABEL[switchTarget]}</h2>
                <p className="text-sm text-on-surface-variant mt-2">
                  Confirm the payment method for your Espial plan. Grooming service fees are paid separately at your chosen salon.
                </p>
              </div>
              <button
                onClick={() => { setSwitchTarget(null); setSwitchError(""); }}
                className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center flex-shrink-0 hover:bg-surface-container-high transition-all active:scale-95"
              >
                <span className="material-symbols-outlined text-on-surface-variant text-lg">close</span>
              </button>
            </div>

            <PaymentMethodSelector value={switchMethod} onChange={setSwitchMethod} exclude={["cash"]} />

            {switchError && (
              <div className="bg-error/10 text-error text-sm font-label font-bold rounded-xl px-4 py-3 flex items-center gap-2">
                <span className="material-symbols-outlined text-base">error</span>
                {switchError}
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => { setSwitchTarget(null); setSwitchError(""); }}
                disabled={switching}
                className="flex-1 py-3 rounded-full border-2 border-outline-variant/30 text-on-surface-variant font-label font-bold text-sm uppercase tracking-widest hover:border-outline-variant transition-all active:scale-95 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmSwitch}
                disabled={switching}
                className="flex-1 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm uppercase tracking-widest shadow-lg shadow-primary/20 active:scale-95 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {switching && <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>}
                {switching ? "Switching…" : "Confirm Switch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
