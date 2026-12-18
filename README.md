# GordOS private document

Email-code sign-in (@graniteschools.org only) that unlocks one Google Doc. Not an official school website.

## Setup (Vercel)

1. **Supabase:** run `supabase.sql` in the SQL Editor. Copy the project URL and the **secret** (service_role) key.
2. **Email:** use the Gmail account that will send the codes. Turn on 2-Step Verification, then create an app password.
   Set `ADMIN_EMAIL` to your school email, `SMTP_USER` to the Gmail address, `SMTP_PASS` to the app password, and `SESSION_SECRET` to a random
   string of 32 or more characters.
3. **Google:** in Google Cloud Console, enable the Drive API, create a service account and a JSON key.
   Share the doc with the service account's email as **Viewer**. Keep general access set to Restricted.
4. **Vercel:** import the repository (pick the branch with this code) and add the variables from `.env.example` as environment variables. Deploy.

Never commit keys or the JSON file.

If school sharing rules block the service account, set `DOC_EMBED_URL` to the doc's File > Share > Publish to web embed link instead.
Anyone who obtains that link can open it without signing in.

## Dev panel

Signed in as `ADMIN_EMAIL`, the home screen shows **Dev panel**: who is online, sign-ins and document views per day,
reading time per person and recent activity. It is stored in the `usage_events` table (rows older than 90 days are cleared).

## Limits

- Copy, right-click and printing are blocked as a deterrent only. Screenshots, retyping and browser developer tools still work.
- Very large documents (many images) may exceed Vercel's response size limit.

Licensed under AGPL-3.0 (see LICENSE).
