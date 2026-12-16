"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import LoyaltyCard from "@/components/LoyaltyCard";
import ReviewPrompt from "@/components/ReviewPrompt";
import { fetchCardByToken, submitJoin, submitLoginByIdentifier } from "@/lib/client-api";
import { buildMemberNumber } from "@/lib/member-number";
import type { CardViewData, SalonInfo } from "@/lib/types";

interface JoinScreenProps {
  salon: SalonInfo;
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

export default function JoinScreen({ salon }: JoinScreenProps) {
  const [mode, setMode] = useState<"join" | "login">("join");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialCode, setSpecialCode] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [terms, setTerms] = useState(false);
  const [wa, setWa] = useState(false);
  const [ref, setRef] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [checkingSession, setCheckingSession] = useState(true);
  const [activeCard, setActiveCard] = useState<CardViewData | null>(null);

  const storageKey = `bl_card_token_${salon.slug}`;

  useEffect(() => {
    const urlRef = new URLSearchParams(location.search).get("ref")?.trim() || "";
    if (urlRef) {
      setRef(urlRef);
      try {
        localStorage.setItem("bl_ref_code", urlRef);
      } catch {
        // Ignore storage errors
      }
    } else {
      try {
        const storedRef = localStorage.getItem("bl_ref_code") || "";
        if (storedRef) setRef(storedRef);
      } catch {
        // Ignore storage errors
      }
    }

    let cancelled = false;
    async function restoreSession() {
      let stored = "";
      try {
        stored = localStorage.getItem(storageKey) || localStorage.getItem("bl_card_token") || "";
      } catch {
        // Ignore storage errors
      }
      if (stored) {
        const card = await fetchCardByToken(stored);
        if (!cancelled) {
          if (card && (!card.salonSlug || card.salonSlug === salon.slug)) {
            setActiveCard(card);
            if (!card.profileCompleted) {
              setPhone(card.phone);
            }
          } else {
            try {
              localStorage.removeItem(storageKey);
            } catch {
              // Ignore
            }
          }
        }
      }
      if (!cancelled) setCheckingSession(false);
    }

    restoreSession();
    return () => {
      cancelled = true;
    };
  }, [salon.slug, storageKey]);

  async function openTokenOnHome(token: string) {
    try {
      localStorage.setItem(storageKey, token);
      localStorage.setItem("bl_card_token", token);
    } catch {
      // Ignore storage errors
    }
    const card = await fetchCardByToken(token);
    if (card) {
      setActiveCard(card);
      if (!card.profileCompleted) {
        setPhone(card.phone);
      }
    } else {
      location.href = `/card/${token}`;
    }
  }

