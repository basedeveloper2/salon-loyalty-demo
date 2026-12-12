"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallPrompt({ salonName }: { salonName: string }) {
  const [visible, setVisible] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isStandalone) return;

    try {
      if (localStorage.getItem("bl_install_dismissed") === "1") return;
    } catch {
      // Ignore storage errors
    }

    setVisible(true);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem("bl_install_dismissed", "1");
    } catch {
      // Ignore
    }
  }

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setVisible(false);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowSteps((v) => !v);
  }

  return (
    <aside className="install-widget" aria-label="Add app to home screen">
      <div className="install-row">
        <img
          src="/logo-icon.svg"
          alt={`${salonName} app icon`}
          width={44}
          height={44}
          className="install-icon"
        />
        <div className="install-copy">
          <strong>Add to Home Screen</strong>
          <span>Save {salonName} for 1-tap access</span>
        </div>
        <button type="button" className="btn install-btn" onClick={handleInstall}>
          {deferredPrompt ? "Install" : showSteps ? "Hide" : "Add"}
        </button>
        <button
          type="button"
          className="install-close"
          aria-label="Dismiss install prompt"
          onClick={dismiss}
        >
          ×
        </button>
      </div>
      {showSteps && !deferredPrompt && (
        <p className="install-steps">
          <strong>iPhone:</strong> tap Share ↑ then <em>Add to Home Screen</em>.{" "}
          <strong>Android / Chrome:</strong> tap menu ⋮ then <em>Add to Home screen</em>.
        </p>
      )}
    </aside>
  );
}
