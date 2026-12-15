import { useState } from "react";
import { X } from "lucide-react";
import FadeContent from "./reactbits/FadeContent";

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
    <section id="gallery" className="bg-blush/35 py-16 sm:py-20">
      <FadeContent className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">Gallery</p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-aubergine sm:text-4xl">
              Around 74, Vrindavan
            </h2>
          </div>
          <p className="text-sm text-ink/70">Tap any photo to expand</p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PHOTOS.map((photo) => (
            <button
              key={photo.src}
              type="button"
              onClick={() => setActive(photo)}
              className="group relative overflow-hidden rounded-card border border-saffron/30 bg-ivory text-left shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bougainvillea"
            >
              <img
                src={photo.src}
                alt={photo.alt}
                width={800}
                height={600}
                loading="lazy"
                decoding="async"
                className="h-64 w-full object-cover transition duration-500 group-hover:scale-105"
              />
              <div className="bg-gradient-to-t from-aubergine/85 via-aubergine/20 to-transparent absolute inset-x-0 bottom-0 p-4 text-ivory">
                <p className="font-display text-lg font-medium">{photo.title}</p>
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
          <div className="relative max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setActive(null)}
              aria-label="Close photo"
              className="absolute right-3 top-3 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-aubergine/80 text-ivory hover:bg-aubergine"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={active.src}
              alt={active.alt}
              className="max-h-[82vh] w-full rounded-card object-contain bg-aubergine"
            />
            <p className="mt-3 text-center font-display text-lg text-ivory">{active.title}</p>
          </div>
        </div>
      )}
    </section>
  );
}
