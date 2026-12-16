import { lazy, Suspense, useState } from "react";
import { ChevronDown, Play, X } from "lucide-react";
import { useReducedMotion } from "motion/react";
import Magnet from "./reactbits/Magnet";
import SplitText from "./reactbits/SplitText";
import RoyalDivider from "./RoyalDivider";

const Aurora = lazy(() => import("./reactbits/Aurora"));

function shouldPlayHeroVideo(): boolean {
  if (typeof navigator === "undefined") return true;
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  if (!conn) return true;
  if (conn.saveData) return false;
  return conn.effectiveType !== "slow-2g" && conn.effectiveType !== "2g";
}

export default function Hero() {
  const [tourOpen, setTourOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const [allowVideo] = useState(() => shouldPlayHeroVideo());
  const showVideo = allowVideo && !reducedMotion;

  return (
    <section
      id="top"
      className="relative flex min-h-[94vh] items-center justify-center overflow-hidden bg-[#1A0D2B] text-ivory"
    >
      {showVideo ? (
        <video
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          poster="/media/hero-exterior.jpg"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75"
        >
          <source src="/media/hero-loop.webm" type="video/webm" />
        </video>
      ) : (
        <img
          src="/media/hero-exterior.jpg"
          alt="74, Vrindavan farm house exterior framed by magenta bougainvillea and warm lanterns at dusk"
          width={1920}
          height={1080}
          fetchPriority="high"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-70"
        />
      )}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#1A0D2B]/90 via-aubergine/60 to-[#1A0D2B]/95"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 hidden rounded-[28px] border border-saffron/25 sm:block sm:inset-7"
      />
      <Suspense fallback={null}>
        <Aurora />
      </Suspense>

      <div className="relative z-10 mx-auto max-w-4xl px-5 pt-20 text-center sm:px-8">
        <p className="mb-5 inline-flex items-center gap-2.5 rounded-full border border-saffron/55 bg-[#1D0F30]/75 px-5 py-1.5 text-xs font-semibold uppercase tracking-[0.26em] text-saffron shadow-sm backdrop-blur">
          <span aria-hidden="true">✦</span> Family &amp; Friends Heritage Retreat <span aria-hidden="true">✦</span>
        </p>

        <h1 className="font-display font-semibold leading-[1.06] tracking-tight text-ivory drop-shadow-sm [font-size:clamp(2.5rem,7vw,5.5rem)]">
          <SplitText text="Advance Booking for 74, Vrindavan" />
        </h1>

        <RoyalDivider light className="mt-6" />

        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-ivory/90 sm:text-lg">
          Our family&apos;s private estate, warmly opened to extended family and cherished friends. Reserve up to two
          serene nights beneath lantern-lit bougainvillea arches.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <Magnet>
            <a
              href="#book"
              className="inline-flex min-h-[48px] items-center justify-center rounded-full border border-saffron/60 bg-gradient-to-r from-bougainvillea via-[#C92A61] to-[#B3203F] px-8 py-3 text-base font-semibold text-ivory shadow-xl shadow-[#1A0D2B]/50 transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
            >
              Check availability
            </a>
          </Magnet>

          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-full border border-saffron/50 bg-[#1D0F30]/65 px-7 py-3 text-base font-medium text-ivory backdrop-blur transition hover:border-saffron hover:text-saffron focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-saffron"
          >
            <Play className="h-4 w-4 text-saffron" aria-hidden="true" />
            Watch the stay
          </button>
        </div>

        <a
          href="#welcome"
          aria-label="Scroll to overview"
          className="mt-12 inline-flex flex-col items-center gap-1 text-xs uppercase tracking-[0.25em] text-saffron/85 hover:text-saffron"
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
            className="relative w-full max-w-3xl overflow-hidden rounded-card border border-saffron/45 bg-aubergine p-6 text-ivory shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl text-saffron">Evening Glimpse of 74, Vrindavan</h2>
              <button
                type="button"
                onClick={() => setTourOpen(false)}
                aria-label="Close stay preview"
                className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-ivory/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-saffron/35 bg-[#1A0D2B]">
              <video
                controls
                autoPlay
                loop
                muted
                playsInline
                preload="metadata"
                poster="/media/hero-exterior.jpg"
                className="aspect-video w-full object-cover"
              >
                <source src="/media/stay-tour.webm" type="video/webm" />
              </video>
            </div>
            <p className="mt-4 text-sm text-ivory/80">
              A quick glimpse around 74, Vrindavan — twilight courtyard, veranda swing, suites, and evening bonfire.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
