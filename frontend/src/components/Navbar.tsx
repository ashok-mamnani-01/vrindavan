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
          ? "bg-ivory/95 text-aubergine shadow-sm backdrop-blur border-b border-saffron/30"
          : "bg-transparent text-ivory"
      }`}
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6"
      >
        <a href="#top" className="font-display text-xl font-semibold tracking-tight">
          74 Vrindavan
        </a>

        <div className="hidden items-center gap-7 text-sm font-medium md:flex">
          <a href="#stay" className="hover:text-bougainvillea transition-colors">
            Stay
          </a>
          <a href="#gallery" className="hover:text-bougainvillea transition-colors">
            Gallery
          </a>
          <a href="#book" className="hover:text-bougainvillea transition-colors">
            Book
          </a>
          <a href="#faq" className="hover:text-bougainvillea transition-colors">
            FAQ
          </a>
        </div>

        <a
          href="#book"
          className="inline-flex min-h-[44px] items-center rounded-full bg-bougainvillea px-5 py-2 text-sm font-semibold text-ivory shadow-sm transition hover:bg-bougainvillea/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
        >
          Book now
        </a>
      </nav>
    </header>
  );
}
