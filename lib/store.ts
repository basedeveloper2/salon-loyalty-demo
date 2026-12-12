import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { normalizeMemberNumber } from "@/lib/member-number";
import { getDb } from "@/lib/supabase";
import type { AnalyticsData, ServiceItem, StaffClientItem } from "@/lib/types";

export const STAMPS_FOR_FREE_CUT = 8;
export const HALVES_FOR_FREE_CUT = STAMPS_FOR_FREE_CUT * 2; // 16 halves = 8 full stamps

export interface ClientRecord {
  id: string;
  token: string;
  code: string;
  member_number: string;
  phone: string;
  name: string;
  birth_day: number | null;
  birth_month: number | null;
  halves: number;
  card_cycle?: number;
  referred_by: string | null;
  first_cut_done: boolean;
  wa_opt_in: boolean;
  created_at: string;
}

export interface ConsentRecord {
  id: string;
  client_id: string | null;
  phone: string;
  terms_text: string;
  wa_text: string;
  wa_accepted: boolean;
  wording_version: string;
  source: string;
  referrer_id: string | null;
  event: string;
  created_at: string;
}

export interface StampRecord {
  id: string;
  client_id: string;
  kind: "cut" | "referral" | "welcome" | "free";
  halves: number;
  note: string | null;
  service_id?: string | null;
  service_name?: string | null;
  department?: string | null;
  price?: number | null;
  card_cycle?: number;
  created_at: string;
}

export interface ServiceRecord {
  id: string;
  department: string;
  name: string;
  price: number;
  active: boolean;
  sort_order: number;
  created_at: string;
}

interface LocalDbData {
  clients: ClientRecord[];
  consents: ConsentRecord[];
  stamps: StampRecord[];
  services: ServiceRecord[];
}

const DEFAULT_SERVICES: Array<Omit<ServiceRecord, "id" | "created_at">> = [
  { department: "Barber", name: "Haircut & Fade", price: 120, active: true, sort_order: 1 },
  { department: "Barber", name: "Beard Trim & Line-Up", price: 70, active: true, sort_order: 2 },
  { department: "Hair", name: "Wash & Blow", price: 150, active: true, sort_order: 3 },
  { department: "Hair", name: "Braids / Installation", price: 650, active: true, sort_order: 4 },
  { department: "Nails", name: "Gel Overlay", price: 250, active: true, sort_order: 5 },
  { department: "Nails", name: "Acrylic Full Set", price: 420, active: true, sort_order: 6 },
  { department: "Beauty", name: "Eyebrow Wax & Tint", price: 90, active: true, sort_order: 7 },
  { department: "Beauty", name: "Lash Extensions", price: 350, active: true, sort_order: 8 },
];

const LOCAL_DB_PATH = join(process.cwd(), ".local-db.json");

/** Returns true when Supabase env vars are not configured, enabling local file-backed testing. */
export function isLocalMode(): boolean {
  return !process.env.SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
}

function seedServices(): ServiceRecord[] {
  const now = new Date().toISOString();
  return DEFAULT_SERVICES.map((s) => ({ ...s, id: randomUUID(), created_at: now }));
}

function readLocalDb(): LocalDbData {
  if (!existsSync(LOCAL_DB_PATH)) {
    return { clients: [], consents: [], stamps: [], services: seedServices() };
  }
  try {
    const parsed = JSON.parse(readFileSync(LOCAL_DB_PATH, "utf8")) as Partial<LocalDbData>;
    const services =
      Array.isArray(parsed.services) && parsed.services.length > 0
        ? parsed.services
        : seedServices();
    return {
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      consents: Array.isArray(parsed.consents) ? parsed.consents : [],
      stamps: Array.isArray(parsed.stamps) ? parsed.stamps : [],
      services,
    };
  } catch {
    return { clients: [], consents: [], stamps: [], services: seedServices() };
  }
}

function writeLocalDb(data: LocalDbData): void {
  writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), "utf8");
}

