"use client";

import { useState } from "react";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div className="bg-primary-dim/60 rounded-full px-8 py-4 inline-flex items-center gap-3">
        <span className="material-symbols-outlined text-on-primary">check_circle</span>
        <span className="font-bold">Thanks — we&rsquo;ll be in touch.</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-2">
      <div className="flex gap-4">
        <input
          type="email"
          name="email"
          required
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
          className="bg-primary-dim border-none rounded-full px-8 py-4 w-full text-on-primary placeholder:text-on-primary/50 focus:ring-2 focus:ring-primary-container transition-all"
          placeholder="Your email address"
          aria-invalid={!!error}
        />
        <button
          type="submit"
          className="bg-surface-container-lowest text-primary px-8 py-4 rounded-full font-bold whitespace-nowrap active:scale-95 transition-all"
        >
          Subscribe Now
        </button>
      </div>
      {error && <p className="text-sm text-on-primary/90 px-2">{error}</p>}
    </form>
  );
}
