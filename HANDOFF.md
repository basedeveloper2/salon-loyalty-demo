# Barber Loyalty — Project Handoff & Architecture Guide

This document captures the current state, architecture, completed work, and next steps for **Barber Loyalty** so any engineer or AI model can pick up seamlessly.

---

## 1. End Goal
Build a low-cost, production-ready, POPIA-compliant digital loyalty card web app for **The Barber Lounge** (and potentially multi-salon SaaS later):
- **Zero-cost card updates**: Clients open a dynamic web link (`/card/<token>`) or their saved homepage (`/`). No Apple/Google Wallet passes and no paid per-stamp SMS/WhatsApp messages.
- **8-stamp loyalty card**: Stamps are stored in **halves** (`16` halves = `8` full stamps before a **Free Cut**).
- **Referral engine**: Clients share a permanent invite link (`/?ref=<code>`) via WhatsApp (`wa.me`) or copy-link. Friends get a `½` welcome stamp on sign-up; the referrer earns `+½` stamp automatically when the friend completes their **first haircut** (confirmed by staff).
- **POPIA compliance**: No national ID numbers are collected. Clients get a shop-prefixed **Member Number** (`<Shop Initials>-<Last 4 Phone Digits>-<User Special Code>`, e.g. `BL-5678-07`) and provide **Birthday (Day & Month only, no year)**.

---

## 2. Tech Stack & Environment
- **Framework**: Next.js `16.5.1` (App Router, Turbopack), React `18.3.1`, TypeScript `5` (`strict: true`)
- **Database / Storage**:
  - **Local Testing Mode (active by default when Supabase env vars are unset)**: File-backed JSON store at `barber-loyalty/.local-db.json` via [lib/store.ts](lib/store.ts).
  - **Production Mode**: Supabase Postgres ([supabase/schema.sql](supabase/schema.sql)) via `@supabase/supabase-js` (`^2.45.0`).
- **Messaging**: Meta WhatsApp Cloud API (`v20.0`) via [lib/whatsapp.ts](lib/whatsapp.ts).
- **Audit Status**: `npm audit` = **0 vulnerabilities** (`next` upgraded from `14.2.15` to `^16.5.1`).

---

## 3. What Has Been Built & Fixed So Far

### Architecture (UI Decoupled from DB/Integrations)
- **View Models**: [lib/types.ts](lib/types.ts) defines pure UI interfaces (`SalonInfo`, `CardViewData`, `StampEntry`, `StaffStats`, `ActionResult`, `JoinRequest`, `LoginRequest`, `JoinResponse`, `ProfileUpdateRequest`).
- **Client API Adapter**: [lib/client-api.ts](lib/client-api.ts) centralizes `fetch` calls (`submitJoin`, `submitLoginByMemberNumber`, `fetchCardByToken`, `updateProfile`, `fetchStaffStats`, `submitStaffStamp`, `submitStaffBroadcast`).
- **Data Store & Mapper**:
  - [lib/store.ts](lib/store.ts): Unified data layer with automatic local JSON fallback (`isLocalMode()`) when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are missing.
  - [lib/supabase.ts](lib/supabase.ts): Lazy `getDb()` initialization + `ConfigError`, `salon()`, and `normPhone()` (normalizes `0...` → `27...`).
  - [lib/card-mapper.ts](lib/card-mapper.ts): Maps `ClientRecord` + `StampRecord[]` → `CardViewData`.
  - [lib/member-number.ts](lib/member-number.ts): Generates and normalizes POPIA-safe member numbers (`BL-5678-07`).

### Screens & Routes
- **Shared Shell & Card**:
  - [components/AppShell.tsx](components/AppShell.tsx) & [components/Icons.tsx](components/Icons.tsx): Diagonal-striped light-silver background, watermark scissors, top menu/notification popovers, crowned barber pole lockup, and floating bottom pill navigation (`Home`, `Loyalty`, `Profile` / `Staff`).
  - [components/LoyaltyCard.tsx](components/LoyaltyCard.tsx): 8-stamp (4×2) card with full (navy + checkmark), half (bottom-half fill), and empty scissor stamps, glowing crowned **Free Cut** badge, and dynamic remaining-stamps pill.
