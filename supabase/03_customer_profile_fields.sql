-- PONTOON CUSTOMER CRM: additional customer profile fields.
-- Run after pontoon_customer_database_migration_v1.sql.
-- This is additive and preserves all existing customer, visit, spending and booking records.

begin;

alter table public.customers
  add column if not exists age smallint,
  add column if not exists occupation text,
  add column if not exists preferred_music text,
  add column if not exists preferred_service text,
  add column if not exists social_media text,
  add column if not exists social_media_account text,
  add column if not exists customer_category text;

-- Existing records remain valid. New registrations through the app require age >= 18.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'customers_age_adult_check'
      and conrelid = 'public.customers'::regclass
  ) then
    alter table public.customers
      add constraint customers_age_adult_check
      check (age is null or age between 18 and 110) not valid;
  end if;
end $$;

create index if not exists customers_category_idx
  on public.customers(customer_category);
create index if not exists customers_music_idx
  on public.customers(preferred_music);
create index if not exists customers_service_idx
  on public.customers(preferred_service);

commit;

-- Verify the new fields:
-- select column_name, data_type
-- from information_schema.columns
-- where table_schema = 'public' and table_name = 'customers'
-- order by ordinal_position;
