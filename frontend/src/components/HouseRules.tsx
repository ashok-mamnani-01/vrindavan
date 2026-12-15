import { Clock, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import type { AppConfig } from "../lib/api";
import FadeContent from "./reactbits/FadeContent";

type HouseRulesProps = {
  config: AppConfig;
};

export default function HouseRules({ config }: HouseRulesProps) {
  const whatsappUrl = config.caretakerWhatsapp
    ? `https://wa.me/${config.caretakerWhatsapp.replace(/[^0-9]/g, "")}`
    : null;

  return (
    <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-20">
      <FadeContent className="grid gap-8 lg:grid-cols-2">
        <div className="rounded-card border border-saffron/30 bg-blush/40 p-7">
          <div className="flex items-center gap-2 text-bougainvillea">
            <Clock className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold uppercase tracking-[0.2em]">Timings &amp; House Rules</span>
          </div>
          <h2 className="mt-2 font-display text-2xl font-semibold text-aubergine sm:text-3xl">
            Good to know before you pack
          </h2>
          <dl className="mt-6 space-y-3 text-sm text-ink/85">
            <div className="flex justify-between border-b border-saffron/25 pb-2">
              <dt className="font-semibold text-aubergine">Check-in / Check-out</dt>
              <dd>
                {config.checkinTime} / {config.checkoutTime}
              </dd>
            </div>
            <div className="flex justify-between border-b border-saffron/25 pb-2">
              <dt className="font-semibold text-aubergine">Max stay per request</dt>
              <dd>{config.maxNights} nights</dd>
            </div>
            <div className="flex justify-between border-b border-saffron/25 pb-2">
              <dt className="font-semibold text-aubergine">Maximum group size</dt>
              <dd>{config.maxGuests} guests</dd>
            </div>
            <div className="flex justify-between border-b border-saffron/25 pb-2">
              <dt className="font-semibold text-aubergine">Quiet hours</dt>
              <dd>10:00 pm – 7:00 am (outdoor music off)</dd>
            </div>
            <div className="flex justify-between pb-1">
              <dt className="font-semibold text-aubergine">Smoking &amp; Pets</dt>
              <dd>Outdoors only; ask owner in comments</dd>
            </div>
          </dl>
          <p className="mt-5 flex items-start gap-2 text-xs text-ink/70">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-aubergine" aria-hidden="true" />
            <span>It&apos;s our family home — please treat the house and garden with care.</span>
          </p>
        </div>

        <div className="flex flex-col justify-between rounded-card border border-saffron/30 bg-ivory p-7 shadow-sm">
          <div>
            <div className="flex items-center gap-2 text-bougainvillea">
              <MapPin className="h-5 w-5" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-[0.2em]">Location &amp; Caretaker</span>
            </div>
            <h2 className="mt-2 font-display text-2xl font-semibold text-aubergine sm:text-3xl">
              Getting to 74, Vrindavan
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/80">{config.propertyAddress}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink/70">
              Exact gate pin and caretaker contact are included in your confirmation email once your stay is approved.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={config.propertyMapUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-aubergine px-5 py-2.5 text-sm font-semibold text-ivory transition hover:bg-aubergine/90"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Get directions
            </a>
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-aubergine/30 bg-blush/50 px-5 py-2.5 text-sm font-semibold text-aubergine transition hover:bg-blush"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Questions? WhatsApp us
              </a>
            )}
          </div>
        </div>
      </FadeContent>
    </section>
  );
}
