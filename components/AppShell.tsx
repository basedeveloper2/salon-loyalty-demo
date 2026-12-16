"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BellIcon, HomeIcon, MenuIcon, ScissorsIcon, StarIcon, UserIcon } from "./Icons";
import InstallPrompt from "./InstallPrompt";

export type NavTab = "home" | "loyalty" | "profile" | "staff";

interface AppShellProps {
  salonName?: string;
  tagline?: string;
  salonSlug?: string;
  logoUrl?: string;
  activeTab: NavTab;
  cardToken?: string;
  hideBottomNav?: boolean;
  children: React.ReactNode;
}

export default function AppShell({
  salonName = "FL Hair & Beauty Salon",
  tagline = "Hair • Beauty • Grooming",
  salonSlug = "fl-hair-and-beauty",
  logoUrl = "/fl-logo.jpg",
  activeTab,
  cardToken,
  hideBottomNav = activeTab === "staff",
  children,
}: AppShellProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [savedToken, setSavedToken] = useState<string | undefined>(cardToken);

  const storageKey = `bl_card_token_${salonSlug}`;

  useEffect(() => {
    if (cardToken) {
      try {
        localStorage.setItem(storageKey, cardToken);
      } catch {
        // Ignore storage errors in private browsing
      }
      setSavedToken(cardToken);
      return;
    }
    try {
      const stored = localStorage.getItem(storageKey) || localStorage.getItem("bl_card_token");
      if (stored) setSavedToken(stored);
    } catch {
      // Ignore storage errors
    }
  }, [cardToken, storageKey]);

  const salonQuery = salonSlug ? `?salon=${encodeURIComponent(salonSlug)}` : "";
  const homeHref = `/${salonQuery}`;
  const loyaltyHref = savedToken ? `/card/${savedToken}` : homeHref;
  const profileHref = savedToken ? `/card/${savedToken}?tab=profile` : `/profile${salonQuery}`;

  return (
    <div className="scene">
      {/* Subtle diagonal stripe & watermark scissors background */}
      <div className="bg-stripes" aria-hidden="true" />
      <ScissorsIcon className="bg-scissors" />

      <div className="app-frame" style={hideBottomNav ? { paddingBottom: 36 } : undefined}>
        {/* Top bar */}
        <header className="topbar">
          <button
            type="button"
            className="icon-btn"
            aria-label="Open menu"
            onClick={() => {
              setBellOpen(false);
              setMenuOpen((v) => !v);
            }}
          >
            <MenuIcon width={22} height={22} />
          </button>

          <button
            type="button"
            className="icon-btn"
            aria-label="Notifications"
            onClick={() => {
              setMenuOpen(false);
              setBellOpen((v) => !v);
            }}
          >
            <BellIcon width={21} height={21} />
            <span className="bell-dot" />
          </button>
        </header>

        {menuOpen && (
          <nav className="popover menu-pop" aria-label="Quick navigation">
            <Link href={homeHref} onClick={() => setMenuOpen(false)}>
              Home &amp; Join
            </Link>
            {savedToken && (
              <Link href={`/card/${savedToken}`} onClick={() => setMenuOpen(false)}>
                My Loyalty Card
              </Link>
            )}
            <Link href={profileHref} onClick={() => setMenuOpen(false)}>
              My Profile
            </Link>
          </nav>
        )}

        {bellOpen && (
          <div className="popover bell-pop" role="status">
            <strong>Salon Updates</strong>
            <p>Collect 8 stamps to unlock a Free Service. Invite friends for a ½ stamp bonus!</p>
          </div>
        )}

        {/* Brand Lockup */}
        <div className="brand-lockup">
          <div className="brand-logo-wrap">
            <img src={logoUrl} alt={salonName} className="brand-logo-img" />
          </div>
          {tagline && <p className="brand-tag">{tagline}</p>}
        </div>

        {/* Page Content */}
        <main className="page-body">{children}</main>

        {(activeTab === "home" || activeTab === "profile") && (
          <InstallPrompt salonName={salonName} />
        )}

        {/* Floating Bottom Pill Navigation */}
        {!hideBottomNav && (
          <nav className="bottom-nav" aria-label="Primary navigation">
            <Link href={homeHref} className={`nav-item ${activeTab === "home" ? "active" : ""}`}>
              <HomeIcon width={20} height={20} />
              <span>Home</span>
            </Link>
            <Link href={loyaltyHref} className={`nav-item ${activeTab === "loyalty" ? "active" : ""}`}>
              <StarIcon width={20} height={20} />
              <span>Loyalty</span>
            </Link>
            <Link
              href={profileHref}
              className={`nav-item ${activeTab === "profile" || activeTab === "staff" ? "active" : ""}`}
            >
              <UserIcon width={20} height={20} />
              <span>{activeTab === "staff" ? "Staff" : "Profile"}</span>
            </Link>
          </nav>
        )}
      </div>
    </div>
  );
}
