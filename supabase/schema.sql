-- Hair Salon — Luxury Grooming Lounge
-- Supabase / PostgreSQL Schema
-- Run this script inside the Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- 1. Services
create table if not exists public.services (
  id integer primary key,
  category text not null,
  name text not null,
  price integer not null check (price >= 0),
  duration_min integer not null check (duration_min > 0),
  description text not null default '',
  image text not null default '/images/salon-01.jpg',
  alt text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Stylists (with commission rate for POS auto-calc)
create table if not exists public.stylists (
  id serial primary key,
  name text not null unique,
  specialty text not null,
  experience text not null,
  rating numeric(2,1) not null default 5.0,
  commission_rate numeric(4,2) not null default 0.40 check (commission_rate >= 0 and commission_rate <= 1),
  image text not null default '/images/salon-02.jpg',
  alt text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. Customers (CRM)
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  visits integer not null default 0,
  total_spent integer not null default 0,
  last_visit timestamptz,
  notes text,
  created_at timestamptz not null default now()
);

-- 4. Bookings (online + walk-in queue)
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  service_ids integer[] not null default '{}',
  services_summary text not null,
  stylist_name text not null,
  appointment_date date not null,
  time_slot text not null,
  total_price integer not null check (total_price >= 0),
  duration_min integer not null check (duration_min > 0),
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'in_progress', 'completed', 'cancelled')),
  source text not null default 'online'
    check (source in ('online', 'walk_in')),
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_date on public.bookings (appointment_date);
create index if not exists idx_bookings_status on public.bookings (status);

-- 5. Receipts (POS Billing + Staff Commission Auto-Calc)
create table if not exists public.receipts (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  stylist_name text not null,
  services_summary text not null,
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total integer not null check (total >= 0),
  commission_rate numeric(4,2) not null default 0.40,
  commission_amount integer not null default 0,
  payment_method text not null default 'cash'
    check (payment_method in ('cash', 'card', 'transfer')),
  created_at timestamptz not null default now()
);

create index if not exists idx_receipts_created on public.receipts (created_at desc);

-- Row Level Security (enable RLS; server API routes use SUPABASE_SERVICE_ROLE_KEY)
alter table public.services enable row level security;
alter table public.stylists enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.receipts enable row level security;

-- Public read access for menu & stylists
create policy "Public read services" on public.services for select using (active = true);
create policy "Public read stylists" on public.stylists for select using (active = true);


