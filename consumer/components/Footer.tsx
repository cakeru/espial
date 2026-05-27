import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/about", label: "About Us" },
  { href: "/mission", label: "Mission" },
  { href: "/services", label: "Services" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
  { href: "/contact", label: "Contact" },
];

export default function Footer() {
  return (
    <footer className="w-full mt-20 bg-stone-100 dark:bg-stone-950">
      <div className="flex flex-col md:flex-row justify-between items-center px-12 py-16 gap-8 border-t border-stone-200/20 max-w-screen-2xl mx-auto">
        {/* Brand + copyright */}
        <div className="flex flex-col items-center md:items-start gap-4">
          <span className="text-lg font-black text-amber-900 dark:text-amber-200">Espial</span>
          <p className="font-['Be_Vietnam_Pro'] text-sm uppercase tracking-widest text-stone-500">
            © 2026 Espial Editorial Pet Care. All rights reserved.
          </p>
        </div>

        {/* Links */}
        <div className="flex flex-wrap justify-center gap-8">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="font-['Be_Vietnam_Pro'] text-sm uppercase tracking-widest text-stone-500 hover:text-amber-600 dark:hover:text-amber-400 transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Social */}
        <div className="flex gap-4">
          <div className="w-10 h-10 rounded-full bg-stone-200/50 flex items-center justify-center text-amber-800 cursor-pointer hover:bg-amber-100 transition-all">
            <span className="material-symbols-outlined text-lg">public</span>
          </div>
          <div className="w-10 h-10 rounded-full bg-stone-200/50 flex items-center justify-center text-amber-800 cursor-pointer hover:bg-amber-100 transition-all">
            <span className="material-symbols-outlined text-lg">mail</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
