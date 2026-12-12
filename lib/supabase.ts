import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let cachedDb: SupabaseClient | null = null;

/** Error thrown when required server environment variables are missing. */
export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

/** Lazily initialize and return the server-side Supabase client. */
export function getDb(): SupabaseClient {
  if (cachedDb) return cachedDb;
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    throw new ConfigError("Database is not configured (missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY).");
  }
  cachedDb = createClient(url, key, { auth: { persistSession: false } });
  return cachedDb;
}

export const salon = () => ({
  name: process.env.SALON_NAME || process.env.NEXT_PUBLIC_SALON_NAME || "FL Hair & Beauty Salon",
  tagline: process.env.SALON_TAGLINE || "Hair • Beauty • Grooming",
});

export const normPhone = (raw: string) => {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("0")) d = "27" + d.slice(1);
  return d;
};
