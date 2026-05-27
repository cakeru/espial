'use client';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-container-lowest px-4">
      <div className="text-center max-w-sm">
        <span className="material-symbols-outlined text-5xl text-on-surface-variant mb-4">error_outline</span>
        <h1 className="font-headline font-bold text-xl text-on-surface mb-2">Something went wrong</h1>
        <p className="text-on-surface-variant text-sm mb-6">We couldn't load this page. Please try again.</p>
        <button
          onClick={reset}
          className="px-6 py-3 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20"
        >
          Try Again
        </button>
      </div>
    </div>
  );
}
