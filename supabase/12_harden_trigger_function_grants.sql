-- Security hardening: trigger-only SECURITY DEFINER functions must not be callable through the public API.
-- PostgreSQL checks EXECUTE when a trigger is created; trigger execution continues under the trigger's execution context.
begin;
revoke execute on function public.crm_handle_new_staff_signup() from public, anon, authenticated;
revoke execute on function public.log_customer_ownership_change() from public, anon, authenticated;
commit;
