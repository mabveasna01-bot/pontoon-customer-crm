-- Pontoon CRM: add booking table/sofa number.
-- Safe to run more than once; preserves existing booking records.
alter table public.vip_bookings
  add column if not exists table_number text;

comment on column public.vip_bookings.table_number is
  'Assigned table or VIP sofa number (01-20) for the booking.';

notify pgrst, 'reload schema';
