import { toCardViewData } from "@/lib/card-mapper";
import {
  findClientByToken,
  findSalonById,
  getCardDetails,
  resolveSalon,
  toSalonInfo,
  updateClientProfile,
} from "@/lib/store";
import { ConfigError } from "@/lib/supabase";

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token")?.trim() || "";
  if (!token) {
    return Response.json({ error: "Missing card token." }, { status: 400 });
  }

  try {
    const client = await findClientByToken(token);
    if (!client) {
      return Response.json({ error: "Card not found." }, { status: 404 });
    }
    const salonRow = (await findSalonById(client.salon_id)) ?? (await resolveSalon());
    const { stamps, referralsJoined, pendingReview } = await getCardDetails(client.id);
    return Response.json({
      card: toCardViewData(client, stamps, referralsJoined, toSalonInfo(salonRow), pendingReview),
    });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[api:card:GET] Unexpected error:", err);
    return Response.json({ error: "Could not load card." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  let body: { token?: unknown; name?: unknown; waOptIn?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  if (!token) {
    return Response.json({ error: "Missing card token." }, { status: 400 });
  }

  const updates: { name?: string; waOptIn?: boolean } = {};
  if (typeof body.name === "string") {
    const clean = body.name.trim();
    if (!clean || clean.length > 80) {
      return Response.json({ error: "Name must be between 1 and 80 characters." }, { status: 400 });
    }
    updates.name = clean;
  }
  if (typeof body.waOptIn === "boolean") {
    updates.waOptIn = body.waOptIn;
  }

  try {
    const updated = await updateClientProfile(token, updates);
    if (!updated) {
      return Response.json({ error: "Card not found." }, { status: 404 });
    }
    const salonRow = (await findSalonById(updated.salon_id)) ?? (await resolveSalon());
    const { stamps, referralsJoined, pendingReview } = await getCardDetails(updated.id);
    return Response.json({
      card: toCardViewData(updated, stamps, referralsJoined, toSalonInfo(salonRow), pendingReview),
    });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[api:card:PATCH] Unexpected error:", err);
    return Response.json({ error: "Could not update profile." }, { status: 500 });
  }
}