function computeAverageAllowance(stamps: StampRecord[], clientId: string, cardCycle: number): number {
  const paid = stamps.filter(
    (s) =>
      s.client_id === clientId &&
      s.kind === "cut" &&
      (s.card_cycle ?? 1) === cardCycle &&
      typeof s.price === "number"
  );
  if (paid.length === 0) return 0;
  const total = paid.reduce((sum, s) => sum + (s.price ?? 0), 0);
  return Math.round(total / paid.length);
}

export async function listServices(includeInactive = false): Promise<ServiceItem[]> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.services
      .filter((s) => includeInactive || s.active)
      .sort((a, b) => a.sort_order - b.sort_order || a.department.localeCompare(b.department) || a.name.localeCompare(b.name))
      .map((s) => ({
        id: s.id,
        department: s.department,
        name: s.name,
        price: s.price,
        active: s.active,
        sortOrder: s.sort_order,
      }));
  }

  let req = getDb()
    .from("services")
    .select("id,department,name,price,active,sort_order")
    .order("sort_order", { ascending: true })
    .order("department", { ascending: true })
    .order("name", { ascending: true });
  if (!includeInactive) {
    req = req.eq("active", true);
  }
  const { data, error } = await req;
  if (error) throw error;
  return ((data ?? []) as Array<{
    id: string;
    department: string;
    name: string;
    price: number;
    active: boolean;
    sort_order: number;
  }>).map((s) => ({
    id: s.id,
    department: s.department,
    name: s.name,
    price: s.price,
    active: s.active,
    sortOrder: s.sort_order,
  }));
}

export async function saveService(input: {
  id?: string;
  department: string;
  name: string;
  price: number;
}): Promise<ServiceItem> {
  if (isLocalMode()) {
    const db = readLocalDb();
    if (input.id) {
      const existing = db.services.find((s) => s.id === input.id);
      if (!existing) throw new Error("Service not found.");
      existing.department = input.department;
      existing.name = input.name;
      existing.price = input.price;
      writeLocalDb(db);
      return {
        id: existing.id,
        department: existing.department,
        name: existing.name,
        price: existing.price,
        active: existing.active,
        sortOrder: existing.sort_order,
      };
    }
    const created: ServiceRecord = {
      id: randomUUID(),
      department: input.department,
      name: input.name,
      price: input.price,
      active: true,
      sort_order: db.services.length + 1,
      created_at: new Date().toISOString(),
    };
    db.services.push(created);
    writeLocalDb(db);
    return {
      id: created.id,
      department: created.department,
      name: created.name,
      price: created.price,
      active: created.active,
      sortOrder: created.sort_order,
    };
  }

  const db = getDb();
  if (input.id) {
    const { data, error } = await db
      .from("services")
      .update({ department: input.department, name: input.name, price: input.price })
      .eq("id", input.id)
      .select("id,department,name,price,active,sort_order")
      .single();
    if (error || !data) throw error ?? new Error("Service update failed.");
    const s = data as { id: string; department: string; name: string; price: number; active: boolean; sort_order: number };
    return { id: s.id, department: s.department, name: s.name, price: s.price, active: s.active, sortOrder: s.sort_order };
  }

  const { data, error } = await db
    .from("services")
    .insert({ department: input.department, name: input.name, price: input.price })
    .select("id,department,name,price,active,sort_order")
    .single();
  if (error || !data) throw error ?? new Error("Service insert failed.");
  const s = data as { id: string; department: string; name: string; price: number; active: boolean; sort_order: number };
  return { id: s.id, department: s.department, name: s.name, price: s.price, active: s.active, sortOrder: s.sort_order };
}

export async function toggleServiceActive(id: string, active: boolean): Promise<void> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const svc = db.services.find((s) => s.id === id);
    if (svc) {
      svc.active = active;
      writeLocalDb(db);
    }
    return;
  }
  const { error } = await getDb().from("services").update({ active }).eq("id", id);
  if (error) throw error;
}

