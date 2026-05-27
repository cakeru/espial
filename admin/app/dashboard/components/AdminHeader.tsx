"use client";

import { useState } from "react";

type Props = {
  title: string;
  breadcrumb?: string;
  onSearch?: (q: string) => void;
};

export default function AdminHeader({ title, breadcrumb, onSearch }: Props) {
  const [search, setSearch] = useState("");

  return (
    <header className="sticky top-0 z-30 bg-surface/80 glass-header border-b border-outline-variant/10 px-8 py-4">
      <div className="flex items-center justify-between gap-6">
        <div>
          {breadcrumb && (
            <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-0.5">
              {breadcrumb}
            </p>
          )}
          <h1 className="text-xl font-headline font-bold text-on-surface tracking-tight">{title}</h1>
        </div>

        <div className="flex items-center gap-3">
          {onSearch && (
            <div className="relative">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">
                search
              </span>
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); onSearch(e.target.value); }}
                placeholder="Search…"
                className="bg-surface-container pl-9 pr-4 py-2 rounded-full text-sm font-body border border-outline-variant/20 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all w-52"
              />
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
