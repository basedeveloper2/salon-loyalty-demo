import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_SERVICES } from "@/lib/default-services";
import { normalizeMemberNumber } from "@/lib/member-number";
import { getDb, normPhone } from "@/lib/supabase";
import type {
  AnalyticsData,
  PendingReview,
  ReviewItem,
  SalonInfo,
  ServiceItem,
  StaffClientItem,
} from "@/lib/types";

export const STAMPS_FOR_FREE_CUT = 8;
export const HALVES_FOR_FREE_CUT = STAMPS_FOR_FREE_CUT * 2; // 16 halves = 8 full stamps
const DEFAULT_SALON_SLUG = "fl-hair-and-beauty";

export interface SalonRecord {
  id: string;
  slug: string;
  domain: string | null;
  name: string;
  tagline: string;
  logo_url: string;
  accent_color: string;
  staff_pin: string;
  admin_pin: string;
  wa_token?: string | null;
  wa_phone_id?: string | null;
  wa_template?: string | null;
  active: boolean;
  created_at: string;
}

export interface ClientRecord {
  id: string;
  salon_id: string;
  token: string;
  code: string;
  member_number: string;
  phone: string;
  name: string;
  birth_day: number | null;
  birth_month: number | null;
  profile_completed: boolean;
  halves: number;
  card_cycle?: number;
  referred_by: string | null;
  first_cut_done: boolean;
  wa_opt_in: boolean;
  created_at: string;
}

export interface ConsentRecord {
  id: string;
  salon_id: string;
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
  salon_id: string;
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
  salon_id: string;
  department: string;
  name: string;
  price: number;
  active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ReviewRecord {
  id: string;
  salon_id: string;
  client_id: string;
  stamp_id: string;
  service_name: string | null;
  rating: number;
  comment: string;
  created_at: string;
}

interface LocalDbData {
  salons: SalonRecord[];
  clients: ClientRecord[];
  consents: ConsentRecord[];
  stamps: StampRecord[];
  services: ServiceRecord[];
  reviews: ReviewRecord[];
}

const LOCAL_DB_PATH = join(process.cwd(), ".local-db.json");

/** Returns true when Supabase env vars are not configured, enabling local file-backed testing. */
export function isLocalMode(): boolean {
  return !process.env.SUPABASE_URL?.trim() || !process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
}

function defaultSalonRecord(): SalonRecord {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    slug: process.env.DEFAULT_SALON_SLUG || DEFAULT_SALON_SLUG,
    domain: null,
    name: process.env.SALON_NAME || process.env.NEXT_PUBLIC_SALON_NAME || "FL Hair & Beauty Salon",
    tagline: process.env.SALON_TAGLINE || "Hair • Beauty • Grooming",
    logo_url: "/fl-logo.jpg",
    accent_color: "#e8650a",
    staff_pin: process.env.STAFF_PIN?.trim() || "1234",
    admin_pin: process.env.ADMIN_PIN?.trim() || "4321",
    active: true,
    created_at: new Date().toISOString(),
  };
}

function seedServices(salonId: string): ServiceRecord[] {
  const now = new Date().toISOString();
  return DEFAULT_SERVICES.map((s) => ({
    ...s,
    salon_id: salonId,
    active: true,
    id: randomUUID(),
    created_at: now,
  }));
}

function readLocalDb(): LocalDbData {
  if (!existsSync(LOCAL_DB_PATH)) {
    const defSalon = defaultSalonRecord();
    return {
      salons: [defSalon],
      clients: [],
      consents: [],
      stamps: [],
      services: seedServices(defSalon.id),
      reviews: [],
    };
  }
  try {
    const parsed = JSON.parse(readFileSync(LOCAL_DB_PATH, "utf8")) as Partial<LocalDbData>;
    const salons =
      Array.isArray(parsed.salons) && parsed.salons.length > 0 ? parsed.salons : [defaultSalonRecord()];
    const defId = salons[0].id;
    const services =
      Array.isArray(parsed.services) && parsed.services.length > 0
        ? parsed.services.map((s) => ({ ...s, salon_id: s.salon_id || defId }))
        : seedServices(defId);
    return {
      salons,
      clients: (Array.isArray(parsed.clients) ? parsed.clients : []).map((c) => ({
        ...c,
        salon_id: c.salon_id || defId,
        profile_completed: c.profile_completed ?? true,
      })),
      consents: (Array.isArray(parsed.consents) ? parsed.consents : []).map((x) => ({
        ...x,
        salon_id: x.salon_id || defId,
      })),
      stamps: (Array.isArray(parsed.stamps) ? parsed.stamps : []).map((x) => ({
        ...x,
        salon_id: x.salon_id || defId,
      })),
      services,
      reviews: (Array.isArray(parsed.reviews) ? parsed.reviews : []).map((x) => ({
        ...x,
        salon_id: x.salon_id || defId,
      })),
    };
  } catch {
    const defSalon = defaultSalonRecord();
    return {
      salons: [defSalon],
      clients: [],
      consents: [],
      stamps: [],
      services: seedServices(defSalon.id),
      reviews: [],
    };
  }
}

