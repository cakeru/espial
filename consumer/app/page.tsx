import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import StudiosNearbySection from "./StudiosNearbySection";
import TopRatedSection from "./TopRatedSection";
import NewsletterForm from "./NewsletterForm";

export default function HomePage() {
  return (
    <>
      <Header />
      <main className="pt-24">
        {/* Hero Section */}
        <section className="px-12 py-16 max-w-screen-2xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
          <div className="md:col-span-6 space-y-8">
            <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest">
              Premium Pet Care
            </span>
            <h1 className="text-7xl font-headline font-extrabold text-on-surface leading-[1.1] tracking-tighter">
              Elevated Sanctuary for your <span className="text-primary italic">best friend.</span>
            </h1>
            <p className="text-lg text-on-surface-variant max-w-lg leading-relaxed">
              Discover editorial-grade grooming and curated pet care experiences. We treat every
              visitor like the star of their own story.
            </p>
            <div className="flex items-center gap-4 pt-4">
              <Link
                href="/search"
                className="bg-primary text-on-primary px-10 py-4 rounded-full font-label font-bold text-lg active:scale-95 transition-all"
              >
                Start Exploring
              </Link>
              <Link
                href="/search"
                className="bg-surface-container-highest text-on-surface px-10 py-4 rounded-full font-label font-bold text-lg active:scale-95 transition-all"
              >
                Our Services
              </Link>
            </div>
          </div>
          <div className="md:col-span-6 relative">
            <div className="relative z-10 organic-mask-1 overflow-hidden shadow-2xl">
              <img
                alt="Beautiful pet"
                className="w-full h-[600px] object-cover"
                src="/espial_homepage.png"
              />
            </div>
            <div className="absolute -bottom-6 -left-6 z-20 bg-surface-container-lowest p-6 rounded-lg shadow-xl max-w-xs border border-outline-variant/15">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-tertiary-container flex items-center justify-center text-on-tertiary-container">
                  <span
                    className="material-symbols-outlined"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                </div>
                <div>
                  <p className="font-headline font-bold text-on-surface">Top Rated 2026</p>
                  <p className="text-xs text-on-surface-variant">
                    Voted #1 Pet Sanctuary in Tarlac City
                  </p>
                </div>
              </div>
            </div>
            <div className="absolute -top-10 -right-10 w-64 h-64 bg-primary-container/20 rounded-full blur-3xl -z-10"></div>
          </div>
        </section>
        <TopRatedSection />
        {/* Testimonials */}
        <section className="bg-surface-container-low py-24">
          <div className="px-12 max-w-screen-2xl mx-auto">
            <div className="flex justify-between items-end mb-16">
              <div className="space-y-4">
                <h2 className="text-4xl font-headline font-bold tracking-tight">
                  Voices from the Sanctuary
                </h2>
                <p className="text-on-surface-variant max-w-md">
                  What our community of discerning pet owners says about their Espial experience.
                </p>
              </div>
              <Link
                href="/reviews"
                className="text-primary font-label font-bold text-sm uppercase tracking-widest border-b-2 border-primary/20 pb-1 hover:border-primary transition-all hidden md:block"
              >
                All Reviews
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  quote: "Barnaby came home looking absolutely regal. The lavender finish and attention to his double coat was unlike anything we'd experienced before. We'll be regulars.",
                  author: "Maria Santos",
                  pet: "Barnaby · Golden Retriever",
                  rating: 5,
                  shop: "The Amber Sanctuary",
                },
                {
                  quote: "Luna usually hates being groomed anywhere, but she came back visibly calm. The feline-specialist approach made all the difference. Her coat is silky and gorgeous.",
                  author: "Jose Reyes",
                  pet: "Luna · Persian Cat",
                  rating: 5,
                  shop: "Pet Station Grooming Salon",
                },
                {
                  quote: "Dr. Ramon was thorough, gentle, and took the time to explain everything. Mochi barely flinched during the exam. Highly recommend for anxious cats.",
                  author: "Lena Dela Cruz",
                  pet: "Mochi · Scottish Fold",
                  rating: 5,
                  shop: "Petvetgo Animal Clinic",
                },
              ].map(({ quote, author, pet, rating, shop }) => (
                <div
                  key={author}
                  className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-8 flex flex-col gap-5 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span
                        key={n}
                        className={`material-symbols-outlined text-lg ${n <= rating ? "text-tertiary" : "text-outline-variant"}`}
                        style={{ fontVariationSettings: n <= rating ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        star
                      </span>
                    ))}
                  </div>
                  <p className="text-sm text-on-surface-variant font-body leading-relaxed italic flex-1">
                    &ldquo;{quote}&rdquo;
                  </p>
                  <div className="border-t border-outline-variant/10 pt-4">
                    <p className="font-headline font-bold text-sm text-on-surface">{author}</p>
                    <p className="text-xs text-on-surface-variant mt-0.5">{pet}</p>
                    <p className="text-xs text-primary font-label font-bold mt-1">{shop}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Map Section */}
        <StudiosNearbySection />
        {/* Newsletter / Editorial CTA */}
        <section className="px-12 py-24">
          <div className="max-w-screen-2xl mx-auto organic-mask-2 bg-primary text-on-primary p-20 flex flex-col md:flex-row items-center gap-16 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-96 h-96 bg-primary-container/20 rounded-full -mr-20 -mt-20 blur-3xl"></div>
            <div className="relative z-10 md:w-1/2 space-y-6">
              <h2 className="text-5xl font-headline font-extrabold leading-tight">
                The Weekly Whiskers <br />
                Editorial
              </h2>
              <p className="text-primary-container font-label uppercase tracking-widest text-sm font-bold">
                Expert advice, curated style, and pet news.
              </p>
              <p className="text-lg opacity-90 leading-relaxed">
                Join 15,000+ pet owners who receive our boutique grooming guides and health tips
                every Sunday morning.
              </p>
              <div className="pt-4">
                <NewsletterForm />
              </div>
            </div>
            <div className="relative z-10 md:w-1/2">
              <div className="grid grid-cols-2 gap-4">
                <img
                  alt="Pet Care 1"
                  className="rounded-lg shadow-xl aspect-square object-cover -rotate-3"
                  data-alt="Close up of a fluffy dog being pampered with a soft brush, warm natural lighting"
                  src="/editorial/editorial1.png"
                />
                <img
                  alt="Pet Care 2"
                  className="rounded-lg shadow-xl aspect-square object-cover translate-y-8 rotate-3"
                  data-alt="A small white dog wearing a designer pet sweater looking stylish in a modern living room"
                  src="/editorial/editorial2.jpg"
                />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
