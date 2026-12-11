-- Stage 1: server-side Global Demonlist catalog. Apply before deploying the app.
CREATE TABLE "demonlist_levels" (
  "id" INTEGER NOT NULL,
  "placement" INTEGER NOT NULL,
  "name" TEXT NOT NULL,
  "holder" TEXT NOT NULL,
  "payload" JSONB NOT NULL,
  CONSTRAINT "demonlist_levels_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "demonlist_levels_placement_positive" CHECK ("placement" > 0)
);
CREATE INDEX "demonlist_levels_placement_id_idx" ON "demonlist_levels" ("placement","id");