function writeLocalDb(data: LocalDbData): void {
  writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), "utf8");
}

export function toSalonInfo(s: SalonRecord): SalonInfo {
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    tagline: s.tagline,
    logoUrl: s.logo_url || "/fl-logo.jpg",
    accentColor: s.accent_color || "#e8650a",
  };
}

export async function resolveSalon(opts: { slug?: string; host?: string } = {}): Promise<SalonRecord> {
  const cleanSlug = opts.slug?.trim().toLowerCase() || "";
  const cleanHost = opts.host?.split(":")[0]?.trim().toLowerCase() || "";

  if (isLocalMode()) {
    const db = readLocalDb();
    if (cleanSlug) {
      const bySlug = db.salons.find((s) => s.active && s.slug.toLowerCase() === cleanSlug);
      if (bySlug) return bySlug;
    }
    if (cleanHost) {
      const byDomain = db.salons.find((s) => s.active && s.domain?.toLowerCase() === cleanHost);
      if (byDomain) return byDomain;
    }
    return db.salons.find((s) => s.active) ?? db.salons[0];
  }

  const db = getDb();
  if (cleanSlug) {
    const { data } = await db.from("salons").select("*").eq("slug", cleanSlug).eq("active", true).maybeSingle();
    if (data) return data as SalonRecord;
  }
  if (cleanHost) {
    const { data } = await db.from("salons").select("*").eq("domain", cleanHost).eq("active", true).maybeSingle();
    if (data) return data as SalonRecord;
  }
  const defSlug = process.env.DEFAULT_SALON_SLUG || DEFAULT_SALON_SLUG;
  const { data: def } = await db.from("salons").select("*").eq("slug", defSlug).eq("active", true).maybeSingle();
  if (def) return def as SalonRecord;

  const { data: first } = await db.from("salons").select("*").eq("active", true).order("created_at").limit(1).maybeSingle();
  if (first) return first as SalonRecord;
  return defaultSalonRecord();
}

export async function findSalonById(salonId: string): Promise<SalonRecord | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.salons.find((s) => s.id === salonId) ?? null;
  }
  const { data, error } = await getDb().from("salons").select("*").eq("id", salonId).maybeSingle();
  if (error) throw error;
  return (data as SalonRecord | null) ?? null;
}

export async function listAllSalons(): Promise<SalonRecord[]> {
  if (isLocalMode()) {
    return readLocalDb().salons;
  }
  const { data, error } = await getDb().from("salons").select("*").order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as SalonRecord[];
}

