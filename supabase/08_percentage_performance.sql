-- Pontoon CRM: staff percentage performance and staff-owned customer visibility.
-- Apply this migration in Supabase SQL Editor after reviewing/backing up the database.
begin;
alter table public.customers enable row level security;
drop policy if exists customers_scope_staff_ownership on public.customers;
create policy customers_scope_staff_ownership
on public.customers as restrictive for select to authenticated
using (
  created_by = (select auth.uid())
  or public.current_staff_role() in ('supervisor','management','admin')
);
create table if not exists public.staff_percentage_performance (
  id uuid primary key default gen_random_uuid(),
  club text not null check (club in ('VIBE CLUB','PONTOON CLUB')),
  performance_date date not null default current_date,
  bill_number text not null,
  customer_name text not null,
  customer_contact text not null,
  total_amount numeric(12,2) not null check (total_amount >= 0),
  discount_type text not null check (discount_type in ('Discount','10%','20%','Promotion','None')),
  amount_after_discount numeric(12,2) not null,
  commission_rate numeric(5,2) not null,
  commission_amount numeric(12,2) not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint staff_percentage_after_discount_check check (
    amount_after_discount = case discount_type
      when '10%' then round(total_amount * 0.90, 2)
      when '20%' then round(total_amount * 0.80, 2)
      else round(total_amount, 2)
    end
  ),
  constraint staff_percentage_rate_check check (
    commission_rate = case
      when club = 'PONTOON CLUB' then 5
      when discount_type = 'None' then 7
      else 3
    end
  ),
  constraint staff_percentage_commission_check check (
    commission_amount = round(amount_after_discount * commission_rate / 100, 2)
  )
);
alter table public.staff_percentage_performance enable row level security;
drop policy if exists staff_percentage_select_own_or_management on public.staff_percentage_performance;
create policy staff_percentage_select_own_or_management
on public.staff_percentage_performance for select to authenticated
using (created_by = (select auth.uid()) or public.current_staff_role() in ('supervisor','management','admin'));
drop policy if exists staff_percentage_insert_own on public.staff_percentage_performance;
create policy staff_percentage_insert_own
on public.staff_percentage_performance for insert to authenticated
with check (created_by = (select auth.uid()) and public.current_staff_role() is not null);
drop policy if exists staff_percentage_update_management on public.staff_percentage_performance;
create policy staff_percentage_update_management
on public.staff_percentage_performance for update to authenticated
using (public.current_staff_role() in ('supervisor','management','admin'))
with check (public.current_staff_role() in ('supervisor','management','admin'));
drop policy if exists staff_percentage_delete_management on public.staff_percentage_performance;
create policy staff_percentage_delete_management
on public.staff_percentage_performance for delete to authenticated
using (public.current_staff_role() in ('supervisor','management','admin'));
create index if not exists staff_percentage_created_by_date_idx on public.staff_percentage_performance(created_by, performance_date desc);
create index if not exists staff_percentage_bill_idx on public.staff_percentage_performance(bill_number);
grant select, insert on public.staff_percentage_performance to authenticated;
grant update, delete on public.staff_percentage_performance to authenticated;
commit;
