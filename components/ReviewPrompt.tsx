"use client";

import { useState } from "react";
import { submitReview } from "@/lib/client-api";
import type { PendingReview } from "@/lib/types";

interface ReviewPromptProps {
  token: string;
  pendingReview: PendingReview | null;
}

export default function ReviewPrompt({ token, pendingReview }: ReviewPromptProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");

  if (!pendingReview) return null;

  if (done) {
    return (
      <div className="ok" role="status">
        Thank you for reviewing your {pendingReview.serviceName}!
      </div>
    );
  }

  async function handleSubmit() {
    if (!pendingReview) return;
    setBusy(true);
    setErr("");
    try {
      const res = await submitReview({
        token,
        stampId: pendingReview.stampId,
        rating,
        comment,
      });
      if (res.ok) {
        setDone(true);
      } else {
        setErr(res.error || "Could not submit review.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="box" role="region" aria-label="Style review">
      <h3>Please write a review on your style</h3>
      <p className="box-sub">How was your {pendingReview.serviceName}?</p>

      <div className="dept-pills" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={`dept-pill ${rating >= star ? "active" : ""}`}
            onClick={() => setRating(star)}
          >
            {star} ★
          </button>
        ))}
      </div>

      <textarea
        rows={2}
        placeholder="Share what you loved about your style (optional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />

      {err && (
        <div className="err" role="alert">
          {err}
        </div>
      )}

      <button type="button" className="btn" disabled={busy} onClick={handleSubmit}>
        {busy ? "Sending…" : "Submit Review"}
      </button>
    </div>
  );
}