export async function findClientByPhone(phone: string): Promise<ClientRecord | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.find((c) => c.phone === phone) ?? null;
  }
  const { data, error } = await getDb().from("clients").select("*").eq("phone", phone).maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function findClientByMemberNumber(raw: string): Promise<ClientRecord | null> {
  const norm = normalizeMemberNumber(raw);
  if (!norm) return null;
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.find((c) => normalizeMemberNumber(c.member_number ?? "") === norm) ?? null;
  }
  const { data, error } = await getDb()
    .from("clients")
    .select("*")
    .ilike("member_number", raw.trim())
    .maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function findClientByCode(code: string): Promise<{ id: string; phone: string } | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const c = db.clients.find((x) => x.code === code);
    return c ? { id: c.id, phone: c.phone } : null;
  }
  const { data, error } = await getDb().from("clients").select("id,phone").eq("code", code).maybeSingle();
  if (error) throw error;
  return (data as { id: string; phone: string } | null) ?? null;
}

export async function findClientByToken(token: string): Promise<ClientRecord | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.find((c) => c.token === token) ?? null;
  }
  const { data, error } = await getDb().from("clients").select("*").eq("token", token).maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function createClientWithConsent(input: {
  name: string;
  memberNumber: string;
  phone: string;
  birthDay: number;
  birthMonth: number;
  waOptIn: boolean;
  referrerId: string | null;
  termsText: string;
  waText: string;
}): Promise<ClientRecord> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const now = new Date().toISOString();
    const client: ClientRecord = {
      id: randomUUID(),
      token: randomBytes(12).toString("hex"),
      code: randomBytes(4).toString("hex"),
      member_number: input.memberNumber,
      phone: input.phone,
      name: input.name,
      birth_day: input.birthDay,
      birth_month: input.birthMonth,
      halves: input.referrerId ? 1 : 0,
      card_cycle: 1,
      referred_by: input.referrerId,
      first_cut_done: false,
      wa_opt_in: input.waOptIn,
      created_at: now,
    };
    db.clients.push(client);
    db.consents.push({
      id: randomUUID(),
      client_id: client.id,
      phone: input.phone,
      terms_text: input.termsText,
      wa_text: input.waText,
      wa_accepted: input.waOptIn,
      wording_version: "v1",
      source: input.referrerId ? "referral" : "counter-qr",
      referrer_id: input.referrerId,
      event: "join",
      created_at: now,
    });
    if (input.referrerId) {
      db.stamps.push({
        id: randomUUID(),
        client_id: client.id,
        kind: "welcome",
        halves: 1,
        note: "Welcome half stamp",
        card_cycle: 1,
        created_at: now,
      });
    }
    writeLocalDb(db);
    return client;
  }

  const db = getDb();
  const { data: c, error: insertErr } = await db
    .from("clients")
    .insert({
      name: input.name,
      member_number: input.memberNumber,
      phone: input.phone,
      birth_day: input.birthDay,
      birth_month: input.birthMonth,
      wa_opt_in: input.waOptIn,
      referred_by: input.referrerId,
      halves: input.referrerId ? 1 : 0,
    })
    .select()
    .single();
  if (insertErr || !c) throw insertErr ?? new Error("Insert client failed");

  const { error: consentErr } = await db.from("consents").insert({
    client_id: c.id,
    phone: input.phone,
    terms_text: input.termsText,
    wa_text: input.waText,
    wa_accepted: input.waOptIn,
    wording_version: "v1",
    source: input.referrerId ? "referral" : "counter-qr",
    referrer_id: input.referrerId,
  });
  if (consentErr) console.error("[join] Insert consent failed:", consentErr);

  if (input.referrerId) {
    const { error: stampErr } = await db.from("stamps").insert({
      client_id: c.id,
      kind: "welcome",
      halves: 1,
      note: "Welcome half stamp",
    });
    if (stampErr) console.error("[join] Insert welcome stamp failed:", stampErr);
  }

  return c as ClientRecord;
}

