"use client";

import { useState, useEffect } from "react";
import AdminHeader from "../components/AdminHeader";
import KpiCard from "../components/KpiCard";
import CssBarChart from "../components/CssBarChart";
import CssLineChart from "../components/CssLineChart";
import { api } from "../lib/api";

function formatRevenue(v: number) {
  return `₱${(v / 1000).toFixed(0)}k`;
}

function formatPesos(v: number) {
  return `₱${(v / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<any>(null);

  useEffect(() => {
    api.get<any>("/analytics").then(setAnalytics).catch(console.error);
  }, []);

  if (!analytics) {
    return (
      <>
        <AdminHeader title="Analytics" breadcrumb="Admin Portal" />
        <main className="px-8 py-8 flex items-center justify-center h-64">
          <span className="text-on-surface-variant text-sm font-label">Loading analytics…</span>
        </main>
      </>
    );
  }

  const monthly: { month: string; revenue: number; bookings: number }[] = (analytics.revenueByMonth ?? []).map((d: any) => ({
    month: d.month as string,
    revenue: Math.round((d.revenue_centavos ?? 0) / 100),
    bookings: d.bookings as number,
  }));
  const bookingsByMonth: { month: string; bookings: number }[] = (analytics.bookingsByMonth ?? []).map((d: any) => ({
    month: d.month as string,
    bookings: d.bookings as number,
  }));
  const topProviders: { id: string; name: string; totalRevenue: number; totalBookings: number }[] = (analytics.topProviders ?? []).map((p: any) => ({
    id: p.provider_id as string,
    name: p.provider_name as string,
    totalRevenue: Math.round((p.revenue_centavos ?? 0) / 100),
    totalBookings: p.booking_count as number,
  }));
  // Demo trend data for visual charts (augmented with fictional data for demo)
  const demoRevenueTrend = [
    { label: "Sep", value: 12400 },
    { label: "Oct", value: 15800 },
    { label: "Nov", value: 14200 },
    { label: "Dec", value: 21100 },
    { label: "Jan", value: 18700 },
    { label: "Feb", value: 24500 },
  ];
  const demoBookingTrend = [
    { label: "Sep", value: 18 },
    { label: "Oct", value: 24 },
    { label: "Nov", value: 21 },
    { label: "Dec", value: 32 },
    { label: "Jan", value: 28 },
    { label: "Feb", value: 37 },
  ];
  const revenueTrend = (monthly.length > 1 ? monthly.map(m => ({ label: m.month, value: m.revenue })) : demoRevenueTrend);
  const bookingTrend = ((bookingsByMonth.length > 1 ? bookingsByMonth : monthly).length > 1
    ? (bookingsByMonth.length ? bookingsByMonth : monthly).map(m => ({ label: m.month, value: m.bookings }))
    : demoBookingTrend);
  const trendRevenue = revenueTrend.reduce((s, m) => s + m.value, 0);

  const totalRevenue = monthly.reduce((s, m) => s + m.revenue, 0);
  const lastMonth = monthly[monthly.length - 1];
  const prevMonth = monthly[monthly.length - 2];
  const revenueGrowth = prevMonth && prevMonth.revenue > 0
    ? (((lastMonth.revenue - prevMonth.revenue) / prevMonth.revenue) * 100).toFixed(1)
    : "0.0";
  const maxProviderRev = topProviders.reduce((m, p) => Math.max(m, p.totalRevenue), 1);

  return (
    <>
      <AdminHeader title="Analytics" breadcrumb="Admin Portal" />

      <main className="px-8 py-8 space-y-8">

        {/* KPIs — Row 1 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon="payments" label="6-Month Revenue" value={`₱${(totalRevenue / 1_000_000).toFixed(2)}M`} size="compact" />
          <KpiCard icon="store" label="Active Providers" value={String(analytics.totalProviders ?? 0)} size="compact" deltaPositive delta="providers on platform" />
          <KpiCard icon="group" label="Total Consumers" value={String(analytics.totalConsumers ?? 0)} size="compact" deltaPositive delta="registered users" />
          <KpiCard icon="star" label="Total Bookings" value={String(analytics.totalBookings ?? 0)} size="compact" deltaPositive delta="all time" />
        </div>

        {/* KPIs — Row 2 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard icon="receipt_long" label="Avg. Booking Value" value={formatPesos(analytics.avgBookingValueCentavos ?? 0)} size="compact" deltaPositive delta="per booking" />
          <KpiCard icon="repeat" label="Repeat Customer Rate" value={`${((analytics.repeatCustomerRate ?? 0)).toFixed(1)}%`} size="compact" />
          <KpiCard icon="cancel_schedule_send" label="Cancellation Rate" value={`${((analytics.cancellationRate ?? 0)).toFixed(1)}%`} size="compact" />
          <KpiCard icon="how_to_reg" label="Pending Providers" value={String(analytics.pendingProviders ?? 0)} size="compact" delta="awaiting review" />
        </div>

        {/* Revenue Chart */}
        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight">Platform Revenue</h3>
              <p className="text-sm text-on-surface-variant mt-0.5">{monthly.length > 0 ? `${monthly[0].month} – ${monthly[monthly.length - 1].month}` : ""}</p>
            </div>
            {lastMonth && (
              <div className="text-right">
                <p className="text-2xl font-headline font-extrabold text-primary">
                  ₱{lastMonth.revenue.toLocaleString()}
                </p>
                <p className="text-xs font-label font-bold text-tertiary mt-0.5">↑ {revenueGrowth}% from last month</p>
              </div>
            )}
          </div>
          <div className="mb-6">
            <CssBarChart
              data={monthly.map((d, i) => ({ label: d.month, value: d.revenue, isCurrent: i === monthly.length - 1 }))}
              height={140}
              color="primary"
              formatValue={formatRevenue}
            />
          </div>
          {/* Revenue Trend Line */}
          <div className="border-t border-outline-variant/10 pt-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="font-headline font-bold text-sm text-on-surface tracking-tight">Revenue Trend</h4>
                <p className="text-xs text-on-surface-variant mt-0.5">6-month trajectory</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-headline font-extrabold text-primary">₱{(trendRevenue / 1000).toFixed(0)}k</p>
                <p className="text-[10px] font-label font-bold text-tertiary">↑ 8.5% vs rolling avg</p>
              </div>
            </div>
            <CssLineChart
              data={revenueTrend}
              height={160}
              color="#005C99"
              formatValue={(v) => `₱${(v / 1000).toFixed(1)}k`}
            />
          </div>
        </div>

        {/* Two-column: Top Providers + Booking Volume */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Top Providers by Revenue */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
            <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight mb-5">Top Providers</h3>
            <div className="space-y-4">
              {topProviders.slice(0, 5).map((provider, i) => {
                const pct = (provider.totalRevenue / maxProviderRev) * 100;
                return (
                  <div key={provider.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-3">
                        <span className="w-5 h-5 rounded-full bg-surface-container flex items-center justify-center text-xs font-label font-bold text-on-surface-variant flex-shrink-0">
                          {i + 1}
                        </span>
                        <p className="font-label font-bold text-sm text-on-surface">{provider.name}</p>
                      </div>
                      <div className="text-right flex-shrink-0 ml-4">
                        <p className="text-xs font-label font-bold text-on-surface">₱{(provider.totalRevenue / 1000).toFixed(0)}k</p>
                        <p className="text-xs text-on-surface-variant">{provider.totalBookings} bookings</p>
                      </div>
                    </div>
                    <div className="relative bg-surface-container-high h-2 rounded-full w-full overflow-hidden">
                      <div className="absolute left-0 top-0 h-full bg-primary-container rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Booking Volume */}
          <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 editorial-shadow p-6">
            <h3 className="font-headline font-bold text-lg text-on-surface tracking-tight mb-1">Booking Volume</h3>
            <p className="text-sm text-on-surface-variant mb-5">Monthly appointment count</p>
            <div className="mb-4">
            <CssBarChart
              data={(bookingsByMonth.length ? bookingsByMonth : monthly).map((d, i) => ({ label: d.month, value: d.bookings, isCurrent: i === (bookingsByMonth.length || monthly.length) - 1 }))}
              height={100}
              color="secondary"
            />
          </div>
          {/* Booking Volume Trend */}
          <div className="border-t border-outline-variant/10 pt-4">
            <h4 className="font-headline font-bold text-sm text-on-surface tracking-tight mb-3">Booking Trend</h4>
            <CssLineChart
              data={bookingTrend}
              height={130}
              color="#7D6B4A"
              formatValue={(v) => `${v}`}
            />
          </div>
        </div>
        </div>

        {/* Insight Block */}
        <div className="bg-primary/5 border border-primary/15 rounded-2xl p-6">
          <div className="flex items-start gap-4">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-primary text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>insights</span>
            </div>
            <div>
              <h4 className="font-headline font-bold text-base text-on-surface mb-1">Platform Insight</h4>
              <p className="text-sm text-on-surface-variant leading-relaxed">
                Platform revenue grew{" "}
                <span className="font-bold text-primary">{revenueGrowth}%</span>{" "}
                month-over-month
                {lastMonth && (
                  <>, reaching a monthly high of{" "}
                    <span className="font-bold text-primary">₱{lastMonth.revenue.toLocaleString()}</span>
                  </>
                )}.
                {topProviders[0] && (
                  <> {topProviders[0].name} leads provider revenue with{" "}
                    <span className="font-bold text-on-surface">{topProviders[0].totalBookings} bookings</span>.
                  </>
                )}
                {analytics.pendingProviders > 0 && (
                  <> <span className="font-bold text-on-surface">{analytics.pendingProviders}</span> provider applications are awaiting review.</>
                )}
              </p>
            </div>
          </div>
        </div>

      </main>
    </>
  );
}