import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  const name = process.env.NEXT_PUBLIC_SALON_NAME || "FL Hair & Beauty Salon";
  return {
    name: `${name} • Loyalty Card`,
    short_name: "FL Salon",
    description: "Digital hair, beauty, and barber loyalty card, stamps, and referrals.",
    start_url: "/",
    display: "standalone",
    background_color: "#eef1f6",
    theme_color: "#111a2e",
    icons: [
      {
        src: "/logo-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/logo-icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
