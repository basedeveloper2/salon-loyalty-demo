"use client";
import { useState } from "react";

export default function Copy({ text }: { text: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function handleCopy() {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatus("copied");
      } else {
        setStatus("failed");
      }
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2000);
  }

  return (
    <button type="button" className="btn" onClick={handleCopy}>
      {status === "copied" ? "Copied!" : status === "failed" ? "Copy failed" : "Copy invite link"}
    </button>
  );
}
