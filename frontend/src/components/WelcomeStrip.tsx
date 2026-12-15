import CountUp from "./reactbits/CountUp";
import FadeContent from "./reactbits/FadeContent";

type WelcomeStripProps = {
  maxNights: number;
  advanceDays: number;
  maxGuests: number;
};

export default function WelcomeStrip({ maxNights, advanceDays, maxGuests }: WelcomeStripProps) {
  return (
    <section id="welcome" className="border-b border-saffron/25 bg-blush/50 py-10">
      <FadeContent className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-5 text-center sm:grid-cols-3 sm:px-6">
        <div className="rounded-card border border-saffron/30 bg-ivory/90 px-5 py-6">
          <div className="font-display text-3xl font-semibold text-aubergine">
            Up to <CountUp to={maxNights} /> nights
          </div>
          <p className="mt-1 text-sm text-ink/75">Per booking request, so everyone gets a turn</p>
        </div>

        <div className="rounded-card border border-saffron/30 bg-ivory/90 px-5 py-6">
          <div className="font-display text-3xl font-semibold text-aubergine">
            <CountUp to={advanceDays} /> days ahead
          </div>
          <p className="mt-1 text-sm text-ink/75">Advance booking window open from today</p>
        </div>

        <div className="rounded-card border border-saffron/30 bg-ivory/90 px-5 py-6">
          <div className="font-display text-3xl font-semibold text-aubergine">
            Up to <CountUp to={maxGuests} /> guests
          </div>
          <p className="mt-1 text-sm text-ink/75">Private stay for extended family &amp; close friends</p>
        </div>
      </FadeContent>
    </section>
  );
}
