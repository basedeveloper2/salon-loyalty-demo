import { notFound } from "next/navigation";
import AppShell from "@/components/AppShell";
import CardScreen from "@/components/screens/CardScreen";
import ProfileScreen from "@/components/screens/ProfileScreen";
import { toCardViewData } from "@/lib/card-mapper";
import { findClientByToken, getCardDetails, type ClientRecord, type StampRecord } from "@/lib/store";
import { ConfigError, salon } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function CardPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { token } = await params;
  const { tab } = await searchParams;
  const s = salon();

  let client: ClientRecord;
  let stamps: StampRecord[] = [];
  let referralsJoined = 0;

  try {
    const found = await findClientByToken(token);
    if (!found) notFound();
    client = found;

    const details = await getCardDetails(found.id);
    stamps = details.stamps;
    referralsJoined = details.referralsJoined;
  } catch (err) {
    if (err instanceof ConfigError) {
      return (
        <AppShell salonName={s.name} tagline={s.tagline} activeTab="loyalty">
          <div className="box">
            <h3>Service not configured</h3>
            <p className="err">{err.message}</p>
          </div>
        </AppShell>
      );
    }
    throw err;
  }

  const viewData = toCardViewData(client, stamps, referralsJoined, s);

  if (tab === "profile") {
    return <ProfileScreen salon={s} card={viewData} />;
  }

  return <CardScreen salon={s} card={viewData} />;
}
