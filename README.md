# knack — daily games for your senses

A free daily game hub: eight short perception, memory and estimation games, a daily mix, leaderboards, an archive and streaks. No ads, no accounts, no paywall. The name **knack** is provisional and lives in `src/lib/brand.ts`.

## What's in it

| Game | You do | Scored on |
| --- | --- | --- |
| **color** | Recreate a briefly shown color with hue / saturation / brightness sliders | Perceptual distance in OKLab |
| **time** | Watch an organic animation, then hold for the same duration | Relative (log) error |
| **pattern** | Swap misplaced tiles back into a 2D gradient | Speed + move efficiency, partial credit if unsolved |
| **dots** | Estimate how many dots flashed up | Relative (log) error |
| **flash** | Tap the tiles that lit up | F1² (tapping everything never pays) |
| **spot** | Mark where a dot blinked | Normalized distance with touch tolerance |
| **speed** | Match a ball's speed with a slider | Relative (log) error |
| **ratio** | Estimate the bright share of an exact shape | Percentage points |

Every game has five rounds with a rising difficulty curve, 1.00–10.00 points per round (max 50.00), a daily mode (same for everyone, UTC), an unlimited random mode with easy / normal / hard, an archive and a leaderboard. The **daily mix** picks five different games each day with its own seeds, leaderboard, stats and archive.

**Geography** and **trivia** are prepared categories (labelled "coming soon"); nothing in them is faked.

## Stack

Next.js 16 (App Router, route handlers, `proxy.ts`) · React 19 · TypeScript (strict) · Tailwind CSS 4 + CSS design tokens · Motion · Upstash Redis · Lucide + custom SVG icons · Vitest · Playwright.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000
```

Without Upstash credentials the app runs in **local development mode**: everything works, but data is kept in memory and is lost when the server restarts. The footer says so.

```bash
npm test             # unit tests: generators, scoring, streaks, submissions, names
npm run typecheck
npm run build
npm run e2e          # Playwright on desktop, iPad portrait/landscape and iPhone (builds first)
```

Playwright uses the browser that matches `@playwright/test`; if you have none, run `npx playwright install chromium` once.

## Environment variables

Copy `.env.example` to `.env.local`.

| Variable | Required | Purpose |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | production | Upstash REST endpoint |
| `UPSTASH_REDIS_REST_TOKEN` | production | Upstash REST token (server only, never sent to the browser) |
| `PLAYER_COOKIE_SECRET` | recommended | ≥16 random chars to sign the anonymous player cookie (`openssl rand -base64 32`). If missing, a key derived from the Redis token is used. |
| `NEXT_PUBLIC_SITE_URL` | optional | Used in share texts outside the browser |

### Upstash

1. Create a free Redis database at <https://console.upstash.com> (pick the region closest to your Vercel functions, e.g. `eu-central-1` for Frankfurt).
2. Open the database → **REST API** → copy `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`.
3. Or, on Vercel: **Storage → Marketplace → Upstash for Redis**, which injects the two variables automatically (check the names match the ones above).

Typical cost: one played round ≈ 6–8 Redis commands (stats are a single atomic `MULTI` per answer). Nothing polls; slider movement never hits the server.

## Deploy to Vercel

1. Push this repository to GitHub and import it at <https://vercel.com/new> (framework preset: Next.js, no build settings to change).
2. Add `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` and `PLAYER_COOKIE_SECRET` for **Production** and **Preview**. Use a separate Upstash database for previews if you don't want test scores on the real leaderboards.
3. Deploy. Every pull request gets a preview deployment automatically.

No cron job is needed: dailies are generated deterministically on demand.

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

Aggregates are incremented atomically per answer (`HINCRBY`/`HINCRBYFLOAT`): counts, score sums, game-specific sums (average color in OKLab, average duration…), histogram and heatmap buckets, and a score histogram for percentiles. Averages appear from 3 players, histograms, heatmaps and percentiles from 10 (`src/lib/api-types.ts`). Below that the UI says "Be among the first to play". No community numbers are ever invented. Stats are only returned after you answered.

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
```

## Adding a game

1. Create `src/games/<id>/core.ts` implementing `GameCore` (generator v1, scorer v1, `parseAnswer`, `contribute`).
2. Add `ui.tsx` (Play / Result / Mini) and `preview.tsx` (three mini panels).
3. Add the id to `GAME_IDS`, register it in `cores.ts`, `meta.ts`, `previews.ts`, `registry.tsx`, and add its copy to `src/i18n/games.en.ts`.

It then appears on the home page, in the sidebar, random game, leaderboards, archive and (if `mixable`) the daily mix. Estimation games can reuse `Histogram` and the ratio-bucket helpers.

## Known gaps

* The card → panel transition is an enter animation on the game page, not a true cross-route shared-element morph.
* Sound is intentionally absent.