  async function handleJoin() {
    setBusy(true);
    setErr("");
    try {
      const res = await submitJoin({
        salonSlug: salon.slug,
        name,
        phone: activeCard && !activeCard.profileCompleted ? activeCard.phone : phone,
        specialCode,
        birthDay: Number(birthDay),
        birthMonth: Number(birthMonth),
        terms,
        wa,
        ref,
      });
      if (res.token) {
        try {
          localStorage.removeItem("bl_ref_code");
        } catch {
          // Ignore
        }
        await openTokenOnHome(res.token);
        return;
      }
      setErr(res.error || "Could not create card. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogin() {
    setBusy(true);
    setErr("");
    try {
      const res = await submitLoginByIdentifier({
        salonSlug: salon.slug,
        identifier: loginIdentifier,
      });
      if (res.token) {
        await openTokenOnHome(res.token);
        return;
      }
      setErr(res.error || "No card found for that phone or member number.");
    } finally {
      setBusy(false);
    }
  }

  const effectivePhone = activeCard && !activeCard.profileCompleted ? activeCard.phone : phone;
  const phoneDigits = effectivePhone.replace(/\D/g, "");
  const cleanSuffix = specialCode.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  const previewNumber = buildMemberNumber(
    salon.name,
    phoneDigits.length >= 4 ? phoneDigits : "0000",
    cleanSuffix || "07"
  );

  if (checkingSession) {
    return (
      <AppShell
        salonName={salon.name}
        tagline={salon.tagline}
        salonSlug={salon.slug}
        logoUrl={salon.logoUrl}
        activeTab="home"
      >
        <div className="box">
          <p style={{ margin: 0, textAlign: "center" }}>Loading your loyalty card…</p>
        </div>
      </AppShell>
    );
  }

  if (activeCard && !activeCard.profileCompleted) {
    return (
      <AppShell
        salonName={salon.name}
        tagline={salon.tagline}
        salonSlug={salon.slug}
        logoUrl={salon.logoUrl}
        activeTab="home"
        cardToken={activeCard.token}
      >
        <LoyaltyCard
          clientName="Walk-In Guest"
          halves={activeCard.halves}
          salonName={salon.name}
          memberNumber="Pending Setup"
        />

        <div className="box">
          <h3>Finish Your Profile</h3>
          <p className="box-sub">
            You already have <strong>{activeCard.halves / 2}</strong> stamp(s) saved for{" "}
            <strong>{activeCard.phone}</strong>! Add your details below to claim your VIP card.
          </p>

          <input
            type="text"
            aria-label="First name"
            placeholder="First name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <span className="field-label">Birthday (Day &amp; Month)</span>
          <div className="field-row">
            <select aria-label="Birth day" value={birthDay} onChange={(e) => setBirthDay(e.target.value)}>
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select aria-label="Birth month" value={birthMonth} onChange={(e) => setBirthMonth(e.target.value)}>
              <option value="">Month</option>
              {MONTHS.map((m, idx) => (
                <option key={m} value={idx + 1}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <span className="field-label">Your Special Code (2–6 chars)</span>
          <input
            type="text"
            aria-label="Special code"
            maxLength={6}
            placeholder="Choose your special ending, e.g. 07"
            value={specialCode}
            onChange={(e) => setSpecialCode(e.target.value)}
          />
          <div className="link" style={{ marginTop: 4 }}>
            Your Member Number: <strong>{previewNumber}</strong>
          </div>

          <label className="chk">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            I agree to the loyalty programme terms and privacy notice.
          </label>
          <label className="chk">
            <input type="checkbox" checked={wa} onChange={(e) => setWa(e.target.checked)} />
            Send me offers and reminders on WhatsApp. Reply STOP anytime.
          </label>
          {err && (
            <div className="err" role="alert">
              {err}
            </div>
          )}
          <button type="button" className="btn" disabled={!terms || busy} onClick={handleJoin}>
            {busy ? "Saving…" : "Claim My Card"}
          </button>
        </div>
      </AppShell>
    );
  }

  if (activeCard) {
    return (
      <AppShell
        salonName={salon.name}
        tagline={salon.tagline}
        salonSlug={salon.slug}
        logoUrl={salon.logoUrl}
        activeTab="home"
        cardToken={activeCard.token}
      >
        <LoyaltyCard
          clientName={activeCard.clientName}
          halves={activeCard.halves}
          salonName={salon.name}
          memberNumber={activeCard.memberNumber}
        />

        <ReviewPrompt token={activeCard.token} pendingReview={activeCard.pendingReview} />

        <div className="box">
          <h3>Welcome back, {activeCard.clientName}</h3>
          <p>
            Member Number: <strong>{activeCard.memberNumber}</strong>
          </p>
          <p>
            You have <strong>{activeCard.halves / 2}</strong> of <strong>8</strong> stamps collected.
          </p>
          <Link href={`/card/${activeCard.token}?tab=profile`} className="btn alt">
            Manage Profile &amp; Share Link
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      salonName={salon.name}
      tagline={salon.tagline}
      salonSlug={salon.slug}
      logoUrl={salon.logoUrl}
      activeTab="home"
    >
      <div className="box">
        <div className="seg-tabs" role="tablist" aria-label="Card access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "join"}
            className={`seg-tab ${mode === "join" ? "active" : ""}`}
            onClick={() => {
              setMode("join");
              setErr("");
            }}
          >
            Get a Loyalty Card
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            className={`seg-tab ${mode === "login" ? "active" : ""}`}
            onClick={() => {
              setMode("login");
              setErr("");
            }}
          >
            I Have a Card
          </button>
        </div>

        {mode === "join" ? (
          <>
            <h3>
              {ref
                ? "A friend invited you. Your card starts with a ½ stamp."
                : "Get a Loyalty Card"}
            </h3>
            <p className="box-sub">Required for all new clients. Earn a free service after 8 stamps.</p>

            <input
              type="text"
              aria-label="First name"
              placeholder="First name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              type="tel"
              aria-label="Phone number"
              placeholder="Phone, e.g. 071 234 5678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />

            <span className="field-label">Birthday (Day &amp; Month)</span>
            <div className="field-row">
              <select
                aria-label="Birth day"
                value={birthDay}
                onChange={(e) => setBirthDay(e.target.value)}
              >
                <option value="">Day</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Birth month"
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
              >
                <option value="">Month</option>
                {MONTHS.map((m, idx) => (
                  <option key={m} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <span className="field-label">Your Special Code (2–6 chars)</span>
            <input
              type="text"
              aria-label="Special code"
              maxLength={6}
              placeholder="Choose your special ending, e.g. 07 or 99"
              value={specialCode}
              onChange={(e) => setSpecialCode(e.target.value)}
            />
            <div className="link" style={{ marginTop: 4 }}>
              Your Member Number: <strong>{previewNumber}</strong>
            </div>

            <label className="chk">
              <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
              I agree to the loyalty programme terms and privacy notice.
            </label>
            <label className="chk">
              <input type="checkbox" checked={wa} onChange={(e) => setWa(e.target.checked)} />
              Send me offers and reminders on WhatsApp. Reply STOP anytime.
            </label>
            {err && (
              <div className="err" role="alert">
                {err}
              </div>
            )}
            <button type="button" className="btn" disabled={!terms || busy} onClick={handleJoin}>
              {busy ? "Creating…" : "Get my card"}
            </button>
          </>
        ) : (
          <>
            <h3>Open Your Card</h3>
            <p className="box-sub">Enter your Phone Number (or Member Number) to open or finish your card.</p>
            <input
              type="text"
              aria-label="Phone or Member number"
              placeholder="Phone number (e.g. 071 234 5678) or FL-5678-07"
              value={loginIdentifier}
              onChange={(e) => setLoginIdentifier(e.target.value)}
            />
            {err && (
              <div className="err" role="alert">
                {err}
              </div>
            )}
            <button
              type="button"
              className="btn"
              disabled={busy || !loginIdentifier.trim()}
              onClick={handleLogin}
            >
              {busy ? "Opening…" : "Open my card"}
            </button>
          </>
        )}
      </div>
    </AppShell>
  );
}
