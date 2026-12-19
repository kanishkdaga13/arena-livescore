# Arena Live

Live scores, fixtures, standings and the championship race for **Arena**, the inter-college sports fest of BITS Pilani, Hyderabad Campus.

It is a mobile-first PWA built with Next.js (App Router), TypeScript, Tailwind and shadcn-style components, on top of Supabase (Postgres, Auth, Realtime, Storage). It is designed to be deployed on Vercel.

> **About the data.** The seed is demo data built around past Arena editions. Sports, venues and the colleges that usually attend come from public sources. Every team, player, score and sponsor is made up. See [docs/research.md](docs/research.md) for what is verified and what is not.

## What's inside

**Public site**
- **Home.** Live matches first, with a pulsing LIVE badge. Then starting-soon countdowns, latest results, an announcements ticker and the championship top 5.
- **Match centre.** Per-sport scoreboards and stats, plus a live event feed that updates in realtime. Includes share and follow.
  - Cricket: ball by ball, overs, wickets, target and fall of wickets.
  - Football, hockey and other goal sports: goals and cards.
  - Basketball: quarters and fouls.
  - Kabaddi: raids and all-outs.
  - Set sports (volleyball, badminton, TT): rally points with set caps.
  - Tennis: games and tiebreaks.
  - Chess: boards. Snooker, pool and carrom: frames and racks.
  - Team ties: rubbers.
  - Swimming and athletics: heats with times and ranks.
  - Powerlifting: best lifts and totals.
  - Generic points sports such as kho-kho and frisbee.
- **Fixtures.** Filter by day, sport, venue, college and status.
- **Sport pages.** Category tabs, podium, group standings, a knockout bracket, heats, top performers and rules.
- **Championship leaderboard.** Medal table plus configurable points per placement and per-sport weights.
- **College, team and player pages.**
- **Follow.** Follow teams, colleges and matches and get web push alerts for start, key events and results.
- **Venue map** (Leaflet + OpenStreetMap), **gallery** with photos and YouTube, **news**, **rules**, and **info** (registration, contacts, sponsors, FAQ).
- **Polls and MVP voting.** One vote per device, enforced in the database.
- **Search** across teams, players, colleges, sports and news.
- **Big-screen mode** at `/bigscreen` for projectors: it auto-rotates live scores, results and the leaderboard.
- **Offline and weak wifi.** Pages fall back to the last cached copy and static assets are cache-first. Lists send only what cards need. A high-contrast daylight theme for reading in direct sun, a dark mode for evenings, and reduced-motion support. See the design plan notes in `app/globals.css`.

