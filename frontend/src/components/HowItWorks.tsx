import FadeContent from "./reactbits/FadeContent";

const STEPS = [
  { num: "01", title: "Pick dates", desc: "Choose 1 or 2 available nights within the next 90 days." },
  { num: "02", title: "Share details", desc: "Tell us who is coming and leave your contact details." },
  { num: "03", title: "Owner approves", desc: "Your request holds the dates while the owner reviews it." },
  { num: "04", title: "Confirmation email", desc: "Receive your booking pass, directions, and calendar invite." },
];

export default function HowItWorks() {
  return (
    <section className="bg-aubergine py-16 text-ivory sm:py-20">
      <FadeContent className="mx-auto max-w-6xl px-5 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">Simple Flow</p>
        <h2 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">How booking works</h2>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className="rounded-card border border-saffron/30 bg-ivory/5 p-6 backdrop-blur-sm"
            >
              <span className="inline-block rounded-full bg-saffron px-3 py-1 text-xs font-bold text-ink">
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
