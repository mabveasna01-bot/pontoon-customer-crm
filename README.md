# Pontoon Customer CRM

A responsive staff-only CRM starter for Pontoon Club, Pontoon Pulse and Vibe Club.
Built with plain HTML/CSS/JavaScript and the existing Supabase project.

## Important: protect the existing application first

1. Make a Supabase database backup before changing SQL.
2. Keep a copy of your currently published VIP Booking app files.
3. This package is a separate starter folder. Test it before replacing anything.
4. The existing customer database foundation migration is a separate SQL file from your previous project history. If it has already been run, do not run it again unnecessarily. This package's `02_auth_and_staff_admin.sql` is an additive registration/account-management migration.

## Files

- `index.html` — login, staff registration, dashboard and forms
- `styles.css` — responsive design
- `app.js` — Supabase authentication and app functions
- `supabase/02_auth_and_staff_admin.sql` — signup profile trigger and management RPC functions
- `supabase/03_customer_profile_fields.sql` — additional customer profile fields
- `supabase/04_customer_incidents_and_bans.sql` — incident reporting, management review and active-ban enforcement
- `assets/pontoon-logo.webp` — supplied Pontoon logo
- `assets/pontoon-operation.jpg` — supplied Pontoon during-operation photo

## Setup

### A. Supabase Authentication

In Supabase Dashboard:
1. Open Authentication → Providers → Email.
2. Enable Email provider.
3. For immediate access immediately after registration, turn OFF email confirmations. This matches the requested no-approval workflow. If confirmations stay on, staff must verify their email before they can sign in.
4. Set your site's allowed redirect URLs for password reset if using that feature.

Note: allowing unverified email accounts to enter immediately means an employee can mistype an email. Consider keeping confirmation enabled if verified email ownership is important.

### B. Run the SQL

1. Open Supabase → SQL Editor.
2. Run your existing `pontoon_customer_database_migration_v1.sql` only if you have not already run it.
3. Run `supabase/02_auth_and_staff_admin.sql`.
4. Run `supabase/03_customer_profile_fields.sql` if not already run.
5. Run `supabase/04_customer_incidents_and_bans.sql`.
6. Check the SQL output for errors.

### C. Set the first management account

1. Create the manager's account using the app.
2. Open Supabase → SQL Editor.
3. In the bottom of `02_auth_and_staff_admin.sql`, copy the one-time UPDATE statement.
4. Replace `manager@example.com` with the manager's actual email and run it.
5. Log out and log in again. The manager should see Staff Accounts.

Do not let staff choose their own role. New accounts are always assigned `staff` by the database trigger.

### D. Run the website

- Keep `index.html`, `styles.css`, and `app.js` in the same folder.
- Open `app.js` and confirm the Supabase URL and publishable/anon key.
- Publish through your existing hosting method (e.g. the existing Lovable/static hosting workflow).

## Existing project update note

The app connects to the active **Pontoon Database** Supabase project:
`https://kgdeppfywumdcugieotz.supabase.co`.

If the staff and incident SQL scripts were already applied before this update, take a database backup and then re-run:
- `supabase/02_auth_and_staff_admin.sql` — refreshes staff-management permissions, including the Management role.
- `supabase/04_customer_incidents_and_bans.sql` — refreshes incident and ban-review permissions for Management.

These scripts use additive or replace-in-place operations. Do not run `01_profile_bootstrap_new_project.sql` on an existing production database; it is a fresh-project bootstrap script. The app code can be published independently, but Management-only functions will require the updated SQL policies/functions to be applied in Supabase.

## Access rules

- Staff can register their own account and immediately access the app when email confirmation is disabled.
- Staff customer visibility is controlled by the existing customer table RLS policies (currently customer owner and management).
- Supervisors/admins can view all customers according to the existing RLS policies.
- Supervisors/admins can deactivate or reactivate staff accounts.
- Deactivation sets `profiles.active = false`; it does not permanently delete the Auth user or customer history.
- Never put a Supabase `service_role` key in `app.js` or any browser code.

## Current feature set

- Email/password registration and login
- Automatic Staff role assignment
- Overview metrics
- Customer profile create/edit/search
- Customer visit history
- Customer spending history
- Existing VIP booking create/list workflow
- Management staff directory and account deactivation/reactivation

## Notes / limitations for this starter