**Admin** (`/admin`)
- **Roles.** **Super admin** (everything), **Sport coordinator** (their sport's fixtures, teams and scorers) and **Scorer** (only the matches assigned to them). These rules are enforced by row-level security in the database, not just the UI.
- **Phone scorer.** Big tap targets per sport, a cricket ball pad, a player picker, a match clock, undo, and an end-of-match dialog. Results sheets are used for heats and individual events.
- **Scoring without signal.** Taps are kept on the phone and sent when the connection returns, in order and only once. If two phones score the same match, the second one catches up before its taps are saved. Starting, pausing and ending a match still need a connection.
- **Fixture generator.** Makes groups, a knockout or a league for a category, spreads the matches over the days and grounds you pick, and shows a preview before anything is saved. Team rest, other sports' matches and shared players are taken into account. It won't touch a category where play has begun. Heats are not generated.
- **Clashes.** Lists every ground, team and player booked twice. Saving a fixture that clashes shows a warning first.
- **Fixtures.** Create, edit and delete fixtures, set status (scheduled, live, delayed, completed, postponed, cancelled, walkover), and assign scorers.
- **Score corrections.** A correction requires a reason. Every change to matches, events, participants, roles and championship points is written to an **audit log**.
- **CSV import** for teams, players and fixtures.
- **Content and settings.** Announcements and news (pin, ticker), media uploads (resized in the browser before upload), polls and moderation, sponsors, FAQs, championship points config, adding sports and categories with a scoring template, and user roles.

**Derived data.** Standings, placements, bracket advancement and the leaderboard are computed by Postgres triggers and views from match results. Nothing is hand-maintained.

## Project layout

```
app/(site)/         public pages
app/admin/          admin pages and server actions (_actions/)
app/bigscreen/      projector mode
app/api/push/       push subscribe / follow endpoints
components/         UI (components/ui = shadcn-style primitives)
lib/scoring/        one scoring engine per template (event-sourced; undo = replay without the last event)
lib/fixtures/       draws, timetable and clash detection
lib/queries.ts      all public data reads
supabase/migrations schema, functions/triggers, RLS, realtime + storage
supabase/seed.sql   generated demo data
scripts/            seed generator and seed source data
public/sw.js        service worker (offline cache + push)
```

## Setup

### 1. Supabase

1. Create a project at [supabase.com](https://supabase.com). Pick the Mumbai region (`ap-south-1`): `vercel.json` runs the site there too, so the two are close to each other and to the crowd.
2. Apply the migrations in order. Pick one option:
   - With the CLI:
     ```bash
     npx supabase link --project-ref <your-project-ref>
     npx supabase db push
     ```
   - Or paste each file from `supabase/migrations/` into the SQL editor, oldest first.
3. Optionally load the demo data by running `supabase/seed.sql` in the SQL editor, or with `psql "$DATABASE_URL" -f supabase/seed.sql`. Match times are relative to when you load it, so some matches are live straight away. To rebuild the file after editing `scripts/seed-data.ts`, run `npm run seed:generate`.
4. Under **Authentication → URL configuration**, set the Site URL to your domain. Add `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback` for local dev) to the redirect URLs.
5. Realtime and the `media` storage bucket are set up by the migrations.

### 2. Environment

```bash
cp .env.example .env.local
npm run vapid:generate   # paste the keys into NEXT_PUBLIC_VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY
```

| Variable | Where it comes from |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | Same page. Server only, used to send push and store subscriptions. Never expose it. |
| `NEXT_PUBLIC_SITE_URL` | Your deployed URL, used for share links and metadata |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | `npm run vapid:generate` |
| `VAPID_SUBJECT` | `mailto:` address of the organisers |

### 3. Run locally

```bash
npm install
npm run dev
```

### 4. First super admin

1. Sign in once at `/login` (magic link or password) so your user exists.
2. In the Supabase SQL editor, run:

```sql
insert into public.user_roles (user_id, role)
select id, 'super_admin' from auth.users where email = 'you@example.com';
```

After that, grant other roles from **Admin → Users**. A user has to sign in once before they can be given a role.

### 5. Deploy to Vercel

1. Import the repo in Vercel.
2. Add the same environment variables.
3. Deploy.

Public pages are cached and revalidated every 10 to 60 seconds, and live scores reach open pages over Supabase Realtime, so traffic spikes hit the CDN rather than the database. The schedule, sport, gallery and big-screen pages depend on the address, so they can't be cached whole. Visitors share their data for 10 to 60 seconds instead.

**Live connections.** Supabase limits how many pages can be connected at once (see the limits of your plan). A page connects only while it is on screen and shows a match that is live, delayed or about to start. When the limit is reached, pages refresh every 20 seconds instead.

## Running the fest

- **Before.** Fill in **Admin → Settings**: fest dates, the registration link, and championship points per placement. Then import teams and players in that order from **Admin → Import**. CSV templates are on the page. Importing a players file twice adds nobody twice: the same name at the same college counts as one person.
- **Fixtures.** On **Admin → Clashes**, set how many matches each ground can hold at once (every ground starts at 1). Then use **Admin → Generate fixtures** for each category, or import a fixtures file. When the groups are finished, press the button there to put the qualifiers into the knockout.
- **Scoring.** Assign each scorer to their matches on the match's admin page. On match day they open **Admin → Score** on a phone. Every tap is an event, so **Undo** is always safe.
- **Corrections.** After a match ends, a coordinator can correct the result from the match's admin page with a reason. The change is logged and standings recompute automatically.
- **Push on iPhone.** Notifications only work after the site is added to the Home Screen (Share → Add to Home Screen). Android and desktop work in the browser.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm test` | Tests for scoring, offline taps, fixtures and the database functions (Vitest) |
| `npm run seed:generate` | Regenerates `supabase/seed.sql` |
| `npm run vapid:generate` | Creates push keys |

Type checks, lint and tests also run on GitHub for every push (`.github/workflows/ci.yml`).
