-- Allow staff to delete only their own percentage performance entries.
-- Supervisors, management and admins retain permission to delete any entry.
begin;
drop policy if exists staff_percentage_delete_management on public.staff_percentage_performance;
create policy staff_percentage_delete_own_or_management
on public.staff_percentage_performance
for delete to authenticated
using (
  created_by = (select auth.uid())
  or public.current_staff_role() in ('supervisor','management','admin')
);
commit;
