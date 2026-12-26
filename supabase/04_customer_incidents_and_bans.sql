-- PONTOON CRM: Customer incident reporting and management-approved bans.
-- Additive migration. Run after the customer CRM base migrations.
begin;

create table if not exists public.customer_ban_cases (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete restrict,
  incident_at timestamptz not null,
  incident_type text not null,
  severity text not null check (severity in ('Low','Medium','High','Critical')),
  requested_action text not null default 'Warning only',
  description text not null,
  evidence_notes text,
  status text not null default 'pending'
    check (status in ('pending','banned','rejected','warning')),
  ban_start timestamptz,
  ban_end timestamptz,
  decision_reason text,
  reported_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customer_ban_dates_check check (ban_end is null or ban_start is null or ban_end > ban_start)
);

create index if not exists customer_ban_cases_customer_idx
  on public.customer_ban_cases(customer_id, status, ban_end);
create index if not exists customer_ban_cases_status_idx
  on public.customer_ban_cases(status, created_at desc);

alter table public.customer_ban_cases enable row level security;

drop policy if exists "staff report customer incidents" on public.customer_ban_cases;
create policy "staff report customer incidents"
on public.customer_ban_cases for insert to authenticated
with check (
  reported_by = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active = true
  )
);

drop policy if exists "staff view own incident reports" on public.customer_ban_cases;
create policy "staff view own incident reports"
on public.customer_ban_cases for select to authenticated
using (
  reported_by = auth.uid()
  or public.current_staff_role() in ('supervisor','management','admin')
);

drop policy if exists "management review incident reports" on public.customer_ban_cases;
create policy "management review incident reports"
on public.customer_ban_cases for update to authenticated
using (public.current_staff_role() in ('supervisor','management','admin'))
with check (public.current_staff_role() in ('supervisor','management','admin'));

-- Database-level protection: no staff member can record a visit while an active ban exists.
create or replace function public.prevent_visit_for_banned_customer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.customer_ban_cases b
    where b.customer_id = new.customer_id
      and b.status = 'banned'
      and b.ban_start <= now()
      and (b.ban_end is null or b.ban_end > now())
  ) then
    raise exception 'Visit blocked: customer has an active Pontoon ban. Contact management.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_visit_for_banned_customer on public.customer_visits;
create trigger trg_prevent_visit_for_banned_customer
before insert on public.customer_visits
for each row execute function public.prevent_visit_for_banned_customer();

-- If the existing VIP booking table has a phone column, also enforce the ban at database level.
-- The existing CRM booking form uses vip_bookings.phone.
create or replace function public.prevent_booking_for_banned_customer()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1
    from public.customers c
    join public.customer_ban_cases b on b.customer_id = c.id
    where c.phone = new.phone
      and b.status = 'banned'
      and b.ban_start <= now()
      and (b.ban_end is null or b.ban_end > now())
  ) then
    raise exception 'Booking blocked: customer has an active Pontoon ban. Contact management.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_booking_for_banned_customer on public.vip_bookings;
create trigger trg_prevent_booking_for_banned_customer
before insert on public.vip_bookings
for each row execute function public.prevent_booking_for_banned_customer();

commit;

-- Review workflow:
-- 1. Staff records the incident factually and submits a pending report.
-- 2. Supervisor/admin reviews the description, evidence and severity.
-- 3. Management chooses warning, reject, temporary ban (30/90/365 days) or permanent ban.
-- 4. Every decision stores reviewer, timestamp and reason.
-- 5. Active bans block customer visit records at database level.
-- 6. Recheck identity carefully (customer ID + phone) before enforcement; avoid relying on name alone.
