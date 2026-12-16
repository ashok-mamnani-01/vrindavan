import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BookingForm } from "./BookingForm";
import { BookingCalendar } from "./BookingCalendar";

const DEFAULT_CONFIG = {
  maxNights: 2,
  advanceDays: 90,
  maxGuests: 12,
  checkinTime: "12:00",
  checkoutTime: "11:00",
  caretakerWhatsapp: "",
  propertyAddress: "74, Vrindavan",
  propertyMapUrl: "https://maps.google.com",
};

describe("BookingCalendar & BookingForm TDD", () => {
  it("shows legend and calm error when selecting more than 2 nights", () => {
    const onSelectRange = vi.fn();
    render(
      <BookingCalendar
        availability={{ booked: [], pending: [] }}
        config={DEFAULT_CONFIG}
        selected={{ from: new Date(2026, 11, 16), to: undefined }}
        onSelectRange={onSelectRange}
        today={new Date(2026, 11, 15)}
      />,
    );
    expect(screen.getByText(/^Available$/)).toBeInTheDocument();
    expect(screen.getByText(/Booked \(unavailable\)/)).toBeInTheDocument();
    expect(screen.getByText(/Pending approval/)).toBeInTheDocument();

    // Clicking day 19 after check-in on day 16 (3 nights) keeps check-in and warns gently
    const day19 = screen.getAllByRole("button", { name: /December 19/i })[0];
    fireEvent.click(day19);
    expect(screen.getByText(/Max 2 nights per booking/i)).toBeInTheDocument();
    expect(onSelectRange).toHaveBeenCalledWith({
      from: new Date(2026, 11, 16),
      to: undefined,
    });
  });

  it("validates form fields and renders success reference after submission", async () => {
    const onSubmitBooking = vi.fn().mockResolvedValue({ ref: "VR-2026-0042", status: "pending" });
    render(
      <BookingForm
        config={DEFAULT_CONFIG}
        selectedRange={{ from: new Date(2026, 11, 20), to: new Date(2026, 11, 22) }}
        onSubmitBooking={onSubmitBooking}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Full name/i), { target: { value: "Asha Patel" } });
    fireEvent.change(screen.getByLabelText(/Email/i), { target: { value: "asha@example.com" } });
    fireEvent.change(screen.getByLabelText(/Phone/i), { target: { value: "+91 9876543210" } });
    fireEvent.change(screen.getByLabelText(/Number of guests/i), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText(/Who's coming/i), {
      target: { value: "Asha, Raj, Meera, Dev" },
    });
    fireEvent.click(screen.getByLabelText(/I understand this is a request/i));
    fireEvent.click(screen.getByRole("button", { name: /Request booking/i }));

    await waitFor(() => {
      expect(onSubmitBooking).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText(/VR-2026-0042/)).toBeInTheDocument();
    expect(screen.getByText(/Check spam if you don't see it/i)).toBeInTheDocument();
  });
});
