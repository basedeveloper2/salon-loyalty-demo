"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

interface QrCodeProps {
  value: string;
  size?: number;
  label?: string;
}

export default function QrCode({ value, size = 180, label = "QR Code" }: QrCodeProps) {
  const [src, setSrc] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size,
      margin: 1,
      color: { dark: "#111a2e", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setSrc(url);
      })
      .catch(() => {
        if (active) setSrc("");
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!src) return null;

  return (
    <div style={{ display: "flex", justifyContent: "center", margin: "12px 0" }}>
      <img
        src={src}
        alt={label}
        width={size}
        height={size}
        style={{
          borderRadius: 16,
          padding: 8,
          background: "#fff",
          border: "1.5px solid var(--line)",
        }}
      />
    </div>
  );
}
