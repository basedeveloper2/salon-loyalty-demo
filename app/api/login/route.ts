import { ConfigError } from "@/lib/supabase";
import { findClientByMemberNumber } from "@/lib/store";

export async function POST(req: Request) {
  let body: { memberNumber?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const memberNumber = typeof body?.memberNumber === "string" ? body.memberNumber.trim() : "";
  if (memberNumber.length < 4) {
    return Response.json({ error: "Write your member number to open your card." }, { status: 400 });
  }

  try {
    const client = await findClientByMemberNumber(memberNumber);
    if (!client) {
      return Response.json(
        { error: "No loyalty card found for that member number. Please get a loyalty card first." },
        { status: 404 }
      );
    }
    return Response.json({ token: client.token, memberNumber: client.member_number });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[login] Unexpected error:", err);
    return Response.json({ error: "Could not look up your card." }, { status: 500 });
  }
}
