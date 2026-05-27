import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function TermsPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Terms of <span className="text-primary italic">Service.</span>
          </h1>
          <p className="text-on-surface-variant mt-3 text-sm">Last updated: January 1, 2026</p>
        </header>

        <div className="space-y-10 text-on-surface-variant font-body leading-relaxed text-sm">
          {[
            {
              title: "Acceptance of Terms",
              body: "By using Espial, you agree to these Terms of Service. If you do not agree, please do not use our platform.",
            },
            {
              title: "Eligibility",
              body: "You must be at least 18 years old to create an account. By registering, you confirm that all information you provide is accurate and complete.",
            },
            {
              title: "Bookings and Cancellations",
              body: "Bookings are confirmed when a provider accepts your request. You may cancel or reschedule up to 24 hours before your appointment at no charge. Late cancellations may be subject to a fee at the provider's discretion.",
            },
            {
              title: "Payments",
              body: "Cash on Arrival bookings require a ₱100 non-refundable reservation fee paid via GCash or Maya at the time of booking. This fee secures your appointment and covers platform service costs. The remaining grooming and service fees are paid directly to the provider on the day of service. Reservation fees are non-refundable for no-shows or late cancellations.",
            },
            {
              title: "Provider Conduct",
              body: "Providers are independent businesses, not employees of Espial. Espial is not responsible for the quality of services provided, but we maintain standards through our review system and verification process.",
            },
            {
              title: "The Espial Guarantee",
              body: "If your pet is not treated to our standard of care, Espial will investigate and work to resolve the issue, including facilitating refunds where appropriate.",
            },
            {
              title: "Limitation of Liability",
              body: "Espial is a marketplace platform. To the maximum extent permitted by law, Espial is not liable for any indirect, incidental, or consequential damages arising from use of our services.",
            },
            {
              title: "Contact",
              body: "For questions about these terms, contact us at legal@espial.pet.",
            },
          ].map(({ title, body }) => (
            <section key={title}>
              <h2 className="font-headline font-bold text-on-surface text-base mb-3">{title}</h2>
              <p>{body}</p>
            </section>
          ))}
        </div>

        <div className="mt-12">
          <Link href="/" className="text-primary font-label font-bold text-sm uppercase tracking-widest hover:underline">← Back to Home</Link>
        </div>
      </main>
      <Footer />
    </>
  );
}
