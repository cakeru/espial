import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const SERVICES = [
  { icon: "content_cut", label: "Grooming", desc: "Full grooming services including bathing, trimming, nail care, and coat styling. Available for dogs and cats of all breeds and sizes.", color: "bg-tertiary-container/20 text-tertiary" },
  { icon: "vaccines", label: "Veterinary Care", desc: "Consultations, vaccinations, check-ups, and health certifications from licensed veterinarians.", color: "bg-secondary-container/30 text-secondary" },
  { icon: "king_bed", label: "Boarding", desc: "Safe, comfortable overnight and extended stay options so your pet is cared for while you're away.", color: "bg-tertiary-container/20 text-tertiary" },
  { icon: "wb_sunny", label: "Daycare", desc: "Supervised daytime care, play, and socialization for pets who need company during the day.", color: "bg-primary/10 text-primary" },
  { icon: "school", label: "Training", desc: "Obedience, behavior correction, and specialized training programs for puppies and adult dogs.", color: "bg-secondary-container/30 text-secondary" },
];

export default function ServicesPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-screen-xl mx-auto">
        <header className="mb-16">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            What We Offer
          </span>
          <h1 className="text-5xl md:text-6xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            All the care your pet <span className="text-primary italic">deserves.</span>
          </h1>
          <p className="text-on-surface-variant text-lg mt-4 max-w-2xl font-light">
            Espial connects you with verified providers across five categories of pet care — all in one place.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {SERVICES.map(({ icon, label, desc, color }) => (
            <div key={label} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 space-y-4 hover:-translate-y-1 transition-transform duration-300">
              <div className={`w-14 h-14 rounded-full flex items-center justify-center ${color}`}>
                <span className="material-symbols-outlined text-2xl">{icon}</span>
              </div>
              <h2 className="font-headline font-bold text-xl text-on-surface">{label}</h2>
              <p className="text-sm text-on-surface-variant leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        <div className="text-center">
          <Link href="/search" className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20 inline-block">
            Browse All Providers
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
