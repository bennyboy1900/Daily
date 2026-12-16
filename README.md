# knack — daily games for your senses

A free daily game hub: twenty short games in three shelves (basic perception games, trivia, numbers & data), a daily mix, leaderboards, an archive, streaks and a private Content Studio. No ads, no accounts, no paywall. The name **knack** is provisional and lives in `src/lib/brand.ts`.

## What's in it

**Basic games** (generated from the date, no content needed)

| Game | You do | Scored on |
| --- | --- | --- |
| **color** | Recreate a briefly shown color with hue / saturation / brightness sliders | Perceptual distance in OKLab |
| **time** | Watch an animation bloom open, then hold for the same duration (hold timer in hundredths) | Relative (log) error |
| **pattern** | Swap misplaced tiles back into a 2D gradient (4×4 up to 8×8 by difficulty) | Speed + move efficiency, partial credit if unsolved |
| **dots** | Estimate how many dots flashed up (v2: plain, waves, one colour, spinning, combos) | Relative (log) error |
| **flash** | Tap the tiles that lit up (v2: all at once, waves, trail, decoys) | F1² (tapping everything never pays) |
| **spot** | Mark where a dot blinked | Normalized distance with touch tolerance |
| **speed** | Match a ball's speed with a slider (v2: lines, circles, spirals, figure eights, two balls) | Relative (log) error |
| **ratio** | Estimate shares of an exact shape (v2: rings, hexagons, nested shapes, multi-colour splits) | Percentage points |
| **difference** | Say how many percent larger (by area) one shape is than the other; unlocks at a 7-day streak | Relative (log) error of the size ratio |

**Trivia** and **Numbers & data** (built from sourced content, see *Content system*)

| Game | You do | Scored on |
| --- | --- | --- |
| **price** | Guess what something cost in its own year, or what a real auction lot sold for (category badge, log tape dial) | Log error, `ln 1.25` histogram buckets |
| **match** | Place 8 numbers (3 decoys) on 5 facts; the first two wrong placements are flagged, then you play blind | Per fact: 10 / 7.5 / 5 after 0 / 1 / 2 flags, wrong 1 |
| **when** | Spin a timeline to the year | Tolerance grows with age of the event |
| **higher** | Pick the higher of two, optionally say how many times | Correct pick 5.5–10 by ratio error, wrong pick ≤ 3 |
| **trend** | Draw how a real series continued | Normalised MAE vs. the series' range |
| **bars** | Size bars against a given anchor, or split 100 % | Log-ratio error / total-variation distance |
| **slice** | Split a donut that always sums to 100 % | Total-variation distance |
| **percent** | Turn a dial to a share | Percentage points |

Every game has five rounds (1.00–10.00 points each, max 50.00), a daily (same for everyone, UTC, fixed difficulty ramp), unlimited random play with Easy / Normal / Hard, an archive and a leaderboard. The **daily mix** (v2 from 2026-12-17) picks five random games from all shelves, each with its own content. *match* is left out of the mix: its five rounds share one board, which doesn't fit a single mix slot.

**Geography** is an announced shelf.

**Retired games.** *auction* was merged into *price* (from 2026-12-17 a price daily mixes in 1–3 auction lots); *order*, *range* and *pyramid* were removed. `RETIRED_GAMES` in `src/games/types.ts` maps the old ids, so old links, stored results and content items still resolve. Past dailies stay unchanged: every new generator is a new version scheduled from 2026-12-17, and `gameVersion` is never bumped because it is part of the daily seed.

**Photos.** Every price round shows a photo (from 2026-12-17 price rounds without a licensed image are left out): `python3 scripts/content/item_images.py` finds a freely licensed Commons photo for auction lots (artworks only if public domain; other lots as "reference photo" of the same model) and one "symbol image" per everyday price series. `python3 scripts/content/theme_images.py` picks one fitting photo per question theme (solar power, Nobel Prize, Tesla, Falcon 9 …) for the data and trivia backgrounds. Credits are not shown in the game; `/sources` lists every photo with author, licence and file page, and the data sources.

**Variety (from 2026-12-17).** A daily never repeats a series, dataset or subject when the pool allows (`pickByCurve(…, diverse)`), match boards use five different clue templates, and the daily mix is five random games from all shelves. The graph game added monthly Steam player counts, share prices, space launches and US fuel prices (TidyTuesday, pinned) and dropped most slow demographic lines.

