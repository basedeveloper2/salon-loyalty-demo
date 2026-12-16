import { createHmac, timingSafeEqual } from "node:crypto";
import { resolveSalon, updateClientWaOptIn } from "@/lib/store";
import { ConfigError, normPhone } from "@/lib/supabase";
import { sendText } from "@/lib/whatsapp";

// Webhook verification (Meta calls this once when you register the webhook URL)
export async function GET(req: Request) {
  const u = new URL(req.url);
  const mode = u.searchParams.get("hub.mode");
  const token = u.searchParams.get("hub.verify_token");
  const challenge = u.searchParams.get("hub.challenge");
  const expected = process.env.WA_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new Response(challenge);
  }
  return new Response("Forbidden", { status: 403 });
}

function verifyMetaSignature(rawBody: string, header: string | null): boolean {
  const appSecret = process.env.WA_APP_SECRET?.trim();
  if (!appSecret) return true;
  if (!header || !header.startsWith("sha256=")) return false;
  const expected = "sha256=" + createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Inbound messages: STOP turns marketing off immediately and is logged
export async function POST(req: Request) {
  const rawBody = await req.text();
  if (!verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"))) {
    return new Response("Forbidden", { status: 403 });
  }

  let body: { entry?: Array<{ changes?: Array<{ value?: { messages?: Array<{ from?: string; text?: { body?: string } }> } }> }> };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  try {
    const salon = await resolveSalon({
      slug: new URL(req.url).searchParams.get("salon") ?? undefined,
      host: req.headers.get("host") ?? undefined,
    });

    for (const m of body?.entry?.[0]?.changes?.[0]?.value?.messages ?? []) {
      const t = (m.text?.body || "").trim().toUpperCase();
      if (!["STOP", "START"].includes(t)) continue;

      const phone = normPhone(typeof m.from === "string" ? m.from : "");
      if (!phone) continue;

      const on = t === "START";
      const updatedPhone = await updateClientWaOptIn(salon.id, phone, on, t);
      if (!updatedPhone) continue;

      await sendText(
        updatedPhone,
        on
          ? "You're subscribed again. Reply STOP anytime."
          : "You've been unsubscribed. You'll still collect stamps. Reply START to rejoin."
      );
    }
    return new Response("ok");
  } catch (err) {
    if (err instanceof ConfigError) {
      console.error("[whatsapp]", err.message);
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[whatsapp] Unexpected error:", err);
    return Response.json({ error: "Server error." }, { status: 500 });
  }
}
