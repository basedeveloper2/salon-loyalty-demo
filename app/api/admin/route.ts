import { createHash, timingSafeEqual } from "node:crypto";
import { ConfigError, normPhone } from "@/lib/supabase";
import {
  getAdminStats,
  getDepartmentAnalytics,
  isLocalMode,
  listOptedInPhones,
  listServices,
  saveService,
  searchClients,
  stampClientByPhone,
  toggleServiceActive,
} from "@/lib/store";
import type { PortalRole } from "@/lib/types";
import { sendTemplate } from "@/lib/whatsapp";

const day0 = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
};

const MAX_PIN_ATTEMPTS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const failedPinMap = new Map<string, { count: number; until: number }>();

function getClientKey(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function pinsMatch(provided: string, expected: string): boolean {
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function verifyPin(
  req: Request,
  provided: unknown
): { ok: true; role: PortalRole } | { ok: false; status: number; error: string } {
  const staffPin = process.env.STAFF_PIN?.trim() || (isLocalMode() ? "1234" : "");
  const adminPin = process.env.ADMIN_PIN?.trim() || (process.env.NODE_ENV !== "production" ? "4321" : "");
  if (!staffPin && !adminPin) {
    return { ok: false, status: 500, error: "Staff/Admin PIN is not configured on the server." };
  }

  const key = getClientKey(req);
  const now = Date.now();
  const rec = failedPinMap.get(key);
  if (rec && rec.until > now && rec.count >= MAX_PIN_ATTEMPTS) {
    return { ok: false, status: 429, error: "Too many failed PIN attempts. Try again in a few minutes." };
  }

  const recordFailure = () => {
    const cur = failedPinMap.get(key);
    const nextCount = cur && cur.until > now ? cur.count + 1 : 1;
    failedPinMap.set(key, { count: nextCount, until: now + LOCKOUT_MS });
  };

  if (typeof provided !== "string" || !provided) {
    recordFailure();
    return { ok: false, status: 401, error: "Wrong PIN." };
  }
  if (adminPin && pinsMatch(provided, adminPin)) {
    failedPinMap.delete(key);
    return { ok: true, role: "admin" };
  }
  if (staffPin && pinsMatch(provided, staffPin)) {
    failedPinMap.delete(key);
    return { ok: true, role: "staff" };
  }
  recordFailure();
  return { ok: false, status: 401, error: "Wrong PIN." };
}

export async function POST(req: Request) {
  let b: {
    pin?: unknown;
    action?: unknown;
    phone?: unknown;
    serviceId?: unknown;
    text?: unknown;
    query?: unknown;
    id?: unknown;
    department?: unknown;
    name?: unknown;
    price?: unknown;
    active?: unknown;
    range?: unknown;
  };
  try {
    b = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const auth = verifyPin(req, b?.pin);
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  try {
    if (b.action === "stats") {
      return Response.json({ ...(await getAdminStats()), role: auth.role });
    }

    if (b.action === "clients") {
      const query = typeof b.query === "string" ? b.query : "";
      return Response.json({ clients: await searchClients(query) });
    }

    if (b.action === "services") {
      return Response.json({ services: await listServices(auth.role === "admin") });
    }

    if (b.action === "save_service") {
      if (auth.role !== "admin") {
        return Response.json({ error: "Admin PIN required to edit services." }, { status: 403 });
      }
      const department = typeof b.department === "string" ? b.department.trim() : "";
      const name = typeof b.name === "string" ? b.name.trim() : "";
      const price = Math.round(Number(b.price));
      if (!department || !name || !Number.isFinite(price) || price < 0) {
        return Response.json({ error: "Enter a valid department, service name, and price." }, { status: 400 });
      }
      const id = typeof b.id === "string" && b.id.trim() ? b.id.trim() : undefined;
      const service = await saveService({ id, department, name, price });
      return Response.json({ ok: `${service.name} (R${service.price}) saved.`, service });
    }

    if (b.action === "toggle_service") {
      if (auth.role !== "admin") {
        return Response.json({ error: "Admin PIN required to update services." }, { status: 403 });
      }
      const id = typeof b.id === "string" ? b.id.trim() : "";
      if (!id || typeof b.active !== "boolean") {
        return Response.json({ error: "Missing service ID or status." }, { status: 400 });
      }
      await toggleServiceActive(id, b.active);
      return Response.json({ ok: b.active ? "Service enabled." : "Service hidden." });
    }

    if (b.action === "analytics") {
      if (auth.role !== "admin") {
        return Response.json({ error: "Admin PIN required to view analytics." }, { status: 403 });
      }
      const range = b.range === "7d" || b.range === "30d" ? b.range : "all";
      return Response.json({ analytics: await getDepartmentAnalytics(range) });
    }

    if (b.action === "stamp") {
      const phone = normPhone(typeof b.phone === "string" ? b.phone : "");
      if (phone.length < 10) {
        return Response.json({ error: "Enter a valid phone number." }, { status: 400 });
      }
      const serviceId = typeof b.serviceId === "string" && b.serviceId.trim() ? b.serviceId.trim() : undefined;
      const res = await stampClientByPhone(phone, day0(), serviceId);
      if (!res.ok) {
        return Response.json({ error: res.error }, { status: res.status });
      }
      return Response.json({ ok: res.message });
    }

    if (b.action === "broadcast") {
      if (auth.role !== "admin") {
        return Response.json({ error: "Admin PIN required to send WhatsApp messages." }, { status: 403 });
      }
      // ONLY clients who ticked the WhatsApp box.
      const message = typeof b.text === "string" ? b.text.trim().slice(0, 300) : "";
      if (!message) {
        return Response.json({ error: "Enter a message to send." }, { status: 400 });
      }
      const phones = await listOptedInPhones();
      if (isLocalMode() && !process.env.WA_TOKEN?.trim()) {
        return Response.json({
          ok: `Local test mode: simulated broadcast to ${phones.length} opted-in client(s).`,
        });
      }
      let sent = 0;
      for (const phone of phones) {
        if (await sendTemplate(phone, message)) sent++;
      }
      return Response.json({ ok: `Sent to ${sent} of ${phones.length} opted-in clients.` });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[admin] Unexpected error:", err);
    return Response.json({ error: "Server error." }, { status: 500 });
  }
}
