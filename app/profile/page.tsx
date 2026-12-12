import ProfileScreen from "@/components/screens/ProfileScreen";
import { salon } from "@/lib/supabase";

export default function ProfilePage() {
  return <ProfileScreen salon={salon()} card={null} />;
}
