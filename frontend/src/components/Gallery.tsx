import { useState } from "react";
import { X } from "lucide-react";
import FadeContent from "./reactbits/FadeContent";
import RoyalDivider from "./RoyalDivider";

const PHOTOS = [
  {
    src: "/media/hero-exterior.jpg",
    title: "Twilight Courtyard",
    alt: "Exterior arches of 74 Vrindavan draped in bougainvillea at twilight",
  },
  {
    src: "/media/garden-swing.jpg",
    title: "Veranda & Teak Swing",
    alt: "Carved wooden garden swing on shaded veranda surrounded by pink bougainvillea",
  },
  {
    src: "/media/living-suite.jpg",
    title: "Garden-View Suite",
    alt: "Airy farmhouse bedroom with teak beams and arched doors opening to the lawn",
  },
  {
    src: "/media/bonfire-evening.jpg",
    title: "Bonfire Gatherings",
    alt: "Stone firepit courtyard lit with brass lanterns and fairy lights at dusk",
  },
];

export default function Gallery() {
  const [active, setActive] = useState<(typeof PHOTOS)[number] | null>(null);

  return (
    <section id="gallery" className="border-y border-saffron/30 bg-gradient-to-b from-blush/40 via-blush/25 to-ivory py-16 sm:py-24">
      <FadeContent className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-bougainvillea">Gallery</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-aubergine sm:text-4xl">
              Around 74, Vrindavan
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <RoyalDivider className="hidden sm:flex" />
            <p className="text-xs font-semibold uppercase tracking-widest text-ink/65">Tap photo to expand</p>
          </div>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PHOTOS.map((photo) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setActive(photo)}
              className="royal-card group relative overflow-hidden bg-ivory text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bougainvillea"
            >
              <img
                src={photo.src}
                alt={photo.alt}
                width={800}
                height={600}
                loading="lazy"
                decoding="async"
                className="h-72 w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-2 rounded-[16px] border border-saffron/30 pointer-events-none" />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A0D2B]/90 via-[#1A0D2B]/40 to-transparent p-4 text-ivory">
                <p className="font-display text-lg font-medium tracking-wide text-ivory">{photo.title}</p>
              </div>
            </button>
          ))}
        </div>
      </FadeContent>

      {active && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={active.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-4 backdrop-blur-sm"
          onClick={() => setActive(null)}
        >
          <div className="relative w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setActive(null)}
              aria-label="Close photo"
              className="absolute right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-saffron/40 bg-aubergine/90 text-ivory hover:bg-aubergine"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={active.src}
              alt={active.alt}
              className="max-h-[82vh] w-full rounded-card border border-saffron/45 bg-aubergine object-contain"
            />
            <p className="mt-3 text-center font-display text-lg text-saffron">{active.title}</p>
          </div>
        </div>
      )}
    </section>
  );
}