**Around the games.** Every basic game starts with ready · set · go, and the memory games (color, dots, flash) show a hundredths timer. Intros show a level-aware preview, and *How to play* is a step-by-step walk-through. Data games show a public-domain background image per topic (`python3 scripts/content/topic_images.py` picks them from Commons and stores credit and licence in `src/content/data/topic-images.json`) and end with a round recap. `/streak` shows a calendar, stats and rewards: colour palettes at 3, 14, 30 and 60 days and the *difference* game at 7 (locked on the server too). Home has a cards / grid / list switch and a feedback box.

## Stack

Next.js 16 (App Router, route handlers, `proxy.ts`) · React 19 · TypeScript (strict) · Tailwind CSS 4 + CSS design tokens · Motion · Upstash Redis · Lucide + custom SVG icons · Vitest · Playwright.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Without Upstash credentials the app runs in **local development mode**: everything works, but data is kept in memory and is lost when the server restarts. The footer and the Studio say so.

```bash
npm test             # 217 unit tests incl. a 15-player simulation (in-memory only)
npm run typecheck
npm run build
npm run e2e          # Playwright on desktop, iPad portrait/landscape and iPhone (builds first)
```

Playwright uses the browser that matches `@playwright/test`; if you have none, run `npx playwright install chromium` once. The e2e run creates a throwaway admin password hash for its own test server (`e2e/admin-test-credentials.ts`).

## Environment variables

Copy `.env.example` to `.env.local`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | production | Upstash REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | production | Upstash REST token (server only, never sent to the browser) |
| `PLAYER_COOKIE_SECRET` | recommended | ≥16 random chars to sign the anonymous player cookie (`openssl rand -base64 32`). If missing, a key derived from the Redis token is used. |
| `ADMIN_PASSWORD_HASH` | for /admin | scrypt hash from `npm run admin:setup`. Without it the Studio stays locked. |
| `KEY_NAMESPACE` | optional | Prefix for all Redis keys. Default: none in production, `pv` on Vercel preview deployments. |
| `NEXT_PUBLIC_SITE_URL` | optional | Used in share texts outside the browser |

### Upstash

1. Create a free Redis database at <https://console.upstash.com> (pick the region closest to your Vercel functions, e.g. `eu-central-1` for Frankfurt).
2. Open the database → **REST API** → copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. Or, on Vercel: **Storage → Marketplace → Upstash for Redis**, which injects the two variables automatically (check the names match the ones above).

Typical cost: one played round ≈ 8–10 Redis commands (stats, raw answer and analytics are one atomic `MULTI`). Content is read once per instance and cached for 30 s. For 10–20 testers the free tier is far from its limits.

## Content Studio (`/admin`)

1. Run `npm run admin:setup`. It prints a random password and its scrypt hash **once**. Keep the password in a password manager.
2. Set only the hash as `ADMIN_PASSWORD_HASH` (Vercel → Settings → Environment Variables, Production; use a different one for Preview if you like) and redeploy.
3. Open `/admin` (discreet "Studio" link in the footer).

Security: scrypt (N = 2¹⁵) with constant-time comparison; random 256-bit session token, only its SHA-256 stored in Redis (12 h); httpOnly, SameSite=Strict, Secure cookie; every change needs a same-origin request **and** the per-session CSRF token; failed logins are rate limited globally (10 per 15 min, 50 per day) without storing IP addresses; sign-out deletes the session. `/admin` is `noindex`.

