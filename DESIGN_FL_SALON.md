# FL Hair & Beauty Salon — Customization & Architecture Design

This document outlines the planned upgrades to customize the loyalty platform for **FL Hair & Beauty Salon** (multi-department: Hair, Nails, Barber, Beauty) based on the owner's confirmed requirements.

---

## 1. Confirmed Requirements
1. **Editable Service & Price List**: Admin can add, edit, price-update, and disable services across departments without developer help.
2. **Average-Value Free Service (Anti-Abuse)**: When a client reaches **8 stamps** (`16` halves), their free service allowance equals the **average price** of the paid visits on their current card. If they choose a more expensive service, they receive that allowance off and pay the difference.
3. **Department Performance Analytics**: Admin-only view showing visits and revenue per department (`Hair`, `Nails`, `Barber`, `Beauty`) and top services.
4. **Custom Logo & Salon Wording**: Replace barber-only wording (`Free Cut`) with salon-wide wording (`Free Service`) and integrate FL Hair & Beauty Salon's logo & brand colors once provided.
5. **Role Access**:
   - **Staff (`STAFF_PIN`, single shared PIN)**: View clients, select service & stamp visits, view Counter QR.
   - **Admin (`ADMIN_PIN`)**: Everything Staff can do **plus** edit services/prices, view department analytics, and send WhatsApp broadcasts.

---

## 2. Database Schema Changes (`supabase/schema.sql` & `lib/store.ts`)

### A. New `services` Table
Stores the editable service catalog grouped by department:
- `id`: `uuid primary key default gen_random_uuid()`
- `department`: `text not null` (e.g. `'Hair'`, `'Nails'`, `'Barber'`, `'Beauty'`)
- `name`: `text not null` (e.g. `'Gel Overlay'`, `'Haircut & Fade'`)
- `price`: `int not null check (price >= 0)` (stored in whole ZAR, e.g. `250`)
- `active`: `boolean not null default true`
- `sort_order`: `int not null default 0`
- `created_at`: `timestamptz not null default now()`

### B. Extend `clients` & `stamps` for Card Cycles & Service Tracking
- **`clients`**:
  - Add `card_cycle int not null default 1` — increments each time a client redeems a Free Service so the next 8-stamp average is calculated **only** from the new card's visits.
- **`stamps`**:
  - Add `service_id uuid references services(id)` (nullable for welcome/referral/free rows)
  - Add `service_name text`
  - Add `department text`
  - Add `price int` (snapshot of service price at the time of the visit, so future price edits don't alter past history or analytics)
  - Add `card_cycle int not null default 1`

### C. Updated `stamp_client` Postgres RPC
- Accepts `(p_phone text, p_day_start timestamptz, p_service_id uuid default null)`.
- Looks up `service_name`, `department`, and `price` from `services` server-side when `p_service_id` is provided.
- On **normal stamp** (`halves < 16`):
  - Adds `+2` halves, inserts `'cut'` stamp with `service_id`, `service_name`, `department`, `price`, and `client.card_cycle`.
  - Credits referrer `+1` half on `first_cut_done = false`.
- On **Free Service redemption** (`halves >= 16`):
  - Computes `v_avg_price := coalesce(round(avg(price)), 0)` from `stamps` where `client_id = v_client.id and kind = 'cut' and card_cycle = v_client.card_cycle and price is not null`.
  - Resets `halves = 0` and increments `card_cycle = v_client.card_cycle + 1`.
  - Logs `'free'` stamp with `note = 'Free service redeemed (up to R' || v_avg_price || ')'`.

---

## 3. API Changes
- **`POST /api/admin`** (extends existing role-gated endpoint):
  - `action: "services"` (Staff + Admin): returns active services grouped by department.
  - `action: "save_service"` / `"toggle_service"` (**Admin only**): creates/updates/archives services in the editable price list.
  - `action: "stamp"` (Staff + Admin): requires `serviceId` for paid visits (unless redeeming a Free Service), snapshots price/department/service into `stamps`.
  - `action: "clients"` (Staff + Admin): includes `freeAllowance` (average price on current `card_cycle`) for clients with `halves >= 16`.
  - `action: "analytics"` (**Admin only**): accepts `range` (`"7d" | "30d" | "all"`), returns visits & total ZAR revenue grouped by `department` plus top 5 services.

---

## 4. UI / UX Changes

### A. Client Experience
- **`LoyaltyCard.tsx`**:
  - Reward label: **`Free Service`** (instead of `Free Cut`).
  - Status pill: **`X more stamps to earn a Free Service!`** / **`Your next service is free!`**
  - History (`CardScreen.tsx`): Displays service & department per visit (e.g., `Gel Overlay · Nails`).
- **Branding**:
  - Integrate FL Hair & Beauty Salon's logo into `AppShell.tsx`, `app/icon.svg`, and `public/logo-icon.svg`, and apply any requested brand colors in `app/globals.css`.

### B. Staff Portal (`/staff` — `STAFF_PIN`)
- **3 Tabs**: `Clients` | `Stamp` | `Counter QR`
- **Service Picker on Stamp**:
  - Tapping **Stamp** on a client (or using the `Stamp` tab) lets staff tap **Department** → **Service (with price)** in 2 quick taps before confirming.
- **Free Service Banner & Badge**:
  - Highlights clients at `8/8` stamps with their exact allowance:
    `🎁 Next Service Free (Up to R180 avg)` and **`Redeem Free Service`** button.

### C. Admin Portal (`/staff` — `ADMIN_PIN`)
- **6 Tabs**: `Clients` | `Stamp` | `Services` | `Analytics` | `Message` | `Counter QR`
- **`Services` Tab (Editable Price List)**:
  - Add new service (Department, Name, Price in R).
  - Edit price/name inline or toggle Active/Hidden.
- **`Analytics` Tab (Shop Performance)**:
  - Filter by `7 Days` / `30 Days` / `All Time`.
  - Department breakdown cards (`Hair`, `Nails`, `Barber`, `Beauty`) showing **Visits**, **Total Revenue (R)**, and **% share**.
  - Top Services ranking by visit count and revenue.

---

## 5. Implementation Sequence (Once Price List & Logo Arrive)
1. Update `supabase/schema.sql`, `lib/types.ts`, and `lib/store.ts` (including local JSON fallback for testing).
2. Add `services`, `save_service`, `analytics`, and `serviceId`-aware `stamp` actions to `app/api/admin/route.ts` and `lib/client-api.ts`.
3. Seed the owner's initial price list into `services` (SQL + local fallback).
4. Update `LoyaltyCard.tsx`, `AppShell.tsx`, and `StaffScreen.tsx` (Service Picker, `Services` CRUD tab, `Analytics` tab, and FL logo/colors).
5. Run `npm test`, `npm run typecheck`, `npm run build`, and verify end-to-end.
