import "server-only";
import { createSign } from "node:crypto";
import { z } from "zod";
import prisma from "@/lib/db";
import { gscRefreshSettings, noteGscPreviewImport, GSC_SCOPE as SCOPE } from "@/lib/search-console-oauth";

const ACCESS_ENDPOINT = "https://oauth2.googleapis.com/token";
const PAGE_SIZE = 5000;
type Dimension = "property" | "query" | "country";

const rowSchema = z.object({
    keys: z.array(z.string()),
    clicks: z.number().int().nonnegative(),
    impressions: z.number().int().nonnegative(),
    position: z.number().nonnegative(),
});
const payloadSchema = z.object({ rows: z.array(rowSchema).optional() });

function encode(object: object) {
    return Buffer.from(JSON.stringify(object)).toString("base64url");
}

function serviceAccount() {
    const email = process.env.GSC_CLIENT_EMAIL;
    const privateKey = process.env.GSC_PRIVATE_KEY?.replace(/\\n/g, "\n");
    const property = process.env.GSC_SITE_URL;
    if (!email && !privateKey && !property) return null;
    if (!email || !privateKey || !property) throw new Error("Search Console credentials are incomplete");
    return { email, privateKey, property };
}

export async function searchConsoleConfigured() {
    return Boolean((await gscRefreshSettings()) || (process.env.GSC_CLIENT_EMAIL && process.env.GSC_PRIVATE_KEY && process.env.GSC_SITE_URL));
}

async function getUserAccessToken({clientId, clientSecret, refreshToken}: NonNullable<Awaited<ReturnType<typeof gscRefreshSettings>>>) {
    const response = await fetch(ACCESS_ENDPOINT, {
        method: "POST",
        body: new URLSearchParams({
            grant_type: "refresh_token", client_id: clientId, client_secret: clientSecret, refresh_token: refreshToken, scope: SCOPE,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Google OAuth refresh failed (${response.status})`);
    const {access_token, scope} = z.object({access_token: z.string().min(1), scope: z.string().optional()}).parse(await response.json());
    if (scope !== undefined && scope.trim() !== SCOPE) throw new Error("Search Console OAuth must use only its read-only scope");
    return access_token;
}

async function getAccessToken({ email, privateKey }: NonNullable<ReturnType<typeof serviceAccount>>) {
    const now = Math.floor(Date.now() / 1000);
    const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode({
        iss: email, scope: SCOPE, aud: ACCESS_ENDPOINT, iat: now, exp: now + 3600,
    })}`;
    const assertion = `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey).toString("base64url")}`;
    const response = await fetch(ACCESS_ENDPOINT, {
        method: "POST",
        body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error(`Google token request failed (${response.status})`);
    return z.object({ access_token: z.string().min(1) }).parse(await response.json()).access_token;
}

function daysAgo(days: number) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(new Date());
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
    return new Date(Date.UTC(get("year"), get("month") - 1, get("day") - days)).toISOString().slice(0, 10);
}

async function snapshot(
    property: string, token: string, dimension: Dimension, startDate: string, endDate: string,
) {
    const records: { day: Date; dimension: Dimension; key: string; clicks: number; impressions: number; position: number }[] = [];
    for (let page = 0; page < 10; page++) {
        const result = await fetch(
            `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
            {
                method: "POST",
                headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
                body: JSON.stringify({
                    startDate, endDate,
                    dimensions: dimension === "property" ? ["date"] : ["date", dimension],
                    aggregationType: "byProperty", type: "web", dataState: "final",
                    rowLimit: PAGE_SIZE, startRow: page * PAGE_SIZE,
                }),
                cache: "no-store",
                signal: AbortSignal.timeout(10000),
            },
        );
        if (!result.ok) throw new Error(`Search Analytics ${dimension} request failed (${result.status})`);
        const { rows = [] } = payloadSchema.parse(await result.json());
        for (const row of rows) {
            const [date, key = ""] = row.keys;
            if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || (dimension !== "property" && !key)) {
                throw new Error("Unexpected Search Console dimension keys");
            }
            records.push({ day: new Date(`${date}T00:00:00Z`), dimension, key: key.slice(0, 512),
                clicks: row.clicks, impressions: row.impressions, position: row.position });
        }
        if (rows.length < PAGE_SIZE) return records;
    }
    throw new Error("Search Console query exceeded the sync page budget");
}

export async function syncSearchConsole() {
    const oauth = await gscRefreshSettings();
    const settings = oauth ?? serviceAccount();
    if (!settings) return { state: "not_configured" as const };
    const prior = await prisma.searchConsoleMetric.findFirst({ where: { dimension: "property" }, select: { day: true } });
    const startDate = daysAgo(prior ? 9 : 30);
    const endDate = daysAgo(3);
    const token = "refreshToken" in settings ? await getUserAccessToken(settings) : await getAccessToken(settings);
    const groups = await Promise.all((["property", "query", "country"] as const)
        .map((dimension) => snapshot(settings.property, token, dimension, startDate, endDate)));
    const includedDays = groups[0].map(({ day }) => day);
    if (!includedDays.length) return { state: "no_final_rows" as const };
    const finalized = new Set(includedDays.map((day) => day.getTime()));
    const rows = groups.flat().filter(({ day }) => finalized.has(day.getTime()));
    // A single batch transaction keeps replacement atomic without exceeding Accelerate's interactive limit.
    const writes = [prisma.searchConsoleMetric.deleteMany({ where: { day: { in: includedDays } } })];
    for (let i = 0; i < rows.length; i += 1000) {
        writes.push(prisma.searchConsoleMetric.createMany({ data: rows.slice(i, i + 1000), skipDuplicates: true }));
    }
    await prisma.$transaction(writes);
    if (oauth) await noteGscPreviewImport().catch(() => console.error("Search Console import timestamp not saved"));
    return { state: "updated" as const, startDate, endDate, rows: rows.length };
}
