# Skyrdle

Skyrdle is an open source word game you can play on your AT Protocol account, storing your scores in your PDS! The official game is live at [skyrdle.com](https://skyrdle.com). Written entirely in TypeScript. PostgreSQL stores the puzzle schedule, daily games, shared games and player stats.

## Database setup

Set `DATABASE_URL` in `.env.local` and `skyrdle-admin/.env.local` to the same PostgreSQL connection URL. Run `bun install` in each project independently. From the root, `bun run db:init` creates tables and imports the bundled archive. The API also runs this initialization on startup. Existing puzzle numbers and stats are preserved. Run `bun run dev` from the root to start the web client and API.

For Docker Compose, put a URL-safe `POSTGRES_PASSWORD` in the root `.env` and run `docker compose up --build`. Compose keeps PostgreSQL in the `pgdata` volume on the private Compose network. The admin app needs network access to the same database.

## Puzzle recovery

The bundled archive covers #1–551. Puzzles #1–522 combine Kevin Marks’s records with 235 answers from public score records of authors found in [Bluesky’s Skyrdle search](https://bsky.app/search?q=skyrdle). When records disagreed on a missing answer, the majority of independent repositories also matched the original day's play. Existing archive entries were kept. Puzzles #441–447 have one source each. Puzzles #523–551 cover the outage.

Run `bun run db:recover` to refresh `src/archive.json` from [Kevin Marks’s public PDS](https://bsky.app/profile/kevinmarks.com), then run `bun run db:init`. Recovery follows all pages of `farm.smol.games.skyrdle.score`, verifies each guess against the game evaluator and accepts losses only when one dictionary entry matches. It retains prior answers, stops on conflicting answers, and stores only puzzle numbers and words. No player histories or scores are reconstructed.

Missing historical numbers return HTTP 404. The daily game response includes adjacent available numbers for archive navigation. Initialization fills unscheduled days from today through December 31, 2029 using a randomized selection from `src/answers.json`. It skips words already in the database and keeps existing assignments, except when a newly imported historical answer duplicates a future automatic selection. In that case it replaces the unplayed future selection. Admin scheduling replaces the earliest future automatic selection, then appends after the calendar when no automatic slots remain. Public game stats list only past answers. If the schedule runs out, the API cycles through the recovered answers and saves the selection for that day.

Run `bun run test --run` for the suite. Set `TEST_DATABASE_URL` to include the PostgreSQL integration test, which creates and removes its own schema.

# Sub-projects

* `skyrdle-admin` - Admin tools to help manage the game
* `skyrdle-native` - React Native app for iOS & ANdroid

# Server hardening notes

The API can verify DID-bound write requests through `verifyDidRequest` in `createApp`. Set `SKYRDLE_REQUIRE_VERIFIED_DID_WRITES=true` once clients send a verifiable request token. `SKYRDLE_AUTH_BYPASS_TOKEN` can also be used with `Authorization: Bearer <token>` and `X-Skyrdle-Did`.