export async function updateClientProfile(
  token: string,
  updates: { name?: string; waOptIn?: boolean }
): Promise<ClientRecord | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const client = db.clients.find((c) => c.token === token);
    if (!client) return null;
    if (typeof updates.name === "string") client.name = updates.name;
    if (typeof updates.waOptIn === "boolean") client.wa_opt_in = updates.waOptIn;
    writeLocalDb(db);
    return client;
  }

  const patch: Record<string, unknown> = {};
  if (typeof updates.name === "string") patch.name = updates.name;
  if (typeof updates.waOptIn === "boolean") patch.wa_opt_in = updates.waOptIn;
  if (Object.keys(patch).length === 0) return findClientByToken(token);

  const { data, error } = await getDb()
    .from("clients")
    .update(patch)
    .eq("token", token)
    .select()
    .maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function getCardDetails(clientId: string): Promise<{ stamps: StampRecord[]; referralsJoined: number }> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const stamps = db.stamps
      .filter((s) => s.client_id === clientId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10);
    const referralsJoined = db.clients.filter((c) => c.referred_by === clientId).length;
    return { stamps, referralsJoined };
  }

  const db = getDb();
  const { data: stamps, error: histErr } = await db
    .from("stamps")
    .select("id,client_id,created_at,kind,halves,note,service_name,department,price,card_cycle")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (histErr) console.error("[card] Stamp history query failed:", histErr);

  const { count, error: refErr } = await db
    .from("clients")
    .select("*", { count: "exact", head: true })
    .eq("referred_by", clientId);
  if (refErr) console.error("[card] Referral count query failed:", refErr);

  return { stamps: (stamps ?? []) as StampRecord[], referralsJoined: count ?? 0 };
}

export async function getAdminStats(): Promise<{
  cards: number;
  optedIn: number;
  referrals: number;
  optOuts: number;
}> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return {
      cards: db.clients.length,
      optedIn: db.clients.filter((c) => c.wa_opt_in).length,
      referrals: db.stamps.filter((s) => s.kind === "referral").length,
      optOuts: db.consents.filter((c) => c.event === "stop").length,
    };
  }

  const db = getDb();
  const countOf = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const res = await q;
    if (res.error) throw res.error;
    return res.count ?? 0;
  };
  return {
    cards: await countOf(db.from("clients").select("*", { count: "exact", head: true })),
    optedIn: await countOf(db.from("clients").select("*", { count: "exact", head: true }).eq("wa_opt_in", true)),
    referrals: await countOf(db.from("stamps").select("*", { count: "exact", head: true }).eq("kind", "referral")),
    optOuts: await countOf(db.from("consents").select("*", { count: "exact", head: true }).eq("event", "stop")),
  };
}

