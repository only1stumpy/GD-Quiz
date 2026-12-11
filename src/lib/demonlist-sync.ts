import prisma from "@/lib/db";
import { z } from "zod";

const CLASSIC_LIST = "https://api.demonlist.org/level/classic/list";
const MIN_CATALOG_SIZE = 100;
const MAX_CATALOG_SIZE = 20_000;
const levelSchema = z.object({
  id: z.number().int().positive(),
  placement: z.number().int().positive(),
  name: z.string().trim().min(1).max(250),
  holder: z.string().nullable().optional(),
  verification_url: z.string().nullable().optional(),
  ingame_id: z.number().int().nullable().optional(),
  points: z.union([z.number(), z.string()]).nullable().optional(),
  list_percent: z.number().nullable().optional(),
  length: z.number().nullable().optional(),
  date_created: z.string().nullable().optional(),
  verifier: z.object({
    user_id: z.number().int(),
    username: z.string().max(250),
  }).nullable().optional(),
});

function canonicalVideo(value: string | null | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol)) return null;
    const supportedHosts = ["youtube.com", "www.youtube.com", "m.youtube.com"];
    let id: string | null = null;
    if (url.hostname === "youtu.be") id = url.pathname.split("/")[1];
    if (supportedHosts.includes(url.hostname)) {
      id = url.searchParams.get("v");
      if (!id && /^\/(embed|shorts|live)\//.test(url.pathname)) id = url.pathname.split("/")[2];
    }
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id)
      ? `https://www.youtube.com/watch?v=${id}`
      : null;
  } catch {
    return null;
  }
}

async function readCatalog() {
  const response = await fetch(CLASSIC_LIST, {
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error(`Global Demonlist returned HTTP ${response.status}`);
  const { data } = z.object({
    data: z.object({ levels: z.array(z.unknown()).min(MIN_CATALOG_SIZE).max(MAX_CATALOG_SIZE) }),
  }).parse(await response.json());
  const levels = new Map<number, { id: number; placement: number; name: string; holder: string; payload: object }>();
  for (const raw of data.levels) {
    const parsed = levelSchema.safeParse(raw);
    if (!parsed.success) continue;
    const row = parsed.data;
    const verification_url = canonicalVideo(row.verification_url);
    if (!verification_url) continue;
    const holder = row.holder?.trim().slice(0, 250) || "";
    const points = Number(row.points ?? 0);
    const payload = {
      ...row, holder, verification_url, points: Number.isFinite(points) ? points : 0,
      ingame_id: row.ingame_id ?? 0, list_percent: row.list_percent ?? 0,
      length: row.length ?? 0, date_created: row.date_created ?? "",
    };
    levels.set(row.id, { id: row.id, placement: row.placement, name: row.name, holder, payload });
  }
  if (levels.size < MIN_CATALOG_SIZE || levels.size < data.levels.length * 0.7) {
    throw new Error("Global Demonlist returned an unexpectedly small playable catalog");
  }
  return Array.from(levels.values());
}

export async function syncDemonlist() {
  const rows = await readCatalog();
  return prisma.$transaction(async (tx) => {
    // Shared between the daily and first-run paths; out-of-date rows never leak mid-sync.
    const [{ locked }] = await tx.$queryRaw<{ locked: boolean }[]>
      `SELECT pg_try_advisory_xact_lock(603519147::bigint) AS locked`;
    if (!locked) return { total: 0, upserted: 0, removed: 0, skipped: true };
    const current = await tx.demonlistLevel.count();
    if (current > MIN_CATALOG_SIZE && rows.length < current * 0.75) {
      throw new Error("Refusing to replace the Global Demonlist catalog with a partial snapshot");
    }

    const upserted = await tx.$executeRaw`
      INSERT INTO "demonlist_levels" AS existing ("id", "placement", "name", "holder", "payload")
      SELECT incoming.id, incoming.placement, incoming.name, incoming.holder, incoming.payload
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        AS incoming(id integer, placement integer, name text, holder text, payload jsonb)
      ON CONFLICT ("id") DO UPDATE SET
        "placement" = EXCLUDED."placement",
        "name" = EXCLUDED."name",
        "holder" = EXCLUDED."holder",
        "payload" = EXCLUDED."payload"
      WHERE (existing."placement", existing."name", existing."holder", existing."payload")
        IS DISTINCT FROM (EXCLUDED."placement", EXCLUDED."name", EXCLUDED."holder", EXCLUDED."payload")
    `;
    const removed = await tx.$executeRaw`
      DELETE FROM "demonlist_levels" AS existing
      WHERE NOT EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(${JSON.stringify(rows.map(({ id }) => id))}::jsonb) AS ids(value)
        WHERE ids.value::integer = existing.id
      )
    `;
    return { total: rows.length, upserted, removed, skipped: false };
  }, { timeout: 15_000 });
}

let bootstrap: Promise<unknown> | undefined;
let nextRetryAt = 0;

export async function ensureDemonlistCatalog() {
  if (await prisma.demonlistLevel.findFirst({ select: { id: true } })) return;
  if (!bootstrap && Date.now() >= nextRetryAt) {
    bootstrap = syncDemonlist().catch((error: unknown) => {
      nextRetryAt = Date.now() + 60_000;
      throw error;
    }).finally(() => { bootstrap = undefined; });
  }
  if (bootstrap) await bootstrap;
}
