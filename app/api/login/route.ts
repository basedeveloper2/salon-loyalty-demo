import { findClientByIdentifier, resolveSalon } from "@/lib/store";
import { ConfigError } from "@/lib/supabase";

export async function POST(req: Request) {
  let body: { identifier?: unknown; memberNumber?: unknown; salonSlug?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawIdentifier =
    typeof body?.identifier === "string"
      ? body.identifier.trim()
      : typeof body?.memberNumber === "string"
        ? body.memberNumber.trim()
        : "";

  if (rawIdentifier.length < 4) {
    return Response.json({ error: "Enter your phone number or member number." }, { status: 400 });
  }

  try {
    const salon = await resolveSalon({
      slug: typeof body?.salonSlug === "string" ? body.salonSlug : undefined,
      host: req.headers.get("host") ?? undefined,
    });
    const client = await findClientByIdentifier(salon.id, rawIdentifier);
    if (!client) {
      return Response.json(
        { error: "No loyalty card found for that phone or member number." },
        { status: 404 }
      );
    }
    return Response.json({
      token: client.token,
      memberNumber: client.member_number,
      profileCompleted: client.profile_completed ?? true,
    });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[login] Unexpected error:", err);
    return Response.json({ error: "Could not look up your card." }, { status: 500 });
  }
}
