import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default function PrivacyPage() {
  return (
    <>
      <Header />
      <main className="pt-32 pb-20 px-6 md:px-12 max-w-3xl mx-auto">
        <header className="mb-12">
          <h1 className="text-4xl md:text-5xl font-headline font-extrabold text-on-surface tracking-tight leading-tight">
            Privacy <span className="text-primary italic">Policy.</span>
          </h1>
          <p className="text-on-surface-variant mt-3 text-sm">Last updated: January 1, 2026</p>
        </header>

        <div className="space-y-10 text-on-surface-variant font-body leading-relaxed text-sm">
          {[
            {
              title: "Information We Collect",
              body: "We collect information you provide directly, such as your name, email address, and pet details when you create an account or make a booking. We also collect usage data such as pages visited and features used to improve our platform.",
            },
            {
              title: "How We Use Your Information",
              body: "We use your information to process bookings, communicate with you about your appointments, improve our services, and send you relevant updates. We do not sell your personal data to third parties.",
            },
            {
              title: "Data Sharing",
              body: "We share your information with service providers (groomers, vets, etc.) only as necessary to fulfill your booking. We may share data with trusted partners who assist us in operating our platform, subject to confidentiality agreements.",
            },
            {
              title: "Cookies",
              body: "We use cookies and similar technologies to maintain your session, remember preferences, and analyze platform usage. You can control cookie settings through your browser.",
            },
            {
              title: "Data Security",
              body: "We use industry-standard encryption (256-bit SSL) to protect your data. Your payment information is never stored on our servers and is handled by PCI-DSS compliant payment processors.",
            },
            {
              title: "Your Rights",
              body: "Under the Philippine Data Privacy Act, you have the right to access, correct, and request deletion of your personal data. Contact us at privacy@espial.pet to exercise these rights.",
            },
            {
              title: "Contact",
              body: "For privacy inquiries, contact our Data Protection Officer at privacy@espial.pet.",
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
