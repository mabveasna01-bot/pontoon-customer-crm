-- PONTOON CRM: staff self-registration and management-only account controls.
-- Run AFTER the existing profiles table and current_staff_role() function exist.
-- This is additive: it does not drop existing tables or alter VIP booking data.

begin;

alter table public.profiles
  add column if not exists staff_id text,
  add column if not exists email text;

-- Backfill email for existing staff profiles.
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id and (p.email is null or p.email = '');

-- Create a staff profile automatically for every new Auth registration.
-- The role is hard-coded to 'staff'; user-supplied metadata cannot grant admin access.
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
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Use a dedicated trigger name so any existing profile trigger is not replaced.
drop trigger if exists crm_new_staff_profile on auth.users;
create trigger crm_new_staff_profile
after insert on auth.users
for each row execute function public.crm_handle_new_staff_signup();

-- Return staff directory to supervisors/admins without exposing auth.users directly.
create or replace function public.admin_list_staff()
returns table (
  id uuid,
  full_name text,
  staff_id text,
  email text,
  role text,
  active boolean
)
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if public.current_staff_role() not in ('supervisor', 'management', 'admin') then
    raise exception 'Not authorized';
  end if;

  return query
  select p.id, p.full_name, p.staff_id, coalesce(p.email, u.email), p.role::text, p.active
  from public.profiles p
  left join auth.users u on u.id = p.id
  order by p.full_name;
end;
$$;

-- Management can disable/restore staff. This does not erase history or customer records.
create or replace function public.admin_set_staff_active(p_user_id uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  if public.current_staff_role() not in ('supervisor', 'management', 'admin') then
    raise exception 'Not authorized';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot deactivate your own account';
  end if;

  update public.profiles
  set active = p_active
  where id = p_user_id;

  if not found then
    raise exception 'Staff account not found';
  end if;
end;
$$;

revoke all on function public.admin_list_staff() from public;
revoke all on function public.admin_set_staff_active(uuid, boolean) from public;
grant execute on function public.admin_list_staff() to authenticated;
grant execute on function public.admin_set_staff_active(uuid, boolean) to authenticated;

-- Keep profile visibility and updates consistent with the app's Management role.
drop policy if exists profiles_read_self_or_management on public.profiles;
create policy profiles_read_self_or_management
on public.profiles for select to authenticated
using (
  id = auth.uid()
  or public.current_staff_role() in ('supervisor','management','admin')
);

drop policy if exists profiles_update_management on public.profiles;
create policy profiles_update_management
on public.profiles for update to authenticated
using (public.current_staff_role() in ('supervisor','management','admin'))
with check (public.current_staff_role() in ('supervisor','management','admin'));

commit;

-- ONE-TIME SETUP: promote the first management account manually in Supabase SQL Editor.
-- Replace the email below with the real manager email, then run separately:
-- update public.profiles p
-- set role = 'admin'
-- from auth.users u
-- where p.id = u.id and lower(u.email) = lower('manager@example.com');
--
-- IMPORTANT:
-- If your profiles.role column uses a custom enum, 'staff' and 'admin' must
-- already be allowed values (your existing app uses staff/supervisor/admin).
