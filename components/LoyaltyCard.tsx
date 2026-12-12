import { CalendarIcon, CheckIcon, GiftCrownIcon, ScissorsIcon, StarIcon, UserIcon } from "./Icons";

interface LoyaltyCardProps {
  clientName: string;
  halves: number;
  salonName?: string;
}

const TOTAL_STAMPS = 8;
const TOTAL_HALVES = TOTAL_STAMPS * 2;

export default function LoyaltyCard({
  clientName,
  halves,
  salonName = "FL Hair & Beauty Salon",
}: LoyaltyCardProps) {
  const left = Math.max(0, TOTAL_HALVES - halves) / 2;
  const isFreeReady = halves >= TOTAL_HALVES;

  return (
    <section className="lcard" aria-label="Loyalty Card">
      {/* Dark navy curved header with diagonal stripes */}
      <div className="lcard-top">
        <div className="lcard-top-inner">
          <div className="lcard-avatar">
            <UserIcon width={28} height={28} />
          </div>
          <div className="lcard-vdiv" aria-hidden="true" />
          <div className="lcard-client">
            <small>Client Name</small>
            <strong>{clientName}</strong>
          </div>
        </div>
        <svg className="lcard-wave" viewBox="0 0 400 28" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,18 Q180,32 400,2 L400,28 L0,28 Z" fill="#ffffff" />
        </svg>
      </div>

      {/* Middle 8-stamp grid + Free Cut reward */}
      <div className="lcard-mid">
        <div className="lcard-heading">
          <StarIcon width={18} height={18} />
          <h2>Loyalty Card</h2>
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
          <CalendarIcon width={18} height={18} />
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

      {/* Dark navy curved footer */}
      <div className="lcard-bot">
        <svg className="lcard-bot-wave" viewBox="0 0 400 18" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0,0 L400,0 L400,6 Q200,22 0,6 Z" fill="#ffffff" />
        </svg>
        <div className="lcard-bot-line">
          <span />
          <ScissorsIcon width={16} height={16} />
          <span />
        </div>
        <div className="lcard-bot-name">{salonName}</div>
      </div>
    </section>
  );
}
