import { submitClientReview } from "@/lib/store";
import { ConfigError } from "@/lib/supabase";

export async function POST(req: Request) {
  let body: { token?: unknown; stampId?: unknown; rating?: unknown; comment?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const token = typeof body?.token === "string" ? body.token.trim() : "";
  const stampId = typeof body?.stampId === "string" ? body.stampId.trim() : "";
  const rating = Math.round(Number(body?.rating));
  const comment = typeof body?.comment === "string" ? body.comment.trim().slice(0, 400) : "";

  if (!token || !stampId || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return Response.json({ error: "Select a star rating (1–5) to submit your review." }, { status: 400 });
  }

  try {
    const ok = await submitClientReview({ token, stampId, rating, comment });
    if (!ok) {
      return Response.json({ error: "Could not save review for this visit." }, { status: 404 });
    }
    return Response.json({ ok: "Thank you for your review!" });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[api:review] Unexpected error:", err);
    return Response.json({ error: "Could not save review." }, { status: 500 });
  }
}
