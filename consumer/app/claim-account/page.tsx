"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { api, setToken, setStoredUser } from "@/lib/api";

function ClaimAccountForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!token) setError("Invalid or missing claim token. Please request a new link.");
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setLoading(true);
    setError("");
    try {
      const { accessToken, user } = await api.post<{ accessToken: string; user: any }>(
        "/auth/claim-account/complete",
        { token, password }
      );
      setToken(accessToken);
      setStoredUser(user);
      setSuccess(true);
      setTimeout(() => router.push("/bookings"), 1500);
    } catch (err: any) {
      setError((err as any)?.message ?? "Failed to claim account. The link may have expired.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-2 mb-6">
            <img src="/espial.png" alt="Espial" className="w-10 h-10 rounded-xl" />
            <span className="font-headline font-bold text-2xl text-on-surface">Espial</span>
          </Link>
          <h1 className="text-2xl font-headline font-bold text-on-surface">Claim Your Account</h1>
          <p className="text-on-surface-variant text-sm mt-2">Set a password to access your booking history.</p>
        </div>

        <div className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 shadow-sm">
          {success ? (
            <div className="text-center py-4">
              <span className="material-symbols-outlined text-5xl text-primary mb-3 block" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
              <p className="font-headline font-bold text-on-surface text-lg">Account claimed!</p>
              <p className="text-sm text-on-surface-variant mt-1">Redirecting to your bookings…</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-label font-bold text-on-surface-variant uppercase tracking-widest mb-1.5">New Password</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  required
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-label font-bold text-on-surface-variant uppercase tracking-widest mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat your password"
                  required
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors"
                />
              </div>
              {error && (
                <div className="bg-error/10 text-error text-sm px-4 py-3 rounded-xl">
                  {error}
                </div>
              )}
              <button
                type="submit"
                disabled={loading || !token}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-primary to-primary-dim text-on-primary font-label font-bold text-sm active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-50"
              >
                {loading ? "Claiming account…" : "Claim My Account"}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-xs text-on-surface-variant mt-6">
          Already have an account?{" "}
          <Link href="/auth/login" className="text-primary font-bold hover:underline">Sign in</Link>
        </p>
      </div>
    </main>
  );
}

export default function ClaimAccountPage() {
  return (
    <Suspense>
      <ClaimAccountForm />
    </Suspense>
  );
}