export async function stampClientByPhone(
  phone: string,
  dayStartIso: string,
  serviceId?: string
): Promise<{ ok: true; message: string } | { ok: false; status: number; error: string }> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const c = db.clients.find((x) => x.phone === phone);
    if (!c) return { ok: false, status: 404, error: "No client with that number." };

    const cycle = c.card_cycle ?? 1;
    const isFree = c.halves >= HALVES_FOR_FREE_CUT;
    const now = new Date().toISOString();
    let msg = "";
    let nextHalves = 0;
    const wasFirstCut = !c.first_cut_done;

    if (isFree) {
      const avgAllowance = computeAverageAllowance(db.stamps, c.id, cycle);
      c.halves = 0;
      c.card_cycle = cycle + 1;
      c.first_cut_done = true;
      msg = `Free service redeemed (up to R${avgAllowance})! `;
      db.stamps.push({
        id: randomUUID(),
        client_id: c.id,
        kind: "free",
        halves: -HALVES_FOR_FREE_CUT,
        note: `Free service redeemed (up to R${avgAllowance})`,
        card_cycle: cycle,
        created_at: now,
      });
    } else {
      if (!serviceId) {
        return { ok: false, status: 400, error: "Select a service before stamping." };
      }
      const svc = db.services.find((s) => s.id === serviceId && s.active);
      if (!svc) {
        return { ok: false, status: 404, error: "Selected service was not found." };
      }

      nextHalves = c.halves + 2;
      c.halves = nextHalves;
      c.first_cut_done = true;

      db.stamps.push({
        id: randomUUID(),
        client_id: c.id,
        kind: "cut",
        halves: 2,
        note: `${svc.name} (${svc.department} · R${svc.price})`,
        service_id: svc.id,
        service_name: svc.name,
        department: svc.department,
        price: svc.price,
        card_cycle: cycle,
        created_at: now,
      });
    }

    if (wasFirstCut && c.referred_by) {
      const r = db.clients.find((x) => x.id === c.referred_by);
      if (r) {
        r.halves = Math.min(r.halves + 1, HALVES_FOR_FREE_CUT);
        db.stamps.push({
          id: randomUUID(),
          client_id: r.id,
          kind: "referral",
          halves: 1,
          note: `${c.name}'s first visit`,
          card_cycle: r.card_cycle ?? 1,
          created_at: now,
        });
        msg += `Referral credited: ${r.name} earned ½ stamp. `;
      }
    }

    writeLocalDb(db);
    return { ok: true, message: `${msg}${c.name} now has ${nextHalves / 2} stamps.` };
  }

  const { data, error } = await getDb().rpc("stamp_client", {
    p_phone: phone,
    p_day_start: dayStartIso,
    p_service_id: serviceId ?? null,
  });
  if (error) throw error;

  const result = data as
    | { ok: true; message: string }
    | { ok: false; status: number; error: string }
    | null;
  if (!result) {
    return { ok: false, status: 500, error: "Unexpected response from database." };
  }
  return result;
}

export async function searchClients(query = ""): Promise<StaffClientItem[]> {
  const q = query.trim().toLowerCase();
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients
      .filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          (c.member_number ?? "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 25)
      .map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        memberNumber: c.member_number ?? "",
        halves: c.halves,
        firstCutDone: c.first_cut_done,
        hasReferrer: !!c.referred_by,
        freeAllowance:
          c.halves >= HALVES_FOR_FREE_CUT
            ? computeAverageAllowance(db.stamps, c.id, c.card_cycle ?? 1)
            : 0,
      }));
  }

  const db = getDb();
  let req = db
    .from("clients")
    .select("id,name,phone,member_number,halves,card_cycle,first_cut_done,referred_by")
    .order("created_at", { ascending: false })
    .limit(25);
  if (q) {
    const safe = q.replace(/[%_,]/g, "");
    req = req.or(`name.ilike.%${safe}%,phone.ilike.%${safe}%,member_number.ilike.%${safe}%`);
  }
  const { data, error } = await req;
  if (error) throw error;

  const rows = (data ?? []) as Array<{
    id: string;
    name: string;
    phone: string;
    member_number: string;
    halves: number;
    card_cycle: number;
    first_cut_done: boolean;
    referred_by: string | null;
  }>;

  const readyIds = rows.filter((r) => r.halves >= HALVES_FOR_FREE_CUT).map((r) => r.id);
  let readyStamps: StampRecord[] = [];
  if (readyIds.length > 0) {
    const { data: stData } = await db
      .from("stamps")
      .select("id,client_id,kind,halves,note,price,card_cycle,created_at")
      .in("client_id", readyIds)
      .eq("kind", "cut");
    readyStamps = (stData ?? []) as StampRecord[];
  }

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    memberNumber: c.member_number ?? "",
    halves: c.halves,
    firstCutDone: c.first_cut_done,
    hasReferrer: !!c.referred_by,
    freeAllowance:
      c.halves >= HALVES_FOR_FREE_CUT
        ? computeAverageAllowance(readyStamps, c.id, c.card_cycle ?? 1)
        : 0,
  }));
}

