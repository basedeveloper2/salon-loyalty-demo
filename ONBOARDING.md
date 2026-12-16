# Developer & Model Onboarding Guide — Multi-Tenant Salon Loyalty SaaS

Welcome to the codebase. This guide gives any engineer or AI model everything needed to understand the system architecture, what each onboarding & runtime flow touches, and how to extend or deploy the platform.

---

## 1. High-Level Architecture (Way B Multi-Tenant SaaS)
- **Stack**: Next.js `16.5.1` (App Router, Turbopack), React `18.3.1`, TypeScript `5` (`strict: true`), `@supabase/supabase-js` (`^2.45.0`), `qrcode`.
- **Single Codebase, Single Database**:
  - All salons share **one** Next.js deployment and **one** PostgreSQL database.
  - Every tenant-owned table (`services`, `clients`, `consents`, `stamps`, `reviews`) is isolated by `salon_id` referencing `salons(id)`.
  - **Local Mode vs. Supabase Mode**: If `SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is missing in `.env.local`, [lib/store.ts](lib/store.ts) automatically uses a local JSON file (`.local-db.json`) seeded with `fl-hair-and-beauty` and its 118 services. When Supabase env vars are present, it queries Supabase Postgres and calls the `stamp_client` RPC.

---

## 2. How Tenant Resolution & Salon Onboarding Work

### A. Tenant Resolution (`resolveSalon` in [lib/store.ts](lib/store.ts))
Every entry page and API route resolves the active salon in this order:
1. **Query parameter `?salon=<slug>`** (e.g. `/?salon=fl-hair-and-beauty` or `/staff?salon=sharp-cuts`).
2. **Request `host` header** matched against `salons.domain` (for custom domains/subdomains).
3. **Default fallback**: `DEFAULT_SALON_SLUG` env var or `'fl-hair-and-beauty'`.

### B. What Onboarding a New Salon Touches
When you onboard a new barbershop or salon (via `POST /api/salons` with `SUPER_ADMIN_PIN`, or by inserting into `salons` in Supabase):
1. **`salons` table**: Creates a row with `slug`, `name`, `tagline`, `logo_url`, `accent_color`, `staff_pin`, `admin_pin`, optional `domain`, and optional per-salon Meta WhatsApp keys (`wa_token`, `wa_phone_id`, `wa_template`).
2. **`services` table**: Seeds starter services scoped to the new `salon.id` (the salon owner can then edit/add/hide services in **Admin → Prices**).
3. **Client URLs & Counter QR**: The salon's Counter QR on `/staff` automatically encodes `https://<app-url>/?salon=<slug>`, and all `localStorage` session keys are scoped per salon (`bl_card_token_<slug>`).
4. **No new GitHub repo, Vercel project, or Supabase database is required.**

---

## 3. Codebase Map (What Lives Where)

| Layer | File | Responsibility |
|---|---|---|
| **Database Schema** | [supabase/schema.sql](supabase/schema.sql) | Tables (`salons`, `services`, `clients`, `consents`, `stamps`, `reviews`), RLS, default seed, and atomic `stamp_client` RPC. |
| **Data & Store** | [lib/store.ts](lib/store.ts) | Unified data access (`resolveSalon`, `createOrCompleteClient`, `stampClientByPhone`, `searchClients`, `getDepartmentAnalytics`, `submitClientReview`, etc.) with local JSON fallback. |
| **Supabase Client** | [lib/supabase.ts](lib/supabase.ts) | Lazy `getDb()` singleton + `ConfigError` + `normPhone()` (`0...` → `27...`). |
| **Catalog Seed** | [lib/default-services.ts](lib/default-services.ts) | 118-item starter catalog across 11 departments for FL Hair & Beauty Salon. |
| **Types & View Models** | [lib/types.ts](lib/types.ts) | Pure UI contracts (`SalonInfo`, `CardViewData`, `ServiceItem`, `StaffClientItem`, `AnalyticsData`, `PendingReview`). |
| **Mappers & Helpers** | [lib/card-mapper.ts](lib/card-mapper.ts), [lib/member-number.ts](lib/member-number.ts), [lib/whatsapp.ts](lib/whatsapp.ts) | Maps DB records to `CardViewData`; builds/normalizes `FL-XXXX-XX` Member Numbers; wraps Meta Graph API `v20.0`. |
| **Client API Adapter** | [lib/client-api.ts](lib/client-api.ts) | Typed `fetch` wrappers used by client screens. |
| **Pages (Routes)** | [app/page.tsx](app/page.tsx), [app/card/[token]/page.tsx](app/card/[token]/page.tsx), [app/profile/page.tsx](app/profile/page.tsx), [app/staff/page.tsx](app/staff/page.tsx) | Server components that resolve the tenant/card and pass props to pure screen components. |
| **Screens (UI)** | [components/screens/JoinScreen.tsx](components/screens/JoinScreen.tsx), [components/screens/CardScreen.tsx](components/screens/CardScreen.tsx), [components/screens/ProfileScreen.tsx](components/screens/ProfileScreen.tsx), [components/screens/StaffScreen.tsx](components/screens/StaffScreen.tsx) | Presentational UI for Home/Join/Walk-in Claim, Loyalty Card, Member Profile, and Staff/Admin Portal. |
| **Shared UI** | [components/AppShell.tsx](components/AppShell.tsx), [components/LoyaltyCard.tsx](components/LoyaltyCard.tsx), [components/ReviewPrompt.tsx](components/ReviewPrompt.tsx), [components/InstallPrompt.tsx](components/InstallPrompt.tsx), [components/QrCode.tsx](components/QrCode.tsx) | Layout shell, 8-stamp VIP card, post-visit review widget, PWA install prompt, and QR generator. |
| **API Endpoints** | [app/api/join/route.ts](app/api/join/route.ts), [app/api/login/route.ts](app/api/login/route.ts), [app/api/card/route.ts](app/api/card/route.ts), [app/api/review/route.ts](app/api/review/route.ts), [app/api/admin/route.ts](app/api/admin/route.ts), [app/api/salons/route.ts](app/api/salons/route.ts), [app/api/whatsapp/route.ts](app/api/whatsapp/route.ts) | Backend handlers for onboarding, login, card updates, reviews, staff/admin actions, tenant creation, and Meta webhooks. |

