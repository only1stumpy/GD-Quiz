-- Additive analytics schema for Stage 1; existing Stage 0 rows stay intact.
ALTER TABLE "events" ADD COLUMN "source" TEXT;
CREATE TABLE "search_console_metrics" (
  "day" DATE NOT NULL,
  "dimension" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "clicks" INTEGER NOT NULL,
  "impressions" INTEGER NOT NULL,
  "position" DOUBLE PRECISION NOT NULL,
  CONSTRAINT "search_console_metrics_pkey" PRIMARY KEY ("day","dimension","key"),
  CONSTRAINT "search_console_metrics_dimension_check" CHECK ("dimension" IN ('property','query','country'))
);
CREATE INDEX "search_console_metrics_dimension_day_idx" ON "search_console_metrics" ("dimension","day");