export async function getDepartmentAnalytics(range: "7d" | "30d" | "all"): Promise<AnalyticsData> {
  const cutoff =
    range === "7d"
      ? new Date(Date.now() - 7 * 86400 * 1000).toISOString()
      : range === "30d"
        ? new Date(Date.now() - 30 * 86400 * 1000).toISOString()
        : null;

  let rows: Array<{
    department?: string | null;
    service_name?: string | null;
    price?: number | null;
    created_at: string;
  }> = [];

  if (isLocalMode()) {
    const db = readLocalDb();
    rows = db.stamps.filter((s) => s.kind === "cut" && (!cutoff || s.created_at >= cutoff));
  } else {
    let q = getDb()
      .from("stamps")
      .select("department,service_name,price,created_at")
      .eq("kind", "cut");
    if (cutoff) q = q.gte("created_at", cutoff);
    const { data, error } = await q;
    if (error) throw error;
    rows = (data ?? []) as typeof rows;
  }

  const deptMap = new Map<string, { visits: number; revenue: number }>();
  const svcMap = new Map<string, { serviceName: string; department: string; visits: number; revenue: number }>();
  let totalVisits = 0;
  let totalRevenue = 0;

  for (const r of rows) {
    const dept = r.department || "General";
    const svcName = r.service_name || "Service";
    const price = r.price ?? 0;
    totalVisits += 1;
    totalRevenue += price;

    const d = deptMap.get(dept) ?? { visits: 0, revenue: 0 };
    d.visits += 1;
    d.revenue += price;
    deptMap.set(dept, d);

    const key = `${dept}::${svcName}`;
    const s = svcMap.get(key) ?? { serviceName: svcName, department: dept, visits: 0, revenue: 0 };
    s.visits += 1;
    s.revenue += price;
    svcMap.set(key, s);
  }

  const departments = Array.from(deptMap.entries())
    .map(([department, m]) => ({
      department,
      visits: m.visits,
      revenue: m.revenue,
      sharePercent: totalVisits > 0 ? Math.round((m.visits / totalVisits) * 100) : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.visits - a.visits);

  const topServices = Array.from(svcMap.values())
    .sort((a, b) => b.visits - a.visits || b.revenue - a.revenue)
    .slice(0, 6);

  return { totalVisits, totalRevenue, departments, topServices };
}

export async function listOptedInPhones(): Promise<string[]> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.filter((c) => c.wa_opt_in).map((c) => c.phone);
  }
  const { data, error } = await getDb().from("clients").select("phone").eq("wa_opt_in", true);
  if (error) throw error;
  return (data ?? []).map((x: { phone: string }) => x.phone);
}

export async function updateClientWaOptIn(phone: string, optIn: boolean, keyword: string): Promise<string | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const c = db.clients.find((x) => x.phone === phone);
    if (!c) return null;
    c.wa_opt_in = optIn;
    db.consents.push({
      id: randomUUID(),
      client_id: c.id,
      phone: c.phone,
      terms_text: "-",
      wa_text: `Inbound message: ${keyword}`,
      wa_accepted: optIn,
      wording_version: "v1",
      source: "whatsapp",
      referrer_id: null,
      event: optIn ? "resubscribe" : "stop",
      created_at: new Date().toISOString(),
    });
    writeLocalDb(db);
    return c.phone;
  }

  const db = getDb();
  const { data: c, error: lookupErr } = await db.from("clients").select("id,phone").eq("phone", phone).maybeSingle();
  if (lookupErr) throw lookupErr;
  if (!c) return null;

  const { error: updateErr } = await db.from("clients").update({ wa_opt_in: optIn }).eq("id", c.id);
  if (updateErr) throw updateErr;

  const { error: consentErr } = await db.from("consents").insert({
    client_id: c.id,
    phone: c.phone,
    terms_text: "-",
    wa_text: `Inbound message: ${keyword}`,
    wa_accepted: optIn,
    wording_version: "v1",
    source: "whatsapp",
    event: optIn ? "resubscribe" : "stop",
  });
  if (consentErr) console.error("[whatsapp] Consent log insert failed:", consentErr);

  return c.phone;
}