export async function createTenantSalon(input: {
  slug: string;
  name: string;
  tagline: string;
  staffPin: string;
  adminPin: string;
  domain?: string;
}): Promise<SalonRecord> {
  const cleanSlug = input.slug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-|-$/g, "");
  if (!cleanSlug) throw new Error("Invalid salon slug.");

  if (isLocalMode()) {
    const db = readLocalDb();
    if (db.salons.some((s) => s.slug === cleanSlug)) {
      throw new Error(`Salon slug "${cleanSlug}" already exists.`);
    }
    const created: SalonRecord = {
      id: randomUUID(),
      slug: cleanSlug,
      domain: input.domain?.trim() || null,
      name: input.name.trim(),
      tagline: input.tagline.trim() || "Hair • Beauty • Grooming",
      logo_url: "/fl-logo.jpg",
      accent_color: "#e8650a",
      staff_pin: input.staffPin.trim() || "1234",
      admin_pin: input.adminPin.trim() || "4321",
      active: true,
      created_at: new Date().toISOString(),
    };
    db.salons.push(created);
    db.services.push(...seedServices(created.id).slice(0, 12));
    writeLocalDb(db);
    return created;
  }

  const db = getDb();
  const { data, error } = await db
    .from("salons")
    .insert({
      slug: cleanSlug,
      domain: input.domain?.trim() || null,
      name: input.name.trim(),
      tagline: input.tagline.trim() || "Hair • Beauty • Grooming",
      staff_pin: input.staffPin.trim() || "1234",
      admin_pin: input.adminPin.trim() || "4321",
    })
    .select("*")
    .single();
  if (error || !data) throw error ?? new Error("Could not create salon.");
  const salonRow = data as SalonRecord;

  // Seed starter services so the new salon can immediately stamp visits
  await db.from("services").insert([
    { salon_id: salonRow.id, department: "Haircut", name: "Haircut & Fade", price: 100, sort_order: 1 },
    { salon_id: salonRow.id, department: "Haircut", name: "Ladies Cut", price: 120, sort_order: 2 },
    { salon_id: salonRow.id, department: "Manicure", name: "Gel Overlay", price: 150, sort_order: 3 },
    { salon_id: salonRow.id, department: "Adults Braids", name: "Knotless Braids", price: 550, sort_order: 4 },
  ]);

  return salonRow;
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

export async function listServices(salonId: string, includeInactive = false): Promise<ServiceItem[]> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.services
      .filter((s) => s.salon_id === salonId && (includeInactive || s.active))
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
    .eq("salon_id", salonId)
    .order("sort_order", { ascending: true })
    .order("department", { ascending: true })
    .order("name", { ascending: true });
  if (!includeInactive) req = req.eq("active", true);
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

export async function saveService(
  salonId: string,
  input: { id?: string; department: string; name: string; price: number }
): Promise<ServiceItem> {
  if (isLocalMode()) {
    const db = readLocalDb();
    if (input.id) {
      const existing = db.services.find((s) => s.id === input.id && s.salon_id === salonId);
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
      salon_id: salonId,
      department: input.department,
      name: input.name,
      price: input.price,
      active: true,
      sort_order: db.services.filter((s) => s.salon_id === salonId).length + 1,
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
      .eq("salon_id", salonId)
      .select("id,department,name,price,active,sort_order")
      .single();
    if (error || !data) throw error ?? new Error("Service update failed.");
    const s = data as { id: string; department: string; name: string; price: number; active: boolean; sort_order: number };
    return { id: s.id, department: s.department, name: s.name, price: s.price, active: s.active, sortOrder: s.sort_order };
  }

  const { data, error } = await db
    .from("services")
    .insert({ salon_id: salonId, department: input.department, name: input.name, price: input.price })
    .select("id,department,name,price,active,sort_order")
    .single();
  if (error || !data) throw error ?? new Error("Service insert failed.");
  const s = data as { id: string; department: string; name: string; price: number; active: boolean; sort_order: number };
  return { id: s.id, department: s.department, name: s.name, price: s.price, active: s.active, sortOrder: s.sort_order };
}

export async function toggleServiceActive(salonId: string, id: string, active: boolean): Promise<void> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const svc = db.services.find((s) => s.id === id && s.salon_id === salonId);
    if (svc) {
      svc.active = active;
      writeLocalDb(db);
    }
    return;
  }
  const { error } = await getDb().from("services").update({ active }).eq("id", id).eq("salon_id", salonId);
  if (error) throw error;
}

export async function findClientByPhone(salonId: string, phone: string): Promise<ClientRecord | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.find((c) => c.salon_id === salonId && c.phone === phone) ?? null;
  }
  const { data, error } = await getDb()
    .from("clients")
    .select("*")
    .eq("salon_id", salonId)
    .eq("phone", phone)
    .maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function findClientByMemberNumber(salonId: string, raw: string): Promise<ClientRecord | null> {
  const norm = normalizeMemberNumber(raw);
  if (!norm) return null;
  if (isLocalMode()) {
    const db = readLocalDb();
    return (
      db.clients.find((c) => c.salon_id === salonId && normalizeMemberNumber(c.member_number ?? "") === norm) ?? null
    );
  }
  const { data, error } = await getDb()
    .from("clients")
    .select("*")
    .eq("salon_id", salonId)
    .ilike("member_number", raw.trim())
    .maybeSingle();
  if (error) throw error;
  return (data as ClientRecord | null) ?? null;
}