-- ============================================================
-- 6. Seed Data (Services & Stylists)
-- ============================================================
insert into public.services (id, category, name, price, duration_min, description, image, alt, active)
values
  (1, 'Haircuts', 'Signature Haircut', 1500, 45, 'Consultation, precision cut, wash and styled finish.', '/images/salon-02.jpg', 'Barber blending a skin fade with clippers', true),
  (2, 'Haircuts', 'Skin Fade', 1200, 40, 'Clean skin fade blended to your head shape, sharp edges.', '/images/salon-05.jpg', 'Close-up of precision fade detailing', true),
  (3, 'Haircuts', 'Kids Haircut (Under 12)', 800, 30, 'Patient, gentle cut for young gentlemen.', '/images/salon-06.jpg', 'Young man with a sharp brush-up fade hairstyle', true),
  (4, 'Haircuts', 'Haircut + Wash & Blow-Dry', 2000, 60, 'Full cut with a relaxing wash and blow-dry finish.', '/images/salon-07.jpg', 'Man with a razor taper haircut and trimmed beard', true),
  (5, 'Beard & Grooming', 'Beard Trim & Shape', 700, 25, 'Beard sculpted to your jawline with clean cheek lines.', '/images/salon-03.jpg', 'Barber shaping a beard line with a straight razor', true),
  (6, 'Beard & Grooming', 'Royal Hot Towel Shave', 1000, 35, 'Straight-razor shave with hot towels and soothing balm.', '/images/salon-03.jpg', 'Barber shaping a beard line with a straight razor', true),
  (7, 'Beard & Grooming', 'Beard Colour / Grey Blending', 900, 30, 'Natural-looking grey coverage for a sharper beard.', '/images/salon-04.jpg', 'Stylist brushing colour through sectioned hair', true),
  (8, 'Beard & Grooming', 'Face Cleanup & Scrub', 1200, 30, 'Deep cleanse, scrub and moisturise for fresh skin.', '/images/salon-08.jpg', 'Man with a textured contour taper haircut', true),
  (9, 'Hair Color & Treatments', 'Global Hair Colour', 4500, 90, 'Full-head colour with premium, ammonia-free products.', '/images/salon-04.jpg', 'Stylist brushing colour through sectioned hair', true),
  (10, 'Hair Color & Treatments', 'Highlights / Balayage', 6500, 120, 'Dimensional highlights tailored to your style.', '/images/salon-04.jpg', 'Stylist brushing colour through sectioned hair', true),
  (11, 'Hair Color & Treatments', 'Keratin Smooth Treatment', 9000, 150, 'Frizz-free, silky, manageable hair for months.', '/images/salon-08.jpg', 'Man with smooth, styled textured hair', true),
  (12, 'Hair Color & Treatments', 'Hair Spa & Scalp Treatment', 2500, 50, 'Deep-conditioning spa ritual with scalp massage.', '/images/salon-08.jpg', 'Man with smooth, styled textured hair', true),
  (13, 'Packages', 'Gentleman''s Package', 2500, 75, 'Haircut + beard trim + face cleanup. Our most booked combo.', '/images/salon-01.jpg', 'Luxury salon interior with black and gold barber chairs', true),
  (14, 'Packages', 'Groom Package', 12000, 180, 'Haircut, shave, facial, hair spa and styling for the big day.', '/images/salon-07.jpg', 'Man with a razor taper haircut and trimmed beard', true),
  (15, 'Packages', 'Father & Son Package', 2000, 70, 'Two haircuts, one visit — bring the young man along.', '/images/salon-06.jpg', 'Young man with a sharp brush-up fade hairstyle', true)
on conflict (id) do update set
  category = excluded.category,
  name = excluded.name,
  price = excluded.price,
  duration_min = excluded.duration_min,
  description = excluded.description,
  image = excluded.image,
  alt = excluded.alt;

insert into public.stylists (name, specialty, experience, rating, commission_rate, image, alt, active)
values
  ('Sample Stylist One', 'Skin Fades & Sharp Line-Ups', '8 yrs experience (sample)', 4.9, 0.4, '/images/salon-02.jpg', 'Barber finishing a skin fade with clippers', true),
  ('Sample Stylist Two', 'Beard Sculpting & Hot Towel Shave', '6 yrs experience (sample)', 4.8, 0.4, '/images/salon-03.jpg', 'Straight-razor beard shaping in the salon', true),
  ('Sample Stylist Three', 'Colour, Highlights & Keratin', '10 yrs experience (sample)', 5, 0.45, '/images/salon-04.jpg', 'Stylist applying hair colour to a client', true)
on conflict (name) do update set
  specialty = excluded.specialty,
  experience = excluded.experience,
  rating = excluded.rating,
  commission_rate = excluded.commission_rate,
  image = excluded.image,
  alt = excluded.alt;


-- ============================================================
-- 7. Permissions & RLS Policies (Fix "permission denied")
-- ============================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on table public.services, public.stylists, public.customers, public.bookings, public.receipts to service_role;
grant select on table public.services, public.stylists to anon, authenticated;
grant select, insert, update, delete on table public.bookings, public.customers, public.receipts to anon, authenticated;

drop policy if exists "Allow booking inserts" on public.bookings;
drop policy if exists "Allow booking reads" on public.bookings;
drop policy if exists "Allow booking updates" on public.bookings;
drop policy if exists "Allow booking deletes" on public.bookings;
create policy "Allow booking inserts" on public.bookings for insert with check (true);
create policy "Allow booking reads" on public.bookings for select using (true);
create policy "Allow booking updates" on public.bookings for update using (true);
create policy "Allow booking deletes" on public.bookings for delete using (true);

drop policy if exists "Allow customer all" on public.customers;
create policy "Allow customer all" on public.customers for all using (true) with check (true);

drop policy if exists "Allow receipt all" on public.receipts;
create policy "Allow receipt all" on public.receipts for all using (true) with check (true);
