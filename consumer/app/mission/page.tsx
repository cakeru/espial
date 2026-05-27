import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const GOALS: Array<{ icon: string; title: string; desc: string }> = [
  {
    icon: "calendar_clock",
    title: "Simplify pet care scheduling",
    desc: "Make finding and booking the right groomer, vet, or boarder as quick as a few taps — never a phone call across town.",
  },
  {
    icon: "storefront",
    title: "Support local grooming businesses",
    desc: "Give independent shops the tools, visibility, and customers they need to grow alongside the platform.",
  },
  {
    icon: "auto_awesome",
    title: "Improve customer convenience",
    desc: "Auto-scheduling, smart records, and reminders that take the mental load of pet care off the owner.",
  },
  {
    icon: "handshake",
    title: "Build trusted pet care connections",
    desc: "Every provider is verified, every review is real, and every booking is backed by the Espial care guarantee.",
  },
  {
    icon: "public",
    title: "Expand digital pet care access nationwide",
    desc: "Bring the same quality and convenience to pet families well beyond Tarlac — across every region of the Philippines.",
  },
];

export default function MissionPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        {/* Hero */}
        <header className="mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            Mission · Vision · Goals
          </span>
          <h1 className="text-5xl md:text-6xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Why we exist.{" "}
            <span className="text-primary italic">What we&rsquo;re building.</span>
          </h1>
          <p className="text-on-surface-variant text-lg mt-6 font-light leading-relaxed">
            Espial isn&rsquo;t just a booking tool — it&rsquo;s the system we wish existed
            for every pet owner and every local shop. Here&rsquo;s what guides us.
          </p>
        </header>

        {/* Mission */}
        <section className="mb-12">
          <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-4">
            Our mission
          </p>
          <blockquote className="relative bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-8 md:p-10">
            <span
              className="material-symbols-outlined text-primary/40 text-5xl absolute -top-3 left-6 select-none"
              aria-hidden
            >
              format_quote
            </span>
            <p className="text-2xl md:text-3xl font-headline font-extrabold italic text-on-surface leading-snug">
              To make pet care booking simple, reliable, and accessible for every pet owner.
            </p>
          </blockquote>
        </section>

        {/* Vision */}
        <section className="mb-16">
          <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-4">
            Our vision
          </p>
          <blockquote className="relative bg-tertiary-container/40 border border-outline-variant/10 rounded-2xl p-8 md:p-10">
            <span
              className="material-symbols-outlined text-on-tertiary-container/40 text-5xl absolute -top-3 left-6 select-none"
              aria-hidden
            >
              format_quote
            </span>
            <p className="text-2xl md:text-3xl font-headline font-extrabold italic text-on-surface leading-snug">
              To become the leading digital pet care platform in the Philippines.
            </p>
          </blockquote>
        </section>

        {/* Goals */}
        <section className="mb-16">
          <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-6">
            Our goals
          </p>
          <ol className="space-y-4">
            {GOALS.map(({ icon, title, desc }, i) => (
              <li
                key={title}
                className="bg-surface-container-lowest border border-outline-variant/10 rounded-2xl p-6 flex items-start gap-5"
              >
                <span className="font-headline font-extrabold text-2xl text-primary/40 leading-none w-10 flex-shrink-0 mt-1">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span
                    className="material-symbols-outlined text-primary text-xl"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    {icon}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-headline font-bold text-on-surface text-base">{title}</p>
                  <p className="text-sm text-on-surface-variant leading-relaxed mt-1">{desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* CTA */}
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/search"
            className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20"
          >
            Find a Sanctuary
          </Link>
          <Link
            href="/about"
            className="text-sm font-label font-bold text-primary hover:underline"
          >
            Learn about us →
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