export async function findClientByIdentifier(salonId: string, identifier: string): Promise<ClientRecord | null> {
  const digits = normPhone(identifier);
  // If user entered a phone number (>= 9 digits and no letters), match by phone first
  if (!/[a-zA-Z]/.test(identifier) && digits.length >= 9) {
    const byPhone = await findClientByPhone(salonId, digits);
    if (byPhone) return byPhone;
  }
  return findClientByMemberNumber(salonId, identifier);
}

export async function findClientByCode(
  salonId: string,
  code: string
): Promise<{ id: string; phone: string } | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const c = db.clients.find((x) => x.salon_id === salonId && x.code === code);
    return c ? { id: c.id, phone: c.phone } : null;
  }
  const { data, error } = await getDb()
    .from("clients")
    .select("id,phone")
    .eq("salon_id", salonId)
    .eq("code", code)
    .maybeSingle();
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

export async function createOrCompleteClient(
  salonId: string,
  input: {
    existingProvisionalId?: string;
    name: string;
    memberNumber: string;
    phone: string;
    birthDay: number;
    birthMonth: number;
    waOptIn: boolean;
    referrerId: string | null;
    termsText: string;
    waText: string;
  }
): Promise<ClientRecord> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const now = new Date().toISOString();

    if (input.existingProvisionalId) {
      const existing = db.clients.find((c) => c.id === input.existingProvisionalId && c.salon_id === salonId);
      if (existing) {
        existing.name = input.name;
        existing.member_number = input.memberNumber;
        existing.birth_day = input.birthDay;
        existing.birth_month = input.birthMonth;
        existing.wa_opt_in = input.waOptIn;
        existing.profile_completed = true;
        db.consents.push({
          id: randomUUID(),
          salon_id: salonId,
          client_id: existing.id,
          phone: input.phone,
          terms_text: input.termsText,
          wa_text: input.waText,
          wa_accepted: input.waOptIn,
          wording_version: "v1",
          source: "walk-in-claim",
          referrer_id: null,
          event: "join",
          created_at: now,
        });
        writeLocalDb(db);
        return existing;
      }
    }

    const client: ClientRecord = {
      id: randomUUID(),
      salon_id: salonId,
      token: randomBytes(12).toString("hex"),
      code: randomBytes(4).toString("hex"),
      member_number: input.memberNumber,
      phone: input.phone,
      name: input.name,
      birth_day: input.birthDay,
      birth_month: input.birthMonth,
      profile_completed: true,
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
      salon_id: salonId,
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
        salon_id: salonId,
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
  if (input.existingProvisionalId) {
    const { data: updated, error: updErr } = await db
      .from("clients")
      .update({
        name: input.name,
        member_number: input.memberNumber,
        birth_day: input.birthDay,
        birth_month: input.birthMonth,
        wa_opt_in: input.waOptIn,
        profile_completed: true,
      })
      .eq("id", input.existingProvisionalId)
      .eq("salon_id", salonId)
      .select()
      .single();
    if (updErr || !updated) throw updErr ?? new Error("Could not complete profile.");

    await db.from("consents").insert({
      salon_id: salonId,
      client_id: updated.id,
      phone: input.phone,
      terms_text: input.termsText,
      wa_text: input.waText,
      wa_accepted: input.waOptIn,
      wording_version: "v1",
      source: "walk-in-claim",
    });

    return updated as ClientRecord;
  }

  const { data: c, error: insertErr } = await db
    .from("clients")
    .insert({
      salon_id: salonId,
      name: input.name,
      member_number: input.memberNumber,
      phone: input.phone,
      birth_day: input.birthDay,
      birth_month: input.birthMonth,
      profile_completed: true,
      wa_opt_in: input.waOptIn,
      referred_by: input.referrerId,
      halves: input.referrerId ? 1 : 0,
    })
    .select()
    .single();
  if (insertErr || !c) throw insertErr ?? new Error("Insert client failed");

  const { error: consentErr } = await db.from("consents").insert({
    salon_id: salonId,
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
      salon_id: salonId,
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

export async function getCardDetails(
  clientId: string
): Promise<{ stamps: StampRecord[]; referralsJoined: number; pendingReview: PendingReview | null }> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const stamps = db.stamps
      .filter((s) => s.client_id === clientId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 10);
    const referralsJoined = db.clients.filter((c) => c.referred_by === clientId).length;
    const latestCut = stamps.find((s) => s.kind === "cut");
    const reviewed = latestCut ? db.reviews.some((r) => r.stamp_id === latestCut.id) : true;
    const pendingReview =
      latestCut && !reviewed
        ? { stampId: latestCut.id, serviceName: latestCut.service_name || "your recent visit" }
        : null;
    return { stamps, referralsJoined, pendingReview };
  }

  const db = getDb();
  const { data: stamps, error: histErr } = await db
    .from("stamps")
    .select("id,salon_id,client_id,created_at,kind,halves,note,service_name,department,price,card_cycle")
    .eq("client_id", clientId)
    .order("created_at", { ascending: false })
    .limit(10);
  if (histErr) console.error("[card] Stamp history query failed:", histErr);

  const { count, error: refErr } = await db
    .from("clients")
    .select("*", { count: "exact", head: true })
    .eq("referred_by", clientId);
  if (refErr) console.error("[card] Referral count query failed:", refErr);

  const stampList = (stamps ?? []) as StampRecord[];
  const latestCut = stampList.find((s) => s.kind === "cut");
  let pendingReview: PendingReview | null = null;
  if (latestCut) {
    const { data: rev } = await db.from("reviews").select("id").eq("stamp_id", latestCut.id).maybeSingle();
    if (!rev) {
      pendingReview = { stampId: latestCut.id, serviceName: latestCut.service_name || "your recent visit" };
    }
  }

  return { stamps: stampList, referralsJoined: count ?? 0, pendingReview };
}

export async function submitClientReview(input: {
  token: string;
  stampId: string;
  rating: number;
  comment: string;
}): Promise<boolean> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const client = db.clients.find((c) => c.token === input.token);
    if (!client) return false;
    const stamp = db.stamps.find((s) => s.id === input.stampId && s.client_id === client.id && s.kind === "cut");
    if (!stamp) return false;
    if (db.reviews.some((r) => r.stamp_id === stamp.id)) return true;
    db.reviews.push({
      id: randomUUID(),
      salon_id: client.salon_id,
      client_id: client.id,
      stamp_id: stamp.id,
      service_name: stamp.service_name ?? "Service",
      rating: input.rating,
      comment: input.comment,
      created_at: new Date().toISOString(),
    });
    writeLocalDb(db);
    return true;
  }

  const db = getDb();
  const { data: client } = await db.from("clients").select("id,salon_id").eq("token", input.token).maybeSingle();
  if (!client) return false;
  const { data: stamp } = await db
    .from("stamps")
    .select("id,service_name")
    .eq("id", input.stampId)
    .eq("client_id", client.id)
    .eq("kind", "cut")
    .maybeSingle();
  if (!stamp) return false;

  const { error } = await db.from("reviews").upsert(
    {
      salon_id: client.salon_id,
      client_id: client.id,
      stamp_id: stamp.id,
      service_name: stamp.service_name ?? "Service",
      rating: input.rating,
      comment: input.comment,
    },
    { onConflict: "stamp_id" }
  );
  if (error) throw error;
  return true;
}

