begin;
create table if not exists public.staff_vibe_monthly_approvals (
  staff_id uuid not null references auth.users(id) on delete cascade,
  month date not null,
  confirmed_by uuid not null references auth.users(id) on delete restrict,
  confirmed_at timestamptz not null default now(),
  primary key (staff_id, month),
  constraint staff_vibe_month_start check (extract(day from month)=1)
);
alter table public.staff_vibe_monthly_approvals enable row level security;
drop policy if exists staff_vibe_approvals_select_scope on public.staff_vibe_monthly_approvals;
create policy staff_vibe_approvals_select_scope on public.staff_vibe_monthly_approvals
for select to authenticated
using (staff_id=(select auth.uid()) or public.current_staff_role() in ('supervisor','management','admin'));
drop policy if exists staff_vibe_approvals_manage on public.staff_vibe_monthly_approvals;
create policy staff_vibe_approvals_manage on public.staff_vibe_monthly_approvals
for all to authenticated
using (public.current_staff_role() in ('supervisor','management','admin'))
with check (public.current_staff_role() in ('supervisor','management','admin') and confirmed_by=(select auth.uid()));
grant select, insert, update, delete on public.staff_vibe_monthly_approvals to authenticated;
commit;