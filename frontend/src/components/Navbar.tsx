import { useEffect, useState } from "react";

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled
          ? "bg-[#1F1033]/95 text-ivory shadow-lg shadow-aubergine/20 backdrop-blur border-b border-saffron/35"
          : "bg-gradient-to-b from-[#1A0D2B]/70 to-transparent text-ivory"
      }`}
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6"
      >
        <a href="#top" className="flex items-center gap-2.5 group">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-saffron/60 bg-aubergine/90 font-display text-sm font-semibold text-saffron shadow-sm transition group-hover:border-saffron">
            74
          </span>
          <span className="font-display text-xl font-semibold tracking-wide text-ivory">
            74 Vrindavan
          </span>
        </a>

        <div className="hidden items-center gap-8 text-xs font-semibold uppercase tracking-[0.18em] md:flex">
          <a href="#stay" className="text-ivory/85 hover:text-saffron transition-colors">
            Stay
          </a>
          <a href="#gallery" className="text-ivory/85 hover:text-saffron transition-colors">
            Gallery
          </a>
          <a href="#book" className="text-ivory/85 hover:text-saffron transition-colors">
            Book
          </a>
          <a href="#faq" className="text-ivory/85 hover:text-saffron transition-colors">
            FAQ
          </a>
        </div>

        <a
          href="#book"
          className="inline-flex min-h-[44px] items-center rounded-full border border-saffron/60 bg-gradient-to-r from-bougainvillea to-[#B3203F] px-5 py-2 text-sm font-semibold text-ivory shadow-md shadow-aubergine/30 transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
        >
          Book now
        </a>
      </nav>
    </header>
  );
}
