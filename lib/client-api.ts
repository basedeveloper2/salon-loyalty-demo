import type {
  ActionResult,
  AnalyticsData,
  CardViewData,
  JoinRequest,
  JoinResponse,
  LoginRequest,
  ProfileUpdateRequest,
  ServiceItem,
  StaffClientItem,
  StaffStats,
} from "./types";

async function postJson<T>(
  url: string,
  body: unknown,
  method: "POST" | "PATCH" = "POST"
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => null)) as T | null;
  return { ok: res.ok, status: res.status, data };
}

export async function submitJoin(payload: JoinRequest): Promise<JoinResponse> {
  try {
    const { ok, data } = await postJson<JoinResponse>("/api/join", payload);
    if (ok && data?.token) {
      return { token: data.token, memberNumber: data.memberNumber, profileCompleted: data.profileCompleted };
    }
    return { error: data?.error || "Could not create card. Please try again." };
  } catch {
    return { error: "Network error. Please check your connection and try again." };
  }
}

export async function submitLoginByIdentifier(payload: LoginRequest): Promise<JoinResponse> {
  try {
    const { ok, data } = await postJson<JoinResponse>("/api/login", payload);
    if (ok && data?.token) {
      return { token: data.token, memberNumber: data.memberNumber, profileCompleted: data.profileCompleted };
    }
    return { error: data?.error || "No card found for that phone or member number." };
  } catch {
    return { error: "Network error. Please check your connection and try again." };
  }
}

export async function fetchCardByToken(token: string): Promise<CardViewData | null> {
  try {
    const res = await fetch(`/api/card?token=${encodeURIComponent(token)}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json().catch(() => null)) as { card?: CardViewData } | null;
    return data?.card ?? null;
  } catch {
    return null;
  }
}

export async function updateProfile(payload: ProfileUpdateRequest): Promise<{ card?: CardViewData; error?: string }> {
  try {
    const { ok, data } = await postJson<{ card?: CardViewData; error?: string }>("/api/card", payload, "PATCH");
    if (ok && data?.card) return { card: data.card };
    return { error: data?.error || "Could not update profile." };
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function fetchStaffStats(pin: string, salonSlug?: string): Promise<StaffStats & ActionResult> {
  try {
    const { ok, status, data } = await postJson<StaffStats & ActionResult>("/api/admin", {
      salonSlug,
      pin,
      action: "stats",
    });
    if (!ok || !data) {
      return {
        cards: 0,
        optedIn: 0,
        referrals: 0,
        optOuts: 0,
        error: data?.error || `Request failed (${status}).`,
      };
    }
    return data;
  } catch {
    return { cards: 0, optedIn: 0, referrals: 0, optOuts: 0, error: "Network error. Please try again." };
  }
}

export async function fetchStaffClients(
  pin: string,
  query = "",
  salonSlug?: string
): Promise<{ clients: StaffClientItem[]; error?: string }> {
  try {
    const { ok, status, data } = await postJson<{ clients?: StaffClientItem[]; error?: string }>("/api/admin", {
      salonSlug,
      pin,
      action: "clients",
      query,
    });
    if (!ok || !data) {
      return { clients: [], error: data?.error || `Request failed (${status}).` };
    }
    return { clients: data.clients ?? [] };
  } catch {
    return { clients: [], error: "Network error. Please try again." };
  }
}

export async function fetchStaffServices(
  pin: string,
  salonSlug?: string
): Promise<{ services: ServiceItem[]; error?: string }> {
  try {
    const { ok, status, data } = await postJson<{ services?: ServiceItem[]; error?: string }>("/api/admin", {
      salonSlug,
      pin,
      action: "services",
    });
    if (!ok || !data) {
      return { services: [], error: data?.error || `Request failed (${status}).` };
    }
    return { services: data.services ?? [] };
  } catch {
    return { services: [], error: "Network error. Please try again." };
  }
}

export async function saveAdminService(
  pin: string,
  payload: { id?: string; department: string; name: string; price: number },
  salonSlug?: string
): Promise<ActionResult & { service?: ServiceItem }> {
  try {
    const { ok, status, data } = await postJson<ActionResult & { service?: ServiceItem }>("/api/admin", {
      salonSlug,
      pin,
      action: "save_service",
      ...payload,
    });
    if (!ok) return { error: data?.error || `Request failed (${status}).` };
    return data ?? {};
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function toggleAdminService(
  pin: string,
  id: string,
  active: boolean,
  salonSlug?: string
): Promise<ActionResult> {
  try {
    const { ok, status, data } = await postJson<ActionResult>("/api/admin", {
      salonSlug,
      pin,
      action: "toggle_service",
      id,
      active,
    });
    if (!ok) return { error: data?.error || `Request failed (${status}).` };
    return data ?? {};
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function fetchAdminAnalytics(
  pin: string,
  range: "7d" | "30d" | "all",
  salonSlug?: string
): Promise<{ analytics?: AnalyticsData; error?: string }> {
  try {
    const { ok, status, data } = await postJson<{ analytics?: AnalyticsData; error?: string }>("/api/admin", {
      salonSlug,
      pin,
      action: "analytics",
      range,
    });
    if (!ok || !data) return { error: data?.error || `Request failed (${status}).` };
    return { analytics: data.analytics };
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function submitReview(payload: {
  token: string;
  stampId: string;
  rating: number;
  comment: string;
}): Promise<ActionResult> {
  try {
    const { ok, data } = await postJson<ActionResult>("/api/review", payload);
    if (!ok) return { error: data?.error || "Could not submit review." };
    return data ?? {};
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function submitStaffStamp(
  pin: string,
  phone: string,
  serviceId?: string,
  custom?: { name: string; price: number },
  salonSlug?: string
): Promise<ActionResult> {
  try {
    const { ok, status, data } = await postJson<ActionResult>("/api/admin", {
      salonSlug,
      pin,
      action: "stamp",
      phone,
      serviceId,
      customName: custom?.name,
      customPrice: custom?.price,
    });
    if (!ok) return { error: data?.error || `Request failed (${status}).` };
    return data ?? {};
  } catch {
    return { error: "Network error. Please try again." };
  }
}

export async function submitStaffBroadcast(
  pin: string,
  text: string,
  salonSlug?: string
): Promise<ActionResult> {
  try {
    const { ok, status, data } = await postJson<ActionResult>("/api/admin", {
      salonSlug,
      pin,
      action: "broadcast",
      text,
    });
    if (!ok) return { error: data?.error || `Request failed (${status}).` };
    return data ?? {};
  } catch {
    return { error: "Network error. Please try again." };
  }
}
