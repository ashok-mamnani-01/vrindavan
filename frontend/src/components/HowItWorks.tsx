import FadeContent from "./reactbits/FadeContent";
import RoyalDivider from "./RoyalDivider";

const STEPS = [
  { num: "I", title: "Pick dates", desc: "Choose 1 or 2 available nights within the next 90 days." },
  { num: "II", title: "Share details", desc: "Tell us who is coming and leave your contact details." },
  { num: "III", title: "Owner approves", desc: "Your request holds the dates while the owner reviews it." },
  { num: "IV", title: "Confirmation email", desc: "Receive your booking pass, directions, and calendar invite." },
];

export default function HowItWorks() {
  return (
    <section className="border-y border-saffron/35 bg-gradient-to-b from-[#1F1033] via-aubergine to-[#1A0D2B] py-16 text-ivory sm:py-24">
      <FadeContent className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.26em] text-saffron">Simple Flow</p>
          <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">How booking works</h2>
          <RoyalDivider light className="mt-4" />
        </div>

        <div className="mt-11 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className="rounded-card border border-saffron/35 bg-ivory/[0.06] p-6 shadow-lg shadow-[#130820]/40 backdrop-blur-sm"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-saffron/60 bg-saffron/15 font-display text-sm font-bold text-saffron">
                {s.num}
              </span>
              <h3 className="mt-4 font-display text-xl font-semibold text-ivory">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ivory/80">{s.desc}</p>
            </div>
          ))}
        </div>
      </FadeContent>
    </section>
  );
}
