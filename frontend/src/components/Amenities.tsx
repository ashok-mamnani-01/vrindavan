import { Car, Flame, Flower2, Home, Sparkles, UtensilsCrossed } from "lucide-react";
import FadeContent from "./reactbits/FadeContent";
import SpotlightCard from "./reactbits/SpotlightCard";

const AMENITIES = [
  {
    title: "Bougainvillea Lawns & Swing",
    desc: "Shaded veranda with a carved teak swing overlooking manicured gardens and blooming arches.",
    icon: Flower2,
  },
  {
    title: "Evening Bonfire Courtyard",
    desc: "Stone firepit surrounded by lounge seating and warm fairy lights for long late-night chats.",
    icon: Flame,
  },
  {
    title: "Airy Family Suites",
    desc: "Comfortable teak-furnished bedrooms with crisp linens and garden-facing arched doors.",
    icon: Home,
  },
  {
    title: "Kitchen & Dining Veranda",
    desc: "Equipped family kitchen and outdoor dining nook for unhurried breakfasts together.",
    icon: UtensilsCrossed,
  },
  {
    title: "Private Gated Parking",
    desc: "Safe on-property parking inside the compound for multiple family vehicles.",
    icon: Car,
  },
  {
    title: "On-Site Caretaker",
    desc: "Friendly caretaker support for check-in, clean linens, and local help during your stay.",
    icon: Sparkles,
  },
];

export default function Amenities() {
  return (
    <section id="stay" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20">
      <FadeContent>
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bougainvillea">
            The Farm House
          </p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-aubergine sm:text-4xl">
            Quiet mornings, lantern-lit evenings
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink/80">
            74, Vrindavan is our family sanctuary away from city noise — built for unhurried weekends, shared
            meals under the veranda, and golden hour walks across the lawn.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {AMENITIES.map((item) => {
            const Icon = item.icon;
            return (
              <SpotlightCard key={item.title} className="p-6">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-blush text-aubergine">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-aubergine">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/75">{item.desc}</p>
              </SpotlightCard>
            );
          })}
        </div>
      </FadeContent>
    </section>
  );
}
