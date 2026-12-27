# Pontoon CRM — long-term operations and free-tier safeguards

## Current hosting

- Frontend: GitHub Pages
- Database and authentication: Supabase project `kgdeppfywumdcugieotz`
- Keep the Supabase publishable key in browser code only. Never commit a service-role or database password.

## Important free-plan limitation

The Supabase Free plan does not include automatic database backups. Supabase documents manual exports through the Supabase CLI as the free-plan backup path. A backup stored only inside this GitHub repository is not acceptable: this repository may be public and customer data must not be committed here.

Official references:
- https://supabase.com/kb/faqs/platform/free-plan-backups
- https://supabase.com/docs/guides/platform/backups

## Required backup routine

Until an owner-controlled private backup destination and scheduled export are configured:

1. Export the database regularly from a trusted computer using the Supabase CLI.
2. Keep the export in an encrypted, private location outside this GitHub repository.
3. Export Supabase Storage objects separately; a database dump contains Storage metadata, not the actual uploaded files.
4. Keep at least one second copy in a different private location.
5. Periodically test restoring the backup to a separate test project before relying on it.
6. Never paste database passwords, access tokens, service-role keys, or backup contents into chat or commit them to GitHub.

A scheduled automatic backup cannot safely be enabled from this repository alone. It needs a private destination, owner-managed credentials/secrets, and an encryption key. Do not upload plaintext customer data to GitHub Actions artifacts or a public repository.

## Routine maintenance

- Monthly: check Supabase project status, usage, Auth logs, database security/performance issues, and GitHub Pages deployment status.
- After each database change: ensure the matching SQL migration is committed in `supabase/`.
- Before any production SQL change: take a fresh backup and confirm the recovery path.
- Test staff, supervisor, management, and admin permissions with separate accounts after access-control changes.

## Current known items

- The Supabase project was checked as active and healthy on 2026-12-28.
- The trigger-only SECURITY DEFINER functions `crm_handle_new_staff_signup()` and `log_customer_ownership_change()` have had API execution revoked; their database triggers remain installed.
- Remaining security review warnings include authenticated-only SECURITY DEFINER RPCs with internal role checks and disabled leaked-password protection. Review these carefully; do not revoke required RPC access without testing the app.
- The staff signup email rate-limit issue requires working email delivery/custom SMTP. A code-only change cannot remove the Supabase email provider's sending limit.
