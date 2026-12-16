import { headers } from "next/headers";
import StaffScreen from "@/components/screens/StaffScreen";
import { resolveSalon, toSalonInfo } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<{ salon?: string }>;
}) {
  const { salon: slug } = await searchParams;
  const host = (await headers()).get("host") ?? undefined;
  const salonRow = await resolveSalon({ slug, host });
  return <StaffScreen salon={toSalonInfo(salonRow)} />;
}