Sections: **Overview** (KPIs, content warnings), **Analytics** (date range and mode filters, players new/returning, starts, completions, abandonment by round, per-game scores, difficulty flags, CSV/JSON export of analytics and raw answers with per-export player aliases), **Games**, **Content library** (search, filter, edit as a new version, version history, duplicate hints), **Import** (CSV/JSON, validation preview, persistent, history), **Review queue** (A approve · E edit · R reject · S skip · F flag), **Daily calendar** (published / prepared / missing per day, 7 or 30 days, prepare, recompose future unplayed days only, daily detail), **Images**, **Players** (counts, delete a player's data), **System health**, **Settings**.

## Content system

* One model for all knowledge games (`src/content/types.ts`): `fact`, `event`, `price`, `auction`, `series`, `group`, `distribution`, `pyramid`. Every item has `id`, `v` (version), `source` (name, URL, retrieved date, license, dataset version, caveats), `status` (approved / pending / flagged / rejected / archived), `difficulty` 1–5, `addedAt` and a review record.
* **Nothing is invented.** Numbers come from pinned public datasets or from hand-entered, cited entries. Items without a complete source can't be approved (enforced in `src/content/validate.ts`, the import and the review queue).
* Pipeline: `npm run content:fetch` downloads the datasets pinned in `scripts/content/sources.json` (git commits of OWID energy/CO₂, UN WPP 2024, TidyTuesday sets, datahub) into `.content-cache/`; `npm run content:build` normalises, dedupes, assigns difficulty and writes `src/content/data/*.json`; `python3 scripts/content/wiki_lists.py` transcribes auction results from pinned revisions of Wikipedia's "List of most expensive …" articles (paintings, sculptures, photographs, cars, watches, coins, sports cards; auction sales only, private sales and rows without an exact price or month skipped) into `scripts/content/curated/auctions.src.json`, and reads the licence of every image those lists show from its file page into `images.src.json`; `python3 scripts/content/curate.py` then builds `curated.json` offline. Only files with a public-domain licence template are used (PD-US-only and CC files are skipped); where the image may show another version, a copy or the same card design rather than the sold object, it is marked `kind: "reference"`.
* Auction price wording follows the source: "including the buyer's premium" only for lists that state it (photographs, cars, watches); otherwise the question asks for the sale price as reported (`priceKind: "reported"`).
* At runtime the shipped JSON is merged with everything saved in the Studio (Redis); the newest version of an id wins. Edits never mutate a version.
* Images: Wikimedia Commons / public domain only, with credit, license and file page stored and shown on the image; photos of a similar object must be `kind: "reference"` and are labelled "reference photo".

Approved items per game as of the content build of PR 2 (honest numbers; the brief's targets in brackets):

| price (+ auction lots) | match | when | percent | trend | bars | slice | higher |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 335 + 353 (150–450) | 646 (450) | 748 (450) | 588 (450) | 1239 (365) | 539 (365) | 568 (365) | 207 |

Items added on 2026-12-17 (the auction expansion; Billboard No. 1s, Eurovision winners, first spaceflights, Tour de France, volcano heights, Pixar running times, film budgets, 1950 population and life expectancy, wind/hydro/gas shares, under-15 shares) carry `addedAt: 2026-12-17`, so dailies of earlier days keep exactly the pool they were built from. 51 auction lots show a public-domain image; artists still in copyright (Picasso, Warhol, Bacon …) keep the typographic card. Known data caveats are handled in `build.py` (for example Alan Shepard and Yang Liwei are left out of the spaceflight questions because the dataset's dates don't match the record). The Studio warns when a pool runs low.

## Dailies, manifests and archive

* Basic games are a pure function of the date (seeded PRNG, versioned generators).
* Content dailies are **frozen in a manifest** the first time they are needed (a player opens it, the Studio prepares it, or the archive asks for it): rounds are generated deterministically from date + approved pool (only items with `addedAt` ≤ date), stored with `SET NX` including the full content snapshot, and never rewritten once published. Later edits and imports can't change a past daily; archive replays read the same manifest.
* Items used in a daily are not reused for 240 days while the pool allows (falls back to the full pool rather than failing a day). Mix content excludes the same day's regular dailies.
* Dailies are **planned 30 days ahead**: a Vercel cron job (`vercel.json`, daily 00:15 UTC) calls `/api/cron/plan`, and "Plan next 30 days" in the Studio does the same. Set `CRON_SECRET` in Vercel, which then sends it as a bearer token; without it the route refuses every call. Nothing depends on the job: a day nobody planned is built on first access. Future unplayed days can be recomposed.
* **Dailies never run dry.** Content is kept out for 240 days after use; when the pool can't fill a day, the cooldown shrinks step by step (180, 120, 90, 60, 30, 14, 7, 0 days), so the questions used longest ago come back first. Simulated for two years of every content game and the mix: no day failed.
* **Archive:** "All games" shows per day how many dailies you played; pick a day (tap, arrow keys, ‹ › or swipe for months) and every game of that day is one tap away.

## Deploy to Vercel

1. Push this repository to GitHub and import it at <https://vercel.com/new> (framework preset: Next.js, no build settings to change).
2. Add `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `PLAYER_COOKIE_SECRET` and `ADMIN_PASSWORD_HASH` for **Production** and **Preview**.
3. Deploy. Every pull request gets a preview deployment automatically.

**Preview vs. production:** preview deployments automatically write under the `pv:` key prefix, production under `k1:`, so even when both point at the same Upstash database, preview play never touches real leaderboards, stats or content. For full isolation use a second Upstash database for Preview. Set `KEY_NAMESPACE` to override.

The cron job only plans ahead; dailies work without it. Check a deployment yourself: open `/`, play one round, and confirm `/admin` → System health shows "Upstash Redis (persistent)".

## Migration from phase 1

No data migration is needed. Existing keys (`k1:player…`, `k1:stats…`, `k1:lb…`) keep their format; new features only add keys. The mix switches to v2 on 2026-12-17, so earlier mix dailies stay reproducible as v1. Content-game archives start on 2026-12-16. Do **not** flush the production database.

## Backup

* Content: signed in to the Studio, `GET /api/admin/export?kind=content&format=json`. The shipped JSON in `src/content/data/` is the baseline; Studio edits live under `k1:content:*`.
* Scores and analytics: Upstash → database → **Backups** (on paid plans) or an RDB export with `redis-cli --rdb`. Raw answers and analytics expire after 400 days.

## How it works

### Project layout

```
src/
  app/                 routes: / · /play/[run] · /leaderboard · /archive · /api/*
  proxy.ts             issues the signed anonymous player cookie on first page view
  games/
    types.ts           GameCore contract (generator, scorer, validator, aggregator, versions)
    cores.ts           server-safe registry, daily / mix / random round builders, seeds
    meta.ts            names, accents, categories (everything that lists games reads this)
    registry.tsx       lazy-loaded play/result/mini UI per game (code-split)
    previews.ts        home-card preview stacks (real HTML/SVG, no screenshots)
    <game>/core.ts     pure logic: generator + scoring + answer validation + stats
    <game>/ui.tsx      Play, Result and Mini components
    <game>/preview.tsx three mini panels for the card stack
  components/          home, shell (intro, tutorial, rounds, final), nav, ui primitives
  server/              store (Upstash + in-memory), runs, community stats, leaderboards, streaks
  lib/                 rng, color math, scoring curves, daily dates, API types, hooks
  i18n/                all copy (en); add a language by adding a sibling file
```

### Daily system

* Daily date = UTC. Seed = `date:game:g{gameVersion}:gen{generatorVersion}` → `cyrb128` hash → `sfc32` PRNG (`src/lib/rng.ts`). `Math.random` is never used for dailies.
* Generators produce all five rounds at once, so sets can be varied (e.g. five colors from five hue sectors).
* Generators and scorers are **versioned** with a `since` date (`generatorSchedule`, `scoringSchedule`). Never edit a published version; add a new one so past dailies stay reproducible.
* The mix uses its own seed (`date:mix:m1:…`), so its tasks differ from the regular dailies; round *n* uses difficulty step *n* of that game.

### Runs, anti-cheat, fairness

* The server builds a run (all five challenges) and only sends the **current** round. Withheld data (e.g. the exact ratio percentage) is stripped until you answer.
* Answers are validated and **scored on the server** with the run's scoring version. Rounds must be answered in order; re-submitting a round is idempotent; a per-run lock prevents double processing.
* One official run per player, game and day (`SET NX`), resumed after a refresh or a closed tab. The official result is written with `HSETNX`, so it can only count once.
* Pattern times are capped by the time the server observed. Archive replays and random runs never touch leaderboards, community stats or streaks.
* Rate limits per player for starts, answers and name changes. Names are validated and filtered server-side.
* Honest limit: memory/perception games must show their target in the browser, so a determined person can read it from the DOM. The protection is proportionate for a free casual game.

### Identity and streaks

An anonymous, HMAC-signed, HttpOnly cookie identifies the player; all data lives in Redis. A streak day counts once any official daily or the mix is finished; missing a UTC day resets it to 1 on the next completion. Clearing browser data loses the identity — the footer says so. Accounts / cross-device sync can be layered on later by mapping an account to the existing player id.

### Community data

Aggregates are incremented atomically per answer (`HINCRBY`/`HINCRBYFLOAT`): counts, score sums, game-specific sums, histogram and heatmap buckets, and a score histogram for percentiles. Each official answer is also stored raw (`k1:ans:{date}:{run}:r{n}`: player id, answer, score, time, game, content id@version) so the knowledge games can show medians, curves and p25–p75 bands. Thresholds (`src/lib/api-types.ts`): averages from 3 players, distributions from 5, percentiles from 10; below 10 the result says "small sample". Below 3 the UI says "Be among the first to play". No community numbers are ever invented; random and archive play never enter them. Match shows community stats only after the whole board.

### Privacy

Pseudonymous player ids only; no IPs, user agents, locations or fingerprints are stored, and no third-party analytics run. `/privacy` explains what is kept and lets a player delete everything tied to their id (`DELETE /api/me`), including their feedback; anonymous aggregate counters stay.

### Feedback

The box at the bottom of home posts to `/api/feedback` (same-origin only, 6 per hour). Entries store a kind (idea, game, bug, other), the text, an optional contact and a hash of the player id (never the id itself), capped at 5000. The Studio's *Feedback* section lists them, marks them new / read / done and deletes them.

### Leaderboards

Redis sorted sets per day and run. Ties are broken by earlier completion (encoded in the sort key). The all-time board ranks the **average official score** of players with at least 3 dailies; equal averages share a rank.

### Redis keys (`k1:` prefix)

```
k1:player:{pid}                    hash: name, streak, longest, lastDate, best:{run}
k1:player:{pid}:days               set of completed daily dates
k1:player:{pid}:daily:{run}        hash: date → official result (HSETNX)
k1:player:{pid}:replay:{run}       hash: date → best archive replay
k1:player:{pid}:practice           hash: random-mode plays / best / sum
k1:run:{id}                        run state (TTL 3 days)
k1:active:{date}:{run}:{pid}       the one official run of that day (TTL 3 days)
k1:stats:{date}:{run}:r{n}         round aggregates
k1:stats:{date}:{run}:final        total aggregates
k1:lb:{date}:{run}                 daily leaderboard (sorted set)
k1:lt:{run}:sum|n|avg              all-time aggregates / ranking
k1:rl:{bucket}:{pid}:{window}      rate-limit counters (expire)
k1:ans:{date}:{run}:r{n}           raw official answers (pid → JSON, 400 days)
k1:manifest:{date}:{run}           frozen content daily
k1:content:head|v:{id}|used:{game}|imports|rev   Studio content, versions, cooldown, import log
k1:an:day:{date}|active:{date}|first             analytics counters (400 days)
k1:admin:session:{sha256}|settings               Studio sessions and settings
k1:feedback                        hash: feedback id → JSON
```

Preview deployments use `pv:k1:` instead of `k1:`.

## Adding a game

1. Create `src/games/<id>/core.ts` implementing `GameCore` (generator v1, scorer v1, `parseAnswer`, `contribute`).
2. Add `ui.tsx` (Play / Result / Mini) and `preview.tsx` (three mini panels).
3. Add the id to `BASIC_IDS` / `TRIVIA_IDS` / `DATA_IDS`, register it in `cores.ts`, `meta.ts`, `previews.ts`, `registry.tsx`, and add its copy to `src/i18n/games.en.ts`.
4. Content games set `content: true` and read from `ctx.pool`; list which item types feed them in `TYPE_GAMES` (`src/content/validate.ts`).

It then appears on the home page, in the sidebar, random game, leaderboards, archive and (if `mixable`) the daily mix. Estimation games can reuse `Histogram` and the ratio-bucket helpers.

## Known gaps

* price is mostly dataset-based (Big Mac, US gas, film budgets, gold) plus one hand-verified item (the White House, $232,371.83, 1792–1800).
* Wikimedia's API rate-limits this build environment, so image licences are read from the file pages instead (`wiki_lists.py`).
* Geography games are not built yet.
* The card → panel transition is an enter animation on the game page, not a true cross-route shared-element morph.
* Sound is intentionally absent.
