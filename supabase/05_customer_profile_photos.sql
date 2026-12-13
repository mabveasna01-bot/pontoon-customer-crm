-- PONTOON CRM: private customer profile photos.
-- Run after the customer CRM base migration. Photos are private and visible to active staff only.
begin;

alter table public.customers
  add column if not exists photo_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pontoon-customer-photos', 'pontoon-customer-photos', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "active staff view customer photos" on storage.objects;
create policy "active staff view customer photos"
on storage.objects for select to authenticated
using (
  bucket_id = 'pontoon-customer-photos'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active = true)
);

drop policy if exists "active staff upload customer photos" on storage.objects;
create policy "active staff upload customer photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'pontoon-customer-photos'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active = true)
);

drop policy if exists "active staff update customer photos" on storage.objects;
create policy "active staff update customer photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'pontoon-customer-photos'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active = true)
)
with check (
  bucket_id = 'pontoon-customer-photos'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active = true)
);

drop policy if exists "active staff delete customer photos" on storage.objects;
create policy "active staff delete customer photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'pontoon-customer-photos'
  and exists (select 1 from public.profiles p where p.id = auth.uid() and p.active = true)
);

commit;
