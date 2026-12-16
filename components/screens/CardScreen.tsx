import AppShell from "@/components/AppShell";
import LoyaltyCard from "@/components/LoyaltyCard";
import ReviewPrompt from "@/components/ReviewPrompt";
import type { CardViewData, SalonInfo } from "@/lib/types";

interface CardScreenProps {
  salon: SalonInfo;
  card: CardViewData;
}

export default function CardScreen({ salon, card }: CardScreenProps) {
  return (
    <AppShell
      salonName={salon.name}
      tagline={salon.tagline}
      salonSlug={salon.slug}
      logoUrl={salon.logoUrl}
      activeTab="loyalty"
      cardToken={card.token}
    >
      <LoyaltyCard
        clientName={card.clientName}
        halves={card.halves}
        salonName={salon.name}
        memberNumber={card.memberNumber}
      />

      <ReviewPrompt token={card.token} pendingReview={card.pendingReview} />

      {card.history.length > 0 && (
        <div className="box">
          <h3>History</h3>
          <div className="hist-list">
            {card.history.map((item) => (
              <div key={item.id} className="hist-item">
                <strong>{item.description}</strong>
                <span>{item.dateLabel}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  );
}
