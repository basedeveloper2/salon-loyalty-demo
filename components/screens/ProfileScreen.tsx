"use client";

import Link from "next/link";
import { useState } from "react";
import AppShell from "@/components/AppShell";
import QrCode from "@/components/QrCode";
import Copy from "@/app/card/[token]/Copy";
import { updateProfile } from "@/lib/client-api";
import type { CardViewData, SalonInfo } from "@/lib/types";

interface ProfileScreenProps {
  salon: SalonInfo;
  card: CardViewData | null;
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function ProfileScreen({ salon, card: initialCard }: ProfileScreenProps) {
  const [card, setCard] = useState<CardViewData | null>(initialCard);
  const [nameInput, setNameInput] = useState(initialCard?.clientName ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});

  async function saveName() {
    if (!card) return;
    setBusy(true);
    setMsg({});
    try {
      const res = await updateProfile({ token: card.token, name: nameInput });
      if (res.card) {
        setCard(res.card);
        setNameInput(res.card.clientName);
        setMsg({ ok: "Name updated." });
      } else {
        setMsg({ error: res.error || "Could not update name." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleWhatsApp() {
    if (!card) return;
    setBusy(true);
    setMsg({});
    try {
      const res = await updateProfile({ token: card.token, waOptIn: !card.waOptIn });
      if (res.card) {
        setCard(res.card);
        setMsg({
          ok: res.card.waOptIn ? "WhatsApp offers turned on." : "WhatsApp offers turned off.",
        });
      } else {
        setMsg({ error: res.error || "Could not update WhatsApp preference." });
      }
    } finally {
      setBusy(false);
    }
  }

  function handleLogout() {
    try {
      localStorage.removeItem("bl_card_token");
    } catch {
      // Ignore
    }
    location.href = "/";
  }

  const birthdayLabel =
    card?.birthDay && card?.birthMonth
      ? `${card.birthDay} ${MONTHS[card.birthMonth - 1] ?? ""}`.trim()
      : "Not set";

  return (
    <AppShell
      salonName={salon.name}
      tagline={salon.tagline}
      salonSlug={salon.slug}
      logoUrl={salon.logoUrl}
      activeTab="profile"
      cardToken={card?.token}
    >
      {card ? (
        <>
          <div className="box">
            <h3>Your Profile</h3>
            <span className="field-label">Display Name</span>
            <input
              type="text"
              aria-label="Your name"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={busy || !nameInput.trim() || nameInput.trim() === card.clientName}
              onClick={saveName}
            >
              {busy ? "Saving…" : "Save name"}
            </button>

            <div style={{ marginTop: 14 }}>
              <div className="profile-row">
                <span>Member number</span>
                <strong>{card.memberNumber || "—"}</strong>
              </div>
              <div className="profile-row">
                <span>Phone</span>
                <strong>{card.phone}</strong>
              </div>
              <div className="profile-row">
                <span>Birthday</span>
                <strong>{birthdayLabel}</strong>
              </div>
              <div className="profile-row">
                <span>Stamps collected</span>
                <strong>{card.halves / 2} / 8</strong>
              </div>
              <div className="profile-row">
                <span>Friends referred</span>
                <strong>{card.referralsJoined}</strong>
              </div>
              <div className="profile-row">
                <span>Member since</span>
                <strong>{card.memberSinceLabel}</strong>
              </div>
            </div>
          </div>

          <div className="box">
            <h3>Share &amp; Invite Friends</h3>
            <p>
              Every friend who joins with your link and gets a cut earns you half a stamp.{" "}
              <strong>{card.referralsJoined}</strong> joined so far.
            </p>
            <div className="link">{card.inviteLink}</div>
            <QrCode value={card.inviteLink} size={170} label="Your invite QR code" />
            <Copy text={card.inviteLink} />
            <a className="btn alt" href={card.whatsappShareUrl}>
              Share on WhatsApp
            </a>
          </div>

          <div className="box">
            <h3>Preferences &amp; Account</h3>
            <div className="profile-row">
              <span>WhatsApp offers</span>
              <strong>{card.waOptIn ? "On" : "Off"}</strong>
            </div>
            <button type="button" className="btn alt" disabled={busy} onClick={toggleWhatsApp}>
              {card.waOptIn ? "Turn off WhatsApp offers" : "Turn on WhatsApp offers"}
            </button>
            <button type="button" className="btn alt" onClick={handleLogout}>
              Log out / Switch card
            </button>
          </div>

          {msg.ok && <div className="ok">{msg.ok}</div>}
          {msg.error && (
            <div className="err" role="alert">
              {msg.error}
            </div>
          )}
        </>
      ) : (
        <div className="box">
          <h3>No Card Linked Yet</h3>
          <p>Get a loyalty card or enter your Member Number on the Home tab to access your profile.</p>
          <Link href="/" className="btn">
            Go to Home
          </Link>
        </div>
      )}
    </AppShell>
  );
}
