import { createHash, timingSafeEqual } from "node:crypto";
import { createTenantSalon, listAllSalons } from "@/lib/store";
import { ConfigError } from "@/lib/supabase";

function verifySuperAdmin(pin: unknown): boolean {
  const expected =
    process.env.SUPER_ADMIN_PIN?.trim() || (process.env.NODE_ENV !== "production" ? "9999" : "");
  if (!expected || typeof pin !== "string" || !pin) return false;
  const a = createHash("sha256").update(pin).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  let body: {
    pin?: unknown;
    action?: unknown;
    slug?: unknown;
    name?: unknown;
    tagline?: unknown;
    staffPin?: unknown;
    adminPin?: unknown;
    domain?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!verifySuperAdmin(body?.pin)) {
    return Response.json({ error: "Invalid Super Admin PIN." }, { status: 401 });
  }

  try {
    if (body.action === "list") {
      const salons = await listAllSalons();
      return Response.json({
        salons: salons.map((s) => ({
          id: s.id,
          slug: s.slug,
          name: s.name,
          tagline: s.tagline,
          domain: s.domain,
          active: s.active,
        })),
      });
    }

    if (body.action === "create") {
      const name = typeof body.name === "string" ? body.name.trim() : "";
      const slug = typeof body.slug === "string" ? body.slug.trim() : "";
      const tagline = typeof body.tagline === "string" ? body.tagline.trim() : "";
      const staffPin = typeof body.staffPin === "string" ? body.staffPin.trim() : "1234";
      const adminPin = typeof body.adminPin === "string" ? body.adminPin.trim() : "4321";
      const domain = typeof body.domain === "string" ? body.domain.trim() : undefined;

      if (!name || !slug) {
        return Response.json({ error: "Enter a salon name and slug." }, { status: 400 });
      }
      const created = await createTenantSalon({ slug, name, tagline, staffPin, adminPin, domain });
      return Response.json({ ok: `Created ${created.name} (?salon=${created.slug})`, salon: created });
    }

    return Response.json({ error: "Unknown action." }, { status: 400 });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    const message = err instanceof Error ? err.message : "Could not process salon request.";
    return Response.json({ error: message }, { status: 400 });
  }
}
