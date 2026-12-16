import { CalendarIcon, CheckIcon, GiftCrownIcon, ScissorsIcon, StarIcon, UserIcon } from "./Icons";

interface LoyaltyCardProps {
  clientName: string;
  halves: number;
  salonName?: string;
  memberNumber?: string;
}

const TOTAL_STAMPS = 8;
const TOTAL_HALVES = TOTAL_STAMPS * 2;

export default function LoyaltyCard({
  clientName,
  halves,
  salonName = "FL Hair & Beauty Salon",
  memberNumber,
}: LoyaltyCardProps) {
  const left = Math.max(0, TOTAL_HALVES - halves) / 2;
  const isFreeReady = halves >= TOTAL_HALVES;
  const filledLabel = `${Math.min(TOTAL_STAMPS, halves / 2)}/${TOTAL_STAMPS}`;

  return (
    <section className="lcard lcard-vip" aria-label="Loyalty Card">
      {/* Matte black curved header with warm orange diagonal sheen */}
      <div className="lcard-top">
        <div className="lcard-top-inner">
          <div className="lcard-avatar">
            <UserIcon width={26} height={26} />
          </div>
          <div className="lcard-vdiv" aria-hidden="true" />
          <div className="lcard-client" style={{ flex: 1, minWidth: 0 }}>
            <small>{memberNumber ? `Member · ${memberNumber}` : "VIP Member"}</small>
            <strong style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {clientName}
            </strong>
          </div>
          <div className="lcard-brand-chip" aria-hidden="true">
            <img src="/logo-icon.svg" alt="" width={34} height={34} />
          </div>
        </div>
        <svg className="lcard-wave" viewBox="0 0 400 28" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,18 Q180,32 400,2 L400,28 L0,28 Z" fill="#ffffff" />
        </svg>
      </div>

      {/* Middle 8-stamp grid + Free Service reward */}
      <div className="lcard-mid">
        <div className="lcard-heading" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <StarIcon width={18} height={18} style={{ color: "var(--accent)" }} />
            <h2>VIP Loyalty Card</h2>
          </div>
          <span className="lcard-count-badge">{filledLabel}</span>
        </div>

        <div className="lcard-row">
          <div className="stamps-grid stamps-grid-8">
            {Array.from({ length: TOTAL_STAMPS }, (_, i) => {
              const fill = Math.min(2, Math.max(0, halves - 2 * i));
              const state = fill === 2 ? "full" : fill === 1 ? "half" : "empty";
              return (
                <div key={i} className={`stamp ${state}`} aria-label={`Stamp ${i + 1}: ${state}`}>
                  <ScissorsIcon width={18} height={18} />
                  {state === "full" && (
                    <span className="stamp-badge" aria-hidden="true">
                      <CheckIcon width={10} height={10} />
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="stamp-sep stamp-sep-tall" aria-hidden="true" />

          <div className="gift-wrap">
            <div className={`gift-circle ${isFreeReady ? "ready" : ""}`} aria-label="Free Service reward">
              <GiftCrownIcon width={24} height={24} />
            </div>
            <span className="gift-label">Free Service</span>
          </div>
        </div>

        <div className="lcard-pill">
          <CalendarIcon width={18} height={18} style={{ color: "var(--accent)" }} />
          <span>
            {isFreeReady ? (
              <strong>Your next service is free!</strong>
            ) : (
              <>
                <strong>{left}</strong> more {left === 1 ? "stamp" : "stamps"} to earn a{" "}
                <strong>Free Service!</strong>
              </>
            )}
          </span>
        </div>
      </div>

      {/* Matte black curved footer */}
      <div className="lcard-bot">
        <svg className="lcard-bot-wave" viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,0 L400,0 L400,6 Q200,22 0,6 Z" fill="#ffffff" />
        </svg>
        <div className="lcard-bot-line">
          <span />
          <ScissorsIcon width={16} height={16} style={{ color: "var(--accent)" }} />
          <span />
        </div>
        <div className="lcard-bot-name">{salonName}</div>
      </div>
    </section>
  );
}
