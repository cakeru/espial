"use client";

import { useState, useEffect, useCallback } from "react";
import { subscribe, type Toast } from "@/lib/toast";

const ICON_MAP: Record<string, string> = {
  error: "error",
  success: "check_circle",
  info: "info",
};

const STYLE_MAP: Record<string, string> = {
  error: "bg-error/10 text-error border-error/20",
  success: "bg-tertiary-container/20 text-tertiary border-tertiary-container/30",
  info: "bg-primary/10 text-primary border-primary/20",
};

const ICON_COLOR: Record<string, string> = {
  error: "text-error",
  success: "text-tertiary",
  info: "text-primary",
};

interface ToastItem extends Toast {
  dismissing?: boolean;
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, dismissing: true } : t)),
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 300);
  }, []);

  useEffect(() => {
    const unsub = subscribe((toast) => {
      setToasts((prev) => [...prev, toast]);
      setTimeout(() => removeToast(toast.id), 4000);
    });
    return unsub;
  }, [removeToast]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`pointer-events-auto flex items-start gap-3 px-5 py-4 rounded-xl border shadow-2xl backdrop-blur-sm bg-surface/95 transition-all duration-300 ${
            STYLE_MAP[toast.type]
          } ${
            toast.dismissing
              ? "opacity-0 translate-x-4"
              : "opacity-100 translate-x-0"
          }`}
        >
          <span
            className={`material-symbols-outlined text-base flex-shrink-0 mt-0.5 ${ICON_COLOR[toast.type]}`}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {ICON_MAP[toast.type]}
          </span>
          <p className="text-sm font-body leading-snug flex-1">
            {toast.message}
          </p>
          <button
            onClick={() => removeToast(toast.id)}
            className="flex-shrink-0 w-5 h-5 rounded-full flex items-center justify-center hover:bg-black/5 transition-colors"
            aria-label="Dismiss"
          >
            <span className="material-symbols-outlined text-sm">close</span>
          </button>
        </div>
      ))}
    </div>
  );
}
