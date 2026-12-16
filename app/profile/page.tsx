import { headers } from "next/headers";
import ProfileScreen from "@/components/screens/ProfileScreen";
import { resolveSalon, toSalonInfo } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function ProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ salon?: string }>;
}) {
  const { salon: slug } = await searchParams;
  const host = (await headers()).get("host") ?? undefined;
  const salonRow = await resolveSalon({ slug, host });
  return <ProfileScreen salon={toSalonInfo(salonRow)} card={null} />;
}