export async function getAdminStats(salonId: string): Promise<{
  cards: number;
  optedIn: number;
  referrals: number;
  optOuts: number;
}> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return {
      cards: db.clients.filter((c) => c.salon_id === salonId).length,
      optedIn: db.clients.filter((c) => c.salon_id === salonId && c.wa_opt_in).length,
      referrals: db.stamps.filter((s) => s.salon_id === salonId && s.kind === "referral").length,
      optOuts: db.consents.filter((c) => c.salon_id === salonId && c.event === "stop").length,
    };
  }

  const db = getDb();
  const countOf = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const res = await q;
    if (res.error) throw res.error;
    return res.count ?? 0;
  };
  return {
    cards: await countOf(db.from("clients").select("*", { count: "exact", head: true }).eq("salon_id", salonId)),
    optedIn: await countOf(
      db.from("clients").select("*", { count: "exact", head: true }).eq("salon_id", salonId).eq("wa_opt_in", true)
    ),
    referrals: await countOf(
      db.from("stamps").select("*", { count: "exact", head: true }).eq("salon_id", salonId).eq("kind", "referral")
    ),
    optOuts: await countOf(
      db.from("consents").select("*", { count: "exact", head: true }).eq("salon_id", salonId).eq("event", "stop")
    ),
  };
}

