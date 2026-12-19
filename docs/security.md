# Security

A review of Arena for common web security problems, what was fixed, and the settings to check
on the hosted services. Each fix has a test in `tests/database.test.ts` or `tests/security.test.ts`.

## What was already safe

- **SQL injection.** Every database call goes through supabase-js, which sends values separately
  from the query, and the database functions use parameters. The few filters built from strings
  (`.or(...)`) only ever contain ids that came from the database. Search strips `%` and `_`.
- **XSS (scripts injected into pages).** React escapes all text. News and rules use a small
  markdown renderer that never outputs HTML. The only `dangerouslySetInnerHTML` is a fixed theme script.
- **Who can change what.** Row level security in Postgres decides every write, so a scorer cannot
  edit another sport's match even by calling the API directly.
- **Secrets.** The service role key is only read in files marked `server-only`, and `.env*` is ignored by git.
- **Open redirects after sign-in.** `next` is limited to paths on this site.

## What was fixed

| Problem | In plain words | Fix |
|---|---|---|
| Vote stuffing | Anyone could call the vote function straight from the browser console with a new made-up device id each time and add thousands of MVP votes. | Votes now go through `/api/vote` on the server, which allows 60 votes a minute and 600 an hour per network. The database refuses votes from browsers. |
| No rate limits | The push sign-up endpoints could be called in a loop to fill the database. | Per-network limits on `/api/push/subscribe` and `/api/push/follow`, counted in the database (`hit_rate_limit`) so they hold across servers. |
| Cross-site requests | The JSON endpoints read the body whatever its type, so another website could make a visitor's browser post to them. | Every API POST checks that the `Origin` is this site (`sameOrigin`). Server actions already do this. |
| Dangerous links | Admin link fields (rulebook, registration, sponsor website, stream, photos) accepted `javascript:` and `data:` links. | Links must start with `https://`, `http://` or `/`, checked in the forms and by the database. |
| Uploads | Any staff member could upload any file of any size to the public media bucket, including HTML or SVG with scripts. | The bucket accepts images only (WebP, JPEG, PNG, GIF, AVIF), up to 10 MB. |
| Unchecked action arguments | `addMedia`, `togglePost` and `updatePoll` passed whatever the caller sent to the database, so a caller could set extra columns. | Each checks its arguments with zod and passes only known fields. Match times are checked before use. |
| Audit log | A coordinator could read the match history of every sport. | Coordinators see only their own sports. |
| Missing security headers | No HTTPS-only rule, and the site could be framed by another site (clickjacking). | `Strict-Transport-Security`, a Content Security Policy, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. |
| Weak sign-in settings | No password length rule or sign-in rate limits in the local config. | `supabase/config.toml` sets them. Copy them to the hosted project (below). |

## Passwords

The app never sees or stores passwords. Supabase Auth stores them as bcrypt hashes, and most staff
sign in with an email link instead. What matters is the settings on the hosted project.

## Settings to check on the hosted services

These are not in the code, so set them by hand.

**Supabase dashboard → Authentication**
- URL Configuration: Site URL is the real `https://` address, and Redirect URLs list only
  `https://<your-domain>/auth/callback` (remove any `localhost` entry in production).
- Providers → Email: minimum password length 10, require lowercase, uppercase and digits.
  Turn on "Secure email change" and "Secure password change".
- Rate Limits: keep email sends, sign-ins and verifications low (the values in `config.toml`).
- Turn on leaked password protection if the plan has it.
- Use your own SMTP for sign-in emails during the fest: the built-in sender allows only a few emails an hour.

**Supabase → Project Settings → API**
- Never put the `service_role` key in a `NEXT_PUBLIC_` variable. If it was ever shared or committed, rotate it.

**Vercel**
- HTTPS is automatic and HTTP redirects to it. Add the custom domain there, not through another proxy,
  so the visitor address used for rate limits (`x-real-ip`) stays trustworthy.
- `NEXT_PUBLIC_SUPABASE_URL` must be set at build time: the Content Security Policy is built from it.

## Known limits

- Anonymous voting can never be fully cheat-proof: one person with many networks or devices can still
  vote more than once. For one vote per person, require sign-in to vote.
- Students on campus wifi share a few public addresses, so the vote limits are generous on purpose.
  Change `PER_MINUTE` and `PER_HOUR` in `app/api/vote/route.ts` if needed.
- The Content Security Policy allows inline scripts, because nonces would turn off the static page
  caching that keeps the site fast. It still blocks framing, plugins and loading code from other sites.
