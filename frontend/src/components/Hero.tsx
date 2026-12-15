import { lazy, Suspense, useState } from "react";
import { ChevronDown, Play, X } from "lucide-react";
import Magnet from "./reactbits/Magnet";
import SplitText from "./reactbits/SplitText";

const Aurora = lazy(() => import("./reactbits/Aurora"));

export default function Hero() {
  const [tourOpen, setTourOpen] = useState(false);

  return (
    <section
      id="top"
      className="relative flex min-h-[92vh] items-center justify-center overflow-hidden bg-aubergine text-ivory"
    >
      <img
        src="/media/hero-exterior.jpg"
        alt="74, Vrindavan farm house exterior framed by magenta bougainvillea and warm lanterns at dusk"
        width={1920}
        height={1080}
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-aubergine/80 via-aubergine/60 to-aubergine/90"
      />
      <Suspense fallback={null}>
        <Aurora />
      </Suspense>

      <div className="relative z-10 mx-auto max-w-4xl px-5 pt-16 text-center sm:px-8">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-saffron/40 bg-aubergine/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-saffron backdrop-blur">
          Family &amp; Friends Retreat
        </p>

        <h1 className="font-display font-semibold leading-[1.08] tracking-tight text-ivory [font-size:clamp(2.5rem,7vw,5.5rem)]">
          <SplitText text="Advance Booking for 74, Vrindavan" />
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ivory/90 sm:text-lg">
          Our family&apos;s farm house, now open to our extended family and friends. Pick up to two peaceful nights
          under twilight bougainvillea and open skies.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Magnet>
            <a
              href="#book"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-bougainvillea px-7 py-3 text-base font-semibold text-ivory shadow-lg shadow-bougainvillea/25 transition hover:bg-bougainvillea/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              Check availability
            </a>
          </Magnet>

          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-ivory/40 bg-aubergine/50 px-6 py-3 text-base font-medium text-ivory backdrop-blur transition hover:border-saffron hover:text-saffron focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            Watch the stay
          </button>
        </div>

        <a
          href="#welcome"
          aria-label="Scroll to overview"
          className="mt-12 inline-flex flex-col items-center gap-1 text-xs uppercase tracking-widest text-ivory/75 hover:text-saffron"
        >
          <span>Explore</span>
          <ChevronDown className="h-5 w-5 animate-bounce" aria-hidden="true" />
        </a>
      </div>

      {tourOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="74, Vrindavan stay showcase"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-4 backdrop-blur-sm"
          onClick={() => setTourOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl overflow-hidden rounded-card border border-saffron/30 bg-aubergine p-5 text-ivory shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-xl">Evening Glimpse of 74, Vrindavan</h2>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                aria-label="Close stay preview"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-ivory/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <img
                src="/media/hero-exterior.jpg"
                alt="74 Vrindavan exterior at dusk"
                className="h-56 w-full rounded-2xl object-cover"
              />
              <img
                src="/media/bonfire-evening.jpg"
                alt="Evening bonfire courtyard at 74 Vrindavan"
                className="h-56 w-full rounded-2xl object-cover"
              />
            </div>
            <p className="mt-4 text-sm text-ivory/80">
              Full walkthrough video coming soon from the family. Scroll down to explore the gallery or request dates.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