- **Pages**:
  - `/` ([app/page.tsx](app/page.tsx) → [components/screens/JoinScreen.tsx](components/screens/JoinScreen.tsx)):
    - If logged in (`bl_card_token` in `localStorage`), displays the client's live `LoyaltyCard` directly on the homepage.
    - If not logged in, offers **Get a Loyalty Card** (First name, Phone, Birthday Day+Month without year, user-chosen 2–6 char special ending with live `BL-XXXX-XX` preview, Terms & WhatsApp checkboxes) and **I Have a Card** (login by Member Number).
  - `/card/[token]` ([app/card/[token]/page.tsx](app/card/[token]/page.tsx) → [components/screens/CardScreen.tsx](components/screens/CardScreen.tsx)): Clean Loyalty Card view; only renders History when `history.length > 0`.
  - `/card/[token]?tab=profile` & `/profile` ([components/screens/ProfileScreen.tsx](components/screens/ProfileScreen.tsx), [app/profile/page.tsx](app/profile/page.tsx)): Edit display name, view Member Number / Phone / Birthday / Stamps (`X / 8`) / Referrals, copy or WhatsApp-share invite link, toggle WhatsApp offers, and log out.
  - `/staff` ([app/staff/page.tsx](app/staff/page.tsx) → [components/screens/StaffScreen.tsx](components/screens/StaffScreen.tsx)): PIN-protected dashboard (default local PIN: `1234`), stats tiles, cut confirmation (`+1` stamp or Free Cut redemption at `8` stamps + automatic `½` stamp referral credit), and WhatsApp broadcast.

### API Routes
- `POST /api/join` ([app/api/join/route.ts](app/api/join/route.ts)): Validates inputs, generates Member Number, creates client/consent/welcome stamp.
- `POST /api/login` ([app/api/login/route.ts](app/api/login/route.ts)): Looks up client by normalized Member Number.
- `GET /api/card` & `PATCH /api/card` ([app/api/card/route.ts](app/api/card/route.ts)): Fetches card data by token; updates display name and WhatsApp opt-in.
- `POST /api/admin` ([app/api/admin/route.ts](app/api/admin/route.ts)): SHA-256 + `timingSafeEqual` PIN check, `stats`, `stamp`, and `broadcast`.
- `GET /api/whatsapp` & `POST /api/whatsapp` ([app/api/whatsapp/route.ts](app/api/whatsapp/route.ts)): Meta webhook verification + `STOP`/`START` opt-in handling (supports `X-Hub-Signature-256` when `WA_APP_SECRET` is set).

---

## 4. How to Run & Verify Locally
Working directory: `C:\Users\20257\Downloads\barber-loyalty\barber-loyalty`

```powershell
# If node/npm are not in the shell PATH yet:
$env:Path = "C:\Program Files\nodejs;" + $env:Path

npm.cmd install
npm.cmd run typecheck
npm.cmd run build
npm.cmd run dev
```
- **Local URLs**: `http://localhost:3000` (Client) and `http://localhost:3000/staff` (Staff, default local PIN `1234`).
- **Checks**: `npm run typecheck` (`tsc --noEmit`) and `npm run build` (`next build`) both pass cleanly.

---

## 5. High-Priority Next Steps (Roadmap to Production)
1. **Real Database & Atomic Transactions**:
   - Connect Supabase (run [supabase/schema.sql](supabase/schema.sql) and populate `.env.local` from [.env.example](.env.example)) or swap local fallback in [lib/store.ts](lib/store.ts) to local SQLite/Postgres.
   - Move `stampClientByPhone` into a single atomic SQL transaction / Postgres RPC so daily check, `halves` update, `stamps` insert, and referral credit never drift.
2. **Persist Referral Code (`?ref=`) Across Navigation**:
   - Save `?ref=<code>` to `localStorage` on first visit in `JoinScreen.tsx` so referrals aren't lost if a friend refreshes or navigates away before signing up.
3. **Security & Auth Hardening**:
   - Add WhatsApp/SMS OTP verification before issuing or reopening a card.
   - Replace per-request `STAFF_PIN` body auth with an `HttpOnly` session cookie + brute-force rate limiting on `/api/admin`.
   - Set `WA_APP_SECRET` in production to enforce Meta webhook signature checks.
4. **Shop Counter & UX Enhancements**:
   - Generate QR codes on `/card/[token]` (for fast staff scanning) and a printable counter QR code for `APP_URL`.
   - Add a searchable client list on `/staff` (by name, phone, or Member Number).
   - Add a `manifest.json` for "Add to Home Screen" (PWA) support.
5. **Testing & Maintenance**:
   - Add automated unit/E2E tests (e.g., Vitest + Playwright) for join, login, stamp, free-cut redemption, and referral flows.
   - Upgrade `react` and `react-dom` to `19` (Next.js 16 warns React 18 support will be removed in Next.js 17).
