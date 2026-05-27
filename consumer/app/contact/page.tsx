import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function ContactPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        <header className="mb-12">
          <span className="inline-block px-4 py-1.5 rounded-full bg-secondary-container text-on-secondary-container font-label text-xs font-bold uppercase tracking-widest mb-6">
            Get in Touch
          </span>
          <h1 className="text-4xl md:text-5xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            We&apos;re here to <span className="text-primary italic">help.</span>
          </h1>
          <p className="text-on-surface-variant text-lg mt-4 max-w-xl font-light">
            Have a question, issue, or feedback? Reach out and our team will get back to you within 24 hours.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16">
          {[
            { icon: "mail", label: "General Inquiries", value: "hello@espial.pet" },
            { icon: "verified_user", label: "Privacy & Data", value: "privacy@espial.pet" },
            { icon: "storefront", label: "Partner with Us", value: "providers@espial.pet" },
            { icon: "support_agent", label: "Booking Support", value: "support@espial.pet" },
          ].map(({ icon, label, value }) => (
            <div key={label} className="bg-surface-container-lowest rounded-2xl border border-outline-variant/10 p-6 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-primary text-base" style={{ fontVariationSettings: "'FILL' 1" }}>{icon}</span>
              </div>
              <div>
                <p className="text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-1">{label}</p>
                <a href={`mailto:${value}`} className="text-sm font-semibold text-primary hover:underline">{value}</a>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-surface-container-low rounded-2xl p-8 space-y-4">
          <p className="text-xs font-label font-bold uppercase tracking-widest text-primary mb-6">Send a Message</p>
          <div>
            <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Your Name</label>
            <input type="text" placeholder="Juan dela Cruz" className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-5 py-3.5 text-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all" />
          </div>
          <div>
            <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Email</label>
            <input type="email" placeholder="you@email.com" className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-5 py-3.5 text-on-surface font-body text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all" />
          </div>
          <div>
            <label className="block text-xs font-label font-bold uppercase tracking-widest text-on-surface-variant mb-2">Message</label>
            <textarea rows={5} placeholder="How can we help?" className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg px-5 py-4 text-on-surface font-body text-sm placeholder:text-on-surface-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all resize-none leading-relaxed" />
          </div>
          <button className="bg-gradient-to-r from-primary to-primary-dim text-on-primary px-10 py-4 rounded-full font-label font-bold tracking-wide uppercase active:scale-95 transition-all shadow-lg shadow-primary/20">
            Send Message
          </button>
        </div>

        <div className="mt-12">
          <Link href="/" className="text-primary font-label font-bold text-sm uppercase tracking-widest hover:underline">← Back to Home</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
