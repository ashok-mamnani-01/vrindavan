import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { DateRange } from "react-day-picker";
import type { AppConfig, BookingCreateResponse, BookingRequest } from "../lib/api";
import { countNights, formatFriendlyDate, formatIsoLocal } from "../lib/dates";

type BookingFormProps = {
  config: AppConfig;
  selectedRange: DateRange | undefined;
  onSubmitBooking: (payload: BookingRequest) => Promise<BookingCreateResponse>;
  onResetDates?: () => void;
};

export function BookingForm({
  config,
  selectedRange,
  onSubmitBooking,
  onResetDates,
}: BookingFormProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState<BookingCreateResponse | null>(null);

  const schema = z.object({
    name: z.string().trim().min(2, "Please enter your full name").max(80),
    email: z.string().trim().email("Please enter a valid email address"),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 -]{8,15}$/, "Enter a valid phone number (8–15 digits, e.g. +91 9876543210)"),
    guests: z.coerce
      .number()
      .int()
      .min(1, "At least 1 guest is required")
      .max(config.maxGuests, `Maximum ${config.maxGuests} guests allowed`),
    comments: z
      .string()
      .trim()
      .min(5, "Please list who is coming (at least 5 characters)")
      .max(1000),
    consent: z.boolean().refine((v) => v === true, {
      message: "Please confirm you understand this is a request pending owner approval",
    }),
    website: z.string().optional(),
  });

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema) as never,
    defaultValues: {
      name: "",
      email: "",
      phone: "+91 ",
      guests: 2,
      comments: "",
      consent: false,
      website: "",
    },
  });

  const hasValidDates = Boolean(selectedRange?.from && selectedRange?.to);
  const nights =
    selectedRange?.from && selectedRange?.to
      ? countNights(selectedRange.from, selectedRange.to)
      : 0;

  async function onSubmit(values: FormValues) {
    setServerError(null);
    if (!selectedRange?.from || !selectedRange?.to) {
      setServerError("Please select your check-in and check-out dates on the calendar first.");
      return;
    }
    try {
      const res = await onSubmitBooking({
        name: values.name,
        email: values.email,
        phone: values.phone,
        guests: values.guests,
        comments: values.comments,
        checkIn: formatIsoLocal(selectedRange.from),
        checkOut: formatIsoLocal(selectedRange.to),
        website: values.website ?? "",
      });
      setSuccess(res);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Unable to submit request. Please try again.");
    }
  }

  if (success) {
    return (
      <div className="royal-card bg-ivory/95 p-6 sm:p-8">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-saffron/50 bg-aubergine text-saffron">
          <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
        </div>
        <h3 className="mt-4 font-display text-2xl font-semibold text-aubergine">Request sent</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink/85">
          Request sent. You&apos;ll get an email once the owner decides. Check spam if you don&apos;t see it.
        </p>

        <div className="mt-5 rounded-2xl border border-saffron/30 bg-blush/40 p-4 text-sm text-aubergine">
          <div>
            <span className="font-semibold">Reference:</span>{" "}
            <span className="font-mono font-bold">{success.ref}</span>
          </div>
          {selectedRange?.from && selectedRange?.to && (
            <div className="mt-1">
              <span className="font-semibold">Dates:</span> {formatFriendlyDate(selectedRange.from)} →{" "}
              {formatFriendlyDate(selectedRange.to)} ({nights} night{nights === 1 ? "" : "s"})
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccess(null);
            reset();
            onResetDates?.();
          }}
          className="mt-6 inline-flex min-h-[44px] items-center rounded-full border border-aubergine/30 px-5 py-2 text-sm font-semibold text-aubergine hover:bg-blush/50"
        >
          Make another request
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="royal-card bg-ivory/95 p-5 sm:p-7"
    >
      <div className="border-b border-saffron/35 pb-4">
        <h3 className="font-display text-xl font-semibold text-aubergine">Guest details</h3>
        <p className="mt-1 text-xs font-medium text-ink/75">
          {hasValidDates && selectedRange?.from && selectedRange?.to
            ? `Requesting ${formatFriendlyDate(selectedRange.from)} → ${formatFriendlyDate(selectedRange.to)} (${nights} night${nights === 1 ? "" : "s"})`
            : "Pick dates on the calendar to request your stay."}
        </p>
      </div>

      {/* Honeypot field hidden from real users */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="website">Website</label>
        <input id="website" tabIndex={-1} autoComplete="off" {...register("website")} />
      </div>

      <div className="mt-5 space-y-4">
        <div>
          <label htmlFor="booking-name" className="block text-sm font-medium text-aubergine">
            Full name
          </label>
          <input
            id="booking-name"
            type="text"
            autoComplete="name"
            {...register("name")}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-ivory px-3.5 py-2 text-sm text-ink focus:border-bougainvillea focus:outline-none focus:ring-2 focus:ring-bougainvillea/20"
            placeholder="e.g. Asha Patel"
          />
          {errors.name && <p className="mt-1 text-xs text-rose">{errors.name.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="booking-email" className="block text-sm font-medium text-aubergine">
              Email
            </label>
            <input
              id="booking-email"
              type="email"
              autoComplete="email"
              {...register("email")}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-ivory px-3.5 py-2 text-sm text-ink focus:border-bougainvillea focus:outline-none focus:ring-2 focus:ring-bougainvillea/20"
              placeholder="you@example.com"
            />
            {errors.email && <p className="mt-1 text-xs text-rose">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="booking-phone" className="block text-sm font-medium text-aubergine">
              Phone (WhatsApp)
            </label>
            <input
              id="booking-phone"
              type="tel"
              autoComplete="tel"
              {...register("phone")}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-ivory px-3.5 py-2 text-sm text-ink focus:border-bougainvillea focus:outline-none focus:ring-2 focus:ring-bougainvillea/20"
              placeholder="+91 9876543210"
            />
            {errors.phone && <p className="mt-1 text-xs text-rose">{errors.phone.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="booking-guests" className="block text-sm font-medium text-aubergine">
            Number of guests (max {config.maxGuests})
          </label>
          <input
            id="booking-guests"
            type="number"
            min={1}
            max={config.maxGuests}
            {...register("guests")}
            className="mt-1 min-h-[44px] w-full rounded-xl border border-aubergine/20 bg-ivory px-3.5 py-2 text-sm text-ink focus:border-bougainvillea focus:outline-none focus:ring-2 focus:ring-bougainvillea/20"
          />
          {errors.guests && <p className="mt-1 text-xs text-rose">{errors.guests.message}</p>}
        </div>

        <div>
          <label htmlFor="booking-comments" className="block text-sm font-medium text-aubergine">
            Who&apos;s coming? Names of everyone &amp; any special requests
          </label>
          <textarea
            id="booking-comments"
            rows={3}
            {...register("comments")}
            className="mt-1 w-full rounded-xl border border-aubergine/20 bg-ivory px-3.5 py-2.5 text-sm text-ink focus:border-bougainvillea focus:outline-none focus:ring-2 focus:ring-bougainvillea/20"
            placeholder="e.g. 4 family members: Asha, Raj, Meera, Dev. Arriving around noon."
          />
          {errors.comments && <p className="mt-1 text-xs text-rose">{errors.comments.message}</p>}
        </div>

        <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink/85">
          <input
            type="checkbox"
            {...register("consent")}
            className="mt-0.5 h-4 w-4 rounded border-aubergine/30 text-bougainvillea focus:ring-bougainvillea"
          />
          <span>I understand this is a request and is confirmed only after owner approval.</span>
        </label>
        {errors.consent && <p className="text-xs text-rose">{errors.consent.message}</p>}

        <div aria-live="polite">
          {serverError && (
            <div className="rounded-xl border border-rose/40 bg-rose/10 px-3.5 py-2.5 text-sm text-rose">
              {serverError}
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-saffron/60 bg-gradient-to-r from-bougainvillea via-[#C92A61] to-[#B3203F] px-6 py-3 text-base font-semibold text-ivory shadow-lg shadow-aubergine/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {isSubmitting ? "Sending request…" : "Request booking"}
        </button>
      </div>
    </form>
  );
}