---

## 4. Key Runtime Workflows (Step-by-Step)

### A. Walk-In Phone-Only Stamp → Finish Profile at Home
1. **At the Salon (`/staff` → `Stamp`)**:
   - Staff enter a new client's phone number + pick a service (or **Other** custom style & price).
   - `stamp_client` RPC (or `stampClientByPhone` in local mode) sees no existing `(salon_id, phone)`, creates a provisional row (`name = 'Guest'`, `profile_completed = false`, `member_number = 'TMP-...'`), and awards their 1st stamp (`halves = 2`).
2. **At Home (`/` → `I Have a Card` or `Get a Loyalty Card`)**:
   - Client enters their **phone number** (`POST /api/login` → `findClientByIdentifier`).
   - `JoinScreen` detects `!activeCard.profileCompleted` and displays **Finish Your Profile** (Name, Birthday Day & Month, Special Code, Terms).
   - Submitting calls `POST /api/join` (`createOrCompleteClient` with `existingProvisionalId`), updating their row to `profile_completed = true` while preserving all existing stamps.

### B. 8-Stamp Loyalty & Average-Value Free Service
- Stamps are stored in **halves** (`2` = 1 full stamp, `16` = 8 full stamps).
- Each paid `'cut'` stamp snapshots `service_id`, `service_name`, `department`, `price`, and `card_cycle`.
- At `halves >= 16`, Staff/Admin see **🎁 Free Service Ready (Up to R<avg>)**, calculated as `ROUND(AVG(price))` over `'cut'` stamps in the current `card_cycle`.
- Redeeming resets `halves = 0` and increments `card_cycle` so the next 8-stamp cycle starts fresh.

### C. Referrals (`?ref=<code>`)
- `JoinScreen` saves `?ref=<code>` in `localStorage` (`bl_ref_code`) so refreshes don't drop it.
- Referred friends start with `halves = 1` (`½` stamp) and `first_cut_done = false`.
- When staff stamp the friend's **first paid visit**, `stamp_client` atomically credits the referrer `+1` half (`½` stamp, capped at `16`).

### D. Post-Visit Reviews
- Whenever a client's latest `'cut'` stamp has no matching row in `reviews`, `ReviewPrompt` appears on `/` and `/card/[token]`.
- Submitting via `POST /api/review` stores the 1–5 star rating and comment, which immediately surfaces under **Admin → Stats → Client Reviews (For Website)**.

### E. Role Separation & Security
- **Staff (`STAFF_PIN`, default `1234`)**: `Clients`, `Stamp` (including **Other** custom style), `Counter QR`.
- **Admin (`ADMIN_PIN`, default `4321`)**: All Staff tabs + `Prices` (CRUD), `Stats` (department revenue & reviews), `Message` (WhatsApp broadcasts).
- **Super Admin (`SUPER_ADMIN_PIN`, default `9999` in dev)**: `POST /api/salons` (`list` / `create` tenants).
- Failed PIN attempts are rate-limited (5 failures → 5-minute `429` lockout per `salon_id + IP`).

---

## 5. Local Development & Verification Commands
Working directory: `FL-hair-and-beauty-salon`

```powershell
# On Windows if node/npm aren't in PATH:
$env:Path = "C:\Program Files\nodejs;" + $env:Path

npm.cmd install
npm.cmd test          # Unit tests (node --test tests/*.test.ts)
npm.cmd run typecheck # TypeScript strict check (tsc --noEmit)
npm.cmd run build     # Next.js production build
npm.cmd run dev       # Start dev server at http://localhost:3000
```

## 6. Production Deployment Checklist (Vercel Pro + Supabase Pro)
1. Run [supabase/schema.sql](supabase/schema.sql) in your Supabase Pro SQL Editor.
2. Configure environment variables in Vercel:
   - `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `APP_URL` (live `https://...` URL, no trailing slash)
   - `SUPER_ADMIN_PIN` (strong secret for creating new salons via `/api/salons`)
   - `STAFF_PIN`, `ADMIN_PIN` (fallback defaults for the default salon)
   - Optional Meta WhatsApp vars: `WA_TOKEN`, `WA_PHONE_ID`, `WA_VERIFY_TOKEN`, `WA_APP_SECRET`, `WA_TEMPLATE`, `WA_TEMPLATE_LANG`
3. Verify `/` (client flow) and `/staff` (staff `1234` / admin `4321`) on the live deployment.