export async function stampClientByPhone(
  salonId: string,
  phone: string,
  dayStartIso: string,
  serviceId?: string,
  custom?: { name: string; price: number }
): Promise<{ ok: true; message: string } | { ok: false; status: number; error: string }> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const now = new Date().toISOString();
    let c = db.clients.find((x) => x.salon_id === salonId && x.phone === phone);
    let isWalkIn = false;

    if (!c) {
      if (!serviceId && (!custom?.name?.trim() || !Number.isFinite(custom.price))) {
        return { ok: false, status: 400, error: "Select a service to register and stamp this walk-in client." };
      }
      c = {
        id: randomUUID(),
        salon_id: salonId,
        token: randomBytes(12).toString("hex"),
        code: randomBytes(4).toString("hex"),
        member_number: `TMP-${randomBytes(3).toString("hex").toUpperCase()}`,
        phone,
        name: "Guest",
        birth_day: null,
        birth_month: null,
        profile_completed: false,
        halves: 0,
        card_cycle: 1,
        referred_by: null,
        first_cut_done: false,
        wa_opt_in: false,
        created_at: now,
      };
      db.clients.push(c);
      isWalkIn = true;
    }

    const cycle = c.card_cycle ?? 1;
    const isFree = c.halves >= HALVES_FOR_FREE_CUT;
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
        salon_id: salonId,
        client_id: c.id,
        kind: "free",
        halves: -HALVES_FOR_FREE_CUT,
        note: `Free service redeemed (up to R${avgAllowance})`,
        card_cycle: cycle,
        created_at: now,
      });
    } else {
      let svcName = "";
      let dept = "";
      let price = 0;
      let resolvedId: string | null = null;

      if (serviceId) {
        const svc = db.services.find((s) => s.id === serviceId && s.salon_id === salonId && s.active);
        if (!svc) return { ok: false, status: 404, error: "Selected service was not found." };
        svcName = svc.name;
        dept = svc.department;
        price = svc.price;
        resolvedId = svc.id;
      } else if (custom?.name?.trim() && Number.isFinite(custom.price) && custom.price >= 0) {
        svcName = custom.name.trim();
        dept = "Custom";
        price = Math.round(custom.price);
      } else {
        return { ok: false, status: 400, error: "Select a service or enter a custom style and price." };
      }

      nextHalves = c.halves + 2;
      c.halves = nextHalves;
      c.first_cut_done = true;

      db.stamps.push({
        id: randomUUID(),
        salon_id: salonId,
        client_id: c.id,
        kind: "cut",
        halves: 2,
        note: `${svcName} (${dept} · R${price})`,
        service_id: resolvedId,
        service_name: svcName,
        department: dept,
        price,
        card_cycle: cycle,
        created_at: now,
      });

      if (isWalkIn) {
        msg = "Walk-in card created! Client can finish profile at home with their phone number. ";
      }
    }

    if (wasFirstCut && c.referred_by) {
      const r = db.clients.find((x) => x.id === c.referred_by && x.salon_id === salonId);
      if (r) {
        r.halves = Math.min(r.halves + 1, HALVES_FOR_FREE_CUT);
        db.stamps.push({
          id: randomUUID(),
          salon_id: salonId,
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
    p_salon_id: salonId,
    p_phone: phone,
    p_day_start: dayStartIso,
    p_service_id: serviceId ?? null,
    p_custom_name: custom?.name?.trim() || null,
    p_custom_price: custom ? Math.round(custom.price) : null,
  });
  if (error) throw error;

  const result = data as
    | { ok: true; message: string }
    | { ok: false; status: number; error: string }
    | null;
  if (!result) return { ok: false, status: 500, error: "Unexpected response from database." };
  return result;
}

export async function searchClients(salonId: string, query = ""): Promise<StaffClientItem[]> {
  const q = query.trim().toLowerCase();
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients
      .filter((c) => {
        if (c.salon_id !== salonId) return false;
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
        profileCompleted: c.profile_completed ?? true,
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
    .select("id,name,phone,member_number,profile_completed,halves,card_cycle,first_cut_done,referred_by")
    .eq("salon_id", salonId)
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
    profile_completed: boolean;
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
      .select("id,salon_id,client_id,kind,halves,note,price,card_cycle,created_at")
      .eq("salon_id", salonId)
      .in("client_id", readyIds)
      .eq("kind", "cut");
    readyStamps = (stData ?? []) as StampRecord[];
  }

  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    phone: c.phone,
    memberNumber: c.member_number ?? "",
    profileCompleted: c.profile_completed ?? true,
    halves: c.halves,
    firstCutDone: c.first_cut_done,
    hasReferrer: !!c.referred_by,
    freeAllowance:
      c.halves >= HALVES_FOR_FREE_CUT
        ? computeAverageAllowance(readyStamps, c.id, c.card_cycle ?? 1)
        : 0,
  }));
}

