-- PONTOON CRM — bootstrap staff profiles for the NEW Supabase project.
-- Run this in Supabase SQL Editor for project:
-- https://kgdeppfywumdcugieotz.supabase.co
--
-- This fixes "Staff profile not found" by creating/backfilling public.profiles.
-- It does not delete or alter customer/VIP booking records.
-- IMPORTANT: This is for a fresh project. If public.profiles already exists
-- with a different structure, stop and inspect it before running this script.

begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  staff_id text,
  email text,
  role text not null default 'staff'
    check (role in ('staff','supervisor','admin')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists staff_id text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists role text default 'staff';
alter table public.profiles add column if not exists active boolean default true;
alter table public.profiles add column if not exists created_at timestamptz default now();
alter table public.profiles add column if not exists updated_at timestamptz default now();

-- Ensure the app's role helper exists and returns NULL for inactive/missing staff.
create or replace function public.current_staff_role()
returns text
language sql
stable
security definer
set search_path = public, auth, pg_temp
as $$
  select p.role::text
  from public.profiles p
  where p.id = auth.uid()
    and p.active = true
  limit 1;
$$;

revoke all on function public.current_staff_role() from public;
grant execute on function public.current_staff_role() to authenticated;

-- Create a profile automatically when a staff member registers in the CRM.
create or replace function public.crm_handle_new_staff_signup()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, staff_id, email, role, active)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
    nullif(trim(new.raw_user_meta_data->>'staff_id'), ''),
    new.email,
    'staff',
    true
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(public.profiles.full_name, excluded.full_name);
  return new;
end;
$$;

drop trigger if exists crm_new_staff_profile on auth.users;
create trigger crm_new_staff_profile
after insert on auth.users
for each row execute function public.crm_handle_new_staff_signup();

-- Backfill profiles for Auth users who already exist (including the manager login).
insert into public.profiles (id, full_name, email, role, active)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'full_name'), ''), split_part(u.email, '@', 1)),
  u.email,
  case when lower(u.email) = lower('mabweasna01@gmail.com') then 'admin' else 'staff' end,
  true
from auth.users u
on conflict (id) do update
set email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name);

-- Make the known management login an admin in this CRM project.
update public.profiles
set role = 'admin', active = true, email = 'mabweasna01@gmail.com'
where lower(email) = lower('mabweasna01@gmail.com');

alter table public.profiles enable row level security;

drop policy if exists profiles_read_self_or_management on public.profiles;
create policy profiles_read_self_or_management
on public.profiles for select to authenticated
using (
  id = auth.uid()
  or public.current_staff_role() in ('supervisor','admin')
);

drop policy if exists profiles_update_management on public.profiles;
create policy profiles_update_management
on public.profiles for update to authenticated
using (public.current_staff_role() in ('supervisor','admin'))
with check (public.current_staff_role() in ('supervisor','admin'));

grant select on public.profiles to authenticated;
grant update on public.profiles to authenticated;

commit;

-- Verification: should return your email, role=admin, active=true.
select id, full_name, email, role, active
from public.profiles
where lower(email) = lower('mabweasna01@gmail.com');
