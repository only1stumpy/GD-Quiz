-- Apply to an explicitly selected database. Does not alter existing tables.
CREATE TABLE "events" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "attempt_id" UUID NOT NULL,
  "mode" TEXT NOT NULL,
  "language" TEXT NOT NULL,
  "level_count" INTEGER,
  "score" INTEGER,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "events_attempt_id_name_key" UNIQUE ("attempt_id", "name"),
  CONSTRAINT "events_score_check" CHECK (
    "score" IS NULL OR ("level_count" IS NOT NULL AND "score" BETWEEN 0 AND "level_count")
  )
);
CREATE INDEX "events_created_at_idx" ON "events" ("created_at");
