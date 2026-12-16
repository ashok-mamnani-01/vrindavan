export type AppConfig = {
  maxNights: number;
  advanceDays: number;
  maxGuests: number;
  checkinTime: string;
  checkoutTime: string;
  caretakerWhatsapp: string;
  propertyAddress: string;
  propertyMapUrl: string;
};

export type Availability = {
  booked: string[];
  pending: string[];
};

export type BookingRequest = {
  name: string;
  email: string;
  phone: string;
  guests: number;
  comments: string;
  checkIn: string;
  checkOut: string;
  website?: string;
};

export type BookingCreateResponse = {
  ref: string;
  status: string;
};

export type DecisionInfo = {
  ref: string;
  name: string;
  email: string;
  phone: string;
  guests: number;
  comments: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: string;
  rejectReason?: string | null;
  decidedAt?: string | null;
};

export type CancelInfo = {
  ref: string;
  name: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: string;
};

export type AdminBooking = {
  id: number;
  ref: string;
  name: string;
  email: string;
  phone: string;
  guests: number;
  comments: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: string;
  rejectReason?: string | null;
  decidedAt?: string | null;
  decidedVia?: string | null;
  createdAt: string;
};

export type AdminBlock = {
  night: string;
  reason?: string | null;
};

export type EmailLogEntry = {
  id: number;
  bookingId?: number | null;
  toEmail: string;
  subject: string;
  kind: string;
  status: string;
  error?: string | null;
  createdAt: string;
};

export type AdminCalendarNight = { night: string; kind: string; reason?: string | null; name?: string | null; ref?: string | null };

export type AdminSettings = {
  ownerEmail: string;
  emailMode: string;
  testRecipient: string;
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const headers = { "Content-Type": "application/json", ...(options?.headers ?? {}) } as Record<string, string>;
  if (["POST", "DELETE"].includes(options?.method ?? "GET") && url.startsWith("/api/admin/")) {
    headers["X-Requested-With"] = "admin";
  }
  const res = await fetch(url, {
    credentials: "include",
    headers,
    ...options,
  });

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body?.detail === "string") {
        detail = body.detail;
      } else if (Array.isArray(body?.detail) && body.detail[0]?.msg) {
        detail = body.detail[0].msg;
      }
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(res.status, detail);
  }

  return res.json() as Promise<T>;
}

export const api = {
  getConfig: () => request<AppConfig>("/api/config"),
  getAvailability: (from: string, to: string) =>
    request<Availability>(`/api/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  createBooking: (payload: BookingRequest) =>
    request<BookingCreateResponse>("/api/bookings", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDecision: (token: string) => request<DecisionInfo>(`/api/decision/${encodeURIComponent(token)}`),
  postDecision: (token: string, action: "approve" | "reject", reason?: string) =>
    request<DecisionInfo>(`/api/decision/${encodeURIComponent(token)}`, {
      method: "POST",
      body: JSON.stringify({ action, reason }),
    }),
  getCancel: (token: string) => request<CancelInfo>(`/api/cancel/${encodeURIComponent(token)}`),
  postCancel: (token: string) =>
    request<CancelInfo>(`/api/cancel/${encodeURIComponent(token)}`, { method: "POST" }),
  adminMe: () => request<{ authenticated: boolean }>("/api/admin/me"),
  adminStats: () => request<{ pending: number; upcoming: number; nightsThisMonth: number; occupancyNext90Days: number }>("/api/admin/stats"),
  adminCalendar: (month: string) => request<AdminCalendarNight[]>(`/api/admin/calendar?month=${encodeURIComponent(month)}`),
  adminLogin: (password: string) =>
    request<{ authenticated: boolean }>("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  adminLogout: () => request<{ authenticated: boolean }>("/api/admin/logout", { method: "POST" }),
  adminBookings: (status?: string, page = 1) =>
    request<AdminBooking[]>(`/api/admin/bookings?${status ? `status=${encodeURIComponent(status)}&` : ""}page=${page}`),
  adminDecide: (id: number, action: "approve" | "reject" | "cancel", reason?: string) =>
    request<{ id: number; ref: string; status: string }>(`/api/admin/bookings/${id}/decision`, {
      method: "POST",
      body: JSON.stringify({ action, reason }),
    }),
  adminBlocks: () => request<AdminBlock[]>("/api/admin/blocks"),
  adminCreateBlock: (start: string, end: string, reason: string) =>
    request<{ blocked: string[] }>("/api/admin/blocks", {
      method: "POST",
      body: JSON.stringify({ start, end, reason }),
    }),
  adminDeleteBlock: (start: string, end: string) =>
    request<{ removed: number }>(`/api/admin/blocks?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`, {
      method: "DELETE",
    }),
  adminEmailLogs: () => request<EmailLogEntry[]>("/api/admin/email-logs"),
  adminSettings: () => request<AdminSettings>("/api/admin/settings"),
  adminUpdateSettings: (ownerEmail: string, emailMode?: "live" | "test") =>
    request<AdminSettings>("/api/admin/settings", {
      method: "POST",
      body: JSON.stringify({ ownerEmail, ...(emailMode ? { emailMode } : {}) }),
    }),
};
