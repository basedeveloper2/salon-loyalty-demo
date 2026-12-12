"use client";

import StaffScreen from "@/components/screens/StaffScreen";
import {
  fetchAdminAnalytics,
  fetchStaffClients,
  fetchStaffServices,
  fetchStaffStats,
  saveAdminService,
  submitStaffBroadcast,
  submitStaffStamp,
  toggleAdminService,
} from "@/lib/client-api";

export default function StaffPage() {
  const salon = {
    name: process.env.NEXT_PUBLIC_SALON_NAME || "FL Hair & Beauty Salon",
    tagline: "Staff Portal",
  };
  return (
    <StaffScreen
      salon={salon}
      onLoadStats={fetchStaffStats}
      onLoadClients={fetchStaffClients}
      onLoadServices={fetchStaffServices}
      onSaveService={saveAdminService}
      onToggleService={toggleAdminService}
      onLoadAnalytics={fetchAdminAnalytics}
      onStamp={submitStaffStamp}
      onBroadcast={submitStaffBroadcast}
    />
  );
}
