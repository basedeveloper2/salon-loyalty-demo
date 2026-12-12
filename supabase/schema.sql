-- Run in Supabase SQL Editor for FL Hair & Beauty Salon.
-- Stamps are stored in HALVES (2 = 1 full stamp, 16 = 8 full stamps for a Free Service).

create extension if not exists pgcrypto;

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  department text not null, -- Hair | Nails | Barber | Beauty
  name text not null,
  price int not null check (price >= 0),
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  token text unique not null default encode(gen_random_bytes(12), 'hex'), -- private card link
  code text unique not null default encode(gen_random_bytes(4), 'hex'),   -- public invite code
  member_number text unique not null,                                     -- POPIA-safe member number (e.g. FL-5678-07)
  phone text unique not null,                                             -- digits only, e.g. 27712345678
  name text not null,
  birth_day int not null check (birth_day between 1 and 31),
  birth_month int not null check (birth_month between 1 and 12),
  halves int not null default 0 check (halves >= 0),
  card_cycle int not null default 1,
  referred_by uuid references clients(id),
  first_cut_done boolean not null default false,
  wa_opt_in boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists consents ( -- audit trail: who, when, exact wording seen
  id uuid primary key default gen_random_uuid(),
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

create index if not exists idx_clients_referred_by on clients(referred_by);
create index if not exists idx_stamps_client_created on stamps(client_id, created_at desc);
create index if not exists idx_stamps_department on stamps(department, created_at desc);

alter table services enable row level security;
alter table clients enable row level security;
alter table consents enable row level security;
alter table stamps enable row level security; -- no policies: only server (service role) touches data

-- Starter services (editable anytime in Admin -> Services)
insert into services (department, name, price, sort_order)
select v.department, v.name, v.price, v.sort_order
from (values
  ('Barber', 'Haircut & Fade', 120, 1),
  ('Barber', 'Beard Trim & Line-Up', 70, 2),
  ('Hair', 'Wash & Blow', 150, 3),
  ('Hair', 'Braids / Installation', 650, 4),
  ('Nails', 'Gel Overlay', 250, 5),
  ('Nails', 'Acrylic Full Set', 420, 6),
  ('Beauty', 'Eyebrow Wax & Tint', 90, 7),
  ('Beauty', 'Lash Extensions', 350, 8)
) as v(department, name, price, sort_order)
where not exists (select 1 from services);

-- Atomic stamp + average-value Free Service redemption + first-visit referral credit
create or replace function stamp_client(
  p_phone text,
  p_day_start timestamptz,
  p_service_id uuid default null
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
  v_msg text := '';
begin
  select * into v_client
  from clients
  where phone = p_phone
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'status', 404, 'error', 'No client with that number.');
  end if;

  v_is_free := v_client.halves >= 16;

  if v_is_free then
    select coalesce(round(avg(price))::int, 0) into v_avg_price
    from stamps
    where client_id = v_client.id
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

    insert into stamps (client_id, kind, halves, note, card_cycle)
    values (
      v_client.id,
      'free',
      -16,
      'Free service redeemed (up to R' || v_avg_price || ')',
      v_client.card_cycle
    );
  else
    if p_service_id is null then
      return jsonb_build_object('ok', false, 'status', 400, 'error', 'Select a service before stamping.');
    end if;

    select * into v_svc
    from services
    where id = p_service_id and active = true;

    if not found then
      return jsonb_build_object('ok', false, 'status', 404, 'error', 'Selected service was not found.');
    end if;

    v_next_halves := v_client.halves + 2;

    update clients
    set halves = v_next_halves,
        first_cut_done = true
    where id = v_client.id;

    insert into stamps (
      client_id, kind, halves, note, service_id, service_name, department, price, card_cycle
    )
    values (
      v_client.id,
      'cut',
      2,
      v_svc.name || ' (' || v_svc.department || ' · R' || v_svc.price || ')',
      v_svc.id,
      v_svc.name,
      v_svc.department,
      v_svc.price,
      v_client.card_cycle
    );
  end if;

  if (not v_client.first_cut_done) and v_client.referred_by is not null then
    select * into v_ref
    from clients
    where id = v_client.referred_by
    for update;

    if found then
      update clients
      set halves = least(v_ref.halves + 1, 16)
      where id = v_ref.id;

      insert into stamps (client_id, kind, halves, note, card_cycle)
      values (v_ref.id, 'referral', 1, v_client.name || '''s first visit', v_ref.card_cycle);

      v_msg := v_msg || 'Referral credited: ' || v_ref.name || ' earned ½ stamp. ';
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'message', v_msg || v_client.name || ' now has ' || (v_next_halves / 2.0)::text || ' stamps.'
  );
end;
$$;
