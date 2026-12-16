-- Run in Supabase SQL Editor.
-- Multi-tenant SaaS schema (Way B): 1 database shared across salons via salon_id.
-- Stamps are stored in HALVES (2 = 1 full stamp, 16 = 8 full stamps for a Free Service).

create extension if not exists pgcrypto;

create table if not exists salons (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  domain text unique,
  name text not null,
  tagline text not null default 'Hair • Beauty • Grooming',
  logo_url text not null default '/fl-logo.jpg',
  accent_color text not null default '#e8650a',
  staff_pin text not null default '1234',
  admin_pin text not null default '4321',
  wa_token text,
  wa_phone_id text,
  wa_template text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  department text not null,
  name text not null,
  price int not null check (price >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  token text unique not null default encode(gen_random_bytes(12), 'hex'), -- private card link
  code text unique not null default encode(gen_random_bytes(4), 'hex'),   -- public invite code
  member_number text not null,                                            -- POPIA-safe member number (e.g. FL-5678-07)
  phone text not null,                                                    -- digits only, e.g. 27712345678
  name text not null default 'Guest',
  birth_day int check (birth_day is null or birth_day between 1 and 31),
  birth_month int check (birth_month is null or birth_month between 1 and 12),
  profile_completed boolean not null default true,
  halves int not null default 0 check (halves >= 0),
  card_cycle int not null default 1,
  referred_by uuid references clients(id),
  first_cut_done boolean not null default false,
  wa_opt_in boolean not null default false,
  created_at timestamptz not null default now(),
  unique (salon_id, phone),
  unique (salon_id, member_number)
);

create table if not exists consents ( -- audit trail: who, when, exact wording seen
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  client_id uuid references clients(id) on delete cascade,
  phone text not null,
  terms_text text not null,
  wa_text text not null,
  wa_accepted boolean not null,
  wording_version text not null,
  source text not null,
  referrer_id uuid,
  event text not null default 'join', -- join | stop | resubscribe
  created_at timestamptz not null default now()
);

create table if not exists stamps (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  kind text not null check (kind in ('cut', 'referral', 'welcome', 'free')),
  halves int not null,
  note text,
  service_id uuid references services(id) on delete set null,
  service_name text,
  department text,
  price int,
  card_cycle int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  salon_id uuid not null references salons(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  stamp_id uuid unique not null references stamps(id) on delete cascade,
  service_name text,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_services_salon on services(salon_id, sort_order);
create index if not exists idx_clients_salon_phone on clients(salon_id, phone);
create index if not exists idx_clients_referred_by on clients(referred_by);
create index if not exists idx_stamps_client_created on stamps(client_id, created_at desc);
create index if not exists idx_stamps_salon_dept on stamps(salon_id, department, created_at desc);
create index if not exists idx_reviews_salon_created on reviews(salon_id, created_at desc);

alter table salons enable row level security;
alter table services enable row level security;
alter table clients enable row level security;
alter table consents enable row level security;
alter table stamps enable row level security;
alter table reviews enable row level security; -- no policies: only server (service role) touches data

-- Seed default tenant: FL Hair & Beauty Salon
insert into salons (slug, name, tagline, logo_url, accent_color, staff_pin, admin_pin)
values (
  'fl-hair-and-beauty',
  'FL Hair & Beauty Salon',
  'Hair • Beauty • Grooming',
  '/fl-logo.jpg',
  '#e8650a',
  '1234',
  '4321'
)
on conflict (slug) do nothing;

-- Seed FL Hair & Beauty Salon price list (editable anytime in Admin -> Prices)
insert into services (salon_id, department, name, price, sort_order)
select s.id, v.department, v.name, v.price, v.sort_order
from salons s
cross join (values
  ('Haircut', 'Men''s cut', 70, 1),
  ('Haircut', 'Ladies cut', 80, 2),
  ('Haircut', 'Children (+5 Yrs.)', 70, 3),
  ('Haircut', 'Children (-5 Yrs.)', 50, 4),
  ('Haircut', 'Cut & Dye (Black)', 150, 5),
  ('Haircut', 'Cut & Dye (Bleach)', 200, 6),
  ('Haircut', 'Cut & Dye (Other Colors)', 250, 7),
  ('Haircut', 'Cut & Dye (Maroon)', 250, 8),
  ('Haircut', 'Cut & Dye (Inecto)', 180, 9),
  ('Haircut', 'S-curl & Cut', 180, 10),
  ('Haircut', 'S-curl Only', 120, 11),
  ('Haircut', 'Chis cop (Machine)', 50, 12),
  ('Haircut', 'Chis cop (Razor)', 70, 13),
  ('Dreadlocks', 'Starting (R300–R450)', 300, 14),
  ('Dreadlocks', 'Wash, Twist & Style (R170–R300)', 170, 15),
  ('Dreadlocks', 'Twist only', 130, 16),
  ('Dreadlocks', 'Wash only', 70, 17),
  ('Dreadlocks', 'Styling only (R80–R150)', 80, 18),
  ('Dreadlocks', 'Treatment (R100–R150)', 100, 19),
  ('Dreadlocks', 'Dye (R70–R100)', 70, 20),
  ('Dreadlocks', 'Bleach', 100, 21),
  ('Dreadlocks', 'Extension', 450, 22),
  ('Dreadlocks', 'Crouching (R250–R400)', 250, 23),
  ('Dreadlocks', 'Crouching & Styling', 300, 24),
  ('Manicure', 'Gel overlay', 130, 25),
  ('Manicure', 'Full Tips (Stick-on) (R140–R180)', 140, 26),
  ('Manicure', 'Acrylic with Tips (R190–R300)', 190, 27),
  ('Manicure', 'Acrylic Overlay (R150–R170)', 150, 28),
  ('Manicure', 'Refill (R170–R200)', 170, 29),
  ('Manicure', 'Tips & Gel (R180–R200)', 180, 30),
  ('Manicure', 'Buff & Shine (R50–R100)', 50, 31),
  ('Pedicure', 'Gel', 130, 32),
  ('Pedicure', 'Tips', 140, 33),
  ('Pedicure', 'French Tips', 150, 34),
  ('Pedicure', 'Acrylic (R170–R200)', 170, 35),
  ('Pedicure', 'Foot Scrub', 250, 36),
  ('Pedicure', 'Foot Scrub with Gel', 300, 37),
  ('Lashes', 'Lashes', 0, 38),
  ('Lashes', 'Lashes Fill', 0, 39),
  ('Lashes', 'Lashes soak', 50, 40),
  ('Retail', 'Straight Hairpiece (R80–R150)', 80, 41),
  ('Retail', 'Curly Hairpiece (R80–R150)', 80, 42),
  ('Retail', 'Cuticle oil', 0, 43),
  ('Retail', 'Hand cream', 0, 44),
  ('Retail', 'Chapter 2000 (R80–R150)', 80, 45),
  ('Retail', 'Sedglo Hair food', 100, 46),
  ('Retail', 'Sedglo Dread Spray', 100, 47),
  ('Retail', 'Mercy Cream', 80, 48),
  ('Retail', 'FanBat -A', 100, 49),
  ('Retail', 'Joy Ointment', 80, 50),
  ('Retail', 'Hot water Hairpiece', 25, 51),
  ('Retail', 'Wigs', 0, 52),
  ('Retail', 'Closures', 0, 53),
  ('Adults Braids', 'Benny & Betty (R150–R180)', 150, 54),
  ('Adults Braids', 'Bonding', 300, 55),
  ('Adults Braids', 'Dry Perm', 200, 56),
  ('Adults Braids', 'Wet Perm', 250, 57),
  ('Adults Braids', 'Freehand Small lines', 180, 58),
  ('Adults Braids', 'Freehand Medium', 150, 59),
  ('Adults Braids', 'Fish Bone (R250–R350)', 250, 60),
  ('Adults Braids', 'Wig lines', 130, 61),
  ('Adults Braids', 'Straight back (R280–R320)', 280, 62),
  ('Adults Braids', 'Straight up (R350–R380)', 350, 63),
  ('Adults Braids', 'Straight up (Big lines) (R280–R320)', 280, 64),
  ('Adults Braids', 'Straight up (small lines)', 350, 65),
  ('Adults Braids', 'Tribal Braids (short) (R480–R550)', 480, 66),
  ('Adults Braids', 'Tribal Braids (long) (R580–R600)', 580, 67),
  ('Adults Braids', 'Normal Braids (R480–R600)', 480, 68),
  ('Adults Braids', 'Beaded Braids', 550, 69),
  ('Adults Braids', 'Knotless Braids (R550–R700)', 550, 70),
  ('Adults Braids', 'Pondo (Natural hair)', 200, 71),
  ('Adults Braids', 'Pondo (Relaxed hair) (R180–R220)', 180, 72),
  ('Adults Braids', 'Needle (R180–R250)', 180, 73),
  ('Adults Braids', 'Installation (R250–R350)', 250, 74),
  ('Adults Braids', 'Installation with Lines', 350, 75),
  ('Adults Braids', 'Sowing / Bonding (R300–R380)', 300, 76),
  ('Adults Braids', 'Razor Cut', 350, 77),
  ('Adults Braids', 'Dry curl', 200, 78),
  ('Adults Braids', 'Pick & Drop (R380–R450)', 380, 79),
  ('Adults Braids', 'Stitching (R250–R280)', 250, 80),
  ('Adults Braids', 'Pineapple / Popcorn', 200, 81),
  ('Adults Braids', 'Pineapple / Popcorn + Relaxer', 280, 82),
  ('Adults Braids', 'Soft Dread (singles in front)', 0, 83),
  ('Adults Braids', 'Soft Dread', 450, 84),
  ('Adults Braids', 'Pixie Cut', 0, 85),
  ('Adults Braids', 'Finger waves', 250, 86),
  ('Adults Braids', 'Big Braids (R350–R380)', 350, 87),
  ('Adults Braids', 'Fish Bones', 250, 88),
  ('Relaxers', 'Dark & Lovely', 180, 89),
  ('Relaxers', 'Restore', 120, 90),
  ('Relaxers', 'Revlon', 120, 91),
  ('Relaxers', 'Soft & Free', 100, 92),
  ('Relaxers', 'Easy waves', 100, 93),
  ('Other Combos', 'Blow out', 100, 94),
  ('Other Combos', 'Treatment (Dark & Lovely)', 150, 95),
  ('Other Combos', 'Treatment (Cholesterol)', 130, 96),
  ('Other Combos', 'Dark & Lovely + Treatment', 330, 97),
  ('Teenage Prices', 'Benny & Betty (R180–R200)', 180, 98),
  ('Teenage Prices', 'Freehand (R130–R180)', 130, 99),
  ('Teenage Prices', 'Freehand 2 Pondo''s (R200–R220)', 200, 100),
  ('Teenage Prices', 'Big lines stitch (R200–R250)', 200, 101),
  ('Teenage Prices', 'Straight back (R250–R280)', 250, 102),
  ('Teenage Prices', 'Straight up (R280–R320)', 280, 103),
  ('Teenage Prices', 'Straight up 2 Pondo''s', 320, 104),
  ('Teenage Prices', 'Tribal braids (R380–R450)', 380, 105),
  ('Teenage Prices', 'Knotless braid (R480–R500)', 480, 106),
  ('Teenage Prices', 'Big braid (R350–R380)', 350, 107),
  ('Teenage Prices', 'Needles (R180–R220)', 180, 108),
  ('Kids Braids', 'Benny & Betty (R180–R200)', 180, 109),
  ('Kids Braids', 'Freehand (R130–R180)', 130, 110),
  ('Kids Braids', 'Freehand (two Pondo) (R180–R200)', 180, 111),
  ('Kids Braids', 'Big lines', 120, 112),
  ('Kids Braids', 'Straight back (R200–R250)', 200, 113),
  ('Kids Braids', 'Straight up (R250–R280)', 250, 114),
  ('Kids Braids', 'Straight up (two pondo) (R250–R280)', 250, 115),
  ('Kids Braids', 'Tribal Braids (R350–R400)', 350, 116),
  ('Kids Braids', 'Knotless Braids (R350–R380)', 350, 117),
  ('Kids Braids', 'Big Braids (R250–R280)', 250, 118)
) as v(department, name, price, sort_order)
where s.slug = 'fl-hair-and-beauty'
  and not exists (select 1 from services where salon_id = s.id);

-- Atomic multi-tenant stamp + walk-in provisional card + Free Service redemption + referral credit
create or replace function stamp_client(
  p_salon_id uuid,
  p_phone text,
  p_day_start timestamptz,
  p_service_id uuid default null,
  p_custom_name text default null,
  p_custom_price int default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_client clients%rowtype;
  v_ref clients%rowtype;
  v_svc services%rowtype;
  v_is_free boolean;
  v_next_halves int;
  v_avg_price int := 0;
  v_svc_name text;
  v_dept text;
  v_price int;
  v_msg text := '';
  v_is_walkin boolean := false;
begin
  select * into v_client
  from clients
  where salon_id = p_salon_id and phone = p_phone
  for update;

  if not found then
    -- Walk-in phone-only registration: create provisional card with 1st stamp
    if p_service_id is null and (p_custom_name is null or length(trim(p_custom_name)) = 0) then
      return jsonb_build_object('ok', false, 'status', 400, 'error', 'Select a service to register and stamp this walk-in client.');
    end if;

    insert into clients (salon_id, member_number, phone, name, profile_completed, halves, first_cut_done)
    values (
      p_salon_id,
      'TMP-' || upper(encode(gen_random_bytes(3), 'hex')),
      p_phone,
      'Guest',
      false,
      0,
      false
    )
    returning * into v_client;

    v_is_walkin := true;
  end if;

  v_is_free := v_client.halves >= 16;

  if v_is_free then
    select coalesce(round(avg(price))::int, 0) into v_avg_price
    from stamps
    where salon_id = p_salon_id
      and client_id = v_client.id
      and kind = 'cut'
      and card_cycle = v_client.card_cycle
      and price is not null;

    v_next_halves := 0;
    v_msg := 'Free service redeemed (up to R' || v_avg_price || ')! ';

    update clients
    set halves = 0,
        card_cycle = v_client.card_cycle + 1,
        first_cut_done = true
    where id = v_client.id;

    insert into stamps (salon_id, client_id, kind, halves, note, card_cycle)
    values (
      p_salon_id,
      v_client.id,
      'free',
      -16,
      'Free service redeemed (up to R' || v_avg_price || ')',
      v_client.card_cycle
    );
  else
    if p_service_id is not null then
      select * into v_svc
      from services
      where id = p_service_id and salon_id = p_salon_id and active = true;

      if not found then
        return jsonb_build_object('ok', false, 'status', 404, 'error', 'Selected service was not found.');
      end if;
      v_svc_name := v_svc.name;
      v_dept := v_svc.department;
      v_price := v_svc.price;
    elsif p_custom_name is not null and length(trim(p_custom_name)) > 0 and p_custom_price is not null and p_custom_price >= 0 then
      v_svc_name := trim(p_custom_name);
      v_dept := 'Custom';
      v_price := p_custom_price;
    else
      return jsonb_build_object('ok', false, 'status', 400, 'error', 'Select a service or enter a custom style and price.');
    end if;

    v_next_halves := v_client.halves + 2;

    update clients
    set halves = v_next_halves,
        first_cut_done = true
    where id = v_client.id;

    insert into stamps (
      salon_id, client_id, kind, halves, note, service_id, service_name, department, price, card_cycle
    )
    values (
      p_salon_id,
      v_client.id,
      'cut',
      2,
      v_svc_name || ' (' || v_dept || ' · R' || v_price || ')',
      p_service_id,
      v_svc_name,
      v_dept,
      v_price,
      v_client.card_cycle
    );

    if v_is_walkin then
      v_msg := 'Walk-in card created! Client can finish profile at home with their phone number. ';
    end if;
  end if;

  if (not v_client.first_cut_done) and v_client.referred_by is not null then
    select * into v_ref
    from clients
    where id = v_client.referred_by and salon_id = p_salon_id
    for update;

    if found then
      update clients
      set halves = least(v_ref.halves + 1, 16)
      where id = v_ref.id;

      insert into stamps (salon_id, client_id, kind, halves, note, card_cycle)
      values (p_salon_id, v_ref.id, 'referral', 1, v_client.name || '''s first visit', v_ref.card_cycle);

      v_msg := v_msg || 'Referral credited: ' || v_ref.name || ' earned ½ stamp. ';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'message', v_msg || v_client.name || ' now has ' || (v_next_halves / 2.0)::text || ' stamps.'
  );
end;
$$;
