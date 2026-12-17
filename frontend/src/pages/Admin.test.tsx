import { describe, expect, it, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Admin from "./Admin";
import { api } from "../lib/api";

vi.mock("../lib/api", () => ({
  api: {
    adminMe: vi.fn(),
    adminLogin: vi.fn(),
    adminLogout: vi.fn(),
    adminBookings: vi.fn(),
    adminBlocks: vi.fn(),
    adminEmailLogs: vi.fn(),
    adminStats: vi.fn(),
    adminSettings: vi.fn(),
    adminUpdateSettings: vi.fn(),
    adminDecide: vi.fn(),
    adminCalendar: vi.fn(),
    adminCreateBlock: vi.fn(),
    adminDeleteBlock: vi.fn(),
  },
}));

const mockedApi = vi.mocked(api);

describe("Admin Dashboard UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedApi.adminBookings.mockResolvedValue([
      {
        id: 1,
        ref: "VR-2027-0001",
        name: "Asha Patel",
        email: "asha@example.com",
        phone: "+91 9876543210",
        guests: 4,
        comments: "Family retreat",
        checkIn: "2027-01-10",
        checkOut: "2027-01-12",
        nights: 2,
        status: "approved",
        createdAt: "2026-12-16 09:00:00",
      },
    ]);
    mockedApi.adminBlocks.mockResolvedValue([]);
    mockedApi.adminEmailLogs.mockResolvedValue([]);
    mockedApi.adminStats.mockResolvedValue({
      pending: 0,
      upcoming: 1,
      nightsThisMonth: 2,
      occupancyNext90Days: 4,
    });
    mockedApi.adminSettings.mockResolvedValue({
      ownerEmail: "owner@vrindavan.in",
      emailMode: "live",
      testRecipient: "ashok.mamnani01@gmail.com",
    });
    mockedApi.adminCalendar.mockResolvedValue([]);
  });

  it("renders sidebar metrics, cancel modal without window.prompt, and editable settings", async () => {
    mockedApi.adminMe.mockResolvedValue({ authenticated: true });
    mockedApi.adminUpdateSettings.mockResolvedValue({
      ownerEmail: "updated@vrindavan.in",
      emailMode: "test",
      testRecipient: "ashok.mamnani01@gmail.com",
    });
    mockedApi.adminDecide.mockResolvedValue({ id: 1, ref: "VR-2027-0001", status: "cancelled" });

    render(
      <MemoryRouter>
        <Admin />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/90-Day Occupancy/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Upcoming Stays/i).length).toBeGreaterThan(0);

    // Switch to Upcoming Stays and verify Cancel modal renders without window.prompt
    fireEvent.click(screen.getAllByRole("button", { name: /Upcoming Stays/i })[0]);
    expect(await screen.findByText("VR-2027-0001")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Cancel booking/i }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Cancel booking VR-2027-0001/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Keep booking/i }));

    // Open Settings and save updated email + mode
    fireEvent.click(screen.getAllByRole("button", { name: /Settings/i })[0]);
    const emailInput = await screen.findByLabelText(/Owner email address/i);
    fireEvent.change(emailInput, { target: { value: "updated@vrindavan.in" } });
    const modeSelect = screen.getByLabelText(/Email delivery mode/i);
    fireEvent.change(modeSelect, { target: { value: "test" } });
    fireEvent.click(screen.getByRole("button", { name: /Save settings/i }));

    await waitFor(() => {
      expect(mockedApi.adminUpdateSettings).toHaveBeenCalledWith("updated@vrindavan.in", "test");
    });
  });
});
