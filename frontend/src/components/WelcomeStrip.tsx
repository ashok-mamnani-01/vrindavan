import CountUp from "./reactbits/CountUp";
import FadeContent from "./reactbits/FadeContent";

type WelcomeStripProps = {
  maxNights: number;
  advanceDays: number;
  maxGuests: number;
};

export default function WelcomeStrip({ maxNights, advanceDays, maxGuests }: WelcomeStripProps) {
  return (
    <section id="welcome" className="border-y border-saffron/35 bg-gradient-to-b from-blush/55 to-ivory py-12">
      <FadeContent className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-5 text-center sm:grid-cols-3 sm:px-6">
        <div className="royal-card bg-ivory/95 px-5 py-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-bougainvillea">
            Stay Limit
          </p>
          <div className="mt-2 font-display text-3xl font-semibold text-aubergine">
            Up to <CountUp to={maxNights} /> nights
          </div>
          <p className="mt-1.5 text-sm text-ink/75">Per booking request, so everyone gets a turn</p>
        </div>

        <div className="royal-card bg-ivory/95 px-5 py-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-bougainvillea">
            Booking Window
          </p>
          <div className="mt-2 font-display text-3xl font-semibold text-aubergine">
            <CountUp to={advanceDays} /> days ahead
          </div>
          <p className="mt-1.5 text-sm text-ink/75">Advance booking calendar open from today</p>
        </div>

        <div className="royal-card bg-ivory/95 px-5 py-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-bougainvillea">
            Gathering Size
          </p>
          <div className="mt-2 font-display text-3xl font-semibold text-aubergine">
            Up to <CountUp to={maxGuests} /> guests
          </div>
          <p className="mt-1.5 text-sm text-ink/75">Private stay for extended family &amp; close friends</p>
        </div>
      </FadeContent>
    </section>
  );
}
