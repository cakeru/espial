"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
const NAV_ITEMS: { href: string; icon: string; label: string; badge?: number }[] = [
  { href: "/dashboard", icon: "dashboard", label: "Overview" },
  { href: "/dashboard/providers", icon: "store", label: "Providers" },
  { href: "/dashboard/users", icon: "group", label: "Users" },
  { href: "/dashboard/bookings", icon: "calendar_month", label: "Bookings" },
  { href: "/dashboard/payouts", icon: "payments", label: "Payouts" },
  { href: "/dashboard/reviews", icon: "star", label: "Reviews" },
  { href: "/dashboard/analytics", icon: "bar_chart", label: "Analytics" },
  { href: "/dashboard/audit", icon: "history", label: "Audit Log" },
  { href: "/dashboard/settings", icon: "settings", label: "Settings" },
];

export default function Sidebar() {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  }

  return (
    <aside className="fixed left-0 top-0 h-screen w-60 bg-surface-container-low flex flex-col z-40 border-r border-outline-variant/15">

      {/* Logo */}
      <div className="px-5 py-5 border-b border-outline-variant/10">
        <div className="flex items-center gap-2.5">
          <span className="font-headline font-extrabold text-lg text-primary italic">Espial</span>
        </div>
      </div>

      {/* Admin Badge */}
      <div className="px-5 pt-4 pb-2 border-b border-outline-variant/10">
        <span className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary font-label text-xs font-bold uppercase tracking-widest">
          Admin Portal
        </span>
        <p className="font-headline font-bold text-sm text-on-surface mt-2 leading-tight">
          Platform Operations
        </p>
      </div>

      {/* Nav Items */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.label}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-label font-bold text-sm transition-all active:scale-95 ${
                active
                  ? "bg-primary text-on-primary shadow-md shadow-primary/20"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
              }`}
            >
              <span
                className="material-symbols-outlined text-[18px] leading-none"
                style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
              >
                {item.icon}
              </span>
              <span className="flex-1">{item.label}</span>
              {"badge" in item && (item.badge ?? 0) > 0 && (
                <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center leading-none ${
                  active ? "bg-on-primary/20 text-on-primary" : "bg-primary text-on-primary"
                }`}>
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Admin Footer */}
      <div className="px-5 py-4 border-t border-outline-variant/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>
              admin_panel_settings
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-label font-bold text-xs text-on-surface truncate">Espial Admin</p>
            <p className="text-xs text-on-surface-variant truncate">Platform Operator</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
