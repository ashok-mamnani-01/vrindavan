import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { DateRange } from "react-day-picker";
import { api, type AppConfig } from "../lib/api";
import { addDaysLocal, countNights, formatFriendlyDate, formatIsoLocal, startOfDayLocal } from "../lib/dates";
import Navbar from "../components/Navbar";
import Hero from "../components/Hero";
import WelcomeStrip from "../components/WelcomeStrip";
import Amenities from "../components/Amenities";
import Gallery from "../components/Gallery";
import { BookingCalendar } from "../components/BookingCalendar";
import { BookingForm } from "../components/BookingForm";
import HowItWorks from "../components/HowItWorks";
import HouseRules from "../components/HouseRules";
import FAQ from "../components/FAQ";
import Footer from "../components/Footer";

const FALLBACK_CONFIG: AppConfig = {
  maxNights: 2,
  advanceDays: 90,
  maxGuests: 12,
  checkinTime: "12:00",
  checkoutTime: "11:00",
  caretakerWhatsapp: "",
  propertyAddress: "74, Vrindavan Farm House (exact address shared upon confirmation)",
  propertyMapUrl: "https://maps.google.com/?q=Vrindavan+Farm+House",
};

export default function Home() {
  const queryClient = useQueryClient();
  const [selectedRange, setSelectedRange] = useState<DateRange | undefined>(undefined);
  const formRef = useRef<HTMLDivElement | null>(null);

  const { data: config = FALLBACK_CONFIG } = useQuery({
    queryKey: ["config"],
    queryFn: api.getConfig,
    staleTime: 5 * 60 * 1000,
  });

  const [today] = useState(() => startOfDayLocal(new Date()));
  const rangeEnd = useMemo(
    () => addDaysLocal(today, config.advanceDays + config.maxNights),
    [today, config.advanceDays, config.maxNights],
  );

  const { data: availability = { booked: [], pending: [] }, isFetching } = useQuery({
    queryKey: ["availability", formatIsoLocal(today), formatIsoLocal(rangeEnd)],
    queryFn: () => api.getAvailability(formatIsoLocal(today), formatIsoLocal(rangeEnd)),
  });

  const selectedNights =
    selectedRange?.from && selectedRange?.to ? countNights(selectedRange.from, selectedRange.to) : 0;

  return (
    <div className="min-h-screen bg-ivory text-ink">
      <Navbar />
      <main>
        <Hero />
        <WelcomeStrip
          maxNights={config.maxNights}
          advanceDays={config.advanceDays}
          maxGuests={config.maxGuests}
        />
        <Amenities />
        <Gallery />

        <section id="book" className="mx-auto max-w-6xl px-5 py-16 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.26em] text-bougainvillea">
              Royal Concierge
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold text-aubergine sm:text-4xl">
              Check availability &amp; request dates
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink/75">
              Check-in is at {config.checkinTime} and check-out is at {config.checkoutTime}. Same-day turnover is
              welcome — you can check in on another guest&apos;s check-out morning.
            </p>
          </div>

          <div className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7">
              <BookingCalendar
                availability={availability}
                config={config}
                selected={selectedRange}
                onSelectRange={setSelectedRange}
                today={today}
                isLoading={isFetching}
              />
            </div>

            <div ref={formRef} className="lg:col-span-5">
              <BookingForm
                config={config}
                selectedRange={selectedRange}
                onResetDates={() => setSelectedRange(undefined)}
                onSubmitBooking={async (payload) => {
                  const res = await api.createBooking(payload);
                  await queryClient.invalidateQueries({ queryKey: ["availability"] });
                  return res;
                }}
              />
            </div>
          </div>
        </section>

        <HowItWorks />
        <HouseRules config={config} />
        <FAQ />
      </main>
      <Footer />

      {selectedRange?.from && selectedRange?.to && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-saffron/40 bg-aubergine px-4 py-3 text-ivory shadow-2xl lg:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="text-xs sm:text-sm">
              <div className="font-semibold">
                {formatFriendlyDate(selectedRange.from)} → {formatFriendlyDate(selectedRange.to)}
              </div>
              <div className="text-ivory/80">
                {selectedNights} night{selectedNights === 1 ? "" : "s"} selected
              </div>
            </div>
            <button
              type="button"
              onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth" })}
              className="min-h-[44px] rounded-full bg-bougainvillea px-5 py-2 text-sm font-semibold text-ivory"
            >
              Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
