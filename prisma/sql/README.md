# Stage 0 analytics

Apply `add-events.sql` once to the target Postgres database before deploying analytics. The repository has no existing Prisma migration history, so this additive SQL deliberately does not recreate or modify `Seed`. For Vercel Preview, provision an isolated database with the schema in `prisma/schema.prisma` and set `GDQUIZ_PREVIEW_DATABASE_URL` for Preview (never a production connection string). Previews without this variable cannot write to the database. Production still uses the existing Prisma Accelerate configuration and is not modified by Preview.

- `quiz_started`: a playable seed loads.
- `quiz_finished`: all levels are ranked and submitted. Score counts levels in the exact correct position.
- `share_clicked`: a friend-quiz link is successfully copied.
- `seed_opened`: a seed loads outside the usual new-game navigation in the current tab, including bookmarked links and reloads. Not proof of an external referral.

A random per-attempt ID joins start and finish and deduplicates events. No raw seed, IP address, user agent or persistent visitor identifier is written to `events`. The existing Redis rate limiter uses the request IP for throttling.
