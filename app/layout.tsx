import "./globals.css";

export const metadata = {
  title: "FL Hair & Beauty Salon • Loyalty Card",
  description: "Digital hair, beauty, and barber loyalty card, stamps, and referrals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
