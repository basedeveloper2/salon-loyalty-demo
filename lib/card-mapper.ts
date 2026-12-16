import type { ClientRecord, StampRecord } from "@/lib/store";
import type { CardViewData, PendingReview, SalonInfo } from "@/lib/types";

export function toCardViewData(
  client: ClientRecord,
  stamps: StampRecord[],
  referralsJoined: number,
  salonInfo: SalonInfo,
  pendingReview: PendingReview | null = null
): CardViewData {
  const vercelUrl =
    process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL}`
      : "";
  const baseUrl = (process.env.APP_URL || vercelUrl || "http://localhost:3000").replace(/\/+$/, "");
  const salonParam = salonInfo.slug ? `salon=${encodeURIComponent(salonInfo.slug)}&` : "";
  const inviteLink = `${baseUrl}/?${salonParam}ref=${client.code}`;
  const msg = encodeURIComponent(
    `Get a loyalty card at ${salonInfo.name} and start with a half stamp: ${inviteLink}`
  );

  return {
    token: client.token,
    salonSlug: salonInfo.slug,
    clientName: client.name,
    memberNumber: client.member_number ?? "",
    phone: client.phone,
    birthDay: client.birth_day ?? null,
    birthMonth: client.birth_month ?? null,
    profileCompleted: client.profile_completed ?? true,
    halves: client.halves,
    inviteLink,
    whatsappShareUrl: `https://wa.me/?text=${msg}`,
    referralsJoined,
    waOptIn: client.wa_opt_in,
    memberSinceLabel: new Date(client.created_at).toLocaleDateString(),
    pendingReview,
    history: stamps.map((h) => ({
      id: h.id,
      dateLabel: new Date(h.created_at).toLocaleDateString(),
      description:
        h.note ||
        (h.service_name
          ? `${h.service_name}${h.department ? ` (${h.department})` : ""}`
          : h.kind === "cut"
            ? "Visit confirmed"
            : h.kind),
    })),
  };
}
