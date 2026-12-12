# Barber Loyalty (QR → stamp card → referrals → WhatsApp)

Next.js 14 (App Router, TypeScript) + Supabase (Postgres) + WhatsApp Cloud API (Meta). Design follows your mockup: navy/white, scissor stamps, gift "Free Cut" slot. No wallet passes.

## Run it
1. `npm install`
2. Supabase: create a project, run `supabase/schema.sql` in the SQL editor, copy the URL and **service role** key.
3. `cp .env.example .env.local` and fill it in (never commit it; the service key stays server-side).
4. `npm run dev` → http://localhost:3000. Staff screen: `/staff` (PIN from `STAFF_PIN`).
5. Put a QR code pointing at your `APP_URL` on the counter.

## Where everything lives
| File | What it does |
|---|---|
| `app/page.tsx` | QR landing: name, phone, two equal checkboxes (terms required, WhatsApp optional/unticked). Reads `?ref=` for invites. |
| `app/api/join/route.ts` | Creates the client, issues the card, writes the **consent record** (phone, time, exact wording, version, source, referrer). Referred friends get a welcome ½ stamp. Self-referral is ignored. Returning phone → reopens its card. |
| `app/card/[token]/page.tsx` | The card (full, half and empty stamps, "X more stamps"), invite link + WhatsApp share, history. The private `token` in the URL is the login for now. |
| `app/staff/page.tsx` | PIN-protected: dashboard tiles, confirm a cut, send WhatsApp message. |
| `app/api/admin/route.ts` | Server logic: `stats`, `stamp` (1 per client per day; 5 stamps then free cut; credits referrer's ½ stamp on friend's FIRST cut automatically), `broadcast` (opted-in only). |
| `app/api/whatsapp/route.ts` | Meta webhook: verification + inbound STOP/START handling, logged in `consents`. |
| `lib/whatsapp.ts` | Sends template messages and plain replies. |
| `lib/supabase.ts` | DB client, phone normalisation (default South Africa: `0…` → `27…`), salon name. |
| `supabase/schema.sql` | Tables: `clients`, `consents`, `stamps`. Stamps are stored in halves (2 = 1 stamp). |

## WhatsApp setup
1. Meta Business → WhatsApp → get `WA_TOKEN` (permanent) and `WA_PHONE_ID`.
2. Create a **marketing template** (e.g. `quiet_day_offer`) with one variable `{{1}}` in the body and the footer "Reply STOP to opt out". Wait for approval, then set `WA_TEMPLATE`.
3. Webhook: callback URL `https://YOUR-DOMAIN/api/whatsapp`, verify token = `WA_VERIFY_TOKEN`, subscribe to `messages`.
4. Marketing templates are billed per message by Meta. Factor this into pricing.

## Known gaps (next steps)
- **No OTP yet**: phone ownership isn't verified; anyone can claim a number. Add a WhatsApp/SMS code before issuing the card.
- **Single salon**: add a `salons` table and `salon_id` columns for multi-tenant SaaS, plus per-salon PINs/logins instead of one `STAFF_PIN`.
- No "message preferences" page or data deletion yet (STOP/START by WhatsApp works).
- The broadcast loop is sequential; use a queue for large lists.
- Deploy on Vercel; set the same env vars there.