- This is a first working version intended for review and adjustment.
- Customer data visibility depends on your existing RLS policies. Test with a normal staff account and a management account.
- The customer detail page records visits and spending, but does not yet edit/delete historical visit/spending entries.
- Deactivation blocks application access through `current_staff_role()` and the profile active check. It does not delete the authentication identity.
- Test on a staging copy before deploying to your live customer data.


## Customer CRM update — required database step

Run `supabase/03_customer_profile_fields.sql` in Supabase SQL Editor after the original customer database migration. It adds age, occupation, music/service preferences, social media and customer category without deleting existing records.

### New workflow

- New customer: staff registers the profile once; Customer ID is generated by the database.
- Returning customer: staff uses **Record Visit**, searches name / ID / contact, opens the existing profile, reviews all saved information, then submits a new visit record.
- Visit frequency is calculated from `customer_visits`.
- Average spending per visit is calculated from `customer_spending` divided by recorded visits. Staff should enter real spending records for this to be meaningful.
- Management dashboard: filter by club and period; see total registered customers, visit count, unique visitors, returning customers, average spend per visit, top 3 by all-time visits, customer category mix and music/service preferences.
- Incident reporting: staff can submit an incident report from a customer profile with incident date, type, severity, requested action, description and evidence/witness notes.
- Ban review: supervisors/admins can approve 30-day, 90-day, one-year or permanent bans, reject a request, or record a warning. Each decision stores reviewer, date and reason.
- Active-ban enforcement: the database blocks new customer visit records and VIP bookings for customers with an active approved ban. Staff should verify customer ID and phone before enforcing a ban.

### Brand images

The supplied Pontoon logo and during-operation photo are included in `assets/` and displayed on the login page. Keep the `assets` folder alongside the HTML, CSS and JavaScript files when publishing.

### Customer incident and ban procedure

1. Staff opens the existing customer profile and completes **Report customer incident / request a ban review**.
2. Write factual details: date/time, incident type, severity, what happened, staff response, witnesses and CCTV/evidence reference.
3. The report enters **Pending**. A staff report does not itself ban the customer.
4. Supervisor/admin reviews the facts and evidence. Management can choose Warning only, Reject, or approve a temporary/permanent ban.
5. Management enters a decision reason. The system stores who reviewed it and when.
6. An active ban blocks new CRM visit records and VIP bookings. Expired bans no longer block.
7. Before enforcement, verify the customer using Customer ID and contact number. Do not ban based only on a similar name.
8. For serious incidents involving immediate danger, staff should follow the club's emergency/security procedure and contact the appropriate authorities where necessary; the CRM is a recordkeeping tool, not an emergency response system.

**Governance recommendation:** require supervisor/admin approval for all bans; reserve permanent bans for serious or repeated incidents with documented evidence. Restrict access to incident evidence and keep descriptions professional and factual.

### Measurement definitions

- Total customers = distinct registered customer profiles visible to the signed-in user.
- Club visits = number of visit records in the selected period.
- Unique visitors = distinct customer profiles with at least one visit record in the selected period.
- Returning customers = customers with at least two recorded visits (all-time).
- Top 3 = highest all-time visit counts, optionally filtered by venue. Use recorded visit data, not booking submissions.
- Average spend / visit = total spending recorded / number of recorded visits. If staff do not record spending, the metric will be understated.


## Customer profile photos
Run `supabase/05_customer_profile_photos.sql` in Supabase SQL Editor after the customer CRM base migration. This creates a private Storage bucket and adds `customers.photo_path`. Active authenticated staff can upload and view photos; photos are served with short-lived signed URLs. Accepted formats: JPG, PNG, WebP; maximum size: 5 MB. Staff can upload/update a photo from the customer's profile. Keep customer consent and club privacy policy in mind before taking or uploading photos.


## Before publishing to GitHub
The Supabase URL is set to the original VIP Booking project:
`https://kgdeppfywumdcugieotz.supabase.co`

Open `app.js` and replace `PASTE_YOUR_ORIGINAL_PROJECT_PUBLISHABLE_KEY_HERE` with the **Publishable key** from that same Supabase project (Settings -> API Keys). Do not use or paste the Secret key. Then commit and publish the complete folder contents, including `assets/`.


## Supabase connection
This package is preconfigured with the original Pontoon VIP Booking Supabase project URL and its publishable key. Do not replace it with a secret key. Keep the Supabase secret key out of browser code and GitHub.
