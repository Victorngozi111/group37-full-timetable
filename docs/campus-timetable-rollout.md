# Campus Timetable rollout

This patch targets the **separate Group 37 Full Timetable App**, not the original published demo.

## What's included

- Campus Timetable branding and a phone-friendly sign-in and signup page.
- A signup choice records an access request only. Confirmed users who signed up before this change or used a social login can request access after signing in.
- A separate database-managed administrator permission. Admins verify identities before approving requests. Lecturer approval requires linking an available lecturer profile. The app does not auto-approve a student, lecturer, officer or administrator from signup metadata.
- The no-login demo now explains the room suggestion, draft and publish steps separately. Student and lecturer screens wait for a selection before showing classes. Reset asks for confirmation.

## Releasing safely

1. Use a review branch against the verified synced repo. Run the project build and tests. Check the demo workflow on both desktop and a phone. Do not replace the original Group 37 demo.
2. Have the database owner apply `drizzle/migrations/0001_campus_access.sql` in a staging database first. It is registered in Drizzle's migration journal and **isn't automatically run by publishing a Lovable site**. Use the tracked migration workflow. Do not paste it into the SQL editor as an untracked change or use a service key in the app.
3. Bootstrap the first administrator only after verifying their confirmed account and exact user UUID in the dashboard. In the owner SQL editor, use a UUID selected from that trusted dashboard, not a supplied browser value: `INSERT INTO public.campus_admins(user_id) VALUES ('VERIFIED_AUTH_USER_UUID') ON CONFLICT DO NOTHING;`. Never give admin access in the signup form. Admins must check faculty identity before approving lecturers or officers.
4. Test with distinct confirmed accounts. A normal account must see only its own request and cannot approve anything or acquire a role by requesting it. Verify Student filtering and the Lecturer profile match. Test the Timetable Officer's draft and publish flow with sample records only.
5. Once those checks pass and the migration is available on the intended database, sync the reviewed changes and publish an update to the separate site. A deployment is not proof that accounts or data access work. Keep a known-good frontend build available in case rollback is needed.

## Local check

`tests/campus-access-local.mjs` uses PGlite with a small stand-in for Supabase auth to exercise the SQL in a throwaway database. It never connects to the live project. Install `@electric-sql/pglite` in a disposable checkout to run it with Node. The hosted signup, identity confirmation, role approval UI and release are separate checks.
