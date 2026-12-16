import { headers } from "next/headers";
import JoinScreen from "@/components/screens/JoinScreen";
import { resolveSalon, toSalonInfo } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function JoinPage({
  searchParams,
}: {
  searchParams: Promise<{ salon?: string }>;
}) {
  const { salon: slug } = await searchParams;
  const host = (await headers()).get("host") ?? undefined;
  const salonRow = await resolveSalon({ slug, host });
  return <JoinScreen salon={toSalonInfo(salonRow)} />;
}