export async function getDepartmentAnalytics(
  salonId: string,
  range: "7d" | "30d" | "all"
): Promise<AnalyticsData> {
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
    rows = db.stamps.filter((s) => s.salon_id === salonId && s.kind === "cut" && (!cutoff || s.created_at >= cutoff));
  } else {
    let q = getDb()
      .from("stamps")
      .select("department,service_name,price,created_at")
      .eq("salon_id", salonId)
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

  let recentReviews: ReviewItem[] = [];
  if (isLocalMode()) {
    const db = readLocalDb();
    recentReviews = db.reviews
      .filter((r) => r.salon_id === salonId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 15)
      .map((r) => ({
        id: r.id,
        clientName: db.clients.find((c) => c.id === r.client_id)?.name ?? "Client",
        serviceName: r.service_name || "Service",
        rating: r.rating,
        comment: r.comment,
        dateLabel: new Date(r.created_at).toLocaleDateString(),
      }));
  } else {
    const { data: revRows } = await getDb()
      .from("reviews")
      .select("id,service_name,rating,comment,created_at,clients(name)")
      .eq("salon_id", salonId)
      .order("created_at", { ascending: false })
      .limit(15);
    recentReviews = ((revRows ?? []) as Array<{
      id: string;
      service_name: string | null;
      rating: number;
      comment: string;
      created_at: string;
      clients?: { name?: string } | null;
    }>).map((r) => ({
      id: r.id,
      clientName: r.clients?.name ?? "Client",
      serviceName: r.service_name || "Service",
      rating: r.rating,
      comment: r.comment,
      dateLabel: new Date(r.created_at).toLocaleDateString(),
    }));
  }

  return { totalVisits, totalRevenue, departments, topServices, recentReviews };
}

export async function listOptedInPhones(salonId: string): Promise<string[]> {
  if (isLocalMode()) {
    const db = readLocalDb();
    return db.clients.filter((c) => c.salon_id === salonId && c.wa_opt_in).map((c) => c.phone);
  }
  const { data, error } = await getDb()
    .from("clients")
    .select("phone")
    .eq("salon_id", salonId)
    .eq("wa_opt_in", true);
  if (error) throw error;
  return (data ?? []).map((x: { phone: string }) => x.phone);
}

export async function updateClientWaOptIn(
  salonId: string,
  phone: string,
  optIn: boolean,
  keyword: string
): Promise<string | null> {
  if (isLocalMode()) {
    const db = readLocalDb();
    const c = db.clients.find((x) => x.salon_id === salonId && x.phone === phone);
    if (!c) return null;
    c.wa_opt_in = optIn;
    db.consents.push({
      id: randomUUID(),
      salon_id: salonId,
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
  const { data: c, error: lookupErr } = await db
    .from("clients")
    .select("id,phone")
    .eq("salon_id", salonId)
    .eq("phone", phone)
    .maybeSingle();
  if (lookupErr) throw lookupErr;
  if (!c) return null;

  const { error: updateErr } = await db.from("clients").update({ wa_opt_in: optIn }).eq("id", c.id);
  if (updateErr) throw updateErr;

  const { error: consentErr } = await db.from("consents").insert({
    salon_id: salonId,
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
