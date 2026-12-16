import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="border-t border-saffron/40 bg-[#1A0D2B] py-12 text-ivory">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-display text-xl font-semibold text-saffron">74, Vrindavan</p>
          <p className="mt-1 text-xs text-ivory/75">
            Hosted with love by the family. Privacy: only booked dates appear publicly — never guest names.
          </p>
        </div>
        <div className="flex items-center gap-6 text-xs font-semibold uppercase tracking-widest text-ivory/80">
          <a href="#book" className="hover:text-saffron transition-colors">
            Book a stay
          </a>
          <Link to="/admin" className="hover:text-saffron transition-colors">
            Owner admin
          </Link>
        </div>
      </div>
    </footer>
  );
}
