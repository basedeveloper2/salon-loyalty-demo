"use client";

import JoinScreen from "@/components/screens/JoinScreen";
import { fetchCardByToken, submitJoin, submitLoginByMemberNumber } from "@/lib/client-api";

export default function JoinPage() {
  const salon = {
    name: process.env.NEXT_PUBLIC_SALON_NAME || "FL Hair & Beauty Salon",
    tagline: "Hair • Beauty • Grooming",
  };
  return (
    <JoinScreen
      salon={salon}
      onJoin={submitJoin}
      onLoginByMemberNumber={submitLoginByMemberNumber}
      onLoadCard={fetchCardByToken}
    />
  );
}
