import { buildMemberNumber } from "@/lib/member-number";
import {
  createOrCompleteClient,
  findClientByCode,
  findClientByMemberNumber,
  findClientByPhone,
  resolveSalon,
} from "@/lib/store";
import { ConfigError, normPhone } from "@/lib/supabase";

const TERMS = "I agree to the loyalty programme terms and privacy notice.";
const WA = "Send me offers and reminders on WhatsApp. Reply STOP anytime.";

function isValidMonthDay(day: number, month: number): boolean {
  if (!Number.isInteger(day) || !Number.isInteger(month)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= maxDays[month - 1];
}

export async function POST(req: Request) {
  let body: {
    salonSlug?: unknown;
    name?: unknown;
    phone?: unknown;
    specialCode?: unknown;
    birthDay?: unknown;
    birthMonth?: unknown;
    terms?: unknown;
    wa?: unknown;
    ref?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { salonSlug, name, phone: rawPhone, specialCode: rawSpecial, birthDay, birthMonth, terms, wa, ref } =
    body ?? {};
  if (!terms) {
    return Response.json({ error: "Please accept the terms to get your card." }, { status: 400 });
  }

  const cleanName = typeof name === "string" ? name.trim() : "";
  const phone = normPhone(typeof rawPhone === "string" ? rawPhone : "");
  const specialCode = typeof rawSpecial === "string" ? rawSpecial.replace(/[^A-Za-z0-9]/g, "").trim() : "";
  const day = Number(birthDay);
  const month = Number(birthMonth);

  if (!cleanName || cleanName.length > 80) {
    return Response.json({ error: "Enter your first name." }, { status: 400 });
  }
  if (phone.length < 10 || phone.length > 15) {
    return Response.json({ error: "Enter a valid phone number." }, { status: 400 });
  }
  if (specialCode.length < 2 || specialCode.length > 6) {
    return Response.json(
      { error: "Choose a special 2–6 character ending for your member number." },
      { status: 400 }
    );
  }
  if (!isValidMonthDay(day, month)) {
    return Response.json({ error: "Select a valid birth day and month." }, { status: 400 });
  }

  try {
    const salon = await resolveSalon({
      slug: typeof salonSlug === "string" ? salonSlug : undefined,
      host: req.headers.get("host") ?? undefined,
    });
    const memberNumber = buildMemberNumber(salon.name, phone, specialCode);

    const existingByPhone = await findClientByPhone(salon.id, phone);
    if (existingByPhone && existingByPhone.profile_completed) {
      return Response.json({
        token: existingByPhone.token,
        memberNumber: existingByPhone.member_number,
        profileCompleted: true,
      });
    }

    const existingByMember = await findClientByMemberNumber(salon.id, memberNumber);
    if (existingByMember && existingByMember.id !== existingByPhone?.id) {
      return Response.json(
        { error: "That member number is already taken. Please choose a different special ending." },
        { status: 409 }
      );
    }

    let referrerId: string | null = null;
    const refCode = typeof ref === "string" ? ref.trim() : "";
    if (refCode && !existingByPhone) {
      const refClient = await findClientByCode(salon.id, refCode);
      if (refClient && refClient.phone !== phone) {
        referrerId = refClient.id;
      }
    }

    const client = await createOrCompleteClient(salon.id, {
      existingProvisionalId: existingByPhone?.id,
      name: cleanName,
      memberNumber,
      phone,
      birthDay: day,
      birthMonth: month,
      waOptIn: !!wa,
      referrerId,
      termsText: TERMS,
      waText: WA,
    });

    return Response.json({
      token: client.token,
      memberNumber: client.member_number,
      profileCompleted: true,
    });
  } catch (err) {
    if (err instanceof ConfigError) {
      return Response.json({ error: err.message }, { status: 500 });
    }
    console.error("[join] Unexpected error:", err);
    return Response.json({ error: "Could not create card." }, { status: 500 });
  }
}
