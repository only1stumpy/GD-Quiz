import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { adminConfigured } from "@/lib/admin-auth";
import prisma from "@/lib/db";
import { getGscPreviewStatus } from "@/lib/search-console-oauth";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };
const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Chisinau", year: "numeric", month: "2-digit", day: "2-digit" });
type Visits = { day: string; visits: number; started: number; finished: number };

export async function GET(request: NextRequest) {
    const token = process.env.GDQUIZ_REPORTING_TOKEN;
    if (process.env.VERCEL_ENV !== "production" || !token || token.length < 43) {
        return new NextResponse(null, { status: 404, headers });
    }
    const actual = Buffer.from(request.headers.get("authorization") ?? "");
    const expected = Buffer.from("Bearer " + token);
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        return new NextResponse(null, { status: 401, headers });
    }

    const now = new Date();
    const dateParts = dayKey.formatToParts(now);
    const today = ["year", "month", "day"].map((part) => dateParts.find((x) => x.type === part)?.value).join("-");
    const since = new Date(now.getTime() - 43 * 86400_000);
    const [events, search, google] = await Promise.allSettled([
        prisma.$queryRaw<Visits[]>`
            SELECT (created_at AT TIME ZONE 'Europe/Chisinau')::date::text AS day,
                   COUNT(*) FILTER (WHERE name = 'visit')::int AS visits,
                   COUNT(*) FILTER (WHERE name = 'quiz_started')::int AS started,
                   COUNT(*) FILTER (WHERE name = 'quiz_finished')::int AS finished
            FROM events
            WHERE created_at >= ${since} AND name IN ('visit', 'quiz_started', 'quiz_finished')
            GROUP BY 1 ORDER BY 1
        `,
        prisma.searchConsoleMetric.findMany({
            where: { dimension: "property" }, orderBy: { day: "desc" }, take: 42,
            select: { day: true, clicks: true, impressions: true },
        }),
        getGscPreviewStatus(),
    ]);
    return NextResponse.json({
        today,
        release: { version: "1.3.0", changedOn: "2026-12-11", visitsReliableFrom: "2026-12-12" },
        health: {
            adminConfigured: adminConfigured(), eventsReadable: events.status === "fulfilled",
            searchReadable: search.status === "fulfilled", connectionReadable: google.status === "fulfilled",
            lastSearchImport: google.status === "fulfilled" ? google.value?.lastImportAt ?? null : null,
            googleAccessUntil: google.status === "fulfilled" ? google.value?.expiresAt ?? null : null,
        },
        visits: events.status === "fulfilled" ? events.value.filter((row) => row.day < today) : null,
        search: search.status === "fulfilled"
            ? search.value.map((row) => ({ ...row, day: row.day.toISOString().slice(0, 10) }))
            : null,
    }, { status: events.status === "rejected" ? 503 : 200, headers });
}
