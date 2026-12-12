/**
 * Generates a POPIA-compliant member number from:
 * - Salon initials (FL), skipping leading "The" when multi-word
 * - Last 4 digits of the client's phone number
 * - User-chosen special suffix (2–6 alphanumeric chars)
 */
export function getSalonInitials(salonName: string): string {
  const words = salonName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words[0] && /^[A-Z0-9]{2,3}$/.test(words[0])) {
    return words[0];
  }
  const filtered = words.length > 1 && words[0].toLowerCase() === "the" ? words.slice(1) : words;
  const initials = filtered
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("")
    .replace(/[^A-Z0-9]/g, "");
  return initials || "FL";
}

export function normalizeMemberNumber(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

export function buildMemberNumber(salonName: string, phoneDigits: string, customSuffix: string): string {
  const prefix = getSalonInitials(salonName);
  const last4 = phoneDigits.slice(-4).padStart(4, "0");
  const suffix = customSuffix.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return `${prefix}-${last4}-${suffix}`;
}
