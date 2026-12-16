import { useState } from "react";
import { ChevronDown } from "lucide-react";
import FadeContent from "./reactbits/FadeContent";

const FAQS = [
  {
    q: "Is there any fee or payment required?",
    a: "No — 74, Vrindavan is open exclusively for our extended family and friends. Submitting a request is free.",
  },
  {
    q: "Why is there a 2-night maximum per booking?",
    a: "Keeping each stay to 1 or 2 nights helps more relatives and friends enjoy weekends at the farm house.",
  },
  {
    q: "What happens while my request is Pending?",
    a: "Pending dates are temporarily held for you for up to 48 hours so nobody else can book the same nights while the owner reviews.",
  },
  {
    q: "Can I check in on the same day another guest checks out?",
    a: "Yes. Check-out is at 11:00 am and check-in is at 12:00 pm, so same-day turnover is allowed.",
  },
  {
    q: "How do I cancel if plans change?",
    a: "Every confirmation and receipt email includes a private cancel link so you can release the dates immediately.",
  },
];

export default function FAQ() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="border-t border-saffron/25 bg-blush/30 py-16 sm:py-24">
      <FadeContent className="mx-auto max-w-3xl px-5 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-bougainvillea">Questions</p>
          <h2 className="mt-2 font-display text-3xl font-semibold text-aubergine sm:text-4xl">
            Frequently asked
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={item.q}
                className="royal-card overflow-hidden bg-ivory/95"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex min-h-[52px] w-full items-center justify-between gap-4 px-5 py-4 text-left font-medium text-aubergine"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && <div className="px-5 pb-4 text-sm leading-relaxed text-ink/80">{item.a}</div>}
              </div>
            );
          })}
        </div>
      </FadeContent>
    </section>
  );
}
