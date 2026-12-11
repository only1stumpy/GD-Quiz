import "server-only";
import { Prisma } from "@prisma/client";
import prisma from "@/lib/db";

type VisitDay = { day: string; visits: number };
type Source = { source: string; visits: number };
type Funnel = { mode: string; started: number; completed: number; averageScore: number | null };
type SearchDay = { day: Date; clicks: number; impressions: number; position: number };
type SearchGroup = { key: string; clicks: number; impressions: number; position: number | null };

export async function getAdminMetrics() {
    const since = new Date(Date.now() - 28 * 86400000);
    const [visits, sources, funnel, actions, lastSearchDay, gameEvents] = await Promise.all([
        prisma.$queryRaw<VisitDay[]>`
            SELECT (created_at AT TIME ZONE 'UTC')::date::text AS day, COUNT(*)::int AS visits
            FROM events WHERE name = 'visit' AND created_at >= ${since}
            GROUP BY 1 ORDER BY 1
        `,
        prisma.$queryRaw<Source[]>`
            SELECT COALESCE(source, 'other') AS source, COUNT(*)::int AS visits
            FROM events WHERE name = 'visit' AND created_at >= ${since}
            GROUP BY 1 ORDER BY 2 DESC, 1
        `,
        prisma.$queryRaw<Funnel[]>`
            SELECT s.mode, COUNT(*)::int AS started, COUNT(f.id)::int AS completed, AVG(f.score)::float AS "averageScore"
            FROM events s
            LEFT JOIN events f ON f.attempt_id = s.attempt_id AND f.name = 'quiz_finished' AND f.mode = s.mode
            WHERE s.name = 'quiz_started' AND s.created_at >= ${since}
            GROUP BY s.mode ORDER BY started DESC, s.mode
        `,
        prisma.$queryRaw<{ name: string; total: number }[]>`
            SELECT name, COUNT(*)::int AS total FROM events
            WHERE created_at >= ${since} AND name IN ('share_clicked','seed_opened')
            GROUP BY name ORDER BY name
        `,
        prisma.searchConsoleMetric.findFirst({
            where: { dimension: "property" }, select: { day: true }, orderBy: { day: "desc" },
        }),
        prisma.$queryRaw<{ mode: string; name: string; total: number; averageScore: number | null }[]>`
            SELECT mode, name, COUNT(*)::int AS total, AVG(score)::float AS "averageScore"
            FROM events WHERE created_at >= ${since}
            AND name IN ('game_selected','game_started','game_first_answer','game_finished','game_replayed','game_shared')
            GROUP BY mode, name
        `,
    ]);

    const start = lastSearchDay ? new Date(lastSearchDay.day.getTime() - 27 * 86400000) : null;
    async function buckets(dimension: "query" | "country", sinceDay: Date) {
        return prisma.$queryRaw<SearchGroup[]>`
            SELECT key, SUM(clicks)::int AS clicks, SUM(impressions)::int AS impressions,
              SUM(position * impressions) / NULLIF(SUM(impressions), 0) AS position
            FROM search_console_metrics WHERE day >= ${sinceDay}::date AND dimension = ${dimension}
            GROUP BY key ORDER BY clicks DESC, impressions DESC, key LIMIT 20
        `;
    }
    const [search, queries, countries] = start ? await Promise.all([
        prisma.searchConsoleMetric.findMany({
            where: { dimension: "property", day: { gte: start } },
            select: { day: true, clicks: true, impressions: true, position: true },
            orderBy: { day: "asc" },
        }),
        buckets("query", start),
        buckets("country", start),
    ]) : [[], [], []] as [SearchDay[], SearchGroup[], SearchGroup[]];

    const searchPeaks = search
        .filter((entry, i) => isPeak(entry.clicks, search.slice(Math.max(0, i - 7), i).map((prior) => prior.clicks)))
        .map((entry) => entry.day.toISOString().slice(0, 10));
    const peakQueries: Record<string, { name: string; clicks: number }[]> = {};
    if (searchPeaks.length) {
        const top = await prisma.$queryRaw<{ day: string; name: string; clicks: number }[]>`
            SELECT day::text AS day, key AS name, clicks FROM (
                SELECT day, key, clicks, ROW_NUMBER() OVER (PARTITION BY day ORDER BY clicks DESC, impressions DESC, key) AS rank
                FROM search_console_metrics
                WHERE dimension = 'query' AND clicks > 0 AND day IN (${Prisma.join(searchPeaks.map((date) => Prisma.sql`${date}::date`))})
            ) AS ranked WHERE rank <= 3 ORDER BY day, rank
        `.catch(() => {
            console.error("Search Console peak detail query failed");
            return [];
        });
        for (const row of top) (peakQueries[row.day] ??= []).push({ name: row.name, clicks: row.clicks });
    }

    return { visits, sources, funnel, actions, gameEvents, search, queries, countries, searchPeaks, peakQueries, latestSearchDay: lastSearchDay?.day };
}

export function isPeak(count: number, prior: number[]) {
    if (prior.length < 3) return false;
    const sorted = [...prior].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
    return count >= 2 * median && count - median >= 10;
}
