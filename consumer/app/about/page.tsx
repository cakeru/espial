import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function AboutPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        <header className="mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            About Us
          </span>
          <h1 className="text-5xl md:text-6xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            We care about <span className="text-primary italic">your pet.</span>
          </h1>
        </header>

        <div className="space-y-8 text-on-surface-variant font-body leading-relaxed text-base">
          <p>
            Espial is the premier pet care platform in the Philippines, connecting pet owners with trusted groomers, veterinarians, boarding facilities, and daycares. We believe every pet deserves exceptional care — and every pet owner deserves a seamless way to find it.
          </p>
          <p>
            Founded in Tarlac City, Espial started with a simple observation: finding quality, reliable pet care was harder than it should be. We set out to fix that by building a platform where verified providers can showcase their services and pet parents can book with confidence.
          </p>
          <p>
            Today, Espial covers grooming, veterinary care, boarding, daycare, and training — all in one place. Every provider on our platform is vetted, reviewed, and held to our editorial standard of care.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
            {[
              { icon: "verified_user", label: "Verified Providers", desc: "Every shop is reviewed before going live on Espial." },
              { icon: "star", label: "Real Reviews", desc: "Authentic feedback from pet owners, for pet owners." },
              { icon: "lock", label: "Secure Booking", desc: "256-bit encryption and Espial care guarantee on every booking." },
            ].map(({ icon, label, desc }) => (
              <div key={label} className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant/10 space-y-3">
                <span className="material-symbols-outlined text-primary text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
                <p className="font-headline font-bold text-on-surface text-sm">{label}</p>
                <p className="text-xs text-on-surface-variant leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-16 flex flex-wrap items-center gap-4">
          <Link href="/search" className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20 inline-block">
            Find a Sanctuary
          </Link>
          <Link href="/mission" className="text-sm font-label font-bold text-primary hover:underline">
            Read our mission →
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
